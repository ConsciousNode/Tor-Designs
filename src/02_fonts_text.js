// ============================================================================
// STAGE 2: FONT PARSER (TTF/OTF), HYPHENATION (LIANG), & TEXT COMPOSER
// ============================================================================
'use strict';

// ----------------------------------------------------------------------------
// Pure-JS OpenType / TrueType Font Parser (glyf & CFF, cmap, hmtx, kern, GPOS, GSUB)
// ----------------------------------------------------------------------------
const FontParser = {
  parse(arrayBuffer, fileName = 'font.ttf') {
    if (!arrayBuffer || arrayBuffer.byteLength < 12) {
      throw new Error(`${fileName}: file is empty or too small to be a valid font.`);
    }
    const bytes = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);
    const sfnt = dv.getUint32(0, false);
    const isTTF = sfnt === 0x00010000 || sfnt === 0x74727565; // 1.0 or 'true'
    const isOTF = sfnt === 0x4F54544F; // 'OTTO'
    if (!isTTF && !isOTF) {
      throw new Error(`${fileName}: unsupported font signature 0x${sfnt.toString(16)} (expected TrueType or OpenType CFF).`);
    }
    const numTables = dv.getUint16(4, false);
    if (12 + numTables * 16 > bytes.length) {
      throw new Error(`${fileName}: truncated font table directory.`);
    }
    const tables = {};
    for (let i = 0; i < numTables; i++) {
      const off = 12 + i * 16;
      const tag = String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]);
      const offset = dv.getUint32(off + 8, false);
      const length = dv.getUint32(off + 12, false);
      if (offset + length > bytes.length) {
        throw new Error(`${fileName}: font table "${tag}" is truncated.`);
      }
      tables[tag] = { offset, length };
    }
    if (!tables.head || !tables.hhea || !tables.maxp || !tables.hmtx || !tables.cmap) {
      throw new Error(`${fileName}: missing required OpenType tables (head/hhea/maxp/hmtx/cmap).`);
    }

    // head
    const headOff = tables.head.offset;
    const unitsPerEm = dv.getUint16(headOff + 18, false) || 1000;
    const xMin = dv.getInt16(headOff + 36, false);
    const yMin = dv.getInt16(headOff + 38, false);
    const xMax = dv.getInt16(headOff + 40, false);
    const yMax = dv.getInt16(headOff + 42, false);
    const indexToLocFormat = dv.getInt16(headOff + 50, false);

    // hhea
    const hheaOff = tables.hhea.offset;
    const ascender = dv.getInt16(hheaOff + 4, false);
    const descender = dv.getInt16(hheaOff + 6, false);
    const lineGap = dv.getInt16(hheaOff + 8, false);
    const numOfLongHorMetrics = dv.getUint16(hheaOff + 34, false);

    // maxp
    const numGlyphs = dv.getUint16(tables.maxp.offset + 4, false);

    // hmtx
    const hmtxOff = tables.hmtx.offset;
    const advances = new Uint16Array(numGlyphs);
    const lsbs = new Int16Array(numGlyphs);
    let lastAdv = 0;
    for (let g = 0; g < numGlyphs; g++) {
      if (g < numOfLongHorMetrics) {
        const p = hmtxOff + g * 4;
        lastAdv = dv.getUint16(p, false);
        advances[g] = lastAdv;
        lsbs[g] = dv.getInt16(p + 2, false);
      } else {
        advances[g] = lastAdv;
        const p = hmtxOff + numOfLongHorMetrics * 4 + (g - numOfLongHorMetrics) * 2;
        lsbs[g] = p + 2 <= bytes.length ? dv.getInt16(p, false) : 0;
      }
    }

    // OS/2 (optional)
    let capHeight = Math.round(ascender * 0.72);
    let weightClass = 400;
    let isItalic = false;
    if (tables['OS/2'] && tables['OS/2'].length >= 68) {
      const o = tables['OS/2'].offset;
      weightClass = dv.getUint16(o + 4, false);
      const fsSel = dv.getUint16(o + 62, false);
      isItalic = (fsSel & 1) !== 0;
      const ver = dv.getUint16(o, false);
      if (ver >= 2 && tables['OS/2'].length >= 90) {
        const ch = dv.getInt16(o + 88, false);
        if (ch > 0) capHeight = ch;
      }
    }

    // name
    const names = FontParser._parseName(dv, bytes, tables.name);
    const family = names.preferredFamily || names.family || fileName.replace(/\.[^.]+$/, '');
    const style = names.preferredSubfamily || names.subfamily || (weightClass >= 600 ? (isItalic ? 'Bold Italic' : 'Bold') : (isItalic ? 'Italic' : 'Regular'));
    const psName = (names.postScript || `${family}-${style}`).replace(/[^A-Za-z0-9_-]/g, '');

    // cmap
    const cmap = FontParser._parseCmap(dv, tables.cmap);

    // kern & GPOS pair kerning
    const kerning = new Map(); // key: (g1 << 16) | g2 -> value in font units
    if (tables.kern) FontParser._parseKern(dv, tables.kern, kerning);
    if (tables.GPOS) FontParser._parseGPOS(dv, tables.GPOS, kerning);

    // GSUB standard ligatures
    const ligatures = new Map(); // key: "g1,g2" or "g1,g2,g3" -> ligature gid
    if (tables.GSUB) FontParser._parseGSUB(dv, tables.GSUB, ligatures);

    // Reverse map gid -> unicode (first codepoint)
    const gidToChar = new Map();
    for (const [cp, gid] of cmap.entries()) {
      if (!gidToChar.has(gid)) gidToChar.set(gid, cp);
    }

    return {
      family,
      style,
      psName,
      fileName,
      isCFF: isOTF,
      bytes,
      tables,
      unitsPerEm,
      bbox: [xMin, yMin, xMax, yMax],
      ascender,
      descender,
      lineGap,
      capHeight,
      weightClass,
      isItalic,
      numGlyphs,
      advances,
      lsbs,
      cmap,
      gidToChar,
      kerning,
      ligatures,
      indexToLocFormat,
      cssFamily: null,
      getGlyphId(codePoint) {
        return this.cmap.get(codePoint) || 0;
      },
      getAdvance(gid) {
        return gid < this.advances.length ? this.advances[gid] : this.unitsPerEm * 0.5;
      },
      getKerning(g1, g2) {
        return this.kerning.get((g1 << 16) | g2) || 0;
      },
      getGlyphOutline(gid) {
        if (this.isCFF || !this.tables.glyf || !this.tables.loca) return null;
        return FontParser._parseGlyfOutline(new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.byteLength), this.tables, this.indexToLocFormat, gid);
      }
    };
  },

  _parseName(dv, bytes, tbl) {
    const out = {};
    if (!tbl) return out;
    const base = tbl.offset;
    const count = dv.getUint16(base + 2, false);
    const strOff = base + dv.getUint16(base + 4, false);
    const idMap = { 1: 'family', 2: 'subfamily', 4: 'full', 6: 'postScript', 16: 'preferredFamily', 17: 'preferredSubfamily' };
    for (let i = 0; i < count; i++) {
      const rec = base + 6 + i * 12;
      const platformID = dv.getUint16(rec, false);
      const nameID = dv.getUint16(rec + 6, false);
      const len = dv.getUint16(rec + 8, false);
      const off = dv.getUint16(rec + 10, false);
      const key = idMap[nameID];
      if (!key) continue;
      if (strOff + off + len > bytes.length) continue;
      let s = '';
      if (platformID === 3 || platformID === 0) {
        for (let j = 0; j < len; j += 2) {
          s += String.fromCharCode(dv.getUint16(strOff + off + j, false));
        }
        out[key] = s;
      } else if (platformID === 1 && !out[key]) {
        for (let j = 0; j < len; j++) s += String.fromCharCode(bytes[strOff + off + j]);
        out[key] = s;
      }
    }
    return out;
  },

  _parseCmap(dv, tbl) {
    const map = new Map();
    const base = tbl.offset;
    const numSub = dv.getUint16(base + 2, false);
    let sub4 = -1, sub12 = -1;
    for (let i = 0; i < numSub; i++) {
      const rec = base + 4 + i * 8;
      const pid = dv.getUint16(rec, false);
      const eid = dv.getUint16(rec + 2, false);
      const off = base + dv.getUint32(rec + 4, false);
      const fmt = dv.getUint16(off, false);
      if (fmt === 12 && (pid === 3 || pid === 0)) sub12 = off;
      if (fmt === 4 && (pid === 3 || pid === 0)) sub4 = off;
    }
    if (sub4 >= 0) {
      const segCount = dv.getUint16(sub4 + 6, false) / 2;
      const endOff = sub4 + 14;
      const startOff = endOff + segCount * 2 + 2;
      const deltaOff = startOff + segCount * 2;
      const rangeOff = deltaOff + segCount * 2;
      for (let i = 0; i < segCount; i++) {
        const endCode = dv.getUint16(endOff + i * 2, false);
        const startCode = dv.getUint16(startOff + i * 2, false);
        const idDelta = dv.getInt16(deltaOff + i * 2, false);
        const idRangeOffset = dv.getUint16(rangeOff + i * 2, false);
        if (startCode === 0xFFFF) break;
        for (let cp = startCode; cp <= endCode; cp++) {
          let gid = 0;
          if (idRangeOffset === 0) {
            gid = (cp + idDelta) & 0xFFFF;
          } else {
            const addr = rangeOff + i * 2 + idRangeOffset + (cp - startCode) * 2;
            const g = dv.getUint16(addr, false);
            gid = g === 0 ? 0 : (g + idDelta) & 0xFFFF;
          }
          if (gid !== 0) map.set(cp, gid);
        }
      }
    }
    if (sub12 >= 0) {
      const numGroups = dv.getUint32(sub12 + 12, false);
      for (let i = 0; i < numGroups; i++) {
        const gOff = sub12 + 16 + i * 12;
        const start = dv.getUint32(gOff, false);
        const end = dv.getUint32(gOff + 4, false);
        const startGid = dv.getUint32(gOff + 8, false);
        for (let cp = start; cp <= end && cp <= 0x10FFFF; cp++) {
          map.set(cp, startGid + (cp - start));
        }
      }
    }
    return map;
  },

  _parseKern(dv, tbl, kerning) {
    const base = tbl.offset;
    const version = dv.getUint16(base, false);
    if (version !== 0) return;
    const nTables = dv.getUint16(base + 2, false);
    let off = base + 4;
    for (let t = 0; t < nTables; t++) {
      if (off + 6 > base + tbl.length) break;
      const len = dv.getUint16(off + 2, false);
      const cov = dv.getUint16(off + 4, false);
      const fmt = cov >>> 8;
      if (fmt === 0 && (cov & 1)) {
        const nPairs = dv.getUint16(off + 6, false);
        let p = off + 14;
        for (let i = 0; i < nPairs; i++, p += 6) {
          if (p + 6 > base + tbl.length) break;
          const l = dv.getUint16(p, false);
          const r = dv.getUint16(p + 2, false);
          const v = dv.getInt16(p + 4, false);
          if (v !== 0) kerning.set((l << 16) | r, v);
        }
      }
      off += len;
    }
  },

  _parseCoverage(dv, off) {
    const fmt = dv.getUint16(off, false);
    const glyphs = [];
    if (fmt === 1) {
      const count = dv.getUint16(off + 2, false);
      for (let i = 0; i < count; i++) glyphs.push(dv.getUint16(off + 4 + i * 2, false));
    } else if (fmt === 2) {
      const count = dv.getUint16(off + 2, false);
      for (let i = 0; i < count; i++) {
        const s = dv.getUint16(off + 4 + i * 6, false);
        const e = dv.getUint16(off + 6 + i * 6, false);
        for (let g = s; g <= e; g++) glyphs.push(g);
      }
    }
    return glyphs;
  },

  _parseClassDef(dv, off) {
    const fmt = dv.getUint16(off, false);
    const map = new Map();
    if (fmt === 1) {
      const start = dv.getUint16(off + 2, false);
      const count = dv.getUint16(off + 4, false);
      for (let i = 0; i < count; i++) map.set(start + i, dv.getUint16(off + 6 + i * 2, false));
    } else if (fmt === 2) {
      const count = dv.getUint16(off + 2, false);
      for (let i = 0; i < count; i++) {
        const s = dv.getUint16(off + 4 + i * 6, false);
        const e = dv.getUint16(off + 6 + i * 6, false);
        const c = dv.getUint16(off + 8 + i * 6, false);
        for (let g = s; g <= e; g++) map.set(g, c);
      }
    }
    return map;
  },

  _valueRecordSize(vf) {
    let bits = 0;
    for (let i = 0; i < 8; i++) if (vf & (1 << i)) bits++;
    return bits * 2;
  },

  _readXAdvance(dv, off, vf) {
    if (!(vf & 4)) return 0;
    let shift = 0;
    if (vf & 1) shift += 2;
    if (vf & 2) shift += 2;
    return dv.getInt16(off + shift, false);
  },

  _parseGPOS(dv, tbl, kerning) {
    try {
      const base = tbl.offset;
      const lookupListOff = base + dv.getUint16(base + 8, false);
      const lookupCount = dv.getUint16(lookupListOff, false);
      for (let i = 0; i < lookupCount; i++) {
        const lOff = lookupListOff + dv.getUint16(lookupListOff + 2 + i * 2, false);
        const lType = dv.getUint16(lOff, false);
        if (lType !== 2) continue; // PairPos only
        const subCount = dv.getUint16(lOff + 4, false);
        for (let s = 0; s < subCount; s++) {
          const sOff = lOff + dv.getUint16(lOff + 6 + s * 2, false);
          const fmt = dv.getUint16(sOff, false);
          const covOff = sOff + dv.getUint16(sOff + 2, false);
          const vf1 = dv.getUint16(sOff + 4, false);
          const vf2 = dv.getUint16(sOff + 6, false);
          const sz1 = FontParser._valueRecordSize(vf1);
          const sz2 = FontParser._valueRecordSize(vf2);
          if (fmt === 1) {
            const cov = FontParser._parseCoverage(dv, covOff);
            const setCount = dv.getUint16(sOff + 8, false);
            for (let c = 0; c < Math.min(cov.length, setCount); c++) {
              const psOff = sOff + dv.getUint16(sOff + 10 + c * 2, false);
              const pvCount = dv.getUint16(psOff, false);
              let p = psOff + 2;
              for (let k = 0; k < pvCount; k++) {
                const g2 = dv.getUint16(p, false);
                const val = FontParser._readXAdvance(dv, p + 2, vf1);
                if (val !== 0) kerning.set((cov[c] << 16) | g2, val);
                p += 2 + sz1 + sz2;
              }
            }
          } else if (fmt === 2) {
            const cov = FontParser._parseCoverage(dv, covOff);
            const cd1 = FontParser._parseClassDef(dv, sOff + dv.getUint16(sOff + 8, false));
            const cd2 = FontParser._parseClassDef(dv, sOff + dv.getUint16(sOff + 10, false));
            const c1Count = dv.getUint16(sOff + 12, false);
            const c2Count = dv.getUint16(sOff + 14, false);
            const recSize = sz1 + sz2;
            const c2Glyphs = Array.from({ length: c2Count }, () => []);
            for (const [g, cl] of cd2.entries()) {
              if (cl < c2Count) c2Glyphs[cl].push(g);
            }
            const matrixBase = sOff + 16;
            for (const g1 of cov) {
              const cl1 = cd1.get(g1) || 0;
              if (cl1 >= c1Count) continue;
              for (let cl2 = 0; cl2 < c2Count; cl2++) {
                const cell = matrixBase + (cl1 * c2Count + cl2) * recSize;
                const val = FontParser._readXAdvance(dv, cell, vf1);
                if (val !== 0) {
                  for (const g2 of c2Glyphs[cl2]) {
                    const key = (g1 << 16) | g2;
                    if (!kerning.has(key)) kerning.set(key, val);
                  }
                }
              }
            }
          }
        }
      }
    } catch (_) { /* ignore malformed GPOS */ }
  },

  _parseGSUB(dv, tbl, ligatures) {
    try {
      const base = tbl.offset;
      const lookupListOff = base + dv.getUint16(base + 8, false);
      const lookupCount = dv.getUint16(lookupListOff, false);
      for (let i = 0; i < lookupCount; i++) {
        const lOff = lookupListOff + dv.getUint16(lookupListOff + 2 + i * 2, false);
        const lType = dv.getUint16(lOff, false);
        if (lType !== 4) continue; // LigatureSubst
        const subCount = dv.getUint16(lOff + 4, false);
        for (let s = 0; s < subCount; s++) {
          const sOff = lOff + dv.getUint16(lOff + 6 + s * 2, false);
          if (dv.getUint16(sOff, false) !== 1) continue;
          const cov = FontParser._parseCoverage(dv, sOff + dv.getUint16(sOff + 2, false));
          const setCount = dv.getUint16(sOff + 4, false);
          for (let c = 0; c < Math.min(cov.length, setCount); c++) {
            const lsOff = sOff + dv.getUint16(sOff + 6 + c * 2, false);
            const ligCount = dv.getUint16(lsOff, false);
            for (let k = 0; k < ligCount; k++) {
              const ligOff = lsOff + dv.getUint16(lsOff + 2 + k * 2, false);
              const ligGlyph = dv.getUint16(ligOff, false);
              const compCount = dv.getUint16(ligOff + 2, false);
              const seq = [cov[c]];
              for (let m = 1; m < compCount; m++) seq.push(dv.getUint16(ligOff + 4 + (m - 1) * 2, false));
              ligatures.set(seq.join(','), ligGlyph);
            }
          }
        }
      }
    } catch (_) { /* ignore malformed GSUB */ }
  },

  _parseGlyfOutline(dv, tables, indexToLocFormat, gid) {
    const locaBase = tables.loca.offset;
    const glyfBase = tables.glyf.offset;
    let off0, off1;
    if (indexToLocFormat === 0) {
      off0 = dv.getUint16(locaBase + gid * 2, false) * 2;
      off1 = dv.getUint16(locaBase + (gid + 1) * 2, false) * 2;
    } else {
      off0 = dv.getUint32(locaBase + gid * 4, false);
      off1 = dv.getUint32(locaBase + (gid + 1) * 4, false);
    }
    if (off0 === off1) return []; // space / empty glyph
    const p = glyfBase + off0;
    const numContours = dv.getInt16(p, false);
    if (numContours <= 0) return []; // compound glyph skipped in simple outline extractor
    const endPts = [];
    for (let i = 0; i < numContours; i++) endPts.push(dv.getUint16(p + 10 + i * 2, false));
    const numPts = endPts[numContours - 1] + 1;
    const instrLen = dv.getUint16(p + 10 + numContours * 2, false);
    let cur = p + 12 + numContours * 2 + instrLen;
    const flags = [];
    while (flags.length < numPts) {
      const f = dv.getUint8(cur++);
      flags.push(f);
      if (f & 8) {
        const rep = dv.getUint8(cur++);
        for (let r = 0; r < rep; r++) flags.push(f);
      }
    }
    const xs = new Int32Array(numPts);
    let x = 0;
    for (let i = 0; i < numPts; i++) {
      const f = flags[i];
      if (f & 2) {
        const dx = dv.getUint8(cur++);
        x += (f & 16) ? dx : -dx;
      } else if (!(f & 16)) {
        x += dv.getInt16(cur, false);
        cur += 2;
      }
      xs[i] = x;
    }
    const ys = new Int32Array(numPts);
    let y = 0;
    for (let i = 0; i < numPts; i++) {
      const f = flags[i];
      if (f & 4) {
        const dy = dv.getUint8(cur++);
        y += (f & 32) ? dy : -dy;
      } else if (!(f & 32)) {
        y += dv.getInt16(cur, false);
        cur += 2;
      }
      ys[i] = y;
    }
    const contours = [];
    let start = 0;
    for (let c = 0; c < numContours; c++) {
      const end = endPts[c];
      const pts = [];
      for (let i = start; i <= end; i++) {
        pts.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
      }
      contours.push(pts);
      start = end + 1;
    }
    return contours;
  }
};

