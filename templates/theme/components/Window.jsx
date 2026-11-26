// Window.jsx — one window's frame. Moving and resizing happen in C: <WindowShell> adds the invisible resize edges and
// the title bar calls wm.beginMove, so React gets no event per frame while a window moves (docs/WINDOWS.md).
//
//   - LordOS apps and Linux apps that ask for the theme's frame get the title bar below.
//   - A Linux app that draws its own frame (win.args.csd, decided on every render: it can change while open) gets only
//     <AppHost>, and its right click on its own bar asks for the window menu (win.windowMenu = { x, y }).
//   - A transparent app (the Terminal) has nothing behind its border: the border is drawn already mixed (solidOver) and
//     <SeamCover> goes first in the title bar so fractional scales don't let the desktop through (GitHub #162).
import {
  View, Text, WindowShell, AppHost, SeamCover, wm, getApp, windowTitle, windowIcon, windowMenuItems, useWindowButtons,
  solidOver, t,
} from '@lordos/sdk';
import { useState } from 'react';
import { Menu } from './Menu.jsx';

export const TITLE_H = 34;

export function Window({ t: k, win, focused }) {
  const [menu, setMenu] = useState(null);
  // this frame puts its buttons at the end; Settings → Desktop & Dock → Title bars → Window buttons can move them
  const buttons = useWindowButtons(false);
  const app = getApp(win.id);

  if (win.args?.csd) {
    return (
      <WindowShell win={win} onMouseDown={() => wm.focus(win.id)} style={{ boxShadow: k.shadow }}>
        <AppHost id={win.id} focused={focused} />
        {win.windowMenu && <Menu t={k} at={win.windowMenu} items={windowMenuItems(win.id)} onClose={() => wm.closeWindowMenu(win.id)} />}
      </WindowShell>
    );
  }

  const Icon = windowIcon(win);
  const line = focused ? k.windowBorder : k.separator;
  const transparent = !!app?.transparent;
  const row = buttons.order.map((b) => <FrameButton key={b} k={k} kind={b} win={win} />);
  return (
    <WindowShell win={win} onMouseDown={() => wm.focus(win.id)} style={{
      borderRadius: win.maximized ? 0 : k.radius, overflow: 'hidden', boxShadow: focused ? k.shadow : undefined,
      backgroundColor: transparent ? 'transparent' : k.windowBg,
      border: `1px solid ${transparent ? solidOver(line, k.titleBg) : line}`,
    }}>
      <View onMouseDown={(e) => { if (!e.button) wm.beginMove(win.id); }} onDoubleClick={() => wm.toggleMaximize(win.id)}
        onContextMenu={(e) => setMenu({ x: e.x, y: e.y })}
        style={{ height: TITLE_H, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10,
          backgroundColor: k.titleBg, borderBottom: `1px solid ${k.separator}` }}>
        {transparent ? <SeamCover color={k.titleBg} below={2} /> : null}
        {buttons.atStart ? row : null}
        {Icon ? <Icon size={16} /> : null}
        <Text style={{ flex: 1, fontSize: 12, fontWeight: 600, textAlign: 'start', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
          color: focused ? k.text : k.textDim }}>{windowTitle(win)}</Text>
        {buttons.atStart ? null : row}
      </View>
      <View style={{ flex: 1 }}><AppHost id={win.id} focused={focused} /></View>
      {menu && <Menu t={k} at={menu} items={windowMenuItems(win.id)} onClose={() => setMenu(null)} />}
    </WindowShell>
  );
}

// A drawn button (no letters: nothing to translate, nothing to mirror). Mouse down stops here so it doesn't start a move.
function FrameButton({ k, kind, win }) {
  const [hover, setHover] = useState(false);
  const run = { close: () => wm.close(win.id), minimize: () => wm.minimize(win.id), maximize: () => wm.toggleMaximize(win.id) }[kind];
  const label = kind === 'close' ? t('__NS__.window.close') : kind === 'minimize' ? t('__NS__.window.minimize')
    : win.maximized ? t('__NS__.window.restore') : t('__NS__.window.maximize');
  const fg = hover && kind === 'close' ? k.onAccent : k.text;
  return (
    <View accessibilityLabel={label} onMouseDown={(e) => e.stopPropagation()} onClick={run} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ width: 26, height: 22, borderRadius: k.controlRadiusSmall, alignItems: 'center', justifyContent: 'center',
        backgroundColor: hover ? (kind === 'close' ? k.closeHover : k.hover) : 'transparent' }}>
      {kind === 'minimize' && <View style={{ width: 10, height: 1.5, backgroundColor: fg }} />}
      {kind === 'maximize' && <View style={{ width: 9, height: 9, borderWidth: 1.5, borderColor: fg, borderRadius: win.maximized ? 1 : 2 }} />}
      {kind === 'close' && (
        <View style={{ width: 11, height: 11 }}>
          <View style={{ position: 'absolute', left: 0, top: 4.75, width: 11, height: 1.5, backgroundColor: fg, transform: [{ rotate: '45deg' }] }} />
          <View style={{ position: 'absolute', left: 0, top: 4.75, width: 11, height: 1.5, backgroundColor: fg, transform: [{ rotate: '-45deg' }] }} />
        </View>
      )}
    </View>
  );
}
