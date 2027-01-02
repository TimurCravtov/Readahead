// The keys of plugins' commands, in one form: 'ctrl+shift+b'.

/** Keys the app has for itself, and those the system or a text field needs. */
const TAKEN = new Set([
  'ctrl+a', 'ctrl+c', 'ctrl+d', 'ctrl+f', 'ctrl+p', 'ctrl+s', 'ctrl+v', 'ctrl+x', 'ctrl+y', 'ctrl+z', 'ctrl+0', 'ctrl+-', 'ctrl+=',
  'alt+arrowleft', 'alt+arrowright', 'alt+f4',
])
/** What the tabs have as well (tabs/TabView.svelte). A plugin may come with one of these, but the reader does not pick one. */
const TABS = new Set(['ctrl+t', 'ctrl+w', 'ctrl+tab', 'ctrl+shift+tab'])
const KEY = /^([a-z0-9]|f\d{1,2}|arrow(up|down|left|right)|enter|space)$/

/** What is wrong with keys for a command: 'form' (no Ctrl or Alt, or a key that cannot be one), or 'taken' by the app. */
export function problemOf(keys: string): 'form' | 'taken' | null {
  const parts = keys.split('+')
  const key = parts.pop() ?? ''
  if (TAKEN.has(keys) || TABS.has(keys)) return 'taken'
  return KEY.test(key) && parts.some((m) => m === 'ctrl' || m === 'alt') ? null : 'form'
}

/** 'Ctrl+Shift+B', as a plugin writes it, in one form, to compare a key press with. */
export function hotkey(v: string): string {
  const parts = v.toLowerCase().split('+').map((s) => s.trim())
  const key = parts.pop() ?? ''
  const mods = ['ctrl', 'alt', 'shift'].filter((m) => parts.includes(m))
  if (!KEY.test(key) || mods.length !== parts.length || !mods.some((m) => m !== 'shift'))
    throw new Error(`${JSON.stringify(v)} is not a hotkey: use Ctrl or Alt and a letter, digit or arrow, like Ctrl+Shift+B`)
  const whole = [...mods, key].join('+')
  if (TAKEN.has(whole)) throw new Error(`${v} is a key of the app's own`)
  return whole
}

/** The same for a key press; '' if it has no Ctrl or Alt. A letter goes by its place on a non-Latin keyboard. */
export function pressed(e: KeyboardEventInit): string {
  const ctrl = e.ctrlKey || e.metaKey
  if (!ctrl && !e.altKey) return ''
  const place = /^(?:Key|Digit)(.)$/.exec(e.code ?? '')?.[1]
  const typed = (e.key ?? '').toLowerCase()
  const key = /^[a-z0-9]$/.test(typed) ? typed : (place?.toLowerCase() ?? (typed === ' ' ? 'space' : typed))
  return [ctrl && 'ctrl', e.altKey && 'alt', e.shiftKey && 'shift', key].filter(Boolean).join('+')
}
