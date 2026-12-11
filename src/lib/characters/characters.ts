import { invoke } from '@tauri-apps/api/core'

export { filterCharacters, findCharacters, isPassage, mentionedIn, names } from './characterMatch'

/** A character of a book, as the Rust library stores it (characters.rs). */
export interface Character {
  id: string
  name: string
  /** Other names they go by, one a line. */
  aliases: string
  /** Who they are, in the reader's words. */
  about: string
  /** Passages of the book added to them, as JSON: see quotesOf. */
  quotes: string
  /** Where in the book they were added from; null if added from the list. */
  cfi: string | null
  /** 0..1 through the book there. */
  progress: number | null
  createdAt: number
  updatedAt: number
}

export const listCharacters = (bookId: string) => invoke<Character[]>('list_characters', { bookId })

export const saveCharacter = (bookId: string, character: Character) =>
  invoke<void>('save_character', { bookId, character })

export const deleteCharacter = (bookId: string, id: string) => invoke<void>('delete_character', { bookId, id })

/** A new character, not yet saved. */
export function newCharacter(name: string, at?: { cfi: string; progress: number | null }): Character {
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    aliases: '',
    about: '',
    quotes: '',
    cfi: at?.cfi ?? null,
    progress: at?.progress ?? null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

/** Another name for a character, unless they already go by it. */
export function withAlias(c: Character, alias: string): Character {
  const name = alias.trim()
  const known = [c.name, ...c.aliases.split('\n')].some((n) => n.trim().toLowerCase() === name.toLowerCase())
  return known || !name ? c : { ...c, aliases: [c.aliases.trim(), name].filter(Boolean).join('\n') }
}

/** A passage of the book added to a character: tapping it goes there. */
export interface Quote {
  cfi: string
  text: string
  progress: number | null
}

export function quotesOf(c: Character): Quote[] {
  try {
    const list: unknown = JSON.parse(c.quotes || '[]')
    if (!Array.isArray(list)) return []
    return list.filter((q): q is Quote => typeof q?.cfi === 'string' && typeof q?.text === 'string')
  } catch {
    return []
  }
}

const withQuotes = (c: Character, quotes: Quote[]): Character => ({
  ...c,
  quotes: quotes.length ? JSON.stringify([...quotes].sort((a, b) => (a.progress ?? 2) - (b.progress ?? 2))) : '',
})

/** The passage added to them, unless it is there already. */
export const withQuote = (c: Character, q: Quote): Character =>
  quotesOf(c).some((x) => x.cfi === q.cfi) ? c : withQuotes(c, [...quotesOf(c), { ...q, text: q.text.trim() }])

export const withoutQuote = (c: Character, cfi: string): Character => withQuotes(c, quotesOf(c).filter((q) => q.cfi !== cfi))

/** Sorted the way the book introduces them: where they were added, then when. */
export const byAppearance = (a: Character, b: Character) =>
  (a.progress ?? 2) - (b.progress ?? 2) || a.createdAt - b.createdAt

/** Up to two letters for a character's round badge: the first of their first and last words ("Anna Karenina": AK). */
export function initials(name: string) {
  const words = name.trim().split(/[\s.\-]+/u).filter((w) => /\p{L}/u.test(w))
  if (!words.length) return ''
  const letter = (w: string) => w.match(/\p{L}/u)![0].toUpperCase()
  return words.length === 1 ? letter(words[0]!) : letter(words[0]!) + letter(words[words.length - 1]!)
}

/** A colour of their own (a hue, 0..360), the same each time for the same name. */
export function hueOf(name: string) {
  let h = 0
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.codePointAt(0)!) % 360
  return h
}
