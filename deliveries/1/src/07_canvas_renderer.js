// ============================================================================
// STAGE 7: BALLOON GEOMETRY & FAST CANVAS PASTEBOARD RENDERER
// ============================================================================
'use strict';

// ----------------------------------------------------------------------------
// Balloon Geometry (6 shapes, unified body + curved tail outline, no seam)
// ----------------------------------------------------------------------------
const BalloonGeom = {
  buildOutline(f) {
    const w = f.w, h = f.h;
    const b = f.balloon || { shape: 'speech-oval', tails: [] };
    const shape = b.shape || 'speech-oval';
    const cx = w / 2, cy = h / 2;
    const rx = w / 2, ry = h / 2;

    if (shape === 'caption') {
      return [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
    }

    // Generate dense perimeter polygon (clockwise in y-down screen space)
    const N = shape === 'burst' ? 48 : (shape === 'thought' ? 96 : 72);
    const ring = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      let px, py;
      if (shape === 'speech-rounded') {
        const r = Math.min(18, w * 0.25, h * 0.25);
        // Superellipse approximation for clean rounded speech rect
        const ca = Math.cos(a), sa = Math.sin(a);
        const sgnC = ca >= 0 ? 1 : -1, sgnS = sa >= 0 ? 1 : -1;
        px = cx + sgnC * rx * Math.pow(Math.abs(ca), 0.45);
        py = cy + sgnS * ry * Math.pow(Math.abs(sa), 0.45);
      } else if (shape === 'burst') {
        const spike = (i % 2 === 0) ? 1.12 : 0.86;
        px = cx + Math.cos(a) * rx * spike;
        py = cy + Math.sin(a) * ry * spike;
      } else if (shape === 'thought') {
        const bump = 1 + 0.08 * Math.abs(Math.sin(a * 6));
        px = cx + Math.cos(a) * rx * bump;
        py = cy + Math.sin(a) * ry * bump;
      } else {
        // speech-oval or whisper
        px = cx + Math.cos(a) * rx;
        py = cy + Math.sin(a) * ry;
      }
      ring.push({ x: px, y: py, angle: a });
    }

    // Splice tails directly into the perimeter ring so tail + body form ONE seamless outline!
    const tails = (shape === 'thought' || shape === 'caption') ? [] : (b.tails || []);
    if (tails.length === 0) return ring;

    let pts = ring.slice();
    for (const tail of tails) {
      const tx = tail.tipX, ty = tail.tipY;
      const tailAngle = Math.atan2(ty - cy, tx - cx);
      const normAngle = tailAngle < 0 ? tailAngle + Math.PI * 2 : tailAngle;
      // Find index closest to tailAngle
      let bestIdx = 0, bestDiff = Infinity;
      for (let i = 0; i < pts.length; i++) {
        const pa = Math.atan2(pts[i].y - cy, pts[i].x - cx);
        const na = pa < 0 ? pa + Math.PI * 2 : pa;
        let diff = Math.abs(na - normAngle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < bestDiff) { bestDiff = diff; bestIdx = i; }
      }
      const span = 2; // remove 3 perimeter vertices around base and insert curved tail points
      const idxBefore = (bestIdx - span + pts.length) % pts.length;
      const idxAfter = (bestIdx + span) % pts.length;
      const p0 = pts[idxBefore];
      const p2 = pts[idxAfter];
      const ctrlX = tail.ctrlX != null ? tail.ctrlX : (p0.x + tx) * 0.5;
      const ctrlY = tail.ctrlY != null ? tail.ctrlY : (p0.y + ty) * 0.5;
      // Quadratic curve from p0 -> tip, and tip -> p2
      const tailPts = [];
      for (let s = 1; s <= 4; s++) {
        const t = s / 4;
        const u = 1 - t;
        tailPts.push({
          x: u * u * p0.x + 2 * u * t * ctrlX + t * t * tx,
          y: u * u * p0.y + 2 * u * t * ctrlY + t * t * ty
        });
      }
      const ctrl2X = (ctrlX + p2.x) * 0.5;
      const ctrl2Y = (ctrlY + p2.y) * 0.5;
      for (let s = 1; s <= 3; s++) {
        const t = s / 4;
        const u = 1 - t;
        tailPts.push({
          x: u * u * tx + 2 * u * t * ctrl2X + t * t * p2.x,
          y: u * u * ty + 2 * u * t * ctrl2Y + t * t * p2.y
        });
      }
      // Rebuild pts replacing the arc between idxBefore and idxAfter
      const rebuilt = [];
      let cur = idxAfter;
      while (cur !== idxBefore) {
        rebuilt.push(pts[cur]);
        cur = (cur + 1) % pts.length;
      }
      rebuilt.push(p0);
      for (const tp of tailPts) rebuilt.push(tp);
      pts = rebuilt;
    }
    return pts;
  }
};

