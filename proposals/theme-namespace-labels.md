# Proposal: translated names and options for community themes

**Today.** A theme's name and description are translated only through `shell.theme.<id>.name/description` in LordOS's
own `shell` catalog, and `theme.json` option labels must be `shell.*` keys (`LABEL` in `sdk/thememeta.js`). A community
theme can't add keys to LordOS's catalog, so its name shows untranslated and its own options never show in Settings.

**The kit's convention** (already used by every theme it scaffolds): a theme's texts are `locales/<lang>.json` in the
theme, flat, under the namespace **`theme-<id>`** (`t('theme-aurora.bar.apps')`); `/lordos-theme build` copies them to
`assets/locales/<lang>/theme-<id>.json` of a development tree, where `lord.locale.catalog` finds them. The theme may also
hold `theme.name` and `theme.description` keys.

## Patch: `sdk/thememeta.js`

Accept the theme's own namespace in option labels, but only its own (a theme can't borrow another's keys):

```diff
-const LABEL = /^shell\.[A-Za-z0-9_.-]{1,80}$/;
+const LABEL = /^shell\.[A-Za-z0-9_.-]{1,80}$/;
+// a community theme's own texts (locales/<lang>.json in the theme, namespace "theme-<id>")
+const ownLabel = (id) => new RegExp(`^theme-${id.replace(/[^A-Za-z0-9_-]/g, '')}\\.[A-Za-z0-9_.-]{1,80}$`);
@@
-function cleanOption(o) {
-  if (!o || typeof o !== 'object' || !KEY.test(o.key) || !LABEL.test(o.label)) return null;
+function cleanOption(o, id) {
+  const label = (s) => typeof s === 'string' && (LABEL.test(s) || (id && ownLabel(id).test(s)));
+  if (!o || typeof o !== 'object' || !KEY.test(o.key) || !label(o.label)) return null;
   …  (the same `label()` for `hint` and each choice's label)
@@
-export function cleanThemeMeta(meta) {
+export function cleanThemeMeta(meta, id = '') {
   …
-  const options = Array.isArray(m.options) ? m.options.slice(0, 8).map(cleanOption).filter(Boolean) : [];
+  const options = Array.isArray(m.options) ? m.options.slice(0, 8).map((o) => cleanOption(o, id)).filter(Boolean) : [];
```

## Patch: `sdk/index.js` (`themes.list`)

```diff
-    return { id: t.id, current: t.current, hidden: !!meta.hidden, name: tOptional(`shell.theme.${t.id}.name`) || meta.name || t.id,
-      description: tOptional(`shell.theme.${t.id}.description`) || meta.description || '', ...cleanThemeMeta(meta),
+    return { id: t.id, current: t.current, hidden: !!meta.hidden,
+      name: tOptional(`shell.theme.${t.id}.name`) || tOptional(`theme-${t.id}.theme.name`) || meta.name || t.id,
+      description: tOptional(`shell.theme.${t.id}.description`) || tOptional(`theme-${t.id}.theme.description`) || meta.description || '',
+      ...cleanThemeMeta(meta, t.id),
```

`theme-<id>` fits `lord.locale.catalog`'s 32-character namespace limit for ids up to 26 characters (the kit enforces
that).

## Part 2

When a theme is installed from a file, its `locales/` should be read from the theme's own folder (like `.lpk`
packages' `locales/<lang>.json` through `lpk_read` in `f_locale_catalog`), not copied into LordOS's `assets/locales/`.
That belongs to the part 2 design (the per-user themes folder) and its AGENTS.md entry.

## Tests

`server/tests/theme_gallery_test.mjs`: an option with `theme-aurora.opt.x` is kept for id `aurora` and dropped for id
`other`; `shell.*` labels keep working.
