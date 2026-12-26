// ============================================================================
// STAGE 4: DOCUMENT MODEL, PRESETS, COMICS TOOLS, NATIVE .TORD & AUTOSAVE
// ============================================================================
'use strict';

const PAGE_PRESETS = [
  { id: 'us-comic', name: 'US Comic', w: 6.625, h: 10.25, bleed: 0.125, margins: { top: 0.25, bottom: 0.25, inside: 0.25, outside: 0.25 }, facing: true, pages: 8, saddleStitch: true },
  { id: 'comic-cover', name: 'Comic Cover Wrap', w: 13.5, h: 10.25, bleed: 0.125, margins: { top: 0.25, bottom: 0.25, inside: 0.25, outside: 0.25 }, facing: false, pages: 1, spineWidth: 0.25 },
  { id: 'art-board', name: '11 × 17 Art Board', w: 11, h: 17, bleed: 0.125, margins: { top: 0.5, bottom: 0.5, inside: 0.5, outside: 0.5 }, facing: false, pages: 1 },
  { id: 'digest', name: 'Digest (5.5 × 8.5)', w: 5.5, h: 8.5, bleed: 0.125, margins: { top: 0.375, bottom: 0.375, inside: 0.5, outside: 0.375 }, facing: true, pages: 8 },
  { id: 'magazine', name: 'Magazine (8.375 × 10.875)', w: 8.375, h: 10.875, bleed: 0.125, margins: { top: 0.5, bottom: 0.5, inside: 0.625, outside: 0.5 }, facing: true, pages: 8 },
  { id: 'letter', name: 'US Letter (8.5 × 11)', w: 8.5, h: 11, bleed: 0.125, margins: { top: 0.5, bottom: 0.5, inside: 0.5, outside: 0.5 }, facing: false, pages: 1 },
  { id: 'a4', name: 'A4 (210 × 297 mm)', w: 210 / 25.4, h: 297 / 25.4, bleed: 3 / 25.4, margins: { top: 0.5, bottom: 0.5, inside: 0.5, outside: 0.5 }, facing: false, pages: 1 },
  { id: 'square-8', name: 'Square (8 × 8)', w: 8, h: 8, bleed: 0.125, margins: { top: 0.5, bottom: 0.5, inside: 0.5, outside: 0.5 }, facing: true, pages: 4 },
  { id: 'custom', name: 'Custom', w: 6.625, h: 10.25, bleed: 0.125, margins: { top: 0.25, bottom: 0.25, inside: 0.25, outside: 0.25 }, facing: true, pages: 4 }
];

const BALLOON_SHAPES = [
  { id: 'speech-oval', name: 'Speech (Oval)' },
  { id: 'speech-rounded', name: 'Speech (Rounded)' },
  { id: 'thought', name: 'Thought Cloud' },
  { id: 'burst', name: 'Shout / Burst' },
  { id: 'whisper', name: 'Whisper (Dashed)' },
  { id: 'caption', name: 'Caption Box' }
];

class TorDocument {
  constructor(opts = {}) {
    this.schemaVersion = 1;
    this.appVersion = TOR_VERSION;
    this.title = opts.title || 'Untitled Document';
    this.unit = opts.unit || 'in';
    this.facingPages = opts.facing !== undefined ? !!opts.facing : true;
    this.startPageNumber = opts.startPage || 1;
    this.saddleStitch = !!opts.saddleStitch;
    this.spineWidth = (opts.spineWidth || 0) * PT_PER_IN;
    this.bleed = (opts.bleed != null ? opts.bleed : 0.125) * PT_PER_IN;
    this.slug = (opts.slug != null ? opts.slug : 0) * PT_PER_IN;
    const m = opts.margins || {};
    this.margins = {
      top: (m.top != null ? m.top : 0.25) * PT_PER_IN,
      bottom: (m.bottom != null ? m.bottom : 0.25) * PT_PER_IN,
      inside: (m.inside != null ? m.inside : 0.25) * PT_PER_IN,
      outside: (m.outside != null ? m.outside : 0.25) * PT_PER_IN
    };
    this.columns = opts.columns || 1;
    this.columnGutter = (opts.columnGutter != null ? opts.columnGutter : 0.1667) * PT_PER_IN;
    this.baselineGrid = { visible: false, start: 36, increment: 12 };
    this.documentGrid = { visible: false, step: 36, subdivisions: 4 };
    this.guides = []; // { pageId, orientation: 'h'|'v', posPt }

    this.layers = [
      { id: 'layer-art', name: 'Artwork', color: '#2ecc71', visible: true, locked: false, printable: true },
      { id: 'layer-panels', name: 'Panels', color: '#e84393', visible: true, locked: false, printable: true },
      { id: 'layer-lettering', name: 'Lettering', color: '#3498db', visible: true, locked: false, printable: true }
    ];
    this.activeLayerId = 'layer-lettering';

    this.swatches = ColorEngine.defaultSwatches();
    this.paragraphStyles = [
      { name: 'Body', basedOn: null, nextStyle: 'Body', family: 'EB Garamond', style: 'Regular', size: 11, leading: 'auto', align: 'left', composer: 'paragraph', hyphenate: true, fill: '[Black]', spaceBefore: 0, spaceAfter: 4, firstLineIndent: 0, leftIndent: 0, rightIndent: 0 },
      { name: 'Comic Dialogue', basedOn: null, nextStyle: 'Comic Dialogue', family: 'Comic Neue', style: 'Bold', size: 10, leading: 11.5, align: 'center', composer: 'paragraph', hyphenate: false, fill: '[Black]', caseMode: 'allcaps', spaceBefore: 0, spaceAfter: 0 },
      { name: 'Caption', basedOn: 'Comic Dialogue', nextStyle: 'Caption', family: 'Comic Neue', style: 'Italic', size: 9.5, leading: 11.5, align: 'left', fill: '[Black]', caseMode: 'normal' },
      { name: 'SFX', basedOn: null, nextStyle: 'SFX', family: 'Comic Neue', style: 'Bold Italic', size: 28, leading: 30, align: 'center', fill: 'Accent Pink', caseMode: 'allcaps' },
      { name: 'Heading', basedOn: null, nextStyle: 'Body', family: 'Work Sans', style: 'Bold', size: 18, leading: 22, align: 'left', fill: 'Forest Green', spaceAfter: 6 }
    ];
    this.characterStyles = [
      { name: '[None]', basedOn: null },
      { name: 'Emphasis', basedOn: null, style: 'Bold Italic' },
      { name: 'Pink Accent', basedOn: null, fill: 'Accent Pink' }
    ];

    this.parents = [
      { id: 'parent-A', prefix: 'A', name: 'A-Parent', items: [] }
    ];

    const pageW = (opts.w != null ? opts.w : 6.625) * PT_PER_IN;
    const pageH = (opts.h != null ? opts.h : 10.25) * PT_PER_IN;
    const pageCount = Math.max(1, opts.pages || 1);
    this.pages = [];
    for (let i = 0; i < pageCount; i++) {
      this.pages.push({
        id: 'p' + (i + 1),
        name: String(this.startPageNumber + i),
        w: pageW,
        h: pageH,
        parentId: 'parent-A',
        overriddenParentItems: []
      });
    }

    this.frames = [];   // All page items
    this.groups = [];   // { id, pageId, transform, childIds: [...] }
    this.stories = {};  // storyId -> { id, text, style: {...}, paraStyles: {} }
    this.assets = {};   // assetId -> decoded image object (with .bytes)
    this.embeddedFonts = {}; // fontKey -> { fileName, bytes }
    this.scriptLines = [];   // For M32 Script Lettering

    this.dirty = false;
    this._layoutCache = new Map();
  }

