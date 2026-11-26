#!/usr/bin/env node
// publish.mjs — writes the issue "New desktop style: <name>" for lordbasex/LordOS into <theme>/dist/issue.md. It never
// talks to GitHub: the /lordos-theme publish command shows the whole text to the author and runs `gh issue create` only
// after they say yes.
//
//   node scripts/publish.mjs <theme folder> [--images <base URL>] [--package <URL of the .zip>] [--source <URL of the
//                            theme's repository>] [--lordos <checkout>]
//
// gh can't attach images to an issue, so the screenshots and the .zip live in the author's own repository (or a fork)
// and the issue links them: --images is the base URL the screenshots/ files are under (best a raw URL pinned to a
// commit: https://raw.githubusercontent.com/<owner>/<repo>/<commit>/screenshots), --package the .zip's URL (a release
// asset). Without them the issue says what is missing.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkTheme, formatReport } from './check.mjs';
import { KIT_VERSION, LORDOS_VERSION, LANGUAGES, flagValue, positional } from './lib/common.mjs';

export const ISSUE_REPO = 'lordbasex/LordOS';

const STEPS = { desktop: 'the empty desktop', windows: 'two windows, one in front', sidebar: 'an app with a sidebar', settings: 'Settings → Appearance', 'files-terminal': 'Files and the Terminal' };

export function issueText(dir, { images, pkg, source, lordos } = {}) {
  const r = checkTheme(dir, { lordos });
  const m = r.meta || {};
  const title = `New desktop style: ${m.name || r.theme}`;
  const shots = r.files.filter((f) => /^screenshots\/.+\.png$/i.test(f)).sort();
  const zipName = `${r.theme}-${m.version}.zip`;
  const zipPath = path.join(r.dir, 'dist', zipName);
  const shaFile = `${zipPath}.sha256`;
  const sha = fs.existsSync(shaFile) ? fs.readFileSync(shaFile, 'utf8').split(/\s+/)[0] : null;
  const provFile = r.files.find((f) => /^(THIRD_PARTY|NOTICE|CREDITS)(\.md|\.txt)?$/.test(f));
  const provenance = provFile ? fs.readFileSync(path.join(r.dir, provFile), 'utf8').replace(/^# .*\n+/, '').trim() : '_No THIRD_PARTY.md: the author states the theme is original work._';
  const langs = r.files.filter((f) => /^locales\/[^/]+\.json$/.test(f)).map((f) => f.slice(8, -5));
  const report = formatReport({ ...r, findings: r.findings.filter((f) => f.level !== 'info') });
  const L = [];
  L.push(`<!-- written by lordos-theme-kit ${KIT_VERSION} (rules of LordOS ${LORDOS_VERSION}) -->`, '');
  L.push(`**${m.name || r.theme}** — ${m.description || ''}`, '');
  L.push('| | |', '|---|---|');
  L.push(`| Id | \`${r.theme}\` |`, `| Version | ${m.version || '?'} |`, `| Author | ${m.author || '?'} |`, `| Licence | ${m.license || '?'} |`);
  L.push(`| Made for | LordOS ${m.minLordOS || LORDOS_VERSION} and later |`, `| Languages | ${langs.length} of ${LANGUAGES.length} (${langs.join(', ') || 'none'}) |`);
  if (source) L.push(`| Source | ${source} |`);
  L.push('', '## Screenshots', '');
  if (!shots.length) L.push('_None yet: run `/lordos-theme screenshot` (headless lord-server: light, dark, Arabic)._');
  else if (!images) L.push(`_${shots.length} screenshot(s) in the theme's screenshots/ folder, not uploaded yet: push them to your theme's repository and pass --images <base URL>._`);
  else for (const s of shots) {
    const base = path.basename(s, '.png');
    const [lang, mode, , ...step] = base.split('-');
    const what = STEPS[step.join('-')] || step.join('-');
    L.push(`**${lang}, ${mode}: ${what}**`, '', `![${base}](${images.replace(/\/$/, '')}/${path.basename(s)})`, '');
  }
  L.push('', '## How to try it', '');
  L.push('Community themes run only on a **development build** of LordOS today: a release build loads only code LordOS signed',
    '(docs/THEMES-GUIDE.md, "Verified code"). Installing from a file on a normal LordOS comes with part 2 of the community themes plan.', '');
  L.push(`1. Get the package: ${pkg ? `[${zipName}](${pkg})` : `\`${zipName}\` (_not uploaded yet: attach it to a release of your repository and pass --package <URL>_)`}${sha ? `  \n   SHA-256 \`${sha}\`` : ''}`);
  L.push('2. In a LordOS checkout (`git clone https://github.com/lordbasex/LordOS && cd LordOS && npm install`), with Claude Code and',
    '   [lordos-theme-kit](https://github.com/lordbasex/lordos-theme-kit): unzip it anywhere and run `/lordos-theme build <folder>`.',
    `   By hand: copy \`${r.theme}/\` to \`themes/${r.theme}/\`, each \`locales/<lang>.json\` to \`assets/locales/<lang>/theme-${r.theme}.json\`,`,
    `   then \`node tools/build-theme.mjs ${r.theme}\`.`,
    '3. Start a development session of that tree (docs/THEMES-GUIDE.md, "Installing and testing") and choose it in',
    '   **Settings → Appearance → Desktop style**.', '');
  L.push('## Provenance', '', provenance, '');
  L.push('## Check report', '', '```text', report, '```', '');
  L.push('## Tested', '', 'Ticked by the kit where it could check by itself; the author ticks the rest (docs/THEMES-GUIDE.md, "Checklist before sharing").', '');
  const has = (re) => shots.some((s) => re.test(path.basename(s)));
  L.push(`- [${r.errors ? ' ' : 'x'}] static checks (\`/lordos-theme check\`): ${r.errors} error(s), ${r.warnings} warning(s)`);
  L.push(`- [${has(/-dark-/) && has(/-light-/) ? 'x' : ' '}] light and dark (headless screenshots)`);
  L.push(`- [${has(/^ar-|^fa-|^ur-/) ? 'x' : ' '}] right to left (Arabic screenshots)`);
  for (const item of ['LordOS apps and Linux apps, with and without their own frame (`args.csd`), the window menu from a right click',
    "every app's menus reachable; the Window menu; menus never under the Dock or off screen",
    'every accent; transparency on and off; reduce motion', 'several displays, a display unplugged and plugged back, mirror mode, 150 % scale',
    'the work area follows the bars and the Dock', 'dragging and resizing stay smooth; nothing re-renders when idle',
    'switching to this theme and back with windows open', 'notifications, search, permission prompts and the power dialog look right',
    'a real session on a development build (not only headless)']) L.push(`- [ ] ${item}`);
  L.push('', `<sub>Made with lordos-theme-kit ${KIT_VERSION}. The author confirms the screenshots hold no personal data and that they may share everything in the package under its licence.</sub>`);
  return { title, body: `${L.join('\n')}\n`, report: r, missing: { images: !!shots.length && !images, package: !pkg, screenshots: !shots.length } };
}

