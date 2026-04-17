import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig(({ mode }) => {
  // Content script build (IIFE, self-contained)
  if (mode === 'content') {
    return {
      plugins: [react()],
      define: {
        'process.env.NODE_ENV': '"production"',
      },
      build: {
        emptyOutDir: false,
        outDir: 'dist',
        target: 'es2020',
        minify: true,
        cssMinify: true,
        rollupOptions: {
          input: resolve(__dirname, 'src/content/contentScript.tsx'),
          output: {
            format: 'iife',
            entryFileNames: 'content.js',
            assetFileNames: 'content[extname]',
            inlineDynamicImports: true,
          },
        },
      },
    }
  }

  // Background service worker build (IIFE)
  if (mode === 'background') {
    return {
      plugins: [],
      define: {
        'process.env.NODE_ENV': '"production"',
      },
      build: {
        emptyOutDir: false,
        outDir: 'dist',
        target: 'es2020',
        minify: true,
        rollupOptions: {
          input: resolve(__dirname, 'src/background/background.ts'),
          output: {
            format: 'iife',
            entryFileNames: 'background.js',
            inlineDynamicImports: true,
          },
        },
      },
    }
  }

  // Default: Popup build (standard HTML entry)
  return {
    plugins: [react()],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'es2020',
      rollupOptions: {
        input: {
          popup: resolve(__dirname, 'popup.html'),
        },
        output: {
          entryFileNames: 'assets/[name].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name][extname]',
        },
      },
    },
  }
})
