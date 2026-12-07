// What the library page shows: which books, in which order, and the numbers on the filter tabs.
import type { Book } from './library'

export type Sort = 'recent' | 'added' | 'title' | 'author' | 'progress'
export type Filter = 'all' | 'reading' | 'new' | 'finished'
export type Layout = 'grid' | 'list'

export const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'reading', label: 'Reading' },
  { id: 'new', label: 'Not started' },
  { id: 'finished', label: 'Finished' },
]

export const SORTS: { id: Sort; label: string }[] = [
  { id: 'recent', label: 'Recently read' },
  { id: 'added', label: 'Recently added' },
  { id: 'title', label: 'Title' },
  { id: 'author', label: 'Author' },
  { id: 'progress', label: 'Progress' },
]

export const isFinished = (b: Book) => b.progress >= 0.995
export const isReading = (b: Book) => !!b.lastReadAt && !isFinished(b)

export function countBooks(books: Book[]): Record<Filter, number> {
  return {
    all: books.length,
    reading: books.filter(isReading).length,
    new: books.filter((b) => !b.lastReadAt).length,
    finished: books.filter(isFinished).length,
  }
}

/** The most recently read unfinished book: the one "Continue reading" offers. */
export function currentBook(books: Book[]): Book | undefined {
  return books.filter(isReading).sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0))[0]
}

const ORDER: Record<Sort, (a: Book, b: Book) => number> = {
  recent: (a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt),
  added: (a, b) => b.addedAt - a.addedAt,
  title: (a, b) => a.title.localeCompare(b.title),
  // Books without an author go last.
  author: (a, b) => (a.author || '￿').localeCompare(b.author || '￿'),
  progress: (a, b) => b.progress - a.progress,
}

/** The books that pass the filter tab and the search, in the chosen order, with the pinned ones first. */
export function visibleBooks(books: Book[], query: string, filter: Filter, sort: Sort, pinned: string[]): Book[] {
  const q = query.trim().toLowerCase()
  const list = books.filter(
    (b) =>
      (filter === 'all' ||
        (filter === 'reading' && isReading(b)) ||
        (filter === 'new' && !b.lastReadAt) ||
        (filter === 'finished' && isFinished(b))) &&
      (!q || [b.title, b.author, ...b.tags].some((text) => text.toLowerCase().includes(q))),
  )
  list.sort(ORDER[sort])
  return [...list.filter((b) => pinned.includes(b.id)), ...list.filter((b) => !pinned.includes(b.id))]
}
