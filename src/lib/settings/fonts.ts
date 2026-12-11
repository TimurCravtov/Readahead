/**
 * Fonts bundled with the app (all SIL Open Font License 1.1), so they look the same on every device.
 * The files come from the @fontsource packages; each font lists its faces per Unicode subset, and the
 * browser downloads only the subsets a page actually uses.
 */

import literataN from '@fontsource-variable/literata/files/literata-latin-wght-normal.woff2?url'
import literataI from '@fontsource-variable/literata/files/literata-latin-wght-italic.woff2?url'
import literataNx from '@fontsource-variable/literata/files/literata-latin-ext-wght-normal.woff2?url'
import literataIx from '@fontsource-variable/literata/files/literata-latin-ext-wght-italic.woff2?url'
import serifN from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2?url'
import serifI from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-italic.woff2?url'
import serifNx from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-normal.woff2?url'
import serifIx from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-italic.woff2?url'
import loraN from '@fontsource-variable/lora/files/lora-latin-wght-normal.woff2?url'
import loraI from '@fontsource-variable/lora/files/lora-latin-wght-italic.woff2?url'
import loraNx from '@fontsource-variable/lora/files/lora-latin-ext-wght-normal.woff2?url'
import loraIx from '@fontsource-variable/lora/files/lora-latin-ext-wght-italic.woff2?url'
import atkN4 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2?url'
import atkI4 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-italic.woff2?url'
import atkN7 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2?url'
import atkI7 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-italic.woff2?url'
import atkNx4 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-400-normal.woff2?url'
import atkIx4 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-400-italic.woff2?url'
import atkNx7 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-700-normal.woff2?url'
import atkIx7 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-700-italic.woff2?url'
import dysN4 from '@fontsource/opendyslexic/files/opendyslexic-latin-400-normal.woff2?url'
import dysI4 from '@fontsource/opendyslexic/files/opendyslexic-latin-400-italic.woff2?url'
import dysN7 from '@fontsource/opendyslexic/files/opendyslexic-latin-700-normal.woff2?url'
import dysI7 from '@fontsource/opendyslexic/files/opendyslexic-latin-700-italic.woff2?url'

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
// Latin extended: Romanian, Polish, Czech, Turkish and so on.
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'

interface Face {
  url: string
  /** A range ("200 900") for a variable font, one number for a fixed weight. */
  weight: string
  style: 'normal' | 'italic'
  range: string
}

const variable = (n: string, i: string, nx: string, ix: string): Face[] => [
  { url: n, weight: '200 900', style: 'normal', range: LATIN },
  { url: i, weight: '200 900', style: 'italic', range: LATIN },
  { url: nx, weight: '200 900', style: 'normal', range: LATIN_EXT },
  { url: ix, weight: '200 900', style: 'italic', range: LATIN_EXT },
]

/** CSS family name -> its files. */
export const FONT_FILES: Record<string, Face[]> = {
  Literata: variable(literataN, literataI, literataNx, literataIx),
  'Source Serif 4': variable(serifN, serifI, serifNx, serifIx),
  Lora: variable(loraN, loraI, loraNx, loraIx),
  'Atkinson Hyperlegible': [
    { url: atkN4, weight: '400', style: 'normal', range: LATIN },
    { url: atkI4, weight: '400', style: 'italic', range: LATIN },
    { url: atkN7, weight: '700', style: 'normal', range: LATIN },
    { url: atkI7, weight: '700', style: 'italic', range: LATIN },
    { url: atkNx4, weight: '400', style: 'normal', range: LATIN_EXT },
    { url: atkIx4, weight: '400', style: 'italic', range: LATIN_EXT },
    { url: atkNx7, weight: '700', style: 'normal', range: LATIN_EXT },
    { url: atkIx7, weight: '700', style: 'italic', range: LATIN_EXT },
  ],
  OpenDyslexic: [
    { url: dysN4, weight: '400', style: 'normal', range: LATIN },
    { url: dysI4, weight: '400', style: 'italic', range: LATIN },
    { url: dysN7, weight: '700', style: 'normal', range: LATIN },
    { url: dysI7, weight: '700', style: 'italic', range: LATIN },
  ],
}

/**
 * @font-face rules for some families. URLs are absolute, because the book's pages are documents of
 * their own (blob: URLs of this app) where a relative path would not find the files.
 */
export function fontFaceCSS(families: string[]): string {
  return families
    .flatMap((family) =>
      (FONT_FILES[family] ?? []).map(
        (f) => `@font-face { font-family: '${family}'; font-style: ${f.style}; font-weight: ${f.weight}; font-display: swap;
  src: url('${new URL(f.url, document.baseURI).href}') format('woff2'); unicode-range: ${f.range}; }`,
      ),
    )
    .join('\n')
}

// The app's own pages (the font list previews each font in its own face) get all of them; nothing
// is downloaded until some text uses a family.
const style = document.head.appendChild(document.createElement('style'))
style.id = 'readahead-fonts'
style.textContent = fontFaceCSS(Object.keys(FONT_FILES))