  invalidateLayout(storyId = null) {
    if (storyId) this._layoutCache.delete(storyId);
    else this._layoutCache.clear();
  }

  getPageById(id) {
    return this.pages.find(p => p.id === id) || this.pages[0];
  }

  getPageByIndex(idx1Based) {
    return this.pages[clamp((idx1Based || 1) - 1, 0, this.pages.length - 1)];
  }

  getPageByName(name) {
    return this.pages.find(p => String(p.name) === String(name)) || this.pages[0];
  }

  getFrameById(id) {
    return this.frames.find(f => f.id === id) || null;
  }

  getSwatch(name) {
    if (!name) return this.swatches[0];
    return this.swatches.find(s => s.name === name) || this.swatches.find(s => s.name.toLowerCase() === String(name).toLowerCase()) || null;
  }

  addSwatch({ name, space = 'CMYK', values = [0, 0, 0, 100] }) {
    const existing = this.swatches.find(s => s.name === name);
    const sw = { name, space, values: values.map(Number) };
    if (existing) Object.assign(existing, sw);
    else this.swatches.push(sw);
    this.dirty = true;
    return sw;
  }

  /** Compute facing-page spreads: when facingPages is true, page 1 stands alone on the right. */
  getSpreads() {
    if (!this.facingPages) {
      return this.pages.map((p, idx) => ({ index: idx, pages: [p] }));
    }
    const spreads = [];
    let i = 0;
    if (this.pages.length > 0 && (this.startPageNumber % 2 === 1)) {
      spreads.push({ index: 0, pages: [this.pages[0]], firstRightOnly: true });
      i = 1;
    }
    while (i < this.pages.length) {
      const pair = [this.pages[i]];
      if (i + 1 < this.pages.length) pair.push(this.pages[i + 1]);
      spreads.push({ index: spreads.length, pages: pair });
      i += 2;
    }
    return spreads;
  }

  addPage(atIndex = this.pages.length, templatePage = null) {
    const ref = templatePage || this.pages[this.pages.length - 1] || { w: 6.625 * 72, h: 10.25 * 72, parentId: 'parent-A' };
    const np = {
      id: uid('pg'),
      name: String(this.startPageNumber + this.pages.length),
      w: ref.w,
      h: ref.h,
      parentId: ref.parentId || 'parent-A',
      overriddenParentItems: []
    };
    this.pages.splice(atIndex, 0, np);
    this._renumberPages();
    this.dirty = true;
    return np;
  }

  duplicatePage(pageId) {
    const idx = this.pages.findIndex(p => p.id === pageId);
    if (idx < 0) return null;
    const src = this.pages[idx];
    const np = this.addPage(idx + 1, src);
    const srcFrames = this.frames.filter(f => f.pageId === pageId);
    for (const f of srcFrames) {
      const clone = JSON.parse(JSON.stringify(f));
      clone.id = uid('u');
      clone.pageId = np.id;
      if (clone.storyId && this.stories[clone.storyId]) {
        const newSid = uid('st');
        this.stories[newSid] = JSON.parse(JSON.stringify(this.stories[clone.storyId]));
        this.stories[newSid].id = newSid;
        clone.storyId = newSid;
        clone.prevFrameId = null;
        clone.nextFrameId = null;
      }
      this.frames.push(clone);
    }
    this.dirty = true;
    return np;
  }

  deletePage(pageId) {
    if (this.pages.length <= 1) return false;
    const idx = this.pages.findIndex(p => p.id === pageId);
    if (idx < 0) return false;
    this.pages.splice(idx, 1);
    this.frames = this.frames.filter(f => f.pageId !== pageId);
    this._renumberPages();
    this.dirty = true;
    return true;
  }

  reorderPage(fromIdx, toIdx) {
    if (fromIdx < 0 || fromIdx >= this.pages.length || toIdx < 0 || toIdx >= this.pages.length) return;
    const [p] = this.pages.splice(fromIdx, 1);
    this.pages.splice(toIdx, 0, p);
    this._renumberPages();
    this.dirty = true;
  }

  _renumberPages() {
    this.pages.forEach((p, idx) => {
      if (!p.customName) p.name = String(this.startPageNumber + idx);
    });
  }

  /**
   * Add a frame. Coordinates in points (internal); TorDesigns API converts inches -> points.
   */
  addFramePt({ pageId, pageIndex = 1, x = 36, y = 36, w = 144, h = 108, kind = 'Rectangle', layerId = null, ...extra }) {
    const page = pageId ? this.getPageById(pageId) : this.getPageByIndex(pageIndex);
    const id = extra.id || uid('u');
    const idmlKindMap = { text: 'TextFrame', picture: 'Rectangle', rect: 'Rectangle', oval: 'Oval', polygon: 'Polygon', line: 'GraphicLine', balloon: 'TextFrame', table: 'TextFrame' };
    const normKind = idmlKindMap[kind] || kind;

    const frame = {
      id,
      kind: normKind,
      subKind: kind === 'balloon' ? 'balloon' : (kind === 'table' ? 'table' : (kind === 'picture' ? 'picture' : null)),
      pageId: page.id,
      layerId: layerId || this.activeLayerId || this.layers[0].id,
      x, y, w, h,
      rotation: extra.rotation || 0,
      localW: extra.localW || null,
      localH: extra.localH || null,
      typeOnPath: !!extra.typeOnPath,
      shear: extra.shear || 0,
      scaleX: extra.scaleX || 1,
      scaleY: extra.scaleY || 1,
      fill: extra.fill !== undefined ? extra.fill : (kind === 'balloon' ? '[Paper]' : '[None]'),
      fillTint: extra.fillTint != null ? extra.fillTint : 100,
      stroke: extra.stroke !== undefined ? extra.stroke : (kind === 'balloon' || kind === 'picture' || kind === 'line' ? '[Black]' : '[None]'),
      strokeTint: extra.strokeTint != null ? extra.strokeTint : 100,
      strokeWeight: extra.strokeWeight != null ? extra.strokeWeight : (kind === 'balloon' ? 1.5 : (kind === 'picture' ? 1 : (kind === 'line' ? 1 : 0))),
      strokeCap: extra.strokeCap || 'butt',
      strokeJoin: extra.strokeJoin || 'miter',
      strokeDash: extra.strokeDash || [],
      strokeAlign: extra.strokeAlign || 'center',
      gradient: extra.gradient || null,
      opacity: extra.opacity != null ? extra.opacity : 1,
      blendMode: extra.blendMode || 'Normal',
      dropShadow: extra.dropShadow || null,
      corners: extra.corners || { tl: 'square', tr: 'square', br: 'square', bl: 'square', radius: 0 },
      locked: !!extra.locked,
      textWrap: extra.textWrap || { mode: 'none', offset: 6 },
      points: extra.points || null, // Custom path points [{x,y,lx,ly,rx,ry}] relative to frame
      // Text frame properties
      storyId: extra.storyId || null,
      prevFrameId: extra.prevFrameId || null,
      nextFrameId: extra.nextFrameId || null,
      columns: extra.columns || 1,
      columnGutter: extra.columnGutter != null ? extra.columnGutter : 12,
      inset: extra.inset || (kind === 'balloon' ? { top: 10, bottom: 10, left: 14, right: 14 } : { top: 0, bottom: 0, left: 0, right: 0 }),
      verticalAlign: extra.verticalAlign || (kind === 'balloon' ? 'center' : 'top'),
      autoSize: !!extra.autoSize,
      // Picture properties
      imageAssetId: extra.imageAssetId || null,
      missingLinkUri: extra.missingLinkUri || null,
      imageFit: extra.imageFit || { offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1 },
      // Balloon properties
      balloon: kind === 'balloon' ? {
        shape: extra.balloonShape || 'speech-oval',
        tails: extra.tails || [{ tipX: w * 0.25, tipY: h + 28, ctrlX: w * 0.35, ctrlY: h + 12, baseWidth: 14 }],
        joinGroup: extra.joinGroup || null
      } : null,
      // Table properties
      table: kind === 'table' ? (extra.table || {
        rows: 3, cols: 3, headerRows: 1,
        cells: Array.from({ length: 3 }, (_, r) => Array.from({ length: 3 }, (_, c) => ({ text: r === 0 ? `Header ${c + 1}` : '', fill: r === 0 ? 'Panel Slate' : '[Paper]', rowSpan: 1, colSpan: 1 })))
      }) : null,
      // Group membership (for IDML round-trip)
      groupId: extra.groupId || null
    };

    if (normKind === 'TextFrame' && !frame.storyId) {
      const sid = uid('st');
      frame.storyId = sid;
      this.stories[sid] = {
        id: sid,
        text: extra.text || '',
        styleName: kind === 'balloon' ? 'Comic Dialogue' : 'Body',
        style: extra.textStyle || (kind === 'balloon'
          ? { family: 'Comic Neue', style: 'Bold', size: 10, leading: 11.5, align: 'center', composer: 'paragraph', hyphenate: false, fill: '[Black]' }
          : { family: 'EB Garamond', style: 'Regular', size: 11, leading: 'auto', align: 'left', composer: 'paragraph', hyphenate: true, fill: '[Black]' })
      };
    }

    this.frames.push(frame);
    this.invalidateLayout(frame.storyId);
    this.dirty = true;
    return frame;
  }

