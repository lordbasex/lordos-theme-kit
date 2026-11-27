// Dock.jsx — the Dock at the bottom of the main display, from the SDK's model (sdk/dock.js, docs/DOCK.md): pinned and
// running apps, Files first and the Trash handled by the SDK, the app launcher as an item. The theme only draws it.
// Its size follows Settings → Desktop & Dock (dockPrefs(settings).dockSize). No magnifier here: a magnifier positioned
// from the mouse x must be laid out with direction: 'ltr' (themes/default/components/Dock.jsx).
import { View, Text, Layer, useDockEntries, dockActivate, dockMenu, dockPrefs, mainDisplay, settings, useStore, screen, direction } from '@lordos/sdk';
import { useMemo, useState } from 'react';
import { Menu } from './Menu.jsx';

// The launcher's place in the Dock's list (sdk/dockmodel.js LAUNCHER). @lordos/sdk doesn't give DOCK_LAUNCHER to a
// community theme (sdk/themeapi.js's allowlist), so the id is written here.
const DOCK_LAUNCHER = 'shell:launcher';

export const DOCK_GAP = 8;     // between the Dock and the screen's bottom edge

export const dockHeight = (s) => dockPrefs(s).dockSize + 12;

// The launcher's icon: a grid of nine dots, drawn (nothing to translate or mirror).
function LauncherIcon({ size, color = '#8d93a0' }) {
  const dot = Math.max(3, Math.round(size / 9));
  const gap = Math.round(dot * 0.9);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: dot * 3 + gap * 2, flexDirection: 'row', flexWrap: 'wrap', gap, direction: 'ltr' }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <View key={i} style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color }} />)}
      </View>
    </View>
  );
}

export function Dock({ t: k, onLauncher }) {
  const size = useStore(settings, (s) => dockPrefs(s).dockSize);
  // the launcher's dots take the theme's dim text colour (the Icon gets only { size } from the Dock's model)
  const Launcher = useMemo(() => ({ size: n }) => <LauncherIcon size={n} color={k.textDim} />, [k.textDim]);
  const entries = useDockEntries(['files', DOCK_LAUNCHER, 'terminal', 'settings', 'store'], { launcher: { Icon: Launcher, onOpen: onLauncher } });
  const [menu, setMenu] = useState(null);
  const [hover, setHover] = useState(null);
  const m = mainDisplay();
  const icon = size - 8;
  const H = size + 12;
  const width = entries.length * (size + 4) + 16;
  const left = m.x + Math.round((m.w - width) / 2);
  const top = m.y + m.h - H - DOCK_GAP;
  // the row mirrors by itself in a right-to-left language: the tooltip follows the item's slot
  const slot = (i) => (direction() === 'rtl' ? entries.length - 1 - i : i);
  return (
    <View style={{ position: 'absolute', left, top, width, height: H, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 4, paddingHorizontal: 8, borderRadius: Math.round(H / 3), backgroundColor: k.dockBg,
      backdropFilter: k.blur ? `blur(${k.blur}px)` : undefined, border: `1px solid ${k.separator}` }}>
      {entries.map((e, i) => (
        <View key={e.id} onClick={() => dockActivate(e)} onContextMenu={(ev) => { if (!e.launcher) setMenu({ entry: e, x: ev.x }); }}
          onMouseEnter={() => setHover(e.id)} onMouseLeave={() => setHover((h) => (h === e.id ? null : h))}
          style={{ width: size, height: size + 8, alignItems: 'center', justifyContent: 'center' }}>
          {e.Icon ? <e.Icon size={icon} /> : null}
          {/* the running dot */}
          <View style={{ width: 4, height: 4, marginTop: 2, borderRadius: 2, backgroundColor: e.running ? k.text : 'transparent' }} />
          {hover === e.id && (
            <Layer name="tooltip">
              {/* centred over the icon: a 240 px box around its centre (layers use screen coordinates) */}
              <View style={{ position: 'absolute', left: left + 8 + slot(i) * (size + 4) + size / 2 - 120, top: top - 34, width: 240, alignItems: 'center', pointerEvents: 'none' }}>
                <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: k.popupBg, border: `1px solid ${k.windowBorder}` }}>
                  <Text style={{ fontSize: 12, color: k.text, whiteSpace: 'nowrap' }}>{e.name}</Text>
                </View>
              </View>
            </Layer>
          )}
        </View>
      ))}
      {menu && <Menu t={k} at={{ x: menu.x, bottom: screen.height - (top - 6) }} items={dockMenu(menu.entry)} onClose={() => setMenu(null)} />}
    </View>
  );
}
