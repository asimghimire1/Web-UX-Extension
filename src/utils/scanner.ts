/**
 * Smart Page Scanner
 * ─────────────────
 * Dynamically analyzes DOM to detect repeated structures,
 * extract attributes, and generate filter definitions.
 *
 * Strategies (in order of priority):
 *  1. Table detection (headers → attribute mapping)
 *  2. Repeated card/list detection (heuristic grouping)
 *  3. General content extraction
 */

import type { ScannedItem, FilterDef, ScanResult, CampusLessonGroup, CampusLesson } from '../types'

/* ── Constants ── */
const IGNORE_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'META', 'LINK', 'HEAD'])
const MIN_GROUP_SIZE = 3
const MAX_ITEMS = 500
const SHADOW_HOST_ID = 'uxe-shadow-host'

/* ── Helpers ── */
let idCounter = 0

function makeId(prefix: string): string {
  return `uxe-${prefix}-${++idCounter}`
}

function isVisible(el: HTMLElement): boolean {
  if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

function getCleanText(el: HTMLElement): string {
  return (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()
}

function isOurElement(el: HTMLElement): boolean {
  return !!el.closest(`#${SHADOW_HOST_ID}`)
}

/* ── Strategy 1: Table Scanner ── */
function scanTables(): ScannedItem[] {
  const items: ScannedItem[] = []
  const tables = document.querySelectorAll<HTMLTableElement>('table')

  for (const table of tables) {
    if (isOurElement(table)) continue
    if (!isVisible(table)) continue

    // Extract headers
    const headerRow = table.querySelector('thead tr, tr:first-child')
    if (!headerRow) continue

    const headers: string[] = []
    headerRow.querySelectorAll('th, td').forEach((cell) => {
      const text = getCleanText(cell as HTMLElement).toLowerCase()
      headers.push(text)
    })

    if (headers.length < 2) continue

    // Extract rows
    const rows = table.querySelectorAll('tbody tr, tr:not(:first-child)')
    for (const row of rows) {
      const rowEl = row as HTMLTableRowElement
      if (!isVisible(rowEl)) continue

      const cells = rowEl.querySelectorAll('td')
      if (cells.length < 2) continue

      const attributes: Record<string, string> = {}
      let title = ''

      cells.forEach((cell, i) => {
        const cellText = getCleanText(cell as HTMLElement)
        if (!cellText) return

        const header = headers[i] || `column-${i}`

        // Identify title column (usually first text-heavy column)
        if (!title && cellText.length > 5 && !header.includes('action')) {
          title = cellText
        }

        // Map to attributes, skip action columns
        if (!header.includes('action') && !header.includes('button')) {
          // Normalize header names
          const key = normalizeHeaderName(header)
          if (key) {
            attributes[key] = cellText
          }
        }
      })

      if (title) {
        const href = rowEl.querySelector<HTMLAnchorElement>('a[href]')?.href
        items.push({
          id: makeId('row'),
          element: rowEl,
          text: getCleanText(rowEl),
          title,
          href,
          attributes,
          itemType: 'table-row',
        })
      }
    }
  }

  return items
}

function normalizeHeaderName(header: string): string {
  const h = header.trim().toLowerCase()
  if (/title|name|subject|module|course/i.test(h)) return 'title'
  if (/year/i.test(h)) return 'year'
  if (/sem/i.test(h)) return 'semester'
  if (/cat|type|group/i.test(h)) return 'category'
  if (/teach|instruct|professor|lecturer/i.test(h)) return 'teacher'
  if (/status|state/i.test(h)) return 'status'
  if (/date|time/i.test(h)) return 'date'
  if (/topic|area/i.test(h)) return 'topic'
  if (h && h.length < 30) return h.replace(/\s+/g, '_')
  return ''
}

/* ── Strategy 2: Repeated Element Scanner ── */
function scanRepeatedElements(): ScannedItem[] {
  const items: ScannedItem[] = []

  // Find parent elements with many similar children
  const candidates = document.querySelectorAll<HTMLElement>(
    '.card, .item, [class*="card"], [class*="item"], [class*="module"], [class*="course"], ' +
    '[class*="lesson"], [class*="subject"], article, [role="article"], ' +
    '.list-group-item, .grid-item, [class*="grid-item"], [class*="list-item"]'
  )

  // Group by parent + tag/class signature
  const groups = new Map<string, HTMLElement[]>()

  candidates.forEach((el) => {
    if (isOurElement(el)) return
    if (!isVisible(el)) return
    const text = getCleanText(el)
    if (text.length < 10) return

    const parent = el.parentElement
    if (!parent) return

    const sig = `${parent.tagName}#${el.tagName}.${Array.from(el.classList).sort().join('.')}`
    const group = groups.get(sig) || []
    group.push(el)
    groups.set(sig, group)
  })

  // Process groups with enough members
  for (const [, group] of groups) {
    if (group.length < MIN_GROUP_SIZE) continue

    for (const el of group) {
      const text = getCleanText(el)
      const title = extractTitle(el) || text.slice(0, 60)
      const attributes = extractAttributes(el, text)
      const href = el.querySelector<HTMLAnchorElement>('a[href]')?.href || (el as HTMLAnchorElement).href

      items.push({
        id: makeId('card'),
        element: el,
        text,
        title,
        href,
        attributes,
        itemType: 'card',
      })
    }
  }

  // Also check for list items (ul > li patterns)
  const lists = document.querySelectorAll<HTMLElement>('ul, ol')
  for (const list of lists) {
    if (isOurElement(list)) continue
    const listItems = list.querySelectorAll<HTMLElement>(':scope > li')
    if (listItems.length < MIN_GROUP_SIZE) continue

    for (const li of listItems) {
      if (!isVisible(li)) continue
      const text = getCleanText(li)
      if (text.length < 10) continue

      const title = extractTitle(li) || text.slice(0, 60)
      const attributes = extractAttributes(li, text)
      const href = li.querySelector<HTMLAnchorElement>('a[href]')?.href

      items.push({
        id: makeId('li'),
        element: li,
        text,
        title,
        href,
        attributes,
        itemType: 'list-item',
      })
    }
  }

  return items
}

function extractTitle(el: HTMLElement): string {
  // Try to find a heading or strong element
  const heading = el.querySelector('h1, h2, h3, h4, h5, h6, strong, [class*="title"], [class*="name"]')
  if (heading) {
    const text = getCleanText(heading as HTMLElement)
    if (text.length > 3 && text.length < 200) return text
  }

  // Try first link text
  const link = el.querySelector('a')
  if (link) {
    const text = getCleanText(link)
    if (text.length > 3 && text.length < 200) return text
  }

  return ''
}

function extractAttributes(el: HTMLElement, text: string): Record<string, string> {
  const attrs: Record<string, string> = {}

  // Check data attributes
  for (const attr of el.attributes) {
    if (attr.name.startsWith('data-') && attr.value) {
      const key = attr.name.replace('data-', '').replace(/-/g, '_')
      if (key.length < 30 && attr.value.length < 100) {
        attrs[key] = attr.value
      }
    }
  }

  // Regex-based extraction from text
  const yearMatch = text.match(/\b(?:year|yr)\s*(one|two|three|four|[1-4])\b/i)
  if (yearMatch) {
    const yearMap: Record<string, string> = {
      one: 'Year One', two: 'Year Two', three: 'Year Three', four: 'Year Four',
      '1': 'Year One', '2': 'Year Two', '3': 'Year Three', '4': 'Year Four',
    }
    attrs.year = yearMap[yearMatch[1].toLowerCase()] || `Year ${yearMatch[1]}`
  }

  const semMatch = text.match(/\b(?:sem(?:ester)?)\s*(one|two|three|four|five|six|seven|eight|[1-8])\b/i)
  if (semMatch) {
    const semMap: Record<string, string> = {
      one: 'Semester 1', two: 'Semester 2', three: 'Semester 3', four: 'Semester 4',
      five: 'Semester 5', six: 'Semester 6', seven: 'Semester 7', eight: 'Semester 8',
    }
    attrs.semester = semMap[semMatch[1].toLowerCase()] || `Semester ${semMatch[1]}`
  }

  // Try to extract module code (e.g., ST4000CEM, STA201IAE)
  const codeMatch = text.match(/\b([A-Z]{2,4}\d{3,4}[A-Z]{0,3})\b/)
  if (codeMatch) {
    attrs.code = codeMatch[1]
  }

  return attrs
}

/* ── Strategy 3: General Content Scanner ── */
function scanGeneralContent(): { textContent: string; hasContent: boolean } {
  const contentSelectors = ['article', 'main', '[role="main"]', '.content', '.post', '.entry']
  let text = ''

  for (const sel of contentSelectors) {
    const el = document.querySelector<HTMLElement>(sel)
    if (el && !isOurElement(el)) {
      text = getCleanText(el)
      if (text.length > 100) break
    }
  }

  if (!text || text.length < 100) {
    const body = document.body
    if (body) {
      text = getCleanText(body)
    }
  }

  // Trim to reasonable length for AI
  if (text.length > 8000) {
    text = text.slice(0, 8000) + '...'
  }

  return { textContent: text, hasContent: text.length > 50 }
}

/* ── Batch Action Detection ── */
function detectBatchActions(): { hasBatchActions: boolean; batchActionType: ScanResult['batchActionType'] } {
  // Campus-specific: look for lesson completion checkmarks
  const campusCheckmarks = document.querySelectorAll(
    '[class*="check"], [class*="complete"], [class*="done"], ' +
    'svg[class*="check"], .fa-check-circle, .fa-check, ' +
    'input[type="checkbox"]'
  )

  // Look for week/lesson structure (campus-specific)
  const weekHeaders = document.querySelectorAll('[class*="week"], [class*="Week"]')
  const lessonItems = document.querySelectorAll('[class*="lesson"], [class*="Lesson"]')

  if ((weekHeaders.length > 0 || lessonItems.length > 0) && campusCheckmarks.length > 0) {
    return { hasBatchActions: true, batchActionType: 'campus-lessons' }
  }

  // Generic checkboxes
  const checkboxes = document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
  if (checkboxes.length >= 3) {
    return { hasBatchActions: true, batchActionType: 'checkboxes' }
  }

  // Look for clickable completion-like buttons
  const completionButtons = document.querySelectorAll<HTMLElement>(
    'button[class*="complete"], button[class*="mark"], [role="button"][class*="check"]'
  )
  if (completionButtons.length >= 3) {
    return { hasBatchActions: true, batchActionType: 'campus-lessons' }
  }

  return { hasBatchActions: false, batchActionType: 'none' }
}

/* ── Generate Filters from Items ── */
function generateFilters(items: ScannedItem[]): FilterDef[] {
  const attributeValues = new Map<string, Set<string>>()

  for (const item of items) {
    for (const [key, value] of Object.entries(item.attributes)) {
      if (key === 'code') continue // Don't filter by individual codes
      if (!attributeValues.has(key)) {
        attributeValues.set(key, new Set())
      }
      attributeValues.get(key)!.add(value)
    }
  }

  const filters: FilterDef[] = []

  for (const [key, values] of attributeValues) {
    // Only create filter if there are 2+ unique values
    if (values.size >= 2 && values.size <= 50) {
      const label = key
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())

      filters.push({
        key,
        label,
        values: Array.from(values).sort(),
      })
    }
  }

  return filters
}

/* ── Completion Status Helpers ── */

/**
 * Detect whether a lesson element appears "completed" by checking:
 *  1. The element itself (classes, aria)
 *  2. Child elements (icons, checkmarks, SVG fills)
 *  3. Sibling elements (tick marks "beside" the lesson)
 *  4. Ancestor elements up to 3 levels
 *  5. Computed styles (green/success colored indicators)
 */
function isElementCompleted(el: HTMLElement): boolean {
  // ── Check element itself ──
  if (hasCompletionSignals(el)) return true

  // ── Check ALL descendants (icons, SVGs, badges inside the lesson row) ──
  const allDescendants = el.querySelectorAll<HTMLElement>('*')
  for (const child of allDescendants) {
    if (hasCompletionSignals(child)) return true
    // Check for green/success colored SVGs or icons
    if (child.tagName === 'SVG' || child.tagName === 'I' || child.tagName === 'SPAN') {
      try {
        const color = getComputedStyle(child).color
        if (isSuccessColor(color)) {
          // This is a green-colored icon — likely a completed tick
          const size = child.getBoundingClientRect()
          if (size.width > 0 && size.width < 40) return true
        }
      } catch { /* ignore */ }
    }
  }

  // ── Check siblings of el (tick "beside" the lesson) ──
  if (el.parentElement) {
    for (const sibling of Array.from(el.parentElement.children)) {
      if (sibling === el) continue
      if (hasCompletionSignals(sibling as HTMLElement)) return true
    }
  }

  // ── Walk ancestors up to 3 levels ──
  let ancestor: HTMLElement | null = el.parentElement
  for (let i = 0; i < 3; i++) {
    if (!ancestor) break
    if (hasCompletionSignals(ancestor, true)) return true
    ancestor = ancestor.parentElement
  }

  return false
}

/**
 * Check a single element for completion signals (classes, aria, text, etc.)
 * When `classOnly` is true, only check className (for ancestor checks where
 * we don't want to match text content of the whole container).
 */
function hasCompletionSignals(el: HTMLElement, classOnly = false): boolean {
  const classes = (el.className || '').toLowerCase()
  const ariaChecked = el.getAttribute('aria-checked')
  const dataComplete = el.getAttribute('data-completed') || el.getAttribute('data-complete')

  if (
    ariaChecked === 'true' ||
    dataComplete === 'true' ||
    dataComplete === '1' ||
    classes.includes('completed') ||
    classes.includes('is-complete') ||
    classes.includes('done') ||
    classes.includes('checked') ||
    classes.includes('success') ||
    classes.includes('fa-check-circle') ||
    classes.includes('fa-check') ||
    classes.includes('tick')
  ) {
    return true
  }

  // For checked checkboxes
  if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'checkbox') {
    return (el as HTMLInputElement).checked
  }

  if (classOnly) return false

  // Check text content (only for small elements to avoid false positives)
  const text = (el.textContent || '').trim()
  if (text.length < 20) {
    if (text === '✓' || text === '✔' || text === '☑' || text.toLowerCase() === 'completed' || text.toLowerCase() === 'done') {
      return true
    }
  }

  return false
}

