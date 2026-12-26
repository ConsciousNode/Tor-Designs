// ============================================================================
// STAGE 5: IDML IMPORTER & EXPORTER (GENERAL-PURPOSE, SCRIBUS & ORACLE SAFE)
// ============================================================================
'use strict';

const IDML_FRAME_KINDS = new Set(['TextFrame', 'Rectangle', 'Oval', 'Polygon', 'GraphicLine']);
const IDML_KNOWN_ELEMENTS = new Set([
  'Document', 'Layer', 'Spread', 'MasterSpread', 'Page', 'Group', 'Guide',
  'TextFrame', 'Rectangle', 'Oval', 'Polygon', 'GraphicLine', 'Image', 'Link',
  'Properties', 'PathGeometry', 'GeometryPathType', 'PathPointArray', 'PathPointType',
  'Story', 'ParagraphStyleRange', 'CharacterStyleRange', 'Content', 'Br', 'XMLElement',
  'AppliedFont', 'Leading', 'Color', 'Swatch', 'Gradient', 'GradientStop',
  'ParagraphStyle', 'CharacterStyle', 'RootParagraphStyleGroup', 'RootCharacterStyleGroup',
  'DocumentPreference', 'MarginPreference', 'TextFramePreference', 'TextWrapPreference',
  'ContourOption', 'Table', 'Row', 'Column', 'Cell', 'TransparencySetting', 'BlendingSetting',
  'FillColor', 'StrokeColor', 'BasedOn', 'FontFamily', 'Font', 'XMLTag', 'BackingStory',
  'SpreadPreference', 'PageColor', 'Label', 'KeyValuePair', 'MetadataPacketPreference',
  'FrameFittingOption', 'ObjectExportOption', 'AnchoredObjectSetting', 'BaselineFrameGridOption',
  'InCopyExportOption', 'StoryPreference', 'Graphic', 'Styles', 'Fonts', 'Preferences', 'Tags',
  'NumberingList', 'ColorGroup', 'ColorGroupSwatch', 'ObjectStyle', 'RootObjectStyleGroup',
  'CellStyle', 'RootCellStyleGroup', 'TableStyle', 'RootTableStyleGroup', 'StrokeStyle',
  'DashedStrokeStyle', 'DottedStrokeStyle', 'StripedStrokeStyle', 'MixedInk', 'Tint',
  'FlattenerSpreadOverrides', 'GridDataInformation', 'TextDefault', 'StoryTitle', 'TabList',
  'ListItem', 'InsetSpacing', 'TextWrapOffset', 'PathPoint', 'SameAs', 'NextStyle'
]);

