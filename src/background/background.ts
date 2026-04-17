/**
 * Background Service Worker
 * ─────────────────────────
 * Handles:
 *  - Context menu ("Explain with UX Enhancer")
 *  - Keyboard command routing
 *  - AI API proxy (for content script)
 *  - API key management
 */

import { summarizeContent, explainText, setApiKey, getStoredApiKey } from '../utils/api'

/* ── Context Menu ── */
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'explain-selection',
    title: 'Explain with Web UX',
    contexts: ['selection'],
  })
  console.log('[UXE] Context menu created')
})

/* ── Context Menu Click Handler ── */
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'explain-selection') return
  if (!info.selectionText || !tab?.id) return

  try {
    await chrome.tabs.sendMessage(tab.id, {
      type: 'UXE_EXPLAIN_SELECTION',
      text: info.selectionText,
    })
  } catch (e) {
    console.warn('[UXE] Could not send to tab:', e)
  }
})

/* ── Keyboard Commands ── */
chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) return

  const messageMap: Record<string, { type: string; [k: string]: unknown }> = {
    'toggle-sidebar': { type: 'UXE_TOGGLE_SIDEBAR' },
    'scan-page': { type: 'UXE_SCAN_PAGE' },
    'explain-selected': { type: 'UXE_EXPLAIN_SELECTED_HOTKEY' },
  }

  const message = messageMap[command]
  if (!message) return

  try {
    await chrome.tabs.sendMessage(tab.id, message)
  } catch (e) {
    console.warn('[UXE] Could not send command to tab:', e)
  }
})

/* ── Message Router (AI proxy + settings) ── */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  // AI API Proxy
  if (message.type === 'UXE_AI_REQUEST') {
    const { action, content } = message

    const handler = async () => {
      try {
        let output: string
        if (action === 'summarize') {
          output = await summarizeContent(content)
        } else if (action === 'explain') {
          output = await explainText(content)
        } else {
          sendResponse({ ok: false, error: 'Unknown AI action' })
          return
        }
        sendResponse({ ok: true, output })
      } catch (e) {
        const errorMsg = e instanceof Error ? e.message : 'AI request failed'
        console.error('[UXE] AI error:', errorMsg)
        sendResponse({ ok: false, error: errorMsg })
      }
    }

    handler()
    return true // Keep message channel open for async response
  }

  // Set API Key
  if (message.type === 'UXE_SET_API_KEY') {
    setApiKey(message.key || '')
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }))
    return true
  }

  // Get API Key (for displaying in settings)
  if (message.type === 'UXE_GET_API_KEY') {
    getStoredApiKey()
      .then((key) => sendResponse({ ok: true, key }))
      .catch(() => sendResponse({ ok: true, key: '' }))
    return true
  }

  return false
})