/**
 * Check if a CSS color value is green/success-like.
 */
function isSuccessColor(color: string): boolean {
  // Match rgb(R, G, B) where G is dominant
  const rgb = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/)
  if (rgb) {
    const [, r, g, b] = rgb.map(Number)
    // Green-dominant: G > R and G > B, and G is reasonably bright
    if (g > 100 && g > r * 1.5 && g > b * 1.5) return true
  }
  return false
}

/**
 * Find the best "container" element that wraps a week's lessons.
 * Walks up from the header element to find a suitable parent that
 * also contains lesson links.
 */
function findWeekContainer(headerEl: HTMLElement): HTMLElement | null {
  let candidate = headerEl.parentElement
  for (let i = 0; i < 5; i++) {
    if (!candidate) break
    // A good container has lesson links inside it
    const links = candidate.querySelectorAll('a[href]')
    // And is reasonably scoped (not the entire body)
    if (links.length > 0 && candidate.tagName !== 'BODY' && candidate.tagName !== 'HTML') {
      // Verify it's not a container already covering another week header
      return candidate
    }
    candidate = candidate.parentElement
  }
  return headerEl.parentElement
}

/**
 * Find the nearest clickable element that wraps or is adjacent to a lesson
 * link — this is the element we target for showing completion in the DOM.
 */
