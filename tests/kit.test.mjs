// The kit's own tests: npm test, or node --test tests/*.test.mjs   (no dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scan } from '../scripts/lib/lex.mjs';
import { checkTheme, checkArchive } from '../scripts/check.mjs';
import { scaffold } from '../scripts/new.mjs';
import { packageTheme } from '../scripts/package.mjs';
import { issueText } from '../scripts/publish.mjs';
import { writeZip, readZip, crc32 } from '../scripts/lib/zip.mjs';
import { slug, compareVersions, LANGUAGES } from '../scripts/lib/common.mjs';
import { readThemeZip } from '../scripts/lib/zipcheck.mjs';
import { installIntoCheckout } from '../scripts/build.mjs';
import { cutWayland } from '../scripts/refresh-docs.mjs';
import { migrateTheme, idFromTexts } from '../scripts/migrate.mjs';
import { stageTheme } from '../scripts/stage.mjs';
import { generate as generateApi, facadeNames, loadApi, apiFor } from '../scripts/gen-api.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lordos-kit-'));
const fresh = (name = 'Test Glass', extra = {}) => scaffold({ name, dir: tmp(), author: 'Ana Pérez', ...extra });
const rules = (r, level = 'error') => r.findings.filter((f) => f.level === level).map((f) => f.rule);
const write = (dir, rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
const FIX = path.join(KIT, 'tests', 'fixtures');
const fixture = (dir, rel, name) => write(dir, rel, fs.readFileSync(path.join(FIX, name), 'utf8'));
const edit = (dir, rel, fn) => fs.writeFileSync(path.join(dir, rel), fn(fs.readFileSync(path.join(dir, rel), 'utf8')));

// ---------- lexer ----------

test('lex: comments, strings and URLs in comments are not code', () => {
  const r = scan("// see https://example.org\nconst a = 'it''s'; /* eval( */ const b = `x${1 + 2}y`;\n");
  assert.ok(!/https|eval/.test(r.masked));
  assert.equal(r.comments.length, 2);
  assert.deepEqual(r.strings.map((s) => s.value), ['it', 's', 'x${…}y']);
  assert.equal(r.strings[2].dynamic, true);
});

test('lex: JSX text with an apostrophe, attributes and nested expressions', () => {
  const r = scan("const x = (<View title=\"Hi there\" onClick={() => go('a')}>Don't {n > 1 ? <Text>{t('k.b')}</Text> : null} stop</View>);");
  assert.deepEqual(r.jsxText.map((x) => x.value), ["Don't", 'stop']);
  const attr = r.strings.find((s) => s.attr === 'title');
  assert.equal(attr.value, 'Hi there');
  assert.equal(attr.kind, 'jsxattr');
  assert.ok(r.strings.some((s) => s.value === 'k.b'));
  assert.equal(r.errors.length, 0);
});

test('lex: regex vs division, less-than vs JSX', () => {
  const r = scan('const a = b / c / d; const re = /https?:\\/\\/x/g; if (i < n && j > 2) f(<A/>);');
  assert.equal(r.errors.length, 0);
  assert.ok(!/https/.test(r.masked));
  assert.ok(/b \/ c \/ d/.test(r.masked));
});

test('lex: the official SDK and themes scan without errors (when a LordOS checkout is given)', { skip: !process.env.LORDOS_SRC && 'set LORDOS_SRC' }, () => {
  const rec = (d) => fs.readdirSync(d).flatMap((f) => { const p = path.join(d, f); return fs.statSync(p).isDirectory() ? rec(p) : [p]; });
  for (const dir of ['sdk', 'themes']) {
    for (const f of rec(path.join(process.env.LORDOS_SRC, dir)).filter((x) => /\.jsx?$/.test(x) && !x.endsWith('bundle.js'))) {
      assert.deepEqual(scan(fs.readFileSync(f, 'utf8')).errors, [], f);
    }
  }
});

// ---------- scaffold + check ----------

test('new: the scaffold passes the check with only the 35-language warning', () => {
  const s = fresh();
  assert.equal(path.basename(s.dir), 'test-glass');
  const r = checkTheme(s.dir);
  assert.equal(r.errors, 0, JSON.stringify(r.findings.filter((f) => f.level === 'error'), null, 1));
  assert.deepEqual(rules(r, 'warning'), ['i18n.coverage']);
  const meta = JSON.parse(fs.readFileSync(path.join(s.dir, 'theme.json'), 'utf8'));
  assert.equal(meta.community, true);
  assert.equal(meta.author, 'Ana Pérez');
  assert.equal(meta.minLordOS, '0.8.9.6.2');
  assert.match(fs.readFileSync(path.join(s.dir, 'LICENSE'), 'utf8'), /Copyright \(c\) \d{4} Ana Pérez/);
  for (const l of ['en', 'es', 'pt']) assert.ok(fs.existsSync(path.join(s.dir, 'locales', `${l}.json`)));
  assert.ok(!fs.readFileSync(path.join(s.dir, 'index.jsx'), 'utf8').includes('__'), 'no placeholders left');
});

test('check: theme.json labels of the theme\'s own namespace (LordOS 0.8.9.6.2), never another theme\'s', () => {
  const s = fresh();
  const id = path.basename(s.dir), ns = `theme-${id}`;
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), options: [
    { key: 'glass', label: `${ns}.opt.glass`, hint: `${ns}.opt.glassHint`, toggle: true },
    { key: 'bar', label: `${ns}.opt.bar`, choices: [['top', `${ns}.bar.top`], ['side', `${ns}.bar.side`]] },
    { key: 'stolen', label: 'theme-other.opt.x', toggle: true },
  ] }, null, 2));
  edit(s.dir, 'locales/en.json', (j) => JSON.stringify({ ...JSON.parse(j), 'opt.glass': 'Glass', 'opt.glassHint': 'Blur behind the bars.',
    'opt.bar': 'Bar', 'bar.top': 'Top', 'bar.side': 'A side bar whose name is much too long' }, null, 2));
  for (const l of ['es', 'pt']) edit(s.dir, `locales/${l}.json`, (j) => JSON.stringify({ ...JSON.parse(j), 'opt.glass': 'x', 'opt.glassHint': 'x', 'opt.bar': 'x', 'bar.top': 'x', 'bar.side': 'x' }, null, 2));
  let r = checkTheme(s.dir);
  const opts = r.findings.filter((f) => f.rule === 'manifest.options');
  assert.equal(opts.length, 1, JSON.stringify(opts));
  assert.match(opts[0].message, /options\[2\]/);
  assert.ok(r.findings.some((f) => f.rule === 'i18n.length' && /bar\.side/.test(f.message)));
  assert.equal(r.errors, 0, JSON.stringify(r.findings.filter((f) => f.level === 'error'), null, 1));
  edit(s.dir, 'theme.json', (j) => j.replace(`${ns}.opt.glassHint`, `${ns}.opt.nowhere`));
  r = checkTheme(s.dir);
  assert.ok(r.findings.some((f) => f.rule === 'i18n.label' && f.level === 'error' && /opt\.nowhere/.test(f.message)));
});

