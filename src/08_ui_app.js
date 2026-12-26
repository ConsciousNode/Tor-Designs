// ============================================================================
// STAGE 8: STUDIO UI, SHORTCUTS (80+), PANELS (12), TOOLS (20) & PUBLIC API
// ============================================================================
'use strict';

function formatUnit(pt, unit = 'in') { const v = (pt || 0) / Units.factor(unit); return (unit === 'pt' || unit === 'px') ? v.toFixed(1) : v.toFixed(3); }
function parseUnit(val, unit = 'in') { const n = Units.toPoints(val, unit); return Number.isFinite(n) ? n : null; }
function deepClone(obj) { return obj == null ? obj : JSON.parse(JSON.stringify(obj)); }

// Custom clean-room SVG icons (16x16 viewBox) drawn specifically for Tor Designs
const TOOL_DEFS = [
  { id: 'select', key: 'V', name: 'Selection Tool', icon: '<path d="M3 2l10 6-4.5 1.2L6.8 14z" fill="currentColor"/>' },
  { id: 'direct', key: 'A', name: 'Direct Selection', icon: '<path d="M3 2l10 6-4.5 1.2L6.8 14z" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
  { id: 'pen', key: 'P', name: 'Pen Tool', icon: '<path d="M8 2l5 8-5 4-5-4z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="8" r="1.4" fill="currentColor"/>' },
  { id: 'type', key: 'T', name: 'Type Tool', icon: '<path d="M3 3h10v2H9v8H7V5H3z" fill="currentColor"/>' },
  { id: 'line', key: '\\', name: 'Line Tool', icon: '<line x1="2.5" y1="13.5" x2="13.5" y2="2.5" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'pencil', key: 'N', name: 'Pencil Tool', icon: '<path d="M3 13l1-4 7-7 3 3-7 7z" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
  { id: 'rect-frame', key: 'F', name: 'Rectangle Frame', icon: '<rect x="2.5" y="3" width="11" height="10" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2.5 3l11 10M13.5 3l-11 10" stroke="currentColor" stroke-width="1"/>' },
  { id: 'rect', key: 'M', name: 'Rectangle Tool', icon: '<rect x="2.5" y="3" width="11" height="10" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
  { id: 'oval', key: 'L', name: 'Ellipse Tool', icon: '<ellipse cx="8" cy="8" rx="6" ry="4.8" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
  { id: 'polygon', key: 'Y', name: 'Polygon Tool', icon: '<polygon points="8,2 14,6 12,13 4,13 2,6" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
  { id: 'rotate', key: 'R', name: 'Rotate Tool', icon: '<path d="M12.5 8A4.5 4.5 0 1 1 9 3.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M9 1.5l3 2.1-2.8 2.2z" fill="currentColor"/>' },
  { id: 'scale', key: 'S', name: 'Scale Tool', icon: '<rect x="2.5" y="7.5" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M9 7l4.5-4.5M10 2.5h3.5V6" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
  { id: 'transform', key: 'E', name: 'Free Transform', icon: '<rect x="3.5" y="3.5" width="9" height="9" fill="none" stroke="currentColor" stroke-dasharray="2 1.5" stroke-width="1.3"/><rect x="2" y="2" width="2.5" height="2.5" fill="currentColor"/><rect x="11.5" y="11.5" width="2.5" height="2.5" fill="currentColor"/>' },
  { id: 'eyedropper', key: 'I', name: 'Eyedropper', icon: '<path d="M11 2l3 3-6 6-4 1 1-4z" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
  { id: 'scissors', key: 'C', name: 'Scissors / Slice Panel', icon: '<circle cx="4.5" cy="11.5" r="2" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="11.5" cy="11.5" r="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 9.8L12 2.5M10.5 9.8L4 2.5" stroke="currentColor" stroke-width="1.3"/>' },
  { id: 'gradient', key: 'G', name: 'Gradient Tool', icon: '<rect x="2.5" y="3.5" width="11" height="9" fill="none" stroke="currentColor" stroke-width="1.4"/><line x1="5" y1="3.5" x2="5" y2="12.5" stroke="currentColor"/><line x1="8" y1="3.5" x2="8" y2="12.5" stroke="currentColor" opacity="0.5"/>' },
  { id: 'hand', key: 'H', name: 'Hand Tool (Space)', icon: '<path d="M5 9V4.5a1 1 0 0 1 2 0V8m0-4.5a1 1 0 0 1 2 0V8m0-3.5a1 1 0 0 1 2 0V10c0 2.5-1.5 4-3.5 4S4 12.5 4 10V7.5a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.3"/>' },
  { id: 'zoom', key: 'Z', name: 'Zoom Tool', icon: '<circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="10.5" y1="10.5" x2="14" y2="14" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'panel-grid', key: 'K', name: 'Comic Panel Grid', icon: '<rect x="2" y="2.5" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="9" y="2.5" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="2" y="9" width="12" height="4.5" fill="none" stroke="currentColor" stroke-width="1.3"/>' },
  { id: 'balloon', key: 'B', name: 'Speech Balloon Tool', icon: '<ellipse cx="8" cy="6.5" rx="6" ry="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 10.5L3.5 14l4-2.5" fill="none" stroke="currentColor" stroke-width="1.3"/>' }
];

const PANEL_DEFS = [
  { id: 'pages', label: 'Pages', key: 'F12' },
  { id: 'layers', label: 'Layers', key: 'F7' },
  { id: 'properties', label: 'Properties', key: '' },
  { id: 'character', label: 'Character', key: '' },
  { id: 'paragraph', label: 'Paragraph', key: '' },
  { id: 'styles', label: 'Styles', key: 'F11' },
  { id: 'swatches', label: 'Swatches', key: 'F5' },
  { id: 'links', label: 'Links', key: '' },
  { id: 'preflight', label: 'Preflight', key: '' },
  { id: 'comics', label: 'Comics', key: '' },
  { id: 'script', label: 'Script', key: '' },
  { id: 'find', label: 'Find', key: '' }
];

// 80+ Working Shortcuts Registry (M45 + §4 Scope Floor)
function buildShortcutRegistry(app) {
  return [
    ...TOOL_DEFS.map(t => ({
      id: `tool.${t.id}`, label: `Tool: ${t.name}`, combo: t.key, category: 'Tools',
      run: () => app.setTool(t.id)
    })),
    { id: 'file.new', label: 'New Document', combo: 'Alt+N', browserReserved: 'Ctrl+N (browser new window)', category: 'File', run: () => app.openNewDocModal() },
    { id: 'file.open', label: 'Open (.tord / .idml)', combo: 'Ctrl+O', category: 'File', run: () => app.triggerOpenFile() },
    { id: 'file.save', label: 'Save (.tord)', combo: 'Ctrl+S', category: 'File', run: () => app.saveNativeDialog() },
    { id: 'file.saveIdml', label: 'Export IDML', combo: 'Ctrl+Shift+E', category: 'File', run: () => app.exportIdmlDialog() },
    { id: 'file.place', label: 'Place Picture', combo: 'Ctrl+D', category: 'File', run: () => app.triggerPlacePicture() },
    { id: 'file.exportPdf', label: 'Export PDF', combo: 'Ctrl+E', category: 'File', run: () => app.openExportModal() },
    { id: 'file.sample', label: 'Open Sample Comic', combo: 'Alt+Shift+S', category: 'File', run: () => app.loadSampleComic() },
    { id: 'file.preflight', label: 'Toggle Preflight Panel', combo: 'Ctrl+Alt+Shift+F', category: 'File', run: () => app.openPanel('preflight') },
    { id: 'file.shortcuts', label: 'Keyboard Shortcuts', combo: 'Ctrl+K', category: 'File', run: () => app.openShortcutsModal() },
    { id: 'file.help', label: 'Help & Honest Limits', combo: 'F1', category: 'File', run: () => app.openHelpModal() },
    { id: 'edit.undo', label: 'Undo', combo: 'Ctrl+Z', category: 'Edit', run: () => app.undo() },
    { id: 'edit.redo', label: 'Redo', combo: 'Ctrl+Shift+Z', category: 'Edit', run: () => app.redo() },
    { id: 'edit.redoAlt', label: 'Redo (Alt)', combo: 'Ctrl+Y', category: 'Edit', run: () => app.redo() },
    { id: 'edit.copy', label: 'Copy Selection', combo: 'Ctrl+C', category: 'Edit', run: () => app.copySelection() },
    { id: 'edit.cut', label: 'Cut Selection', combo: 'Ctrl+X', category: 'Edit', run: () => app.cutSelection() },
    { id: 'edit.paste', label: 'Paste', combo: 'Ctrl+V', category: 'Edit', run: () => app.pasteSelection(false) },
    { id: 'edit.pasteInPlace', label: 'Paste in Place', combo: 'Ctrl+Alt+Shift+V', category: 'Edit', run: () => app.pasteSelection(true) },
    { id: 'edit.duplicate', label: 'Duplicate Selection', combo: 'Ctrl+Alt+D', category: 'Edit', run: () => app.duplicateSelection() },
    { id: 'edit.delete', label: 'Delete Selection', combo: 'Delete', category: 'Edit', run: () => app.deleteSelection() },
    { id: 'edit.backspace', label: 'Delete Selection (Backspace)', combo: 'Backspace', category: 'Edit', run: () => app.deleteSelection() },
    { id: 'edit.selectAll', label: 'Select All on Spread', combo: 'Ctrl+A', category: 'Edit', run: () => app.selectAllOnSpread() },
    { id: 'edit.deselect', label: 'Deselect All', combo: 'Escape', category: 'Edit', run: () => app.deselectAll() },
    { id: 'edit.find', label: 'Find & Change', combo: 'Ctrl+F', category: 'Edit', run: () => app.openPanel('find') },
    { id: 'edit.stepRepeat', label: 'Step & Repeat (+0.25 in)', combo: 'Ctrl+Alt+U', category: 'Edit', run: () => app.duplicateSelection(18, 18) },
    { id: 'obj.group', label: 'Group', combo: 'Ctrl+G', category: 'Object', run: () => app.groupSelection() },
    { id: 'obj.ungroup', label: 'Ungroup', combo: 'Ctrl+Shift+G', category: 'Object', run: () => app.ungroupSelection() },
    { id: 'obj.lock', label: 'Lock / Unlock Frame', combo: 'Ctrl+L', category: 'Object', run: () => app.toggleLockSelection() },
    { id: 'obj.bringForward', label: 'Bring Forward', combo: 'Ctrl+]', category: 'Object', run: () => app.reorderSelection(1) },
    { id: 'obj.sendBackward', label: 'Send Backward', combo: 'Ctrl+[', category: 'Object', run: () => app.reorderSelection(-1) },
    { id: 'obj.bringFront', label: 'Bring to Front', combo: 'Ctrl+Shift+]', category: 'Object', run: () => app.reorderSelection(999) },
    { id: 'obj.sendBack', label: 'Send to Back', combo: 'Ctrl+Shift+[', category: 'Object', run: () => app.reorderSelection(-999) },
    { id: 'obj.swapFillStroke', label: 'Swap Fill & Stroke', combo: 'Shift+X', category: 'Object', run: () => app.swapFillStroke() },
    { id: 'obj.toggleFillStroke', label: 'Focus Fill / Stroke', combo: 'X', category: 'Object', run: () => app.swapFillStroke() },
    { id: 'obj.fitFill', label: 'Fit Picture Proportionally (Fill)', combo: 'Ctrl+Alt+Shift+C', category: 'Object', run: () => app.fitSelectedPicture('fill') },
    { id: 'obj.fitContent', label: 'Fit Picture Inside Frame', combo: 'Ctrl+Alt+E', category: 'Object', run: () => app.fitSelectedPicture('fit') },
    { id: 'obj.centerContent', label: 'Center Picture', combo: 'Shift+Ctrl+E', category: 'Object', run: () => app.fitSelectedPicture('center') },
    { id: 'obj.outlines', label: 'Convert Text to Outlines', combo: 'Ctrl+Shift+O', category: 'Object', run: () => app.convertSelectedTextToOutlines() },
    { id: 'obj.sliceV', label: 'Slice Panel Vertically', combo: 'Alt+Shift+V', category: 'Comics', run: () => app.sliceSelectedFrame('v') },
    { id: 'nudge.left', label: 'Nudge Left (1 pt)', combo: 'ArrowLeft', category: 'Move', run: () => app.nudge(-1, 0) },
    { id: 'nudge.right', label: 'Nudge Right (1 pt)', combo: 'ArrowRight', category: 'Move', run: () => app.nudge(1, 0) },
    { id: 'nudge.up', label: 'Nudge Up (1 pt)', combo: 'ArrowUp', category: 'Move', run: () => app.nudge(0, -1) },
    { id: 'nudge.down', label: 'Nudge Down (1 pt)', combo: 'ArrowDown', category: 'Move', run: () => app.nudge(0, 1) },
    { id: 'nudge.left10', label: 'Nudge Left ×10', combo: 'Shift+ArrowLeft', category: 'Move', run: () => app.nudge(-10, 0) },
    { id: 'nudge.right10', label: 'Nudge Right ×10', combo: 'Shift+ArrowRight', category: 'Move', run: () => app.nudge(10, 0) },
    { id: 'nudge.up10', label: 'Nudge Up ×10', combo: 'Shift+ArrowUp', category: 'Move', run: () => app.nudge(0, -10) },
    { id: 'nudge.down10', label: 'Nudge Down ×10', combo: 'Shift+ArrowDown', category: 'Move', run: () => app.nudge(0, 10) },
    { id: 'nudge.leftFine', label: 'Nudge Left ÷10', combo: 'Ctrl+Shift+ArrowLeft', category: 'Move', run: () => app.nudge(-0.1, 0) },
    { id: 'nudge.rightFine', label: 'Nudge Right ÷10', combo: 'Ctrl+Shift+ArrowRight', category: 'Move', run: () => app.nudge(0.1, 0) },
    { id: 'nudge.upFine', label: 'Nudge Up ÷10', combo: 'Ctrl+Shift+ArrowUp', category: 'Move', run: () => app.nudge(0, -0.1) },
    { id: 'nudge.downFine', label: 'Nudge Down ÷10', combo: 'Ctrl+Shift+ArrowDown', category: 'Move', run: () => app.nudge(0, 0.1) },
    { id: 'type.sizeUp', label: 'Increase Font Size', combo: 'Ctrl+Shift+>', category: 'Type', run: () => app.adjustSelectedTextStyle('size', 1) },
    { id: 'type.sizeDown', label: 'Decrease Font Size', combo: 'Ctrl+Shift+<', category: 'Type', run: () => app.adjustSelectedTextStyle('size', -1) },
    { id: 'type.leadUp', label: 'Increase Leading', combo: 'Alt+ArrowDown', category: 'Type', run: () => app.adjustSelectedTextStyle('leading', 1) },
    { id: 'type.leadDown', label: 'Decrease Leading', combo: 'Alt+ArrowUp', category: 'Type', run: () => app.adjustSelectedTextStyle('leading', -1) },
    { id: 'type.trackUp', label: 'Increase Tracking', combo: 'Alt+ArrowRight', category: 'Type', run: () => app.adjustSelectedTextStyle('tracking', 10) },
    { id: 'type.trackDown', label: 'Decrease Tracking', combo: 'Alt+ArrowLeft', category: 'Type', run: () => app.adjustSelectedTextStyle('tracking', -10) },
    { id: 'type.alignLeft', label: 'Align Left', combo: 'Ctrl+Shift+L', category: 'Type', run: () => app.setSelectedTextAlign('left') },
    { id: 'type.alignCenter', label: 'Align Center', combo: 'Ctrl+Shift+C', category: 'Type', run: () => app.setSelectedTextAlign('center') },
    { id: 'type.alignRight', label: 'Align Right', combo: 'Ctrl+Shift+R', category: 'Type', run: () => app.setSelectedTextAlign('right') },
    { id: 'type.alignJustify', label: 'Justify Left', combo: 'Ctrl+Shift+J', category: 'Type', run: () => app.setSelectedTextAlign('justify-left') },
    { id: 'type.alignFull', label: 'Justify Full', combo: 'Ctrl+Shift+F', category: 'Type', run: () => app.setSelectedTextAlign('justify-full') },
    { id: 'view.preview', label: 'Toggle Preview Mode', combo: 'W', category: 'View', run: () => app.togglePreview() },
    { id: 'view.comicGuides', label: 'Toggle Bleed/Trim/Safe', combo: 'Shift+W', category: 'View', run: () => app.toggleComicGuides() },
    { id: 'view.panels', label: 'Hide / Show Panels', combo: 'Tab', category: 'View', run: () => app.togglePanels() },
    { id: 'view.fitPage', label: 'Fit Page in Window', combo: 'Ctrl+0', category: 'View', run: () => app.fitSpread() },
    { id: 'view.fitSpread', label: 'Fit Spread in Window', combo: 'Ctrl+Alt+0', category: 'View', run: () => app.fitSpread() },
    { id: 'view.actual', label: 'Actual Size (100%)', combo: 'Ctrl+1', category: 'View', run: () => app.setZoom(1) },
    { id: 'view.zoomIn', label: 'Zoom In', combo: 'Ctrl+=', category: 'View', run: () => app.setZoom(app.state.zoom * 1.25) },
    { id: 'view.zoomOut', label: 'Zoom Out', combo: 'Ctrl+-', category: 'View', run: () => app.setZoom(app.state.zoom / 1.25) },
    { id: 'view.guides', label: 'Toggle Guides', combo: 'Ctrl+;', category: 'View', run: () => app.toggleGuides() },
    { id: 'view.rulers', label: 'Toggle Rulers', combo: 'Ctrl+R', category: 'View', run: () => app.toggleRulers() },
    { id: 'view.nextPage', label: 'Next Spread', combo: 'PageDown', category: 'View', run: () => app.goSpread(app.state.currentSpreadIndex + 1) },
    { id: 'view.prevPage', label: 'Previous Spread', combo: 'PageUp', category: 'View', run: () => app.goSpread(app.state.currentSpreadIndex - 1) },
    { id: 'panel.swatches', label: 'Swatches Panel', combo: 'F5', category: 'Panels', run: () => app.openPanel('swatches') },
    { id: 'panel.layers', label: 'Layers Panel', combo: 'F7', category: 'Panels', run: () => app.openPanel('layers') },
    { id: 'panel.styles', label: 'Paragraph Styles Panel', combo: 'F11', category: 'Panels', run: () => app.openPanel('styles') },
    { id: 'panel.pages', label: 'Pages Panel', combo: 'F12', category: 'Panels', run: () => app.openPanel('pages') }
  ];
}

// Helper: Ramer-Douglas-Peucker simplification for Pencil tool
function simplifyPolyline(pts, eps = 2.5) {
  if (pts.length <= 2) return pts.slice();
  const first = pts[0], last = pts[pts.length - 1];
  let maxDist = 0, idx = 0;
  const dx = last.x - first.x, dy = last.y - first.y;
  const lenSq = dx * dx + dy * dy;
  for (let i = 1; i < pts.length - 1; i++) {
    let d;
    if (lenSq < 1e-6) {
      d = Math.hypot(pts[i].x - first.x, pts[i].y - first.y);
    } else {
      const t = clamp(((pts[i].x - first.x) * dx + (pts[i].y - first.y) * dy) / lenSq, 0, 1);
      d = Math.hypot(pts[i].x - (first.x + t * dx), pts[i].y - (first.y + t * dy));
    }
    if (d > maxDist) { maxDist = d; idx = i; }
  }
  if (maxDist > eps) {
    const left = simplifyPolyline(pts.slice(0, idx + 1), eps);
    const right = simplifyPolyline(pts.slice(idx), eps);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

// ----------------------------------------------------------------------------
// Main Application Controller
// ----------------------------------------------------------------------------
class TorStudioApp {
  constructor() {
    this.doc = new TorDocument({ w: 6.625, h: 10.25, pages: 1, facing: false, bleed: 0.125 });
    this.undoMgr = new UndoManager(250);
    this.undoMgr.reset(this.doc.takeSnapshot());
    this.fileHandle = null;
    this.clipboard = [];
    this.textClipboard = '';
    this.activeScriptItem = null;
    this.autosaveTimer = null;
    this._typingBurstTimer = null;
    this._typingBurstActive = false;
    this._lastClickTime = 0;
    this._clickCount = 0;
    this._lastClickPt = null;
    this._relinkFrameId = null;

    this.state = {
      doc: this.doc,
      tool: 'select',
      prevToolBeforeSpace: null,
      balloonShape: 'speech-oval',
      currentSpreadIndex: 0,
      selectedIds: [],
      editingTextFrameId: null,
      caretIndex: 0,
      selAnchor: 0,
      selectedAnchorIdx: -1,
      refPoint: 'mc',
      gradientType: 'linear',
      eyedropperSample: null,
      threadingFromId: null,
      placeQueue: [],
      gutterPt: 9,
      panelGridRows: 2,
      panelGridCols: 2,
      zoom: 0.85,
      panX: 60,
      panY: 44,
      unit: 'in',
      previewMode: false,
      showGuides: true,
      showRulers: true,
      showComicGuides: true,
      showBaselineGrid: false,
      snap: true,
      smartGuides: [],
      marqueeRect: null,
      penDraftPoints: null,
      penDraftPageId: null,
      pencilDraftPoints: null,
      pencilDraftPageId: null,
      scissorsLine: null,
      gradientDrag: null,
      activePanel: 'properties',
      panelsVisible: true,
      theme: 'dark',
      pointer: { x: 0, y: 0 },
      dirty: false,
      lastSavedAt: null
    };

    this.drag = null;
    this.shortcuts = buildShortcutRegistry(this);
    this._loadCustomShortcuts();
    this.canvas = null;
    this.renderer = null;
  }

  _loadCustomShortcuts() {
    try {
      const saved = JSON.parse(localStorage.getItem('tor_designs_shortcuts_v1') || '{}');
      for (const s of this.shortcuts) {
        if (saved[s.id]) s.combo = saved[s.id];
      }
    } catch (_) {}
  }

  _saveCustomShortcuts() {
    try {
      const map = {};
      for (const s of this.shortcuts) map[s.id] = s.combo;
      localStorage.setItem('tor_designs_shortcuts_v1', JSON.stringify(map));
    } catch (_) {}
  }

  async init() {
    const vb = document.getElementById('version-badge'); if (vb) vb.textContent = 'v' + TOR_VERSION; // one version string
    await FontRegistry.initBuiltins();
    this.canvas = document.getElementById('studio-canvas');
    this.els = { canvas: this.canvas };
    this.renderer = new StudioRenderer(this.canvas, this.state);
    this._bindTopBar();
    this._buildToolbar();
    this._buildPanelTabs();
    this._bindCanvasEvents();
    this._bindKeyboard();
    this._bindFileInputs();
    this._resizeCanvas();
    window.addEventListener('resize', () => this._resizeCanvas());

    const rec = await AutosaveStore.load();
    if (rec && rec.bytes) {
      this._showRecoveryBanner(rec);
    }

    this.fitSpread();
    this.refreshAllUI();
    return true;
  }

  _showRecoveryBanner(rec) {
    const bar = document.getElementById('top-banner');
    if (!bar) return;
    const when = new Date(rec.savedAt || Date.now()).toLocaleTimeString();
    bar.innerHTML = `
      <span>Unsaved autosave found for <strong>${xmlEscape(rec.title || 'Untitled')}</strong> (${when}).</span>
      <button class="btn small primary" id="btn-recover-now">Restore Autosave</button>
      <button class="btn small" id="btn-recover-no">Discard</button>
    `;
    bar.style.display = 'flex';
    document.getElementById('btn-recover-now').onclick = () => {
      TorDocument.openNative(rec.bytes.buffer || rec.bytes, rec.title || 'Recovered.tord').then(d => { this.doc = d; this.state.doc = d; this.undoMgr.reset(d.takeSnapshot()); this.state.currentSpreadIndex = 0; this.state.selectedIds = []; bar.style.display = 'none'; this.fitSpread(); this.refreshAllUI(); this.toast('Restored autosaved document.'); }); return;
      this.undoMgr.reset(this.doc.takeSnapshot());
      this.state.currentSpreadIndex = 0;
      this.state.selectedIds = [];
      bar.style.display = 'none';
      this.fitSpread();
      this.refreshAllUI();
      this.toast('Restored autosaved document.');
    };
    document.getElementById('btn-recover-no').onclick = async () => {
      await AutosaveStore.clear();
      bar.style.display = 'none';
    };
  }

  _resizeCanvas() {
    const wrap = document.getElementById('canvas-wrap');
    if (!wrap || !this.canvas) return;
    const r = wrap.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.canvas.style.width = r.width + 'px';
    this.canvas.style.height = r.height + 'px';
    this.render();
  }

  render() {
    if (this.renderer) {
      this.state.textSelAnchor = this.state.selAnchor;
      this.state.textSelFocus = this.state.caretIndex;
      this.renderer.state = this.state;
      this.renderer.render();
    }
  }

  refreshAllUI() {
    this._renderToolbarState();
    this._renderContextBar();
    this._renderActivePanel();
    this._renderStatusBar();
    this.render();
  }

  toast(msg, isError = false) {
    const el = document.getElementById('toast-msg');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (isError ? ' err' : '');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { el.className = 'toast'; }, 3200);
  }

  commitEdit() {
    this._endTypingBurst();
    this.doc.invalidateLayout();
    this.undoMgr.push(this.doc.takeSnapshot());
    this.state.dirty = true;
    this._scheduleAutosave();
    this.refreshAllUI();
  }

  _endTypingBurst() {
    if (this._typingBurstTimer) {
      clearTimeout(this._typingBurstTimer);
      this._typingBurstTimer = null;
    }
    this._typingBurstActive = false;
  }

  _commitTypingChar() {
    this.doc.invalidateLayout();
    const snap = this.doc.takeSnapshot();
    if (!this._typingBurstActive) {
      this.undoMgr.push(snap);
      this._typingBurstActive = true;
    } else {
      this.undoMgr.replaceTop(snap);
    }
    this.state.dirty = true;
    clearTimeout(this._typingBurstTimer);
    this._typingBurstTimer = setTimeout(() => { this._typingBurstActive = false; }, 750);
    this._scheduleAutosave();
    this.render();
    this._renderStatusBar();
  }

  _scheduleAutosave() {
    clearTimeout(this.autosaveTimer);
    this.autosaveTimer = setTimeout(() => {
      AutosaveStore.save(this.doc);
      this.state.lastSavedAt = Date.now();
      this._renderStatusBar();
    }, 350);
  }

  undo() {
    this._endTypingBurst();
    const snap = this.undoMgr.undo();
    if (!snap) return;
    this.doc.restoreSnapshot(snap);
    this.state.selectedIds = this.state.selectedIds.filter(id => !!this.doc.getFrameById(id));
    if (this.state.editingTextFrameId && !this.doc.getFrameById(this.state.editingTextFrameId)) {
      this.state.editingTextFrameId = null;
    } else if (this.state.editingTextFrameId) {
      const f = this.doc.getFrameById(this.state.editingTextFrameId);
      const st = f && this.doc.stories[f.storyId];
      const len = st ? st.text.length : 0;
      this.state.caretIndex = clamp(this.state.caretIndex, 0, len);
      this.state.selAnchor = this.state.caretIndex;
    }
    this._scheduleAutosave();
    this.refreshAllUI();
  }

  redo() {
    this._endTypingBurst();
    const snap = this.undoMgr.redo();
    if (!snap) return;
    this.doc.restoreSnapshot(snap);
    this._scheduleAutosave();
    this.refreshAllUI();
  }

  // ---- Top Bar & Menus ----
  _bindTopBar() {
    document.getElementById('btn-new').onclick = () => this.openNewDocModal();
    document.getElementById('btn-open').onclick = () => this.triggerOpenFile();
    document.getElementById('btn-sample').onclick = () => this.loadSampleComic();
    document.getElementById('btn-save').onclick = () => this.saveNativeDialog();
    document.getElementById('btn-place').onclick = () => this.triggerPlacePicture();
    document.getElementById('btn-export-pdf').onclick = () => this.openExportModal();
    document.getElementById('btn-export-idml').onclick = () => this.exportIdmlDialog();
    document.getElementById('btn-theme').onclick = () => this.toggleTheme();
    document.getElementById('btn-shortcuts').onclick = () => this.openShortcutsModal();
    document.getElementById('btn-help').onclick = () => this.openHelpModal();
  }

  toggleTheme() {
    this.state.theme = this.state.theme === 'dark' ? 'light' : 'dark';
    document.body.setAttribute('data-theme', this.state.theme);
    this.render();
  }

  _buildToolbar() {
    const bar = document.getElementById('left-toolbar');
    bar.innerHTML = '';
    for (const t of TOOL_DEFS) {
      const btn = document.createElement('button');
      btn.className = 'tool-btn';
      btn.dataset.tool = t.id;
      btn.title = `${t.name} (${t.key})`;
      btn.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16">${t.icon}</svg>`;
      btn.onclick = () => this.setTool(t.id);
      bar.appendChild(btn);
    }
  }

  _renderToolbarState() {
    const bar = document.getElementById('left-toolbar');
    if (!bar) return;
    for (const btn of bar.querySelectorAll('.tool-btn')) {
      btn.classList.toggle('active', btn.dataset.tool === this.state.tool);
    }
  }

  setTool(id) {
    if (this.state.tool === 'pen' && id !== 'pen' && this.state.penDraftPoints) {
      this._finishPenDraft(false);
    }
    this.state.tool = id;
    if (id !== 'type') {
      this._endTypingBurst();
      this.state.editingTextFrameId = null;
    }
    if (id !== 'select') {
      this.state.threadingFromId = null;
    }
    if (id !== 'direct') {
      this.state.selectedAnchorIdx = -1;
    }
    this._renderToolbarState();
    this._renderContextBar();
    this._renderStatusBar();
    this.render();
  }

  _buildPanelTabs() {
    const tabs = document.getElementById('panel-tabs');
    tabs.innerHTML = '';
    for (const p of PANEL_DEFS) {
      const btn = document.createElement('button');
      btn.className = 'panel-tab';
      btn.dataset.panel = p.id;
      btn.textContent = p.label;
      btn.title = p.key ? `${p.label} (${p.key})` : p.label;
      btn.onclick = () => this.openPanel(p.id);
      tabs.appendChild(btn);
    }
  }

  openPanel(id) {
    this.state.activePanel = id;
    this.state.panelsVisible = true;
    document.getElementById('right-dock').classList.remove('hidden');
    this._renderActivePanel();
  }

  togglePanels() {
    this.state.panelsVisible = !this.state.panelsVisible;
    document.getElementById('right-dock').classList.toggle('hidden', !this.state.panelsVisible);
    this._resizeCanvas();
  }

  // ---- Transform Reference Point Helpers ----
  _getRefPointCoords(f) {
    const rp = this.state.refPoint || 'mc';
    const rx = rp[1] === 'l' ? f.x : (rp[1] === 'r' ? f.x + f.w : f.x + f.w / 2);
    const ry = rp[0] === 't' ? f.y : (rp[0] === 'b' ? f.y + f.h : f.y + f.h / 2);
    return { x: rx, y: ry };
  }

  _rotateFrameAbout(f, newAngleDeg, pivotX, pivotY) {
    const oldDeg = f.rotation || 0;
    const dRad = (newAngleDeg - oldDeg) * Math.PI / 180;
    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;
    const dx = cx - pivotX, dy = cy - pivotY;
    const ncx = pivotX + dx * Math.cos(dRad) - dy * Math.sin(dRad);
    const ncy = pivotY + dx * Math.sin(dRad) + dy * Math.cos(dRad);
    f.x = ncx - f.w / 2;
    f.y = ncy - f.h / 2;
    f.rotation = newAngleDeg;
    if (f.kind === 'GraphicLine' && f.points && f.points.length >= 2) {
      // points are relative to (f.x, f.y)
      const absPts = f.points.map(p => ({ x: f.x + p.x, y: f.y + p.y }));
      const rotPts = absPts.map(p => ({
        x: pivotX + (p.x - pivotX) * Math.cos(dRad) - (p.y - pivotY) * Math.sin(dRad),
        y: pivotY + (p.x - pivotX) * Math.sin(dRad) + (p.y - pivotY) * Math.cos(dRad)
      }));
      const minX = Math.min(...rotPts.map(p => p.x)), minY = Math.min(...rotPts.map(p => p.y));
      const maxX = Math.max(...rotPts.map(p => p.x)), maxY = Math.max(...rotPts.map(p => p.y));
      f.x = minX; f.y = minY; f.w = Math.max(1, maxX - minX); f.h = Math.max(1, maxY - minY);
      f.points = rotPts.map(p => ({ x: p.x - minX, y: p.y - minY }));
    }
  }

  _scaleFrameAbout(f, sx, sy, pivotX, pivotY, orig) {
    const base = orig || f;
    f.w = Math.max(4, base.w * sx);
    f.h = Math.max(4, base.h * sy);
    f.x = pivotX + (base.x - pivotX) * sx;
    f.y = pivotY + (base.y - pivotY) * sy;
    if (base.localW) f.localW = Math.max(4, base.localW * sx);
    if (base.localH) f.localH = Math.max(4, base.localH * sy);
    if (base.points && base.points.length) {
      f.points = base.points.map(p => ({
        x: p.x * sx,
        y: p.y * sy,
        in: p.in ? { x: p.in.x * sx, y: p.in.y * sy } : undefined,
        out: p.out ? { x: p.out.x * sx, y: p.out.y * sy } : undefined
      }));
    }
  }

  // ---- Context Bar (top strip) ----
  _renderContextBar() {
    const bar = document.getElementById('context-bar');
    if (!bar) return;
    const f = this.getPrimarySelection();
    const u = this.state.unit;
    const fmt = (pt) => formatUnit(pt, u);
    const refGrid = ['tl','tc','tr','ml','mc','mr','bl','bc','br'].map(k =>
      `<button class="ref-dot ${this.state.refPoint === k ? 'active' : ''}" data-ref="${k}" title="Reference point: ${k.toUpperCase()}"></button>`
    ).join('');
    const p0 = this.doc.pages[0] || { w: 477, h: 738 };

    let html = `<span class="ctx-tag">${xmlEscape(TOOL_DEFS.find(t => t.id === this.state.tool)?.name || '')}</span>`;
    if (this.state.placeQueue.length > 0) {
      html += `<span class="ctx-tag" style="background:#d97706;color:#fff">Place Queue: ${this.state.placeQueue.length} (${xmlEscape(this.state.placeQueue[0].name)})</span>`;
    }
    if (this.state.threadingFromId) {
      html += `<span class="ctx-tag" style="background:#dc2626;color:#fff">Threading: click target frame or drag new frame</span>`;
    }
    if (f) {
      html += `
        <div class="ref-grid" title="Transform Reference Point (9-point proxy)">${refGrid}</div>
        <label class="ctx-field">X<input id="ctx-x" value="${fmt(f.x)}" /></label>
        <label class="ctx-field">Y<input id="ctx-y" value="${fmt(f.y)}" /></label>
        <label class="ctx-field">W<input id="ctx-w" value="${fmt(f.w)}" /></label>
        <label class="ctx-field">H<input id="ctx-h" value="${fmt(f.h)}" /></label>
        <label class="ctx-field">Rot°<input id="ctx-rot" value="${(f.rotation || 0).toFixed(1)}" style="width:46px" /></label>
        <label class="ctx-field">Scale%<input id="ctx-scale" value="100" style="width:46px" title="Apply scale % about reference point" /></label>
        <label class="ctx-field">Stroke<input id="ctx-sw" value="${f.strokeWeight || 0}" style="width:42px" /></label>
        <label class="ctx-field">Op%<input id="ctx-op" value="${Math.round((f.opacity ?? 1) * 100)}" style="width:42px" /></label>
      `;
    } else {
      html += `<span class="ctx-muted">Spread ${this.state.currentSpreadIndex + 1} / ${this.doc.getSpreads().length} · ${fmt(p0.w)} × ${fmt(p0.h)} ${u}</span>`;
    }
    if (this.state.tool === 'balloon') {
      html += `
        <label class="ctx-field">Shape
          <select id="ctx-balloon-shape">
            ${['speech-oval','speech-rounded','thought','burst','whisper','caption'].map(s =>
              `<option value="${s}" ${this.state.balloonShape === s ? 'selected' : ''}>${s}</option>`
            ).join('')}
          </select>
        </label>
      `;
    }
    if (this.state.tool === 'gradient') {
      html += `
        <label class="ctx-field">Type
          <select id="ctx-grad-type">
            <option value="linear" ${this.state.gradientType === 'linear' ? 'selected' : ''}>Linear</option>
            <option value="radial" ${this.state.gradientType === 'radial' ? 'selected' : ''}>Radial</option>
          </select>
        </label>
      `;
    }
    html += `
      <div class="ctx-spacer"></div>
      <label class="ctx-field">Units
        <select id="ctx-unit">
          ${['in','mm','pt','pica','px'].map(un => `<option value="${un}" ${u === un ? 'selected' : ''}>${un}</option>`).join('')}
        </select>
      </label>
      <label class="ctx-check"><input type="checkbox" id="ctx-snap" ${this.state.snap ? 'checked' : ''} />Snap</label>
      <label class="ctx-check"><input type="checkbox" id="ctx-guides" ${this.state.showGuides ? 'checked' : ''} />Guides</label>
      <label class="ctx-check"><input type="checkbox" id="ctx-preview" ${this.state.previewMode ? 'checked' : ''} />Preview (W)</label>
    `;
    bar.innerHTML = html;

    bar.querySelectorAll('.ref-dot').forEach(btn => {
      btn.onclick = () => {
        this.state.refPoint = btn.dataset.ref;
        this._renderContextBar();
      };
    });

    if (f) {
      const bindNum = (id, setter) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.onchange = () => { setter(el.value); this.commitEdit(); };
      };
      bindNum('ctx-x', v => { const n = parseUnit(v, u); if (n !== null) f.x = n; });
      bindNum('ctx-y', v => { const n = parseUnit(v, u); if (n !== null) f.y = n; });
      bindNum('ctx-w', v => {
        const n = parseUnit(v, u);
        if (n !== null && n > 1) {
          const pv = this._getRefPointCoords(f);
          this._scaleFrameAbout(f, n / Math.max(1, f.w), 1, pv.x, pv.y);
        }
      });
      bindNum('ctx-h', v => {
        const n = parseUnit(v, u);
        if (n !== null && n > 1) {
          const pv = this._getRefPointCoords(f);
          this._scaleFrameAbout(f, 1, n / Math.max(1, f.h), pv.x, pv.y);
        }
      });
      bindNum('ctx-rot', v => {
        const n = parseFloat(v);
        if (Number.isFinite(n)) {
          const pv = this._getRefPointCoords(f);
          this._rotateFrameAbout(f, n, pv.x, pv.y);
        }
      });
      bindNum('ctx-scale', v => {
        const pct = parseFloat(v);
        if (Number.isFinite(pct) && pct > 1 && pct !== 100) {
          const s = pct / 100;
          const pv = this._getRefPointCoords(f);
          this._scaleFrameAbout(f, s, s, pv.x, pv.y);
        }
      });
      bindNum('ctx-sw', v => { const n = parseFloat(v); if (Number.isFinite(n)) f.strokeWeight = Math.max(0, n); });
      bindNum('ctx-op', v => { const n = parseFloat(v); if (Number.isFinite(n)) f.opacity = clamp(n / 100, 0, 1); });
    }
    const bs = document.getElementById('ctx-balloon-shape');
    if (bs) bs.onchange = () => { this.state.balloonShape = bs.value; };
    const gt = document.getElementById('ctx-grad-type');
    if (gt) gt.onchange = () => { this.state.gradientType = gt.value; };
    document.getElementById('ctx-unit').onchange = (e) => { this.state.unit = e.target.value; this.refreshAllUI(); };
    document.getElementById('ctx-snap').onchange = (e) => { this.state.snap = e.target.checked; this.render(); };
    document.getElementById('ctx-guides').onchange = (e) => { this.state.showGuides = e.target.checked; this.render(); };
    document.getElementById('ctx-preview').onchange = (e) => { this.state.previewMode = e.target.checked; this.render(); };
  }

  _renderStatusBar() {
    const bar = document.getElementById('status-bar');
    if (!bar) return;
    const pf = this.doc.preflight(false);
    const errCount = pf.filter(i => i.severity === 'error').length;
    const warnCount = pf.filter(i => i.severity === 'warning').length;
    const dotColor = errCount > 0 ? '#ef4444' : (warnCount > 0 ? '#f59e0b' : '#22c55e');
    const pfText = errCount > 0 ? `${errCount} error(s)` : (warnCount > 0 ? `${warnCount} warning(s)` : 'No errors');
    const u = this.state.unit;
    const saved = this.state.lastSavedAt ? `Autosaved ${new Date(this.state.lastSavedAt).toLocaleTimeString()}` : 'Ready';
    const editInfo = this.state.editingTextFrameId
      ? ` · Editing text (caret ${this.state.caretIndex}${this.state.selAnchor !== this.state.caretIndex ? `, sel ${Math.abs(this.state.caretIndex - this.state.selAnchor)}` : ''})`
      : '';

    bar.innerHTML = `
      <span class="st-item"><strong>${xmlEscape(this.doc.title)}</strong>${this.state.dirty ? ' *' : ''}${editInfo}</span>
      <span class="st-item">Spread ${this.state.currentSpreadIndex + 1} of ${this.doc.getSpreads().length}</span>
      <span class="st-item">Zoom ${Math.round(this.state.zoom * 100)}%</span>
      <span class="st-item">X ${formatUnit(this.state.pointer.x, u)} · Y ${formatUnit(this.state.pointer.y, u)} ${u}</span>
      <button class="st-preflight" id="st-pf-btn"><span class="pf-dot" style="background:${dotColor}"></span>Preflight: ${pfText}</button>
      <span class="st-spacer"></span>
      <span class="st-item muted">${saved}</span>
    `;
    const btn = document.getElementById('st-pf-btn');
    if (btn) btn.onclick = () => this.openPanel('preflight');
  }

  // ---- Snapping Engine (C6 / R10) ----
  _computeSnap(pl, rect, excludeIds = []) {
    if (!this.state.snap || !pl) return { dx: 0, dy: 0, guides: [] };
    const page = pl.page;
    const thresh = 6 / Math.max(0.2, this.state.zoom); // 6 screen px in pt
    const m = this.doc.margins || { top: 18, bottom: 18, inside: 18, outside: 18 };
    const mLeft = m.inside != null ? m.inside : 18;
    const mRight = m.outside != null ? m.outside : 18;
    const xTargets = [
      { v: 0 }, { v: page.w / 2 }, { v: page.w },
      { v: mLeft }, { v: page.w - mRight }
    ];
    const yTargets = [
      { v: 0 }, { v: page.h / 2 }, { v: page.h },
      { v: m.top }, { v: page.h - m.bottom }
    ];
    for (const g of (this.doc.guides || [])) {
      if (g.pageId && g.pageId !== page.id) continue;
      if (g.orientation === 'v') xTargets.push({ v: g.posPt });
      else yTargets.push({ v: g.posPt });
    }
    for (const o of this.doc.frames) {
      if (o.pageId !== page.id || excludeIds.includes(o.id)) continue;
      xTargets.push({ v: o.x }, { v: o.x + o.w / 2 }, { v: o.x + o.w });
      yTargets.push({ v: o.y }, { v: o.y + o.h / 2 }, { v: o.y + o.h });
    }

    const xEdges = [rect.x, rect.x + rect.w / 2, rect.x + rect.w];
    const yEdges = [rect.y, rect.y + rect.h / 2, rect.y + rect.h];

    let bestDx = 0, bestXDist = thresh + 1, snapXPos = null;
    for (const xe of xEdges) {
      for (const xt of xTargets) {
        const d = Math.abs(xt.v - xe);
        if (d <= thresh && d < bestXDist) {
          bestXDist = d; bestDx = xt.v - xe; snapXPos = xt.v;
        }
      }
    }
    let bestDy = 0, bestYDist = thresh + 1, snapYPos = null;
    for (const ye of yEdges) {
      for (const yt of yTargets) {
        const d = Math.abs(yt.v - ye);
        if (d <= thresh && d < bestYDist) {
          bestYDist = d; bestDy = yt.v - ye; snapYPos = yt.v;
        }
      }
    }
    const guides = [];
    if (snapXPos !== null) guides.push({ orientation: 'v', pos: pl.x + snapXPos });
    if (snapYPos !== null) guides.push({ orientation: 'h', pos: pl.y + snapYPos });
    return { dx: bestDx, dy: bestDy, guides };
  }

  // ---- Canvas Pointer & Hit Testing ----
  _canvasPt(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  _pageAtScreen(sx, sy) {
    this.renderer.computeSpreadLayout();
    const [dx, dy] = this.renderer.screenToDoc(sx, sy);
    const pl = this.renderer.hitPage(dx, dy);
    if (!pl) return null;
    return { pl, dx, dy, px: dx - pl.x, py: dy - pl.y };
  }

  _hitTestFrame(pl, px, py) {
    const frames = this.doc.frames.filter(f => f.pageId === pl.page.id);
    for (let i = frames.length - 1; i >= 0; i--) {
      const f = frames[i];
      const layer = this.doc.layers.find(l => l.id === f.layerId);
      if (layer && !layer.visible) continue;
      let tx = px, ty = py;
      if (f.rotation) {
        const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
        const rad = -(f.rotation * Math.PI / 180);
        const dx = px - cx, dy = py - cy;
        tx = cx + dx * Math.cos(rad) - dy * Math.sin(rad);
        ty = cy + dx * Math.sin(rad) + dy * Math.cos(rad);
      }
      if (f.kind === 'GraphicLine') {
        const p1 = (f.points && f.points[0]) ? { x: f.x + f.points[0].x, y: f.y + f.points[0].y } : { x: f.x, y: f.y };
        const p2 = (f.points && f.points[1]) ? { x: f.x + f.points[1].x, y: f.y + f.points[1].y } : { x: f.x + f.w, y: f.y + f.h };
        const dx = p2.x - p1.x, dy = p2.y - p1.y;
        const lenSq = dx * dx + dy * dy;
        const t = lenSq > 1e-4 ? clamp(((px - p1.x) * dx + (py - p1.y) * dy) / lenSq, 0, 1) : 0;
        const dist = Math.hypot(px - (p1.x + t * dx), py - (p1.y + t * dy));
        if (dist <= 6 / this.state.zoom) return f;
      } else if (tx >= f.x && tx <= f.x + f.w && ty >= f.y && ty <= f.y + f.h) {
        return f;
      }
    }
    return null;
  }

  _hitTestHandle(f, px, py) {
    const tol = 7 / this.state.zoom;
    const handles = [
      { id: 'nw', x: f.x, y: f.y },
      { id: 'n', x: f.x + f.w / 2, y: f.y },
      { id: 'ne', x: f.x + f.w, y: f.y },
      { id: 'e', x: f.x + f.w, y: f.y + f.h / 2 },
      { id: 'se', x: f.x + f.w, y: f.y + f.h },
      { id: 's', x: f.x + f.w / 2, y: f.y + f.h },
      { id: 'sw', x: f.x, y: f.y + f.h },
      { id: 'w', x: f.x, y: f.y + f.h / 2 }
    ];
    for (const h of handles) {
      if (Math.abs(px - h.x) <= tol && Math.abs(py - h.y) <= tol) return h.id;
    }
    return null;
  }

  _hitTestOversetPort(f, px, py) {
    if (!f || !f.storyId) return false;
    const lay = this.doc.layoutStory(f.storyId);
    if (!lay.overset) return false;
    const portX = f.x + f.w;
    const portY = f.y + f.h - 10;
    const tol = 10 / this.state.zoom;
    return Math.abs(px - portX) <= tol && Math.abs(py - portY) <= tol;
  }

  _ensurePoints(f) {
    if (f.points && f.points.length >= 2) return f.points;
    f.points = [
      { x: 0, y: 0 },
      { x: f.w, y: 0 },
      { x: f.w, y: f.h },
      { x: 0, y: f.h }
    ];
    if (f.kind === 'Rectangle') f.kind = 'Polygon';
    return f.points;
  }

  _syncBoundsFromPoints(f) {
    if (!f.points || !f.points.length) return;
    const absPts = f.points.map(p => ({
      x: f.x + p.x, y: f.y + p.y,
      in: p.in ? { x: f.x + p.in.x, y: f.y + p.in.y } : undefined,
      out: p.out ? { x: f.x + p.out.x, y: f.y + p.out.y } : undefined
    }));
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of absPts) {
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
    }
    f.x = minX; f.y = minY;
    f.w = Math.max(2, maxX - minX);
    f.h = Math.max(2, maxY - minY);
    f.points = absPts.map(p => ({
      x: p.x - minX, y: p.y - minY,
      in: p.in ? { x: p.in.x - minX, y: p.in.y - minY } : undefined,
      out: p.out ? { x: p.out.x - minX, y: p.out.y - minY } : undefined
    }));
  }

  _finishPenDraft(closed = false) {
    const pts = this.state.penDraftPoints;
    const pageId = this.state.penDraftPageId;
    this.state.penDraftPoints = null;
    this.state.penDraftPageId = null;
    if (!pts || pts.length < 2) { this.render(); return; }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
    }
    const f = this.doc.addFramePt({
      pageId,
      x: minX, y: minY,
      w: Math.max(4, maxX - minX), h: Math.max(4, maxY - minY),
      kind: 'Polygon',
      fill: closed ? '[Paper]' : '[None]',
      stroke: '[Black]',
      strokeWeight: 1.5
    });
    f.points = pts.map(p => ({
      x: p.x - minX, y: p.y - minY,
      in: p.in ? { x: p.in.x - minX, y: p.in.y - minY } : undefined,
      out: p.out ? { x: p.out.x - minX, y: p.out.y - minY } : undefined
    }));
    f.closedPath = closed;
    this.state.selectedIds = [f.id];
    this.commitEdit();
  }

  _bindCanvasEvents() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      const pt = this._canvasPt(e);
      const hit = this._pageAtScreen(pt.x, pt.y);
      if (!hit) return;
      const { pl, dx, dy, px, py } = hit;

      // Track double/triple click
      const now = Date.now();
      if (this._lastClickPt && Math.hypot(pt.x - this._lastClickPt.x, pt.y - this._lastClickPt.y) < 6 && now - this._lastClickTime < 450) {
        this._clickCount = (this._clickCount % 3) + 1;
      } else {
        this._clickCount = 1;
      }
      this._lastClickTime = now;
      this._lastClickPt = pt;

      // C6: Drag-out ruler guides
      if (this.state.showRulers && !this.state.previewMode) {
        if (pt.y <= 20 && pt.x > 20) {
          const g = { pageId: pl.page.id, orientation: 'h', posPt: py };
          this.doc.guides.push(g);
          this.drag = { type: 'ruler-guide', pl, guide: g };
          this.render();
          return;
        }
        if (pt.x <= 20 && pt.y > 20) {
          const g = { pageId: pl.page.id, orientation: 'v', posPt: px };
          this.doc.guides.push(g);
          this.drag = { type: 'ruler-guide', pl, guide: g };
          this.render();
          return;
        }
      }

      // C7: Multi-file Place Queue (one click per file)
      if (this.state.placeQueue.length > 0) {
        const nextFile = this.state.placeQueue.shift();
        const existing = this._hitTestFrame(pl, px, py);
        const target = (existing && existing.subKind === 'picture')
          ? existing
          : this.doc.addFramePt({ pageId: pl.page.id, x: px, y: py, w: 180, h: 180, kind: 'picture', fill: '[None]', stroke: '[None]', strokeWeight: 0 });
        this.doc.placePicture(target.id, nextFile.buffer, nextFile.name).then(() => {
          this.state.selectedIds = [target.id];
          this.commitEdit();
          this.toast(`Placed ${nextFile.name}${this.state.placeQueue.length ? ` (${this.state.placeQueue.length} left)` : ''}`);
        }).catch(err => this.toast(err.message, true));
        return;
      }

      // Hand / Middle mouse pan
      if (this.state.tool === 'hand' || e.button === 1) {
        this.drag = { type: 'pan', sx: pt.x, sy: pt.y, panX: this.state.panX, panY: this.state.panY };
        return;
      }

      // Zoom tool
      if (this.state.tool === 'zoom') {
        const factor = e.altKey ? 0.75 : 1.35;
        this.setZoom(this.state.zoom * factor, pt.x, pt.y);
        return;
      }

      // C5: Active threading click/drag
      if (this.state.threadingFromId) {
        const fromId = this.state.threadingFromId;
        this.state.threadingFromId = null;
        const target = this._hitTestFrame(pl, px, py);
        if (target && target.id !== fromId && target.kind === 'TextFrame') {
          this.doc.linkFrames(fromId, target.id);
          this.state.selectedIds = [target.id];
          this.commitEdit();
          this.toast('Threaded text frames.');
          return;
        }
        const nf = this.doc.addFramePt({ pageId: pl.page.id, x: px, y: py, w: 120, h: 90, kind: 'text', fill: '[None]', stroke: '[None]', strokeWeight: 0 });
        this.doc.linkFrames(fromId, nf.id);
        this.state.selectedIds = [nf.id];
        this.drag = { type: 'create', frame: nf, ox: px, oy: py, pl };
        this.render();
        return;
      }

      // Script-to-balloon click placement
      if (this.activeScriptItem) {
        const item = this.activeScriptItem;
        const isSfx = item.type === 'sfx'; // P1: sound effects are bare lettering; balloons take the parsed shape
        const f = this.doc.addFramePt({
          pageId: pl.page.id,
          x: px - 80, y: py - 36, w: 160, h: isSfx ? 48 : 72,
          kind: isSfx ? 'text' : 'balloon',
          balloonShape: item.balloonShape || 'speech-oval',
          fill: isSfx ? '[None]' : (item.type === 'caption' ? 'Warm Caption' : '[Paper]'),
          stroke: isSfx ? '[None]' : '[Black]', strokeWeight: isSfx ? 0 : 1.5,
          text: item.text
        });
        this.doc.setStoryStyle(f.id, isSfx
          ? { family: 'Comic Neue', style: 'Bold Italic', size: 28, leading: 'auto', align: 'center', fill: 'Accent Pink', hyphenate: false }
          : { family: 'Comic Neue', style: 'Bold', size: 10, leading: 12, align: 'center' });
        this.activeScriptItem.placed = true;
        this.activeScriptItem = null;
        this.state.selectedIds = [f.id];
        this.commitEdit();
        this.toast(`Placed ${item.type === 'dialogue' ? item.speaker + "'s balloon" : (isSfx ? 'sound effect' : item.type)}`);
        return;
      }

      // C3: Pen Tool (Bézier drawing)
      if (this.state.tool === 'pen') {
        if (!this.state.penDraftPoints) {
          this.state.penDraftPageId = pl.page.id;
          this.state.penDraftPoints = [{ x: px, y: py, in: null, out: null }];
          this.drag = { type: 'pen-handle', ptIdx: 0, pl };
          this.render();
          return;
        }
        const pts = this.state.penDraftPoints;
        const first = pts[0];
        if (pts.length >= 2 && Math.hypot(px - first.x, py - first.y) <= 8 / this.state.zoom) {
          this._finishPenDraft(true);
          return;
        }
        pts.push({ x: px, y: py, in: null, out: null });
        this.drag = { type: 'pen-handle', ptIdx: pts.length - 1, pl };
        this.render();
        return;
      }

      // C3: Pencil Tool (smoothed freehand)
      if (this.state.tool === 'pencil') {
        this.state.pencilDraftPageId = pl.page.id;
        this.state.pencilDraftPoints = [{ x: px, y: py }];
        this.drag = { type: 'pencil', pl };
        this.render();
        return;
      }

      // C4: Eyedropper Tool
      if (this.state.tool === 'eyedropper') {
        const hitF = this._hitTestFrame(pl, px, py);
        if (!hitF) return;
        const sel = this.getPrimarySelection();
        const sampleFrom = (src) => {
          const st = src.storyId ? this.doc.stories[src.storyId] : null;
          return {
            fill: src.fill,
            stroke: src.stroke,
            strokeWeight: src.strokeWeight,
            opacity: src.opacity,
            gradient: src.gradient ? deepClone(src.gradient) : null,
            textStyle: st ? deepClone(st.style) : null
          };
        };
        const applySample = (dst, smp) => {
          dst.fill = smp.fill;
          dst.stroke = smp.stroke;
          dst.strokeWeight = smp.strokeWeight;
          dst.opacity = smp.opacity;
          dst.gradient = smp.gradient ? deepClone(smp.gradient) : null;
          if (smp.textStyle && dst.storyId) {
            this.doc.setStoryStyle(dst.id, smp.textStyle);
          }
        };
        if (sel && sel.id !== hitF.id && !e.altKey) {
          const smp = sampleFrom(hitF);
          this.state.eyedropperSample = smp;
          applySample(sel, smp);
          this.commitEdit();
          this.toast('Copied style to selected frame.');
        } else if (this.state.eyedropperSample && e.shiftKey) {
          applySample(hitF, this.state.eyedropperSample);
          this.commitEdit();
          this.toast('Applied sampled style.');
        } else {
          this.state.eyedropperSample = sampleFrom(hitF);
          this.state.selectedIds = [hitF.id];
          this.refreshAllUI();
          this.toast('Sampled style.');
        }
        return;
      }

      // C4: Gradient Tool
      if (this.state.tool === 'gradient') {
        let target = this.getPrimarySelection();
        const hitF = this._hitTestFrame(pl, px, py);
        if (hitF) { target = hitF; this.state.selectedIds = [hitF.id]; }
        if (!target) return;
        this.state.gradientDrag = { frameId: target.id, x1: dx, y1: dy, x2: dx, y2: dy, px1: px, py1: py, px2: px, py2: py };
        this.drag = { type: 'gradient', frame: target, pl };
        this.render();
        return;
      }

      // D1: Scissors / Arbitrary-Line Panel Cut
      if (this.state.tool === 'scissors') {
        this.state.scissorsLine = { pageId: pl.page.id, x1: dx, y1: dy, x2: dx, y2: dy, px1: px, py1: py, px2: px, py2: py };
        this.drag = { type: 'scissors', pl };
        this.render();
        return;
      }

      // C2: Rotate Tool
      if (this.state.tool === 'rotate') {
        let f = this.getPrimarySelection();
        const hitF = this._hitTestFrame(pl, px, py);
        if (!f && hitF) { f = hitF; this.state.selectedIds = [hitF.id]; }
        if (!f || f.locked) return;
        const pv = this._getRefPointCoords(f);
        const startAng = Math.atan2(py - pv.y, px - pv.x) * 180 / Math.PI;
        this.drag = {
          type: 'rotate', frame: f, pl, pivot: pv,
          startAng, origRot: f.rotation || 0,
          origSnap: deepClone(f)
        };
        this.render();
        return;
      }

      // C2: Scale Tool
      if (this.state.tool === 'scale') {
        let f = this.getPrimarySelection();
        const hitF = this._hitTestFrame(pl, px, py);
        if (!f && hitF) { f = hitF; this.state.selectedIds = [hitF.id]; }
        if (!f || f.locked) return;
        const pv = this._getRefPointCoords(f);
        const startDist = Math.max(8, Math.hypot(px - pv.x, py - pv.y));
        const startDx = Math.abs(px - pv.x) || 20;
        const startDy = Math.abs(py - pv.y) || 20;
        this.drag = {
          type: 'scale', frame: f, pl, pivot: pv,
          startDist, startDx, startDy,
          origSnap: deepClone(f)
        };
        this.render();
        return;
      }

      // C2: Free Transform Tool
      if (this.state.tool === 'transform') {
        let f = this.getPrimarySelection();
        const hitF = this._hitTestFrame(pl, px, py);
        if (hitF && (!f || !this.state.selectedIds.includes(hitF.id))) {
          f = hitF; this.state.selectedIds = [hitF.id];
        }
        if (!f || f.locked) return;
        const handle = this._hitTestHandle(f, px, py);
        if (handle) {
          this.drag = { type: 'resize', frame: f, handle, ox: px, oy: py, orig: { x: f.x, y: f.y, w: f.w, h: f.h }, origSnap: deepClone(f), pl };
        } else {
          const pad = 18 / this.state.zoom;
          const inside = px >= f.x && px <= f.x + f.w && py >= f.y && py <= f.y + f.h;
          const nearOut = !inside && px >= f.x - pad && px <= f.x + f.w + pad && py >= f.y - pad && py <= f.y + f.h + pad;
          if (nearOut) {
            const pv = this._getRefPointCoords(f);
            const startAng = Math.atan2(py - pv.y, px - pv.x) * 180 / Math.PI;
            this.drag = { type: 'rotate', frame: f, pl, pivot: pv, startAng, origRot: f.rotation || 0, origSnap: deepClone(f) };
          } else if (inside) {
            this.drag = { type: 'move', ox: px, oy: py, pl, frames: [{ f, x: f.x, y: f.y, orig: deepClone(f) }] };
          }
        }
        this.refreshAllUI();
        return;
      }

      // C3 & C7: Direct Selection Tool (anchor points, handles, picture pan)
      if (this.state.tool === 'direct') {
        let f = this.getPrimarySelection();
        const tol = 8 / this.state.zoom;
        if (f && !f.locked && !f.imageAssetId) {
          const pts = this._ensurePoints(f);
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            if (p.in && Math.hypot(px - (f.x + p.in.x), py - (f.y + p.in.y)) <= tol) {
              this.state.selectedAnchorIdx = i;
              this.drag = { type: 'direct-handle', frame: f, idx: i, which: 'in', pl };
              this.render();
              return;
            }
            if (p.out && Math.hypot(px - (f.x + p.out.x), py - (f.y + p.out.y)) <= tol) {
              this.state.selectedAnchorIdx = i;
              this.drag = { type: 'direct-handle', frame: f, idx: i, which: 'out', pl };
              this.render();
              return;
            }
          }
          for (let i = 0; i < pts.length; i++) {
            if (Math.hypot(px - (f.x + pts[i].x), py - (f.y + pts[i].y)) <= tol) {
              if (e.altKey && pts.length > 2) {
                pts.splice(i, 1);
                this._syncBoundsFromPoints(f);
                this.commitEdit();
                return;
              }
              this.state.selectedAnchorIdx = i;
              this.drag = { type: 'direct-point', frame: f, idx: i, ox: px, oy: py, origPt: deepClone(pts[i]), origX: f.x, origY: f.y, pl };
              this.render();
              return;
            }
          }
          if (e.shiftKey) {
            let bestIdx = -1, bestD = tol;
            for (let i = 0; i < pts.length; i++) {
              const a = { x: f.x + pts[i].x, y: f.y + pts[i].y };
              const nb = pts[(i + 1) % pts.length];
              const b = { x: f.x + nb.x, y: f.y + nb.y };
              const ddx = b.x - a.x, ddy = b.y - a.y, l2 = ddx * ddx + ddy * ddy;
              const t = l2 > 1e-4 ? clamp(((px - a.x) * ddx + (py - a.y) * ddy) / l2, 0, 1) : 0;
              const dist = Math.hypot(px - (a.x + t * ddx), py - (a.y + t * ddy));
              if (dist < bestD) { bestD = dist; bestIdx = i + 1; }
            }
            if (bestIdx >= 0) {
              pts.splice(bestIdx, 0, { x: px - f.x, y: py - f.y });
              this.state.selectedAnchorIdx = bestIdx;
              this._syncBoundsFromPoints(f);
              this.commitEdit();
              return;
            }
          }
        }
        const hitF = this._hitTestFrame(pl, px, py);
        if (hitF) {
          this.state.selectedIds = [hitF.id];
          this.state.selectedAnchorIdx = -1;
          if (hitF.imageAssetId && !hitF.locked) {
            this.drag = {
              type: 'image-pan', frame: hitF, ox: px, oy: py,
              origOx: hitF.imageOffsetX || 0, origOy: hitF.imageOffsetY || 0, pl
            };
          } else if (!hitF.locked) {
            const pts = this._ensurePoints(hitF);
            for (let i = 0; i < pts.length; i++) {
              if (Math.hypot(px - (hitF.x + pts[i].x), py - (hitF.y + pts[i].y)) <= tol) {
                this.state.selectedAnchorIdx = i;
                this.drag = { type: 'direct-point', frame: hitF, idx: i, ox: px, oy: py, origPt: deepClone(pts[i]), origX: hitF.x, origY: hitF.y, pl };
                break;
              }
            }
          }
          this.refreshAllUI();
        } else {
          this.state.selectedIds = [];
          this.state.selectedAnchorIdx = -1;
          this.refreshAllUI();
        }
        return;
      }

      // C1: Type Tool
      if (this.state.tool === 'type') {
        const hitF = this._hitTestFrame(pl, px, py);
        if (hitF && hitF.kind === 'TextFrame') {
          this._enterTextEdit(hitF, px, py, this._clickCount, e.shiftKey);
          if (this._clickCount === 1) {
            this.drag = { type: 'text-select', frame: hitF, pl };
          }
          return;
        }
        if (hitF && (hitF.kind === 'GraphicLine' || hitF.kind === 'Polygon' || hitF.kind === 'Oval')) {
          hitF.typeOnPath = true;
          if (!hitF.storyId) this.doc.setFrameText(hitF.id, 'Type on a path');
          this._enterTextEdit(hitF, px, py, 1, false);
          this.commitEdit();
          return;
        }
        const f = this.doc.addFramePt({ pageId: pl.page.id, x: px, y: py, w: 12, h: 12, kind: 'text', fill: '[None]', stroke: '[None]', strokeWeight: 0 });
        this.state.selectedIds = [f.id];
        this.drag = { type: 'create', frame: f, ox: px, oy: py, pl, enterTextAfter: true };
        this.render();
        return;
      }

      // Selection Tool (V)
      if (this.state.tool === 'select') {
        const primary = this.getPrimarySelection();
        if (primary && this._hitTestOversetPort(primary, px, py)) {
          this.state.threadingFromId = primary.id;
          this._renderContextBar();
          this.toast('Click another text frame or drag to thread overset text.');
          return;
        }
        if (primary && !primary.locked && primary.balloon && primary.balloon.tails && primary.balloon.tails.length) {
          const tolT = 10 / this.state.zoom;
          for (let ti = 0; ti < primary.balloon.tails.length; ti++) {
            const tl = primary.balloon.tails[ti];
            if (Math.hypot(px - (primary.x + tl.tipX), py - (primary.y + tl.tipY)) <= tolT) {
              this.drag = { type: 'balloon-tail', frame: primary, tailIdx: ti, pl };
              return;
            }
          }
        }
        if (primary && !primary.locked) {
          const handle = this._hitTestHandle(primary, px, py);
          if (handle) {
            this.drag = {
              type: 'resize', frame: primary, handle, ox: px, oy: py,
              orig: { x: primary.x, y: primary.y, w: primary.w, h: primary.h },
              origSnap: deepClone(primary), pl
            };
            return;
          }
        }
        const hitF = this._hitTestFrame(pl, px, py);
        if (hitF) {
          if (this._clickCount === 2 && hitF.kind === 'TextFrame') {
            this.state.tool = 'type';
            this._enterTextEdit(hitF, px, py, 1, false);
            return;
          }
          if (this._clickCount === 2 && hitF.imageAssetId) {
            this.drag = {
              type: 'image-pan', frame: hitF, ox: px, oy: py,
              origOx: hitF.imageOffsetX || 0, origOy: hitF.imageOffsetY || 0, pl
            };
            this.toast('Dragging picture inside frame.');
            return;
          }
          if (e.shiftKey) {
            const idx = this.state.selectedIds.indexOf(hitF.id);
            if (idx >= 0) this.state.selectedIds.splice(idx, 1);
            else this.state.selectedIds.push(hitF.id);
          } else if (!this.state.selectedIds.includes(hitF.id)) {
            this.state.selectedIds = [hitF.id];
          }
          this.state.editingTextFrameId = null;
          const moving = this.state.selectedIds.map(id => this.doc.getFrameById(id)).filter(x => x && !x.locked);
          if (moving.length > 0) {
            this.drag = {
              type: 'move', ox: px, oy: py, pl,
              frames: moving.map(f => ({ f, x: f.x, y: f.y, orig: deepClone(f) }))
            };
          }
          this.refreshAllUI();
          return;
        }
        // D1: Check gutter between two adjacent panels
        if (typeof this.doc.findGutterAt === 'function') {
          const gut = this.doc.findGutterAt(pl.page.id, px, py, 20);
          if (gut) {
            this.drag = {
              type: 'gutter-drag', gutter: gut, ox: px, oy: py, pl,
              origA: { x: gut.first.x, y: gut.first.y, w: gut.first.w, h: gut.first.h },
              origB: { x: gut.second.x, y: gut.second.y, w: gut.second.w, h: gut.second.h }
            };
            return;
          }
        }
        // C6: Marquee selection
        this.state.selectedIds = [];
        this.state.editingTextFrameId = null;
        this.state.marqueeRect = { x: dx, y: dy, w: 0, h: 0, px, py };
        this.drag = { type: 'marquee', ox: px, oy: py, odx: dx, ody: dy, pl };
        this.refreshAllUI();
        return;
      }

      // Drawing tools: rect, rect-frame, oval, polygon, line, balloon, panel-grid
      const toolKindMap = {
        'rect': 'rect', 'rect-frame': 'picture', 'oval': 'oval', 'polygon': 'polygon',
        'line': 'line', 'balloon': 'balloon', 'panel-grid': 'panel-grid'
      };
      const kind = toolKindMap[this.state.tool];
      if (kind === 'panel-grid') {
        this.drag = { type: 'panel-grid', ox: px, oy: py, odx: dx, ody: dy, pl };
        this.state.marqueeRect = { x: dx, y: dy, w: 0, h: 0 };
        this.render();
        return;
      }
      if (kind) {
        const f = this.doc.addFramePt({
          pageId: pl.page.id, x: px, y: py, w: 4, h: 4, kind,
          fill: kind === 'balloon' ? '[Paper]' : '[None]',
          stroke: '[Black]',
          strokeWeight: kind === 'balloon' ? 1.5 : 1,
          balloonShape: kind === 'balloon' ? this.state.balloonShape : undefined
        });
        if (kind === 'line') {
          f.points = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
        }
        this.state.selectedIds = [f.id];
        this.drag = { type: 'create', frame: f, ox: px, oy: py, pl };
        this.render();
      }
    });

    c.addEventListener('pointermove', (e) => {
      const pt = this._canvasPt(e);
      const hit = this._pageAtScreen(pt.x, pt.y);
      if (hit) {
        this.state.pointer.x = hit.px;
        this.state.pointer.y = hit.py;
      }
      if (!this.drag) {
        this._renderStatusBar();
        return;
      }
      const d = this.drag;
      if (d.type === 'pan') {
        this.state.panX = d.panX + (pt.x - d.sx);
        this.state.panY = d.panY + (pt.y - d.sy);
        this.render();
        return;
      }
      const [dxDoc, dyDoc] = this.renderer.screenToDoc(pt.x, pt.y);
      const pl = d.pl || (hit && hit.pl);
      if (!pl) return;
      const px = dxDoc - pl.x;
      const py = dyDoc - pl.y;

      if (d.type === 'ruler-guide') {
        d.guide.posPt = d.guide.orientation === 'h' ? py : px;
        this.render();
        return;
      }
      if (d.type === 'move') {
        const rawDx = px - d.ox, rawDy = py - d.oy;
        const first = d.frames[0];
        const cand = { x: first.x + rawDx, y: first.y + rawDy, w: first.f.w, h: first.f.h };
        const excludeIds = d.frames.map(it => it.f.id);
        const snap = this._computeSnap(pl, cand, excludeIds);
        const dx = rawDx + snap.dx;
        const dy = rawDy + snap.dy;
        this.state.smartGuides = snap.guides;
        for (const it of d.frames) {
          it.f.x = it.x + dx;
          it.f.y = it.y + dy;
        }
        this.doc.invalidateLayout();
        this.render();
        return;
      }
      if (d.type === 'resize') {
        const f = d.frame, o = d.orig;
        let nx = o.x, ny = o.y, nw = o.w, nh = o.h;
        const dx = px - d.ox, dy = py - d.oy;
        if (d.handle.includes('e')) nw = Math.max(8, o.w + dx);
        if (d.handle.includes('s')) nh = Math.max(8, o.h + dy);
        if (d.handle.includes('w')) { nx = Math.min(o.x + o.w - 8, o.x + dx); nw = o.x + o.w - nx; }
        if (d.handle.includes('n')) { ny = Math.min(o.y + o.h - 8, o.y + dy); nh = o.y + o.h - ny; }
        if (e.shiftKey) {
          const r = o.w / Math.max(1, o.h);
          nh = nw / r;
        }
        if (d.origSnap && d.origSnap.points) {
          const sx = nw / Math.max(1, o.w), sy = nh / Math.max(1, o.h);
          this._scaleFrameAbout(f, sx, sy, o.x, o.y, d.origSnap);
        }
        f.x = nx; f.y = ny; f.w = nw; f.h = nh;
        this.doc.invalidateLayout();
        this.render();
        return;
      }
      if (d.type === 'create') {
        const f = d.frame;
        if (f.kind === 'GraphicLine') {
          const minX = Math.min(d.ox, px), minY = Math.min(d.oy, py);
          f.x = minX; f.y = minY;
          f.w = Math.max(1, Math.abs(px - d.ox)); f.h = Math.max(1, Math.abs(py - d.oy));
          f.points = [{ x: d.ox - minX, y: d.oy - minY }, { x: px - minX, y: py - minY }];
        } else {
          f.x = Math.min(d.ox, px); f.y = Math.min(d.oy, py);
          f.w = Math.max(4, Math.abs(px - d.ox)); f.h = Math.max(4, Math.abs(py - d.oy));
          if (e.shiftKey) { const s = Math.max(f.w, f.h); f.w = s; f.h = s; }
        }
        this.render();
        return;
      }
      if (d.type === 'marquee' || d.type === 'panel-grid') {
        this.state.marqueeRect = {
          x: Math.min(d.odx, dxDoc), y: Math.min(d.ody, dyDoc),
          w: Math.abs(dxDoc - d.odx), h: Math.abs(dyDoc - d.ody),
          px: Math.min(d.ox, px), py: Math.min(d.oy, py),
          pw: Math.abs(px - d.ox), ph: Math.abs(py - d.oy)
        };
        this.render();
        return;
      }
      if (d.type === 'rotate') {
        const curAng = Math.atan2(py - d.pivot.y, px - d.pivot.x) * 180 / Math.PI;
        let nextRot = d.origRot + (curAng - d.startAng);
        if (e.shiftKey) nextRot = Math.round(nextRot / 15) * 15;
        Object.assign(d.frame, deepClone(d.origSnap));
        this._rotateFrameAbout(d.frame, nextRot, d.pivot.x, d.pivot.y);
        this.doc.invalidateLayout();
        this.render();
        return;
      }
      if (d.type === 'scale') {
        const curDist = Math.max(4, Math.hypot(px - d.pivot.x, py - d.pivot.y));
        let sx = clamp(curDist / d.startDist, 0.1, 10);
        let sy = sx;
        if (e.altKey) {
          sx = clamp(Math.abs(px - d.pivot.x) / d.startDx, 0.1, 10);
          sy = clamp(Math.abs(py - d.pivot.y) / d.startDy, 0.1, 10);
        }
        this._scaleFrameAbout(d.frame, sx, sy, d.pivot.x, d.pivot.y, d.origSnap);
        this.doc.invalidateLayout();
        this.render();
        return;
      }
      if (d.type === 'pen-handle') {
        const p = this.state.penDraftPoints && this.state.penDraftPoints[d.ptIdx];
        if (p && Math.hypot(px - p.x, py - p.y) > 3) {
          p.out = { x: px, y: py };
          p.in = { x: 2 * p.x - px, y: 2 * p.y - py };
          this.render();
        }
        return;
      }
      if (d.type === 'pencil') {
        if (this.state.pencilDraftPoints) {
          const pts = this.state.pencilDraftPoints;
          const last = pts[pts.length - 1];
          if (Math.hypot(px - last.x, py - last.y) >= 2) {
            pts.push({ x: px, y: py });
            this.render();
          }
        }
        return;
      }
      if (d.type === 'direct-point') {
        const pts = d.frame.points;
        const p = pts[d.idx];
        const dx = px - d.ox, dy = py - d.oy;
        p.x = (d.origX - d.frame.x) + d.origPt.x + dx;
        p.y = (d.origY - d.frame.y) + d.origPt.y + dy;
        if (d.origPt.in) p.in = { x: (d.origX - d.frame.x) + d.origPt.in.x + dx, y: (d.origY - d.frame.y) + d.origPt.in.y + dy };
        if (d.origPt.out) p.out = { x: (d.origX - d.frame.x) + d.origPt.out.x + dx, y: (d.origY - d.frame.y) + d.origPt.out.y + dy };
        this._syncBoundsFromPoints(d.frame);
        this.render();
        return;
      }
      if (d.type === 'direct-handle') {
        const p = d.frame.points[d.idx];
        p[d.which] = { x: px - d.frame.x, y: py - d.frame.y };
        if (!e.altKey) {
          const other = d.which === 'in' ? 'out' : 'in';
          if (p[other]) {
            p[other] = { x: 2 * p.x - p[d.which].x, y: 2 * p.y - p[d.which].y };
          }
        }
        this.render();
        return;
      }
      if (d.type === 'image-pan') {
        d.frame.imageOffsetX = d.origOx + (px - d.ox);
        d.frame.imageOffsetY = d.origOy + (py - d.oy);
        this.render();
        return;
      }
      if (d.type === 'scissors') {
        if (this.state.scissorsLine) {
          this.state.scissorsLine.x2 = dxDoc;
          this.state.scissorsLine.y2 = dyDoc;
          this.state.scissorsLine.px2 = px;
          this.state.scissorsLine.py2 = py;
          this.render();
        }
        return;
      }
      if (d.type === 'gradient') {
        if (this.state.gradientDrag) {
          this.state.gradientDrag.x2 = dxDoc;
          this.state.gradientDrag.y2 = dyDoc;
          this.state.gradientDrag.px2 = px;
          this.state.gradientDrag.py2 = py;
          this.render();
        }
        return;
      }
      if (d.type === 'gutter-drag') {
        const g = d.gutter;
        if (g.orientation === 'v') {
          const delta = clamp(px - d.ox, -(d.origA.w - 20), d.origB.w - 20);
          g.first.w = d.origA.w + delta;
          g.second.x = d.origB.x + delta;
          g.second.w = d.origB.w - delta;
        } else {
          const delta = clamp(py - d.oy, -(d.origA.h - 20), d.origB.h - 20);
          g.first.h = d.origA.h + delta;
          g.second.y = d.origB.y + delta;
          g.second.h = d.origB.h - delta;
        }
        this.doc.invalidateLayout();
        this.render();
        return;
      }
      if (d.type === 'balloon-tail') {
        const tl = d.frame.balloon.tails[d.tailIdx];
        tl.tipX = px - d.frame.x;
        tl.tipY = py - d.frame.y;
        this.render();
        return;
      }
      if (d.type === 'text-select') {
        const idx = this._hitTestCaretInFrame(d.frame, px, py);
        this.state.caretIndex = idx;
        this.render();
        return;
      }
    });

    c.addEventListener('pointerup', () => {
      if (!this.drag) return;
      const d = this.drag;
      this.drag = null;
      this.state.smartGuides = [];

      if (d.type === 'pan' || d.type === 'pen-handle' || d.type === 'text-select') {
        this.render();
        return;
      }
      if (d.type === 'marquee') {
        const mr = this.state.marqueeRect;
        this.state.marqueeRect = null;
        if (mr && (mr.pw > 3 || mr.ph > 3)) {
          this.state.selectedIds = this.doc.frames
            .filter(f => f.pageId === d.pl.page.id && f.x + f.w >= mr.px && f.x <= mr.px + mr.pw && f.y + f.h >= mr.py && f.y <= mr.py + mr.ph)
            .map(f => f.id);
        }
        this.refreshAllUI();
        return;
      }
      if (d.type === 'panel-grid') {
        const mr = this.state.marqueeRect;
        this.state.marqueeRect = null;
        if (mr && mr.pw > 10 && mr.ph > 10) {
          const rows = this.state.panelGridRows || 2;
          const cols = this.state.panelGridCols || 2;
          const gut = this.state.gutterPt || 9;
          const cw = (mr.pw - gut * (cols - 1)) / cols;
          const ch = (mr.ph - gut * (rows - 1)) / rows;
          const created = [];
          for (let r = 0; r < rows; r++) {
            for (let col = 0; col < cols; col++) {
              const pf = this.doc.addFramePt({
                pageId: d.pl.page.id,
                x: mr.px + col * (cw + gut),
                y: mr.py + r * (ch + gut),
                w: cw, h: ch,
                kind: 'picture', fill: '[Paper]', stroke: '[Black]', strokeWeight: 1.5
              });
              created.push(pf.id);
            }
          }
          this.state.selectedIds = created;
          this.commitEdit();
        } else {
          this.render();
        }
        return;
      }
      if (d.type === 'pencil') {
        const pts = this.state.pencilDraftPoints;
        const pageId = this.state.pencilDraftPageId;
        this.state.pencilDraftPoints = null;
        this.state.pencilDraftPageId = null;
        if (pts && pts.length >= 2) {
          const simp = simplifyPolyline(pts, 2.5);
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          for (const p of simp) {
            minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
            maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
          }
          const pathPts = simp.map((p, i) => {
            const prev = simp[i - 1], next = simp[i + 1];
            let inp, outp;
            if (prev && next) {
              const tx = (next.x - prev.x) * 0.2;
              const ty = (next.y - prev.y) * 0.2;
              inp = { x: p.x - minX - tx, y: p.y - minY - ty };
              outp = { x: p.x - minX + tx, y: p.y - minY + ty };
            }
            return { x: p.x - minX, y: p.y - minY, in: inp, out: outp };
          });
          const f = this.doc.addFramePt({
            pageId,
            x: minX, y: minY, w: Math.max(4, maxX - minX), h: Math.max(4, maxY - minY),
            kind: 'Polygon', fill: '[None]', stroke: '[Black]', strokeWeight: 1.5
          });
          f.points = pathPts;
          f.closedPath = false;
          this.state.selectedIds = [f.id];
          this.commitEdit();
        } else {
          this.render();
        }
        return;
      }
      if (d.type === 'scissors') {
        const sl = this.state.scissorsLine;
        this.state.scissorsLine = null;
        if (sl && Math.hypot(sl.px2 - sl.px1, sl.py2 - sl.py1) > 6) {
          let slicedCount = 0;
          const pageFrames = this.doc.frames.filter(f => f.pageId === d.pl.page.id);
          const candidates = this.state.selectedIds.length
            ? pageFrames.filter(f => this.state.selectedIds.includes(f.id))
            : pageFrames.slice();
          for (const f of candidates) {
            if (f.locked) continue;
            const f2 = this.doc.sliceFrameByLine(f.id, sl.px1, sl.py1, sl.px2, sl.py2, this.state.gutterPt || 9);
            if (f2) {
              slicedCount++;
              this.state.selectedIds = [f.id, f2.id];
            }
          }
          if (slicedCount > 0) {
            this.commitEdit();
            this.toast(`Sliced ${slicedCount} panel(s) with ${this.state.gutterPt} pt gutter.`);
          } else {
            this.render();
          }
        } else {
          this.render();
        }
        return;
      }
      if (d.type === 'gradient') {
        const gd = this.state.gradientDrag;
        this.state.gradientDrag = null;
        if (gd && d.frame) {
          const f = d.frame;
          const nx1 = (gd.px1 - f.x) / Math.max(1, f.w);
          const ny1 = (gd.py1 - f.y) / Math.max(1, f.h);
          const nx2 = (gd.px2 - f.x) / Math.max(1, f.w);
          const ny2 = (gd.py2 - f.y) / Math.max(1, f.h);
          const swStart = (f.fill && f.fill !== '[None]') ? f.fill : 'Comic Yellow';
          const swEnd = swStart === '[Black]' ? '[Paper]' : '[Black]';
          f.gradient = {
            type: this.state.gradientType || 'linear',
            x1: nx1, y1: ny1,
            x2: Math.hypot(nx2 - nx1, ny2 - ny1) < 0.02 ? nx1 + 1 : nx2,
            y2: Math.hypot(nx2 - nx1, ny2 - ny1) < 0.02 ? ny1 : ny2,
            stops: [
              { offset: 0, swatch: swStart },
              { offset: 1, swatch: swEnd }
            ]
          };
          this.commitEdit();
          this.toast(`Applied ${f.gradient.type} gradient.`);
        } else {
          this.render();
        }
        return;
      }
      if (d.type === 'create') {
        const f = d.frame;
        if (f.kind !== 'GraphicLine' && f.w < 12 && f.h < 12) {
          f.w = 144; f.h = 90;
        }
        if (f.subKind === 'balloon') {
          this.doc.setFrameText(f.id, '');
          this.doc.setStoryStyle(f.id, { family: 'Comic Neue', style: 'Bold', size: 10, leading: 12, align: 'center' });
          d.enterTextAfter = true;
        } else if (f.kind === 'TextFrame' && !f.storyId) {
          this.doc.setFrameText(f.id, '');
        }
        this.commitEdit();
        if (d.enterTextAfter) {
          this._enterTextEdit(f, f.x + 4, f.y + 4, 1, false);
        }
        return;
      }
      this.commitEdit();
    });

    c.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const pt = this._canvasPt(e);
        this.setZoom(this.state.zoom * (e.deltaY < 0 ? 1.12 : 0.89), pt.x, pt.y);
      } else {
        this.state.panX -= e.deltaX;
        this.state.panY -= e.deltaY;
        this.render();
      }
    }, { passive: false });
  }

  // ---- C1: Full Text Editing Helpers ----
  _hitTestCaretInFrame(frame, px, py) {
    if (!frame || !frame.storyId) return 0;
    const lay = this.doc.layoutStory(frame.storyId);
    const story = this.doc.stories[frame.storyId];
    if (!story) return 0;
    if (typeof TextEngine.hitTestCaret === 'function') {
      return TextEngine.hitTestCaret(this.doc, frame.storyId, frame.id, px, py);
    }
    return story.text.length;
  }

  _enterTextEdit(frame, px, py, clickCount = 1, shiftKey = false) {
    if (!frame.storyId) this.doc.setFrameText(frame.id, '');
    const story = this.doc.stories[frame.storyId];
    const idx = this._hitTestCaretInFrame(frame, px, py);
    this.state.selectedIds = [frame.id];
    this.state.editingTextFrameId = frame.id;
    if (clickCount === 2) {
      const txt = story.text;
      let s = idx, en = idx;
      while (s > 0 && /\w/.test(txt[s - 1])) s--;
      while (en < txt.length && /\w/.test(txt[en])) en++;
      this.state.selAnchor = s;
      this.state.caretIndex = en;
    } else if (clickCount === 3) {
      const txt = story.text;
      let s = idx, en = idx;
      while (s > 0 && txt[s - 1] !== '\n') s--;
      while (en < txt.length && txt[en] !== '\n') en++;
      this.state.selAnchor = s;
      this.state.caretIndex = en;
    } else {
      this.state.caretIndex = idx;
      if (!shiftKey) this.state.selAnchor = idx;
    }
    this.refreshAllUI();
    setTimeout(() => { const i = document.getElementById('ime-input'); if (i && this.state.editingTextFrameId) i.focus({ preventScroll: true }); }, 0); // P7
  }

  _getTextSelectionRange() {
    const a = this.state.selAnchor ?? this.state.caretIndex;
    const b = this.state.caretIndex ?? 0;
    return { start: Math.min(a, b), end: Math.max(a, b) };
  }

  _replaceTextRange(story, start, end, insertStr, isTypingBurst = false) {
    const before = story.text.slice(0, start);
    const after = story.text.slice(end);
    story.text = before + insertStr + after;
    if (typeof TextEngine.adjustRangesOnEdit === 'function') {
      TextEngine.adjustRangesOnEdit(story, start, end - start, insertStr.length);
    }
    this.state.caretIndex = start + insertStr.length;
    this.state.selAnchor = this.state.caretIndex;
    if (isTypingBurst) this._commitTypingChar();
    else this.commitEdit();
  }

  _moveCaretWord(text, idx, dir) {
    let i = idx;
    if (dir < 0) {
      while (i > 0 && /\s/.test(text[i - 1])) i--;
      while (i > 0 && !/\s/.test(text[i - 1])) i--;
    } else {
      while (i < text.length && !/\s/.test(text[i])) i++;
      while (i < text.length && /\s/.test(text[i])) i++;
    }
    return i;
  }

  _moveCaretVertical(frame, story, idx, dir) {
    const lay = this.doc.layoutStory(frame.storyId);
    const lines = lay.lines;
    if (!lines || !lines.length) return idx;
    let curLine = 0;
    for (let i = 0; i < lines.length; i++) {
      if (idx >= lines[i].charStart && idx <= lines[i].charEnd) { curLine = i; break; }
    }
    const targetLine = clamp(curLine + dir, 0, lines.length - 1);
    const col = idx - lines[curLine].charStart;
    return clamp(lines[targetLine].charStart + col, lines[targetLine].charStart, lines[targetLine].charEnd);
  }

  /** P7: put text on the system clipboard; works from file:// too */
  _copyTextOut(s) {
    const i = document.getElementById('ime-input');
    if (!i) return;
    i.focus({ preventScroll: true });
    i.value = s; i.select();
    try { document.execCommand('copy'); } catch (err) { /* the in-app copy still works */ }
    i.value = '';
  }

  _handleTextEditKey(e) {
    const f = this.doc.getFrameById(this.state.editingTextFrameId);
    const story = f && this.doc.stories[f.storyId];
    if (!f || !story) { this.state.editingTextFrameId = null; return false; }

    const ctrl = e.ctrlKey || e.metaKey;
    const shift = e.shiftKey;
    const { start, end } = this._getTextSelectionRange();
    const len = story.text.length;

    if (e.key === 'Escape') {
      e.preventDefault();
      this._endTypingBurst();
      this.state.editingTextFrameId = null;
      this.setTool('select');
      return true;
    }
    if (ctrl && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (shift) this.redo(); else this.undo();
      return true;
    }
    if (ctrl && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      this.redo();
      return true;
    }
    if (ctrl && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      this._endTypingBurst();
      this.state.selAnchor = 0;
      this.state.caretIndex = len;
      this.render();
      return true;
    }
    if (ctrl && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      if (start !== end) {
        this.textClipboard = story.text.slice(start, end);
        this._copyTextOut(this.textClipboard); // P7
      }
      return true;
    }
    if (ctrl && e.key.toLowerCase() === 'x') {
      e.preventDefault();
      if (start !== end) {
        this.textClipboard = story.text.slice(start, end);
        this._copyTextOut(this.textClipboard); // P7
        this._replaceTextRange(story, start, end, '', false);
      }
      return true;
    }
    if (ctrl && e.key.toLowerCase() === 'v') {
      if (document.activeElement && document.activeElement.id === 'ime-input') return true; // P7: the paste event brings the real clipboard
      e.preventDefault();
      if (this.textClipboard) {
        this._replaceTextRange(story, start, end, this.textClipboard, false);
      } else if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(txt => {
          if (txt) this._replaceTextRange(story, start, end, txt, false);
        }).catch(() => {});
      }
      return true;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this._endTypingBurst();
      let next = (!shift && start !== end) ? start : (ctrl ? this._moveCaretWord(story.text, this.state.caretIndex, -1) : Math.max(0, this.state.caretIndex - 1));
      this.state.caretIndex = next;
      if (!shift) this.state.selAnchor = next;
      this.render(); this._renderStatusBar();
      return true;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      this._endTypingBurst();
      let next = (!shift && start !== end) ? end : (ctrl ? this._moveCaretWord(story.text, this.state.caretIndex, 1) : Math.min(len, this.state.caretIndex + 1));
      this.state.caretIndex = next;
      if (!shift) this.state.selAnchor = next;
      this.render(); this._renderStatusBar();
      return true;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      this._endTypingBurst();
      const next = this._moveCaretVertical(f, story, this.state.caretIndex, -1);
      this.state.caretIndex = next;
      if (!shift) this.state.selAnchor = next;
      this.render(); this._renderStatusBar();
      return true;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this._endTypingBurst();
      const next = this._moveCaretVertical(f, story, this.state.caretIndex, 1);
      this.state.caretIndex = next;
      if (!shift) this.state.selAnchor = next;
      this.render(); this._renderStatusBar();
      return true;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      this._endTypingBurst();
      let next = 0;
      if (!ctrl) {
        const lay = this.doc.layoutStory(f.storyId);
        const ln = lay.lines.find(l => this.state.caretIndex >= l.charStart && this.state.caretIndex <= l.charEnd);
        next = ln ? ln.charStart : 0;
      }
      this.state.caretIndex = next;
      if (!shift) this.state.selAnchor = next;
      this.render(); this._renderStatusBar();
      return true;
    }
    if (e.key === 'End') {
      e.preventDefault();
      this._endTypingBurst();
      let next = len;
      if (!ctrl) {
        const lay = this.doc.layoutStory(f.storyId);
        const ln = lay.lines.find(l => this.state.caretIndex >= l.charStart && this.state.caretIndex <= l.charEnd);
        next = ln ? ln.charEnd : len;
      }
      this.state.caretIndex = next;
      if (!shift) this.state.selAnchor = next;
      this.render(); this._renderStatusBar();
      return true;
    }

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (start !== end) {
        this._replaceTextRange(story, start, end, '', true);
      } else if (start > 0) {
        const delStart = ctrl ? this._moveCaretWord(story.text, start, -1) : start - 1;
        this._replaceTextRange(story, delStart, start, '', true);
      }
      return true;
    }
    if (e.key === 'Delete') {
      e.preventDefault();
      if (start !== end) {
        this._replaceTextRange(story, start, end, '', true);
      } else if (end < len) {
        const delEnd = ctrl ? this._moveCaretWord(story.text, end, 1) : end + 1;
        this._replaceTextRange(story, end, delEnd, '', true);
      }
      return true;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      this._replaceTextRange(story, start, end, shift ? '\u2028' : '\n', true); // P11: Shift+Enter
      return true;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      this._replaceTextRange(story, start, end, '\t', true);
      return true;
    }
    if (e.key.length === 1 && !ctrl && !e.altKey) {
      e.preventDefault();
      this._replaceTextRange(story, start, end, e.key, true);
      return true;
    }
    return false;
  }

  // ---- Keyboard Engine ----
  _bindKeyboard() {
    // P7: a hidden field catches text no plain keypress carries: accents, dead keys, input methods, and outside paste
    const ime = document.createElement('textarea');
    ime.id = 'ime-input'; ime.setAttribute('aria-hidden', 'true'); ime.tabIndex = -1; ime.autocomplete = 'off'; ime.spellcheck = false;
    document.body.appendChild(ime);
    const take = (s) => {
      const f = this.state.editingTextFrameId && this.doc.getFrameById(this.state.editingTextFrameId);
      const story = f && this.doc.stories[f.storyId];
      if (!story || !s) return;
      const { start, end } = this._getTextSelectionRange();
      this._replaceTextRange(story, start, end, s.replace(/\r\n?/g, '\n'), false);
    };
    ime.addEventListener('input', (e) => { if (!e.isComposing) { take(ime.value); ime.value = ''; } });
    ime.addEventListener('compositionend', () => { take(ime.value); ime.value = ''; });
    ime.addEventListener('paste', (e) => {
      e.preventDefault();
      take(e.clipboardData.getData('text/plain') || this.textClipboard || '');
    });
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if ((tag === 'input' || tag === 'textarea' || tag === 'select') && e.target.id !== 'ime-input') return;
      if (e.isComposing) return;

      if (this.state.penDraftPoints) {
        if (e.key === 'Enter') { e.preventDefault(); this._finishPenDraft(false); return; }
        if (e.key === 'Escape') { e.preventDefault(); this.state.penDraftPoints = null; this.render(); return; }
      }

      if (this.state.tool === 'direct' && this.state.selectedAnchorIdx >= 0 && (e.key === 'Delete' || e.key === 'Backspace')) {
        const f = this.getPrimarySelection();
        if (f && f.points && f.points.length > 2) {
          e.preventDefault();
          f.points.splice(this.state.selectedAnchorIdx, 1);
          this.state.selectedAnchorIdx = -1;
          this._syncBoundsFromPoints(f);
          this.commitEdit();
          return;
        }
      }

      if (e.code === 'Space' && !this.state.editingTextFrameId && !this.state.prevToolBeforeSpace) {
        e.preventDefault();
        this.state.prevToolBeforeSpace = this.state.tool;
        this.state.tool = 'hand';
        this._renderToolbarState();
        return;
      }

      if (this.state.editingTextFrameId) {
        if (this._handleTextEditKey(e)) return;
      }

      const combo = this._eventToCombo(e);
      const match = this.shortcuts.find(s => s.combo.toLowerCase() === combo.toLowerCase());
      if (match) {
        e.preventDefault();
        match.run();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' && this.state.prevToolBeforeSpace) {
        this.state.tool = this.state.prevToolBeforeSpace;
        this.state.prevToolBeforeSpace = null;
        this._renderToolbarState();
      }
    });
  }

  _eventToCombo(e) {
    const parts = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    let k = e.key;
    if (k === ' ') k = 'Space';
    if (k.length === 1) k = k.toUpperCase();
    parts.push(k);
    return parts.join('+');
  }

  // ---- Selection, Arrange, Align & Distribute ----
  getPrimarySelection() {
    if (!this.state.selectedIds.length) return null;
    return this.doc.getFrameById(this.state.selectedIds[0]);
  }

  selectAllOnSpread() {
    const spreads = this.doc.getSpreads();
    const sp = spreads[this.state.currentSpreadIndex] || spreads[0];
    if (!sp) return;
    const pids = new Set(sp.pages.map(p => p.id));
    this.state.selectedIds = this.doc.frames.filter(f => pids.has(f.pageId)).map(f => f.id);
    this.refreshAllUI();
  }

  deselectAll() {
    this.state.selectedIds = [];
    this.state.editingTextFrameId = null;
    this.state.threadingFromId = null;
    this.state.selectedAnchorIdx = -1;
    this.refreshAllUI();
  }

  alignSelection(mode) {
    const frames = this.state.selectedIds.map(id => this.doc.getFrameById(id)).filter(f => f && !f.locked);
    if (!frames.length) return;
    if (frames.length === 1) {
      const f = frames[0];
      const page = this.doc.getPageById(f.pageId);
      if (!page) return;
      const m = this.doc.margins || { top: 18, bottom: 18, inside: 18, outside: 18 };
      if (mode === 'left') f.x = m.inside;
      else if (mode === 'center-h') f.x = (page.w - f.w) / 2;
      else if (mode === 'right') f.x = page.w - m.outside - f.w;
      else if (mode === 'top') f.y = m.top;
      else if (mode === 'middle-v') f.y = (page.h - f.h) / 2;
      else if (mode === 'bottom') f.y = page.h - m.bottom - f.h;
      this.commitEdit();
      return;
    }
    const minX = Math.min(...frames.map(f => f.x));
    const maxX = Math.max(...frames.map(f => f.x + f.w));
    const midX = (minX + maxX) / 2;
    const minY = Math.min(...frames.map(f => f.y));
    const maxY = Math.max(...frames.map(f => f.y + f.h));
    const midY = (minY + maxY) / 2;

    if (mode === 'left') frames.forEach(f => { f.x = minX; });
    else if (mode === 'center-h') frames.forEach(f => { f.x = midX - f.w / 2; });
    else if (mode === 'right') frames.forEach(f => { f.x = maxX - f.w; });
    else if (mode === 'top') frames.forEach(f => { f.y = minY; });
    else if (mode === 'middle-v') frames.forEach(f => { f.y = midY - f.h / 2; });
    else if (mode === 'bottom') frames.forEach(f => { f.y = maxY - f.h; });
    else if (mode === 'dist-h' && frames.length >= 3) {
      const sorted = frames.slice().sort((a, b) => a.x - b.x);
      const totalW = sorted.reduce((s, f) => s + f.w, 0);
      const gap = (maxX - minX - totalW) / (sorted.length - 1);
      let cx = minX;
      for (const f of sorted) { f.x = cx; cx += f.w + gap; }
    } else if (mode === 'dist-v' && frames.length >= 3) {
      const sorted = frames.slice().sort((a, b) => a.y - b.y);
      const totalH = sorted.reduce((s, f) => s + f.h, 0);
      const gap = (maxY - minY - totalH) / (sorted.length - 1);
      let cy = minY;
      for (const f of sorted) { f.y = cy; cy += f.h + gap; }
    }
    this.commitEdit();
  }

  nudge(dx, dy) {
    if (!this.state.selectedIds.length) return;
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (f && !f.locked) { f.x += dx; f.y += dy; }
    }
    this.commitEdit();
  }

  copySelection() {
    this.clipboard = this.state.selectedIds.map(id => {
      const f = this.doc.getFrameById(id);
      if (!f) return null;
      const st = f.storyId ? this.doc.stories[f.storyId] : null;
      return { frame: deepClone(f), story: st ? deepClone(st) : null };
    }).filter(Boolean);
    this.toast(`Copied ${this.clipboard.length} item(s).`);
  }

  cutSelection() {
    this.copySelection();
    this.deleteSelection();
  }

  pasteSelection(inPlace = false) {
    if (!this.clipboard.length) return;
    const spreads = this.doc.getSpreads();
    const targetPage = (spreads[this.state.currentSpreadIndex] || spreads[0]).pages[0];
    const off = inPlace ? 0 : 18;
    const newIds = [];
    for (const item of this.clipboard) {
      const nf = deepClone(item.frame);
      nf.id = uid('u');
      nf.pageId = targetPage.id;
      nf.x += off; nf.y += off;
      nf.nextFrameId = null; nf.prevFrameId = null;
      if (item.story) {
        const nsid = uid('story');
        const ns = deepClone(item.story);
        ns.id = nsid;
        this.doc.stories[nsid] = ns;
        nf.storyId = nsid;
      }
      this.doc.frames.push(nf);
      newIds.push(nf.id);
    }
    this.state.selectedIds = newIds;
    this.commitEdit();
  }

  duplicateSelection(dx = 18, dy = 18) {
    this.copySelection();
    if (!this.clipboard.length) return;
    const spreads = this.doc.getSpreads();
    const targetPage = (spreads[this.state.currentSpreadIndex] || spreads[0]).pages[0];
    const newIds = [];
    for (const item of this.clipboard) {
      const nf = deepClone(item.frame);
      nf.id = uid('u');
      nf.pageId = targetPage.id;
      nf.x += dx; nf.y += dy;
      nf.nextFrameId = null; nf.prevFrameId = null;
      if (item.story) {
        const nsid = uid('story');
        const ns = deepClone(item.story);
        ns.id = nsid;
        this.doc.stories[nsid] = ns;
        nf.storyId = nsid;
      }
      this.doc.frames.push(nf);
      newIds.push(nf.id);
    }
    this.state.selectedIds = newIds;
    this.commitEdit();
  }

  deleteSelection() {
    if (!this.state.selectedIds.length) return;
    const delSet = new Set(this.state.selectedIds);
    this.doc.frames = this.doc.frames.filter(f => !(delSet.has(f.id) && !f.locked));
    this.state.selectedIds = [];
    this.commitEdit();
  }

  groupSelection() {
    if (this.state.selectedIds.length < 2) return;
    const gid = uid('grp');
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (f) f.groupId = gid;
    }
    this.commitEdit();
    this.toast('Grouped selected frames.');
  }

  ungroupSelection() {
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (f) f.groupId = null;
    }
    this.commitEdit();
  }

  toggleLockSelection() {
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (f) f.locked = !f.locked;
    }
    this.commitEdit();
  }

  reorderSelection(delta) {
    const f = this.getPrimarySelection();
    if (!f) return;
    const idx = this.doc.frames.indexOf(f);
    if (idx < 0) return;
    this.doc.frames.splice(idx, 1);
    const ni = clamp(idx + delta, 0, this.doc.frames.length);
    this.doc.frames.splice(ni, 0, f);
    this.commitEdit();
  }

  swapFillStroke() {
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (!f) continue;
      const tmp = f.fill;
      f.fill = f.stroke;
      f.stroke = tmp;
      if (f.stroke !== '[None]' && !f.strokeWeight) f.strokeWeight = 1;
    }
    this.commitEdit();
  }

  fitSelectedPicture(mode) {
    const f = this.getPrimarySelection();
    if (!f || !f.imageAssetId) return;
    this.doc.fitPicture(f, mode);
    this.commitEdit();
  }

  convertSelectedTextToOutlines() {
    const f = this.getPrimarySelection();
    if (!f || !f.storyId) return;
    f.outlined = true;
    this.commitEdit();
    this.toast('Marked text frame for outline conversion on PDF export.');
  }

  sliceSelectedFrame(dir = 'v') {
    const f = this.getPrimarySelection();
    if (!f) return;
    const f2 = this.doc.sliceFrame(f.id, dir, 0.5, this.state.gutterPt || 9);
    if (f2) {
      this.state.selectedIds = [f.id, f2.id];
      this.commitEdit();
      this.toast('Sliced panel with gutter.');
    }
  }

  _applyStyleToSelectedText(patch) {
    const f = this.getPrimarySelection();
    if (!f || !f.storyId) return;
    const story = this.doc.stories[f.storyId];
    if (!story) return;
    if (this.state.editingTextFrameId === f.id) {
      const { start, end } = this._getTextSelectionRange();
      if (start !== end && typeof TextEngine.applyRangeStyle === 'function') {
        TextEngine.applyRangeStyle(story, start, end, patch);
        this.commitEdit();
        return;
      }
    }
    this.doc.setStoryStyle(f.id, patch);
    this.commitEdit();
  }

  adjustSelectedTextStyle(prop, delta) {
    const f = this.getPrimarySelection();
    if (!f || !f.storyId) return;
    const st = this.doc.stories[f.storyId];
    const cur = (st.style[prop] ?? (prop === 'size' ? 12 : (prop === 'leading' ? 14 : 0)));
    this._applyStyleToSelectedText({ [prop]: cur + delta });
  }

  setSelectedTextAlign(align) {
    const f = this.getPrimarySelection();
    if (!f || !f.storyId) return;
    this.doc.setStoryStyle(f.id, { align });
    this.commitEdit();
  }

  // ---- View Controls ----
  togglePreview() { this.state.previewMode = !this.state.previewMode; this.refreshAllUI(); }
  toggleComicGuides() { this.state.showComicGuides = !this.state.showComicGuides; this.render(); }
  toggleGuides() { this.state.showGuides = !this.state.showGuides; this.refreshAllUI(); }
  toggleRulers() { this.state.showRulers = !this.state.showRulers; this.render(); }

  setZoom(z, pivotX = null, pivotY = null) {
    const nz = clamp(z, 0.15, 6);
    if (pivotX !== null && pivotY !== null) {
      const ratio = nz / this.state.zoom;
      this.state.panX = pivotX - (pivotX - this.state.panX) * ratio;
      this.state.panY = pivotY - (pivotY - this.state.panY) * ratio;
    }
    this.state.zoom = nz;
    this._renderStatusBar();
    this.render();
  }

  fitSpread() {
    if (!this.canvas) return;
    const wrap = document.getElementById('canvas-wrap');
    const r = wrap ? wrap.getBoundingClientRect() : { width: 900, height: 700 };
    const spreads = this.doc.getSpreads();
    const sp = spreads[this.state.currentSpreadIndex] || spreads[0];
    if (!sp) return;
    const totalW = sp.pages.reduce((a, p) => a + p.w, 0);
    const maxH = Math.max(...sp.pages.map(p => p.h));
    const z = Math.min((r.width - 96) / Math.max(1, totalW), (r.height - 96) / Math.max(1, maxH));
    this.state.zoom = clamp(z, 0.2, 2.5);
    this.state.panX = (r.width - totalW * this.state.zoom) / 2;
    this.state.panY = (r.height - maxH * this.state.zoom) / 2;
    this._renderStatusBar();
    this.render();
  }

  goSpread(idx) {
    const spreads = this.doc.getSpreads();
    this.state.currentSpreadIndex = clamp(idx, 0, spreads.length - 1);
    this.fitSpread();
    this.refreshAllUI();
  }

  // ---- File Open / Save / Place / Fonts ----
  _bindFileInputs() {
    const fileIn = document.getElementById('hidden-file-input');
    fileIn.onchange = async () => {
      const file = fileIn.files[0];
      fileIn.value = '';
      if (!file) return;
      const buf = await file.arrayBuffer();
      const name = file.name.toLowerCase();
      if (name.endsWith('.indd')) {
        this.toast('InDesign .indd is binary — export as IDML from InDesign first.', true);
        return;
      }
      try {
        if (name.endsWith('.idml')) {
          const { doc, warnings } = await IDMLEngine.open(buf, file.name);
          this.doc = doc;
          this.state.doc = doc;
          this.undoMgr.reset(doc.takeSnapshot());
          this.state.currentSpreadIndex = 0;
          this.state.selectedIds = [];
          this.fitSpread();
          this.refreshAllUI();
          this.toast(`Opened ${file.name}${warnings.length ? ` (${warnings.length} note(s))` : ''}`);
        } else {
          const doc = await TorDocument.openNative(buf, file.name);
          this.doc = doc;
          this.state.doc = doc;
          this.undoMgr.reset(doc.takeSnapshot());
          this.state.currentSpreadIndex = 0;
          this.state.selectedIds = [];
          this.fitSpread();
          this.refreshAllUI();
          this.toast(`Opened ${file.name}`);
        }
      } catch (err) {
        this.toast(`Could not open file: ${err.message}`, true);
      }
    };

    const placeIn = document.getElementById('hidden-place-input');
    placeIn.onchange = async () => {
      const files = Array.from(placeIn.files || []);
      placeIn.value = '';
      if (!files.length) return;
      if (this._relinkFrameId) {
        const fid = this._relinkFrameId;
        this._relinkFrameId = null;
        try {
          const buf = await files[0].arrayBuffer();
          await this.doc.placePicture(fid, buf, files[0].name);
          this.commitEdit();
          this.toast(`Relinked ${files[0].name}`);
        } catch (err) { this.toast(err.message, true); }
        return;
      }
      if (files.length > 1) {
        for (const fl of files) {
          if (fl.name.toLowerCase().endsWith('.pdf')) {
            this.toast('PDF placement is STAND-IN — skipping ' + fl.name, true);
            continue;
          }
          const buf = await fl.arrayBuffer();
          this.state.placeQueue.push({ name: fl.name, buffer: buf });
        }
        this._renderContextBar();
        this.toast(`Loaded ${this.state.placeQueue.length} files — click canvas once per picture.`);
        return;
      }
      const fl = files[0];
      if (fl.name.toLowerCase().endsWith('.pdf')) {
        this.toast('PDF placement is STAND-IN — convert to PNG/JPEG/TIFF first.', true);
        return;
      }
      try {
        const buf = await fl.arrayBuffer();
        let target = this.getPrimarySelection();
        if (!target || target.kind !== 'Rectangle') {
          const spreads = this.doc.getSpreads();
          const pg = (spreads[this.state.currentSpreadIndex] || spreads[0]).pages[0];
          target = this.doc.addFramePt({ pageId: pg.id, x: 54, y: 54, w: 220, h: 220, kind: 'picture', fill: '[None]', stroke: '[None]', strokeWeight: 0 });
        }
        await this.doc.placePicture(target.id, buf, fl.name);
        this.state.selectedIds = [target.id];
        this.commitEdit();
        this.toast(`Placed ${fl.name}`);
      } catch (err) {
        this.toast(`Place failed: ${err.message}`, true);
      }
    };

    const fontIn = document.getElementById('hidden-font-input');
    fontIn.onchange = async () => {
      const files = Array.from(fontIn.files || []);
      fontIn.value = '';
      for (const fl of files) {
        try {
          const buf = await fl.arrayBuffer();
          const parsed = await FontRegistry.registerBuffer(buf, fl.name, false);
          this.doc.embeddedFonts[FontRegistry.key(parsed.family, parsed.style)] = { fileName: fl.name, bytes: new Uint8Array(buf) };
          this.toast(`Loaded font: ${parsed.family} (${parsed.style})`);
        } catch (err) {
          this.toast(`Font load failed: ${err.message}`, true);
        }
      }
      this.doc.invalidateLayout();
      this.refreshAllUI();
    };
  }

  triggerOpenFile() { document.getElementById('hidden-file-input').click(); }
  triggerPlacePicture() { this._relinkFrameId = null; document.getElementById('hidden-place-input').click(); }
  triggerRelinkPicture(frameId) { this._relinkFrameId = frameId; document.getElementById('hidden-place-input').click(); }
  triggerLoadFont() { document.getElementById('hidden-font-input').click(); }

  async saveNativeDialog() {
    try {
      const bytes = await this.doc.saveNative();
      const fname = (this.doc.title.replace(/\.(tord|idml)$/i, '') || 'Untitled') + '.tord';
      this._downloadBytes(bytes, fname, 'application/zip');
      this.state.dirty = false;
      await AutosaveStore.clear();
      this.refreshAllUI();
      this.toast(`Saved ${fname}`);
    } catch (err) {
      this.toast(`Save failed: ${err.message}`, true);
    }
  }

  async exportIdmlDialog() {
    const warnings = typeof IDMLEngine.checkSaveWarnings === 'function'
      ? IDMLEngine.checkSaveWarnings(this.doc)
      : [];
    const doSave = async () => {
      try {
        const bytes = await IDMLEngine.save(this.doc);
        const fname = (this.doc.title.replace(/\.(tord|idml)$/i, '') || 'Untitled') + '.idml';
        this._downloadBytes(bytes, fname, 'application/zip');
        this.toast(`Exported ${fname}`);
      } catch (err) {
        this.toast(`IDML export failed: ${err.message}`, true);
      }
    };
    if (warnings.length > 0) {
      this._showModal('IDML Export Notes', `
        <p class="xs">The following items cannot be represented identically in IDML and will be approximated or omitted:</p>
        <ul class="xs">${warnings.map(w => `<li>${xmlEscape(w)}</li>`).join('')}</ul>
        <div class="modal-actions">
          <button class="btn primary" id="idml-confirm-save">Export IDML Anyway</button>
          <button class="btn" id="idml-cancel-save">Cancel</button>
        </div>
      `);
      document.getElementById('idml-confirm-save').onclick = () => { this._closeModal(); doSave(); };
      document.getElementById('idml-cancel-save').onclick = () => this._closeModal();
    } else {
      await doSave();
    }
  }

  _downloadBytes(bytes, fileName, mime) {
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  loadSampleComic() {
    this.doc = createSampleComic();
    this.state.doc = this.doc;
    this.undoMgr.reset(this.doc.takeSnapshot());
    this.state.currentSpreadIndex = 0;
    this.state.selectedIds = [];
    this.fitSpread();
    this.refreshAllUI();
    this.toast('Loaded Sample Comic Issue #1');
  }

  // ---- Panels (12) ----
  _renderActivePanel() {
    const tabs = document.getElementById('panel-tabs');
    for (const btn of tabs.querySelectorAll('.panel-tab')) {
      btn.classList.toggle('active', btn.dataset.panel === this.state.activePanel);
    }
    const body = document.getElementById('panel-body');
    if (!body) return;
    switch (this.state.activePanel) {
      case 'pages': this._renderPagesPanel(body); break;
      case 'layers': this._renderLayersPanel(body); break;
      case 'properties': this._renderPropertiesPanel(body); break;
      case 'character': this._renderCharacterPanel(body); break;
      case 'paragraph': this._renderParagraphPanel(body); break;
      case 'styles': this._renderStylesPanel(body); break;
      case 'swatches': this._renderSwatchesPanel(body); break;
      case 'links': this._renderLinksPanel(body); break;
      case 'preflight': this._renderPreflightPanel(body); break;
      case 'comics': this._renderComicsPanel(body); break;
      case 'script': this._renderScriptPanel(body); break;
      case 'find': this._renderFindPanel(body); break;
    }
  }

  _renderPagesPanel(body) {
    const spreads = this.doc.getSpreads();
    const parents = this.doc.parents || [];
    body.innerHTML = `
      <div class="panel-sec">
        <div class="sec-head"><strong>Parent Pages</strong><button class="btn small" id="pg-add-parent">+ Parent</button></div>
        <div class="list-box">
          ${parents.map(mp => `
            <div class="list-row">
              <span class="grow"><strong>${xmlEscape(mp.name)}</strong> (${(mp.items || []).length} items)</span>
              <button class="btn small pg-edit-mp" data-id="${xmlEscape(mp.id)}">+ Folio</button>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="panel-sec">
        <div class="sec-head"><strong>Pages (${this.doc.pages.length})</strong><button class="btn small primary" id="pg-add">+ Page</button></div>
        <div class="thumb-grid" id="pg-thumbs">
          ${spreads.map((sp, sIdx) => `
            <div class="spread-thumb ${sIdx === this.state.currentSpreadIndex ? 'active' : ''}" data-sidx="${sIdx}">
              <div class="spread-canvases">
                ${sp.pages.map(p => `
                  <div class="page-thumb-box">
                    <canvas class="pg-thumb-cv" data-pid="${xmlEscape(p.id)}" width="54" height="72"></canvas>
                    <div class="xs">P.${xmlEscape(p.name)}</div>
                  </div>
                `).join('')}
              </div>
              <div class="row" style="margin-top:4px">
                <select class="pg-parent-sel xs" data-pid="${xmlEscape(sp.pages[0].id)}">
                  <option value="">No Parent</option>
                  ${parents.map(mp => `<option value="${xmlEscape(mp.id)}" ${sp.pages[0].parentId === mp.id ? 'selected' : ''}>${xmlEscape(mp.name)}</option>`).join('')}
                </select>
                ${this.doc.pages.length > 1 ? `<button class="btn small pg-del" data-pid="${xmlEscape(sp.pages[0].id)}">×</button>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    body.querySelectorAll('.pg-thumb-cv').forEach(cv => {
      const page = this.doc.getPageById(cv.dataset.pid);
      if (page && typeof StudioRenderer.renderPageThumbnail === 'function') {
        StudioRenderer.renderPageThumbnail(this.doc, page, cv);
      }
    });
    document.getElementById('pg-add').onclick = () => {
      this.doc.addPage();
      this.state.currentSpreadIndex = this.doc.getSpreads().length - 1;
      this.commitEdit();
      this.fitSpread();
    };
    document.getElementById('pg-add-parent').onclick = () => {
      const prefix = String.fromCharCode(65 + this.doc.parents.length);
      this.doc.parents.push({ id: `parent-${prefix}`, prefix, name: `${prefix}-Parent`, items: [] });
      this.commitEdit();
    };
    body.querySelectorAll('.pg-edit-mp').forEach(btn => {
      btn.onclick = () => {
        const mp = this.doc.parents.find(m => m.id === btn.dataset.id);
        if (!mp) return;
        const p0 = this.doc.pages[0] || { w: 477, h: 738 };
        mp.items.push({ id: uid('mp'), kind: 'folio', x: 36, y: p0.h - 24, w: p0.w - 72, text: '— # —' });
        this.commitEdit();
        this.toast(`Added running folio to ${mp.name}`);
      };
    });
    body.querySelectorAll('.spread-thumb').forEach(el => {
      el.onclick = (e) => {
        if (e.target.tagName === 'SELECT' || e.target.tagName === 'BUTTON') return;
        this.goSpread(parseInt(el.dataset.sidx, 10));
      };
    });
    body.querySelectorAll('.pg-parent-sel').forEach(sel => {
      sel.onchange = () => {
        const page = this.doc.getPageById(sel.dataset.pid);
        if (page) { page.parentId = sel.value || null; this.commitEdit(); }
      };
    });
    body.querySelectorAll('.pg-del').forEach(btn => {
      btn.onclick = () => {
        if (this.doc.deletePage(btn.dataset.pid)) {
          this.state.currentSpreadIndex = clamp(this.state.currentSpreadIndex, 0, this.doc.getSpreads().length - 1);
          this.commitEdit();
          this.fitSpread();
        }
      };
    });
  }

  _renderLayersPanel(body) {
    body.innerHTML = `
      <div class="panel-sec">
        <div class="sec-head"><strong>Layers</strong><button class="btn small primary" id="lay-add">+ Layer</button></div>
        <div class="list-box">
          ${this.doc.layers.map(l => `
            <div class="list-row ${l.id === this.doc.activeLayerId ? 'active' : ''}">
              <input type="checkbox" class="lay-vis" data-id="${l.id}" ${l.visible ? 'checked' : ''} title="Visible" />
              <span class="swatch-chip" style="background:${l.color}"></span>
              <span class="grow lay-sel" data-id="${l.id}">${xmlEscape(l.name)}</span>
              <button class="btn small lay-lock" data-id="${l.id}">${l.locked ? 'Locked' : 'Lock'}</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    document.getElementById('lay-add').onclick = () => {
      const nl = { id: uid('layer'), name: `Layer ${this.doc.layers.length + 1}`, color: '#3b82f6', visible: true, locked: false, printable: true };
      this.doc.layers.push(nl);
      this.doc.activeLayerId = nl.id;
      this.commitEdit();
    };
    body.querySelectorAll('.lay-vis').forEach(cb => {
      cb.onchange = () => {
        const l = this.doc.layers.find(x => x.id === cb.dataset.id);
        if (l) { l.visible = cb.checked; this.commitEdit(); }
      };
    });
    body.querySelectorAll('.lay-lock').forEach(btn => {
      btn.onclick = () => {
        const l = this.doc.layers.find(x => x.id === btn.dataset.id);
        if (l) { l.locked = !l.locked; this.commitEdit(); }
      };
    });
    body.querySelectorAll('.lay-sel').forEach(sp => {
      sp.onclick = () => { this.doc.activeLayerId = sp.dataset.id; this.refreshAllUI(); };
    });
  }

  _renderPropertiesPanel(body) {
    const f = this.getPrimarySelection();
    const p0 = this.doc.pages[0] || { w: 477, h: 738 };
    if (!f) {
      body.innerHTML = `
        <div class="panel-sec">
          <strong>Document Properties</strong>
          <p class="xs muted">${formatUnit(p0.w, this.state.unit)} × ${formatUnit(p0.h, this.state.unit)} ${this.state.unit}, ${this.doc.pages.length} page(s).</p>
          <div class="row" style="margin-top:8px">
            <button class="btn small" id="prop-insert-table">Insert Table</button>
            <button class="btn small" id="prop-load-font">Load Font (.ttf/.otf)</button>
          </div>
        </div>
      `;
      document.getElementById('prop-insert-table').onclick = () => this._insertTableFrame();
      document.getElementById('prop-load-font').onclick = () => this.triggerLoadFont();
      return;
    }

    const swOpts = (cur) => this.doc.swatches.map(s => `<option value="${xmlEscape(s.name)}" ${s.name === cur ? 'selected' : ''}>${xmlEscape(s.name)}</option>`).join('');
    const blends = ['Normal', 'Multiply', 'Screen', 'Overlay', 'Darken', 'Lighten']; // P10: must match the model and the PDF names
    const ds = f.dropShadow || { enabled: false, dx: 4, dy: 4, blur: 6, opacity: 0.4 };

    body.innerHTML = `
      <div class="panel-sec">
        <strong>Frame (${xmlEscape(f.subKind || f.kind)})</strong>
        <div class="form-grid">
          <label>Fill<select id="p-fill">${swOpts(f.fill)}</select></label>
          <label>Stroke<select id="p-stroke">${swOpts(f.stroke)}</select></label>
          <label>Stroke pt<input id="p-sw" type="number" step="0.5" value="${f.strokeWeight || 0}" /></label>
          <label>Opacity %<input id="p-op" type="number" min="0" max="100" value="${Math.round((f.opacity ?? 1) * 100)}" /></label>
          <label>Blend<select id="p-blend">${blends.map(b => `<option value="${b}" ${(f.blendMode || 'Normal') === b ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
          <label>Corner pt<input id="p-cr" type="number" min="0" step="1" value="${f.cornerRadius || 0}" /></label>
          <label>Corner Style
            <select id="p-cs">
              ${['rounded','bevel','inset'].map(s => `<option value="${s}" ${(f.cornerStyle || 'rounded') === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </label>
          <label>Drop Shadow<input id="p-ds" type="checkbox" ${ds.enabled ? 'checked' : ''} /></label>
        </div>
      </div>

      ${f.kind === 'TextFrame' ? `
        <div class="panel-sec">
          <strong>Text Frame Options</strong>
          <div class="form-grid">
            <label>Columns<input id="p-cols" type="number" min="1" max="8" value="${f.columns || 1}" /></label>
            <label>Col Gutter pt<input id="p-cgut" type="number" min="0" value="${f.columnGutter ?? 12}" /></label>
            <label>Inset pt<input id="p-inset" type="number" min="0" value="${(f.inset && f.inset.top) || 0}" /></label>
            <label>Type on Path<input id="p-top" type="checkbox" ${f.typeOnPath ? 'checked' : ''} /></label>
          </div>
          <div class="row" style="margin-top:6px">
            <button class="btn small" id="p-thread">Thread Overset</button>
          </div>
        </div>
      ` : ''}

      ${(f.imageAssetId || f.subKind === 'picture') ? `
        <div class="panel-sec">
          <strong>Picture Fitting</strong>
          <div class="form-grid">
            <label>Scale %<input id="p-img-scale" type="number" min="10" max="500" value="${Math.round((f.imageScaleX || 1) * 100)}" /></label>
            <label>Pan X pt<input id="p-img-ox" type="number" value="${Math.round(f.imageOffsetX || 0)}" /></label>
            <label>Pan Y pt<input id="p-img-oy" type="number" value="${Math.round(f.imageOffsetY || 0)}" /></label>
          </div>
          <div class="row" style="margin-top:6px">
            <button class="btn small" id="p-fit-fill">Fill</button>
            <button class="btn small" id="p-fit-fit">Fit</button>
            <button class="btn small" id="p-relink">Relink</button>
          </div>
        </div>
      ` : ''}

      ${f.subKind === 'table' && f.tableData ? `
        <div class="panel-sec">
          <strong>Table</strong>
          <div class="row">
            <button class="btn small" id="p-tbl-row">+ Row</button>
            <button class="btn small" id="p-tbl-col">+ Col</button>
          </div>
          <div style="margin-top:6px;max-height:140px;overflow:auto">
            ${f.tableData.cells.map((row, ri) => `
              <div class="row" style="margin-bottom:2px">
                ${row.map((cell, ci) => `<input class="tbl-cell xs" data-r="${ri}" data-c="${ci}" value="${xmlEscape(cell)}" style="width:60px" />`).join('')}
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div class="panel-sec">
        <strong>Align &amp; Distribute</strong>
        <div class="row" style="flex-wrap:wrap;gap:4px">
          <button class="btn small aln-btn" data-m="left">L</button>
          <button class="btn small aln-btn" data-m="center-h">CH</button>
          <button class="btn small aln-btn" data-m="right">R</button>
          <button class="btn small aln-btn" data-m="top">T</button>
          <button class="btn small aln-btn" data-m="middle-v">MV</button>
          <button class="btn small aln-btn" data-m="bottom">B</button>
          <button class="btn small aln-btn" data-m="dist-h">Dist H</button>
          <button class="btn small aln-btn" data-m="dist-v">Dist V</button>
        </div>
      </div>
    `;

    document.getElementById('p-fill').onchange = (e) => { f.fill = e.target.value; f.gradient = null; this.commitEdit(); };
    document.getElementById('p-stroke').onchange = (e) => { f.stroke = e.target.value; this.commitEdit(); };
    document.getElementById('p-sw').onchange = (e) => { f.strokeWeight = Math.max(0, parseFloat(e.target.value) || 0); this.commitEdit(); };
    document.getElementById('p-op').onchange = (e) => { f.opacity = clamp((parseFloat(e.target.value) || 100) / 100, 0, 1); this.commitEdit(); };
    document.getElementById('p-blend').onchange = (e) => { f.blendMode = e.target.value; this.commitEdit(); };
    document.getElementById('p-cr').onchange = (e) => { f.cornerRadius = Math.max(0, parseFloat(e.target.value) || 0); this.commitEdit(); };
    document.getElementById('p-cs').onchange = (e) => { f.cornerStyle = e.target.value; this.commitEdit(); };
    document.getElementById('p-ds').onchange = (e) => {
      f.dropShadow = { enabled: e.target.checked, dx: 4, dy: 4, blur: 6, opacity: 0.4 };
      this.commitEdit();
    };

    if (f.kind === 'TextFrame') {
      document.getElementById('p-cols').onchange = (e) => { f.columns = clamp(parseInt(e.target.value, 10) || 1, 1, 8); this.commitEdit(); };
      document.getElementById('p-cgut').onchange = (e) => { f.columnGutter = Math.max(0, parseFloat(e.target.value) || 0); this.commitEdit(); };
      document.getElementById('p-inset').onchange = (e) => {
        const v = Math.max(0, parseFloat(e.target.value) || 0);
        f.inset = { top: v, right: v, bottom: v, left: v };
        this.commitEdit();
      };
      document.getElementById('p-top').onchange = (e) => { f.typeOnPath = e.target.checked; this.commitEdit(); };
      document.getElementById('p-thread').onclick = () => { this.state.threadingFromId = f.id; this._renderContextBar(); this.toast('Click target text frame or drag new frame.'); };
    }
    if (f.imageAssetId || f.subKind === 'picture') {
      document.getElementById('p-img-scale').onchange = (e) => {
        const sc = clamp((parseFloat(e.target.value) || 100) / 100, 0.1, 5);
        f.imageScaleX = sc; f.imageScaleY = sc;
        this.commitEdit();
      };
      document.getElementById('p-img-ox').onchange = (e) => { f.imageOffsetX = parseFloat(e.target.value) || 0; this.commitEdit(); };
      document.getElementById('p-img-oy').onchange = (e) => { f.imageOffsetY = parseFloat(e.target.value) || 0; this.commitEdit(); };
      document.getElementById('p-fit-fill').onclick = () => this.fitSelectedPicture('fill');
      document.getElementById('p-fit-fit').onclick = () => this.fitSelectedPicture('fit');
      document.getElementById('p-relink').onclick = () => this.triggerRelinkPicture(f.id);
    }
    if (f.subKind === 'table' && f.tableData) {
      document.getElementById('p-tbl-row').onclick = () => {
        const cols = f.tableData.cells[0]?.length || 3;
        f.tableData.cells.push(new Array(cols).fill(''));
        this.commitEdit();
      };
      document.getElementById('p-tbl-col').onclick = () => {
        f.tableData.cells.forEach(r => r.push(''));
        this.commitEdit();
      };
      body.querySelectorAll('.tbl-cell').forEach(inp => {
        inp.onchange = () => {
          f.tableData.cells[parseInt(inp.dataset.r, 10)][parseInt(inp.dataset.c, 10)] = inp.value;
          this.commitEdit();
        };
      });
    }
    body.querySelectorAll('.aln-btn').forEach(btn => {
      btn.onclick = () => this.alignSelection(btn.dataset.m);
    });
  }

  _insertTableFrame() {
    const spreads = this.doc.getSpreads();
    const pg = (spreads[this.state.currentSpreadIndex] || spreads[0]).pages[0];
    const f = this.doc.addFramePt({
      pageId: pg.id, x: 54, y: 72, w: 300, h: 120,
      kind: 'table', fill: '[Paper]', stroke: '[Black]', strokeWeight: 0.75
    });
    f.tableData = {
      headerRows: 1,
      cells: [
        ['Scene', 'Character', 'Notes'],
        ['Panel 1', 'Hero', 'Wide establishing shot'],
        ['Panel 2', 'Villain', 'Close-up reveal']
      ]
    };
    this.state.selectedIds = [f.id];
    this.commitEdit();
  }

  _renderCharacterPanel(body) {
    const f = this.getPrimarySelection();
    const st = (f && f.storyId) ? this.doc.stories[f.storyId] : null;
    if (!st) {
      body.innerHTML = `<div class="panel-sec"><p class="xs muted">Select a text frame to edit Character settings.</p><button class="btn small" id="ch-load-font">Load Local Font (.ttf/.otf)</button></div>`;
      document.getElementById('ch-load-font').onclick = () => this.triggerLoadFont();
      return;
    }
    const s = st.style;
    const families = FontRegistry.families();
    const styles = ['Regular', 'Bold', 'Italic', 'Bold Italic'];
    const { start, end } = this._getTextSelectionRange();
    const rangeNote = (this.state.editingTextFrameId === f.id && start !== end)
      ? `<p class="xs" style="color:#60a5fa">Applying to selected range (${start}–${end})</p>` : '';

    body.innerHTML = `
      <div class="panel-sec">
        <div class="sec-head"><strong>Character</strong><button class="btn small" id="ch-load-font">+ Font</button></div>
        ${rangeNote}
        <div class="form-grid">
          <label>Font<select id="ch-font">${families.map(fm => `<option value="${xmlEscape(fm)}" ${fm === (s.family || s.font) ? 'selected' : ''}>${xmlEscape(fm)}</option>`).join('')}</select></label>
          <label>Style<select id="ch-style">${styles.map(fs => `<option value="${fs}" ${fs === (s.style || 'Regular') ? 'selected' : ''}>${fs}</option>`).join('')}</select></label>
          <label>Size pt<input id="ch-size" type="number" step="0.5" value="${s.size || 12}" /></label>
          <label>Leading pt<input id="ch-lead" type="number" step="0.5" value="${s.leading || 14.4}" /></label>
          <label>Tracking<input id="ch-track" type="number" step="5" value="${s.tracking || 0}" /></label>
          <label>H-Scale %<input id="ch-hscale" type="number" step="5" value="${s.hScale || 100}" /></label>
          <label>Fill Color<select id="ch-color">${this.doc.swatches.map(sw => `<option value="${xmlEscape(sw.name)}" ${sw.name === (s.fill || '[Black]') ? 'selected' : ''}>${xmlEscape(sw.name)}</option>`).join('')}</select></label>
        </div>
      </div>
    `;
    document.getElementById('ch-load-font').onclick = () => this.triggerLoadFont();
    document.getElementById('ch-font').onchange = (e) => this._applyStyleToSelectedText({ family: e.target.value, font: e.target.value });
    document.getElementById('ch-style').onchange = (e) => this._applyStyleToSelectedText({ style: e.target.value });
    document.getElementById('ch-size').onchange = (e) => this._applyStyleToSelectedText({ size: Math.max(2, parseFloat(e.target.value) || 12) });
    document.getElementById('ch-lead').onchange = (e) => this._applyStyleToSelectedText({ leading: Math.max(2, parseFloat(e.target.value) || 14) });
    document.getElementById('ch-track').onchange = (e) => this._applyStyleToSelectedText({ tracking: parseFloat(e.target.value) || 0 });
    document.getElementById('ch-hscale').onchange = (e) => this._applyStyleToSelectedText({ hScale: clamp(parseFloat(e.target.value) || 100, 10, 400) });
    document.getElementById('ch-color').onchange = (e) => this._applyStyleToSelectedText({ fill: e.target.value });
  }

  _renderParagraphPanel(body) {
    const f = this.getPrimarySelection();
    const st = (f && f.storyId) ? this.doc.stories[f.storyId] : null;
    if (!st) {
      body.innerHTML = `<div class="panel-sec"><p class="xs muted">Select a text frame to edit Paragraph settings.</p></div>`;
      return;
    }
    const s = st.style;
    const aligns = ['left', 'center', 'right', 'justify-left', 'justify-full'];
    body.innerHTML = `
      <div class="panel-sec">
        <strong>Paragraph</strong>
        <div class="form-grid">
          <label>Align<select id="pa-align">${aligns.map(a => `<option value="${a}" ${a === s.align ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
          <label>First Indent pt<input id="pa-fi" type="number" value="${s.firstLineIndent || 0}" /></label>
          <label>Left Indent pt<input id="pa-li" type="number" value="${s.leftIndent || 0}" /></label>
          <label>Right Indent pt<input id="pa-ri" type="number" value="${s.rightIndent || 0}" /></label>
          <label>Space Before pt<input id="pa-sb" type="number" value="${s.spaceBefore || 0}" /></label>
          <label>Space After pt<input id="pa-sa" type="number" value="${s.spaceAfter || 0}" /></label>
          <label>Drop Cap Lines<input id="pa-dc" type="number" min="0" max="6" value="${s.dropCapLines || 0}" /></label>
          <label>Keep With Next<input id="pa-kwn" type="number" min="0" max="5" value="${s.keepWithNext || 0}" /></label>
          <label>Tab Stop pt<input id="pa-tab" type="number" min="12" value="${s.tabStop || 36}" /></label>
          <label>Bullets<input id="pa-bul" type="checkbox" ${s.bullets ? 'checked' : ''} /></label>
          <label>Rule Below<input id="pa-rule" type="checkbox" ${s.ruleBelow ? 'checked' : ''} /></label>
          <label>Hyphenate<input id="pa-hyph" type="checkbox" ${s.hyphenate !== false ? 'checked' : ''} /></label>
        </div>
      </div>
    `;
    const bind = (id, fn) => { document.getElementById(id).onchange = (e) => { fn(e.target); this.commitEdit(); }; };
    bind('pa-align', t => { st.style.align = t.value; });
    bind('pa-fi', t => { st.style.firstLineIndent = parseFloat(t.value) || 0; });
    bind('pa-li', t => { st.style.leftIndent = parseFloat(t.value) || 0; });
    bind('pa-ri', t => { st.style.rightIndent = parseFloat(t.value) || 0; });
    bind('pa-sb', t => { st.style.spaceBefore = parseFloat(t.value) || 0; });
    bind('pa-sa', t => { st.style.spaceAfter = parseFloat(t.value) || 0; });
    bind('pa-dc', t => { st.style.dropCapLines = clamp(parseInt(t.value, 10) || 0, 0, 6); });
    bind('pa-kwn', t => { st.style.keepWithNext = Math.max(0, parseInt(t.value, 10) || 0); });
    bind('pa-tab', t => { st.style.tabStop = Math.max(12, parseFloat(t.value) || 36); });
    bind('pa-bul', t => { st.style.bullets = t.checked; });
    bind('pa-rule', t => { st.style.ruleBelow = t.checked; });
    bind('pa-hyph', t => { st.style.hyphenate = t.checked; });
  }

  _renderStylesPanel(body) {
    const pStyles = this.doc.paragraphStyles || [];
    const cStyles = this.doc.characterStyles || [];
    body.innerHTML = `
      <div class="panel-sec">
        <div class="sec-head"><strong>Paragraph Styles</strong><button class="btn small primary" id="st-add-p">+ New</button></div>
        <div class="list-box">
          ${pStyles.map((ps, idx) => `
            <div class="list-row">
              <span class="grow st-apply-p" data-idx="${idx}" style="cursor:pointer">
                <strong>${xmlEscape(ps.name)}</strong> <span class="xs muted">${xmlEscape(ps.family || '')} ${ps.size || 11}pt</span>
              </span>
              <button class="btn small st-edit-p" data-idx="${idx}">Edit</button>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="panel-sec">
        <div class="sec-head"><strong>Character Styles</strong><button class="btn small primary" id="st-add-c">+ New</button></div>
        <div class="list-box">
          ${cStyles.map((cs, idx) => `
            <div class="list-row">
              <span class="grow st-apply-c" data-idx="${idx}" style="cursor:pointer">
                <strong>${xmlEscape(cs.name)}</strong> <span class="xs muted">${xmlEscape(cs.style || '')} ${cs.size ? cs.size + 'pt' : ''}</span>
              </span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    document.getElementById('st-add-p').onclick = () => this._openStyleEditorModal('paragraph', null, -1);
    document.getElementById('st-add-c').onclick = () => this._openStyleEditorModal('character', null, -1);
    body.querySelectorAll('.st-apply-p').forEach(el => {
      el.onclick = () => {
        const ps = pStyles[parseInt(el.dataset.idx, 10)];
        const f = this.getPrimarySelection();
        if (ps && f && f.storyId) {
          this.doc.setStoryStyle(f.id, { ...ps, appliedStyle: ps.name });
          this.commitEdit();
          this.toast(`Applied paragraph style: ${ps.name}`);
        }
      };
    });
    body.querySelectorAll('.st-edit-p').forEach(btn => {
      btn.onclick = () => {
        const idx = parseInt(btn.dataset.idx, 10);
        this._openStyleEditorModal('paragraph', pStyles[idx], idx);
      };
    });
    body.querySelectorAll('.st-apply-c').forEach(el => {
      el.onclick = () => {
        const cs = cStyles[parseInt(el.dataset.idx, 10)];
        if (cs) {
          this._applyStyleToSelectedText({ ...cs, appliedCharStyle: cs.name });
          this.toast(`Applied character style: ${cs.name}`);
        }
      };
    });
  }

  _openStyleEditorModal(kind, existing, idx) {
    const families = FontRegistry.families();
    const cur = existing || (kind === 'paragraph'
      ? { name: 'Custom Para', family: 'EB Garamond', style: 'Regular', size: 11, leading: 14, align: 'left', spaceAfter: 6, firstLineIndent: 0, tracking: 0, hScale: 100, keepWithNext: 0 }
      : { name: 'Emphasis', style: 'Italic', size: null, tracking: 0, fill: '[Black]' });
    this._showModal(`${existing ? 'Edit' : 'New'} ${kind === 'paragraph' ? 'Paragraph' : 'Character'} Style`, `
      <div class="form-grid">
        <label>Name<input id="se-name" value="${xmlEscape(cur.name)}" /></label>
        <label>Font<select id="se-font">${families.map(fm => `<option value="${xmlEscape(fm)}" ${fm === cur.family ? 'selected' : ''}>${xmlEscape(fm)}</option>`).join('')}</select></label>
        <label>Style<select id="se-fstyle">${['Regular','Bold','Italic','Bold Italic'].map(fs => `<option value="${fs}" ${fs === cur.style ? 'selected' : ''}>${fs}</option>`).join('')}</select></label>
        <label>Size pt<input id="se-size" type="number" value="${cur.size || 11}" /></label>
        ${kind === 'paragraph' ? `
          <label>Leading pt<input id="se-lead" type="number" value="${cur.leading || 14}" /></label>
          <label>Align<select id="se-align">${['left','center','right','justify-left'].map(a => `<option value="${a}" ${a === cur.align ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
          <label>First Indent<input id="se-fi" type="number" value="${cur.firstLineIndent || 0}" /></label>
          <label>Space After<input id="se-sa" type="number" value="${cur.spaceAfter || 0}" /></label>
          <label>Keep With Next<input id="se-kwn" type="number" value="${cur.keepWithNext || 0}" /></label>
        ` : ''}
        <label>Tracking<input id="se-track" type="number" value="${cur.tracking || 0}" /></label>
        <label>H-Scale %<input id="se-hs" type="number" value="${cur.hScale || 100}" /></label>
      </div>
      <div class="modal-actions">
        <button class="btn primary" id="se-save">Save Style</button>
      </div>
    `);
    document.getElementById('se-save').onclick = () => {
      const name = document.getElementById('se-name').value.trim() || 'Style';
      const obj = {
        name,
        family: document.getElementById('se-font').value,
        style: document.getElementById('se-fstyle').value,
        size: parseFloat(document.getElementById('se-size').value) || 11,
        tracking: parseFloat(document.getElementById('se-track').value) || 0,
        hScale: parseFloat(document.getElementById('se-hs').value) || 100
      };
      if (kind === 'paragraph') {
        obj.leading = parseFloat(document.getElementById('se-lead').value) || 14;
        obj.align = document.getElementById('se-align').value;
        obj.firstLineIndent = parseFloat(document.getElementById('se-fi').value) || 0;
        obj.spaceAfter = parseFloat(document.getElementById('se-sa').value) || 0;
        obj.keepWithNext = parseInt(document.getElementById('se-kwn').value, 10) || 0;
        if (idx >= 0) this.doc.paragraphStyles[idx] = obj;
        else this.doc.paragraphStyles.push(obj);
      } else {
        if (idx >= 0) this.doc.characterStyles[idx] = obj;
        else this.doc.characterStyles.push(obj);
      }
      this._closeModal();
      this.commitEdit();
    };
  }

  _renderSwatchesPanel(body) {
    body.innerHTML = `
      <div class="panel-sec">
        <div class="sec-head"><strong>Swatches (CMYK / Spot / RGB)</strong><button class="btn small primary" id="sw-add">+ Swatch</button></div>
        <div class="list-box">
          ${this.doc.swatches.map(s => `
            <div class="list-row sw-item" data-name="${xmlEscape(s.name)}" style="cursor:pointer">
              <span class="swatch-chip" style="background:${s.space === 'None' ? 'transparent' : ColorEngine.swatchToCss(s)}"></span>
              <span class="grow">${xmlEscape(s.name)}</span>
              <span class="xs muted">${xmlEscape(s.space)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    body.querySelectorAll('.sw-item').forEach(el => {
      el.onclick = () => {
        const f = this.getPrimarySelection();
        if (f) { f.fill = el.dataset.name; f.gradient = null; this.commitEdit(); }
      };
    });
    document.getElementById('sw-add').onclick = () => {
      this._showModal('New CMYK Swatch', `
        <div class="form-grid">
          <label>Name<input id="nsw-name" value="Comic Blue" /></label>
          <label>Space<select id="nsw-space"><option value="CMYK">CMYK</option><option value="RGB">RGB</option></select></label>
          <label>C / R<input id="nsw-c" type="number" value="80" /></label>
          <label>M / G<input id="nsw-m" type="number" value="30" /></label>
          <label>Y / B<input id="nsw-y" type="number" value="0" /></label>
          <label>K<input id="nsw-k" type="number" value="0" /></label>
        </div>
        <div class="modal-actions"><button class="btn primary" id="nsw-ok">Add Swatch</button></div>
      `);
      document.getElementById('nsw-ok').onclick = () => {
        const sp = document.getElementById('nsw-space').value;
        const name = document.getElementById('nsw-name').value.trim() || 'Swatch';
        if (sp === 'CMYK') {
          this.doc.addSwatch({
            name, space: 'CMYK',
            c: parseFloat(document.getElementById('nsw-c').value) || 0,
            m: parseFloat(document.getElementById('nsw-m').value) || 0,
            y: parseFloat(document.getElementById('nsw-y').value) || 0,
            k: parseFloat(document.getElementById('nsw-k').value) || 0
          });
        } else {
          this.doc.addSwatch({
            name, space: 'RGB',
            r: parseFloat(document.getElementById('nsw-c').value) || 0,
            g: parseFloat(document.getElementById('nsw-m').value) || 0,
            b: parseFloat(document.getElementById('nsw-y').value) || 0
          });
        }
        this._closeModal();
        this.commitEdit();
      };
    };
  }

  _renderLinksPanel(body) {
    const imgFrames = this.doc.frames
      .filter(f => !!f.imageAssetId)
      .map(f => ({ page: this.doc.getPageById(f.pageId)?.name || '1', f, img: this.doc.assets[f.imageAssetId] }));
    body.innerHTML = `
      <div class="panel-sec">
        <div class="sec-head"><strong>Links (${imgFrames.length})</strong><button class="btn small primary" id="lnk-place">+ Place</button></div>
        <div class="list-box">
          ${imgFrames.length === 0 ? '<p class="xs muted">No pictures placed.</p>' : imgFrames.map(({ page, f, img }) => {
            const ppi = this.doc.effectivePpi(f.id);
            return `
              <div class="list-row">
                <span class="grow">
                  <strong>${xmlEscape(img?.fileName || 'Image')}</strong><br/>
                  <span class="xs muted">P.${xmlEscape(page)} · ${img?.pixelsW}×${img?.pixelsH} · ${img?.colour} · ${ppi ? Math.round(ppi.x) + ' ppi' : ''}</span>
                </span>
                <button class="btn small lnk-relink" data-fid="${f.id}">Relink</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
    document.getElementById('lnk-place').onclick = () => this.triggerPlacePicture();
    body.querySelectorAll('.lnk-relink').forEach(btn => {
      btn.onclick = () => this.triggerRelinkPicture(btn.dataset.fid);
    });
  }

  _renderPreflightPanel(body) {
    const issues = this.doc.preflight(true);
    body.innerHTML = `
      <div class="panel-sec">
        <strong>Live Preflight (${issues.length})</strong>
        <div class="list-box" style="margin-top:6px">
          ${issues.length === 0 ? '<p class="xs" style="color:#22c55e">No preflight issues.</p>' : issues.map(i => `
            <div class="list-row pf-item" data-frame="${i.frame || ''}" style="cursor:pointer">
              <span class="pf-dot" style="background:${i.severity === 'error' ? '#ef4444' : '#f59e0b'}"></span>
              <span class="grow xs">p.${xmlEscape(String(i.page))}: ${xmlEscape(i.message)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    body.querySelectorAll('.pf-item').forEach(el => {
      el.onclick = () => {
        const f = this.doc.getFrameById(el.dataset.frame);
        if (!f) return;
        const i = this.doc.getSpreads().findIndex(sp => sp.pages.some(p => p.id === f.pageId));
        if (i >= 0) this.goSpread(i);
        this.state.selectedIds = [f.id];
        this.refreshAllUI();
      };
    });
  }

  _renderComicsPanel(body) {
    body.innerHTML = `
      <div class="panel-sec">
        <strong>Comic Panel &amp; Balloon Tools</strong>
        <div class="form-grid" style="margin-top:6px">
          <label>Gutter pt<input id="cm-gut" type="number" value="${this.state.gutterPt}" /></label>
          <label>Grid Rows<input id="cm-rows" type="number" min="1" max="6" value="${this.state.panelGridRows}" /></label>
          <label>Grid Cols<input id="cm-cols" type="number" min="1" max="6" value="${this.state.panelGridCols}" /></label>
        </div>
        <div class="row" style="margin-top:8px;flex-wrap:wrap;gap:4px">
          <button class="btn small" id="cm-slice-v">Slice Vertical</button>
          <button class="btn small" id="cm-slice-h">Slice Horizontal</button>
          <button class="btn small" id="cm-scissors">Freehand Cut (C)</button>
        </div>
      </div>
    `;
    document.getElementById('cm-gut').onchange = (e) => { this.state.gutterPt = Math.max(0, parseFloat(e.target.value) || 9); };
    document.getElementById('cm-rows').onchange = (e) => { this.state.panelGridRows = clamp(parseInt(e.target.value, 10) || 2, 1, 6); };
    document.getElementById('cm-cols').onchange = (e) => { this.state.panelGridCols = clamp(parseInt(e.target.value, 10) || 2, 1, 6); };
    document.getElementById('cm-slice-v').onclick = () => this.sliceSelectedFrame('v');
    document.getElementById('cm-slice-h').onclick = () => this.sliceSelectedFrame('h');
    document.getElementById('cm-scissors').onclick = () => this.setTool('scissors');
  }

  _renderScriptPanel(body) {
    body.innerHTML = `
      <div class="panel-sec">
        <strong>Comic Script Importer</strong>
        <textarea id="sc-text" rows="6" style="width:100%;margin-top:4px">${xmlEscape(this.doc.scriptText || 'PAGE 1\nPANEL 1\nHERO (WHISPER): Keep quiet...\nVILLAIN (SHOUT): I HEAR YOU!\nCAPTION: Meanwhile, across town...')}</textarea>
        <button class="btn small primary" id="sc-parse" style="margin-top:4px">Parse Script</button>
        <div class="list-box" id="sc-items" style="margin-top:6px">
          ${(this.doc.scriptLines || []).map((it, idx) => `
            <div class="list-row sc-item ${this.activeScriptItem === it ? 'active' : ''}" data-idx="${idx}" style="cursor:pointer">
              <span class="grow xs"><strong>${xmlEscape(it.speaker || '')}</strong> (${xmlEscape(it.type === 'dialogue' ? it.balloonShape : it.type)}): ${xmlEscape(it.text)}</span>
              ${it.placed ? '<span class="xs" style="color:#22c55e">✓</span>' : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
    document.getElementById('sc-parse').onclick = () => {
      const txt = document.getElementById('sc-text').value;
      this.doc.scriptText = txt;
      this.doc.parseComicScript(txt); // P1: was an undefined global
      this.refreshAllUI();
    };
    body.querySelectorAll('.sc-item').forEach(el => {
      el.onclick = () => {
        this.activeScriptItem = this.doc.scriptLines[parseInt(el.dataset.idx, 10)];
        this.refreshAllUI();
        this.toast('Click on the page to place this balloon.');
      };
    });
  }

  _renderFindPanel(body) {
    body.innerHTML = `
      <div class="panel-sec">
        <strong>Find &amp; Change</strong>
        <div class="form-grid" style="margin-top:6px">
          <label>Find<input id="fc-find" /></label>
          <label>Replace<input id="fc-rep" /></label>
        </div>
        <button class="btn small primary" id="fc-all" style="margin-top:6px">Replace All</button>
      </div>
    `;
    document.getElementById('fc-all').onclick = () => {
      const q = document.getElementById('fc-find').value;
      const r = document.getElementById('fc-rep').value;
      if (!q) return;
      let count = 0;
      for (const sid of Object.keys(this.doc.stories)) {
        const st = this.doc.stories[sid];
        const parts = st.text.split(q);
        if (parts.length > 1) {
          count += parts.length - 1;
          st.text = parts.join(r);
        }
      }
      this.commitEdit();
      this.toast(`Replaced ${count} occurrence(s).`);
    };
  }

  // ---- Modals ----
  _showModal(title, innerHtml) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-backdrop" id="modal-bg">
        <div class="modal-card">
          <div class="modal-head"><strong>${xmlEscape(title)}</strong><button class="btn small" id="modal-close">×</button></div>
          <div class="modal-body">${innerHtml}</div>
        </div>
      </div>
    `;
    document.getElementById('modal-close').onclick = () => this._closeModal();
    document.getElementById('modal-bg').onclick = (e) => { if (e.target.id === 'modal-bg') this._closeModal(); };
  }

  _closeModal() {
    document.getElementById('modal-root').innerHTML = '';
  }

  openNewDocModal() {
    const presets = TorPresets.list();
    this._showModal('New Document & Presets', `
      <div class="form-grid">
        <label>Preset
          <select id="nd-preset">
            ${presets.map((p, i) => `<option value="${i}">${xmlEscape(p.name)}</option>`).join('')}
          </select>
        </label>
        <label>Pages<input id="nd-pages" type="number" min="1" max="100" value="4" /></label>
        <label>Width (in)<input id="nd-w" type="number" step="0.125" value="${presets[0].w}" /></label>
        <label>Height (in)<input id="nd-h" type="number" step="0.125" value="${presets[0].h}" /></label>
        <label>Bleed (in)<input id="nd-bleed" type="number" step="0.0625" value="${presets[0].bleed}" /></label>
        <label>Facing Pages<input id="nd-facing" type="checkbox" ${presets[0].facing ? 'checked' : ''} /></label>
      </div>
      <div class="row" style="margin-top:8px">
        <input id="nd-save-name" placeholder="Save current as preset..." class="grow" />
        <button class="btn small" id="nd-save-preset">Save Preset</button>
      </div>
      <div class="modal-actions">
        <button class="btn primary" id="nd-create">Create Document</button>
      </div>
    `);
    const sel = document.getElementById('nd-preset');
    sel.onchange = () => {
      const p = presets[parseInt(sel.value, 10)];
      if (!p) return;
      document.getElementById('nd-w').value = p.w;
      document.getElementById('nd-h').value = p.h;
      document.getElementById('nd-bleed').value = p.bleed;
      document.getElementById('nd-facing').checked = !!p.facing;
    };
    document.getElementById('nd-save-preset').onclick = () => {
      const nm = document.getElementById('nd-save-name').value.trim();
      if (!nm) return;
      TorPresets.saveCustom({
        name: nm,
        w: parseFloat(document.getElementById('nd-w').value) || 6.625,
        h: parseFloat(document.getElementById('nd-h').value) || 10.25,
        bleed: parseFloat(document.getElementById('nd-bleed').value) || 0.125,
        facing: document.getElementById('nd-facing').checked
      });
      this.toast(`Saved preset "${nm}"`);
      this.openNewDocModal();
    };
    document.getElementById('nd-create').onclick = () => {
      this.doc = new TorDocument({
        w: parseFloat(document.getElementById('nd-w').value) || 6.625,
        h: parseFloat(document.getElementById('nd-h').value) || 10.25,
        bleed: parseFloat(document.getElementById('nd-bleed').value) || 0.125,
        pages: clamp(parseInt(document.getElementById('nd-pages').value, 10) || 1, 1, 100),
        facing: document.getElementById('nd-facing').checked
      });
      this.state.doc = this.doc;
      this.undoMgr.reset(this.doc.takeSnapshot());
      this.state.currentSpreadIndex = 0;
      this.state.selectedIds = [];
      this._closeModal();
      this.fitSpread();
      this.refreshAllUI();
    };
  }

  openExportModal() {
    this._showModal('Export PDF / PNG / JPEG', `
      <div class="form-grid">
        <label>Format
          <select id="ex-fmt">
            <option value="pdf-press">Press PDF (CMYK, PDF/X-1a style)</option>
            <option value="pdf-proof">Proof PDF (keeps RGB and transparency)</option>
            <option value="pdf-screen">Screen PDF (RGB)</option>
            <option value="png">PNG Image (Current Spread, 300 ppi)</option>
            <option value="jpeg">JPEG Image (Current Spread, 300 ppi)</option>
          </select>
        </label>
        <label>On Press Problem
          <select id="ex-prob">
            <option value="fail">Stop and list what's wrong</option>
            <option value="fix">Fix: convert RGB (simple, no profile) and flatten see-through items</option>
          </select>
        </label>
        <label>Include Bleed<input id="ex-bleed" type="checkbox" checked /></label>
        <label>Crop and Registration Marks<input id="ex-marks" type="checkbox" /></label>
        <label>Pages
          <select id="ex-layout">
            <option value="single">Single pages</option>
            <option value="spreads">Reader spreads</option>
            <option value="booklet">Booklet (printer's order)</option>
          </select>
        </label>
        <label>Print Condition (press)
          <select id="ex-oi">
            <option value="CGATS TR 001">CGATS TR 001 (SWOP)</option>
            <option value="FOGRA39">FOGRA39 (Coated)</option>
          </select>
        </label>
      </div>
      <div id="ex-report" class="xs" style="margin-top:8px"></div>
      <div class="modal-actions">
        <button class="btn primary" id="ex-go">Export</button>
      </div>
    `);
    document.getElementById('ex-go').onclick = async () => {
      const fmt = document.getElementById('ex-fmt').value;
      const repEl = document.getElementById('ex-report');
      if (fmt === 'png' || fmt === 'jpeg') {
        this._exportSpreadRaster(fmt);
        this._closeModal();
        return;
      }
      try {
        const bytes = await PDFExporter.export(this.doc, {
          preset: fmt.slice(4), // P9: 'press' | 'proof' | 'screen'
          outputCondition: document.getElementById('ex-oi').value,
          spreads: document.getElementById('ex-layout').value === 'spreads',
          booklet: document.getElementById('ex-layout').value === 'booklet',
          onProblem: document.getElementById('ex-prob').value,
          bleed: document.getElementById('ex-bleed').checked,
          marks: document.getElementById('ex-marks').checked
        });
        const fname = (this.doc.title.replace(/\.(tord|idml)$/i, '') || 'Untitled') + `-${fmt.slice(4)}.pdf`;
        this._downloadBytes(bytes, fname, 'application/pdf');
        const rep = PDFExporter.lastExportReport;
        if (rep && rep.rasterised && rep.rasterised.length > 0) {
          repEl.innerHTML = `<strong>Rasterised for transparency flattening (300 ppi):</strong><ul>${rep.rasterised.map(r => `<li>${xmlEscape(r)}</li>`).join('')}</ul>`;
          this.toast(`Exported ${fname} (${rep.rasterised.length} object(s) rasterised).`);
        } else {
          this._closeModal();
          this.toast(`Exported ${fname}`);
        }
      } catch (err) {
        repEl.innerHTML = `<span style="color:#ef4444">${xmlEscape(err.message)}</span>`;
      }
    };
  }

  _exportSpreadRaster(fmt) {
    const spreads = this.doc.getSpreads();
    const sp = spreads[this.state.currentSpreadIndex] || spreads[0];
    if (!sp) return;
    const scale = 300 / 72;
    const totalW = sp.pages.reduce((a, p) => a + p.w, 0);
    const maxH = Math.max(...sp.pages.map(p => p.h));
    const off = document.createElement('canvas');
    off.width = Math.round(totalW * scale);
    off.height = Math.round(maxH * scale);
    const exportState = {
      ...this.state,
      zoom: scale, panX: 0, panY: 0,
      previewMode: true, showGuides: false, showRulers: false, showComicGuides: false,
      selectedIds: [], editingTextFrameId: null
    };
    const r = new StudioRenderer(off, exportState);
    r.render();
    const mime = fmt === 'jpeg' ? 'image/jpeg' : 'image/png';
    const dataUrl = off.toDataURL(mime, 0.92);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${this.doc.title.replace(/\.(tord|idml)$/i, '') || 'Untitled'}-spread${this.state.currentSpreadIndex + 1}.${fmt === 'jpeg' ? 'jpg' : 'png'}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    this.toast(`Exported ${fmt.toUpperCase()} at 300 ppi.`);
  }

  openShortcutsModal() {
    this._showModal('Keyboard Shortcuts (Click any shortcut to rebind)', `
      <div class="row" style="margin-bottom:8px">
        <input id="sc-filter" placeholder="Filter shortcuts..." class="grow" />
        <button class="btn small" id="sc-reset">Reset Defaults</button>
      </div>
      <div id="sc-list" style="max-height:360px;overflow:auto"></div>
    `);
    const renderList = (q = '') => {
      const ql = q.toLowerCase();
      const rows = this.shortcuts.filter(s => !ql || s.label.toLowerCase().includes(ql) || s.combo.toLowerCase().includes(ql));
      document.getElementById('sc-list').innerHTML = rows.map(s => `
        <div class="list-row">
          <span class="grow">${xmlEscape(s.label)}${s.browserReserved ? `<br/><span class="xs muted">Browser reserves ${xmlEscape(s.browserReserved)}</span>` : ''}</span>
          <button class="btn small sc-rebind" data-id="${xmlEscape(s.id)}">${xmlEscape(s.combo)}</button>
        </div>
      `).join('');
      document.querySelectorAll('.sc-rebind').forEach(btn => {
        btn.onclick = () => {
          btn.textContent = 'Press key...';
          const handler = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (['Control','Shift','Alt','Meta'].includes(ev.key)) return;
            window.removeEventListener('keydown', handler, true);
            const sc = this.shortcuts.find(x => x.id === btn.dataset.id);
            if (sc) {
              sc.combo = this._eventToCombo(ev);
              this._saveCustomShortcuts();
              renderList(document.getElementById('sc-filter').value);
              this.toast(`Bound ${sc.label} to ${sc.combo}`);
            }
          };
          window.addEventListener('keydown', handler, true);
        };
      });
    };
    renderList();
    document.getElementById('sc-filter').oninput = (e) => renderList(e.target.value);
    document.getElementById('sc-reset').onclick = () => {
      localStorage.removeItem('tor_designs_shortcuts_v1');
      this.shortcuts = buildShortcutRegistry(this);
      renderList(document.getElementById('sc-filter').value);
      this.toast('Reset shortcuts to defaults.');
    };
  }

  openHelpModal() {
    this._showModal(`Tor Designs v${TOR_VERSION} — Help & Honest Limits`, `
      <p><strong>Tor Designs</strong> is an offline single-file page layout studio. Opens IDML files, saves native <code>.tord</code> archives, and exports print-ready PDFs.</p>
      <h4>Honest Limits</h4>
      <ul class="xs">
        <li><strong>PDF Placement:</strong> Labelled <code>STAND-IN</code> — placing PDF pages directly is not yet implemented; convert to PNG/JPEG/TIFF first.</li>
        <li><strong>ICC Color Profiles:</strong> Screen preview of CMYK is approximate (no ICC profile); Press RGB-to-CMYK conversion uses simple formula without ICC profiles.</li>
        <li><strong>Press PDF:</strong> Aims at PDF/X-1a rules ("PDF/X-1a style, not certified").</li>
        <li><strong>IDML Export:</strong> Line breaks may differ in other layout programs due to differing hyphenation and composition engines.</li>
        <li><strong>Browser Shortcuts:</strong> Browsers reserve <code>Ctrl+N</code> and <code>Ctrl+W</code>; use <code>Alt+N</code> for New Document.</li>
      </ul>
    `);
  }
}

// ----------------------------------------------------------------------------
// §3 Test-Facing Contract: window.TorDesigns (thin door onto the same App/Doc)
// ----------------------------------------------------------------------------
const app = new TorStudioApp();
const readyPromise = app.init();

window.TorDesigns = {
  version: TOR_VERSION,
  ready: readyPromise,
  _app: app,

  newDoc(opts = {}) {
    app.doc = new TorDocument(opts);
    app.state.doc = app.doc;
    app.undoMgr.reset(app.doc.takeSnapshot());
    app.state.currentSpreadIndex = 0;
    app.state.selectedIds = [];
    app.state.editingTextFrameId = null;
    app.fitSpread();
    app.refreshAllUI();
  },

  async openIDML(arrayBuffer) {
    const { doc, warnings } = await IDMLEngine.open(arrayBuffer, 'input.idml');
    app.doc = doc;
    app.state.doc = doc;
    app.undoMgr.reset(doc.takeSnapshot());
    app.state.currentSpreadIndex = 0;
    app.state.selectedIds = [];
    app.state.editingTextFrameId = null;
    app.fitSpread();
    app.refreshAllUI();
    return { warnings };
  },

  async saveIDML() {
    return await IDMLEngine.save(app.doc);
  },

  async openNative(arrayBuffer) {
    const doc = await TorDocument.openNative(arrayBuffer, 'input.tord');
    app.doc = doc;
    app.state.doc = doc;
    app.undoMgr.reset(doc.takeSnapshot());
    app.state.currentSpreadIndex = 0;
    app.state.selectedIds = [];
    app.state.editingTextFrameId = null;
    app.fitSpread();
    app.refreshAllUI();
  },

  async saveNative() {
    return await app.doc.saveNative();
  },

  async exportPDF(opts = {}) {
    return await PDFExporter.export(app.doc, opts);
  },

  async loadFont(arrayBuffer) {
    const parsed = await FontRegistry.registerBuffer(arrayBuffer, 'loaded.ttf', false);
    app.doc.embeddedFonts[FontRegistry.key(parsed.family, parsed.style)] = { fileName: parsed.fileName, bytes: new Uint8Array(arrayBuffer) };
    app.doc.invalidateLayout();
    app.refreshAllUI();
    return { family: parsed.family, style: parsed.style };
  },

  addFrame({ page = 1, x = 0, y = 0, w = 2, h = 1, kind = 'rect' } = {}) {
    const f = app.doc.addFramePt({
      pageIndex: page,
      x: x * PT_PER_IN, y: y * PT_PER_IN, w: w * PT_PER_IN, h: h * PT_PER_IN,
      kind
    });
    app.commitEdit();
    return f.id;
  },

  setText(id, str) {
    app.doc.setFrameText(id, str);
    app.commitEdit();
  },

  link(fromId, toId) {
    app.doc.linkFrames(fromId, toId);
    app.commitEdit();
  },

  setStyle(id, styleObj) {
    app.doc.setStoryStyle(id, styleObj);
    app.commitEdit();
  },

  addSwatch(sw) {
    app.doc.addSwatch(sw);
    app.commitEdit();
  },

  fill(id, swatchName) {
    const f = app.doc.getFrameById(id);
    if (!f) throw new Error(`Frame "${id}" not found.`);
    f.fill = swatchName;
    app.commitEdit();
  },

  setOpacity(id, val) {
    const f = app.doc.getFrameById(id);
    if (!f) throw new Error(`Frame "${id}" not found.`);
    f.opacity = clamp(Number(val), 0, 1);
    app.commitEdit();
  },

  async placePicture(id, arrayBuffer, fileName = 'image.png') {
    const info = await app.doc.placePicture(id, arrayBuffer, fileName);
    app.commitEdit();
    return info;
  },

  effectivePpi(id) {
    return app.doc.effectivePpi(id);
  },

  dump() {
    return app.doc.dump();
  },

  lines(storyId) {
    const f = app.doc.getFrameById(storyId);
    const sid = (f && f.storyId) ? f.storyId : storyId;
    const lay = app.doc.layoutStory(sid);
    return lay.lines.map(l => ({
      frame: l.frame,
      text: l.text,
      x: round4(l.x / PT_PER_IN),
      baseline: round4(l.baseline / PT_PER_IN),
      width: round4(l.width / PT_PER_IN),
      hyphenated: !!l.hyphenated
    }));
  },

  overset(storyId) {
    const f = app.doc.getFrameById(storyId);
    const sid = (f && f.storyId) ? f.storyId : storyId;
    return app.doc.layoutStory(sid).overset;
  },

  undo() { app.undo(); },
  redo() { app.redo(); },
  preflight() { return app.doc.preflight(false); }
};