function findLessonRow(anchor: HTMLAnchorElement): HTMLElement | null {
  // Walk up to find a wrapping list-item, row, or similar container
  let el: HTMLElement | null = anchor
  for (let i = 0; i < 5; i++) {
    if (!el) return null
    const tag = el.tagName.toLowerCase()
    if (
      tag === 'li' ||
      tag === 'tr' ||
      tag === 'article' ||
      el.getAttribute('role') === 'listitem' ||
      (el.className || '').match(/lesson|item|activity|row/i)
    ) {
      return el
    }
    el = el.parentElement
  }
  return anchor.parentElement
}


/* ── Deep Campus Extractor (REWRITTEN) ── */
/**
 * Extracts week → lesson hierarchy from the DOM.
 * Stores element references so we can:
 *   1. Filter weeks by showing/hiding their container elements
 *   2. Detect completion status of each lesson
 *   3. Drive per-week bulk-complete actions
 */
function extractCampusGroups(): CampusLessonGroup[] {
  const groups: CampusLessonGroup[] = []
  let currentName = 'General Lessons'
  let currentHeaderEl: HTMLElement | null = null
  let currentContainerEl: HTMLElement | null = null
  let currentLessons: CampusLesson[] = []

  // ── Phase 1: Find all potential "week" headers ──
  // We look for elements whose text starts with common section prefixes
  const allElements = document.querySelectorAll<HTMLElement>('*')
  const weekHeaders: HTMLElement[] = []
  const headerTexts = new Set<string>()

  for (const el of allElements) {
    if (isOurElement(el)) continue
    const text = getCleanText(el)
    if (!text || text.length > 80 || text.length < 4) continue

    const lower = text.toLowerCase().trim()

    // Must start with a section keyword
    const isHeader =
      /^(week|module|topic|unit|section|chapter)\s*\d/i.test(lower) ||
      /^(week|module|topic|unit|section|chapter)\s+(one|two|three|four|five|six|seven|eight|nine|ten)/i.test(lower)

    if (!isHeader) continue

    // Must NOT contain links (it should be a pure heading)
    if (el.querySelector('a')) continue

    // Deduplicate (nested elements may match the same text)
    if (headerTexts.has(lower)) continue
    headerTexts.add(lower)

    weekHeaders.push(el)
  }

  // ── Phase 2: For each header, gather all lesson links until the next header ──
  // Use document order: collect all links between consecutive week headers

  if (weekHeaders.length === 0) {
    // No explicit week headers — try a flat scan for lesson-like links
    const lessonAnchors = findLessonAnchors(document.body)
    if (lessonAnchors.length > 0) {
      const lessons = lessonAnchors.map((a) => {
        const row = findLessonRow(a)
        return {
          title: getCleanText(a) || a.href.split('/').pop() || 'Lesson',
          href: a.href,
          element: row,
          completed: row ? isElementCompleted(row) : false,
        } as CampusLesson
      })
      groups.push({
        id: makeId('group'),
        name: 'All Lessons',
        element: null,
        headerElement: null,
        lessons: deduplicateLessons(lessons),
      })
    }
    return groups
  }

  // We have week headers — use them for grouping
  for (let wi = 0; wi < weekHeaders.length; wi++) {
    const header = weekHeaders[wi]
    const headerText = getCleanText(header)
    const formattedText = headerText.replace(/(^\w|\s\w)/g, (m) => m.toUpperCase())

    // Flush previous group
    if (currentLessons.length > 0) {
      groups.push({
        id: makeId('group'),
        name: currentName,
        element: currentContainerEl,
        headerElement: currentHeaderEl,
        lessons: deduplicateLessons(currentLessons),
      })
      currentLessons = []
    }

    currentName = formattedText
    currentHeaderEl = header

    // Strategy A: Find container that wraps header + its lessons
    // Walk up from header to find a common container
    const container = findWeekContainer(header)
    currentContainerEl = container

    // Strategy B: If the container also covers other week headers, fall back
    // to collecting links between this header and the next one in document order
    if (container) {
      // Check if this container also contains the next week header
      const nextHeader = weekHeaders[wi + 1]
      if (nextHeader && container.contains(nextHeader)) {
        // Container is too broad — use range-based approach
        currentContainerEl = null // We can't single out one container
        const anchors = getAnchorsBetween(header, nextHeader)
        for (const a of anchors) {
          if (!isLessonLink(a)) continue
          const row = findLessonRow(a)
          currentLessons.push({
            title: getCleanText(a) || a.href.split('/').pop() || 'Lesson',
            href: a.href,
            element: row,
            completed: row ? isElementCompleted(row) : false,
          })
        }
        continue
      }

      // Container is well-scoped — collect lesson links inside it
      const anchors = findLessonAnchors(container)
      for (const a of anchors) {
        const row = findLessonRow(a)
        currentLessons.push({
          title: getCleanText(a) || a.href.split('/').pop() || 'Lesson',
          href: a.href,
          element: row,
          completed: row ? isElementCompleted(row) : false,
        })
      }
    } else {
      // No container found — collect links between headers
      const nextHeader = weekHeaders[wi + 1] || null
      const anchors = getAnchorsBetween(header, nextHeader)
      for (const a of anchors) {
        if (!isLessonLink(a)) continue
        const row = findLessonRow(a)
        currentLessons.push({
          title: getCleanText(a) || a.href.split('/').pop() || 'Lesson',
          href: a.href,
          element: row,
          completed: row ? isElementCompleted(row) : false,
        })
      }
    }
  }

  // Flush last group
  if (currentLessons.length > 0) {
    groups.push({
      id: makeId('group'),
      name: currentName,
      element: currentContainerEl,
      headerElement: currentHeaderEl,
      lessons: deduplicateLessons(currentLessons),
    })
  }

  return groups.filter((g) => g.lessons.length > 0)
}

