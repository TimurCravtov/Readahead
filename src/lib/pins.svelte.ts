// Books pinned to the top of the library. Kept on this device, like the sort order and layout.
const KEY = 'rh.pinned'

function load(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export const pins = $state({ ids: load() })

export const isPinned = (id: string) => pins.ids.includes(id)

export function togglePin(id: string) {
  pins.ids = isPinned(id) ? pins.ids.filter((x) => x !== id) : [...pins.ids, id]
  localStorage.setItem(KEY, JSON.stringify(pins.ids))
}
