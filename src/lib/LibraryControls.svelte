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
  <!-- A phone has its search above these (Home). -->
  {#if !isMobile}<div class="find"><SearchBox bind:query /></div>{/if}
  <!-- With an arrow of our own: the system's sits hard against the edge of the box. -->
  <span class="sort">
    <select bind:value={sort} aria-label="Sort by">
      {#each SORTS as s}<option value={s.id}>{s.label}</option>{/each}
    </select>
    <Icon name="chevron" size={14} />
  </span>
  <div class="tools">
    {#if onNewFolder}
      <button class="tool" onclick={onNewFolder} title="New folder" aria-label="New folder">
        <Icon name="folderPlus" size={19} />
      </button>
    {/if}
    <!-- One button, showing the layout a press switches to. -->
    <button
      class="tool"
      onclick={() => (layout = layout === 'grid' ? 'list' : 'grid')}
      title={layout === 'grid' ? 'Show as a list' : 'Show as a grid'}
      aria-label={layout === 'grid' ? 'Show as a list' : 'Show as a grid'}
    >
      <Icon name={layout === 'grid' ? 'list' : 'grid'} size={18} />
    </button>
  </div>
</div>

<style>
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-bottom: 1.1rem; }
  .find { display: flex; flex: 1 1 0; min-width: 0; margin-right: auto; }
  /* No boxes: the sort order reads as a line of text, and the tools as icons. */
  .sort { position: relative; display: flex; }
  .sort :global(svg) {
    position: absolute; right: 0.55rem; top: 50%; translate: 0 -50%; rotate: 90deg; color: var(--muted); pointer-events: none;
  }
  select {
    appearance: none; -webkit-appearance: none; field-sizing: content; cursor: pointer;
    height: 34px; padding: 0 1.9rem 0 0.7rem; border: none; border-radius: 999px; font: inherit; font-size: 0.85rem;
    font-weight: 550; color: var(--fg); background: transparent;
  }
  select:hover { background: color-mix(in srgb, var(--fg) 7%, transparent); }
  select option { background: var(--bg); color: var(--fg); }
  .tools { display: flex; gap: 0.15rem; }
  .tool {
    display: grid; place-items: center; width: 36px; height: 36px; padding: 0; border: none; border-radius: 50%;
    color: var(--muted); background: transparent;
  }
  .tool:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 8%, transparent); }
  /* A phone: the order at the left edge of the page, the tools at the right one. */
  :global(html.mobile) .controls { margin-bottom: 0.85rem; }
  :global(html.mobile) select { height: 40px; padding-left: 0.15rem; padding-right: 1.6rem; font-size: 0.98rem; }
  :global(html.mobile) select:hover { background: transparent; }
  :global(html.mobile) .sort :global(svg) { right: 0.4rem; }
  :global(html.mobile) .tools { margin: 0 -0.5rem 0 auto; }
  :global(html.mobile) .tool { width: 44px; height: 44px; }
</style>
