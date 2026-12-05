import { mount } from 'svelte'
import './style.css'
import './lib/platform'
import './lib/fonts' // the bundled fonts, for the font list's previews
import './lib/settings.svelte' // applies the saved theme
import './lib/fullscreen.svelte'
import App from './App.svelte'

export default mount(App, { target: document.getElementById('app')! })
