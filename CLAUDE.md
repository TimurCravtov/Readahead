## Git

Do not commit unless asked. When asked, use conventional commits and do not append "Coauthored-by-Claude" line.


## Releases

"Publish a new release" means: pick the next version (minor for features, patch for fixes), set it in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` and `src-tauri/tauri.conf.json`, commit it as `chore(release): vX.Y.Z`, push `main`, wait for the CI workflow to pass, create and push the `vX.Y.Z` tag, watch the Release workflow until it is green (fix and re-run on failure), then check the GitHub release has the Windows installer, the signed APK and `latest.json` (with an `android.url`). Setup, secrets and details are in `docs/updates.md`. Report the release link, and say plainly what was not verified.

## Releases

"Publish a new release" means: pick the next version (minor for features, patch for fixes), set it in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` and `src-tauri/tauri.conf.json`, commit it as `chore(release): vX.Y.Z`, push `main`, wait for the CI workflow to pass, create and push the `vX.Y.Z` tag, watch the Release workflow until it is green (fix and re-run on failure), then check the GitHub release has the Windows installer, the signed APK and `latest.json` (with an `android.url`). Setup, secrets and details are in `docs/updates.md`. Report the release link, and say plainly what was not verified.
