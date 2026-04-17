/**
 * Main Sidebar App
 * ────────────────
 * Scan-first architecture: shows empty state until user triggers scan.
 * Only renders features relevant to the current page.
 */

import { useState, useEffect, useCallback } from 'react'
import { AnimatePresence } from 'framer-motion'
import type { ScanResult, ActiveFilters } from '../types'
import {
  scanPage,
  applyFilters,
  applyDOMFilter,
  clearDOMFilter,
  filterByWeek,
  clearWeekFilter,
} from '../utils/scanner'
import Sidebar from './components/Sidebar'
import ToggleButton from './components/ToggleButton'

export default function App() {
  const [isOpen, setIsOpen] = useState(false)
  const [scanResult, setScanResult] = useState<ScanResult | null>(null)
  const [isScanning, setIsScanning] = useState(false)
  const [activeFilters, setActiveFilters] = useState<ActiveFilters>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [toast, setToast] = useState('')

  // Week filter state
  const [selectedWeek, setSelectedWeek] = useState<string>('all')

  // AI state
  const [aiSummary, setAiSummary] = useState('')
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')

  // Explain state
  const [explainText, setExplainText] = useState('')
  const [explainResult, setExplainResult] = useState('')
  const [isExplainLoading, setIsExplainLoading] = useState(false)
  const [explainError, setExplainError] = useState('')

  // ── Toast helper ──
  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }, [])

  // ── Scan handler ──
  const handleScan = useCallback(() => {
    setIsScanning(true)
    setActiveFilters({})
    setSearchQuery('')
    setSelectedWeek('all')
    setAiSummary('')
    setAiError('')
    setExplainText('')
    setExplainResult('')
    setExplainError('')

    // Use requestAnimationFrame to avoid blocking
    requestAnimationFrame(() => {
      try {
        const result = scanPage()
        setScanResult(result)

        const campusInfo = result.campusGroups.length > 0
          ? ` | ${result.campusGroups.length} weeks, ${result.campusGroups.reduce((a, g) => a + g.lessons.length, 0)} lessons`
          : ''
        showToast(`Found ${result.totalElements} elements with ${result.filters.length} filter${result.filters.length !== 1 ? 's' : ''}${campusInfo}`)
      } catch (e) {
        console.error('[UXE] Scan error:', e)
        showToast('Scan failed — check console for details')
      }
      setIsScanning(false)
    })
  }, [showToast])

  // ── Filter handler ──
  const handleFilterChange = useCallback(
    (key: string, value: string) => {
      setActiveFilters((prev) => {
        const next = { ...prev }
        if (value) next[key] = value
        else delete next[key]
        return next
      })
    },
    []
  )

  // ── Week filter handler ──
  const handleWeekChange = useCallback(
    (weekId: string) => {
      setSelectedWeek(weekId)
      if (scanResult?.campusGroups) {
        if (weekId === 'all') {
          clearWeekFilter(scanResult.campusGroups)
        } else {
          filterByWeek(scanResult.campusGroups, weekId)
        }
      }
    },
    [scanResult]
  )

  // ── Apply DOM filters when activeFilters or searchQuery change ──
  useEffect(() => {
    if (!scanResult) return

    const hasActiveFilters = Object.values(activeFilters).some(Boolean) || searchQuery.trim() !== ''
    if (hasActiveFilters) {
      // Create a temporary object to pass searchQuery check
      const extraFilters = { ...activeFilters, __search: searchQuery }
      const filtered = applyFilters(scanResult.items, extraFilters)
      applyDOMFilter(scanResult.items, filtered)
    } else {
      clearDOMFilter(scanResult.items)
    }
  }, [activeFilters, searchQuery, scanResult])

  // ── Clean up week filter on unmount or re-scan ──
  useEffect(() => {
    return () => {
      if (scanResult?.campusGroups) {
        clearWeekFilter(scanResult.campusGroups)
      }
    }
  }, [scanResult])

  // ── AI Summary handler ──
  const handleSummarize = useCallback(async () => {
    if (!scanResult?.hasTextContent) {
      showToast('No text content found to summarize')
      return
    }
    setIsAiLoading(true)
    setAiSummary('')
    setAiError('')
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'UXE_AI_REQUEST',
        action: 'summarize',
        content: scanResult.textContent,
      })
      if (response?.ok) {
        setAiSummary(response.output)
      } else {
        const errorMsg = response?.error || 'AI summary failed'
        console.error('[UXE] AI summary error:', errorMsg)
        setAiError(errorMsg)
        showToast('AI service temporarily unavailable')
      }
    } catch (e) {
      console.error('[UXE] AI summary exception:', e)
      setAiError('Could not reach AI service. Please try again.')
      showToast('Could not reach AI service')
    }
    setIsAiLoading(false)
  }, [scanResult, showToast])

  // ── Explain handler ──
  const handleExplain = useCallback(
    async (text: string) => {
      if (!text.trim()) {
        showToast('Select some text first to explain')
        return
      }
      setExplainText(text)
      setExplainResult('')
      setExplainError('')
      setIsExplainLoading(true)
      setIsOpen(true)
      try {
        const response = await chrome.runtime.sendMessage({
          type: 'UXE_AI_REQUEST',
          action: 'explain',
          content: text,
        })
        if (response?.ok) {
          setExplainResult(response.output)
        } else {
          const errorMsg = response?.error || 'AI explain failed'
          console.error('[UXE] AI explain error:', errorMsg)
          setExplainError(errorMsg)
          showToast('AI service temporarily unavailable')
        }
      } catch (e) {
        console.error('[UXE] AI explain exception:', e)
        setExplainError('Could not reach AI service. Please try again.')
        showToast('Could not reach AI service')
      }
      setIsExplainLoading(false)
    },
    [showToast]
  )

  // ── Listen for messages from background ──
  useEffect(() => {
    const handler = (
      message: { type: string; text?: string },
      _sender: chrome.runtime.MessageSender,
      sendResponse: (response: unknown) => void
    ) => {
      switch (message.type) {
        case 'UXE_TOGGLE_SIDEBAR':
          setIsOpen((prev) => !prev)
          sendResponse({ ok: true })
          break

        case 'UXE_SCAN_PAGE':
          setIsOpen(true)
          // Delay scan slightly so sidebar opens first
          setTimeout(() => handleScan(), 200)
          sendResponse({ ok: true })
          break

        case 'UXE_EXPLAIN_SELECTION':
          if (message.text) {
            handleExplain(message.text)
          }
          sendResponse({ ok: true })
          break

        case 'UXE_EXPLAIN_SELECTED_HOTKEY': {
          const selection = window.getSelection()?.toString().trim()
          if (selection) {
            handleExplain(selection)
          } else {
            showToast('Select some text first, then use the hotkey')
          }
          sendResponse({ ok: true })
          break
        }

        case 'UXE_GET_STATUS':
          sendResponse({
            ok: true,
            isOpen,
            hasScanned: !!scanResult,
            totalItems: scanResult?.totalElements || 0,
            filterCount: scanResult?.filters.length || 0,
          })
          break

        default:
          break
      }
    }

    chrome.runtime.onMessage.addListener(handler)
    return () => chrome.runtime.onMessage.removeListener(handler)
  }, [handleScan, handleExplain, showToast, isOpen, scanResult])

  return (
    <>
      <ToggleButton
        isOpen={isOpen}
        onClick={() => setIsOpen((v) => !v)}
        hasActiveFilters={Object.values(activeFilters).some(Boolean) || searchQuery.trim() !== '' || selectedWeek !== 'all'}
        onClearFilters={() => {
          setActiveFilters({})
          setSearchQuery('')
          setSelectedWeek('all')
          if (scanResult?.campusGroups) {
            clearWeekFilter(scanResult.campusGroups)
          }
        }}
      />

      <AnimatePresence>
        {isOpen && (
          <Sidebar
            scanResult={scanResult}
            isScanning={isScanning}
            activeFilters={activeFilters}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedWeek={selectedWeek}
            onWeekChange={handleWeekChange}
            aiSummary={aiSummary}
            isAiLoading={isAiLoading}
            aiError={aiError}
            explainText={explainText}
            explainResult={explainResult}
            isExplainLoading={isExplainLoading}
            explainError={explainError}
            onClose={() => setIsOpen(false)}
            onScan={handleScan}
            onFilterChange={handleFilterChange}
            onSummarize={handleSummarize}
            onExplain={handleExplain}
            showToast={showToast}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <div className="uxe-toast">{toast}</div>
        )}
      </AnimatePresence>
    </>
  )
}