/**
 * Determine if an anchor is a "lesson" link (not nav/footer/unrelated).
 */
function isLessonLink(a: HTMLAnchorElement): boolean {
  if (!a.href || !a.href.startsWith('http') || a.href.includes('javascript:')) return false

  const href = a.href.toLowerCase()
  const text = getCleanText(a).toLowerCase()

  // Walk up a few levels to see contextual hints
  let ctx = ''
  let parent: HTMLElement | null = a
  for (let i = 0; i < 3; i++) {
    parent = parent?.parentElement || null
    if (parent) ctx += ' ' + (parent.className || '').toLowerCase()
  }

  // Positive signals
  if (
    href.includes('lesson') ||
    href.includes('module') ||
    href.includes('item') ||
    href.includes('activity') ||
    href.includes('page') ||
    href.includes('view') ||
    text.includes('lesson') ||
    text.includes('task') ||
    ctx.includes('lesson') ||
    ctx.includes('activity') ||
    ctx.includes('item')
  ) {
    return true
  }

  // If text is meaningful (3+ chars) and link isn't purely navigation
  if (text.length > 3 && !href.includes('#') && a.href !== window.location.href) {
    return true
  }

  return false
}

/**
 * Find all lesson-like <a> elements inside a container.
 */
function findLessonAnchors(container: HTMLElement): HTMLAnchorElement[] {
  const anchors = Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href]'))
  return anchors.filter((a) => {
    if (isOurElement(a)) return false
    if (!a.href.startsWith('http') || a.href.includes('javascript:')) return false
    // Filter out obviously unrelated links (nav, footer, etc.)
    const inNav = a.closest('nav, footer, header, [role="navigation"], [role="banner"]')
    if (inNav) return false
    return true
  })
}

