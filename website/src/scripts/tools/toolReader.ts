// Full-screen "Read in Readahead" overlay for /tools/, matching /cozy/'s embedded Readahead reader.
// Embeds ordinary Readahead (`online.readaheadnow.com/?embed=1`) and hands over the locally converted or
// translated book via `postMessage` (`readahead-open-local-book`) so the file never leaves the browser.

import { downloadToolBook, getToolBookRecord, type ToolBookRecord } from './toolStore'

export interface ReaderOverlayStrings {
  backToTool: string
  downloadFile: string
  translateBook: string
  openFullApp: string
  loadingBook: string
  dropHint: string
}

export interface ReaderOverlayOptions {
  webApp: string
  translateUrl?: string | null
  strings: ReaderOverlayStrings
}

export interface ToolReaderController {
  open(bookId: string): Promise<void>
  close(): void
  isOpen(): boolean
}

const LOCAL_WEB_DEV = 'http://127.0.0.1:1421'

async function resolveWebAppUrl(configured: string): Promise<string> {
  const clean = configured.replace(/\/$/, '')
  const isLocalHost = location.hostname === '127.0.0.1' || location.hostname === 'localhost'
  if (!isLocalHost || clean.startsWith('http://127.0.0.1') || clean.startsWith('http://localhost')) return clean
  try {
    await fetch(`${LOCAL_WEB_DEV}/`, { mode: 'no-cors', signal: AbortSignal.timeout(400) })
    return LOCAL_WEB_DEV
  } catch {
    return clean
  }
}

export function createToolReader(overlay: HTMLElement, options: ReaderOverlayOptions): ToolReaderController {
  const s = options.strings
  const backBtn = overlay.querySelector<HTMLButtonElement>('[data-reader-back]')!
  const titleEl = overlay.querySelector<HTMLElement>('[data-reader-title]')!
  const authorEl = overlay.querySelector<HTMLElement>('[data-reader-author]')!
  const downloadBtn = overlay.querySelector<HTMLButtonElement>('[data-reader-download]')!
  const translateLink = overlay.querySelector<HTMLAnchorElement>('[data-reader-translate]')
  const externalLink = overlay.querySelector<HTMLAnchorElement>('[data-reader-external]')!
  const frameHost = overlay.querySelector<HTMLElement>('[data-web-frame-host]')!
  const statusEl = overlay.querySelector<HTMLElement>('[data-web-status]')!

  let currentRecord: ToolBookRecord | null = null
  let iframe: HTMLIFrameElement | null = null
  let iframeReady = false
  let supportsLocalBook = false
  let pendingTransfer = false
  let hintTimer = 0
  let resolvedWebAppPromise: Promise<string> | null = null

  function sendBookToIframe() {
    if (!currentRecord || !iframe?.contentWindow || !supportsLocalBook) return
    pendingTransfer = false
    clearTimeout(hintTimer)
    statusEl.hidden = true
    const copy = new Uint8Array(currentRecord.bytes.slice(0))
    iframe.contentWindow.postMessage(
      { type: 'readahead-open-local-book', name: currentRecord.fileName, bytes: copy },
      '*',
      [copy.buffer],
    )
  }

  function close() {
    if (overlay.hidden) return
    overlay.hidden = true
    document.body.classList.remove('tool-reader-open')
    clearTimeout(hintTimer)
  }

  backBtn.addEventListener('click', close)
  downloadBtn.addEventListener('click', () => {
    if (currentRecord) void downloadToolBook(currentRecord.id)
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !overlay.hidden) close()
  })
  window.addEventListener('message', (e) => {
    const data = e.data as { type?: string; localBook?: boolean } | null
    if (!data?.type) return
    if (data.type === 'readahead-embed-ready') {
      iframeReady = true
      supportsLocalBook = Boolean(data.localBook)
      if (pendingTransfer) {
        if (supportsLocalBook) {
          sendBookToIframe()
        } else {
          pendingTransfer = false
          clearTimeout(hintTimer)
          statusEl.textContent = s.dropHint
          statusEl.hidden = false
        }
      }
    }
    if (data.type === 'readahead-embed-close') close()
  })

  return {
    async open(bookId: string) {
      const rec = await getToolBookRecord(bookId)
      if (!rec) return
      currentRecord = rec

      titleEl.textContent = rec.title
      authorEl.textContent = [rec.author, rec.format.toUpperCase()].filter(Boolean).join(' · ')

      if (translateLink) {
        const canTranslate = Boolean(options.translateUrl && ['epub', 'fb2', 'fbz', 'txt', 'md', 'markdown'].includes(rec.format))
        translateLink.hidden = !canTranslate
        if (canTranslate && options.translateUrl) {
          translateLink.href = `${options.translateUrl}?book=${encodeURIComponent(rec.id)}`
        }
      }

      overlay.hidden = false
      document.body.classList.add('tool-reader-open')
      statusEl.hidden = true
      clearTimeout(hintTimer)

      resolvedWebAppPromise ??= resolveWebAppUrl(options.webApp)
      const webApp = await resolvedWebAppPromise
      const embedUrl = `${webApp}/?embed=1`
      externalLink.href = `${webApp}/`

      pendingTransfer = true
      if (!iframe) {
        iframe = document.createElement('iframe')
        iframe.className = 'tr-web-iframe'
        iframe.title = `${rec.title} — Readahead`
        iframe.setAttribute('allow', 'clipboard-read; clipboard-write')
        iframe.src = embedUrl
        frameHost.replaceChildren(iframe)
      } else if (iframeReady && supportsLocalBook) {
        iframe.title = `${rec.title} — Readahead`
        sendBookToIframe()
      } else if (iframeReady && !supportsLocalBook) {
        pendingTransfer = false
        statusEl.textContent = s.dropHint
        statusEl.hidden = false
      } else {
        iframe.title = `${rec.title} — Readahead`
        iframe.src = embedUrl
      }

      if (pendingTransfer) {
        hintTimer = window.setTimeout(() => {
          if (pendingTransfer) {
            statusEl.textContent = s.dropHint
            statusEl.hidden = false
          }
        }, 5000)
      }
    },
    close,
    isOpen: () => !overlay.hidden,
  }
}
