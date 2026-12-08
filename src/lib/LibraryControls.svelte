<script lang="ts">
  import { ControlsRow, IconButton, PillSelect, SearchBox } from './ui'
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

{#snippet find()}
  <SearchBox bind:query label="Search title, author or tag" />
{/snippet}

<!-- A phone has its search above these (Home). -->
<ControlsRow search={isMobile ? undefined : find}>
  <PillSelect bind:value={sort} options={SORTS} label="Sort by" />
  {#snippet tools()}
    {#if onNewFolder}<IconButton icon="folderPlus" size={19} label="New folder" onclick={onNewFolder} />{/if}
    <!-- One button, showing the layout a press switches to. -->
    <IconButton
      icon={layout === 'grid' ? 'list' : 'grid'}
      label={layout === 'grid' ? 'Show as a list' : 'Show as a grid'}
      onclick={() => (layout = layout === 'grid' ? 'list' : 'grid')}
    />
  {/snippet}
</ControlsRow>
