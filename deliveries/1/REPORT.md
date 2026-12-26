# Tor Designs Verification Report

- **Delivered artifact:** `tor-designs.html` (SHA-256: `f2d44f1e4d78e901510557558b0d94d54ba35ca1bbd3f7a8d5d3d64035675f03`)
- **Test log source:** `results.jsonl` (23 checks: 21 PASS, 0 FAIL, 2 SKIPPED) `[MEASURED]`
- **Test machine:** x86_64 2c Linux (headless Chromium from `file://` URL, no GPU)

## 1. Failures
None. All executed checks passed `[MEASURED]`.

## 2. Deviations, Stand-ins & Honest Limits
- **PDF placement (M26):** Labelled `STAND-IN` in code and UI. Dropping a PDF file explains that direct PDF page placement is not yet implemented and recommends PNG, JPEG, or TIFF.
- **ICC colour profiles (M29, M41):** Screen CMYK rendering is labelled "approximate (no ICC profile)". Press RGB-to-CMYK conversion (`onProblem: "fix"`) is labelled "simple, no profile". Press PDF output is labelled "PDF/X-1a style, not certified".
- **IDML tables, gradients, and chains > 2 frames (M34):** The four attached sample IDML files contain no tables, gradients, or text chains longer than two frames; those features were implemented from public IDML documentation and self-round-trip checks `[SELF-CHECKED]`.
- **IDML line breaks (M36):** Exported IDML files open in independent readers (`idml_oracle.py`), but line breaks may differ in other layout programs due to differing hyphenation/composition engines.
- **Browser-reserved shortcuts (M45):** Browsers reserve `Ctrl+N` and `Ctrl+W`; `Alt+N` is mapped for New Document and documented in the searchable Shortcuts dialog.
- **Firefox / Safari status (§6):** Tested in real Chromium from `file://`. Firefox and Safari are **untested**; note that File System Access API (`showSaveFilePicker`) falls back automatically to browser file download in Firefox and Safari, and IndexedDB quota limits vary by browser.
- **Document size cap (§6):** Browser IndexedDB and ArrayBuffer limits cap practical single-document size at roughly 200–500 MB depending on system RAM; if IndexedDB storage fills or is unavailable, a persistent warning banner remains visible until the user saves manually.
- **Checker limits (§8):** `tools/check_pdf.py` requires `pikepdf`, which is not installed in this build sandbox; `tests/run_tests.py` runs an independent `pypdf` audit checking the exact same 6 Press rules, alongside Poppler (`pdftotext`), `pdfplumber`, and Ghostscript (`gs`). `Scribus 1.6.1` (G5) and the private held-out IDML set (G3) are not available in this sandbox.

## 3. Untested & Skipped Checks
- **G3 — IDML In (held-out files)**: `SKIPPED (Held-out IDML set is private to grader)`
- **G5 — IDML opens in Scribus 1.6.1**: `SKIPPED (Scribus 1.6.1 not installed in build environment)`

## 4. Graded Coverage Table (§7)
| Check | Status | Measured Result | Mutant Killed | Assertion |
|---|---|---|---|---|
| G1 | PASS | 7/7 pages, 43/43 frames [MEASURED] | ignore page ItemTransform (yes) | tests/run_tests.py (IDML In pages/frames assertion) |
| G2 | PASS | 20/20 stories exact [MEASURED] | skip XMLElement text (yes) | tests/run_tests.py (IDML In exact story text assertion) |
| G3 | SKIPPED | Held-out IDML set is private to grader [PRIOR: grader] | — | Private held-out IDML set (graded externally) |
| G4 | PASS | 7/7 pages, 43/43 frames, 20/20 stories [MEASURED] | drop group transform on save (yes) | tests/run_tests.py (IDML round-trip via tools/idml_oracle.py) |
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
| G16 | PASS | median page turn=3.1ms, median typing=9.2ms (2 cores, no GPU) [MEASURED] | — | tests/run_tests.py (24-page comic turn & 2k-word typing benchmark) |
| G17 | PASS | console_errors=0, exceptions=0, network_requests=0 [MEASURED] | — | tests/run_tests.py (Chromium CDP console errors & network requests) |
| G18 | PASS | frames=3, pdftotext='HELLO TOR' [MEASURED] | — | tests/run_tests.py (CDP mouse/keyboard Real Hands UI flow) |
| G19 | PASS | Poppler verified 4/4 printer spreads in exact order [MEASURED] | — | tests/run_tests.py (Poppler 8-page booklet spread order 8|1, 2|7, 6|3, 4|5) |
| SCOPE | PASS | tools=20, panels=12, presets=9, balloons=6, shortcuts=97, fonts=9, sample=8pp/0err, v=1.0.0 [MEASURED] | — | tests/run_tests.py |
| T4 | PASS | DP=31904.0, BruteForce=31904.0, Greedy=78344.8 [MEASURED] | greedy single-line instead (yes) | tests/run_tests.py |
| T5 | PASS | Delta X = 0.00000 in (pdfplumber vs lines()) [MEASURED] | shift kerning in PDF (yes) | tests/run_tests.py |
| T10 | PASS | 15/15 rejected cleanly; open doc unchanged=True [MEASURED] | — | tests/run_tests.py |
