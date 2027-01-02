import { keeper } from '../plugins/kept'

// A theme a plugin gives the app (`api.setTheme`, plugins/calls.ts). It is kept on this device, so it is there at the first
// paint and in every window, before the plugin itself has started.

/** #rrggbb each, in place of the theme's own (settings.svelte.ts, Palette). */
export interface ThemeColors { bg: string; fg: string; muted: string; accent: string }
export interface PluginTheme {
  light: ThemeColors | null
  dark: ThemeColors | null
  /** Rules the browser has understood, with nothing in them that loads (calls.ts, cleanCss). */
  css: string
}

const NAME = 'plugin-themes'
const kept = keeper<PluginTheme>(NAME)
export const pluginThemes = $state({
  of: kept.read(),
  /** Something on screen asks the reader to trust a plugin: no plugin may have a say in how that looks. */
  asking: 0,
})

export const isThemes = (key: string | null) => key === NAME
export function readThemes() {
  pluginThemes.of = kept.read()
}

/** Give a plugin's theme to the app, null to take it back. Whether anything changed. */
export function keepTheme(plugin: string, theme: PluginTheme | null): boolean {
  if (JSON.stringify(pluginThemes.of[plugin] ?? null) === JSON.stringify(theme)) return false
  kept.change((all) => {
    if (theme) all[plugin] = theme
    else delete all[plugin]
  })
  readThemes()
  return true
}

/** The plugin whose theme is used: the one turned on last, as two of them mixed would be neither. The others wait for it to go. */
export const themeInUse = (): string | undefined => Object.keys(pluginThemes.of).at(-1)
const inUse = () => (pluginThemes.asking ? undefined : pluginThemes.of[themeInUse() ?? ''])

/** The colours a plugin gives a light or a dark theme; null where it leaves the reader's. */
export const colorsNow = (dark: boolean): ThemeColors | null => inUse()?.[dark ? 'dark' : 'light'] ?? null
export const cssNow = (): string => inUse()?.css ?? ''
/** The plugins with a theme, by id. */
export const themedBy = (): string[] => Object.keys(pluginThemes.of)
