// ============================================================================
// STAGE 6: REAL PDF 1.4 / PDF/X-1a-STYLE EXPORTER (FONTS, VECTORS, CMYK, IMAGES)
// ============================================================================
'use strict';

class PDFBuilder {
  constructor() {
    this.objects = []; // index 0 -> obj 1
  }
  addObj(body) {
    this.objects.push(body);
    return this.objects.length; // 1-based object number
  }
  setObj(num, body) {
    this.objects[num - 1] = body;
  }
  addStream(dictEntries, rawBytes) {
    const bytes = rawBytes instanceof Uint8Array ? rawBytes : textEncoder.encode(String(rawBytes));
    const dict = { ...dictEntries, Length: bytes.length };
    return this.addObj({ dict, stream: bytes });
  }
  serialize() {
    const chunks = [];
    const pushStr = (s) => chunks.push(textEncoder.encode(s));
    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const offsets = [0];
    let pos = chunks.reduce((a, b) => a + b.length, 0);

    for (let i = 0; i < this.objects.length; i++) {
      offsets.push(pos);
      const obj = this.objects[i];
      const hdr = `${i + 1} 0 obj\n`;
      pushStr(hdr);
      pos += hdr.length;
      if (obj && typeof obj === 'object' && obj.stream instanceof Uint8Array) {
        const dStr = PDFBuilder._fmtDict(obj.dict) + '\nstream\n';
        pushStr(dStr);
        pos += dStr.length;
        chunks.push(obj.stream);
        pos += obj.stream.length;
        const end = '\nendstream\nendobj\n';
        pushStr(end);
        pos += end.length;
      } else {
        const body = (typeof obj === 'string' ? obj : PDFBuilder._fmtVal(obj)) + '\nendobj\n';
        const b = textEncoder.encode(body);
        chunks.push(b);
        pos += b.length;
      }
    }

    const xrefPos = pos;
    let xref = `xref\n0 ${this.objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }
    pushStr(xref);
    const rootNum = this.rootObj || 1;
    const infoPart = this.infoObj ? `/Info ${this.infoObj} 0 R ` : '';
    pushStr(`trailer\n<< /Size ${this.objects.length + 1} /Root ${rootNum} 0 R ${infoPart}>>\nstartxref\n${xrefPos}\n%%EOF\n`);

    const total = chunks.reduce((a, b) => a + b.length, 0);
    const out = new Uint8Array(total);
    let p = 0;
    for (const c of chunks) { out.set(c, p); p += c.length; }
    return out;
  }

  static _fmtDict(d) {
    const parts = [];
    for (const [k, v] of Object.entries(d)) {
      if (v === undefined || v === null) continue;
      parts.push(`/${k} ${PDFBuilder._fmtVal(v)}`);
    }
    return `<< ${parts.join(' ')} >>`;
  }

  static _fmtVal(v) {
    if (typeof v === 'string') return v;
    if (typeof v === 'number') return Number(v.toFixed(4)).toString();
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (Array.isArray(v)) return '[' + v.map(PDFBuilder._fmtVal).join(' ') + ']';
    if (typeof v === 'object') return PDFBuilder._fmtDict(v);
    return String(v);
  }
}

function pdfStr(s) {
  return '(' + String(s || '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')';
}

function hex4(n) {
  return (n & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
}

const PDFExporter = {
  async export(doc, opts = {}) {
    const preset = opts.preset || 'press'; // 'screen' | 'proof' | 'press'
    const isPress = preset === 'press';
    const marks = !!opts.marks;
    const includeBleed = opts.bleed !== false;
    const spreadsMode = !!opts.spreads;
    const bookletMode = !!opts.booklet;
    const onProblem = opts.onProblem || 'fail'; // 'fail' | 'fix'
    const outputCondition = opts.outputCondition || 'CGATS TR 001';
    const pageRange = opts.pageRange || null; // optional [1-based indices]

    // 1. Press preflight gate (M41, G7)
    if (isPress) {
      const issues = doc.preflight(true).filter(it =>
        it.rule === 'rgb-in-press' || it.rule === 'live-transparency' || it.rule === 'missing-font'
      );
      if (issues.length > 0 && onProblem === 'fail') {
        const summary = issues.map(i => `[${i.rule}] Page ${i.page} (${i.frame || 'doc'}): ${i.message}`).join('; ');
        throw new Error(`Press PDF export blocked (${issues.length} PDF/X-1a rule violation(s)): ${summary}`);
      }
    }

    const pdf = new PDFBuilder();
    const fontCache = new Map(); // cssFamily -> { pdfName, objNum, font, usedGids: Map<gid, string> }
    const imageCache = new Map(); // cacheKey -> { pdfName, objNum }
    const spotCache = new Map();  // swatchName -> { pdfName, objNum }
    const gsCache = new Map();    // key -> { pdfName, objNum }

    // 2. Determine sheet layouts (single pages, reader spreads, or booklet printer's spreads)
    let targetPages = doc.pages.slice();
    if (Array.isArray(pageRange) && pageRange.length > 0) {
      targetPages = pageRange.map(i => doc.pages[i - 1]).filter(Boolean);
    }
    let sheets = []; // Array of { pages: [Page|null, ...], isSpread }
    if (bookletMode) {
      // M43 / G19: Booklet printer's imposition (for 8 pages: 8|1, 2|7, 6|3, 4|5)
      const padded = targetPages.slice();
      while (padded.length % 4 !== 0) padded.push(null);
      const N = padded.length;
      for (let s = 0; s < N / 4; s++) {
        sheets.push({ pages: [padded[N - 1 - 2 * s], padded[2 * s]], isSpread: true });
        sheets.push({ pages: [padded[2 * s + 1], padded[N - 2 - 2 * s]], isSpread: true });
      }
    } else if (spreadsMode && doc.facingPages) {
      for (const sp of doc.getSpreads()) {
        const ps = sp.pages.filter(p => targetPages.includes(p));
        if (ps.length > 0) sheets.push({ pages: ps, isSpread: ps.length > 1 });
      }
    } else {
      sheets = targetPages.map(p => ({ pages: [p], isSpread: false }));
    }

    // Reserve catalog, pages, info
    const catalogObj = pdf.addObj('');
    const pagesObj = pdf.addObj('');
    const infoObj = pdf.addObj({
      Title: pdfStr(doc.title),
      Creator: pdfStr(`Tor Designs ${TOR_VERSION}`),
      Producer: pdfStr(`Tor Designs ${TOR_VERSION} PDF Engine`),
      GTS_PDFXVersion: isPress ? pdfStr('PDF/X-1:2001') : undefined,
      Trapped: '/False'
    });
    pdf.rootObj = catalogObj;
    pdf.infoObj = infoObj;

    // Helper: register font (defer building ToUnicode/Descriptor until after all pages collected)
    const ensureFont = (fontObj) => {
      const f = fontObj || FontRegistry.fallback();
      const k = f.cssFamily || f.psName;
      if (!fontCache.has(k)) {
        const pdfName = `F${fontCache.size + 1}`;
        const objNum = pdf.addObj('');
        fontCache.set(k, { pdfName, objNum, font: f, usedGids: new Map() });
      }
      return fontCache.get(k);
    };

    // Helper: register Spot color space
    const ensureSpot = (swatch) => {
      if (!spotCache.has(swatch.name)) {
        const pdfName = `CS${spotCache.size + 1}`;
        const [c, m, y, k] = (swatch.values || [0, 0, 0, 100]).map(v => clamp(v, 0, 100) / 100);
        const fnObj = pdf.addObj({
          FunctionType: 2,
          Domain: [0, 1],
          C0: [0, 0, 0, 0],
          C1: [c, m, y, k],
          N: 1
        });
        const safeName = '/' + swatch.name.replace(/[^A-Za-z0-9_-]/g, '_');
        const csObj = pdf.addObj(`[/Separation ${safeName} /DeviceCMYK ${fnObj} 0 R]`);
        spotCache.set(swatch.name, { pdfName, objNum: csObj });
      }
      return spotCache.get(swatch.name);
    };

    // Helper: register ExtGState (only in non-press mode; press mode flattens transparency!)
    const ensureGS = (opacity, blendMode) => {
      const bm = blendMode || 'Normal';
      const key = `${opacity.toFixed(3)}_${bm}`;
      if (!gsCache.has(key)) {
        const pdfName = `GS${gsCache.size + 1}`;
        const dict = { Type: '/ExtGState', ca: opacity, CA: opacity };
        if (bm !== 'Normal') dict.BM = `/${bm}`;
        const objNum = pdf.addObj(dict);
        gsCache.set(key, { pdfName, objNum });
      }
      return gsCache.get(key);
    };

    // Helper: embed image XObject (M40 / G12: JPEG untouched, 1-bit TIFF 1-bit!)
    const ensureImage = async (assetId, forceCmyk = false) => {
      const img = doc.assets[assetId];
      if (!img) return null;
      const cacheKey = `${assetId}_${forceCmyk ? 'cmyk' : 'orig'}`;
      if (imageCache.has(cacheKey)) return imageCache.get(cacheKey);

      const pdfName = `Im${imageCache.size + 1}`;
      let objNum;

      if (img.format === 'jpeg' && (!forceCmyk || img.colour === 'cmyk' || img.colour === 'gray')) {
        // Exact original JPEG bytes preserved verbatim!
        const cs = img.colour === 'cmyk' ? '/DeviceCMYK' : (img.colour === 'gray' ? '/DeviceGray' : '/DeviceRGB');
        const dict = {
          Type: '/XObject', Subtype: '/Image',
          Width: img.pixelsW, Height: img.pixelsH,
          ColorSpace: cs, BitsPerComponent: 8,
          Filter: '/DCTDecode'
        };
        if (img.colour === 'cmyk' && img.cmykInverted) {
          dict.Decode = [1, 0, 1, 0, 1, 0, 1, 0];
        }
        objNum = pdf.addStream(dict, img.bytes);
      } else if (img.colour === '1bit' && img.nativePixels) {
        // 1-bit line art stays 1-bit at full resolution!
        const comp = await zlibDeflate(img.nativePixels);
        objNum = pdf.addStream({
          Type: '/XObject', Subtype: '/Image',
          Width: img.pixelsW, Height: img.pixelsH,
          ColorSpace: '/DeviceGray', BitsPerComponent: 1,
          Filter: '/FlateDecode'
        }, comp);
      } else if (img.colour === 'cmyk' && img.nativePixels) {
        const comp = await zlibDeflate(img.nativePixels);
        objNum = pdf.addStream({
          Type: '/XObject', Subtype: '/Image',
          Width: img.pixelsW, Height: img.pixelsH,
          ColorSpace: '/DeviceCMYK', BitsPerComponent: 8,
          Filter: '/FlateDecode'
        }, comp);
      } else if (img.colour === 'gray' && img.nativePixels) {
        const comp = await zlibDeflate(img.nativePixels);
        objNum = pdf.addStream({
          Type: '/XObject', Subtype: '/Image',
          Width: img.pixelsW, Height: img.pixelsH,
          ColorSpace: '/DeviceGray', BitsPerComponent: 8,
          Filter: '/FlateDecode'
        }, comp);
      } else {
        // Extract pixel data from fullRgba or proxy canvas
        let rgba = img.fullRgba;
        let w = img.pixelsW, h = img.pixelsH;
        if (!rgba && img.proxy) {
          w = img.proxy.width; h = img.proxy.height;
          rgba = img.proxy.getContext('2d').getImageData(0, 0, w, h).data;
        }
        if (forceCmyk) {
          // Simple RGB -> CMYK conversion ("simple, no profile")
          const cmyk = new Uint8Array(w * h * 4);
          for (let i = 0; i < w * h; i++) {
            const [c, m, y, k] = ColorEngine.rgbToCmyk(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
            cmyk[i * 4] = Math.round(c * 2.55);
            cmyk[i * 4 + 1] = Math.round(m * 2.55);
            cmyk[i * 4 + 2] = Math.round(y * 2.55);
            cmyk[i * 4 + 3] = Math.round(k * 2.55);
          }
          const comp = await zlibDeflate(cmyk);
          objNum = pdf.addStream({
            Type: '/XObject', Subtype: '/Image',
            Width: w, Height: h, ColorSpace: '/DeviceCMYK', BitsPerComponent: 8, Filter: '/FlateDecode'
          }, comp);
        } else {
          const rgb = new Uint8Array(w * h * 3);
          for (let i = 0; i < w * h; i++) {
            rgb[i * 3] = rgba[i * 4];
            rgb[i * 3 + 1] = rgba[i * 4 + 1];
            rgb[i * 3 + 2] = rgba[i * 4 + 2];
          }
          const comp = await zlibDeflate(rgb);
          objNum = pdf.addStream({
            Type: '/XObject', Subtype: '/Image',
            Width: w, Height: h, ColorSpace: '/DeviceRGB', BitsPerComponent: 8, Filter: '/FlateDecode'
          }, comp);
        }
      }

      const rec = { pdfName, objNum };
      imageCache.set(cacheKey, rec);
      return rec;
    };

    // Helper: emit color operator for fill (isStroke=false) or stroke (isStroke=true)
    const colorOp = (swatchName, tint = 100, isStroke = false, opacity = 1) => {
      const sw = doc.getSwatch(swatchName);
      if (!sw || sw.space === 'None' || sw.name === '[None]') return null;
      const t = clamp(tint == null ? 100 : tint, 0, 100) / 100;
      // In press+fix mode, flatten opacity < 1 against white paper by scaling ink density
      const flatAlpha = (isPress && opacity < 1) ? opacity : 1;

      if (sw.space === 'Spot') {
        const sp = ensureSpot(sw);
        const op1 = isStroke ? `/${sp.pdfName} CS` : `/${sp.pdfName} cs`;
        const op2 = isStroke ? `${(t * flatAlpha).toFixed(4)} SCN` : `${(t * flatAlpha).toFixed(4)} scn`;
        return `${op1} ${op2}`;
      }
      if (sw.space === 'CMYK') {
        const [c, m, y, k] = (sw.values || [0, 0, 0, 100]).map(v => clamp(v, 0, 100) / 100 * t * flatAlpha);
        return `${c.toFixed(4)} ${m.toFixed(4)} ${y.toFixed(4)} ${k.toFixed(4)} ${isStroke ? 'K' : 'k'}`;
      }
      if (sw.space === 'Gray') {
        const g = 1 - (clamp((sw.values && sw.values[0]) || 0, 0, 100) / 100 * t * flatAlpha);
        return `${g.toFixed(4)} ${isStroke ? 'G' : 'g'}`;
      }
      if (sw.space === 'RGB') {
        const [r, g, b] = sw.values || [0, 0, 0];
        if (isPress) {
          // Simple no-profile conversion to CMYK
          const [c, m, y, k] = ColorEngine.rgbToCmyk(r, g, b).map(v => v / 100 * t * flatAlpha);
          return `${c.toFixed(4)} ${m.toFixed(4)} ${y.toFixed(4)} ${k.toFixed(4)} ${isStroke ? 'K' : 'k'}`;
        }
        const rf = (1 - (1 - r / 255) * t);
        const gf = (1 - (1 - g / 255) * t);
        const bf = (1 - (1 - b / 255) * t);
        return `${rf.toFixed(4)} ${gf.toFixed(4)} ${bf.toFixed(4)} ${isStroke ? 'RG' : 'rg'}`;
      }
      return null;
    };

    const pageObjNums = [];
    const refPage = doc.pages[0] || { w: 612, h: 792 };

    // 3. Emit each sheet
    for (const sheet of sheets) {
      const bleedPt = includeBleed ? doc.bleed : 0;
      const markMargin = marks ? 24 : 0;
      const sheetW = sheet.pages.reduce((acc, p) => acc + (p ? p.w : refPage.w), 0);
      const sheetH = Math.max(...sheet.pages.map(p => (p ? p.h : refPage.h)));

      const mediaW = sheetW + 2 * (bleedPt + markMargin);
      const mediaH = sheetH + 2 * (bleedPt + markMargin);
      const bleedBox = [markMargin, markMargin, markMargin + sheetW + 2 * bleedPt, markMargin + sheetH + 2 * bleedPt];
      const trimBox = [markMargin + bleedPt, markMargin + bleedPt, markMargin + bleedPt + sheetW, markMargin + bleedPt + sheetH];

      const cmds = [];
      const pageFonts = new Set();
      const pageImages = new Set();
      const pageSpots = new Set();
      const pageGS = new Set();

      // Coordinate helper: page-local (px, py) with y-down -> PDF (x, y) with y-up
      let curPageX = trimBox[0];
      const trimTopY = trimBox[3];

      // Draw each page on this sheet
      for (const page of sheet.pages) {
        const pw = page ? page.w : refPage.w;
        const ph = page ? page.h : refPage.h;
        if (!page) { curPageX += pw; continue; }

        const ox = curPageX;
        const oy = trimTopY; // page y=0 is at trimTopY, y grows down so pdfY = oy - y

        // Render parent page items first
        const parent = doc.parents.find(pr => pr.id === page.parentId);
        if (parent && parent.items) {
          for (const pi of parent.items) {
            if (page.overriddenParentItems && page.overriddenParentItems.includes(pi.id)) continue;
            const resolvedText = String(pi.text || '').replace(/\^#/g, page.name);
            const pStyle = pi.style || { family: 'Work Sans', style: 'Regular', size: 8, fill: '[Black]', align: 'center' };
            const fObj = FontRegistry.find(pStyle.family, pStyle.style) || FontRegistry.fallback();
            const fRec = ensureFont(fObj);
            pageFonts.add(fRec);
            const shaped = TextEngine.shapeRun(resolvedText, pStyle, fObj);
            let tx = pi.x;
            if (pStyle.align === 'center') tx += Math.max(0, (pi.w - shaped.width) / 2);
            else if (pStyle.align === 'right') tx += Math.max(0, pi.w - shaped.width);
            const asc = (fObj.ascender / fObj.unitsPerEm) * (pStyle.size || 8);
            const cOp = colorOp(pStyle.fill || '[Black]', 100, false, 1);
            if (cOp) {
              cmds.push('q', cOp);
              cmds.push(PDFExporter._emitGlyphsCmd(fRec, pStyle.size || 8, ox + tx, oy - (pi.y + asc), shaped.glyphs));
              cmds.push('Q');
            }
          }
        }

        // Render frames in layer order (bottom-to-top)
        for (const layer of doc.layers) {
          if (!layer.visible || !layer.printable) continue;
          const layerFrames = doc.frames.filter(f => f.pageId === page.id && f.layerId === layer.id);
          for (const f of layerFrames) {
            cmds.push('q');
            if (!isPress && (f.opacity < 1 || (f.blendMode && f.blendMode !== 'Normal'))) {
              const gs = ensureGS(f.opacity, f.blendMode);
              pageGS.add(gs);
              cmds.push(`/${gs.pdfName} gs`);
            }

            // Build frame path in PDF coordinates
            const pathCmds = PDFExporter._framePathCmds(f, ox, oy);

            // Fill & Stroke
            const fOp = colorOp(f.fill, f.fillTint, false, f.opacity);
            const sOp = (f.strokeWeight > 0) ? colorOp(f.stroke, f.strokeTint, true, f.opacity) : null;
            if (fOp && fOp.includes('/CS')) {
              const sw = doc.getSwatch(f.fill);
              if (sw) pageSpots.add(ensureSpot(sw));
            }
            if (sOp && sOp.includes('/CS')) {
              const sw = doc.getSwatch(f.stroke);
              if (sw) pageSpots.add(ensureSpot(sw));
            }

            if (fOp || sOp) {
              if (fOp) cmds.push(fOp);
              if (sOp) {
                cmds.push(sOp);
                cmds.push(`${f.strokeWeight.toFixed(3)} w`);
                if (f.subKind === 'balloon' && f.balloon && f.balloon.shape === 'whisper') {
                  cmds.push('[4 3] 0 d');
                } else if (f.strokeDash && f.strokeDash.length) {
                  cmds.push(`[${f.strokeDash.join(' ')}] 0 d`);
                }
              }
              cmds.push(pathCmds);
              cmds.push(fOp && sOp ? 'B' : (fOp ? 'f' : 'S'));
            }

            // Placed Image clipped to frame path
            if (f.imageAssetId && doc.assets[f.imageAssetId]) {
              const img = doc.assets[f.imageAssetId];
              const imRec = await ensureImage(f.imageAssetId, isPress && img.colour === 'rgb');
              if (imRec) {
                pageImages.add(imRec);
                const fit = f.imageFit || { offsetX: 0, offsetY: 0, scaleX: f.w / img.pixelsW, scaleY: f.h / img.pixelsH };
                const drawW = img.pixelsW * fit.scaleX;
                const drawH = img.pixelsH * fit.scaleY;
                const ix = ox + f.x + fit.offsetX;
                const iy = oy - (f.y + fit.offsetY + drawH);
                cmds.push('q', pathCmds, 'W n');
                cmds.push(`${drawW.toFixed(4)} 0 0 ${drawH.toFixed(4)} ${ix.toFixed(4)} ${iy.toFixed(4)} cm /${imRec.pdfName} Do`);
                cmds.push('Q');
                // Re-stroke frame border on top of clipped image
                if (sOp) {
                  cmds.push('q', sOp, `${f.strokeWeight.toFixed(3)} w`, pathCmds, 'S', 'Q');
                }
              }
            }

            // Text inside TextFrame (using exact glyph positions from TextEngine.layoutStory!)
            if (f.kind === 'TextFrame' && f.storyId && doc.stories[f.storyId]) {
              const lay = doc.layoutStory(f.storyId);
              const fLines = lay.lines.filter(l => l.frame === f.id);
              for (const ln of fLines) {
                if (!ln.glyphs || ln.glyphs.length === 0) continue;
                const fRec = ensureFont(ln.font);
                pageFonts.add(fRec);
                const tOp = colorOp(ln.style.fill || '[Black]', 100, false, f.opacity);
                if (tOp) {
                  if (tOp.includes('/CS')) {
                    const sw = doc.getSwatch(ln.style.fill);
                    if (sw) pageSpots.add(ensureSpot(sw));
                  }
                  cmds.push(tOp);
                }
                cmds.push(PDFExporter._emitGlyphsCmd(fRec, ln.style.size || 12, ox + ln.x, oy - ln.baseline, ln.glyphs));
              }
            }

            cmds.push('Q');
          }
        }

        curPageX += pw;
      }

      // Crop & Registration marks (M38)
      if (marks) {
        cmds.push('q 1 1 1 1 K 0.5 w');
        const [tx0, ty0, tx1, ty1] = trimBox;
        const off = 6, len = 14;
        // 4 corner crop marks
        cmds.push(`${tx0 - off - len} ${ty0} m ${tx0 - off} ${ty0} l ${tx0} ${ty0 - off - len} m ${tx0} ${ty0 - off} l S`);
        cmds.push(`${tx1 + off} ${ty0} m ${tx1 + off + len} ${ty0} l ${tx1} ${ty0 - off - len} m ${tx1} ${ty0 - off} l S`);
        cmds.push(`${tx0 - off - len} ${ty1} m ${tx0 - off} ${ty1} l ${tx0} ${ty1 + off} m ${tx0} ${ty1 + off + len} l S`);
        cmds.push(`${tx1 + off} ${ty1} m ${tx1 + off + len} ${ty1} l ${tx1} ${ty1 + off} m ${tx1} ${ty1 + off + len} l S`);
        // Registration crosshairs at mid-top & mid-bottom
        const mx = (tx0 + tx1) / 2;
        for (const ry of [ty0 - 12, ty1 + 12]) {
          cmds.push(`${mx - 6} ${ry} m ${mx + 6} ${ry} l ${mx} ${ry - 6} m ${mx} ${ry + 6} l S`);
        }
        cmds.push('Q');
      }

      const streamBytes = textEncoder.encode(cmds.join('\n') + '\n');
      const compStream = await zlibDeflate(streamBytes);
      const contentObj = pdf.addStream({ Filter: '/FlateDecode' }, compStream);

      const fontRes = {};
      for (const fr of pageFonts) fontRes[fr.pdfName] = `${fr.objNum} 0 R`;
      const xobjRes = {};
      for (const ir of pageImages) xobjRes[ir.pdfName] = `${ir.objNum} 0 R`;
      const csRes = {};
      for (const sr of pageSpots) csRes[sr.pdfName] = `${sr.objNum} 0 R`;
      const gsRes = {};
      for (const gr of pageGS) gsRes[gr.pdfName] = `${gr.objNum} 0 R`;

      const resources = {
        ProcSet: '[/PDF /Text /ImageB /ImageC /ImageI]',
        Font: Object.keys(fontRes).length ? fontRes : undefined,
        XObject: Object.keys(xobjRes).length ? xobjRes : undefined,
        ColorSpace: Object.keys(csRes).length ? csRes : undefined,
        ExtGState: Object.keys(gsRes).length ? gsRes : undefined
      };

      const pObj = pdf.addObj({
        Type: '/Page',
        Parent: `${pagesObj} 0 R`,
        MediaBox: [0, 0, mediaW, mediaH],
        BleedBox: bleedBox,
        TrimBox: trimBox,
        Resources: resources,
        Contents: `${contentObj} 0 R`
      });
      pageObjNums.push(pObj);
    }

    // 4. Finalize embedded Type0 CIDFont objects with /FontFile2 & /ToUnicode CMap
    for (const rec of fontCache.values()) {
      const f = rec.font;
      const scaleTo1000 = 1000 / f.unitsPerEm;
      const compFont = await zlibDeflate(f.bytes);
      const fontStreamDict = { Filter: '/FlateDecode' };
      if (f.isCFF) fontStreamDict.Subtype = '/OpenType';
      else fontStreamDict.Length1 = f.bytes.length;
      const fontFileObj = pdf.addStream(fontStreamDict, compFont);

      const fdDict = {
        Type: '/FontDescriptor',
        FontName: '/' + f.psName,
        Flags: 32,
        FontBBox: f.bbox.map(v => Math.round(v * scaleTo1000)),
        ItalicAngle: f.isItalic ? -12 : 0,
        Ascent: Math.round(f.ascender * scaleTo1000),
        Descent: Math.round(f.descender * scaleTo1000),
        CapHeight: Math.round(f.capHeight * scaleTo1000),
        StemV: f.weightClass >= 600 ? 120 : 80
      };
      if (f.isCFF) fdDict.FontFile3 = `${fontFileObj} 0 R`;
      else fdDict.FontFile2 = `${fontFileObj} 0 R`;
      const fdObj = pdf.addObj(fdDict);

      // Build /W width array for all used glyphs
      const wEntries = [];
      const bfEntries = [];
      const sortedGids = Array.from(rec.usedGids.entries()).sort((a, b) => a[0] - b[0]);
      for (const [gid, str] of sortedGids) {
        const w1000 = Math.round(f.getAdvance(gid) * scaleTo1000);
        wEntries.push(`${gid} [${w1000}]`);
        let uniHex = '';
        for (let i = 0; i < str.length; i++) uniHex += hex4(str.charCodeAt(i));
        bfEntries.push(`<${hex4(gid)}> <${uniHex || '0020'}>`);
      }

      // ToUnicode CMap (split into chunks of 100 per PDF spec)
      let cmapBody = `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n`;
      for (let i = 0; i < bfEntries.length; i += 100) {
        const chunk = bfEntries.slice(i, i + 100);
        cmapBody += `${chunk.length} beginbfchar\n${chunk.join('\n')}\nendbfchar\n`;
      }
      cmapBody += `endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n`;
      const compCmap = await zlibDeflate(textEncoder.encode(cmapBody));
      const toUniObj = pdf.addStream({ Filter: '/FlateDecode' }, compCmap);

      const cidObj = pdf.addObj({
        Type: '/Font',
        Subtype: f.isCFF ? '/CIDFontType0' : '/CIDFontType2',
        BaseFont: '/' + f.psName,
        CIDSystemInfo: { Registry: '(Adobe)', Ordering: '(Identity)', Supplement: 0 },
        FontDescriptor: `${fdObj} 0 R`,
        DW: Math.round(f.unitsPerEm * 0.5 * scaleTo1000),
        W: `[${wEntries.join(' ')}]`,
        CIDToGIDMap: '/Identity'
      });

      pdf.setObj(rec.objNum, {
        Type: '/Font',
        Subtype: '/Type0',
        BaseFont: '/' + f.psName,
        Encoding: '/Identity-H',
        DescendantFonts: `[${cidObj} 0 R]`,
        ToUnicode: `${toUniObj} 0 R`
      });
    }

    // 5. Pages tree & Catalog (with OutputIntents for Press PDF/X-1a style)
    pdf.setObj(pagesObj, {
      Type: '/Pages',
      Kids: pageObjNums.map(n => `${n} 0 R`),
      Count: pageObjNums.length
    });

    const catDict = { Type: '/Catalog', Pages: `${pagesObj} 0 R` };
    if (isPress) {
      const oiObj = pdf.addObj({
        Type: '/OutputIntent',
        S: '/GTS_PDFX',
        OutputConditionIdentifier: pdfStr(outputCondition),
        OutputCondition: pdfStr(outputCondition),
        RegistryName: pdfStr('http://www.color.org'),
        Info: pdfStr(`${outputCondition} (PDF/X-1a style, not certified)`)
      });
      catDict.OutputIntents = `[${oiObj} 0 R]`;
    }
    pdf.setObj(catalogObj, catDict);

    return pdf.serialize();
  },

  /**
   * Emit exact glyph positioning using PDF TJ array so screen and PDF agree within < 0.001 in
   * AND Poppler pdftotext extracts exact words/characters!
   */
  _emitGlyphsCmd(fontRec, fontSize, lineX, pdfBaselineY, glyphs) {
    const f = fontRec.font;
    const scaleTo1000 = 1000 / f.unitsPerEm;
    const tjParts = [];
    let expectedX = 0;
    let hexBuf = '';

    const flushHex = () => {
      if (hexBuf) { tjParts.push(`<${hexBuf}>`); hexBuf = ''; }
    };

    for (const g of glyphs) {
      fontRec.usedGids.set(g.gid, g.text);
      const deltaPt = g.x - expectedX;
      if (Math.abs(deltaPt) > 0.005) {
        flushHex();
        // PDF TJ adjustment is in thousandths of a unit of text space (negative moves right)
        const adj = -(deltaPt / fontSize) * 1000;
        tjParts.push(adj.toFixed(2));
        expectedX = g.x;
      }
      hexBuf += hex4(g.gid);
      const defaultAdvPt = (Math.round(f.getAdvance(g.gid) * scaleTo1000) / 1000) * fontSize;
      expectedX += defaultAdvPt;
    }
    flushHex();
    return `BT /${fontRec.pdfName} ${fontSize.toFixed(3)} Tf 1 0 0 1 ${lineX.toFixed(4)} ${pdfBaselineY.toFixed(4)} Tm [${tjParts.join(' ')}] TJ ET`;
  },

  _framePathCmds(f, ox, oy) {
    const x = ox + f.x;
    const yTop = oy - f.y;
    const yBot = oy - (f.y + f.h);
    const w = f.w, h = f.h;

    if (f.subKind === 'balloon' && f.balloon) {
      return PDFExporter._balloonPathCmds(f, ox, oy);
    }
    if (f.kind === 'Oval') {
      const cx = x + w / 2, cy = yBot + h / 2;
      const rx = w / 2, ry = h / 2, k = 0.55228475;
      return [
        `${(cx + rx).toFixed(3)} ${cy.toFixed(3)} m`,
        `${(cx + rx).toFixed(3)} ${(cy + ry * k).toFixed(3)} ${(cx + rx * k).toFixed(3)} ${(cy + ry).toFixed(3)} ${cx.toFixed(3)} ${(cy + ry).toFixed(3)} c`,
        `${(cx - rx * k).toFixed(3)} ${(cy + ry).toFixed(3)} ${(cx - rx).toFixed(3)} ${(cy + ry * k).toFixed(3)} ${(cx - rx).toFixed(3)} ${cy.toFixed(3)} c`,
        `${(cx - rx).toFixed(3)} ${(cy - ry * k).toFixed(3)} ${(cx - rx * k).toFixed(3)} ${(cy - ry).toFixed(3)} ${cx.toFixed(3)} ${(cy - ry).toFixed(3)} c`,
        `${(cx + rx * k).toFixed(3)} ${(cy - ry).toFixed(3)} ${(cx + rx).toFixed(3)} ${(cy - ry * k).toFixed(3)} ${(cx + rx).toFixed(3)} ${cy.toFixed(3)} c h`
      ].join(' ');
    }
    if (f.kind === 'GraphicLine') {
      return `${x.toFixed(3)} ${yTop.toFixed(3)} m ${(x + w).toFixed(3)} ${yBot.toFixed(3)} l`;
    }
    if (f.points && f.points.length >= 3) {
      const pts = f.points;
      const out = [`${(x + pts[0].x).toFixed(3)} ${(yTop - pts[0].y).toFixed(3)} m`];
      for (let i = 1; i < pts.length; i++) {
        out.push(`${(x + pts[i].x).toFixed(3)} ${(yTop - pts[i].y).toFixed(3)} l`);
      }
      out.push('h');
      return out.join(' ');
    }
    return `${x.toFixed(3)} ${yBot.toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)} re`;
  },

  _balloonPathCmds(f, ox, oy) {
    // Unified outline for balloon body + tail(s) so there is no dividing line between tail and body
    const pts = BalloonGeom.buildOutline(f);
    if (!pts || pts.length < 3) {
      return `${(ox + f.x).toFixed(3)} ${(oy - f.y - f.h).toFixed(3)} ${f.w.toFixed(3)} ${f.h.toFixed(3)} re`;
    }
    const out = [`${(ox + f.x + pts[0].x).toFixed(3)} ${(oy - (f.y + pts[0].y)).toFixed(3)} m`];
    for (let i = 1; i < pts.length; i++) {
      out.push(`${(ox + f.x + pts[i].x).toFixed(3)} ${(oy - (f.y + pts[i].y)).toFixed(3)} l`);
    }
    out.push('h');
    return out.join(' ');
  }
};
