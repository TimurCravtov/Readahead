import { cubicOut } from 'svelte/easing'
import { slide } from 'svelte/transition'
import { settings } from '../settings/settings.svelte'

const time = (ms: number) => (settings.animations ? ms : 0)

/** A list hanging under a field: it drops a little into place as it fades in, and lifts away as it goes. */
export function dropDown(_node: Element) {
  return {
    duration: time(170),
    easing: cubicOut,
    css: (t: number, u: number) => `opacity: ${t}; translate: 0 ${-8 * u}px`,
  }
}

/** Something put away: it fades and folds shut, and what is below moves up into its place (and back, as it returns). */
export function fold(node: Element) {
  const fold = slide(node, { duration: time(260), easing: cubicOut })
  return { ...fold, css: (t: number, u: number) => `${fold.css!(t, u)}; opacity: ${t * t};` }
}
