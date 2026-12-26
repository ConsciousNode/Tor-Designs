// ============================================================================
// STAGE 7: BALLOON GEOMETRY & FAST CANVAS PASTEBOARD RENDERER
// ============================================================================
'use strict';

// ----------------------------------------------------------------------------
// Balloon Geometry (6 shapes, unified body + curved tail outline, no seam)
// ----------------------------------------------------------------------------
const BalloonGeom = {
  /** P16: a thought balloon's trailing bubbles, spaced between its edge and the tip: [{x, y, r}] in frame coordinates. */
  trail(f) {
    const b = f.balloon;
    if (!b || b.shape !== 'thought') return [];
    const cx = f.w / 2, cy = f.h / 2, out = [];
    for (const t of b.tails || []) {
      const dx = t.tipX - cx, dy = t.tipY - cy, edge = 1.08 / Math.max(1e-6, Math.hypot(dx / (f.w / 2), dy / (f.h / 2)));
      const gap = Math.hypot(dx, dy) * (1 - edge);
      if (gap <= 4) continue;
      const k = Math.min(1, gap / 34);
      for (const [at, r] of [[0.27, 6], [0.65, 4], [0.95, 2.5]]) {
        const s = edge + (1 - edge) * at;
        out.push({ x: cx + dx * s, y: cy + dy * s, r: r * k });
      }
    }
    return out;
  },

  buildOutline(f) {
    const w = f.w, h = f.h;
    const b = f.balloon || { shape: 'speech-oval', tails: [] };
    const shape = b.shape || 'speech-oval';
    const cx = w / 2, cy = h / 2;
    const rx = w / 2, ry = h / 2;

    if (shape === 'caption') {
      return [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
    }

    const N = shape === 'burst' ? 48 : (shape === 'thought' ? 96 : 72);
    const ring = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      let px, py;
      if (shape === 'speech-rounded') {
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
        px = cx + Math.cos(a) * rx;
        py = cy + Math.sin(a) * ry;
      }
      ring.push({ x: px, y: py, angle: a });
    }

    const tails = (shape === 'thought' || shape === 'caption') ? [] : (b.tails || []);
    if (tails.length === 0) return ring;

    // P15: a tail leaves the body where the line from the centre to its tip crosses the edge. Both sides bend the same
    // way, so they only ever meet at the tip.
    let pts = ring.slice();
    for (const tail of tails) {
      const tip = { x: tail.tipX, y: tail.tipY }, dx = tip.x - cx, dy = tip.y - cy, n = pts.length;
      let near = Infinity, seg = -1;
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[(i + 1) % n], ex = q.x - p.x, ey = q.y - p.y, det = ex * dy - ey * dx;
        if (Math.abs(det) < 1e-9) continue;
        const t = (ex * (p.y - cy) - ey * (p.x - cx)) / det, u = (dx * (p.y - cy) - dy * (p.x - cx)) / det;
        if (t > 0 && u >= 0 && u <= 1 && t < near) { near = t; seg = i; }
      }
      if (seg < 0 || near >= 1) continue; // the tip is inside the balloon
      const root = { x: cx + dx * near, y: cy + dy * near };
      const half = Math.min((tail.baseWidth || 14) / 2, Math.min(w, h) * 0.2);
      const walk = (i, step) => {
        let prev = root;
        for (let k = 0; k < n; k++, i = (i + step + n) % n) {
          const d = Math.hypot(pts[i].x - root.x, pts[i].y - root.y);
          if (d >= half) {
            const d0 = Math.hypot(prev.x - root.x, prev.y - root.y), r = (half - d0) / (d - d0 || 1);
            return { i, p: { x: prev.x + (pts[i].x - prev.x) * r, y: prev.y + (pts[i].y - prev.y) * r } };
          }
          prev = pts[i];
        }
        return { i, p: pts[i] };
      };
      const before = walk(seg, -1), after = walk((seg + 1) % n, 1);
      const len = Math.hypot(tip.x - root.x, tip.y - root.y), side = dx * dy >= 0 ? 1 : -1;
      const bx = (-(tip.y - root.y) / (len || 1)) * len * 0.1 * side, by = ((tip.x - root.x) / (len || 1)) * len * 0.1 * side;
      const curve = (from, to, out) => {
        const mx = (from.x + to.x) / 2 + bx, my = (from.y + to.y) / 2 + by;
        for (let s = 1; s < 12; s++) {
          const t = s / 12, u = 1 - t;
          out.push({ x: u * u * from.x + 2 * u * t * mx + t * t * to.x, y: u * u * from.y + 2 * u * t * my + t * t * to.y });
        }
      };
      const rebuilt = [];
      for (let k = 0, i = after.i; k < n; k++, i = (i + 1) % n) { rebuilt.push(pts[i]); if (i === before.i) break; }
      rebuilt.push(before.p); curve(before.p, tip, rebuilt); rebuilt.push(tip); curve(tip, after.p, rebuilt); rebuilt.push(after.p);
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
    this.spreadLayout = [];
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

  /** C8: Render a live miniature thumbnail of any page onto a small canvas. */
  static renderPageThumbnail(doc, page, thumbCanvas) {
    if (!thumbCanvas || !page) return;
    const tw = thumbCanvas.width, th = thumbCanvas.height;
    const ctx = thumbCanvas.getContext('2d');
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tw, th);
    const sx = tw / Math.max(1, page.w);
    const sy = th / Math.max(1, page.h);
    const sc = Math.min(sx, sy);
    ctx.scale(sc, sc);
    const dummyState = { zoom: sc, previewMode: true, selectedIds: [], editingTextFrameId: null };
    const r = new StudioRenderer(thumbCanvas, { doc, ...dummyState });
    for (const layer of doc.layers) {
      if (!layer.visible) continue;
      for (const f of doc.frames) {
        if (f.pageId === page.id && f.layerId === layer.id) {
          r._renderFrame(ctx, doc, f, 0, 0, dummyState);
        }
      }
    }
    ctx.restore();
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

    // 1. Draw pages (paper + grids + parent items)
    for (const pl of layout) {
      const p = pl.page;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(pl.x + 4 / s.zoom, pl.y + 4 / s.zoom, pl.w, pl.h);
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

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

    // 2. Render frames in layer order (with D2 joined overlapping balloons)
    for (const pl of layout) {
      const p = pl.page;
      const pageFrames = [];
      for (const layer of doc.layers) {
        if (!layer.visible) continue;
        for (const f of doc.frames) {
          if (f.pageId === p.id && f.layerId === layer.id) pageFrames.push(f);
        }
      }
      // Identify overlapping balloons for D2 unified outline
      const bFrames = pageFrames.filter(f => f.subKind === 'balloon' && f.balloon);
      const joinedIds = new Set();
      for (let i = 0; i < bFrames.length; i++) {
        for (let j = i + 1; j < bFrames.length; j++) {
          const a = bFrames[i], b = bFrames[j];
          if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) {
            joinedIds.add(a.id); joinedIds.add(b.id);
          }
        }
      }
      let joinedEmitted = false;
      for (const f of pageFrames) {
        if (joinedIds.has(f.id)) {
          if (!joinedEmitted) {
            joinedEmitted = true;
            const cluster = bFrames.filter(b => joinedIds.has(b.id));
            // Pass 1: Double-width outer stroke
            for (const bf of cluster) {
              const sSw = doc.getSwatch(bf.stroke);
              if (sSw && sSw.space !== 'None' && bf.strokeWeight > 0) {
                ctx.save();
                this._traceFramePath(ctx, bf, pl.x, pl.y);
                ctx.strokeStyle = ColorEngine.swatchToCss(sSw, bf.strokeTint);
                ctx.lineWidth = bf.strokeWeight * 2;
                ctx.lineJoin = 'round';
                if (bf.balloon.shape === 'whisper') ctx.setLineDash([4, 3]);
                ctx.stroke();
                ctx.restore();
              }
            }
            // Pass 2: Opaque fills cover internal seams
            for (const bf of cluster) {
              const fSw = doc.getSwatch(bf.fill);
              if (fSw && fSw.space !== 'None') {
                ctx.save();
                this._traceFramePath(ctx, bf, pl.x, pl.y);
                ctx.fillStyle = ColorEngine.swatchToCss(fSw, bf.fillTint);
                ctx.fill();
                ctx.restore();
              }
            }
            // Pass 3: Text inside each balloon
            for (const bf of cluster) {
              this._renderFrameText(ctx, doc, bf, pl.x, pl.y, s);
            }
          }
          continue;
        }
        this._renderFrame(ctx, doc, f, pl.x, pl.y, s);
      }
    }

    // 3. Guides, Bleed, Trim, Safe Area overlays
    if (!s.previewMode && (s.showGuides || s.showComicGuides)) {
      for (const pl of layout) {
        ctx.strokeStyle = s.showComicGuides ? '#111111' : 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1 / s.zoom;
        ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);

        if (doc.bleed > 0) {
          ctx.save();
          ctx.strokeStyle = '#e84393';
          ctx.lineWidth = 1 / s.zoom;
          ctx.setLineDash([4 / s.zoom, 3 / s.zoom]);
          ctx.strokeRect(pl.x - doc.bleed, pl.y - doc.bleed, pl.w + doc.bleed * 2, pl.h + doc.bleed * 2);
          ctx.restore();
        }

        const m = doc.margins;
        ctx.save();
        ctx.strokeStyle = s.showComicGuides ? '#2ecc71' : 'rgba(232,67,147,0.55)';
        ctx.lineWidth = 0.85 / s.zoom;
        ctx.strokeRect(pl.x + m.outside, pl.y + m.top, pl.w - m.inside - m.outside, pl.h - m.top - m.bottom);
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

    // 4. Smart guides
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

    // 5. Selection handles, Direct Selection anchor/Bezier handles, balloon tail handles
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

        if (s.tool === 'direct') {
          // C3: Direct Selection shows path vertices & Bézier control handles
          const pts = (f.points && f.points.length >= 2) ? f.points : [
            { x: 0, y: 0 }, { x: f.w, y: 0 }, { x: f.w, y: f.h }, { x: 0, y: f.h }
          ];
          const hs = 6 / s.zoom;
          pts.forEach((pt, idx) => {
            const ax = fx + pt.x, ay = fy + pt.y;
            if (pt.lx != null && (pt.lx !== pt.x || pt.ly !== pt.y)) {
              ctx.strokeStyle = '#3498db';
              ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(fx + pt.lx, fy + pt.ly); ctx.stroke();
              ctx.fillStyle = '#3498db';
              ctx.beginPath(); ctx.arc(fx + pt.lx, fy + pt.ly, 3.5 / s.zoom, 0, Math.PI * 2); ctx.fill();
            }
            if (pt.rx != null && (pt.rx !== pt.x || pt.ry !== pt.y)) {
              ctx.strokeStyle = '#3498db';
              ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(fx + pt.rx, fy + pt.ry); ctx.stroke();
              ctx.fillStyle = '#3498db';
              ctx.beginPath(); ctx.arc(fx + pt.rx, fy + pt.ry, 3.5 / s.zoom, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = (s.selectedPointIdx === idx) ? '#e84393' : '#ffffff';
            ctx.strokeStyle = '#e84393';
            ctx.fillRect(ax - hs / 2, ay - hs / 2, hs, hs);
            ctx.strokeRect(ax - hs / 2, ay - hs / 2, hs, hs);
          });
        } else {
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
        }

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

    // 6. Active tool previews (create rect, marquee, pen path, pencil stroke, scissors line, gradient drag)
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
    if (s.marqueeRect) {
      const r = s.marqueeRect;
      ctx.save();
      ctx.strokeStyle = '#3498db';
      ctx.fillStyle = 'rgba(52,152,219,0.12)';
      ctx.lineWidth = 1 / s.zoom;
      ctx.setLineDash([4 / s.zoom, 3 / s.zoom]);
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.restore();
    }
    if (s.penDraftPoints && s.penDraftPoints.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#e84393';
      ctx.lineWidth = 1.5 / s.zoom;
      ctx.beginPath();
      const pts = s.penDraftPoints;
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[i - 1], p1 = pts[i];
        ctx.bezierCurveTo(p0.rx, p0.ry, p1.lx, p1.ly, p1.x, p1.y);
      }
      ctx.stroke();
      for (const pt of pts) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(pt.x - 3 / s.zoom, pt.y - 3 / s.zoom, 6 / s.zoom, 6 / s.zoom);
        ctx.strokeRect(pt.x - 3 / s.zoom, pt.y - 3 / s.zoom, 6 / s.zoom, 6 / s.zoom);
      }
      ctx.restore();
    }
    if (s.pencilDraftPoints && s.pencilDraftPoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#2ecc71';
      ctx.lineWidth = 1.6 / s.zoom;
      ctx.beginPath();
      ctx.moveTo(s.pencilDraftPoints[0].x, s.pencilDraftPoints[0].y);
      for (let i = 1; i < s.pencilDraftPoints.length; i++) {
        ctx.lineTo(s.pencilDraftPoints[i].x, s.pencilDraftPoints[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (s.cutLinePreview) {
      const cl = s.cutLinePreview;
      ctx.save();
      ctx.strokeStyle = '#e74c3c';
      ctx.lineWidth = 1.6 / s.zoom;
      ctx.setLineDash([5 / s.zoom, 3 / s.zoom]);
      ctx.beginPath();
      ctx.moveTo(cl.x1, cl.y1);
      ctx.lineTo(cl.x2, cl.y2);
      ctx.stroke();
      ctx.restore();
    }
    if (s.gradientDrag) {
      const gd = s.gradientDrag;
      ctx.save();
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 1.5 / s.zoom;
      ctx.beginPath();
      ctx.moveTo(gd.x1, gd.y1);
      ctx.lineTo(gd.x2, gd.y2);
      ctx.stroke();
      ctx.fillStyle = '#f1c40f';
      ctx.beginPath(); ctx.arc(gd.x1, gd.y1, 4 / s.zoom, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(gd.x2, gd.y2, 4 / s.zoom, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // end doc transform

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
        for (const c of BalloonGeom.trail(f)) { ctx.moveTo(fx + c.x + c.r, fy + c.y); ctx.arc(fx + c.x, fy + c.y, c.r, 0, Math.PI * 2); ctx.closePath(); }
        return;
      }
    }
    if (f.kind === 'Oval') {
      ctx.ellipse(fx + f.w / 2, fy + f.h / 2, Math.max(1, f.w / 2), Math.max(1, f.h / 2), 0, 0, Math.PI * 2);
    } else if (f.kind === 'GraphicLine') {
      if (f.points && f.points.length >= 2) {
        ctx.moveTo(fx + f.points[0].x, fy + f.points[0].y);
        for (let i = 1; i < f.points.length; i++) {
          const p0 = f.points[i - 1], p1 = f.points[i];
          const hasCtrl = (p0.rx != null && (p0.rx !== p0.x || p0.ry !== p0.y)) || (p1.lx != null && (p1.lx !== p1.x || p1.ly !== p1.y));
          if (hasCtrl) ctx.bezierCurveTo(fx + (p0.rx != null ? p0.rx : p0.x), fy + (p0.ry != null ? p0.ry : p0.y), fx + (p1.lx != null ? p1.lx : p1.x), fy + (p1.ly != null ? p1.ly : p1.y), fx + p1.x, fy + p1.y);
          else ctx.lineTo(fx + p1.x, fy + p1.y);
        }
      } else {
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + f.w, fy + f.h);
      }
    } else if (f.points && f.points.length >= 3) {
      ctx.moveTo(fx + f.points[0].x, fy + f.points[0].y);
      for (let i = 1; i < f.points.length; i++) {
        const p0 = f.points[i - 1], p1 = f.points[i];
        const hasCtrl = (p0.rx != null && (p0.rx !== p0.x || p0.ry !== p0.y)) || (p1.lx != null && (p1.lx !== p1.x || p1.ly !== p1.y));
        if (hasCtrl) ctx.bezierCurveTo(fx + (p0.rx != null ? p0.rx : p0.x), fy + (p0.ry != null ? p0.ry : p0.y), fx + (p1.lx != null ? p1.lx : p1.x), fy + (p1.ly != null ? p1.ly : p1.y), fx + p1.x, fy + p1.y);
        else ctx.lineTo(fx + p1.x, fy + p1.y);
      }
      ctx.closePath();
    } else if (f.corners && f.corners.radius > 0) {
      const r = Math.min(f.corners.radius, f.w / 2, f.h / 2);
      ctx.moveTo(fx + r, fy);
      ctx.lineTo(fx + f.w - r, fy);
      ctx.quadraticCurveTo(fx + f.w, fy, fx + f.w, fy + r);
      ctx.lineTo(fx + f.w, fy + f.h - r);
      ctx.quadraticCurveTo(fx + f.w, fy + f.h, fx + f.w - r, fy + f.h);
      ctx.lineTo(fx + r, fy + f.h);
      ctx.quadraticCurveTo(fx, fy + f.h, fx, fy + f.h - r);
      ctx.lineTo(fx, fy + r);
      ctx.quadraticCurveTo(fx, fy, fx + r, fy);
      ctx.closePath();
    } else {
      ctx.rect(fx, fy, f.w, f.h);
    }
  }

  _renderFrame(ctx, doc, f, ox, oy, s) {
    ctx.save();
    ctx.globalAlpha = clamp(f.opacity != null ? f.opacity : 1, 0, 1);
    const bmMap = { Normal: 'source-over', Multiply: 'multiply', Screen: 'screen', Overlay: 'overlay', Darken: 'darken', Lighten: 'lighten' };
    ctx.globalCompositeOperation = bmMap[f.blendMode] || 'source-over';

    if (f.dropShadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = f.dropShadow.blur || 6;
      ctx.shadowOffsetX = f.dropShadow.dx || 3;
      ctx.shadowOffsetY = f.dropShadow.dy || 3;
    }

    this._traceFramePath(ctx, f, ox, oy);
    const fillSw = doc.getSwatch(f.fill);
    if (f.gradient && f.gradient.stops && f.gradient.stops.length >= 2) {
      const c0 = ColorEngine.swatchToCss(doc.getSwatch(f.gradient.stops[0].swatch || '[Paper]'));
      const c1 = ColorEngine.swatchToCss(doc.getSwatch(f.gradient.stops[1].swatch || '[Black]'));
      let grad;
      if (f.gradient.type === 'radial') {
        const cx = ox + f.x + f.w * (f.gradient.x1 != null ? f.gradient.x1 : 0.5);
        const cy = oy + f.y + f.h * (f.gradient.y1 != null ? f.gradient.y1 : 0.5);
        const rad = Math.max(f.w, f.h) * 0.65;
        grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      } else {
        const x1 = ox + f.x + f.w * (f.gradient.x1 != null ? f.gradient.x1 : 0);
        const y1 = oy + f.y + f.h * (f.gradient.y1 != null ? f.gradient.y1 : 0);
        const x2 = ox + f.x + f.w * (f.gradient.x2 != null ? f.gradient.x2 : 1);
        const y2 = oy + f.y + f.h * (f.gradient.y2 != null ? f.gradient.y2 : 0);
        grad = ctx.createLinearGradient(x1, y1, x2, y2);
      }
      grad.addColorStop(0, c0);
      grad.addColorStop(1, c1);
      ctx.fillStyle = grad;
      ctx.fill();
    } else if (fillSw && fillSw.space !== 'None') {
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
        if (Math.abs(f.rotation || 0) > 0.01) {
          const cx = ox + f.x + f.w / 2, cy = oy + f.y + f.h / 2;
          ctx.translate(cx, cy);
          ctx.rotate((f.rotation * Math.PI) / 180);
          ctx.translate(-cx, -cy);
        }
        const fit = f.imageFit || { offsetX: 0, offsetY: 0, scaleX: f.w / img.pixelsW, scaleY: f.h / img.pixelsH };
        ctx.drawImage(img.proxy, ox + f.x + fit.offsetX, oy + f.y + fit.offsetY, img.pixelsW * fit.scaleX, img.pixelsH * fit.scaleY);
        ctx.restore();
      }
    } else if (f.missingLinkUri) {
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
      ctx.save();
      ctx.strokeStyle = 'rgba(24,66,45,0.35)';
      ctx.lineWidth = 0.7 / s.zoom;
      ctx.beginPath();
      ctx.moveTo(ox + f.x, oy + f.y); ctx.lineTo(ox + f.x + f.w, oy + f.y + f.h);
      ctx.moveTo(ox + f.x + f.w, oy + f.y); ctx.lineTo(ox + f.x, oy + f.y + f.h);
      ctx.stroke();
      ctx.restore();
    }

    // Table rendering (M24)
    if (f.subKind === 'table' && f.table) {
      const t = f.table;
      const rw = f.w / Math.max(1, t.cols);
      const rh = f.h / Math.max(1, t.rows);
      ctx.save();
      for (let r = 0; r < t.rows; r++) {
        for (let c = 0; c < t.cols; c++) {
          const cell = (t.cells && t.cells[r] && t.cells[r][c]) || { text: '', fill: '[Paper]' };
          const cx = ox + f.x + c * rw, cy = oy + f.y + r * rh;
          const cSw = doc.getSwatch(cell.fill || '[Paper]');
          if (cSw && cSw.space !== 'None') {
            ctx.fillStyle = ColorEngine.swatchToCss(cSw);
            ctx.fillRect(cx, cy, rw, rh);
          }
          ctx.strokeStyle = '#333333';
          ctx.lineWidth = 0.6;
          ctx.strokeRect(cx, cy, rw, rh);
          if (cell.text) {
            ctx.fillStyle = '#111111';
            ctx.font = `${r < (t.headerRows || 0) ? 'bold ' : ''}9px sans-serif`;
            ctx.fillText(cell.text, cx + 4, cy + rh * 0.65);
          }
        }
      }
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

    // TextFrame content
    if (f.kind === 'TextFrame' && f.storyId && doc.stories[f.storyId] && f.subKind !== 'table') {
      this._renderFrameText(ctx, doc, f, ox, oy, s);
    }

    // Subtle non-printing frame outline when empty
    if (!s.previewMode && !f.gradient && (!fillSw || fillSw.space === 'None') && (!strokeSw || strokeSw.space === 'None' || f.strokeWeight === 0)) {
      ctx.strokeStyle = 'rgba(52,152,219,0.45)';
      ctx.lineWidth = 0.7 / s.zoom;
      ctx.strokeRect(ox + f.x, oy + f.y, f.w, f.h);
    }

    ctx.restore();
  }

  _renderFrameText(ctx, doc, f, ox, oy, s) {
    const lay = doc.layoutStory(f.storyId);
    const fLines = lay.lines.filter(l => l.frame === f.id);
    const rot = f.rotation || 0;
    const hasRot = Math.abs(rot) > 0.01;

    ctx.save();
    if (hasRot) {
      const rcx = ox + f.x + f.w / 2;
      const rcy = oy + f.y + f.h / 2;
      ctx.translate(rcx, rcy);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.translate(-rcx, -rcy);
    }

    // C1: Selection highlight rectangles when editing this story
    if (!s.previewMode && s.editingTextFrameId && doc.getFrameById(s.editingTextFrameId) && doc.getFrameById(s.editingTextFrameId).storyId === f.storyId) {
      const selRects = TextEngine.selectionRects(doc, f.storyId, s.textSelAnchor || 0, s.textSelFocus || 0).filter(r => r.frameId === f.id);
      if (selRects.length > 0) {
        ctx.fillStyle = 'rgba(46, 204, 113, 0.32)';
        for (const r of selRects) {
          ctx.fillRect(ox + r.x, oy + r.top, r.w, r.h);
        }
      }
    }

    // M23: Type on a path rendering when f.typeOnPath is true
    if (f.typeOnPath && f.points && f.points.length >= 2) {
      const st = doc.stories[f.storyId];
      const stStyle = doc.resolveStoryStyle(st);
      const fObj = FontRegistry.find(stStyle.family, stStyle.style) || FontRegistry.fallback();
      const shaped = TextEngine.shapeRun(st.text || '', stStyle, fObj);
      ctx.fillStyle = ColorEngine.swatchToCss(doc.getSwatch(stStyle.fill || '[Black]'));
      ctx.font = `${stStyle.size || 12}px "${fObj ? fObj.cssFamily : 'sans-serif'}", sans-serif`;
      // Walk polyline segments
      const pts = f.points.map(p => ({ x: ox + f.x + p.x, y: oy + f.y + p.y }));
      let segIdx = 0, segOff = 0;
      for (const g of shaped.glyphs) {
        let dist = g.x;
        let cur = 0, px = pts[0].x, py = pts[0].y, ang = 0;
        for (let k = 0; k < pts.length - 1; k++) {
          const slen = Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].y - pts[k].y);
          if (cur + slen >= dist || k === pts.length - 2) {
            const t = slen > 0 ? clamp((dist - cur) / slen, 0, 1) : 0;
            px = pts[k].x + (pts[k + 1].x - pts[k].x) * t;
            py = pts[k].y + (pts[k + 1].y - pts[k].y) * t;
            ang = Math.atan2(pts[k + 1].y - pts[k].y, pts[k + 1].x - pts[k].x);
            break;
          }
          cur += slen;
        }
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillText(g.text, 0, -2);
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    for (const ln of fLines) {
      if (ln.missingFont && !s.previewMode) {
        ctx.fillStyle = 'rgba(232, 67, 147, 0.28)';
        ctx.fillRect(ox + ln.x, oy + ln.top, Math.max(ln.width, 20), ln.leading);
      }
      if (ln.bulletPrefix) {
        ctx.fillStyle = ColorEngine.swatchToCss(doc.getSwatch(ln.style.fill || '[Black]'));
        ctx.font = `${ln.style.size || 12}px "${ln.font ? ln.font.cssFamily : 'sans-serif'}", sans-serif`;
        ctx.fillText(ln.bulletPrefix, ox + ln.x - 10, oy + ln.baseline);
      }
      for (const g of ln.glyphs) {
        const gFill = g.fill || ln.style.fill || '[Black]';
        const gSize = g.size || ln.style.size || 12;
        const gFont = g.font || ln.font;
        ctx.fillStyle = ColorEngine.swatchToCss(doc.getSwatch(gFill));
        ctx.font = `${gSize}px "${gFont ? gFont.cssFamily : 'sans-serif'}", sans-serif`;
        ctx.fillText(g.text, ox + ln.x + g.x, oy + ln.baseline - (g.baselineShift || 0));
      }
      if (ln.ruleBelow) {
        ctx.strokeStyle = ColorEngine.swatchToCss(doc.getSwatch(ln.style.fill || '[Black]'));
        ctx.lineWidth = ln.ruleBelow.weight || 0.75;
        ctx.beginPath();
        ctx.moveTo(ox + ln.slotX, oy + ln.baseline + 3);
        ctx.lineTo(ox + ln.slotX + ln.slotW, oy + ln.baseline + 3);
        ctx.stroke();
      }
    }

    // C1: Caret bar when editing this story
    if (!s.previewMode && s.editingTextFrameId && doc.getFrameById(s.editingTextFrameId) && doc.getFrameById(s.editingTextFrameId).storyId === f.storyId) {
      const cg = TextEngine.caretGeometry(doc, f.storyId, s.textSelFocus || 0);
      if (cg && cg.frameId === f.id) {
        ctx.strokeStyle = '#18422d';
        ctx.lineWidth = 1.6 / s.zoom;
        ctx.beginPath();
        ctx.moveTo(ox + cg.x, oy + cg.top);
        ctx.lineTo(ox + cg.x, oy + cg.top + cg.height);
        ctx.stroke();
      }
    }

    ctx.restore();

    // Overset red [+] mark (M17 / C5)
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

    if (!s.previewMode && s.editingTextFrameId === f.id) {
      ctx.strokeStyle = '#2ecc71';
      ctx.lineWidth = 1.6 / s.zoom;
      ctx.strokeRect(ox + f.x - 1, oy + f.y - 1, f.w + 2, f.h + 2);
    }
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
