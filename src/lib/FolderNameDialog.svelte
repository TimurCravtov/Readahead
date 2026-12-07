<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import Modal from './Modal.svelte'

  let {
    title,
    confirmLabel,
    initial = '',
    onSave,
    onCancel,
  }: {
    title: string
    confirmLabel: string
    initial?: string
    /** Rejects with the reason when the name is not accepted. */
    onSave: (name: string) => Promise<unknown>
    onCancel: () => void
  } = $props()

  let name = $state(untrack(() => initial))
  let error = $state('')
  let input: HTMLInputElement

  onMount(() => input.select())

  async function save() {
    try {
      await onSave(name)
    } catch (e) {
      error = String(e)
    }
  }
</script>

<Modal {title} {confirmLabel} onConfirm={save} {onCancel}>
  <input type="text" bind:this={input} bind:value={name} oninput={() => (error = '')} maxlength="60" placeholder="Folder name" aria-label="Folder name" />
  {#if error}<p role="alert">{error}</p>{/if}
</Modal>

<style>
  p { margin: 0.5rem 0 0; font-size: 0.82rem; color: #e5484d; }
</style>
