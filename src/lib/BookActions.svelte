<script lang="ts">
  import { canShare, type Book } from './library'
  import Icon, { type IconName } from './Icon.svelte'
  import { ago } from './sync.svelte'
  import { menuAction as act } from './bookMenu.svelte'
  import Menu from './Menu.svelte'
  import { isPinned, togglePin } from './pins.svelte'

  // A book's menu: from its card in the library (the ⋯ button or a right click) and from its own page.
  let {
    book,
    syncOn = false,
    onOpen,
    onRemove,
    onSync,
    onMove,
    onTags,
    onShare,
  }: {
    book: Book
    syncOn?: boolean
    onOpen: (b: Book) => void
    onRemove: (b: Book, everywhere: boolean) => void
    onSync: (b: Book, enabled: boolean) => void
    onMove: (b: Book) => void
    onTags: (b: Book) => void
    onShare: (b: Book) => void
  } = $props()

  const pinned = $derived(isPinned(book.id))
  const sync = $derived<{ icon: IconName; long: string }>(
    !book.syncEnabled
      ? { icon: 'cloudOff', long: 'Only on this device (not synced)' }
      : book.syncedAt
        ? { icon: 'cloud', long: `Synced ${ago(book.syncedAt)}` }
        : { icon: 'cloudWait', long: 'Waiting to sync: it uploads at the next sync' },
  )
</script>

<Menu>
  <button role="menuitem" onclick={act(() => onOpen(book))}>
    <Icon name="play" size={14} /> {book.lastReadAt ? 'Continue reading' : 'Start reading'}
  </button>
  <button role="menuitem" onclick={act(() => togglePin(book.id))}>
    <Icon name="pin" size={14} /> {pinned ? 'Unpin' : 'Pin to top'}
  </button>
  <button role="menuitem" onclick={act(() => onMove(book))}>
    <Icon name="folder" size={14} /> Move to folder…
  </button>
  <button role="menuitem" onclick={act(() => onTags(book))}>
    <Icon name="tag" size={14} /> Tags…
  </button>
  {#if canShare}
    <button role="menuitem" onclick={act(() => onShare(book))}>
      <Icon name="share" size={14} /> Share…
    </button>
  {/if}

  {#if syncOn}
    <hr />
    <div class="state" class:off={!book.syncEnabled}><Icon name={sync.icon} size={14} /> {sync.long}</div>
    {#if book.syncEnabled}
      <button role="menuitem" onclick={act(() => onSync(book, false))}>
        <Icon name="cloudOff" size={14} /> Stop syncing this book
      </button>
    {:else}
      <button role="menuitem" onclick={act(() => onSync(book, true))}>
        <Icon name="cloud" size={14} /> Sync this book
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
</Menu>

<style>
  /* Where the book stands with sync, among the items. */
  .state { display: flex; align-items: center; gap: 0.65rem; padding: 0.35rem 0.65rem; font-size: 0.78rem; color: var(--muted); }
  :global(html.mobile) .state { gap: 0.8rem; font-size: 0.88rem; }
  .state:not(.off) { color: #3a9a5b; }
</style>
