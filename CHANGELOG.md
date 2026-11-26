# Changelog

All notable changes to lordos-theme-kit. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-11-25

First version: phase 1 of LordOS's community themes plan, for LordOS 0.8.9.6.2 and later. Not published yet.

### Added

- `/lordos-theme` command with `new`, `check`, `build`, `screenshot`, `package` and `publish`.
- `scripts/new.mjs`: a theme skeleton (top bar with the app's menus, privacy indicators, status items, keyboard layout,
  clock and power menu; a Dock on the SDK's model; frames for LordOS and Linux windows, CSD and transparent apps
  included; menus in the popover layer; a bar on every display; shortcuts and gestures) with `theme.json` community
  fields and `minLordOS`, MIT LICENSE, THIRD_PARTY.md, and its texts in `locales/{en,es,pt}.json` under `theme-<id>`.
  Built and screenshot on the LordOS 0.8.9.6.2 tree in light, dark and Arabic.
- `scripts/check.mjs`: the planned install-time checks (files, manifest, licence and provenance, translations,
  imports, forbidden code, direct `lord.*` use, visible text, right to left) with a JavaScript/JSX scanner of its own,
  text or JSON output and exit codes.
- `scripts/build.mjs`: copies the theme and its translations into a LordOS checkout and runs `tools/build-theme.mjs`.
- `scripts/screenshot.sh` and `scenes/theme_tour/driver.js`: headless screenshots with a real `lord-server`
  (desktop, two windows, an app with a sidebar; `--full` adds Settings, Files and the Terminal, which show personal data).
- `scripts/package.mjs` and `scripts/lib/zip.mjs`: a reproducible source-only `.zip` with `MANIFEST.json` (SHA-256 of
  every file) and a `.sha256` file.
- `scripts/publish.mjs`: the issue text, written to `dist/issue.md`; nothing is sent by the script.
- `scripts/refresh-docs.mjs` and `scripts/wl-summary.mjs`: the docs snapshot from LordOS (raw GitHub files or a
  checkout) and queries over the Wayland conformance data.
- Skills `lordos-theme-authoring`, `lordos-wayland-reference`, `lordos-port-a-rice`, `lordos-app-skins`.
- `proposals/` for the LordOS repository: issue template, theme tour scene, theme authors' checkout doc, `minLordOS`,
  translated option labels, `@lordos/apps` in the allowed imports, SDK stores for themes, a demo identity for
  screenshots.
- Tests: `npm test` (21 cases; the one that scans LordOS's `sdk/` and `themes/` runs when `LORDOS_SRC` is set).
