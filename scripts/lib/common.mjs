// common.mjs — what every lordos-theme-kit script shares: the LordOS version the kit matches, the 35 interface
// languages, the theme id rules and a safe walk of a theme folder. Node 18+, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KIT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// The LordOS release the kit's rules and doc snapshots were taken from (docs/THEMES-GUIDE.md and sdk/ of that tree).
export const LORDOS_VERSION = '0.8.9.6.2';
export const KIT_VERSION = JSON.parse(fs.readFileSync(path.join(KIT_ROOT, '.claude-plugin', 'plugin.json'), 'utf8')).version;

// assets/locales/ of LordOS 0.8.9.6.2: every one is complete for the official desktop (business rule, 2026-11-12).
export const LANGUAGES = ['ar', 'az', 'bg', 'bn', 'ca', 'de', 'el', 'en', 'es', 'fa', 'fi', 'fil', 'fr', 'hi', 'hu', 'id', 'it', 'ja', 'ko',
  'lt', 'ms', 'nl', 'pl', 'pt', 'ro', 'ru', 'sv', 'sw', 'th', 'tr', 'uk', 'ur', 'vi', 'zh-Hans', 'zh-Hant'];
export const CORE_LANGUAGES = ['en', 'es', 'pt'];

// A theme's id is its folder name (valid_id in server/src/ui/js_sys.c: letters, digits, - and _, at most 64). The kit
// keeps it to 26 so the theme's own translation namespace, "theme-<id>", fits lord.locale.catalog's 32 characters.
export const THEME_ID = /^[A-Za-z0-9_-]{1,26}$/;
export const themeNamespace = (id) => `theme-${id}`;

// The theme's id: theme.json's "id" (the kit writes it; LordOS itself takes the id from the .zip's one folder, which
// package.mjs names after it), else the id of the MANIFEST.json a package carries (an unpacked .zip), else the folder's
// name. → { id, from: 'theme.json' | 'MANIFEST.json' | 'folder' }
export function themeIdOf(dir) {
  const abs = path.resolve(dir);
  for (const [file, from] of [['theme.json', 'theme.json'], ['MANIFEST.json', 'MANIFEST.json']]) {
    try {
      const j = readJson(path.join(abs, file));
      if (j && typeof j === 'object' && typeof j.id === 'string' && j.id) return { id: j.id, from };
    } catch { /* missing or not JSON: the check says so */ }
  }
  return { id: path.basename(abs), from: 'folder' };
}

// Generated or local files a theme folder may hold that are never checked or packaged.
export const IGNORED = new Set(['theme.bundle.js', 'theme.bundle.js.map', 'node_modules', '.git', 'dist']);

// Every entry under dir (lstat: links are reported, never followed). → [{ rel, abs, kind: 'file'|'dir'|'link'|'other', size }]
export function walk(dir) {
  const out = [];
  const rec = (rel) => {
    const abs = path.join(dir, rel);
    for (const name of fs.readdirSync(abs).sort()) {
      const r = rel ? `${rel}/${name}` : name;
      const st = fs.lstatSync(path.join(dir, r));
      const kind = st.isSymbolicLink() ? 'link' : st.isDirectory() ? 'dir' : st.isFile() ? 'file' : 'other';
      if (IGNORED.has(name) && !rel) { out.push({ rel: r, abs: path.join(dir, r), kind, size: st.size, ignored: true }); continue; }
      out.push({ rel: r, abs: path.join(dir, r), kind, size: st.size });
      if (kind === 'dir') rec(r);
    }
  };
  rec('');
  return out;
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// "Aurora Glass" → "aurora-glass"
export function slug(name) {
  return String(name).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 26).replace(/-+$/, '');
}

// The LordOS checkout: --lordos <dir>, else $LORDOS_SRC. Returns null when neither is set; throws when it isn't one.
export function lordosSource(args) {
  const i = args.indexOf('--lordos');
  const dir = i >= 0 ? args[i + 1] : process.env.LORDOS_SRC;
  if (!dir) return null;
  const abs = path.resolve(dir);
  if (!fs.existsSync(path.join(abs, 'tools', 'build-theme.mjs')) || !fs.existsSync(path.join(abs, 'sdk', 'index.js'))) {
    throw new Error(`${abs} is not a LordOS checkout (no tools/build-theme.mjs or sdk/index.js)`);
  }
  return abs;
}

export function lordosVersionOf(src) {
  try { return readJson(path.join(src, 'package.json')).version; } catch { return null; }
}

// Dotted versions: compare('0.8.9.6.2', '0.8.9.6.1+ws155') > 0. Suffixes after - or + are ignored.
export function compareVersions(a, b) {
  const p = (v) => String(v).split(/[-+~]/)[0].split('.').map((x) => parseInt(x, 10) || 0);
  const x = p(a), y = p(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
}

export function flagValue(args, name, def = null) {
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
}

// Positional arguments: everything that is not a --flag or a flag's value.
export function positional(args, valued = []) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) { if (valued.includes(args[i])) i++; continue; }
    out.push(args[i]);
  }
  return out;
}