// ----------------------------------------------------------------------------
// Studio Canvas Renderer
// ----------------------------------------------------------------------------
class StudioRenderer {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = state;
    this.spreadLayout = []; // [{ page, x, y, w, h }] in document-space points
  }

  computeSpreadLayout() {
    const doc = this.state.doc;
    const spreads = doc.getSpreads();
    const sp = spreads[clamp(this.state.currentSpreadIndex, 0, spreads.length - 1)] || { pages: [doc.pages[0]] };
    const layout = [];
    let curX = 0;
    for (const p of sp.pages) {
      layout.push({ page: p, x: curX, y: 0, w: p.w, h: p.h });
      curX += p.w;
    }
    this.spreadLayout = layout;
    return layout;
  }

  docToScreen(dx, dy) {
    const s = this.state;
    return [dx * s.zoom + s.panX, dy * s.zoom + s.panY];
  }

  screenToDoc(sx, sy) {
    const s = this.state;
    return [(sx - s.panX) / s.zoom, (sy - s.panY) / s.zoom];
  }

  hitPage(dx, dy) {
    for (const pl of this.spreadLayout) {
      if (dx >= pl.x && dx <= pl.x + pl.w && dy >= pl.y && dy <= pl.y + pl.h) return pl;
    }
    return this.spreadLayout[0] || null;
  }

  render() {
    const s = this.state;
    const doc = s.doc;
    const canvas = this.canvas;
    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(1, Math.floor(rect.width));
    const ch = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Pasteboard background
    ctx.fillStyle = s.theme === 'light' ? '#dfe5e1' : '#1b221e';
    ctx.fillRect(0, 0, cw, ch);

    const layout = this.computeSpreadLayout();
    const rulerSize = s.showRulers && !s.previewMode ? 22 : 0;

    ctx.save();
    ctx.translate(s.panX, s.panY);
    ctx.scale(s.zoom, s.zoom);

    // 1. Draw pages (paper + bleed/trim/safe/margin/grids)
    for (const pl of layout) {
      const p = pl.page;
      // Drop shadow
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(pl.x + 4 / s.zoom, pl.y + 4 / s.zoom, pl.w, pl.h);
      ctx.restore();

      // Paper fill
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

      // Document grid
      if (doc.documentGrid.visible && !s.previewMode) {
        ctx.save();
        ctx.strokeStyle = 'rgba(100,150,130,0.22)';
        ctx.lineWidth = 0.5 / s.zoom;
        const step = doc.documentGrid.step || 36;
        ctx.beginPath();
        for (let gx = 0; gx <= pl.w; gx += step) { ctx.moveTo(pl.x + gx, pl.y); ctx.lineTo(pl.x + gx, pl.y + pl.h); }
        for (let gy = 0; gy <= pl.h; gy += step) { ctx.moveTo(pl.x, pl.y + gy); ctx.lineTo(pl.x + pl.w, pl.y + gy); }
        ctx.stroke();
        ctx.restore();
      }

      // Baseline grid
      if (doc.baselineGrid.visible && !s.previewMode) {
        ctx.save();
        ctx.strokeStyle = 'rgba(52,152,219,0.28)';
        ctx.lineWidth = 0.5 / s.zoom;
        const inc = doc.baselineGrid.increment || 12;
        ctx.beginPath();
        for (let gy = doc.baselineGrid.start || 36; gy <= pl.h; gy += inc) {
          ctx.moveTo(pl.x, pl.y + gy); ctx.lineTo(pl.x + pl.w, pl.y + gy);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Parent page items
      const parent = doc.parents.find(pr => pr.id === p.parentId);
      if (parent && parent.items) {
        for (const pi of parent.items) {
          if (p.overriddenParentItems && p.overriddenParentItems.includes(pi.id)) continue;
          const txt = String(pi.text || '').replace(/\^#/g, p.name);
          const pStyle = pi.style || { family: 'Work Sans', style: 'Regular', size: 8, fill: '[Black]', align: 'center' };
          const fObj = FontRegistry.find(pStyle.family, pStyle.style) || FontRegistry.fallback();
          const shaped = TextEngine.shapeRun(txt, pStyle, fObj);
          let tx = pi.x;
          if (pStyle.align === 'center') tx += Math.max(0, (pi.w - shaped.width) / 2);
          else if (pStyle.align === 'right') tx += Math.max(0, pi.w - shaped.width);
          const asc = (fObj.ascender / fObj.unitsPerEm) * (pStyle.size || 8);
          ctx.save();
          ctx.fillStyle = ColorEngine.swatchToCss(doc.getSwatch(pStyle.fill || '[Black]'));
          ctx.font = `${pStyle.size || 8}px "${fObj.cssFamily}", sans-serif`;
          for (const g of shaped.glyphs) {
            ctx.fillText(g.text, pl.x + tx + g.x, pl.y + pi.y + asc);
          }
          ctx.restore();
        }
      }
    }

    // 2. Render frames in layer order
    for (const pl of layout) {
      const p = pl.page;
      for (const layer of doc.layers) {
        if (!layer.visible) continue;
        const frames = doc.frames.filter(f => f.pageId === p.id && f.layerId === layer.id);
        for (const f of frames) {
          this._renderFrame(ctx, doc, f, pl.x, pl.y, s);
        }
      }
    }

    // 3. Guides, Bleed, Trim, Safe Area overlays (hidden in W Preview mode)
    if (!s.previewMode && (s.showGuides || s.showComicGuides)) {
      for (const pl of layout) {
        // Trim border
        ctx.strokeStyle = s.showComicGuides ? '#111111' : 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1 / s.zoom;
        ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);

        // Bleed box (pink/red)
        if (doc.bleed > 0) {
          ctx.save();
          ctx.strokeStyle = '#e84393';
          ctx.lineWidth = 1 / s.zoom;
          ctx.setLineDash([4 / s.zoom, 3 / s.zoom]);
          ctx.strokeRect(pl.x - doc.bleed, pl.y - doc.bleed, pl.w + doc.bleed * 2, pl.h + doc.bleed * 2);
          ctx.restore();
        }

        // Safe / Margin box
        const m = doc.margins;
        ctx.save();
        ctx.strokeStyle = s.showComicGuides ? '#2ecc71' : 'rgba(232,67,147,0.55)';
        ctx.lineWidth = 0.85 / s.zoom;
        ctx.strokeRect(pl.x + m.outside, pl.y + m.top, pl.w - m.inside - m.outside, pl.h - m.top - m.bottom);
        // Columns
        if (doc.columns > 1) {
          const innerW = pl.w - m.inside - m.outside;
          const colW = (innerW - doc.columnGutter * (doc.columns - 1)) / doc.columns;
          for (let c = 1; c < doc.columns; c++) {
            const gx = pl.x + m.outside + c * colW + (c - 1) * doc.columnGutter;
            ctx.beginPath();
            ctx.moveTo(gx, pl.y + m.top); ctx.lineTo(gx, pl.y + pl.h - m.bottom);
            ctx.moveTo(gx + doc.columnGutter, pl.y + m.top); ctx.lineTo(gx + doc.columnGutter, pl.y + pl.h - m.bottom);
            ctx.stroke();
          }
        }
        ctx.restore();

        // User guides
        for (const g of doc.guides) {
          if (g.pageId !== pl.page.id) continue;
          ctx.save();
          ctx.strokeStyle = '#00cec9';
          ctx.lineWidth = 0.8 / s.zoom;
          ctx.beginPath();
          if (g.orientation === 'h') { ctx.moveTo(pl.x - 100, pl.y + g.posPt); ctx.lineTo(pl.x + pl.w + 100, pl.y + g.posPt); }
          else { ctx.moveTo(pl.x + g.posPt, pl.y - 100); ctx.lineTo(pl.x + g.posPt, pl.y + pl.h + 100); }
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 4. Smart guides (when dragging)
    if (s.smartGuides && s.smartGuides.length > 0 && !s.previewMode) {
      ctx.save();
      ctx.strokeStyle = '#ff5c9e';
      ctx.lineWidth = 1 / s.zoom;
      for (const sg of s.smartGuides) {
        ctx.beginPath();
        ctx.moveTo(sg.x1, sg.y1);
        ctx.lineTo(sg.x2, sg.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Selection handles & balloon tail handles
    if (!s.previewMode && s.selectedIds.length > 0) {
      for (const fid of s.selectedIds) {
        const f = doc.getFrameById(fid);
        if (!f) continue;
        const pl = layout.find(x => x.page.id === f.pageId);
        if (!pl) continue;
        const fx = pl.x + f.x, fy = pl.y + f.y;
        ctx.save();
        ctx.strokeStyle = '#e84393';
        ctx.lineWidth = 1.4 / s.zoom;
        ctx.strokeRect(fx, fy, f.w, f.h);

        // 8 resize handles
        const hs = 6 / s.zoom;
        const handles = [
          [fx, fy], [fx + f.w / 2, fy], [fx + f.w, fy],
          [fx + f.w, fy + f.h / 2], [fx + f.w, fy + f.h],
          [fx + f.w / 2, fy + f.h], [fx, fy + f.h], [fx, fy + f.h / 2]
        ];
        ctx.fillStyle = '#ffffff';
        for (const [hx, hy] of handles) {
          ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
          ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
        }

        // Balloon tail drag handles (tip & curve control)
        if (f.subKind === 'balloon' && f.balloon && f.balloon.tails) {
          for (const tail of f.balloon.tails) {
            const tx = fx + tail.tipX, ty = fy + tail.tipY;
            ctx.fillStyle = '#2ecc71';
            ctx.beginPath();
            ctx.arc(tx, ty, 5 / s.zoom, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // 6. Active rubber-band drag box (when creating a frame/panel/balloon)
    if (s.dragCreateRect) {
      const r = s.dragCreateRect;
      ctx.save();
      ctx.strokeStyle = '#e84393';
      ctx.fillStyle = 'rgba(232,67,147,0.12)';
      ctx.lineWidth = 1.2 / s.zoom;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.restore();
    }

    ctx.restore(); // end doc transform

    // 7. Rulers (M10)
    if (rulerSize > 0) {
      this._renderRulers(ctx, cw, ch, rulerSize, s);
    }

    ctx.restore();
  }

  _traceFramePath(ctx, f, ox, oy) {
    const fx = ox + f.x, fy = oy + f.y;
    ctx.beginPath();
    if (f.subKind === 'balloon' && f.balloon) {
      const pts = BalloonGeom.buildOutline(f);
      if (pts.length >= 3) {
        ctx.moveTo(fx + pts[0].x, fy + pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(fx + pts[i].x, fy + pts[i].y);
        ctx.closePath();
        return;
      }
    }
    if (f.kind === 'Oval') {
      ctx.ellipse(fx + f.w / 2, fy + f.h / 2, Math.max(1, f.w / 2), Math.max(1, f.h / 2), 0, 0, Math.PI * 2);
    } else if (f.kind === 'GraphicLine') {
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + f.w, fy + f.h);
    } else if (f.points && f.points.length >= 3) {
      ctx.moveTo(fx + f.points[0].x, fy + f.points[0].y);
      for (let i = 1; i < f.points.length; i++) ctx.lineTo(fx + f.points[i].x, fy + f.points[i].y);
      ctx.closePath();
    } else {
      ctx.rect(fx, fy, f.w, f.h);
    }
  }

  _renderFrame(ctx, doc, f, ox, oy, s) {
    ctx.save();
    ctx.globalAlpha = clamp(f.opacity != null ? f.opacity : 1, 0, 1);
    const bmMap = { Normal: 'source-over', Multiply: 'multiply', Screen: 'screen', Overlay: 'overlay' };
    ctx.globalCompositeOperation = bmMap[f.blendMode] || 'source-over';

    if (f.dropShadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = f.dropShadow.blur || 6;
      ctx.shadowOffsetX = f.dropShadow.dx || 3;
      ctx.shadowOffsetY = f.dropShadow.dy || 3;
    }

    this._traceFramePath(ctx, f, ox, oy);
    const fillSw = doc.getSwatch(f.fill);
    if (fillSw && fillSw.space !== 'None') {
      ctx.fillStyle = ColorEngine.swatchToCss(fillSw, f.fillTint);
      ctx.fill();
    }

    // Placed Image clipped to frame
    if (f.imageAssetId && doc.assets[f.imageAssetId]) {
      const img = doc.assets[f.imageAssetId];
      if (img.proxy) {
        ctx.save();
        this._traceFramePath(ctx, f, ox, oy);
        ctx.clip();
        const fit = f.imageFit || { offsetX: 0, offsetY: 0, scaleX: f.w / img.pixelsW, scaleY: f.h / img.pixelsH };
        ctx.drawImage(img.proxy, ox + f.x + fit.offsetX, oy + f.y + fit.offsetY, img.pixelsW * fit.scaleX, img.pixelsH * fit.scaleY);
        ctx.restore();
      }
    } else if (f.missingLinkUri) {
      // M34: Missing link grey box with diagonal cross and filename
      ctx.save();
      ctx.fillStyle = '#cfd6d2';
      ctx.fillRect(ox + f.x, oy + f.y, f.w, f.h);
      ctx.strokeStyle = '#7f8c8d';
      ctx.lineWidth = 0.8 / s.zoom;
      ctx.beginPath();
      ctx.moveTo(ox + f.x, oy + f.y); ctx.lineTo(ox + f.x + f.w, oy + f.y + f.h);
      ctx.moveTo(ox + f.x + f.w, oy + f.y); ctx.lineTo(ox + f.x, oy + f.y + f.h);
      ctx.stroke();
      ctx.fillStyle = '#2c3e50';
      ctx.font = `${Math.max(8, 10 / s.zoom)}px sans-serif`;
      const baseName = String(f.missingLinkUri).split('/').pop();
      ctx.fillText(`Missing: ${baseName}`, ox + f.x + 6, oy + f.y + 16);
      ctx.restore();
    } else if (f.subKind === 'picture' && !s.previewMode) {
      // Empty picture frame placeholder X
      ctx.save();
      ctx.strokeStyle = 'rgba(24,66,45,0.35)';
      ctx.lineWidth = 0.7 / s.zoom;
      ctx.beginPath();
      ctx.moveTo(ox + f.x, oy + f.y); ctx.lineTo(ox + f.x + f.w, oy + f.y + f.h);
      ctx.moveTo(ox + f.x + f.w, oy + f.y); ctx.lineTo(ox + f.x, oy + f.y + f.h);
      ctx.stroke();
      ctx.restore();
    }

    // Stroke
    const strokeSw = doc.getSwatch(f.stroke);
    if (strokeSw && strokeSw.space !== 'None' && f.strokeWeight > 0) {
      ctx.save();
      this._traceFramePath(ctx, f, ox, oy);
      ctx.strokeStyle = ColorEngine.swatchToCss(strokeSw, f.strokeTint);
      ctx.lineWidth = f.strokeWeight;
      ctx.lineCap = f.strokeCap || 'butt';
      ctx.lineJoin = f.strokeJoin || 'miter';
      if (f.subKind === 'balloon' && f.balloon && f.balloon.shape === 'whisper') {
        ctx.setLineDash([4, 3]);
      } else if (f.strokeDash && f.strokeDash.length) {
        ctx.setLineDash(f.strokeDash);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Thought balloon trailing bubbles
    if (f.subKind === 'balloon' && f.balloon && f.balloon.shape === 'thought' && f.balloon.tails && f.balloon.tails[0]) {
      const t = f.balloon.tails[0];
      const cx = ox + f.x + f.w / 2, cy = oy + f.y + f.h / 2;
      const tx = ox + f.x + t.tipX, ty = oy + f.y + t.tipY;
      for (const [frac, rad] of [[0.55, 6], [0.78, 4], [0.95, 2.5]]) {
        ctx.beginPath();
        ctx.arc(cx + (tx - cx) * frac, cy + (ty - cy) * frac, rad, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // TextFrame content (exact glyph positions from TextEngine.layoutStory!)
    if (f.kind === 'TextFrame' && f.storyId && doc.stories[f.storyId]) {
      const lay = doc.layoutStory(f.storyId);
      const fLines = lay.lines.filter(l => l.frame === f.id);
      for (const ln of fLines) {
        if (ln.missingFont && !s.previewMode) {
          ctx.fillStyle = 'rgba(232, 67, 147, 0.28)';
          ctx.fillRect(ox + ln.x, oy + ln.top, Math.max(ln.width, 20), ln.leading);
        }
        const tSw = doc.getSwatch(ln.style.fill || '[Black]');
        ctx.fillStyle = ColorEngine.swatchToCss(tSw);
        const fSize = ln.style.size || 12;
        ctx.font = `${fSize}px "${ln.font ? ln.font.cssFamily : 'sans-serif'}", sans-serif`;
        for (const g of ln.glyphs) {
          ctx.fillText(g.text, ox + ln.x + g.x, oy + ln.baseline);
        }
      }

      // Overset red [+] mark (M17)
      const chain = doc.getStoryChain(f.storyId);
      if (!s.previewMode && lay.overset && lay.overset.length > 0 && chain[chain.length - 1] && chain[chain.length - 1].id === f.id) {
        const bs = 12 / s.zoom;
        const bx = ox + f.x + f.w - bs / 2, by = oy + f.y + f.h - bs / 2;
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(bx, by, bs, bs);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${10 / s.zoom}px sans-serif`;
        ctx.fillText('+', bx + 3 / s.zoom, by + 9.5 / s.zoom);
      }

      // Active text editing cursor highlight
      if (!s.previewMode && s.editingTextFrameId === f.id) {
        ctx.strokeStyle = '#2ecc71';
        ctx.lineWidth = 1.6 / s.zoom;
        ctx.strokeRect(ox + f.x - 1, oy + f.y - 1, f.w + 2, f.h + 2);
      }
    }

    // Subtle non-printing frame outline when empty
    if (!s.previewMode && (!fillSw || fillSw.space === 'None') && (!strokeSw || strokeSw.space === 'None' || f.strokeWeight === 0)) {
      ctx.strokeStyle = 'rgba(52,152,219,0.45)';
      ctx.lineWidth = 0.7 / s.zoom;
      ctx.strokeRect(ox + f.x, oy + f.y, f.w, f.h);
    }

    ctx.restore();
  }

  _renderRulers(ctx, cw, ch, size, s) {
    const unit = s.doc.unit || 'in';
    const factor = Units.factor(unit);
    const stepUnit = unit === 'in' ? 1 : (unit === 'mm' ? 10 : (unit === 'pc' ? 6 : 72));
    const stepPt = stepUnit * factor;

    ctx.fillStyle = s.theme === 'light' ? '#eef2f0' : '#122119';
    ctx.fillRect(0, 0, cw, size);
    ctx.fillRect(0, 0, size, ch);
    ctx.strokeStyle = s.theme === 'light' ? '#b8c4bd' : '#264234';
    ctx.beginPath();
    ctx.moveTo(0, size); ctx.lineTo(cw, size);
    ctx.moveTo(size, 0); ctx.lineTo(size, ch);
    ctx.stroke();

    ctx.fillStyle = s.theme === 'light' ? '#2c3e35' : '#9cb8a8';
    ctx.font = '10px monospace';

    const startDocX = Math.floor((-s.panX / s.zoom) / stepPt) * stepPt;
    const endDocX = ((cw - s.panX) / s.zoom) + stepPt;
    for (let x = startDocX; x <= endDocX; x += stepPt) {
      const sx = x * s.zoom + s.panX;
      if (sx < size || sx > cw) continue;
      ctx.beginPath(); ctx.moveTo(sx, size - 8); ctx.lineTo(sx, size); ctx.stroke();
      ctx.fillText(String(Math.round(x / factor)), sx + 3, 11);
    }

    const startDocY = Math.floor((-s.panY / s.zoom) / stepPt) * stepPt;
    const endDocY = ((ch - s.panY) / s.zoom) + stepPt;
    for (let y = startDocY; y <= endDocY; y += stepPt) {
      const sy = y * s.zoom + s.panY;
      if (sy < size || sy > ch) continue;
      ctx.beginPath(); ctx.moveTo(size - 8, sy); ctx.lineTo(size, sy); ctx.stroke();
      ctx.fillText(String(Math.round(y / factor)), 2, sy + 10);
    }
  }
}
