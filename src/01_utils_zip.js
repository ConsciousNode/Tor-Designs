// ============================================================================
// STAGE 1: UTILITIES, UNITS, MATRICES, ZIP & BINARY HELPERS
// ============================================================================
'use strict';

const TOR_VERSION = '1.2.1'; // Neon's round 2 build plus the studio patches P1-P16 listed in PATCHES.md
const PT_PER_IN = 72;
const PT_PER_MM = 72 / 25.4;
const PT_PER_PICA = 12;

// Seeded PRNG (Mulberry32) for deterministic operations
function createPRNG(seed) {
  let a = seed >>> 0;
  return function() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function uid(prefix = 'u') {
  if (!uid._n) uid._n = 1000;
  uid._n += 1;
  return prefix + uid._n.toString(36);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function round4(v) {
  return Math.round(v * 10000) / 10000;
}

// ----------------------------------------------------------------------------
// Unit Parsing & Formatting (points internal, default UI inches)
// Accepts: 1.5in, 12mm, 1p6, 14pt, 2+1/8, 6.625 - 0.25, etc.
// ----------------------------------------------------------------------------
const Units = {
  toPoints(val, defaultUnit = 'in') {
    if (typeof val === 'number') {
      return isFinite(val) ? val * Units.factor(defaultUnit) : 0;
    }
    const raw = String(val || '').trim().toLowerCase();
    if (!raw) return 0;

    // Pica notation like "1p6" or "1p6.5" or "2p"
    const picaRe = /^([+-]?\d+(?:\.\d+)?)p(\d+(?:\.\d+)?)?$/;
    const pm = raw.match(picaRe);
    if (pm) {
      const picas = parseFloat(pm[1]);
      const pts = pm[2] ? parseFloat(pm[2]) : 0;
      return (picas < 0 ? -1 : 1) * (Math.abs(picas) * 12 + pts);
    }

    // Tokenize simple arithmetic with optional unit suffixes on terms or at end
    // Replace unit suffixes inside expression with multiplication factors
    let expr = raw.replace(/\s+/g, '');
    // Check if there is a trailing unit for the whole expression when no internal units exist
    let globalUnit = defaultUnit;
    const hasInternalUnits = /\d(in|mm|cm|pt|pc)\b/.test(expr);
    if (!hasInternalUnits) {
      const um = expr.match(/(in|mm|cm|pt|pc|")$/);
      if (um) {
        globalUnit = um[1] === '"' ? 'in' : um[1];
        expr = expr.slice(0, -um[1].length);
      }
      const num = Units.evalArith(expr);
      return num * Units.factor(globalUnit);
    } else {
      // Convert each number+unit token to points
      expr = expr.replace(/(\d+(?:\.\d+)?)(in|mm|cm|pt|pc|")/g, (_, n, u) => {
        const unit = u === '"' ? 'in' : u;
        return String(parseFloat(n) * Units.factor(unit));
      });
      return Units.evalArith(expr);
    }
  },

  factor(unit) {
    switch (unit) {
      case 'in': case '"': return PT_PER_IN;
      case 'mm': return PT_PER_MM;
      case 'cm': return PT_PER_MM * 10;
      case 'pc': case 'p': return PT_PER_PICA;
      case 'pt': default: return 1;
    }
  },

  evalArith(expr) {
    // Safe recursive-descent arithmetic evaluator (+, -, *, /, parentheses)
    let pos = 0;
    const s = expr;
    function skip() { while (pos < s.length && s[pos] === ' ') pos++; }
    function parseExpr() {
      let left = parseTerm();
      while (pos < s.length) {
        skip();
        const ch = s[pos];
        if (ch === '+') { pos++; left += parseTerm(); }
        else if (ch === '-') { pos++; left -= parseTerm(); }
        else break;
      }
      return left;
    }
    function parseTerm() {
      let left = parseFactor();
      while (pos < s.length) {
        skip();
        const ch = s[pos];
        if (ch === '*') { pos++; left *= parseFactor(); }
        else if (ch === '/') { pos++; const d = parseFactor(); left = d !== 0 ? left / d : 0; }
        else break;
      }
      return left;
    }
    function parseFactor() {
      skip();
      if (s[pos] === '+') { pos++; return parseFactor(); }
      if (s[pos] === '-') { pos++; return -parseFactor(); }
      if (s[pos] === '(') {
        pos++;
        const v = parseExpr();
        if (s[pos] === ')') pos++;
        return v;
      }
      const start = pos;
      while (pos < s.length && /[\d.]/.test(s[pos])) pos++;
      if (pos === start) return 0;
      return parseFloat(s.slice(start, pos)) || 0;
    }
    const res = parseExpr();
    return isFinite(res) ? res : 0;
  },

  fromPoints(pt, unit = 'in') {
    if (unit === 'pc') {
      const neg = pt < 0 ? '-' : '';
      const a = Math.abs(pt);
      const p = Math.floor(a / 12);
      const r = Math.round((a - p * 12) * 100) / 100;
      return `${neg}${p}p${r}`;
    }
    const v = pt / Units.factor(unit);
    const dec = unit === 'pt' ? 1 : (unit === 'mm' ? 2 : 3);
    return `${Number(v.toFixed(dec))} ${unit}`;
  },

  fromPointsNum(pt, unit = 'in') {
    return pt / Units.factor(unit);
  }
};

// ----------------------------------------------------------------------------
// 2D Affine Matrix [a, b, c, d, tx, ty]
// Matches IDML convention: x' = a*x + c*y + tx, y' = b*x + d*y + ty
// ----------------------------------------------------------------------------
const Mat = {
  id() { return [1, 0, 0, 1, 0, 0]; },
  parse(s) {
    if (!s) return [1, 0, 0, 1, 0, 0];
    const parts = String(s).trim().split(/\s+/).map(Number);
    return parts.length === 6 && parts.every(isFinite) ? parts : [1, 0, 0, 1, 0, 0];
  },
  format(m) {
    return m.map(v => Number(v.toFixed(6))).join(' ');
  },
  mul(p, c) {
    // apply c first, then p
    const [a, b, cc, d, e, f] = c;
    const [A, B, C, D, G, H] = p;
    return [
      A * a + C * b,
      B * a + D * b,
      A * cc + C * d,
      B * cc + D * d,
      A * e + C * f + G,
      B * e + D * f + H
    ];
  },
  apply(m, x, y) {
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  },
  inv(m) {
    const [a, b, c, d, tx, ty] = m;
    const det = a * d - b * c;
    if (Math.abs(det) < 1e-12) return [1, 0, 0, 1, 0, 0];
    const id = 1 / det;
    return [
      d * id, -b * id, -c * id, a * id,
      (c * ty - d * tx) * id,
      (b * tx - a * ty) * id
    ];
  },
  translate(tx, ty) { return [1, 0, 0, 1, tx, ty]; },
  scale(sx, sy) { return [sx, 0, 0, sy, 0, 0]; },
  rotate(deg) {
    const r = deg * Math.PI / 180;
    const cos = Math.cos(r), sin = Math.sin(r);
    return [cos, sin, -sin, cos, 0, 0];
  },
  shear(deg) {
    const t = Math.tan(deg * Math.PI / 180);
    return [1, 0, t, 1, 0, 0];
  }
};

// ----------------------------------------------------------------------------
// Deterministic Canonical JSON (for M1: Save -> Open -> Save identical JSON)
// ----------------------------------------------------------------------------
function canonicalJSON(obj) {
  function sortVal(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(sortVal);
    const out = {};
    for (const k of Object.keys(v).sort()) {
      if (v[k] !== undefined) out[k] = sortVal(v[k]);
    }
    return out;
  }
  return JSON.stringify(sortVal(obj), null, 2);
}

// ----------------------------------------------------------------------------
// Base64 & UTF-8 helpers
// ----------------------------------------------------------------------------
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8');

function bytesToBase64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function xmlEscape(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ----------------------------------------------------------------------------
// Pure-JS ZIP Reader & Writer (STORE + DEFLATE via Streams / pure-JS fallback)
// ----------------------------------------------------------------------------
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}

async function rawDeflate(bytes) {
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter();
    w.write(bytes);
    w.close();
    const res = new Response(cs.readable);
    return new Uint8Array(await res.arrayBuffer());
  }
  return null; // caller falls back to STORE
}

async function zlibDeflate(bytes) {
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('deflate');
    const w = cs.writable.getWriter();
    w.write(bytes);
    w.close();
    const res = new Response(cs.readable);
    return new Uint8Array(await res.arrayBuffer());
  }
  // Minimal uncompressed zlib wrapper fallback
  const blocks = [];
  let offset = 0;
  const maxBlock = 65535;
  blocks.push(new Uint8Array([0x78, 0x01]));
  while (offset < bytes.length || offset === 0) {
    const len = Math.min(maxBlock, bytes.length - offset);
    const isFinal = (offset + len >= bytes.length) ? 1 : 0;
    const hdr = new Uint8Array(5);
    hdr[0] = isFinal;
    hdr[1] = len & 0xFF; hdr[2] = (len >>> 8) & 0xFF;
    const nlen = (~len) & 0xFFFF;
    hdr[3] = nlen & 0xFF; hdr[4] = (nlen >>> 8) & 0xFF;
    blocks.push(hdr, bytes.subarray(offset, offset + len));
    offset += len;
    if (bytes.length === 0) break;
  }
  // Adler32
  let s1 = 1, s2 = 0;
  for (let i = 0; i < bytes.length; i++) {
    s1 = (s1 + bytes[i]) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  const adler = new Uint8Array([(s2 >>> 8) & 0xFF, s2 & 0xFF, (s1 >>> 8) & 0xFF, s1 & 0xFF]);
  blocks.push(adler);
  const total = blocks.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const b of blocks) { out.set(b, pos); pos += b.length; }
  return out;
}

async function rawInflate(bytes) {
  if (typeof DecompressionStream !== 'undefined') {
    try {
      const ds = new DecompressionStream('deflate-raw');
      const w = ds.writable.getWriter();
      const writeP = w.write(bytes).then(() => w.close()).catch(() => {});
      const res = new Response(ds.readable);
      const buf = await res.arrayBuffer();
      await writeP;
      return new Uint8Array(buf);
    } catch (e) {
      throw new Error('Corrupt or truncated deflate stream: ' + e.message);
    }
  }
  throw new Error('Browser does not support DecompressionStream deflate-raw');
}

async function zlibInflate(bytes) {
  if (typeof DecompressionStream !== 'undefined') {
    try {
      const ds = new DecompressionStream('deflate');
      const w = ds.writable.getWriter();
      const writeP = w.write(bytes).then(() => w.close()).catch(() => {});
      const res = new Response(ds.readable);
      const buf = await res.arrayBuffer();
      await writeP;
      return new Uint8Array(buf);
    } catch (e) {
      throw new Error('Corrupt zlib stream: ' + e.message);
    }
  }
  throw new Error('Browser does not support DecompressionStream deflate');
}

const ZipEngine = {
  async read(arrayBuffer, fileName = 'archive') {
    if (!arrayBuffer || arrayBuffer.byteLength < 22) {
      throw new Error(`${fileName}: file is empty or too small to be a valid ZIP archive.`);
    }
    const u8 = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);
    // Find EOCD signature 0x06054b50 from end
    let eocd = -1;
    const minPos = Math.max(0, u8.length - 65557);
    for (let i = u8.length - 22; i >= minPos; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) {
      throw new Error(`${fileName}: missing ZIP end-of-central-directory record (truncated or not a ZIP).`);
    }
    const entryCount = dv.getUint16(eocd + 10, true);
    const cdSize = dv.getUint32(eocd + 12, true);
    const cdOffset = dv.getUint32(eocd + 16, true);
    if (cdOffset + cdSize > u8.length) {
      throw new Error(`${fileName}: ZIP central directory extends past end of file (truncated).`);
    }

    const files = new Map();
    let pos = cdOffset;
    for (let idx = 0; idx < entryCount; idx++) {
      if (pos + 46 > u8.length || dv.getUint32(pos, true) !== 0x02014b50) {
        throw new Error(`${fileName}: invalid ZIP central directory header at entry ${idx}.`);
      }
      const method = dv.getUint16(pos + 10, true);
      const expectedCrc = dv.getUint32(pos + 16, true);
      const compSize = dv.getUint32(pos + 20, true);
      const uncompSize = dv.getUint32(pos + 24, true);
      const nameLen = dv.getUint16(pos + 28, true);
      const extraLen = dv.getUint16(pos + 30, true);
      const commentLen = dv.getUint16(pos + 32, true);
      const localOffset = dv.getUint32(pos + 42, true);
      const name = textDecoder.decode(u8.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      if (name.endsWith('/')) continue; // directory entry
      if (localOffset + 30 > u8.length || dv.getUint32(localOffset, true) !== 0x04034b50) {
        throw new Error(`${fileName}: corrupt local file header for "${name}".`);
      }
      const lNameLen = dv.getUint16(localOffset + 26, true);
      const lExtraLen = dv.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      if (dataStart + compSize > u8.length) {
        throw new Error(`${fileName}: entry "${name}" is truncated.`);
      }
      const raw = u8.subarray(dataStart, dataStart + compSize);
      let data;
      if (method === 0) {
        data = new Uint8Array(raw);
      } else if (method === 8) {
        data = await rawInflate(raw);
      } else {
        throw new Error(`${fileName}: unsupported ZIP compression method ${method} for "${name}".`);
      }
      if (data.length !== uncompSize) {
        throw new Error(`${fileName}: size mismatch for "${name}" (expected ${uncompSize}, got ${data.length}).`);
      }
      if (expectedCrc !== 0 && crc32(data) !== expectedCrc) {
        throw new Error(`${fileName}: CRC32 checksum failed for "${name}" (corrupt file).`);
      }
      files.set(name, data);
    }
    return files;
  },

  async write(entries) {
    // entries: Array of { name: string, data: Uint8Array|string, compress?: boolean }
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = textEncoder.encode(entry.name);
      const rawData = typeof entry.data === 'string'
        ? textEncoder.encode(entry.data)
        : (entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data));
      const crc = crc32(rawData);
      let method = 0;
      let compData = rawData;
      if (entry.compress !== false && rawData.length > 64) {
        const d = await rawDeflate(rawData);
        if (d && d.length < rawData.length) {
          method = 8;
          compData = d;
        }
      }

      const lfh = new Uint8Array(30 + nameBytes.length);
      const ldv = new DataView(lfh.buffer);
      ldv.setUint32(0, 0x04034b50, true);
      ldv.setUint16(4, 20, true); // version needed
      ldv.setUint16(6, 0x0800, true); // UTF-8 flag
      ldv.setUint16(8, method, true);
      ldv.setUint16(10, 0, true); // time
      ldv.setUint16(12, 0x5421, true); // fixed date for determinism
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, compData.length, true);
      ldv.setUint32(22, rawData.length, true);
      ldv.setUint16(26, nameBytes.length, true);
      ldv.setUint16(28, 0, true);
      lfh.set(nameBytes, 30);

      localParts.push(lfh, compData);

      const cdh = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(cdh.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, method, true);
      cdv.setUint16(12, 0, true);
      cdv.setUint16(14, 0x5421, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, compData.length, true);
      cdv.setUint32(24, rawData.length, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint16(30, 0, true);
      cdv.setUint16(32, 0, true);
      cdv.setUint16(34, 0, true);
      cdv.setUint16(36, 0, true);
      cdv.setUint32(38, 0, true);
      cdv.setUint32(42, offset, true);
      cdh.set(nameBytes, 46);

      centralParts.push(cdh);
      offset += lfh.length + compData.length;
    }

    const cdSize = centralParts.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(4, 0, true);
    edv.setUint16(6, 0, true);
    edv.setUint16(8, entries.length, true);
    edv.setUint16(10, entries.length, true);
    edv.setUint32(12, cdSize, true);
    edv.setUint32(16, offset, true);
    edv.setUint16(20, 0, true);

    const total = offset + cdSize + 22;
    const out = new Uint8Array(total);
    let pos = 0;
    for (const p of localParts) { out.set(p, pos); pos += p.length; }
    for (const p of centralParts) { out.set(p, pos); pos += p.length; }
    out.set(eocd, pos);
    return out;
  }
};
