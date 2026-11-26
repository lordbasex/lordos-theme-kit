// TopBar.jsx — the bar at the top of a display. index.jsx draws one per display (or only on the main one, following
// Settings → Desktop & Dock: menuBarEveryDisplay); only the active bar shows the app's menus.
//
//   start: Apps (the launcher), the focused app's name and its menus (useMenusWithSpeech: the app's own menus, with
//          Speech in Edit for Linux apps), the Window menu
//   end:   privacy indicators (camera, microphone, screen in use: never hide them), status items, the keyboard layout,
//          the clock, the power menu
// The row mirrors by itself in a right-to-left language; menus open towards the inside (Menu.jsx).
import {
  View, Text, PrivacyIndicators, StatusItems, keyboard, useClock, formatTime, formatDate, session, getApp, appName,
  appMenuItems, windowMenuItems, useMenusWithSpeech, spotlight, t,
} from '@lordos/sdk';
import { useState } from 'react';
import { Menu } from './Menu.jsx';

export const BAR_H = 30;

function BarButton({ k, onClick, children, strong }) {
  const [hover, setHover] = useState(false);
  return (
    <View onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ height: BAR_H - 6, paddingHorizontal: 9, borderRadius: k.controlRadiusSmall, justifyContent: 'center',
        backgroundColor: hover ? k.hover : 'transparent' }}>
      {typeof children === 'string'
        ? <Text style={{ fontSize: 13, fontWeight: strong ? 600 : 500, color: k.text, whiteSpace: 'nowrap' }}>{children}</Text>
        : children}
    </View>
  );
}

// Only the clock's text renders every second, not the whole bar.
function Clock({ k }) {
  const text = useClock((d) => `${formatDate(d, 'short')}  ${formatTime(d)}`, 1000);
  return <Text style={{ fontSize: 13, fontWeight: 500, color: k.text, whiteSpace: 'nowrap', paddingHorizontal: 6 }}>{text}</Text>;
}

function PowerGlyph({ color }) {
  return (
    <View style={{ width: 14, height: 14, alignItems: 'center' }}>
      <View style={{ position: 'absolute', top: 2, width: 12, height: 12, borderRadius: 6, borderWidth: 1.6, borderColor: color }} />
      <View style={{ position: 'absolute', top: 0, width: 1.6, height: 7, borderRadius: 1, backgroundColor: color }} />
    </View>
  );
}

export function TopBar({ k, d, active, focused, onApps }) {
  const [menu, setMenu] = useState(null);     // { items, x }
  const menus = useMenusWithSpeech(active ? focused : null) || [];
  const app = active && focused ? getApp(focused) : null;
  const open = (items) => (e) => setMenu({ items, x: e.x });
  const power = [
    { label: t('__NS__.power.search'), hint: '❖Space', onClick: () => spotlight.toggle(d) },
    '-',
    { label: t('__NS__.power.lock'), onClick: () => session.lock() },
    { label: t('__NS__.power.logout'), onClick: () => session.quit() },
    ...(session.canPower() ? [{ label: t('__NS__.power.restart'), onClick: () => session.restart() }, { label: t('__NS__.power.shutdown'), onClick: () => session.shutdown() }] : []),
  ];
  return (
    <View style={{ position: 'absolute', left: d.x, top: d.y, width: d.w, height: BAR_H, flexDirection: 'row', alignItems: 'center', gap: 2,
      paddingHorizontal: 6, backgroundColor: k.barBg, backdropFilter: k.blur ? `blur(${k.blur}px)` : undefined, borderBottom: `1px solid ${k.separator}` }}>
      <BarButton k={k} onClick={() => onApps(d)} strong>{t('__NS__.bar.apps')}</BarButton>
      {app ? <BarButton k={k} onClick={open(appMenuItems(focused))} strong>{appName(app)}</BarButton> : null}
      {app ? menus.map((m, i) => <BarButton key={i} k={k} onClick={open(m.items)}>{m.label}</BarButton>) : null}
      {app ? <BarButton k={k} onClick={open(windowMenuItems(focused))}>{t('__NS__.bar.window')}</BarButton> : null}
      <View style={{ flex: 1 }} />
      <PrivacyIndicators />
      <StatusItems color={k.text} />
      <BarButton k={k} onClick={() => keyboard.next()}>{keyboard.label(keyboard.active())}</BarButton>
      <Clock k={k} />
      <BarButton k={k} onClick={open(power)}><PowerGlyph color={k.text} /></BarButton>
      {menu && <Menu t={k} at={{ x: menu.x, y: d.y + BAR_H + 2 }} items={menu.items} onClose={() => setMenu(null)} />}
    </View>
  );
}

