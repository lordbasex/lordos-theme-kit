// lex.mjs — a small JavaScript + JSX scanner for the static checks (no dependencies). It is not a parser: it finds
// comments, string literals, template text, regular expressions and JSX text, so the checks can look at code without
// being fooled by a URL in a comment or an apostrophe in a JSX sentence.
//
//   scan(src) → {
//     masked,     the source with comments, string and template contents, regex bodies and JSX text blanked out
//                 (same length, newlines kept, quotes kept), for searching code
//     strings,    [{ value, line, kind: 'string' | 'template' | 'jsxattr', attr?, inJsx? }]
//                 (inJsx: inside a {…} between JSX tags, <Text>{open ? 'Close' : 'Open'}</Text>)
//     jsxText,    [{ value, line }]   text between JSX tags
//     tags,       [{ name, line }]    JSX element names (<View …>, <sdk.Text>)
//     attrs,      [{ name, tag, line }] JSX attribute names, with their element's
//     comments,   [{ value, line }]
//     errors,     [{ line, message }] an unterminated string, comment or tag
//   }
const ID_START = /[A-Za-z_$\u0080-￿]/;
const ID_PART = /[A-Za-z0-9_$\u0080-￿]/;
// After these words an expression starts: a "/" opens a regex and a "<" opens JSX.
const EXPR_WORDS = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await', 'default', 'export']);

