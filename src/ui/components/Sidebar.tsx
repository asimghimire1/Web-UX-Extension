import { motion } from 'framer-motion'
import type { ScanResult, ActiveFilters } from '../../types'
import FilterPanel from './FilterPanel'
import AISummary from './AISummary'
import ExplainPanel from './ExplainPanel'
import BatchActions from './BatchActions'
import ScanResults from './ScanResults'

interface SidebarProps {
  scanResult: ScanResult | null
  isScanning: boolean
  activeFilters: ActiveFilters
  searchQuery: string
  setSearchQuery: (query: string) => void
  selectedWeek: string
  onWeekChange: (weekId: string) => void
  aiSummary: string
  isAiLoading: boolean
  aiError: string
  explainText: string
  explainResult: string
  isExplainLoading: boolean
  explainError: string
  onClose: () => void
  onScan: () => void
  onFilterChange: (key: string, value: string) => void
  onSummarize: () => void
  onExplain: (text: string) => void
  showToast: (msg: string) => void
}

export default function Sidebar({
  scanResult,
  isScanning,
  activeFilters,
  searchQuery,
  setSearchQuery,
  selectedWeek,
  onWeekChange,
  aiSummary,
  isAiLoading,
  aiError,
  explainText,
  explainResult,
  isExplainLoading,
  explainError,
  onClose,
  onScan,
  onFilterChange,
  onSummarize,
  onExplain,
  showToast,
}: SidebarProps) {
  const hasScanned = !!scanResult
  const hasFilters = scanResult && scanResult.filters.length > 0
  const hasItems = scanResult && scanResult.totalElements > 0
  const hasCampusGroups = scanResult && scanResult.campusGroups.length > 0

  return (
    <motion.aside
      className="uxe-sidebar"
      initial={{ x: 380 }}
      animate={{ x: 0 }}
      exit={{ x: 380 }}
      transition={{ type: 'spring', damping: 28, stiffness: 300, mass: 0.8 }}
    >
      {/* Header */}
      <div className="uxe-header">
        <div className="uxe-header-left">
          <div className="uxe-logo">UX</div>
          <h2>Web UX</h2>
        </div>
        <button className="uxe-close-btn" onClick={onClose} aria-label="Close sidebar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="uxe-content">
        {/* Action Bar */}
        <div className="uxe-actions-bar">
          <button
            className={`uxe-btn ${hasScanned ? '' : 'uxe-btn-primary'} uxe-btn-block`}
            onClick={onScan}
            disabled={isScanning}
          >
            {isScanning ? (
              <>
                <span className="uxe-spinner" />
                Scanning...
              </>
            ) : hasScanned ? (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3"/></svg>
                Re-scan Page
              </>
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                Scan This Page
              </>
            )}
          </button>
        </div>

        {/* Not Scanned Yet */}
        {!hasScanned && !isScanning && (
          <div className="uxe-empty-state">
            <div className="uxe-empty-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/>
                <path d="m21 21-4.3-4.3"/>
                <path d="M11 8v6M8 11h6"/>
              </svg>
            </div>
            <h3>Ready to Scan</h3>
            <p>Click "Scan This Page" or press <kbd>Ctrl+Shift+X</kbd> to analyze the page structure and unlock smart features.</p>
          </div>
        )}

        {/* Scan Results Summary */}
        {hasScanned && !isScanning && (
          <>
            {/* Page Info */}
            <div className="uxe-scan-summary">
              <div className="uxe-scan-summary-row">
                <span className="uxe-stat accent">{scanResult.totalElements} elements</span>
                <span className="uxe-stat">{scanResult.filters.length} filters</span>
                <span className="uxe-stat">{scanResult.pageType}</span>
              </div>
              {hasCampusGroups && (
                <div className="uxe-scan-summary-row">
                  <span className="uxe-stat success">
                    {scanResult.campusGroups.length} weeks
                  </span>
                  <span className="uxe-stat">
                    {scanResult.campusGroups.reduce((a, g) => a + g.lessons.length, 0)} lessons
                  </span>
                  <span className="uxe-stat success">
                    {scanResult.campusGroups.reduce((a, g) => a + g.lessons.filter(l => l.completed).length, 0)} done
                  </span>
                </div>
              )}
            </div>

            {/* Search Input */}
            <div className="uxe-section" style={{ marginTop: '4px' }}>
              <input
                className="uxe-input"
                placeholder="Search precise keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Week Filter (campus pages) */}
            {hasCampusGroups && (
              <motion.div
                className="uxe-section"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
              >
                <div className="uxe-section-title">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  Week Filter
                  {selectedWeek !== 'all' && (
                    <span className="uxe-stat accent">Active</span>
                  )}
                </div>
                <select
                  className="uxe-select"
                  value={selectedWeek}
                  onChange={(e) => onWeekChange(e.target.value)}
                >
                  <option value="all">
                    All Weeks ({scanResult.campusGroups.reduce((a, g) => a + g.lessons.length, 0)} lessons)
                  </option>
                  {scanResult.campusGroups.map((g) => {
                    const completed = g.lessons.filter(l => l.completed).length
                    return (
                      <option key={g.id} value={g.id}>
                        {g.name} — {g.lessons.length} lessons ({completed} done)
                      </option>
                    )
                  })}
                </select>
                {selectedWeek !== 'all' && (
                  <button
                    className="uxe-btn uxe-btn-sm uxe-btn-danger"
                    onClick={() => onWeekChange('all')}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                    Clear week filter
                  </button>
                )}
              </motion.div>
            )}

            {/* Dynamic Filters */}
            {hasFilters && (
              <FilterPanel
                filters={scanResult.filters}
                activeFilters={activeFilters}
                onChange={onFilterChange}
                totalItems={scanResult.totalElements}
                filteredCount={
                  Object.values(activeFilters).some(Boolean) || searchQuery.trim() !== ''
                    ? scanResult.items.filter((item) => {
                        if (searchQuery && !item.text.toLowerCase().includes(searchQuery.toLowerCase())) return false
                        for (const [k, v] of Object.entries(activeFilters)) {
                          if (v && item.attributes[k] !== v) return false
                        }
                        return true
                      }).length
                    : scanResult.totalElements
                }
              />
            )}

            {/* Batch Actions */}
            {scanResult.hasBatchActions && (
              <BatchActions
                batchActionType={scanResult.batchActionType}
                campusGroups={scanResult.campusGroups}
                selectedWeek={selectedWeek}
                showToast={showToast}
              />
            )}

            {/* AI Summary */}
            {scanResult.hasTextContent && (
              <AISummary
                summary={aiSummary}
                isLoading={isAiLoading}
                error={aiError}
                onSummarize={onSummarize}
              />
            )}

            {/* Scan Results */}
            {hasItems && (
              <ScanResults 
                items={scanResult.items} 
                activeFilters={{ ...activeFilters, __search: searchQuery }}
                onClose={onClose} 
              />
            )}
          </>
        )}

        {/* Explain Panel (always available if we have text) */}
        {(explainText || explainResult || explainError) && (
          <ExplainPanel
            sourceText={explainText}
            result={explainResult}
            isLoading={isExplainLoading}
            error={explainError}
            onRetry={() => explainText && onExplain(explainText)}
          />
        )}
      </div>
    </motion.aside>
  )
}