test('new: refuses official ids, bad licences, an existing folder', () => {
  assert.throws(() => scaffold({ name: 'Classic', dir: tmp(), author: 'x' }), /LordOS theme's id/);
  assert.throws(() => scaffold({ name: 'Ok', dir: tmp(), author: 'x', license: 'not a licence!' }), /SPDX/);
  const s = fresh('Twice');
  assert.throws(() => scaffold({ name: 'Twice', dir: path.dirname(s.dir), author: 'x' }), /isn't empty/);
  assert.equal(slug('Ñandú Glass — Pro!'), 'nandu-glass-pro');
});

test('check: an id LordOS\'s own theme had (celeste, until 0.8.9.6.3) only with that minLordOS or later', () => {
  const s = fresh('Celeste');
  assert.equal(path.basename(s.dir), 'celeste');
  let r = checkTheme(s.dir);
  assert.ok(r.findings.some((f) => f.rule === 'id' && f.level === 'error' && /until 0\.8\.9\.6\.3/.test(f.message)), JSON.stringify(r.findings));
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), minLordOS: '0.8.9.6.3' }, null, 2));
  r = checkTheme(s.dir);
  assert.ok(!r.findings.some((f) => f.rule === 'id' && f.level === 'error'), JSON.stringify(r.findings.filter((f) => f.rule === 'id')));
});

test('check: forbidden code is caught', () => {
  const s = fresh();
  write(s.dir, 'components/Bad.jsx', [
    "import x from 'lodash';",
    "import y from '../../outside.js';",
    "const m = import('./a.js');",
    'eval("1");',
    'const f = new Function("return 1");',
    'globalThis.foo = 1;',
    "fetch('https://example.org/x');",
    "lord.term.create();",
    "lord.fs.write('/tmp/x', '');",
    "const L = lord;",
    "const k = lord['te' + 'rm'];",
    "setTimeout('alert(1)', 10);",
    "const _0xabc1 = 1;",
    "lord.power.suspend();",
    "const ok = lord.getLayout(1);",
    "const s = atob('aGk=');",
  ].join('\n'));
  const r = checkTheme(s.dir);
  const e = rules(r);
  for (const want of ['imports.package', 'imports.outside', 'code.dynamicImport', 'code.eval', 'code.function', 'code.globalThis', 'code.network',
    'code.url', 'lord.forbidden', 'lord.alias', 'lord.dynamic', 'code.timerString', 'code.obfuscated', 'code.decode']) assert.ok(e.includes(want), `${want} missing in ${e}`);
  assert.ok(rules(r).includes('lord.direct'), 'lord.power is an error: a community theme\'s lord has only five functions');
  assert.ok(!r.findings.some((f) => f.message.includes('lord.getLayout')));
});

test('check: theme.json capabilities', () => {
  const s = fresh();
  const m = JSON.parse(fs.readFileSync(path.join(s.dir, 'theme.json'), 'utf8'));
  fs.writeFileSync(path.join(s.dir, 'theme.json'), JSON.stringify({ ...m, capabilities: ['battery', 'sound'] }));
  assert.ok(!rules(checkTheme(s.dir)).includes('manifest.capabilities'));
  fs.writeFileSync(path.join(s.dir, 'theme.json'), JSON.stringify({ ...m, capabilities: ['battery', 'terminal'] }));
  assert.ok(rules(checkTheme(s.dir)).includes('manifest.capabilities'));
  assert.ok(!rules(checkTheme(s.dir), 'warning').includes('manifest.unknown'));
});

test('check: theme.json supports (LordOS 0.8.9.6.3)', () => {
  const s = fresh();
  const m = JSON.parse(fs.readFileSync(path.join(s.dir, 'theme.json'), 'utf8'));
  const level = (r, lv) => r.findings.filter((f) => f.rule === 'manifest.supports' && f.level === lv).length;
  assert.deepEqual(m.supports, ['accent', 'transparency', 'windowButtonSide', 'windowMenuTiling', 'browserTabs']);
  assert.equal(level(checkTheme(s.dir), 'error') + level(checkTheme(s.dir), 'warning'), 0);
  fs.writeFileSync(path.join(s.dir, 'theme.json'), JSON.stringify({ ...m, supports: ['accent', 'wobbly'] }));
  assert.deepEqual([level(checkTheme(s.dir), 'error'), level(checkTheme(s.dir), 'warning')], [0, 1]);
  for (const bad of ['accent', [1], ['a b'], Array(33).fill('accent')]) {
    fs.writeFileSync(path.join(s.dir, 'theme.json'), JSON.stringify({ ...m, supports: bad }));
    assert.equal(level(checkTheme(s.dir), 'error'), 1, JSON.stringify(bad).slice(0, 40));
  }
  const { supports, ...without } = m;
  void supports;
  fs.writeFileSync(path.join(s.dir, 'theme.json'), JSON.stringify(without));
  assert.deepEqual([level(checkTheme(s.dir), 'error'), level(checkTheme(s.dir), 'warning')], [0, 1]);
  assert.ok(!rules(checkTheme(s.dir), 'warning').includes('manifest.unknown'));
  // windowButtonsDefault: left or right; missing while the person may move the buttons is a warning
  const wbd = (r, lv) => r.findings.filter((f) => f.rule === 'manifest.windowButtonsDefault' && f.level === lv).length;
  fs.writeFileSync(path.join(s.dir, 'theme.json'), JSON.stringify(m));
  assert.deepEqual([wbd(checkTheme(s.dir), 'error'), wbd(checkTheme(s.dir), 'warning')], [0, 0]);
  fs.writeFileSync(path.join(s.dir, 'theme.json'), JSON.stringify({ ...m, windowButtonsDefault: 'start' }));
  assert.equal(wbd(checkTheme(s.dir), 'error'), 1);
  const { windowButtonsDefault, ...noSide } = m;
  void windowButtonsDefault;
  fs.writeFileSync(path.join(s.dir, 'theme.json'), JSON.stringify(noSide));
  assert.equal(wbd(checkTheme(s.dir), 'warning'), 1);
});

