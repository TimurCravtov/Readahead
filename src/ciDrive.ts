import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { zipSync, strToU8 } from 'fflate'
import { FULLSCREEN_KEYS, exitFullscreen, fullscreen, toggleFullscreen } from './lib/platform/fullscreen.svelte'
import { isMac } from './lib/platform/platform'
import { updateSettings } from './lib/settings/settings.svelte'

const say = (text: string) => invoke('ci_say', { text })
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const box = (s: string) => {
  const r = document.querySelector(s)?.getBoundingClientRect()
  return r ? [r.left, r.top, r.right, r.bottom].map(Math.round).join(',') : '-'
}
function env() {
  const d = document.createElement('div')
  d.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
  document.body.append(d)
  const p = getComputedStyle(d).padding
  d.remove()
  return p
}
async function look(name: string) {
  await invoke('ci_insets')
  const v = (n: string) => document.documentElement.style.getPropertyValue(n) || '-'
  await say(`STATE ${name} on=${fullscreen.on} full=${document.documentElement.classList.contains('full')} win=${innerWidth}x${innerHeight} env=[${env()}] cutTop=${v('--cut-top')} barTop=${v('--bar-top')} stage=${box('.stage')} view=${box('foliate-view')} header=${box('.stage > header')} footer=${box('.stage footer')} title=${document.querySelector('.shell.overlay')?.classList.contains('reveal')} titlebar=${box('.shell.overlay')} search=${!!document.querySelector('[role="search"] input')}`)
  await say(`SHOT ${name}`)
  await wait(3500)
}
async function comic() {
  const files: Record<string, Uint8Array> = {}
  for (let i = 1; i <= 6; i++) {
    const c = document.createElement('canvas')
    c.width = 1000; c.height = 1500
    const x = c.getContext('2d')!
    x.fillStyle = ['#c33', '#36c', '#393', '#939', '#c80', '#088'][i - 1]!
    x.fillRect(0, 0, 1000, 1500)
    x.fillStyle = '#fff'; x.fillRect(40, 40, 920, 1420)
    x.fillStyle = '#000'; x.font = '400px sans-serif'; x.fillText(String(i), 380, 900)
    files[`09${i}.png`] = Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]!), (ch) => ch.charCodeAt(0))
  }
  return zipSync(files)
}
const tap = () => {
  const s = document.querySelector('.reader')!
  const at = { bubbles: true, cancelable: true, clientX: innerWidth / 2, clientY: innerHeight / 2, button: 0 }
  for (const t of ['click']) s.dispatchEvent(new (t === 'click' ? MouseEvent : PointerEvent)(t, at))
}
const open = async (name: string, bytes: Uint8Array) => {
  await invoke('ci_open', { name, bytes: [...bytes] })
  await wait(6000)
}
const book = () =>
  strToU8(Array.from({ length: 6 }, (_, i) => `Chapter ${i + 1}\n\n${'It was a bright cold day in April, and the clocks were striking. '.repeat(120)}\n\n`).join(''))
async function run() {
  await wait(4000)
  await say(`UA ${navigator.userAgent} touch=${navigator.maxTouchPoints} mac=${isMac} keys=${FULLSCREEN_KEYS}`)
  await look('library')
  await open('comic.cbz', await comic())
  await look('comic')
  if (isMac) {
    const win = getCurrentWindow()
    const mac = async (n: string) => (await say(`MAC ${n} isFullscreen=${await win.isFullscreen()} on=${fullscreen.on} screen=${screen.width}x${screen.height}`), look(n))
    await toggleFullscreen(); await wait(3500); await mac('mac-on')
    exitFullscreen(); await wait(3500); await mac('mac-off')
    addEventListener('keydown', (e) => void say(`KEY ${e.key} ctrl=${e.ctrlKey} meta=${e.metaKey} prevented=${e.defaultPrevented}`))
    await say('PRESS full'); await wait(6000); await mac('keys-on')
    await say('PRESS full'); await wait(6000); await mac('keys-off')
    await open('text.txt', book())
    await say(`FOCUS ${document.activeElement?.tagName}`)
    await say('PRESS full'); await wait(5000); await mac('text-on')
    await say(`FOCUS ${document.activeElement?.tagName}`)
    await say('PRESS find'); await wait(3000); await say(`FOCUS ${document.activeElement?.outerHTML.slice(0, 120)}`); await mac('find')
  } else {
    tap(); await wait(1200); await look('controls')
    tap(); await wait(1200); await look('controls-gone')
    updateSettings({ headerLeft: 'none', headerRight: 'none', footerLeft: 'none', footerRight: 'none' }); await wait(1200); await look('bare')
    await invoke('ci_rotate', { mask: 8 }); await wait(2500); await look('landscape'); tap(); await wait(1200); await look('landscape-controls'); tap(); await wait(800)
    await invoke('ci_rotate', { mask: 2 }); await wait(2500); await look('portrait-again')
    updateSettings({ phoneFullscreen: false }); await wait(1200); await look('setting-off')
    updateSettings({ phoneFullscreen: true, headerLeft: 'chapter', footerLeft: 'chapterPages', footerRight: 'pagePercent' }); await wait(1200)
    await open('text.txt', book())
    await look('text')
    tap(); await wait(1200); await look('text-controls')
    tap(); await wait(800)
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(1500); await look('library-again')
  }
  await say('DONE')
}
addEventListener('error', (e) => void say(`ERROR ${e.message}`))
addEventListener('unhandledrejection', (e) => void say(`REJECTED ${String(e.reason)}`))
run().catch((e) => say(`FAILED ${String(e)}`).then(() => say('DONE')))
