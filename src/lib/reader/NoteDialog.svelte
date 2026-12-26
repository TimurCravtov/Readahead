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
  <blockquote class="quote">
    <p>{quote}</p>
    <span class="mark" aria-hidden="true">”</span>
  </blockquote>
  <NoteEditor bind:value={note} class="filled" label={t('note.label')} hint={t('note.placeholder')} />
</Dialog>

<style>
  /* The passage as a quotation: in a box of its own, with the closing mark large at its right. */
  .quote {
    display: flex; flex-shrink: 0; align-items: flex-start; gap: 0.6rem; margin: 0; padding: 0.5rem 0.7rem; border-radius: 7px;
    background: color-mix(in srgb, var(--fg) 5%, transparent);
  }
  .quote p {
    flex: 1; min-width: 0; margin: 0; color: var(--muted); font-size: 0.82rem; line-height: 1.45; overflow-wrap: anywhere;
    display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }
  /* The glyph sits at the top of a tall line: only that part is given room. */
  .mark { flex-shrink: 0; height: 0.9rem; font: 1.8rem/1 Georgia, 'Noto Serif', serif; color: var(--muted); user-select: none; }
  :global(html.mobile) .quote p { font-size: 0.88rem; }
</style>
