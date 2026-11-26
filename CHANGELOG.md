# Changelog

All notable changes to lordos-theme-kit. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- Follows LordOS's community themes (part 2, in its development tree since 2026-11-26; docs/THEMES-GUIDE.md §6): a theme
  installed from a file runs with a restricted `lord` of five functions (`getLayout`, `setStyle`, `measureText`, `now`,
  `log`, plus `version`). `check` now makes any other `lord.*` an **error** (`lord.direct`, was a warning; `lord.screen`
  and `lord.text` are gone too: use `screenDisplays()`, `t()`, `direction()` from `@lordos/sdk`).
- `theme.json` takes `"capabilities"`: what the theme may read (`wifi`, `bluetooth`, `sound`, `battery`, `brightness`,
  `media`, `notifications`, read-only); `check` refuses anything else (`manifest.capabilities`), the scaffold starts with
  an empty list, and `references/anatomy.md` and `references/checks.md` describe both.
- LordOS approved four proposals on 2026-11-26 and has them in its development tree (to ship in 0.8.9.6.2): the issue
  template, the theme tour scene, `minLordOS` and translated option labels. `proposals/README.md` says the state of each;
  the not-approved ones (`allowed-imports`, `sdk-for-themes`, the demo identity) stay proposals.
- `check`: `theme.json` option labels, hints and choices may be keys of the theme's own namespace `theme-<id>` (never
  another theme's, which warns as before). A `theme-<id>` label missing from `locales/en.json` is an error
  (`i18n.label`), and a label, hint, choice, name or description longer than Settings shows is a warning
  (`i18n.length`: 48, 160, 24, 48 and 240 characters, LordOS's `THEME_TEXT_MAX`).
- Docs: `anatomy.md`, `checks.md`, `i18n.md`, the skill and the README say what LordOS now reads, and that LordOS's
  `tools/i18n-check.mjs` checks a theme's `theme-<id>.json` in all 35 languages in a checkout.
- `proposals/files/server/tests/theme_tour_scene/driver.js` is the copy LordOS took: each step logs "done" or
  "missing", so `app_scene_headless.sh` fails when an app didn't open or a screenshot wasn't saved.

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
