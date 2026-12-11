<script lang="ts">
  import { cubicOut } from 'svelte/easing'
  import Icon from '../ui/Icon.svelte'
  import { settings } from '../settings/settings.svelte'

  // What to do with the books picked in the library, all at once. It rises from the bottom while any are picked.
  let {
    count,
    total,
    allPinned,
    allSynced,
    syncOn,
    onPin,
    onMove,
    onTags,
    onSync,
    onRemove,
    onAll,
    onClear,
  }: {
    count: number
    /** How many books are shown, for "Select all". */
    total: number
    allPinned: boolean
    allSynced: boolean
    syncOn: boolean
    onPin: () => void
    onMove: () => void
    onTags: () => void
    onSync: () => void
    onRemove: () => void
    onAll: () => void
    onClear: () => void
  } = $props()

  const rise = (_node: Element) => ({
    duration: settings.animations ? 200 : 0,
    easing: cubicOut,
    css: (t: number, u: number) => `opacity: ${t}; translate: 0 ${u * 24}px`,
  })
</script>

<div class="bar" role="toolbar" aria-label="Selected books" transition:rise>
  <button class="icon" onclick={onClear} aria-label="Clear selection" title="Clear selection (Esc)"><Icon name="close" size={16} /></button>
  <span class="count">{count ? `${count} selected` : 'Select books'}</span>
  {#if count < total}
    <button class="text" onclick={onAll} title="Select all (Ctrl+A)">Select all</button>
  {/if}
  <span class="gap"></span>
  <fieldset class="actions" disabled={!count}>
  <button onclick={onPin} title={allPinned ? 'Unpin' : 'Pin to top'}><Icon name="pin" size={16} /><span>{allPinned ? 'Unpin' : 'Pin'}</span></button>
  <button onclick={onMove} title="Move to folder"><Icon name="folder" size={16} /><span>Move</span></button>
  <button onclick={onTags} title="Tags"><Icon name="tag" size={16} /><span>Tags</span></button>
  {#if syncOn}
    <button onclick={onSync} title={allSynced ? 'Stop syncing' : 'Sync'}>
      <Icon name={allSynced ? 'cloudOff' : 'cloud'} size={16} /><span>{allSynced ? 'Stop syncing' : 'Sync'}</span>
    </button>
  {/if}
  <button class="danger" onclick={onRemove} title="Remove"><Icon name="trash" size={16} /><span>Remove</span></button>
  </fieldset>
</div>

<style>
  .bar {
    position: fixed; left: 50%; bottom: calc(1.25rem + env(safe-area-inset-bottom)); z-index: 40;
    transform: translateX(-50%); width: max-content; max-width: calc(100vw - 1.5rem); box-sizing: border-box;
    display: flex; align-items: center; gap: 0.25rem; padding: 0.4rem 0.5rem;
    border-radius: 14px; background: var(--panel, var(--bg)); color: var(--fg);
    border: 1px solid color-mix(in srgb, var(--fg) 12%, transparent);
    box-shadow: 0 8px 30px rgb(0 0 0 / 0.22), 0 2px 6px rgb(0 0 0 / 0.12);
    font-family: system-ui, sans-serif; font-size: 0.85rem;
  }
  /* The actions, dimmed until a book is picked. */
  .actions { display: flex; align-items: center; gap: 0.25rem; min-width: 0; border: none; margin: 0; padding: 0; }
  button:disabled { opacity: 0.4; pointer-events: none; }
  .count { padding: 0 0.35rem; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .gap { width: 0.5rem; flex-shrink: 0; }
  button {
    display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.45rem 0.6rem; border: none; border-radius: 9px;
    background: transparent; color: inherit; font: inherit; white-space: nowrap;
  }
  button :global(svg) { color: var(--muted); transition: color 120ms ease; }
  button:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); }
  button:hover :global(svg) { color: var(--fg); }
  .icon { padding: 0.45rem; }
  .text { color: var(--accent); }
  .danger:hover { color: #e5484d; background: color-mix(in srgb, #e5484d 10%, transparent); }
  .danger:hover :global(svg) { color: #e5484d; }
  /* Narrow (a phone): the actions get a row of their own under the count, each with its name under its icon, so all
     of them fit whatever the width. */
  @media (max-width: 640px) {
    .bar { left: 0.75rem; right: 0.75rem; transform: none; width: auto; max-width: none; flex-wrap: wrap; row-gap: 0.3rem; }
    .gap { flex: 1; }
    .actions {
      flex-basis: 100%; justify-content: space-around; gap: 0; padding-top: 0.3rem;
      border-top: 1px solid color-mix(in srgb, var(--fg) 10%, transparent);
    }
    .actions button { flex: 1; min-width: 0; flex-direction: column; gap: 0.15rem; padding: 0.4rem 0.1rem; font-size: 0.72rem; }
    .actions button span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
    .actions button :global(svg) { width: 20px; height: 20px; }
  }
</style>
