# The desktop's pieces (LordOS 0.8.9.6.2)

Sources: LordOS `docs/THEMES-GUIDE.md` §2, `docs/LAYERS.md`, `docs/WINDOWS.md`, `docs/DOCK.md`, `docs/SHORTCUTS.md`,
`sdk/windowshell.jsx`, `sdk/dock.js`. The SDK gives models and item lists; **the theme draws them**.

## Window frames

Build each frame on `<WindowShell win={w} style={…} onMouseDown={() => wm.focus(w.id)}>`: it positions the window,
marks it for the C side and adds invisible resize edges (4 sides, 4 corners). Inside:

- a title bar whose `onMouseDown` calls `wm.beginMove(w.id)` (moving/resizing then happen in C, no React event per
  frame; `beginMove` returns false for a maximized window), `onDoubleClick` → `wm.toggleMaximize`;
- `<AppHost id={w.id} focused={…} />` in a `flex: 1` box;
- the title from `windowTitle(w)` (apps change it), the icon from `windowIcon(w)`;
- buttons that `stopPropagation()` on mouse down. Ask `useWindowButtons(themeStart)` → `{ atStart, order, size, px }`
  and draw them first when `atStart`, in `order`; Settings → Desktop & Dock → Title bars can move them;
- a **transparent app** (`getApp(w.id).transparent`: the Terminal): no background under the content, the border drawn
  already mixed with `solidOver(line, titleBg)`, and `<SeamCover color={titleBg} below={…} />` first in the title bar
  (fractional scales let the desktop through otherwise, GitHub #162).

**Linux windows** arrive as windows of the internal app `linux`. If `w.args.csd` is true the app draws its own frame:
render only `<WindowShell>` + `<AppHost>` (decide on every render; it can change while open). When such an app asks for
the window menu, `w.windowMenu` is `{ x, y }`: draw your window menu there and call `wm.closeWindowMenu(w.id)` when it
closes. Declare `chrome` in `configureWindows` so server-side-decorated windows open at their requested size.

`wm`: `open, close, focus, minimize, toggleMaximize, snap, snapKey, center, moveToDisplay, arrange, move, resize,
setFrame, beginMove, beginResize, frame, closeWindowMenu…` (`sdk/windows.js`).

## Menus

An item is `{ label, onClick, hint, disabled, checked, submenu, header }` or `'-'`. Sources:

| Source | What |
|---|---|
| `useMenusWithSpeech(winId)` | the app's menus `[{ label, items }]`, plus Speech in Edit for Linux apps (what Lord Flow and Lord Classic use; `useAppMenus` is the bare list) |
| `appMenuItems(winId)` | About app, Settings…, Hide, Hide Others, Show All, Quit |
| `windowMenuItems(winId)` | the Window menu, the same in every theme |
| `dockMenu(entry)`, `trashMenu({ onEmpty })` | Dock items, the Trash |
| `recentItems(n)`, `storeUpdates()`, `runningApps()`, `forceQuit(key)` | a system menu |

A theme **must give the app's menus a place** (a top bar like Lord Flow, or a strip under each title bar like Lord
Classic), or apps lose commands. Put menus in `<Layer name="popover">`.

## Layers

`zIndex` orders siblings only. Everything above the windows goes in a named layer:
`<Layer name="dock|menubar|overlay|popover|modal|notification|tooltip|drag">` (`floating`, `system`, `input` are
the SDK's). The layer decides what is drawn and clicked on top, so a menu is never under the Dock. While something is
in `overlay`, `modal` or `system`, Linux apps don't get the keyboard; `popover` keeps it. Anchored popovers:
`<Overlay anchor={ref} onClose={…}>`.

## Dock or taskbar

```js
const entries = useDockEntries(['files', DOCK_LAUNCHER, 'terminal', 'settings'], { launcher: { Icon, onOpen } });
// entry: { id, kind, name, Icon, windows, pinned, running, focused, attention, badge, locked, movable, launcher? }
dockActivate(entry); dockMenu(entry); dock.pin(id, i); dock.move(id, i); dock.unpin(id); dock.reset();
```

Files is always first and the Trash last. `dockPrefs(settings)` → position, `dockSize`, magnification, auto-hide,
`taskbarPosition`. Dragging: `beginDockDrag`, `registerDockTarget`, the `dockDrag` and `dockPoof` stores (skip the poof
with reduce motion). Trash: `useTrash()`, `openTrash()`, `emptyTrash()` (ask first with `ConfirmDialog`).

## Panels

No ready-made panels: draw them from SDK stores and controls.

- Launcher / start menu: `useLauncherApps()`, `launchApp(id)`, `appCategory(app)`, `APP_CATEGORIES`, `searchEverything`.
- Control Center / quick settings: `Toggle`, `Slider`, `Segmented`; `useSound`, `sound`, `defaultSink`;
  `useBluetooth`; `useBattery`, `BatteryGlyph`; `nightActive`, `setNightManual`; `notifyPrefs`, `dndActive`;
  `NowPlayingTile`, `useNowPlaying`; `useCpuUsage`, `useSystemInfo`; `keyboard.label(keyboard.active())`, `keyboard.next()`.
- Status: `<StatusItems color={…} />` and **`<PrivacyIndicators />` — always visible somewhere** (camera, microphone,
  screen in use).
- Notifications: banners are the SDK's (`setBannerPlacement('bottom')` above a bottom taskbar). A notification centre
  reads `notifyHistory` and `useNotifications()`, with `dismissNotification(id)` and `clearNotifyHistory()` **only on
  the person's action**.
- Search: ❖Space / Ctrl+Space by itself; a button calls `spotlight.toggle(display)`.
- Session: `session.quit()`, `lock()`, `switchUser()` (with `managed()`), `restart()`, `shutdown()` (60 s
  confirmations: render `<PowerDialog />` in the `modal` layer inside your `ThemeProvider`); `session.canPower()`.
- Gestures: `registerGestureActions({ up, down, left, right })` in a `useEffect` (it returns the remover).
- Desktop widgets: `<DesktopWidgets layer="below" />` before the windows and `layer="above"` after.
- Shortcuts: `useShortcuts({ grabs, table, onSuperTap })` (`grabs` names a fixed list, e.g. `switcherGrabs('classic')`);
  mount `<AppSwitcher />` and open it with `openSwitcher(switcherHold(e), e.shift)`. Table rows
  `{ id, keys: ['Meta+E'], run, label: '<translation key>', group }` (docs/SHORTCUTS.md). A community theme's keys need
  ❖, ⌃ or ⌥ (or are Esc, F1–F24). On LordOS 0.8.9.6.2 the community facade drops `keys` tables (a LordOS bug, being
  fixed), so nothing should need a shortcut there; never write `combo:` instead, which stops every shortcut on 0.8.9.6.2.
  `onSuperTap` works.

## Not the theme's

The login and lock screen (`themes/greeter`, run by `lord-sessiond` as `lordos-greeter`), permission and keyring
prompts, notification banners, the file chooser, the print dialog, the input method's candidates, fullscreen and
picture-in-picture windows. Linux programs can't add panels either: `wlr-layer-shell` and `ext-foreign-toplevel-list`
are left out on purpose, so **the Dock, bars and window lists are always the theme's** (skill
`lordos-wayland-reference`).
