# Light, dark, accent, transparency, motion, right to left, displays, wallpapers (LordOS 0.8.9.6.2)

Sources: LordOS `docs/THEMES-GUIDE.md` §2, `docs/LANGUAGES.md`, `docs/DISPLAYS.md`, `sdk/wallpapers.js`,
`sdk/wallpapermodel.js`, `sdk/menubarmodel.js`.

## The person's choices

`settings` (`useTrackedSettings()` / `useSettings()`): `mode` (`'dark'|'light'`), `accent` (a **name**), `effects`
(`false` = no transparency), `reduceMotion`, `wallpaper` / `wallpapers` (per display), `dockSize`… Turn them into
tokens in `makeTheme` on every render.

- **Every colour from `mode`**: switch the whole palette; check contrast of `text`/`textDim` on `windowBg`,
  `sidebarBg` and your bars in both.
- **Accent**: `accents[settings.accent]`, with LordOS's names (`azul violeta rosa naranja verde grafito`).
- **`effects === false`**: opaque bars, `backdropFilter` off.
- **Reduce motion** (`settings.reduceMotion`, also `useTheme().reduceMotion`): no decorative animation (no Dock poof,
  no glide, no fades).

## Right to left (Arabic, Persian, Urdu; Hebrew packs)

The engine flips rows and alignment by itself. Your part:

- `textAlign: 'start'|'end'`, never `'left'|'right'`;
- logical edges: `paddingStart/End`, `marginInlineStart/End`, `insetInlineStart/End`, `borderStart/End`,
  `borderTopStartRadius`…;
- anything positioned from the mouse x (a magnifying Dock) is laid out with `direction: 'ltr'` or uses `direction()`;
  drop-down menus open towards the inside (`direction() === 'rtl'`); a tooltip placed by index must count from the end;
- physical things stay physical: Super+Left snaps left in any language; the Dock's `left`/`right` are screen sides.

Test with `/lordos-theme screenshot` (its `ar:dark` variant) and LordOS's Arabic test pack (`docs/packs/lordos-lang-ar.json`).

## Several displays (per-display features are keyed by connector)

`screenDisplays()` → `[{ id, name, connector, x, y, w, h, scale, main }]`; also `mainDisplay()`, `displayAt(x, y)`,
`displayFor(rect)`, `screen.mirror`, `workAreaOf(d)`, `pointerWorkArea()`, `pointerDisplay()`.

- Per-display choices are stored **by connector** (`displayWallpaperKey(d)` = `d.connector`, or `#<id>` without one),
  so they survive a re-plug and a reorder. Anything per display a theme adds should use the same key and live in the
  SDK's settings (LordOS's rule: per-monitor options belong to every theme, keyed by connector).
- Bars on every display unless the person turns it off: `barDisplays(screenDisplays(), menuBarEveryDisplay(s),
  screen.mirror)`; mirrored displays get one bar. The bar with the app's menus lit is the focused window's display
  (Lord Flow uses `activeBarId`, `pinBar`, `panelLeft`, `sharedTicker`).
- Your `workArea(d)` receives each display; new windows open on the display under the pointer.
- The window list is global: windows are not per display.
- Check: wallpaper on each, maximize on a second display, unplug/re-plug, mirror, one display at 150 %.

## Wallpapers

- `findWallpaper(t.wallpapers, wallpaperIdFor(settings, d))` per display, drawn with
  `wallpaperSrc(w, d.w * d.scale / 100, d.h * d.scale / 100)` so the variant that covers the display is used.
- `lordosWallpapers` (SDK) is LordOS's collection (categories `signature lumo cosmos cyberpunk gradients`); add your own
  `{ id, nameKey, name, src: 'assets/…', thumb, category, variants }`.
- **0.8.9.6.2**: Settings → Wallpaper is a gallery with a still catalog (Abstract, Epic, Anime): those pictures have ids
  `cat:<catalog id>` and live in `/var/lib/lordos/wallpapers/` once downloaded; some built-ins have **4K twins** in the
  catalog (Cyberpunk City HD) that `findWallpaper` uses once on disk. A theme's default wallpaper (`theme.json`
  `"wallpaper": { "default" }` and `tokens.defaultWallpaper`) may be any built-in id or a `cat:<id>`; if a `cat:` picture
  isn't on disk the SDK falls back to the theme's default, then LordOS's (`lumo-celestial`).
- Moving wallpapers (`MotionWallpaper`) keep their own per-display map; a theme that draws the still wallpaper should
  keep its node taking the desktop's clicks (0.8.9.6.2 fixed the right-click menu over a video).