/**
 * Collect all <a> elements between two DOM nodes (in document order).
 */
function getAnchorsBetween(start: HTMLElement, end: HTMLElement | null): HTMLAnchorElement[] {
  const results: HTMLAnchorElement[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT)

  // Advance to start
  let foundStart = false
  let node: Node | null = walker.currentNode
  while (node) {
    if (node === start) {
      foundStart = true
      node = walker.nextNode()
      break
    }
    node = walker.nextNode()
  }

  if (!foundStart) return results

  // Collect anchors until we hit end
  while (node) {
    if (end && node === end) break
    if ((node as HTMLElement).tagName === 'A') {
      results.push(node as HTMLAnchorElement)
    }
    node = walker.nextNode()
  }

  return results
}

/**
 * Remove duplicate lessons by URL
 */
function deduplicateLessons(lessons: CampusLesson[]): CampusLesson[] {
  const seen = new Set<string>()
  return lessons.filter((l) => {
    try {
      const url = new URL(l.href)
      url.hash = ''
      const clean = url.toString()
      if (seen.has(clean)) return false
      seen.add(clean)
      return true
    } catch {
      return false
    }
  })
}


/* ══════════════════════════════════════════════════
   WEEK-BASED DOM FILTERING
   These functions show/hide week container elements
   directly in the host page DOM.
   ══════════════════════════════════════════════════ */

