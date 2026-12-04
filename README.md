# Readiohead

A lightweight, fast, cross-platform ebook reader. Tauri 2 (Rust) + Svelte + TypeScript,
rendering EPUB/MOBI/AZW3/FB2/CBZ with a vendored copy of [foliate-js](https://github.com/johnfactotum/foliate-js) (MIT).

## Prerequisites
- Node 22+
- Rust (rustup) and, on Windows, the MSVC Build Tools ("Desktop development with C++") + WebView2

## Develop
```
npm install
npm run tauri dev
```
