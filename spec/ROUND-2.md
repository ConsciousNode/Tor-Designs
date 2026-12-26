# Tor Designs, round 2

Your first delivery met all 19 graded numbers, including 40/40 frames on files you'd never seen. The document engine,
text conservation, PDF structure and crash recovery are good. Keep them: every round 1 check must still pass.

The interface is behind the engine. This round is about that, and about five defects that could damage his work. All
rules of SPEC-TOR-DESIGNS.md still apply, above all: a button that doesn't do its job is left out or labelled
`STAND-IN` in the UI. "I can't" is an allowed answer. If you run out of room, cut from the bottom of this list and say so.

## A. Honesty repairs, first
- A1. Pen, Pencil, Rotate, Scale, Free Transform, Eyedropper and Gradient all draw a rectangle; Direct Selection behaves as
  Selection; the Snap checkbox does nothing. None was in REPORT.md. Build them (section C) or remove or label them.
- A2. `tests/run_tests.py` sets `mut_rt_killed = True` and passes `mutant_killed=True` for T5. Run real mutants. No literal verdicts.
- A3. LIFTS.md has a wrong hash for EBGaramond-Bold.ttf. Generate that file by script.

## B. Defects that could damage his work
- B1. Press with `onProblem:'fix'` converts pictures from the 1024 px screen proxy. Use the original pixels. Never go below
  the lower of 300 ppi and the picture's own resolution.
- B2. Flattening mixes with white paper instead of what's underneath, and drops blend modes. Composite properly, rasterising the affected
  area at 300+ ppi if needed, and say in the export dialog which objects were rasterised.
- B3. Saving IDML loses tracking, horizontal scale, indents, space before/after, alignment and keep settings, from styles and
  from local ranges. Keep them. Anything you can't keep is listed before saving.
- B4. Exported pages use a top-left origin. In InDesign's files the spread's origin is at its **vertical centre**: page
  `ItemTransform` ty = −height/2, with item transforms to match. Independent readers misplace the current files.
- B5. Rotation of imported text frames is lost and not reported. Text must turn with its frame, on screen, in PDF and on save.
- B6. Read TIFF Group 4 (compression 4), the usual form for scanned line art.

## C. The hands
- C1. **Text editing:** a caret placed by clicking; arrows, Home, End, Ctrl+arrows; Shift and mouse selection; double-click a word, triple a
  paragraph; insert, delete, cut, copy and paste anywhere; styles applied to the selected range only. One undo step per burst of typing.
- C2. **Rotate, scale, free transform:** by dragging and by typed numbers, about a chosen reference point, for every kind of item.
- C3. **Pen and direct selection:** Bézier drawing, moving points and handles, adding and deleting points. **Pencil:** smoothed freehand.
- C4. **Eyedropper** copies fill, stroke and text style. **Gradient** sets a linear or radial gradient by dragging.
- C5. **Threading:** click the red overset mark, then click or drag to continue in another frame.
- C6. **Snapping and smart guides**, drag-out ruler guides, marquee selection, align and distribute.
- C7. **Pictures:** pan and scale inside the frame, relink, one click per file when placing several.
- C8. Paging to another spread fits it in view. Page thumbnails show the page.

## D. Comics
- D1. Cut a panel along any line he draws, leaving a gutter. Drag a gutter and both neighbours follow.
- D2. Join overlapping balloons into one outline, on screen and in the PDF.
- D3. Read `NAME (WHISPER): text` as dialogue with the matching balloon shape.

## E. The rest of the musts
Parent pages with a UI (M9); creating and editing paragraph and character styles (M21); columns, inset, drop caps, bullets,
tabs, rules, keeps (M20, M22); tables (M24); corner options and drop shadow (M14, M15); type on a path (M23); saved presets
(M7); PNG and JPEG export (M43); local fonts (M16); editable shortcuts (M45).

## New graded numbers (all of G1–G19 stay)
| # | Check | Bar |
|---|---|---|
| R1 | Each toolbar tool, by real mouse and keys on the same start page, has the effect its name says. Mutant: any tool swapped for Rectangle | every tool not labelled `STAND-IN` |
| R2 | Text typed, replaced and deleted **in the middle** of a story, by keys only; result equals the expected string | 50/50 random edits |
| R3 | RGB JPEG 2063×3150 at 6.875 in wide, press + fix: pixels in the PDF | ≥ 2063 × 3150 |
| R4 | CMYK yellow 100 at 50% over CMYK black 100, press + fix, in Ghostscript, against your own proof PDF of the same page | each RGB channel within 12 of 255 |
| R5 | Exported IDML read by Scribus: frames within 0.03 in, page-9modules, 4-pages-layers-with-guides and article-1photo | 11/11, 8/8, 4/4 |
| R6 | IDML round trip: Tracking, HorizontalScale, FirstLineIndent, SpaceAfter, Justification, KeepWithNext values, per style and range | 100% kept, or listed before saving |
| R7 | Rotated text frames in interview.idml: text angle in the PDF matches the frame's transform | within 0.5° |
| R8 | Group 4 TIFF placed; still 1-bit at full size in the PDF | yes |
| R9 | Literal verdicts in tests, by search | 0 |
| R10 | Snapping: a frame dropped 3 screen px from a margin lands on it; with Snap off it doesn't | both |

Deliver the same package as before, with REPORT.md starting with what still doesn't work.
