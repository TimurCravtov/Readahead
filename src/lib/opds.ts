// Reading online catalogs (OPDS 1, which is XML, and OPDS 2, which is JSON) into one shape. foliate-js parses OPDS 1
// into the same layout OPDS 2 has.
import { invoke } from '@tauri-apps/api/core'
import { getFeed, getOpenSearch, getPublication, SYMBOL } from '../../vendor/foliate-js/opds.js'
import { plainText, type Book } from './library'

export interface CatalogLink {
  title: string
  summary: string
  url: string
}

export interface CatalogBook {
  title: string
  author: string
  summary: string
  image: string
  /** The best file this app can read, or null when there is none to be had. */
  file: { url: string; format: string } | null
}

export interface Section {
  title: string
  /** The section's own page, listing all of it. */
  more: string
  links: CatalogLink[]
  books: CatalogBook[]
}

export interface Feed {
  title: string
  sections: Section[]
  /** The next page of a long list; '' on the last. */
  next: string
  search: { href: string; base: string; description: boolean } | null
}

const FORMATS: Record<string, string> = {
  'application/epub+zip': 'epub',
  'application/x-mobi8-ebook': 'azw3',
  'application/vnd.amazon.ebook': 'azw3',
  'application/x-mobipocket-ebook': 'mobi',
  'application/x-fictionbook+xml': 'fb2',
  'application/x-fictionbook': 'fb2',
  'text/fb2+xml': 'fb2',
  'application/fb2+zip': 'fbz',
  'application/x-zip-compressed-fb2': 'fbz',
  'application/x-cbz': 'cbz',
  'application/vnd.comicbook+zip': 'cbz',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
}
/** Which to take when a book comes in several. */
const PREFERRED = ['epub', 'azw3', 'mobi', 'fb2', 'fbz', 'cbz', 'pdf', 'txt']
const ACQUIRE = 'http://opds-spec.org/acquisition'

// The parsed documents are loosely shaped: OPDS 2 allows strings, objects or lists in most places.
type Raw = any

const list = (x: Raw): Raw[] => (x == null ? [] : Array.isArray(x) ? x : [x])
const text = (x: Raw): string => (typeof x === 'string' ? x : x ? String(Object.values(x)[0] ?? '') : '')
const rels = (link: Raw): string[] => list(link?.rel)
const oneLine = (x: Raw) => text(x).replace(/\s+/g, ' ').trim()

function resolve(href: string | undefined, base: string): string {
  if (!href) return ''
  try {
    return new URL(href, base).href
  } catch {
    return ''
  }
}

function toBook(p: Raw, base: string): CatalogBook {
  const links = list(p.links)
  const files = links
    .filter((l) => rels(l).some((r) => r.startsWith(ACQUIRE) && !/\/(buy|borrow|subscribe|sample)$/.test(r)))
    .map((l) => ({ url: resolve(l.href, base), format: FORMATS[String(l.type ?? '').split(';')[0]!.trim().toLowerCase()] ?? '' }))
    .filter((f) => f.url && f.format)
    .sort((a, b) => PREFERRED.indexOf(a.format) - PREFERRED.indexOf(b.format) || +/noimages/.test(a.url) - +/noimages/.test(b.url))
  const images = list(p.images)
  const image = images.find((l) => rels(l).some((r) => r.includes('thumbnail'))) ?? images[0]
  const content = p.metadata?.[SYMBOL.CONTENT]
  return {
    title: oneLine(p.metadata?.title) || 'Untitled',
    author: list(p.metadata?.author).map((a) => oneLine(typeof a === 'string' ? a : a?.name)).filter(Boolean).join(', '),
    summary: plainText(content?.value ?? text(p.metadata?.description)),
    image: resolve(image?.href, base),
    file: files[0] ?? null,
  }
}

/** A feed's entries, books and ways further in apart (foliate lists a mixed feed under one of the two). */
function toSection(from: Raw, base: string): Section {
  const items = [...list(from.navigation), ...list(from.publications)]
  const self = list(from.links).find((l) => rels(l).includes('self'))
  return {
    title: oneLine(from.metadata?.title),
    more: from.metadata ? resolve(self?.href, base) : '',
    books: items.filter((x) => x?.metadata).map((x) => toBook(x, base)),
    links: items
      .filter((x) => x && !x.metadata && x.href)
      .map((x) => ({
        title: oneLine(x.title) || x.href,
        summary: plainText(text(x[SYMBOL.SUMMARY] ?? x.description)),
        url: resolve(x.href, base),
      })),
  }
}

function toFeed(raw: Raw, base: string): Feed {
  const links = list(raw.links)
  const next = links.find((l) => rels(l).includes('next'))
  const search = links.find((l) => rels(l).includes('search') && l.href)
  const description = String(search?.type ?? '').includes('opensearchdescription')
  const top = toSection({ navigation: raw.navigation, publications: raw.publications }, base)
  return {
    title: oneLine(raw.metadata?.title),
    sections: [top, ...list(raw.groups).map((g) => toSection(g, base))].filter((s) => s.books.length || s.links.length),
    next: resolve(next?.href, base),
    search: search && (description || search.href.includes('{')) ? { href: search.href, base, description } : null,
  }
}

function parseXml(body: string): Document {
  const doc = new DOMParser().parseFromString(body, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('This address is not an OPDS catalog')
  return doc
}

export function parseFeed(body: string, url: string): Feed {
  const source = body.replace(/^﻿/, '').trimStart()
  if (source.startsWith('{')) return toFeed(JSON.parse(source), url)
  const root = parseXml(source).documentElement
  // Some catalogs answer for one book with a lone entry.
  if (root.localName === 'entry') return toFeed({ publications: [getPublication(root)] }, url)
  if (root.localName !== 'feed') throw new Error('This address is not an OPDS catalog')
  return toFeed(getFeed(root.ownerDocument), url)
}

const fetchPage = (url: string) => invoke<{ url: string; body: string }>('opds_fetch', { url })

export async function loadFeed(url: string): Promise<Feed> {
  const page = await fetchPage(url)
  return parseFeed(page.body, page.url)
}

/** The address of the results for a search of the catalog. */
export async function searchUrl(search: NonNullable<Feed['search']>, query: string): Promise<string> {
  if (search.description) {
    const page = await fetchPage(resolve(search.href, search.base))
    const opensearch = getOpenSearch(parseXml(page.body))
    return resolve(opensearch.search(new Map([[null, new Map([['searchTerms', query]])]])), page.url)
  }
  const value = encodeURIComponent(query)
  const filled = search.href
    .replace(/\{\?[^}]*\}/, `?query=${value}`)
    .replace(/\{(searchTerms|query)\??\}/g, value)
    .replace(/\{[^}]*\}/g, '')
  return resolve(filled, search.base)
}

export const downloadBook = (file: NonNullable<CatalogBook['file']>, title: string) =>
  invoke<{ book: Book; isNew: boolean }>('opds_download', { url: file.url, format: file.format, title })
