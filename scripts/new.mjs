#!/usr/bin/env node
// new.mjs — scaffold a LordOS desktop style (theme) that already passes check.mjs: theme.json with the community fields,
// tokens, a window frame, a top bar, a Dock, menus, and every text through t() in English, Spanish and Portuguese.
//
//   node scripts/new.mjs "<Name>" [--dir <parent folder>] [--id <id>] [--author "<who>"] [--license <SPDX>]
//                                  [--description "<one sentence>"] [--email <address>] [--organization "<name>"] [--force]
//
// The theme goes in <parent>/<id> (default: ./<id>, id made from the name). Prints the folder and the next steps.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { KIT_ROOT, KIT_VERSION, LORDOS_VERSION, THEME_ID, slug, themeNamespace, flagValue, positional } from './lib/common.mjs';

const MIT = (year, who) => `MIT License

Copyright (c) ${year} ${who}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

function gitAuthor() {
  try { return execFileSync('git', ['config', 'user.name'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
}

export function scaffold({ name, dir = '.', id, author, license = 'MIT', description, email, organization, force = false }) {
  if (!name || !String(name).trim()) throw new Error('a name is required: new.mjs "<Name>"');
  name = String(name).trim();
  if ([...name].length > 48) throw new Error('the name is at most 48 characters');
  id = id || slug(name);
  if (!THEME_ID.test(id)) throw new Error(`"${id}" can't be a theme id: letters, digits, - and _, at most 26 characters (pass --id)`);
  if (['default', 'classic', 'workspaces', 'celeste', 'greeter', 'zperf', 'zscene'].includes(id)) throw new Error(`"${id}" is a LordOS theme's id: choose another (--id)`);
  author = (author || gitAuthor() || '').trim();
  if (!author) throw new Error('who made it? pass --author "<name>" (it shows in Settings → Appearance)');
  if (!/^[A-Za-z0-9.+-]{1,40}( (OR|AND|WITH) [A-Za-z0-9.+-]{1,40}){0,3}$/.test(license)) throw new Error(`"${license}" is not an SPDX expression (MIT, Apache-2.0, MIT OR Apache-2.0…)`);
  description = (description || `A LordOS desktop style by ${author}: a top bar and a Dock.`).trim();
  const target = path.resolve(dir, id);
  if (fs.existsSync(target) && fs.readdirSync(target).length && !force) throw new Error(`${target} exists and isn't empty (--force to write over it)`);
  const vars = {
    __NAME__: name, __DESCRIPTION__: description, __AUTHOR__: author, __LICENSE__: license, __ID__: id, __NS__: themeNamespace(id),
    __LORDOS__: LORDOS_VERSION, __KIT__: KIT_VERSION, __YEAR__: String(new Date().getFullYear()),
  };
  const fill = (text, json) => text.replace(/__[A-Z]+__/g, (k) => (k in vars ? (json ? JSON.stringify(vars[k]).slice(1, -1) : vars[k]) : k));
  const src = path.join(KIT_ROOT, 'templates', 'theme');
  const copy = (rel) => {
    const from = path.join(src, rel);
    if (fs.statSync(from).isDirectory()) { for (const f of fs.readdirSync(from).sort()) copy(path.join(rel, f)); return; }
    const to = path.join(target, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, fill(fs.readFileSync(from, 'utf8'), rel.endsWith('.json')));
  };
  copy('.');
  // the author's contact and organisation, shown with the author in Settings (sdk/thememeta.js) when there is one
  if (email || organization) {
    const f = path.join(target, 'theme.json');
    const m = JSON.parse(fs.readFileSync(f, 'utf8'));
    const out = {};
    for (const [k, v] of Object.entries(m)) { out[k] = v; if (k === 'author') { if (email) out.email = String(email).trim(); if (organization) out.organization = String(organization).trim(); } }
    fs.writeFileSync(f, `${JSON.stringify(out, null, 2)}\n`);
  }
  const year = vars.__YEAR__;
  fs.writeFileSync(path.join(target, 'LICENSE'), license === 'MIT' ? MIT(year, author)
    : `Copyright (c) ${year} ${author}\n\nLicensed under ${license}. Replace this file with the licence's full text\n(https://spdx.org/licenses/${license.split(' ')[0]}.html).\n`);
  return { dir: target, id, ns: vars.__NS__, author, license };
}

function main(argv) {
  const args = argv.slice(2);
  const valued = ['--dir', '--id', '--author', '--license', '--description', '--email', '--organization'];
  const name = positional(args, valued).join(' ');
  if (!name || args.includes('--help')) {
    console.error('usage: node scripts/new.mjs "<Name>" [--dir <parent>] [--id <id>] [--author "<who>"] [--license <SPDX>] [--description "<sentence>"] [--email <address>] [--organization "<name>"] [--force]');
    return 2;
  }
  try {
    const r = scaffold({
      name, dir: flagValue(args, '--dir', '.'), id: flagValue(args, '--id'), author: flagValue(args, '--author'),
      license: flagValue(args, '--license', 'MIT'), description: flagValue(args, '--description'), force: args.includes('--force'),
      email: flagValue(args, '--email'), organization: flagValue(args, '--organization'),
    });
    console.log(`created ${r.dir}`);
    console.log(`  id ${r.id}, texts in locales/<language>.json under "${r.ns}", by ${r.author}, ${r.license}, for LordOS ${LORDOS_VERSION}+`);
    if (r.license !== 'MIT') console.log(`  LICENSE is a stub: paste the full text of ${r.license} into it`);
    console.log('next: /lordos-theme check, then build and screenshot it with a LordOS checkout');
    return 0;
  } catch (e) {
    console.error(`new: ${e.message}`);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main(process.argv));
