/**
 * Content Script Entry Point
 * ──────────────────────────
 * Mounts React sidebar into Shadow DOM for full CSS isolation.
 * All UI lives inside the shadow root — zero CSS conflicts with host page.
 */

import { createRoot } from 'react-dom/client'
import App from '../ui/App'
// @ts-ignore — Vite ?inline import returns CSS as string
import sidebarStyles from '../ui/styles/sidebar.css?inline'

const HOST_ID = 'uxe-shadow-host'

function init() {
  // Prevent double-init
  if (document.getElementById(HOST_ID)) return

  // Inject Google Fonts into host page (needed for @font-face to work)
  if (!document.querySelector('link[data-uxe-font]')) {
    const fontLink = document.createElement('link')
    fontLink.rel = 'stylesheet'
    fontLink.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap'
    fontLink.setAttribute('data-uxe-font', '1')
    document.head.appendChild(fontLink)
  }

  // Create shadow host
  const host = document.createElement('div')
  host.id = HOST_ID
  host.style.cssText = [
    'all: initial',
    'position: fixed',
    'top: 0',
    'right: 0',
    'bottom: 0',
    'left: 0',
    'z-index: 2147483647',
    'pointer-events: none',
    'font-family: Inter, system-ui, -apple-system, sans-serif',
  ].join('; ')

  document.documentElement.appendChild(host)

  // Create shadow root
  const shadow = host.attachShadow({ mode: 'open' })

  // Inject font import + compiled styles into shadow DOM
  const style = document.createElement('style')
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
    ${sidebarStyles}
  `
  shadow.appendChild(style)

  // Create React mount point
  const mountPoint = document.createElement('div')
  mountPoint.id = 'uxe-app'
  shadow.appendChild(mountPoint)

  // Mount React
  createRoot(mountPoint).render(<App />)
}

// Initialize
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init)
} else {
  init()
}
