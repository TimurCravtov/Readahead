<script lang="ts">
  import { t } from '../i18n'
  import { untrack } from 'svelte'
  import NoteEditor from '../notes/NoteEditor.svelte'
  import Dialog from '../ui/Dialog.svelte'

  // Writing a note on a highlighted passage.
  let {
    quote,
    initial = '',
    onSave,
    onCancel,
  }: {
    quote: string
    initial?: string
    /** An empty note takes the note off. */
    onSave: (note: string) => void
    onCancel: () => void
  } = $props()

  let note = $state(untrack(() => initial))
</script>

<Dialog title={initial ? t('note.edit') : t('note.add')} compact width={560} onClose={onCancel} action={{ label: t('ui.save'), run: () => onSave(note) }}>
  <p class="quote">{quote}</p>
  <NoteEditor bind:value={note} class="filled" label={t('note.label')} hint={t('note.placeholder')} />
</Dialog>

<style>
  .quote {
    margin: 0; padding-left: 0.6rem; border-left: 3px solid var(--accent); color: var(--muted); font-size: 0.84rem; line-height: 1.4;
    display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }
  :global(html.mobile) .quote { font-size: 0.9rem; }
</style>