// ----------------------------------------------------------------------------
// Font Registry (Built-in 9 inlined fonts + user-dropped fonts + Local Fonts)
// ----------------------------------------------------------------------------
const FontRegistry = {
  fonts: new Map(), // key: "family|style" lowercase -> FontObject
  byId: new Map(),  // key: cssFamily -> FontObject
  list: [],

  key(family, style = 'Regular') {
    return `${String(family || '').trim().toLowerCase()}|${String(style || 'Regular').trim().toLowerCase()}`;
  },

  async registerBuffer(arrayBuffer, fileName = 'font.ttf', isBuiltin = false) {
    const parsed = FontParser.parse(arrayBuffer, fileName);
    parsed.isBuiltin = isBuiltin;
    const k = FontRegistry.key(parsed.family, parsed.style);
    const cssName = 'TorFont_' + parsed.psName + '_' + FontRegistry.list.length;
    parsed.cssFamily = cssName;
    if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
      try {
        const ff = new FontFace(cssName, parsed.bytes.slice().buffer);
        await ff.load();
        document.fonts.add(ff);
      } catch (_) { /* headless fallback still uses exact metrics */ }
    }
    FontRegistry.fonts.set(k, parsed);
    FontRegistry.byId.set(cssName, parsed);
    const existingIdx = FontRegistry.list.findIndex(f => FontRegistry.key(f.family, f.style) === k);
    if (existingIdx >= 0) FontRegistry.list[existingIdx] = parsed;
    else FontRegistry.list.push(parsed);
    return parsed;
  },

  async initBuiltins() {
    if (typeof window === 'undefined' || !window.__TOR_BUILTIN_FONTS__) return;
    for (const item of window.__TOR_BUILTIN_FONTS__) {
      const bytes = base64ToBytes(item.b64);
      await FontRegistry.registerBuffer(bytes.buffer, item.fileName, true);
    }
  },

  find(family, style = 'Regular') {
    if (!family) return FontRegistry.list[0] || null;
    const k = FontRegistry.key(family, style);
    if (FontRegistry.fonts.has(k)) return FontRegistry.fonts.get(k);
    // Try matching family with Regular
    const kReg = FontRegistry.key(family, 'Regular');
    if (FontRegistry.fonts.has(kReg)) return FontRegistry.fonts.get(kReg);
    // Try prefix/case-insensitive family match
    const fl = family.toLowerCase();
    for (const f of FontRegistry.list) {
      if (f.family.toLowerCase() === fl) return f;
    }
    return null; // NEVER silently swap! Return null so caller marks missing font pink.
  },

  fallback() {
    return FontRegistry.find('Comic Neue', 'Regular') || FontRegistry.list[0] || null;
  },

  families() {
    const set = new Set();
    for (const f of FontRegistry.list) set.add(f.family);
    return Array.from(set);
  },

  stylesFor(family) {
    const fl = String(family || '').toLowerCase();
    return FontRegistry.list.filter(f => f.family.toLowerCase() === fl).map(f => f.style);
  }
};

