// A shortcut table in the undocumented combo form, and a key a community theme can't take (tests/kit.test.mjs).
import { useShortcuts, wm } from '@lordos/sdk';
export function Keys() {
  useShortcuts({ table: [
    { id: 'close', combo: 'Alt+F4', run: () => wm.close(wm.focused()) },
    { id: 'peek', keys: ['Shift+P', 'Meta+P'], run: () => {} },
  ] });
  return null;
}
