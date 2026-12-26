// ============================================================================
// STAGE 8: STUDIO UI, SHORTCUTS (80+), PANELS (12), TOOLS (20) & PUBLIC API
// ============================================================================
'use strict';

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
    // Tools (20)
    ...TOOL_DEFS.map(t => ({
      id: `tool.${t.id}`, label: `Tool: ${t.name}`, combo: t.key, category: 'Tools',
      run: () => app.setTool(t.id)
    })),
    // File & Document (10)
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
    // Edit & Undo (14)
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
    // Object & Arrange (14)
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
    // Nudge (12)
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
    // Typography (11)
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
    // View & Panels (16)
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
    this.activeScriptItem = null;
    this.autosaveTimer = null;

    this.state = {
      doc: this.doc,
      tool: 'select',
      prevToolBeforeSpace: null,
      balloonShape: 'speech-oval',
      currentSpreadIndex: 0,
      selectedIds: [],
      editingTextFrameId: null,
      zoom: 0.85,
      panX: 60,
      panY: 40,
      theme: 'dark',
      showGuides: true,
      showComicGuides: false,
      showRulers: true,
      previewMode: false,
      panelsHidden: false,
      activePanel: 'pages',
      snapEnabled: true,
      refPoint: 0, // 0..8 (9-point reference proxy)
      smartGuides: [],
      dragCreateRect: null
    };

    this.shortcuts = buildShortcutRegistry(this);
    this.renderer = null;
    this._drag = null;
  }

  async init() {
    await FontRegistry.initBuiltins();
    this._mountDOM();
    this.renderer = new StudioRenderer(this.els.canvas, this.state);
    this._bindEvents();
    this.fitSpread();
    this.refreshAllUI();
    await this._checkCrashRecovery();
  }

  _mountDOM() {
    this.els = {
      canvas: document.getElementById('studio-canvas'),
      toolbar: document.getElementById('left-toolbar'),
      panelTabs: document.getElementById('panel-tabs'),
      panelBody: document.getElementById('panel-body'),
      rightDock: document.getElementById('right-dock'),
      ctxBar: document.getElementById('context-bar'),
      statusBar: document.getElementById('status-bar'),
      banner: document.getElementById('top-banner'),
      modalRoot: document.getElementById('modal-root'),
      fileInput: document.getElementById('hidden-file-input'),
      placeInput: document.getElementById('hidden-place-input'),
      fontInput: document.getElementById('hidden-font-input'),
      versionBadge: document.getElementById('version-badge')
    };
    if (this.els.versionBadge) this.els.versionBadge.textContent = `v${TOR_VERSION}`;

    // Render 20 tools
    this.els.toolbar.innerHTML = TOOL_DEFS.map(t =>
      `<button class="tool-btn" data-tool="${t.id}" title="${t.name} (${t.key})" aria-label="${t.name}"><svg viewBox="0 0 16 16" width="16" height="16">${t.icon}</svg><span class="tool-key">${t.key}</span></button>`
    ).join('');

    // Render 12 panel tabs
    this.els.panelTabs.innerHTML = PANEL_DEFS.map(p =>
      `<button class="panel-tab" data-panel="${p.id}" title="${p.label}${p.key ? ' (' + p.key + ')' : ''}">${p.label}</button>`
    ).join('');
  }

  _bindEvents() {
    const canvas = this.els.canvas;

    // Toolbar clicks
    this.els.toolbar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tool]');
      if (btn) this.setTool(btn.dataset.tool);
    });

    // Panel tab clicks
    this.els.panelTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-panel]');
      if (btn) this.openPanel(btn.dataset.panel);
    });

    // Top menu buttons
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

    // File inputs
    this.els.fileInput.onchange = async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (f) await this.openAnyFile(f);
    };
    this.els.placeInput.onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (files.length) await this.placeFilesIntoSelection(files);
    };
    this.els.fontInput.onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      for (const f of files) {
        try {
          const buf = await f.arrayBuffer();
          const parsed = await FontRegistry.registerBuffer(buf, f.name, false);
          this.doc.embeddedFonts[FontRegistry.key(parsed.family, parsed.style)] = { fileName: f.name, bytes: new Uint8Array(buf) };
          this.doc.invalidateLayout();
          this.showToast(`Loaded font: ${parsed.family} (${parsed.style})`);
          this.refreshAllUI();
        } catch (err) { this.showError(err.message); }
      }
    };

    // Drag & drop files onto pasteboard (M4, M16, M26, M37)
    canvas.addEventListener('dragover', (e) => { e.preventDefault(); });
    canvas.addEventListener('drop', async (e) => {
      e.preventDefault();
      const files = Array.from(e.dataTransfer.files || []);
      for (const f of files) {
        const low = f.name.toLowerCase();
        if (low.endsWith('.tord') || low.endsWith('.idml') || low.endsWith('.indd')) {
          await this.openAnyFile(f);
        } else if (low.endsWith('.ttf') || low.endsWith('.otf')) {
          try {
            const buf = await f.arrayBuffer();
            const parsed = await FontRegistry.registerBuffer(buf, f.name, false);
            this.doc.embeddedFonts[FontRegistry.key(parsed.family, parsed.style)] = { fileName: f.name, bytes: new Uint8Array(buf) };
            this.doc.invalidateLayout();
            this.showToast(`Loaded font: ${parsed.family} ${parsed.style}`);
            this.refreshAllUI();
          } catch (err) { this.showError(err.message); }
        } else {
          await this.placeFilesIntoSelection([f]);
        }
      }
    });

    // Canvas mouse interactions
    canvas.addEventListener('mousedown', (e) => this._onCanvasDown(e));
    window.addEventListener('mousemove', (e) => this._onCanvasMove(e));
    window.addEventListener('mouseup', (e) => this._onCanvasUp(e));
    canvas.addEventListener('dblclick', (e) => this._onCanvasDblClick(e));
    canvas.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        this.setZoom(this.state.zoom * factor);
      } else {
        this.state.panX -= e.deltaX;
        this.state.panY -= e.deltaY;
        this.render();
      }
    }, { passive: false });

    // Keyboard shortcuts & live text typing
    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' && this.state.prevToolBeforeSpace) {
        this.state.tool = this.state.prevToolBeforeSpace;
        this.state.prevToolBeforeSpace = null;
        this.refreshToolbar();
      }
    });

    // M5: Warn before leaving with unsaved changes
    window.addEventListener('beforeunload', (e) => {
      if (this.doc && this.doc.dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    window.addEventListener('resize', () => this.render());
  }

  _comboFromEvent(e) {
    const parts = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    let k = e.key;
    if (k.length === 1) k = k.toUpperCase();
    if (k === ' ') k = 'Space';
    parts.push(k);
    return parts.join('+');
  }

  _onKeyDown(e) {
    // Do not hijack keys when typing in an input/textarea/select
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    // Live text editing inside a selected TextFrame / Balloon (Test 8!)
    if (this.state.editingTextFrameId) {
      const f = this.doc.getFrameById(this.state.editingTextFrameId);
      if (f && f.storyId && this.doc.stories[f.storyId]) {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.state.editingTextFrameId = null;
          this.render();
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) this.redo(); else this.undo();
          return;
        }
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          const st = this.doc.stories[f.storyId];
          if (e.key === 'Backspace') {
            e.preventDefault();
            this.doc.setFrameText(f.id, (st.text || '').slice(0, -1));
            this.commitEdit();
            return;
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            this.doc.setFrameText(f.id, (st.text || '') + '\n');
            this.commitEdit();
            return;
          }
          if (e.key.length === 1) {
            e.preventDefault();
            this.doc.setFrameText(f.id, (st.text || '') + e.key);
            this.commitEdit();
            return;
          }
        }
      }
    }

    // Spacebar = temporary Hand tool
    if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey && !this.state.prevToolBeforeSpace) {
      e.preventDefault();
      this.state.prevToolBeforeSpace = this.state.tool;
      this.state.tool = 'hand';
      this.refreshToolbar();
      return;
    }

    const combo = this._comboFromEvent(e);
    const match = this.shortcuts.find(sc => sc.combo.toLowerCase() === combo.toLowerCase());
    if (match) {
      e.preventDefault();
      match.run();
    }
  }

  _canvasCoords(e) {
    const rect = this.els.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const [dx, dy] = this.renderer.screenToDoc(sx, sy);
    return { sx, sy, dx, dy };
  }

  _hitTestFrame(dx, dy) {
    const layout = this.renderer.spreadLayout;
    for (let li = this.doc.layers.length - 1; li >= 0; li--) {
      const layer = this.doc.layers[li];
      if (!layer.visible || layer.locked) continue;
      for (const pl of layout) {
        const frames = this.doc.frames.filter(f => f.pageId === pl.page.id && f.layerId === layer.id);
        for (let i = frames.length - 1; i >= 0; i--) {
          const f = frames[i];
          const fx = pl.x + f.x, fy = pl.y + f.y;
          if (dx >= fx && dx <= fx + f.w && dy >= fy && dy <= fy + f.h) {
            return { frame: f, pl };
          }
        }
      }
    }
    return null;
  }

  _hitTestTailHandle(dx, dy) {
    const tol = 10 / this.state.zoom;
    for (const fid of this.state.selectedIds) {
      const f = this.doc.getFrameById(fid);
      if (!f || f.subKind !== 'balloon' || !f.balloon || !f.balloon.tails) continue;
      const pl = this.renderer.spreadLayout.find(x => x.page.id === f.pageId);
      if (!pl) continue;
      for (let ti = 0; ti < f.balloon.tails.length; ti++) {
        const t = f.balloon.tails[ti];
        const tx = pl.x + f.x + t.tipX, ty = pl.y + f.y + t.tipY;
        if (Math.hypot(dx - tx, dy - ty) <= tol) return { frame: f, tailIndex: ti, pl };
      }
    }
    return null;
  }

  _hitTestResizeHandle(dx, dy) {
    const tol = 8 / this.state.zoom;
    for (const fid of this.state.selectedIds) {
      const f = this.doc.getFrameById(fid);
      if (!f || f.locked) continue;
      const pl = this.renderer.spreadLayout.find(x => x.page.id === f.pageId);
      if (!pl) continue;
      const fx = pl.x + f.x, fy = pl.y + f.y;
      const handles = [
        { k: 'nw', x: fx, y: fy }, { k: 'n', x: fx + f.w / 2, y: fy }, { k: 'ne', x: fx + f.w, y: fy },
        { k: 'e', x: fx + f.w, y: fy + f.h / 2 }, { k: 'se', x: fx + f.w, y: fy + f.h },
        { k: 's', x: fx + f.w / 2, y: fy + f.h }, { k: 'sw', x: fx, y: fy + f.h }, { k: 'w', x: fx, y: fy + f.h / 2 }
      ];
      for (const h of handles) {
        if (Math.abs(dx - h.x) <= tol && Math.abs(dy - h.y) <= tol) return { frame: f, handle: h.k, pl };
      }
    }
    return null;
  }

  _onCanvasDown(e) {
    const { sx, sy, dx, dy } = this._canvasCoords(e);
    const tool = this.state.tool;

    // Script lettering placement click (M32)
    if (this.activeScriptItem) {
      const pl = this.renderer.hitPage(dx, dy);
      if (pl) {
        const it = this.activeScriptItem;
        const kind = it.type === 'sfx' ? 'text' : 'balloon';
        const bShape = it.type === 'caption' ? 'caption' : 'speech-oval';
        const f = this.doc.addFramePt({
          pageId: pl.page.id,
          x: dx - pl.x - 80, y: dy - pl.y - 30, w: 160, h: 60,
          kind, balloonShape: bShape,
          fill: it.type === 'caption' ? 'Warm Caption' : (it.type === 'sfx' ? '[None]' : '[Paper]'),
          stroke: it.type === 'sfx' ? '[None]' : '[Black]',
          text: it.text,
          textStyle: it.type === 'sfx' ? { family: 'Comic Neue', style: 'Bold Italic', size: 28, fill: 'Accent Pink', align: 'center' } : undefined
        });
        it.placed = true;
        this.activeScriptItem = null;
        this.state.selectedIds = [f.id];
        this.commitEdit();
      }
      return;
    }

    if (tool === 'hand') {
      this._drag = { mode: 'pan', startSX: sx, startSY: sy, origPanX: this.state.panX, origPanY: this.state.panY };
      return;
    }
    if (tool === 'zoom') {
      this.setZoom(this.state.zoom * (e.altKey ? 0.8 : 1.25));
      return;
    }
    if (tool === 'scissors') {
      const hit = this._hitTestFrame(dx, dy);
      if (hit) {
        const ratio = clamp((dx - (hit.pl.x + hit.frame.x)) / hit.frame.w, 0.2, 0.8);
        this.doc.sliceFrame(hit.frame.id, e.shiftKey ? 'h' : 'v', ratio, 9);
        this.commitEdit();
      }
      return;
    }

    if (tool === 'select' || tool === 'direct') {
      this.state.editingTextFrameId = null;
      // 1. Check balloon tail handle first
      const tailHit = this._hitTestTailHandle(dx, dy);
      if (tailHit) {
        this._drag = { mode: 'tail', frame: tailHit.frame, tailIndex: tailHit.tailIndex, pl: tailHit.pl, moved: false };
        return;
      }
      // 2. Check resize handle
      const resHit = this._hitTestResizeHandle(dx, dy);
      if (resHit) {
        const f = resHit.frame;
        this._drag = { mode: 'resize', frame: f, handle: resHit.handle, startDX: dx, startDY: dy, orig: { x: f.x, y: f.y, w: f.w, h: f.h }, moved: false };
        return;
      }
      // 3. Check frame body hit
      const hit = this._hitTestFrame(dx, dy);
      if (hit) {
        let targetFrame = hit.frame;
        if (e.altKey) {
          // Alt-drag duplicates!
          const clone = JSON.parse(JSON.stringify(targetFrame));
          clone.id = uid('u');
          if (clone.storyId && this.doc.stories[clone.storyId]) {
            const nsid = uid('st');
            this.doc.stories[nsid] = JSON.parse(JSON.stringify(this.doc.stories[clone.storyId]));
            this.doc.stories[nsid].id = nsid;
            clone.storyId = nsid;
          }
          this.doc.frames.push(clone);
          targetFrame = clone;
        }
        if (e.shiftKey) {
          if (!this.state.selectedIds.includes(targetFrame.id)) this.state.selectedIds.push(targetFrame.id);
        } else {
          this.state.selectedIds = [targetFrame.id];
        }
        this._drag = {
          mode: 'move', startDX: dx, startDY: dy, moved: false,
          origPositions: this.state.selectedIds.map(id => {
            const fr = this.doc.getFrameById(id);
            return { id, x: fr.x, y: fr.y };
          })
        };
        this.refreshAllUI();
      } else {
        this.state.selectedIds = [];
        this.refreshAllUI();
      }
      return;
    }

    if (tool === 'type') {
      const hit = this._hitTestFrame(dx, dy);
      if (hit && hit.frame.kind === 'TextFrame') {
        this.state.selectedIds = [hit.frame.id];
        this.state.editingTextFrameId = hit.frame.id;
        this.refreshAllUI();
        return;
      }
    }

    // Creation tools: rect-frame, rect, oval, polygon, line, type, balloon, panel-grid
    const pl = this.renderer.hitPage(dx, dy);
    if (!pl) return;
    this._drag = { mode: 'create', tool, pl, startDX: dx, startDY: dy, curDX: dx, curDY: dy };
    this.state.dragCreateRect = { x: dx, y: dy, w: 0, h: 0 };
  }

  _onCanvasMove(e) {
    if (!this._drag) return;
    const { sx, sy, dx, dy } = this._canvasCoords(e);
    const d = this._drag;

    if (d.mode === 'pan') {
      this.state.panX = d.origPanX + (sx - d.startSX);
      this.state.panY = d.origPanY + (sy - d.startSY);
      this.render();
      return;
    }
    if (d.mode === 'tail') {
      const t = d.frame.balloon.tails[d.tailIndex];
      t.tipX = dx - (d.pl.x + d.frame.x);
      t.tipY = dy - (d.pl.y + d.frame.y);
      t.ctrlX = (d.frame.w * 0.5 + t.tipX) * 0.5 + 8;
      t.ctrlY = (d.frame.h * 0.5 + t.tipY) * 0.5;
      d.moved = true;
      this.render();
      return;
    }
    if (d.mode === 'move') {
      let offX = dx - d.startDX;
      let offY = dy - d.startDY;
      if (e.shiftKey) {
        if (Math.abs(offX) > Math.abs(offY)) offY = 0; else offX = 0;
      }
      for (const op of d.origPositions) {
        const f = this.doc.getFrameById(op.id);
        if (f && !f.locked) {
          f.x = op.x + offX;
          f.y = op.y + offY;
          this.doc.invalidateLayout(f.storyId);
        }
      }
      d.moved = true;
      this.render();
      return;
    }
    if (d.mode === 'resize') {
      const f = d.frame;
      const ddx = dx - d.startDX, ddy = dy - d.startDY;
      const o = d.orig;
      if (d.handle.includes('e')) f.w = Math.max(12, o.w + ddx);
      if (d.handle.includes('s')) f.h = Math.max(12, o.h + ddy);
      if (d.handle.includes('w')) { f.x = o.x + ddx; f.w = Math.max(12, o.w - ddx); }
      if (d.handle.includes('n')) { f.y = o.y + ddy; f.h = Math.max(12, o.h - ddy); }
      if (f.imageAssetId) this.doc.fitPicture(f, 'fill');
      this.doc.invalidateLayout(f.storyId);
      d.moved = true;
      this.render();
      return;
    }
    if (d.mode === 'create') {
      d.curDX = dx; d.curDY = dy;
      const x = Math.min(d.startDX, dx), y = Math.min(d.startDY, dy);
      let w = Math.abs(dx - d.startDX), h = Math.abs(dy - d.startDY);
      if (e.shiftKey) { const m = Math.max(w, h); w = m; h = m; }
      this.state.dragCreateRect = { x, y, w, h };
      this.render();
    }
  }

  _onCanvasUp(e) {
    if (!this._drag) return;
    const d = this._drag;
    this._drag = null;

    if (d.mode === 'move' || d.mode === 'resize' || d.mode === 'tail') {
      if (d.moved) this.commitEdit();
      return;
    }
    if (d.mode === 'create') {
      const r = this.state.dragCreateRect;
      this.state.dragCreateRect = null;
      const w = Math.max(r && r.w > 6 ? r.w : 144, 18);
      const h = Math.max(r && r.h > 6 ? r.h : (d.tool === 'balloon' ? 72 : 108), 18);
      const x = (r && r.w > 6 ? r.x : d.startDX) - d.pl.x;
      const y = (r && r.h > 6 ? r.y : d.startDY) - d.pl.y;

      const kindMap = {
        'rect-frame': 'picture',
        'rect': 'rect',
        'oval': 'oval',
        'polygon': 'polygon',
        'line': 'line',
        'type': 'text',
        'balloon': 'balloon'
      };
      if (d.tool === 'panel-grid') {
        const created = this.doc.createPanelGrid(d.pl.page.id, 3, 2, 0.125);
        this.state.selectedIds = created.map(c => c.id);
      } else {
        const kind = kindMap[d.tool] || 'rect';
        const f = this.doc.addFramePt({
          pageId: d.pl.page.id, x, y, w, h, kind,
          balloonShape: this.state.balloonShape,
          fill: kind === 'balloon' ? '[Paper]' : (kind === 'rect' || kind === 'oval' ? 'Panel Slate' : '[None]'),
          stroke: kind === 'text' ? '[None]' : '[Black]',
          strokeWeight: kind === 'text' ? 0 : 1.5,
          text: kind === 'balloon' ? '' : ''
        });
        this.state.selectedIds = [f.id];
        if (kind === 'text' || kind === 'balloon') {
          this.state.editingTextFrameId = f.id;
        }
      }
      this.commitEdit();
    }
  }

  _onCanvasDblClick(e) {
    const { dx, dy } = this._canvasCoords(e);
    const hit = this._hitTestFrame(dx, dy);
    if (hit && hit.frame.kind === 'TextFrame') {
      this.state.selectedIds = [hit.frame.id];
      this.state.editingTextFrameId = hit.frame.id;
      this.refreshAllUI();
    }
  }

  commitEdit() {
    this.doc.dirty = true;
    this.undoMgr.push(this.doc.takeSnapshot());
    this.refreshAllUI();
    this._scheduleAutosave();
  }

  _scheduleAutosave() {
    if (this.autosaveTimer) clearTimeout(this.autosaveTimer);
    this.autosaveTimer = setTimeout(async () => {
      const ok = await AutosaveStore.save(this.doc);
      if (!ok) {
        this._showBanner(`Storage warning: autosave could not write to IndexedDB (${AutosaveStore.lastError}). Save your .tord file manually.`, 'warn');
      }
    }, 1200);
  }

  async _checkCrashRecovery() {
    const rec = await AutosaveStore.load();
    if (rec && rec.bytes && rec.bytes.byteLength > 22) {
      const when = new Date(rec.savedAt).toLocaleTimeString();
      this._showBanner(
        `Recovered unsaved session "${rec.title}" from ${when}. <button id="btn-recover-now" class="btn-sm accent">Restore</button> <button id="btn-recover-dismiss" class="btn-sm">Dismiss</button>`,
        'info'
      );
      const rBtn = document.getElementById('btn-recover-now');
      const dBtn = document.getElementById('btn-recover-dismiss');
      if (rBtn) rBtn.onclick = async () => {
        try {
          const ab = rec.bytes.buffer.slice(rec.bytes.byteOffset, rec.bytes.byteOffset + rec.bytes.byteLength);
          this.doc = await TorDocument.openNative(ab, rec.title + '.tord');
          this.state.doc = this.doc;
          this.undoMgr.reset(this.doc.takeSnapshot());
          this.state.currentSpreadIndex = 0;
          this.state.selectedIds = [];
          this.hideBanner();
          this.fitSpread();
          this.refreshAllUI();
          this.showToast('Session restored.');
        } catch (err) { this.showError(err.message); }
      };
      if (dBtn) dBtn.onclick = async () => { await AutosaveStore.clear(); this.hideBanner(); };
    }
  }

  _showBanner(html, type = 'info') {
    this.els.banner.className = `top-banner ${type}`;
    this.els.banner.innerHTML = html;
    this.els.banner.style.display = 'flex';
  }
  hideBanner() { this.els.banner.style.display = 'none'; }

  showToast(msg) {
    const el = document.getElementById('toast-msg');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show';
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => { el.className = 'toast'; }, 3200);
  }

  showError(msg) {
    this._showBanner(`<span>${xmlEscape(msg)}</span> <button class="btn-sm" onclick="this.parentElement.style.display='none'">Close</button>`, 'error');
  }

  // ---- Actions ----
  setTool(toolId) {
    this.state.tool = toolId;
    if (toolId !== 'type') this.state.editingTextFrameId = null;
    this.refreshToolbar();
    this.render();
  }

  openPanel(panelId) {
    this.state.activePanel = panelId;
    this.state.panelsHidden = false;
    this.els.rightDock.style.display = 'flex';
    this.refreshPanel();
  }

  togglePanels() {
    this.state.panelsHidden = !this.state.panelsHidden;
    this.els.rightDock.style.display = this.state.panelsHidden ? 'none' : 'flex';
    this.render();
  }

  togglePreview() { this.state.previewMode = !this.state.previewMode; this.render(); }
  toggleComicGuides() { this.state.showComicGuides = !this.state.showComicGuides; this.render(); }
  toggleGuides() { this.state.showGuides = !this.state.showGuides; this.render(); }
  toggleRulers() { this.state.showRulers = !this.state.showRulers; this.render(); }
  toggleTheme() {
    this.state.theme = this.state.theme === 'dark' ? 'light' : 'dark';
    document.body.dataset.theme = this.state.theme;
    this.render();
  }

  setZoom(z) {
    this.state.zoom = clamp(z, 0.1, 8);
    this.render();
    this.refreshStatusBar();
  }

  fitSpread() {
    const rect = this.els.canvas.getBoundingClientRect();
    const layout = this.renderer.computeSpreadLayout();
    if (!layout.length) return;
    const totalW = layout.reduce((a, b) => a + b.w, 0);
    const totalH = Math.max(...layout.map(b => b.h));
    const pad = 64;
    const zx = Math.max(0.1, (rect.width - pad * 2) / totalW);
    const zy = Math.max(0.1, (rect.height - pad * 2) / totalH);
    this.state.zoom = clamp(Math.min(zx, zy), 0.15, 2.5);
    this.state.panX = (rect.width - totalW * this.state.zoom) / 2;
    this.state.panY = (rect.height - totalH * this.state.zoom) / 2 + 10;
    this.render();
    this.refreshStatusBar();
  }

  goSpread(idx) {
    const spreads = this.doc.getSpreads();
    this.state.currentSpreadIndex = clamp(idx, 0, Math.max(0, spreads.length - 1));
    this.state.selectedIds = [];
    this.state.editingTextFrameId = null;
    this.render();
    this.refreshPanel();
    this.refreshStatusBar();
  }

  undo() {
    const snap = this.undoMgr.undo();
    if (!snap) return;
    this.doc.restoreSnapshot(snap);
    this.state.selectedIds = this.state.selectedIds.filter(id => !!this.doc.getFrameById(id));
    this.refreshAllUI();
    this._scheduleAutosave();
  }

  redo() {
    const snap = this.undoMgr.redo();
    if (!snap) return;
    this.doc.restoreSnapshot(snap);
    this.refreshAllUI();
    this._scheduleAutosave();
  }

  nudge(dx, dy) {
    if (!this.state.selectedIds.length) return;
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (f && !f.locked) { f.x += dx; f.y += dy; this.doc.invalidateLayout(f.storyId); }
    }
    this.commitEdit();
  }

  selectAllOnSpread() {
    const pids = new Set(this.renderer.spreadLayout.map(p => p.page.id));
    this.state.selectedIds = this.doc.frames.filter(f => pids.has(f.pageId) && !f.locked).map(f => f.id);
    this.refreshAllUI();
  }

  deselectAll() {
    this.state.selectedIds = [];
    this.state.editingTextFrameId = null;
    this.activeScriptItem = null;
    this.refreshAllUI();
  }

  deleteSelection() {
    if (!this.state.selectedIds.length) return;
    const del = new Set(this.state.selectedIds);
    this.doc.frames = this.doc.frames.filter(f => !del.has(f.id));
    this.state.selectedIds = [];
    this.state.editingTextFrameId = null;
    this.commitEdit();
  }

  copySelection() {
    this.clipboard = this.state.selectedIds.map(id => this.doc.getFrameById(id)).filter(Boolean).map(f => JSON.parse(JSON.stringify(f)));
  }

  cutSelection() { this.copySelection(); this.deleteSelection(); }

  pasteSelection(inPlace = false) {
    if (!this.clipboard.length) return;
    const pl = this.renderer.spreadLayout[0];
    if (!pl) return;
    const newIds = [];
    for (const orig of this.clipboard) {
      const c = JSON.parse(JSON.stringify(orig));
      c.id = uid('u');
      c.pageId = pl.page.id;
      if (!inPlace) { c.x += 18; c.y += 18; }
      if (c.storyId && this.doc.stories[c.storyId]) {
        const nsid = uid('st');
        this.doc.stories[nsid] = JSON.parse(JSON.stringify(this.doc.stories[c.storyId]));
        this.doc.stories[nsid].id = nsid;
        c.storyId = nsid;
      }
      this.doc.frames.push(c);
      newIds.push(c.id);
    }
    this.state.selectedIds = newIds;
    this.commitEdit();
  }

  duplicateSelection(dx = 18, dy = 18) {
    this.copySelection();
    this.pasteSelection(false);
  }

  groupSelection() {
    if (this.state.selectedIds.length < 2) return;
    const gid = uid('grp');
    const first = this.doc.getFrameById(this.state.selectedIds[0]);
    this.doc.groups.push({ id: gid, pageId: first.pageId, transform: Mat.id(), childIds: this.state.selectedIds.slice() });
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (f) f.groupId = gid;
    }
    this.commitEdit();
  }

  ungroupSelection() {
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (f && f.groupId) {
        const gid = f.groupId;
        this.doc.frames.forEach(fr => { if (fr.groupId === gid) fr.groupId = null; });
        this.doc.groups = this.doc.groups.filter(g => g.id !== gid);
      }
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
    for (const id of this.state.selectedIds) {
      const idx = this.doc.frames.findIndex(f => f.id === id);
      if (idx < 0) continue;
      const [fr] = this.doc.frames.splice(idx, 1);
      const target = clamp(idx + delta, 0, this.doc.frames.length);
      this.doc.frames.splice(target, 0, fr);
    }
    this.commitEdit();
  }

  swapFillStroke() {
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (!f) continue;
      const tmp = f.fill; f.fill = f.stroke; f.stroke = tmp;
      if (f.stroke !== '[None]' && !f.strokeWeight) f.strokeWeight = 1;
    }
    this.commitEdit();
  }

  fitSelectedPicture(mode) {
    for (const id of this.state.selectedIds) {
      const f = this.doc.getFrameById(id);
      if (f && f.imageAssetId) this.doc.fitPicture(f, mode);
    }
    this.commitEdit();
  }

  sliceSelectedFrame(ori) {
    if (!this.state.selectedIds[0]) return;
    this.doc.sliceFrame(this.state.selectedIds[0], ori, 0.5, 9);
    this.commitEdit();
  }

  adjustSelectedTextStyle(prop, delta) {
    const f = this.doc.getFrameById(this.state.selectedIds[0]);
    if (!f || !f.storyId) return;
    const cur = this.doc.resolveStoryStyle(this.doc.stories[f.storyId]);
    const val = (prop === 'leading' && (cur.leading === 'auto' || !cur.leading)) ? cur.size * 1.2 : Number(cur[prop] || 0);
    this.doc.setStoryStyle(f.id, { [prop]: Math.max(4, val + delta) });
    this.commitEdit();
  }

  setSelectedTextAlign(align) {
    const f = this.doc.getFrameById(this.state.selectedIds[0]);
    if (!f || !f.storyId) return;
    this.doc.setStoryStyle(f.id, { align });
    this.commitEdit();
  }

  convertSelectedTextToOutlines() {
    const f = this.doc.getFrameById(this.state.selectedIds[0]);
    if (!f || !f.storyId) return;
    const lay = this.doc.layoutStory(f.storyId);
    const created = [];
    for (const ln of lay.lines.filter(l => l.frame === f.id)) {
      const scale = (ln.style.size || 12) / (ln.font ? ln.font.unitsPerEm : 1000);
      for (const g of ln.glyphs) {
        const contours = g.font ? g.font.getGlyphOutline(g.gid) : null;
        if (!contours || !contours.length) continue;
        const pts = contours[0].map(p => ({ x: p.x * scale, y: -p.y * scale }));
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const p of pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
        const norm = pts.map(p => ({ x: p.x - minX, y: p.y - minY }));
        created.push(this.doc.addFramePt({
          pageId: f.pageId, x: ln.x + g.x + minX, y: ln.baseline + minY,
          w: Math.max(2, maxX - minX), h: Math.max(2, maxY - minY),
          kind: 'polygon', fill: ln.style.fill || '[Black]', stroke: '[None]', points: norm
        }));
      }
    }
    if (created.length) {
      this.doc.frames = this.doc.frames.filter(x => x.id !== f.id);
      this.state.selectedIds = created.map(c => c.id);
      this.commitEdit();
      this.showToast(`Converted text to ${created.length} editable glyph outline paths.`);
    }
  }

  // ---- File I/O ----
  triggerOpenFile() { this.els.fileInput.click(); }
  triggerPlacePicture() { this.els.placeInput.click(); }

  async openAnyFile(file) {
    try {
      const buf = await file.arrayBuffer();
      const low = file.name.toLowerCase();
      if (low.endsWith('.idml') || low.endsWith('.indd')) {
        const { doc, warnings } = await IDMLEngine.open(buf, file.name);
        this.doc = doc;
        this.state.doc = doc;
        this.undoMgr.reset(doc.takeSnapshot());
        this.state.currentSpreadIndex = 0;
        this.state.selectedIds = [];
        this.fitSpread();
        this.refreshAllUI();
        if (warnings.length > 0) this.openImportReportModal(file.name, warnings);
        else this.showToast(`Opened IDML: ${file.name} (${doc.pages.length} pages, ${doc.frames.length} frames)`);
      } else {
        const doc = await TorDocument.openNative(buf, file.name);
        this.doc = doc;
        this.state.doc = doc;
        this.undoMgr.reset(doc.takeSnapshot());
        this.state.currentSpreadIndex = 0;
        this.state.selectedIds = [];
        this.fitSpread();
        this.refreshAllUI();
        this.showToast(`Opened ${file.name}`);
      }
    } catch (err) {
      // M4: Never corrupt current document, never throw to console
      this.showError(err.message || String(err));
    }
  }

  async placeFilesIntoSelection(files) {
    const pl = this.renderer.spreadLayout[0];
    if (!pl) return;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const buf = await file.arrayBuffer();
        let target = (i === 0 && this.state.selectedIds[0]) ? this.doc.getFrameById(this.state.selectedIds[0]) : null;
        if (!target || target.kind === 'TextFrame') {
          target = this.doc.addFramePt({
            pageId: pl.page.id, x: 36 + i * 24, y: 36 + i * 24, w: 240, h: 180,
            kind: 'picture', fill: '[None]', stroke: '[Black]', strokeWeight: 1
          });
        }
        const info = await this.doc.placePicture(target.id, buf, file.name);
        this.state.selectedIds = [target.id];
        this.showToast(`Placed ${file.name} (${info.pixelsW}×${info.pixelsH}, ${info.colour})`);
        this.commitEdit();
      } catch (err) {
        this.showError(err.message || String(err));
      }
    }
  }

  async saveNativeDialog() {
    try {
      const bytes = await this.doc.saveNative();
      const fname = (this.doc.title || 'untitled').replace(/[^A-Za-z0-9._-]/g, '_') + '.tord';
      if (window.showSaveFilePicker) {
        try {
          if (!this.fileHandle) {
            this.fileHandle = await window.showSaveFilePicker({
              suggestedName: fname,
              types: [{ description: 'Tor Designs Document', accept: { 'application/zip': ['.tord'] } }]
            });
          }
          const w = await this.fileHandle.createWritable();
          await w.write(bytes);
          await w.close();
          this.doc.dirty = false;
          this.showToast(`Saved ${fname}`);
          return;
        } catch (e) {
          if (e.name === 'AbortError') return;
        }
      }
      this._downloadBytes(bytes, fname, 'application/zip');
      this.doc.dirty = false;
      this.showToast(`Downloaded ${fname}`);
    } catch (err) { this.showError(err.message); }
  }

  async exportIdmlDialog() {
    try {
      const bytes = await IDMLEngine.save(this.doc);
      const fname = (this.doc.title || 'document').replace(/[^A-Za-z0-9._-]/g, '_') + '.idml';
      this._downloadBytes(bytes, fname, 'application/vnd.adobe.indesign-idml-package');
      this.showToast(`Exported ${fname}. Note: line breaks may differ when opened in other layout programs.`);
    } catch (err) { this.showError(err.message); }
  }

  _downloadBytes(bytes, fileName, mime) {
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  loadSampleComic() {
    this.doc = createSampleComic();
    this.state.doc = this.doc;
    this.undoMgr.reset(this.doc.takeSnapshot());
    this.state.currentSpreadIndex = 0;
    this.state.selectedIds = [];
    this.fitSpread();
    this.refreshAllUI();
    this.showToast('Loaded 8-page sample comic (0 preflight errors).');
  }

  // ---- UI Rendering ----
  render() { if (this.renderer) this.renderer.render(); }

  refreshAllUI() {
    this.refreshToolbar();
    this.refreshContextBar();
    this.refreshPanel();
    this.refreshStatusBar();
    this.render();
  }

  refreshToolbar() {
    this.els.toolbar.querySelectorAll('[data-tool]').forEach(el => {
      el.classList.toggle('active', el.dataset.tool === this.state.tool);
    });
  }

  refreshContextBar() {
    const f = this.state.selectedIds.length === 1 ? this.doc.getFrameById(this.state.selectedIds[0]) : null;
    const u = this.doc.unit || 'in';
    const unitSel = `<select id="ctx-unit" title="Display Units">${['in', 'mm', 'pt', 'pc'].map(x => `<option value="${x}" ${x === u ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
    if (!f) {
      const sp = this.doc.getSpreads()[this.state.currentSpreadIndex];
      const pNames = sp ? sp.pages.map(p => p.name).join('–') : '1';
      this.els.ctxBar.innerHTML = `<span class="ctx-label">${xmlEscape(this.doc.title)}</span><span class="ctx-sep">|</span><span>Page ${pNames} of ${this.doc.pages.length}</span><span class="ctx-sep">|</span><label>Units ${unitSel}</label><label class="ctx-chk"><input type="checkbox" id="ctx-snap" ${this.state.snapEnabled ? 'checked' : ''}/> Snap</label>`;
    } else {
      this.els.ctxBar.innerHTML = `
        <span class="ctx-badge">${f.subKind || f.kind}</span>
        <label>X <input id="ctx-x" class="num-in" value="${Units.fromPoints(f.x, u)}"/></label>
        <label>Y <input id="ctx-y" class="num-in" value="${Units.fromPoints(f.y, u)}"/></label>
        <label>W <input id="ctx-w" class="num-in" value="${Units.fromPoints(f.w, u)}"/></label>
        <label>H <input id="ctx-h" class="num-in" value="${Units.fromPoints(f.h, u)}"/></label>
        <label>Opacity <input id="ctx-op" class="num-in sm" value="${Math.round((f.opacity != null ? f.opacity : 1) * 100)}"/>%</label>
        <label>Units ${unitSel}</label>
      `;
      const bindDim = (id, prop) => {
        const inp = document.getElementById(id);
        if (!inp) return;
        inp.onchange = () => {
          f[prop] = Units.toPoints(inp.value, this.doc.unit);
          if (f.imageAssetId) this.doc.fitPicture(f, 'fill');
          this.doc.invalidateLayout(f.storyId);
          this.commitEdit();
        };
      };
      bindDim('ctx-x', 'x'); bindDim('ctx-y', 'y'); bindDim('ctx-w', 'w'); bindDim('ctx-h', 'h');
      const opIn = document.getElementById('ctx-op');
      if (opIn) opIn.onchange = () => { f.opacity = clamp(parseFloat(opIn.value) / 100, 0, 1); this.commitEdit(); };
    }
    const us = document.getElementById('ctx-unit');
    if (us) us.onchange = () => { this.doc.unit = us.value; this.refreshAllUI(); };
    const sn = document.getElementById('ctx-snap');
    if (sn) sn.onchange = () => { this.state.snapEnabled = sn.checked; };
  }

  refreshStatusBar() {
    const issues = this.doc.preflight(false);
    const spCount = this.doc.getSpreads().length;
    const preClass = issues.length === 0 ? 'ok' : 'err';
    this.els.statusBar.innerHTML = `
      <span>Spread ${this.state.currentSpreadIndex + 1} / ${spCount} (${this.doc.pages.length} pp)</span>
      <button class="btn-xs" id="sb-prev">◀</button>
      <button class="btn-xs" id="sb-next">▶</button>
      <span>Zoom ${Math.round(this.state.zoom * 100)}%</span>
      <button class="btn-xs" id="sb-fit">Fit</button>
      <span class="preflight-pill ${preClass}" id="sb-preflight" title="Click to open Preflight">${issues.length === 0 ? '● 0 preflight errors' : `▲ ${issues.length} preflight issue(s)`}</span>
      <span class="muted">CMYK screen view: approximate (no ICC profile)</span>
    `;
    document.getElementById('sb-prev').onclick = () => this.goSpread(this.state.currentSpreadIndex - 1);
    document.getElementById('sb-next').onclick = () => this.goSpread(this.state.currentSpreadIndex + 1);
    document.getElementById('sb-fit').onclick = () => this.fitSpread();
    document.getElementById('sb-preflight').onclick = () => this.openPanel('preflight');
  }

  refreshPanel() {
    this.els.panelTabs.querySelectorAll('[data-panel]').forEach(el => {
      el.classList.toggle('active', el.dataset.panel === this.state.activePanel);
    });
    const body = this.els.panelBody;
    const p = this.state.activePanel;
    const f = this.state.selectedIds.length === 1 ? this.doc.getFrameById(this.state.selectedIds[0]) : null;

    if (p === 'pages') {
      const spreads = this.doc.getSpreads();
      body.innerHTML = `
        <div class="panel-actions">
          <button class="btn-sm accent" id="pg-add">+ Add Page</button>
          <button class="btn-sm" id="pg-dup">Duplicate</button>
          <button class="btn-sm" id="pg-del">Delete</button>
        </div>
        <div class="spread-list">${spreads.map((sp, idx) => `
          <div class="spread-item ${idx === this.state.currentSpreadIndex ? 'active' : ''}" data-sp="${idx}">
            <div class="spread-thumbs">${sp.pages.map(pg => `<div class="pg-thumb">${xmlEscape(pg.name)}</div>`).join('')}</div>
            <div class="spread-meta">Pages ${sp.pages.map(pg => pg.name).join('–')}</div>
          </div>`).join('')}
        </div>
      `;
      body.querySelectorAll('[data-sp]').forEach(el => el.onclick = () => this.goSpread(parseInt(el.dataset.sp, 10)));
      document.getElementById('pg-add').onclick = () => { this.doc.addPage(); this.commitEdit(); };
      document.getElementById('pg-dup').onclick = () => {
        const cur = spreads[this.state.currentSpreadIndex];
        if (cur && cur.pages[0]) { this.doc.duplicatePage(cur.pages[0].id); this.commitEdit(); }
      };
      document.getElementById('pg-del').onclick = () => {
        const cur = spreads[this.state.currentSpreadIndex];
        if (cur && cur.pages[0] && this.doc.deletePage(cur.pages[0].id)) {
          this.state.currentSpreadIndex = Math.max(0, this.state.currentSpreadIndex - 1);
          this.commitEdit();
        }
      };
    } else if (p === 'layers') {
      body.innerHTML = `
        <div class="panel-actions"><button class="btn-sm accent" id="ly-add">+ New Layer</button></div>
        <div class="list-stack">${this.doc.layers.slice().reverse().map(l => `
          <div class="list-row ${l.id === this.doc.activeLayerId ? 'active' : ''}" data-lid="${l.id}">
            <span class="swatch-dot" style="background:${l.color}"></span>
            <span class="grow">${xmlEscape(l.name)}</span>
            <button class="btn-xs" data-vis="${l.id}" title="Visible">${l.visible ? '👁' : '—'}</button>
            <button class="btn-xs" data-lck="${l.id}" title="Lock">${l.locked ? '🔒' : '🔓'}</button>
            <button class="btn-xs" data-prn="${l.id}" title="Printable">${l.printable ? '🖨' : '⊘'}</button>
          </div>`).join('')}
        </div>
      `;
      document.getElementById('ly-add').onclick = () => {
        this.doc.layers.push({ id: uid('ly'), name: `Layer ${this.doc.layers.length + 1}`, color: '#e84393', visible: true, locked: false, printable: true });
        this.commitEdit();
      };
      body.querySelectorAll('[data-lid]').forEach(el => el.onclick = (e) => {
        if (e.target.closest('button')) return;
        this.doc.activeLayerId = el.dataset.lid;
        this.refreshPanel();
      });
      body.querySelectorAll('[data-vis]').forEach(b => b.onclick = () => { const l = this.doc.layers.find(x => x.id === b.dataset.vis); l.visible = !l.visible; this.commitEdit(); });
      body.querySelectorAll('[data-lck]').forEach(b => b.onclick = () => { const l = this.doc.layers.find(x => x.id === b.dataset.lck); l.locked = !l.locked; this.commitEdit(); });
      body.querySelectorAll('[data-prn]').forEach(b => b.onclick = () => { const l = this.doc.layers.find(x => x.id === b.dataset.prn); l.printable = !l.printable; this.commitEdit(); });
    } else if (p === 'properties') {
      if (!f) { body.innerHTML = '<p class="muted">Select a frame to inspect fill, stroke, opacity, blend mode, and text wrap.</p>'; return; }
      const swOpts = (cur) => this.doc.swatches.map(s => `<option value="${xmlEscape(s.name)}" ${s.name === cur ? 'selected' : ''}>${xmlEscape(s.name)}</option>`).join('');
      body.innerHTML = `
        <div class="prop-grid">
          <label>Fill <select id="pr-fill">${swOpts(f.fill)}</select></label>
          <label>Stroke <select id="pr-stroke">${swOpts(f.stroke)}</select></label>
          <label>Stroke Wt (pt) <input id="pr-sw" type="number" step="0.25" min="0" value="${f.strokeWeight || 0}"/></label>
          <label>Opacity (%) <input id="pr-op" type="number" min="0" max="100" value="${Math.round((f.opacity != null ? f.opacity : 1) * 100)}"/></label>
          <label>Blend Mode <select id="pr-bm">${['Normal', 'Multiply', 'Screen', 'Overlay'].map(m => `<option ${m === f.blendMode ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
          <label>Text Wrap <select id="pr-tw">${['none', 'box', 'shape', 'jump'].map(m => `<option ${m === (f.textWrap && f.textWrap.mode) ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        </div>
        ${f.imageAssetId ? `<div class="panel-actions"><button class="btn-sm" id="pr-fit-fill">Fill Frame</button><button class="btn-sm" id="pr-fit-in">Fit Inside</button><button class="btn-sm" id="pr-fit-fr">Fit Frame</button></div>` : ''}
      `;
      document.getElementById('pr-fill').onchange = (e) => { f.fill = e.target.value; this.commitEdit(); };
      document.getElementById('pr-stroke').onchange = (e) => { f.stroke = e.target.value; if (!f.strokeWeight) f.strokeWeight = 1; this.commitEdit(); };
      document.getElementById('pr-sw').onchange = (e) => { f.strokeWeight = parseFloat(e.target.value) || 0; this.commitEdit(); };
      document.getElementById('pr-op').onchange = (e) => { f.opacity = clamp(parseFloat(e.target.value) / 100, 0, 1); this.commitEdit(); };
      document.getElementById('pr-bm').onchange = (e) => { f.blendMode = e.target.value; this.commitEdit(); };
      document.getElementById('pr-tw').onchange = (e) => { f.textWrap = { mode: e.target.value, offset: 6 }; this.doc.invalidateLayout(); this.commitEdit(); };
      if (f.imageAssetId) {
        document.getElementById('pr-fit-fill').onclick = () => this.fitSelectedPicture('fill');
        document.getElementById('pr-fit-in').onclick = () => this.fitSelectedPicture('fit');
        document.getElementById('pr-fit-fr').onclick = () => this.fitSelectedPicture('fit-frame');
      }
    } else if (p === 'character') {
      if (!f || !f.storyId) { body.innerHTML = `<p class="muted">Select a text frame or balloon to style characters.</p><button class="btn-sm" id="ch-load-font">+ Load TTF/OTF Font</button>`; document.getElementById('ch-load-font').onclick = () => this.els.fontInput.click(); return; }
      const st = this.doc.resolveStoryStyle(this.doc.stories[f.storyId]);
      const fams = FontRegistry.families();
      const styles = FontRegistry.stylesFor(st.family);
      body.innerHTML = `
        <div class="prop-grid">
          <label>Font <select id="ch-fam">${fams.map(x => `<option ${x === st.family ? 'selected' : ''}>${xmlEscape(x)}</option>`).join('')}</select></label>
          <label>Style <select id="ch-sty">${(styles.length ? styles : ['Regular']).map(x => `<option ${x === st.style ? 'selected' : ''}>${xmlEscape(x)}</option>`).join('')}</select></label>
          <label>Size (pt) <input id="ch-sz" type="number" step="0.5" value="${st.size || 11}"/></label>
          <label>Leading (pt) <input id="ch-ld" value="${st.leading === 'auto' ? '' : st.leading}" placeholder="auto (120%)"/></label>
          <label>Kerning <select id="ch-kn"><option value="metrics" ${st.kerning === 'metrics' ? 'selected' : ''}>Metrics</option><option value="optical" ${st.kerning === 'optical' ? 'selected' : ''}>Optical (approx.)</option></select></label>
          <label>Tracking <input id="ch-tr" type="number" value="${st.tracking || 0}"/></label>
          <label>Text Color <select id="ch-col">${this.doc.swatches.map(s => `<option ${s.name === st.fill ? 'selected' : ''}>${xmlEscape(s.name)}</option>`).join('')}</select></label>
        </div>
        <div class="panel-actions"><button class="btn-sm" id="ch-load-font">+ Load Font</button><button class="btn-sm" id="ch-outlines">To Outlines</button></div>
      `;
      document.getElementById('ch-fam').onchange = (e) => { this.doc.setStoryStyle(f.id, { family: e.target.value, style: FontRegistry.stylesFor(e.target.value)[0] || 'Regular' }); this.commitEdit(); };
      document.getElementById('ch-sty').onchange = (e) => { this.doc.setStoryStyle(f.id, { style: e.target.value }); this.commitEdit(); };
      document.getElementById('ch-sz').onchange = (e) => { this.doc.setStoryStyle(f.id, { size: parseFloat(e.target.value) || 11 }); this.commitEdit(); };
      document.getElementById('ch-ld').onchange = (e) => { this.doc.setStoryStyle(f.id, { leading: e.target.value ? parseFloat(e.target.value) : 'auto' }); this.commitEdit(); };
      document.getElementById('ch-kn').onchange = (e) => { this.doc.setStoryStyle(f.id, { kerning: e.target.value }); this.commitEdit(); };
      document.getElementById('ch-tr').onchange = (e) => { this.doc.setStoryStyle(f.id, { tracking: parseFloat(e.target.value) || 0 }); this.commitEdit(); };
      document.getElementById('ch-col').onchange = (e) => { this.doc.setStoryStyle(f.id, { fill: e.target.value }); this.commitEdit(); };
      document.getElementById('ch-load-font').onclick = () => this.els.fontInput.click();
      document.getElementById('ch-outlines').onclick = () => this.convertSelectedTextToOutlines();
    } else if (p === 'paragraph') {
      if (!f || !f.storyId) { body.innerHTML = '<p class="muted">Select a text frame or balloon to adjust paragraph settings.</p>'; return; }
      const st = this.doc.resolveStoryStyle(this.doc.stories[f.storyId]);
      body.innerHTML = `
        <div class="prop-grid">
          <label>Alignment <select id="pa-al">${['left', 'center', 'right', 'justify-left', 'justify-center', 'justify-full'].map(a => `<option ${a === st.align ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
          <label>Composer <select id="pa-cp"><option value="paragraph" ${st.composer === 'paragraph' ? 'selected' : ''}>Paragraph (Knuth-Plass)</option><option value="single" ${st.composer === 'single' ? 'selected' : ''}>Single-line (Greedy)</option></select></label>
          <label><input type="checkbox" id="pa-hy" ${st.hyphenate ? 'checked' : ''}/> Hyphenate (en-US)</label>
          <label><input type="checkbox" id="pa-bg" ${st.alignToBaselineGrid ? 'checked' : ''}/> Align to Baseline Grid</label>
          <label>Space After (pt) <input id="pa-sa" type="number" value="${st.spaceAfter || 0}"/></label>
          <label>First Indent (pt) <input id="pa-fi" type="number" value="${st.firstLineIndent || 0}"/></label>
        </div>
      `;
      document.getElementById('pa-al').onchange = (e) => { this.doc.setStoryStyle(f.id, { align: e.target.value }); this.commitEdit(); };
      document.getElementById('pa-cp').onchange = (e) => { this.doc.setStoryStyle(f.id, { composer: e.target.value }); this.commitEdit(); };
      document.getElementById('pa-hy').onchange = (e) => { this.doc.setStoryStyle(f.id, { hyphenate: e.target.checked }); this.commitEdit(); };
      document.getElementById('pa-bg').onchange = (e) => { this.doc.setStoryStyle(f.id, { alignToBaselineGrid: e.target.checked }); this.commitEdit(); };
      document.getElementById('pa-sa').onchange = (e) => { this.doc.setStoryStyle(f.id, { spaceAfter: parseFloat(e.target.value) || 0 }); this.commitEdit(); };
      document.getElementById('pa-fi').onchange = (e) => { this.doc.setStoryStyle(f.id, { firstLineIndent: parseFloat(e.target.value) || 0 }); this.commitEdit(); };
    } else if (p === 'styles') {
      body.innerHTML = `
        <div class="section-hd">Paragraph Styles</div>
        <div class="list-stack">${this.doc.paragraphStyles.map(ps => `<div class="list-row" data-ps="${xmlEscape(ps.name)}"><span class="grow">${xmlEscape(ps.name)}</span><span class="muted">${ps.family || ''} ${ps.size || ''}pt</span></div>`).join('')}</div>
      `;
      body.querySelectorAll('[data-ps]').forEach(el => el.onclick = () => {
        if (f && f.storyId) {
          this.doc.stories[f.storyId].styleName = el.dataset.ps;
          this.doc.stories[f.storyId].style = {};
          this.doc.invalidateLayout(f.storyId);
          this.commitEdit();
        }
      });
    } else if (p === 'swatches') {
      body.innerHTML = `
        <div class="panel-actions"><button class="btn-sm accent" id="sw-add">+ New CMYK Swatch</button></div>
        <p class="muted xs">CMYK screen preview is approximate (no ICC profile). Exact CMYK numbers go to PDF.</p>
        <div class="list-stack">${this.doc.swatches.map(s => `
          <div class="list-row" data-sw="${xmlEscape(s.name)}">
            <span class="swatch-dot" style="background:${ColorEngine.swatchToCss(s)};border:1px solid #666"></span>
            <span class="grow">${xmlEscape(s.name)}</span>
            <span class="muted xs">${s.space} ${s.values.join('/')}</span>
          </div>`).join('')}
        </div>
      `;
      document.getElementById('sw-add').onclick = () => {
        const name = prompt('Swatch name:', 'Custom Ink');
        if (!name) return;
        const raw = prompt('CMYK values 0-100 (comma separated, e.g. 12,34,56,7):', '12,34,56,7');
        if (!raw) return;
        const vals = raw.split(/[,\s]+/).map(Number);
        if (vals.length === 4 && vals.every(isFinite)) { this.doc.addSwatch({ name, space: 'CMYK', values: vals }); this.commitEdit(); }
      };
      body.querySelectorAll('[data-sw]').forEach(el => el.onclick = () => {
        if (f) { f.fill = el.dataset.sw; this.commitEdit(); }
      });
    } else if (p === 'links') {
      const picFrames = this.doc.frames.filter(fr => fr.imageAssetId || fr.missingLinkUri);
      body.innerHTML = picFrames.length === 0
        ? '<p class="muted">No placed pictures in this document. Press Ctrl+D or drop PNG, JPEG, TIFF, PSD, or SVG files.</p>'
        : `<div class="list-stack">${picFrames.map(fr => {
            const pg = this.doc.getPageById(fr.pageId);
            if (fr.imageAssetId && this.doc.assets[fr.imageAssetId]) {
              const im = this.doc.assets[fr.imageAssetId];
              const [px, py] = this.doc.effectivePpi(fr.id);
              const req = im.colour === '1bit' ? 600 : 300;
              const low = Math.min(px, py) < req;
              return `<div class="list-row" data-jmp="${fr.id}"><span class="grow"><strong>${xmlEscape(im.fileName)}</strong><br/><span class="xs muted">p.${pg.name} · ${im.pixelsW}×${im.pixelsH} · ${im.colour} · ${px}×${py} ppi ${low ? '⚠️' : ''}</span></span></div>`;
            }
            return `<div class="list-row" data-jmp="${fr.id}"><span class="grow"><strong>Missing: ${xmlEscape(String(fr.missingLinkUri).split('/').pop())}</strong><br/><span class="xs muted">p.${pg.name}</span></span></div>`;
          }).join('')}</div>`;
      body.querySelectorAll('[data-jmp]').forEach(el => el.onclick = () => this.jumpToFrame(el.dataset.jmp));
    } else if (p === 'preflight') {
      const issues = this.doc.preflight(true);
      body.innerHTML = issues.length === 0
        ? '<div class="preflight-ok">● All clear — 0 preflight issues found.</div>'
        : `<div class="list-stack">${issues.map(it => `<div class="list-row err-row" data-jmp="${it.frame || ''}" data-pg="${it.page}"><span class="grow"><strong>${xmlEscape(it.rule)}</strong> (p.${it.page})<br/><span class="xs">${xmlEscape(it.message)}</span></span></div>`).join('')}</div>`;
      body.querySelectorAll('[data-jmp]').forEach(el => el.onclick = () => {
        if (el.dataset.jmp) this.jumpToFrame(el.dataset.jmp);
      });
    } else if (p === 'comics') {
      body.innerHTML = `
        <div class="section-hd">Panel Grid (M30)</div>
        <div class="prop-grid">
          <label>Rows <input id="cm-rows" type="number" min="1" max="8" value="3"/></label>
          <label>Cols <input id="cm-cols" type="number" min="1" max="6" value="2"/></label>
          <label>Gutter (in) <input id="cm-gut" type="number" step="0.025" value="0.125"/></label>
        </div>
        <div class="panel-actions"><button class="btn-sm accent" id="cm-make-grid">Create Panel Grid</button><button class="btn-sm" id="cm-slice-v">Slice V</button><button class="btn-sm" id="cm-slice-h">Slice H</button></div>
        <div class="section-hd">Balloon Shape (M31)</div>
        <div class="prop-grid">
          <label>Shape <select id="cm-bshape">${BALLOON_SHAPES.map(b => `<option value="${b.id}" ${b.id === this.state.balloonShape ? 'selected' : ''}>${b.name}</option>`).join('')}</select></label>
        </div>
        <div class="panel-actions"><button class="btn-sm accent" id="cm-add-b">+ Add Balloon</button><button class="btn-sm" id="cm-add-tail">+ Add Tail</button></div>
        <div class="section-hd">Comic View (M33)</div>
        <div class="panel-actions"><button class="btn-sm" id="cm-guides">Bleed/Trim/Safe</button><button class="btn-sm" id="cm-spreads">Toggle Facing</button></div>
      `;
      document.getElementById('cm-make-grid').onclick = () => {
        const pl = this.renderer.spreadLayout[0];
        if (!pl) return;
        const r = parseInt(document.getElementById('cm-rows').value, 10) || 3;
        const c = parseInt(document.getElementById('cm-cols').value, 10) || 2;
        const g = parseFloat(document.getElementById('cm-gut').value) || 0.125;
        this.doc.createPanelGrid(pl.page.id, r, c, g);
        this.commitEdit();
      };
      document.getElementById('cm-slice-v').onclick = () => this.sliceSelectedFrame('v');
      document.getElementById('cm-slice-h').onclick = () => this.sliceSelectedFrame('h');
      document.getElementById('cm-bshape').onchange = (e) => {
        this.state.balloonShape = e.target.value;
        if (f && f.subKind === 'balloon') { f.balloon.shape = e.target.value; this.commitEdit(); }
      };
      document.getElementById('cm-add-b').onclick = () => {
        const pl = this.renderer.spreadLayout[0];
        if (!pl) return;
        const b = this.doc.addFramePt({
          pageId: pl.page.id, x: 72, y: 72, w: 165, h: 68, kind: 'balloon', balloonShape: this.state.balloonShape, text: 'DIALOGUE'
        });
        this.state.selectedIds = [b.id];
        this.state.editingTextFrameId = b.id;
        this.commitEdit();
      };
      document.getElementById('cm-add-tail').onclick = () => {
        if (f && f.subKind === 'balloon') {
          f.balloon.tails.push({ tipX: f.w * 0.75, tipY: f.h + 28, ctrlX: f.w * 0.65, ctrlY: f.h + 12, baseWidth: 14 });
          this.commitEdit();
        }
      };
      document.getElementById('cm-guides').onclick = () => this.toggleComicGuides();
      document.getElementById('cm-spreads').onclick = () => { this.doc.facingPages = !this.doc.facingPages; this.commitEdit(); };
    } else if (p === 'script') {
      body.innerHTML = `
        <textarea id="scr-in" rows="5" placeholder="PANEL 1&#10;TOR: Hello world!&#10;CAP: Meanwhile...&#10;SFX: KRAKOOM"></textarea>
        <div class="panel-actions"><button class="btn-sm accent" id="scr-parse">Parse Script</button></div>
        <div class="list-stack">${this.doc.scriptLines.map(it => `
          <div class="list-row ${it.placed ? 'placed' : ''} ${this.activeScriptItem && this.activeScriptItem.id === it.id ? 'active' : ''}" data-scrid="${it.id}">
            <span>${it.placed ? '☑' : '☐'}</span>
            <span class="grow xs"><strong>[${it.type}]</strong> ${xmlEscape(it.speaker ? it.speaker + ': ' : '')}${xmlEscape(it.text)}</span>
          </div>`).join('')}
        </div>
      `;
      document.getElementById('scr-parse').onclick = () => {
        this.doc.parseComicScript(document.getElementById('scr-in').value);
        this.refreshPanel();
      };
      body.querySelectorAll('[data-scrid]').forEach(el => el.onclick = () => {
        this.activeScriptItem = this.doc.scriptLines.find(x => x.id === el.dataset.scrid);
        this.showToast('Click on the page to place this lettering item.');
        this.refreshPanel();
      });
    } else if (p === 'find') {
      body.innerHTML = `
        <div class="prop-grid">
          <label>Find <input id="fc-find" placeholder="Search text..."/></label>
          <label>Change to <input id="fc-rep" placeholder="Replacement..."/></label>
          <label><input type="checkbox" id="fc-case"/> Match Case</label>
          <label><input type="checkbox" id="fc-word"/> Whole Word</label>
          <label><input type="checkbox" id="fc-rx"/> Regex</label>
        </div>
        <div class="panel-actions"><button class="btn-sm accent" id="fc-all">Change All</button></div>
      `;
      document.getElementById('fc-all').onclick = () => {
        const q = document.getElementById('fc-find').value;
        if (!q) return;
        const rep = document.getElementById('fc-rep').value;
        const mc = document.getElementById('fc-case').checked;
        const ww = document.getElementById('fc-word').checked;
        const isRx = document.getElementById('fc-rx').checked;
        try {
          let pat = isRx ? q : q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (ww) pat = `\\b${pat}\\b`;
          const re = new RegExp(pat, mc ? 'g' : 'gi');
          let count = 0;
          for (const st of Object.values(this.doc.stories)) {
            const next = (st.text || '').replace(re, () => { count++; return rep; });
            st.text = next;
          }
          this.doc.invalidateLayout();
          this.commitEdit();
          this.showToast(`Replaced ${count} occurrence(s).`);
        } catch (err) { this.showError('Invalid regex: ' + err.message); }
      };
    }
  }

  jumpToFrame(frameId) {
    const f = this.doc.getFrameById(frameId);
    if (!f) return;
    const spreads = this.doc.getSpreads();
    const sIdx = spreads.findIndex(sp => sp.pages.some(p => p.id === f.pageId));
    if (sIdx >= 0) this.state.currentSpreadIndex = sIdx;
    this.state.selectedIds = [f.id];
    this.refreshAllUI();
  }

  // ---- Modals ----
  _showModal(title, bodyHtml) {
    this.els.modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-hd"><strong>${title}</strong><button class="btn-xs" id="modal-close">✕</button></div>
          <div class="modal-bd">${bodyHtml}</div>
        </div>
      </div>
    `;
    this.els.modalRoot.style.display = 'block';
    document.getElementById('modal-close').onclick = () => this.closeModal();
  }
  closeModal() { this.els.modalRoot.style.display = 'none'; this.els.modalRoot.innerHTML = ''; }

  openNewDocModal() {
    this._showModal('New Document', `
      <div class="prop-grid">
        <label>Preset <select id="nd-preset">${PAGE_PRESETS.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select></label>
        <label>Title <input id="nd-title" value="Untitled Comic"/></label>
        <label>Width (in) <input id="nd-w" type="number" step="0.001" value="6.625"/></label>
        <label>Height (in) <input id="nd-h" type="number" step="0.001" value="10.25"/></label>
        <label>Pages <input id="nd-pages" type="number" min="1" value="8"/></label>
        <label>Bleed (in) <input id="nd-bleed" type="number" step="0.005" value="0.125"/></label>
        <label>Margins (in) <input id="nd-mar" type="number" step="0.05" value="0.25"/></label>
        <label><input type="checkbox" id="nd-facing" checked/> Facing Pages</label>
        <label><input type="checkbox" id="nd-saddle" checked/> Saddle-Stitched (4-page check)</label>
      </div>
      <div class="modal-ft"><button class="btn-sm accent" id="nd-create">Create Document</button></div>
    `);
    const sel = document.getElementById('nd-preset');
    sel.onchange = () => {
      const p = PAGE_PRESETS.find(x => x.id === sel.value);
      if (!p) return;
      document.getElementById('nd-w').value = p.w.toFixed(3);
      document.getElementById('nd-h').value = p.h.toFixed(3);
      document.getElementById('nd-pages').value = p.pages;
      document.getElementById('nd-bleed').value = p.bleed.toFixed(3);
      document.getElementById('nd-facing').checked = !!p.facing;
      document.getElementById('nd-saddle').checked = !!p.saddleStitch;
    };
    document.getElementById('nd-create').onclick = () => {
      const mar = parseFloat(document.getElementById('nd-mar').value) || 0.25;
      this.doc = new TorDocument({
        title: document.getElementById('nd-title').value || 'Untitled',
        w: parseFloat(document.getElementById('nd-w').value) || 6.625,
        h: parseFloat(document.getElementById('nd-h').value) || 10.25,
        pages: parseInt(document.getElementById('nd-pages').value, 10) || 1,
        bleed: parseFloat(document.getElementById('nd-bleed').value) || 0,
        facing: document.getElementById('nd-facing').checked,
        saddleStitch: document.getElementById('nd-saddle').checked,
        margins: { top: mar, bottom: mar, inside: mar, outside: mar }
      });
      this.state.doc = this.doc;
      this.undoMgr.reset(this.doc.takeSnapshot());
      this.state.currentSpreadIndex = 0;
      this.state.selectedIds = [];
      this.closeModal();
      this.fitSpread();
      this.refreshAllUI();
    };
  }

  openExportModal() {
    this._showModal('Export PDF', `
      <div class="prop-grid">
        <label>Preset <select id="ex-preset"><option value="press">Press (PDF/X-1a style, not certified)</option><option value="proof">Proof</option><option value="screen">Screen (RGB)</option></select></label>
        <label>Output Intent <select id="ex-oi"><option value="CGATS TR 001">CGATS TR 001 (SWOP)</option><option value="FOGRA39">FOGRA39 (Coated)</option><option value="GRACoL2006_Coated1v2">GRACoL 2006</option></select></label>
        <label><input type="checkbox" id="ex-bleed" checked/> Include Bleed</label>
        <label><input type="checkbox" id="ex-marks"/> Crop & Registration Marks</label>
        <label><input type="checkbox" id="ex-spreads"/> Reader Spreads</label>
        <label><input type="checkbox" id="ex-booklet"/> Booklet Order (Printer's Spreads)</label>
        <label>Press Rule Conflicts <select id="ex-prob"><option value="fail">Stop & Report Objects</option><option value="fix">Convert RGB (simple, no profile) & Flatten Transparency</option></select></label>
      </div>
      <div class="modal-ft"><button class="btn-sm accent" id="ex-go">Export PDF</button></div>
    `);
    document.getElementById('ex-go').onclick = async () => {
      try {
        const bytes = await PDFExporter.export(this.doc, {
          preset: document.getElementById('ex-preset').value,
          outputCondition: document.getElementById('ex-oi').value,
          bleed: document.getElementById('ex-bleed').checked,
          marks: document.getElementById('ex-marks').checked,
          spreads: document.getElementById('ex-spreads').checked,
          booklet: document.getElementById('ex-booklet').checked,
          onProblem: document.getElementById('ex-prob').value
        });
        const fname = (this.doc.title || 'export').replace(/[^A-Za-z0-9._-]/g, '_') + '.pdf';
        this._downloadBytes(bytes, fname, 'application/pdf');
        this.closeModal();
        this.showToast(`Exported ${fname} (${(bytes.length / 1024).toFixed(1)} KB)`);
      } catch (err) {
        this.closeModal();
        this.showError(err.message);
      }
    };
  }

  openImportReportModal(fileName, warnings) {
    this._showModal(`IDML Import Report — ${xmlEscape(fileName)}`, `
      <p class="xs">Opens IDML files. The following elements were not directly supported or were approximated:</p>
      <div class="list-stack">${warnings.map(w => `<div class="list-row"><strong>${xmlEscape(w.element)}</strong> (${w.count}) — <span class="xs">${xmlEscape(w.note)}</span></div>`).join('')}</div>
    `);
  }

  openShortcutsModal() {
    this._showModal(`Keyboard Shortcuts (${this.shortcuts.length} active)`, `
      <input id="sc-filter" placeholder="Search shortcuts..." style="width:100%;margin-bottom:8px"/>
      <div id="sc-list" class="list-stack" style="max-height:360px;overflow:auto"></div>
    `);
    const renderList = (q = '') => {
      const ql = q.toLowerCase();
      const rows = this.shortcuts.filter(s => !ql || s.label.toLowerCase().includes(ql) || s.combo.toLowerCase().includes(ql));
      document.getElementById('sc-list').innerHTML = rows.map(s => `
        <div class="list-row"><span class="grow">${xmlEscape(s.label)}${s.browserReserved ? `<br/><span class="xs muted">Browser reserves ${xmlEscape(s.browserReserved)}</span>` : ''}</span><kbd>${xmlEscape(s.combo)}</kbd></div>
      `).join('');
    };
    renderList();
    document.getElementById('sc-filter').oninput = (e) => renderList(e.target.value);
  }

  openHelpModal() {
    this._showModal(`Tor Designs v${TOR_VERSION} — Help & Honest Limits`, `
      <p><strong>Tor Designs</strong> is an offline single-file page layout studio. Opens IDML files, saves native <code>.tord</code> archives, and exports print-ready PDFs.</p>
      <h4>Honest Limits</h4>
      <ul class="xs">
        <li><strong>PDF Placement:</strong> Labelled <code>STAND-IN</code> — placing PDF pages directly is not yet implemented; convert to PNG/JPEG/TIFF first.</li>
        <li><strong>ICC Color Profiles:</strong> Screen preview of CMYK is approximate (no ICC profile); Press RGB-to-CMYK conversion is labelled "simple, no profile".</li>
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
