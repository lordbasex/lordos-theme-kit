#!/usr/bin/env node
// gen-api.mjs — what a community theme's imports get on a LordOS release, taken from a LordOS checkout and kept in
// scripts/lib/lordos-api.json, so check.mjs can refuse a name LordOS doesn't give (a theme importing Pressable or
// useSystemClock passed the check and then crashed: the import is undefined in the theme's realm).
//
//   node scripts/gen-api.mjs --lordos <LordOS checkout> [--release <version>] [--print]
//
// Read from the checkout (never written):
//   sdk/themeapi.js        the facade: COMPONENTS, FUNCTIONS, CAPABILITY, every `sdk.<name> =` of makeThemeSdk, and the
//                          keys of themeReact (what `react` gives)
//   sdk/index.js           what the SDK exports: a facade name the SDK doesn't export is dropped at run time
//                          (makeThemeSdk's `if (SDK[n] !== undefined)`), so it isn't listed either
//   tools/themec/themec.js the compiler lord-themec runs: whether it accepts a `../` import that stays inside the theme
//                          (run on a two-file theme here, so the kit mirrors what it does, not what it says)
// --release names the entry (default: the checkout's package.json version). An entry is replaced, others are kept;
// check.mjs uses the newest entry not newer than a theme's minLordOS.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { KIT_ROOT, lordosSource, lordosVersionOf, compareVersions, flagValue } from './lib/common.mjs';

export const API_FILE = path.join(KIT_ROOT, 'scripts', 'lib', 'lordos-api.json');

const block = (src, re, what) => {
  const m = re.exec(src);
  if (!m) throw new Error(`sdk/themeapi.js: ${what} not found (has the facade changed shape? update scripts/gen-api.mjs)`);
  return m[1];
};
const quoted = (s) => [...s.matchAll(/'([A-Za-z_$][\w$]*)'/g)].map((m) => m[1]);

// The names sdk/index.js exports (export { a, b as c } [from …], export function/const/class x, export * as ns).
export function sdkExports(index) {
  const out = new Set();
  const code = index.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  let star = false;
  for (const m of code.matchAll(/\bexport\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const p = part.trim();
      if (!p) continue;
      const as = /\bas\s+([\w$]+)$/.exec(p);
      out.add(as ? as[1] : p.split(/\s+/)[0]);
    }
  }
  for (const m of code.matchAll(/\bexport\s+(?:async\s+)?function\s*\*?\s*([\w$]+)/g)) out.add(m[1]);
  for (const m of code.matchAll(/\bexport\s+class\s+([\w$]+)/g)) out.add(m[1]);
  for (const m of code.matchAll(/\bexport\s+(?:const|let|var)\s+([\w$]+)/g)) out.add(m[1]);
  for (const m of code.matchAll(/\bexport\s*\*\s*as\s+([\w$]+)/g)) out.add(m[1]);
  if (/\bexport\s*\*\s*from\b/.test(code)) star = true;
  return { names: out, star };
}

// What makeThemeSdk gives (sdk/themeapi.js), checked against what the SDK exports.
export function facadeNames(themeapi, index) {
  const { names: exported, star } = sdkExports(index);
  const has = (n) => star || exported.has(n);
  const sdk = new Set();
  const components = quoted(block(themeapi, /const COMPONENTS = \[([\s\S]*?)\];/, 'COMPONENTS'));
  const functions = quoted(block(themeapi, /const FUNCTIONS = \[([\s\S]*?)\];/, 'FUNCTIONS'));
  for (const n of [...components, ...functions]) if (has(n)) sdk.add(n);
  const capability = {};
  const caps = block(themeapi, /const CAPABILITY = \{([\s\S]*?)\n\};/, 'CAPABILITY');
  for (const m of caps.matchAll(/([a-z]+)\s*:\s*\[([^\]]*)\]/g)) {
    for (const n of quoted(m[2])) if (has(n)) { sdk.add(n); capability[n] = m[1]; }
  }
  const make = block(themeapi, /export function makeThemeSdk\([^)]*\)\s*\{([\s\S]*?)\n\}\n/, 'makeThemeSdk');
  // for (const [n, …] of [['View', 'view'], …]) sdk[n] = …
  for (const m of make.matchAll(/for \(const \[n, \w+\] of \[((?:\[[^\]]*\],?\s*)+)\]\)\s*\{?[^\n]*sdk\[n\]\s*=/g)) {
    for (const x of m[1].matchAll(/\[\s*'([\w$]+)'/g)) sdk.add(x[1]);
  }
  // sdk.<name> = … (a value only there when the SDK has it: `SDK.<x> ? … : undefined`, deleted when undefined)
  for (const m of make.matchAll(/\bsdk\.([\w$]+)\s*=\s*([^;\n]*)/g)) {
    const cond = /^SDK\.([\w$]+)\s*\?/.exec(m[2].trim());
    if (cond && !has(cond[1])) continue;
    sdk.add(m[1]);
  }
  // what `react` gives: themeReact's keys
  const reactSrc = block(themeapi, /const themeReact = \(\) => Object\.freeze\(\{([\s\S]*?)\n\}\);/, 'themeReact');
  const react = new Set(['default']);
  let depth = 0, tok = '';
  for (let i = 0; i < reactSrc.length; i++) {
    const c = reactSrc[i];
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    if (depth === 0 && /[\w$]/.test(c)) tok += c;
    else {
      if (depth === 0 && c === ':' && tok) react.add(tok);
      if (!/\s/.test(c)) tok = '';
    }
  }
  // useShortcuts' table: does the facade take the documented { keys: [...] } entries (docs/SHORTCUTS.md)? early 0.8.9.6.2
  // builds took { combo } only and handed those to the dispatcher without keys; later ones sanitize each entry in
  // themeShortcut(), which reads keys (and a single combo)
  const sc = /function themeUseShortcuts\([^)]*\)\s*\{([\s\S]*?)\n\}/.exec(themeapi);
  const one = /function themeShortcut\([^)]*\)\s*\{([\s\S]*?)\n\}/.exec(themeapi);
  const body = sc ? sc[1] + (one && /\bthemeShortcut\b/.test(sc[1]) ? one[1] : '') : '';
  const shortcuts = !sc ? 'none' : /\be\.keys\b/.test(body) ? 'keys' : /\be\.combo\b/.test(body) ? 'combo' : 'unknown';
  return { sdk: [...sdk].sort(), react: [...react].sort(), capability, shortcuts };
}

