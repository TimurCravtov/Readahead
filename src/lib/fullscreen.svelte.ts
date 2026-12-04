import { getCurrentWindow } from '@tauri-apps/api/window'

/** Whether the window is full screen. F11 toggles it from anywhere. */
export const fullscreen = $state({ on: false })

const win = getCurrentWindow()

export async function toggleFullscreen() {
  const next = !(await win.isFullscreen())
  await win.setFullscreen(next)
  fullscreen.on = next
}

export function exitFullscreen() {
  if (fullscreen.on) toggleFullscreen()
}

// The window may have been restored in full screen.
win.isFullscreen().then((v) => (fullscreen.on = v))

// Stay in step when the window leaves full screen some other way.
win.onResized(async () => {
  fullscreen.on = await win.isFullscreen()
})

window.addEventListener('keydown', (e) => {
  if (e.key === 'F11' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault()
    toggleFullscreen()
  }
})
