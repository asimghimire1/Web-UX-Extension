import { motion } from 'framer-motion'

interface ToggleButtonProps {
  isOpen: boolean
  onClick: () => void
  hasActiveFilters: boolean
  onClearFilters: () => void
}

export default function ToggleButton({ isOpen, onClick, hasActiveFilters, onClearFilters }: ToggleButtonProps) {
  return (
    <>
      <motion.button
      className={`uxe-toggle-btn ${isOpen ? 'is-open' : ''}`}
      onClick={onClick}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      aria-label="Toggle UX Enhancer sidebar"
      title="UX Enhancer (Ctrl+Shift+Z)"
      style={isOpen ? { right: 380 } : undefined}
      animate={isOpen ? { right: 380 } : { right: 0 }}
      transition={{ type: 'spring', damping: 28, stiffness: 300, mass: 0.8 }}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M15 18l-6-6 6-6" />
      </svg>
      </motion.button>

      {/* Clear Filters Button (small x) */}
      {!isOpen && hasActiveFilters && (
        <motion.button
          className="uxe-clear-filters-btn"
          onClick={onClearFilters}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          aria-label="Clear active filters"
          title="Clear Filters"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </motion.button>
      )}
    </>
  )
}
