<script lang="ts">
  import Icon from './Icon.svelte'
  import SearchBox from './SearchBox.svelte'
  import { isMobile } from './platform'
  import { SORTS, type Sort, type Layout } from './libraryView'

  let {
    query = $bindable(),
    sort = $bindable(),
    layout = $bindable(),
    onNewFolder,
  }: {
    query: string
    sort: Sort
    layout: Layout
    /** Left out where no folder can be made: in the deepest folder, and while searching or filtering. */
    onNewFolder?: () => void
  } = $props()
</script>

<div class="controls">
  <!-- A phone has its search in the title bar (Home). -->
  {#if !isMobile}<div class="find"><SearchBox bind:query /></div>{/if}
  <!-- With an arrow of our own: the system's sits hard against the edge of the box. -->
  <span class="sort">
    <select bind:value={sort} aria-label="Sort by">
      {#each SORTS as s}<option value={s.id}>{s.label}</option>{/each}
    </select>
    <Icon name="chevron" size={14} />
  </span>
  {#if onNewFolder}
    <button class="new" onclick={onNewFolder} title="New folder" aria-label="New folder">
      <Icon name="folderPlus" size={18} />
    </button>
  {/if}
  <div class="seg" role="group" aria-label="Layout">
    <button aria-label="Grid" class:active={layout === 'grid'} onclick={() => (layout = 'grid')}>
      <Icon name="grid" size={15} />
    </button>
    <button aria-label="List" class:active={layout === 'list'} onclick={() => (layout = 'list')}>
      <Icon name="list" size={15} />
    </button>
  </div>
</div>

<style>
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-bottom: 1.25rem; }
  .find { display: flex; flex: 1 1 0; min-width: 0; margin-right: auto; }
  .sort { position: relative; display: flex; }
  .sort :global(svg) {
    position: absolute; right: 0.6rem; top: 50%; translate: 0 -50%; rotate: 90deg; color: var(--muted); pointer-events: none;
  }
  select {
    appearance: none; -webkit-appearance: none; cursor: pointer;
    height: 30px; padding: 0 2rem 0 0.75rem; border: none; border-radius: 8px; font: inherit; font-size: 0.85rem;
    color: var(--fg); background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  select option { background: var(--bg); color: var(--fg); }
  /* The folder-with-a-plus, as high as the sort box beside it. */
  .new {
    display: grid; place-items: center; width: 34px; height: 30px; padding: 0; border: none; border-radius: 8px;
    background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  .new:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 12%, transparent); }
  :global(html.mobile) .new { min-height: 0; width: 40px; }
  .seg { display: flex; padding: 2px; border-radius: 8px; background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .seg button { display: grid; place-items: center; width: 30px; height: 26px; padding: 0; border: none; border-radius: 6px; }
  .seg button.active { background: var(--bg); color: var(--fg); box-shadow: 0 1px 3px rgb(0 0 0 / 0.15); }
  :global(html.mobile) .seg { margin-left: auto; }
  /* As high as the sort box beside it, not the 44px a phone gives buttons; wider instead, to stay easy to hit. */
  :global(html.mobile) .seg button { min-height: 0; width: 38px; }
</style>
