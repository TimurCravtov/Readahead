<script lang="ts">
  import { untrack } from 'svelte'
  import Modal from '../ui/Modal.svelte'
  import { hasTag } from './folders'

  let {
    title,
    tags,
    known,
    onSave,
    onCancel,
  }: {
    title: string
    /** The book's tags now. */
    tags: string[]
    /** Every tag in use in the library. */
    known: string[]
    onSave: (tags: string[]) => void
    onCancel: () => void
  } = $props()

  let picked = $state(untrack(() => [...tags]))
  let draft = $state('')
  const all = $derived([...known, ...picked.filter((t) => !hasTag(known, t))])

  const toggle = (tag: string) =>
    (picked = hasTag(picked, tag) ? picked.filter((t) => t.toLowerCase() !== tag.toLowerCase()) : [...picked, tag])

  /** Pick what is typed (commas separate several). */
  function addDraft() {
    for (const part of draft.split(',')) {
      const name = part.trim().replace(/\s+/g, ' ')
      if (name && !hasTag(picked, name)) picked = [...picked, all.find((t) => t.toLowerCase() === name.toLowerCase()) ?? name]
    }
    draft = ''
  }

  /** Enter adds the typed tag; with nothing typed it saves. */
  function submit() {
    if (draft.trim()) return addDraft()
    onSave($state.snapshot(picked))
  }
</script>

<Modal {title} onConfirm={submit} {onCancel}>
  {#if all.length}
    <div class="chips">
      {#each all as tag (tag.toLowerCase())}
        <button type="button" aria-pressed={hasTag(picked, tag)} class:on={hasTag(picked, tag)} onclick={() => toggle(tag)}>
          {tag}
        </button>
      {/each}
    </div>
  {/if}
  <!-- svelte-ignore a11y_autofocus -->
  <input type="text" bind:value={draft} maxlength="30" placeholder="New tag, then Enter" aria-label="New tag" autofocus={!all.length} />
</Modal>

<style>
  .chips { display: flex; flex-wrap: wrap; gap: 0.35rem; max-height: 35vh; overflow-y: auto; margin-bottom: 0.8rem; }
  .chips button {
    min-height: 30px; padding: 0 0.75rem; font-size: 0.85rem; border: none; border-radius: 999px;
    background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); overflow-wrap: anywhere;
  }
  .chips button.on, .chips button.on:hover { background: var(--fg); color: var(--bg); }
</style>
