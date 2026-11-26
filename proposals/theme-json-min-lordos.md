# Proposal: `minLordOS` in theme.json

**Why.** A community theme is written against one release of the SDK. If an older LordOS loads it, an export it uses
may be missing and the theme throws at start (LordOS then falls back, but the person sees "Couldn't start" with no
reason they can act on). The kit already writes `"minLordOS": "0.8.9.6.2"` into every theme it scaffolds; LordOS
ignores it today (`cleanThemeMeta` drops unknown fields), so adding it breaks nothing.

**What.** `sdk/thememeta.js` keeps the field; Settings → Appearance shows "Needs LordOS ‹version›" on the card of a theme
that asks for a newer release and doesn't offer Apply. Part 2's installer refuses such a `.zip` with the same message.

## Patch: `sdk/thememeta.js`

```diff
@@
 //   version        its own version ("1.2.0", "0.3.1-beta"); the official themes have none and show LordOS's
+//   minLordOS      the oldest LordOS release it runs on ("0.8.9.6.2"); Settings won't apply it on an older one
@@
 const VERSION = /^[0-9]{1,5}(\.[0-9]{1,5}){0,3}([-+][0-9A-Za-z.-]{1,20})?$/;
+const LORDOS_VERSION_RE = /^[0-9]{1,5}(\.[0-9]{1,5}){1,5}$/;
@@ export function cleanThemeMeta(meta) {
     license: typeof m.license === 'string' && LICENSE.test(m.license) ? m.license : '',
-    version: typeof m.version === 'string' && VERSION.test(m.version) ? m.version : '' };
+    version: typeof m.version === 'string' && VERSION.test(m.version) ? m.version : '',
+    minLordOS: typeof m.minLordOS === 'string' && LORDOS_VERSION_RE.test(m.minLordOS) ? m.minLordOS : '' };
 }
+
+// Does this LordOS (package.json's version, "0.8.9.6.2" or "0.8.9.6.1+ws155") run a theme that needs `min`? '' = any.
+export function lordosAtLeast(current, min) {
+  if (!min) return true;
+  const p = (v) => String(v).split(/[-+~]/)[0].split('.').map((x) => parseInt(x, 10) || 0);
+  const a = p(current), b = p(min);
+  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
+  return true;
+}
```

## Test: add to `server/tests/theme_gallery_test.mjs`

```js
import { lordosAtLeast } from '../../sdk/thememeta.js';
eq('minLordOS kept', [cleanThemeMeta({ minLordOS: '0.8.9.6.2' }).minLordOS, cleanThemeMeta({ minLordOS: 'latest' }).minLordOS, cleanThemeMeta({}).minLordOS], ['0.8.9.6.2', '', '']);
eq('lordosAtLeast', [lordosAtLeast('0.8.9.6.2', '0.8.9.6.2'), lordosAtLeast('0.8.9.6.1+ws155', '0.8.9.6.2'), lordosAtLeast('0.8.10', '0.8.9.6.2'), lordosAtLeast('0.8.9', '')], [true, false, true, true]);
```

## Settings (`apps/settings/ThemeGallery.jsx`)

Where a card's Apply button is drawn: when `!lordosAtLeast(<LordOS version>, theme.minLordOS)`, show
`t('settings.themes.needsLordOS', { v: theme.minLordOS })` ("Needs LordOS {v} or later") instead of Apply. The new key
goes into all 35 languages.

## Docs

`docs/THEMES-GUIDE.md`, the table of optional `theme.json` fields: add a row
`| minLordOS | "0.8.9.6.2" | "Needs LordOS 0.8.9.6.2 or later" instead of Apply on an older release |`.
