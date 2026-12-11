// Phones: a slider (input type=range) took a touch the moment a finger landed on it, so scrolling a page of settings
// past one changed it (the line spacing, say). Here sliders take no touches of their own (style.css), and a touch on
// one is watched instead: if it moves up or down first, it is a scroll and the page has it; if it moves sideways, it
// drags the slider from where it was, by as much as the finger moves. A tap changes nothing.
import { isMobile } from './platform'

/** How far a finger moves before its direction counts. */
const SLOP = 8
/** About the width of a slider's thumb: the track it moves along is this much shorter than the slider. */
const THUMB = 20

/** The slider a touch at (x, y) is on: one in the touched element or the next few elements up, near the point. */
function sliderAt(target: EventTarget | null, x: number, y: number) {
  let el = target instanceof Element ? target : null
  for (let up = 0; el && up < 3; up++, el = el.parentElement) {
    for (const input of el.querySelectorAll<HTMLInputElement>(':scope > input[type="range"]')) {
      const r = input.getBoundingClientRect()
      if (!input.disabled && r.width && x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 12 && y <= r.bottom + 12) return input
    }
  }
  return null
}

let drag: { input: HTMLInputElement; id: number; x: number; y: number; from: number; on: boolean } | null = null

function moveTo(input: HTMLInputElement, dx: number, from: number) {
  const min = input.min === '' ? 0 : +input.min
  const max = input.max === '' ? 100 : +input.max
  const width = Math.max(1, input.getBoundingClientRect().width - THUMB)
  let value = Math.min(max, Math.max(min, from + (dx / width) * (max - min)))
  if (input.step !== 'any') {
    const step = +input.step || 1
    value = min + Math.round((value - min) / step) * step
  }
  // The input rounds it to its step itself: only a change it keeps is sent on (each one can lay the book out again).
  const before = input.value
  input.value = String(value)
  if (input.value !== before) input.dispatchEvent(new Event('input', { bubbles: true }))
}

if (isMobile) {
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'touch' || !e.isPrimary) return
      const input = sliderAt(e.target, e.clientX, e.clientY)
      drag = input && { input, id: e.pointerId, x: e.clientX, y: e.clientY, from: +input.value, on: false }
    },
    true,
  )
  addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.on) {
        if (Math.abs(dy) > SLOP && Math.abs(dy) >= Math.abs(dx)) return void (drag = null) // a scroll
        if (Math.abs(dx) < SLOP) return
        drag.on = true
      }
      moveTo(drag.input, dx, drag.from)
    },
    true,
  )
  // Once it drags the slider, the page under it does not scroll along.
  addEventListener('touchmove', (e) => drag?.on && e.cancelable && e.preventDefault(), { passive: false, capture: true })
  const end = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    if (drag.on) drag.input.dispatchEvent(new Event('change', { bubbles: true }))
    drag = null
  }
  addEventListener('pointerup', end, true)
  addEventListener('pointercancel', end, true)
}
