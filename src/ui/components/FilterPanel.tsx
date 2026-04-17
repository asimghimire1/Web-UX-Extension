import { motion } from 'framer-motion'
import type { FilterDef, ActiveFilters } from '../../types'

interface FilterPanelProps {
  filters: FilterDef[]
  activeFilters: ActiveFilters
  onChange: (key: string, value: string) => void
  totalItems: number
  filteredCount: number
}

export default function FilterPanel({
  filters,
  activeFilters,
  onChange,
  totalItems,
  filteredCount,
}: FilterPanelProps) {
  const hasActiveFilters = Object.values(activeFilters).some(Boolean)

  return (
    <motion.div
      className="uxe-section"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
    >
      <div className="uxe-section-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>
        Dynamic Filters
        {hasActiveFilters && (
          <span className="uxe-stat accent">
            {filteredCount}/{totalItems}
          </span>
        )}
      </div>

      <div className={`uxe-filter-grid ${filters.length === 1 ? 'single' : ''}`}>
        {filters.map((filter) => (
          <select
            key={filter.key}
            className="uxe-select"
            value={activeFilters[filter.key] || ''}
            onChange={(e) => onChange(filter.key, e.target.value)}
          >
            <option value="">All {filter.label}</option>
            {filter.values.map((val) => (
              <option key={val} value={val}>
                {val}
              </option>
            ))}
          </select>
        ))}
      </div>

      {hasActiveFilters && (
        <button
          className="uxe-btn uxe-btn-sm uxe-btn-danger"
          onClick={() => {
            filters.forEach((f) => onChange(f.key, ''))
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
          Clear all filters
        </button>
      )}
    </motion.div>
  )
}