export function scan(src) {
  const n = src.length;
  const out = src.split('');
  const strings = [], jsxText = [], comments = [], errors = [], tags = [], attrs = [];
  let i = 0;
  let line = 1;
  // the last significant token: 'id' (identifier/number/keyword-that-ends-a-value), ')' or ']' end a value
  let prev = { t: 'start' };
  let jsxExpr = 0;      // inside how many {…} children of JSX elements

  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  const lineAt = (pos) => { let l = 1; for (let k = 0; k < pos; k++) if (src[k] === '\n') l++; return l; };
  const valueEnds = () => prev.t === 'id' || prev.t === ')' || prev.t === ']' || prev.t === '}v' || prev.t === 'str';
  const advance = (to) => { for (; i < to; i++) if (src[i] === '\n') line++; };

  function skipSpaceAndComments() {
    for (;;) {
      if (i >= n) return;
      const c = src[i];
      if (c === '\n') { line++; i++; continue; }
      if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v' || c === '﻿') { i++; continue; }
      if (c === '/' && src[i + 1] === '/') {
        const e = src.indexOf('\n', i); const end = e < 0 ? n : e;
        comments.push({ value: src.slice(i + 2, end), line });
        blank(i, end); i = end; continue;
      }
      if (c === '/' && src[i + 1] === '*') {
        const e = src.indexOf('*/', i + 2);
        const end = e < 0 ? n : e + 2;
        if (e < 0) errors.push({ line, message: 'unterminated comment' });
        comments.push({ value: src.slice(i + 2, e < 0 ? n : e), line });
        blank(i, end); advance(end); continue;
      }
      return;
    }
  }

  function readString(q, kind, attr) {
    const start = i, l = line;
    i++;
    let v = '';
    while (i < n && src[i] !== q) {
      if (src[i] === '\\' && kind !== 'jsxattr') { v += src[i] + (src[i + 1] || ''); i += 2; continue; }
      if (src[i] === '\n') { if (kind !== 'jsxattr') { errors.push({ line, message: 'unterminated string' }); break; } line++; }
      v += src[i]; i++;
    }
    blank(start + 1, i);
    i++;
    strings.push({ value: kind === 'jsxattr' ? v : unescape(v), raw: v, line: l, pos: start, end: i, kind, attr, inJsx: jsxExpr > 0 && kind !== 'jsxattr' });
    prev = { t: 'str' };
  }

  function readTemplate() {
    i++;
    let segStart = i, l = line, v = '';
    const pos = i - 1, l0 = line;
    let whole = '', dynamic = false;
    const inJsx = jsxExpr > 0;
    const done = () => strings.push({ value: unescape(whole), raw: whole, line: l0, pos, end: i + 1, kind: 'template', dynamic, inJsx });
    while (i < n) {
      const c = src[i];
      if (c === '\\') { v += c + (src[i + 1] || ''); i += 2; continue; }
      if (c === '`') { blank(segStart, i); whole += v; done(); i++; prev = { t: 'str' }; return; }
      if (c === '$' && src[i + 1] === '{') {
        blank(segStart, i);
        whole += `${v}\${…}`; dynamic = true;
        i += 2; prev = { t: 'start' };
        code('}');
        i++; segStart = i; l = line; v = ''; continue;
      }
      if (c === '\n') line++;
      v += c; i++;
    }
    errors.push({ line, message: 'unterminated template literal' });
  }

  function readRegex() {
    const start = i;
    i++;
    let cls = false;
    while (i < n) {
      const c = src[i];
      if (c === '\\') { i += 2; continue; }
      if (c === '\n') { errors.push({ line, message: 'unterminated regular expression' }); break; }
      if (c === '[') cls = true; else if (c === ']') cls = false;
      else if (c === '/' && !cls) break;
      i++;
    }
    blank(start + 1, i);
    i++;
    while (i < n && ID_PART.test(src[i])) i++;
    prev = { t: 'id' };
  }

  function readIdent() {
    const s = i;
    while (i < n && ID_PART.test(src[i])) i++;
    const w = src.slice(s, i);
    prev = EXPR_WORDS.has(w) ? { t: 'op' } : { t: 'id', w };
  }

  // JSX: an element starting at src[i] === '<'
  function jsxElement() {
    i++;
    skipSpaceAndComments();
    if (src[i] === '>') { i++; jsxChildren(); return; }      // <> fragment
    // tag name
    const t0 = i;
    while (i < n && /[A-Za-z0-9_$.:-]/.test(src[i])) i++;
    const tag = src.slice(t0, i);
    if (tag) tags.push({ name: tag, line });
    // attributes
    for (;;) {
      skipSpaceAndComments();
      if (i >= n) { errors.push({ line, message: 'unterminated JSX tag' }); return; }
      const c = src[i];
      if (c === '/' && src[i + 1] === '>') { i += 2; return; }
      if (c === '>') { i++; jsxChildren(); return; }
      if (c === '{') { i++; prev = { t: 'start' }; code('}'); i++; continue; }      // {...spread}
      const s = i;
      while (i < n && /[A-Za-z0-9_$:-]/.test(src[i])) i++;
      const name = src.slice(s, i);
      if (!name) { i++; continue; }
      attrs.push({ name, tag, line });
      skipSpaceAndComments();
      if (src[i] === '=') {
        i++; skipSpaceAndComments();
        if (src[i] === '"' || src[i] === "'") readString(src[i], 'jsxattr', name);
        else if (src[i] === '{') { i++; prev = { t: 'start' }; const before = strings.length; const outer = jsxExpr; jsxExpr = 0; code('}'); jsxExpr = outer; for (let k = before; k < strings.length; k++) if (!strings[k].attr) strings[k].attr = name; i++; }
        else if (src[i] === '<') jsxElement();
      }
    }
  }

  function jsxChildren() {
    let s = i, l = line;
    const flush = () => {
      const v = src.slice(s, i);
      if (v.trim()) jsxText.push({ value: v.replace(/\s+/g, ' ').trim(), pos: s, line: l + (v.match(/^\s*/)[0].split('\n').length - 1) });
      blank(s, i);
    };
    while (i < n) {
      const c = src[i];
      if (c === '<') {
        flush();
        if (src[i + 1] === '/') {      // closing tag
          const e = src.indexOf('>', i);
          if (e < 0) { errors.push({ line, message: 'unterminated JSX closing tag' }); i = n; return; }
          advance(e + 1); prev = { t: ')' }; return;
        }
        jsxElement(); s = i; l = line; continue;
      }
      if (c === '{') { flush(); i++; prev = { t: 'start' }; jsxExpr++; code('}'); jsxExpr--; i++; s = i; l = line; continue; }
      if (c === '\n') line++;
      i++;
    }
    errors.push({ line, message: 'unterminated JSX element' });
  }

  // Code until the closing character `until` at depth 0 (or the end).
  function code(until) {
    let depth = 0;
    while (i < n) {
      skipSpaceAndComments();
      if (i >= n) return;
      const c = src[i];
      if (until && depth === 0 && c === until) return;
      if (c === '"' || c === "'") { readString(c, 'string'); continue; }
      if (c === '`') { readTemplate(); continue; }
      if (ID_START.test(c)) { readIdent(); continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) { while (i < n && /[0-9A-Za-z_.]/.test(src[i])) i++; prev = { t: 'id' }; continue; }
      if (c === '/') { if (valueEnds()) { i++; prev = { t: 'op' }; } else readRegex(); continue; }
      if (c === '<' && !valueEnds() && /[A-Za-z>_$]/.test(src[i + 1] || '')) { jsxElement(); prev = { t: ')' }; continue; }
      if (c === '(' || c === '[' || c === '{') { depth++; i++; prev = { t: 'op' }; continue; }
      if (c === ')' || c === ']' || c === '}') {
        depth--; i++;
        prev = { t: c === '}' ? 'op' : c };
        if (depth < 0) depth = 0;
        continue;
      }
      if (c === '=' && src[i + 1] === '>') { i += 2; prev = { t: 'op' }; continue; }
      if ((c === '+' || c === '-') && src[i + 1] === c) { i += 2; continue; }     // ++ and -- keep what came before
      i++; prev = { t: 'op' };
    }
  }

  code(null);
  return { masked: out.join(''), strings, jsxText, comments, errors, tags, attrs, lineAt };
}

function unescape(s) {
  return s.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (m, e) => {
    if (e[0] === 'u' && e[1] === '{') return String.fromCodePoint(parseInt(e.slice(2, -1), 16));
    if (e[0] === 'u' && e.length === 5) return String.fromCharCode(parseInt(e.slice(1), 16));
    if (e[0] === 'x' && e.length === 3) return String.fromCharCode(parseInt(e.slice(1), 16));
    return { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0', '\n': '' }[e] ?? e;
  });
}
