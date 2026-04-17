import { motion } from 'framer-motion'

interface AISummaryProps {
  summary: string
  isLoading: boolean
  error: string
  onSummarize: () => void
}

export default function AISummary({ summary, isLoading, error, onSummarize }: AISummaryProps) {
  return (
    <motion.div
      className="uxe-section"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
    >
      <div className="uxe-section-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2a4 4 0 0 1 4 4c0 1.95-1.4 3.57-3.24 3.92L12 10v2" />
          <path d="M12 16h.01" />
          <circle cx="12" cy="12" r="10" />
        </svg>
        AI Summary
      </div>

      {!summary && !isLoading && !error && (
        <button className="uxe-btn uxe-btn-block" onClick={onSummarize}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <line x1="10" y1="9" x2="8" y2="9" />
          </svg>
          Generate Summary
        </button>
      )}

      {isLoading && (
        <div className="uxe-loading">
          <span className="uxe-spinner" />
          Generating summary...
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
          <button className="uxe-btn uxe-btn-sm" onClick={onSummarize}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
              <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3"/>
            </svg>
            Retry
          </button>
        </div>
      )}

      {summary && !isLoading && (
        <div className="uxe-ai-panel">
          <div className="uxe-ai-output">{summary}</div>
          <div style={{ marginTop: 8 }}>
            <button className="uxe-btn uxe-btn-sm" onClick={onSummarize}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3"/>
              </svg>
              Regenerate
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}
