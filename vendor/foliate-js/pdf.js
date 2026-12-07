// Readahead patch: the pdf.js worker, fonts and CMaps are served from /pdfjs (see
// vite.config.ts) instead of a path relative to this file, which a bundled build loses.
const pdfjsPath = path => new URL(`/pdfjs/${path}`, location.origin).toString()

import './vendor/pdfjs/pdf.mjs'
const pdfjsLib = globalThis.pdfjsLib
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsPath('pdf.worker.mjs')

const fetchText = async url => await (await fetch(url)).text()

// https://raw.githubusercontent.com/mozilla/pdf.js/refs/tags/v5.5.207/web/text_layer_builder.css
const textLayerBuilderCSS = await fetchText(pdfjsPath('text_layer_builder.css'))

// https://raw.githubusercontent.com/mozilla/pdf.js/refs/tags/v5.5.207/web/annotation_layer_builder.css
const annotationLayerBuilderCSS = await fetchText(pdfjsPath('annotation_layer_builder.css'))

// Readahead patch: zooming is instant. The text and annotation layers are sized
// in CSS from --scale-factor (pdf.js does that itself), and so is the canvas, so
// a new scale only has to set the variable: what is on screen stretches at once.
// The canvas is then redrawn sharp at the new scale once the zooming pauses, and
// a redraw that a newer zoom makes stale is cancelled. The text and annotation
// layers are built once per page instead of on every zoom.
const REDRAW_DELAY = 150
// Browsers refuse (or crawl on) huge canvases; past this the image is stretched instead. Phones get half: a canvas this
// size is 32 MB to keep and move around while panning and zooming (pdf.js's own viewer goes lower still on phones).
const MAX_CANVAS_PIXELS = /Android|iPhone|iPad/i.test(navigator.userAgent) ? 8_388_608 : 16_777_216
const pageState = new WeakMap()

const render = (page, doc, zoom) => {
    const root = doc.documentElement
    root.style.transform = `scale(${1 / devicePixelRatio})`
    root.style.transformOrigin = 'top left'
    root.style.setProperty('--scale-factor', zoom * devicePixelRatio)

    let state = pageState.get(doc)
    if (!state) pageState.set(doc, state = { timer: 0, task: null, token: 0, layers: false })
    clearTimeout(state.timer)
    state.task?.cancel()
    const token = ++state.token
    const first = !doc.querySelector('#canvas canvas')
    return new Promise(resolve => {
        state.timer = setTimeout(() => draw(page, doc, zoom, state, token).finally(resolve),
            first ? 0 : REDRAW_DELAY)
    })
}

const draw = async (page, doc, zoom, state, token) => {
    const base = page.getViewport({ scale: 1 })
    const fit = Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height))
    const viewport = page.getViewport({ scale: Math.min(zoom * devicePixelRatio, fit) })

    // the canvas must be in the `PDFDocument`'s `ownerDocument`
    // (`globalThis.document` by default); that's where the fonts are loaded
    const canvas = document.createElement('canvas')
    canvas.height = viewport.height
    canvas.width = viewport.width
    // Its size on the page follows the zoom, whatever scale it was drawn at.
    Object.assign(canvas.style, {
        display: 'block',
        width: `calc(var(--scale-factor) * ${base.width}px)`,
        height: `calc(var(--scale-factor) * ${base.height}px)`,
    })
    const task = page.render({ canvasContext: canvas.getContext('2d'), viewport })
    state.task = task
    try {
        await task.promise
    } catch {
        return // cancelled by a newer zoom
    }
    if (token !== state.token) return
    state.task = null
    doc.querySelector('#canvas').replaceChildren(doc.adoptNode(canvas))
    if (state.layers) return
    state.layers = true
    // The layers size themselves from --scale-factor in CSS, so later zooms need no rebuild.
    await renderLayers(page, doc, page.getViewport({ scale: zoom * devicePixelRatio }))
}

const renderLayers = async (page, doc, viewport) => {
    const container = doc.querySelector('.textLayer')
    const textLayer = new pdfjsLib.TextLayer({
        textContentSource: await page.streamTextContent(),
        container, viewport,
    })
    await textLayer.render()

    // hide "offscreen" canvases appended to docuemnt when rendering text layer
    // https://github.com/mozilla/pdf.js/blob/642b9a5ae67ef642b9a8808fd9efd447e8c350e2/web/pdf_viewer.css#L51-L58
    for (const canvas of document.querySelectorAll('.hiddenCanvasElement'))
        Object.assign(canvas.style, {
            position: 'absolute',
            top: '0',
            left: '0',
            width: '0',
            height: '0',
            display: 'none',
        })

    // fix text selection
    // https://github.com/mozilla/pdf.js/blob/642b9a5ae67ef642b9a8808fd9efd447e8c350e2/web/text_layer_builder.js#L105-L107
    const endOfContent = document.createElement('div')
    endOfContent.className = 'endOfContent'
    container.append(endOfContent)
    // TODO: this only works in Firefox; see https://github.com/mozilla/pdf.js/pull/17923
    container.onpointerdown = () => container.classList.add('selecting')
    container.onpointerup = () => container.classList.remove('selecting')

    const div = doc.querySelector('.annotationLayer')
    const linkService = {
        goToDestination: () => {},
        getDestinationHash: dest => JSON.stringify(dest),
        addLinkAttributes: (link, url) => link.href = url,
    }
    await new pdfjsLib.AnnotationLayer({ page, viewport, div, linkService })
        .render({ annotations: await page.getAnnotations() })
}