test('check: theme.json windowMenu (LordOS 0.8.9.6.3, Linux apps: one menu bar)', () => {
  const s = fresh();
  const m = JSON.parse(fs.readFileSync(path.join(s.dir, 'theme.json'), 'utf8'));
  const level = (r, lv) => r.findings.filter((f) => f.rule === 'manifest.windowMenu' && f.level === lv).length;
  const put = (extra) => fs.writeFileSync(path.join(s.dir, 'theme.json'), JSON.stringify({ ...m, ...extra }));
  const decl = { supports: [...m.supports, 'windowMenu'] };
  put({ ...decl, windowMenu: { opener: ['icon', 'titlebarRightClick', 'altSpace'], linuxMenuRow: false } });
  assert.deepEqual([level(checkTheme(s.dir), 'error'), level(checkTheme(s.dir), 'warning')], [0, 0]);
  assert.ok(!rules(checkTheme(s.dir), 'warning').includes('manifest.unknown'));
  assert.ok(!rules(checkTheme(s.dir), 'warning').includes('manifest.supports'));
  put({ ...decl, windowMenu: { opener: ['wobbly'] } });
  assert.deepEqual([level(checkTheme(s.dir), 'error'), level(checkTheme(s.dir), 'warning')], [0, 1]);
  for (const bad of ['icon', ['icon'], { opener: 'icon' }, { opener: [1] }, { linuxMenuRow: 'no' }]) {
    put({ ...decl, windowMenu: bad });
    assert.equal(level(checkTheme(s.dir), 'error'), 1, JSON.stringify(bad));
  }
  put({ windowMenu: { opener: ['icon'] } });
  assert.equal(level(checkTheme(s.dir), 'warning'), 1);
});

test('check: comments and t() keys are not false positives', () => {
  const s = fresh();
  write(s.dir, 'components/Fine.jsx', [
    "// Inspired by https://example.org — eval( and fetch( in a comment are fine",
    "import { View, Text, t } from '@lordos/sdk';",
    "export const Fine = () => (<View accessibilityLabel={t('theme-test-glass.bar.apps')}><Text>{t('theme-test-glass.bar.window')}</Text><Text>✓ · 42</Text></View>);",
    "export const hint = { label: 'CPU', hint: 'Alt+F4' };",
    "if (typeof lord !== 'undefined') lord.setStyle(1, 'opacity', 1);",
  ].join('\n'));
  const r = checkTheme(s.dir);
  assert.equal(r.errors, 0, JSON.stringify(r.findings.filter((f) => f.level === 'error')));
});

test('check: visible text not through t(), unknown keys, RTL hints', () => {
  const s = fresh();
  write(s.dir, 'components/Text.jsx', [
    "import { View, Text, t } from '@lordos/sdk';",
    "export const A = () => (<View><Text>Hello world</Text><View title=\"Close window\" /><Text style={{ textAlign: 'left', marginLeft: 4 }}>{t('theme-test-glass.nope')}</Text></View>);",
    "export const items = [{ label: 'Open the thing' }];",
  ].join('\n'));
  const r = checkTheme(s.dir);
  const lit = r.findings.filter((f) => f.rule === 'i18n.literal');
  assert.ok(lit.some((f) => f.level === 'error' && /Hello world/.test(f.message)));
  assert.ok(lit.some((f) => f.level === 'error' && /Close window/.test(f.message)));
  assert.ok(lit.some((f) => f.level === 'warning' && /Open the thing/.test(f.message)));
  assert.ok(rules(r).includes('i18n.unknown'));
  assert.ok(rules(r, 'warning').includes('rtl.textAlign'));
  assert.ok(rules(r, 'warning').includes('rtl.edges'));
});

test('check: manifest, licence and provenance', () => {
  const s = fresh();
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), community: false, author: 'author pending', license: 'MIT OR', version: 'v1', hidden: true, extra: 1,
    description: 'Inspired by Somebody (someone/shell).' }));
  fs.rmSync(path.join(s.dir, 'PROVENANCE.md'));
  fs.rmSync(path.join(s.dir, 'LICENSE'));
  const r = checkTheme(s.dir);
  const e = rules(r);
  for (const want of ['manifest.community', 'manifest.author', 'manifest.license', 'manifest.version', 'manifest.hidden', 'license.file', 'provenance.credits']) assert.ok(e.includes(want), want);
  assert.ok(rules(r, 'warning').includes('manifest.unknown'));
});

test('check: listing.json (the styles catalog entry) is repository data, never checked or packaged', () => {
  const s = fresh();
  write(s.dir, 'listing.json', JSON.stringify({ categories: ['minimal'], description: { en: 'A', es: 'B', pt: 'C' }, points: { en: ['a'], es: ['b'], pt: ['c'] } }));
  const r = checkTheme(s.dir);
  assert.ok(!rules(r).includes('i18n.dictionary'));
  assert.ok(rules(r, 'info').includes('files.ignored'));
  assert.ok(!r.files.includes('listing.json'));
});

test('check: files — links, types, names, sizes, fake images', () => {
  const s = fresh();
  fs.symlinkSync('/etc/passwd', path.join(s.dir, 'assets-link'));
  write(s.dir, 'assets/logo.svg', '<svg/>');
  write(s.dir, 'assets/fake.png', 'not a png');
  write(s.dir, 'assets/my file.png', 'x');
  write(s.dir, 'tool.mjs', 'export {}');
  fs.writeFileSync(path.join(s.dir, 'big.js'), `export const x = 1;\n${'// pad\n'.repeat(50000)}`);
  write(s.dir, 'theme.bundle.js', 'prebuilt');
  write(s.dir, '.DS_Store', 'x');
  const r = checkTheme(s.dir);
  const e = rules(r);
  for (const want of ['files.link', 'files.type', 'files.image', 'files.name', 'files.size']) assert.ok(e.includes(want), want);
  assert.ok(rules(r, 'info').includes('files.ignored'));
  assert.ok(rules(r, 'warning').includes('files.hidden'));
  assert.ok(!r.files.includes('theme.bundle.js'));
});

test('check: translations — core languages, missing keys, placeholders, unknown language', () => {
  const s = fresh();
  fs.rmSync(path.join(s.dir, 'locales', 'pt.json'));
  edit(s.dir, 'locales/es.json', (j) => { const o = JSON.parse(j); delete o['bar.apps']; o['window.close'] = 'Cerrar {x}'; return JSON.stringify(o); });
  write(s.dir, 'locales/xx.json', '{}');
  const r = checkTheme(s.dir);
  const e = rules(r);
  for (const want of ['i18n.core', 'i18n.missing', 'i18n.placeholder', 'i18n.file']) assert.ok(e.includes(want), want);
});

test('check: a missing folder and a bad id', () => {
  assert.equal(checkTheme(path.join(tmp(), 'nope')).errors, 1);
  const d = path.join(tmp(), 'bad id!');
  fs.mkdirSync(d);
  assert.ok(rules(checkTheme(d)).includes('id'));
  const s = fresh();
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), id: 'no good!' }));
  assert.ok(rules(checkTheme(s.dir)).includes('id'));
});

