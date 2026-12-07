<script lang="ts">
  import Icon from './Icon.svelte'
  import SettingsPanel from './SettingsPanel.svelte'

  // The library's settings, as a page of their own. (In a book they stay a panel over the page.)
  let { onBack }: { onBack: () => void } = $props()
</script>

<section class="settings">
  <header>
    <button class="ghost" onclick={onBack} title="Back to library (Esc)"><Icon name="back" /><span>Library</span></button>
    <h1>Settings</h1>
  </header>
  <SettingsPanel placement="page" />
</section>

<style>
  .settings { max-width: 640px; margin: 0 auto; }
  header { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem; }
  h1 { margin: 0; font-size: 1.4rem; font-family: Georgia, 'Times New Roman', serif; }
</style>