const renderPage = async (page, getImageBlob) => {
    const viewport = page.getViewport({ scale: 1 })
    if (getImageBlob) {
        // Readahead patch: the cover is a small JPEG whatever the page's size (it was a PNG of the page at 100%).
        const small = page.getViewport({ scale: Math.min(600 / viewport.width, 900 / viewport.height) })
        const canvas = document.createElement('canvas')
        canvas.height = small.height
        canvas.width = small.width
        const canvasContext = canvas.getContext('2d')
        await page.render({ canvasContext, viewport: small }).promise
        return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    }
    const src = URL.createObjectURL(new Blob([`
        <!DOCTYPE html>
        <html lang="en">
        <meta charset="utf-8">
        <meta name="viewport" content="width=${viewport.width}, height=${viewport.height}">
        <style>
        html, body {
            margin: 0;
            padding: 0;
        }
        /* Readahead patch: the reader zooms pages itself; the browser only pans, so it never waits on a listener. */
        html {
            touch-action: pan-x pan-y;
        }
        /*
        https://github.com/mozilla/pdf.js/commit/bd05b255fabfc313b194bfe9a17ccded4d90fb5a
        */
        :root {
          --user-unit: 1;
          --total-scale-factor: calc(var(--scale-factor) * var(--user-unit));
          --scale-round-x: 1px;
          --scale-round-y: 1px;
        }
        ${textLayerBuilderCSS}
        ${annotationLayerBuilderCSS}
        </style>
        <div id="canvas"></div>
        <div class="textLayer"></div>
        <div class="annotationLayer"></div>
    `], { type: 'text/html' }))
    const onZoom = ({ doc, scale }) => render(page, doc, scale)
    return { src, onZoom }
}

const makeTOCItem = item => ({
    label: item.title,
    href: JSON.stringify(item.dest),
    subitems: item.items.length ? item.items.map(makeTOCItem) : null,
})

export const makePDF = async file => {
    const transport = new pdfjsLib.PDFDataRangeTransport(file.size, [])
    transport.requestDataRange = (begin, end) => {
        file.slice(begin, end).arrayBuffer().then(chunk => {
            transport.onDataRange(begin, chunk)
        })
    }
    const pdf = await pdfjsLib.getDocument({
        range: transport,
        cMapUrl: pdfjsPath('cmaps/'),
        standardFontDataUrl: pdfjsPath('standard_fonts/'),
        isEvalSupported: false,
    }).promise

    const book = { rendition: { layout: 'pre-paginated' } }

    const { metadata, info } = await pdf.getMetadata() ?? {}
    // TODO: for better results, parse `metadata.getRaw()`
    book.metadata = {
        title: metadata?.get('dc:title') ?? info?.Title,
        author: metadata?.get('dc:creator') ?? info?.Author,
        contributor: metadata?.get('dc:contributor'),
        description: metadata?.get('dc:description') ?? info?.Subject,
        language: metadata?.get('dc:language'),
        publisher: metadata?.get('dc:publisher'),
        subject: metadata?.get('dc:subject'),
        identifier: metadata?.get('dc:identifier'),
        source: metadata?.get('dc:source'),
        rights: metadata?.get('dc:rights'),
    }

    const outline = await pdf.getOutline()
    book.toc = outline?.map(makeTOCItem)

    const cache = new Map()
    book.sections = Array.from({ length: pdf.numPages }).map((_, i) => ({
        id: i,
        load: async () => {
            const cached = cache.get(i)
            if (cached) return cached
            const url = await renderPage(await pdf.getPage(i + 1))
            cache.set(i, url)
            return url
        },
        size: 1000,
    }))
    book.isExternal = uri => /^\w+:/i.test(uri)
    book.resolveHref = async href => {
        const parsed = JSON.parse(href)
        const dest = typeof parsed === 'string'
            ? await pdf.getDestination(parsed) : parsed
        const index = await pdf.getPageIndex(dest[0])
        return { index }
    }
    book.splitTOCHref = async href => {
        const parsed = JSON.parse(href)
        const dest = typeof parsed === 'string'
            ? await pdf.getDestination(parsed) : parsed
        const index = await pdf.getPageIndex(dest[0])
        return [index, null]
    }
    book.getTOCFragment = doc => doc.documentElement
    book.getCover = async () => renderPage(await pdf.getPage(1), true)
    book.destroy = () => pdf.destroy()
    return book
}
