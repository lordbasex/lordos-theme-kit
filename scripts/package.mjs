#!/usr/bin/env node
// package.mjs — the .zip a LordOS with community-theme installs (part 2 of the plan) is meant to take: the theme's
// source only, never a built bundle, with a manifest of every file and its SHA-256.
//
//   node scripts/package.mjs <theme folder> [--out <folder>]
//
// It refuses a theme with check errors. The archive is reproducible (sorted entries, fixed timestamps) and holds:
//   <id>/MANIFEST.json   { format, kind, id, name, version, author, license, minLordOS, kit, rules, files: [{ path, size, sha256 }] }
//   <id>/<every file the check accepted>, except screenshots/ (they go in the issue) and generated files
// Next to it: <id>-<version>.zip.sha256. Default output folder: <theme>/dist/ (never packaged itself).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { checkTheme, formatReport } from './check.mjs';
import { KIT_VERSION, LORDOS_VERSION, THEME_ID, flagValue, positional } from './lib/common.mjs';
import { writeZip } from './lib/zip.mjs';
import { readThemeZip } from './lib/zipcheck.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex');

export function packageTheme(dir, { out } = {}) {
  const r = checkTheme(dir);
  if (r.errors) return { ok: false, report: r };
  const id = r.theme;
  // the check refuses a bad id; the archive's folder and the file name are built from it, so never without it
  if (!THEME_ID.test(id)) return { ok: false, report: r };
  if (r.meta && typeof r.meta.version === 'string' && !/^[0-9A-Za-z.+-]{1,40}$/.test(r.meta.version)) return { ok: false, report: r };
  const files = r.files.filter((f) => !f.startsWith('screenshots/')).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  const entries = files.map((f) => ({ path: f, data: fs.readFileSync(path.join(r.dir, f)) }));
  const manifest = {
    format: 1,
    kind: 'lordos-community-theme',
    id,
    name: r.meta.name,
    version: r.meta.version,
    author: r.meta.author,
    license: r.meta.license,
    minLordOS: r.meta.minLordOS || LORDOS_VERSION,
    kit: `lordos-theme-kit ${KIT_VERSION}`,
    rules: `LordOS ${LORDOS_VERSION}`,
    checks: { errors: r.errors, warnings: r.warnings },
    files: entries.map((e) => ({ path: e.path, size: e.data.length, sha256: sha(e.data) })),
  };
  const zip = writeZip([
    { name: `${id}/MANIFEST.json`, data: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`) },
    ...entries.map((e) => ({ name: `${id}/${e.path}`, data: e.data })),
  ]);
  // read back the way lord-themec reads it: one folder at the top, named after the id
  const back = readThemeZip(zip);
  if (!back.ok || back.id !== id) throw new Error(`package: the archive made would be refused (${back.why || `folder ${back.id}`})`);
  const dest = path.resolve(out || path.join(r.dir, 'dist'));
  fs.mkdirSync(dest, { recursive: true });
  const file = path.join(dest, `${id}-${r.meta.version}.zip`);
  fs.writeFileSync(file, zip);
  const digest = sha(zip);
  fs.writeFileSync(`${file}.sha256`, `${digest}  ${path.basename(file)}\n`);
  return { ok: true, file, sha256: digest, size: zip.length, manifest, report: r };
}

function main(argv) {
  const args = argv.slice(2);
  const dir = positional(args, ['--out'])[0];
  if (!dir || args.includes('--help')) { console.error('usage: node scripts/package.mjs <theme folder> [--out <folder>]'); return 2; }
  const p = packageTheme(dir, { out: flagValue(args, '--out') });
  if (!p.ok) {
    console.log(formatReport(p.report, { color: process.stdout.isTTY }));
    console.error('package: fix the errors first; nothing was written');
    return 1;
  }
  console.log(`packaged ${p.file}`);
  console.log(`  ${p.manifest.files.length} files + MANIFEST.json, ${p.size} bytes, sha256 ${p.sha256}`);
  console.log(`  ${p.report.warnings} warning(s) in the check (run /lordos-theme check to see them)`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main(process.argv));
