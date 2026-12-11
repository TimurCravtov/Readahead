<script lang="ts" module>
  export type PanelTab = 'bookmarks' | 'notes' | 'characters'
</script>

<script lang="ts">
  import Icon, { type IconName } from '../ui/Icon.svelte'
  import { sidePanel } from './sidePanel'
  import { settings } from '../settings/settings.svelte'
  import { colorValue, type Highlight } from './highlights'
  import type { Bookmark } from './bookmarks'
  import CharacterList from '../characters/CharacterList.svelte'
  import type { Character } from '../characters/characters'

  let {
    tab,
    bookmarks,
    highlights,
    characters,
    bookmarked,
    renameCfi,
    pageOf,
    onTab,
    onClose,
    onToggleBookmark,
    onJump,
    onDeleteBookmark,
    onRename,
    onRenameShown,
    onDeleteHighlight,
    onEditNote,
    onAddCharacter,
    onEditCharacter,
  }: {
    tab: PanelTab
    /** Both lists arrive in book order. */
    bookmarks: Bookmark[]
    highlights: Highlight[]
    /** In the order the book brings them in. */
    characters: Character[]
    /** Whether the page on screen is bookmarked. */
    bookmarked: boolean
    /** A bookmark that was just made, to be named straight away. */
    renameCfi: string | null
    /** "p. 12" for a 0..1 position in the book, or '' if unknown. */
    pageOf: (progress: number | null) => string
    onTab: (t: PanelTab) => void
    onClose: () => void
    onToggleBookmark: () => void
    onJump: (cfi: string) => void
    onDeleteBookmark: (cfi: string) => void
    onRename: (cfi: string, name: string) => void
    onRenameShown: () => void
    onDeleteHighlight: (cfi: string) => void
    onEditNote: (cfi: string) => void
    onAddCharacter: (name: string) => void
    onEditCharacter: (c: Character) => void
  } = $props()

  // Bookmarks and notes are filtered here.
  let filter = $state({ bookmarks: '', notes: '', characters: '' })
  let openCharacter = $state<string | null>(null)
  let editing = $state<string | null>(null)
  let draft = $state('')

  const matches = (needle: string, ...fields: (string | undefined)[]) => {
    const n = needle.trim().toLowerCase()
    return !n || fields.some((f) => f?.toLowerCase().includes(n))
  }
  const shownBookmarks = $derived(
    bookmarks.filter((b) => matches(filter.bookmarks, b.name, b.label, b.excerpt)),
  )
  const shownHighlights = $derived(highlights.filter((h) => matches(filter.notes, h.text, h.note ?? '')))

  const pos = (progress: number | null) => {
    if (progress == null) return ''
    const page = pageOf(progress)
    return `${page ? page + ' · ' : ''}${Math.round(progress * 100)}%`
  }

  function startRename(b: Bookmark) {
    editing = b.cfi
    draft = b.name
  }
  function finishRename(save: boolean) {
    const cfi = editing
    editing = null
    const name = draft.trim()
    if (save && cfi && name) onRename(cfi, name)
  }

  // A bookmark that has just been made opens with its name ready to type over.
  $effect(() => {
    if (!renameCfi) return
    const b = bookmarks.find((x) => x.cfi === renameCfi)
    if (b && tab === 'bookmarks') {
      startRename(b)
      onRenameShown()
    }
  })

  const focusSelect = (el: HTMLInputElement) => {
    el.focus()
    el.select()
  }
  // In the order of their buttons in the title bar. (Searching has a line of its own, SearchBar.)
  const ALL_TABS: { id: PanelTab; label: string; icon: IconName }[] = [
    { id: 'notes', label: 'Notes', icon: 'notes' },
    { id: 'bookmarks', label: 'Bookmarks', icon: 'bookmark' },
    { id: 'characters', label: 'Characters', icon: 'person' },
  ]
  const tabs = $derived(ALL_TABS.filter((t) => t.id !== 'characters' || settings.characters))
  const counts = $derived({ notes: highlights.length, bookmarks: bookmarks.length, characters: characters.length })

  // The tabs scroll sideways when they don't all fit: the open one is brought into view.
  let tabRow: HTMLDivElement
  $effect(() => {
    const on = tabRow.children[tabs.findIndex((t) => t.id === tab)] as HTMLElement
    const left = on.offsetLeft - tabRow.offsetLeft
    tabRow.scrollLeft = Math.max(left + on.offsetWidth - tabRow.clientWidth, Math.min(tabRow.scrollLeft, left))
  })
