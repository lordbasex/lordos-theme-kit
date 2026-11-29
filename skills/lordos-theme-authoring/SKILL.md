---
name: lordos-theme-authoring
description: How to design and write a LordOS desktop style (theme, "estilo de escritorio") in React for LordOS 0.8.9.6.2 and later — anatomy (theme.json, tokens.js, index.jsx, components), the token contract the apps read, window frames, menus, layers, Dock or taskbar, panels, light/dark/accent/transparency/reduced motion, right to left, several displays, performance, translations and the checklist before sharing. Use whenever someone wants to create, change, review or debug a LordOS theme or desktop look, even if they only say "make my LordOS desktop look like X".
---

# Writing a LordOS desktop style

A LordOS theme is **the whole desktop written in React**: wallpaper, bars, Dock or taskbar, launcher, panels, menus
and every window frame. `lord-server` (C) runs it with QuickJS and paints it with its own engine: `<View>`, `<Text>`,
`<Image>` and a React Native-style CSS subset, no DOM, no browser. The apps run inside the windows and take their
colours from the theme's tokens. These notes match **LordOS 0.8.9.6.2** (snapshot of its docs in
`references/lordos-docs/`).

## The rules that are not negotiable

1. **A theme is privileged code today.** It runs inside lord-server with the session's whole `lord.*` API, so a
   community theme only runs on a **development build** of LordOS until LordOS ships installing themes from a file with
   a restricted API (part 2 of LordOS's community themes plan). Say so plainly to the person; never suggest editing
   LordOS's signed code manifest to "make it load" (on a release build that leaves only the recovery screen).
2. **Never replace or hide the system's surfaces**: permission and keyring prompts, notification banners and their
   actions, privacy indicators (camera, microphone, screen), the power confirmations, the login and lock screen
   (`themes/greeter` is a separate program). `startShell` places them; the theme only gives them its tokens. A theme
   never dismisses notifications by itself and never draws anything that imitates a password prompt.
3. **Only `react`, `@lordos/sdk`, `@lordos/apps` and the theme's own files, and only the names LordOS gives a
   community theme** (the facade's allowlist, `scripts/lib/lordos-api.json`; React Native's `Pressable`, `onPress`,
   `source`, `resizeMode` don't exist here: `View` with `onClick`, `Image` with `src`). No `../` imports on 0.8.9.6.2
   (lord-themec refuses them). No `eval`, `Function`, dynamic
   `import()`, `require`, network, remote URLs, `globalThis`/`window` tricks, minified or obfuscated code. Use the SDK
   instead of `lord.*` (never `lord.term`, `lord.fs`, `lord.admin`, `lord.perms`, `lord.apps`…).
4. **Every visible text through `t('theme-<id>.key')`** with `locales/<lang>.json` in the theme (required): English,
   Spanish and Portuguese at least, never as strings inside JSX expressions or tables of texts in code, and LordOS ships all 35 languages complete, so plan for every one.
5. **Right to left**: `textAlign: 'start'|'end'`, logical edges (`paddingStart`, `marginInlineEnd`…), menus open
   towards the inside, anything driven by the mouse x uses `direction: 'ltr'`.
6. **Provenance**: take ideas from other desktops, never their code unless the licence allows it and it is credited
   in `PROVENANCE.md`; never GPL code. A port says "inspired by <project>" (skill `lordos-port-a-rice`).

## Workflow

1. `/lordos-theme new "<Name>"` — a working skeleton (top bar, Dock, frames, menus, en/es/pt) that passes the checks.
   Read its `index.jsx` first: it is the smallest complete theme.
2. Change the look in `tokens.js` (colours, shapes) and the components. Read the reference that matches the task:

| Task | Read |
|---|---|
| theme.json fields, the id, files, the token contract | `references/anatomy.md` |
| frames, menus, layers, Dock/taskbar, panels, shortcuts, session, notifications | `references/shell-pieces.md` |
| light/dark, accent, transparency, reduce motion, RTL, several displays, wallpapers | `references/appearance.md` |
| what must stay fast | `references/performance.md` |
| texts and the 35 languages | `references/i18n.md` |
| what `/lordos-theme check` enforces and why | `references/checks.md` |
| before sharing | `references/checklist.md` |
| changes in 0.8.9.5–0.8.9.6.2 that affect themes (3D Lumo, wallpaper catalog, sub-pages, community fields) | `references/whats-new.md` |
| the supported style properties, components and events (verbatim LordOS doc) | `references/lordos-docs/themes-README.md` |
| anything else: LordOS's full theme guide, verbatim | `references/lordos-docs/THEMES-GUIDE.md` |

3. `/lordos-theme check` after every change (fast, static). `/lordos-theme build` and `/lordos-theme screenshot` need a
   LordOS checkout (`LORDOS_SRC`); screenshots also need a built `lord-server-test` (Debian 13), and run the theme as a
   community theme, so they catch what only fails in its restricted realm.
4. `/lordos-theme package`, then `/lordos-theme publish` (always shows the issue and asks before sending).

When a question isn't answered by the references, read LordOS's own code in the person's checkout (`sdk/index.js` lists
every export; the official themes in `themes/` are the examples: `default` = Flow, `classic`, `workspaces`, `luna`; a
community theme ported to the restricted API is lordbasex/LordOS-themes-community's `celeste/`). Don't invent SDK functions: a name exported by `sdk/index.js` is not enough, it must be in the community allowlist
(`scripts/lib/lordos-api.json` for the theme's `minLordOS`; `sdk/themeapi.js` in a checkout), or it is undefined in
the theme and the theme crashes.

## Limits to tell people about

- Installs only on development builds until LordOS's part 2 ships; no "Verified" star until part 3.
- App skins (Files looking like the XP Explorer) don't exist yet: see skill `lordos-app-skins`.
- `theme.json` option labels (label, hint, each choice) are keys of the theme's own namespace, `theme-<id>.…` in
  `locales/<lang>.json`, or LordOS's `shell.*` keys; never another theme's. LordOS shows a theme's own texts on one line
  and cuts them at 48 characters (a choice at 24, a hint at 160). LordOS's development tree reads them since
  2026-11-26 (0.8.9.6.2); an older LordOS drops options with `theme-<id>` labels.
- Theme names in Settings come from `theme.json` `name`, untranslated, for the same reason.
