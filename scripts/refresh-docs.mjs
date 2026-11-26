#!/usr/bin/env node
// refresh-docs.mjs — refresh the kit's snapshot of LordOS's docs (the skills read them) from the LordOS repository.
//
//   node scripts/refresh-docs.mjs                     raw files from GitHub, branch main
//   node scripts/refresh-docs.mjs --ref v0.8.9.6.2    a tag or commit instead
//   node scripts/refresh-docs.mjs --from <checkout>   a local LordOS checkout instead of the network
//   node scripts/refresh-docs.mjs --check             only say whether the snapshot differs from the source
//   --as <version>                                    the LordOS version to record when package.json lags (a release in progress)
//   --force                                           allow replacing the snapshot with an older LordOS
//
// Note: until LordOS 0.8.9.6.2 is released, main is 0.8.9.6.1; the kit's own snapshot was taken from the 0.8.9.6.2
// integration tree. What is fetched (MIT, © iPERFEX and the LordOS contributors, copied unchanged):
//   docs/WAYLAND.md → only its "Protocol table (generated)" and "Conformance" sections
//   docs/wayland-conformance.json, docs/wayland-protocols.json, docs/TOOLKIT-AUDIT.md
//   docs/THEMES-GUIDE.md, themes/README.md, docs/drafts/COMMUNITY-THEMES.md (when it exists at that ref)
// and regenerates the summaries (wl-summary.mjs). SNAPSHOT.json records where and when.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { KIT_ROOT, flagValue, readJson, compareVersions } from './lib/common.mjs';
import { writeSummary } from './wl-summary.mjs';

const RAW = 'https://raw.githubusercontent.com/lordbasex/LordOS';
const WL = path.join(KIT_ROOT, 'skills', 'lordos-wayland-reference', 'references');
const TH = path.join(KIT_ROOT, 'skills', 'lordos-theme-authoring', 'references', 'lordos-docs');

const FILES = [
  { src: 'docs/wayland-conformance.json', dest: path.join(WL, 'data', 'wayland-conformance.json'), json: true },
  { src: 'docs/wayland-protocols.json', dest: path.join(WL, 'data', 'wayland-protocols.json'), json: true },
  { src: 'docs/TOOLKIT-AUDIT.md', dest: path.join(WL, 'TOOLKIT-AUDIT.md') },
  { src: 'docs/WAYLAND.md', dest: path.join(WL, 'wayland-protocols-and-conformance.md'), cut: cutWayland },
  { src: 'docs/THEMES-GUIDE.md', dest: path.join(TH, 'THEMES-GUIDE.md') },
  { src: 'themes/README.md', dest: path.join(TH, 'themes-README.md') },
  { src: 'docs/drafts/COMMUNITY-THEMES.md', dest: path.join(TH, 'COMMUNITY-THEMES.md'), optional: true },
];

// The two sections of docs/WAYLAND.md a theme author needs, from "## Protocol table (generated)" to the section after
// "## Conformance".
export function cutWayland(text) {
  const start = text.indexOf('## Protocol table (generated)');
  const conf = text.indexOf('## Conformance', start);
  if (start < 0 || conf < 0) throw new Error('docs/WAYLAND.md: the protocol table or the Conformance section is missing');
  const next = text.indexOf('\n## ', conf + 4);
  return `<!-- From LordOS docs/WAYLAND.md: the sections "Protocol table (generated)" and "Conformance", unchanged. -->\n\n${text.slice(start, next < 0 ? undefined : next).trim()}\n`;
}

async function fetchText(ref, src, optional) {
  const url = `${RAW}/${ref}/${src}`;
  const r = await fetch(url, { headers: { 'user-agent': 'lordos-theme-kit' } });
  if (r.status === 404 && optional) return null;
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.text();
}

async function main(argv) {
  const args = argv.slice(2);
  const from = flagValue(args, '--from');
  const ref = flagValue(args, '--ref', 'main');
  const checkOnly = args.includes('--check');
  const read = from
    ? async (src, optional) => { const f = path.join(path.resolve(from), src); if (!fs.existsSync(f)) { if (optional) return null; throw new Error(`${f} is missing`); } return fs.readFileSync(f, 'utf8'); }
    : (src, optional) => fetchText(ref, src, optional);
  let version = null;
  try { version = JSON.parse(await read('package.json')).version; } catch (e) { version = null; }
  // never replace a newer snapshot with an older LordOS (until 0.8.9.6.2 is released, main is 0.8.9.6.1)
  const snapFile = path.join(WL, 'SNAPSHOT.json');
  const had = fs.existsSync(snapFile) ? readJson(snapFile).lordosVersion : null;
  if (!checkOnly && had && version && compareVersions(flagValue(args, '--as') || version, had) < 0 && !args.includes('--force')) {
    console.error(`refresh-docs: the source is LordOS ${version}, older than the snapshot's ${had}; nothing changed (--force to downgrade, --ref <tag> for a release)`);
    return 1;
  }
  let changed = 0;
  for (const f of FILES) {
    // a file the ref doesn't have yet (docs/TOOLKIT-AUDIT.md is new in 0.8.9.6.2): the snapshot's copy is kept
    let text = await read(f.src, true);
    if (text == null) { console.log(`- ${f.src}: not at this ref (kept the snapshot's copy)`); continue; }
    if (f.json) JSON.parse(text);           // refuse a broken file
    if (f.cut) text = f.cut(text);
    const old = fs.existsSync(f.dest) ? fs.readFileSync(f.dest, 'utf8') : null;
    if (old === text) continue;
    changed++;
    console.log(`${checkOnly ? 'differs' : 'updated'}: ${path.relative(KIT_ROOT, f.dest)} (from ${f.src})`);
    if (!checkOnly) { fs.mkdirSync(path.dirname(f.dest), { recursive: true }); fs.writeFileSync(f.dest, text); }
  }
  if (checkOnly) { console.log(changed ? `${changed} file(s) differ from ${from || `${RAW}/${ref}`}` : 'the snapshot is up to date'); return changed ? 1 : 0; }
  const conf = readJson(path.join(WL, 'data', 'wayland-conformance.json'));
  const snap = {
    source: from ? 'a local LordOS checkout' : `${RAW}/${ref}`,
    ref: from ? null : ref,
    lordosVersion: flagValue(args, '--as') || version,
    packageJsonVersion: version,
    fetched: new Date().toISOString().slice(0, 10),
    conformance: { date: conf.date, commit: conf.commit, protocols: conf.summary?.protocols, mean: conf.summary?.mean, x11Mean: conf.summary?.x11_mean },
  };
  fs.writeFileSync(path.join(KIT_ROOT, 'skills', 'lordos-wayland-reference', 'references', 'SNAPSHOT.json'), `${JSON.stringify(snap, null, 2)}\n`);
  writeSummary();
  console.log(`snapshot: LordOS ${flagValue(args, '--as') || version || '?'}, ${changed} file(s) changed, conformance of ${conf.date} (${conf.summary?.protocols} globals, mean ${conf.summary?.mean} %)`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main(process.argv).then((c) => process.exit(c), (e) => { console.error(`refresh-docs: ${e.message}`); process.exit(1); });