function main(argv) {
  const args = argv.slice(2);
  const valued = ['--images', '--package', '--source', '--lordos'];
  const dir = positional(args, valued)[0];
  if (!dir || args.includes('--help')) { console.error('usage: node scripts/publish.mjs <theme folder> [--images <base URL>] [--package <zip URL>] [--source <repo URL>] [--lordos <checkout>]'); return 2; }
  const x = issueText(dir, { images: flagValue(args, '--images'), pkg: flagValue(args, '--package'), source: flagValue(args, '--source'), lordos: flagValue(args, '--lordos') || process.env.LORDOS_SRC });
  const out = path.join(x.report.dir, 'dist');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'issue.md'), x.body);
  fs.writeFileSync(path.join(out, 'issue-title.txt'), `${x.title}\n`);
  console.log(`title: ${x.title}`);
  console.log(`body:  ${path.join(out, 'issue.md')} (${x.body.length} characters)`);
  console.log(`repo:  ${ISSUE_REPO}`);
  if (x.report.errors) console.log(`NOT READY: ${x.report.errors} check error(s); fix them before publishing`);
  for (const [k, v] of Object.entries(x.missing)) if (v) console.log(`missing: ${k}`);
  console.log('nothing was sent. To open it (after the author read it and said yes):');
  console.log(`  gh issue create --repo ${ISSUE_REPO} --title "$(cat ${path.join(out, 'issue-title.txt')})" --body-file ${path.join(out, 'issue.md')}`);
  return x.report.errors ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main(process.argv));
