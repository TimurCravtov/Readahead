import type { PluginTheme, ThemeColors } from '../settings/pluginTheme.svelte'

const COLORS = ['bg', 'fg', 'muted', 'accent'] as const

function colorsOf(v: unknown, what: string): ThemeColors | null {
  if (v == null) return null
  if (typeof v !== 'object' || Array.isArray(v)) throw new TypeError(`${what} must be an object`)
  const given = v as Record<string, unknown>
  return Object.fromEntries(
    COLORS.map((name) => {
      const color = given[name]
      if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) throw new TypeError(`${name} of ${what} must be a color like #1a2b3c`)
      return [name, color.toLowerCase()]
    }),
  ) as unknown as ThemeColors
}

/** The theme a plugin gives (`api.setTheme`), checked; null to take it back. `clean` makes its CSS safe (calls.ts, cleanCss). */
export function themeOf(v: unknown, clean: (css: unknown) => string): PluginTheme | null {
  if (v == null) return null
  if (typeof v !== 'object' || Array.isArray(v)) throw new TypeError('A theme must be an object')
  const { light, dark, css } = v as Record<string, unknown>
  const theme = { light: colorsOf(light, 'light'), dark: colorsOf(dark, 'dark'), css: css == null ? '' : clean(css) }
  return theme.light || theme.dark || theme.css ? theme : null
}
