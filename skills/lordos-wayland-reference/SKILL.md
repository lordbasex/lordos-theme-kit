---
name: lordos-wayland-reference
description: What Linux apps get on LordOS's compositor (lord-server) as of LordOS 0.8.9.6.2 — the 48 Wayland globals with their versions and conformance scores, the protocols left out on purpose (layer-shell, foreign-toplevel, screencopy…), X11 through Xwayland, what GTK 3/4, Qt 5/6 and plain X11 apps get (lordos-testbench --toolkits), and what that means for a theme's frames and window menus. Use when a theme shows Linux apps, when someone asks whether a Wayland protocol or a Linux app/toolkit works on LordOS, or when porting a Hyprland/Sway/wlroots desktop.
---

# Linux apps on LordOS, for theme authors

LordOS's `lord-server` is its own Wayland compositor (no wlroots, no libinput, no X11 libraries; X11 apps run through
Xwayland). A theme never talks Wayland: Linux windows reach it as windows of the internal app `linux` through the SDK.
This skill says what those apps can and can't do, from a snapshot of LordOS's own data (see `references/SNAPSHOT.json`
for the version and date).

## The numbers (LordOS 0.8.9.6.2 snapshot)

- **48 Wayland globals**, every one scored 100 % point by point against the protocol XML by `tools/wl-conformance.mjs`
  (recorded 2026-11-23); X11 (Xwayland) areas 100 %. Two are conditional: `wp_drm_lease_device_v1` (only with a VR
  headset, after the person allows it) and `xwayland_shell_v1` (Xwayland only).
- Of the 108 protocols in LordOS's comparison table, LordOS offers 47 (KWin 6.7: 63, Mutter 51: 40); of the 37 both
  KWin and Mutter offer, LordOS offers all 37; 30 are left out on purpose.
- Real toolkits on VM 127 (`lordos-testbench --toolkits`, in development 2026-11-25): global 97.5 % over 9
  combinations — GTK 4 100 % on Wayland and X11; GTK 3 95.2 % Wayland / 95.8 % X11; Qt 5 97.2 % / 95.8 %; Qt 6
  97.7 % / 96.2 %; plain X11 100 %. The misses are the toolkit's own light/dark theme (Qt without a portal platform
  theme; GTK 3 on X11 reads XSETTINGS, which LordOS doesn't serve) and a remembered window size.

## What it means for a theme

- **Frames**: `w.args.csd` true → the app draws its own frame (GTK 4/libadwaita apps, Chromium/Firefox with their own
  title bar); render only `<WindowShell>` + `<AppHost>`, decided on every render (it changes live). Otherwise the theme
  draws the frame (xdg-decoration and the old KDE server-decoration are offered).
- **Window menu**: a CSD app's right click on its own bar sets `w.windowMenu = { x, y }`; draw the theme's Window menu
  there and call `wm.closeWindowMenu(w.id)`.
- **Size**: declare `configureWindows({ chrome: { w, h[, menu] } })` so a server-decorated window opens at the size it
  asked for; a menu strip under the title bar must be in `chrome.menu`.
- **Button order and dark mode** for GTK/Qt apps come from the tokens through the settings portal: `mode`, `accent`,
  `gtkButtons` (`':minimize,maximize,close'` = buttons on the right).
- **No outside panels**: `wlr-layer-shell`, `ext-foreign-toplevel-list`, `wlr-foreign-toplevel-management`,
  screencopy, data-control, virtual keyboard/pointer, input-method v1/v2 and session-lock are left out on purpose. So
  waybar, eww, AGS, Quickshell, rofi-as-overlay or swaylock **can't run as panels on LordOS**: a port rebuilds them
  inside the theme (skill `lordos-port-a-rice`). Screen sharing goes through LordOS's ScreenCast portal.
- Tray icons (StatusNotifierItem) arrive as status items: draw `<StatusItems />`. Linux apps' notifications use
  LordOS's banners.

## Looking things up

| Question | Do |
|---|---|
| Is protocol X offered, and how do KWin/Mutter compare? | `node ${CLAUDE_PLUGIN_ROOT}/scripts/wl-summary.mjs --protocol <part of its name>` |
| One global's score, file and failing checks | `node ${CLAUDE_PLUGIN_ROOT}/scripts/wl-summary.mjs --global <global>` |
| All globals and X11 items | `references/conformance-summary.md` |
| The full comparison table and the Conformance method | `references/wayland-protocols-and-conformance.md` (verbatim from docs/WAYLAND.md) |
| GTK/Qt/X11 on a real machine, the score, the JSON | `references/TOOLKIT-AUDIT.md` (verbatim) |
| Refresh the snapshot | `node ${CLAUDE_PLUGIN_ROOT}/scripts/refresh-docs.mjs` (raw files from GitHub `main`; `--ref <tag>`, `--from <checkout>`, `--check`) |

Don't read `references/data/*.json` whole (400 KB): use `wl-summary.mjs`. Until LordOS 0.8.9.6.2 is released, GitHub's
`main` is 0.8.9.6.1 and the kit's snapshot (taken from the 0.8.9.6.2 tree) is newer; `refresh-docs.mjs --check` says
what differs.

On an installed LordOS, a person can measure their own machine: `lordos-testbench --toolkits` (table and globals
matrix; `--json`, `--only gtk4-wayland,qt6-xcb`, `--show`, `--last`), `lordos-testbench --globals`, and
`lordos-testbench --frameworks` (the Test Bench's Frameworks screen). Never claim compatibility LordOS hasn't measured.
