# Contributing to Readahead

Thanks for helping. By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## A problem or an idea

Open an [issue](https://github.com/TimurCravtov/Readahead/issues/new/choose) and pick a template, after a look at the open
ones. For a larger change, open an issue before writing code, so we can agree on the approach.

## Setting up

You need Node.js 22, a stable Rust toolchain and [Tauri's prerequisites](https://tauri.app/start/prerequisites/).

```
npm install
npm run tauri dev
```

To run it on an Android phone, see [Developing](README.md#developing).

## Before a pull request

Run what CI runs:

```
npm run check
npm run build
cd src-tauri && cargo test
```

- Keep a pull request to one change.
- Write commits as [Conventional Commits](https://www.conventionalcommits.org): `feat(reader): …`, `fix(android): …`.
- If users will notice the change, add a line in plain words under `## Unreleased` in `CHANGELOG.md`, in `### New`,
  `### Improved` or `### Fixed`. The app shows these notes.
- Leave version numbers alone: releasing sets them.
- Follow the style of the code around you, and don't reformat what you aren't changing.
- `vendor/foliate-js` is a copy of another project: mark changes there with a `Readahead patch` comment.

## License

What you contribute is under the project's [license](LICENSE).
