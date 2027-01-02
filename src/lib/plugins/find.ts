import { fold } from '../library/searchWords.ts'

/** What a plugin says about itself, for the search over the plugins in the settings. */
export interface About {
  name: string
  author: string
  readme: string
  /** Its tags, in words. */
  tags: string[]
}

/** The tags of these plugins, each once: those of most plugins first. */
export function tagsIn(plugins: { id: string; tags: string[] }[]): string[] {
  const of = new Map<string, Set<string>>()
  for (const { id, tags } of plugins) for (const tag of tags) of.set(tag, (of.get(tag) ?? new Set()).add(id))
  return [...of].sort(([a, x], [b, y]) => y.size - x.size || a.localeCompare(b)).map(([tag]) => tag)
}

/**
 * The plugins that have every one of the words, in any order, in their name, author, tags or README. Those with all of them in
 * the name come first. Without words, the list as it is.
 */
export function findPlugins<T>(list: T[], words: string, about: (plugin: T) => About): T[] {
  const terms = fold(words).split(/\s+/).filter(Boolean)
  if (!terms.length) return list
  const inAll = (text: string) => terms.every((term) => text.includes(term))
  const named: T[] = []
  const others: T[] = []
  for (const plugin of list) {
    const { name, author, readme, tags } = about(plugin)
    // The headings are the same in every README.
    if (inAll(fold(name))) named.push(plugin)
    else if (inAll(fold([name, author, ...tags, readme.replace(/^#+[ \t].*$/gm, '')].join('\n')))) others.push(plugin)
  }
  return [...named, ...others]
}
