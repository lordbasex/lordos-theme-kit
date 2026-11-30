#!/usr/bin/env node
// check.mjs — the static checks LordOS plans to run when a community theme is installed from a file (part 2 of
// LordOS's community themes plan), run on a theme's source folder before it is shared.
//
//   node scripts/check.mjs <theme folder | theme .zip> [--json] [--strict] [--lordos <LordOS checkout>]
//
// Exit status: 0 no errors (warnings allowed; --strict fails on them too), 1 errors found, 2 bad usage.
// With a LordOS checkout (--lordos or $LORDOS_SRC) keys of LordOS's own catalogs (shell.*, …) are checked against its
// English catalog too. The rules and why each exists: skills/lordos-theme-authoring/references/checks.md.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scan } from './lib/lex.mjs';
import os from 'node:os';
import { readThemeZip } from './lib/zipcheck.mjs';
import { walk, readJson, LANGUAGES, CORE_LANGUAGES, THEME_ID, OFFICIAL_IDS, FORMERLY_OFFICIAL, themeNamespace, themeIdOf, lordosSource, LORDOS_VERSION, KIT_VERSION, compareVersions } from './lib/common.mjs';
import { loadApi, apiFor, generate as generateApi } from './gen-api.mjs';

// ---- limits (also in references/checks.md) ----
export const LIMITS = {
  files: 400,                 // files in the theme
  total: 20 * 1024 * 1024,    // bytes, everything
  code: 256 * 1024,           // one .js/.jsx file
  json: 256 * 1024,           // one .json file (theme.json: 4 KB, lord-server reads no more)
  themeJson: 4096,
  image: 5 * 1024 * 1024,     // one PNG/JPEG
  text: 256 * 1024,           // .md, .txt, LICENSE…
  line: 2000,                 // characters on one line of code: more is minified or obfuscated
  stringLiteral: 4000,        // one string literal in code
  depth: 6,                   // folder levels
  pathLength: 160,
  screenshots: 12,
};
const CODE_EXT = new Set(['.js', '.jsx']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg']);
const TEXT_EXT = new Set(['.md', '.txt']);
const TEXT_NAMES = new Set(['LICENSE', 'NOTICE', 'COPYING', 'AUTHORS']);
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;

// theme.json fields LordOS 0.8.9.6.2 reads: sdk/thememeta.js cleanThemeMeta (Settings) and lord-themec's manifest check
// (capabilities, read by js_theme.c). minLordOS and option labels of the theme's own namespace (theme-<id>.…) were the
// kit's proposals, approved and in LordOS's development tree since 2026-11-26 (an older LordOS ignores minLordOS and
// drops options with theme-<id> labels).
const KNOWN_FIELDS = new Set(['id', 'name', 'description', 'hidden', 'community', 'author', 'email', 'organization', 'license', 'version',
  'sketch', 'options', 'desktopArrows', 'displayApps', 'wallpaper', 'minLordOS', 'capabilities', 'supports', 'windowButtonsDefault', 'mode', 'windowMenu']);
// sdk/thememeta.js themeEmail: one plain address, at most 120 characters (shown as text, never opened by itself)
const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,24}$/;
// What a community theme may read, declared in theme.json "capabilities" (LordOS 0.8.9.6.2's js_theme.c; read access only).
export const CAPABILITIES = ['wifi', 'bluetooth', 'sound', 'battery', 'brightness', 'media', 'notifications'];
// (LordOS 0.8.9.6.3) theme.json "supports": which of LordOS's own appearance settings the theme follows (LordOS's
// sdk/thememeta.js SUPPORTS and lord-themec's list). Settings → Appearance (a style's General and Windows tabs) and
// Desktop & Dock show only these, plus the ones every theme follows; without the field, only those. An older LordOS
// ignores the field and shows every setting.
export const SUPPORTS = ['accent', 'transparency', 'windowButtonSize', 'windowButtonSide', 'windowMenuTiling', 'snap', 'browserTabs',
  'dock', 'taskbar', 'menuBar', 'controlCenter', 'windowMenu'];
