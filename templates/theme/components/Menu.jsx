// Menu.jsx — draws a menu from the SDK's item lists: [{ label, onClick, hint, disabled, checked, submenu, header } | '-']
// as useAppMenus, appMenuItems, windowMenuItems and dockMenu return them. It goes in the popover layer, so it is never
// under the Dock or a window; a click outside or Escape closes it. A submenu is shown inline under its label to keep
// the theme small (LordOS's own themes open real submenus: themes/classic/components/Menu.jsx).
//
//   <Menu t={tokens} at={{ x, y }} items={…} onClose={…} />      opens downwards from y
//   <Menu t={tokens} at={{ x, bottom }} items={…} onClose={…} />  opens upwards, its bottom `bottom` px above the screen's
import { View, Text, Layer, ScrollView, screen, direction, addListener } from '@lordos/sdk';
import { onEscape } from './escape.js';
import { useEffect, useState } from 'react';

const W = 248;
const ROW = 26;
const SEP = 9;

export function Menu({ t, at, items, onClose }) {
  useEffect(() => addListener('keydown', (e) => { if (e.key === 'Escape') onClose(); }), [onClose]);
  useEffect(() => onEscape(onClose), [onClose]);   // Escape while an app's window has the keyboard (index.jsx's table)
  const flat = [];
  const add = (list) => {
    for (const it of list || []) {
      if (it && it !== '-' && it.submenu) { flat.push({ label: it.label, header: true }); add(it.submenu); flat.push('-'); } else flat.push(it);
    }
  };
  add(items);
  while (flat.length && (flat[flat.length - 1] === '-' || flat[flat.length - 1] == null)) flat.pop();
  const h = Math.min(flat.reduce((n, it) => n + (it === '-' || it == null ? SEP : ROW), 0) + 10, screen.height - 120);
  // right to left: the menu opens towards the inside, its right edge at x
  const x0 = direction() === 'rtl' ? at.x - W : at.x;
  const left = Math.max(8, Math.min(x0, screen.width - W - 8));
  const place = at.bottom != null ? { bottom: at.bottom } : { top: Math.max(8, Math.min(at.y, screen.height - h - 12)) };
  return (
    <Layer name="popover">
      <View onMouseDown={onClose} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
      <View onMouseDown={(e) => e.stopPropagation()}
        style={{ position: 'absolute', left, ...place, width: W, padding: 5, borderRadius: t.menuRadius, backgroundColor: t.popupBg,
          border: `1px solid ${t.windowBorder}`, boxShadow: t.shadow }}>
        <ScrollView style={{ height: h - 10 }}>
          {flat.map((it, i) => (it === '-' || it == null
            ? <View key={i} style={{ height: 1, marginVertical: 4, backgroundColor: t.separator }} />
            : <MenuItem key={i} t={t} item={it} onClose={onClose} />))}
        </ScrollView>
      </View>
    </Layer>
  );
}

function MenuItem({ t, item, onClose }) {
  const [hover, setHover] = useState(false);
  const off = item.disabled || item.header;
  const lit = hover && !off;
  const fg = lit ? t.onAccent : off ? t.textDim : t.text;
  return (
    <View onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onClick={() => { if (off) return; onClose(); item.onClick?.(); }}
      style={{ flexDirection: 'row', alignItems: 'center', height: ROW, paddingHorizontal: 8, borderRadius: t.menuItemRadius,
        backgroundColor: lit ? t.accent : 'transparent' }}>
      <Text style={{ width: 16, fontSize: 12, color: fg }}>{item.checked ? '✓' : ''}</Text>
      <Text style={{ flex: 1, fontSize: 13, textAlign: 'start', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
        fontWeight: item.header ? 600 : 400, color: fg }}>{item.label}</Text>
      {item.hint ? <Text style={{ fontSize: 12, color: lit ? t.onAccent : t.textDim }}>{item.hint}</Text> : null}
    </View>
  );
}
