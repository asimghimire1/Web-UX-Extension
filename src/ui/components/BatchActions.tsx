import { useState, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  getCompletionElements,
  markAllComplete,
  markAllIncomplete,
  deepMarkAction,
} from '../../utils/scanner'
import type { ScanResult, CampusLessonGroup } from '../../types'

interface BatchActionsProps {
  batchActionType: ScanResult['batchActionType']
  campusGroups?: CampusLessonGroup[]
  selectedWeek: string
  showToast: (msg: string) => void
}

// In-sidebar confirmation state
interface ConfirmState {
  action: 'complete' | 'incomplete'
  count: number
  scope: string
  urls: string[]
}

export default function BatchActions({ batchActionType, campusGroups, selectedWeek, showToast }: BatchActionsProps) {
  const [isRunning, setIsRunning] = useState(false)
  const [status, setStatus] = useState('')
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)

  const hasDeepGroups = campusGroups && campusGroups.length > 0

  // Derive the selected group's lessons
  const activeGroup = useMemo(() => {
    if (!hasDeepGroups) return null
    if (selectedWeek === 'all') return null
    return campusGroups!.find((g) => g.id === selectedWeek) || null
  }, [hasDeepGroups, campusGroups, selectedWeek])

  // Get lesson stats for current selection
  const lessonStats = useMemo(() => {
    if (!hasDeepGroups) return { total: 0, completed: 0, incomplete: 0 }
    const groups = activeGroup ? [activeGroup] : campusGroups!
    const total = groups.reduce((a, g) => a + g.lessons.length, 0)
    const completed = groups.reduce((a, g) => a + g.lessons.filter((l) => l.completed).length, 0)
    return { total, completed, incomplete: total - completed }
  }, [hasDeepGroups, campusGroups, activeGroup])

  // ─── Shallow completion (on-page checkboxes) ───
  const handleShallowComplete = useCallback(async () => {
    const { incomplete } = getCompletionElements()
    if (incomplete.length === 0) {
      showToast('No incomplete items found on page')
      return
    }
    setIsRunning(true)
    setStatus(`Completing ${incomplete.length} items...`)
    try {
      const count = await markAllComplete()
      setStatus(`✓ Marked ${count} complete`)
      showToast(`Marked ${count} items as complete`)
    } catch {
      setStatus('Failed')
    }
    setIsRunning(false)
  }, [showToast])

  const handleShallowIncomplete = useCallback(async () => {
    const { complete } = getCompletionElements()
    if (complete.length === 0) {
      showToast('No completed items found on page')
      return
    }
    setIsRunning(true)
    setStatus(`Resetting ${complete.length} items...`)
    try {
      const count = await markAllIncomplete()
      setStatus(`✓ Reset ${count} items`)
      showToast(`Reset ${count} items`)
    } catch {
      setStatus('Failed')
    }
    setIsRunning(false)
  }, [showToast])

  // ─── Request deep action (show in-sidebar confirmation first) ───
  const requestDeepAction = useCallback((action: 'complete' | 'incomplete') => {
    if (!campusGroups) return

    const groups = activeGroup ? [activeGroup] : campusGroups

    // Filter URLs based on action
    const targetUrls = action === 'complete'
      ? groups.flatMap((g) => g.lessons.filter((l) => !l.completed).map((l) => l.href))
      : groups.flatMap((g) => g.lessons.filter((l) => l.completed).map((l) => l.href))

    if (targetUrls.length === 0) {
      showToast(
        action === 'complete'
          ? 'All lessons are already completed!'
          : 'No completed lessons to reset.'
      )
      return
    }

    const scopeLabel = activeGroup ? activeGroup.name : 'All Weeks'
    setConfirm({ action, count: targetUrls.length, scope: scopeLabel, urls: targetUrls })
  }, [campusGroups, activeGroup, showToast])

  // ─── Execute confirmed deep action ───
  const executeDeepAction = useCallback(async () => {
    if (!confirm) return
    const { action, urls } = confirm
    setConfirm(null) // close confirmation

    setIsRunning(true)
    setStatus('Initializing deep batch processor...')
    try {
      const count = await deepMarkAction(urls, action, setStatus)
      setStatus(`✓ Done! Processed ${count}/${urls.length} lessons.`)
      showToast(`Successfully processed ${count} lessons!`)
      // Reload after a brief delay to show updated completion status
      if (count > 0) {
        setStatus(`✓ Done! Processed ${count}/${urls.length} — reloading page...`)
        setTimeout(() => window.location.reload(), 2500)
      }
    } catch (e) {
      console.error('[UXE] Deep batch error:', e)
      setStatus('Failed during deep process — check console')
    }
    setIsRunning(false)
  }, [confirm, showToast])

  // ─── Determine which UI to show ───
  const showCheckboxUI = !hasDeepGroups && batchActionType === 'checkboxes'

  return (
    <motion.div
      className="uxe-section"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
    >
      <div className="uxe-section-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
        </svg>
        Bulk Actions
        {batchActionType === 'campus-lessons' && (
          <span className="uxe-stat success">Campus</span>
        )}
      </div>

      {/* ─── In-sidebar Confirmation Dialog ─── */}
      <AnimatePresence>
        {confirm && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            style={{
              padding: '14px',
              background: confirm.action === 'complete' ? 'var(--success-light)' : 'var(--error-light)',
              borderRadius: '8px',
              border: `2px solid ${confirm.action === 'complete' ? 'var(--success)' : 'var(--error)'}`,
            }}
          >
            <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px', color: 'var(--text)' }}>
              Confirm Action
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '12px', lineHeight: 1.5 }}>
              Mark <strong>{confirm.count}</strong> lesson{confirm.count > 1 ? 's' : ''} as <strong>{confirm.action}</strong> from <strong>{confirm.scope}</strong>?
              <br />
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Each lesson page will be loaded in the background and processed sequentially.
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="uxe-btn uxe-btn-sm"
                onClick={() => setConfirm(null)}
                style={{ flex: 1 }}
              >
                Cancel
              </button>
              <button
                className={`uxe-btn uxe-btn-sm ${confirm.action === 'complete' ? 'uxe-btn-success' : 'uxe-btn-danger'}`}
                onClick={executeDeepAction}
                style={{ flex: 1 }}
              >
                {confirm.action === 'complete' ? '✓ ' : '✕ '}
                Yes, {confirm.action === 'complete' ? 'Complete' : 'Reset'} All
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!confirm && hasDeepGroups ? (
        <div style={{ padding: '12px', background: 'var(--accent-light)', borderLeft: '3px solid var(--accent)', borderRadius: '4px' }}>
          {/* Scope label */}
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent-text)', marginBottom: '8px' }}>
            {activeGroup
              ? `${activeGroup.name} — ${activeGroup.lessons.length} lessons`
              : `All Weeks — ${lessonStats.total} lessons`
            }
          </div>

          {/* Lesson stats */}
          <div className="uxe-scan-summary-row" style={{ marginBottom: '10px' }}>
            <span className="uxe-stat success">{lessonStats.completed} done</span>
            <span className="uxe-stat">{lessonStats.incomplete} remaining</span>
          </div>

          {/* Per-lesson list (collapsed, for selected week only) */}
          {activeGroup && activeGroup.lessons.length <= 20 && (
            <div style={{ marginBottom: '10px', maxHeight: '200px', overflowY: 'auto' }}>
              {activeGroup.lessons.map((lesson, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 0',
                    fontSize: '11px',
                    color: lesson.completed ? 'var(--success)' : 'var(--text-secondary)',
                    borderBottom: '1px solid var(--border-light)',
                  }}
                >
                  <span style={{ flexShrink: 0 }}>{lesson.completed ? '✓' : '○'}</span>
                  <span style={{
                    flex: 1,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    textDecoration: lesson.completed ? 'line-through' : 'none',
                  }}>
                    {lesson.title}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Action buttons */}
          <div className="uxe-batch-grid">
            <button
              className="uxe-btn uxe-btn-success"
              onClick={() => requestDeepAction('complete')}
              disabled={isRunning || lessonStats.incomplete === 0}
            >
              {isRunning ? <span className="uxe-spinner"/> : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              )}
              {isRunning ? 'Processing...' : 'Mark Complete'}
            </button>
            <button
              className="uxe-btn uxe-btn-danger"
              onClick={() => requestDeepAction('incomplete')}
              disabled={isRunning || lessonStats.completed === 0}
            >
              {isRunning ? <span className="uxe-spinner"/> : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              )}
              {isRunning ? 'Processing...' : 'Mark Incomplete'}
            </button>
          </div>
        </div>
      ) : !confirm && showCheckboxUI ? (
        /* Standard generic checkboxes fallback UI */
        <div className="uxe-scan-summary">
          <div className="uxe-scan-summary-row">
            <span className="uxe-stat success">checkboxes detected</span>
          </div>
          
          <div className="uxe-batch-grid">
            <button
              className="uxe-btn uxe-btn-success"
              onClick={handleShallowComplete}
              disabled={isRunning}
            >
              Mark All Complete
            </button>
            <button
              className="uxe-btn uxe-btn-danger"
              onClick={handleShallowIncomplete}
              disabled={isRunning}
            >
              Mark All Incomplete
            </button>
          </div>
        </div>
      ) : null}

      {status && (
        <div className="uxe-batch-status" style={{ marginTop: '8px' }}>{status}</div>
      )}
    </motion.div>
  )
}
