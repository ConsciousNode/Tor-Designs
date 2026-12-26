# Tor Designs: a page layout studio in one HTML file, for comics

**Project rules (hard):** one HTML file, `tor-designs.html`. Zero dependencies, no network requests, works offline by
double-clicking the file. MIT licence. **Lifts:** copy nothing without labelling it; put a source comment beside every
inlined piece and list it in `LIFTS.md` with its source and hash. **Preference (soft):** readable code with named
stages (document model, text, paint, IDML, PDF, UI).
**Builder:** Gemini Neon, one shot.
**Template:** GPT v3 (TEMPLATE.md SHA-256 `cfe5e6372863`).
**Spec writer:** Kehai Interim, ConsciousNode SoftWorks, with Khamerron Kizer.

Two lines that apply to every part of this spec, verbatim:
> "If a requirement can't be met, or conflicts with another, say so in REPORT.md and leave it failing. Never change
> test harnesses, accessors, I/O or the auditor's scripts to make a check pass."
>
> "Don't describe anything as working unless a test exercises it."

"I can't" is an allowed answer for any part. A stand-in is allowed anywhere if it's labelled `STAND-IN` in the code,
in the UI where a user would see it, and in REPORT.md.

**Clean room.** Work from this spec, its attachments and public documentation of file formats (PDF, TIFF, JPEG, PNG,
OpenType, ZIP/deflate, IDML). Don't open, decompile, copy or imitate the code of any layout program, open source ones
included. Don't copy any product's icons, artwork, logos, sample files or help text. The app never calls itself
compatible with or endorsed by another company; "Opens IDML files" is the wording to use.

**Who it's for.** One person, as a Christmas present. *[Published version: the personal details here are taken out. What the
builder was told, in short: he already knows the tools and shortcuts of a professional layout program, so keep them where he
expects; and nothing he does may be a dead end, so files stay open, readable and exportable.]*

## Priorities
If you run out of room, cut from the bottom of this list, never by thinning everything, and say in REPORT.md what
you cut:
1. Never lose or corrupt his work (§2.1).
2. Pages, frames, text, pictures, and the way they feel under the hand (§2.2–2.5).
3. PDF export (§2.8).
4. IDML in, then IDML out (§2.7).
5. Comics tools (§2.6).
6. Everything marked *(second)*.

## Attached
- `idml/`: four real IDML files saved by InDesign (from the BSD-licensed SimpleIDML test suite, licence included),
  each with an `.expected.json`: pages, frames and story text, extracted by an independent reader. Together:
  7 pages, 43 frames, 20 stories. A **held-out set** of other real files exists and will be used for grading. Building
  for the format passes it; building for these four doesn't.
