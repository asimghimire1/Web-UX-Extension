/**
 * Popup App
 * ─────────
 * Extension popup when clicking the toolbar icon.
 * Shows status, quick actions, and keyboard shortcuts.
 */

import { useState, useEffect, useCallback } from 'react'

async function getActiveTabId(): Promise<number | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  return tab?.id
}

async function sendToTab(message: Record<string, unknown>) {
  const tabId = await getActiveTabId()
  if (!tabId) throw new Error('No active tab')
  return chrome.tabs.sendMessage(tabId, message)
}

export default function PopupApp() {
  const [status, setStatus] = useState<'checking' | 'active' | 'inactive'>('checking')
  const [info, setInfo] = useState({ totalItems: 0, filterCount: 0, hasScanned: false })
  const [toast, setToast] = useState('')

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 2500)
  }, [])

  // Check status on mount
  useEffect(() => {
    const check = async () => {
      try {
        const response = await sendToTab({ type: 'UXE_GET_STATUS' })
        if (response?.ok) {
          setStatus('active')
          setInfo({
            totalItems: response.totalItems || 0,
            filterCount: response.filterCount || 0,
            hasScanned: response.hasScanned || false,
          })
        } else {
          setStatus('inactive')
        }
      } catch {
        setStatus('inactive')
      }
    }
    check()
  }, [])

  const handleToggleSidebar = async () => {
    try {
      await sendToTab({ type: 'UXE_TOGGLE_SIDEBAR' })
      showToast('Sidebar toggled')
      window.close()
    } catch {
      showToast('Reload the tab first')
    }
  }

  const handleScanPage = async () => {
    try {
      await sendToTab({ type: 'UXE_SCAN_PAGE' })
      showToast('Scanning started')
      window.close()
    } catch {
      showToast('Reload the tab first')
    }
  }

  const handleExplainSelected = async () => {
    try {
      const tabId = await getActiveTabId()
      if (!tabId) return
      const [result] = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => window.getSelection()?.toString() || '',
      })
      const selectedText = String(result?.result ?? '')
      if (!selectedText.trim()) {
        showToast('Select text on the page first')
        return
      }
      await sendToTab({ type: 'UXE_EXPLAIN_SELECTION', text: selectedText })
      window.close()
    } catch {
      showToast('Reload the tab first')
    }
  }

  return (
    <main className="popup">
      {/* Header */}
      <div className="popup-header">
        <div className="popup-logo">UX</div>
        <div className="popup-header-text">
          <h1>Web UX</h1>
          <p>DOM intelligence + dynamic UX</p>
        </div>
      </div>

      <div className="popup-content">
        {/* Status */}
        <div className="popup-status">
          <span className={`popup-status-dot ${status === 'active' ? 'active' : 'inactive'}`} />
          {status === 'checking' && 'Checking connection...'}
          {status === 'active' && (
            info.hasScanned
              ? `Active — ${info.totalItems} elements, ${info.filterCount} filters`
              : 'Connected — not yet scanned'
          )}
          {status === 'inactive' && 'Reload this tab to activate'}
        </div>

        {/* Actions */}
        <div className="popup-section">
          <div className="popup-section-title">Quick Actions</div>

          <button className="popup-btn popup-btn-primary" onClick={handleScanPage}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/>
              <path d="m21 21-4.3-4.3"/>
            </svg>
            Scan Page
            <span className="popup-btn-desc">Ctrl+Shift+X</span>
          </button>

          <button className="popup-btn" onClick={handleToggleSidebar}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <line x1="15" y1="3" x2="15" y2="21"/>
            </svg>
            Toggle Sidebar
            <span className="popup-btn-desc">Ctrl+Shift+Z</span>
          </button>

          <button className="popup-btn" onClick={handleExplainSelected}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Explain Selected Text
            <span className="popup-btn-desc">Ctrl+Shift+C</span>
          </button>
        </div>

        <div className="popup-divider" />

        {/* Keyboard Shortcuts */}
        <div className="popup-section">
          <div className="popup-section-title">Keyboard Shortcuts</div>
          <div className="popup-shortcuts">
            <div className="popup-shortcut">
              <span>Toggle Sidebar</span>
              <div className="popup-shortcut-keys">
                <kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>Z</kbd>
              </div>
            </div>
            <div className="popup-shortcut">
              <span>Scan Page</span>
              <div className="popup-shortcut-keys">
                <kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>X</kbd>
              </div>
            </div>
            <div className="popup-shortcut">
              <span>Explain Selected</span>
              <div className="popup-shortcut-keys">
                <kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>C</kbd>
              </div>
            </div>
            <div className="popup-shortcut">
              <span>Right-click menu</span>
              <div className="popup-shortcut-keys">
                <kbd>Select → Right-click</kbd>
              </div>
            </div>
          </div>
        </div>

        {/* Toast */}
        {toast && <div className="popup-toast">{toast}</div>}
      </div>

      {/* Footer */}
      <div className="popup-footer">
        v1.0.0 • Works on all websites
      </div>
    </main>
  )
}
