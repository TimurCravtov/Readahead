<script lang="ts">
  import Icon from '../ui/Icon.svelte'
  import Menu from '../ui/Menu.svelte'
  import { menuAction } from './bookMenu.svelte'
  import type { TagAction } from './folders'

  // The menu a tag shows when held (or right clicked). It changes the tag on every book.
  let { canMerge, onPick }: { canMerge: boolean; onPick: (action: TagAction) => void } = $props()
</script>

<Menu>
  <button role="menuitem" onclick={menuAction(() => onPick('rename'))}><Icon name="pencil" size={14} /> Rename</button>
  {#if canMerge}
    <button role="menuitem" onclick={menuAction(() => onPick('merge'))}><Icon name="tag" size={14} /> Merge with…</button>
  {/if}
  <hr />
  <button role="menuitem" class="danger" onclick={menuAction(() => onPick('delete'))}>
    <Icon name="trash" size={14} /> Delete from all books
  </button>
</Menu>
