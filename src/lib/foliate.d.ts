// foliate-js ships plain JS with no types; declare just what we use.

export interface FoliateRelocate {
  fraction: number
  location?: { current: number; total: number }
  tocItem?: { label: string; href: string }
  cfi: string
}

export interface FoliateView extends HTMLElement {
  book: { metadata?: { title?: string | Record<string, string>; author?: unknown } }
  renderer: HTMLElement & { setStyles?: (css: string) => void }
  open(file: File | string): Promise<void>
  init(opts: { lastLocation?: string | null; showTextStart?: boolean }): Promise<void>
  goTo(target: string | number): Promise<void>
  prev(): Promise<void>
  next(): Promise<void>
  goLeft(): Promise<void>
  goRight(): Promise<void>
  close(): void
}
