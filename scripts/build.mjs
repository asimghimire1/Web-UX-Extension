import { execSync } from 'child_process'
import { cpSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')

function run(cmd) {
  console.log(`\n▸ ${cmd}`)
  execSync(cmd, { cwd: root, stdio: 'inherit' })
}

console.log('🔨 Building Universal UX Enhancer...\n')

// Step 1: Build popup (clears dist/)
console.log('━━━ 1/3  Popup ━━━')
run('npx vite build')

// Step 2: Build content script (appends to dist/)
console.log('\n━━━ 2/3  Content Script ━━━')
run('npx vite build --mode content')

// Step 3: Build background worker (appends to dist/)
console.log('\n━━━ 3/3  Background Worker ━━━')
run('npx vite build --mode background')

// Step 4: Copy manifest.json
const manifestSrc = resolve(root, 'public', 'manifest.json')
const manifestDest = resolve(root, 'dist', 'manifest.json')
cpSync(manifestSrc, manifestDest)
console.log('\n✓ Copied manifest.json')

// Step 5: Create icons directory and generate simple icons
const iconsDir = resolve(root, 'dist', 'icons')
if (!existsSync(iconsDir)) mkdirSync(iconsDir, { recursive: true })

// Copy icon if exists in public/icons
const publicIcons = resolve(root, 'public', 'icons')
if (existsSync(publicIcons)) {
  cpSync(publicIcons, iconsDir, { recursive: true })
  console.log('✓ Copied icons')
}

console.log('\n✅ Build complete! Load dist/ folder in chrome://extensions\n')
