<script lang="ts">
  import { onMount } from 'svelte'
  import { open, ask } from '@tauri-apps/plugin-dialog'
  import { getCurrentWebview } from '@tauri-apps/api/webview'
  import {
    listBooks,
    importBook,
    readMetadata,
    fillMissingCovers,
    shareBook,
    removeBook,
    isContentUri,
    setBookSync,
    SUPPORTED_EXTENSIONS,
    type Book,
  } from './library'
  import TitleBar from './TitleBar.svelte'
  import Icon from './Icon.svelte'
  import PageHeader from './PageHeader.svelte'
  import ContinueChip from './ContinueChip.svelte'
  import LibraryControls from './LibraryControls.svelte'
  import SearchBox from './SearchBox.svelte'
  import { isMobile } from './platform'
  import BookShelf from './BookShelf.svelte'
  import EmptyLibrary from './EmptyLibrary.svelte'
  import SettingsPanel from './SettingsPanel.svelte'
  import SyncStatus from './SyncStatus.svelte'
  import NotesPage from './NotesPage.svelte'
  import { currentBook, visibleBooks, type Sort, type Layout } from './libraryView'
  import { sync, autoSync, syncNow, loadSyncStatus } from './sync.svelte'
  import { settings, updateSettings } from './settings.svelte'
  import { pins } from './pins.svelte'
  import FolderBar from './FolderBar.svelte'
  import TagFilter from './TagFilter.svelte'
  import FolderNameDialog from './FolderNameDialog.svelte'
  import MoveDialog from './MoveDialog.svelte'
  import TagsDialog from './TagsDialog.svelte'
  import { libraryNav } from './libraryNav.svelte'
  import {
    listFolders,
    createFolder,
    renameFolder,
    moveFolder,
    deleteFolder,
    setBookFolder,
    setBookTags,
    booksWithin,
    tagsOf,
    hasTag,
    type Folder,
  } from './folders'

  let {
    onOpen,
    page = $bindable('library'),
  }: { onOpen: (b: Book, at?: string) => void; page?: 'library' | 'notes' } = $props()

  let books = $state<Book[]>([])
  let folders = $state<Folder[]>([])
  let pickedTags = $state<string[]>([])
  let dialog = $state<
    | { kind: 'new'; parent: string | null }
    | { kind: 'rename' | 'moveFolder'; folder: Folder }
    | { kind: 'moveBook' | 'tags'; book: Book }
    | null
  >(null)
  let loaded = $state(false)
  let query = $state('')
  let sort = $state<Sort>((localStorage.getItem('rh.sort') as Sort) || 'recent')
  let layout = $state<Layout>((localStorage.getItem('rh.layout') as Layout) || 'grid')
  let dragging = $state(false)
  let settingsOpen = $state(false)
  let importing = $state(0)
  let toast = $state('')
  let toastTimer: ReturnType<typeof setTimeout> | undefined

  $effect(() => localStorage.setItem('rh.sort', sort))
  $effect(() => localStorage.setItem('rh.layout', layout))

  // The books of the folder being looked at, subfolders included, narrowed to the picked tags.
  const within = $derived(booksWithin(books, folders, libraryNav.folder))
  const tagged = $derived(within.filter((b) => pickedTags.every((t) => hasTag(b.tags, t))))
  // While searching or filtering by tag, matches from subfolders are listed too, instead of the folders.
  const narrowed = $derived(!!query.trim() || pickedTags.length > 0)
  const current = $derived(currentBook(books))
  // A phone's search is in the title bar. With "Continue reading" there too, it is an icon until wanted, and the
  // field then takes the chip's place until it is left empty.
  let searchOpen = $state(false)
  const barSearch = $derived(isMobile && page === 'library' && (books.length > 0 || folders.length > 0))
  const searching = $derived(barSearch && (searchOpen || !!query))
  const chip = $derived(!!current && settings.showContinue && !searching)
  const shown = $derived(
    visibleBooks(
      narrowed ? tagged : books.filter((b) => b.folderId === libraryNav.folder),
      query,
      sort,
      pins.ids,
    ),
  )
  // A tag stays listed while picked, so it can be unpicked.
  const tagChoices = $derived.by(() => {
    const here = tagsOf(within)
    return [...here, ...pickedTags.filter((t) => !hasTag(here, t))]
  })

  function goTo(id: string | null) {
    libraryNav.folder = id
    pickedTags = []
  }

  /** Make a folder and open the one it is in, so it shows. */
  async function newFolder(name: string, parent: string | null) {
    await saveName(createFolder(name, parent))
    goTo(parent)
  }

  function say(msg: string) {
    toast = msg
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (toast = ''), 3500)
  }

  function hideContinue() {
    updateSettings({ showContinue: false })
    say('Continue reading is hidden. Turn it back on in Settings.')
  }

  async function refresh() {
    ;[books, folders] = await Promise.all([listBooks(), listFolders()])
    // The open folder may be gone (deleted here or on another device).
    if (!folders.some((f) => f.id === libraryNav.folder)) libraryNav.folder = null
    loaded = true
    fillMissingCovers(books, refresh)
  }

  $effect(() => {
    libraryNav.parent = folders.find((f) => f.id === libraryNav.folder)?.parentId ?? null
  })

  /**
   * Close the dialog and show the result of a folder or tag change. It takes the already started change: what it
   * is about is read from the dialog, which is gone once this runs.
   */
  async function organise(change: Promise<unknown>) {
    dialog = null
    try {
      await change
    } catch (e) {
      say(String(e))
    }
    await refresh()
  }

  /** For the name dialog, which stays open and shows why a name was refused. */
  async function saveName(change: Promise<unknown>) {
    await change
    dialog = null
    await refresh()
  }

  async function removeFolder(folder: Folder) {
    const parent = folders.find((f) => f.id === folder.parentId)
    const ok = await ask(
      `Delete the folder “${folder.name}”? Its books and subfolders move to ${parent ? `“${parent.name}”` : 'the library'}. No books are deleted.`,
      { title: 'Delete folder', kind: 'warning', okLabel: 'Delete folder' },
    )
    if (ok) await organise(deleteFolder(folder.id))
  }

  async function importPaths(paths: string[]) {
    // Android's picker gives content:// links with no file name to judge by; Rust checks those by content.
    const files = paths.filter(
      (p) => isContentUri(p) || SUPPORTED_EXTENSIONS.includes(p.split('.').pop()?.toLowerCase() ?? ''),
    )
    if (!files.length) return say('No supported books in that selection')
    importing = files.length
    // New books land in the folder being looked at.
    const into = libraryNav.folder
    let added = 0
    let existing = 0
    const failed: string[] = []
    for (const path of files) {
      try {
        const { book, isNew } = await importBook(path)
        isNew ? added++ : existing++
        if (isNew && into) await setBookFolder(book.id, into)
        // The book is in the library now; its title and cover follow when they have been read.
        if (isNew) readMetadata(book).then(refresh, console.error)
      } catch (e) {
        console.error(e)
        failed.push(`${path.split(/[\\/]/).pop() ?? path} (${e instanceof Error ? e.message : e})`)
      }
      importing--
      await refresh()
    }
    const parts = []
    if (added) parts.push(`Added ${added} book${added === 1 ? '' : 's'}`)
    if (existing) parts.push(`${existing} already in library`)
    if (failed.length) parts.push(`couldn't import ${failed.join(', ')}`)
    say(parts.join(' · '))
  }

  async function pickFiles() {
    // On Android the extension filter turns into a MIME filter that hides most formats, so it is left off there.
    const android = /Android/i.test(navigator.userAgent)
    const picked = await open({
      multiple: true,
      filters: android ? undefined : [{ name: 'Books', extensions: SUPPORTED_EXTENSIONS }],
    })
    if (picked?.length) await importPaths(picked)
  }

  /** Whether a sync service is set up: books then have a sync status and sync actions. */
  const syncOn = $derived(!!sync.status?.provider)

  async function remove(book: Book, everywhere: boolean) {
    const synced = syncOn && book.syncEnabled
    const ok = await ask(
      everywhere
        ? `Delete “${book.title}” everywhere? It is removed from all your devices and from sync, along with its reading progress, highlights and bookmarks.`
        : synced
          ? `Remove “${book.title}” from this device only? It stays in sync and on your other devices, and won't be downloaded here again unless you restore it in Settings → Sync.`
          : `Remove “${book.title}” from your library? Reading progress will be lost.`,
      {
        title: everywhere ? 'Delete everywhere' : 'Remove book',
        kind: 'warning',
        okLabel: everywhere ? 'Delete everywhere' : 'Remove',
      },
    )
    if (!ok) return
    await removeBook(book.id, everywhere)
    await refresh()
    if (synced && !everywhere) loadSyncStatus() // the "deleted here only" count changed
    say(everywhere ? `Deleted “${book.title}” everywhere` : `Removed “${book.title}”`)
    if (everywhere && syncOn) syncNow() // send the removal out now rather than at the next sync
  }

  async function share(book: Book) {
    try {
      await shareBook(book)
    } catch (e) {
      console.error(e)
      say(`Couldn't share “${book.title}”`)
    }
  }

  async function setSync(book: Book, enabled: boolean) {
    await setBookSync(book.id, enabled)
    await refresh()
    say(enabled ? `“${book.title}” will sync` : `“${book.title}” stays on this device only`)
    if (enabled) syncNow() // upload it now
  }

  // A sync may have brought in books, progress or notes from other devices: show them.
  $effect(() => {
    if (sync.changes) refresh()
  })

  onMount(() => {
    refresh()
    autoSync()
    // Drop book files anywhere on the window to import them.
    const unlisten = getCurrentWebview().onDragDropEvent((e) => {
      const p = e.payload
      if (p.type === 'enter' || p.type === 'over') dragging = true
      else if (p.type === 'leave') dragging = false
      else if (p.type === 'drop') {
        dragging = false
        importPaths(p.paths)
      }
    })
    return () => {
      unlisten.then((f) => f())
    }
  })
