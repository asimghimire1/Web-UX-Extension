/* ── Scanned Item ── */
export interface ScannedItem {
  id: string
  element: HTMLElement
  text: string
  title: string
  href?: string
  attributes: Record<string, string>
  itemType: 'table-row' | 'card' | 'list-item' | 'generic'
}

/* ── Filter Definition (generated dynamically from scan) ── */
export interface FilterDef {
  key: string
  label: string
  values: string[]
}

/* ── Campus Lesson (individual lesson within a week) ── */
export interface CampusLesson {
  title: string
  href: string
  element: HTMLElement | null    // the DOM element wrapping this lesson
  completed: boolean             // whether this lesson is already marked complete
}

/* ── Campus Lesson Group (a "Week" section) ── */
export interface CampusLessonGroup {
  id: string
  name: string
  element: HTMLElement | null     // the DOM container for this week section
  headerElement: HTMLElement | null // the heading element for this week
  lessons: CampusLesson[]
}

/* ── Scan Result ── */
export interface ScanResult {
  items: ScannedItem[]
  filters: FilterDef[]
  pageType: 'list' | 'content' | 'mixed' | 'unknown'
  hasTextContent: boolean
  textContent: string
  totalElements: number
  hasBatchActions: boolean
  batchActionType: 'campus-lessons' | 'checkboxes' | 'none'
  campusGroups: CampusLessonGroup[]
  timestamp: number
}

/* ── Active Filters (user's current selections) ── */
export interface ActiveFilters {
  [key: string]: string
}

/* ── AI Request/Response ── */
export interface AIRequest {
  action: 'summarize' | 'explain'
  content: string
}

export interface AIResponse {
  ok: boolean
  output?: string
  error?: string
}

/* ── Messages between background ↔ content script ── */
export type MessageType =
  | { type: 'UXE_TOGGLE_SIDEBAR' }
  | { type: 'UXE_SCAN_PAGE' }
  | { type: 'UXE_EXPLAIN_SELECTION'; text: string }
  | { type: 'UXE_GET_STATUS' }
  | { type: 'UXE_AI_REQUEST'; action: 'summarize' | 'explain'; content: string }

/* ── Serialized item for popup communication ── */
export interface SerializedItem {
  id: string
  text: string
  title: string
  attributes: Record<string, string>
  itemType: string
  href?: string
}

/* ── CSS module declaration ── */
declare module '*.css?inline' {
  const content: string
  export default content
}
