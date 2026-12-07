/** Which book's or folder's menu is open, and where. Only one is open at a time. */
export const bookMenu = $state({ id: '', x: 0, y: 0, fromButton: false })

export const closeBookMenu = () => (bookMenu.id = '')

function openAt(id: string, x: number, y: number, fromButton = false) {
  bookMenu.fromButton = fromButton
  bookMenu.id = id
  bookMenu.x = x
  bookMenu.y = y
}

/** Open from a right click (or long press), at the pointer. */
export function openMenuAtPointer(id: string, e: MouseEvent) {
  e.preventDefault()
  openAt(id, e.clientX, e.clientY)
}

/** Open or close from a "more" button, under it. */
export function toggleMenuAtButton(id: string, e: MouseEvent) {
  e.stopPropagation()
  if (bookMenu.id === id) return closeBookMenu()
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  openAt(id, r.right - 250, r.bottom + 4, true)
}

/** A menu item's click handler: close the menu, then run the action. */
export const menuAction = (f: () => void) => () => {
  closeBookMenu()
  f()
}
