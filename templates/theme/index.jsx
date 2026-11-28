// __NAME__ — a LordOS desktop style (theme), scaffolded by lordos-theme-kit __KIT__ for LordOS __LORDOS__.
//
// A theme draws the whole desktop around the windows: here a bar at the top of each display, a Dock at the bottom of
// the main one, the window frames and the menus. The apps go inside the windows and take their colours from tokens.js.
// The system's own surfaces (search, notification banners, permission prompts, the file chooser, the input method)
// are placed by startShell: a theme never replaces or hides them, and never draws a login or lock screen.
//
//   tokens.js                the colours and shapes (the contract with the apps)
//   components/TopBar.jsx    Apps, the app's menus, status, clock, power
//   components/Dock.jsx      pinned and running apps (sdk/dock.js's model)
//   components/Window.jsx    the frame (both kinds of window)
//   components/Menu.jsx      menus from the SDK's item lists
//   locales/<lang>.json      this theme's texts, namespace "__NS__" (t('__NS__.…'))
import {
  startShell, configureWindows, ThemeProvider, View, Image, Layer, settings, useTrackedSettings, useWindows, wm, launchApp, useLauncherApps,
  DesktopWidgets, PowerDialog, AppSwitcher, openSwitcher, switcherKeys, switcherGrabs, switcherHold, useShortcuts, registerGestureActions,
  setBannerPlacement, findWallpaper, wallpaperIdFor, wallpaperSrc, screenDisplays, mainDisplay, screen, barDisplays, menuBarEveryDisplay,
  displayFor, t,
} from '@lordos/sdk';
import { apps } from '@lordos/apps';
import { useEffect, useRef, useState } from 'react';
import { makeTheme } from './tokens.js';
import { Window, TITLE_H } from './components/Window.jsx';
import { TopBar, BAR_H } from './components/TopBar.jsx';
import { Dock, DOCK_GAP, dockHeight } from './components/Dock.jsx';
import { Menu } from './components/Menu.jsx';
import { escapeOpen, escapeTop } from './components/escape.js';

// The free area for windows on each display (docs/DISPLAYS.md): without its bar, and without the Dock on the main one.
// Maximize, snapping and new windows use it; called again when the settings it reads change (the effect in App).
function areaFor(d) {
  const s = settings.get();
  const hasBar = barDisplays(screenDisplays(), menuBarEveryDisplay(s), screen.mirror).some((b) => b.id === d.id);
  const top = hasBar ? BAR_H : 0;
  const bottom = d.main ? dockHeight(s) + DOCK_GAP * 2 : 0;
  return { x: d.x, y: d.y + top, w: d.w, h: d.h - top - bottom };
}

// chrome: what the frame adds around the content (1 px borders and the title bar), so a Linux window opens at the size
// it asked for.
configureWindows({ apps, workArea: areaFor, chrome: { w: 2, h: TITLE_H + 2 } });

// This theme's own shortcuts, in the form docs/SHORTCUTS.md documents: { id, keys: ['Alt+F4', …], run, label, group }.
// The SDK adds the common ones (search, clipboard, lock, quit…) and runs them all from one dispatcher. Labels are
// translation keys, shown in the shortcuts help. A community theme's keys need ❖ (Meta), ⌃ (Ctrl) or ⌥ (Alt), or are
// Esc or F1–F24. The table runs whichever window has the keyboard (checked on LordOS 0.8.9.6.2: Alt+Tab, Alt+F4, Esc),
// unlike the theme's own addListener('keydown'), which hears nothing while a LordOS app's window is focused: a menu or
// panel that closes with Escape needs a { keys: ['Escape'], when, run } entry too (closeMenu below, escape.js).
// Never write `combo:` instead: on 0.8.9.6.2 an entry with it reaches the dispatcher without `keys` and stops every shortcut.
const table = (ui) => [
  { id: 'switchApps', keys: switcherKeys('alt'), run: (e) => openSwitcher(switcherHold(e), e.shift), label: '__NS__.shortcuts.switchApps', group: 'windows' },
  { id: 'closeWindow', keys: ['Alt+F4'], run: () => { const f = ui.current.focused; if (f) wm.close(f); }, label: '__NS__.shortcuts.closeWindow', group: 'windows' },
  // Escape closes an open menu even while an app's window has the keyboard (components/escape.js)
  { id: 'closeMenu', keys: ['Escape'], when: escapeOpen, run: escapeTop },
];

