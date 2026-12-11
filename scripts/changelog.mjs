// CHANGELOG.md for the release script and the Release workflow (the app reads the same file: src/lib/updates/changelog.ts).
//
//   node scripts/changelog.mjs notes 0.3.0   that version's notes (v0.3.0 works too)
//   node scripts/changelog.mjs recent 10     the newest 10 versions, with their headings (latest.json carries these, so
//                                            the app can show everything since the version it has)
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const FILE = fileURLToPath(new URL('../CHANGELOG.md', import.meta.url))

/**
 * The file's `## ` sections in order: the heading's text, its version and date (null for Unreleased), and the text
 * under it.
 */
export function sections(md) {
  const out = []
  let current = null
  for (const line of md.replace(/\r\n/g, '\n').split('\n')) {
    const heading = /^## +(.+?)\s*$/.exec(line)
    if (heading) {
      const v = /^\[?v?(\d+\.\d+\.\d+)\]?(?:\s+[—–-]\s+(\S+))?/.exec(heading[1])
      current = { title: heading[1], version: v?.[1] ?? null, date: v?.[2] ?? null, lines: [] }
      out.push(current)
    } else if (current) current.lines.push(line)
  }
  return out.map(({ lines, ...s }) => ({ ...s, body: lines.join('\n').trim() }))
}

/** The notes of one version. */
export function notes(md, version) {
  const v = version.replace(/^v/, '')
  const found = sections(md).find((s) => s.version === v)
  if (!found?.body) throw new Error(`CHANGELOG.md has no notes for ${v}`)
  return found.body
}

/** The newest `count` versions, each under its `## ` heading. */
export function recent(md, count) {
  return sections(md)
    .filter((s) => s.version && s.body)
    .slice(0, count)
    .map((s) => `## ${s.title}\n\n${s.body}`)
    .join('\n\n')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, arg] = process.argv.slice(2)
  try {
    const md = readFileSync(FILE, 'utf8')
    if (what === 'notes' && arg) console.log(notes(md, arg))
    else if (what === 'recent') console.log(recent(md, Number(arg) || 10))
    else throw new Error('usage: node scripts/changelog.mjs notes <version> | recent [count]')
  } catch (e) {
    console.error(e.message)
    process.exit(1)
  }
}
