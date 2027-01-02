import { t } from '../i18n'
import type { Key } from '../i18n/en'

/** The tags the store's README recommends, in words. A plugin may have others: those are shown as they are written. */
const WORDS: Record<string, Key> = {
  'menu-view': 'plug.tagMenuView',
  sync: 'plug.tagSync',
  'e-reader': 'plug.tagEReader',
  reading: 'plug.tagReading',
  accessibility: 'plug.tagAccessibility',
  notes: 'plug.tagNotes',
  highlights: 'plug.tagHighlights',
  drawing: 'plug.tagDrawing',
  dictionary: 'plug.tagDictionary',
  words: 'plug.tagWords',
  translation: 'plug.tagTranslation',
  learning: 'plug.tagLearning',
  audio: 'plug.tagAudio',
  comics: 'plug.tagComics',
  convert: 'plug.tagConvert',
  tools: 'plug.tagTools',
  import: 'plug.tagImport',
  export: 'plug.tagExport',
  statistics: 'plug.tagStatistics',
  goals: 'plug.tagGoals',
  social: 'plug.tagSocial',
  offline: 'plug.tagOffline',
  'pixel-art': 'plug.tagPixelArt',
  fun: 'plug.tagFun',
}
/** The same in every language. */
const NAMES: Record<string, string> = { pdf: 'PDF', epub: 'EPUB', ocr: 'OCR', '3d': '3D' }

export function tagName(tag: string): string {
  if (Object.hasOwn(NAMES, tag)) return NAMES[tag]!
  if (Object.hasOwn(WORDS, tag)) return t(WORDS[tag]!)
  const words = tag.replaceAll('-', ' ')
  return words[0]!.toUpperCase() + words.slice(1)
}