test('check: the id is theme.json\'s, not the folder\'s (an unpacked in/ folder)', () => {
  const s = fresh();
  const inDir = path.join(tmp(), 'in');
  fs.cpSync(s.dir, inDir, { recursive: true });
  let r = checkTheme(inDir);
  assert.equal(r.theme, 'test-glass');
  assert.equal(r.idFrom, 'theme.json');
  assert.equal(r.errors, 0, JSON.stringify(r.findings.filter((f) => f.level === 'error')));
  assert.ok(!r.findings.some((f) => /theme-in\b/.test(f.message)));
  // no "id" in theme.json: the MANIFEST.json of a package, else the folder's name
  edit(inDir, 'theme.json', (j) => { const o = JSON.parse(j); delete o.id; return JSON.stringify(o); });
  write(inDir, 'MANIFEST.json', JSON.stringify({ kind: 'lordos-community-theme', id: 'test-glass' }));
  assert.equal(checkTheme(inDir).theme, 'test-glass');
  fs.rmSync(path.join(inDir, 'MANIFEST.json'));
  r = checkTheme(inDir);
  assert.equal(r.theme, 'in');
  assert.ok(r.findings.some((f) => f.rule === 'id' && f.level === 'info'));
  // the folder that holds an unpacked .zip's one folder
  const parent = tmp();
  fs.cpSync(s.dir, path.join(parent, 'test-glass'), { recursive: true });
  assert.equal(checkTheme(parent).theme, 'test-glass');
});

test('check: the CLI exits 0 on the scaffold, 1 on errors, 2 on bad usage', () => {
  const s = fresh();
  const run = (...a) => spawnSync(process.execPath, [path.join(KIT, 'scripts', 'check.mjs'), ...a], { encoding: 'utf8' });
  assert.equal(run(s.dir).status, 0);
  assert.equal(run(s.dir, '--strict').status, 1);       // the 35-language warning
  const j = JSON.parse(run(s.dir, '--json').stdout);
  assert.equal(j.errors, 0);
  write(s.dir, 'x.js', 'eval("1")');
  assert.equal(run(s.dir).status, 1);
  assert.equal(run().status, 2);
});

test('check: named imports against what LordOS gives a community theme (sdk/themeapi.js allowlist)', () => {
  const s = fresh();
  fixture(s.dir, 'components/Port.jsx', 'rn-port.jsx');
  const r = checkTheme(s.dir);
  const names = r.findings.filter((f) => f.rule === 'imports.name' && f.level === 'error').map((f) => /^(\w+) from/.exec(f.message)[1]);
  for (const n of ['Pressable', 'MaterialIcon', 'useSystemState', 'useSystemControls', 'useMediaSession', 'useSystemClock', 'registerTranslations', 'useFoo', 'nothing']) {
    assert.ok(names.includes(n), `${n} not refused: ${names}`);
  }
  assert.ok(!names.includes('View') && !names.includes('useState') && !names.includes('useBattery') && !names.includes('apps'));
  // SDK.useSystemClock through the namespace import, on its own line
  assert.ok(r.findings.some((f) => f.rule === 'imports.name' && f.line === 12 && /useSystemClock/.test(f.message)));
  // useBattery without "capabilities": ["battery"] gives null
  assert.ok(r.findings.some((f) => f.rule === 'manifest.capabilities' && f.level === 'warning' && /useBattery/.test(f.message)));
});

test('check: React Native components and props', () => {
  const s = fresh();
  fixture(s.dir, 'components/Port.jsx', 'rn-port.jsx');
  const r = checkTheme(s.dir);
  const props = r.findings.filter((f) => f.rule === 'rn.prop').map((f) => /<[\w.]+ (\w+)=/.exec(f.message)[1]);
  for (const p of ['onPress', 'inset', 'source', 'resizeMode', 'placeholderTextColor']) assert.ok(props.includes(p), `${p}: ${props}`);
  assert.ok(r.findings.some((f) => f.rule === 'rn.component' && /<Pressable>/.test(f.message)));
  assert.ok(r.findings.some((f) => f.rule === 'rn.component' && /StyleSheet\.create/.test(f.message)));
  assert.ok(rules(r, 'warning').includes('rn.style'));
  // a theme's own Pressable with its own onPress is not React Native's
  const t2 = fresh('Own Press');
  fixture(t2.dir, 'components/Fine.jsx', 'own-pressable.jsx');
  const r2 = checkTheme(t2.dir);
  assert.ok(!r2.findings.some((f) => f.rule.startsWith('rn.')), JSON.stringify(r2.findings.filter((f) => f.rule.startsWith('rn.'))));
});

test('gen-api: the facade\'s names, only those the SDK exports, the capabilities and react', () => {
  const e = generateApi(path.join(FIX, 'lordos-mini'));
  assert.equal(e.from.lordos, '9.9.9.1');
  assert.deepEqual(e.sdk, ['BatteryGlyph', 'Image', 'Layer', 'Text', 'View', 'WindowShell', 'direction', 'dock', 'settings', 'startShell', 't', 'useBattery']);
  assert.deepEqual(e.react, ['Fragment', 'createElement', 'default', 'useEffect', 'useState']);
  assert.deepEqual(e.capability, { useBattery: 'battery', BatteryGlyph: 'battery' });
  assert.equal(e.themec.parentImports, false, 'no themec.js: refused');
  assert.throws(() => facadeNames('const X = 1;', ''), /COMPONENTS not found/);
  // the release a theme is checked against: the newest not newer than its minLordOS
  const api = { releases: { '0.8.9.6.2': { sdk: ['a'] }, '0.9.1': { sdk: ['a', 'b'] } } };
  assert.equal(apiFor(api, '0.8.9.6.2').release, '0.8.9.6.2');
  assert.equal(apiFor(api, '0.9.5').release, '0.9.1');
  assert.equal(apiFor(api, '0.8.1').release, '0.8.9.6.2');
  assert.deepEqual(apiFor(api, '0.8.9.6.2').newer.map(([r]) => r), ['0.9.1']);
});

test('gen-api: the shipped list matches the LordOS checkout (when one is given)', { skip: !process.env.LORDOS_SRC && 'set LORDOS_SRC' }, () => {
  const live = generateApi(process.env.LORDOS_SRC);
  const shipped = apiFor(loadApi(), live.from.lordos).entry;
  const gone = shipped.sdk.filter((n) => !live.sdk.includes(n));
  const added = live.sdk.filter((n) => !shipped.sdk.includes(n));
  assert.deepEqual({ gone, added }, { gone: [], added: [] }, 'run node scripts/gen-api.mjs --lordos $LORDOS_SRC --release <version>');
});

test('check: the scaffold builds with LordOS\'s own compiler (when a checkout is given)', { skip: !process.env.LORDOS_SRC && 'set LORDOS_SRC' }, async () => {
  const s = fresh();
  const { loadThemec, readTheme } = await import(pathToFileURL(path.join(process.env.LORDOS_SRC, 'server', 'tests', 'community_theme_install.mjs')).href);
  const r = loadThemec().compile({ id: path.basename(s.dir), files: readTheme(s.dir) });
  assert.equal(r.report.ok, true, JSON.stringify(r.report.findings.filter((f) => f.level === 'error')));
});

