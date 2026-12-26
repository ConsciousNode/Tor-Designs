#!/usr/bin/env python3
"""
Build script for Tor Designs: assembles modular src/*.js, src/styles.css,
the 9 SIL OFL fonts from fonts/, and US English Liang hyphenation patterns
from data/hyphen-en-us.js into a single standalone offline tor-designs.html,
with explicit source comments and SHA-256 hashes for every inlined lift.
"""
import base64
import hashlib
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ATTACHED = ROOT.parent / 'tor_zip'
SRC = ROOT / 'src'
OUT_HTML = ROOT / 'tor-designs.html'

FONT_FILES = [
    ('ComicNeue-Regular.ttf', 'SIL OFL 1.1 — Comic Neue'),
    ('ComicNeue-Italic.ttf', 'SIL OFL 1.1 — Comic Neue'),
    ('ComicNeue-Bold.ttf', 'SIL OFL 1.1 — Comic Neue'),
    ('ComicNeue-BoldItalic.ttf', 'SIL OFL 1.1 — Comic Neue'),
    ('EBGaramond-Regular.ttf', 'SIL OFL 1.1 — EB Garamond'),
    ('EBGaramond-Italic.ttf', 'SIL OFL 1.1 — EB Garamond'),
    ('EBGaramond-Bold.ttf', 'SIL OFL 1.1 — EB Garamond'),
    ('WorkSans-Regular.ttf', 'SIL OFL 1.1 — Work Sans'),
    ('WorkSans-Bold.ttf', 'SIL OFL 1.1 — Work Sans'),
]

JS_STAGES = [
    '01_utils_zip.js',
    '02_fonts_text.js',
    '03_images_color.js',
    '04_document_model.js',
    '05_idml.js',
    '06_pdf_export.js',
    '07_canvas_renderer.js',
    '08_ui_app.js',
]


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def build():
    template = (SRC / 'template.html').read_text(encoding='utf-8')
    css = (SRC / 'styles.css').read_text(encoding='utf-8')

    # Inline hyphenation patterns (labelled lift with SHA-256)
    hyph_path = ATTACHED / 'data' / 'hyphen-en-us.js'
    hyph_bytes = hyph_path.read_bytes()
    hyph_hash = sha256_bytes(hyph_bytes)
    hyph_src = hyph_bytes.decode('utf-8')
    # Convert CommonJS module.exports = {...} into browser global assignment
    hyph_js = re.sub(r'module\.exports\s*=\s*', 'window.__TOR_HYPHEN_PATTERNS__ = ', hyph_src, count=1)

    asset_chunks = [
        f'// LIFT: data/hyphen-en-us.js | SHA-256: {hyph_hash} | Source: TeX hyph-en-us (Gerard D.C. Kuiken, permissive notice preserved)\n'
        + hyph_js + '\n',
        'window.__TOR_BUILTIN_FONTS__ = [\n'
    ]

    for fname, lic in FONT_FILES:
        fpath = ATTACHED / 'fonts' / fname
        fbytes = fpath.read_bytes()
        fhash = sha256_bytes(fbytes)
        b64 = base64.b64encode(fbytes).decode('ascii')
        asset_chunks.append(
            f'  // LIFT: fonts/{fname} | SHA-256: {fhash} | Licence: {lic}\n'
            f'  {{ fileName: {json.dumps(fname)}, sha256: {json.dumps(fhash)}, b64: {json.dumps(b64)} }},\n'
        )
    asset_chunks.append('];\n')

    js_parts = []
    for stage in JS_STAGES:
        js_parts.append((SRC / stage).read_text(encoding='utf-8'))

    html = template.replace('/*__INLINE_CSS__*/', css)
    html = html.replace('/*__INLINE_ASSETS__*/', ''.join(asset_chunks))
    html = html.replace('/*__INLINE_JS__*/', '\n'.join(js_parts))

    OUT_HTML.write_text(html, encoding='utf-8')
    out_bytes = OUT_HTML.read_bytes()
    print(f'Built {OUT_HTML} ({len(out_bytes):,} bytes, SHA-256: {sha256_bytes(out_bytes)})')


if __name__ == '__main__':
    build()
