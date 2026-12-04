/** Which book's menu is open, and where. Only one is open at a time. */
export const bookMenu = $state({ id: '', x: 0, y: 0 })

export const closeBookMenu = () => (bookMenu.id = '')