// (LordOS 0.8.9.6.3, "Linux apps: one menu bar") theme.json "windowMenu": { "opener": [...], "linuxMenuRow": false }, with
// "windowMenu" in "supports": where the theme opens LordOS's window menu (sdk/windowmenumodel.js OPENERS, lord-themec's
// list). A Linux app's window then gets no LordOS menu row; a theme that doesn't declare it keeps the row.
export const OPENERS = ['icon', 'titlebarRightClick', 'altSpace', 'button', 'menuBar'];
const SKETCH = ['rail', 'pills', 'frame', 'menubar', 'dock', 'taskbar'];
const LABEL = /^shell\.[A-Za-z0-9_.-]{1,80}$/;
const OWN_KEY = /^[A-Za-z0-9_.-]{1,80}$/;
// The most characters Settings shows of a theme's own texts before cutting them with "…" (THEME_TEXT_MAX in LordOS's
// sdk/thememeta.js).
export const THEME_TEXT_MAX = { name: 48, description: 240, label: 48, hint: 160, choice: 24 };
const KEY = /^[A-Za-z][A-Za-z0-9]{0,31}$/;
const VALUE = /^[a-z][a-z0-9-]{0,23}$/;
const LICENSE = /^[A-Za-z0-9.+-]{1,40}( (OR|AND|WITH) [A-Za-z0-9.+-]{1,40}){0,3}$/;
const VERSION = /^[0-9]{1,5}(\.[0-9]{1,5}){0,3}([-+][0-9A-Za-z.-]{1,20})?$/;
// eslint-disable-next-line no-control-regex
const UNSAFE_TEXT = /[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/;

// Imports a theme may use. @lordos/apps is the build's virtual module of LordOS's native apps: every theme passes it
// to configureWindows (proposals/allowed-imports.md asks LordOS to name it in the plan's list too).
const ALLOWED_IMPORTS = new Set(['react', '@lordos/sdk', '@lordos/apps']);
// What each of them gives a community theme on a LordOS release (scripts/lib/lordos-api.json, made from LordOS's
// sdk/themeapi.js by scripts/gen-api.mjs): a name not in it is undefined in the theme's realm, so the theme crashes.
const API_KEY = { react: 'react', '@lordos/sdk': 'sdk', '@lordos/apps': 'apps' };

// React Native's components and props, which LordOS's View, Text, Image… don't have: a port written for React Native
// draws nothing or never reacts (LordOS: onClick, src, style.objectFit, tokens for colours, style.inset).
const RN_COMPONENTS = {
  Pressable: 'a View with onClick', TouchableOpacity: 'a View with onClick', TouchableHighlight: 'a View with onClick',
  TouchableWithoutFeedback: 'a View with onClick', FlatList: 'a ScrollView with items.map', SectionList: 'a ScrollView with items.map',
  SafeAreaView: 'a View (LordOS gives each display its work area: workAreaOf)', StyleSheet: 'plain style objects',
  ImageBackground: 'an Image under a View with position: absolute', ActivityIndicator: 'a View of your own',
  MaterialIcon: 'your own glyphs (View/Text) or images in assets/',
};
const RN_PROPS = {
  onPress: 'onClick', onPressIn: 'onPointerDown', onPressOut: 'onPointerUp', onLongPress: 'onContextMenu or a timer of your own',
  source: 'src="assets/…"', resizeMode: "style={{ objectFit: 'cover' }}", placeholderTextColor: 'the theme tokens (textInput colours)',
  inset: 'style={{ inset: … }} (a style, not a prop)', hitSlop: 'padding', numberOfLines: 'style={{ numberOfLines: … }}',
};
// A key a community theme's shortcut table may take (sdk/themeapi.js comboOk): one with ❖, ⌃ or ⌥, or Esc and F1–F24.
const COMMUNITY_COMBO = /(^|\+)(Meta|Ctrl|Alt)\+|^(Escape|Esc|F([1-9]|1[0-9]|2[0-4]))$/;
// The elements those props are checked on: LordOS's own (a theme's own component may take any prop it likes).
const LORDOS_ELEMENTS = new Set(['View', 'Text', 'Image', 'ScrollView', 'TextInput', 'SearchField', 'Button', 'Toggle', 'Slider', 'Segmented']);

// Direct lord.* calls. The SDK wraps what a desktop needs; part 2 gives themes a restricted lord.* and these lists
// follow what it will and won't have (docs/drafts/COMMUNITY-THEMES.md, part 2, item 3).
// A community theme's own lord on LordOS (docs/THEMES-GUIDE.md §6, "Community themes"): these five functions and its version.
// Anything else isn't there at all: the check refuses it.
const LORD_UI = new Set(['getLayout', 'setStyle', 'measureText', 'now', 'log', 'version']);
const LORD_FORBIDDEN = {
  term: 'the terminal', fs: 'files', admin: 'administrator actions', perms: 'permission answers', pkg: 'packages',
  broker: "isolated apps' broker", apps: 'launching programs (use launchApp from @lordos/sdk)', vault: 'the password vault',
  greeter: 'the login screen', themes: 'switching themes', exec: 'running commands', spawn: 'running commands',
  codesig: 'the verified-code check', session: 'the session (use session from @lordos/sdk)', vm: 'virtual machines',
  clipboard: 'the clipboard', keyboard: 'keyboard layouts (use keyboard from @lordos/sdk)', net: 'the network (use the SDK models)',
  portal: 'the desktop portal', remote: 'remote access', rdesk: 'remote desktop', cloud: 'cloud accounts', mail: 'mail',
  settings: 'the settings file', wayland: "Linux apps' windows", sec: 'security', ssh: 'SSH', users: 'accounts', share: 'screen sharing',
  media: 'cameras and recordings',
};
const VISIBLE_PROPS = /^(label|accessibilityLabel|title|placeholder|hint|alt|tooltip|text|message|caption|description|subtitle|aria-label|confirmLabel|cancelLabel|okLabel|emptyText|header)$/;
const WORDS = /\p{L}{2,}/u;
const SHORTCUT = /^[❖⌥⌃⇧⌘↑↓←→\s]*((Ctrl|Alt|Shift|Meta|Super|Esc|Tab|Enter|Space|Del|Home|End|F\d{1,2}|[A-Z0-9])[+\s]?)+$/;

// ---------------------------------------------------------------------------------------------------------------

export function checkTheme(dir, opts = {}) {
  aliasMap.clear();
  const findings = [];
  const add = (level, rule, file, line, message) => findings.push({ level, rule, file: file || null, line: line || null, message });
  let abs = path.resolve(dir);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) {
    const result = { theme: path.basename(abs), dir: abs, kit: KIT_VERSION, lordos: LORDOS_VERSION, findings, files: [], meta: null };
    add('error', 'folder', null, null, `${abs} is not a folder`); result.errors = 1; result.warnings = 0; return result;
  }
  // an unpacked .zip: the folder that holds the theme's one folder
  if (!fs.existsSync(path.join(abs, 'theme.json'))) {
    const subs = fs.readdirSync(abs, { withFileTypes: true }).filter((d) => !d.name.startsWith('.'));
    if (subs.length === 1 && subs[0].isDirectory() && fs.existsSync(path.join(abs, subs[0].name, 'theme.json'))) {
      add('info', 'folder', null, null, `${path.basename(abs)}/ holds one folder, ${subs[0].name}/: checking that (an unpacked .zip)`);
      abs = path.join(abs, subs[0].name);
    }
  }
  const { id, from } = opts.id ? { id: String(opts.id), from: 'archive' } : themeIdOf(abs);
  const result = { theme: id, idFrom: from, dir: abs, kit: KIT_VERSION, lordos: LORDOS_VERSION, findings, files: [], meta: null };
  const where = { 'theme.json': 'theme.json\'s "id"', 'MANIFEST.json': 'MANIFEST.json\'s "id"', folder: 'the folder name', archive: 'the archive\'s folder' }[from];
  if (!THEME_ID.test(id)) add('error', 'id', from === 'theme.json' ? 'theme.json' : null, null, `the theme's id "${String(id).slice(0, 40)}" (${where}): letters, digits, - and _ only, at most 26 characters`);
  if (OFFICIAL_IDS.includes(id)) add('error', 'id', null, null, `"${id}" is one of LordOS's own themes: LordOS refuses to install a theme with its id`);
  if (from === 'folder') add('info', 'id', null, null, `no "id" in theme.json: the id is the folder's name, "${id}" (add "id": "${id}" so a renamed or unpacked folder keeps it)`);
  else if (from === 'theme.json' && path.basename(abs) !== id) add('info', 'id', null, null, `the theme's id is "${id}" (theme.json); the folder is named "${path.basename(abs)}", which only the kit's checks ignore: the package's folder is "${id}"`);

  // ---- files ----
  const entries = walk(abs);
  let total = 0, count = 0;
  for (const e of entries) {
    if (e.ignored) { add('info', 'files.ignored', e.rel, null, `${e.rel} is generated or local: never checked, never packaged`); continue; }
    const segs = e.rel.split('/');
    if (e.kind === 'link') { add('error', 'files.link', e.rel, null, 'links are not allowed (a link could point outside the theme)'); continue; }
    if (e.kind === 'other') { add('error', 'files.special', e.rel, null, 'only regular files and folders are allowed'); continue; }
    if (segs.some((s) => s.startsWith('.'))) { add('warning', 'files.hidden', e.rel, null, 'hidden files are left out of the package'); continue; }
    if (segs.some((s) => !SEGMENT.test(s)) || e.rel.length > LIMITS.pathLength) {
      add('error', 'files.name', e.rel, null, `use only letters, digits, ".", "-" and "_" in names (no spaces, no ".."), at most ${LIMITS.pathLength} characters`);
      continue;
    }
    if (segs.length > LIMITS.depth) add('error', 'files.depth', e.rel, null, `at most ${LIMITS.depth} folder levels`);
    if (e.kind === 'dir') continue;
    count++; total += e.size;
    result.files.push(e.rel);
    const ext = path.extname(e.rel).toLowerCase();
    const base = path.basename(e.rel);
    let max = 0;
    if (CODE_EXT.has(ext)) max = LIMITS.code;
    else if (ext === '.json') max = e.rel === 'theme.json' ? LIMITS.themeJson : LIMITS.json;
    else if (IMAGE_EXT.has(ext)) max = LIMITS.image;
    else if (TEXT_EXT.has(ext) || TEXT_NAMES.has(base)) max = LIMITS.text;
    else {
      const why = ext === '.svg' ? ' (LordOS draws PNG and JPEG only)' : ext === '.mjs' || ext === '.ts' || ext === '.tsx' ? ' (write .js or .jsx)' : '';
      add('error', 'files.type', e.rel, null, `file type not allowed${why}: code .js/.jsx, data .json, images .png/.jpg, text .md/.txt/LICENSE/NOTICE`);
      continue;
    }
    if (e.size > max) add('error', 'files.size', e.rel, null, `${e.size} bytes; the limit for this kind of file is ${max}`);
    if (ext === '.json' && e.rel !== 'theme.json' && e.rel !== 'MANIFEST.json' && !e.rel.startsWith('locales/') && e.size <= max) checkJsonTexts(e, add);
    if (IMAGE_EXT.has(ext)) {
      checkImage(e, add);
      // lord-themec installs only assets/ images (screenshots/ go in the issue)
      if (!e.rel.startsWith('assets/') && !e.rel.startsWith('screenshots/')) add('warning', 'files.image', e.rel, null, 'only images in assets/ are installed: LordOS never sees this one');
    }
  }
  if (count > LIMITS.files) add('error', 'files.count', null, null, `${count} files; at most ${LIMITS.files}`);
  if (total > LIMITS.total) add('error', 'files.total', null, null, `${total} bytes in all; at most ${LIMITS.total}`);
  for (const need of ['theme.json', 'index.jsx']) if (!result.files.includes(need)) add('error', 'files.required', need, null, `${need} is required`);
  const shots = result.files.filter((f) => f.startsWith('screenshots/'));
  if (shots.length > LIMITS.screenshots) add('error', 'files.screenshots', 'screenshots/', null, `${shots.length} screenshots; at most ${LIMITS.screenshots}`);
  for (const s of shots) if (!/\.png$/i.test(s)) add('error', 'files.screenshots', s, null, 'screenshots are PNG');

  // ---- theme.json ----
  const meta = checkManifest(abs, id, add);
  result.meta = meta;

  // ---- licence and provenance ----
  checkLicence(abs, result.files, meta, add);

  // an id LordOS's own theme had before a release: only for a theme that needs that release
  if (Object.hasOwn(FORMERLY_OFFICIAL, id)) {
    const since = FORMERLY_OFFICIAL[id];
    const min = meta && typeof meta.minLordOS === 'string' ? meta.minLordOS : '';
    if (!min || compareVersions(min, since) < 0) add('error', 'id', 'theme.json', null, `"${id}" was one of LordOS's own themes until ${since}: an older LordOS refuses to install a theme with its id (set "minLordOS": "${since}" or later)`);
  }

  // ---- translations ----
  const catalogs = checkLocales(abs, id, result.files, add);
  checkOwnLabels(meta, id, catalogs, add);

  // ---- code ----
  let src = null;
  try { src = lordosSource(opts.args || []); } catch (e) { add('warning', 'lordos', null, null, e.message); }
  if (opts.lordos) src = opts.lordos;
  const keys = [];
  const seen = { startShell: false, configureWindows: false, ThemeProvider: false, AppHost: false, WindowShell: false, direction: false };
  // what the imports may name: the release the theme needs (minLordOS), the releases after it, and with a checkout its
  // own facade (its development tree may have changed it)
  const api = apiFor(loadApi(opts.apiFile), meta && typeof meta.minLordOS === 'string' ? meta.minLordOS : LORDOS_VERSION);
  if (src) { try { api.checkout = generateApi(src); } catch (e) { add('warning', 'lordos', null, null, `${src}: ${e.message}`); } }
  result.api = api.release;
  const ctx = { api, meta, used: new Set(), src, id };
  for (const f of result.files.filter((x) => CODE_EXT.has(path.extname(x)))) checkCode(abs, f, result.files, add, keys, seen, ctx);
  checkCapabilities(meta, ctx, add);
  checkManifestFiles(meta, result.files, add);
  if (result.files.includes('index.jsx')) {
    const idx = fs.readFileSync(path.join(abs, 'index.jsx'), 'utf8');
    if (!/\bstartShell\s*\(/.test(scan(idx).masked)) add('error', 'shell.startShell', 'index.jsx', null, 'index.jsx must end with startShell(<App />)');
  }
  if (!seen.configureWindows) add('error', 'shell.configureWindows', null, null, 'call configureWindows({ apps, workArea, chrome }) so windows know their work area');
  if (!seen.ThemeProvider) add('error', 'shell.ThemeProvider', null, null, 'wrap the desktop in <ThemeProvider tokens={…}>: apps read their colours from it');
  if (!seen.AppHost) add('error', 'shell.AppHost', null, null, 'draw each window\'s content with <AppHost id={w.id} focused={…} />');
  if (!seen.WindowShell) add('warning', 'shell.WindowShell', null, null, 'build frames on <WindowShell>: it gives the resize edges and the C-side move');

  // ---- t() keys ----
  checkKeys(keys, id, catalogs, src, add, meta);

  findings.sort((a, b) => order(a.level) - order(b.level) || String(a.file).localeCompare(String(b.file)) || (a.line || 0) - (b.line || 0));
  result.errors = findings.filter((f) => f.level === 'error').length;
  result.warnings = findings.filter((f) => f.level === 'warning').length;
  return result;
}
// A theme's .zip, read the way lord-themec reads it (scripts/lib/zipcheck.mjs mirrors server/src/themec/zipread.c):
// refused whole for what lord-themec refuses ("the archive holds more than one folder at the top", "..", a link, a
// duplicate…); else unpacked into a private temporary folder and checked with the archive's folder as the id, which
// must be theme.json's "id" too.
export function checkArchive(file, opts = {}) {
  const abs = path.resolve(file);
  const z = readThemeZip(fs.readFileSync(abs));
  if (!z.ok) {
    return { theme: path.basename(abs), dir: abs, kit: KIT_VERSION, lordos: LORDOS_VERSION, files: [], meta: null, errors: 1, warnings: 0,
      findings: [{ level: 'error', rule: 'zip', file: null, line: null, message: `lord-themec refuses the whole archive: ${z.why}` }] };
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lordos-kit-zip-'));
  try {
    const root = path.join(tmp, z.id);
    for (const f of z.files) {
      const to = path.resolve(root, f.name);
      if (!to.startsWith(`${root}${path.sep}`)) throw new Error(`${f.name}: outside the archive's folder`);     // never: zipcheck refuses ".."
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, f.data, { flag: 'wx' });
    }
    const r = checkTheme(root, { ...opts, id: z.id });
    const add = (level, rule, f, message) => r.findings.unshift({ level, rule, file: f, line: null, message });
    if (r.meta && r.meta.id !== undefined && r.meta.id !== z.id) add('error', 'zip.id', 'theme.json', `the archive's folder is "${z.id}" but theme.json's "id" is "${String(r.meta.id).slice(0, 40)}": LordOS installs it as "${z.id}"`);
    if (r.meta && r.meta.community !== true && !r.findings.some((f) => f.rule === 'manifest.community')) add('error', 'manifest.community', 'theme.json', '"community": true is required');
    r.archive = abs;
    r.dir = abs;
    r.errors = r.findings.filter((f) => f.level === 'error').length;
    r.warnings = r.findings.filter((f) => f.level === 'warning').length;
    return r;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const order = (l) => ({ error: 0, warning: 1, info: 2 }[l]);

// a .json of the theme's own (data it imports) that holds texts by language: they belong in locales/
function checkJsonTexts(e, add) {
  let j;
  try { j = JSON.parse(fs.readFileSync(e.abs, 'utf8')); } catch (x) { add('error', 'files.json', e.rel, null, `not valid JSON: ${x.message}`); return; }
  const found = new Set();
  const rec = (v, d) => { if (!v || typeof v !== 'object' || d > 4) return; for (const [k, x] of Object.entries(v)) { if (LANGUAGES.includes(k) && (typeof x === 'string' || (x && typeof x === 'object'))) found.add(k); rec(x, d + 1); } };
  rec(j, 0);
  if (found.size >= 2) add('error', 'i18n.dictionary', e.rel, null, `texts by language (${[...found].slice(0, 6).join(', ')}): a theme's texts live in locales/<language>.json, read with t('…')`);
}

function checkImage(e, add) {
  const fd = fs.openSync(e.abs, 'r');
  const b = Buffer.alloc(8);
  fs.readSync(fd, b, 0, 8, 0);
  fs.closeSync(fd);
  const png = b.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const ext = path.extname(e.rel).toLowerCase();
  if ((ext === '.png' && !png) || (ext !== '.png' && !jpg)) add('error', 'files.image', e.rel, null, 'the file is not the image its extension says');
}

function checkManifest(abs, id, add) {
  const f = path.join(abs, 'theme.json');
  if (!fs.existsSync(f)) return null;
  let m;
  try { m = readJson(f); } catch (e) { add('error', 'manifest.json', 'theme.json', null, `not valid JSON: ${e.message}`); return null; }
  if (!m || typeof m !== 'object' || Array.isArray(m)) { add('error', 'manifest.object', 'theme.json', null, 'theme.json must be a JSON object'); return null; }
  const err = (field, msg) => add('error', `manifest.${field}`, 'theme.json', null, msg);
  const warn = (field, msg) => add('warning', `manifest.${field}`, 'theme.json', null, msg);
  for (const k of Object.keys(m)) if (!KNOWN_FIELDS.has(k)) warn('unknown', `"${k}" is not a field LordOS reads; Settings drops it`);
  const text = (v, max) => typeof v === 'string' && !UNSAFE_TEXT.test(v) && v.trim() && [...v.trim()].length <= max;
  // an option's label: LordOS's shell.* or this theme's own namespace, never another theme's (sdk/thememeta.js)
  const ns = themeNamespace(id);
  const labelOk = (s) => typeof s === 'string' && (LABEL.test(s) || (s.startsWith(`${ns}.`) && OWN_KEY.test(s.slice(ns.length + 1))));
  if (!text(m.name, 48)) err('name', '"name": plain text on one line, at most 48 characters');
  if (!text(m.description, THEME_TEXT_MAX.description)) err('description', `"description": one sentence of plain text, at most ${THEME_TEXT_MAX.description} characters`);
  if (m.hidden === true) err('hidden', '"hidden": true keeps the theme out of Settings; a shared theme must be listed');
  if (m.community !== true) err('community', '"community": true is required for a theme LordOS didn\'t make (Settings marks it "Community · unofficial")');
  if (!text(m.author, 80) || /^author pending$/i.test(String(m.author).trim())) err('author', '"author": who made it, plain text, at most 80 characters (not "author pending")');
  // Settings shows them with the author (sdk/thememeta.js themeEmail, themeOrganization); an invalid one is dropped
  if (m.email !== undefined && !(typeof m.email === 'string' && m.email.length <= 120 && !UNSAFE_TEXT.test(m.email) && EMAIL.test(m.email.trim()))) {
    warn('email', '"email": one plain address (name@example.org), at most 120 characters, or Settings drops it');
  }
  if (m.organization !== undefined && !text(m.organization, 60)) warn('organization', '"organization": plain text on one line, at most 60 characters, or Settings drops it');
  if (typeof m.license !== 'string' || !LICENSE.test(m.license)) err('license', '"license": an SPDX expression such as "MIT" or "MIT OR Apache-2.0"');
  if (typeof m.version !== 'string' || !VERSION.test(m.version)) err('version', '"version": "1.0.0" style (1 to 4 numbers, optional -beta.1 or +build)');
  if (m.minLordOS !== undefined) {
    if (typeof m.minLordOS !== 'string' || !/^[0-9]{1,5}(\.[0-9]{1,5}){1,5}$/.test(m.minLordOS)) err('minLordOS', '"minLordOS": a LordOS version such as "0.8.9.6.2"');
    else if (compareVersions(m.minLordOS, LORDOS_VERSION) < 0) warn('minLordOS', `"minLordOS" ${m.minLordOS} is older than ${LORDOS_VERSION}, the release this kit's rules were taken from`);
  } else warn('minLordOS', `add "minLordOS": "${LORDOS_VERSION}" (the release the theme was made for; proposals/theme-json-min-lordos.md)`);
  if (m.capabilities !== undefined) {
    if (!Array.isArray(m.capabilities) || m.capabilities.length > CAPABILITIES.length) err('capabilities', `"capabilities": a list of ${CAPABILITIES.join(', ')}`);
    else for (const c of m.capabilities) if (!CAPABILITIES.includes(c)) err('capabilities', `"capabilities": "${String(c).slice(0, 40)}" is not one of ${CAPABILITIES.join(', ')}`);
  }
  if (m.supports !== undefined) {
    if (!Array.isArray(m.supports) || m.supports.length > 32 || m.supports.some((x) => typeof x !== 'string' || !/^[A-Za-z]{1,32}$/.test(x))) {
      err('supports', `"supports": a list of the LordOS settings the theme follows: ${SUPPORTS.join(', ')}`);
    } else {
      for (const x of m.supports) if (!SUPPORTS.includes(x)) warn('supports', `"supports": "${x}" is not one of ${SUPPORTS.join(', ')}; Settings ignores it`);
      if (new Set(m.supports).size !== m.supports.length) warn('supports', '"supports": a name is listed twice');
    }
    if (Array.isArray(m.supports) && m.supports.includes('windowButtonSide') && m.windowButtonsDefault === undefined) {
      warn('windowButtonsDefault', 'add "windowButtonsDefault": "left" or "right" (the side your frames use when the person didn\'t choose; Settings shows it as the default)');
    }
  } else warn('supports', `add "supports" (LordOS 0.8.9.6.3): the LordOS settings the theme follows (${SUPPORTS.join(', ')}); without it Settings shows only the ones every theme follows`);
  if (m.windowButtonsDefault !== undefined && m.windowButtonsDefault !== 'left' && m.windowButtonsDefault !== 'right') {
    err('windowButtonsDefault', '"windowButtonsDefault": "left" or "right" (LordOS 0.8.9.6.3, as lord-themec)');
  }
  if (m.windowMenu !== undefined) {
    const wmn = m.windowMenu;
    if (!wmn || typeof wmn !== 'object' || Array.isArray(wmn)) err('windowMenu', '"windowMenu": an object such as { "opener": ["icon", "altSpace"], "linuxMenuRow": false } (LordOS 0.8.9.6.3, as lord-themec)');
    else {
      for (const k of Object.keys(wmn)) if (k !== 'opener' && k !== 'linuxMenuRow') warn('windowMenu', `"windowMenu.${k}": only opener and linuxMenuRow; LordOS ignores it`);
      if (wmn.opener !== undefined) {
        if (!Array.isArray(wmn.opener) || wmn.opener.length > 16 || wmn.opener.some((x) => typeof x !== 'string' || !/^[A-Za-z]{1,32}$/.test(x))) {
          err('windowMenu', `"windowMenu.opener": a list of ${OPENERS.join(', ')}`);
        } else for (const x of wmn.opener) if (!OPENERS.includes(x)) warn('windowMenu', `"windowMenu.opener": "${x}" is not one of ${OPENERS.join(', ')}; LordOS ignores it`);
      }
      if (wmn.linuxMenuRow !== undefined && typeof wmn.linuxMenuRow !== 'boolean') err('windowMenu', '"windowMenu.linuxMenuRow": true or false');
      if (!Array.isArray(m.supports) || !m.supports.includes('windowMenu')) warn('windowMenu', '"windowMenu" does nothing without "windowMenu" in "supports"');
    }
  }
  if (m.mode !== undefined && m.mode !== 'light' && m.mode !== 'dark') err('mode', '"mode": "light" or "dark", the mode the theme starts in (LordOS 0.8.9.6.3, as lord-themec)');
  if (m.sketch !== undefined) {
    if (!m.sketch || typeof m.sketch !== 'object' || Array.isArray(m.sketch)) err('sketch', '"sketch": an object of booleans');
    else for (const [k, v] of Object.entries(m.sketch)) if (!SKETCH.includes(k) || typeof v !== 'boolean') warn('sketch', `"sketch.${k}": only ${SKETCH.join(', ')} with true or false`);
  }
  if (m.options !== undefined) {
    if (!Array.isArray(m.options)) err('options', '"options": a list');
    else {
      if (m.options.length > 8) warn('options', 'Settings shows the first 8 options only');
      m.options.forEach((o, i) => {
        const at = `"options[${i}]"`;
        if (!o || typeof o !== 'object' || !KEY.test(o.key)) return err('options', `${at}: "key" is a letter then up to 31 letters or digits`);
        if (!labelOk(o.label)) warn('options', `${at}: "label" must be a key of "${ns}" (locales/) or a shell.* key, or Settings drops the option`);
        if (o.hint !== undefined && !labelOk(o.hint)) warn('options', `${at}: "hint" must be a key of "${ns}" or a shell.* key, or Settings drops it`);
        if (o.toggle !== true) {
          const ok = Array.isArray(o.choices) ? o.choices.filter((c) => Array.isArray(c) && VALUE.test(c[0]) && labelOk(c[1])) : [];
          if (ok.length < 2) warn('options', `${at}: needs "toggle": true or at least two valid "choices" [value, label of "${ns}" or shell.*]; Settings drops it`);
        }
      });
    }
  }
  if (m.wallpaper !== undefined) {
    const wp = m.wallpaper;
    if (!wp || typeof wp !== 'object' || Array.isArray(wp)) err('wallpaper', '"wallpaper": { "default": <id>, "slideshow": true }');
    else if (wp.default !== undefined && !(typeof wp.default === 'string' && (/^[a-z][a-z0-9-]{0,47}$/.test(wp.default) || /^cat:[a-z0-9][a-z0-9-]{0,47}$/.test(wp.default)))) {
      if (typeof wp.default === 'string' && /[/.]/.test(wp.default)) err('wallpaper', `"wallpaper.default": "${wp.default.slice(0, 60)}" is a file name; it takes a wallpaper id (a built-in such as "crystal-crown", or "cat:<id>"); a picture of the theme's own goes in tokens.wallpapers with src: "assets/…"`);
      else warn('wallpaper', '"wallpaper.default": a wallpaper id (a built-in such as "crystal-crown", or a catalog picture "cat:<id>")');
    }
  }
  for (const k of ['desktopArrows', 'displayApps']) if (m[k] !== undefined && typeof m[k] !== 'boolean') warn(k, `"${k}": true or false`);
  return m;
}

// The theme.json labels of the theme's own namespace exist in every language it has, and fit what Settings shows
// (longer texts are cut with "…"; THEME_TEXT_MAX).
function checkOwnLabels(meta, id, catalogs, add) {
  if (!meta || !Array.isArray(meta.options)) return;
  const ns = `${themeNamespace(id)}.`;
  const used = [];
  for (const o of meta.options.slice(0, 8)) {
    if (!o || typeof o !== 'object') continue;
    used.push([o.label, 'label'], [o.hint, 'hint']);
    if (Array.isArray(o.choices)) for (const c of o.choices) if (Array.isArray(c)) used.push([c[1], 'choice']);
  }
  used.push([`${ns}theme.name`, 'name', true], [`${ns}theme.description`, 'description', true]);
  for (const [key, kind, optional] of used) {
    if (typeof key !== 'string' || !key.startsWith(ns)) continue;
    const k = key.slice(ns.length);
    for (const l of catalogs.langs || []) {
      const v = catalogs[l] && catalogs[l][k];
      if (v === undefined) { if (!optional && l === 'en') add('error', 'i18n.label', 'locales/en.json', null, `theme.json uses "${key}", which locales/en.json doesn't have`); continue; }
      if ([...v].length > THEME_TEXT_MAX[kind]) add('warning', 'i18n.length', `locales/${l}.json`, null, `"${k}": ${[...v].length} characters; Settings shows ${THEME_TEXT_MAX[kind]} and cuts the rest with "…"`);
    }
  }
}

function checkLicence(abs, files, meta, add) {
  const lic = files.find((f) => /^(LICENSE|COPYING)(\.md|\.txt)?$/.test(f));
  if (!lic) add('error', 'license.file', null, null, 'add a LICENSE file with the licence\'s full text and your copyright line');
  const text = lic ? fs.readFileSync(path.join(abs, lic), 'utf8') : '';
  const spdx = meta && typeof meta.license === 'string' ? meta.license : '';
  if (/\bGPL\b|GPL-/.test(spdx)) {
    add('warning', 'license.gpl', 'theme.json', null, 'LordOS ships its own code under MIT and never copies GPL code into a theme it distributes; a GPL theme can still be shared, but it can\'t move into the LordOS-themes repository as is');
  }
  if (lic && /^MIT\b/.test(spdx) && !/Permission is hereby granted, free of charge/.test(text)) add('warning', 'license.text', lic, null, '"license" says MIT but LICENSE doesn\'t hold the MIT text');
  if (lic && !/copyright|©|\(c\)/i.test(text)) add('warning', 'license.copyright', lic, null, 'LICENSE has no copyright line');
  // A port or a theme inspired by another project credits it (the provenance rule).
  const said = `${meta?.description || ''} ${meta?.name || ''}`;
  const credits = creditsFile(files);
  if (/inspired by|port of|based on/i.test(said) && !credits) {
    add('error', 'provenance.credits', 'theme.json', null, 'the description names another project: credit it in PROVENANCE.md (what was studied, what was written new, any reused code with its licence)');
  }
  // LordOS-themes' CONTRIBUTING asks for PROVENANCE.md (every official theme has one); lordos-theme-kit 0.1
  // wrote THIRD_PARTY.md: still read, with a hint to rename it (scripts/migrate.mjs does)
  if (files.includes('THIRD_PARTY.md') && !files.includes('PROVENANCE.md')) {
    add('warning', 'provenance.rename', 'THIRD_PARTY.md', null, 'LordOS-themes asks for PROVENANCE.md: rename THIRD_PARTY.md (node scripts/migrate.mjs <theme>, or git mv THIRD_PARTY.md PROVENANCE.md)');
  }
  if (credits) {
    const c = fs.readFileSync(path.join(abs, credits), 'utf8');
    const gplReuse = c.split('\n').some((ln) => /\bGPL\b|GPL-\d/i.test(ln) && /\b(copied|reused|vendored|taken from)\b/i.test(ln) && !/\b(never|not|no)\b/i.test(ln));
    if (gplReuse) {
      add('warning', 'provenance.gpl', credits, null, `${credits} mentions GPL code being reused: LordOS never takes GPL code into a theme it distributes`);
    }
  } else add('warning', 'provenance.file', null, null, 'add PROVENANCE.md, even if it only says the theme is original work (the issue\'s provenance section is made from it)');
}

// The file that credits what a theme comes from: PROVENANCE.md (LordOS-themes' name), else the kit's older
// THIRD_PARTY.md, NOTICE or CREDITS.
export function creditsFile(files) {
  for (const re of [/^PROVENANCE(\.md|\.txt)?$/, /^THIRD_PARTY(\.md|\.txt)?$/, /^(NOTICE|CREDITS)(\.md|\.txt)?$/]) {
    const f = files.find((x) => re.test(x));
    if (f) return f;
  }
  return null;
}

function checkLocales(abs, id, files, add) {
  const ns = themeNamespace(id);
  const out = { ns, en: null, langs: [] };
  const locs = files.filter((f) => f.startsWith('locales/'));
  for (const f of locs) {
    const m = /^locales\/([A-Za-z-]+)\.json$/.exec(f);
    if (!m || !LANGUAGES.includes(m[1])) { add('error', 'i18n.file', f, null, `locales/ holds <language>.json for LordOS's 35 languages (${LANGUAGES.join(', ')})`); continue; }
    let c;
    try { c = readJson(path.join(abs, f)); } catch (e) { add('error', 'i18n.json', f, null, `not valid JSON: ${e.message}`); continue; }
    if (!c || typeof c !== 'object' || Array.isArray(c) || Object.values(c).some((v) => typeof v !== 'string')) { add('error', 'i18n.flat', f, null, 'a flat object of "key": "text"'); continue; }
    for (const [k, v] of Object.entries(c)) {
      if (!/^[A-Za-z0-9_.-]{1,96}$/.test(k)) add('error', 'i18n.key', f, null, `key "${k}": letters, digits, ".", "-", "_"`);
      if (/[‪-‮⁦-⁩]/.test(v)) add('error', 'i18n.bidi', f, null, `"${k}": bidi override characters are not allowed`);
    }
    out.langs.push(m[1]);
    out[m[1]] = c;
  }
  if (!locs.length) { add('error', 'i18n.none', 'locales/', null, `no locales/: a theme keeps its texts in locales/<language>.json (en, es and pt at least), namespace "${ns}", and reads them with t('${ns}.…')`); return out; }
  if (!out.en) { add('error', 'i18n.en', 'locales/en.json', null, 'English (locales/en.json) is required: it is the fallback for every language'); return out; }
  for (const l of CORE_LANGUAGES) if (!out.langs.includes(l)) add('error', 'i18n.core', `locales/${l}.json`, null, `${l} is required (LordOS lists English, Spanish and Portuguese first; the project's rule is en, es and pt together)`);
  const enKeys = Object.keys(out.en);
  for (const l of out.langs.filter((x) => x !== 'en')) {
    const c = out[l];
    const missing = enKeys.filter((k) => !(k in c));
    const extra = Object.keys(c).filter((k) => !(k in out.en));
    if (missing.length) add('error', 'i18n.missing', `locales/${l}.json`, null, `${missing.length} key(s) missing: ${missing.slice(0, 6).join(', ')}${missing.length > 6 ? '…' : ''}`);
    if (extra.length) add('warning', 'i18n.extra', `locales/${l}.json`, null, `${extra.length} key(s) not in English: ${extra.slice(0, 6).join(', ')}`);
    for (const k of enKeys) {
      if (!(k in c)) continue;
      const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
      if (ph(c[k]) !== ph(out.en[k])) add('error', 'i18n.placeholder', `locales/${l}.json`, null, `"${k}": placeholders differ from English (${ph(out.en[k]) || 'none'})`);
    }
  }
  const have = out.langs.length;
  if (have < LANGUAGES.length) {
    const todo = LANGUAGES.filter((l) => !out.langs.includes(l));
    add('warning', 'i18n.coverage', null, null, `${have} of ${LordosLangCount()} languages; LordOS ships every language complete. Still to translate: ${todo.join(', ')}`);
  }
  return out;
}
const LordosLangCount = () => LANGUAGES.length;

function checkCode(abs, rel, files, add, keys, seen, ctx) {
  const text = fs.readFileSync(path.join(abs, rel), 'utf8');
  const r = scan(text);
  const m = r.masked;
  const lineOf = (pos) => { let l = 1; for (let k = 0; k < pos; k++) if (text.charCodeAt(k) === 10) l++; return l; };
  const err = (rule, line, msg) => add('error', rule, rel, line, msg);
  const warn = (rule, line, msg) => add('warning', rule, rel, line, msg);
  for (const e of r.errors) err('code.syntax', e.line, e.message);

  // obfuscation and minified code
  text.split('\n').forEach((ln, i) => { if (ln.length > LIMITS.line) err('code.minified', i + 1, `a ${ln.length}-character line: ship readable source, not minified or generated code`); });
  for (const s of r.strings) if (s.raw.length > LIMITS.stringLiteral) err('code.blob', s.line, `a ${s.raw.length}-character string literal: data belongs in a .json or an image, not hidden in code`);
  const escapes = (text.match(/\\x[0-9a-fA-F]{2}|\\u[0-9a-fA-F]{4}/g) || []).length;
  if (escapes > 40) warn('code.escapes', null, `${escapes} \\x/\\u escapes: write the characters themselves`);
  for (const mm of m.matchAll(/\b_0x[0-9a-f]{3,}\b/g)) { err('code.obfuscated', lineOf(mm.index), 'obfuscated identifiers (_0x…)'); break; }

  // imports
  const imports = [];
  for (const mm of m.matchAll(/\bimport\s*(?:[\w$*{}\s,]+?\s*from\s*)?(['"])/g)) imports.push({ pos: mm.index + mm[0].length - 1 });
  for (const mm of m.matchAll(/\bexport\s*(?:\*|\{[^}]*\})\s*(?:as\s+[\w$]+\s*)?from\s*(['"])/g)) imports.push({ pos: mm.index + mm[0].length - 1 });
  const strAt = new Map(r.strings.map((s) => [s.pos, s]));
  for (const im of imports) {
    const s = strAt.get(im.pos);
    if (!s) continue;
    s.isImport = true;
    const spec = s.value;
    if (spec.startsWith('./') || spec.startsWith('../')) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
      if (target.startsWith('../') || target === '..') { err('imports.outside', s.line, `"${spec}" points outside the theme folder`); continue; }
      // lord-themec's code.path rule: on LordOS 0.8.9.6.2 any string starting with "../" is refused, import
      // specifiers too, even one that stays inside the theme (its resolver would accept it). LordOS may relax it to
      // parent imports that stay inside; scripts/gen-api.mjs records what each release's compiler does
      // (themec.parentImports), so this follows lord-themec, not the other way round.
      if (spec.startsWith('../') && !ctx.api.entry.themec?.parentImports) {
        const later = ctx.api.newer.find(([, e]) => e.themec?.parentImports);
        err('code.path', s.line, later
          ? `"${spec}": lord-themec accepts a "../" import only from LordOS ${later[0]} on; this theme says it runs on ${ctx.api.release} (raise "minLordOS", or import from this folder or below)`
          : `"${spec}": lord-themec (LordOS ${ctx.api.release}) refuses every string starting with "../", imports too: import from this folder or below (keep shared files such as tokens.js next to index.jsx and import them from there, or pass what a component needs as props)`);
        continue;
      }
      const cands = [target, `${target}.js`, `${target}.jsx`, `${target}/index.js`, `${target}/index.jsx`];
      if (!cands.some((c) => files.includes(c))) err('imports.missing', s.line, `"${spec}" is not a file in the theme`);
      else if (/\.json$/.test(target)) warn('imports.json', s.line, `"${spec}": importing JSON bundles it into the theme; fine for data, never for code`);
    } else if (!ALLOWED_IMPORTS.has(spec)) {
      err('imports.package', s.line, `"${spec}": a theme imports only react, @lordos/sdk, @lordos/apps and its own files`);
    }
    if (API_KEY[spec]) checkNames(spec, m.slice(Math.max(0, Math.max(m.lastIndexOf('import', im.pos), m.lastIndexOf('export', im.pos))), im.pos), s.line, m, lineOf, rel, add, ctx);
    if (spec === '@lordos/sdk') {
      const stmt = m.slice(Math.max(0, m.lastIndexOf('import', im.pos)), im.pos);
      const alias = /\bt\s+as\s+([\w$]+)/.exec(stmt);
      tAliases(rel).add(alias ? alias[1] : (/[{,\s]t\s*[,}]/.test(stmt) ? 't' : null));
    }
  }
  for (const mm of m.matchAll(/\bimport\s*\(/g)) err('code.dynamicImport', lineOf(mm.index), 'dynamic import() is not allowed: import statically from your own files');
  for (const mm of m.matchAll(/\brequire\s*\(/g)) err('code.require', lineOf(mm.index), 'require() is not allowed: use import');

  // what a theme may not do
  // the same list as lord-themec's (tools/themec/themec.js checkCode), which refuses the whole theme on any of them
  const forbid = [
    [/\beval\b/g, 'code.eval', 'eval is not allowed'],
    [/\bnew\s+Function\b|(?<![\w$.])Function\b/g, 'code.function', 'Function builds code from text: not allowed'],
    [/\bglobalThis\b/g, 'code.globalThis', 'globalThis is off limits: use what @lordos/sdk exports'],
    [/(?<![\w$.])(self|global|window|frames|parent|top)\s*(\.|\[)/g, 'code.global', 'no window, self, global, frames, parent or top: there is no browser, and the shell\'s globals are not a theme\'s'],
    [/(?<![\w$])__[A-Za-z0-9_$]*/g, 'code.internal', 'names starting with "__" are LordOS\'s (its internals and the theme compiler\'s)'],
    [/\b__proto__\b|\bconstructor\b|\bprototype\s*\[|\bcaller\b|\bcallee\b/g, 'code.prototype', 'prototype tricks are not allowed (lord-themec refuses the word constructor, caller and callee: a class needs no constructor, use a function)'],
    [/\bReflect\b|\bObject\s*\.\s*(setPrototypeOf|defineProperty|defineProperties|getOwnPropertyDescriptors?|getPrototypeOf)\b|\bsetPrototypeOf\b/g, 'code.patch', 'reflection and patching objects are not allowed'],
    [/\b(fetch|XMLHttpRequest|WebSocket|EventSource|importScripts|Worker|SharedArrayBuffer|Atomics|WebAssembly)\b/g, 'code.network', 'a theme doesn\'t reach the network or run other code; the SDK\'s models bring what a desktop shows'],
    [/\bset(Timeout|Interval)\s*\(\s*['"`]/g, 'code.timerString', 'a timer with a string runs it as code: pass a function'],
    [/\bwith\s*\(/g, 'code.with', '"with" is not allowed'],
    [/\batob\s*\(|\bbtoa\s*\(|\bString\s*\.\s*fromCharCode\s*\(|\bString\s*\.\s*fromCodePoint\s*\(/g, 'code.decode', 'decoding hidden text (atob, String.fromCharCode) looks like obfuscation: write it plainly'],
    [/\bSymbol\s*\.\s*for\b/g, 'code.symbol', 'Symbol.for reaches values shared with LordOS\'s code'],
    [/\bnew\s+Proxy\b|\bProxy\s*\./g, 'code.proxy', 'Proxy objects are not allowed in a community theme'],
  ];
  for (const [re, rule, msg] of forbid) for (const mm of m.matchAll(re)) err(rule, lineOf(mm.index), msg);

  // lord.* used directly
  for (const mm of m.matchAll(/(?<![\w$.])lord\s*(?:\.\s*([A-Za-z_$][\w$]*)|\[)/g)) {
    const ns = mm[1];
    const line = lineOf(mm.index);
    if (!ns) { err('lord.dynamic', line, 'lord[…] with a computed name is not allowed'); continue; }
    if (LORD_UI.has(ns)) continue;
    if (LORD_FORBIDDEN[ns]) err('lord.forbidden', line, `lord.${ns}: ${LORD_FORBIDDEN[ns]} is out of a community theme's reach`);
    else err('lord.direct', line, `lord.${ns}: a community theme's lord has only ${[...LORD_UI].join(', ')}; use @lordos/sdk (screenDisplays, t, direction…)`);
  }
  for (const mm of m.matchAll(/(?<![\w$.]|typeof\s)lord(?!\s*[.[])\b/g)) { err('lord.alias', lineOf(mm.index), 'don\'t pass the lord object around: call what you need through @lordos/sdk'); break; }
  for (const mm of m.matchAll(/\bdismissNotification\s*\(/g)) warn('system.notifications', lineOf(mm.index), 'dismissNotification: only when the person dismisses one (a close button); a theme never hides system notifications by itself');

  // useShortcuts tables (docs/SHORTCUTS.md: { id, keys: [...], run, label, group })
  if (/\buseShortcuts\s*\(/.test(m) || /\bkeys\s*:\s*\[/.test(m)) {
    for (const mm of m.matchAll(/(?<![\w$.])combo\s*:/g)) {
      if (ctx.api.entry.facade?.shortcuts === 'keys') warn('shortcuts.combo', lineOf(mm.index), 'a shortcut entry takes keys: [\'Alt+F4\', …] (docs/SHORTCUTS.md); combo is read only as a single key');
      else err('shortcuts.combo', lineOf(mm.index), `a shortcut entry takes keys: ['Alt+F4', …] (docs/SHORTCUTS.md); on LordOS ${ctx.api.release} an entry with combo reaches the dispatcher without keys and stops every shortcut, LordOS's own too`);
    }
    for (const mm of m.matchAll(/\bkeys\s*:\s*\[/g)) {
      const open = mm.index + mm[0].length - 1;
      let depth = 0, close = m.length;
      for (let k = open; k < m.length; k++) { if (m[k] === '[') depth++; else if (m[k] === ']' && --depth === 0) { close = k; break; } }
      for (const st of r.strings) {
        if (st.pos < open || st.pos > close || st.dynamic || COMMUNITY_COMBO.test(st.value)) continue;
        warn('shortcuts.key', st.line, `'${st.value}': a community theme's shortcuts need ❖ (Meta), ⌃ (Ctrl) or ⌥ (Alt), or are Esc or F1–F24: LordOS drops this one`);
      }
    }
    if (/\buseShortcuts\s*\(/.test(m) && ctx.api.entry.facade?.shortcuts === 'combo' && !ctx.shortcutsNoted) {
      ctx.shortcutsNoted = true;
      add('info', 'shortcuts.release', rel, lineOf(m.search(/\buseShortcuts\s*\(/)), `on LordOS ${ctx.api.release} a community theme's useShortcuts table doesn't run yet (the facade drops keys entries: a LordOS bug, being fixed); keep every action reachable without a shortcut (onSuperTap works)`);
    }
  }

  // React Native's components and props
  // (a component of the theme's own with one of those names is fine: declared or imported from its own files)
  const own = (n) => new RegExp(`\\b(function|class|const|let|var)\\s+${n}\\b`).test(m) || imports.some((im) => {
    const st = strAt.get(im.pos);
    return st && st.value.startsWith('.') && new RegExp(`\\b${n}\\b`).test(m.slice(Math.max(0, m.lastIndexOf('import', im.pos)), im.pos));
  });
  for (const tg of r.tags) {
    const base = tg.name.split('.').pop();
    if (!Object.hasOwn(RN_COMPONENTS, base) || (tg.name === base && own(base))) continue;
    err('rn.component', tg.line, `<${tg.name}>: React Native's, not LordOS's; use ${RN_COMPONENTS[base]}`);
  }
  for (const a of r.attrs) {
    if (!Object.hasOwn(RN_PROPS, a.name) || !LORDOS_ELEMENTS.has(a.tag.split('.').pop())) continue;
    err('rn.prop', a.line, `<${a.tag} ${a.name}=…>: a React Native prop LordOS's ${a.tag} doesn't have (it does nothing); use ${RN_PROPS[a.name]}`);
  }
  for (const mm of m.matchAll(/\bStyleSheet\s*\.\s*create\s*\(/g)) err('rn.component', lineOf(mm.index), "StyleSheet.create is React Native's: write plain style objects");
  for (const mm of m.matchAll(/\b(resizeMode|placeholderTextColor)\s*:/g)) warn('rn.style', lineOf(mm.index), `${mm[1]}: React Native's, LordOS ignores it (${RN_PROPS[mm[1]]})`);

  // strings: URLs, outside paths
  const tset = tAliases(rel);
  for (const s of r.strings) {
    if (s.isImport) continue;
    if (/^[a-z][a-z0-9+.-]{1,15}:\/\//i.test(s.value.trim())) err('code.url', s.line, `"${s.value.slice(0, 60)}": no remote URLs in a theme (links to your project go in README.md or PROVENANCE.md)`);
    else if (/^data:/i.test(s.value)) warn('code.dataUri', s.line, 'a data: URI: put the image in assets/');
    if (s.attr === 'src' || /^(\.\.\/|\/)/.test(s.value)) {
      if (/(^|\/)\.\.(\/|$)/.test(s.value) || (s.attr === 'src' && s.value.startsWith('/'))) err('code.path', s.line, `"${s.value}": images come from assets/ (or LordOS's "asset:" pictures), never outside the theme`);
    }
    checkAssetRef(s, files, ctx, (rule, msg) => err(rule, s.line, msg));
    // visible text (a template's words outside its ${…} parts)
    const words = s.dynamic ? s.value.replace(/\$\{…\}/g, ' ') : s.value;
    if (!WORDS.test(words) || /^[a-z][\w-]*(\.[\w-]+)+$/.test(s.value)) continue;
    if (s.dynamic && !s.inJsx) continue;
    if (/^(\.\/|asset:)?[\w.-]+(\/[\w.-]+)+$/.test(s.value) || ASSET_EXT.test(s.value)) continue;      // a file name
    if (/^[A-Z0-9]{2,5}$/.test(s.value) || SHORTCUT.test(s.value)) continue;     // CPU, GPU, Alt+F4, ❖⌥Esc: not words to translate
    const before = m.slice(Math.max(0, s.pos - 40), s.pos);
    const inT = [...tset].filter(Boolean).some((a) => new RegExp(`(?<![\\w$.])${a.replace('$', '\\$')}\\s*\\(\\s*$`).test(before));
    if (inT) continue;
    if (s.kind === 'jsxattr' && VISIBLE_PROPS.test(s.attr)) { err('i18n.literal', s.line, `${s.attr}="${s.value.slice(0, 40)}": visible text goes through t('…')`); continue; }
    // a string that is the value shown, inside {…} between JSX tags or of a visible prop (title={'Close'},
    // {open ? 'Close' : 'Open'}, {name || 'Untitled'}, {'Hi ' + name}): not a key compared or passed to a function
    if ((s.inJsx || (s.attr && VISIBLE_PROPS.test(s.attr))) && shownValue(m, s) && looksVisible(words)) {
      err('i18n.literal', s.line, `${s.attr ? `${s.attr}={…}` : '{…}'}: '${s.value.slice(0, 40)}' is visible text: use t('…')`);
      continue;
    }
    else if (s.kind !== 'jsxattr' && /(?:^|[{,\s])(label|title|placeholder|hint|tooltip|message|caption|description|subtitle)\s*:\s*$/.test(before)) {
      warn('i18n.literal', s.line, `${/(\w+)\s*:\s*$/.exec(before)[1]}: '${s.value.slice(0, 40)}' looks like visible text: use t('…')`);
    }
  }
  for (const x of r.jsxText) if (WORDS.test(x.value)) err('i18n.literal', x.line, `"${x.value.slice(0, 50)}": visible text goes through t('…')`);
  checkDictionaries(r, m, lineOf, (line, msg) => err('i18n.dictionary', line, msg));

  // keys of this theme's own namespace written as plain strings (shortcut labels, tables): checked like t() keys
  const ownNs = `${themeNamespace(ctx.id)}.`;
  for (const s of r.strings) if (!s.dynamic && s.value.startsWith(ownNs) && /^[\w.-]+$/.test(s.value)) keys.push({ key: s.value, file: rel, line: s.line });

  // the t() keys this file uses
  for (const a of [...tset].filter(Boolean)) {
    for (const mm of m.matchAll(new RegExp(`(?<![\\w$.])${a.replace('$', '\\$')}\\s*\\(\\s*(['"\`])`, 'g'))) {
      const s = strAt.get(mm.index + mm[0].length - 1);
      if (s && !s.dynamic) keys.push({ key: s.value, file: rel, line: s.line });
    }
  }

  // right to left
  for (const s of r.strings) if (/^(left|right)$/.test(s.value) && /textAlign\s*:\s*$/.test(m.slice(Math.max(0, s.pos - 24), s.pos))) warn('rtl.textAlign', s.line, `textAlign: '${s.value}' doesn't mirror: use 'start' or 'end'`);
  for (const mm of m.matchAll(/\b(margin|padding)(Left|Right)\s*:/g)) warn('rtl.edges', lineOf(mm.index), `${mm[1]}${mm[2]} doesn't mirror: use ${mm[1]}Start/${mm[1]}End (or ${mm[1]}InlineStart/End) unless the side is physical`);
  for (const mm of m.matchAll(/\bborder(Left|Right)(Width|Color)?\s*:/g)) warn('rtl.edges', lineOf(mm.index), `border${mm[1]}${mm[2] || ''} doesn't mirror: use borderStart/borderEnd unless the side is physical`);

  for (const k of Object.keys(seen)) if (new RegExp(`\\b${k}\\b`).test(m)) seen[k] = true;
}

// The names an import statement takes from react, @lordos/sdk or @lordos/apps, against what LordOS gives a community
// theme (scripts/lib/lordos-api.json). `import * as X` is followed to its X.name uses.
function checkNames(spec, stmt, line, masked, lineOf, rel, add, ctx) {
  const key = API_KEY[spec];
  const { api } = ctx;
  const names = [];
  const braces = /\{([^}]*)\}/.exec(stmt);
  if (braces) for (const part of braces[1].split(',')) { const n = part.trim().split(/\s+as\s+/)[0].trim(); if (/^[\w$]+$/.test(n)) names.push({ n, line }); }
  const ns = /\*\s*as\s+([\w$]+)/.exec(stmt);
  if (ns) for (const mm of masked.matchAll(new RegExp(`(?<![\\w$.])${ns[1].replace('$', '\\$')}\\s*\\.\\s*([A-Za-z_$][\\w$]*)`, 'g'))) names.push({ n: mm[1], line: lineOf(mm.index) });
  for (const { n, line: ln } of names) {
    if (key === 'sdk') ctx.used.add(n);
    if (api.entry[key].includes(n)) continue;
    const later = api.newer.find(([, e]) => e[key].includes(n));
    const dev = api.checkout && api.checkout[key].includes(n);
    if (later) { add('error', 'imports.name', rel, ln, `${n} from ${spec}: only from LordOS ${later[0]} on; this theme says it runs on ${api.release} (raise "minLordOS")`); continue; }
    if (dev) { add('warning', 'imports.name', rel, ln, `${n} from ${spec}: only in your LordOS checkout (a development tree), not in LordOS ${api.release}: a released LordOS gives undefined`); continue; }
    const rn = Object.hasOwn(RN_COMPONENTS, n) ? ` (React Native's: use ${RN_COMPONENTS[n]})` : '';
    add('error', 'imports.name', rel, ln, `${n} from ${spec}: LordOS ${api.release} doesn't give a community theme this name${rn}; it is undefined in the theme's realm and the theme crashes (the allowlist: sdk/themeapi.js; the kit's copy: scripts/lib/lordos-api.json)`);
  }
}

// A model read without its capability gives a neutral value (no battery, no players): say so.
function checkCapabilities(meta, ctx, add) {
  const declared = new Set(meta && Array.isArray(meta.capabilities) ? meta.capabilities : []);
  const cap = ctx.api.entry.capability || {};
  const missing = new Map();
  for (const n of ctx.used) if (cap[n] && !declared.has(cap[n])) missing.set(cap[n], [...(missing.get(cap[n]) || []), n]);
  for (const [c, ns] of missing) add('warning', 'manifest.capabilities', 'theme.json', null, `the code uses ${ns.join(', ')} but "capabilities" doesn't list "${c}": without it LordOS gives a neutral value (nothing to show)`);
}

// ---- files a theme names ----
const ASSET_EXT = /\.(png|jpe?g|gif|webp|bmp|svg|ttf|otf|woff2?|ico)$/i;
const FONT_EXT = /\.(ttf|otf|woff2?)$/i;
// A string that names a file of the theme ("assets/bg.png", "./assets/x.jpg", `assets/icons/${id}.png`) or of LordOS
// ("asset:wallpapers/…", checked with a checkout): it must be there, and be something LordOS loads from a theme.
function checkAssetRef(s, files, ctx, fail) {
  const v = s.value.trim();
  if (/^asset:/.test(v)) {
    if (ctx.src && !s.dynamic && !fs.existsSync(path.join(ctx.src, 'assets', v.slice(6)))) fail('assets.missing', `"${v}": LordOS's assets/ has no ${v.slice(6)}`);
    return;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(v) || v.startsWith('/') || /(^|\/)\.\.(\/|$)/.test(v)) return;     // URLs and outside paths: code.url, code.path
  const rel = v.replace(/^\.\//, '');
  if (!(rel.startsWith('assets/') || ASSET_EXT.test(rel.replace(/\$\{…\}$/, ''))) || /\s/.test(rel) || !/^[\w.${}…/-]+$/.test(rel)) return;
  if (!rel.includes('/') && !ASSET_EXT.test(rel)) return;
  if (/^\.[a-z0-9]+$/i.test(rel)) return;                                   // name + '.png'
  if (rel.endsWith('/')) {                                                   // 'assets/icons/' + name + '.png'
    if (!s.dynamic && !files.some((f) => f.startsWith(rel))) fail('assets.missing', `"${v}": the theme has no ${rel} folder`);
    return;
  }
  if (FONT_EXT.test(rel)) { fail('assets.type', `"${v}": a theme can't bring font files (LordOS loads none from a theme): name an installed family with fontFamily, or registerStylePack({ fonts })`); return; }
  if (/\.svg$/i.test(rel)) { fail('assets.type', `"${v}": LordOS draws PNG and JPEG from a theme, not SVG`); return; }
  if (s.dynamic) {
    const re = new RegExp(`^${rel.split('${…}').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+')}$`);
    if (rel.startsWith('assets/') && !files.some((f) => re.test(f))) fail('assets.missing', `\`${v}\`: no file in the theme matches it`);
    return;
  }
  if (!files.includes(rel)) { fail('assets.missing', `"${v}" is not a file in the theme (images go in assets/)`); return; }
  if (!rel.startsWith('assets/') && /\.(png|jpe?g)$/i.test(rel)) fail('assets.outside', `"${v}": only images in assets/ are installed; move it there`);
}

// theme.json's file names (a wallpaper, an icon, a font): the same rule as in code
function checkManifestFiles(meta, files, add) {
  if (!meta || typeof meta !== 'object') return;
  const walkJson = (v, at) => {
    if (typeof v === 'string') checkAssetRef({ value: v }, files, {}, (rule, msg) => add('error', rule, 'theme.json', null, `${at}: ${msg}`));
    else if (Array.isArray(v)) v.forEach((x, i) => walkJson(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walkJson(x, at ? `${at}.${k}` : k);
  };
  walkJson(meta, '');
}

// Texts kept in code instead of locales/: an object keyed by languages ({ en: {…}, es: {…} } or { en: 'Close', es:
// 'Cerrar' }), or a table of texts (const TEXTS = { close: 'Close window', … }). LordOS reads a theme's texts only from
// locales/<language>.json (lord.locale.catalog, namespace theme-<id>), so these never follow the person's language
// and no translator sees them.
const LANG_KEY = new RegExp(`(?:^|[{,\\s])(['"]?)(${LANGUAGES.map((l) => l.replace('-', '\\-')).join('|')})\\1\\s*:\\s*[{'"\`]`, 'g');
const TABLE_NAME = /\b(?:const|let|var)\s+([\w$]*(?:text|string|label|message|i18n|l10n|translation|copy|locale|caption|word)s?[\w$]*)\s*=\s*(?:Object\.freeze\(\s*)?\{/gi;
function checkDictionaries(r, m, lineOf, fail) {
  // language keys: quoted keys are blanked in `masked`, so look at the source's strings too
  const langs = new Map();
  for (const mm of m.matchAll(LANG_KEY)) if (!mm[1]) langs.set(mm[2], langs.get(mm[2]) ?? mm.index);
  for (const st of r.strings) if (LANGUAGES.includes(st.value) && /^\s*:\s*[{'"`]/.test(m.slice(st.end, st.end + 8))) langs.set(st.value, langs.get(st.value) ?? st.pos);
  if (langs.size >= 2) {
    const first = Math.min(...langs.values());
    fail(lineOf(first), `texts by language in code (${[...langs.keys()].slice(0, 6).join(', ')}): keep them in locales/<language>.json under the theme's namespace and read them with t('…')`);
  }
  for (const mm of m.matchAll(TABLE_NAME)) {
    const open = mm.index + mm[0].length - 1;
    let depth = 0, close = m.length;
    for (let k = open; k < m.length; k++) { if (m[k] === '{') depth++; else if (m[k] === '}' && --depth === 0) { close = k; break; } }
    const texts = r.strings.filter((st) => st.pos > open && st.pos < close && !st.dynamic && WORDS.test(st.value) && looksVisibleText(st.value) && /:\s*$/.test(m.slice(Math.max(open, st.pos - 30), st.pos)));
    if (texts.length >= 2) fail(lineOf(mm.index), `${mm[1]} holds ${texts.length} texts ('${texts[0].value.slice(0, 30)}'…): keep them in locales/<language>.json and read them with t('…')`);
  }
}

// Is the string at s the value an expression gives (what JSX shows), rather than a key, an argument or a comparison?
function shownValue(m, s) {
  const before = m.slice(Math.max(0, s.pos - 60), s.pos).replace(/\s+$/, '');
  const after = m.slice(s.end, s.end + 20).replace(/^\s+/, '');
  if (/[{,]\s*[\w$]+\s*:$/.test(before)) return false;                          // an object's value: { mode: 'dark' }
  const okBefore = /(\{|\?|:|&&|\|\||\?\?|\+|=>|\breturn)$/.test(before) || (/\($/.test(before) && !/[\w$\])]\s*\($/.test(before));
  const okAfter = /^(\}|:|\)|\?|&&|\|\||\?\?|\+|,|;|$)/.test(after) && !/^(===?|!==?)/.test(after);
  return okBefore && okAfter;
}
// Words a person reads: a space, a capital letter or a letter beyond ASCII ('Close', 'no items', 'Ãbrir'); a lower-case
// identifier ('dark', 'files') is more likely a value of the code.
const looksVisible = (v) => v.trim() !== 'LordOS' && looksVisibleText(v);
const looksVisibleText = (v) => /\s\p{L}|\p{L}\s/u.test(v.trim()) || /\p{Lu}/u.test(v) || /[^\x00-\x7f]/.test(v.replace(/[…·•—–]/g, ''));

const aliasMap = new Map();
function tAliases(rel) { if (!aliasMap.has(rel)) aliasMap.set(rel, new Set()); return aliasMap.get(rel); }

function checkKeys(keys, id, catalogs, src, add, meta) {
  const ns = themeNamespace(id);
  const english = new Map();
  const unchecked = new Set();
  for (const k of keys) {
    const dot = k.key.indexOf('.');
    if (dot < 0) { add('error', 'i18n.key', k.file, k.line, `t('${k.key}'): a key is "<namespace>.<key>"`); continue; }
    const kns = k.key.slice(0, dot), rest = k.key.slice(dot + 1);
    if (kns === ns) {
      if (!catalogs.en) add('error', 'i18n.unknown', k.file, k.line, `t('${k.key}'): no locales/en.json to hold it`);
      else if (!(rest in catalogs.en)) add('error', 'i18n.unknown', k.file, k.line, `t('${k.key}'): "${rest}" is not in locales/en.json`);
      continue;
    }
    if (kns.startsWith('theme-')) { add('error', 'i18n.namespace', k.file, k.line, `t('${k.key}'): this theme's own namespace is "${ns}"`); continue; }
    if (!src) { unchecked.add(kns); continue; }
    if (!english.has(kns)) {
      const f = path.join(src, 'assets', 'locales', 'en', `${kns}.json`);
      english.set(kns, fs.existsSync(f) ? readJson(f) : null);
    }
    const cat = english.get(kns);
    if (!cat) add('error', 'i18n.namespace', k.file, k.line, `t('${k.key}'): LordOS has no "${kns}" catalog`);
    else if (!(rest in cat)) add('error', 'i18n.unknown', k.file, k.line, `t('${k.key}'): not in LordOS's ${kns} catalog (reuse an existing key or add it to locales/ under "${ns}")`);
  }
  if (unchecked.size) add('info', 'i18n.unchecked', null, null, `keys of LordOS's own catalogs (${[...unchecked].join(', ')}) were not checked: pass --lordos <checkout> or set LORDOS_SRC`);
  // keys in locales/en.json nobody uses
  if (catalogs.en) {
    const used = new Set(keys.filter((k) => k.key.startsWith(`${ns}.`)).map((k) => k.key.slice(ns.length + 1)));
    // theme.name and theme.description are for Settings (kit proposal theme-namespace-labels), not for code, and so are
    // the labels, hints and choices of theme.json's options
    for (const k of ['theme.name', 'theme.description', ...manifestKeys(meta, ns)]) used.add(k);
    const unused = Object.keys(catalogs.en).filter((k) => !used.has(k));
    const shown = unused.slice(0, 10);
    if (unused.length) add('info', 'i18n.unused', 'locales/en.json', null, `${unused.length} key(s) not used by the code (t('${ns}.…')) or theme.json (fine if built dynamically): ${shown.join(', ')}${unused.length > shown.length ? ` and ${unused.length - shown.length} more` : ''}`);
  }
}

// the keys of the theme's own namespace theme.json's options use (without "theme-<id>.")
function manifestKeys(meta, ns) {
  const out = [];
  if (!meta || !Array.isArray(meta.options)) return out;
  const own = (k) => { if (typeof k === 'string' && k.startsWith(`${ns}.`)) out.push(k.slice(ns.length + 1)); };
  for (const o of meta.options) {
    if (!o || typeof o !== 'object') continue;
    own(o.label); own(o.hint);
    if (Array.isArray(o.choices)) for (const c of o.choices) if (Array.isArray(c)) own(c[1]);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------

export function formatReport(r, { color = false } = {}) {
  const c = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
  const tag = { error: c('31;1', 'error  '), warning: c('33', 'warning'), info: c('2', 'info   ') };
  const lines = [`lordos-theme-kit ${r.kit} check: ${r.theme} (rules of LordOS ${r.lordos})`, `  ${r.dir}`, ''];
  for (const f of r.findings) lines.push(`${tag[f.level]} ${f.file ? `${f.file}${f.line ? `:${f.line}` : ''}: ` : ''}${f.message}  [${f.rule}]`);
  if (r.findings.length) lines.push('');
  lines.push(r.errors ? c('31;1', `${r.errors} error(s), ${r.warnings} warning(s): not ready to share`)
    : c('32;1', `no errors, ${r.warnings} warning(s)${r.warnings ? '' : ': ready to share'}`));
  return lines.join('\n');
}

async function main(argv) {
  const args = argv.slice(2);
  const dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--lordos');
  if (!dir || args.includes('--help')) {
    console.error('usage: node scripts/check.mjs <theme folder | theme .zip> [--json] [--strict] [--lordos <LordOS checkout>]');
    return 2;
  }
  const r = /\.zip$/i.test(dir) && fs.existsSync(dir) && fs.statSync(dir).isFile() ? checkArchive(dir, { args }) : checkTheme(dir, { args });
  if (args.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else console.log(formatReport(r, { color: process.stdout.isTTY }));
  return r.errors || (args.includes('--strict') && r.warnings) ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main(process.argv).then((code) => process.exit(code));
