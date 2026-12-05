<h1 align="center">
  <img src="icon-bw.svg" alt="Readahead logo: an open book with two watching eyes" width="64" align="absmiddle" />
  Readahead
</h1>

## Sync

Books, reading position, highlights and bookmarks can be kept in step across devices, through Google Drive (a "Readahead" folder in My Drive; it counts towards your Drive storage and Readahead can only see files it created itself) or any folder that something else keeps in sync (Dropbox, Syncthing, Google Drive for desktop...). Removing a book removes it on every device; importing it again brings it back.

Signing in to Google needs an OAuth client of type "Desktop app" with the Drive API enabled and the `drive.file` scope. To build a release that signs in with one click, put its ID and secret in the environment when compiling:

```
READAHEAD_GOOGLE_CLIENT_ID=... READAHEAD_GOOGLE_CLIENT_SECRET=... npm run tauri build
```

Or put them in a `.env` at the project root (git-ignored): the client ID on the first line and the secret on the second, or as `KEY=value` lines. (For a desktop app Google does not treat the secret as confidential.) Builds without them still work: the app asks for your own client under "Advanced".

## Website

A short feature overview is in [`website`](website/index.html): a static page (plain HTML and CSS, no build step) that can be hosted anywhere. Open `website/index.html` to preview it.

## Fonts

Readahead ships these fonts, so text looks the same on every device. They are free software under the
[SIL Open Font License 1.1](https://openfontlicense.org), taken from the [Fontsource](https://fontsource.org) packages:
[Literata](https://fonts.google.com/specimen/Literata), [Source Serif 4](https://fonts.google.com/specimen/Source+Serif+4),
[Lora](https://fonts.google.com/specimen/Lora), [Atkinson Hyperlegible](https://brailleinstitute.org/freefont) and
[OpenDyslexic](https://opendyslexic.org). The list is in `src/lib/fonts.ts`.
