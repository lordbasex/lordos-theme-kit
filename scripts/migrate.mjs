#!/usr/bin/env node
// migrate.mjs — bring a theme made with an older lordos-theme-kit up to the current one's layout. Only changes that
// keep the theme's meaning:
//   THIRD_PARTY.md → PROVENANCE.md   the name LordOS-themes' CONTRIBUTING asks for (when there is no PROVENANCE.md yet)
//   theme.json "id"                  added from the folder's name when missing (the id no longer comes from the folder)
//
//   node scripts/migrate.mjs <theme folder> [--dry-run]
//
// Prints what it did; run /lordos-theme check afterwards.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { THEME_ID, readJson, positional } from './lib/common.mjs';

export function migrateTheme(dir, { dryRun = false } = {}) {
  const abs = path.resolve(dir);
  const done = [];
  const tp = path.join(abs, 'THIRD_PARTY.md'), pv = path.join(abs, 'PROVENANCE.md');
  if (fs.existsSync(tp) && !fs.existsSync(pv)) {
    if (!dryRun) {
      fs.renameSync(tp, pv);
      for (const f of ['README.md']) {
        const p = path.join(abs, f);
        if (fs.existsSync(p)) fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/THIRD_PARTY\.md/g, 'PROVENANCE.md'));
      }
    }
    done.push('THIRD_PARTY.md → PROVENANCE.md (and README.md\'s mention)');
  }
  const tj = path.join(abs, 'theme.json');
  if (fs.existsSync(tj)) {
    const m = readJson(tj);
    const id = path.basename(abs);
    if (m && typeof m === 'object' && m.id === undefined && THEME_ID.test(id)) {
      if (!dryRun) fs.writeFileSync(tj, `${JSON.stringify({ id, ...m }, null, 2)}\n`);
      done.push(`theme.json: "id": "${id}"`);
    }
  }
  return done;
}

function main(argv) {
  const args = argv.slice(2);
  const dir = positional(args)[0];
  if (!dir || args.includes('--help')) { console.error('usage: node scripts/migrate.mjs <theme folder> [--dry-run]'); return 2; }
  const done = migrateTheme(dir, { dryRun: args.includes('--dry-run') });
  console.log(done.length ? `${args.includes('--dry-run') ? 'would change' : 'changed'}:\n  ${done.join('\n  ')}` : 'nothing to migrate');
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main(process.argv));
