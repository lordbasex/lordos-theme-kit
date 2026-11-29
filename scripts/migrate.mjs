#!/usr/bin/env node
// migrate.mjs — bring a theme made with an older lordos-theme-kit up to the current one's layout. Only changes that
// keep the theme's meaning:
//   THIRD_PARTY.md → PROVENANCE.md   the name LordOS-themes' CONTRIBUTING asks for (when there is no PROVENANCE.md yet)
//   theme.json "id"                  added when missing (the id no longer comes from the folder): the namespace its own
//                                    texts already use (t('theme-<id>.…') in the code and theme.json's labels), else
//                                    the folder's name
//
//   node scripts/migrate.mjs <theme folder> [--dry-run]
//
// Prints what it did; run /lordos-theme check afterwards.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { THEME_ID, readJson, positional } from './lib/common.mjs';

// The id a theme's texts already name: the most used "theme-<id>." prefix in its code and theme.json ('' when none),
// so a theme kept in a folder named otherwise ("v111", "improved") keeps the namespace its locales/ were written for.
export function idFromTexts(dir) {
  const counts = new Map();
  const scan = (text) => { for (const m of text.matchAll(/\btheme-([A-Za-z0-9_-]{1,26})\./g)) counts.set(m[1], (counts.get(m[1]) || 0) + 1); };
  const walk = (d, depth) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isSymbolicLink() || ['node_modules', 'dist', 'screenshots', 'locales'].includes(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (depth < 4) walk(p, depth + 1); } else if (/\.(jsx?|mjs|json)$/.test(e.name)) scan(fs.readFileSync(p, 'utf8'));
    }
  };
  walk(dir, 0);
  let best = '', n = 0;
  for (const [id, c] of counts) if (c > n && THEME_ID.test(id)) { best = id; n = c; }
  return best;
}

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
    const id = idFromTexts(abs) || path.basename(abs);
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