const WEEK_HIDDEN_ATTR = 'data-uxe-week-hidden'

/**
 * Filter the DOM so only the selected week's content is visible.
 * Pass `null` or `'all'` to show everything.
 */
export function filterByWeek(groups: CampusLessonGroup[], selectedWeekId: string | null): void {
  const showAll = !selectedWeekId || selectedWeekId === 'all'

  for (const group of groups) {
    // Strategy 1: Use the group's container element if we have one
    if (group.element) {
      if (showAll || group.id === selectedWeekId) {
        showElement(group.element)
      } else {
        hideElement(group.element)
      }
      continue
    }

    // Strategy 2: No container — show/hide individual lesson rows
    for (const lesson of group.lessons) {
      if (!lesson.element) continue
      if (showAll || group.id === selectedWeekId) {
        showElement(lesson.element)
      } else {
        hideElement(lesson.element)
      }
    }

    // Also show/hide the header element itself
    if (group.headerElement) {
      if (showAll || group.id === selectedWeekId) {
        showElement(group.headerElement)
      } else {
        hideElement(group.headerElement)
      }
    }
  }
}

/**
 * Remove all week filtering — show everything again.
 */
export function clearWeekFilter(groups: CampusLessonGroup[]): void {
  for (const group of groups) {
    if (group.element) {
      showElement(group.element)
    }
    if (group.headerElement) {
      showElement(group.headerElement)
    }
    for (const lesson of group.lessons) {
      if (lesson.element) {
        showElement(lesson.element)
      }
    }
  }
}

function hideElement(el: HTMLElement): void {
  el.setAttribute(WEEK_HIDDEN_ATTR, '1')
  el.style.setProperty('display', 'none', 'important')
}

function showElement(el: HTMLElement): void {
  if (el.getAttribute(WEEK_HIDDEN_ATTR) === '1') {
    el.style.removeProperty('display')
    el.removeAttribute(WEEK_HIDDEN_ATTR)
  }
}


/* ══════════════════════════════════════════════════
   BATCH ACTION — COMPLETION
   ══════════════════════════════════════════════════ */

export function getCompletionElements(): { complete: HTMLElement[]; incomplete: HTMLElement[] } {
  const complete: HTMLElement[] = []
  const incomplete: HTMLElement[] = []

  // Strategy 1: Checkboxes
  const checkboxes = document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
  checkboxes.forEach((cb) => {
    if (isOurElement(cb)) return
    if (cb.checked) complete.push(cb)
    else incomplete.push(cb)
  })

  if (checkboxes.length > 0) return { complete, incomplete }

  // Strategy 2: Clickable elements with completion indicators
  // Look for elements that toggle completion state
  const allClickables = document.querySelectorAll<HTMLElement>(
    '[class*="check"], [class*="complete"], [class*="done"], ' +
    '[class*="mark"], [role="button"], [role="checkbox"]'
  )

  allClickables.forEach((el) => {
    if (isOurElement(el)) return
    if (!isVisible(el)) return

    const classes = (el.className || '').toLowerCase()
    const ariaChecked = el.getAttribute('aria-checked')

    const isComplete =
      ariaChecked === 'true' ||
      classes.includes('active') ||
      classes.includes('completed') ||
      classes.includes('done') ||
      classes.includes('checked') ||
      el.querySelector('svg[class*="check"]') !== null

    if (isComplete) complete.push(el)
    else incomplete.push(el)
  })

  return { complete, incomplete }
}

export async function markAllComplete(): Promise<number> {
  const { incomplete } = getCompletionElements()
  let count = 0
  for (const el of incomplete) {
    el.click()
    count++
    await new Promise((r) => setTimeout(r, 300))
  }
  return count
}

export async function markAllIncomplete(): Promise<number> {
  const { complete } = getCompletionElements()
  let count = 0
  for (const el of complete) {
    el.click()
    count++
    await new Promise((r) => setTimeout(r, 300))
  }
  return count
}


/* ══════════════════════════════════════════════════
   DEEP MARK ACTION — via hidden iframe
   Navigates to each lesson page and clicks the
   "Mark as Complete" / "Mark as Incomplete" button.
   ══════════════════════════════════════════════════ */

