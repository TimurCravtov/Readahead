<script lang="ts">
  import { t } from '../i18n'
  import { openLink } from '../platform/links'
  import Dialog from '../ui/Dialog.svelte'
  import Icon from '../ui/Icon.svelte'
  import type { ReleaseNotes } from './changelog'
  import ReleaseNotesList from './ReleaseNotesList.svelte'

  // What changed, version by version. With an update waiting, its button (Update) is the dialog's main one; ✕ is
  // "later".
  let {
    title,
    releases,
    onClose,
    action = null,
  }: {
    title: string
    releases: ReleaseNotes[]
    onClose: () => void
    /** The main button, at the right of the bar (Update, for an update that is available). */
    action?: { label: string; run: () => void; disabled?: boolean } | null
  } = $props()

  const REPO = 'https://github.com/TimurCravtov/Readahead'
</script>

<Dialog {title} {onClose} action={action ?? undefined} width={480}>
  <!-- A request, and no more: nothing is given or held back for it, which GitHub's and the stores' rules would mind. -->
  <a class="star" href={REPO} onclick={(e) => (e.preventDefault(), openLink(REPO))}>
    <Icon name="star" size={17} />
    <span>{t('upd.star')}</span>
    <Icon name="external" size={14} />
  </a>
  <ReleaseNotesList {releases} />
</Dialog>

<style>
  .star {
    display: flex; align-items: center; gap: 0.6rem; margin-bottom: 1rem; padding: 0.7rem 0.9rem; border-radius: 14px;
    text-decoration: none; font-weight: 600; color: var(--accent); background: color-mix(in srgb, var(--accent) 13%, transparent);
  }
  .star span { flex: 1; }
  .star:hover { background: color-mix(in srgb, var(--accent) 20%, transparent); }
</style>
