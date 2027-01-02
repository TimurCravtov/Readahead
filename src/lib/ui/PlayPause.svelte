<script lang="ts">
  import { untrack } from 'svelte'
  import { cubicInOut } from 'svelte/easing'
  import { Tween } from 'svelte/motion'
  import { animDuration } from './motion'

  // The play and pause icons (Icon.svelte) as one that turns into the other: the triangle parts down the middle, and
  // each half straightens into a bar. The points are moved here, as not every webview can animate a path with CSS.
  let { playing, size = 18 }: { playing: boolean; size?: number } = $props()

  /** Each half's points, as x and y by turns, in the triangle and in the bar. */
  const LEFT = {
    play: [14.5, 7.85, 9.5, 4.6, 8.85, 4.18, 8, 4.7, 8, 5.5, 8, 18.5, 8, 19.3, 8.85, 19.82, 9.5, 19.4, 14.5, 16.15],
    pause: [8.5, 5.5, 8.5, 5.5, 8.5, 5.5, 8.5, 5.5, 8.5, 5.5, 8.5, 18.5, 8.5, 18.5, 8.5, 18.5, 8.5, 18.5, 8.5, 18.5],
  }
  const RIGHT = {
    play: [14.5, 7.85, 19.5, 11.1, 20.15, 11.5, 20.15, 12.5, 19.5, 12.9, 14.5, 16.15],
    pause: [15.5, 5.5, 15.5, 11.1, 15.5, 11.5, 15.5, 12.5, 15.5, 12.9, 15.5, 18.5],
  }

  /** 0 is the triangle, 1 the bars. */
  const turn = new Tween(untrack(() => (playing ? 1 : 0)), { easing: cubicInOut })
  $effect(() => {
    void turn.set(playing ? 1 : 0, { duration: animDuration(220) })
  })

  const between = (half: { play: number[]; pause: number[] }, k: number) => half.play.map((p, i) => (p + (half.pause[i]! - p) * k).toFixed(2))
  const d = $derived.by(() => {
    const l = between(LEFT, turn.current)
    const r = between(RIGHT, turn.current)
    return `M${l.slice(0, 2)}L${l.slice(2, 4)}C${l.slice(4, 10)}L${l.slice(10, 12)}C${l.slice(12, 18)}L${l.slice(18)}M${r.slice(0, 2)}L${r.slice(2, 4)}C${r.slice(4, 10)}L${r.slice(10)}`
  })
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path {d} />
</svg>
