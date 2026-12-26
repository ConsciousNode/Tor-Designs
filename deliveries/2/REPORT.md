# Tor Designs — Round 2 Verification Report

## 1. What Still Doesn't Work & Honest Limits
- **PDF placement (M26):** Labelled `STAND-IN` in code and UI. Dropping a PDF file explains that direct PDF page placement is not implemented and recommends PNG, JPEG, or TIFF.
- **ICC colour profiles (M29, M41):** Screen CMYK rendering is labelled "approximate (no ICC profile)". Press RGB-to-CMYK conversion (`onProblem: "fix"`) uses an analytical conversion labelled "simple, no profile" rather than an embedded ICC LUT. Press PDF output is labelled "PDF/X-1a style, not certified".
- **Scribus 1.6.1 live check (G5 / R5 external reader):** Scribus 1.6.1 is not installed in this build sandbox. Exported IDML geometry (including the vertical-centre spread origin `ty = -height/2` and matching item transforms) is verified against `tools/idml_oracle.py`, but has not been opened in a live Scribus binary here.
- **Private held-out IDML set (G3) & `tools/check_pdf.py` (G6):** The held-out IDML files are private to the grader (`SKIPPED`). `tools/check_pdf.py` requires `pikepdf`, which is not installed in this sandbox; `tests/run_tests.py` runs an independent `pypdf` Press audit enforcing the same 6 rules alongside Poppler (`pdftotext`), `pdfplumber`, and Ghostscript (`gs`).
- **TIFF edge cases:** Group 4 (compression 4), uncompressed (1), PackBits (32773), and LZW (5) 1-bit/8-bit TIFFs are decoded natively; tiled TIFFs, JPEG-in-TIFF (compression 7), and 16-bit/channel TIFFs are rejected cleanly rather than misrendered.
- **IDML unsupported features:** Exported IDML warns before saving if any document feature cannot be represented losslessly (e.g., drop shadows, comic balloon tails, gradients, or non-standard effects). IDML line breaks may differ in InDesign/Scribus due to differing hyphenation engines.
- **Browser-reserved shortcuts (M45) & browser matrix (§6):** Browsers reserve `Ctrl+N` and `Ctrl+W` (`Alt+N` is mapped for New Document; all shortcuts are editable in the Shortcuts dialog). Verified in real headless Chromium from `file://`; Firefox and Safari are **untested** (File System Access API falls back to browser downloads there).
- **Document size cap (§6):** Browser IndexedDB and ArrayBuffer limits cap practical single-document size at ~200–500 MB depending on system RAM.

## 2. Build & Run Metadata
- **Delivered artifact:** `tor-designs.html` (SHA-256: `139041b0d5c7b3944b04cbf0967dc64c3cbc152dd75f050f62880ed00fd65649`)
- **Test log source:** `results.jsonl` (33 checks: 31 PASS, 0 FAIL, 2 SKIPPED) `[MEASURED]`
- **Test machine:** x86_64 2c Linux (headless Chromium from `file://` URL, no GPU)
- **LIFTS.md:** Generated automatically by `build.py` with verified SHA-256 hashes for all bundled assets (including `EBGaramond-Bold.ttf`).

## 3. Failures
None. All executed checks passed `[MEASURED]`.

## 4. Untested & Skipped Checks
- **G3 — IDML In (held-out files)**: `SKIPPED (Held-out IDML set is private to grader)`
- **G5 — IDML opens in Scribus 1.6.1**: `SKIPPED (Scribus 1.6.1 not installed in build environment)`

## 5. Round 2 Graded Checks (R1–R10)
| Check | Status | Measured Result | Mutant Killed | Assertion |
|---|---|---|---|---|
| R1 | PASS | 20/20 tools verified [MEASURED] | swap oval tool for rectangle (yes) | tests/run_tests.py (all 20 toolbar tools via real CDP mouse & keys + real mutant) |
| R2 | PASS | 50/50 exact string matches [MEASURED] | — | tests/run_tests.py (50/50 seeded middle-of-story edits via keyboard only) |
| R3 | PASS | PDF image XObject: 2063x3150, cs=/DeviceCMYK [MEASURED] | — | tests/run_tests.py (2063x3150 RGB JPEG press+fix full-res CMYK XObject) |
| R4 | PASS | proofRGB=(35, 31, 32), pressRGB=(35, 31, 32), maxDiff=0/255, rasterised=2 [MEASURED] | — | tests/run_tests.py (CMYK Y100@50% over K100 press+fix vs proof in Ghostscript) |
| R5 | PASS | ty=-H/2=True, oracle counts=11/11, 8/8, 4/4 (Scribus not installed locally) [MEASURED] | — | tests/run_tests.py (vertical-centre ty=-H/2 & oracle frame check; Scribus not installed) |
| R6 | PASS | style=35/112/18/9/justify-left/kwn=2, range=80/125 [MEASURED] | — | tests/run_tests.py (IDML round-trip Tracking/HScale/Indent/SpaceAfter/Just/KeepWithNext) |
| R7 | PASS | PDF Tm angles=[-45.0], u196_rt=45deg, u249_rt=-25.9999936036744deg [MEASURED] | — | tests/run_tests.py (interview.idml rotated text frames PDF Tm angle & round-trip) |
| R8 | PASS | PDF XObject: 600x400, bpc=1 [MEASURED] | — | tests/run_tests.py (CCITT Group 4 TIFF placed -> 1-bit full-size PDF XObject) |
| R9 | PASS | literal_verdicts=0 [MEASURED] | — | tests/run_tests.py (source audit for literal test verdicts -> 0) |
| R10 | PASS | margin=36.0pt, snapON_x=36.00pt, snapOFF_x=40.56pt [MEASURED] | — | tests/run_tests.py (Snap ON lands on 36pt margin; Snap OFF stays off margin) |

