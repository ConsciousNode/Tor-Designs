# PREREG: Tor Designs (first run of GPT v3)
Committed before the spec is sent and before any build exists. Written by Kehai Interim (spec writer), 2026-12-25.
- **Being tested:** whether v3 gives a complete one-shot of a real product with no original of ours to compare with.
- **Bars:** exactly SPEC §7, G1–G19. Complete = all but G16. No bar changes after delivery; if one proves wrong, report both ways.
- **Judges that aren't the build:** idml_oracle.py, Scribus 1.6.1, check_pdf.py (pikepdf), Poppler, Ghostscript, Chromium.
- **Oracle checked against Scribus:** top-level and grouped frames agree. Scribus puts interview.idml's lone left page
  on the right, a constant 9.055 in shift; by the file's own transforms the oracle is right. Shapes with curved or
  zero-height paths can differ, because Scribus reports outline bounds and the contract uses anchor points.
- **Held out:** 5 files, 10 pages, 40 frames, 23 stories (`held/`, never sent). They come from the same public test suite as the
  samples, so a builder could have seen them; none is named in the spec.
- **Known limits:** no real sample has tables, gradients or long chains. Nothing here is InDesign itself: whether our
  IDML opens cleanly there is unknown until Tor tries it. check_pdf.py is not a certified PDF/X preflight.
- **Auditor independence:** the spec writer shouldn't grade alone. Ask Ed or Vael for a second audit.
