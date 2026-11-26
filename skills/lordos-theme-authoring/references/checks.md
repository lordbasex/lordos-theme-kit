# What `/lordos-theme check` enforces, and why

`scripts/check.mjs` mirrors the static checks LordOS plans to run when a community theme is installed from a file (part
2 of LordOS's community themes plan): the same rules, so a theme that passes here should pass there. Run it with a
LordOS checkout (`--lordos` or `LORDOS_SRC`) to also check keys of LordOS's own catalogs. Exit 0 = no errors.

| Rule | Level | Why |
|---|---|---|
| `files.link`, `files.special` | error | A link could point outside the theme; only regular files and folders |
| `files.name`, `files.depth` | error | Letters, digits, `.`, `-`, `_`; no `..`, no spaces; ≤ 6 levels, ≤ 160 characters |
| `files.type` | error | Code `.js`/`.jsx`; data `.json`; images `.png`/`.jpg` (LordOS draws PNG and JPEG only, no SVG); text `.md`/`.txt`/`LICENSE`/`NOTICE` |
| `files.size`, `files.count`, `files.total` | error | Code ≤ 256 KB a file, JSON ≤ 256 KB (`theme.json` ≤ 4 KB, what lord-server reads), images ≤ 5 MB, ≤ 400 files, ≤ 20 MB in all |
| `files.image` | error | The bytes must be the image the extension says |
| `files.hidden` / `files.ignored` | warning / info | Hidden files are left out; `theme.bundle.js`, `node_modules`, `dist` are never checked or packaged (source only) |
| `files.required` | error | `theme.json` and `index.jsx` |
| `manifest.*` | error | `name`, `description`, `community: true`, a real `author`, an SPDX `license`, a `version`; `hidden` not allowed |
| `manifest.minLordOS` | warning | Say which LordOS release it needs; LordOS refuses the theme on an older release |
| `manifest.options` | warning | Labels must be keys of the theme's own `theme-<id>` namespace or `shell.*` keys, or Settings drops the option |
| `i18n.label` | error | A `theme-<id>` label in theme.json that `locales/en.json` doesn't have |
| `i18n.length` | warning | A label, hint, choice, name or description longer than Settings shows (48, 160, 24, 48, 240 characters): cut with "…" |
| `license.file` | error | A LICENSE with the full text and a copyright line |
| `license.gpl`, `provenance.gpl` | warning | LordOS never copies GPL code into a theme it distributes |
| `provenance.credits` | error | A description that says "inspired by"/"based on"/"port of" needs THIRD_PARTY.md |
| `i18n.en`, `i18n.core`, `i18n.missing`, `i18n.placeholder` | error | English, Spanish, Portuguese; the same keys and `{placeholders}` everywhere |
| `i18n.coverage` | warning | Until all 35 languages are there |
| `i18n.literal` | error (JSX text, `label=`, `title=`, `placeholder=`…) / warning (`label: '…'` in objects) | Visible text goes through `t()`. Acronyms (CPU) and shortcuts (Alt+F4, ❖Space) are fine |
| `i18n.unknown`, `i18n.namespace` | error | Every `t('theme-<id>.x')` key exists in `locales/en.json`; LordOS keys exist in LordOS (with a checkout) |
| `imports.package` | error | Only `react`, `@lordos/sdk`, `@lordos/apps` and the theme's own files |
| `imports.outside`, `imports.missing` | error | Relative imports stay inside the theme and exist (LordOS's own themes import each other's files: fine inside LordOS, not for a package) |
| `code.dynamicImport`, `code.require`, `code.eval`, `code.function`, `code.timerString`, `code.with` | error | No code built from text at run time |
| `code.globalThis`, `code.global`, `code.internal`, `code.prototype`, `code.patch` | error | No reaching for the shell's globals or patching built-ins |
| `code.network`, `code.url` | error | No `fetch`/`WebSocket`, no remote URLs in strings (links belong in README/THIRD_PARTY.md) |
| `code.path` | error | Images from `assets/` or `asset:`; never `..` or absolute paths |
| `code.minified`, `code.blob`, `code.obfuscated`, `code.decode` | error | Lines over 2000 characters, string literals over 4000, `_0x…` names, `atob`/`String.fromCharCode`: ship readable source |
| `code.escapes`, `code.proxy`, `code.dataUri` | warning | Hard to review |
| `lord.forbidden` | error | `lord.term`, `fs`, `admin`, `perms`, `pkg`, `broker`, `apps`, `vault`, `greeter`, `themes`, `session`, `net`, `clipboard`, `keyboard`, `portal`, `vm`, `mail`, `cloud`, `remote`, `rdesk` (the SDK wraps what a desktop needs) |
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
