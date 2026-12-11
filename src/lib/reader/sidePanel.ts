import { cubicOut } from 'svelte/easing'
import { settings } from '../settings/settings.svelte'

/** A side panel slides in from its own edge of the reader, and back out to it when it closes. */
export function sidePanel(_node: Element, { from }: { from: 'left' | 'right' }) {
  const side = from === 'left' ? -1 : 1
  return {
    duration: settings.animations ? 220 : 0,
    easing: cubicOut,
    css: (t: number, u: number) => `transform: translateX(${side * u * 100}%); opacity: ${0.3 + 0.7 * t}`,
  }
}