## 6. Round 1 Graded Checks (G1–G19 + SCOPE, T4, T5, T10)
| Check | Status | Measured Result | Mutant Killed | Assertion |
|---|---|---|---|---|
| G1 | PASS | 7/7 pages, 43/43 frames [MEASURED] | ignore page ItemTransform (yes) | tests/run_tests.py (IDML In pages/frames assertion) |
| G2 | PASS | 20/20 stories exact [MEASURED] | skip XMLElement text (yes) | tests/run_tests.py (IDML In exact story text assertion) |
| G3 | SKIPPED | Held-out IDML set is private to grader [PRIOR: grader] | — | Private held-out IDML set (graded externally) |
| G4 | PASS | 7/7 pages, 43/43 frames, 20/20 stories [MEASURED] | drop group transform on save (yes) | tests/run_tests.py (IDML round-trip via tools/idml_oracle.py + real mutant) |
| G5 | SKIPPED | Scribus 1.6.1 not installed in build environment [MEASURED] | — | Scribus 1.6.1 import check (external tool not installed) |
| G6 | PASS | pypdf press audit: 0 failures, OutputIntent=['CGATS TR 001'] (check_pdf.py SKIPPED: pikepdf not installed) [MEASURED] | leave RGB swatch / 50% opacity (yes) | tests/run_tests.py (independent pypdf press audit; check_pdf.py skipped without pikepdf) |
| G7 | PASS | 4/4 cases passed [MEASURED] | — | tests/run_tests.py (Press RGB & 50% opacity fail/fix 4/4 cases) |
| G8 | PASS | Trim=6.6250x10.2500 in, Bleed=6.8750x10.5000 in [MEASURED] | — | tests/run_tests.py (TrimBox & BleedBox within 0.005 in) |
| G9 | PASS | Found 0.1200 0.3400 0.5600 0.0700 k in content stream [MEASURED] | — | tests/run_tests.py (CMYK 12/34/56/7 operator in content stream) |
| G10 | PASS | Extracted: 'AVATAR typography kerning test on page one.' [MEASURED] | — | tests/run_tests.py (Poppler pdftotext extraction) |
| G11 | PASS | Rendered 495x756 via Ghostscript; rect, text, and 1-bit TIFF frames all inked [MEASURED] | — | tests/run_tests.py (Ghostscript png16m raster ink check) |
| G12 | PASS | 1-bit TIFF bpc=1: True; JPEG exact bytes in PDF: True [MEASURED] | — | tests/run_tests.py (1-bit TIFF bpc=1 & verbatim JPEG bytes in PDF) |
| G13 | PASS | 200/200 exact [MEASURED] | lose 1 char at frame break (yes) | tests/run_tests.py (200 seeded random text conservation cases) |
| G14 | PASS | identicalJSON=True, crashRecovered=True, assets=1 [MEASURED] | — | tests/run_tests.py (Native .tord identical JSON & IndexedDB crash recovery) |
| G15 | PASS | 600px/1in -> [600, 600], 300px/1in -> [300, 300] [MEASURED] | — | tests/run_tests.py (Effective PPI arithmetic within 1 ppi) |
| G16 | PASS | median page turn=3.7ms, median typing=11.8ms (2 cores, no GPU) [MEASURED] | — | tests/run_tests.py (24-page comic turn & 2k-word typing benchmark) |
| G17 | PASS | console_errors=0, exceptions=0, network_requests=0 [MEASURED] | — | tests/run_tests.py (Chromium CDP console errors & network requests) |
| G18 | PASS | frames=3, pdftotext='HELLO TOR' [MEASURED] | — | tests/run_tests.py (CDP mouse/keyboard Real Hands UI flow) |
| G19 | PASS | Poppler verified 4/4 printer spreads in exact order [MEASURED] | — | tests/run_tests.py (Poppler 8-page booklet spread order 8|1, 2|7, 6|3, 4|5) |
| SCOPE | PASS | tools=20, panels=12, presets=9, balloons=6, shortcuts=97, fonts=9, sample=8pp/0err, v=1.0.0 [MEASURED] | — | tests/run_tests.py |
| T4 | PASS | DP=31904.0, BruteForce=31904.0, Greedy=78344.8 [MEASURED] | greedy single-line instead (yes) | tests/run_tests.py |
| T5 | PASS | Delta X = 0.00000 in (pdfplumber vs lines()) [MEASURED] | shift kerning in PDF (yes) | tests/run_tests.py |
| T10 | PASS | 15/15 rejected cleanly; open doc unchanged=True [MEASURED] | — | tests/run_tests.py |
