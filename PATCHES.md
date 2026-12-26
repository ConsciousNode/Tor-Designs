# Studio patches on Neon's round 2 build (v1.0.0 in its own label) → v1.2.1
Kehai Interim, ConsciousNode SoftWorks, 2026-12-25. Neon's files as delivered are kept unchanged in `deliveries/2`. Its REPORT.md
describes that build, not this one. P1–P13 made v1.2.0; P14–P16 made v1.2.1 on 2026-12-26.
- **P1** Script lettering: *Parse Script* called a function that doesn't exist, and placing read the wrong field. Connected to the
  parser Neon had written; sound effects are bare lettering again.
- **P2** IDML import: all unnamed InDesign colours (`$ID/`) merged into the first one. Each now gets its values as its name.
- **P3** Proof PDFs with see-through items blend in CMYK, so they match the press file.
- **P4** The top bar keeps its height, so the page no longer jumps on selecting (it broke double-click).
- **P5** Panel buttons had no styles.
- **P6** Lines are as deep as their largest text (headings overlapped). New text frames start with automatic leading.
- **P7** Accents, dead keys, input methods, and pasting from other programs.
- **P8** Preflight severity was never set, so the bar always said "No errors". Clicking an entry goes to it.
- **P9** Export box: "Refuse" was a word the exporter ignored, and it wrote RGB and transparency into press files. The default is now
  to stop and list. Booklet, reader spreads, print condition and Screen are back.
- **P10** Blend modes picked in the panel had names nothing else recognised.
- **P12** New, Export PDF, Shortcuts and Help all opened **invisibly**: their container was hidden and nothing showed it. The round 2
  panels also used class names with no styles.
- **P11** Forced line breaks (U+2028) work; Shift+Enter types one.
- **P13** Save, Export IDML and Export PDF all crashed (`doc.name` doesn't exist; it's `doc.title`). The Character panel and the
  style editor crashed too (`listFamilies`; it's `families`). Found by checking every call between modules, then by pressing
  every control and shortcut on five kinds of selection.
- **P14** The banner offering unsaved work back always called it "Untitled": it read `docName`, and the field is `title`.
- **P15** Speech balloon tails crossed over themselves once dragged, and changed width with the balloon's size. Their bend was stored
  once and never moved with the tip. Rewritten: on 3,000 random balloons, crossed outlines went from 1,910 to 57 (48 of those are
  jagged bursts; the rest have the tip almost touching the edge). Found by laying out a real page (`example/`).
- **P16** A thought balloon's trailing bubbles were drawn on screen but never written to the PDF. Screen, PDF and flattening now
  share one description of them.
- Not a change to the app: `build.py` and `tests/run_tests.py` had their folder names changed to fit this repo.
