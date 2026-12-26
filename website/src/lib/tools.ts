// Strings and metadata for the /tools/ hub and standalone browser plugin workspaces
// (/tools/, /tools/pdf-to-epub/, /tools/translate-epub/) in all four website languages.
import type { Lang } from './site'
import type { ReaderOverlayStrings } from '../scripts/tools/toolReader'

export const TOOL_PAGES = ['tools', 'tools/pdf-to-epub', 'tools/translate-epub', 'tools/edit-epub'] as const
export type ToolPage = (typeof TOOL_PAGES)[number]

export interface ToolCardMeta {
  title: string
  badge: string
  description: string
  cta: string
  pluginNote: string
}

export interface ToolWorkspaceMeta {
  title: string
  description: string
  heading: string
  shortLabel: string
  uploadBtn: string
  sampleBtn: string
  dropTitle: string
  dropHint: string
  emptyTitle: string
  emptyBody: string
  unsupportedFile: string
  /** Said where the page needs the online app and it cannot do the job (the editor page). */
  unavailable?: string
}

export interface ToolStrings {
  hub: {
    title: string
    description: string
    eyebrow: string
    heading: string
    lead: string
    privacyBadge: string
    cards: {
      pdfToEpub: ToolCardMeta
      translateEpub: ToolCardMeta
      editEpub: ToolCardMeta
    }
    ctaTitle: string
    ctaBody: string
    ctaWeb: string
    ctaDownload: string
    ctaPlugins: string
  }
  nav: {
    home: string
    tools: string
    pdfToEpub: string
    translateEpub: string
    editEpub: string
    files: string
    settings: string
    getApp: string
    theme: string
  }
  pdfToEpub: ToolWorkspaceMeta
  translateEpub: ToolWorkspaceMeta
  editEpub: ToolWorkspaceMeta
  common: {
    failed: string
    fileAdded: string
    outputReady: string
    downloadBtn: string
    readBtn: string
    translateBtn: string
    filesEmpty: string
    filesTitle: string
    clearFilesBtn: string
    deleteFileBtn: string
    settingsTitle: string
    closeBtn: string
    sampleLoading: string
    sampleReady: string
    tryPdfToolCta: string
    allToolsLink: string
    reader: ReaderOverlayStrings
  }
}

