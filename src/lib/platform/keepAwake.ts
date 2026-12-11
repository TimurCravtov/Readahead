import { invoke } from '@tauri-apps/api/core'

/** Android's window flag (MainActivity.kt); on a computer the app asks Rust instead. */
const phone = (window as unknown as { ReadaheadScreen?: { keepOn(on: boolean): void } }).ReadaheadScreen

let held = false
function hold(on: boolean) {
  if (on === held) return
  held = on
  if (phone) phone.keepOn(on)
  else invoke('keep_screen_on', { on }).catch(console.error)
}

let poke: (() => void) | null = null

/** Something happened that the page cannot see itself (a page turn in the book's own frame). */
export function userActive() {
  poke?.()
}

const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

/**
 * Keep the screen on while a book is open. `minutes` is how long without a touch, key or page turn it stays on:
 * 0 leaves it to the system, -1 never lets it turn off. Returns the function that gives the screen back.
 */
export function keepScreenOn(minutes: number): () => void {
  if (minutes === 0) return () => {}
  let timer: ReturnType<typeof setTimeout> | undefined
  let last = 0
  const wake = () => {
    if (document.hidden) return
    const now = Date.now()
    if (held && now - last < 1000) return // a moving pointer is many events a second
    last = now
    hold(true)
    clearTimeout(timer)
    if (minutes > 0) timer = setTimeout(() => hold(false), minutes * 60_000)
  }
  const visibility = () => {
    if (document.hidden) {
      clearTimeout(timer)
      hold(false)
    } else wake()
  }
  poke = wake
  for (const type of ACTIVITY) window.addEventListener(type, wake, { passive: true, capture: true })
  document.addEventListener('visibilitychange', visibility)
  wake()
  return () => {
    poke = null
    clearTimeout(timer)
    for (const type of ACTIVITY) window.removeEventListener(type, wake, { capture: true })
    document.removeEventListener('visibilitychange', visibility)
    hold(false)
  }
}
