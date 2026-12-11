// The screen's brightness while a book is open. Android sets the window's own brightness (MainActivity.kt), which can
// go brighter or darker than the system's; a computer cannot change its monitor, so the page dims itself instead.

const phone = (window as unknown as { ReadaheadScreen?: { brightness?(level: number): void } }).ReadaheadScreen

/** The veil a computer dims the window with: darkest at the lowest setting, never quite black. */
let veil: HTMLDivElement | null = null
function dim(level: number | null) {
  if (level === null || level >= 1) {
    veil?.remove()
    veil = null
    return
  }
  if (!veil) {
    veil = document.createElement('div')
    veil.setAttribute('aria-hidden', 'true')
    veil.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:#000;transition:opacity 120ms linear'
    document.body.append(veil)
  }
  veil.style.opacity = String((1 - level) * 0.85)
}

/** Set it (null: the system's). Returns the function that gives the screen back its own brightness. */
export function screenBrightness(level: number | null): () => void {
  if (phone?.brightness) {
    phone.brightness(level ?? -1)
    return () => phone.brightness!(-1)
  }
  dim(level)
  return () => dim(null)
}
