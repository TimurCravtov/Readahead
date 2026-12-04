/**
 * CSS injected into the book's iframes so pages use the app's colors.
 *
 * Colors are read from the app's CSS variables (src/style.css) so the book
 * always matches the current light/dark theme. Books often hard-code a white
 * page and black text, so the overrides are !important. Images and SVGs keep
 * their own colors.
 */
export function bookCSS(): string {
  const root = getComputedStyle(document.documentElement)
  const bg = root.getPropertyValue('--bg').trim()
  const fg = root.getPropertyValue('--fg').trim()
  const accent = root.getPropertyValue('--accent').trim()
  const dark = matchMedia('(prefers-color-scheme: dark)').matches

  return `
    html {
      color-scheme: ${dark ? 'dark' : 'light'};
    }
    html, body {
      background: ${bg} !important;
      color: ${fg} !important;
    }
    /* Text elements inherit the page color instead of the book's hard-coded one. */
    body *:not(img):not(svg):not(svg *):not(video) {
      color: inherit !important;
      background-color: transparent !important;
      border-color: color-mix(in srgb, ${fg} 25%, transparent) !important;
    }
    a, a * {
      color: ${accent} !important;
    }
    ::selection {
      background: color-mix(in srgb, ${accent} 35%, transparent);
    }
  `
}

/** Calls `apply` again whenever the OS switches between light and dark. */
export function onThemeChange(apply: () => void): () => void {
  const mq = matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', apply)
  return () => mq.removeEventListener('change', apply)
}
