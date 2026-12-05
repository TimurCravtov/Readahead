<script lang="ts">
  import { coverUrl, type Book } from './library'
  import Icon, { type IconName } from './Icon.svelte'
  import { ago } from './sync.svelte'
  import { bookMenu, closeBookMenu } from './bookMenu.svelte'
  import { isPinned, togglePin } from './pins.svelte'

  let {
    book,
    layout = 'grid',
    syncOn = false,
    onOpen,
    onRemove,
    onSync,
  }: {
    book: Book
    layout?: 'grid' | 'list'
    /** A sync service is set up, so books have a sync status and sync actions. */
    syncOn?: boolean
    onOpen: (b: Book) => void
    onRemove: (b: Book, everywhere: boolean) => void
    onSync: (b: Book, enabled: boolean) => void
  } = $props()

  const cover = $derived(coverUrl(book))
  const pinned = $derived(isPinned(book.id))
  const pct = $derived(Math.round(book.progress * 100))
  const status = $derived(
    book.progress >= 0.995 ? 'Finished' : book.lastReadAt ? `${pct}%` : 'New',
  )

  // Placeholder cover: a stable hue from the title.
  const hue = $derived([...book.title].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7))

  // Where the book stands with sync.
  const sync = $derived<{ icon: IconName; short: string; long: string }>(
    !book.syncEnabled
      ? { icon: 'cloudOff', short: 'This device only', long: 'Only on this device (not synced)' }
      : book.syncedAt
        ? { icon: 'cloudCheck', short: 'Synced', long: `Synced ${ago(book.syncedAt)}` }
        : { icon: 'cloudUp', short: 'Waiting to sync', long: 'Waiting to sync: it uploads at the next sync' },
  )

  const open = $derived(bookMenu.id === book.id)
  let menuEl = $state<HTMLElement>()
  // Keep the menu on screen: it opens down and right of the point, flipping when there is no room.
  const left = $derived(Math.max(8, Math.min(bookMenu.x, innerWidth - (menuEl?.offsetWidth ?? 250) - 8)))
  const top = $derived.by(() => {
    const h = menuEl?.offsetHeight ?? 260
    return bookMenu.y + h + 8 > innerHeight ? Math.max(8, bookMenu.y - h) : bookMenu.y
  })

  function openAt(x: number, y: number) {
    bookMenu.id = book.id
    bookMenu.x = x
    bookMenu.y = y
  }

  function onContext(e: MouseEvent) {
    e.preventDefault()
    openAt(e.clientX, e.clientY)
  }

  function openFromButton(e: MouseEvent) {
    e.stopPropagation()
    if (open) return closeBookMenu()
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    openAt(r.right - 250, r.bottom + 4)
  }

  /** Run a menu action, then close the menu. */
  const act = (f: () => void) => () => {
    closeBookMenu()
    f()
  }
</script>

