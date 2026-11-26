---
name: lordos-app-skins
description: The truth about reshaping LordOS's native apps from a theme ("app skins", e.g. Files looking like the Windows XP Explorer, Settings or Terminal with a different layout, icon packs, cursors, sound schemes) — planned, not available in LordOS 0.8.9.6.2. Use when someone asks a LordOS theme to change the layout inside an app, replace app icons, cursors, sounds or fonts, so Claude explains what a theme can do today and what is planned instead of inventing an API.
---

# App skins: planned, not available yet

**As of LordOS 0.8.9.6.2 a theme cannot change the layout inside a native app.** It draws everything around the
windows (frames, bars, Dock, menus, panels) and gives every app its colours, corner radii and control shapes through
tokens. The inside of Files, Settings, Terminal… belongs to the app. Tell people that plainly; don't write code against
an API that doesn't exist (no `registerRegion`, no `appSkin`, no icon-pack folder).

## What a theme can do today

- Recolour and reshape every app through the **token contract** (`text`, `windowBg`, `sidebarBg`, `accent`… and the
  shape tokens `controlRadius`, `menuHighlight`, `selection`, `inputFocus`, `buttonBorder`, `popupBg`, scroll bars):
  the anatomy reference of skill `lordos-theme-authoring`.
- Draw any frame around an app: an XP-style blue title bar, a BeOS tab, a classic Mac title bar.
- Draw its own launcher, taskbar, start menu, panels and window menus.

So an "XP look" today = XP-like frames, taskbar and start menu + XP-like tokens; Files keeps LordOS's layout in those
colours.

## What LordOS plans (part 4 of the community themes plan; needs part 2 first)

- **Level 1, style packs**: an icon pack (app, file-type and toolbar icons with LordOS's names, SVG or PNG), cursors, a
  sound scheme, fonts with allowed licences, and richer tokens (bevels, gradients, title and toolbar textures, borders
  per control state). Settings would let a person keep a theme's frames but use LordOS's icons.
- **Level 2, replaceable regions**: each native app names regions a theme may draw (Files: `toolbar`, `addressBar`,
  `sidebar`, `itemView`, `statusBar`, `contextMenu` styling). The app hands the theme's component a view model (items,
  selection, current folder, actions as functions) and keeps all the logic: a skin only **asks** for actions; Files
  performs them with its own checks. Skins run under the restricted API of part 2. First demo: an "XP" theme with
  Files as the XP Explorer, with original art in that style (never Microsoft's). Then Settings, Terminal, Text Editor,
  Store, Mail, Calendar.

None of it has a date or an approved API yet. When this skill's plugin is updated for it, this file will describe the
real API.

## If someone wants it now

Offer the closest real thing (frames + tokens + panels), and suggest they describe the app skin they want in the
issue that `/lordos-theme publish` writes, so the maintainer sees the demand.