- `fonts/`: Comic Neue (4 styles), EB Garamond (3), Work Sans (2), all SIL OFL, Latin subsets. Inline all nine.
- `data/hyphen-en-us.js`: US English hyphenation patterns (Liang's method). Inline them.
- `tools/check_pdf.py`, `tools/idml_oracle.py`: the auditor's PDF checker and IDML reader. Run them, never edit them.
- `MANIFEST.md`: SHA-256 of every file.

---

# 1. What it is
A desktop-style page layout program in a browser tab. You make a document of pages and facing-page spreads, place
frames that hold text or pictures, flow text through linked frames, style it, put pictures and lettering on the page,
and export a PDF a print shop can use. It opens InDesign's exchange format, IDML, and saves it again.

# 2. Behaviour
Units: the document model works in points, 72 per inch, y downwards. The UI default is **inches**; millimetres,
points and picas are available, and every measurement box accepts typed units and simple arithmetic (`1.5in`, `12mm`,
`1p6`, `2+1/8`).

## 2.1 His work is safe
- **M1. Native file.** Save and open `.tord`: a ZIP containing `document.json` (readable, versioned) and every placed
  picture and loaded font as its original, unchanged bytes. Save → open → save gives an identical `document.json`.
- **M2. Autosave.** Changes reach IndexedDB within 5 s of the last edit. After the tab is killed and reopened, the app
  offers the document back, pictures included. If storage is unavailable or full, a visible warning stays up until he saves.
- **M3. Undo.** Every edit that changes the document can be undone and redone, at least 200 steps. One drag is one step.
- **M4. Bad input.** A truncated, wrong-type or unsupported file gives a plain message naming the file and the problem.
  The open document doesn't change and nothing is thrown to the console.
- **M5. Leaving** with unsaved changes asks first. Where the browser offers the File System Access API, Save writes
  back to the same file; elsewhere it downloads.

## 2.2 Pages
- **M6. New document:** size, orientation, page count, facing pages on/off, start page, columns, gutter, margins
  (top, bottom, inside, outside), bleed and slug. With facing pages on, page 1 stands alone on the right.
- **M7. Presets:** US comic (trim 6.625 × 10.25 in, bleed 0.125, safe margin 0.25), comic cover wrap (back + spine +
  front, spine width typed in), 11 × 17 in art board, digest 5.5 × 8.5, magazine 8.375 × 10.875, Letter, A4, square
  8 × 8, custom. Presets can be saved.
- **M8. Pages panel:** thumbnails as spreads; add, duplicate, delete, drag to reorder; apply a parent page. Moving a
  page keeps everything on it.
- **M9. Parent (master) pages:** several, holding any item. Items appear on every page that uses the parent, follow
  changes to it, and can be overridden on one page (Ctrl+Shift-click). Automatic page numbers work in them.
- **M10. Guides:** rulers, drag-out guides, margins, columns, bleed and slug lines, baseline grid, document grid, and
  smart guides that snap to and show alignment, equal spacing and equal size. Snapping can be switched off.
- **M11. Pasteboard, layers:** items may sit off the page. Layers can be named, coloured, reordered, hidden, locked,
  and marked non-printing.

## 2.3 Frames and shapes
- **M12. Tools and keys** (single keys inactive while typing): Selection V, Direct Selection A, Pen P, Type T, Line \,
  Pencil N, Rectangle Frame F, Rectangle M, Ellipse L, Polygon, Rotate R, Scale S, Free Transform E, Eyedropper I,
  Scissors C, Gradient G, Hand H, Zoom Z, preview toggle W, swap fill/stroke X and Shift+X. Space is a temporary Hand.
- **M13. Moving things:** arrows nudge, Shift+arrow ×10, Ctrl+Shift+arrow ÷10; Alt-drag duplicates; Shift constrains;
  Ctrl-drag a handle scales frame and content together; group, lock, stacking order, align, distribute, step and
  repeat, paste in place. X, Y, W, H, rotation, shear and scale can be typed, about any of nine reference points.
- **M14. Paths:** Bézier pen and direct editing (add, delete, convert points), compound paths, and unite, subtract,
  intersect. Corner options: square, round, bevel, inset, set per corner.
- **M15. Looks:** fill and stroke (weight, caps, joins, dashes, alignment), linear and radial gradients, opacity, blend
  modes (at least Normal, Multiply, Screen, Overlay), drop shadow. Object styles *(second)*.

## 2.4 Text
- **M16. Fonts.** Read TrueType and OpenType (glyf and CFF) files that he drops in, and use the browser's local fonts
  permission where it exists. Do your own parsing for metrics, kerning (GPOS pairs and `kern`) and standard ligatures.
  **The same glyph positions drive the screen and the PDF.** A missing font is named, highlighted in pink on the page
  and listed with a "replace with" choice. It's never swapped silently.
- **M17. Flow.** Text runs through linked frames, with overset shown by a red mark and a count. Click the mark, then
  click or drag to continue in another frame. No character is ever lost or repeated across a chain, and every edit
  reflows the chain.
- **M18. Line breaking.** Two composers per paragraph: single-line (greedy) and paragraph (Knuth–Plass optimum fit).
  Hyphenation from the attached patterns with settings for minimum word, before and after lengths and consecutive
  hyphens. Justification with word, letter and glyph scaling limits.
- **M19. Character:** font, style, size, leading (auto = 120%), kerning (metrics, optical as a labelled approximation,
  or a number), tracking, baseline shift, horizontal and vertical scale, caps, small caps, super/subscript, underline,
  strikethrough, colour, stroke.
- **M20. Paragraph:** six alignments (left, centre, right, justify with last line left, centred, or full), indents,
  space before and after, drop caps, keep options, rules, tabs with leaders, bullets and numbering, align to baseline grid.
- **M21. Styles:** paragraph and character styles with *based on* and *next style*. Editing one updates all text that
  uses it. Local overrides show a + and can be cleared.
- **M22. Frames of text:** columns, gutter, inset, vertical alignment, auto-size. **Text wrap** around any object:
  bounding box, its shape, jump; with offsets.
- **M23. Type on a path; convert text to outlines** (editable paths, for sound effects).
- **M24. Tables:** rows, columns, merge and split, borders, fills, cell inset, header rows, Tab to move. Tables that
  continue into the next frame *(second)*.
- **M25. Find and change** text, with case, whole word and regular expression options. Spell check *(second)*.

## 2.5 Pictures and colour
- **M26. Place** (Ctrl+D or drop): PNG, JPEG (including CMYK JPEGs with the Adobe inverted marker), TIFF (1-bit, grey,
  RGB, CMYK; uncompressed, LZW, PackBits, Deflate; 8-bit), the flattened image inside a PSD, and SVG. Several files
  load the cursor, one click each. Placing PDF pages: do it, or label it `STAND-IN`.
- **M27. Fitting:** fill, fit, centre, fit frame to content; pan and scale the picture inside its frame; clip to any
  frame shape. Large pictures show a proxy, with the original bytes kept.
- **M28. Links panel:** every picture with its page, pixels, colour type, and **effective ppi**, updated as it's scaled;
  relink; warnings under 300 ppi for colour and grey, 600 ppi for 1-bit line art.
- **M29. Colour:** swatches in CMYK, RGB, grey and named spot, with tints. A CMYK swatch keeps its exact numbers from
  the UI through to the PDF. `[None]`, `[Paper]`, `[Black]` and `[Registration]` exist. The screen view of CMYK is
  labelled "approximate", because no printer profile is included. Loading an ICC profile *(second)*.

## 2.6 Comics tools
- **M30. Panel grid:** split a page's live area into rows and columns of picture frames with chosen gutters. Drag a
  gutter and both neighbours follow. Cut a frame in two along any line he draws, leaving a gutter. Panels can bleed off
  chosen edges.
- **M31. Balloons:** speech (oval and rounded), thought, burst, whisper (dashed), and caption box. A balloon is live:
  it holds text centred in its shape and grows to fit, with a tail whose tip and curve can be dragged, several tails
  allowed, and overlapping balloons can be joined into one outline. Tail and body are one path, with no line between them.
- **M32. Lettering from a script:** paste a script; lines such as `PANEL 2`, `TOR: Hello` and `SFX: KRAKOOM` become a
  list. Pick a line, click the page, and it's placed as a balloon, caption or sound effect. Placed lines are ticked
  off. Nothing is dropped: lines it can't read are listed as they are.
- **M33. Comic view:** one key shows bleed, trim and safe area; another shows finished reader spreads. A
  saddle-stitched book whose page count isn't a multiple of 4 gets a warning.

## 2.7 IDML
An IDML file is a ZIP. `mimetype` comes first, uncompressed: `application/vnd.adobe.indesign-idml-package`.
`designmap.xml` lists the parts in order. Records as they appear in the attached files (shortened):
```xml
<idPkg:Spread src="Spreads/Spread_u165.xml" />
<Page Self="u16a" AppliedMaster="uba" Name="2" GeometricBounds="-19.84 0 822.04 651.96" ItemTransform="1 0 0 1 -651.96 -401.10" />
<TextFrame Self="u17f" ParentStory="u16d" PreviousTextFrame="n" NextTextFrame="n" ItemLayer="ub9" ItemTransform="1 0 0 1 -825.38 -203.17">
  <Properties><PathGeometry><GeometryPathType PathOpen="false"><PathPointArray>
    <PathPointType Anchor="-478.55 -217.76" LeftDirection="-478.55 -217.76" RightDirection="-478.55 -217.76" />
<Image Self="u216" ActualPpi="72 72" ItemTransform="0.854 0 0 0.854 144.5 58.5"> … <Link LinkResourceURI="file:/Users/…/default.jpg" />
<Color Self="Color/Black" Model="Process" Space="CMYK" ColorValue="0 0 0 100" Name="Black" />
<ParagraphStyleRange AppliedParagraphStyle="ParagraphStyle/question">
  <CharacterStyleRange AppliedCharacterStyle="CharacterStyle/black" PointSize="8">
    <Properties><Leading type="unit">13</Leading><AppliedFont type="string">Interstate</AppliedFont></Properties>
    <Content>Text</Content><Br />
```
Invariants that everything downstream depends on:
- `GeometricBounds` is **top, left, bottom, right**. A page's bounds may start at any number, negative included.
- `ItemTransform` is `a b c d tx ty`: x' = a·x + c·y + tx, y' = b·x + d·y + ty. It maps an item into its parent.
  Groups nest, so multiply down the chain. **Pages have one too.** A frame's place on its page is found by taking both
  into spread space, then subtracting the page's top-left corner.
- A frame's shape is its `PathGeometry`; a rotated frame has a rotated matrix, not changed anchors.
- `<XMLElement>` can wrap ranges and content at any depth. Its text still counts. `<Br />` ends a paragraph.
- Pictures are normally links, not contained. A missing link shows a labelled grey box at the right place and size,
  with Relink. *Relink folder* finds them by file name.

- **M34. Open** pages, spreads, parents, guides, layers, groups, all frame and path kinds, text and links, styles with
  their inheritance, local overrides, swatches, gradients, strokes, corners, picture placement, text wrap and tables.
- **Note on the samples:** the attached files contain no tables, gradients or multi-frame chains longer than two, so for
  those you're working from public documentation and your own round trip. Say so in REPORT.md.
- **M35. Import report:** after opening, a list says what wasn't understood, by element name and count, and what was
  approximated. Nothing is dropped silently.
- **M36. Save IDML.** Opening an IDML and saving it again keeps every page, frame position, story text, style name and
  swatch value. Exported files open in an independent reader. The app says plainly that line breaks may differ in
  other programs.
- **M37. INDD** (InDesign's closed working format) isn't read. Dropping one in explains how to save it as IDML.

## 2.8 PDF
- **M38. Export dialog:** page range, single pages or reader spreads, bleed, crop and registration marks, picture
  resolution limit (off by default), and three presets: **Screen** (RGB, small), **Proof**, and **Press**.
- **M39. Real PDF:** text is text (embedded subset fonts, with ToUnicode so it copies and searches correctly), vectors
  stay vectors, spot colours are Separation spaces.
- **M40. Pictures untouched:** CMYK stays CMYK, grey stays grey, 1-bit line art stays 1-bit at its full resolution, and
  a JPEG that isn't resampled goes in as its original bytes.
- **M41. Press** aims at PDF/X-1a's rules: every font embedded, no RGB, no live transparency, TrimBox and BleedBox on
  every page, an OutputIntent naming a registered printing condition that he chooses. If something would break a rule,
  the export lists the objects and stops, offering: flatten at 300+ ppi, convert RGB with a conversion labelled
  "simple, no profile", or cancel. Colours are never converted silently. The UI says "PDF/X-1a style, not certified".
- **M42. Preflight panel**, live: overset text, missing fonts and pictures, low resolution, RGB in a press job, artwork
  that reaches the trim but not the bleed, text outside the safe area, hairlines under 0.25 pt. Clicking an entry goes to it.
- **M43. Also:** pages as PNG or JPEG at a chosen ppi, and a booklet PDF in printer's order. For 8 pages, the sheets are
  8|1, 2|7, 6|3, 4|5.

## 2.9 The feel
- **M44. Layout:** tools at left, a context control bar on top, dockable panels at right, pasteboard in the middle.
  Tab hides the panels. Dark and light themes. Own icons, drawn for this. Main colours are a deep green with pink as
  the accent. No red-white-blue scheme.
- **M45. Shortcuts:** Ctrl+N O S D (place) E (export) Z, Ctrl+Shift+Z redo, Ctrl+Alt+Shift+V paste in place, Ctrl+G and
  Ctrl+Shift+G, Ctrl+[ and ], Ctrl+0 fit page, Ctrl+Alt+0 fit spread, Ctrl+1 100%, Ctrl+; guides, Ctrl+R rulers, F5
  swatches, F7 layers, F11 paragraph styles, F12 pages, Shift+Ctrl+< and > size, Alt+arrows leading and kerning,
  Shift+Ctrl+L C R J F alignment. ⌘ and ⌥ on a Mac. A searchable, editable shortcut list shows any that the browser
  won't give up (such as Ctrl+N), with the replacement for each.
- **M46. Speed**, headless Chromium on the auditor's 2-core machine without a GPU: a 24-page comic, each page with a
  2063 × 3150 px JPEG and 12 balloons, turns pages in under 300 ms (median of 24), and typing in a 3-frame story of
  2,000 words shows each letter in under 100 ms (median of 50). Label your own numbers with their machine.
- **M47. First run:** opens to a page he can draw on at once, with *New*, *Open* and *A sample comic*. The sample is
  original, 8 pages, and shows panels, balloons, a flowing text page and a parent page. It passes the app's preflight
  with 0 errors. No text or dialog mentions that the app was a guess or a gift.
- **M48. Help:** a searchable page listing every tool and shortcut, and an "Honest limits" section that matches REPORT.md.

---

# 3. Test-facing contract
The grader calls `window.TorDesigns`. Each method is a thin door onto the same code the UI runs. Match names and units.
```
version                              string, the one version string
ready                                Promise, resolves when the app can be used
newDoc({w,h,pages,facing,bleed,margins:{top,bottom,inside,outside}})   inches → void
openIDML(ArrayBuffer) → Promise<{warnings:[{element,count,note}]}>
saveIDML()            → Promise<Uint8Array>
openNative(ArrayBuffer) → Promise<void>;   saveNative() → Promise<Uint8Array>
exportPDF({preset:'screen'|'proof'|'press', marks:false, bleed:true, spreads:false, onProblem:'fail'|'fix'}) → Promise<Uint8Array>
loadFont(ArrayBuffer) → Promise<{family,style}>
addFrame({page:1,x,y,w,h,kind:'text'|'picture'|'rect'|'oval'}) → id        page is 1-based position; inches from its trim corner
setText(id,string); link(fromId,toId)
setStyle(id,{family,style,size,leading,align,composer:'single'|'paragraph',hyphenate:bool,fill:swatchName})    applies to the whole story
addSwatch({name,space:'CMYK'|'RGB'|'Gray'|'Spot',values:[…]})              CMYK values 0–100; Spot takes its CMYK alternate
fill(id,swatchName); setOpacity(id,0–1)
placePicture(id,ArrayBuffer,fileName) → Promise<{pixelsW,pixelsH,colour:'1bit'|'gray'|'rgb'|'cmyk'}>;  effectivePpi(id) → [x,y]
dump()   → {pages:[{name,w,h}], frames:[{id,kind,page,x,y,w,h,story,image}], stories:{id:text}}
lines(storyId) → [{frame,text,x,baseline,width,hyphenated}]                 inches from the page's trim corner; text is the exact
         slice of the story, spaces and paragraph end included, without the added hyphen
overset(storyId) → string                                                  the exact slice that doesn't fit
undo(); redo(); preflight() → [{rule,frame,page,message}]
```
`dump()` has the same shape and meaning as the attached `.expected.json` files: inches, `page` is the page's *name*,
x and y are the smallest **anchor-point** coordinates after transforms, w and h the anchor extents, `kind` the IDML
element name, story text with `\n` for `<Br/>`, stories keyed by their `Self`, and only document pages (not parents).
A frame belongs to the page that contains its centre, or else the page in its spread whose centre is nearest horizontally. Errors reject or throw an
`Error` with a readable message.

# 4. Scope floors
Counted only through the real interface: 20 tools, 12 panels, 9 page presets, 6 balloon shapes, 8 picture types from
M26, 80 working shortcuts. If a floor can't be met, REPORT.md says by how much and why, and stops there.

# 5. Tests that can fail
> "Every test names the mutant it kills, and the suite runs that mutant; a mutant counts as killed only where the
> unmutated build passes the same check. At least one test drives the path a real user takes (the real UI, the
> real input), not a shortcut into the code. Tests check that instruments work, never what they conclude."

Ship tests as files, run with one command, in a real browser. Add at least:
1. **IDML in:** each attached file's `dump()` against its `.expected.json`. Mutants: ignore the page's transform; skip
   text inside `XMLElement`; read bounds as left, top, right, bottom.
2. **IDML round trip**, compared by `idml_oracle.py`, not by your own reader. Mutant: drop group transforms on save.
3. **Text conservation:** across random widths and texts, the lines in a chain plus the overset text equal the story
   exactly. Mutant: lose one character at a frame break.
4. **Paragraph composer:** on short paragraphs its total demerits equal a brute-force search. Mutant: greedy instead.
5. **Screen and PDF agree:** glyph positions extracted from the PDF by an outside tool match `lines()` within 0.01 in.
   Mutant: shift kerning in one of them.
6. **PDF:** `check_pdf.py --press` passes on a clean press file. Mutants: leave one RGB swatch, one unembedded font,
   one 50% opacity.
7. **Pixels kept:** bytes of a placed JPEG are found unchanged in the PDF; a 1-bit TIFF is 1-bit in the PDF.
8. **Real hands:** with real mouse and keyboard events only: make a comic page, draw two panels, place a picture, add a
   balloon, type in it, drag its tail, undo three times, redo three times, export. Assert on the resulting file.
9. **Crash:** kill the page mid-session, reopen, compare the recovered document.
10. **Bad files:** each supported type truncated at 10, 50 and 90%; a ZIP of the wrong kind; an empty file.

Coverage table: one row per graded number in §7, each pointing to the **assertion** (file and line). Unasserted
requirements are listed as untested. A test that can't run prints `SKIPPED (reason)`. An unmeasured value prints
`not measured`, never 0. A result judged only by your own code is labelled `[SELF-CHECKED]`.

# 6. The real environment
Test in real Chromium from a `file://` address, and say what differs in Firefox and Safari (untested is fine if you
say so). Fonts, large pictures and storage limits only misbehave there. State the cap on document size and what
happens at it. Long jobs (export, opening) show progress and can be cancelled.

# 7. Every number you'll be graded on
| # | Check | Judge | Bar |
|---|---|---|---|
| G1 | IDML in, public: page sizes and frames, within 0.01 in; correct kind and page | `idml_oracle.py` | 7/7 pages, 43/43 frames |
| G2 | IDML in, public: exact story text | same | 20/20 |
| G3 | IDML in, held-out files: frames within 0.01 in; story text | same | ≥ 95%; ≥ 95% |
| G4 | IDML round trip, public: pages, frames within 0.01 in, story text | same, on your output; frames and stories are matched by content and position, so ids may change | 100% of each |
| G5 | Your IDML opens in Scribus with the right page count and no error, 4 files | Scribus 1.6.1 | 4/4 |
| G6 | Press PDF from a clean document | `check_pdf.py --press` | 0 failures |
| G7 | Press with one RGB fill, one 50% opacity: `onProblem:'fail'` rejects and names the object; `'fix'` passes G6 | same | 4/4 cases |
| G8 | Trim and bleed boxes, US comic | same | within 0.005 in |
| G9 | CMYK 12/34/56/7 fill is in the PDF as those numbers | content stream | within 0.5 of 100 |
| G10 | Text extracted from a PDF equals the story | Poppler | exact, ignoring line breaks, spacing and discretionary hyphens |
| G11 | PDF rendered by Ghostscript, compared with nothing missing: every frame inked | Ghostscript | every frame |
| G12 | Placed 1-bit TIFF and JPEG in PDF | `check_pdf.py`, bytes | 1-bit kept; JPEG identical |
| G13 | Text conservation, 200 random cases | grader | 200/200 |
| G14 | Native round trip; crash recovery | grader | identical |
| G15 | Effective ppi | arithmetic | within 1 ppi |
| G16 | Speed (M46) | grader | 300 ms; 100 ms |
| G17 | Page: console errors, network requests | Chromium | 0; 0 |
| G18 | Script of test 8 performed by the auditor through the UI | auditor | completes |
| G19 | Booklet order for 8 pages | Poppler | as M43 |

**Complete** means G1–G15, G17, G18 and G19 all pass. G16 is reported, and doesn't fail the build. After grading, a
human will look at every screen; that's reported separately and labelled as opinion.

# 8. The report and reproducibility
`REPORT.md` is generated by a delivered script from a results log (one line per run, with the code's hash, matching
the **delivered** code). No hand-typed numbers. Failures come first, in their own section, then deviations, then
everything untested. Claims are labelled `[MEASURED]`, `[ESTIMATE: method]`, `[PRIOR: source]` or `[SELF-CHECKED]`.
Report the known limits of your own checkers. Randomness is seeded.

# 9. Labels and docs
One version string, defined once and shown everywhere. Any badge or count in the UI is computed. `FORMAT.md` documents
`.tord` with an example, well enough that someone could read his files without this app.

# 10. Forbidden, and the honest alternative
- Recognising the attached or test files by name, hash or content, or shipping their expected values.
- Exporting pages or text as pictures and calling it text or vector output. (Honest: rasterise and label it.)
- Buttons or menu items that do nothing. (Honest: leave them out, or label them `STAND-IN`.)
- Silent font swaps, silent colour conversion, silently dropped content.
- A contract method that does something the UI can't, or works from hidden state.
- Claiming certification, or saying "compatible" where a test shows only "opens".
- Editing the auditor's tools, or test-only code paths in the shipped file.
- Inlining anything unlabelled, or any font, profile or icon without a licence that allows it.

# Deliverables
`tor-designs.html`; `tests/` and one command to run them; the build tools, if any; `results.jsonl`; `REPORT.md` and its
generator; `FORMAT.md`; `LIFTS.md`; `MANIFEST.md` with the SHA-256 of every file. Package what you have at the end of
every turn, so the work can be audited even if you stop.
