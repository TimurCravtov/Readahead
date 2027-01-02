import type { BookDetails } from '../library/library'

/** What a plugin may change about a book (`api.library.edit`), and how many characters each takes. */
const MOST = { title: 500, author: 500, series: 300, seriesIndex: 20, publisher: 300, language: 35, published: 40, isbn: 40, description: 20_000 }
type Field = keyof typeof MOST

/** A book's title, author and details with a plugin's changes in them. Only what it names changes; the rest stays. */
export function withChanges(book: { title: string; author: string; details: BookDetails }, given: unknown): { title: string; author: string; details: BookDetails } {
  if (typeof given !== 'object' || given === null || Array.isArray(given)) throw new TypeError('The details must be an object')
  const all: BookDetails & Record<'title' | 'author', string> = { ...book.details, title: book.title, author: book.author }
  for (const [key, value] of Object.entries(given)) {
    if (!Object.hasOwn(MOST, key)) throw new TypeError(`${key} cannot be changed: only ${Object.keys(MOST).join(', ')}`)
    const field = key as Field
    if (typeof value !== 'string') throw new TypeError(`${field} must be text`)
    if (value.length > MOST[field]) throw new RangeError(`${field} is longer than ${MOST[field]} characters`)
    all[field] = value.trim()
  }
  if (!all.title) throw new TypeError('title is empty')
  const { title, author, ...details } = all
  return { title, author, details }
}