// Does lord-themec build a theme whose components/x.jsx imports '../y.js'?
export function themecParentImports(themecSrc) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(themecSrc, ctx);
  const C = ctx.LordThemec;
  if (!C || typeof C.compile !== 'function') throw new Error('tools/themec/themec.js: no LordThemec.compile');
  const files = [
    { name: 'index.jsx', text: "import { startShell, View } from '@lordos/sdk';\nimport { A } from './parts/a.js';\nstartShell(<View>{A}</View>);\n" },
    { name: 'parts/a.js', text: "import { B } from '../b.js';\nexport const A = B;\n" },
    { name: 'b.js', text: 'export const B = null;\n' },
  ].map((f) => ({ ...f, size: Buffer.byteLength(f.text) }));
  const r = C.compile({ id: 'probe', files }, { checks: false });
  const rc = C.compile({ id: 'probe', files: [...files, { name: 'theme.json', text: '{}', size: 2 }] });
  const refusedByChecks = rc.report.findings.some((f) => f.file === 'parts/a.js' && f.level === 'error');
  return !!r.code && !refusedByChecks;
}

export function generate(src) {
  const read = (rel) => fs.readFileSync(path.join(src, rel), 'utf8');
  const themeapi = read('sdk/themeapi.js');
  const f = facadeNames(themeapi, read('sdk/index.js'));
  const themec = fs.existsSync(path.join(src, 'tools', 'themec', 'themec.js')) ? read('tools/themec/themec.js') : null;
  const git = spawnSync('git', ['-C', src, 'rev-parse', '--short=12', 'HEAD'], { encoding: 'utf8' });
  return {
    from: {
      lordos: lordosVersionOf(src),
      commit: git.status === 0 ? git.stdout.trim() : null,
      themeapiSha256: crypto.createHash('sha256').update(themeapi).digest('hex'),
    },
    sdk: f.sdk,
    react: f.react,
    apps: ['apps', 'default'],
    capability: f.capability,
    facade: { shortcuts: f.shortcuts },
    themec: { parentImports: themec ? themecParentImports(themec) : false },
  };
}

export function loadApi(file = API_FILE) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// The entry a theme that needs `min` is checked against: the newest release not newer than min (the oldest when min
// is older than every entry), and the releases after it (names a newer LordOS added).
export function apiFor(api, min) {
  const rel = Object.keys(api.releases).sort(compareVersions);
  let pick = rel[0];
  for (const r of rel) if (!min || compareVersions(r, min) <= 0) pick = r;
  if (!min) pick = rel[rel.length - 1];
  return { release: pick, entry: api.releases[pick], newer: rel.filter((r) => compareVersions(r, pick) > 0).map((r) => [r, api.releases[r]]) };
}

function main(argv) {
  const args = argv.slice(2);
  let src;
  try { src = lordosSource(args); } catch (e) { console.error(`gen-api: ${e.message}`); return 2; }
  if (!src) { console.error('usage: node scripts/gen-api.mjs --lordos <LordOS checkout> [--release <version>] [--print]'); return 2; }
  const entry = generate(src);
  const release = flagValue(args, '--release') || entry.from.lordos;
  if (!/^[0-9]{1,5}(\.[0-9]{1,5}){1,5}$/.test(release || '')) { console.error(`gen-api: "${release}" is not a LordOS version (pass --release)`); return 2; }
  if (args.includes('--print')) { console.log(JSON.stringify(entry, null, 2)); return 0; }
  const api = fs.existsSync(API_FILE) ? loadApi() : { format: 1, releases: {} };
  api.releases[release] = entry;
  api.releases = Object.fromEntries(Object.entries(api.releases).sort(([a], [b]) => compareVersions(a, b)));
  fs.writeFileSync(API_FILE, `${JSON.stringify(api, null, 2)}\n`);
  console.log(`${path.relative(process.cwd(), API_FILE)}: LordOS ${release} — ${entry.sdk.length} @lordos/sdk names, ${entry.react.length} react names, `
    + `parent imports ${entry.themec.parentImports ? 'accepted' : 'refused'} by lord-themec (from ${src}${entry.from.commit ? ` at ${entry.from.commit}` : ''})`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main(process.argv));