export async function deepMarkAction(
  hrefs: string[],
  action: 'complete' | 'incomplete',
  onProgress: (msg: string) => void
): Promise<number> {
  let processedCount = 0

  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1000px;height:800px;opacity:0;pointer-events:none;'
  document.body.appendChild(iframe)

  for (let i = 0; i < hrefs.length; i++) {
    const url = hrefs[i]
    onProgress(`Loading lesson ${i + 1}/${hrefs.length}...`)

    const success = await new Promise<boolean>((resolve) => {
      let timeoutId: ReturnType<typeof setTimeout>
      let settled = false

      const settle = (result: boolean) => {
        if (settled) return
        settled = true
        clearTimeout(timeoutId)
        iframe.onload = null
        resolve(result)
      }

      const onLoad = async () => {
        try {
          const doc = iframe.contentDocument || iframe.contentWindow?.document
          if (!doc) {
            onProgress(`⚠ Could not access lesson ${i + 1} (blocked by page)`)
            settle(false)
            return
          }

          // ── Phase 1: Wait for page to render ──
          onProgress(`Waiting for lesson ${i + 1} to render...`)
          await new Promise((r) => setTimeout(r, 2500))

          // ── Phase 2: Click "Start Now" if present (some lessons require this first) ──
          const allButtons1 = Array.from(doc.querySelectorAll<HTMLElement>('button, a, [role="button"], input[type="submit"]'))
          const startBtn = allButtons1.find((b) => {
            const text = ((b as HTMLElement).textContent || (b as HTMLInputElement).value || '')
              .toLowerCase().replace(/\s+/g, ' ').trim()
            return text === 'start now' || text === 'start' || text === 'begin' || text === 'start lesson'
          }) as HTMLElement | undefined

          if (startBtn) {
            onProgress(`Clicking "Start Now" on lesson ${i + 1}...`)
            startBtn.click()
            // Wait for page to transition after clicking start
            await new Promise((r) => setTimeout(r, 3000))
          }

          // ── Phase 3: Find the "Mark as Complete" or "Mark as Incomplete" button ──
          // Re-query after potential page change from Start Now
          const freshDoc = iframe.contentDocument || iframe.contentWindow?.document
          if (!freshDoc) {
            settle(false)
            return
          }

          onProgress(`Looking for "${action}" button in lesson ${i + 1}...`)

          // Scroll to bottom to trigger lazy-loaded sticky buttons
          try {
            const win = iframe.contentWindow
            if (win) {
              win.scrollTo(0, win.document.body.scrollHeight)
              await new Promise((r) => setTimeout(r, 1000))
            }
          } catch { /* ignore scroll errors */ }

          const allButtons2 = Array.from(
            freshDoc.querySelectorAll<HTMLElement>(
              'button, a, [role="button"], input[type="submit"], span[role="button"], div[role="button"]'
            )
          )

          let targetBtn: HTMLElement | undefined

          if (action === 'complete') {
            // Look for "Mark as Complete" button (must NOT say "completed" or "incomplete")
            targetBtn = allButtons2.find((b) => {
              const text = (b.textContent || (b as HTMLInputElement).value || '')
                .toLowerCase().replace(/\s+/g, ' ').trim()
              // Exact matches first
              if (text === 'mark as complete') return true
              if (text === 'mark complete') return true
              if (text === 'complete lesson') return true
              // Partial match — must include 'complete' but NOT 'completed'/'incomplete'
              if (
                text.includes('mark') &&
                text.includes('complete') &&
                !text.includes('completed') &&
                !text.includes('incomplete')
              ) return true
              return false
            })

            // Fallback: any button with just 'complete' that isn't already showing 'completed'
            if (!targetBtn) {
              targetBtn = allButtons2.find((b) => {
                const text = (b.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim()
                return (
                  text.includes('complete') &&
                  !text.includes('completed') &&
                  !text.includes('incomplete') &&
                  !text.includes('lesson complete') &&
                  text.length < 40
                )
              })
            }
          } else {
            // Mark as incomplete
            targetBtn = allButtons2.find((b) => {
              const text = (b.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim()
              return (
                text.includes('mark as incomplete') ||
                text.includes('mark incomplete') ||
                text === 'incomplete' ||
                text.includes('uncomplete')
              )
            })
          }

          if (targetBtn) {
            // Scroll the button into view and click
            targetBtn.scrollIntoView?.({ block: 'center' })
            await new Promise((r) => setTimeout(r, 300))
            targetBtn.click()
            onProgress(`✓ Clicked "${action}" on lesson ${i + 1}`)

            // Wait for confirmation ("Lesson Complete" text or similar)
            await new Promise((r) => setTimeout(r, 2500))

            // Verify it worked by checking if page now says "lesson complete" / "completed"
            const pageText = (freshDoc.body?.textContent || '').toLowerCase()
            if (
              action === 'complete' &&
              (pageText.includes('lesson complete') || pageText.includes('completed'))
            ) {
              onProgress(`✓ Lesson ${i + 1} confirmed complete!`)
            }

            processedCount++
            settle(true)
          } else {
            // Check if already in the desired state
            const pageText = (freshDoc.body?.textContent || '').toLowerCase()
            if (action === 'complete' && (pageText.includes('lesson complete') || pageText.includes('completed'))) {
              onProgress(`⏭ Lesson ${i + 1} already complete, skipping`)
              processedCount++
              settle(true)
            } else {
              onProgress(`⚠ No "${action}" button found in lesson ${i + 1}`)
              settle(false)
            }
          }
        } catch (e) {
          console.error('[UXE] Iframe error:', e)
          onProgress(`⚠ Error processing lesson ${i + 1}`)
          settle(false)
        }
      }

      iframe.onload = onLoad
      iframe.src = url

      // Timeout safety
      timeoutId = setTimeout(() => {
        onProgress(`⚠ Timeout loading lesson ${i + 1}`)
        settle(false)
      }, 20000)
    })

    // Pause between lessons to avoid server hammering
    if (i < hrefs.length - 1) {
      await new Promise((r) => setTimeout(r, 500))
    }
  }

  iframe.remove()
  return processedCount
}


/* ══════════════════════════════════════════════════
   MAIN SCANNER
   ══════════════════════════════════════════════════ */

export function scanPage(): ScanResult {
  idCounter = 0
  let items: ScannedItem[] = []

  // Strategy 1: Tables
  const tableItems = scanTables()
  if (tableItems.length >= MIN_GROUP_SIZE) {
    items = tableItems
  }

  // Strategy 2: Repeated elements (if tables didn't yield enough)
  if (items.length < MIN_GROUP_SIZE) {
    const cardItems = scanRepeatedElements()
    items = [...items, ...cardItems]
  }

  // Deduplicate by element reference
  const seen = new Set<HTMLElement>()
  items = items.filter((item) => {
    if (seen.has(item.element)) return false
    seen.add(item.element)
    return true
  })

  // Limit items
  items = items.slice(0, MAX_ITEMS)

  // Generate dynamic filters
  const filters = generateFilters(items)

  // Content analysis
  const { textContent, hasContent } = scanGeneralContent()

  // Batch action detection
  const { hasBatchActions, batchActionType } = detectBatchActions()

  // Determine page type
  let pageType: ScanResult['pageType'] = 'unknown'
  if (items.length >= MIN_GROUP_SIZE && hasContent) pageType = 'mixed'
  else if (items.length >= MIN_GROUP_SIZE) pageType = 'list'
  else if (hasContent) pageType = 'content'

  const campusGroups = extractCampusGroups()

  return {
    items,
    filters,
    pageType,
    hasTextContent: hasContent,
    textContent,
    totalElements: items.length,
    hasBatchActions: hasBatchActions || campusGroups.length > 0,
    batchActionType: campusGroups.length > 0 ? 'campus-lessons' : batchActionType,
    campusGroups,
    timestamp: Date.now(),
  }
}


/* ══════════════════════════════════════════════════
   FILTER APPLIER (for ScannedItem-based filters)
   ══════════════════════════════════════════════════ */

export function applyFilters(
  items: ScannedItem[],
  activeFilters: Record<string, string>
): ScannedItem[] {
  return items.filter((item) => {
    for (const [key, value] of Object.entries(activeFilters)) {
      if (!value) continue // Skip empty filters

      if (key === '__search') {
        if (!item.text.toLowerCase().includes(value.toLowerCase())) return false
        continue
      }

      if (item.attributes[key] !== value) return false
    }
    return true
  })
}

/* ── DOM Filter (hide/show elements) ── */
const HIDDEN_ATTR = 'data-uxe-hidden'

export function applyDOMFilter(items: ScannedItem[], filtered: ScannedItem[], activeFilters?: Record<string, string>): void {
  const keepIds = new Set(filtered.map((i) => i.id))

  for (const item of items) {
    if (keepIds.has(item.id)) {
      // Show
      if (item.element.getAttribute(HIDDEN_ATTR) === '1') {
        item.element.style.removeProperty('display')
        item.element.removeAttribute(HIDDEN_ATTR)
      }

      // If there's a search term, highlight the match
      const searchVal = activeFilters?.__search
      if (searchVal && searchVal.trim().length > 1) {
        if (!item.element.classList.contains('uxe-search-match')) {
          item.element.classList.add('uxe-search-match')
        }
      } else {
        item.element.classList.remove('uxe-search-match')
      }
    } else {
      // Hide
      item.element.classList.remove('uxe-search-match')
      item.element.setAttribute(HIDDEN_ATTR, '1')
      item.element.style.setProperty('display', 'none', 'important')
    }
  }
}

export function clearDOMFilter(items: ScannedItem[]): void {
  for (const item of items) {
    item.element.classList.remove('uxe-search-match')
    if (item.element.getAttribute(HIDDEN_ATTR) === '1') {
      item.element.style.removeProperty('display')
      item.element.removeAttribute(HIDDEN_ATTR)
    }
  }
}
