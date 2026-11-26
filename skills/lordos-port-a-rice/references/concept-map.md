# Rice → LordOS concept map (LordOS 0.8.9.6.2)

Names on the right are `@lordos/sdk` exports unless a path is given. Check `sdk/index.js` in a checkout before relying
on one.

## Shells and their building blocks

| Quickshell / QML | AGS / Astal (GJS/TS) | eww (Yuck) | LordOS |
|---|---|---|---|
| `ShellRoot`, `Scope` | `App.start` | `eww open` | `startShell(<App />)` |
| `PanelWindow` with `anchors`, `exclusiveZone` | `Widget.Window` with `anchor`, `exclusivity` | `defwindow :geometry :exclusive` | a positioned `<View>` in a `<Layer>`; the exclusive zone is your `workArea(d)` |
| `Variants { model: Quickshell.screens }` | `App.get_monitors()` | `:monitor` | `screenDisplays().map(d => …)`, `barDisplays(…)` |
| `PopupWindow`, `LazyLoader` | `Widget.Window` popup | `defwindow` popup | `<Layer name="popover">` / `<Overlay anchor onClose>` |
| `Rectangle`, `RowLayout`, `ColumnLayout` | `Widget.Box` (`vertical`) | `box :orientation` | `<View style={{ flexDirection: 'row' }}>` (or `'column'`) |
| `Text`, `StyledText` | `Widget.Label` | `label` | `<Text>` (Inter; `numberOfLines`, `textOverflow`) |
| `Image`, `IconImage` | `Widget.Icon` | `image` | `<Image src="assets/x.png">` (PNG/JPEG), or draw with Views |
| `MouseArea` | `Widget.Button`/`EventBox` | `eventbox` | `onClick`, `onMouseDown`, `onContextMenu`, `onWheel`, `onMouseEnter/Leave` |
| `Behavior on x { NumberAnimation }` | `transition` | `:transition` | `lord.setStyle(id, key, value)` per frame; or state on start/end only |
| `Process`, `Io` | `exec`, `subprocess` | `defpoll` with a script | **none**: SDK stores only |
| `Hyprland.workspaces` | `Hyprland` service | `hyprctl` poll | `desktopList`, `activeDesktop`, `setDesktopCount` (Lord Workspaces' activities: `themes/workspaces`) |
| `Mpris.players` | `Mpris` service | `playerctl` | `useNowPlaying()`, `NowPlayingTile` |
| `Pipewire`, `Audio` | `Wp` service | `pamixer` | `useSound()`, `sound`, `defaultSink` |
| `Bluetooth` | `Bluetooth` service | `bluetoothctl` | `useBluetooth()` |
| `UPower` | `Battery` service | `/sys/class/power_supply` | `useBattery()`, `BatteryGlyph` |
| `Network` | `Network` service | `nmcli` | the SDK's network status item (`<StatusItems />`); no SDK store for Wi-Fi details yet |
| `Notifications` server | `Notifd` | — | **LordOS is the server**; a center reads `notifyHistory`, `useNotifications()` |
| `SystemTray` | `Tray` | `systray` | `<StatusItems />` (tray icons are status items) |
| `DesktopEntries` | `Apps` | — | `useLauncherApps()`, `launchApp(id)`, `appCategory`, `APP_CATEGORIES` |
| `Lockscreen`, `WlSessionLock` | — | — | **never**: `session.lock()` shows LordOS's |
| `GlobalShortcut`, Hyprland `bind` | — | — | `useShortcuts({ grabs, table, onSuperTap })` |
| `Theme.qml` / `Appearance` singletons, matugen | SCSS variables | SCSS | `tokens.js` `makeTheme({ mode, accent, effects })` + shape tokens |
| config JSON (`shell.json`) | `options.ts` | `eww.yuck` vars | `theme.json` `options` (labels must be `shell.*` keys today) + `settings.themeOptions` |

## waybar modules

| waybar | LordOS |
|---|---|
| `hyprland/workspaces`, `sway/workspaces` | desktops pills (`desktopList`, `activeDesktop`) |
| `hyprland/window` | `windowTitle(front)` / `appName(getApp(focused))` |
| `clock` | `useClock((d) => formatTime(d), 1000)` in a small component; `formatDate` |
| `pulseaudio`, `wireplumber` | `useSound()` |
| `network` | `<StatusItems />` |
| `battery` | `useBattery()`, `BatteryGlyph` |
| `tray` | `<StatusItems />` |
| `custom/*` (scripts) | not possible |
| `idle_inhibitor` | not a theme's business |
| `privacy` | `<PrivacyIndicators />` (required somewhere visible) |
| `keyboard-state`, `language` | `keyboard.label(keyboard.active())`, `keyboard.next()` |

## Hyprland look

| hyprland.conf | LordOS |
|---|---|
| `general:gaps_in/out` | margins inside your `workArea` and between snapped frames |
| `general:border_size`, `col.active_border` | the frame's `border` from tokens (`accent` for the focused one) |
| `decoration:rounding` | `borderRadius` on `WindowShell` (0 when maximized) |
| `decoration:blur` | `backdropFilter: blur(r)` on bars/panels only (windows' contents are the apps') |
| `decoration:shadow` | `boxShadow` on the frame |
| `animations` | short `setStyle` animations; none with reduce motion |
| `dwindle`/`master` layouts | not available as dynamic tiling; static layouts like Lord Workspaces' |
