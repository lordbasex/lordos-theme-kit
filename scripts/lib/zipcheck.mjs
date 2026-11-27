// zipcheck.mjs — reads a theme's .zip the way lord-themec does (LordOS's server/src/themec/zipread.c, zip_read_theme),
// so a package the kit makes, or one someone sends, is refused here for the same reasons and with the same words:
// "the archive holds more than one folder at the top", a name with "..", a link, two entries with one name, …
//
//   readThemeZip(buffer) → { ok: true, id, files: [{ name, data }] }   names inside the theme's folder
//                        | { ok: false, why }
// Keep it in step with zipread.c: the same order of checks and the same limits (zipread.h).
import zlib from 'node:zlib';
import { crc32 } from './zip.mjs';

export const ZIP_FILES_MAX = 410;
export const ZIP_FILE_MAX = 5 * 1024 * 1024;
export const ZIP_TOTAL_MAX = 20 * 1024 * 1024;
export const ZIP_NAME_MAX = 200;

const idOk = (s) => /^[A-Za-z0-9_-]{1,26}$/.test(s);

// the entry's name as written: no control characters, "\", leading "/", "C:", empty, "." or ".." segment
function nameOk(b) {
  const n = b.length;
  if (!n || n > ZIP_NAME_MAX || b[0] === 0x2f) return false;
  if (n >= 2 && b[1] === 0x3a) return false;
  let seg = 0;
  for (let i = 0; i <= n; i++) {
    const c = i < n ? b[i] : 0x2f;
    if (i < n && (c < 0x20 || c === 0x7f || c === 0x5c)) return false;
    if (c === 0x2f) {
      const l = i - seg;
      if (l === 0 && i !== n) return false;
      if ((l === 1 && b[seg] === 0x2e) || (l === 2 && b[seg] === 0x2e && b[seg + 1] === 0x2e)) return false;
      seg = i + 1;
    }
  }
  return true;
}

export function readThemeZip(buf) {
  const no = (why) => ({ ok: false, why });
  const len = buf.length;
  if (len < 22) return no('not a .zip file');
  let eocd = -1;
  const lo = len > 65557 ? len - 65557 : 0;
  for (let i = len - 22; i >= lo; i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return no('not a .zip file');
  const e = eocd;
  if (buf.readUInt16LE(e + 4) || buf.readUInt16LE(e + 6) || buf.readUInt16LE(e + 8) !== buf.readUInt16LE(e + 10)) return no('multi-part archives are not accepted');
  const count = buf.readUInt16LE(e + 10), cdSize = buf.readUInt32LE(e + 12), cdOff = buf.readUInt32LE(e + 16);
  if (count === 0xffff || cdOff === 0xffffffff || cdSize === 0xffffffff) return no('Zip64 archives are not accepted');
  if (!count) return no('the archive is empty');
  if (count > ZIP_FILES_MAX) return no(`more than ${ZIP_FILES_MAX} entries`);
  if (cdOff > eocd || cdSize > eocd - cdOff) return no("the archive's directory is out of bounds");
  let id = '';
  const files = [];
  let pos = cdOff, total = 0;
  for (let k = 0; k < count; k++) {
    if (pos + 46 > cdOff + cdSize || buf.readUInt32LE(pos) !== 0x02014b50) return no('a bad directory entry');
    const c = pos;
    const madeBy = buf.readUInt16LE(c + 4), flags = buf.readUInt16LE(c + 8), method = buf.readUInt16LE(c + 10);
    const crc = buf.readUInt32LE(c + 16), csize = buf.readUInt32LE(c + 20), usize = buf.readUInt32LE(c + 24);
    const nlen = buf.readUInt16LE(c + 28), xlen = buf.readUInt16LE(c + 30), clen = buf.readUInt16LE(c + 32);
    const ext = buf.readUInt32LE(c + 38), loff = buf.readUInt32LE(c + 42);
    if (pos + 46 + nlen + xlen + clen > cdOff + cdSize) return no('a bad directory entry');
    const nameB = buf.subarray(c + 46, c + 46 + nlen);
    pos += 46 + nlen + xlen + clen;
    if (nameB.includes(0) || !nameOk(nameB)) return no('an entry\'s name is not allowed ("..", an absolute path or odd characters)');
    if (flags & 0x0001) return no('encrypted entries are not accepted');
    const name = nameB.toString('latin1');
    const isDir = name.endsWith('/');
    if ((madeBy >> 8) === 3) {
      const type = (ext >>> 16) & 0o170000;
      if (type && type !== 0o100000 && type !== 0o040000) return no('links and special files are not accepted');
      if (type === 0o040000 && !isDir) return no('a folder entry without its "/"');
    }
    // one folder at the top: the theme's id
    const slash = name.indexOf('/');
    if (slash < 0) return no('every file must be inside one folder named after the theme');
    const top = name.slice(0, slash);
    if (!idOk(top)) return no("the archive's folder is not a theme id (letters, digits, - and _, at most 26)");
    if (!id) id = top;
    else if (id !== top) return no('the archive holds more than one folder at the top');
    const rel = name.slice(slash + 1);
    if (isDir) { if (usize || csize) return no('a folder entry with data'); continue; }
    if (!rel) return no('a bad entry');
    if (files.some((f) => f.name === rel)) return no('the archive holds a file twice');
    if (method !== 0 && method !== 8) return no('only stored or deflated entries are accepted');
    if (usize > ZIP_FILE_MAX) return no(`a file is larger than ${ZIP_FILE_MAX} bytes`);
    total += usize;
    if (total > ZIP_TOTAL_MAX) return no(`more than ${ZIP_TOTAL_MAX} bytes in all`);
    if (method === 0 && csize !== usize) return no("a stored entry's sizes disagree");
    if (loff + 30 > cdOff || buf.readUInt32LE(loff) !== 0x04034b50) return no('a bad local header');
    const lnlen = buf.readUInt16LE(loff + 26), lxlen = buf.readUInt16LE(loff + 28);
    if (buf.readUInt16LE(loff + 8) !== method || lnlen !== nlen || !buf.subarray(loff + 30, loff + 30 + nlen).equals(nameB)) return no('local and central headers disagree');
    const doff = loff + 30 + lnlen + lxlen;
    if (doff > cdOff || csize > cdOff - doff) return no("an entry's data is out of bounds");
    let data;
    if (method === 0) data = Buffer.from(buf.subarray(doff, doff + usize));
    else {
      try { data = zlib.inflateRawSync(buf.subarray(doff, doff + csize), { maxOutputLength: Math.max(1, usize) }); } catch { return no("an entry doesn't inflate to its size"); }
      if (data.length !== usize) return no("an entry doesn't inflate to its size");
    }
    if (crc32(data) !== crc) return no("an entry's CRC-32 doesn't match");
    files.push({ name: rel, data });
  }
  if (!files.length) return no('the archive holds no files');
  return { ok: true, id, files };
}