// ----------------------------------------------------------------------------
// Liang Hyphenation Engine (using inlined data/hyphen-en-us.js patterns)
// ----------------------------------------------------------------------------
const Hyphenator = {
  _trie: null,

  _buildTrie() {
    if (Hyphenator._trie) return Hyphenator._trie;
    const root = {};
    const patObj = (typeof window !== 'undefined' && window.__TOR_HYPHEN_PATTERNS__ && window.__TOR_HYPHEN_PATTERNS__.patterns) || {};
    for (const lenStr of Object.keys(patObj)) {
      const len = parseInt(lenStr, 10);
      const str = patObj[lenStr];
      for (let i = 0; i < str.length; i += len) {
        const pat = str.slice(i, i + len);
        const letters = [];
        const points = [0];
        for (let j = 0; j < pat.length; j++) {
          const ch = pat[j];
          if (ch >= '0' && ch <= '9') {
            points[points.length - 1] = parseInt(ch, 10);
          } else {
            letters.push(ch);
            points.push(0);
          }
        }
        let node = root;
        for (const ch of letters) {
          if (!node[ch]) node[ch] = {};
          node = node[ch];
        }
        node._p = points;
      }
    }
    Hyphenator._trie = root;
    return root;
  },

  /** Returns sorted array of valid hyphenation break positions (character offsets inside word). */
  findBreaks(word, minWord = 5, leftMin = 2, rightMin = 3) {
    if (!word || word.length < minWord) return [];
    // Only hyphenate purely alphabetic words
    if (!/^[A-Za-z]+$/.test(word)) return [];
    const trie = Hyphenator._buildTrie();
    const w = '_' + word.toLowerCase() + '_';
    const points = new Uint8Array(w.length + 1);
    for (let i = 0; i < w.length; i++) {
      let node = trie;
      for (let j = i; j < w.length; j++) {
        node = node[w[j]];
        if (!node) break;
        if (node._p) {
          const p = node._p;
          for (let k = 0; k < p.length; k++) {
            if (p[k] > points[i + k]) points[i + k] = p[k];
          }
        }
      }
    }
    const breaks = [];
    for (let i = leftMin; i <= word.length - rightMin; i++) {
      // offset in w is i + 1 (because of leading '_')
      if ((points[i + 1] & 1) === 1) breaks.push(i);
    }
    return breaks;
  }
};

