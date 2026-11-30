# Anatomy of a theme (LordOS 0.8.9.6.2)

Sources: LordOS `docs/THEMES-GUIDE.md` §2, `sdk/thememeta.js`, `sdk/theme.js`, `tools/build-theme.mjs`.

## Files

```
<id>/
  theme.json        id, name, description, community, author, email, organization, license, version, minLordOS, capabilities, supports…
  index.jsx         the entry point: configureWindows(…) at module level, ends with startShell(<App />)
  tokens.js         makeTheme({ mode, accent, effects }) → the tokens (by convention)
  components/       frame, bars, Dock, menus, panels (by convention)
  assets/           PNG/JPEG the theme loads: <Image src="assets/x.png">
  locales/<lang>.json   this theme's texts, namespace "theme-<id>" (the kit's convention, below)
  LICENSE, PROVENANCE.md, README.md
  screenshots/      PNGs for the issue (made by /lordos-theme screenshot; not in the package)
```

- **The id is theme.json's `"id"`**: letters, digits, `-`, `_`, at most 26 (so `theme-<id>` fits the 32-character
  catalog name). LordOS takes it from the `.zip`'s one folder, which `/lordos-theme package` names after `"id"`; the
  kit reads `"id"` so a renamed or unpacked folder keeps it (without it, the folder's name). Never an official id
  (`default`, `classic`, `workspaces`, `luna`, `greeter`): LordOS refuses it. `celeste` was one until LordOS 0.8.9.6.3 (a
  community theme now, lordbasex/LordOS-themes-community): a theme with that id needs `"minLordOS": "0.8.9.6.3"`.
- LordOS builds `theme.bundle.js` from `index.jsx` with esbuild (`tools/build-theme.mjs`), bundling React, the
  runtime, the SDK and **every native app** (`@lordos/apps`) into it: a bundle is several MB (the kit's skeleton builds to about 4.3 MB on 0.8.9.6.2). The tool only builds
  folders under `themes/` of its own tree, which is why `/lordos-theme build` copies the theme there.
- Packaging (`tools/iso/mkdeb.sh`) keeps only `theme.json`, `theme.bundle.js` and `assets/`: keep images in `assets/`.

## theme.json

Read by lord-server as text of **at most 4 KB**; it is data, not code. `sdk/thememeta.js` checks each field and drops
what is invalid.

| Field | Value | Notes |
|---|---|---|
| `id` | the theme's id | The kit's: LordOS reads the id from the archive's folder and ignores the field; `check` wants both the same |
| `name` | plain text | Shown in Settings → Appearance (LordOS's own themes translate theirs through `shell.theme.<id>.name`) |
| `description` | one sentence | Same |
| `hidden` | `true` | Keeps it out of Settings (the login screen uses it). Never in a shared theme |
| `community` | `true` | **Since 0.8.9.5.** The "Community · unofficial" badge and the Community filter |
| `author` | ≤ 80 characters, one line, no control or bidi-override characters | Missing, invalid or `"author pending"` reads "Unknown author" |
| `email` | one address, ≤ 120 characters | Shown with the author in Settings (0.8.9.6.2); an invalid one is dropped |
| `organization` | plain text, ≤ 60 characters | Same |
| `license` | SPDX: `"MIT"`, `"MIT OR Apache-2.0"` (≤ 4 terms joined by OR/AND/WITH) | Missing reads "Not stated" |
| `version` | `1`, `1.2`, `1.2.3`, `1.2.3.4`, optional `-beta.1`/`+build` | "Version 1.2.3" |
| `minLordOS` | `"0.8.9.6.2"` (two to six numbers, no suffix) | The oldest LordOS release it runs on. Read by LordOS's development tree since 2026-11-26 (to ship in 0.8.9.6.2): on an older release Settings marks it "Needs LordOS ‹version›" with no Apply and switching to it is refused. An older LordOS ignores it |
| `capabilities` | `["battery", "sound"]` | What the theme may **read** on a normal LordOS (0.8.9.6.2, community themes installed from a file): `wifi`, `bluetooth`, `sound`, `battery`, `brightness`, `media` (what's playing), `notifications` (the history, read-only). Settings shows the list in the confirmation before the theme first runs; without one, the SDK's hook gives a neutral value (no battery, no players). No capability lets a theme change Wi-Fi, Bluetooth, the volume, the brightness or what plays: its controls open Settings instead |
| `supports` | `["accent", "transparency", "windowButtonSide", …]` | (LordOS 0.8.9.6.3) Which of LordOS's own appearance settings the theme follows, so Settings shows only those in its General and Windows tabs and in Desktop & Dock: `accent` (its colours use `settings.accent`), `transparency` (`settings.effects`), `windowButtonSize` (its title bar uses `useWindowButtons().px` and `titleBarPx`), `windowButtonSide` (`useWindowButtons().order`/`atStart`), `windowMenuTiling` (its window menu is `windowMenuItems`), `snap` (`configureWindows({ snap: true })`), `browserTabs` (a `win.args.csd` window gets only `<AppHost>`), `dock` (Flow's Dock: `dockPrefs` position, size, magnification, hiding, recents), `taskbar` (Classic's `taskbarPosition`, `taskbarAlign`), `menuBar` (`menuBarPrefs`), `controlCenter` (`menuBarPrefs` cc*), `windowMenu` (LordOS's window menu for every window, no LordOS menu row in a Linux app: `"windowMenu"` below). Mode, Reduce motion, scroll bars, the wallpaper, ❖ + drag and the desktops are always shown. Without the field Settings shows only those; an older LordOS ignores it and shows everything. List only what the code really does |
| `windowMenu` | `{ "opener": ["icon", "titlebarRightClick", "altSpace"], "linuxMenuRow": false }` | (LordOS 0.8.9.6.3) With `windowMenu` in `supports`: where the theme opens LordOS's window menu (`icon`, `titlebarRightClick`, `altSpace`, `button`, `menuBar`). Draw `win.windowMenu` with `systemMenuItems(win.id)` for every window and open it with `openWindowMenu(win.id, { x, y })`; a Linux app's window then gets no LordOS menu row (`useLinuxMenuRow`), and the menu's "Show LordOS's menu row in this app" brings it back per app. Without it the row stays |
| `windowButtonsDefault` | `"left"` or `"right"` | (LordOS 0.8.9.6.3) The side your frames put the window buttons on when the person didn't choose (mirrored right to left). With `windowButtonSide` in `supports` the person can pick Left / Right per style; without it your theme always gets this side |
| `sketch` | `{ rail, pills, frame, menubar, dock, taskbar }` booleans | The drawn picture on the theme's card |
| `options` | `[{ key, label, hint, choices: [[value, label]…], default }]` or `toggle: true` instead of `choices` (≤ 8, ≤ 6 choices) | `label`/`hint`/choices are keys of the theme's own `theme-<id>` namespace (0.8.9.6.2) or `shell.*` keys. Read with `themeOptionValue(settings, id, opt)` |
| `desktopArrows` | `true` | Settings → Keyboard's ⌃-arrow switch for desktops (use `flowDesktopKeys`, `flowGrabs()`) |
| `displayApps` | `true` | The theme offers the apps used on each display (`sdk/displayapps.js`) |
| `wallpaper` | `{ "default": "<id>", "slideshow": true }` | The picture of a person who never chose one: any built-in id, or a catalog picture `cat:<id>` (0.8.9.6.2). Say the same in `tokens.defaultWallpaper` |

A community theme declares `community`, `author`, `license`, `version` (the official themes declare none of them).

## index.jsx

```jsx
import { startShell, configureWindows, ThemeProvider, useTrackedSettings, useWindows } from '@lordos/sdk';
import { apps } from '@lordos/apps';                 // every native app, added by the build
import { makeTheme } from './tokens.js';

configureWindows({ apps, workArea: (d) => areaFor(d), chrome: { w: 2, h: TITLE_H + 2 } });   // module level

function App() {
  const [s] = useTrackedSettings();                  // re-renders only for the settings it reads
  const t = makeTheme(s);
  const { visible, focused } = useWindows();
  return <ThemeProvider tokens={t}>{/* wallpaper, widgets, windows, layers */}</ThemeProvider>;
}
startShell(<App />);                                 // last
```

- `configureWindows({ apps, workArea, chrome, snap })`: `workArea(display) → { x, y, w, h }` without bars and Dock
  (call it again in an effect when they change); `chrome` = what the frame adds, so Linux windows open at the size
  they asked for (a function `() => ({ w, h, menu })` when a menu strip under the title bar adds height); `snap: true`
  for window snapping.
- `startShell(element)` switches to the person's chosen theme if needed, turns on the layers, reopens windows after a
  theme switch, remounts on a language change, and adds the SDK's own surfaces (search, notification banners, prompts,
  file chooser, print dialog, input method, fullscreen) and background services. A session starts on an empty
  desktop: a theme opens no window of its own.
- `useWindows()` → `{ windows, visible, focused, mounted }`. Windows carry `id, app, title, args, x, y, w, h, minimized,
  maximized, snapped, fullscreen, pip, protected, windowMenu`. Use `wm.frame(w)`, `windowTitle(w)`, `windowIcon(w)`,
  `getApp(w.id)`.

## tokens.js: the contract with the apps

Every app reads colours with `useTheme()`; missing keys fall back to Lord Flow's dark tokens. Tokens travel to
isolated apps (broker) and to Linux apps (settings portal: mode, accent, button order), so **only plain JSON values**.

Base tokens (apps use all of them): `mode` (`'dark'|'light'`), `accent` (`#rrggbb`), `text`, `textDim`, `windowBg`,
`sidebarBg`, `separator` (usually translucent), `hover` (translucent), `control`, `inputBg`.

Optional: `accents` (name → colour; use LordOS's names `azul violeta rosa naranja verde grafito` so the choice
survives a switch), `wallpapers` (`lordosWallpapers` from the SDK + your own `{ id, nameKey, name, src, thumb,
category, variants }`), `defaultWallpaper`, `radius`, shape tokens for the shared controls (`controlRadius`,
`controlRadiusSmall`, `groupRadius`, `menuRadius`, `menuItemRadius`, `menuHighlight: 'accent'|'subtle'`,
`selection: 'fill'|'indicator'`, `inputFocus: 'ring'|'underline'`, `buttonBorder`, `popupBg`, `focusRing`), scroll bars
(`scrollThumb`, `scrollThumbHover`, `scrollRadius`, `scrollThumbBorder`), `gtkButtons` (`':minimize,maximize,close'` =
GTK apps' buttons on the right). `ThemeProvider` adds `scrollBars` and `reduceMotion` from the settings. Your own extra
keys pass through untouched.

Build every token from `makeTheme({ mode, accent, effects })` on every render so Settings → Appearance applies at once.