<svelte:window onclick={closeBookMenu} onkeydown={(e) => e.key === 'Escape' && closeBookMenu()} onblur={closeBookMenu} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<article class="card {layout}" oncontextmenu={onContext}>
  <button class="cover" onclick={() => onOpen(book)} title="Read {book.title}">
    {#if cover}
      <img src={cover} alt="" loading="lazy" />
    {:else}
      <div class="placeholder" style="--h: {hue}">
        <span>{book.title}</span>
      </div>
    {/if}
    {#if syncOn}
      <span class="badge" class:off={!book.syncEnabled} title={sync.long} aria-label={sync.long}>
        <Icon name={sync.icon} size={layout === 'grid' ? 14 : 11} />
      </span>
    {/if}
    {#if pinned}
      <span class="pin" title="Pinned" aria-label="Pinned"><Icon name="pin" size={layout === 'grid' ? 13 : 10} filled /></span>
    {/if}
    {#if book.progress > 0}
      <div class="bar"><div style="width: {Math.max(2, pct)}%"></div></div>
    {/if}
  </button>

  <div class="meta">
    <button class="title" onclick={() => onOpen(book)}>{book.title}</button>
    <div class="author">{book.author || 'Unknown author'}</div>
    <div class="row">
      <span class="status" class:done={status === 'Finished'} class:new={status === 'New'}>
        {#if status === 'Finished'}<Icon name="check" size={12} />{/if}
        {status}
      </span>
      {#if layout === 'list' && book.page && book.totalPages}
        <span class="pages">Page {book.page} of {book.totalPages}</span>
      {/if}
      {#if layout === 'list' && syncOn}
        <span class="syncstate" class:off={!book.syncEnabled}><Icon name={sync.icon} size={12} /> {sync.short}</span>
      {/if}
      <span class="format">{book.format.toUpperCase()}</span>
      <div class="menu">
        <button class="icon-btn" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onclick={openFromButton}>
          <Icon name="more" />
        </button>
      </div>
    </div>
  </div>
</article>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    class="popover"
    role="menu"
    tabindex="-1"
    bind:this={menuEl}
    style="left: {left}px; top: {top}px; outline: none"
    onclick={(e) => e.stopPropagation()}
    oncontextmenu={(e) => e.preventDefault()}
  >
    <button role="menuitem" onclick={act(() => onOpen(book))}>
      <Icon name="play" size={14} /> {book.lastReadAt ? 'Continue reading' : 'Start reading'}
    </button>
    <button role="menuitem" onclick={act(() => togglePin(book.id))}>
      <Icon name="pin" size={14} /> {pinned ? 'Unpin' : 'Pin to top'}
    </button>

    {#if syncOn}
      <hr />
      <div class="state" class:off={!book.syncEnabled}><Icon name={sync.icon} size={14} /> {sync.long}</div>
      {#if book.syncEnabled}
        <button role="menuitem" onclick={act(() => onSync(book, false))}>
          <Icon name="cloudOff" size={14} /> Stop syncing this book
        </button>
      {:else}
        <button role="menuitem" onclick={act(() => onSync(book, true))}>
          <Icon name="cloudUp" size={14} /> Sync this book
        </button>
      {/if}
      <hr />
      {#if book.syncEnabled}
        <button role="menuitem" onclick={act(() => onRemove(book, false))}>
          <Icon name="trash" size={14} /> Remove from this device only
        </button>
        <button role="menuitem" class="danger" onclick={act(() => onRemove(book, true))}>
          <Icon name="trash" size={14} /> Delete everywhere
        </button>
      {:else}
        <button role="menuitem" class="danger" onclick={act(() => onRemove(book, false))}>
          <Icon name="trash" size={14} /> Remove from library
        </button>
      {/if}
    {:else}
      <hr />
      <button role="menuitem" class="danger" onclick={act(() => onRemove(book, false))}>
        <Icon name="trash" size={14} /> Remove from library
      </button>
    {/if}
  </div>
{/if}

<style>
  .card { position: relative; min-width: 0; }
  .card.grid { display: flex; flex-direction: column; gap: 0.6rem; }
  .card.list {
    display: flex; gap: 1rem; align-items: center;
    padding: 0.6rem; border-radius: 12px;
  }
  .card.list:hover { background: color-mix(in srgb, var(--fg) 5%, transparent); }

  .cover {
    position: relative; display: block; padding: 0; border: none; overflow: hidden;
    aspect-ratio: 2 / 3; border-radius: 10px;
    background: color-mix(in srgb, var(--fg) 6%, transparent);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.12), 0 6px 18px rgb(0 0 0 / 0.08);
    transition: transform 160ms ease, box-shadow 160ms ease;
  }
  .grid .cover { width: 100%; }
  .list .cover { width: 52px; flex-shrink: 0; border-radius: 6px; }
  .cover:hover { transform: translateY(-3px); box-shadow: 0 2px 4px rgb(0 0 0 / 0.14), 0 12px 28px rgb(0 0 0 / 0.14); }
  .cover img { width: 100%; height: 100%; object-fit: cover; display: block; }

  .placeholder {
    width: 100%; height: 100%; display: grid; place-items: center; padding: 12%;
    background: linear-gradient(160deg, hsl(var(--h) 45% 46%), hsl(calc(var(--h) + 40) 50% 30%));
    color: #fff; text-align: center; font-family: Georgia, 'Times New Roman', serif;
    font-size: 0.95rem; line-height: 1.25;
  }
  .list .placeholder { font-size: 0; }
  .placeholder span { display: -webkit-box; -webkit-line-clamp: 5; line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden; }

  .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: rgb(0 0 0 / 0.25); }
  .bar div { height: 100%; background: var(--accent); }

  .meta { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 0.15rem; }
  .title {
    padding: 0; border: none; text-align: left; font-weight: 600; font-size: 0.9rem;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .title:hover { color: var(--accent); }
  .author { color: var(--muted); font-size: 0.8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row { display: flex; align-items: center; gap: 0.5rem; margin-top: 0.2rem; font-size: 0.75rem; color: var(--muted); }
  .status { display: inline-flex; align-items: center; gap: 0.2rem; font-variant-numeric: tabular-nums; }
  .status.done { color: #3a9a5b; }
  .status.new { color: var(--accent); }
  .format { margin-left: auto; letter-spacing: 0.04em; font-size: 0.68rem; opacity: 0.8; }

  .menu { position: relative; }
  .icon-btn { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: none; border-radius: 7px; }
  .icon-btn:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }
  .popover {
    position: fixed; z-index: 100; min-width: 230px; max-width: 290px;
    display: flex; flex-direction: column; padding: 4px; border-radius: 10px;
    background: var(--bg); border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent);
    box-shadow: 0 10px 30px rgb(0 0 0 / 0.22);
  }
  .popover button {
    display: flex; align-items: center; gap: 0.5rem; padding: 0.45rem 0.6rem;
    border: none; border-radius: 7px; text-align: left; font-size: 0.82rem; color: var(--fg);
  }
  .popover button:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); }
  .popover .danger, .popover .danger:hover { color: #e5484d; }
  .popover hr { width: 100%; margin: 4px 0; border: none; border-top: 1px solid color-mix(in srgb, var(--muted) 25%, transparent); }
  .state { display: flex; align-items: center; gap: 0.5rem; padding: 0.3rem 0.6rem; font-size: 0.74rem; color: var(--muted); }
  .state:not(.off) { color: #3a9a5b; }

  /* Sync status chip on the cover. */
  .badge {
    position: absolute; top: 6px; left: 6px; display: grid; place-items: center;
    width: 24px; height: 24px; border-radius: 50%;
    background: rgb(0 0 0 / 0.55); color: #fff; backdrop-filter: blur(4px);
  }
  .list .badge { top: 3px; left: 3px; width: 18px; height: 18px; }
  .badge.off { background: rgb(0 0 0 / 0.4); color: rgb(255 255 255 / 0.75); }
  /* Pinned books are first in the library; the pin sits on the opposite corner from the sync chip. */
  .pin {
    position: absolute; top: 6px; right: 6px; display: grid; place-items: center;
    width: 24px; height: 24px; border-radius: 50%; background: var(--accent); color: #fff;
  }
  .list .pin { top: 3px; right: 3px; width: 18px; height: 18px; }
  .syncstate { display: inline-flex; align-items: center; gap: 0.25rem; }
  .syncstate.off { opacity: 0.8; }
</style>