</script>

{#snippet search()}
  {#if chip}
    <button class="ghost nav" aria-label="Search" title="Search" onclick={() => (searchOpen = true)}>
      <Icon name="search" />
    </button>
  {:else}
    <SearchBox bind:query focus={searchOpen} onblur={() => (searchOpen = false)} />
  {/if}
{/snippet}

<TitleBar brand={false} divider={false} middle={barSearch ? search : undefined}>
  {#snippet leading()}
    {#if chip && current}
      <ContinueChip book={current} {onOpen} onHide={hideContinue} />
    {/if}
  {/snippet}
  {#snippet actions()}
    <button
      class="ghost nav"
      class:on={page === 'notes'}
      aria-pressed={page === 'notes'}
      aria-label="All notes"
      title="Notes from all books"
      onclick={() => (page = page === 'notes' ? 'library' : 'notes')}
    >
      <Icon name="notes" />
    </button>
    <button class="add-outline" onclick={pickFiles} title="Add books" aria-label="Add books">
      <Icon name="plus" size={18} />
    </button>
    <SyncStatus />
    <button
      class="ghost nav"
      class:on={settingsOpen}
      aria-pressed={settingsOpen}
      aria-label="Settings"
      title="Settings"
      onclick={(e) => {
        e.stopPropagation()
        settingsOpen = !settingsOpen
      }}
    >
      <Icon name="gear" />
    </button>
  {/snippet}
</TitleBar>

<svelte:window
  onclick={() => (settingsOpen = false)}
  onkeydown={(e) => e.key === 'Escape' && (settingsOpen = false)}
/>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if settingsOpen}
  <div class="settings-pop" onclick={(e) => e.stopPropagation()}>
    <SettingsPanel placement="below" />
  </div>
{/if}

<div class="home">
  {#if page === 'notes'}
    <NotesPage {books} {onOpen} onBack={() => (page = 'library')} />
  {:else if loaded && books.length === 0 && folders.length === 0}
    <EmptyLibrary onAdd={pickFiles} />
  {:else if loaded}
    <PageHeader />
    <LibraryControls bind:query bind:sort bind:layout />
    <TagFilter tags={tagChoices} bind:picked={pickedTags} />
    <FolderBar
      {folders}
      {books}
      current={libraryNav.folder}
      showFolders={!narrowed}
      onGo={goTo}
      onNew={(parent) => (dialog = { kind: 'new', parent })}
      onRename={(folder) => (dialog = { kind: 'rename', folder })}
      onMove={(folder) => (dialog = { kind: 'moveFolder', folder })}
      onDelete={removeFolder}
    />
    <BookShelf
      books={shown}
      {layout}
      {syncOn}
      canAdd={!narrowed}
      {onOpen}
      onRemove={remove}
      onSync={setSync}
      onMove={(book) => (dialog = { kind: 'moveBook', book })}
      onTags={(book) => (dialog = { kind: 'tags', book })}
      onShare={share}
      onAdd={pickFiles}
    />
  {/if}
</div>

{#if dialog?.kind === 'new'}
  {@const parent = dialog.parent}
  <FolderNameDialog
    title="New folder"
    confirmLabel="Create"
    onSave={(name) => newFolder(name, parent)}
    onCancel={() => (dialog = null)}
  />
{:else if dialog?.kind === 'rename'}
  {@const folder = dialog.folder}
  <FolderNameDialog
    title="Rename folder"
    confirmLabel="Rename"
    initial={folder.name}
    onSave={(name) => saveName(renameFolder(folder.id, name))}
    onCancel={() => (dialog = null)}
  />
{:else if dialog?.kind === 'moveFolder'}
  {@const folder = dialog.folder}
  <MoveDialog
    title="Move “{folder.name}” to"
    {folders}
    current={folder.parentId}
    moving={folder.id}
    onPick={(to) => organise(moveFolder(folder.id, to))}
    onCancel={() => (dialog = null)}
  />
{:else if dialog?.kind === 'moveBook'}
  {@const book = dialog.book}
  <MoveDialog
    title="Move “{book.title}” to"
    {folders}
    current={book.folderId}
    onPick={(to) => organise(setBookFolder(book.id, to))}
    onCancel={() => (dialog = null)}
  />
{:else if dialog?.kind === 'tags'}
  {@const book = dialog.book}
  <TagsDialog
    title="Tags for “{book.title}”"
    tags={book.tags}
    known={tagsOf(books)}
    onSave={(tags) => organise(setBookTags(book.id, tags))}
    onCancel={() => (dialog = null)}
  />
{/if}

{#if dragging}
  <div class="drop">
    <div><Icon name="upload" size={36} /><p>Drop to add to your library</p></div>
  </div>
{/if}

{#if importing || toast}
  <div class="toast">{importing ? `Importing… ${importing} left` : toast}</div>
{/if}

<style>
  /* The scrollbar's room is always reserved, so the page does not shift sideways when it grows tall enough to need one. */
  .home { flex: 1; min-height: 0; overflow-y: auto; scrollbar-gutter: stable; padding: 1.5rem 2rem 3rem; }

  .settings-pop { position: fixed; top: 44px; right: 0; width: 0; height: 0; z-index: 50; }
  /* On a phone the panel fills the width under the bar (it is stretched between the left and right of this box, which
     is otherwise zero wide: the panel then came out 2px wide, off the screen). */
  :global(html.mobile) .settings-pop { left: 0.5rem; right: 0.5rem; width: auto; top: calc(env(safe-area-inset-top) + 52px); }
  :global(.ghost.nav.on) { color: var(--accent); }

  /* An outlined + : fills with the accent on hover. */
  .add-outline {
    display: grid; place-items: center; width: 30px; height: 30px; padding: 0;
    border: 1.5px solid var(--accent); border-radius: 8px; color: var(--accent); background: transparent;
    transition: background-color 120ms ease, color 120ms ease;
  }
  .add-outline:hover { background: var(--accent); color: #fff; border-color: var(--accent); }
  .add-outline:active { filter: brightness(0.92); }

  .drop {
    position: fixed; inset: 40px 0 0 0; z-index: 50; display: grid; place-items: center; text-align: center;
    color: var(--accent); background: color-mix(in srgb, var(--bg) 85%, transparent);
    border: 2px dashed var(--accent); border-radius: 16px; margin: 10px; backdrop-filter: blur(4px);
  }
  .drop p { margin: 0.5rem 0 0; font-weight: 600; }

  .toast {
    position: fixed; left: 50%; bottom: 1.5rem; transform: translateX(-50%); z-index: 60;
    max-width: min(90vw, 28rem); padding: 0.65rem 1rem 0.65rem 0.9rem; border-radius: 10px; font-size: 0.85rem;
    /* The theme's own colors: a raised surface with an accent edge, readable on light and dark themes alike. */
    background: color-mix(in srgb, var(--fg) 9%, var(--bg)); color: var(--fg);
    border: 1px solid color-mix(in srgb, var(--muted) 35%, transparent); border-left: 3px solid var(--accent);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.22);
  }
  :global(html.mobile) .toast { bottom: calc(1.5rem + env(safe-area-inset-bottom)); font-size: 1rem; }
</style>