</script>

<aside class="panel" aria-label="Notes, bookmarks and characters" transition:sidePanel={{ from: 'right' }}>
  <header>
    <div class="tabs" role="tablist" bind:this={tabRow}>
      {#each tabs as t (t.id)}
        <button role="tab" aria-selected={tab === t.id} class:active={tab === t.id} onclick={() => onTab(t.id)}>
          <span class="ic">
            <Icon name={t.icon} size={18} />
            {#if counts[t.id]}<span class="count">{counts[t.id]}</span>{/if}
          </span>
          <span>{t.label}</span>
        </button>
      {/each}
    </div>
    <button class="close" aria-label="Close" onclick={onClose}><Icon name="close" size={16} /></button>
  </header>

  <div class="body">
    {#if tab === 'bookmarks'}
      <button class="add" class:on={bookmarked} onclick={onToggleBookmark}>
        <Icon name="bookmark" size={16} filled={bookmarked} />
        {bookmarked ? 'Remove bookmark from this page' : 'Bookmark this page'}
        <kbd>Ctrl D</kbd>
      </button>
      {#if bookmarks.length}
        <label class="field">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Search bookmarks" bind:value={filter.bookmarks} />
        </label>
      {/if}

      {#if shownBookmarks.length}
        <ul class="marks">
          {#each shownBookmarks as b (b.cfi)}
            <li>
              {#if editing === b.cfi}
                <div class="naming">
                  <input
                    class="rename"
                    aria-label="Bookmark name"
                    bind:value={draft}
                    use:focusSelect
                    onblur={() => finishRename(true)}
                    onkeydown={(e) => {
                      e.stopPropagation()
                      if (e.key === 'Enter') e.currentTarget.blur()
                      else if (e.key === 'Escape') finishRename(false)
                    }}
                  />
                  <!-- Pressing it must not take the focus first: leaving the field saves, and the button would be gone. -->
                  <button class="ok" aria-label="OK" title="OK (Enter)" onpointerdown={(e) => e.preventDefault()} onclick={() => finishRename(true)}>
                    <Icon name="check" size={18} />
                  </button>
                </div>
              {:else}
                <button class="item" onclick={() => onJump(b.cfi)}>
                  <span class="head">
                    <span class="label">{b.name || b.label || 'Bookmark'}</span>
                    <span class="pct">{pos(b.progress)}</span>
                  </span>
                  {#if b.label && b.label !== b.name}<span class="chapter">{b.label}</span>{/if}
                  {#if b.excerpt}<span class="text">{b.excerpt}</span>{/if}
                </button>
                <span class="row-actions">
                  <button class="del" aria-label="Rename bookmark" title="Rename" onclick={() => startRename(b)}>
                    <Icon name="pencil" size={15} />
                  </button>
                  <button class="del" aria-label="Remove bookmark" title="Remove" onclick={() => onDeleteBookmark(b.cfi)}>
                    <Icon name="trash" size={15} />
                  </button>
                </span>
              {/if}
            </li>
          {/each}
        </ul>
      {:else if bookmarks.length}
        <p class="empty">No bookmark matches “{filter.bookmarks}”.</p>
      {:else}
        <p class="empty">No bookmarks yet. Bookmark a page to come back to it later.</p>
      {/if}
    {:else if tab === 'characters'}
      <CharacterList
        {characters}
        bind:query={filter.characters}
        bind:open={openCharacter}
        {pageOf}
        onAdd={onAddCharacter}
        onEdit={onEditCharacter}
        {onJump}
      />
    {:else}
      {#if highlights.length}
        <label class="field">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Search notes" bind:value={filter.notes} />
        </label>
      {/if}
      {#if shownHighlights.length}
        <ul class="highlights">
          {#each shownHighlights as h (h.cfi)}
            <li>
              <button class="item" onclick={() => onJump(h.cfi)}>
                <span
                  class="text quote"
                  class:underline={h.style === 'underline'}
                  style="--c: {colorValue(h.color)}"
                >{h.text}</span>
                {#if h.note}<span class="written">{h.note}</span>{/if}
                {#if pos(h.progress)}<span class="pct where">{pos(h.progress)}</span>{/if}
              </button>
              <span class="row-actions">
                <button class="del" aria-label={h.note ? 'Edit note' : 'Add a note'} title={h.note ? 'Edit note' : 'Add a note'} onclick={() => onEditNote(h.cfi)}>
                  <Icon name="pencil" size={15} />
                </button>
                <button class="del" aria-label="Remove highlight" title="Remove" onclick={() => onDeleteHighlight(h.cfi)}>
                  <Icon name="trash" size={15} />
                </button>
              </span>
            </li>
          {/each}
        </ul>
      {:else if highlights.length}
        <p class="empty">No note matches “{filter.notes}”.</p>
      {:else}
        <p class="empty">No notes yet. Select some text to highlight or underline it.</p>
      {/if}
    {/if}
  </div>
</aside>

<style>
  .panel {
    position: absolute; top: 46px; /* under the reader's title bar */ right: 0; bottom: 0; z-index: 12; width: min(340px, 90%);
    display: flex; flex-direction: column; background: var(--bg);
    border-left: 1px solid color-mix(in srgb, var(--muted) 28%, transparent);
    box-shadow: -12px 0 32px rgb(0 0 0 / 0.14);
  }

  header { display: flex; align-items: center; gap: 0.25rem; padding: 0.4rem 0.4rem 0.35rem; border-bottom: 1px solid color-mix(in srgb, var(--muted) 22%, transparent); }
  .tabs { display: flex; gap: 2px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; }
  .tabs button {
    display: flex; flex: 1 0 auto; flex-direction: column; align-items: center; gap: 2px;
    padding: 0.25rem 0.4rem; border: none; border-radius: 10px; font-size: 0.75rem; white-space: nowrap; color: var(--muted);
  }
  .tabs button:hover { color: var(--fg); }
  .tabs button.active { color: var(--fg); font-weight: 600; }
  .ic { position: relative; display: grid; place-items: center; width: 44px; height: 26px; border-radius: 13px; }
  .tabs button:hover .ic { background: color-mix(in srgb, var(--fg) 7%, transparent); }
  .tabs button.active .ic { background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); }
  .count { position: absolute; top: 0; left: calc(50% + 10px); font-size: 0.65rem; font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
  .close { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: none; border-radius: 8px; }
  .close:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }

  .body { flex: 1; min-height: 0; overflow-y: auto; padding: 0.6rem; }

  .add {
    display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.55rem 0.7rem; margin-bottom: 0.6rem;
    border-radius: 10px; border: 1px dashed color-mix(in srgb, var(--muted) 50%, transparent); font-size: 0.85rem; text-align: left;
  }
  .add.on { border-style: solid; border-color: var(--accent); color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, transparent); }
  kbd { margin-left: auto; font: inherit; font-size: 0.7rem; opacity: 0.6; }

  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.2rem; }
  li { position: relative; }
  .item {
    display: flex; flex-direction: column; gap: 0.2rem; width: 100%; padding: 0.55rem 3.4rem 0.55rem 0.7rem;
    border: none; border-radius: 10px; text-align: left; font-size: 0.85rem; color: var(--fg);
  }
  .item:hover { background: color-mix(in srgb, var(--fg) 7%, transparent); color: var(--fg); }
  .head { display: flex; align-items: baseline; gap: 0.5rem; }
  .label { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pct { font-size: 0.75rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  .text {
    color: var(--muted); font-size: 0.8rem; line-height: 1.35;
    display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }
  /* Notes: show each passage the way it is marked in the book. */
  .quote { color: var(--fg); padding: 0.05rem 0.25rem; border-radius: 3px; width: fit-content; max-width: 100%; }
  .quote:not(.underline) { background: color-mix(in srgb, var(--c) 32%, transparent); box-decoration-break: clone; -webkit-box-decoration-break: clone; }
  .quote.underline { text-decoration: underline; text-decoration-color: var(--c); text-decoration-thickness: 2px; text-underline-offset: 3px; padding-left: 0; }

  .row-actions { position: absolute; top: 0.4rem; right: 0.35rem; display: flex; gap: 1px; opacity: 0; transition: opacity 100ms ease; }
  li:hover .row-actions, .row-actions:focus-within { opacity: 1; }
  .del {
    display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: none; border-radius: 7px;
  }
  .del:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }
  .del[aria-label^='Remove']:hover { background: color-mix(in srgb, #e5484d 16%, transparent); color: #e5484d; }

  .field {
    display: flex; align-items: center; gap: 0.5rem; padding: 0 0.65rem; margin-bottom: 0.6rem; height: 34px; border-radius: 10px;
    border: 1px solid color-mix(in srgb, var(--muted) 35%, transparent); color: var(--muted);
  }
  .field:focus-within { border-color: var(--accent); }
  .field input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; color: var(--fg); font: inherit; font-size: 0.85rem; }
  .naming { display: flex; align-items: stretch; gap: 0.35rem; }
  .ok {
    display: grid; place-items: center; width: 36px; flex-shrink: 0; padding: 0; border: none; border-radius: 10px;
    background: var(--accent); color: #fff;
  }
  .ok:hover { background: var(--accent); color: #fff; filter: brightness(1.1); }
  .rename {
    flex: 1; min-width: 0; box-sizing: border-box; padding: 0.5rem 0.7rem; border-radius: 10px; font: inherit; font-size: 0.85rem; font-weight: 600;
    color: var(--fg); background: transparent; border: 1px solid var(--accent); outline: none;
  }
  .chapter { font-size: 0.75rem; color: var(--muted); }
  .written { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.4; padding-left: 0.5rem; border-left: 2px solid var(--accent); }
  .where { align-self: flex-start; }
  .empty { margin: 2rem 1rem; text-align: center; color: var(--muted); font-size: 0.85rem; line-height: 1.5; }

  /* Phones: nothing hides until hover, and everything is finger-sized. */
  :global(html.mobile) .panel { width: min(max(67%, 260px), 440px); top: 52px; }
  /* The tabs and the close button share the narrower width. */
  :global(html.mobile) header { gap: 0; padding: 0.35rem 0.25rem; }
  :global(html.mobile) .tabs button { padding: 0.35rem 0.25rem; font-size: 0.8rem; }
  :global(html.mobile) .close { width: 34px; height: 44px; flex-shrink: 0; }
  :global(html.mobile) kbd { display: none; }
  :global(html.mobile) .add { padding: 0.8rem; font-size: 1rem; }
  :global(html.mobile) .field { height: 46px; }
  :global(html.mobile) .field input, :global(html.mobile) .rename { font-size: 1rem; }
  :global(html.mobile) .item { padding: 0.8rem 3rem 0.8rem 0.8rem; font-size: 1rem; }
  /* A bookmark's two buttons sit beside its name only, so the text below has the full width. */
  :global(html.mobile) .marks .item { padding-right: 0.8rem; }
  :global(html.mobile) .marks .head { flex-direction: column; align-items: flex-start; gap: 0.1rem; padding-right: 4.4rem; min-height: 34px; }
  :global(html.mobile) .marks .label { white-space: normal; overflow-wrap: anywhere; }
  :global(html.mobile) .ok { width: 46px; }
  :global(html.mobile) .text { font-size: 0.9rem; }
  :global(html.mobile) .row-actions { opacity: 1; top: 0.5rem; right: 0.3rem; gap: 0; }
  :global(html.mobile) .del { width: 44px; height: 44px; }
  :global(html.mobile) .highlights .item { padding-right: 5rem; }
  :global(html.mobile) .written { font-size: 0.9rem; }
  :global(html.mobile) .highlights .del { width: 36px; height: 40px; }
  :global(html.mobile) .marks .del { width: 38px; height: 38px; }
</style>
