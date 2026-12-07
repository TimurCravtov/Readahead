// The online catalogs on offer, the reader's own ones, and how far into one they have browsed.
import { invoke } from '@tauri-apps/api/core'

export interface Catalog {
  name: string
  url: string
  about: string
}

/** Free catalogs that answered when checked (December 2026), from justread.app's list of OPDS catalogs. */
export const BUILTIN: Catalog[] = [
  { name: 'Project Gutenberg', url: 'https://www.gutenberg.org/ebooks/search.opds/', about: 'English and many others · public domain' },
  { name: 'Ebooks libres et gratuits', url: 'https://www.ebooksgratuits.com/opds/', about: 'French · classics' },
  { name: 'OpenEdition Books', url: 'https://opds.openedition.org/', about: 'French · open-access academic' },
  { name: 'textos.info', url: 'https://textos.info/opds', about: 'Spanish' },
  { name: 'Wolne Lektury', url: 'https://wolnelektury.pl/opds/', about: 'Polish' },
  { name: 'ImWerden', url: 'https://imwerden.de/opds/', about: 'Russian · literature and periodicals' },
  { name: 'Knihi.com', url: 'https://knihi.com/opds.xml', about: 'Belarusian' },
  { name: 'bokselskap.no', url: 'https://www.bokselskap.no/wp-content/themes/bokselskap/tekster/opds/root.xml', about: 'Norwegian' },
  { name: '青空文庫 (Aozora Bunko)', url: 'http://aozora.textlive.net/catalog.opds', about: 'Japanese · public domain' },
  { name: '達人出版会 (Tatsu-zine)', url: 'https://tatsu-zine.com/catalogs.opds', about: 'Japanese · technical' },
  { name: 'Gihyo Digital Publishing', url: 'https://gihyo.jp/dp/catalogs.opds', about: 'Japanese · technical' },
  { name: "O'Reilly Japan", url: 'https://www.oreilly.co.jp/ebook/catalogs.opds', about: 'Japanese · technical' },
  { name: 'CBETA 漢文大藏經', url: 'https://www.cbeta.org/opds', about: 'Traditional Chinese · Buddhist canon' },
]

export const catalogs = $state({
  /** The reader's own, kept in the library so that they sync with it. */
  custom: [] as Catalog[],
  /** The catalog pages gone into, the one on screen last; empty: the list of catalogs. */
  trail: [] as { url: string; title: string }[],
})

const host = (url: string) => {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

export async function loadCatalogs() {
  const saved = (await invoke<{ url: string; name: string }[] | null>('list_catalogs')) ?? []
  catalogs.custom = saved.map((c) => ({ ...c, about: host(c.url) }))
}

/** Add the reader's own catalog, or save the changes to `editing`; throws when the address will not do. */
export async function saveCatalog(name: string, address: string, editing?: Catalog) {
  const typed = address.trim()
  if (!typed) throw new Error('Enter the catalog’s address')
  const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Catalog addresses start with http:// or https://')
  if ([...BUILTIN, ...catalogs.custom].some((c) => c.url === url.href && c.url !== editing?.url)) {
    throw new Error('That catalog is already listed')
  }
  await invoke('add_catalog', { url: url.href, name: name.trim() || url.host })
  // The address is what tells catalogs apart: under a new one, the old entry goes.
  if (editing && editing.url !== url.href) await invoke('remove_catalog', { url: editing.url })
  await loadCatalogs()
}

export async function removeCatalog(url: string) {
  await invoke('remove_catalog', { url })
  await loadCatalogs()
}

/** One page back in the catalog being browsed; false when already at the list of catalogs. */
export const catalogBack = () => !!catalogs.trail.pop()
