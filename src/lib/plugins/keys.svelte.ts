import { keeper } from './kept'
import type { Added } from './plugins.svelte'

// The keys the reader gave to what plugins add, in place of those the plugins came with. Kept on this device, as keyboards
// differ: by `plugin/kind/id`, and '' for none at all.

const NAME = 'plugin-shortcuts'
const kept = keeper<string>(NAME)
const chosen = $state<{ keys: Record<string, string> }>({ keys: kept.read() })
function readAgain() {
  chosen.keys = kept.read()
}
// Another window changed them.
addEventListener('storage', (e) => e.key === NAME && readAgain())

/** The keys of something a plugin added, named by `plugin/kind/id`; '' for none. */
export const keysFor = (name: string, x: Added) => chosen.keys[name] ?? x.hotkey
export const isChanged = (name: string) => name in chosen.keys

/** Give it other keys, '' for none, or null for those it came with. */
export function setKeys(name: string, keys: string | null) {
  kept.change((all) => {
    if (keys === null) delete all[name]
    else all[name] = keys
  })
  readAgain()
}

/** Forget those of plugins that are gone. */
export function onlyKeysOf(plugins: Set<string>) {
  kept.onlyOf(plugins)
  readAgain()
}