test('check: files the code and theme.json name must be there, and be what LordOS loads', () => {
  const s = fresh();
  const png = fs.readFileSync(path.join(KIT, '.claude-plugin', 'icon.png'));
  fixture(s.dir, 'components/Assets.jsx', 'assets-refs.jsx');
  for (const f of ['assets/wallpapers/day.png', 'assets/icons/a.png', 'images/logo.png']) write(s.dir, f, png);
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), wallpaper: { default: 'assets/wallpapers/night.jpg' } }));
  const r = checkTheme(s.dir);
  const at = (rule) => r.findings.filter((f) => f.rule === rule).map((f) => `${f.file}:${f.line || ''}`);
  assert.deepEqual(at('assets.missing').sort(), ['components/Assets.jsx:10', 'components/Assets.jsx:4', 'theme.json:']);
  assert.deepEqual(at('assets.type').sort(), ['components/Assets.jsx:12', 'components/Assets.jsx:7', 'components/Assets.jsx:8']);
  assert.deepEqual(at('assets.outside'), ['components/Assets.jsx:9']);
  assert.ok(rules(r).includes('manifest.wallpaper'));
  assert.ok(r.findings.some((f) => f.rule === 'files.image' && f.level === 'warning' && f.file === 'images/logo.png'));
  assert.ok(!r.findings.some((f) => f.rule === 'i18n.literal' && /assets\//.test(f.message)), 'a file name is not visible text');
});

test('check: email, organization and capabilities are fields LordOS reads (sdk/thememeta.js, lord-themec)', () => {
  const s = fresh();
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), email: 'ana@example.org', organization: 'Ana Studio', capabilities: ['battery'],
    description: `${'A long sentence. '.repeat(12)}`.trim() }));
  let r = checkTheme(s.dir);
  const e = fresh('With Contact', { email: 'ana@example.org', organization: 'Ana Studio' });
  const em = JSON.parse(fs.readFileSync(path.join(e.dir, 'theme.json'), 'utf8'));
  assert.deepEqual([em.email, em.organization, Object.keys(em).indexOf('email')], ['ana@example.org', 'Ana Studio', Object.keys(em).indexOf('author') + 1]);
  assert.equal(checkTheme(e.dir).errors, 0);
  assert.ok(!r.findings.some((f) => f.rule === 'manifest.unknown'), JSON.stringify(r.findings.filter((f) => f.rule === 'manifest.unknown')));
  assert.ok(!rules(r).includes('manifest.description'), 'LordOS takes 240 characters');
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), email: 'not an address', organization: 'x'.repeat(61) }));
  r = checkTheme(s.dir);
  assert.ok(rules(r, 'warning').includes('manifest.email'));
  assert.ok(rules(r, 'warning').includes('manifest.organization'));
});

test('check: text hard-coded inside JSX expressions', () => {
  const s = fresh();
  fixture(s.dir, 'components/E.jsx', 'jsx-expr-text.jsx');
  const r = checkTheme(s.dir);
  const lines = r.findings.filter((f) => f.rule === 'i18n.literal' && f.level === 'error').map((f) => f.line);
  assert.deepEqual([...new Set(lines)].sort((a, b) => a - b), [4, 5, 6, 7, 8, 10], JSON.stringify(r.findings.filter((f) => f.rule === 'i18n.literal')));
});

test('check: text dictionaries in code and in .json data, and locales/ is required', () => {
  const s = fresh();
  fixture(s.dir, 'texts.js', 'text-tables.js');
  fixture(s.dir, 'data/texts.json', 'texts.json');
  const r = checkTheme(s.dir);
  const d = r.findings.filter((f) => f.rule === 'i18n.dictionary');
  assert.ok(d.some((f) => f.file === 'texts.js' && f.line === 2 && /en, es, pt/.test(f.message)), JSON.stringify(d));
  assert.ok(d.some((f) => f.file === 'texts.js' && f.line === 3 && /LABELS/.test(f.message)));
  assert.ok(!d.some((f) => /modes/.test(f.message)));
  assert.ok(d.some((f) => f.file === 'data/texts.json'));
  fs.rmSync(path.join(s.dir, 'locales'), { recursive: true });
  assert.ok(rules(checkTheme(s.dir)).includes('i18n.none'));
});

test('check: i18n.unused leaves out theme.json\'s labels, and its count matches its list', () => {
  const s = fresh();
  const ns = `theme-${path.basename(s.dir)}`;
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), options: [
    { key: 'glass', label: `${ns}.opt.glass`, hint: `${ns}.opt.hint`, toggle: true },
    { key: 'bar', label: `${ns}.opt.bar`, choices: [['top', `${ns}.opt.top`], ['side', `${ns}.opt.side`]] },
  ] }));
  const extra = { 'opt.glass': 'Glass', 'opt.hint': 'Blur', 'opt.bar': 'Bar', 'opt.top': 'Top', 'opt.side': 'Side' };
  for (let i = 1; i <= 12; i++) extra[`spare.k${i}`] = `Spare ${i}`;
  for (const l of ['en', 'es', 'pt']) edit(s.dir, `locales/${l}.json`, (j) => JSON.stringify({ ...JSON.parse(j), ...extra }));
  const u = checkTheme(s.dir).findings.find((f) => f.rule === 'i18n.unused');
  assert.ok(u, 'reported');
  assert.match(u.message, /^12 key\(s\)/);
  assert.ok(!/opt\./.test(u.message), u.message);
  const listed = u.message.split(': ').pop().split(' and ')[0].split(', ');
  assert.equal(listed.length + Number(/and (\d+) more/.exec(u.message)[1]), 12);
});

test('check: "../" imports follow lord-themec (0.8.9.6.2 accepts them inside the theme; a release that refuses them warns)', () => {
  const s = fresh();
  write(s.dir, 'components/Up.jsx', "import { makeTheme } from '../tokens.js';\nimport { Menu } from './../components/Menu.jsx';\nexport const Up = makeTheme && Menu;\n");
  let r = checkTheme(s.dir);
  assert.ok(!rules(r).includes('code.path'), JSON.stringify(r.findings.filter((f) => f.rule === 'code.path')));
  assert.ok(!rules(r).includes('imports.outside'));
  // an older release whose compiler refuses parent imports: refused there, fine from 0.8.9.6.2 on
  const api = loadApi();
  const base = api.releases['0.8.9.6.2'];
  const file = path.join(tmp(), 'api.json');
  fs.writeFileSync(file, JSON.stringify({ format: 1, releases: { '0.8.9.6.1': { ...base, themec: { parentImports: false } }, '0.8.9.6.2': base } }));
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), minLordOS: '0.8.9.6.1' }));
  r = checkTheme(s.dir, { apiFile: file });
  const p = r.findings.filter((f) => f.rule === 'code.path');
  assert.deepEqual(p.map((f) => f.line), [1], JSON.stringify(p));
  assert.match(p[0].message, /only from LordOS 0\.8\.9\.6\.2 on/);
  edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), minLordOS: '0.8.9.6.2' }));
  assert.ok(!rules(checkTheme(s.dir, { apiFile: file })).includes('code.path'));
  write(s.dir, 'components/Out.jsx', "import x from '../../x.js';\nexport default x;\n");
  assert.ok(rules(checkTheme(s.dir)).includes('imports.outside'));
});

