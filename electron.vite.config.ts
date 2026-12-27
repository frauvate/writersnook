import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import { notices } from './notices'

// Yalnızca derlenmiş sürümde: geliştirme sunucusu satır içi betik ve websocket kullanır.
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content:
          "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: nook-image:"
      }
    }
  ]
}

export default defineConfig({
  main: { plugins: [notices()] },
  preload: { plugins: [notices()] },
  renderer: {
    plugins: [react(), csp, notices()],
    // Fontlar data: adresi olarak gömülmesin, CSP yalnızca 'self' kabul ediyor.
    build: {
      assetsInlineLimit: 0,
      rollupOptions: { input: { index: 'src/renderer/index.html', print: 'src/renderer/print.html' } }
    }
  }
})
