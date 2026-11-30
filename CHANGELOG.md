# Changelog

All notable changes to lordos-theme-kit. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added (LordOS 0.8.9.6.3)
- `theme.json` `"windowMenu"` and the `supports` name `windowMenu` ("Linux apps: one menu bar"): a theme that opens
  LordOS's window menu (`systemMenuItems`) for every window, from the openers it names (`icon`, `titlebarRightClick`,
  `altSpace`, `button`, `menuBar`), so a Linux app's window gets no LordOS menu row. `check` knows the field
  (`manifest.windowMenu`: an error for a bad shape, a warning for an unknown opener or key and for a `"windowMenu"`
  without the `supports` name); README and the authoring skill document it; `scripts/lib/lordos-api.json` gains the
  0.8.9.6.3 entry with `systemMenuItems`, `openWindowMenu`, `useLinuxMenuRow`, `linuxMenuRowShown` and `ownMenusWindow`.
- `theme.json` `"supports"`: the LordOS settings a theme follows (`accent`, `transparency`, `windowButtonSize`,
  `windowButtonSide`, `windowMenuTiling`, `snap`, `browserTabs`, `dock`, `taskbar`, `menuBar`, `controlCenter`), so
  Settings → Appearance and Desktop & Dock hide what it ignores. `check` knows the field (`manifest.supports`: an error
  for anything but a list of names, a warning for an unknown or repeated name and for a theme without it); the
  template declares what its code does; README and the authoring skill document each name.
- `theme.json` `"windowButtonsDefault"` (`"left"` / `"right"`): the side a theme's frames use when the person didn't
  choose one in Settings (LordOS 0.8.9.6.3 remembers Left / Right per style); `check` refuses another value, as
  lord-themec does, and warns when a theme that declares `windowButtonSide` doesn't say it. `"mode"` (`"light"` /
  `"dark"`, LordOS 0.8.9.6.3) is a known field too. The template says `"right"`.

### Added (LordOS 0.8.9.6.3: two facade entries, approved 2026-11-28)
- The 0.8.9.6.3 API entry (`scripts/lib/lordos-api.json`, from `scripts/gen-api.mjs`) has `hands` (only
  `hands.injecting()`: whether the input being handled is an AI agent's) and `launchFlatpak(appId)` (an installed
  Flatpak app the shell lists, by its id only), which Meridian uses; a theme that imports them needs `minLordOS`
  0.8.9.6.3.

### Changed (LordOS 0.8.9.6.3: Celeste left LordOS, 2026-11-28)
- `celeste` is no longer one of LordOS's own ids (`OFFICIAL_IDS`): Celeste, by u/ExcuseOutside4981, is a community theme
  in lordbasex/LordOS-themes-community. A theme may take an id an official theme had before a release only with that
  release as its `minLordOS` (`FORMERLY_OFFICIAL`: `celeste` since 0.8.9.6.3), since an older LordOS still refuses it
  (`officialId`). Test in `tests/kit.test.mjs`; the authoring skill's references say so.

### Fixed (Meridian 1.1.1 on a LordOS 0.8.9.6.2 test build, 2026-11-28)
- `migrate` gave a theme without an `id` its folder's name: Meridian kept in a folder named `v111` became `"id": "v111"`
  while its texts are `theme-meridian.…`. The id now comes from the `theme-<id>.` namespace the theme's code and
  `theme.json` already use, and from the folder only when there is none.
- The template's menus didn't close with Escape while a LordOS app's window had the keyboard: a community theme's own
  `addListener('keydown')` hears nothing then. Its shortcut table, which runs whatever window is in front, now has an
  Escape entry (`when` a menu is open) that closes the newest one (`components/escape.js`). The table's comment no longer
  says 0.8.9.6.2 drops `keys` tables: Alt+Tab, Alt+F4 and Escape run there.

### Fixed (review of a community theme, 2026-11-27)
- `check` compares every named import of `react`, `@lordos/sdk` and `@lordos/apps` with what LordOS gives a community
  theme (`imports.name`): a theme importing `Pressable`, `MaterialIcon`, `useSystemState`, `useSystemControls`,
  `useMediaSession`, `useSystemClock` or `registerTranslations` passed and then crashed. The allowlist is generated from
  LordOS's `sdk/themeapi.js` by `scripts/gen-api.mjs` into `scripts/lib/lordos-api.json`, one entry per release, chosen
  by the theme's `minLordOS`. A model used without its capability warns. The template's Dock imported `DOCK_LAUNCHER`,
  which the facade doesn't give: fixed.
- React Native components and props are flagged (`rn.component`, `rn.prop`, `rn.style`): `Pressable`, `Touchable*`,
  `FlatList`, `SafeAreaView`, `StyleSheet.create`; `onPress`, `source`, `resizeMode`, `placeholderTextColor`, `inset`…
- Files named in code or `theme.json` must exist and be loadable (`assets.missing`, `assets.type`, `assets.outside`):
  wallpapers, images, fonts and icon fonts; `wallpaper.default` given a file name is an error.
- `email` and `organization` are fields LordOS reads (no more "not a field LordOS reads"); descriptions up to 240.
- `i18n.literal` catches strings shown from JSX expressions; `i18n.dictionary` catches texts by language and text tables
  in code or `.json` data; `locales/` is required (`i18n.none` is an error).
- `i18n.unused` leaves out theme.json's option labels and its count matches its list.
- `../` imports follow lord-themec: LordOS 0.8.9.6.2 accepts a parent import that stays inside the theme and refuses one
  that leaves it; `gen-api.mjs` records what each release's compiler does (`themec.parentImports`), so a theme whose
  `minLordOS` is older is told they only work from 0.8.9.6.2 on. The
  code refusals are lord-themec's list (`constructor`, `Reflect`, `Proxy`, `Symbol.for`, `__` names, `self`/`top`…).
- The template's shortcut table keeps the documented `keys` form, which LordOS 0.8.9.6.2's community facade takes
  (`{ id, keys, run, when, repeat, label, group }`, up to 64 entries and 8 keys each). A `combo:` entry is a warning
  there (read as a single key) and an error on a facade that takes only `combo` (`facade.shortcuts` in the API file).
- `screenshot.sh` installs the theme through LordOS's `community_theme_install.mjs` and runs it as a community theme in
  `lord-server-test --test-hooks`, from a private copy of `assets/`: it reports a theme that doesn't start, refused calls
  and the watchdog, and never writes into the LordOS checkout or its code manifest.
- The id comes from theme.json's `"id"` (the template writes it), not the folder's name (`theme-in` for an unpacked
  `in/`). Security: an id that isn't `[A-Za-z0-9_-]{1,26}` never builds a path (`build`, `package`, `screenshot`), and
  `build` never writes through a link.
- Credits live in `PROVENANCE.md`, the name LordOS-themes uses; `THIRD_PARTY.md` still counts, with a warning, and
  `scripts/migrate.mjs` renames it and adds `"id"`.
- `check` takes a `.zip` and reads it the way lord-themec does (`scripts/lib/zipcheck.mjs`, mirroring `zipread.c`): one
  folder at the top named after the id, no `..`, links or duplicates; `"community": true`; never an official id.
  `package` reads its archive back the same way.

### Depends on LordOS
- `scripts/lib/lordos-api.json`'s 0.8.9.6.2 entry was generated from LordOS's development tree (2026-11-27); regenerate it
  when the facade, lord-themec's `../` rule or the shortcut table form changes (`LORDOS_SRC=<checkout> npm test` fails
  while they disagree).
- lord-themec installs `THIRD_PARTY.md` but not `PROVENANCE.md` (the file is accepted, only not copied).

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
