// Finding characters by what was selected: forgiving about case, accents, word endings ("Анной" is Анна, "Darcy's" is
// Darcy), and the order and number of words ("Mr. Darcy", "Fitzwilliam Darcy"). Pure, so it can be tried on its own.

export interface Named {
  name: string
  /** Other names, one a line (commas work too). */
  aliases: string
}

/** Lower case, without accents, ё as е, words only. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const words = (text: string) => normalize(text).split(' ').filter((w) => w.length > 0)

/** Titles and particles that say nothing about who it is. */
const FILLER = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'sir', 'lady', 'lord', 'the', 'de', 'von', 'van', 'of', 's'])

export function names(c: Named): string[] {
  return [c.name, ...c.aliases.split(/[\n,;]/)].map((n) => n.trim()).filter(Boolean)
}

/** How alike two words are, 0..1: equal, or the same stem with a different ending, or one the start of the other. */
function wordScore(a: string, b: string): number {
  if (a === b) return 1
  let common = 0
  while (common < a.length && common < b.length && a[common] === b[common]) common++
  const short = Math.min(a.length, b.length)
  const long = Math.max(a.length, b.length)
  // An ending that changed: Анна / Анной / Анне, Levin / Levin's, Каренин / Каренина.
  if (short >= 3 && common >= short - 2 && common >= 3 && long - common <= 3) return 0.75 + 0.2 * (common / long)
  // Typed part of the way: "Kar" for Karenina.
  if (common === short && short >= 2) return 0.5 + 0.3 * (short / long)
  return 0
}

/** How well a query matches one name, 0..1. */
function nameScore(query: string[], name: string[]): number {
  const wanted = query.filter((w) => !FILLER.has(w))
  const asked = wanted.length ? wanted : query
  const has = name.filter((w) => !FILLER.has(w))
  const given = has.length ? has : name
  if (!asked.length || !given.length) return 0
  let sum = 0
  for (const q of asked) sum += Math.max(...given.map((n) => wordScore(q, n)))
  const found = sum / asked.length
  // Every word asked for has to be somewhere in the name.
  if (asked.some((q) => given.every((n) => wordScore(q, n) === 0))) return 0
  // A whole name is a little better than part of one.
  const covered = given.filter((n) => asked.some((q) => wordScore(q, n) > 0)).length / given.length
  return found * (0.85 + 0.15 * covered)
}

/** How well the text matches a character by any of their names, 0..1; 0 is not at all. */
export function matchScore(text: string, c: Named): number {
  const query = words(text)
  if (!query.length) return 0
  return Math.max(0, ...names(c).map((n) => nameScore(query, words(n))))
}

/** The characters the text could be, best first. */
export function findCharacters<T extends Named>(text: string, all: T[], min = 0.5): T[] {
  return all
    .map((c) => ({ c, score: matchScore(text, c) }))
    .filter((x) => x.score >= min)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.c)
}

/** A selection longer than a name: a passage, to be told about someone rather than to find them by. */
export const isPassage = (text: string) => words(text).length > 4 || text.trim().length > 40

/** The characters a passage names (by a whole word of one of their names, endings aside), in the order they come up. */
export function mentionedIn<T extends Named>(text: string, all: T[]): T[] {
  const passage = words(text)
  const at = (c: T) => {
    const own = names(c).flatMap(words).filter((w) => !FILLER.has(w) && w.length >= 3)
    const i = passage.findIndex((p) => own.some((w) => wordScore(p, w) >= 0.75))
    return i < 0 ? Infinity : i
  }
  return all
    .map((c) => ({ c, i: at(c) }))
    .filter((x) => x.i < Infinity)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.c)
}

/** For a filter box: the text anywhere in the names, the description too, or a fuzzy match on the names. */
export function filterCharacters<T extends Named & { about: string }>(text: string, all: T[]): T[] {
  const q = normalize(text)
  if (!q) return all
  const plain = all.filter((c) => normalize([...names(c), c.about].join(' ')).includes(q))
  const fuzzy = findCharacters(text, all, 0.5).filter((c) => !plain.includes(c))
  return [...plain, ...fuzzy]
}