  resolveStoryStyle(story) {
    const base = {
      family: 'EB Garamond',
      style: 'Regular',
      size: 11,
      leading: 'auto',
      align: 'left',
      composer: 'paragraph',
      hyphenate: true,
      fill: '[Black]',
      tracking: 0,
      kerning: 'metrics',
      baselineShift: 0,
      hScale: 100,
      vScale: 100,
      caseMode: 'normal'
    };
    if (story.styleName) {
      const ps = this.resolveParagraphStyle(story.styleName);
      if (ps) Object.assign(base, ps);
    }
    if (story.style) Object.assign(base, story.style);
    return base;
  }

  resolveParagraphStyle(name, depth = 0) {
    if (!name || depth > 10) return null;
    const s = this.paragraphStyles.find(p => p.name === name);
    if (!s) return null;
    if (s.basedOn) {
      const parent = this.resolveParagraphStyle(s.basedOn, depth + 1) || {};
      return { ...parent, ...s };
    }
    return { ...s };
  }

  getStoryChain(storyId) {
    const members = this.frames.filter(f => f.storyId === storyId);
    if (members.length <= 1) return members;
    // Find head (no prevFrameId or prevFrameId not in members)
    const byId = new Map(members.map(f => [f.id, f]));
    let head = members.find(f => !f.prevFrameId || !byId.has(f.prevFrameId)) || members[0];
    const chain = [];
    const seen = new Set();
    while (head && !seen.has(head.id)) {
      chain.push(head);
      seen.add(head.id);
      head = head.nextFrameId ? byId.get(head.nextFrameId) : null;
    }
    for (const m of members) if (!seen.has(m.id)) chain.push(m);
    return chain;
  }

  linkFrames(fromId, toId) {
    const f1 = this.getFrameById(fromId);
    const f2 = this.getFrameById(toId);
    if (!f1 || !f2 || f1.kind !== 'TextFrame' || f2.kind !== 'TextFrame') {
      throw new Error(`Cannot link frames ${fromId} -> ${toId}: both must be TextFrames.`);
    }
    if (f1.id === f2.id) return;
    const oldStoryId = f2.storyId;
    if (oldStoryId && oldStoryId !== f1.storyId && this.stories[oldStoryId]) {
      const extraText = this.stories[oldStoryId].text || '';
      if (extraText) {
        const s1 = this.stories[f1.storyId];
        s1.text = s1.text ? (s1.text + '\n' + extraText) : extraText;
      }
      delete this.stories[oldStoryId];
    }
    f1.nextFrameId = f2.id;
    f2.prevFrameId = f1.id;
    f2.storyId = f1.storyId;
    this.invalidateLayout(f1.storyId);
    this.dirty = true;
  }

  setFrameText(frameOrStoryId, text) {
    const f = this.getFrameById(frameOrStoryId);
    const sid = f ? f.storyId : frameOrStoryId;
    if (!sid || !this.stories[sid]) {
      throw new Error(`No story found for "${frameOrStoryId}".`);
    }
    this.stories[sid].text = String(text == null ? '' : text);
    // If balloon with autoSize, gently grow height if overset
    if (f && f.subKind === 'balloon') {
      this.invalidateLayout(sid);
      const lay = this.layoutStory(sid);
      if (lay.overset && f.h < 400) {
        const neededLines = Math.ceil(lay.overset.length / 18) + 1;
        f.h += neededLines * 14;
      }
    }
    this.invalidateLayout(sid);
    this.dirty = true;
  }

  setStoryStyle(frameOrStoryId, stylePatch) {
    const f = this.getFrameById(frameOrStoryId);
    const sid = f ? f.storyId : frameOrStoryId;
    if (!sid || !this.stories[sid]) {
      throw new Error(`No story found for "${frameOrStoryId}".`);
    }
    const st = this.stories[sid];
    st.style = { ...(st.style || {}), ...stylePatch };
    if (stylePatch && (stylePatch.styleName || stylePatch.appliedStyle)) {
      st.styleName = stylePatch.styleName || stylePatch.appliedStyle;
    }
    this.invalidateLayout(sid);
    this.dirty = true;
  }

  layoutStory(storyId) {
    if (this._layoutCache.has(storyId)) return this._layoutCache.get(storyId);
    const st = this.stories[storyId];
    if (!st) return { lines: [], overset: '', oversetStart: 0, missingFonts: new Set() };
    const res = TextEngine.layoutStory(this, st);
    this._layoutCache.set(storyId, res);
    return res;
  }

  getTextWrapObstacles(textFrame) {
    const obs = [];
    for (const f of this.frames) {
      if (f.id === textFrame.id || f.pageId !== textFrame.pageId) continue;
      if (!f.textWrap || f.textWrap.mode === 'none') continue;
      const off = f.textWrap.offset || 0;
      obs.push({
        mode: f.textWrap.mode,
        x: f.x - off, y: f.y - off,
        w: f.w + off * 2, h: f.h + off * 2
      });
    }
    return obs;
  }

  async placePicture(frameId, arrayBuffer, fileName = 'image.png') {
    const f = this.getFrameById(frameId);
    if (!f) throw new Error(`Frame "${frameId}" not found.`);
    const decoded = await ImageEngine.decode(arrayBuffer, fileName);
    const assetId = uid('img');
    this.assets[assetId] = decoded;
    f.imageAssetId = assetId;
    f.missingLinkUri = null;
    // Default fit: fill frame proportionally, centered
    this.fitPicture(f, 'fill');
    this.dirty = true;
    return { pixelsW: decoded.pixelsW, pixelsH: decoded.pixelsH, colour: decoded.colour };
  }

