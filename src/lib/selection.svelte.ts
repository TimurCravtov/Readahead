// Books picked in the library to act on together (Ctrl or Shift + click, or the tick on a cover).
export const selection = $state({ ids: [] as string[], anchor: null as string | null })

export const isSelected = (id: string) => selection.ids.includes(id)

export function clearSelection() {
  selection.ids = []
  selection.anchor = null
}

/**
 * Pick `id` in a shelf showing `order`: a range from the last one picked with Shift, otherwise in or out on its own,
 * as in a file manager or a photo app.
 */
export function pick(id: string, order: string[], range: boolean) {
  const from = selection.anchor ? order.indexOf(selection.anchor) : -1
  const to = order.indexOf(id)
  if (range && from >= 0 && to >= 0) {
    const [a, b] = from < to ? [from, to] : [to, from]
    selection.ids = [...new Set([...selection.ids, ...order.slice(a, b + 1)])]
    return
  }
  selection.ids = isSelected(id) ? selection.ids.filter((x) => x !== id) : [...selection.ids, id]
  selection.anchor = id
}
