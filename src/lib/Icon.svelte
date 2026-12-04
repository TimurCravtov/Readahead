<script lang="ts" module>
  // Rounded, 1.5px-stroke line icons on a 24px grid (round caps and joins).
  const paths = {
    minimize: '<path d="M6 12h12"/>',
    maximize: '<rect x="6" y="6" width="12" height="12" rx="3"/>',
    restore:
      '<rect x="5" y="8.5" width="10.5" height="10.5" rx="2.5"/><path d="M8.5 5.5h7a3 3 0 0 1 3 3v7"/>',
    close: '<path d="M7 7l10 10M17 7L7 17"/>',
    book: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 1 7.5 18H19v3H7.5A2.5 2.5 0 0 1 5 20.5z"/>',
  } as const
  export type IconName = keyof typeof paths
</script>

<script lang="ts">
  let { name, size = 16 }: { name: IconName; size?: number } = $props()
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.5"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {@html paths[name]}
</svg>
