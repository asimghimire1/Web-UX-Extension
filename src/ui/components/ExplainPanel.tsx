import { motion } from 'framer-motion'

interface ExplainPanelProps {
  sourceText: string
  result: string
  isLoading: boolean
  error: string
  onRetry: () => void
}

export default function ExplainPanel({ sourceText, result, isLoading, error, onRetry }: ExplainPanelProps) {
  return (
    <motion.div
      className="uxe-section"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 }}
    >
      <div className="uxe-section-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        Explain Selected
        <span className="uxe-hotkey">
          <kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>C</kbd>
        </span>
      </div>

      {sourceText && (
        <div className="uxe-explain-source">
          "{sourceText.length > 200 ? sourceText.slice(0, 200) + '…' : sourceText}"
        </div>
      )}

      {isLoading && (
        <div className="uxe-loading">
          <span className="uxe-spinner" />
          Explaining...
        </div>
      )}

      {/* Error state with retry */}
      {error && !isLoading && (
        <div className="uxe-ai-panel" style={{ borderColor: 'var(--error-light)' }}>
          <div style={{ fontSize: '12px', color: 'var(--error)', marginBottom: '8px', lineHeight: 1.5 }}>
            ⚠ AI service temporarily unavailable
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '10px' }}>
            {error}
          </div>
          <button className="uxe-btn uxe-btn-sm" onClick={onRetry}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
              <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3"/>
            </svg>
            Retry
          </button>
        </div>
      )}

      {result && !isLoading && (
        <div className="uxe-ai-panel">
          <div className="uxe-ai-output">{result}</div>
          <div style={{ marginTop: 8 }}>
            <button className="uxe-btn uxe-btn-sm" onClick={onRetry}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3"/>
              </svg>
              Re-explain
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}
