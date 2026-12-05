<script lang="ts">
  import logo from '../assets/logo.png'
</script>

<!-- The app's mark and name at the top of the library page (the title bar above has neither). -->
<header class="brand">
  <img src={logo} alt="" />
  <span>Readahead</span>
</header>

<style>
  .brand { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1.4rem; user-select: none; }
  img { width: 38px; height: 38px; }
  span { font-size: 1.4rem; font-weight: 650; letter-spacing: -0.01em; }
  :global(html.mobile) .brand { margin-bottom: 1rem; }
</style>