  fitPicture(frame, mode = 'fill') {
    const img = frame.imageAssetId ? this.assets[frame.imageAssetId] : null;
    if (!img) return;
    // Natural size at 72 ppi = pixelsW pt x pixelsH pt
    const natW = img.pixelsW;
    const natH = img.pixelsH;
    if (mode === 'fit-frame') {
      // Scale frame to match image at 300 ppi
      frame.w = (natW / 300) * 72;
      frame.h = (natH / 300) * 72;
      frame.imageFit = { offsetX: 0, offsetY: 0, scaleX: frame.w / natW, scaleY: frame.h / natH };
      return;
    }
    const sx = frame.w / natW;
    const sy = frame.h / natH;
    let sc = mode === 'fit' ? Math.min(sx, sy) : (mode === 'center' ? 72 / 300 : Math.max(sx, sy));
    const drawW = natW * sc;
    const drawH = natH * sc;
    frame.imageFit = {
      offsetX: (frame.w - drawW) / 2,
      offsetY: (frame.h - drawH) / 2,
      scaleX: sc,
      scaleY: sc
    };
  }

  effectivePpi(frameId) {
    const f = this.getFrameById(frameId);
    if (!f || !f.imageAssetId || !this.assets[f.imageAssetId]) return [0, 0];
    const img = this.assets[f.imageAssetId];
    const fit = f.imageFit || { scaleX: f.w / img.pixelsW, scaleY: f.h / img.pixelsH };
    const placedW_in = (img.pixelsW * fit.scaleX) / PT_PER_IN;
    const placedH_in = (img.pixelsH * fit.scaleY) / PT_PER_IN;
    const ppiX = placedW_in > 0 ? Math.round(img.pixelsW / placedW_in) : 0;
    const ppiY = placedH_in > 0 ? Math.round(img.pixelsH / placedH_in) : 0;
    return [ppiX, ppiY];
  }

