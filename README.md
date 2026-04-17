# Universal UX Enhancer (Chrome Extension, MV3)

Universal UX Enhancer injects a compact sidebar into websites and adds:

- Smart search and fuzzy result highlighting
- Dynamic filters (category/date/price/keyword)
- Clean mode to hide noisy UI elements
- AI summary and selected-text explanation (OpenAI Responses API)
- Accessibility controls (font and contrast)
- Repetitive action helper for user-confirmed bulk clicks

## Tech Stack

- Vite + React + TypeScript
- Framer Motion
- Fuse.js
- Lodash
- Manifest V3 content script + background service worker
- Shadow DOM injection

## Setup

1. Install dependencies:

```bash
npm install
```

2. Build the extension:

```bash
npm run build
```

3. Load in Chrome:
   - Open `chrome://extensions`
   - Enable **Developer mode**
   - Click **Load unpacked**
   - Select the `dist` folder

## Usage

- Open sidebar from the right-edge arrow.
- Or press hotkey: `Alt + Shift + U`.
- Enter your OpenAI API key in panel and click **Save key**.
- Use search and filters to highlight and navigate matching content.
- Use **AI summary** or select text then click **Explain selection**.
- Use **Bulk lesson action** only on pages you own/control after confirming prompt.

## Notes

- Extension runs on all URLs by default.
- Some websites may block script-driven actions based on site policy.
- Clean mode is fully reversible via toggle.
