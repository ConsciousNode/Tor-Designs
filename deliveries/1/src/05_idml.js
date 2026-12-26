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
        const name = col.getAttribute('Name') || self.replace(/^Color\//, '');
        const spaceRaw = col.getAttribute('Space') || 'CMYK';
        const model = col.getAttribute('Model') || 'Process';
        const vals = (col.getAttribute('ColorValue') || '0 0 0 100').trim().split(/\s+/).map(Number);
        const space = model === 'Spot' ? 'Spot' : (spaceRaw === 'RGB' ? 'RGB' : (spaceRaw === 'Gray' ? 'Gray' : 'CMYK'));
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

    // Resources/Styles.xml
    const paraStyleMap = new Map();
    const charStyleMap = new Map();
    for (const sSrc of srcs('Styles')) {
      if (!files.has(sSrc)) continue;
      const sXml = IDMLEngine._parseXml(files.get(sSrc), sSrc);
      for (const ps of sXml.getElementsByTagName('ParagraphStyle')) {
        const self = ps.getAttribute('Self') || '';
        const name = ps.getAttribute('Name') || self;
        const styleObj = { name, basedOn: null };
        const pts = parseFloat(ps.getAttribute('PointSize'));
        if (isFinite(pts)) styleObj.size = pts;
        const just = ps.getAttribute('Justification');
        if (just) styleObj.align = IDMLEngine._mapJustification(just);
        const fc = ps.getAttribute('FillColor');
        if (fc && swatchIdToName.has(fc)) styleObj.fill = swatchIdToName.get(fc);
        const props = IDMLEngine._directChildren(ps, 'Properties')[0];
        if (props) {
          const af = IDMLEngine._directChildren(props, 'AppliedFont')[0];
          if (af && af.textContent) styleObj.family = af.textContent.trim();
          const ld = IDMLEngine._directChildren(props, 'Leading')[0];
          if (ld && isFinite(parseFloat(ld.textContent))) styleObj.leading = parseFloat(ld.textContent);
          const bo = IDMLEngine._directChildren(props, 'BasedOn')[0];
          if (bo && bo.textContent) styleObj.basedOn = bo.textContent.trim().replace(/^ParagraphStyle\//, '');
        }
        paraStyleMap.set(self, styleObj);
        if (!doc.paragraphStyles.find(x => x.name === name)) doc.paragraphStyles.push(styleObj);
      }
      for (const cs of sXml.getElementsByTagName('CharacterStyle')) {
        const self = cs.getAttribute('Self') || '';
        const name = cs.getAttribute('Name') || self;
        const styleObj = { name, basedOn: null };
        const pts = parseFloat(cs.getAttribute('PointSize'));
        if (isFinite(pts)) styleObj.size = pts;
        const fc = cs.getAttribute('FillColor');
        if (fc && swatchIdToName.has(fc)) styleObj.fill = swatchIdToName.get(fc);
        charStyleMap.set(self, styleObj);
        if (!doc.characterStyles.find(x => x.name === name)) doc.characterStyles.push(styleObj);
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
            // Extract anchor points ONLY from this element's direct Properties/PathGeometry
            const propsEl = IDMLEngine._directChildren(el, 'Properties')[0];
            const anchors = [];
            if (propsEl) {
              const pgEl = IDMLEngine._directChildren(propsEl, 'PathGeometry')[0];
              if (pgEl) {
                for (const ppt of pgEl.getElementsByTagName('PathPointType')) {
                  const anc = (ppt.getAttribute('Anchor') || '0 0').trim().split(/\s+/).map(Number);
                  const ld = (ppt.getAttribute('LeftDirection') || ppt.getAttribute('Anchor') || '0 0').trim().split(/\s+/).map(Number);
                  const rd = (ppt.getAttribute('RightDirection') || ppt.getAttribute('Anchor') || '0 0').trim().split(/\s+/).map(Number);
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

            const frame = doc.addFramePt({
              id: el.getAttribute('Self') || uid('u'),
              pageId: picked.page.id,
              layerId: el.getAttribute('ItemLayer') || doc.activeLayerId,
              kind: tag,
              x: relX, y: relY, w, h,
              fill: (fillAttr && swatchIdToName.get(fillAttr)) || '[None]',
              stroke: (strokeAttr && swatchIdToName.get(strokeAttr)) || '[None]',
              strokeWeight: isFinite(strokeW) ? strokeW : 0,
              storyId: el.getAttribute('ParentStory') || null,
              prevFrameId: prevTF && prevTF !== 'n' ? prevTF : null,
              nextFrameId: nextTF && nextTF !== 'n' ? nextTF : null,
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

    // Stories (handles <XMLElement> wrapping at arbitrary depth, <Content>, <Br />)
    for (const stSrc of srcs('Story')) {
      if (!files.has(stSrc)) continue;
      const stXml = IDMLEngine._parseXml(files.get(stSrc), stSrc);
      const stEl = stXml.getElementsByTagName('Story')[0];
      if (!stEl) continue;
      const sid = stEl.getAttribute('Self') || uid('st');
      const parts = [];
      let detectedStyle = { family: 'EB Garamond', style: 'Regular', size: 11, leading: 'auto', align: 'left', composer: 'paragraph', hyphenate: true, fill: '[Black]' };
      let styleName = null;

      const walkStory = (node) => {
        for (let c = node.firstElementChild; c; c = c.nextElementSibling) {
          const tag = IDMLEngine._localName(c);
          if (tag === 'Content') {
            parts.push(c.textContent || '');
          } else if (tag === 'Br') {
            parts.push('\n');
          } else if (tag === 'ParagraphStyleRange') {
            const aps = c.getAttribute('AppliedParagraphStyle');
            if (aps && paraStyleMap.has(aps) && !styleName) {
              const ps = paraStyleMap.get(aps);
              styleName = ps.name;
              Object.assign(detectedStyle, ps);
            }
            walkStory(c);
          } else if (tag === 'CharacterStyleRange') {
            const pts = parseFloat(c.getAttribute('PointSize'));
            if (isFinite(pts)) detectedStyle.size = pts;
            const fc = c.getAttribute('FillColor');
            if (fc && swatchIdToName.has(fc)) detectedStyle.fill = swatchIdToName.get(fc);
            const props = IDMLEngine._directChildren(c, 'Properties')[0];
            if (props) {
              const af = IDMLEngine._directChildren(props, 'AppliedFont')[0];
              if (af && af.textContent) detectedStyle.family = af.textContent.trim();
              const ld = IDMLEngine._directChildren(props, 'Leading')[0];
              if (ld && isFinite(parseFloat(ld.textContent))) detectedStyle.leading = parseFloat(ld.textContent);
            }
            walkStory(c);
          } else if (tag === 'XMLElement' || tag === 'Table' || tag === 'Cell' || tag === 'HiddenText' || tag === 'HyperlinkTextSource') {
            if (tag === 'Table') recordWarning('Table', 'IDML table text extracted; cell grid approximated.');
            walkStory(c);
          } else {
            if (!IDML_KNOWN_ELEMENTS.has(tag)) {
              recordWarning(tag, 'Story child element ignored.');
            }
            walkStory(c);
          }
        }
      };

      walkStory(stEl);
      doc.stories[sid] = {
        id: sid,
        text: parts.join(''),
        styleName,
        style: detectedStyle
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
    if (j.includes('Justified')) return 'justify-left';
    if (j.includes('Center')) return 'center';
    if (j.includes('Right')) return 'right';
    return 'left';
  },

  /**
   * Export TorDocument to a valid IDML ZIP (uncompressed mimetype first, valid designmap/spreads/stories/resources).
   * Preserves pages, frames, group transforms, stories, styles, swatches, and image links.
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

    // 5. Resources/Styles.xml
    const psXml = doc.paragraphStyles.map(ps =>
      `    <ParagraphStyle Self="ParagraphStyle/${xmlEscape(ps.name)}" Name="${xmlEscape(ps.name)}" PointSize="${ps.size || 11}"><Properties><AppliedFont type="string">${xmlEscape(ps.family || 'EB Garamond')}</AppliedFont>${ps.basedOn ? `<BasedOn type="string">ParagraphStyle/${xmlEscape(ps.basedOn)}</BasedOn>` : ''}</Properties></ParagraphStyle>`
    ).join('\n');
    const csXml = doc.characterStyles.map(cs =>
      `    <CharacterStyle Self="CharacterStyle/${xmlEscape(cs.name)}" Name="${xmlEscape(cs.name)}" />`
    ).join('\n');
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

    // 8. MasterSpreads
    const masterRefs = [];
    for (const parent of doc.parents) {
      const mPath = `MasterSpreads/MasterSpread_${parent.id}.xml`;
      masterRefs.push(mPath);
      entries.push({
        name: mPath,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:MasterSpread xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n  <MasterSpread Self="${xmlEscape(parent.id)}" Name="${xmlEscape(parent.name)}" NamePrefix="${xmlEscape(parent.prefix || 'A')}" PageCount="1">\n    <Page Self="${xmlEscape(parent.id)}_p1" GeometricBounds="0 0 ${firstP.h} ${firstP.w}" ItemTransform="1 0 0 1 0 0" Name="${xmlEscape(parent.prefix || 'A')}" />\n  </MasterSpread>\n</idPkg:MasterSpread>`
      });
    }

    // 9. Spreads
    const spreadRefs = [];
    const spreads = doc.getSpreads();
    const swatchRef = (name) => (!name || name === '[None]') ? 'Swatch/None' : 'Color/' + xmlEscape(name);

    const serializeFrameXml = (f, pageOffsetX, pageOffsetY) => {
      const tag = IDML_FRAME_KINDS.has(f.kind) ? f.kind : 'Rectangle';
      const pts = (f.points && f.points.length >= 2)
        ? f.points.map(pt => ({ x: pt.x + f.x + pageOffsetX, y: pt.y + f.y + pageOffsetY, lx: (pt.lx != null ? pt.lx : pt.x) + f.x + pageOffsetX, ly: (pt.ly != null ? pt.ly : pt.y) + f.y + pageOffsetY, rx: (pt.rx != null ? pt.rx : pt.x) + f.x + pageOffsetX, ry: (pt.ry != null ? pt.ry : pt.y) + f.y + pageOffsetY }))
        : [
          { x: f.x + pageOffsetX, y: f.y + pageOffsetY },
          { x: f.x + pageOffsetX, y: f.y + f.h + pageOffsetY },
          { x: f.x + f.w + pageOffsetX, y: f.y + f.h + pageOffsetY },
          { x: f.x + f.w + pageOffsetX, y: f.y + pageOffsetY }
        ];
      const ptNodes = pts.map(p => {
        const ax = Number(p.x.toFixed(4)), ay = Number(p.y.toFixed(4));
        const lx = Number((p.lx != null ? p.lx : p.x).toFixed(4)), ly = Number((p.ly != null ? p.ly : p.y).toFixed(4));
        const rx = Number((p.rx != null ? p.rx : p.x).toFixed(4)), ry = Number((p.ry != null ? p.ry : p.y).toFixed(4));
        return `          <PathPointType Anchor="${ax} ${ay}" LeftDirection="${lx} ${ly}" RightDirection="${rx} ${ry}" />`;
      }).join('\n');

      const attrs = [
        `Self="${xmlEscape(f.id)}"`,
        `ItemLayer="${xmlEscape(f.layerId || doc.layers[0].id)}"`,
        `ItemTransform="1 0 0 1 0 0"`,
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
      let curX = 0;
      for (const p of sp.pages) {
        pageOffsets.set(p.id, { x: curX, y: 0 });
        pageNodes.push(`    <Page Self="${xmlEscape(p.id)}" AppliedMaster="${xmlEscape(p.parentId || doc.parents[0].id)}" Name="${xmlEscape(p.name)}" GeometricBounds="0 0 ${Number(p.h.toFixed(4))} ${Number(p.w.toFixed(4))}" ItemTransform="1 0 0 1 ${Number(curX.toFixed(4))} 0" />`);
        curX += p.w;
      }

      const spreadPageIds = new Set(sp.pages.map(p => p.id));
      const spFrames = doc.frames.filter(f => spreadPageIds.has(f.pageId));
      // Emit grouped frames inside <Group> elements if present, preserving exact spread coordinates
      const emitted = new Set();
      const itemNodes = [];

      for (const grp of doc.groups) {
        const gFrames = spFrames.filter(f => f.groupId === grp.id && !emitted.has(f.id));
        if (gFrames.length === 0) continue;
        // Wrap in <Group ItemTransform="1 0 0 1 0 0"> since child anchors are already in spread space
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

      entries.push({
        name: spPath,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:Spread xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n  <Spread Self="${spId}" PageCount="${sp.pages.length}">\n${pageNodes.join('\n')}\n${itemNodes.join('\n')}\n  </Spread>\n</idPkg:Spread>`
      });
    });

    // 10. Stories
    const storyRefs = [];
    for (const [sid, st] of Object.entries(doc.stories)) {
      const stPath = `Stories/Story_${sid}.xml`;
      storyRefs.push(stPath);
      const style = doc.resolveStoryStyle(st);
      const paras = String(st.text || '').split('\n');
      const contentChunks = paras.map((p, idx) => {
        const br = idx < paras.length - 1 ? '<Br />' : '';
        return `<Content>${xmlEscape(p)}</Content>${br}`;
      }).join('');
      const psRef = st.styleName ? `ParagraphStyle/${xmlEscape(st.styleName)}` : 'ParagraphStyle/$ID/NormalParagraphStyle';
      entries.push({
        name: stPath,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<idPkg:Story xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="7.5">\n  <Story Self="${xmlEscape(sid)}">\n    <ParagraphStyleRange AppliedParagraphStyle="${psRef}">\n      <CharacterStyleRange AppliedCharacterStyle="CharacterStyle/$ID/[No character style]" PointSize="${style.size || 11}" FillColor="${swatchRef(style.fill)}">\n        <Properties><AppliedFont type="string">${xmlEscape(style.family || 'EB Garamond')}</AppliedFont></Properties>\n        ${contentChunks}\n      </CharacterStyleRange>\n    </ParagraphStyleRange>\n  </Story>\n</idPkg:Story>`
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
