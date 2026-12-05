<script lang="ts">
  import { onMount } from 'svelte'
  import { open, ask } from '@tauri-apps/plugin-dialog'
  import { getCurrentWebview } from '@tauri-apps/api/webview'
  import {
    listBooks,
    importBook,
    readMetadata,
    removeBook,
    isContentUri,
    setBookSync,
    coverUrl,
    SUPPORTED_EXTENSIONS,
    type Book,
  } from './library'
  import TitleBar from './TitleBar.svelte'
  import BookCard from './BookCard.svelte'
  import Icon from './Icon.svelte'
  import SettingsPanel from './SettingsPanel.svelte'
  import SyncStatus from './SyncStatus.svelte'
  import NotesPage from './NotesPage.svelte'
  import { sync, autoSync, syncNow, loadSyncStatus } from './sync.svelte'
  import { settings, updateSettings } from './settings.svelte'

  let {
    onOpen,
    page = $bindable('library'),
  }: { onOpen: (b: Book, at?: string) => void; page?: 'library' | 'notes' } = $props()

  type Sort = 'recent' | 'added' | 'title' | 'author' | 'progress'
  type Filter = 'all' | 'reading' | 'new' | 'finished'

  let books = $state<Book[]>([])
  let loaded = $state(false)
  let query = $state('')
  let sort = $state<Sort>((localStorage.getItem('rh.sort') as Sort) || 'recent')
  let filter = $state<Filter>('all')
  let layout = $state<'grid' | 'list'>(
    (localStorage.getItem('rh.layout') as 'grid' | 'list') || 'grid',
  )
  let dragging = $state(false)
  let settingsOpen = $state(false)
  let importing = $state(0)
  let toast = $state('')
  let toastTimer: ReturnType<typeof setTimeout> | undefined

  $effect(() => localStorage.setItem('rh.sort', sort))
  $effect(() => localStorage.setItem('rh.layout', layout))

  const isFinished = (b: Book) => b.progress >= 0.995
  const isReading = (b: Book) => !!b.lastReadAt && !isFinished(b)

  const counts = $derived({
    all: books.length,
    reading: books.filter(isReading).length,
    new: books.filter((b) => !b.lastReadAt).length,
    finished: books.filter(isFinished).length,
  })

  /** Most recently read unfinished book, shown as the hero. */
  const current = $derived(
    books
      .filter(isReading)
      .sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0))[0],
  )

  const shown = $derived.by(() => {
    const q = query.trim().toLowerCase()
    const list = books.filter(
      (b) =>
        (filter === 'all' ||
          (filter === 'reading' && isReading(b)) ||
          (filter === 'new' && !b.lastReadAt) ||
          (filter === 'finished' && isFinished(b))) &&
        (!q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)),
    )
    const by: Record<Sort, (a: Book, b: Book) => number> = {
      recent: (a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt),
      added: (a, b) => b.addedAt - a.addedAt,
      title: (a, b) => a.title.localeCompare(b.title),
      author: (a, b) => (a.author || '￿').localeCompare(b.author || '￿'),
      progress: (a, b) => b.progress - a.progress,
    }
    return list.sort(by[sort])
  })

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
    books = await listBooks()
    loaded = true
  }

  async function importPaths(paths: string[]) {
    // Android's picker gives content:// links with no file name to judge by; Rust checks those by content.
    const files = paths.filter(
      (p) => isContentUri(p) || SUPPORTED_EXTENSIONS.includes(p.split('.').pop()?.toLowerCase() ?? ''),
    )
    if (!files.length) return say('No supported books in that selection')
    importing = files.length
    let added = 0
    let existing = 0
    const failed: string[] = []
    for (const path of files) {
      try {
        const { book, isNew } = await importBook(path)
        isNew ? added++ : existing++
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

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'reading', label: 'Reading' },
    { id: 'new', label: 'Not started' },
    { id: 'finished', label: 'Finished' },
  ]
</script>

<TitleBar>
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
      <Icon name="sliders" />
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
  {:else if loaded && books.length === 0}
    <div class="empty">
      <div class="empty-icon"><Icon name="book" size={40} /></div>
      <h1>Your library is empty</h1>
      <p>Drop EPUB, PDF, MOBI, AZW3, FB2, CBZ, TXT or Markdown files here, or pick them from disk.</p>
      <button class="primary big" onclick={pickFiles}>
        <Icon name="upload" /> Add books
      </button>
    </div>
  {:else if loaded}
    {#if current && !query && settings.showContinue}
      <section class="hero">
        <button class="hero-close" aria-label="Hide Continue reading" title="Hide" onclick={hideContinue}>
          <Icon name="close" size={16} />
        </button>
        <button class="hero-cover" onclick={() => onOpen(current)}>
          {#if coverUrl(current)}
            <img src={coverUrl(current)} alt="" />
          {:else}
            <div class="hero-ph"><Icon name="book" size={32} /></div>
          {/if}
        </button>
        <div class="hero-meta">
          <span class="eyebrow">Continue reading</span>
          <h1>{current.title}</h1>
          <p class="hero-author">{current.author || 'Unknown author'}</p>
          <div class="hero-progress">
            <div class="track"><div style="width: {Math.round(current.progress * 100)}%"></div></div>
            <span>
              {Math.round(current.progress * 100)}%
              {#if current.page && current.totalPages}· page {current.page} of {current.totalPages}{/if}
            </span>
          </div>
          <button class="primary" onclick={() => onOpen(current)}>
            <Icon name="play" size={14} /> Resume
          </button>
        </div>
      </section>
    {/if}

    <div class="controls">
      <div class="chips" role="tablist">
        {#each filters as f}
          <button
            role="tab"
            aria-selected={filter === f.id}
            class:active={filter === f.id}
            onclick={() => (filter = f.id)}
          >
            {f.label} <span class="count">{counts[f.id]}</span>
          </button>
        {/each}
      </div>
      <label class="search">
        <Icon name="search" size={15} />
        <input type="search" placeholder="Search title or author" bind:value={query} />
      </label>
      <select bind:value={sort} aria-label="Sort by">
        <option value="recent">Recently read</option>
        <option value="added">Recently added</option>
        <option value="title">Title</option>
        <option value="author">Author</option>
        <option value="progress">Progress</option>
      </select>
      <div class="seg" role="group" aria-label="Layout">
        <button aria-label="Grid" class:active={layout === 'grid'} onclick={() => (layout = 'grid')}>
          <Icon name="grid" size={15} />
        </button>
        <button aria-label="List" class:active={layout === 'list'} onclick={() => (layout = 'list')}>
          <Icon name="list" size={15} />
        </button>
      </div>
    </div>

    {#if shown.length}
      <div class="books {layout}">
        {#each shown as book (book.id)}
          <BookCard {book} {layout} {syncOn} {onOpen} onRemove={remove} onSync={setSync} />
        {/each}
        <!-- An empty cover to add the next book. -->
        {#if !query}
          <button class="add-tile" onclick={pickFiles} title="Add books" aria-label="Add books">
            <span class="plate"><Icon name="plus" size={layout === 'grid' ? 30 : 20} /></span>
            {#if layout === 'list'}<span class="label">Add books</span>{/if}
          </button>
        {/if}
      </div>
    {:else}
      <p class="none">No books match.</p>
    {/if}
  {/if}
</div>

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
  :global(.ghost.nav.on) { color: var(--accent); }

  /* An outlined + : fills with the accent on hover. */
  .add-outline {
    display: grid; place-items: center; width: 30px; height: 30px; padding: 0;
    border: 1.5px solid var(--accent); border-radius: 8px; color: var(--accent); background: transparent;
    transition: background-color 120ms ease, color 120ms ease;
  }
  .add-outline:hover { background: var(--accent); color: #fff; border-color: var(--accent); }
  .add-outline:active { filter: brightness(0.92); }

  .primary {
    display: inline-flex; align-items: center; gap: 0.4rem; height: 30px; padding: 0 0.8rem;
    font-size: 0.85rem; border: none; border-radius: 8px; background: var(--accent); color: #fff;
  }
  .primary:hover { color: #fff; filter: brightness(1.08); }
  .primary.big { height: 40px; padding: 0 1.2rem; font-size: 0.95rem; border-radius: 10px; }

  .hero {
    position: relative; display: flex; gap: 1.5rem; align-items: center; padding: 1.25rem; margin-bottom: 1.75rem;
    border-radius: 16px; background: color-mix(in srgb, var(--fg) 4%, transparent);
  }
  .hero-close {
    position: absolute; top: 0.5rem; right: 0.5rem; display: grid; place-items: center; width: 30px; height: 30px; padding: 0;
    border: none; border-radius: 8px; color: var(--muted);
  }
  .hero-close:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }
  .hero-cover {
    width: 110px; aspect-ratio: 2 / 3; padding: 0; border: none; border-radius: 10px; overflow: hidden; flex-shrink: 0;
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.2);
  }
  .hero-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .hero-ph { width: 100%; height: 100%; display: grid; place-items: center; color: var(--muted); }
  .hero-meta { min-width: 0; flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 0.35rem; }
  .eyebrow { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); font-weight: 600; }
  .hero h1 { margin: 0; font-size: 1.4rem; line-height: 1.2; font-family: Georgia, 'Times New Roman', serif; }
  .hero-author { margin: 0; color: var(--muted); font-size: 0.9rem; }
  .hero-progress { display: flex; align-items: center; gap: 0.75rem; width: 100%; max-width: 420px; margin: 0.4rem 0 0.6rem; font-size: 0.8rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  .track { flex: 1; height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--fg) 12%, transparent); overflow: hidden; }
  .track div { height: 100%; background: var(--accent); border-radius: 3px; }

  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-bottom: 1.25rem; }
  .chips { display: flex; gap: 0.3rem; margin-right: auto; }
  .chips button {
    height: 30px; padding: 0 0.75rem; font-size: 0.82rem; border: none; border-radius: 999px;
    background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  .chips button:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 10%, transparent); }
  .chips button.active { background: var(--fg); color: var(--bg); }
  .count { opacity: 0.6; margin-left: 0.15rem; font-variant-numeric: tabular-nums; }

  .search {
    display: flex; align-items: center; gap: 0.4rem; height: 30px; padding: 0 0.6rem; border-radius: 8px;
    color: var(--muted); background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  .search input { width: 190px; border: none; outline: none; background: transparent; color: var(--fg); font: inherit; font-size: 0.85rem; }
  select {
    height: 30px; padding: 0 0.5rem; border: none; border-radius: 8px; font: inherit; font-size: 0.85rem;
    color: var(--fg); background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  select option { background: var(--bg); color: var(--fg); }
  .seg { display: flex; padding: 2px; border-radius: 8px; background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .seg button { display: grid; place-items: center; width: 30px; height: 26px; padding: 0; border: none; border-radius: 6px; }
  .seg button.active { background: var(--bg); color: var(--fg); box-shadow: 0 1px 3px rgb(0 0 0 / 0.15); }

  .books.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 1.75rem 1.25rem; }
  .books.list { display: flex; flex-direction: column; gap: 0.15rem; max-width: 900px; }

  /* The add tile is a cover with just an outline and a +, in neutral colours. */
  .add-tile { display: flex; min-width: 0; padding: 0; border: none; background: transparent; color: var(--muted); }
  .add-tile .plate {
    display: grid; place-items: center; aspect-ratio: 2 / 3; border-radius: 10px;
    border: 2px solid color-mix(in srgb, var(--muted) 55%, transparent);
    transition: border-color 140ms ease, color 140ms ease, transform 160ms ease;
  }
  .books.grid .add-tile { flex-direction: column; }
  .books.grid .add-tile .plate { width: 100%; }
  .books.list .add-tile { align-items: center; gap: 1rem; padding: 0.6rem; border-radius: 12px; }
  .books.list .add-tile .plate { width: 52px; border-radius: 6px; }
  .books.list .add-tile .label { font-size: 0.9rem; }
  .add-tile:hover { color: var(--fg); border: none; }
  .add-tile:hover .plate { border-color: var(--fg); transform: translateY(-3px); }
  .books.list .add-tile:hover { background: color-mix(in srgb, var(--fg) 5%, transparent); }

  .none { color: var(--muted); text-align: center; margin-top: 3rem; }

  .empty { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 0.5rem; }
  .empty-icon { display: grid; place-items: center; width: 84px; height: 84px; border-radius: 24px; margin-bottom: 0.5rem; color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); }
  .empty h1 { margin: 0; font-size: 1.3rem; }
  .empty p { margin: 0 0 1rem; color: var(--muted); }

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