const IDMLEngine = {
  _localName(el) {
    if (!el || !el.tagName) return '';
    const t = el.tagName;
    const i = t.indexOf(':');
    return i >= 0 ? t.slice(i + 1) : t;
  },

  _directChildren(el, localTag = null) {
    const out = [];
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) {
      if (!localTag || IDMLEngine._localName(c) === localTag) out.push(c);
    }
    return out;
  },

  _parseXml(bytes, name) {
    const str = textDecoder.decode(bytes);
    const parser = new DOMParser();
    const xml = parser.parseFromString(str, 'application/xml');
    if (xml.querySelector('parsererror')) {
      throw new Error(`Invalid XML in IDML part "${name}".`);
    }
    return xml;
  },

  _readStyleAttrs(el, swatchIdToName) {
    const out = {};
    const numAttr = (attrName, targetKey) => {
      const v = el.getAttribute(attrName);
      if (v != null && v !== '') {
        const n = parseFloat(v);
        if (isFinite(n)) out[targetKey] = n;
      }
    };
    numAttr('PointSize', 'size');
    numAttr('Tracking', 'tracking');
    numAttr('HorizontalScale', 'hScale');
    numAttr('VerticalScale', 'vScale');
    numAttr('BaselineShift', 'baselineShift');
    numAttr('FirstLineIndent', 'firstLineIndent');
    numAttr('LeftIndent', 'leftIndent');
    numAttr('RightIndent', 'rightIndent');
    numAttr('SpaceBefore', 'spaceBefore');
    numAttr('SpaceAfter', 'spaceAfter');
    numAttr('KeepWithNext', 'keepWithNext');

    const klt = el.getAttribute('KeepLinesTogether');
    if (klt === 'true' || klt === 'false') out.keepLinesTogether = (klt === 'true');
    const hyp = el.getAttribute('Hyphenation');
    if (hyp === 'true' || hyp === 'false') out.hyphenate = (hyp === 'true');

    const just = el.getAttribute('Justification');
    if (just) {
      out.align = IDMLEngine._mapJustification(just);
      out.idmlJustification = just;
    }
    const fs = el.getAttribute('FontStyle');
    if (fs) out.style = fs;
    const fc = el.getAttribute('FillColor');
    if (fc && swatchIdToName && swatchIdToName.has(fc)) out.fill = swatchIdToName.get(fc);
    const props = IDMLEngine._directChildren(el, 'Properties')[0];
    if (props) {
      const af = IDMLEngine._directChildren(props, 'AppliedFont')[0];
      if (af && af.textContent) out.family = af.textContent.trim();
      const ld = IDMLEngine._directChildren(props, 'Leading')[0];
      if (ld) {
        const lType = ld.getAttribute('type');
        const lVal = parseFloat(ld.textContent);
        if (lType === 'enumeration' && /auto/i.test(ld.textContent || '')) out.leading = 'auto';
        else if (isFinite(lVal)) out.leading = lVal;
      }
      const bo = IDMLEngine._directChildren(props, 'BasedOn')[0];
      if (bo && bo.textContent) out.basedOn = bo.textContent.trim().replace(/^(ParagraphStyle|CharacterStyle)\//, '');
    }
    return out;
  },

  _serializeStyleAttrs(styleObj, swatchRefFn, includePara = true) {
    const attrs = [];
    if (!styleObj) return attrs;
    if (styleObj.size != null && isFinite(styleObj.size)) attrs.push(`PointSize="${Number(styleObj.size)}"`);
    if (styleObj.style) attrs.push(`FontStyle="${xmlEscape(styleObj.style)}"`);
    if (styleObj.tracking != null && isFinite(styleObj.tracking)) attrs.push(`Tracking="${Number(styleObj.tracking)}"`);
    if (styleObj.hScale != null && isFinite(styleObj.hScale)) attrs.push(`HorizontalScale="${Number(styleObj.hScale)}"`);
    if (styleObj.vScale != null && isFinite(styleObj.vScale)) attrs.push(`VerticalScale="${Number(styleObj.vScale)}"`);
    if (styleObj.baselineShift != null && isFinite(styleObj.baselineShift) && styleObj.baselineShift !== 0) {
      attrs.push(`BaselineShift="${Number(styleObj.baselineShift)}"`);
    }
    if (styleObj.fill && swatchRefFn) attrs.push(`FillColor="${swatchRefFn(styleObj.fill)}"`);
    if (includePara) {
      if (styleObj.firstLineIndent != null && isFinite(styleObj.firstLineIndent)) attrs.push(`FirstLineIndent="${Number(styleObj.firstLineIndent)}"`);
      if (styleObj.leftIndent != null && isFinite(styleObj.leftIndent)) attrs.push(`LeftIndent="${Number(styleObj.leftIndent)}"`);
      if (styleObj.rightIndent != null && isFinite(styleObj.rightIndent)) attrs.push(`RightIndent="${Number(styleObj.rightIndent)}"`);
      if (styleObj.spaceBefore != null && isFinite(styleObj.spaceBefore)) attrs.push(`SpaceBefore="${Number(styleObj.spaceBefore)}"`);
      if (styleObj.spaceAfter != null && isFinite(styleObj.spaceAfter)) attrs.push(`SpaceAfter="${Number(styleObj.spaceAfter)}"`);
      if (styleObj.idmlJustification || styleObj.align) {
        const jVal = styleObj.idmlJustification || IDMLEngine._toIdmlJustification(styleObj.align);
        attrs.push(`Justification="${xmlEscape(jVal)}"`);
      }
      if (styleObj.keepWithNext != null && isFinite(styleObj.keepWithNext)) attrs.push(`KeepWithNext="${Number(styleObj.keepWithNext)}"`);
      if (styleObj.keepLinesTogether != null) attrs.push(`KeepLinesTogether="${styleObj.keepLinesTogether ? 'true' : 'false'}"`);
      if (styleObj.hyphenate != null) attrs.push(`Hyphenation="${styleObj.hyphenate ? 'true' : 'false'}"`);
    }
    return attrs;
  },

  async open(arrayBuffer, fileName = 'document.idml') {
    if (!arrayBuffer || arrayBuffer.byteLength < 16) {
      throw new Error(`${fileName}: file is empty or too small to be a valid IDML file.`);
    }
    const u8 = new Uint8Array(arrayBuffer);
    // M37: Detect Adobe InDesign closed .indd magic header
    const inddMagic = [0x06, 0x06, 0xED, 0xF5, 0xD8, 0x1D, 0x46, 0xE5];
    const isIndd = inddMagic.every((b, i) => u8[i] === b) || String(fileName).toLowerCase().endsWith('.indd');
    if (isIndd) {
      throw new Error(`${fileName}: InDesign's closed .indd format cannot be opened directly. In InDesign, choose File → Export → InDesign Markup (IDML) (or File → Save As → IDML), then open the .idml file here.`);
    }

    const files = await ZipEngine.read(arrayBuffer, fileName);
    if (!files.has('designmap.xml')) {
      throw new Error(`${fileName}: not a valid IDML package (missing designmap.xml).`);
    }

    const warningCounts = new Map();
    const recordWarning = (element, note) => {
      const k = `${element}|${note}`;
      const cur = warningCounts.get(k);
      if (cur) cur.count++;
      else warningCounts.set(k, { element, count: 1, note });
    };

    const designXml = IDMLEngine._parseXml(files.get('designmap.xml'), 'designmap.xml');
    const docEl = designXml.documentElement;
    const srcs = (localTag) => {
      const list = [];
      for (const c of IDMLEngine._directChildren(docEl)) {
        if (IDMLEngine._localName(c) === localTag && c.getAttribute('src')) {
          list.push(c.getAttribute('src'));
        }
      }
      return list;
    };

    const doc = new TorDocument({ title: fileName.replace(/\.idml$/i, ''), pages: 1 });
    doc.pages = [];
    doc.frames = [];
    doc.groups = [];
    doc.stories = {};
    doc.guides = [];

    // Layers from designmap.xml
    const idmlLayers = IDMLEngine._directChildren(docEl, 'Layer');
    if (idmlLayers.length > 0) {
      doc.layers = idmlLayers.map((l, idx) => ({
        id: l.getAttribute('Self') || `layer-${idx}`,
        name: l.getAttribute('Name') || `Layer ${idx + 1}`,
        color: '#2ecc71',
        visible: l.getAttribute('Visible') !== 'false',
        locked: l.getAttribute('Locked') === 'true',
        printable: l.getAttribute('Printable') !== 'false'
      }));
      doc.activeLayerId = doc.layers[0].id;
    }

    // Resources/Graphic.xml (Swatches & Gradients)
    const swatchIdToName = new Map();
    for (const gSrc of srcs('Graphic')) {
      if (!files.has(gSrc)) continue;
      const gXml = IDMLEngine._parseXml(files.get(gSrc), gSrc);
      for (const col of gXml.getElementsByTagName('Color')) {
        const self = col.getAttribute('Self') || '';
        let name = col.getAttribute('Name') || self.replace(/^Color\//, '');
        const spaceRaw = col.getAttribute('Space') || 'CMYK';
        const model = col.getAttribute('Model') || 'Process';
        const vals = (col.getAttribute('ColorValue') || '0 0 0 100').trim().split(/\s+/).map(Number);
        const space = model === 'Spot' ? 'Spot' : (spaceRaw === 'RGB' ? 'RGB' : (spaceRaw === 'Gray' ? 'Gray' : 'CMYK'));
        // P2: InDesign writes unnamed colours as Name="$ID/"; name each by its values so they never merge
        if (/^\$ID\/?$/.test(name) || name === '') {
          name = (space === 'RGB' ? ['R', 'G', 'B'] : ['C', 'M', 'Y', 'K']).slice(0, vals.length)
            .map((c, i) => `${c}=${+Number(vals[i]).toFixed(2)}`).join(' ');
        }
        const clash = doc.getSwatch(name);
        if (clash && !/^(Paper|Black|Registration)$/.test(name) && (clash.space !== space || (clash.values || []).join() !== vals.join())) {
          name = `${name} (${self.replace(/^Color\//, '')})`;
        }
        swatchIdToName.set(self, name);
        if (!doc.getSwatch(name)) {
          doc.addSwatch({ name, space, values: vals });
        }
      }
      for (const sw of gXml.getElementsByTagName('Swatch')) {
        const self = sw.getAttribute('Self') || '';
        const name = sw.getAttribute('Name') || self.replace(/^Swatch\//, '');
        swatchIdToName.set(self, name);
      }
    }
    swatchIdToName.set('Swatch/None', '[None]');
    swatchIdToName.set('Color/Paper', '[Paper]');
    swatchIdToName.set('Color/Black', '[Black]');
    swatchIdToName.set('Color/Registration', '[Registration]');

    // Resources/Preferences.xml
    for (const pSrc of srcs('Preferences')) {
      if (!files.has(pSrc)) continue;
      const pXml = IDMLEngine._parseXml(files.get(pSrc), pSrc);
      const dp = pXml.getElementsByTagName('DocumentPreference')[0];
      if (dp) {
        doc.facingPages = dp.getAttribute('FacingPages') !== 'false';
        const bleedTop = parseFloat(dp.getAttribute('DocumentBleedTopOffset'));
        if (isFinite(bleedTop)) doc.bleed = bleedTop;
      }
      const mp = pXml.getElementsByTagName('MarginPreference')[0];
      if (mp) {
        const t = parseFloat(mp.getAttribute('Top')), b = parseFloat(mp.getAttribute('Bottom'));
        const l = parseFloat(mp.getAttribute('Left')), r = parseFloat(mp.getAttribute('Right'));
        if (isFinite(t)) doc.margins.top = t;
        if (isFinite(b)) doc.margins.bottom = b;
        if (isFinite(l)) doc.margins.inside = l;
        if (isFinite(r)) doc.margins.outside = r;
        const cols = parseInt(mp.getAttribute('ColumnCount'), 10);
        if (isFinite(cols) && cols > 0) doc.columns = cols;
        const gut = parseFloat(mp.getAttribute('ColumnGutter'));
        if (isFinite(gut)) doc.columnGutter = gut;
      }
    }

    // Resources/Styles.xml (B3: preserve all paragraph & character style attributes)
    const paraStyleMap = new Map();
    const charStyleMap = new Map();
    for (const sSrc of srcs('Styles')) {
      if (!files.has(sSrc)) continue;
      const sXml = IDMLEngine._parseXml(files.get(sSrc), sSrc);
      for (const ps of sXml.getElementsByTagName('ParagraphStyle')) {
        const self = ps.getAttribute('Self') || '';
        const name = ps.getAttribute('Name') || self;
        const styleObj = { name, idmlSelf: self, basedOn: null, ...IDMLEngine._readStyleAttrs(ps, swatchIdToName) };
        paraStyleMap.set(self, styleObj);
        const existingIdx = doc.paragraphStyles.findIndex(x => x.name === name);
        if (existingIdx >= 0) doc.paragraphStyles[existingIdx] = { ...doc.paragraphStyles[existingIdx], ...styleObj };
        else doc.paragraphStyles.push(styleObj);
      }
      for (const cs of sXml.getElementsByTagName('CharacterStyle')) {
        const self = cs.getAttribute('Self') || '';
        const name = cs.getAttribute('Name') || self;
        const styleObj = { name, idmlSelf: self, basedOn: null, ...IDMLEngine._readStyleAttrs(cs, swatchIdToName) };
        charStyleMap.set(self, styleObj);
        const existingIdx = doc.characterStyles.findIndex(x => x.name === name);
        if (existingIdx >= 0) doc.characterStyles[existingIdx] = { ...doc.characterStyles[existingIdx], ...styleObj };
        else doc.characterStyles.push(styleObj);
      }
    }

    // MasterSpreads
    doc.parents = [];
    for (const mSrc of srcs('MasterSpread')) {
      if (!files.has(mSrc)) continue;
      const mXml = IDMLEngine._parseXml(files.get(mSrc), mSrc);
      const ms = mXml.getElementsByTagName('MasterSpread')[0];
      if (ms) {
        doc.parents.push({
          id: ms.getAttribute('Self') || uid('parent'),
          prefix: ms.getAttribute('NamePrefix') || 'A',
          name: ms.getAttribute('Name') || 'A-Master',
          items: []
        });
      }
    }
    if (doc.parents.length === 0) doc.parents.push({ id: 'parent-A', prefix: 'A', name: 'A-Parent', items: [] });

    // Spreads -> Pages, Guides, Groups, Frames
    for (const spSrc of srcs('Spread')) {
      if (!files.has(spSrc)) continue;
      const spXml = IDMLEngine._parseXml(files.get(spSrc), spSrc);
      const spreadEl = spXml.getElementsByTagName('Spread')[0];
      if (!spreadEl) continue;

      const spreadPages = [];
      for (const pEl of IDMLEngine._directChildren(spreadEl, 'Page')) {
        const gb = (pEl.getAttribute('GeometricBounds') || '0 0 792 612').trim().split(/\s+/).map(Number);
        const [t, l, b, r] = gb; // IDML GeometricBounds is ALWAYS top, left, bottom, right!
        const pm = Mat.parse(pEl.getAttribute('ItemTransform'));
        const [x0, y0] = Mat.apply(pm, l, t);
        const [x1, y1] = Mat.apply(pm, r, b);
        const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
        const minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
        const pageObj = {
          id: pEl.getAttribute('Self') || uid('pg'),
          name: pEl.getAttribute('Name') || String(doc.pages.length + 1),
          customName: true,
          w: maxX - minX,
          h: maxY - minY,
          parentId: pEl.getAttribute('AppliedMaster') || doc.parents[0].id,
          overriddenParentItems: []
        };
        doc.pages.push(pageObj);
        spreadPages.push({ page: pageObj, x0: minX, y0: minY, x1: maxX, y1: maxY });
      }
      if (spreadPages.length === 0) continue;

      const walk = (node, curMat, parentGroupId = null) => {
        for (const el of IDMLEngine._directChildren(node)) {
          const tag = IDMLEngine._localName(el);
          if (tag === 'Page' || tag === 'Properties' || tag === 'FlattenerSpreadOverrides') continue;
          if (tag === 'Guide') {
            const ori = el.getAttribute('Orientation') === 'Horizontal' ? 'h' : 'v';
            const loc = parseFloat(el.getAttribute('Location'));
            if (isFinite(loc)) {
              doc.guides.push({ pageId: spreadPages[0].page.id, orientation: ori, posPt: loc });
            }
            continue;
          }
          if (tag === 'Group') {
            const gMat = Mat.mul(curMat, Mat.parse(el.getAttribute('ItemTransform')));
            const gid = el.getAttribute('Self') || uid('grp');
            const grp = { id: gid, pageId: spreadPages[0].page.id, transform: Mat.parse(el.getAttribute('ItemTransform')), parentGroupId, childIds: [] };
            doc.groups.push(grp);
            walk(el, gMat, gid);
            continue;
          }
          if (IDML_FRAME_KINDS.has(tag)) {
            const itemMat = Mat.mul(curMat, Mat.parse(el.getAttribute('ItemTransform')));
            const rotDeg = Math.atan2(itemMat[1], itemMat[0]) * 180 / Math.PI;
            const scaleX = Math.hypot(itemMat[0], itemMat[1]) || 1;
            const scaleY = Math.hypot(itemMat[2], itemMat[3]) || 1;

            // Extract anchor points ONLY from this element's direct Properties/PathGeometry
            const propsEl = IDMLEngine._directChildren(el, 'Properties')[0];
            const anchors = [];
            const rawLocalAnchors = [];
            if (propsEl) {
              const pgEl = IDMLEngine._directChildren(propsEl, 'PathGeometry')[0];
              if (pgEl) {
                for (const ppt of pgEl.getElementsByTagName('PathPointType')) {
                  const anc = (ppt.getAttribute('Anchor') || '0 0').trim().split(/\s+/).map(Number);
                  const ld = (ppt.getAttribute('LeftDirection') || ppt.getAttribute('Anchor') || '0 0').trim().split(/\s+/).map(Number);
                  const rd = (ppt.getAttribute('RightDirection') || ppt.getAttribute('Anchor') || '0 0').trim().split(/\s+/).map(Number);
                  rawLocalAnchors.push({ x: anc[0] * scaleX, y: anc[1] * scaleY });
                  const [ax, ay] = Mat.apply(itemMat, anc[0], anc[1]);
                  const [lx, ly] = Mat.apply(itemMat, ld[0], ld[1]);
                  const [rx, ry] = Mat.apply(itemMat, rd[0], rd[1]);
                  anchors.push({ x: ax, y: ay, lx, ly, rx, ry });
                }
              }
            }
            if (anchors.length === 0) continue;

            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            for (const pt of anchors) {
              if (pt.x < minX) minX = pt.x;
              if (pt.x > maxX) maxX = pt.x;
              if (pt.y < minY) minY = pt.y;
              if (pt.y > maxY) maxY = pt.y;
            }
            let lMinX = Infinity, lMaxX = -Infinity, lMinY = Infinity, lMaxY = -Infinity;
            for (const pt of rawLocalAnchors) {
              if (pt.x < lMinX) lMinX = pt.x;
              if (pt.x > lMaxX) lMaxX = pt.x;
              if (pt.y < lMinY) lMinY = pt.y;
              if (pt.y > lMaxY) lMaxY = pt.y;
            }
            const localW = Math.max(1, lMaxX - lMinX);
            const localH = Math.max(1, lMaxY - lMinY);

            const cx = (minX + maxX) / 2;
            const cy = (minY + maxY) / 2;
            // Pick page containing centre, else nearest horizontal page centre (exact idml_oracle.py rule)
            let picked = spreadPages.find(sp => sp.x0 <= cx && cx <= sp.x1 && sp.y0 <= cy && cy <= sp.y1);
            if (!picked) {
              picked = spreadPages.reduce((best, sp) =>
                Math.abs((sp.x0 + sp.x1) / 2 - cx) < Math.abs((best.x0 + best.x1) / 2 - cx) ? sp : best,
                spreadPages[0]
              );
            }

            const relX = minX - picked.x0;
            const relY = minY - picked.y0;
            const w = maxX - minX;
            const h = maxY - minY;
            const normPts = anchors.map(pt => ({
              x: pt.x - minX, y: pt.y - minY,
              lx: pt.lx - minX, ly: pt.ly - minY,
              rx: pt.rx - minX, ry: pt.ry - minY
            }));

            const imgEl = IDMLEngine._directChildren(el, 'Image')[0];
            let missingLinkUri = null;
            if (imgEl) {
              const linkEl = imgEl.getElementsByTagName('Link')[0];
              missingLinkUri = linkEl ? (linkEl.getAttribute('LinkResourceURI') || 'linked-image') : 'embedded-image';
            }

            const fillAttr = el.getAttribute('FillColor');
            const strokeAttr = el.getAttribute('StrokeColor');
            const strokeW = parseFloat(el.getAttribute('StrokeWeight'));
            const prevTF = el.getAttribute('PreviousTextFrame');
            const nextTF = el.getAttribute('NextTextFrame');

            // Read TextFramePreference columns & inset if present
            const tfp = IDMLEngine._directChildren(el, 'TextFramePreference')[0];
            let columns = 1, columnGutter = 12;
            if (tfp) {
              const cc = parseInt(tfp.getAttribute('TextColumnCount'), 10);
              if (isFinite(cc) && cc > 0) columns = cc;
              const cg = parseFloat(tfp.getAttribute('TextColumnGutter'));
              if (isFinite(cg)) columnGutter = cg;
            }

            const frame = doc.addFramePt({
              id: el.getAttribute('Self') || uid('u'),
              pageId: picked.page.id,
              layerId: el.getAttribute('ItemLayer') || doc.activeLayerId,
              kind: tag,
              x: relX, y: relY, w, h,
              rotation: Math.abs(rotDeg) > 0.01 ? rotDeg : 0,
              localW: Math.abs(rotDeg) > 0.01 ? localW : null,
              localH: Math.abs(rotDeg) > 0.01 ? localH : null,
              fill: (fillAttr && swatchIdToName.get(fillAttr)) || '[None]',
              stroke: (strokeAttr && swatchIdToName.get(strokeAttr)) || '[None]',
              strokeWeight: isFinite(strokeW) ? strokeW : 0,
              storyId: el.getAttribute('ParentStory') || null,
              prevFrameId: prevTF && prevTF !== 'n' ? prevTF : null,
              nextFrameId: nextTF && nextTF !== 'n' ? nextTF : null,
              columns,
              columnGutter,
              points: normPts,
              missingLinkUri,
              groupId: parentGroupId
            });
            if (imgEl) frame.hasIdmlImage = true;
            if (parentGroupId) {
              const g = doc.groups.find(x => x.id === parentGroupId);
              if (g) g.childIds.push(frame.id);
            }
            continue;
          }

          if (!IDML_KNOWN_ELEMENTS.has(tag)) {
            recordWarning(tag, 'Element not directly supported; skipped or approximated.');
          }
        }
      };

      walk(spreadEl, Mat.id(), null);
    }

    // Stories (handles <XMLElement> wrapping at arbitrary depth, <Content>, <Br />, and B3 style/range preservation)
    for (const stSrc of srcs('Story')) {
      if (!files.has(stSrc)) continue;
      const stXml = IDMLEngine._parseXml(files.get(stSrc), stSrc);
      const stEl = stXml.getElementsByTagName('Story')[0];
      if (!stEl) continue;
      const sid = stEl.getAttribute('Self') || uid('st');
      const parts = [];
      let curOffset = 0;
      let curParaIdx = 0;
      const paraStyles = {}; // paraIdx -> { styleName, tracking, hScale, firstLineIndent, spaceAfter, align, keepWithNext, ... }
      const ranges = [];     // [{ start, end, charStyleName, style: { ... } }]
      let detectedStyle = { family: 'EB Garamond', style: 'Regular', size: 11, leading: 'auto', align: 'left', composer: 'paragraph', hyphenate: true, fill: '[Black]' };
      let styleName = null;

      const walkStory = (node, activeParaAttrs = null, activeCharAttrs = null) => {
        for (let c = node.firstElementChild; c; c = c.nextElementSibling) {
          const tag = IDMLEngine._localName(c);
          if (tag === 'Content') {
            const txt = c.textContent || '';
            const s = curOffset;
            parts.push(txt);
            curOffset += txt.length;
            if (activeCharAttrs && Object.keys(activeCharAttrs).length > 0 && txt.length > 0) {
              ranges.push({ start: s, end: curOffset, style: { ...activeCharAttrs } });
            }
          } else if (tag === 'Br') {
            parts.push('\n');
            curOffset += 1;
            curParaIdx += 1;
            if (activeParaAttrs && Object.keys(activeParaAttrs).length > 0) {
              paraStyles[curParaIdx] = { ...(paraStyles[curParaIdx] || {}), ...activeParaAttrs };
            }
          } else if (tag === 'ParagraphStyleRange') {
            const aps = c.getAttribute('AppliedParagraphStyle');
            const localP = IDMLEngine._readStyleAttrs(c, swatchIdToName);
            const pRec = {};
            if (aps && paraStyleMap.has(aps)) {
              const ps = paraStyleMap.get(aps);
              if (!styleName) {
                styleName = ps.name;
                Object.assign(detectedStyle, ps);
              }
              pRec.styleName = ps.name;
              pRec.idmlAppliedParagraphStyle = aps;
            } else if (aps) {
              pRec.idmlAppliedParagraphStyle = aps;
            }
            Object.assign(pRec, localP);
            if (curParaIdx === 0 && Object.keys(localP).length > 0) {
              Object.assign(detectedStyle, localP);
            }
            if (Object.keys(pRec).length > 0) {
              paraStyles[curParaIdx] = { ...(paraStyles[curParaIdx] || {}), ...pRec };
            }
            walkStory(c, pRec, activeCharAttrs);
          } else if (tag === 'CharacterStyleRange') {
            const acs = c.getAttribute('AppliedCharacterStyle');
            const localC = IDMLEngine._readStyleAttrs(c, swatchIdToName);
            const cRec = {};
            if (acs && charStyleMap.has(acs)) {
              cRec.charStyleName = charStyleMap.get(acs).name;
              cRec.idmlAppliedCharacterStyle = acs;
            } else if (acs) {
              cRec.idmlAppliedCharacterStyle = acs;
            }
            Object.assign(cRec, localC);
            // Seed detectedStyle with first explicit font/size seen
            if (localC.size != null && detectedStyle.size === 11) detectedStyle.size = localC.size;
            if (localC.family && detectedStyle.family === 'EB Garamond') detectedStyle.family = localC.family;
            if (localC.fill && detectedStyle.fill === '[Black]') detectedStyle.fill = localC.fill;
            walkStory(c, activeParaAttrs, { ...(activeCharAttrs || {}), ...cRec });
          } else if (tag === 'XMLElement' || tag === 'Table' || tag === 'Cell' || tag === 'HiddenText' || tag === 'HyperlinkTextSource') {
            if (tag === 'Table') recordWarning('Table', 'IDML table text extracted; cell grid approximated.');
            walkStory(c, activeParaAttrs, activeCharAttrs);
          } else {
            if (!IDML_KNOWN_ELEMENTS.has(tag)) {
              recordWarning(tag, 'Story child element ignored.');
            }
            walkStory(c, activeParaAttrs, activeCharAttrs);
          }
        }
      };

      walkStory(stEl, null, null);
      doc.stories[sid] = {
        id: sid,
        text: parts.join(''),
        styleName,
        style: detectedStyle,
        paraStyles,
        ranges
      };
    }

    if (doc.pages.length === 0) {
      doc.pages.push({ id: 'p1', name: '1', w: 612, h: 792, parentId: doc.parents[0].id, overriddenParentItems: [] });
    }
    doc.dirty = false;
    return { doc, warnings: Array.from(warningCounts.values()) };
  },

  _mapJustification(j) {
    if (!j) return 'left';
    if (j.includes('CenterJustified')) return 'justify-center';
    if (j.includes('FullyJustified')) return 'justify-full';
    if (j.includes('RightJustified')) return 'justify-right';
    if (j.includes('Justified')) return 'justify-left';
    if (j.includes('Center')) return 'center';
    if (j.includes('Right')) return 'right';
    return 'left';
  },

  _toIdmlJustification(align) {
    switch (align) {
      case 'center': return 'CenterAlign';
      case 'right': return 'RightAlign';
      case 'justify-left':
      case 'justify': return 'LeftJustified';
      case 'justify-center': return 'CenterJustified';
      case 'justify-right': return 'RightJustified';
      case 'justify-full': return 'FullyJustified';
      default: return 'LeftAlign';
    }
  },

  /** B3: Report any document features that IDML export cannot preserve verbatim before saving. */
  checkSaveWarnings(doc) {
    const warnings = [];
    let balloonCount = 0, shadowCount = 0, gradCount = 0, blendCount = 0, pathTextCount = 0;
    for (const f of doc.frames) {
      if (f.subKind === 'balloon') balloonCount++;
      if (f.dropShadow) shadowCount++;
      if (f.gradient) gradCount++;
      if (f.blendMode && f.blendMode !== 'Normal') blendCount++;
      if (f.typeOnPath) pathTextCount++;
    }
    if (balloonCount > 0) warnings.push(`${balloonCount} comic balloon frame(s) exported as polygon TextFrames (live tail editing is Tor-native only).`);
    if (shadowCount > 0) warnings.push(`${shadowCount} drop shadow(s) are not serialized to IDML TransparencySetting.`);
    if (gradCount > 0) warnings.push(`${gradCount} custom gradient fill(s) are exported with base swatch fallback in IDML.`);
    if (blendCount > 0) warnings.push(`${blendCount} blend mode setting(s) are not serialized to IDML BlendingSetting.`);
    if (pathTextCount > 0) warnings.push(`${pathTextCount} type-on-a-path frame(s) are exported as standard TextFrames.`);
    return warnings;
  },

  /**
   * Export TorDocument to a valid IDML ZIP (uncompressed mimetype first, valid designmap/spreads/stories/resources).
   * B3: Preserves Tracking, HorizontalScale, FirstLineIndent, LeftIndent, RightIndent, SpaceBefore, SpaceAfter,
   *     Justification, KeepWithNext on both styles and local ranges.
   * B4: Uses InDesign's spread vertical-centre origin (Page ItemTransform ty = -height/2) with matching item transforms.
   * B5: Preserves frame rotation in ItemTransform with local centered PathPointType anchors.
   */
  async save(doc) {
    const entries = [];
    // 1. mimetype MUST be first and uncompressed (method 0)
    entries.push({ name: 'mimetype', data: 'application/vnd.adobe.indesign-idml-package', compress: false });

    // 2. META-INF/container.xml
    entries.push({
      name: 'META-INF/container.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="designmap.xml" media-type="text/xml"/></rootfiles></container>`
    });

    const swatchRef = (name) => (!name || name === '[None]') ? 'Swatch/None' : 'Color/' + xmlEscape(name);

    // 3. Resources/Graphic.xml
    const colorXml = doc.swatches.filter(s => s.space !== 'None').map(s => {
      const id = 'Color/' + xmlEscape(s.name);
      const model = s.space === 'Spot' ? 'Spot' : 'Process';
      const sp = s.space === 'RGB' ? 'RGB' : (s.space === 'Gray' ? 'Gray' : 'CMYK');
      const vals = (s.values && s.values.length ? s.values : [0, 0, 0, 100]).join(' ');
      return `  <Color Self="${id}" Model="${model}" Space="${sp}" ColorValue="${vals}" Name="${xmlEscape(s.name)}" />`;
    }).join('\n');
    entries.push({
      name: 'Resources/Graphic.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:Graphic xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n  <Swatch Self="Swatch/None" Name="None" />\n${colorXml}\n</idPkg:Graphic>`
    });

    // 4. Resources/Fonts.xml
    const fontFamilies = FontRegistry.families();
    const fontsXml = fontFamilies.map(fam => {
      const styles = FontRegistry.stylesFor(fam);
      const fNodes = styles.map(st => `    <Font Self="Font/${xmlEscape(fam)}_${xmlEscape(st)}" FontFamily="${xmlEscape(fam)}" Name="${xmlEscape(fam)} ${xmlEscape(st)}" FontStyleName="${xmlEscape(st)}" FontType="TrueType" Status="Installed" />`).join('\n');
      return `  <FontFamily Self="FontFamily/${xmlEscape(fam)}" Name="${xmlEscape(fam)}">\n${fNodes}\n  </FontFamily>`;
    }).join('\n');
    entries.push({
      name: 'Resources/Fonts.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:Fonts xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n${fontsXml}\n</idPkg:Fonts>`
    });

    // 5. Resources/Styles.xml (B3: full attribute round-trip)
    const psXml = doc.paragraphStyles.map(ps => {
      const selfId = ps.idmlSelf || `ParagraphStyle/${ps.name}`;
      const attrs = IDMLEngine._serializeStyleAttrs(ps, swatchRef, true);
      const propsParts = [];
      if (ps.family) propsParts.push(`<AppliedFont type="string">${xmlEscape(ps.family)}</AppliedFont>`);
      if (ps.leading != null) {
        if (ps.leading === 'auto') propsParts.push(`<Leading type="enumeration">Auto</Leading>`);
        else propsParts.push(`<Leading type="unit">${Number(ps.leading)}</Leading>`);
      }
      if (ps.basedOn) propsParts.push(`<BasedOn type="string">ParagraphStyle/${xmlEscape(ps.basedOn)}</BasedOn>`);
      const propsXml = propsParts.length ? `<Properties>${propsParts.join('')}</Properties>` : '';
      return `    <ParagraphStyle Self="${xmlEscape(selfId)}" Name="${xmlEscape(ps.name)}"${attrs.length ? ' ' + attrs.join(' ') : ''}>${propsXml}</ParagraphStyle>`;
    }).join('\n');
    const csXml = doc.characterStyles.map(cs => {
      const selfId = cs.idmlSelf || `CharacterStyle/${cs.name}`;
      const attrs = IDMLEngine._serializeStyleAttrs(cs, swatchRef, false);
      const propsParts = [];
      if (cs.family) propsParts.push(`<AppliedFont type="string">${xmlEscape(cs.family)}</AppliedFont>`);
      if (cs.leading != null && cs.leading !== 'auto') propsParts.push(`<Leading type="unit">${Number(cs.leading)}</Leading>`);
      const propsXml = propsParts.length ? `<Properties>${propsParts.join('')}</Properties>` : '';
      return `    <CharacterStyle Self="${xmlEscape(selfId)}" Name="${xmlEscape(cs.name)}"${attrs.length ? ' ' + attrs.join(' ') : ''}>${propsXml}</CharacterStyle>`;
    }).join('\n');
    entries.push({
      name: 'Resources/Styles.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:Styles xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n  <RootParagraphStyleGroup Self="RootParagraphStyleGroup">\n${psXml}\n  </RootParagraphStyleGroup>\n  <RootCharacterStyleGroup Self="RootCharacterStyleGroup">\n${csXml}\n  </RootCharacterStyleGroup>\n</idPkg:Styles>`
    });

    // 6. Resources/Preferences.xml
    const firstP = doc.pages[0] || { w: 612, h: 792 };
    entries.push({
      name: 'Resources/Preferences.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:Preferences xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n  <DocumentPreference PageHeight="${firstP.h}" PageWidth="${firstP.w}" FacingPages="${doc.facingPages}" PagesPerDocument="${doc.pages.length}" DocumentBleedTopOffset="${doc.bleed}" DocumentBleedBottomOffset="${doc.bleed}" DocumentBleedInsideOrLeftOffset="${doc.bleed}" DocumentBleedOutsideOrRightOffset="${doc.bleed}" />\n  <MarginPreference ColumnCount="${doc.columns}" ColumnGutter="${doc.columnGutter}" Top="${doc.margins.top}" Bottom="${doc.margins.bottom}" Left="${doc.margins.inside}" Right="${doc.margins.outside}" />\n</idPkg:Preferences>`
    });

    // 7. XML/Tags.xml & XML/BackingStory.xml
    entries.push({
      name: 'XML/Tags.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:Tags xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5"><XMLTag Self="XMLTag/Root" Name="Root" /></idPkg:Tags>`
    });
    entries.push({
      name: 'XML/BackingStory.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:BackingStory xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5"><XmlStory Self="uback" /></idPkg:BackingStory>`
    });

    // 8. MasterSpreads (B4: vertical-centre origin ty = -H/2)
    const masterRefs = [];
    for (const parent of doc.parents) {
      const mPath = `MasterSpreads/MasterSpread_${parent.id}.xml`;
      masterRefs.push(mPath);
      const mTy = Number((-firstP.h / 2).toFixed(4));
      entries.push({
        name: mPath,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:MasterSpread xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n  <MasterSpread Self="${xmlEscape(parent.id)}" Name="${xmlEscape(parent.name)}" NamePrefix="${xmlEscape(parent.prefix || 'A')}" PageCount="1">\n    <Page Self="${xmlEscape(parent.id)}_p1" GeometricBounds="0 0 ${Number(firstP.h.toFixed(4))} ${Number(firstP.w.toFixed(4))}" ItemTransform="1 0 0 1 0 ${mTy}" Name="${xmlEscape(parent.prefix || 'A')}" />\n  </MasterSpread>\n</idPkg:MasterSpread>`
      });
    }

    // 9. Spreads (B4: vertical-centre origin ty = -H/2; B5: rotation preserved in ItemTransform)
    const spreadRefs = [];
    const spreads = doc.getSpreads();

    const serializeFrameXml = (f, pageOffsetX, pageOffsetY) => {
      const tag = IDML_FRAME_KINDS.has(f.kind) ? f.kind : 'Rectangle';
      const rot = f.rotation || 0;
      let itemTransform = '1 0 0 1 0 0';
      let pts;

      if (Math.abs(rot) > 0.01) {
        const rad = (rot * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const cx = pageOffsetX + f.x + f.w / 2;
        const cy = pageOffsetY + f.y + f.h / 2;
        const lw = f.localW || f.w;
        const lh = f.localH || f.h;
        itemTransform = `${Number(cos.toFixed(6))} ${Number(sin.toFixed(6))} ${Number((-sin).toFixed(6))} ${Number(cos.toFixed(6))} ${Number(cx.toFixed(4))} ${Number(cy.toFixed(4))}`;
        pts = [
          { x: -lw / 2, y: -lh / 2 },
          { x: -lw / 2, y: lh / 2 },
          { x: lw / 2, y: lh / 2 },
          { x: lw / 2, y: -lh / 2 }
        ];
      } else {
        pts = (f.points && f.points.length >= 2)
          ? f.points.map(pt => ({
            x: pt.x + f.x + pageOffsetX, y: pt.y + f.y + pageOffsetY,
            lx: (pt.lx != null ? pt.lx : pt.x) + f.x + pageOffsetX, ly: (pt.ly != null ? pt.ly : pt.y) + f.y + pageOffsetY,
            rx: (pt.rx != null ? pt.rx : pt.x) + f.x + pageOffsetX, ry: (pt.ry != null ? pt.ry : pt.y) + f.y + pageOffsetY
          }))
          : [
            { x: f.x + pageOffsetX, y: f.y + pageOffsetY },
            { x: f.x + pageOffsetX, y: f.y + f.h + pageOffsetY },
            { x: f.x + f.w + pageOffsetX, y: f.y + f.h + pageOffsetY },
            { x: f.x + f.w + pageOffsetX, y: f.y + pageOffsetY }
          ];
      }

      const ptNodes = pts.map(p => {
        const ax = Number(p.x.toFixed(4)), ay = Number(p.y.toFixed(4));
        const lx = Number((p.lx != null ? p.lx : p.x).toFixed(4)), ly = Number((p.ly != null ? p.ly : p.y).toFixed(4));
        const rx = Number((p.rx != null ? p.rx : p.x).toFixed(4)), ry = Number((p.ry != null ? p.ry : p.y).toFixed(4));
        return `          <PathPointType Anchor="${ax} ${ay}" LeftDirection="${lx} ${ly}" RightDirection="${rx} ${ry}" />`;
      }).join('\n');

      const attrs = [
        `Self="${xmlEscape(f.id)}"`,
        `ItemLayer="${xmlEscape(f.layerId || doc.layers[0].id)}"`,
        `ItemTransform="${itemTransform}"`,
        `FillColor="${swatchRef(f.fill)}"`,
        `StrokeColor="${swatchRef(f.stroke)}"`,
        `StrokeWeight="${f.strokeWeight || 0}"`
      ];
      if (tag === 'TextFrame') {
        attrs.push(`ParentStory="${xmlEscape(f.storyId || '')}"`);
        attrs.push(`PreviousTextFrame="${xmlEscape(f.prevFrameId || 'n')}"`);
        attrs.push(`NextTextFrame="${xmlEscape(f.nextFrameId || 'n')}"`);
      }

      let inner = `      <Properties><PathGeometry><GeometryPathType PathOpen="${tag === 'GraphicLine' ? 'true' : 'false'}"><PathPointArray>\n${ptNodes}\n      </PathPointArray></GeometryPathType></PathGeometry></Properties>`;
      if (tag === 'TextFrame' && (f.columns > 1 || (f.columnGutter && f.columnGutter !== 12))) {
        inner += `\n      <TextFramePreference TextColumnCount="${f.columns || 1}" TextColumnGutter="${f.columnGutter || 12}" />`;
      }
      if (f.imageAssetId || f.missingLinkUri || f.hasIdmlImage) {
        const uri = f.missingLinkUri || (f.imageAssetId && doc.assets[f.imageAssetId] ? `file:${doc.assets[f.imageAssetId].fileName}` : 'file:image.jpg');
        inner += `\n      <Image Self="${xmlEscape(f.id)}_img" ItemTransform="1 0 0 1 ${Number((f.x + pageOffsetX).toFixed(4))} ${Number((f.y + pageOffsetY).toFixed(4))}"><Link Self="${xmlEscape(f.id)}_lnk" LinkResourceURI="${xmlEscape(uri)}" /></Image>`;
      }
      return `    <${tag} ${attrs.join(' ')}>\n${inner}\n    </${tag}>`;
    };

    spreads.forEach((sp, sIdx) => {
      const spId = `sp_${sIdx + 1}`;
      const spPath = `Spreads/Spread_${spId}.xml`;
      spreadRefs.push(spPath);
      const pageNodes = [];
      const pageOffsets = new Map();

      // B4: InDesign spread origin is at vertical centre (ty = -p.h/2) and horizontal spine (0).
      // For a 2-page facing spread: left page tx = -leftPage.w, right page tx = 0.
      // For a 1-page spread: tx = 0 (or -p.w if even-numbered facing page, still ty = -p.h/2).
      if (sp.pages.length === 2) {
        const pL = sp.pages[0], pR = sp.pages[1];
        const lTx = -pL.w, lTy = -pL.h / 2;
        const rTx = 0, rTy = -pR.h / 2;
        pageOffsets.set(pL.id, { x: lTx, y: lTy });
        pageOffsets.set(pR.id, { x: rTx, y: rTy });
        pageNodes.push(`    <Page Self="${xmlEscape(pL.id)}" AppliedMaster="${xmlEscape(pL.parentId || doc.parents[0].id)}" Name="${xmlEscape(pL.name)}" GeometricBounds="0 0 ${Number(pL.h.toFixed(4))} ${Number(pL.w.toFixed(4))}" ItemTransform="1 0 0 1 ${Number(lTx.toFixed(4))} ${Number(lTy.toFixed(4))}" />`);
        pageNodes.push(`    <Page Self="${xmlEscape(pR.id)}" AppliedMaster="${xmlEscape(pR.parentId || doc.parents[0].id)}" Name="${xmlEscape(pR.name)}" GeometricBounds="0 0 ${Number(pR.h.toFixed(4))} ${Number(pR.w.toFixed(4))}" ItemTransform="1 0 0 1 ${Number(rTx.toFixed(4))} ${Number(rTy.toFixed(4))}" />`);
      } else {
        let curX = 0;
        for (const p of sp.pages) {
          const pTy = -p.h / 2;
          pageOffsets.set(p.id, { x: curX, y: pTy });
          pageNodes.push(`    <Page Self="${xmlEscape(p.id)}" AppliedMaster="${xmlEscape(p.parentId || doc.parents[0].id)}" Name="${xmlEscape(p.name)}" GeometricBounds="0 0 ${Number(p.h.toFixed(4))} ${Number(p.w.toFixed(4))}" ItemTransform="1 0 0 1 ${Number(curX.toFixed(4))} ${Number(pTy.toFixed(4))}" />`);
          curX += p.w;
        }
      }

      const spreadPageIds = new Set(sp.pages.map(p => p.id));
      const spFrames = doc.frames.filter(f => spreadPageIds.has(f.pageId));
      const emitted = new Set();
      const itemNodes = [];

      for (const grp of doc.groups) {
        const gFrames = spFrames.filter(f => f.groupId === grp.id && !emitted.has(f.id));
        if (gFrames.length === 0) continue;
        const childrenXml = gFrames.map(f => {
          emitted.add(f.id);
          const off = pageOffsets.get(f.pageId) || { x: 0, y: 0 };
          return serializeFrameXml(f, off.x, off.y);
        }).join('\n');
        itemNodes.push(`    <Group Self="${xmlEscape(grp.id)}" ItemTransform="1 0 0 1 0 0">\n${childrenXml}\n    </Group>`);
      }

      for (const f of spFrames) {
        if (emitted.has(f.id)) continue;
        const off = pageOffsets.get(f.pageId) || { x: 0, y: 0 };
        itemNodes.push(serializeFrameXml(f, off.x, off.y));
      }

      // Emit guides on this spread
      for (const g of doc.guides) {
        if (!spreadPageIds.has(g.pageId)) continue;
        const off = pageOffsets.get(g.pageId) || { x: 0, y: 0 };
        const loc = g.orientation === 'h' ? (off.y + g.posPt) : (off.x + g.posPt);
        itemNodes.push(`    <Guide Self="${uid('gd')}" Orientation="${g.orientation === 'h' ? 'Horizontal' : 'Vertical'}" Location="${Number(loc.toFixed(4))}" />`);
      }

      entries.push({
        name: spPath,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:Spread xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n  <Spread Self="${spId}" PageCount="${sp.pages.length}">\n${pageNodes.join('\n')}\n${itemNodes.join('\n')}\n  </Spread>\n</idPkg:Spread>`
      });
    });

    // 10. Stories (B3: preserve paragraph & character range attributes!)
    const storyRefs = [];
    for (const [sid, st] of Object.entries(doc.stories)) {
      const stPath = `Stories/Story_${sid}.xml`;
      storyRefs.push(stPath);
      const baseStyle = doc.resolveStoryStyle(st);
      const fullText = String(st.text || '');
      const paras = fullText.split('\n');
      let charPos = 0;
      const paraNodes = [];

      for (let pi = 0; pi < paras.length; pi++) {
        const pText = paras[pi];
        const pStart = charPos;
        const pEnd = charPos + pText.length;
        const hasBr = pi < paras.length - 1;
        charPos = pEnd + (hasBr ? 1 : 0);

        const pOv = (st.paraStyles && st.paraStyles[pi]) ? st.paraStyles[pi] : {};
        const psName = pOv.styleName || st.styleName;
        const psObj = psName ? doc.paragraphStyles.find(x => x.name === psName) : null;
        const psRef = pOv.idmlAppliedParagraphStyle || (psObj && psObj.idmlSelf) || (psName ? `ParagraphStyle/${psName}` : 'ParagraphStyle/$ID/NormalParagraphStyle');
        const pAttrs = IDMLEngine._serializeStyleAttrs({ ...baseStyle, ...pOv }, swatchRef, true);

        // Slice this paragraph's text into homogeneous CharacterStyleRange runs based on st.ranges
        const runs = [];
        if (st.ranges && st.ranges.length > 0 && pText.length > 0) {
          let i = 0;
          while (i < pText.length) {
            const absIdx = pStart + i;
            let rStyle = null;
            for (const r of st.ranges) {
              if (absIdx >= r.start && absIdx < r.end) {
                rStyle = rStyle ? { ...rStyle, ...r.style } : { ...r.style };
              }
            }
            const key = rStyle ? JSON.stringify(rStyle) : '';
            let j = i + 1;
            while (j < pText.length) {
              let rStyle2 = null;
              for (const r of st.ranges) {
                if (pStart + j >= r.start && pStart + j < r.end) {
                  rStyle2 = rStyle2 ? { ...rStyle2, ...r.style } : { ...r.style };
                }
              }
              if ((rStyle2 ? JSON.stringify(rStyle2) : '') !== key) break;
              j++;
            }
            runs.push({ text: pText.slice(i, j), style: rStyle });
            i = j;
          }
        } else {
          runs.push({ text: pText, style: null });
        }

        const charXml = runs.map((run, rIdx) => {
          const mergedC = run.style ? { ...baseStyle, ...run.style } : baseStyle;
          const csRef = (run.style && run.style.idmlAppliedCharacterStyle) || 'CharacterStyle/$ID/[No character style]';
          const cAttrs = IDMLEngine._serializeStyleAttrs(run.style || baseStyle, swatchRef, false);
          const fam = (run.style && run.style.family) || baseStyle.family || 'EB Garamond';
          const ld = (run.style && run.style.leading != null) ? run.style.leading : baseStyle.leading;
          const ldXml = (ld != null && ld !== 'auto' && isFinite(ld)) ? `<Leading type="unit">${Number(ld)}</Leading>` : '';
          const br = (hasBr && rIdx === runs.length - 1) ? '<Br />' : '';
          return `      <CharacterStyleRange AppliedCharacterStyle="${xmlEscape(csRef)}"${cAttrs.length ? ' ' + cAttrs.join(' ') : ''}>\n        <Properties><AppliedFont type="string">${xmlEscape(fam)}</AppliedFont>${ldXml}</Properties>\n        <Content>${xmlEscape(run.text)}</Content>${br}\n      </CharacterStyleRange>`;
        }).join('\n');

        paraNodes.push(`    <ParagraphStyleRange AppliedParagraphStyle="${xmlEscape(psRef)}"${pAttrs.length ? ' ' + pAttrs.join(' ') : ''}>\n${charXml}\n    </ParagraphStyleRange>`);
      }

      entries.push({
        name: stPath,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:Story xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n  <Story Self="${xmlEscape(sid)}">\n${paraNodes.join('\n')}\n  </Story>\n</idPkg:Story>`
      });
    }

    // 11. designmap.xml
    const layerNodes = doc.layers.map(l =>
      `  <Layer Self="${xmlEscape(l.id)}" Name="${xmlEscape(l.name)}" Visible="${l.visible}" Locked="${l.locked}" Printable="${l.printable}" />`
    ).join('\n');
    const storyList = Object.keys(doc.stories).join(' ');
    const designMap = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<?aid style="50" type="document" readerVersion="6.0" featureSet="257" product="7.5(142)" ?>\n<Document xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5" Self="d" StoryList="${xmlEscape(storyList)}" Name="${xmlEscape(doc.title)}">\n  <idPkg:Graphic src="Resources/Graphic.xml" />\n  <idPkg:Fonts src="Resources/Fonts.xml" />\n  <idPkg:Styles src="Resources/Styles.xml" />\n  <idPkg:Preferences src="Resources/Preferences.xml" />\n  <idPkg:Tags src="XML/Tags.xml" />\n${layerNodes}\n${masterRefs.map(r => `  <idPkg:MasterSpread src="${r}" />`).join('\n')}\n${spreadRefs.map(r => `  <idPkg:Spread src="${r}" />`).join('\n')}\n  <idPkg:BackingStory src="XML/BackingStory.xml" />\n${storyRefs.map(r => `  <idPkg:Story src="${r}" />`).join('\n')}\n</Document>`;
    entries.push({ name: 'designmap.xml', data: designMap });

    return await ZipEngine.write(entries);
  }
};
