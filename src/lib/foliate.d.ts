// foliate-js ships plain JS with no types; declare just what we use.

/** A zero-based position out of a total, as foliate reports it. */
export interface PageInfo {
  current: number
  next?: number
  total: number
  /** True while the total is still a guess, not measured. */
  estimated?: boolean
}

export interface FoliateRelocate {
  fraction: number
  /** Book-wide "pages": foliate splits the text into fixed-size chunks (1500 chars). */
  location?: PageInfo
  /** Spine section (chapter file) index out of the section count. */
  section?: PageInfo
  /** Estimated minutes left in the section and in the book. */
  time?: { section: number; total: number }
  tocItem?: { label: string; href: string }
  cfi: string
}

export interface FoliateView extends HTMLElement {
  book: {
    metadata?: { title?: string | Record<string, string>; author?: unknown }
    sections: { size?: number; linear?: string }[]
  }
  isFixedLayout: boolean
  renderer: HTMLElement & {
    atEnd?: boolean
    page?: number
    pages?: number
    setStyles?: (css: string) => void
  }
  open(file: File | string): Promise<void>
  init(opts: { lastLocation?: string | null; showTextStart?: boolean }): Promise<void>
  goTo(target: string | number): Promise<void>
  prev(): Promise<void>
  next(): Promise<void>
  goLeft(): Promise<void>
  goRight(): Promise<void>
  close(): void
}