function App() {
  const [s] = useTrackedSettings();   // re-renders only for the settings it reads
  const k = makeTheme(s);
  const { visible, focused } = useWindows();
  const launcherApps = useLauncherApps();
  const [launcher, setLauncher] = useState(null);       // { x, y } where the apps menu opens
  const all = screenDisplays();
  const m = mainDisplay();
  const bars = barDisplays(all, menuBarEveryDisplay(s), screen.mirror);
  const front = visible.find((w) => w.id === focused);
  // the bar that shows the app's menus: the one on the focused window's display (the main one's otherwise)
  const frontDisplay = front ? displayFor(wm.frame(front)) : m;
  const activeBar = (bars.find((b) => b.id === frontDisplay?.id) || bars.find((b) => b.main) || bars[0])?.id;

  // the work area and the banners follow the bars and the Dock live
  useEffect(() => {
    configureWindows({ apps, workArea: areaFor });
    setBannerPlacement('top');
  }, [s.dockSize, s.menuBarAllDisplays, screen.mirror, screen.width, screen.height]);

  const openLauncher = (d = m) => setLauncher((v) => (v ? null : { x: d.x + 6, y: d.y + BAR_H + 2 }));
  const ui = useRef(null);
  ui.current = { focused };
  useShortcuts({ grabs: switcherGrabs('classic'), table: table(ui), onSuperTap: () => openLauncher() });
  // a three-finger swipe up opens the launcher and down closes it (docs/TRACKPAD.md)
  useEffect(() => registerGestureActions({ up: () => setLauncher({ x: m.x + 6, y: m.y + BAR_H + 2 }), down: () => setLauncher(null) }), []);

  const appItems = [
    ...launcherApps.map((a) => ({ label: a.name, onClick: () => launchApp(a.id) })),
    '-',
    { label: t('__NS__.launcher.settings'), onClick: () => launchApp('settings') },
  ];
  return (
    <ThemeProvider tokens={k}>
      <View style={{ width: '100%', height: '100%', backgroundColor: k.desktopBg }}>
        {/* a wallpaper per display (chosen per display in Settings → Wallpaper), at that display's pixel size */}
        {all.map((d) => (
          <Image key={`${d.id}:${d.x}`} src={wallpaperSrc(findWallpaper(k.wallpapers, wallpaperIdFor(s, d)), d.w * (d.scale || 100) / 100, d.h * (d.scale || 100) / 100)}
            style={{ position: 'absolute', left: d.x, top: d.y, width: d.w, height: d.h, objectFit: 'cover' }} />
        ))}
        <DesktopWidgets layer="below" />
        {visible.map((w) => <Window key={w.id} t={k} win={w} focused={w.id === focused} />)}
        <DesktopWidgets layer="above" />
        <Layer name="menubar">
          {bars.map((d) => <TopBar key={d.id} k={k} d={d} active={d.id === activeBar} focused={focused} onApps={openLauncher} />)}
        </Layer>
        <Layer name="dock">
          <Dock t={k} onLauncher={() => openLauncher()} />
        </Layer>
        {launcher && <Menu t={k} at={launcher} items={appItems} onClose={() => setLauncher(null)} />}
        <AppSwitcher />
        {/* Restart… and Shut Down… confirmations (sdk/power.jsx), in this theme's colours */}
        <Layer name="modal"><PowerDialog /></Layer>
      </View>
    </ThemeProvider>
  );
}

startShell(<App />);