test('check: lord-themec\'s code refusals (constructor, Reflect, Proxy, Symbol.for, __ names, self/top)', () => {
  const s = fresh();
  write(s.dir, 'x.js', ['class A { constructor() { this.a = 1; } }', 'const k = Reflect.ownKeys({});', 'const p = new Proxy({}, {});',
    "const y = Symbol.for('x');", 'const __hidden = 1;', 'const w = self.location;', 'export { A, k, p, y, __hidden, w };'].join('\n'));
  const e = rules(checkTheme(s.dir));
  for (const want of ['code.prototype', 'code.patch', 'code.proxy', 'code.symbol', 'code.internal', 'code.global']) assert.ok(e.includes(want), `${want}: ${e}`);
});

test('template: shortcuts in the documented keys form; combo is an error only where the facade drops keys', () => {
  const s = fresh();
  const idx = fs.readFileSync(path.join(s.dir, 'index.jsx'), 'utf8');
  assert.ok(!/\bcombo\s*:/.test(scan(idx).masked), 'no combo entries');
  assert.match(idx, /keys: \['Alt\+F4'\]/);
  assert.match(idx, /onSuperTap/);
  const r = checkTheme(s.dir);
  assert.ok(!r.findings.some((f) => f.rule.startsWith('shortcuts.')), JSON.stringify(r.findings.filter((f) => f.rule.startsWith('shortcuts.'))));
  fixture(s.dir, 'components/Keys.jsx', 'shortcuts-combo.jsx');
  const r2 = checkTheme(s.dir);
  assert.ok(r2.findings.some((f) => f.rule === 'shortcuts.combo' && f.level === 'warning' && f.line === 5));
  const k = r2.findings.filter((f) => f.rule === 'shortcuts.key');
  assert.deepEqual(k.map((f) => f.message.split("'")[1]), ['Shift+P']);
  // a release whose facade takes only combo (and drops keys): combo is an error and the table is noted as dead
  const api = loadApi();
  const file = path.join(tmp(), 'api.json');
  fs.writeFileSync(file, JSON.stringify({ format: 1, releases: { '0.8.9.6.2': { ...api.releases['0.8.9.6.2'], facade: { shortcuts: 'combo' } } } }));
  const r3 = checkTheme(s.dir, { apiFile: file });
  assert.ok(r3.findings.some((f) => f.rule === 'shortcuts.combo' && f.level === 'error' && f.line === 5));
  assert.ok(r3.findings.some((f) => f.rule === 'shortcuts.release' && f.level === 'info'));
});

test('provenance: PROVENANCE.md (LordOS-themes\' name); an older THIRD_PARTY.md is read and migrated', () => {
  const s = fresh();
  assert.ok(fs.existsSync(path.join(s.dir, 'PROVENANCE.md')) && !fs.existsSync(path.join(s.dir, 'THIRD_PARTY.md')));
  assert.ok(!checkTheme(s.dir).findings.some((f) => f.rule.startsWith('provenance.')));
  fs.renameSync(path.join(s.dir, 'PROVENANCE.md'), path.join(s.dir, 'THIRD_PARTY.md'));
  edit(s.dir, 'README.md', (t) => t.replace('PROVENANCE.md', 'THIRD_PARTY.md'));
  edit(s.dir, 'theme.json', (j) => { const o = JSON.parse(j); delete o.id; return JSON.stringify(o); });
  let r = checkTheme(s.dir);
  assert.ok(rules(r, 'warning').includes('provenance.rename'));
  assert.ok(!rules(r, 'warning').includes('provenance.file'), 'THIRD_PARTY.md still counts');
  assert.match(issueText(s.dir, {}).body, /Nothing: original work/);
  assert.equal(migrateTheme(s.dir, { dryRun: true }).length, 2);
  assert.ok(fs.existsSync(path.join(s.dir, 'THIRD_PARTY.md')), 'dry run changes nothing');
  assert.equal(migrateTheme(s.dir).length, 2);
  assert.ok(fs.existsSync(path.join(s.dir, 'PROVENANCE.md')));
  assert.match(fs.readFileSync(path.join(s.dir, 'README.md'), 'utf8'), /PROVENANCE\.md/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(s.dir, 'theme.json'), 'utf8')).id, 'test-glass');
  r = checkTheme(s.dir);
  assert.ok(!r.findings.some((f) => f.rule.startsWith('provenance.')));
  assert.deepEqual(migrateTheme(s.dir), []);
});

test('migrate: the id comes from the namespace the texts use, not a folder named otherwise', () => {
  const s = fresh();
  const other = path.join(path.dirname(s.dir), 'v111');
  fs.renameSync(s.dir, other);
  edit(other, 'theme.json', (j) => { const o = JSON.parse(j); delete o.id; return JSON.stringify(o); });
  assert.equal(idFromTexts(other), 'test-glass');
  assert.ok(migrateTheme(other).includes('theme.json: "id": "test-glass"'));
  assert.equal(JSON.parse(fs.readFileSync(path.join(other, 'theme.json'), 'utf8')).id, 'test-glass');
});

// ---------- zip + package ----------

test('zip: round trip, CRC, reproducible', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
  const entries = [{ name: 'a/x.txt', data: Buffer.from('hello '.repeat(100)) }, { name: 'a/y.bin', data: Buffer.from([0, 1, 2, 255]) }];
  const z1 = writeZip(entries), z2 = writeZip(entries);
  assert.ok(z1.equals(z2));
  const back = readZip(z1);
  assert.deepEqual(back.map((e) => e.name), ['a/x.txt', 'a/y.bin']);
  assert.ok(back[0].data.equals(entries[0].data));
  const unzip = spawnSync('unzip', ['-tq', '-'], { input: z1 });
  if (!unzip.error) {
    const f = path.join(tmp(), 't.zip');
    fs.writeFileSync(f, z1);
    assert.equal(spawnSync('unzip', ['-tq', f]).status, 0);
  }
});

