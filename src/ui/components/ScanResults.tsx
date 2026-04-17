import { useMemo } from 'react'
import { motion } from 'framer-motion'
import type { ScannedItem, ActiveFilters } from '../../types'
import { applyFilters } from '../../utils/scanner'

interface ScanResultsProps {
  items: ScannedItem[]
  activeFilters: ActiveFilters
  onClose: () => void
}

export default function ScanResults({ items, activeFilters, onClose }: ScanResultsProps) {
  const displayed = useMemo(() => {
    const hasFilters = Object.values(activeFilters).some(Boolean)
    const list = hasFilters ? applyFilters(items, activeFilters) : items
    return list.slice(0, 20)
  }, [items, activeFilters])

  const handleScrollTo = (item: ScannedItem) => {
    item.element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    // Briefly highlight the element
    item.element.style.outline = '2px solid #3b82f6'
    item.element.style.outlineOffset = '2px'
    setTimeout(() => {
      item.element.style.outline = ''
      item.element.style.outlineOffset = ''
    }, 2000)
    onClose()
  }

  return (
    <motion.div
      className="uxe-section"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25 }}
    >
      <div className="uxe-section-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="8" y1="6" x2="21" y2="6" />
          <line x1="8" y1="12" x2="21" y2="12" />
          <line x1="8" y1="18" x2="21" y2="18" />
          <line x1="3" y1="6" x2="3.01" y2="6" />
          <line x1="3" y1="12" x2="3.01" y2="12" />
          <line x1="3" y1="18" x2="3.01" y2="18" />
        </svg>
        Detected Items
        <span className="uxe-stat">{displayed.length}{items.length > 20 ? `/${items.length}` : ''}</span>
      </div>

      <div className="uxe-results-list">
        {displayed.map((item) => (
          <button
            key={item.id}
            className="uxe-result-item"
            onClick={() => handleScrollTo(item)}
            title={`Click to scroll to: ${item.title}`}
          >
            <span className="uxe-result-item-text">{item.title}</span>
            {Object.entries(item.attributes).slice(0, 1).map(([key, val]) => (
              <span key={key} className="uxe-result-item-badge">
                {val}
              </span>
            ))}
          </button>
        ))}
      </div>

      {items.length > 20 && (
        <div style={{ textAlign: 'center', fontSize: 11, color: '#94a3b8', padding: '4px 0' }}>
          Showing {displayed.length} of {items.length} items
        </div>
      )}
    </motion.div>
  )
}
