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

// A touch screen leaves an element "hovered" after a tap, so a button stayed lit after being pressed. This keeps every
// :hover style to devices that can really hover (a mouse), wherever it is written. Selectors of the same rule that are
// not :hover ones (a comma list) are left as they are.
const hoverOnlyWithPointer = () => ({
  postcssPlugin: 'hover-only-with-pointer',
  Rule(rule: any, { AtRule }: any) {
    if (rule.__hoverDone || !rule.selector?.includes(':hover')) return
    for (let p = rule.parent; p; p = p.parent) {
      if (p.type === 'atrule' && (/hover:\s*hover/.test(p.params) || p.name.endsWith('keyframes'))) return
    }
    const selectors: string[] = rule.selectors
    const hover = selectors.filter((sel) => sel.includes(':hover'))
    const other = selectors.filter((sel) => !sel.includes(':hover'))
    const moved = rule.clone()
    moved.selectors = hover
    moved.__hoverDone = true
    const media = new AtRule({ name: 'media', params: '(hover: hover)' })
    media.append(moved)
    if (other.length) {
      rule.selectors = other
      rule.after(media)
    } else rule.replaceWith(media)
  },
})
hoverOnlyWithPointer.postcss = true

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
  css: { postcss: { plugins: [hoverOnlyWithPointer()] } },
  server: {
    // IPv4 loopback: `adb reverse` (the phone's dev app) reaches the dev server there, and `localhost` may mean IPv6 only.
    host: '127.0.0.1',
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: { target: 'es2022' },
})