  /** M30: Split a page's live area into rows x cols of picture frames with chosen gutters. */
  createPanelGrid(pageId, rows = 3, cols = 2, gutterIn = 0.125) {
    const page = this.getPageById(pageId);
    const gutter = gutterIn * PT_PER_IN;
    const liveX = this.margins.outside;
    const liveY = this.margins.top;
    const liveW = page.w - this.margins.inside - this.margins.outside;
    const liveH = page.h - this.margins.top - this.margins.bottom;
    const cellW = (liveW - gutter * (cols - 1)) / cols;
    const cellH = (liveH - gutter * (rows - 1)) / rows;
    const created = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        created.push(this.addFramePt({
          pageId: page.id,
          x: liveX + c * (cellW + gutter),
          y: liveY + r * (cellH + gutter),
          w: cellW,
          h: cellH,
          kind: 'picture',
          layerId: 'layer-panels',
          fill: '[Paper]',
          stroke: '[Black]',
          strokeWeight: 1.5
        }));
      }
    }
    return created;
  }

  /** M30 / D1: Slice a frame horizontally or vertically leaving a gutter. */
  sliceFrame(frameId, orientation = 'v', ratio = 0.5, gutterPt = 9) {
    const f = this.getFrameById(frameId);
    if (!f) return null;
    if (orientation === 'v') {
      const cx = f.x + f.w * ratio;
      return this.sliceFrameByLine(frameId, cx, f.y - 10, cx, f.y + f.h + 10, gutterPt);
    } else {
      const cy = f.y + f.h * ratio;
      return this.sliceFrameByLine(frameId, f.x - 10, cy, f.x + f.w + 10, cy, gutterPt);
    }
  }

  /** D1: Cut a panel along ANY line (x1,y1)->(x2,y2) in page space, leaving a gutterPt gap. */
  sliceFrameByLine(frameId, x1, y1, x2, y2, gutterPt = 9) {
    const f = this.getFrameById(frameId);
    if (!f) return null;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return null;
    // Unit normal to cut line
    const nx = -dy / len;
    const ny = dx / len;
    const halfG = gutterPt / 2;

    // Build page-space polygon of frame
    const poly = (f.points && f.points.length >= 3)
      ? f.points.map(pt => ({ x: f.x + pt.x, y: f.y + pt.y }))
      : [
        { x: f.x, y: f.y },
        { x: f.x + f.w, y: f.y },
        { x: f.x + f.w, y: f.y + f.h },
        { x: f.x, y: f.y + f.h }
      ];

    // Sutherland-Hodgman clip against half-plane: (p - origin) . n >= dist
    const clipHalfPlane = (pts, ox, oy, cnx, cny) => {
      if (pts.length < 3) return [];
      const out = [];
      const evalPt = (p) => (p.x - ox) * cnx + (p.y - oy) * cny;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const da = evalPt(a);
        const db = evalPt(b);
        if (da >= -1e-6) out.push(a);
        if ((da > 1e-6 && db < -1e-6) || (da < -1e-6 && db > 1e-6)) {
          const t = da / (da - db);
          out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        }
      }
      return out;
    };

    const polyA = clipHalfPlane(poly, x1 + nx * halfG, y1 + ny * halfG, nx, ny);
    const polyB = clipHalfPlane(poly, x1 - nx * halfG, y1 - ny * halfG, -nx, -ny);
    if (polyA.length < 3 || polyB.length < 3) return null;

    const bboxOf = (pts) => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    };
    const bA = bboxOf(polyA);
    const bB = bboxOf(polyB);
    if (bA.w < 8 || bA.h < 8 || bB.w < 8 || bB.h < 8) return null;

    const isAxisAlignedRect = (pts, b) => {
      if (pts.length !== 4) return false;
      return pts.every(p => (Math.abs(p.x - b.x) < 0.2 || Math.abs(p.x - (b.x + b.w)) < 0.2) &&
                            (Math.abs(p.y - b.y) < 0.2 || Math.abs(p.y - (b.y + b.h)) < 0.2));
    };

    // Update original frame to polyA
    f.x = bA.x; f.y = bA.y; f.w = bA.w; f.h = bA.h;
    f.points = isAxisAlignedRect(polyA, bA) ? null : polyA.map(p => ({ x: p.x - bA.x, y: p.y - bA.y }));
    if (f.points) f.kind = 'Polygon';

    // Create second frame for polyB
    const isRectB = isAxisAlignedRect(polyB, bB);
    const f2 = this.addFramePt({
      pageId: f.pageId,
      x: bB.x, y: bB.y, w: bB.w, h: bB.h,
      kind: isRectB ? (f.subKind || f.kind) : 'Polygon',
      layerId: f.layerId,
      fill: f.fill, stroke: f.stroke, strokeWeight: f.strokeWeight,
      points: isRectB ? null : polyB.map(p => ({ x: p.x - bB.x, y: p.y - bB.y }))
    });
    if (f.subKind === 'picture') f2.subKind = 'picture';
    this.dirty = true;
    return f2;
  }

  /** D1: Detect if a page-space point (px, py) lies inside a gutter between two adjacent panels. */
  findGutterAt(pageId, px, py, maxGutter = 28) {
    const panels = this.frames.filter(f => f.pageId === pageId && !f.locked && f.subKind !== 'balloon' && f.kind !== 'GraphicLine');
    for (let i = 0; i < panels.length; i++) {
      for (let j = i + 1; j < panels.length; j++) {
        const a = panels[i], b = panels[j];
        // Vertical gutter (a left of b or b left of a)
        const [left, right] = a.x <= b.x ? [a, b] : [b, a];
        const gapX = right.x - (left.x + left.w);
        const ovY = Math.min(left.y + left.h, right.y + right.h) - Math.max(left.y, right.y);
        if (gapX >= 1 && gapX <= maxGutter && ovY > 12) {
          if (px >= left.x + left.w - 3 && px <= right.x + 3 && py >= Math.max(left.y, right.y) && py <= Math.min(left.y + left.h, right.y + right.h)) {
            return { orientation: 'v', first: left, second: right, gap: gapX };
          }
        }
        // Horizontal gutter (a above b or b above a)
        const [top, bot] = a.y <= b.y ? [a, b] : [b, a];
        const gapY = bot.y - (top.y + top.h);
        const ovX = Math.min(top.x + top.w, bot.x + bot.w) - Math.max(top.x, bot.x);
        if (gapY >= 1 && gapY <= maxGutter && ovX > 12) {
          if (py >= top.y + top.h - 3 && py <= bot.y + 3 && px >= Math.max(top.x, bot.x) && px <= Math.min(top.x + top.w, bot.x + bot.w)) {
            return { orientation: 'h', first: top, second: bot, gap: gapY };
          }
        }
      }
    }
    return null;
  }

  /** M32 / D3: Parse comic script into placeable lettering items, recognizing NAME (WHISPER|THOUGHT|SHOUT|BURST): text. */
  parseComicScript(scriptText) {
    const rawLines = String(scriptText || '').split(/\r?\n/);
    const out = [];
    for (let i = 0; i < rawLines.length; i++) {
      const raw = rawLines[i].trim();
      if (!raw) continue;
      let type = 'raw';
      let speaker = '';
      let modifier = '';
      let balloonShape = 'speech-oval';
      let text = raw;
      if (/^(PAGE|PANEL)\s+\d+/i.test(raw)) {
        type = 'header';
      } else if (/^SFX\s*:\s*(.+)$/i.test(raw)) {
        type = 'sfx';
        text = raw.replace(/^SFX\s*:\s*/i, '').trim();
      } else if (/^(CAP|CAPTION)(\s*\([^)]+\))?\s*:\s*(.+)$/i.test(raw)) {
        const m = raw.match(/^(CAP|CAPTION)(?:\s*\(([^)]+)\))?\s*:\s*(.+)$/i);
        type = 'caption';
        modifier = m[2] ? m[2].trim().toUpperCase() : '';
        balloonShape = 'caption';
        text = m[3].trim();
      } else if (/^([A-Z][A-Z0-9 _'-]{0,24})(?:\s*\(([^)]+)\))?\s*:\s*(.+)$/.test(raw)) {
        const m = raw.match(/^([A-Z][A-Z0-9 _'-]{0,24})(?:\s*\(([^)]+)\))?\s*:\s*(.+)$/);
        type = 'dialogue';
        speaker = m[1].trim();
        modifier = m[2] ? m[2].trim().toUpperCase() : '';
        text = m[3].trim();
        if (/WHISPER|QUIET|MUTTER|SOFT/.test(modifier)) balloonShape = 'whisper';
        else if (/THOUGHT|THINK/.test(modifier)) balloonShape = 'thought';
        else if (/SHOUT|YELL|SCREAM|BURST|LOUD/.test(modifier)) balloonShape = 'burst';
        else if (/CAPTION|NARRAT/.test(modifier)) balloonShape = 'caption';
        else if (/ROUND|RADIO|ELECTRONIC|PHONE/.test(modifier)) balloonShape = 'speech-rounded';
        else balloonShape = 'speech-oval';
      }
      out.push({ id: uid('scr'), type, speaker, modifier, balloonShape, text, raw, placed: false });
    }
    this.scriptLines = out;
    return out;
  }

  /** M42: Live Preflight Engine */
  preflight(forPress = false) {
    const issues = [];
    if (this.saddleStitch && this.pages.length % 4 !== 0) {
      issues.push({
        rule: 'saddle-stitch-pages',
        frame: null,
        page: this.pages[0].name,
        message: `Saddle-stitched book has ${this.pages.length} pages (must be a multiple of 4).`
      });
    }

    const checkedStories = new Set();
    for (const f of this.frames) {
      const page = this.getPageById(f.pageId);
      const pageName = page ? page.name : '1';
      const layer = this.layers.find(l => l.id === f.layerId);
      if (layer && !layer.printable) continue;

      // Overset & missing fonts
      if (f.kind === 'TextFrame' && f.storyId && !checkedStories.has(f.storyId)) {
        checkedStories.add(f.storyId);
        const lay = this.layoutStory(f.storyId);
        if (lay.overset && lay.overset.length > 0) {
          issues.push({
            rule: 'overset-text',
            frame: f.id,
            page: pageName,
            message: `Overset text in frame ${f.id} (${lay.overset.length} hidden characters).`
          });
        }
        for (const mf of lay.missingFonts) {
          issues.push({
            rule: 'missing-font',
            frame: f.id,
            page: pageName,
            message: `Missing font "${mf}" in frame ${f.id}.`
          });
        }
      }

      // Missing picture link
      if (f.missingLinkUri && !f.imageAssetId) {
        issues.push({
          rule: 'missing-link',
          frame: f.id,
          page: pageName,
          message: `Missing linked picture "${f.missingLinkUri}" in frame ${f.id}.`
        });
      }

      // Image effective PPI & RGB in press
      if (f.imageAssetId && this.assets[f.imageAssetId]) {
        const img = this.assets[f.imageAssetId];
        const [px, py] = this.effectivePpi(f.id);
        const minPpi = Math.min(px, py);
        const reqPpi = img.colour === '1bit' ? 600 : 300;
        if (minPpi > 0 && minPpi < reqPpi) {
          issues.push({
            rule: 'low-resolution',
            frame: f.id,
            page: pageName,
            message: `Low resolution (${px}×${py} ppi, below ${reqPpi} ppi for ${img.colour}) on ${img.fileName}.`
          });
        }
        if (forPress && img.colour === 'rgb') {
          issues.push({
            rule: 'rgb-in-press',
            frame: f.id,
            page: pageName,
            message: `RGB image "${img.fileName}" in frame ${f.id} (Press requires CMYK/Gray/1-bit).`
          });
        }
      }

      // RGB swatches in press job
      const fillSw = this.getSwatch(f.fill);
      const strokeSw = this.getSwatch(f.stroke);
      if (forPress && fillSw && fillSw.space === 'RGB') {
        issues.push({ rule: 'rgb-in-press', frame: f.id, page: pageName, message: `RGB fill swatch "${fillSw.name}" on frame ${f.id}.` });
      }
      if (forPress && strokeSw && strokeSw.space === 'RGB') {
        issues.push({ rule: 'rgb-in-press', frame: f.id, page: pageName, message: `RGB stroke swatch "${strokeSw.name}" on frame ${f.id}.` });
      }
      if (forPress && f.kind === 'TextFrame' && f.storyId && this.stories[f.storyId]) {
        const stStyle = this.resolveStoryStyle(this.stories[f.storyId]);
        const tSw = this.getSwatch(stStyle.fill);
        if (tSw && tSw.space === 'RGB') {
          issues.push({ rule: 'rgb-in-press', frame: f.id, page: pageName, message: `RGB text swatch "${tSw.name}" on frame ${f.id}.` });
        }
      }

      // Live transparency in press job
      if (forPress && (f.opacity < 1 || (f.blendMode && f.blendMode !== 'Normal'))) {
        issues.push({
          rule: 'live-transparency',
          frame: f.id,
          page: pageName,
          message: `Live transparency (opacity ${Math.round(f.opacity * 100)}%, blend ${f.blendMode}) on frame ${f.id}.`
        });
      }

      // Hairlines < 0.25 pt
      if (strokeSw && strokeSw.space !== 'None' && f.strokeWeight > 0 && f.strokeWeight < 0.25) {
        issues.push({
          rule: 'hairline',
          frame: f.id,
          page: pageName,
          message: `Hairline stroke (${f.strokeWeight} pt < 0.25 pt) on frame ${f.id}.`
        });
      }

      // Text outside safe area
      if (f.kind === 'TextFrame' && page) {
        const safeL = this.margins.outside - 0.5;
        const safeT = this.margins.top - 0.5;
        const safeR = page.w - this.margins.inside + 0.5;
        const safeB = page.h - this.margins.bottom + 0.5;
        if (f.x < safeL || f.y < safeT || f.x + f.w > safeR || f.y + f.h > safeB) {
          issues.push({
            rule: 'outside-safe-area',
            frame: f.id,
            page: pageName,
            message: `Text frame ${f.id} extends outside the safe margin area.`
          });
        }
      }

      // Artwork reaching trim but not bleed
      if (f.kind !== 'TextFrame' && page && this.bleed > 0) {
        const tol = 1.5;
        const nearL = f.x <= tol && f.x > -this.bleed + tol;
        const nearT = f.y <= tol && f.y > -this.bleed + tol;
        const nearR = (f.x + f.w) >= page.w - tol && (f.x + f.w) < page.w + this.bleed - tol;
        const nearB = (f.y + f.h) >= page.h - tol && (f.y + f.h) < page.h + this.bleed - tol;
        if (nearL || nearT || nearR || nearB) {
          issues.push({
            rule: 'insufficient-bleed',
            frame: f.id,
            page: pageName,
            message: `Artwork in frame ${f.id} reaches trim edge without extending full bleed.`
          });
        }
      }
    }
    // P8: the status bar and panel read a severity that was never set, so the bar always said "No errors"
    const HARD = new Set(['overset-text', 'missing-font', 'missing-link', 'rgb-in-press', 'live-transparency', 'saddle-stitch-pages']);
    for (const it of issues) it.severity = HARD.has(it.rule) ? 'error' : 'warning';
    return issues;
  }

  /** §3 dump() matching idml_oracle.py and .expected.json verbatim */
  dump() {
    const pages = this.pages.map(p => ({
      name: String(p.name),
      w: round4(p.w / PT_PER_IN),
      h: round4(p.h / PT_PER_IN)
    }));
    const frames = this.frames.map(f => {
      const page = this.getPageById(f.pageId);
      return {
        id: f.id,
        kind: f.kind,
        page: page ? String(page.name) : '1',
        x: round4(f.x / PT_PER_IN),
        y: round4(f.y / PT_PER_IN),
        w: round4(f.w / PT_PER_IN),
        h: round4(f.h / PT_PER_IN),
        story: f.storyId || null,
        image: Boolean(f.imageAssetId || f.missingLinkUri || f.hasIdmlImage)
      };
    });
    const stories = {};
    for (const [sid, st] of Object.entries(this.stories)) {
      stories[sid] = st.text || '';
    }
    return { pages, frames, stories };
  }

  /** Serialize document metadata (deterministic JSON for .tord M1) */
  toJSONObject() {
    const assetMeta = {};
    for (const [aid, a] of Object.entries(this.assets)) {
      assetMeta[aid] = {
        fileName: a.fileName,
        format: a.format,
        pixelsW: a.pixelsW,
        pixelsH: a.pixelsH,
        colour: a.colour,
        archivePath: `assets/${aid}_${a.fileName.replace(/[^A-Za-z0-9._-]/g, '_')}`
      };
    }
    const fontMeta = {};
    for (const [fk, f] of Object.entries(this.embeddedFonts)) {
      fontMeta[fk] = {
        fileName: f.fileName,
        archivePath: `fonts/${f.fileName.replace(/[^A-Za-z0-9._-]/g, '_')}`
      };
    }
    return {
      schemaVersion: this.schemaVersion,
      appVersion: TOR_VERSION,
      title: this.title,
      unit: this.unit,
      facingPages: this.facingPages,
      startPageNumber: this.startPageNumber,
      saddleStitch: this.saddleStitch,
      spineWidth: this.spineWidth,
      bleed: this.bleed,
      slug: this.slug,
      margins: this.margins,
      columns: this.columns,
      columnGutter: this.columnGutter,
      baselineGrid: this.baselineGrid,
      documentGrid: this.documentGrid,
      guides: this.guides,
      layers: this.layers,
      activeLayerId: this.activeLayerId,
      swatches: this.swatches,
      paragraphStyles: this.paragraphStyles,
      characterStyles: this.characterStyles,
      parents: this.parents,
      pages: this.pages,
      frames: this.frames,
      groups: this.groups,
      stories: this.stories,
      assets: assetMeta,
      embeddedFonts: fontMeta,
      scriptLines: this.scriptLines
    };
  }

  async saveNative() {
    const jsonObj = this.toJSONObject();
    const jsonStr = canonicalJSON(jsonObj);
    const entries = [
      { name: 'document.json', data: jsonStr, compress: true }
    ];
    for (const [aid, meta] of Object.entries(jsonObj.assets).sort((a, b) => a[0].localeCompare(b[0]))) {
      const a = this.assets[aid];
      if (a && a.bytes) entries.push({ name: meta.archivePath, data: a.bytes, compress: false });
    }
    for (const [fk, meta] of Object.entries(jsonObj.embeddedFonts).sort((a, b) => a[0].localeCompare(b[0]))) {
      const f = this.embeddedFonts[fk];
      if (f && f.bytes) entries.push({ name: meta.archivePath, data: f.bytes, compress: false });
    }
    return await ZipEngine.write(entries);
  }

  static async openNative(arrayBuffer, fileName = 'document.tord') {
    const files = await ZipEngine.read(arrayBuffer, fileName);
    if (!files.has('document.json')) {
      throw new Error(`${fileName}: not a valid .tord document (missing document.json inside ZIP).`);
    }
    let data;
    try {
      data = JSON.parse(textDecoder.decode(files.get('document.json')));
    } catch (e) {
      throw new Error(`${fileName}: corrupt document.json (${e.message}).`);
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.pages)) {
      throw new Error(`${fileName}: document.json is missing required pages array.`);
    }
    const doc = new TorDocument({ pages: 1 });
    Object.assign(doc, {
      schemaVersion: data.schemaVersion || 1,
      appVersion: data.appVersion || TOR_VERSION,
      title: data.title || 'Untitled Document',
      unit: data.unit || 'in',
      facingPages: !!data.facingPages,
      startPageNumber: data.startPageNumber || 1,
      saddleStitch: !!data.saddleStitch,
      spineWidth: data.spineWidth || 0,
      bleed: data.bleed != null ? data.bleed : 9,
      slug: data.slug || 0,
      margins: data.margins || { top: 18, bottom: 18, inside: 18, outside: 18 },
      columns: data.columns || 1,
      columnGutter: data.columnGutter || 12,
      baselineGrid: data.baselineGrid || { visible: false, start: 36, increment: 12 },
      documentGrid: data.documentGrid || { visible: false, step: 36, subdivisions: 4 },
      guides: data.guides || [],
      layers: data.layers || doc.layers,
      activeLayerId: data.activeLayerId || (data.layers && data.layers[0] ? data.layers[0].id : 'layer-lettering'),
      swatches: data.swatches || ColorEngine.defaultSwatches(),
      paragraphStyles: data.paragraphStyles || doc.paragraphStyles,
      characterStyles: data.characterStyles || doc.characterStyles,
      parents: data.parents || doc.parents,
      pages: data.pages,
      frames: data.frames || [],
      groups: data.groups || [],
      stories: data.stories || {},
      scriptLines: data.scriptLines || [],
      assets: {},
      embeddedFonts: {}
    });

    // Reload original fonts
    for (const [fk, meta] of Object.entries(data.embeddedFonts || {})) {
      const fb = files.get(meta.archivePath);
      if (fb) {
        await FontRegistry.registerBuffer(fb.buffer.slice(fb.byteOffset, fb.byteOffset + fb.byteLength), meta.fileName, false);
        doc.embeddedFonts[fk] = { fileName: meta.fileName, bytes: fb };
      }
    }
    // Reload original picture bytes
    for (const [aid, meta] of Object.entries(data.assets || {})) {
      const ab = files.get(meta.archivePath);
      if (!ab) throw new Error(`${fileName}: missing embedded asset "${meta.archivePath}".`);
      const decoded = await ImageEngine.decode(ab.buffer.slice(ab.byteOffset, ab.byteOffset + ab.byteLength), meta.fileName);
      doc.assets[aid] = decoded;
    }
    doc.dirty = false;
    return doc;
  }

  /** Create lightweight JSON snapshot for Undo/Redo (assets & fonts stay in memory map). */
  takeSnapshot() {
    return JSON.stringify({
      title: this.title,
      facingPages: this.facingPages,
      startPageNumber: this.startPageNumber,
      saddleStitch: this.saddleStitch,
      bleed: this.bleed,
      slug: this.slug,
      margins: this.margins,
      guides: this.guides,
      layers: this.layers,
      activeLayerId: this.activeLayerId,
      swatches: this.swatches,
      paragraphStyles: this.paragraphStyles,
      characterStyles: this.characterStyles,
      parents: this.parents,
      pages: this.pages,
      frames: this.frames,
      groups: this.groups,
      stories: this.stories,
      scriptLines: this.scriptLines
    });
  }

  restoreSnapshot(snapStr) {
    const s = JSON.parse(snapStr);
    Object.assign(this, s);
    this.invalidateLayout();
    this.dirty = true;
  }
}

// ----------------------------------------------------------------------------
// Undo / Redo Manager (250+ steps, coalesced per drag)
// ----------------------------------------------------------------------------
class UndoManager {
  constructor(maxSteps = 250) {
    this.maxSteps = maxSteps;
    this.past = [];
    this.future = [];
  }
  reset(initialSnap) {
    this.past = [initialSnap];
    this.future = [];
  }
  push(snap) {
    if (this.past.length > 0 && this.past[this.past.length - 1] === snap) return;
    this.past.push(snap);
    if (this.past.length > this.maxSteps + 1) this.past.shift();
    this.future = [];
  }
  replaceTop(snap) {
    if (this.past.length > 0) this.past[this.past.length - 1] = snap;
    else this.past.push(snap);
    this.future = [];
  }
  canUndo() { return this.past.length > 1; }
  canRedo() { return this.future.length > 0; }
  undo() {
    if (!this.canUndo()) return null;
    const cur = this.past.pop();
    this.future.push(cur);
    return this.past[this.past.length - 1];
  }
  redo() {
    if (!this.canRedo()) return null;
    const next = this.future.pop();
    this.past.push(next);
    return next;
  }
}

// ----------------------------------------------------------------------------
// IndexedDB Autosave Store (M2: saves within 5s, crash recovery with images)
// ----------------------------------------------------------------------------
const AutosaveStore = {
  DB_NAME: 'TorDesignsAutosaveDB',
  STORE_NAME: 'snapshots',
  KEY: 'latest',
  available: true,
  lastError: null,

  _open() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is unavailable in this browser context.'));
        return;
      }
      const req = indexedDB.open(AutosaveStore.DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(AutosaveStore.STORE_NAME)) {
          db.createObjectStore(AutosaveStore.STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
    });
  },

  async save(doc) {
    try {
      const bytes = await doc.saveNative();
      const db = await AutosaveStore._open();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(AutosaveStore.STORE_NAME, 'readwrite');
        tx.objectStore(AutosaveStore.STORE_NAME).put({
          title: doc.title,
          savedAt: Date.now(),
          version: TOR_VERSION,
          bytes
        }, AutosaveStore.KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed (storage may be full).'));
      });
      db.close();
      AutosaveStore.available = true;
      AutosaveStore.lastError = null;
      return true;
    } catch (e) {
      AutosaveStore.available = false;
      AutosaveStore.lastError = e.message || String(e);
      return false;
    }
  },

  async load() {
    try {
      const db = await AutosaveStore._open();
      const rec = await new Promise((resolve, reject) => {
        const tx = db.transaction(AutosaveStore.STORE_NAME, 'readonly');
        const req = tx.objectStore(AutosaveStore.STORE_NAME).get(AutosaveStore.KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return rec;
    } catch (e) {
      AutosaveStore.available = false;
      AutosaveStore.lastError = e.message || String(e);
      return null;
    }
  },

  async clear() {
    try {
      const db = await AutosaveStore._open();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(AutosaveStore.STORE_NAME, 'readwrite');
        tx.objectStore(AutosaveStore.STORE_NAME).delete(AutosaveStore.KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch (_) {}
  }
};

// ----------------------------------------------------------------------------
// Original 8-Page Sample Comic (M47: panels, balloons, flowing text, parent page, 0 preflight errors)
// ----------------------------------------------------------------------------
function createSampleComic() {
  const doc = new TorDocument({
    title: 'Signal in the Pines — Issue #1',
    w: 6.625, h: 10.25, pages: 8, facing: true, bleed: 0.125,
    margins: { top: 0.35, bottom: 0.45, inside: 0.35, outside: 0.35 },
    saddleStitch: true
  });

  // Parent page footer with automatic page number (^#)
  doc.parents[0].items.push({
    id: 'parent-folio',
    kind: 'TextFrame',
    x: 36, y: 10.25 * 72 - 28, w: 6.625 * 72 - 72, h: 16,
    text: 'SIGNAL IN THE PINES  •  PAGE ^#',
    style: { family: 'Work Sans', style: 'Regular', size: 8, leading: 10, align: 'center', fill: 'Forest Green' }
  });

  // Page 1: Cover (full-bleed artwork rect + title + subtitle)
  doc.addFramePt({
    pageIndex: 1, x: -9, y: -9, w: 6.625 * 72 + 18, h: 10.25 * 72 + 18,
    kind: 'rect', layerId: 'layer-art', fill: 'Forest Green', stroke: '[None]'
  });
  doc.addFramePt({
    pageIndex: 1, x: 42, y: 54, w: 6.625 * 72 - 84, h: 96,
    kind: 'text', layerId: 'layer-lettering', text: 'SIGNAL IN THE PINES',
    textStyle: { family: 'Work Sans', style: 'Bold', size: 34, leading: 38, align: 'center', fill: '[Paper]', hyphenate: false }
  });
  doc.addFramePt({
    pageIndex: 1, x: 72, y: 158, w: 6.625 * 72 - 144, h: 42,
    kind: 'text', layerId: 'layer-lettering', text: 'ISSUE ONE  •  THE NIGHT TOWER',
    textStyle: { family: 'Comic Neue', style: 'Bold', size: 13, leading: 16, align: 'center', fill: 'Accent Pink', hyphenate: false }
  });
  doc.addFramePt({
    pageIndex: 1, x: 72, y: 240, w: 6.625 * 72 - 144, h: 360,
    kind: 'rect', layerId: 'layer-panels', fill: 'Panel Slate', stroke: '[Paper]', strokeWeight: 2
  });
  doc.addFramePt({
    pageIndex: 1, x: 110, y: 380, w: 256, h: 72,
    kind: 'balloon', balloonShape: 'caption', layerId: 'layer-lettering',
    fill: 'Warm Caption', stroke: '[Black]', strokeWeight: 1.5,
    text: 'AN EIGHT-PAGE COMIC LAYOUT SAMPLE BUILT IN TOR DESIGNS.'
  });

  // Pages 2–6: Panel grids + live speech/thought/burst/whisper/caption balloons
  const pageScripts = [
    { rows: 2, cols: 2, b1: 'THE RADIO TOWER HAS BEEN SILENT SINCE AUTUMN.', b2: 'LISTEN! SOMETHING JUST CLICKED ON CHANNEL FOUR!', s1: 'caption', s2: 'speech-oval' },
    { rows: 3, cols: 2, b1: 'WHO IS OUT THERE AT THIS HOUR?', b2: 'KRZZZT—KRAKOOM!', s1: 'thought', s2: 'burst' },
    { rows: 2, cols: 2, b1: 'Keep your voice down... the ridge carries every sound.', b2: 'LOOK AT THE LIGHTS ABOVE THE TIMBERLINE.', s1: 'whisper', s2: 'speech-rounded' },
    { rows: 3, cols: 1, b1: 'THREE PULSES GREEN, THEN ONE PULSE PINK.', b2: 'THAT IS NOT WEATHER TELEMETRY.', s1: 'speech-oval', s2: 'speech-oval' },
    { rows: 2, cols: 2, b1: 'WE REACH THE GATE BEFORE DAWN.', b2: 'TO BE CONTINUED IN ISSUE TWO!', s1: 'caption', s2: 'burst' }
  ];
  pageScripts.forEach((ps, idx) => {
    const pg = doc.pages[idx + 1];
    doc.createPanelGrid(pg.id, ps.rows, ps.cols, 0.14);
    doc.addFramePt({
      pageId: pg.id, x: 48, y: 52, w: 185, h: 64,
      kind: 'balloon', balloonShape: ps.s1, layerId: 'layer-lettering',
      fill: ps.s1 === 'caption' ? 'Warm Caption' : '[Paper]', stroke: '[Black]', strokeWeight: 1.5,
      text: ps.b1
    });
    doc.addFramePt({
      pageId: pg.id, x: 240, y: 290, w: 180, h: 66,
      kind: 'balloon', balloonShape: ps.s2, layerId: 'layer-lettering',
      fill: ps.s2 === 'burst' ? 'Comic Yellow' : '[Paper]', stroke: '[Black]', strokeWeight: 1.5,
      text: ps.b2
    });
  });

  // Page 7: Flowing multi-frame prose / creator notes page (two linked text frames!)
  const p7 = doc.pages[6];
  doc.addFramePt({
    pageId: p7.id, x: 36, y: 40, w: 405, h: 36,
    kind: 'text', layerId: 'layer-lettering', text: 'Creator Notes & Production Essay',
    textStyle: { family: 'Work Sans', style: 'Bold', size: 18, leading: 22, align: 'left', fill: 'Forest Green', hyphenate: false }
  });
  const f7a = doc.addFramePt({
    pageId: p7.id, x: 36, y: 88, w: 194, h: 560,
    kind: 'text', layerId: 'layer-lettering',
    textStyle: { family: 'EB Garamond', style: 'Regular', size: 11, leading: 14.5, align: 'justify-left', composer: 'paragraph', hyphenate: true, fill: '[Black]' }
  });
  const f7b = doc.addFramePt({
    pageId: p7.id, x: 246, y: 88, w: 194, h: 560,
    kind: 'text', layerId: 'layer-lettering'
  });
  doc.linkFrames(f7a.id, f7b.id);
  doc.setFrameText(f7a.id,
    'Every page of a comic book balances rhythm, clarity, and physical print constraints. Trim lines define the finished cut edge, while full-bleed artwork extends an eighth of an inch past trim so minor guillotine variance never leaves a white sliver.\n\n' +
    'Inside the safe margin, lettering breathes comfortably. Dialogue balloons sit naturally in the upper thirds of panels so the reader’s eye moves from left to right and top to bottom without crossing over the artwork’s focal silhouettes.\n\n' +
    'This essay demonstrates linked text frames flowing continuously from the left column into the right column with Knuth-Plass paragraph composition and US English hyphenation. Editing any sentence reflows the entire chain automatically without losing or repeating a single character.'
  );

  // Page 8: Back Cover
  doc.addFramePt({
    pageIndex: 8, x: -9, y: -9, w: 6.625 * 72 + 18, h: 10.25 * 72 + 18,
    kind: 'rect', layerId: 'layer-art', fill: 'Forest Green', stroke: '[None]'
  });
  doc.addFramePt({
    pageIndex: 8, x: 72, y: 310, w: 6.625 * 72 - 144, h: 80,
    kind: 'text', layerId: 'layer-lettering', text: 'TOR DESIGNS PRESS\nUS COMIC EDITION • 6.625 × 10.25 IN',
    textStyle: { family: 'Work Sans', style: 'Bold', size: 13, leading: 18, align: 'center', fill: '[Paper]', hyphenate: false }
  });

  doc.dirty = false;
  return doc;
}


// ----------------------------------------------------------------------------
// M7: Saved Custom Document Presets (localStorage)
// ----------------------------------------------------------------------------
const TorPresets = {
  KEY: 'tor_designs_custom_presets_v1',
  list() {
    try {
      const raw = localStorage.getItem(TorPresets.KEY);
      const custom = raw ? JSON.parse(raw) : [];
      return [...PAGE_PRESETS, ...custom];
    } catch (_) {
      return PAGE_PRESETS.slice();
    }
  },
  saveCustom(preset) {
    try {
      const raw = localStorage.getItem(TorPresets.KEY);
      const custom = raw ? JSON.parse(raw) : [];
      const item = { ...preset, id: preset.id || uid('preset'), custom: true };
      const idx = custom.findIndex(p => p.name === item.name);
      if (idx >= 0) custom[idx] = item;
      else custom.push(item);
      localStorage.setItem(TorPresets.KEY, JSON.stringify(custom));
      return item;
    } catch (_) {
      return preset;
    }
  },
  deleteCustom(id) {
    try {
      const raw = localStorage.getItem(TorPresets.KEY);
      const custom = (raw ? JSON.parse(raw) : []).filter(p => p.id !== id);
      localStorage.setItem(TorPresets.KEY, JSON.stringify(custom));
    } catch (_) {}
  }
};
