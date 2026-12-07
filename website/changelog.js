// "What's new", read from the app's CHANGELOG.md so that a release needs no change here. Each version unfolds to its
// changes, a sentence apiece. Without this (scripts off, or GitHub refuses) the section keeps its link to the releases.
const CHANGELOG = 'https://raw.githubusercontent.com/TimurCravtov/Readahead/main/CHANGELOG.md'

const element = (tag, text) => {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  return el
}

/** Released versions, newest first: [{ version, date, groups: [{ title, items }] }]. */
function parse(markdown) {
  const versions = []
  let groups = null
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith('## ')) {
      const found = /^## (\d+\.\d+\.\d+)(?:\s+\S+\s+(\d{4}-\d{2}-\d{2}))?/.exec(line)
      groups = found ? [] : null // "Unreleased" is not listed
      if (found) versions.push({ version: found[1], date: found[2], groups })
    } else if (!groups) continue
    else if (line.startsWith('### ')) groups.push({ title: line.slice(4), items: [] })
    else if (line.startsWith('- ')) groups.at(-1)?.items.push(line.slice(2))
    else if (/^\s+\S/.test(line) && groups.at(-1)?.items.length) groups.at(-1).items.push(`${groups.at(-1).items.pop()} ${line.trim()}`)
  }
  return versions
}

/** The first sentence, without Markdown's marks. */
const short = (item) => item.replace(/\*\*|`/g, '').split(/(?<=\.)\s+(?=\p{Lu})/u)[0]

const day = (iso) =>
  iso && new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

fetch(CHANGELOG)
  .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
  .then((markdown) => {
    const list = document.getElementById('versions')
    // The home page shows the newest few; the What's new page, all of them.
    const versions = parse(markdown).slice(0, Number(list.dataset.shown) || undefined)
    for (const { version, date, groups } of versions) {
      const details = element('details')
      const summary = element('summary')
      summary.append(element('strong', `Version ${version}`), element('span', day(date)))
      details.append(summary)
      for (const group of groups) {
        const ul = element('ul')
        ul.append(...group.items.map((item) => element('li', short(item))))
        details.append(element('h3', group.title), ul)
      }
      list.append(details)
    }
  })
  .catch(() => {})
