#!/usr/bin/env node
// build.mjs — build a theme with LordOS's own build tool (tools/build-theme.mjs) in a LordOS checkout.
//
//   node scripts/build.mjs <theme folder> [--lordos <LordOS checkout>] [--force]
//
// LordOS's tool only builds folders under themes/ of the tree it lives in, so this copies the theme there:
//   <checkout>/themes/<id>/                         the source (generated and hidden files left out)
//   <checkout>/assets/locales/<lang>/theme-<id>.json  each locales/<lang>.json, where lord.locale.catalog finds it
// then runs `node tools/build-theme.mjs <id>`, which writes themes/<id>/theme.bundle.js and rewrites the (unsigned,
// development) code-manifest.json. Only a development build of lord-server runs the result (docs/THEMES-GUIDE.md,
// "Verified code"). The checkout is $LORDOS_SRC when --lordos isn't given.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { checkTheme, formatReport } from './check.mjs';
import { lordosSource, lordosVersionOf, compareVersions, LORDOS_VERSION, themeNamespace, safeThemeId, childPath, walk, positional } from './lib/common.mjs';

const MARK = '.lordos-theme-kit';     // in <checkout>/themes/<id>: this folder was put there by the kit

export function installIntoCheckout(themeDir, src, { force = false } = {}) {
  const abs = path.resolve(themeDir);
  const id = safeThemeId(abs);                      // theme.json's id is the author's data: never a path
  const themes = path.join(src, 'themes');
  if (fs.existsSync(themes) && fs.lstatSync(themes).isSymbolicLink()) throw new Error(`${themes} is a link: refusing to write through it`);
  const dest = childPath(themes, id);
  if (path.resolve(dest) === abs) return { id, dest, inPlace: true, locales: copyLocales(abs, src, id) };
  if (fs.existsSync(dest) && !fs.existsSync(path.join(dest, MARK)) && !force) {
    throw new Error(`${dest} exists and wasn't put there by lordos-theme-kit (an official theme?): rename your theme's folder, or --force`);
  }
  fs.rmSync(dest, { recursive: true, force: true });
  for (const e of walk(abs)) {
    if (e.ignored || e.rel.split('/').some((s) => s.startsWith('.')) || e.rel.startsWith('screenshots')) continue;
    if (e.kind === 'dir') fs.mkdirSync(path.join(dest, e.rel), { recursive: true });
    else if (e.kind === 'file') { fs.mkdirSync(path.dirname(path.join(dest, e.rel)), { recursive: true }); fs.copyFileSync(e.abs, path.join(dest, e.rel)); }
  }
  fs.writeFileSync(path.join(dest, MARK), `copied from ${abs} by lordos-theme-kit; safe to delete\n`);
  return { id, dest, inPlace: false, locales: copyLocales(abs, src, id) };
}

function copyLocales(abs, src, id) {
  const dir = path.join(abs, 'locales');
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const lang = f.slice(0, -5);
    if (!/^[A-Za-z]{2,3}(-[A-Za-z]{2,4})?$/.test(lang)) continue;
    const target = path.join(src, 'assets', 'locales', lang);
    if (!fs.existsSync(target) || fs.lstatSync(target).isSymbolicLink()) continue;      // not a language of this LordOS
    fs.copyFileSync(path.join(dir, f), path.join(target, `${themeNamespace(id)}.json`));
    out.push(lang);
  }
  return out;
}

function main(argv) {
  const args = argv.slice(2);
  const dir = positional(args, ['--lordos'])[0] || '.';
  let src;
  try { src = lordosSource(args); } catch (e) { console.error(`build: ${e.message}`); return 2; }
  if (!src) {
    console.error('build: no LordOS checkout. Pass --lordos <dir> or set LORDOS_SRC. To get one:\n'
      + '  git clone --depth 1 https://github.com/lordbasex/LordOS.git && cd LordOS && npm install\n'
      + '(Node.js 18+; building lord-server itself, for screenshots, needs Debian 13: docs/VM-SETUP.md)');
    return 2;
  }
  const r = checkTheme(dir, { lordos: src });
  if (r.errors) {
    console.log(formatReport(r, { color: process.stdout.isTTY }));
    if (!args.includes('--force')) { console.error('build: fix the errors first (or --force to build anyway, for a quick look)'); return 1; }
  }
  const have = lordosVersionOf(src);
  const want = r.meta?.minLordOS || LORDOS_VERSION;
  if (have && compareVersions(have, want) < 0) console.warn(`build: the checkout is LordOS ${have}; the theme says it needs ${want}`);
  if (!fs.existsSync(path.join(src, 'node_modules', 'esbuild'))) {
    console.error(`build: ${src} has no node_modules: run "npm install" there once`);
    return 2;
  }
  let inst;
  try { inst = installIntoCheckout(dir, src, { force: args.includes('--force') }); } catch (e) { console.error(`build: ${e.message}`); return 1; }
  console.log(`copied to ${inst.dest}${inst.locales.length ? `; texts for ${inst.locales.join(', ')} in assets/locales/<lang>/${themeNamespace(inst.id)}.json` : ''}`);
  const b = spawnSync(process.execPath, ['tools/build-theme.mjs', inst.id], { cwd: src, stdio: 'inherit' });
  if (b.status !== 0) { console.error('build: tools/build-theme.mjs failed (its message is above)'); return 1; }
  const bundle = path.join(src, 'themes', inst.id, 'theme.bundle.js');
  console.log(`built ${bundle} (${Math.round(fs.statSync(bundle).size / 1024)} KB, LordOS ${have || '?'})`);
  console.log('next: a development session of that tree (docs/THEMES-GUIDE.md, "Installing and testing"), then Settings → Appearance → Desktop style;\n'
    + '      or /lordos-theme screenshot for headless screenshots');
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main(process.argv));
