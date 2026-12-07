// Switch the app's icon everywhere from one SVG:
//   npm run icon      colour version (icon.svg)
//   npm run icon:bw   black and white version (icon-bw.svg)
// Regenerates the Tauri icon set, the Android launcher icon (scripts/android-icon.mjs), the title bar logo and the
// favicon, and touches build.rs so the Windows executable picks up the new icon resource.
import { execFileSync } from 'node:child_process'
import { copyFileSync, utimesSync } from 'node:fs'

const svg = process.argv[2] ?? 'icon.svg'
execFileSync('npx', ['tauri', 'icon', svg], { stdio: 'inherit', shell: true })
execFileSync('node', ['scripts/android-icon.mjs', svg], { stdio: 'inherit' })
copyFileSync('src-tauri/icons/128x128.png', 'src/assets/logo.png')
copyFileSync(svg, 'public/favicon.svg')
const now = new Date()
utimesSync('src-tauri/build.rs', now, now)
console.log(`Icon set from ${svg}`)