export const TOOL_STRINGS: Record<Lang, ToolStrings> = {
  en: {
    hub: {
      title: 'Free Ebook Tools: PDF to EPUB, EPUB Editor & Translator · Readahead',
      description: 'Free browser-based ebook tools powered by Readahead plugins: convert PDF and scanned books to EPUB with OCR, translate EPUB books offline across 22 languages and edit EPUB files.',
      eyebrow: 'Free browser tools · powered by Readahead plugins',
      heading: 'Ebook tools that run right in your browser',
      lead: 'Convert PDFs to EPUB with OCR, translate whole books offline or edit an EPUB. Everything runs locally on your device—no account, no uploads, no limits—and you can open the finished book straight in Readahead.',
      privacyBadge: '100% local in your browser · your files never leave your device',
      cards: {
        pdfToEpub: {
          title: 'PDF to EPUB Converter (+ OCR)',
          badge: 'PdfToEpub plugin',
          description: 'Turn PDFs and scanned pages into flowing EPUB or searchable PDF. Inspect every page, fix paragraphs, crop illustrations, and run 11-language OCR offline.',
          cta: 'Open converter',
          pluginNote: 'No page limit · 11 OCR languages',
        },
        translateEpub: {
          title: 'EPUB & Book Translator',
          badge: 'BookTranslator plugin',
          description: 'Translate EPUB, FB2, TXT, and Markdown books across 22 languages using offline Mozilla Firefox Translations neural models, with optional bilingual layout.',
          cta: 'Open translator',
          pluginNote: '22 languages · optional bilingual edition',
        },
        editEpub: {
          title: 'EPUB Editor',
          badge: 'Readahead editor',
          description: 'Fix typos, rework chapters, add pictures and footnotes, find and replace across the whole book, then save the EPUB to your device.',
          cta: 'Open editor',
          pluginNote: 'Page view and code view',
        },
      },
      ctaTitle: 'Want these built right into your library?',
      ctaBody: 'Readahead is a free, open-source ebook reader for Windows, Mac, Linux, Android, iOS, and Web—with both plugins installable in one click.',
      ctaWeb: 'Open Readahead Web',
      ctaDownload: 'Download free app',
      ctaPlugins: 'Browse plugin store',
    },
    nav: {
      home: 'Readahead',
      tools: 'Tools',
      pdfToEpub: 'PDF → EPUB',
      translateEpub: 'Translate EPUB',
      editEpub: 'Edit EPUB',
      files: 'Files',
      settings: 'Settings',
      getApp: 'Get app',
      theme: 'Switch light / dark theme',
    },
    pdfToEpub: {
      title: 'Free Online PDF to EPUB Converter with OCR (100% Local) · Readahead Tools',
      description: 'Convert PDF and scanned books to flowing EPUB or searchable PDF right in your browser—no upload, no page limits, 11-language OCR, layout editor, and instant reading in Readahead.',
      heading: 'PDF to EPUB Converter',
      shortLabel: 'PDF → EPUB',
      uploadBtn: 'Upload PDF',
      sampleBtn: 'Try sample PDF',
      dropTitle: 'Drop a PDF anywhere to convert it locally',
      dropHint: 'Processed 100% inside your browser—your PDF is never uploaded.',
      emptyTitle: 'Convert a PDF to EPUB or searchable PDF',
      emptyBody: 'Drop a PDF file or pick one to inspect pages, run offline OCR, and export a flowing EPUB.',
      unsupportedFile: 'Please choose a .pdf file.',
    },
    translateEpub: {
      title: 'Free Offline EPUB & Book Translator (22 Languages, Bilingual Mode) · Readahead Tools',
      description: 'Translate EPUB, FB2, TXT, and Markdown books offline in your browser across 22 languages with Mozilla Firefox Translations neural models, optional bilingual paragraphs, and instant reading in Readahead.',
      heading: 'EPUB & Book Translator',
      shortLabel: 'Translate EPUB',
      uploadBtn: 'Upload book',
      sampleBtn: 'Try sample EPUB',
      dropTitle: 'Drop an EPUB, FB2, TXT, or Markdown book to translate locally',
      dropHint: 'Models download once from Mozilla CDN and run 100% locally in your browser.',
      emptyTitle: 'Drop an EPUB, FB2, TXT, or Markdown book to translate',
      emptyBody: 'Translation runs 100% locally in your browser with Mozilla neural models—your book is never uploaded anywhere.',
      unsupportedFile: 'Supported formats: .epub, .fb2, .fbz, .txt, .md.',
    },
    editEpub: {
      title: 'Free Online EPUB Editor',
      description: 'Edit an EPUB in your browser.',
      heading: 'EPUB Editor',
      shortLabel: 'Edit EPUB',
      uploadBtn: 'Upload EPUB',
      sampleBtn: 'Try sample EPUB',
      dropTitle: 'Drop an EPUB anywhere to edit it',
      dropHint: 'It is edited in your browser and is not uploaded to us.',
      emptyTitle: 'Edit an EPUB in your browser',
      emptyBody: 'Drop an EPUB here or pick one. It opens in the editor, where you can change its text and chapters and save it back to your device.',
      unsupportedFile: 'Please choose an .epub file.',
      unavailable: 'The editor could not open here. Open Readahead Web, add the file, and choose Edit.',
    },
    common: {
      failed: 'Could not start this tool on your browser.',
      fileAdded: 'Added to local workspace',
      outputReady: 'Ready',
      downloadBtn: 'Download',
      readBtn: 'Read in Readahead',
      translateBtn: 'Translate EPUB',
      filesEmpty: 'No local files yet. Upload a book or convert one to download, translate, or read it here.',
      filesTitle: 'Local browser files',
      clearFilesBtn: 'Clear all',
      deleteFileBtn: 'Remove file',
      settingsTitle: 'Settings',
      closeBtn: 'Close',
      sampleLoading: 'Preparing sample book…',
      sampleReady: 'Sample book opened',
      tryPdfToolCta: 'Try PDF to EPUB in browser',
      allToolsLink: 'Explore all free browser tools →',
      reader: {
        backToTool: 'Back to tool',
        downloadFile: 'Download',
        translateBook: 'Translate',
        openFullApp: 'Open in full Readahead',
        loadingBook: 'Opening in Readahead…',
        dropHint: 'Download the file above and drop it onto Readahead to open it.',
      },
    },
  },
  ru: {
    hub: {
      title: 'Инструменты для книг: PDF в EPUB, редактор и переводчик EPUB · Readahead',
      description: 'Бесплатные браузерные инструменты на основе плагинов Readahead: конвертация PDF и сканов в EPUB с OCR офлайн-перевод книг EPUB на 22 языка и редактор EPUB.',
      eyebrow: 'Бесплатные инструменты в браузере · на плагинах Readahead',
      heading: 'Инструменты для книг прямо в браузере',
      lead: 'Превращайте PDF и сканы в EPUB с распознаванием текста, переводите книги целиком офлайн или редактируйте EPUB. Всё работает локально — без аккаунта и загрузки файлов на сервер — а готовую книгу можно сразу открыть в Readahead.',
      privacyBadge: '100% локально в браузере · файлы не покидают ваше устройство',
      cards: {
        pdfToEpub: {
          title: 'Конвертер PDF в EPUB (+ OCR)',
          badge: 'Плагин PdfToEpub',
          description: 'Превращает PDF и сканы в EPUB с перетекающим текстом или в PDF с текстовым слоем. Редактор абзацев, вырезка иллюстраций и офлайн-OCR на 11 языках.',
          cta: 'Открыть конвертер',
          pluginNote: 'Без лимита страниц · 11 языков OCR',
        },
        translateEpub: {
          title: 'Переводчик книг EPUB',
          badge: 'Плагин BookTranslator',
          description: 'Переводит книги EPUB, FB2, TXT и Markdown на 22 языка с помощью офлайн-нейросетей Mozilla Firefox Translations. Есть двуязычный режим.',
          cta: 'Открыть переводчик',
          pluginNote: '22 языка · двуязычный режим',
        },
        editEpub: {
          title: 'Редактор EPUB',
          badge: 'Редактор Readahead',
          description: 'Исправляйте опечатки, переделывайте главы, добавляйте картинки и сноски, ищите и заменяйте по всей книге и сохраняйте EPUB на своё устройство.',
          cta: 'Открыть редактор',
          pluginNote: 'Режим страницы и режим кода',
        },
      },
      ctaTitle: 'Хотите эти инструменты прямо в своей библиотеке?',
      ctaBody: 'Readahead — бесплатная читалка с открытым кодом для Windows, Mac, Linux, Android, iOS и веба. Оба плагина ставятся в один клик.',
      ctaWeb: 'Открыть Readahead Web',
      ctaDownload: 'Скачать бесплатно',
      ctaPlugins: 'Каталог плагинов',
    },
    nav: {
      home: 'Readahead',
      tools: 'Инструменты',
      pdfToEpub: 'PDF → EPUB',
      translateEpub: 'Перевод EPUB',
      editEpub: 'Редактор EPUB',
      files: 'Файлы',
      settings: 'Настройки',
      getApp: 'Скачать',
      theme: 'Сменить тему',
    },
    pdfToEpub: {
      title: 'Бесплатный конвертер PDF в EPUB с OCR (локально в браузере) · Readahead',
      description: 'Превратите PDF и сканы в EPUB или PDF с текстовым слоем прямо в браузере — без загрузки на сервер, без лимита страниц, OCR на 11 языках и чтение в Readahead.',
      heading: 'Конвертер PDF в EPUB',
      shortLabel: 'PDF → EPUB',
      uploadBtn: 'Загрузить PDF',
      sampleBtn: 'Пример PDF',
      dropTitle: 'Перетащите PDF сюда для локальной конвертации',
      dropHint: 'Обработка идёт на 100% в браузере — файл никуда не отправляется.',
      emptyTitle: 'Конвертируйте PDF в EPUB или PDF с текстовым слоем',
      emptyBody: 'Перетащите файл PDF или выберите его, чтобы проверить страницы, распознать сканы и сохранить EPUB.',
      unsupportedFile: 'Пожалуйста, выберите файл .pdf.',
    },
    translateEpub: {
      title: 'Бесплатный офлайн-переводчик EPUB и книг (22 языка, билингва) · Readahead',
      description: 'Переводите книги EPUB, FB2, TXT и Markdown локально в браузере на 22 языка с нейросетями Mozilla Firefox Translations, двуязычным режимом и чтением в Readahead.',
      heading: 'Переводчик EPUB и книг',
      shortLabel: 'Перевод EPUB',
      uploadBtn: 'Загрузить книгу',
      sampleBtn: 'Пример EPUB',
      dropTitle: 'Перетащите EPUB, FB2, TXT или Markdown для перевода',
      dropHint: 'Модели скачиваются один раз с CDN Mozilla и работают локально в браузере.',
      emptyTitle: 'Перетащите EPUB, FB2, TXT или Markdown для перевода',
      emptyBody: 'Перевод выполняется на 100% в вашем браузере нейросетями Mozilla — книга никуда не загружается.',
      unsupportedFile: 'Поддерживаются форматы: .epub, .fb2, .fbz, .txt, .md.',
    },
    editEpub: {
      title: 'Бесплатный онлайн-редактор EPUB',
      description: 'Редактируйте EPUB в браузере.',
      heading: 'Редактор EPUB',
      shortLabel: 'Редактор EPUB',
      uploadBtn: 'Загрузить EPUB',
      sampleBtn: 'Пример EPUB',
      dropTitle: 'Перетащите EPUB, чтобы редактировать его',
      dropHint: 'Книга редактируется в браузере и не загружается к нам.',
      emptyTitle: 'Редактирование EPUB в браузере',
      emptyBody: 'Перетащите сюда EPUB или выберите файл. Он откроется в редакторе: меняйте текст и главы и сохраняйте книгу обратно на устройство.',
      unsupportedFile: 'Выберите файл .epub.',
      unavailable: 'Не удалось открыть редактор здесь. Откройте веб-версию Readahead, добавьте файл и выберите редактирование.',
    },
    common: {
      failed: 'Не удалось запустить инструмент в этом браузере.',
      fileAdded: 'Добавлено в локальное хранилище',
      outputReady: 'Готово',
      downloadBtn: 'Скачать',
      readBtn: 'Читать в Readahead',
      translateBtn: 'Перевести EPUB',
      filesEmpty: 'Локальных файлов пока нет. Загрузите книгу или сконвертируйте её, чтобы скачать, перевести или открыть здесь.',
      filesTitle: 'Локальные файлы в браузере',
      clearFilesBtn: 'Очистить всё',
      deleteFileBtn: 'Удалить файл',
      settingsTitle: 'Настройки',
      closeBtn: 'Закрыть',
      sampleLoading: 'Готовим пример книги…',
      sampleReady: 'Пример открыт',
      tryPdfToolCta: 'Конвертировать PDF в браузере',
      allToolsLink: 'Все бесплатные инструменты в браузере →',
      reader: {
        backToTool: 'Назад к инструменту',
        downloadFile: 'Скачать',
        translateBook: 'Перевести',
        openFullApp: 'Открыть в полном Readahead',
        loadingBook: 'Открываем в Readahead…',
        dropHint: 'Скачайте файл кнопкой выше и перетащите его сюда, чтобы открыть.',
      },
    },
  },
  ro: {
    hub: {
      title: 'Unelte pentru cărți: PDF în EPUB, editor și traducător EPUB · Readahead',
      description: 'Unelte gratuite direct în browser bazate pe pluginurile Readahead: convertește PDF și scanări în EPUB cu OCR traduce EPUB offline în 22 de limbi și editează fișiere EPUB.',
      eyebrow: 'Unelte gratuite în browser · bazate pe pluginurile Readahead',
      heading: 'Unelte pentru cărți, direct în browser',
      lead: 'Transformă PDF-uri în EPUB cu OCR, traduce cărți întregi offline sau editează un EPUB. Totul rulează local pe dispozitivul tău — fără cont și fără încărcare pe server — și poți citi cartea direct în Readahead.',
      privacyBadge: '100% local în browser · fișierele tale nu părăsesc dispozitivul',
      cards: {
        pdfToEpub: {
          title: 'Convertor PDF în EPUB (+ OCR)',
          badge: 'Plugin PdfToEpub',
          description: 'Transformă PDF-uri și pagini scanate în EPUB cu text adaptabil sau PDF cu text căutabil. Verifică paginile, decupează ilustrații și rulează OCR offline în 11 limbi.',
          cta: 'Deschide convertorul',
          pluginNote: 'Fără limită de pagini · 11 limbi OCR',
        },
        translateEpub: {
          title: 'Traducător EPUB și cărți',
          badge: 'Plugin BookTranslator',
          description: 'Traduce cărți EPUB, FB2, TXT și Markdown în 22 de limbi cu modelele neuronale offline Mozilla Firefox Translations, inclusiv mod bilingv.',
          cta: 'Deschide traducătorul',
          pluginNote: '22 de limbi · ediție bilingvă opțională',
        },
        editEpub: {
          title: 'Editor EPUB',
          badge: 'Editorul Readahead',
          description: 'Corectează greșeli, rearanjează capitole, adaugă imagini și note de subsol, caută și înlocuiește în toată cartea, apoi salvează EPUB-ul pe dispozitiv.',
          cta: 'Deschide editorul',
          pluginNote: 'Vizualizare pagină și cod',
        },
      },
      ctaTitle: 'Vrei aceste unelte direct în biblioteca ta?',
      ctaBody: 'Readahead este un cititor de cărți gratuit și open-source pentru Windows, Mac, Linux, Android, iOS și Web — ambele pluginuri se instalează dintr-un clic.',
      ctaWeb: 'Deschide Readahead Web',
      ctaDownload: 'Descarcă aplicația gratuită',
      ctaPlugins: 'Vezi magazinul de pluginuri',
    },
    nav: {
      home: 'Readahead',
      tools: 'Unelte',
      pdfToEpub: 'PDF → EPUB',
      translateEpub: 'Traduce EPUB',
      editEpub: 'Editor EPUB',
      files: 'Fișiere',
      settings: 'Setări',
      getApp: 'Descarcă',
      theme: 'Schimbă tema',
    },
    pdfToEpub: {
      title: 'Convertor PDF în EPUB gratuit cu OCR (100% local) · Unelte Readahead',
      description: 'Convertește PDF-uri și cărți scanate în EPUB sau PDF căutabil direct în browser — fără încărcare pe server, fără limită de pagini, OCR în 11 limbi și citire în Readahead.',
      heading: 'Convertor PDF în EPUB',
      shortLabel: 'PDF → EPUB',
      uploadBtn: 'Încarcă PDF',
      sampleBtn: 'Încearcă PDF demo',
      dropTitle: 'Trage un PDF oriunde pentru a-l converti local',
      dropHint: 'Procesat 100% în browser — fișierul tău nu este încărcat nicăieri.',
      emptyTitle: 'Convertește un PDF în EPUB sau PDF căutabil',
      emptyBody: 'Trage un fișier PDF sau alege unul pentru a verifica paginile, rula OCR offline și exporta un EPUB.',
      unsupportedFile: 'Te rugăm să alegi un fișier .pdf.',
    },
    translateEpub: {
      title: 'Traducător EPUB și cărți gratuit offline (22 de limbi, bilingv) · Unelte Readahead',
      description: 'Traduce cărți EPUB, FB2, TXT și Markdown offline în browser în 22 de limbi cu modelele Mozilla Firefox Translations, mod bilingv și citire directă în Readahead.',
      heading: 'Traducător EPUB și cărți',
      shortLabel: 'Traduce EPUB',
      uploadBtn: 'Încarcă o carte',
      sampleBtn: 'Încearcă EPUB demo',
      dropTitle: 'Trage un EPUB, FB2, TXT sau Markdown pentru traducere locală',
      dropHint: 'Modelele se descarcă o singură dată de la Mozilla și rulează 100% local.',
      emptyTitle: 'Trage un EPUB, FB2, TXT sau Markdown pentru traducere',
      emptyBody: 'Traducerea rulează 100% local în browser cu modele neuronale Mozilla — cartea ta nu este încărcată nicăieri.',
      unsupportedFile: 'Formate suportate: .epub, .fb2, .fbz, .txt, .md.',
    },
    editEpub: {
      title: 'Editor EPUB online gratuit',
      description: 'Editează un EPUB în browser.',
      heading: 'Editor EPUB',
      shortLabel: 'Editor EPUB',
      uploadBtn: 'Încarcă EPUB',
      sampleBtn: 'Exemplu EPUB',
      dropTitle: 'Trage un EPUB oriunde pentru a-l edita',
      dropHint: 'Cartea se editează în browser și nu ajunge la noi.',
      emptyTitle: 'Editează un EPUB în browser',
      emptyBody: 'Trage un EPUB aici sau alege unul. Se deschide în editor, unde îi poți schimba textul și capitolele și îl poți salva înapoi pe dispozitiv.',
      unsupportedFile: 'Alege un fișier .epub.',
      unavailable: 'Editorul nu s-a putut deschide aici. Deschide Readahead Web, adaugă fișierul și alege editarea.',
    },
    common: {
      failed: 'Nu s-a putut porni această unealtă în browser.',
      fileAdded: 'Adăugat în spațiul local',
      outputReady: 'Gata',
      downloadBtn: 'Descarcă',
      readBtn: 'Citește în Readahead',
      translateBtn: 'Traduce EPUB',
      filesEmpty: 'Nu ai încă fișiere locale. Încarcă sau convertește o carte ca să o descarci, traduci sau citești aici.',
      filesTitle: 'Fișiere locale în browser',
      clearFilesBtn: 'Șterge tot',
      deleteFileBtn: 'Șterge fișierul',
      settingsTitle: 'Setări',
      closeBtn: 'Închide',
      sampleLoading: 'Se pregătește cartea demo…',
      sampleReady: 'Cartea demo a fost deschisă',
      tryPdfToolCta: 'Încearcă PDF în EPUB în browser',
      allToolsLink: 'Vezi toate uneltele gratuite în browser →',
      reader: {
        backToTool: 'Înapoi la unealtă',
        downloadFile: 'Descarcă',
        translateBook: 'Traduce',
        openFullApp: 'Deschide în Readahead complet',
        loadingBook: 'Se deschide în Readahead…',
        dropHint: 'Descarcă fișierul cu butonul de mai sus și trage-l în Readahead ca să îl deschizi.',
      },
    },
  },
  fr: {
    hub: {
      title: 'Outils ebook gratuits : PDF vers EPUB, éditeur et traducteur EPUB · Readahead',
      description: 'Outils ebook gratuits dans le navigateur propulsés par les extensions Readahead : convertissez PDF et scans en EPUB avec OCR traduisez des EPUB hors ligne en 22 langues et modifiez vos fichiers EPUB.',
      eyebrow: 'Outils gratuits dans le navigateur · extensions Readahead',
      heading: 'Des outils ebook directement dans votre navigateur',
      lead: 'Convertissez vos PDF en EPUB avec OCR, traduisez des livres entiers hors ligne ou modifiez un EPUB. Tout tourne en local — sans compte, sans envoi de fichier — et vous pouvez lire le résultat tout de suite dans Readahead.',
      privacyBadge: '100 % local dans le navigateur · vos fichiers ne quittent jamais votre appareil',
      cards: {
        pdfToEpub: {
          title: 'Convertisseur PDF vers EPUB (+ OCR)',
          badge: 'Extension PdfToEpub',
          description: 'Transformez vos PDF et scans en EPUB au texte fluide ou en PDF consultable. Inspectez les pages, recadrez les images et lancez l’OCR en 11 langues hors ligne.',
          cta: 'Ouvrir le convertisseur',
          pluginNote: 'Aucune limite de pages · 11 langues OCR',
        },
        translateEpub: {
          title: 'Traducteur d’EPUB et de livres',
          badge: 'Extension BookTranslator',
          description: 'Traduisez vos livres EPUB, FB2, TXT et Markdown en 22 langues avec les modèles neuronaux hors ligne Mozilla Firefox Translations, avec option bilingue.',
          cta: 'Ouvrir le traducteur',
          pluginNote: '22 langues · édition bilingue en option',
        },
        editEpub: {
          title: 'Éditeur EPUB',
          badge: 'Éditeur Readahead',
          description: 'Corrigez les coquilles, remaniez les chapitres, ajoutez images et notes, recherchez et remplacez dans tout le livre, puis enregistrez l’EPUB sur votre appareil.',
          cta: 'Ouvrir l’éditeur',
          pluginNote: 'Vue page et vue code',
        },
      },
      ctaTitle: 'Envie d’avoir ces outils directement dans votre bibliothèque ?',
      ctaBody: 'Readahead est une liseuse gratuite et open source pour Windows, Mac, Linux, Android, iOS et Web — les deux extensions s’installent en un clic.',
      ctaWeb: 'Ouvrir Readahead Web',
      ctaDownload: 'Télécharger gratuitement',
      ctaPlugins: 'Voir le catalogue d’extensions',
    },
    nav: {
      home: 'Readahead',
      tools: 'Outils',
      pdfToEpub: 'PDF → EPUB',
      translateEpub: 'Traduire EPUB',
      editEpub: 'Éditeur EPUB',
      files: 'Fichiers',
      settings: 'Réglages',
      getApp: 'Télécharger',
      theme: 'Changer de thème',
    },
    pdfToEpub: {
      title: 'Convertisseur PDF vers EPUB gratuit avec OCR (100 % local) · Outils Readahead',
      description: 'Convertissez vos PDF et livres scannés en EPUB fluide ou PDF consultable dans votre navigateur — sans envoi, sans limite, OCR 11 langues et lecture dans Readahead.',
      heading: 'Convertisseur PDF vers EPUB',
      shortLabel: 'PDF → EPUB',
      uploadBtn: 'Choisir un PDF',
      sampleBtn: 'Essayer un PDF',
      dropTitle: 'Déposez un PDF n’importe où pour le convertir en local',
      dropHint: 'Traité à 100 % dans votre navigateur — aucun fichier n’est envoyé.',
      emptyTitle: 'Convertir un PDF en EPUB ou PDF consultable',
      emptyBody: 'Déposez un fichier PDF ou choisissez-en un pour vérifier les pages, lancer l’OCR hors ligne et exporter un EPUB.',
      unsupportedFile: 'Veuillez choisir un fichier .pdf.',
    },
    translateEpub: {
      title: 'Traducteur EPUB et livres gratuit hors ligne (22 langues, bilingue) · Outils Readahead',
      description: 'Traduisez des livres EPUB, FB2, TXT et Markdown hors ligne dans le navigateur en 22 langues avec Mozilla Firefox Translations, mode bilingue et lecture dans Readahead.',
      heading: 'Traducteur EPUB et livres',
      shortLabel: 'Traduire EPUB',
      uploadBtn: 'Choisir un livre',
      sampleBtn: 'Essayer un EPUB',
      dropTitle: 'Déposez un EPUB, FB2, TXT ou Markdown à traduire en local',
      dropHint: 'Les modèles sont téléchargés une seule fois depuis Mozilla et tournent en local.',
      emptyTitle: 'Déposez un EPUB, FB2, TXT ou Markdown à traduire',
      emptyBody: 'La traduction tourne à 100 % en local dans votre navigateur grâce aux modèles Mozilla — votre livre n’est jamais envoyé.',
      unsupportedFile: 'Formats pris en charge : .epub, .fb2, .fbz, .txt, .md.',
    },
    editEpub: {
      title: 'Éditeur EPUB en ligne gratuit',
      description: 'Modifiez un EPUB dans votre navigateur.',
      heading: 'Éditeur EPUB',
      shortLabel: 'Éditeur EPUB',
      uploadBtn: 'Importer un EPUB',
      sampleBtn: 'Exemple d’EPUB',
      dropTitle: 'Déposez un EPUB n’importe où pour le modifier',
      dropHint: 'Le livre est modifié dans votre navigateur et ne nous est pas envoyé.',
      emptyTitle: 'Modifiez un EPUB dans votre navigateur',
      emptyBody: 'Déposez un EPUB ici ou choisissez-en un. Il s’ouvre dans l’éditeur, où vous pouvez changer le texte et les chapitres puis l’enregistrer sur votre appareil.',
      unsupportedFile: 'Choisissez un fichier .epub.',
      unavailable: 'L’éditeur n’a pas pu s’ouvrir ici. Ouvrez Readahead Web, ajoutez le fichier et choisissez de le modifier.',
    },
    common: {
      failed: 'Impossible de lancer cet outil dans votre navigateur.',
      fileAdded: 'Ajouté à l’espace local',
      outputReady: 'Prêt',
      downloadBtn: 'Télécharger',
      readBtn: 'Lire dans Readahead',
      translateBtn: 'Traduire l’EPUB',
      filesEmpty: 'Aucun fichier local pour le moment. Choisissez ou convertissez un livre pour le télécharger, le traduire ou le lire ici.',
      filesTitle: 'Fichiers locaux du navigateur',
      clearFilesBtn: 'Tout effacer',
      deleteFileBtn: 'Supprimer',
      settingsTitle: 'Réglages',
      closeBtn: 'Fermer',
      sampleLoading: 'Préparation du livre d’exemple…',
      sampleReady: 'Livre d’exemple ouvert',
      tryPdfToolCta: 'Essayer PDF vers EPUB en ligne',
      allToolsLink: 'Voir tous les outils gratuits dans le navigateur →',
      reader: {
        backToTool: 'Retour à l’outil',
        downloadFile: 'Télécharger',
        translateBook: 'Traduire',
        openFullApp: 'Ouvrir dans Readahead complet',
        loadingBook: 'Ouverture dans Readahead…',
        dropHint: 'Téléchargez le fichier ci-dessus et déposez-le dans Readahead pour l’ouvrir.',
      },
    },
  },
}
