import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// Tauri expects a fixed dev port and must not clear the terminal.
export default defineConfig({
  plugins: [
    svelte(),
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
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: { target: 'es2022' },
})
