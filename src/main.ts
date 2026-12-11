import { mount } from 'svelte'
import './style.css'
import './lib/platform/platform'
import './lib/settings/fonts' // the bundled fonts, for the font list's previews
import './lib/settings/settings.svelte' // applies the saved theme
import './lib/platform/fullscreen.svelte'
import './lib/platform/touchSliders' // phones: a scroll that starts on a slider does not change it
import App from './App.svelte'

// On Windows the webview's own zoom is on (tauri.windows.conf.json), only because it also turns on the trackpad pinch,
// which the reader uses to zoom pages and type. The app itself is never zoomed as a whole: a pinch or Ctrl + wheel
// arrives as a Ctrl + wheel event, and the keys as key presses, and both are stopped here. The reader still sees them.
addEventListener('wheel', (e) => e.ctrlKey && e.preventDefault(), { passive: false })
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && ['=', '+', '-', '0'].includes(e.key)) e.preventDefault()
})

export default mount(App, { target: document.getElementById('app')! })
