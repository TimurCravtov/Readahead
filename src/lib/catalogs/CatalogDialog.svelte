<script lang="ts">
  import { untrack } from 'svelte'
  import Modal from '../ui/Modal.svelte'
  import { saveCatalog, type Catalog } from './catalogs.svelte'

  let { editing, onDone }: { editing?: Catalog; onDone: () => void } = $props()

  let url = $state(untrack(() => editing?.url ?? ''))
  let name = $state(untrack(() => editing?.name ?? ''))
  let error = $state('')

  async function add() {
    try {
      await saveCatalog(name, url, editing)
      onDone()
    } catch (e) {
      // `new URL` throws a TypeError whose message means nothing to a reader.
      error = e instanceof TypeError ? 'That is not a web address' : e instanceof Error ? e.message : String(e)
    }
  }
</script>

<Modal title={editing ? 'Edit catalog' : 'Add a catalog'} confirmLabel={editing ? 'Save' : 'Add'} onConfirm={add} onCancel={onDone}>
  <div class="fields">
    <!-- svelte-ignore a11y_autofocus -->
    <input type="text" inputmode="url" autocapitalize="off" spellcheck="false" bind:value={url} oninput={() => (error = '')} placeholder="OPDS address" aria-label="OPDS address" autofocus={!editing} />
    <input type="text" bind:value={name} maxlength="60" placeholder="Name (optional)" aria-label="Name" />
  </div>
  {#if error}<p role="alert">{error}</p>{/if}
</Modal>

<style>
  .fields { display: flex; flex-direction: column; gap: 0.5rem; }
  p { margin: 0.5rem 0 0; font-size: 0.82rem; color: #e5484d; }
</style>
