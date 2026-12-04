/**
 * Zoom gestures: Ctrl + mouse wheel, a trackpad pinch (which browsers report as
 * Ctrl + wheel) and a two-finger pinch on a touch screen. Each reports whole
 * steps, positive to zoom in; the caller decides what a step means (a font size,
 * a PDF scale). Steps are batched so a fast gesture re-lays out the book once
 * every few frames, not once per event.
 */

const WHEEL_STEP = 60 // wheel delta per step (a mouse notch is 100)
const PINCH_STEP = 1.12 // finger spread ratio per step
const BATCH_MS = 70

export function attachZoom(target: Window | Document, onSteps: (steps: number) => void): () => void {
  let pending = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const push = (n: number) => {
    pending += n
    timer ??= setTimeout(() => {
      const n = pending
      pending = 0
      timer = undefined
      if (n) onSteps(n)
    }, BATCH_MS)
  }

  let acc = 0
  const wheel = (e: Event) => {
    const w = e as WheelEvent
    if (!w.ctrlKey) return
    w.preventDefault() // otherwise the webview zooms the whole page
    acc -= w.deltaY // wheel up zooms in
    const n = Math.trunc(acc / WHEEL_STEP)
    if (n) {
      acc -= n * WHEEL_STEP
      push(n)
    }
  }

  let last = 0 // finger distance at the last step; 0 when not pinching
  const spread = (t: TouchList) => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY)
  const touchStart = (e: Event) => {
    const t = (e as TouchEvent).touches
    last = t.length === 2 ? spread(t) : 0
  }
  const touchMove = (e: Event) => {
    const t = (e as TouchEvent).touches
    if (t.length !== 2 || !last) return
    e.preventDefault() // no native pinch-zoom of the page
    const d = spread(t)
    while (d / last >= PINCH_STEP) {
      push(1)
      last *= PINCH_STEP
    }
    while (d / last <= 1 / PINCH_STEP) {
      push(-1)
      last /= PINCH_STEP
    }
  }
  const touchEnd = () => (last = 0)

  target.addEventListener('wheel', wheel, { passive: false })
  target.addEventListener('touchstart', touchStart, { passive: true })
  target.addEventListener('touchmove', touchMove, { passive: false })
  target.addEventListener('touchend', touchEnd)
  target.addEventListener('touchcancel', touchEnd)
  return () => {
    clearTimeout(timer)
    target.removeEventListener('wheel', wheel)
    target.removeEventListener('touchstart', touchStart)
    target.removeEventListener('touchmove', touchMove)
    target.removeEventListener('touchend', touchEnd)
    target.removeEventListener('touchcancel', touchEnd)
  }
}
