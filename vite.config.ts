import { cpSync, createReadStream, existsSync, statSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// pdf.js loads its worker, fonts and CMaps by URL, so they are served as plain
// files at /pdfjs (and copied into the build) rather than bundled.
const PDFJS = resolve('vendor/foliate-js/vendor/pdfjs')
const TYPES: Record<string, string> = {
  '.mjs': 'text/javascript',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.pfb': 'application/octet-stream',
  '.ttf': 'font/ttf',
  '.bcmap': 'application/octet-stream',
}

// Tauri expects a fixed dev port and must not clear the terminal.
export default defineConfig({
  plugins: [
    svelte(),
    {
      name: 'pdfjs-static',
      configureServer(server) {
        server.middlewares.use('/pdfjs', (req, res, next) => {
          const file = resolve(PDFJS, '.' + decodeURIComponent((req.url ?? '').split('?')[0]!))
          if (!file.startsWith(PDFJS) || !existsSync(file) || !statSync(file).isFile()) return next()
          res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
          createReadStream(file).pipe(res)
        })
      },
      closeBundle() {
        cpSync(PDFJS, resolve('dist/pdfjs'), { recursive: true, filter: (src) => !src.endsWith('.map') })
      },
    },
    {
      // foliate-js registers custom elements on import, which can't be hot-swapped.
      name: 'full-reload-on-vendor-change',
      handleHotUpdate({ file, server }) {
        if (file.includes('/vendor/')) {
          server.ws.send({ type: 'full-reload' })
          return []
        }
      },
    },
  ],
  clearScreen: false,
  server: {
    // IPv4 loopback: `adb reverse` (the phone's dev app) reaches the dev server there, and `localhost` may mean IPv6 only.
    host: '127.0.0.1',
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: { target: 'es2022' },
})