test('package: source only, a manifest with SHA-256, refuses errors', () => {
  const s = fresh();
  write(s.dir, 'theme.bundle.js', 'built');
  write(s.dir, 'screenshots/en-dark-1-desktop.png', fs.readFileSync(path.join(KIT, '.claude-plugin', 'icon.png')));
  const p = packageTheme(s.dir);
  assert.ok(p.ok);
  const files = readZip(fs.readFileSync(p.file));
  const names = files.map((f) => f.name);
  assert.ok(names.includes('test-glass/MANIFEST.json'));
  assert.ok(names.includes('test-glass/index.jsx'));
  assert.ok(!names.some((n) => n.includes('theme.bundle.js') || n.includes('screenshots/')));
  const m = JSON.parse(files.find((f) => f.name.endsWith('MANIFEST.json')).data);
  assert.equal(m.kind, 'lordos-community-theme');
  assert.equal(m.files.length, names.length - 1);
  assert.equal(fs.readFileSync(`${p.file}.sha256`, 'utf8').split(' ')[0], p.sha256);
  const again = packageTheme(s.dir);
  assert.equal(again.sha256, p.sha256, 'reproducible');
  write(s.dir, 'x.js', 'eval("1")');
  assert.equal(packageTheme(s.dir).ok, false);
});

