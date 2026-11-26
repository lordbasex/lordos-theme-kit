# Changes in LordOS 0.8.9.5 – 0.8.9.6.2 that matter to theme authors

Sources: LordOS `CHANGELOG.md` (`[Unreleased]` = 0.8.9.6.2 in development, and 0.8.9.5/0.8.9.6), `sdk/mascot.js`,
`sdk/wallpapers.js`, `sdk/wallpapergallery.js`, `apps/settings/subpage.js`, `docs/LORDOS-BRAND.md`.

## theme.json community fields (0.8.9.5)

`community`, `author`, `license` (SPDX), `version` are read by Settings → Appearance (`cleanThemeMeta` in
`sdk/thememeta.js`): the "Community · unofficial" badge, the Community filter, the author, licence and version on the
card and the theme's page. Settings → Appearance → Desktop style is a gallery with search and the filters All /
Official / Community / Installed. A theme that fails to start shows "Couldn't start — back on ‹theme›" with Report.

## Lumo is 3D (0.8.9.6.2)

LordOS's mascot is now the 3D Lumo (PNG renders in `assets/mascot/`). Draw it only through the SDK:
`<Lumo pose="wave|shield|run|celebrate|confused|sleep" size={96} />` or `<Lumo pose="avatar" size={24} />` from
`@lordos/sdk`. `lumoSource(pose, size, scale)` picks the smallest render (128/256/512, avatar 32/64/128/256) that covers
the size times the largest display scale. Never tint, recolour, crop or stretch it; one Lumo per view, in an empty,
error, welcome or "done" state (`docs/LORDOS-BRAND.md`, "Lumo"; `docs/DESIGN.md`, "Empty state"). The flat vector
mascot is retired: don't ship copies of it.

## Wallpapers: the gallery and the still catalog (0.8.9.6.2)

Settings → Wallpaper is a gallery (collections, a large sheet with ← →, a hover preview, "Download and use"). The still
catalog's pictures (Abstract, Epic, Anime) have ids `cat:<catalog id>`; once downloaded they live in
`/var/lib/lordos/wallpapers/` (shared, read-only). Built-in pictures with a catalog twin (Cyberpunk City HD) get the
twin's 4K file when it's on disk. Everything goes through `findWallpaper`, so a theme that draws with
`findWallpaper(t.wallpapers, wallpaperIdFor(s, d))` and `wallpaperSrc(...)` gets all of it. A theme's default wallpaper
may be any built-in id or a `cat:<id>` (if it isn't downloaded, the theme's next default shows). Moving wallpapers on
several displays: each display's copy moves; the still wallpaper's node keeps taking the desktop's clicks.

## Back and forward inside a page: `subpage.js` (0.8.9.6.2)

Settings records `section/sub` places in its visit history so the mouse's Back/Forward buttons walk into and out of
sub-pages, as a browser does (`apps/settings/subpage.js`: a `subPage` store, `placeOf(section, sub)`,
`splitPlace(place)`), with a breadcrumb ("‹ Wallpaper › Anime") whose first part goes back. It is app code, not SDK:
a theme panel with pages (a Control Center with sub-pages) should copy the pattern — a store for the sub-page, Back
returning to the panel's home before leaving it, Escape closing — not import Settings' file.

## Also

- Frames: `chrome` can be a function returning `{ w, h, menu }` so Linux windows account for a menu strip
  (0.8.9.6.2 fixed Linux windows shrinking by the strip's height in Lord Classic and Lord Workspaces).
- Lord Celeste (`themes/celeste`, 0.8.9.5) is the first community theme in LordOS: layout inspired by Caelestia
  (caelestia-dots/shell, GPL-3.0), no code or assets from it — the model for a port's provenance.
