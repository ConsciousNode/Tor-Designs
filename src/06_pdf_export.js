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
  lastExportReport: { rasterised: [], convertedImages: [] },

  _swatchToCmyk01(doc, swatchName, tint = 100) {
    const sw = doc.getSwatch(swatchName);
    if (!sw || sw.space === 'None' || sw.name === '[None]') return null;
    const t = clamp(tint == null ? 100 : tint, 0, 100) / 100;
    if (sw.space === 'CMYK' || sw.space === 'Spot') {
      const [c, m, y, k] = (sw.values || [0, 0, 0, 100]).map(v => (clamp(v, 0, 100) / 100) * t);
      return [c, m, y, k];
    }
    if (sw.space === 'Gray') {
      const k = (clamp((sw.values && sw.values[0]) || 0, 0, 100) / 100) * t;
      return [0, 0, 0, k];
    }
    if (sw.space === 'RGB') {
      const [r, g, b] = sw.values || [0, 0, 0];
      const [c, m, y, k] = ColorEngine.rgbToCmyk(r, g, b).map(v => (v / 100) * t);
      return [c, m, y, k];
    }
    return null;
  },

  /**
   * B2: Composite a cluster of overlapping frames containing transparency or blend modes
   * in CMYK channel space at 300+ ppi, matching PDF/Ghostscript CMYK transparency blending.
   */
  async _rasteriseTransparencyRegion(doc, framesInOrder, region, dpi = 300) {
    const scale = dpi / 72;
    const wPx = Math.max(1, Math.min(4096, Math.ceil((region.x1 - region.x0) * scale)));
    const hPx = Math.max(1, Math.min(4096, Math.ceil((region.y1 - region.y0) * scale)));
    const effScaleX = wPx / (region.x1 - region.x0);
    const effScaleY = hPx / (region.y1 - region.y0);

    // CMYK float buffer initialized to white paper [0, 0, 0, 0]
    const buf = new Float32Array(wPx * hPx * 4);
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = wPx;
    maskCanvas.height = hPx;
    const mctx = maskCanvas.getContext('2d', { willReadFrequently: true });

    const blendCmykChannel = (cb, cs, mode) => {
      // PDF §11.3.5: CMYK blend modes operate on subtractive complement (1 - c)
      if (!mode || mode === 'Normal') return cs;
      const b = 1 - cb, s = 1 - cs;
      let r = s;
      if (mode === 'Multiply') r = b * s;
      else if (mode === 'Screen') r = b + s - b * s;
      else if (mode === 'Overlay') r = b <= 0.5 ? (2 * b * s) : (1 - 2 * (1 - b) * (1 - s));
      else if (mode === 'Darken') r = Math.min(b, s);
      else if (mode === 'Lighten') r = Math.max(b, s);
      return clamp(1 - r, 0, 1);
    };

    const compositeSolid = (maskData, cmyk, alpha, mode) => {
      const [sc, sm, sy, sk] = cmyk;
      const total = wPx * hPx;
      for (let i = 0; i < total; i++) {
        const ma = (maskData[i * 4 + 3] / 255) * alpha;
        if (ma <= 0) continue;
        const p = i * 4;
        const bc = buf[p], bm = buf[p + 1], by = buf[p + 2], bk = buf[p + 3];
        const rc = blendCmykChannel(bc, sc, mode);
        const rm = blendCmykChannel(bm, sm, mode);
        const ry = blendCmykChannel(by, sy, mode);
        const rk = blendCmykChannel(bk, sk, mode);
        buf[p] = bc * (1 - ma) + rc * ma;
        buf[p + 1] = bm * (1 - ma) + rm * ma;
        buf[p + 2] = by * (1 - ma) + ry * ma;
        buf[p + 3] = bk * (1 - ma) + rk * ma;
      }
    };

    const traceLocal = (ctx, f) => {
      ctx.beginPath();
      const rot = f.rotation || 0;
      const hasRot = Math.abs(rot) > 0.01;
      if (hasRot) {
        const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
        const lw = f.localW || f.w, lh = f.localH || f.h;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.rect(-lw / 2, -lh / 2, lw, lh);
        ctx.restore();
        return;
      }
      if (f.subKind === 'balloon' && f.balloon) {
        const pts = BalloonGeom.buildOutline(f);
        if (pts.length >= 3) {
          ctx.moveTo(f.x + pts[0].x, f.y + pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(f.x + pts[i].x, f.y + pts[i].y);
          ctx.closePath();
          for (const c of BalloonGeom.trail(f)) { ctx.moveTo(f.x + c.x + c.r, f.y + c.y); ctx.arc(f.x + c.x, f.y + c.y, c.r, 0, Math.PI * 2); ctx.closePath(); }
          return;
        }
      }
      if (f.kind === 'Oval') {
        ctx.ellipse(f.x + f.w / 2, f.y + f.h / 2, Math.max(0.5, f.w / 2), Math.max(0.5, f.h / 2), 0, 0, Math.PI * 2);
      } else if (f.points && f.points.length >= 3) {
        ctx.moveTo(f.x + f.points[0].x, f.y + f.points[0].y);
        for (let i = 1; i < f.points.length; i++) ctx.lineTo(f.x + f.points[i].x, f.y + f.points[i].y);
        ctx.closePath();
      } else {
        ctx.rect(f.x, f.y, f.w, f.h);
      }
    };

    for (const f of framesInOrder) {
      const alpha = clamp(f.opacity != null ? f.opacity : 1, 0, 1);
      const mode = f.blendMode || 'Normal';
      // Drop shadow under frame
      if (f.dropShadow) {
        mctx.clearRect(0, 0, wPx, hPx);
        mctx.save();
        mctx.scale(effScaleX, effScaleY);
        mctx.translate(-region.x0 + (f.dropShadow.dx || 3), -region.y0 + (f.dropShadow.dy || 3));
        mctx.fillStyle = '#000';
        traceLocal(mctx, f);
        mctx.fill();
        mctx.restore();
        const sd = mctx.getImageData(0, 0, wPx, hPx).data;
        compositeSolid(sd, [0, 0, 0, 1], 0.35 * alpha, 'Multiply');
      }

      // Fill
      const fillCmyk = PDFExporter._swatchToCmyk01(doc, f.fill, f.fillTint);
      if (fillCmyk) {
        mctx.clearRect(0, 0, wPx, hPx);
        mctx.save();
        mctx.scale(effScaleX, effScaleY);
        mctx.translate(-region.x0, -region.y0);
        mctx.fillStyle = '#000';
        traceLocal(mctx, f);
        mctx.fill();
        mctx.restore();
        const fd = mctx.getImageData(0, 0, wPx, hPx).data;
        compositeSolid(fd, fillCmyk, alpha, mode);
      }

      // Placed image inside affected region
      if (f.imageAssetId && doc.assets[f.imageAssetId]) {
        const img = doc.assets[f.imageAssetId];
        if (img.proxy) {
          mctx.clearRect(0, 0, wPx, hPx);
          mctx.save();
          mctx.scale(effScaleX, effScaleY);
          mctx.translate(-region.x0, -region.y0);
          traceLocal(mctx, f);
          mctx.clip();
          const fit = f.imageFit || { offsetX: 0, offsetY: 0, scaleX: f.w / img.pixelsW, scaleY: f.h / img.pixelsH };
          mctx.drawImage(img.proxy, f.x + fit.offsetX, f.y + fit.offsetY, img.pixelsW * fit.scaleX, img.pixelsH * fit.scaleY);
          mctx.restore();
          const id = mctx.getImageData(0, 0, wPx, hPx).data;
          const total = wPx * hPx;
          for (let i = 0; i < total; i++) {
            const ma = (id[i * 4 + 3] / 255) * alpha;
            if (ma <= 0) continue;
            const [sc, sm, sy, sk] = ColorEngine.rgbToCmyk(id[i * 4], id[i * 4 + 1], id[i * 4 + 2]).map(v => v / 100);
            const p = i * 4;
            buf[p] = buf[p] * (1 - ma) + blendCmykChannel(buf[p], sc, mode) * ma;
            buf[p + 1] = buf[p + 1] * (1 - ma) + blendCmykChannel(buf[p + 1], sm, mode) * ma;
            buf[p + 2] = buf[p + 2] * (1 - ma) + blendCmykChannel(buf[p + 2], sy, mode) * ma;
            buf[p + 3] = buf[p + 3] * (1 - ma) + blendCmykChannel(buf[p + 3], sk, mode) * ma;
          }
        }
      }

      // Stroke
      const strokeCmyk = (f.strokeWeight > 0) ? PDFExporter._swatchToCmyk01(doc, f.stroke, f.strokeTint) : null;
      if (strokeCmyk) {
        mctx.clearRect(0, 0, wPx, hPx);
        mctx.save();
        mctx.scale(effScaleX, effScaleY);
        mctx.translate(-region.x0, -region.y0);
        mctx.strokeStyle = '#000';
        mctx.lineWidth = f.strokeWeight;
        traceLocal(mctx, f);
        mctx.stroke();
        mctx.restore();
        const sd = mctx.getImageData(0, 0, wPx, hPx).data;
        compositeSolid(sd, strokeCmyk, alpha, mode);
      }
    }

    const outBytes = new Uint8Array(wPx * hPx * 4);
    for (let i = 0; i < outBytes.length; i++) {
      outBytes[i] = Math.round(clamp(buf[i], 0, 1) * 255);
    }
    return { width: wPx, height: hPx, cmykBytes: outBytes };
  },

  async export(doc, opts = {}) {
    const preset = opts.preset || 'press'; // 'screen' | 'proof' | 'press'
    const isPress = preset === 'press';
    const marks = !!opts.marks;
    const includeBleed = opts.bleed !== false;
    const spreadsMode = !!opts.spreads;
    const bookletMode = !!opts.booklet;
    const onProblem = opts.onProblem === 'fix' ? 'fix' : 'fail'; // P9: anything but an explicit 'fix' stops
    const outputCondition = opts.outputCondition || 'CGATS TR 001';
    const pageRange = opts.pageRange || null;

    PDFExporter.lastExportReport = { rasterised: [], convertedImages: [] };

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
    const fontCache = new Map();
    const imageCache = new Map();
    const spotCache = new Map();
    const gsCache = new Map();

    // 2. Determine sheet layouts
    let targetPages = doc.pages.slice();
    if (Array.isArray(pageRange) && pageRange.length > 0) {
      targetPages = pageRange.map(i => doc.pages[i - 1]).filter(Boolean);
    }
    let sheets = [];
    if (bookletMode) {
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

    // B1 (R3) & B6 (R8): Embed image XObject at FULL original pixel resolution!
    const ensureImage = async (assetId, forceCmyk = false) => {
      const img = doc.assets[assetId];
      if (!img) return null;
      const cacheKey = `${assetId}_${forceCmyk ? 'cmyk' : 'orig'}`;
      if (imageCache.has(cacheKey)) return imageCache.get(cacheKey);

      const pdfName = `Im${imageCache.size + 1}`;
      let objNum;

      if (img.format === 'jpeg' && (!forceCmyk || img.colour === 'cmyk' || img.colour === 'gray')) {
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
        // B1: ALWAYS decode full-resolution original pixels (never the 1024 px screen proxy!)
        const full = await ImageEngine.getFullResolutionRGBA(img);
        const rgba = full.rgba;
        const w = full.w, h = full.h;
        if (forceCmyk) {
          PDFExporter.lastExportReport.convertedImages.push(`${img.fileName} (${w}×${h} px RGB→CMYK)`);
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

    const colorOp = (swatchName, tint = 100, isStroke = false, opacity = 1) => {
      const sw = doc.getSwatch(swatchName);
      if (!sw || sw.space === 'None' || sw.name === '[None]') return null;
      const t = clamp(tint == null ? 100 : tint, 0, 100) / 100;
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

      let curPageX = trimBox[0];
      const trimTopY = trimBox[3];

      for (const page of sheet.pages) {
        const pw = page ? page.w : refPage.w;
        const ph = page ? page.h : refPage.h;
        if (!page) { curPageX += pw; continue; }

        const ox = curPageX;
        const oy = trimTopY;

        // Render parent page items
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

        // Collect all visible, printable frames on this page in paint order
        const orderedFrames = [];
        for (const layer of doc.layers) {
          if (!layer.visible || !layer.printable) continue;
          for (const f of doc.frames) {
            if (f.pageId === page.id && f.layerId === layer.id) orderedFrames.push(f);
          }
        }

        // B2: Transparency flattening in Press+fix mode
        const rasterisedIds = new Set();
        if (isPress && onProblem === 'fix') {
          const transFrames = orderedFrames.filter(f => f.opacity < 1 || (f.blendMode && f.blendMode !== 'Normal') || f.dropShadow);
          if (transFrames.length > 0) {
            // Find all frames overlapping any transparent frame
            const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
            const cluster = new Set(transFrames);
            let grew = true;
            while (grew) {
              grew = false;
              for (const f of orderedFrames) {
                if (cluster.has(f)) continue;
                for (const tf of cluster) {
                  if (overlaps(f, tf)) { cluster.add(f); grew = true; break; }
                }
              }
            }
            const clusterOrdered = orderedFrames.filter(f => cluster.has(f));
            let rx0 = Infinity, ry0 = Infinity, rx1 = -Infinity, ry1 = -Infinity;
            for (const f of clusterOrdered) {
              const pad = (f.strokeWeight || 0) + (f.dropShadow ? Math.max(Math.abs(f.dropShadow.dx || 3), Math.abs(f.dropShadow.dy || 3)) + (f.dropShadow.blur || 6) : 0);
              rx0 = Math.min(rx0, f.x - pad);
              ry0 = Math.min(ry0, f.y - pad);
              rx1 = Math.max(rx1, f.x + f.w + pad);
              ry1 = Math.max(ry1, f.y + f.h + pad);
            }
            rx0 = Math.max(-bleedPt, rx0);
            ry0 = Math.max(-bleedPt, ry0);
            rx1 = Math.min(pw + bleedPt, rx1);
            ry1 = Math.min(ph + bleedPt, ry1);

            if (rx1 > rx0 && ry1 > ry0) {
              const rast = await PDFExporter._rasteriseTransparencyRegion(doc, clusterOrdered, { x0: rx0, y0: ry0, x1: rx1, y1: ry1 }, 300);
              const comp = await zlibDeflate(rast.cmykBytes);
              const imName = `ImFlat${imageCache.size + 1}`;
              const imObj = pdf.addStream({
                Type: '/XObject', Subtype: '/Image',
                Width: rast.width, Height: rast.height,
                ColorSpace: '/DeviceCMYK', BitsPerComponent: 8,
                Filter: '/FlateDecode'
              }, comp);
              const imRec = { pdfName: imName, objNum: imObj };
              imageCache.set(`__flat_${page.id}_${imName}`, imRec);
              pageImages.add(imRec);

              const rw = rx1 - rx0, rh = ry1 - ry0;
              const ix = ox + rx0, iy = oy - ry1;
              cmds.push('q');
              cmds.push(`${rw.toFixed(4)} 0 0 ${rh.toFixed(4)} ${ix.toFixed(4)} ${iy.toFixed(4)} cm /${imName} Do`);
              cmds.push('Q');

              for (const f of clusterOrdered) {
                rasterisedIds.add(f.id);
                PDFExporter.lastExportReport.rasterised.push(`Page ${page.name}: ${f.id} (${f.kind}, opacity ${Math.round((f.opacity != null ? f.opacity : 1) * 100)}%, blend ${f.blendMode || 'Normal'})`);
              }
            }
          }
        }

        // D2: Detect overlapping comic balloons on this page so they render as ONE joined outline
        const balloonFrames = orderedFrames.filter(f => !rasterisedIds.has(f.id) && f.subKind === 'balloon' && f.balloon);
        const joinedBalloons = new Set();
        for (let i = 0; i < balloonFrames.length; i++) {
          for (let j = i + 1; j < balloonFrames.length; j++) {
            const a = balloonFrames[i], b = balloonFrames[j];
            if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) {
              joinedBalloons.add(a.id);
              joinedBalloons.add(b.id);
            }
          }
        }
        let emittedJoinedBalloonPass = false;

        for (const f of orderedFrames) {
          if (rasterisedIds.has(f.id)) {
            // Still emit crisp vector text on top if a TextFrame was in the rasterised cluster
            if (f.kind === 'TextFrame' && f.storyId && doc.stories[f.storyId]) {
              cmds.push('q');
              PDFExporter._emitFrameText(cmds, doc, f, ox, oy, ensureFont, ensureSpot, colorOp, pageFonts, pageSpots, isPress);
              cmds.push('Q');
            }
            continue;
          }

          // D2: If this is the first balloon of a joined overlapping cluster, emit 2-pass outer-stroke then union-fill!
          if (joinedBalloons.has(f.id) && !emittedJoinedBalloonPass) {
            emittedJoinedBalloonPass = true;
            const clusterBalloons = balloonFrames.filter(b => joinedBalloons.has(b.id));
            // Pass 1: Double-width outer stroke for every balloon in the overlapping cluster
            for (const bf of clusterBalloons) {
              const sOp = (bf.strokeWeight > 0) ? colorOp(bf.stroke, bf.strokeTint, true, bf.opacity) : null;
              if (sOp) {
                cmds.push('q', sOp, `${(bf.strokeWeight * 2).toFixed(3)} w`, '1 j');
                if (bf.balloon.shape === 'whisper') cmds.push('[4 3] 0 d');
                cmds.push(PDFExporter._framePathCmds(bf, ox, oy), 'S', 'Q');
              }
            }
            // Pass 2: Opaque fills cover all internal overlapping stroke seams
            for (const bf of clusterBalloons) {
              const fOp = colorOp(bf.fill, bf.fillTint, false, bf.opacity);
              if (fOp) {
                cmds.push('q', fOp, PDFExporter._framePathCmds(bf, ox, oy), 'f', 'Q');
              }
            }
            // Pass 3: Text for each balloon in cluster
            for (const bf of clusterBalloons) {
              cmds.push('q');
              PDFExporter._emitFrameText(cmds, doc, bf, ox, oy, ensureFont, ensureSpot, colorOp, pageFonts, pageSpots, isPress);
              cmds.push('Q');
            }
            continue;
          }
          if (joinedBalloons.has(f.id)) continue;

          cmds.push('q');
          if (!isPress && (f.opacity < 1 || (f.blendMode && f.blendMode !== 'Normal'))) {
            const gs = ensureGS(f.opacity, f.blendMode);
            pageGS.add(gs);
            cmds.push(`/${gs.pdfName} gs`);
          }

          const rot = f.rotation || 0;
          const hasRot = Math.abs(rot) > 0.01;
          const pathCmds = PDFExporter._framePathCmds(f, ox, oy);

          // C4: Gradient fill (smooth multi-band clipped fill compatible with PDF 1.4 & PDF/X-1a)
          if (f.gradient && f.gradient.stops && f.gradient.stops.length >= 2) {
            const c0 = PDFExporter._swatchToCmyk01(doc, f.gradient.stops[0].swatch || '[Paper]', 100) || [0, 0, 0, 0];
            const c1 = PDFExporter._swatchToCmyk01(doc, f.gradient.stops[1].swatch || '[Black]', 100) || [0, 0, 0, 1];
            const steps = 32;
            cmds.push('q', pathCmds, 'W n');
            const gx = ox + f.x, gyBot = oy - (f.y + f.h);
            for (let s = 0; s < steps; s++) {
              const t = s / (steps - 1);
              const cc = c0[0] + (c1[0] - c0[0]) * t;
              const cm = c0[1] + (c1[1] - c0[1]) * t;
              const cy = c0[2] + (c1[2] - c0[2]) * t;
              const ck = c0[3] + (c1[3] - c0[3]) * t;
              cmds.push(`${cc.toFixed(4)} ${cm.toFixed(4)} ${cy.toFixed(4)} ${ck.toFixed(4)} k`);
              if (f.gradient.type === 'radial') {
                const rad = Math.max(f.w, f.h) * (1 - t);
                const rcx = gx + f.w / 2, rcy = gyBot + f.h / 2;
                const k = 0.55228475;
                cmds.push(`${(rcx + rad).toFixed(2)} ${rcy.toFixed(2)} m ${(rcx + rad).toFixed(2)} ${(rcy + rad * k).toFixed(2)} ${(rcx + rad * k).toFixed(2)} ${(rcy + rad).toFixed(2)} ${rcx.toFixed(2)} ${(rcy + rad).toFixed(2)} c ${(rcx - rad * k).toFixed(2)} ${(rcy + rad).toFixed(2)} ${(rcx - rad).toFixed(2)} ${(rcy + rad * k).toFixed(2)} ${(rcx - rad).toFixed(2)} ${rcy.toFixed(2)} c ${(rcx - rad).toFixed(2)} ${(rcy - rad * k).toFixed(2)} ${(rcx - rad * k).toFixed(2)} ${(rcy - rad).toFixed(2)} ${rcx.toFixed(2)} ${(rcy - rad).toFixed(2)} c ${(rcx + rad * k).toFixed(2)} ${(rcy - rad).toFixed(2)} ${(rcx + rad).toFixed(2)} ${(rcy - rad * k).toFixed(2)} ${(rcx + rad).toFixed(2)} ${rcy.toFixed(2)} c h f`);
              } else {
                const bw = f.w / steps + 0.5;
                cmds.push(`${(gx + (s / steps) * f.w).toFixed(3)} ${gyBot.toFixed(3)} ${bw.toFixed(3)} ${f.h.toFixed(3)} re f`);
              }
            }
            cmds.push('Q');
          }

          // Fill & Stroke
          const fOp = f.gradient ? null : colorOp(f.fill, f.fillTint, false, f.opacity);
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
              if (hasRot) {
                const rcx = ox + f.x + f.w / 2, rcy = oy - (f.y + f.h / 2);
                const rad = (-rot * Math.PI) / 180;
                const cos = Math.cos(rad), sin = Math.sin(rad);
                cmds.push(`1 0 0 1 ${rcx.toFixed(4)} ${rcy.toFixed(4)} cm ${cos.toFixed(6)} ${sin.toFixed(6)} ${(-sin).toFixed(6)} ${cos.toFixed(6)} 0 0 cm 1 0 0 1 ${(-rcx).toFixed(4)} ${(-rcy).toFixed(4)} cm`);
              }
              cmds.push(`${drawW.toFixed(4)} 0 0 ${drawH.toFixed(4)} ${ix.toFixed(4)} ${iy.toFixed(4)} cm /${imRec.pdfName} Do`);
              cmds.push('Q');
              if (sOp) {
                cmds.push('q', sOp, `${f.strokeWeight.toFixed(3)} w`, pathCmds, 'S', 'Q');
              }
            }
          }

          // Text inside TextFrame (B5: rotated Tm when frame has rotation!)
          if (f.kind === 'TextFrame' && f.storyId && doc.stories[f.storyId]) {
            PDFExporter._emitFrameText(cmds, doc, f, ox, oy, ensureFont, ensureSpot, colorOp, pageFonts, pageSpots, isPress);
          }

          cmds.push('Q');
        }

        curPageX += pw;
      }

      // Crop & Registration marks (M38)
      if (marks) {
        cmds.push('q 1 1 1 1 K 0.5 w');
        const [tx0, ty0, tx1, ty1] = trimBox;
        const off = 6, len = 14;
        cmds.push(`${tx0 - off - len} ${ty0} m ${tx0 - off} ${ty0} l ${tx0} ${ty0 - off - len} m ${tx0} ${ty0 - off} l S`);
        cmds.push(`${tx1 + off} ${ty0} m ${tx1 + off + len} ${ty0} l ${tx1} ${ty0 - off - len} m ${tx1} ${ty0 - off} l S`);
        cmds.push(`${tx0 - off - len} ${ty1} m ${tx0 - off} ${ty1} l ${tx0} ${ty1 + off} m ${tx0} ${ty1 + off + len} l S`);
        cmds.push(`${tx1 + off} ${ty1} m ${tx1 + off + len} ${ty1} l ${tx1} ${ty1 + off} m ${tx1} ${ty1 + off + len} l S`);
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
        // P3: blend in CMYK, so a proof's see-through colours match the press file
        Group: (preset === 'proof' && resources.ExtGState) ? '<< /S /Transparency /CS /DeviceCMYK /I true >>' : undefined,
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

    // 5. Pages tree & Catalog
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

  /** Emit all laid-out lines for a TextFrame, honoring rotation (B5 / R7) and range styles. */
  _emitFrameText(cmds, doc, f, ox, oy, ensureFont, ensureSpot, colorOp, pageFonts, pageSpots, isPress) {
    const lay = doc.layoutStory(f.storyId);
    const fLines = lay.lines.filter(l => l.frame === f.id);
    for (const ln of fLines) {
      if (!ln.glyphs || ln.glyphs.length === 0) continue;
      const rot = ln.frameRotation || 0;
      const hasRot = Math.abs(rot) > 0.01;
      const rad = hasRot ? (-rot * Math.PI) / 180 : 0; // y-down clockwise -> y-up counter-clockwise = -rot
      const cos = Math.cos(rad), sin = Math.sin(rad);

      // Group consecutive glyphs with identical font, size, and fill
      let i = 0;
      while (i < ln.glyphs.length) {
        const g0 = ln.glyphs[i];
        const gFont = g0.font || ln.font;
        const gSize = g0.size || ln.style.size || 12;
        const gFill = g0.fill || ln.style.fill || '[Black]';
        let j = i + 1;
        while (j < ln.glyphs.length) {
          const gj = ln.glyphs[j];
          if ((gj.font || ln.font) !== gFont || (gj.size || ln.style.size || 12) !== gSize || (gj.fill || ln.style.fill || '[Black]') !== gFill) break;
          j++;
        }
        const subGlyphs = ln.glyphs.slice(i, j);
        const fRec = ensureFont(gFont);
        pageFonts.add(fRec);
        const tOp = colorOp(gFill, 100, false, f.opacity);
        if (tOp) {
          if (tOp.includes('/CS')) {
            const sw = doc.getSwatch(gFill);
            if (sw) pageSpots.add(ensureSpot(sw));
          }
          cmds.push(tOp);
        }
        const baseX = ox + ln.x + subGlyphs[0].x;
        const baseY = oy - (ln.baseline - (g0.baselineShift || 0));
        const shiftedGlyphs = subGlyphs.map(g => ({ ...g, x: g.x - subGlyphs[0].x }));

        if (hasRot) {
          const rcx = ox + ln.rotCenterX;
          const rcy = oy - ln.rotCenterY;
          const dx = baseX - rcx;
          const dy = baseY - rcy;
          const tx = rcx + dx * cos - dy * sin;
          const ty = rcy + dx * sin + dy * cos;
          cmds.push(PDFExporter._emitGlyphsCmd(fRec, gSize, tx, ty, shiftedGlyphs, [cos, sin, -sin, cos]));
        } else {
          cmds.push(PDFExporter._emitGlyphsCmd(fRec, gSize, baseX, baseY, shiftedGlyphs));
        }
        i = j;
      }

      // Paragraph rule below (M22)
      if (ln.ruleBelow) {
        const ry = oy - (ln.baseline + 3);
        const rOp = colorOp(ln.style.fill || '[Black]', 100, true, f.opacity);
        if (rOp) cmds.push(`q ${rOp} ${(ln.ruleBelow.weight || 0.75).toFixed(2)} w ${(ox + ln.slotX).toFixed(3)} ${ry.toFixed(3)} m ${(ox + ln.slotX + ln.slotW).toFixed(3)} ${ry.toFixed(3)} l S Q`);
      }
    }
  },

  /**
   * Emit exact glyph positioning using PDF TJ array and optional rotation matrix [a, b, c, d].
   */
  _emitGlyphsCmd(fontRec, fontSize, lineX, pdfBaselineY, glyphs, rotMat = null) {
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
        const adj = -(deltaPt / fontSize) * 1000;
        tjParts.push(adj.toFixed(2));
        expectedX = g.x;
      }
      hexBuf += hex4(g.gid);
      const defaultAdvPt = (Math.round(f.getAdvance(g.gid) * scaleTo1000) / 1000) * fontSize;
      expectedX += defaultAdvPt;
    }
    flushHex();
    const m = rotMat
      ? `${rotMat[0].toFixed(6)} ${rotMat[1].toFixed(6)} ${rotMat[2].toFixed(6)} ${rotMat[3].toFixed(6)}`
      : '1 0 0 1';
    return `BT /${fontRec.pdfName} ${fontSize.toFixed(3)} Tf ${m} ${lineX.toFixed(4)} ${pdfBaselineY.toFixed(4)} Tm [${tjParts.join(' ')}] TJ ET`;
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
        const p0 = pts[i - 1], p1 = pts[i];
        const hasCtrl = (p0.rx != null && (p0.rx !== p0.x || p0.ry !== p0.y)) || (p1.lx != null && (p1.lx !== p1.x || p1.ly !== p1.y));
        if (hasCtrl) {
          const c1x = x + (p0.rx != null ? p0.rx : p0.x), c1y = yTop - (p0.ry != null ? p0.ry : p0.y);
          const c2x = x + (p1.lx != null ? p1.lx : p1.x), c2y = yTop - (p1.ly != null ? p1.ly : p1.y);
          out.push(`${c1x.toFixed(3)} ${c1y.toFixed(3)} ${c2x.toFixed(3)} ${c2y.toFixed(3)} ${(x + p1.x).toFixed(3)} ${(yTop - p1.y).toFixed(3)} c`);
        } else {
          out.push(`${(x + p1.x).toFixed(3)} ${(yTop - p1.y).toFixed(3)} l`);
        }
      }
      out.push('h');
      return out.join(' ');
    }
    // Rounded corners (M14)
    const r = f.corners && f.corners.radius > 0 ? Math.min(f.corners.radius, w / 2, h / 2) : 0;
    if (r > 0) {
      const k = 0.55228475 * r;
      return [
        `${(x + r).toFixed(3)} ${yTop.toFixed(3)} m`,
        `${(x + w - r).toFixed(3)} ${yTop.toFixed(3)} l`,
        `${(x + w - r + k).toFixed(3)} ${yTop.toFixed(3)} ${(x + w).toFixed(3)} ${(yTop - r + k).toFixed(3)} ${(x + w).toFixed(3)} ${(yTop - r).toFixed(3)} c`,
        `${(x + w).toFixed(3)} ${(yBot + r).toFixed(3)} l`,
        `${(x + w).toFixed(3)} ${(yBot + r - k).toFixed(3)} ${(x + w - r + k).toFixed(3)} ${yBot.toFixed(3)} ${(x + w - r).toFixed(3)} ${yBot.toFixed(3)} c`,
        `${(x + r).toFixed(3)} ${yBot.toFixed(3)} l`,
        `${(x + r - k).toFixed(3)} ${yBot.toFixed(3)} ${x.toFixed(3)} ${(yBot + r - k).toFixed(3)} ${x.toFixed(3)} ${(yBot + r).toFixed(3)} c`,
        `${x.toFixed(3)} ${(yTop - r).toFixed(3)} l`,
        `${x.toFixed(3)} ${(yTop - r + k).toFixed(3)} ${(x + r - k).toFixed(3)} ${yTop.toFixed(3)} ${(x + r).toFixed(3)} ${yTop.toFixed(3)} c h`
      ].join(' ');
    }
    return `${x.toFixed(3)} ${yBot.toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)} re`;
  },

  _balloonPathCmds(f, ox, oy) {
    const pts = BalloonGeom.buildOutline(f);
    if (!pts || pts.length < 3) {
      return `${(ox + f.x).toFixed(3)} ${(oy - f.y - f.h).toFixed(3)} ${f.w.toFixed(3)} ${f.h.toFixed(3)} re`;
    }
    const out = [`${(ox + f.x + pts[0].x).toFixed(3)} ${(oy - (f.y + pts[0].y)).toFixed(3)} m`];
    for (let i = 1; i < pts.length; i++) {
      out.push(`${(ox + f.x + pts[i].x).toFixed(3)} ${(oy - (f.y + pts[i].y)).toFixed(3)} l`);
    }
    out.push('h');
    for (const c of BalloonGeom.trail(f)) {
      const X = ox + f.x + c.x, Y = oy - (f.y + c.y), r = c.r, k = r * 0.5523, n = v => v.toFixed(3);
      out.push(`${n(X + r)} ${n(Y)} m`, `${n(X + r)} ${n(Y - k)} ${n(X + k)} ${n(Y - r)} ${n(X)} ${n(Y - r)} c`,
        `${n(X - k)} ${n(Y - r)} ${n(X - r)} ${n(Y - k)} ${n(X - r)} ${n(Y)} c`, `${n(X - r)} ${n(Y + k)} ${n(X - k)} ${n(Y + r)} ${n(X)} ${n(Y + r)} c`,
        `${n(X + k)} ${n(Y + r)} ${n(X + r)} ${n(Y + k)} ${n(X + r)} ${n(Y)} c`, 'h');
    }
    return out.join(' ');
  }
};