test('zip: refused for what lord-themec refuses; one folder named after the id, "community": true', () => {
  const s = fresh();
  const p = packageTheme(s.dir, { out: tmp() });
  assert.ok(p.ok);
  const good = fs.readFileSync(p.file);
  assert.equal(readThemeZip(good).id, 'test-glass');
  let r = checkArchive(p.file);
  assert.equal(r.errors, 0, JSON.stringify(r.findings.filter((f) => f.level === 'error')));
  assert.equal(r.theme, 'test-glass');
  const entries = readZip(good);
  const zipOf = (list) => { const f = path.join(tmp(), 'x.zip'); fs.writeFileSync(f, writeZip(list)); return f; };
  const why = (list) => checkArchive(zipOf(list)).findings[0].message;
  const one = { name: 'test-glass/theme.json', data: Buffer.from('{}') };
  assert.match(why([...entries, { name: 'other/x.md', data: Buffer.from('x') }]), /more than one folder at the top/);
  assert.match(why([...entries, { name: 'loose.md', data: Buffer.from('x') }]), /every file must be inside one folder/);
  assert.match(why([one, { name: 'test-glass/../x.md', data: Buffer.from('x') }]), /"\.\."/);
  assert.match(why([one, { name: '/abs.md', data: Buffer.from('x') }]), /absolute path/);
  assert.match(why([one, { name: 'test-glass\\x.md', data: Buffer.from('x') }]), /odd characters/);
  assert.match(why([one, one]), /a file twice/);
  assert.match(why([{ name: 'bad id!/theme.json', data: Buffer.from('{}') }]), /not a theme id/);
  // a link: the Unix mode in the central directory's external attributes
  const link = writeZip([one, { name: 'test-glass/l', data: Buffer.from('/etc/passwd') }]);
  for (let i = link.lastIndexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])); i >= 0; i = -1) link.writeUInt32LE((0o120777 << 16) >>> 0, i + 38);
  assert.match(readThemeZip(link).why, /links and special files/);
  // the folder and theme.json's id disagree; "community" missing
  const renamed = entries.map((e) => ({ name: e.name.replace(/^test-glass\//, 'other-name/'), data: e.data }));
  r = checkArchive(zipOf(renamed));
  assert.ok(r.findings.some((f) => f.rule === 'zip.id' && f.level === 'error'), JSON.stringify(r.findings.slice(0, 3)));
  const noCommunity = entries.map((e) => (e.name.endsWith('/theme.json') ? { name: e.name, data: Buffer.from(JSON.stringify({ ...JSON.parse(e.data), community: false })) } : e));
  assert.ok(rules(checkArchive(zipOf(noCommunity))).includes('manifest.community'));
  // the CLI takes a .zip
  const cli = spawnSync(process.execPath, [path.join(KIT, 'scripts', 'check.mjs'), zipOf([...entries, { name: 'other/x.md', data: Buffer.from('x') }])], { encoding: 'utf8' });
  assert.equal(cli.status, 1);
  assert.match(cli.stdout, /more than one folder at the top/);
  // one of LordOS's own ids
  const classic = entries.map((e) => ({ name: e.name.replace(/^test-glass\//, 'classic/'), data: e.name.endsWith('/theme.json') ? Buffer.from(JSON.stringify({ ...JSON.parse(e.data), id: 'classic' })) : e.data }));
  assert.ok(checkArchive(zipOf(classic)).findings.some((f) => f.rule === 'id' && /LordOS's own themes/.test(f.message)));
});

// ---------- publish ----------

test('publish: the issue has every section and sends nothing', () => {
  const s = fresh();
  write(s.dir, 'screenshots/en-dark-1-desktop.png', fs.readFileSync(path.join(KIT, '.claude-plugin', 'icon.png')));
  packageTheme(s.dir);
  const x = issueText(s.dir, { images: 'https://raw.githubusercontent.com/o/r/abc/screenshots', pkg: 'https://example.org/t.zip', source: 'https://github.com/o/r' });
  assert.equal(x.title, 'New desktop style: Test Glass');
  for (const h of ['## Screenshots', '## How to try it', '## Provenance', '## Check report', '## Tested']) assert.ok(x.body.includes(h), h);
  assert.ok(x.body.includes('screenshots/en-dark-1-desktop.png'));
  assert.ok(x.body.includes('development build'));
  assert.match(x.body, /SHA-256 `[0-9a-f]{64}`/);
  const y = issueText(s.dir, {});
  assert.ok(y.missing.images && y.missing.package);
});

// ---------- build (without a real checkout) ----------

test('build: copies source and locales into a checkout, never over an official theme', () => {
  const s = fresh();
  const src = tmp();
  for (const l of ['en', 'es', 'pt', 'ar']) fs.mkdirSync(path.join(src, 'assets', 'locales', l), { recursive: true });
  fs.mkdirSync(path.join(src, 'themes', 'classic'), { recursive: true });
  write(s.dir, 'theme.bundle.js', 'old');
  const r = installIntoCheckout(s.dir, src);
  assert.ok(fs.existsSync(path.join(src, 'themes', 'test-glass', 'index.jsx')));
  assert.ok(!fs.existsSync(path.join(src, 'themes', 'test-glass', 'theme.bundle.js')));
  assert.deepEqual(r.locales.sort(), ['en', 'es', 'pt']);
  assert.ok(fs.existsSync(path.join(src, 'assets', 'locales', 'es', 'theme-test-glass.json')));
  installIntoCheckout(s.dir, src);       // again: its own copy is replaced
  const clash = path.join(tmp(), 'anything');
  fs.cpSync(s.dir, clash, { recursive: true });
  edit(clash, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), id: 'classic' }));
  assert.throws(() => installIntoCheckout(clash, src), /wasn't put there/);
});

test('build, package: a hostile id in theme.json never becomes a path', () => {
  const src = tmp();
  for (const l of ['en', 'es', 'pt']) fs.mkdirSync(path.join(src, 'assets', 'locales', l), { recursive: true });
  fs.mkdirSync(path.join(src, 'themes'), { recursive: true });
  const victim = path.join(src, 'keep');
  write(victim, 'precious.txt', 'x');
  for (const bad of ['../keep', '../../x', '/tmp/x', 'a/b', '..', '', 'x'.repeat(27)]) {
    const s = fresh();
    edit(s.dir, 'theme.json', (j) => JSON.stringify({ ...JSON.parse(j), id: bad }));
    assert.throws(() => installIntoCheckout(s.dir, src), /not a theme id/, bad);
    assert.throws(() => installIntoCheckout(s.dir, src, { force: true }), /not a theme id/, `${bad} --force`);
    assert.ok(rules(checkTheme(s.dir)).includes('id'), bad);
    const out = tmp();
    assert.equal(packageTheme(s.dir, { out }).ok, false, bad);
    assert.deepEqual(fs.readdirSync(out), []);
  }
  assert.ok(fs.existsSync(path.join(victim, 'precious.txt')));
  // themes/<id> that is a link is never written through
  const s = fresh();
  fs.symlinkSync(victim, path.join(src, 'themes', 'test-glass'));
  assert.throws(() => installIntoCheckout(s.dir, src, { force: true }), /is a link/);
  assert.ok(fs.existsSync(path.join(victim, 'precious.txt')));
});

test('screenshot: staged as the package, installed as a community theme, the LordOS tree never written', () => {
  const s = fresh();
  write(s.dir, 'theme.bundle.js', 'old');
  write(s.dir, 'screenshots/en-dark-1-desktop.png', fs.readFileSync(path.join(KIT, '.claude-plugin', 'icon.png')));
  const inDir = path.join(tmp(), 'in');
  fs.cpSync(s.dir, inDir, { recursive: true });       // the folder's name doesn't matter: theme.json's id does
  const parent = tmp();
  const st = stageTheme(inDir, parent);
  assert.ok(st.ok);
  assert.equal(st.dir, path.join(parent, 'test-glass'));
  const staged = fs.readdirSync(st.dir, { recursive: true }).map(String);
  assert.ok(staged.includes('index.jsx') && staged.includes('theme.json'));
  assert.ok(!staged.some((f) => f.startsWith('screenshots') || f === 'theme.bundle.js'));
  write(inDir, 'x.js', 'eval("1")');
  assert.equal(stageTheme(inDir, tmp()).ok, false);
  // the script: LordOS's installer and lord-server-test --test-hooks; nothing written under the checkout
  const sh = fs.readFileSync(path.join(KIT, 'scripts', 'screenshot.sh'), 'utf8');
  const code = sh.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  assert.match(code, /community_theme_install\.mjs/);
  assert.match(code, /lord-server-test/);
  assert.match(code, /--test-hooks/);
  assert.ok(!/code-manifest|perf\/manifest|build\.mjs|themes\/zscene/.test(code), 'no bundle in the tree, no manifest rewrite');
  assert.ok(!/(>|rm -rf|mkdir -p|cp [^\n]*)\s*"\$SRC/.test(code.replace(/cp -rs "\$SRC\/assets"|cp --remove-destination "\$f"/g, '')), 'nothing written under $SRC');
  const run = spawnSync('sh', [path.join(KIT, 'scripts', 'screenshot.sh'), s.dir], { encoding: 'utf8', env: { ...process.env, LORDOS_SRC: '' } });
  assert.equal(run.status, 2);
});

test('screenshot: a real run in the community realm (with a built checkout)', { skip: !(process.env.LORDOS_SRC && process.env.KIT_SCREENSHOT) && 'set LORDOS_SRC and KIT_SCREENSHOT=1', timeout: 600000 }, () => {
  const s = fresh();
  const run = spawnSync('sh', [path.join(KIT, 'scripts', 'screenshot.sh'), s.dir, '--variants', 'en:dark'], { encoding: 'utf8' });
  if (run.status === 77) return;
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /community theme test-glass started in its own realm/);
  assert.ok(fs.existsSync(path.join(s.dir, 'screenshots', 'en-dark-1-desktop.png')));
});

// ---------- docs snapshot ----------

test('docs: the snapshot is there and consistent', () => {
  const ref = path.join(KIT, 'skills', 'lordos-wayland-reference', 'references');
  const snap = JSON.parse(fs.readFileSync(path.join(ref, 'SNAPSHOT.json'), 'utf8'));
  const conf = JSON.parse(fs.readFileSync(path.join(ref, 'data', 'wayland-conformance.json'), 'utf8'));
  assert.equal(conf.protocols.length, conf.summary.protocols);
  assert.equal(snap.conformance.protocols, conf.summary.protocols);
  assert.ok(fs.readFileSync(path.join(ref, 'conformance-summary.md'), 'utf8').includes(`${conf.summary.protocols} globals scored`));
  assert.throws(() => cutWayland('# nothing'), /missing/);
  assert.ok(cutWayland('x\n## Protocol table (generated)\nT\n## Conformance\nC\n## Next\nN').includes('C'));
  assert.ok(!cutWayland('x\n## Protocol table (generated)\nT\n## Conformance\nC\n## Next\nN').includes('## Next'));
});

test('misc: versions and languages', () => {
  assert.ok(compareVersions('0.8.9.6.2', '0.8.9.6.1+ws155') > 0);
  assert.equal(compareVersions('0.8.9.6.2', '0.8.9.6.2-beta'), 0);
  assert.equal(LANGUAGES.length, 35);
});

test('plugin: manifests and skill frontmatter', () => {
  const plugin = JSON.parse(fs.readFileSync(path.join(KIT, '.claude-plugin', 'plugin.json'), 'utf8'));
  const market = JSON.parse(fs.readFileSync(path.join(KIT, '.claude-plugin', 'marketplace.json'), 'utf8'));
  assert.equal(market.plugins[0].name, plugin.name);
  assert.equal(market.plugins[0].version, plugin.version);
  assert.equal(JSON.parse(fs.readFileSync(path.join(KIT, 'package.json'), 'utf8')).version, plugin.version);
  for (const d of fs.readdirSync(path.join(KIT, 'skills'))) {
    const text = fs.readFileSync(path.join(KIT, 'skills', d, 'SKILL.md'), 'utf8');
    const fm = /^---\nname: ([^\n]+)\ndescription: ([^\n]+)\n---\n/.exec(text);
    assert.ok(fm, `${d}: frontmatter`);
    assert.equal(fm[1], d);
    assert.ok(fm[2].length > 80 && fm[2].length < 1024, `${d}: description length ${fm[2].length}`);
    for (const ref of text.matchAll(/`(references\/[^`\s*]+\.(?:md|json))`/g)) assert.ok(fs.existsSync(path.join(KIT, 'skills', d, ref[1])), `${d}: ${ref[1]}`);
  }
});
