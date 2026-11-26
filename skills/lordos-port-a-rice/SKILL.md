---
name: lordos-port-a-rice
description: Turn a Linux "rice" or dotfiles desktop shell — Quickshell/QML (caelestia-dots/shell, end-4/dots-hyprland), AGS/Astal, eww, waybar, Hyprland/Sway configs, rofi/wofi, swaync/mako — into a LordOS desktop style written in React, with the concept mapping (bar → top band, launcher → panel, notification center → LordOS's notifications API, workspaces → activities) and LordOS's provenance rule (take ideas, never copy code; GPL never; "inspired by" credit). Use when someone says "make me a LordOS theme like <project/screenshot/dotfiles>", "port my rice", or shares a dotfiles repository.
---

# Porting a rice to LordOS

A rice is configuration and scripts for a compositor (Hyprland, Sway, niri…) plus a shell drawn by another program
(Quickshell in QML, AGS in TypeScript/GJS, eww in Yuck, waybar in JSON/CSS). On LordOS **none of that runs**: lord-server
is its own compositor, outside programs can't draw panels (no layer-shell, by design), and a theme is React on
LordOS's SDK. So a port is a **rebuild of the design**, not a translation of code. Work with skill
`lordos-theme-authoring` (how a theme is written) and start from `/lordos-theme new`.

## 1. Provenance first (LordOS's rule — not optional)

- **Take the idea**: study the layout, the panels, the interactions, the spacing, the colour logic, then write your own
  components for LordOS. Most rice code couldn't run anyway (QML, GJS, Yuck, shell scripts).
- **Code only when its licence allows it, every condition is met, and it fits as is** — in practice an MIT/BSD/Apache
  snippet (a colour function, a small pure algorithm). Its copyright and licence notice go into the theme's `NOTICE`
  (or `THIRD_PARTY.md`), naming the file and the change.
- **GPL code is never copied** into a theme LordOS distributes (caelestia-dots/shell, end-4/dots-hyprland, many rices are
  GPL-3.0). Not translated line by line either: a mechanical QML→JSX translation is a derivative work. Read to
  understand, close the file, write fresh.
- **Assets**: wallpapers, icons, fonts and sounds from a rice have their own licences (often none = all rights
  reserved). Don't ship them; use LordOS's wallpapers (`lordosWallpapers`), drawn glyphs, or art the person owns.
- **Name and credit**: give the port **a name of its own** and say "inspired by <project> (<owner/repo>)" with a link
  in `theme.json`'s description and `THIRD_PARTY.md`, crediting the original authors. Example: LordOS's Lord Celeste,
  "Layout inspired by Caelestia (caelestia-dots/shell); no code from it".
- If you can't tell a file's licence, treat it as not reusable.

Fill `THIRD_PARTY.md` as you go (`references/provenance.md` has the template and the issue section it feeds).

## 2. Map the concepts

`references/concept-map.md` has the full table. The core:

| Rice | LordOS theme |
|---|---|
| bar (waybar, eww bar, Quickshell `PanelWindow`) | a top or side band in `<Layer name="menubar">`, one per display (`barDisplays`), reserved in `workArea` |
| launcher (rofi, wofi, fuzzel, an AGS app grid) | a panel in `<Layer name="overlay">` from `useLauncherApps()` + `launchApp(id)`; search is the SDK's (`spotlight.toggle()`) |
| notification daemon / center (mako, swaync, dunst) | banners stay **LordOS's**; a center reads `notifyHistory`, `useNotifications()`, `dismissNotification(id)` on the person's click |
| workspaces (Hyprland, Sway) | desktops: `desktopList`, `activeDesktop`, `setDesktopCount`, `flowDesktopKeys`; Lord Workspaces' activities for per-desktop apps and layouts |
| tiling, gaps, borders | frames with `WindowShell`; snapping `configureWindows({ snap: true })`, `wm.snap`, `wm.arrange`; Lord Workspaces has static tiling per display |
| dock (nwg-dock) | `useDockEntries`, `dockActivate`, `dockMenu` |
| quick settings, OSD (volume/brightness) | `useSound`, `useBluetooth`, `useBattery`, `nightActive`, `Slider`, `Toggle`; LordOS shows its own level HUD |
| media widget (MPRIS) | `useNowPlaying()`, `NowPlayingTile` |
| system tray | `<StatusItems />` (Linux tray icons arrive there) + `<PrivacyIndicators />` |
| lock screen (hyprlock, swaylock) | **not ported**: LordOS's lock screen is the system's (`session.lock()`) |
| session menu (wlogout) | `session.quit/lock/restart/shutdown` + `<PowerDialog />` |
| keybinds (`hyprland.conf` `bind=`) | `useShortcuts({ table })`; physical keys stay physical |
| colour scheme generator (matugen, pywal) | `makeTheme({ mode, accent, effects })`; derive from the accent, not from a wallpaper scan |
| animations (Hyprland bezier) | `lord.setStyle(id, 'opacity', v)` (or `'scaleX'`…) from `requestAnimationFrame`, never with reduce motion |
| blur, rounding, shadows | `backdropFilter: blur()`, `borderRadius`, `boxShadow` (keep blur small; off with `effects: false`) |

## 3. What doesn't carry over (say it early)

- Scripts that run commands (`exec`, `hyprctl`, shell widgets): a theme can't run commands. Use SDK models.
- Arbitrary system stats from `/proc` or sensors: `useCpuUsage`, `useSystemInfo`, battery and the network glyph only.
- Weather or anything from the internet: no network in a theme.
- Wallpaper-derived palettes: the person chooses accent and mode in Settings.
- Per-window rules, special workspaces, scratchpads: only what `wm` and the desktops offer.
- Fonts: LordOS draws Inter 400/500/600/700 only.

## 4. Steps

1. Ask for the source: repository URL, a screenshot, the licence. Read the licence before reading code.
2. List the pieces (bar, launcher, panels, notifications, OSD, lock, keybinds) and map each with the table; mark what
   can't come.
3. `/lordos-theme new "<own name>" --description "… Inspired by <Project> (<owner/repo>)."`; fill `THIRD_PARTY.md`.
4. Rebuild piece by piece; `/lordos-theme check` after each; light, dark and right to left from the start (rices are
   usually dark-only and left-to-right only: LordOS needs both modes and RTL).
5. `/lordos-theme screenshot`, compare with the original's screenshots for the layout (never pixel-copy their art).
6. `/lordos-theme publish`: the issue's provenance section comes from `THIRD_PARTY.md`.
