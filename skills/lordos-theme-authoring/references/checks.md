# What `/lordos-theme check` enforces, and why

`scripts/check.mjs` mirrors the static checks lord-themec runs when LordOS installs a community theme from a `.zip`
(LordOS's `tools/themec/themec.js` and `server/src/themec/zipread.c`), plus what makes a theme fail later, at run time
(a name the facade doesn't give, a missing file): a theme that passes here should install and start there. It takes a
folder or a `.zip`. Run it with a LordOS checkout (`--lordos` or `LORDOS_SRC`) to also check keys of LordOS's own
catalogs and its development tree's allowlist. Exit 0 = no errors.

What a community theme may import is versioned: `scripts/lib/lordos-api.json` holds, per LordOS release, the names of
`react`, `@lordos/sdk` and `@lordos/apps` LordOS's facade (`sdk/themeapi.js`) gives, the capability each model needs, and
what lord-themec does with `../` imports. A theme is checked against the newest release not newer than its
`minLordOS`. `scripts/gen-api.mjs --lordos <checkout> --release <version>` regenerates an entry.

| Rule | Level | Why |
|---|---|---|
| `files.link`, `files.special` | error | A link could point outside the theme; only regular files and folders |
| `files.name`, `files.depth` | error | Letters, digits, `.`, `-`, `_`; no `..`, no spaces; ≤ 6 levels, ≤ 160 characters |
| `files.type` | error | Code `.js`/`.jsx`; data `.json`; images `.png`/`.jpg` (LordOS draws PNG and JPEG only, no SVG); text `.md`/`.txt`/`LICENSE`/`NOTICE` |
| `files.size`, `files.count`, `files.total` | error | Code ≤ 256 KB a file, JSON ≤ 256 KB (`theme.json` ≤ 4 KB, what lord-server reads), images ≤ 5 MB, ≤ 400 files, ≤ 20 MB in all |
| `files.image` | error / warning | The bytes must be the image the extension says; an image outside `assets/` (and `screenshots/`) is never installed |
| `files.hidden` / `files.ignored` | warning / info | Hidden files are left out; `theme.bundle.js`, `node_modules`, `dist` are never checked or packaged (source only) |
| `files.required` | error | `theme.json` and `index.jsx` |
| `zip` | error | (a `.zip`) What lord-themec refuses whole, in its words: more than one folder at the top, a file outside it, `..`, an absolute name, a backslash, a link or device, a file twice, encryption, Zip64, sizes over the limits, a wrong CRC-32 |
| `zip.id` | error | (a `.zip`) The archive's folder is the id LordOS installs it under: it must be theme.json's `"id"` |
| `id` | error / info | theme.json's `"id"` (else a package's MANIFEST.json, else the folder's name, noted): `[A-Za-z0-9_-]`, ≤ 26; never one of LordOS's own ids |
| `manifest.*` | error | `name`, `description` (≤ 240), `community: true`, a real `author`, an SPDX `license`, a `version`; `hidden` not allowed |
| `manifest.email`, `manifest.organization` | warning | Read by LordOS (`sdk/thememeta.js`) and shown with the author; one address ≤ 120 characters, plain text ≤ 60, or Settings drops it |
| `manifest.wallpaper` | error / warning | `wallpaper.default` is a wallpaper id, never a file name |
| `manifest.minLordOS` | warning | Say which LordOS release it needs; LordOS refuses the theme on an older release |
| `manifest.supports` | error / warning | (LordOS 0.8.9.6.3) `"supports"` is a list of names (an error otherwise, as in lord-themec); a name LordOS doesn't know, a repeated one, or no field at all is a warning: without it Settings shows the theme only the settings every theme follows |
| `manifest.options` | warning | Labels must be keys of the theme's own `theme-<id>` namespace or `shell.*` keys, or Settings drops the option |
| `i18n.label` | error | A `theme-<id>` label in theme.json that `locales/en.json` doesn't have |
| `i18n.length` | warning | A label, hint, choice, name or description longer than Settings shows (48, 160, 24, 48, 240 characters): cut with "…" |
| `license.file` | error | A LICENSE with the full text and a copyright line |
| `license.gpl`, `provenance.gpl` | warning | LordOS never copies GPL code into a theme it distributes |
| `provenance.credits` | error | A description that says "inspired by"/"based on"/"port of" needs PROVENANCE.md |
| `provenance.file`, `provenance.rename` | warning | PROVENANCE.md, LordOS-themes' name (an older THIRD_PARTY.md still counts; `scripts/migrate.mjs` renames it) |
| `i18n.en`, `i18n.core`, `i18n.missing`, `i18n.placeholder` | error | English, Spanish, Portuguese; the same keys and `{placeholders}` everywhere |
| `i18n.coverage` | warning | Until all 35 languages are there |
| `i18n.literal` | error (JSX text, `label=`, `title=`, `placeholder=`…, a string a JSX expression shows: `{open ? 'Close' : 'Open'}`, `{name \|\| 'Untitled'}`, `` {`Hi ${n}`} ``) / warning (`label: '…'` in objects) | Visible text goes through `t()`. Acronyms (CPU) and shortcuts (Alt+F4, ❖Space) are fine |
| `i18n.dictionary` | error | Texts by language in code or in a `.json` of the theme's own, or a table of texts (`const TEXTS = {…}`): they belong in `locales/<language>.json` |
| `i18n.none` | error | `locales/<language>.json` is required |
| `i18n.unused` | info | `locales/en.json` keys used neither by the code nor by theme.json's options |
| `i18n.unknown`, `i18n.namespace` | error | Every `t('theme-<id>.x')` key exists in `locales/en.json`; LordOS keys exist in LordOS (with a checkout) |
| `imports.package` | error | Only `react`, `@lordos/sdk`, `@lordos/apps` and the theme's own files |
| `imports.name` | error / warning | A named import (or `X.name` of `import * as X`) that LordOS doesn't give a community theme on the release of `minLordOS` is undefined there and the theme crashes (`Pressable`, `MaterialIcon`, `useSystemClock`, `registerTranslations`…); one a later release adds asks for a higher `minLordOS`; one only a checkout's development tree has is a warning |
| `manifest.capabilities` (warning) | warning | The code uses a model (`useBattery`, `useNowPlaying`…) whose capability `theme.json` doesn't declare: LordOS gives a neutral value |
| `imports.outside`, `imports.missing` | error | Relative imports stay inside the theme and exist (LordOS's own themes import each other's files: fine inside LordOS, not for a package) |
| `code.path` (imports) | error | An import must stay inside the theme's folder. LordOS 0.8.9.6.2's lord-themec accepts `../` that stays inside (`themec.parentImports` in `lordos-api.json`); a theme whose `minLordOS` is older than the first release that accepts it is told so |
| `rn.component`, `rn.prop`, `rn.style` | error / warning | React Native's `Pressable`, `Touchable*`, `FlatList`, `SafeAreaView`, `StyleSheet.create`; `onPress`, `source`, `resizeMode`, `placeholderTextColor`, `inset`, `hitSlop` on LordOS's `View`/`Text`/`Image`/`TextInput`…: LordOS has `onClick`, `src`, `style.objectFit`, `style.inset` |
| `assets.missing`, `assets.type`, `assets.outside` | error | A file the code or theme.json names (`assets/…`, `` `assets/${id}.png` ``, `asset:…` with a checkout) must be there; fonts and SVG are never loaded from a theme; only `assets/` images are installed |
| `shortcuts.combo`, `shortcuts.key`, `shortcuts.release` | error or warning / warning / info | Tables use `keys: [...]` (docs/SHORTCUTS.md). `combo:` is a warning where the facade reads it as a single key (0.8.9.6.2) and an error where it would stop every shortcut. A community theme's keys need ❖, ⌃ or ⌥. `shortcuts.release` notes a release whose facade drops `keys` tables |
| `code.dynamicImport`, `code.require`, `code.eval`, `code.function`, `code.timerString`, `code.with` | error | No code built from text at run time |
| `code.globalThis`, `code.global`, `code.internal`, `code.prototype`, `code.patch`, `code.symbol`, `code.proxy` | error | lord-themec's list: no `globalThis`, `window`/`self`/`global`/`frames`/`parent`/`top`, names starting with `__`, the words `constructor`/`caller`/`callee`, `Reflect` or object reflection, `Symbol.for`, `Proxy` |
| `code.network`, `code.url` | error | No `fetch`/`WebSocket`, no remote URLs in strings (links belong in README/PROVENANCE.md) |
| `code.path` | error | Images from `assets/` or `asset:`; never `..` or absolute paths |
| `code.minified`, `code.blob`, `code.obfuscated`, `code.decode` | error | Lines over 2000 characters, string literals over 4000, `_0x…` names, `atob`/`String.fromCharCode`: ship readable source |
| `code.escapes`, `code.dataUri` | warning | Hard to review |
| `lord.forbidden` | error | `lord.term`, `fs`, `admin`, `perms`, `pkg`, `broker`, `apps`, `vault`, `greeter`, `themes`, `session`, `net`, `clipboard`, `keyboard`, `portal`, `vm`, `mail`, `cloud`, `remote`, `rdesk`, `settings`, `wayland`, `sec`, `ssh`, `users`, `share`, `media` (the SDK wraps what a desktop needs) |
| `lord.direct` | error | Any other `lord.*` besides `getLayout`, `setStyle`, `measureText`, `now`, `log` and `version`: a community theme's `lord` on LordOS has nothing else (use `@lordos/sdk`: `screenDisplays()`, `t()`, `direction()`…) |
| `manifest.capabilities` | error | `"capabilities"` lists only `wifi`, `bluetooth`, `sound`, `battery`, `brightness`, `media`, `notifications` |
| `lord.alias`, `lord.dynamic` | error | Don't pass `lord` around or index it with a computed name (`typeof lord` is fine) |
| `system.notifications` | warning | `dismissNotification` only on the person's action |
| `shell.*` | error/warning | `startShell`, `configureWindows`, `ThemeProvider`, `AppHost`; frames on `WindowShell` |
| `rtl.textAlign`, `rtl.edges` | warning | `'left'/'right'` and physical margins/paddings/borders don't mirror |

## LordOS's own themes under these rules

Run on LordOS 0.8.9.6.2's four themes, the differences are expected — they are LordOS's own signed code, not community
packages:

- all four: no `community`/`author`/`license`/`version`/`LICENSE` (official themes show LordOS, MIT and the release),
  and their texts live in LordOS's `shell` catalog instead of `locales/`;
- all four read `lord.net.interfaces` for the network glyph (no SDK store for it yet: kit proposal `sdk-for-themes`);
- Lord Workspaces and Celeste import files from `../classic`, `../default` and `../../../sdk`; Workspaces calls
  `lord.apps.launchProfile` (an approved exception for LordOS's own code), `lord.power` and `lord.wm`; Celeste reads
  `lord.mpris`;
- a few physical `borderLeft/Right` in drawn glyphs (fine: glyphs don't mirror).
