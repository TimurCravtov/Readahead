<script lang="ts">
  import SettingsPanel from './SettingsPanel.svelte'

  // The library's settings, as a page of their own. (In a book they stay a panel over the page.)
  // The way back is in the title bar (Home.svelte).
</script>

<section class="settings">
  <h1>Settings</h1>
  <SettingsPanel placement="page" />
</section>

<style>
  .settings { max-width: 640px; margin: 0 auto; }
  h1 { margin: 0 0 0.75rem; font-size: 1.4rem; font-family: Georgia, 'Times New Roman', serif; }
</style>
