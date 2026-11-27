#!/usr/bin/env node
// stage.mjs — puts the archive a theme's package would be, unpacked, into <parent>/<id>/: exactly the files LordOS's
// installer gets (the check's files, no screenshots or generated files), read back the way lord-themec reads a .zip.
// scripts/screenshot.sh installs it from there with LordOS's own test installer, so the theme runs as a community
// theme does. Prints the id on stdout. Refuses a theme with check errors (exit 1).
//
//   node scripts/stage.mjs <theme folder> <parent folder>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkTheme, formatReport } from './check.mjs';
import { writeZip } from './lib/zip.mjs';
import { readThemeZip } from './lib/zipcheck.mjs';
import { childPath, safeThemeId } from './lib/common.mjs';

export function stageTheme(dir, parent) {
  const r = checkTheme(dir);
  if (r.errors) return { ok: false, report: r };
  const id = safeThemeId({ id: r.theme, from: r.idFrom, valid: true });
  const files = r.files.filter((f) => !f.startsWith('screenshots/')).sort();
  const z = readThemeZip(writeZip(files.map((f) => ({ name: `${id}/${f}`, data: fs.readFileSync(path.join(r.dir, f)) }))));
  if (!z.ok) throw new Error(`the package would be refused: ${z.why}`);
  const root = childPath(parent, z.id);
  fs.mkdirSync(root, { recursive: false });
  for (const f of z.files) {
    const to = path.resolve(root, f.name);
    if (!to.startsWith(`${root}${path.sep}`)) throw new Error(`${f.name}: outside the theme's folder`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, f.data, { flag: 'wx' });
  }
  return { ok: true, id, dir: root, report: r };
}

function main(argv) {
  const [dir, parent] = argv.slice(2);
  if (!dir || !parent) { console.error('usage: node scripts/stage.mjs <theme folder> <parent folder>'); return 2; }
  try {
    const s = stageTheme(dir, parent);
    if (!s.ok) { console.error(formatReport(s.report)); console.error('stage: fix the check\'s errors first'); return 1; }
    console.log(s.id);
    return 0;
  } catch (e) { console.error(`stage: ${e.message}`); return 1; }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main(process.argv));
