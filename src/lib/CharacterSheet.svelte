<script lang="ts">
  import { untrack } from 'svelte'
  import Icon from './Icon.svelte'
  import CharacterList from './CharacterList.svelte'
  import type { Character } from './characters'

  // Over a selection: who the selected words could be, found among the book's characters, with a new one a tap away.
  let {
    characters,
    words,
    pageOf,
    onAdd,
    onEdit,
    onAlias,
    onJump,
    onClose,
  }: {
    characters: Character[]
    words: string
    pageOf: (progress: number | null) => string
    onAdd: (name: string) => void
    onEdit: (c: Character) => void
    onAlias: (c: Character, alias: string) => void
    onJump: (cfi: string) => void
    onClose: () => void
  } = $props()

  let query = $state(untrack(() => words))
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (Escape is the reader's) -->
<div class="backdrop" onclick={onClose}></div>
<div class="sheet" role="dialog" aria-label="Characters">
  <header>
    <Icon name="person" size={18} />
    <h2>Characters</h2>
    <button class="close" aria-label="Close" onclick={onClose}><Icon name="close" size={16} /></button>
  </header>
  <div class="scroll">
    <CharacterList {characters} bind:query {words} {pageOf} {onAdd} {onEdit} {onAlias} {onJump} />
  </div>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: 45; background: rgb(0 0 0 / 0.3); }
  .sheet {
    position: fixed; z-index: 46; left: 50%; bottom: 0; transform: translateX(-50%); width: min(520px, 100%); max-height: 75vh;
    display: flex; flex-direction: column; gap: 0.5rem; padding: 0.6rem 0.7rem calc(0.7rem + env(safe-area-inset-bottom));
    box-sizing: border-box; border-radius: 18px 18px 0 0; background: var(--bg); color: var(--fg);
    border: 1px solid color-mix(in srgb, var(--muted) 28%, transparent); border-bottom: none;
    box-shadow: 0 -10px 36px rgb(0 0 0 / 0.25);
  }
  header { display: flex; align-items: center; gap: 0.5rem; padding-left: 0.3rem; color: var(--accent); }
  h2 { flex: 1; margin: 0; font-size: 1rem; color: var(--fg); }
  .close { display: grid; place-items: center; width: 36px; height: 36px; padding: 0; border: none; border-radius: 50%; color: var(--muted); }
  .scroll { min-height: 0; overflow-y: auto; }
</style>