// ----------------------------------------------------------------------------
// Text Shaping & Knuth–Plass / Single-Line Composers
// ----------------------------------------------------------------------------
const TextEngine = {
  /**
   * Shape a substring using exact font metrics, kerning (metrics/optical/manual),
   * tracking, horizontal scale, and standard ligatures.
   * Returns { width, glyphs: [{ char, cp, gid, x, advance, font }] }
   */
  shapeRun(text, style, fontObj) {
    const font = fontObj || FontRegistry.fallback();
    const size = style.size || 12;
    const scale = size / (font ? font.unitsPerEm : 1000);
    const hScale = (style.hScale || 100) / 100;
    const trackingPt = ((style.tracking || 0) / 1000) * size;
    const kernMode = style.kerning || 'metrics'; // 'metrics' | 'optical' | number
    const useLigatures = style.ligatures !== false;

    let str = text;
    if (style.caseMode === 'allcaps') str = str.toUpperCase();
    else if (style.caseMode === 'smallcaps') str = str.toUpperCase();

    // Map characters to glyph IDs
    const chars = Array.from(str);
    const gids = chars.map(ch => font ? font.getGlyphId(ch.codePointAt(0)) : 0);

    // Optional standard ligatures (only when tracking is 0 and font has GSUB ligatures)
    const items = [];
    let i = 0;
    while (i < chars.length) {
      let matched = false;
      if (useLigatures && font && font.ligatures && font.ligatures.size > 0 && trackingPt === 0) {
        if (i + 2 < gids.length) {
          const k3 = `${gids[i]},${gids[i + 1]},${gids[i + 2]}`;
          if (font.ligatures.has(k3)) {
            items.push({ text: chars[i] + chars[i + 1] + chars[i + 2], gid: font.ligatures.get(k3) });
            i += 3; matched = true;
          }
        }
        if (!matched && i + 1 < gids.length) {
          const k2 = `${gids[i]},${gids[i + 1]}`;
          if (font.ligatures.has(k2)) {
            items.push({ text: chars[i] + chars[i + 1], gid: font.ligatures.get(k2) });
            i += 2; matched = true;
          }
        }
      }
      if (!matched) {
        items.push({ text: chars[i], gid: gids[i] });
        i++;
      }
    }

    const glyphs = [];
    let x = 0;
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      let kernPt = 0;
      if (idx > 0 && font) {
        if (typeof kernMode === 'number') {
          kernPt = (kernMode / 1000) * size;
        } else if (kernMode === 'metrics') {
          kernPt = font.getKerning(items[idx - 1].gid, it.gid) * scale * hScale;
        } else if (kernMode === 'optical') {
          // Labelled optical approximation: slight tightening on classic diagonal/round pairs
          const pair = items[idx - 1].text + it.text;
          const mKern = font.getKerning(items[idx - 1].gid, it.gid) * scale * hScale;
          const optPairs = { AV: -0.05, VA: -0.05, To: -0.04, Tr: -0.03, We: -0.03, Yo: -0.04, LT: -0.04, Ty: -0.03 };
          kernPt = mKern !== 0 ? mKern : (optPairs[pair] || 0) * size * hScale;
        }
      }
      x += kernPt;
      const rawAdv = font ? font.getAdvance(it.gid) : 500;
      const adv = rawAdv * scale * hScale + (idx < items.length - 1 ? trackingPt : 0);
      glyphs.push({
        text: it.text,
        gid: it.gid,
        x,
        advance: adv,
        font
      });
      x += adv;
    }
    return { width: x, glyphs };
  },

  measureString(text, style, fontObj) {
    return TextEngine.shapeRun(text, style, fontObj).width;
  },

  /**
   * Build Knuth-Plass item stream for a single paragraph (slice [paraStart, paraEnd) of storyText,
   * where paraEnd excludes the trailing '\n' if hasNewline is true).
   * Returns breakable items with exact character indices so text conservation is 100% exact.
   */
  _tokenizeParagraph(storyText, paraStart, paraEnd, hasNewline, style, font) {
    const tokens = []; // { type: 'word'|'space', start, end, text, width, parts? }
    let pos = paraStart;
    const hyphenate = !!style.hyphenate;
    const hyMinWord = style.hyphenMinWord || 5;
    const hyLeft = style.hyphenLeftMin || 2;
    const hyRight = style.hyphenRightMin || 3;
    const hyphenW = TextEngine.measureString('-', style, font);

    while (pos < paraEnd) {
      if (storyText[pos] === ' ' || storyText[pos] === '\t') {
        const s = pos;
        while (pos < paraEnd && (storyText[pos] === ' ' || storyText[pos] === '\t')) pos++;
        const txt = storyText.slice(s, pos);
        const w = TextEngine.measureString(txt, style, font);
        tokens.push({ type: 'space', start: s, end: pos, text: txt, width: w });
      } else {
        const s = pos;
        while (pos < paraEnd && storyText[pos] !== ' ' && storyText[pos] !== '\t') pos++;
        const txt = storyText.slice(s, pos);
        if (hyphenate) {
          // Extract leading/trailing punctuation so Liang hyphenator sees pure letters
          const m = txt.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/);
          if (m) {
            const lead = m[1].length;
            const core = m[2];
            const breaks = Hyphenator.findBreaks(core, hyMinWord, hyLeft, hyRight);
            if (breaks.length > 0) {
              let prev = 0;
              for (let b = 0; b < breaks.length; b++) {
                const cut = lead + breaks[b];
                const sub = txt.slice(prev, cut);
                tokens.push({
                  type: 'word',
                  start: s + prev,
                  end: s + cut,
                  text: sub,
                  width: TextEngine.measureString(sub, style, font),
                  hyphenBreakAfter: true,
                  hyphenWidth: hyphenW
                });
                prev = cut;
              }
              const tail = txt.slice(prev);
              tokens.push({
                type: 'word',
                start: s + prev,
                end: pos,
                text: tail,
                width: TextEngine.measureString(tail, style, font),
                hyphenBreakAfter: false,
                hyphenWidth: 0
              });
              continue;
            }
          }
        }
        tokens.push({
          type: 'word',
          start: s,
          end: pos,
          text: txt,
          width: TextEngine.measureString(txt, style, font),
          hyphenBreakAfter: false,
          hyphenWidth: 0
        });
      }
    }
    return { tokens, paraStart, paraEnd, hasNewline };
  },

  /**
   * Compute Knuth-Plass demerits for a line spanning token range [i..j] (inclusive),
   * given target lineWidth. Exported for testing against brute-force search!
   */
  computeLineDemerits(tokens, i, j, lineWidth, isLastLine, style, prevHyphenated = false) {
    // Strip trailing space from visual width measurement (spaces at end of broken line collapse visually)
    let endVis = j;
    while (endVis >= i && tokens[endVis].type === 'space') endVis--;
    let w = 0;
    let stretch = 0;
    let shrink = 0;
    const wordStretchFactor = ((style.wordSpaceMax || 133) - 100) / 100;
    const wordShrinkFactor = (100 - (style.wordSpaceMin || 80)) / 100;
    for (let k = i; k <= endVis; k++) {
      w += tokens[k].width;
      if (tokens[k].type === 'space') {
        stretch += tokens[k].width * Math.max(0.5, wordStretchFactor);
        shrink += tokens[k].width * Math.max(0.2, wordShrinkFactor);
      }
    }
    const endsWithHyphen = !isLastLine && endVis >= i && tokens[endVis].hyphenBreakAfter && j === endVis;
    if (endsWithHyphen) w += tokens[endVis].hyphenWidth;

    // Add small letter/glyph flexibility so lines without spaces can still be evaluated smoothly
    const flexStretch = stretch + Math.max(12, lineWidth * 0.15);
    const flexShrink = shrink + Math.max(2, lineWidth * 0.02);

    if (isLastLine) {
      if (w <= lineWidth) return { feasible: true, demerits: 1, width: w, ratio: 0, hyphenated: false };
      return { feasible: false, demerits: Infinity, width: w, ratio: -2, hyphenated: false };
    }

    let r;
    if (w < lineWidth) {
      r = (lineWidth - w) / flexStretch;
    } else if (w > lineWidth) {
      r = (lineWidth - w) / flexShrink;
    } else {
      r = 0;
    }

    if (r < -1) {
      return { feasible: false, demerits: Infinity, width: w, ratio: r, hyphenated: endsWithHyphen };
    }
    const badness = Math.min(10000, 100 * Math.pow(Math.abs(r), 3));
    const penalty = endsWithHyphen ? 50 : 0;
    let demerits = Math.pow(1 + badness + penalty, 2);
    if (endsWithHyphen && prevHyphenated) demerits += 3000;
    return { feasible: true, demerits, width: w, ratio: r, hyphenated: endsWithHyphen };
  },

  /**
   * Break a paragraph into lines using either 'single' (greedy) or 'paragraph' (Knuth-Plass DP).
   * lineWidthFn(lineIndex) returns available width in points for that line.
   * Returns { lines: [{ start, end, text, width, hyphenated, isParaEnd }], totalDemerits }
   */
  composeParagraph(storyText, paraStart, paraEnd, hasNewline, style, font, lineWidthFn) {
    const rawEnd = hasNewline ? paraEnd + 1 : paraEnd;
    if (paraStart === paraEnd) {
      // Empty paragraph
      return {
        lines: [{
          start: paraStart,
          end: rawEnd,
          text: storyText.slice(paraStart, rawEnd),
          width: 0,
          hyphenated: false,
          isParaEnd: true
        }],
        totalDemerits: 0
      };
    }

    const { tokens } = TextEngine._tokenizeParagraph(storyText, paraStart, paraEnd, hasNewline, style, font);
    const N = tokens.length;

    // Valid break positions: after a space token, after a word whose next token is a space (or end),
    // or after a word with hyphenBreakAfter.
    const canBreakAfter = (idx) => {
      if (idx === tokens.length - 1) return true;
      if (tokens[idx].type === 'space') return true;
      if (tokens[idx].hyphenBreakAfter) return true;
      return false;
    };

    if (style.composer === 'paragraph' && N <= 600) {
      // Knuth-Plass optimum-fit DP
      // State: dp[k] = { cost, prev, lineIdx, hyphenated, width } for breaking after token k-1 (k = 0..N)
      const dp = new Array(N + 1).fill(null);
      dp[0] = { cost: 0, prev: -1, lineIdx: 0, hyphenated: false, width: 0 };

      for (let i = 0; i < N; i++) {
        if (!dp[i]) continue;
        const lw = Math.max(12, lineWidthFn(dp[i].lineIdx));
        let foundFeasible = false;
        for (let j = i; j < N; j++) {
          if (!canBreakAfter(j)) continue;
          const isLast = (j === N - 1);
          const ev = TextEngine.computeLineDemerits(tokens, i, j, lw, isLast, style, dp[i].hyphenated);
          if (ev.feasible) {
            foundFeasible = true;
            const total = dp[i].cost + ev.demerits;
            if (!dp[j + 1] || total < dp[j + 1].cost) {
              dp[j + 1] = {
                cost: total,
                prev: i,
                lineIdx: dp[i].lineIdx + 1,
                hyphenated: ev.hyphenated,
                width: ev.width
              };
            }
          } else if (ev.width > lw && j > i) {
            break; // wider than line, no later j will fit
          }
        }
        // Emergency fallback if even a single token overflows lineWidth
        if (!foundFeasible) {
          let j = i;
          while (j < N - 1 && !canBreakAfter(j)) j++;
          const ev = TextEngine.computeLineDemerits(tokens, i, j, lw, j === N - 1, style, dp[i].hyphenated);
          const total = dp[i].cost + 1e9 + (ev.width || 0);
          if (!dp[j + 1] || total < dp[j + 1].cost) {
            dp[j + 1] = {
              cost: total,
              prev: i,
              lineIdx: dp[i].lineIdx + 1,
              hyphenated: ev.hyphenated,
              width: ev.width
            };
          }
        }
      }

      if (dp[N]) {
        const ranges = [];
        let cur = N;
        while (cur > 0) {
          const prev = dp[cur].prev;
          ranges.push({ i: prev, j: cur - 1, hyphenated: dp[cur].hyphenated, width: dp[cur].width });
          cur = prev;
        }
        ranges.reverse();
        const outLines = ranges.map((r, idx) => {
          const isLast = idx === ranges.length - 1;
          const s = tokens[r.i].start;
          const e = isLast ? rawEnd : tokens[r.j].end;
          return {
            start: s,
            end: e,
            text: storyText.slice(s, e),
            width: r.width,
            hyphenated: r.hyphenated,
            isParaEnd: isLast
          };
        });
        return { lines: outLines, totalDemerits: dp[N].cost };
      }
    }

    // Single-line (greedy) composer
    const outLines = [];
    let i = 0;
    let lineIdx = 0;
    let totalDemerits = 0;
    let prevHyph = false;

    while (i < tokens.length) {
      const lw = Math.max(12, lineWidthFn(lineIdx));
      let bestJ = -1;
      let bestEv = null;
      for (let j = i; j < tokens.length; j++) {
        if (!canBreakAfter(j)) continue;
        const isLast = (j === tokens.length - 1);
        const ev = TextEngine.computeLineDemerits(tokens, i, j, lw, isLast, style, prevHyph);
        if (ev.width <= lw) {
          bestJ = j;
          bestEv = ev;
        } else {
          break;
        }
      }
      if (bestJ < 0) {
        // First breakable token itself exceeds lineWidth: check if we must force-break inside a huge word
        let j = i;
        while (j < tokens.length - 1 && !canBreakAfter(j)) j++;
        // If single token is wider than lw and >1 char, split by character to avoid extreme overflow
        if (j === i && tokens[i].type === 'word' && tokens[i].text.length > 1) {
          const tok = tokens[i];
          let cut = 1;
          let accW = TextEngine.measureString(tok.text.slice(0, 1), style, font);
          for (let c = 2; c <= tok.text.length; c++) {
            const cw = TextEngine.measureString(tok.text.slice(0, c), style, font);
            if (cw <= lw) { cut = c; accW = cw; } else break;
          }
          if (cut < tok.text.length) {
            const part1 = {
              type: 'word', start: tok.start, end: tok.start + cut,
              text: tok.text.slice(0, cut), width: accW, hyphenBreakAfter: false, hyphenWidth: 0
            };
            const part2 = {
              type: 'word', start: tok.start + cut, end: tok.end,
              text: tok.text.slice(cut), width: TextEngine.measureString(tok.text.slice(cut), style, font),
              hyphenBreakAfter: tok.hyphenBreakAfter, hyphenWidth: tok.hyphenWidth
            };
            tokens.splice(i, 1, part1, part2);
            bestJ = i;
            bestEv = { width: accW, hyphenated: false, demerits: 10000 };
          } else {
            bestJ = i;
            bestEv = TextEngine.computeLineDemerits(tokens, i, i, lw, i === tokens.length - 1, style, prevHyph);
          }
        } else {
          bestJ = j;
          bestEv = TextEngine.computeLineDemerits(tokens, i, j, lw, j === tokens.length - 1, style, prevHyph);
        }
      }
      const isLast = (bestJ === tokens.length - 1);
      const s = tokens[i].start;
      const e = isLast ? rawEnd : tokens[bestJ].end;
      outLines.push({
        start: s,
        end: e,
        text: storyText.slice(s, e),
        width: bestEv.width,
        hyphenated: !!bestEv.hyphenated,
        isParaEnd: isLast
      });
      if (isFinite(bestEv.demerits)) totalDemerits += bestEv.demerits;
      prevHyph = !!bestEv.hyphenated;
      i = bestJ + 1;
      lineIdx++;
    }
    return { lines: outLines, totalDemerits };
  },

  /**
   * Character range style helpers (B3 / C1):
   * story.ranges = [{ start, end, style: { family, style, size, tracking, hScale, fill, ... } }]
   */
  getRangeStyleAt(story, baseStyle, charIdx) {
    if (!story || !story.ranges || story.ranges.length === 0) return baseStyle;
    let merged = null;
    for (const r of story.ranges) {
      if (charIdx >= r.start && charIdx < r.end && r.style) {
        if (!merged) merged = { ...baseStyle };
        Object.assign(merged, r.style);
      }
    }
    return merged || baseStyle;
  },

  applyRangeStyle(story, start, end, patch) {
    if (!story) return;
    const s = Math.max(0, Math.min(start, end));
    const e = Math.max(s, Math.max(start, end));
    if (s === e) {
      story.style = { ...(story.style || {}), ...patch };
      return;
    }
    if (!Array.isArray(story.ranges)) story.ranges = [];
    // Split any overlapping ranges so the latest patch cleanly overrides [s, e)
    const next = [];
    for (const r of story.ranges) {
      if (r.end <= s || r.start >= e) {
        next.push(r);
      } else {
        if (r.start < s) next.push({ start: r.start, end: s, style: { ...r.style } });
        const ovStart = Math.max(r.start, s);
        const ovEnd = Math.min(r.end, e);
        next.push({ start: ovStart, end: ovEnd, style: { ...r.style, ...patch } });
        if (r.end > e) next.push({ start: e, end: r.end, style: { ...r.style } });
      }
    }
    // Fill gaps inside [s, e) not covered by any existing range
    const covered = next.filter(r => r.start < e && r.end > s).sort((a, b) => a.start - b.start);
    let cur = s;
    for (const r of covered) {
      if (r.start > cur) next.push({ start: cur, end: r.start, style: { ...patch } });
      cur = Math.max(cur, r.end);
    }
    if (cur < e) next.push({ start: cur, end: e, style: { ...patch } });
    next.sort((a, b) => a.start - b.start);
    // Merge adjacent ranges with identical styles
    const merged = [];
    for (const r of next) {
      if (r.start >= r.end) continue;
      const prev = merged[merged.length - 1];
      if (prev && prev.end === r.start && JSON.stringify(prev.style) === JSON.stringify(r.style)) {
        prev.end = r.end;
      } else {
        merged.push(r);
      }
    }
    story.ranges = merged;
  },

  adjustRangesOnEdit(story, pos, delLen, insLen) {
    if (!story || !Array.isArray(story.ranges) || story.ranges.length === 0) return;
    const delta = insLen - delLen;
    const delEnd = pos + delLen;
    const out = [];
    for (const r of story.ranges) {
      let ns = r.start;
      let ne = r.end;
      if (ne <= pos) {
        // entirely before edit
      } else if (ns >= delEnd) {
        ns += delta;
        ne += delta;
      } else {
        // overlaps edit
        if (ns >= pos) ns = pos;
        if (ne <= delEnd) ne = pos + insLen;
        else ne += delta;
      }
      if (ne > ns) out.push({ start: ns, end: ne, style: r.style });
    }
    story.ranges = out;
  },

  /**
   * Shape a line segment [lineStart, lineStart + displayStr.length) honoring story.ranges
   * so local character styles (bold, italic, color, tracking, hScale, size) render per-glyph.
   */
  shapeLineWithRanges(displayStr, lineStart, paraStyle, defaultFont, story, missingFonts) {
    if (!story || !story.ranges || story.ranges.length === 0) {
      const shaped = TextEngine.shapeRun(displayStr, paraStyle, defaultFont);
      let cOff = lineStart;
      for (const g of shaped.glyphs) {
        g.charStart = cOff;
        g.charEnd = cOff + g.text.length;
        g.size = paraStyle.size || 12;
        g.fill = paraStyle.fill || '[Black]';
        g.hScale = paraStyle.hScale || 100;
        g.baselineShift = paraStyle.baselineShift || 0;
        cOff += g.text.length;
      }
      return shaped;
    }
    // Split displayStr into homogeneous style segments
    const len = displayStr.length;
    const segs = [];
    let i = 0;
    while (i < len) {
      const st = TextEngine.getRangeStyleAt(story, paraStyle, lineStart + i);
      const key = `${st.family}|${st.style}|${st.size}|${st.tracking}|${st.hScale}|${st.fill}|${st.caseMode}|${st.baselineShift}`;
      let j = i + 1;
      while (j < len) {
        const st2 = TextEngine.getRangeStyleAt(story, paraStyle, lineStart + j);
        const key2 = `${st2.family}|${st2.style}|${st2.size}|${st2.tracking}|${st2.hScale}|${st2.fill}|${st2.caseMode}|${st2.baselineShift}`;
        if (key2 !== key) break;
        j++;
      }
      segs.push({ text: displayStr.slice(i, j), start: lineStart + i, style: st });
      i = j;
    }
    const glyphs = [];
    let x = 0;
    for (const seg of segs) {
      const rf = FontRegistry.find(seg.style.family, seg.style.style);
      if (!rf && seg.style.family && missingFonts) {
        missingFonts.add(`${seg.style.family} (${seg.style.style || 'Regular'})`);
      }
      const f = rf || defaultFont;
      const sh = TextEngine.shapeRun(seg.text, seg.style, f);
      let cOff = seg.start;
      for (const g of sh.glyphs) {
        glyphs.push({
          ...g,
          x: x + g.x,
          font: f,
          size: seg.style.size || paraStyle.size || 12,
          fill: seg.style.fill || paraStyle.fill || '[Black]',
          hScale: seg.style.hScale || 100,
          baselineShift: seg.style.baselineShift || 0,
          charStart: cOff,
          charEnd: cOff + g.text.length
        });
        cOff += g.text.length;
      }
      x += sh.width;
    }
    return { width: x, glyphs };
  },

  /**
   * Flow an entire story across its linked chain of TextFrames.
   * Returns { lines: [...], overset: string, oversetStart: number, missingFonts: Set }
   * Each line: { frame, pageName, start, end, text, x, baseline, width, hyphenated, style, font, glyphs,
   *              frameRotation, rotCenterX, rotCenterY, bullet, ruleBelow }
   * Coordinates x, baseline, width are in POINTS relative to the page's trim corner
   * (or unrotated local box centered at rotCenterX, rotCenterY when frameRotation != 0).
   */
  layoutStory(doc, story) {
    const chain = doc.getStoryChain(story.id);
    const fullText = story.text || '';
    const missingFonts = new Set();
    if (chain.length === 0) {
      return { lines: [], overset: fullText, oversetStart: 0, missingFonts };
    }

    const baseStyle = doc.resolveStoryStyle(story);
    const resolvedFont = FontRegistry.find(baseStyle.family, baseStyle.style);
    if (!resolvedFont && baseStyle.family) {
      missingFonts.add(`${baseStyle.family} (${baseStyle.style || 'Regular'})`);
    }
    const font = resolvedFont || FontRegistry.fallback();
    const size = baseStyle.size || 12;
    const baseLeading = baseStyle.leading === 'auto' || !baseStyle.leading ? size * 1.2 : Number(baseStyle.leading);

    // Split story into paragraphs with exact indices
    const paras = [];
    let pStart = 0;
    for (let i = 0; i < fullText.length; i++) {
      if (fullText[i] === '\n' || fullText[i] === '\u2028') { // P11: U+2028 is a forced line break inside a paragraph
        paras.push({ start: pStart, end: i, hasNewline: true, softEnd: fullText[i] === '\u2028' });
        pStart = i + 1;
      }
    }
    if (pStart < fullText.length || fullText.length === 0) {
      paras.push({ start: pStart, end: fullText.length, hasNewline: false });
    }

    // Build column slots across all frames in chain
    const slots = [];
    for (const frame of chain) {
      const page = doc.getPageById(frame.pageId);
      const inset = frame.inset || { top: 0, bottom: 0, left: 0, right: 0 };
      const cols = Math.max(1, frame.columns || 1);
      const gutter = frame.columnGutter != null ? frame.columnGutter : 12;
      const rot = frame.rotation || 0;
      const boxW = (Math.abs(rot) > 0.01 && frame.localW) ? frame.localW : frame.w;
      const boxH = (Math.abs(rot) > 0.01 && frame.localH) ? frame.localH : frame.h;
      const cx = frame.x + frame.w / 2;
      const cy = frame.y + frame.h / 2;
      const originX = (Math.abs(rot) > 0.01 && frame.localW) ? (cx - boxW / 2) : frame.x;
      const originY = (Math.abs(rot) > 0.01 && frame.localH) ? (cy - boxH / 2) : frame.y;

      const innerW = Math.max(12, boxW - inset.left - inset.right);
      const innerH = Math.max(baseLeading, boxH - inset.top - inset.bottom);
      const colW = Math.max(12, (innerW - gutter * (cols - 1)) / cols);
      const wraps = doc.getTextWrapObstacles(frame);
      for (let c = 0; c < cols; c++) {
        slots.push({
          frame,
          pageName: page ? page.name : '1',
          x: originX + inset.left + c * (colW + gutter),
          y: originY + inset.top,
          w: colW,
          h: innerH,
          wraps,
          frameRotation: rot,
          rotCenterX: cx,
          rotCenterY: cy
        });
      }
    }

    const placedLines = [];
    let slotIdx = 0;
    let curY = slots[0] ? slots[0].y : 0;
    let oversetStart = fullText.length;
    let overflowed = false;

    const advanceSlot = () => {
      slotIdx++;
      if (slotIdx < slots.length) {
        curY = slots[slotIdx].y;
        return true;
      }
      return false;
    };

    let paraIdx = 0;
    for (let pi = 0; pi < paras.length; pi++) {
      const para = paras[pi];
      if (overflowed) break;
      const softStart = pi > 0 && paras[pi - 1].softEnd;
      if (pi > 0 && !softStart) paraIdx++;
      const pOverride = (story.paraStyles && story.paraStyles[paraIdx]) ? story.paraStyles[paraIdx] : {};
      let pStyle = { ...baseStyle };
      if (pOverride.styleName) {
        const psObj = doc.resolveParagraphStyle(pOverride.styleName);
        if (psObj) Object.assign(pStyle, psObj);
      }
      Object.assign(pStyle, pOverride);
      if (softStart) Object.assign(pStyle, { firstLineIndent: 0, bullet: null, dropCap: 0, dropCapLines: 0 });

      const pFontResolved = FontRegistry.find(pStyle.family, pStyle.style);
      if (!pFontResolved && pStyle.family) {
        missingFonts.add(`${pStyle.family} (${pStyle.style || 'Regular'})`);
      }
      const pFont = pFontResolved || font;
      const pSize = pStyle.size || size;
      const leading = pStyle.leading === 'auto' || !pStyle.leading ? pSize * 1.2 : Number(pStyle.leading);
      const ascentPt = pFont ? (pFont.ascender / pFont.unitsPerEm) * pSize : pSize * 0.8;
      // P6: a line is as deep as the largest leading of any text in it, as print layout does it
      const lineDepth = (start, end) => {
        const own = (st) => {
          const sz = st.size || pSize, ld = st.leading != null ? st.leading : pStyle.leading;
          return { sz, ld: (ld === 'auto' || !ld) ? sz * 1.2 : Number(ld) };
        };
        const rs = (story.ranges || []).filter(r => r.end > start && r.start < end && r.style);
        if (!rs.length) return { leading, ascent: ascentPt };
        let covered = 0, L = 0, Z = 0;
        for (const r of rs) {
          const o = own(r.style);
          covered += Math.min(end, r.end) - Math.max(start, r.start);
          L = Math.max(L, o.ld); Z = Math.max(Z, o.sz);
        }
        if (covered < end - start) { L = Math.max(L, leading); Z = Math.max(Z, pSize); }
        return { leading: L, ascent: ascentPt / pSize * Z };
      };

      const firstIndent = pStyle.firstLineIndent || 0;
      const leftIndent = pStyle.leftIndent || 0;
      const rightIndent = pStyle.rightIndent || 0;
      const spaceBefore = (pi > 0 && !softStart) ? (pStyle.spaceBefore || 0) : 0;
      const spaceAfter = para.softEnd ? 0 : (pStyle.spaceAfter || 0);

      if (curY > slots[slotIdx].y) curY += spaceBefore;

      const activeSlot = slots[slotIdx];
      const baseColW = Math.max(12, activeSlot.w - leftIndent - rightIndent);
      const composed = TextEngine.composeParagraph(
        fullText, para.start, para.end, para.hasNewline, pStyle, pFont,
        (li) => Math.max(12, baseColW - (li === 0 ? firstIndent : 0))
      );

      // Keep lines together / Keep with next (M22)
      const neededH = composed.lines.length * leading + ((pStyle.keepWithNext > 0 && pi < paras.length - 1) ? leading : 0);
      if ((pStyle.keepLinesTogether || pStyle.keepWithNext > 0) && curY > slots[slotIdx].y && curY + neededH > slots[slotIdx].y + slots[slotIdx].h) {
        if (slotIdx + 1 < slots.length && neededH <= slots[slotIdx + 1].h) {
          advanceSlot();
        }
      }

      for (let li = 0; li < composed.lines.length; li++) {
        const ln = composed.lines[li];
        const { leading: lineLead, ascent: lineAsc } = lineDepth(ln.start, Math.max(ln.start + 1, ln.end));
        while (slotIdx < slots.length) {
          const sl = slots[slotIdx];
          let lineTop = curY;
          if (pStyle.alignToBaselineGrid && doc.baselineGrid && doc.baselineGrid.increment > 0) {
            const inc = doc.baselineGrid.increment;
            const startY = doc.baselineGrid.start || 36;
            const targetBase = Math.ceil((lineTop + lineAsc - startY) / inc) * inc + startY;
            lineTop = targetBase - lineAsc;
          }
          for (const ob of sl.wraps) {
            if (ob.mode === 'jump' && lineTop + lineLead > ob.y && lineTop < ob.y + ob.h) {
              lineTop = ob.y + ob.h;
            }
          }
          if (lineTop + lineLead <= sl.y + sl.h + 0.01) {
            curY = lineTop;
            break;
          }
          if (!advanceSlot()) {
            overflowed = true;
            oversetStart = ln.start;
            break;
          }
        }
        if (overflowed) break;

        const sl = slots[slotIdx];
        const bulletPrefix = (li === 0 && pStyle.bullet) ? (pStyle.bullet === true ? '• ' : String(pStyle.bullet) + ' ') : '';
        const indentX = leftIndent + (li === 0 ? firstIndent : 0);
        const availW = Math.max(12, sl.w - indentX - rightIndent);
        const displayStr = ln.text.replace(/[\n\u2028]$/, '') + (ln.hyphenated ? '-' : '');
        const trimmedDisplay = displayStr.replace(/[ \t]+$/, '');
        const shaped = TextEngine.shapeLineWithRanges(trimmedDisplay, ln.start, pStyle, pFont, story, missingFonts);

        // Expand tabs if present
        if (pStyle.tabStop && pStyle.tabStop > 0) {
          let shift = 0;
          for (const g of shaped.glyphs) {
            g.x += shift;
            if (g.text === '\t') {
              const nextStop = Math.ceil((g.x + 1) / pStyle.tabStop) * pStyle.tabStop;
              const add = Math.max(0, nextStop - (g.x + g.advance));
              g.advance += add;
              shift += add;
            }
          }
          shaped.width += shift;
        }

        // Drop cap on first line of paragraph
        if (li === 0 && pStyle.dropCapLines && pStyle.dropCapLines > 1 && shaped.glyphs.length > 0) {
          const dcChars = Math.min(pStyle.dropCapChars || 1, shaped.glyphs.length);
          const dcScale = pStyle.dropCapLines;
          let extraW = 0;
          for (let d = 0; d < dcChars; d++) {
            shaped.glyphs[d].size = (shaped.glyphs[d].size || pSize) * dcScale;
            const oldAdv = shaped.glyphs[d].advance;
            shaped.glyphs[d].advance = oldAdv * dcScale;
            shaped.glyphs[d].baselineShift = -(dcScale - 1) * leading * 0.65;
            extraW += shaped.glyphs[d].advance - oldAdv;
          }
          for (let d = dcChars; d < shaped.glyphs.length; d++) {
            shaped.glyphs[d].x += extraW;
          }
          shaped.width += extraW;
        }

        let lineX = sl.x + indentX;
        const align = pStyle.align || 'left';
        if (align === 'center') {
          lineX += Math.max(0, (availW - shaped.width) / 2);
        } else if (align === 'right') {
          lineX += Math.max(0, availW - shaped.width);
        } else if (align === 'justify-center' && ln.isParaEnd) {
          lineX += Math.max(0, (availW - shaped.width) / 2);
        } else if (align === 'justify-full' || ((align === 'justify' || align === 'justify-left' || align === 'justify-center') && !ln.isParaEnd)) {
          const spaces = shaped.glyphs.filter(g => g.text === ' ').length;
          if (spaces > 0 && shaped.width < availW) {
            const justifyGap = (availW - shaped.width) / spaces;
            let shift = 0;
            for (const g of shaped.glyphs) {
              g.x += shift;
              if (g.text === ' ') {
                g.advance += justifyGap;
                shift += justifyGap;
              }
            }
            shaped.width = availW;
          }
        }

        const baseline = curY + lineAsc;
        placedLines.push({
          frame: sl.frame.id,
          pageName: sl.pageName,
          start: ln.start,
          end: ln.end,
          text: ln.text,
          displayText: trimmedDisplay,
          bulletPrefix,
          x: lineX,
          baseline,
          top: curY,
          leading: lineLead,
          width: shaped.width,
          hyphenated: ln.hyphenated,
          style: pStyle,
          font: pFont,
          missingFont: !pFontResolved,
          glyphs: shaped.glyphs,
          frameRotation: sl.frameRotation,
          rotCenterX: sl.rotCenterX,
          rotCenterY: sl.rotCenterY,
          ruleBelow: (ln.isParaEnd && pStyle.ruleBelow) ? pStyle.ruleBelow : null,
          slotX: sl.x,
          slotW: sl.w
        });
        curY += lineLead;
      }
      if (!overflowed) curY += spaceAfter;
    }

    // Apply vertical alignment per frame (center / bottom)
    for (const frame of chain) {
      if (frame.verticalAlign === 'center' || frame.verticalAlign === 'bottom') {
        const fLines = placedLines.filter(l => l.frame === frame.id);
        if (fLines.length > 0) {
          const inset = frame.inset || { top: 0, bottom: 0, left: 0, right: 0 };
          const boxH = (Math.abs(frame.rotation || 0) > 0.01 && frame.localH) ? frame.localH : frame.h;
          const usedH = (fLines[fLines.length - 1].top + fLines[fLines.length - 1].leading) - fLines[0].top;
          const availH = boxH - inset.top - inset.bottom;
          const delta = Math.max(0, frame.verticalAlign === 'center' ? (availH - usedH) / 2 : (availH - usedH));
          for (const l of fLines) { l.top += delta; l.baseline += delta; }
        }
      }
    }

    const overset = overflowed ? fullText.slice(oversetStart) : '';
    return { lines: placedLines, overset, oversetStart, missingFonts };
  },

  /** C1: Hit-test a page-space point (pageX, pageY) inside a TextFrame to return exact character offset. */
  hitTestCaret(doc, storyId, frameId, pageX, pageY) {
    const story = doc.stories[storyId];
    if (!story) return 0;
    const frame = doc.getFrameById(frameId);
    const lay = doc.layoutStory(storyId);
    const fLines = lay.lines.filter(l => l.frame === frameId);
    if (fLines.length === 0) return 0;

    // Unrotate point into frame local space if frame is rotated
    let px = pageX, py = pageY;
    if (frame && Math.abs(frame.rotation || 0) > 0.01) {
      const cx = frame.x + frame.w / 2;
      const cy = frame.y + frame.h / 2;
      const rad = -(frame.rotation * Math.PI) / 180;
      const dx = pageX - cx, dy = pageY - cy;
      px = cx + dx * Math.cos(rad) - dy * Math.sin(rad);
      py = cy + dx * Math.sin(rad) + dy * Math.cos(rad);
    }

    // Pick closest line vertically
    let picked = fLines[0];
    let bestDy = Infinity;
    for (const ln of fLines) {
      const midY = ln.top + ln.leading * 0.5;
      const d = Math.abs(py - midY);
      if (d < bestDy) { bestDy = d; picked = ln; }
    }
    const maxEnd = picked.text.endsWith('\n') ? picked.end - 1 : picked.end;
    if (px <= picked.x) return picked.start;
    if (px >= picked.x + picked.width) return maxEnd;

    let accX = picked.x;
    for (const g of picked.glyphs) {
      const gx = picked.x + g.x;
      const mid = gx + g.advance * 0.5;
      if (px < mid) return clamp(g.charStart != null ? g.charStart : picked.start, picked.start, maxEnd);
      accX = gx + g.advance;
    }
    return maxEnd;
  },

  /** C1: Compute caret position in page space (or unrotated local space with rotation metadata). */
  caretGeometry(doc, storyId, charIdx) {
    const story = doc.stories[storyId];
    if (!story) return null;
    const lay = doc.layoutStory(storyId);
    const chain = doc.getStoryChain(storyId);
    const idx = clamp(charIdx, 0, (story.text || '').length);

    if (lay.lines.length === 0) {
      const f = chain[0];
      if (!f) return null;
      const inset = f.inset || { top: 0, left: 0 };
      const st = doc.resolveStoryStyle(story);
      const sz = st.size || 12;
      return {
        frameId: f.id, x: f.x + inset.left, top: f.y + inset.top, height: sz * 1.2,
        lineIdx: 0, frameRotation: f.rotation || 0,
        rotCenterX: f.x + f.w / 2, rotCenterY: f.y + f.h / 2
      };
    }

    let lineIdx = lay.lines.length - 1;
    for (let i = 0; i < lay.lines.length; i++) {
      const ln = lay.lines[i];
      const maxEnd = ln.text.endsWith('\n') ? ln.end - 1 : ln.end;
      if (idx >= ln.start && idx <= maxEnd) {
        lineIdx = i;
        break;
      }
      if (idx < ln.start) {
        lineIdx = Math.max(0, i - 1);
        break;
      }
    }
    const ln = lay.lines[lineIdx];
    let cx = ln.x;
    const maxEnd = ln.text.endsWith('\n') ? ln.end - 1 : ln.end;
    if (idx >= maxEnd) {
      cx = ln.x + ln.width;
    } else {
      for (const g of ln.glyphs) {
        const gs = g.charStart != null ? g.charStart : ln.start;
        const ge = g.charEnd != null ? g.charEnd : gs + g.text.length;
        if (idx <= gs) { cx = ln.x + g.x; break; }
        if (idx < ge) { cx = ln.x + g.x + g.advance * ((idx - gs) / Math.max(1, ge - gs)); break; }
        cx = ln.x + g.x + g.advance;
      }
    }
    return {
      frameId: ln.frame,
      x: cx,
      top: ln.top,
      height: ln.leading,
      lineIdx,
      frameRotation: ln.frameRotation || 0,
      rotCenterX: ln.rotCenterX || 0,
      rotCenterY: ln.rotCenterY || 0
    };
  },

  /** C1: Compute selection highlight rectangles across lines for [selStart, selEnd). */
  selectionRects(doc, storyId, selStart, selEnd) {
    const a = Math.min(selStart, selEnd);
    const b = Math.max(selStart, selEnd);
    if (a === b) return [];
    const lay = doc.layoutStory(storyId);
    const rects = [];
    for (const ln of lay.lines) {
      if (ln.end <= a || ln.start >= b) continue;
      const s = Math.max(ln.start, a);
      const maxEnd = ln.text.endsWith('\n') ? ln.end - 1 : ln.end;
      const e = Math.min(maxEnd, b);
      let x0 = ln.x, x1 = ln.x + ln.width;
      if (s > ln.start) {
        for (const g of ln.glyphs) {
          if ((g.charStart != null ? g.charStart : ln.start) >= s) { x0 = ln.x + g.x; break; }
          x0 = ln.x + g.x + g.advance;
        }
      }
      if (e < maxEnd) {
        for (const g of ln.glyphs) {
          if ((g.charStart != null ? g.charStart : ln.start) >= e) { x1 = ln.x + g.x; break; }
          x1 = ln.x + g.x + g.advance;
        }
      } else if (b > maxEnd) {
        x1 = ln.x + ln.width + 4;
      }
      rects.push({
        frameId: ln.frame,
        x: x0,
        top: ln.top,
        w: Math.max(3, x1 - x0),
        h: ln.leading,
        frameRotation: ln.frameRotation || 0,
        rotCenterX: ln.rotCenterX || 0,
        rotCenterY: ln.rotCenterY || 0
      });
    }
    return rects;
  }
};
