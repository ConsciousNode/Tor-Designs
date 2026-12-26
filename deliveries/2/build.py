#!/usr/bin/env python3
"""
Build script for Tor Designs: assembles modular src/*.js, src/styles.css,
the 9 SIL OFL fonts from fonts/, and US English Liang hyphenation patterns
from data/hyphen-en-us.js into a single standalone offline tor-designs.html,
with explicit source comments and SHA-256 hashes for every inlined lift,
and auto-generates LIFTS.md from the actual computed SHA-256 hashes.
"""
import base64
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ATTACHED = ROOT.parent / 'tor_zip'
SRC = ROOT / 'src'
OUT_HTML = ROOT / 'tor-designs.html'
OUT_LIFTS = ROOT / 'LIFTS.md'

FONT_FILES = [
    ('ComicNeue-Regular.ttf', 'SIL OFL 1.1', 'Comic Neue (Craig Rozynski, Google Fonts)'),
    ('ComicNeue-Italic.ttf', 'SIL OFL 1.1', 'Comic Neue (Craig Rozynski, Google Fonts)'),
    ('ComicNeue-Bold.ttf', 'SIL OFL 1.1', 'Comic Neue (Craig Rozynski, Google Fonts)'),
    ('ComicNeue-BoldItalic.ttf', 'SIL OFL 1.1', 'Comic Neue (Craig Rozynski, Google Fonts)'),
    ('EBGaramond-Regular.ttf', 'SIL OFL 1.1', 'EB Garamond (Georg Duffner, Octavio Pardo)'),
    ('EBGaramond-Italic.ttf', 'SIL OFL 1.1', 'EB Garamond (Georg Duffner, Octavio Pardo)'),
    ('EBGaramond-Bold.ttf', 'SIL OFL 1.1', 'EB Garamond (Georg Duffner, Octavio Pardo)'),
    ('WorkSans-Regular.ttf', 'SIL OFL 1.1', 'Work Sans (Wei Huang)'),
    ('WorkSans-Bold.ttf', 'SIL OFL 1.1', 'Work Sans (Wei Huang)'),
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


def generate_lifts_md(lifts):
    lines = [
        '# LIFTS.md — Inlined Third-Party Data & Fonts',
        '',
        'Generated automatically by `build.py` from the exact bytes inlined into `tor-designs.html`.',
        'No third-party JavaScript libraries or code files are lifted; all application engines',
        '(ZIP, OpenType parser, Knuth–Plass composer, image/TIFF/CCITT G4 decoders, IDML, PDF, Canvas UI)',
        'are original MIT-licensed code written for Tor Designs.',
        '',
        '| File | Bytes | SHA-256 | Licence | Source |',
        '|---|---:|---|---|---|',
    ]
    for item in lifts:
        lines.append(
            f"| `{item['path']}` | {item['bytes']:,} | `{item['sha256']}` | {item['licence']} | {item['source']} |"
        )
    lines.append('')
    OUT_LIFTS.write_text('\n'.join(lines), encoding='utf-8')


def build():
    template = (SRC / 'template.html').read_text(encoding='utf-8')
    css = (SRC / 'styles.css').read_text(encoding='utf-8')

    lifts = []

    # Inline hyphenation patterns (labelled lift with SHA-256)
    hyph_path = ATTACHED / 'data' / 'hyphen-en-us.js'
    hyph_bytes = hyph_path.read_bytes()
    hyph_hash = sha256_bytes(hyph_bytes)
    lifts.append({
        'path': 'data/hyphen-en-us.js',
        'bytes': len(hyph_bytes),
        'sha256': hyph_hash,
        'licence': 'Permissive TeX hyph-en-us notice preserved',
        'source': 'TeX hyph-en-us (Gerard D.C. Kuiken)',
    })
    hyph_src = hyph_bytes.decode('utf-8')
    hyph_js = re.sub(r'module\.exports\s*=\s*', 'window.__TOR_HYPHEN_PATTERNS__ = ', hyph_src, count=1)

    asset_chunks = [
        f'// LIFT: data/hyphen-en-us.js | SHA-256: {hyph_hash} | Source: TeX hyph-en-us (Gerard D.C. Kuiken, permissive notice preserved)\n'
        + hyph_js + '\n',
        'window.__TOR_BUILTIN_FONTS__ = [\n'
    ]

    for fname, lic, src_desc in FONT_FILES:
        fpath = ATTACHED / 'fonts' / fname
        fbytes = fpath.read_bytes()
        fhash = sha256_bytes(fbytes)
        lifts.append({
            'path': f'fonts/{fname}',
            'bytes': len(fbytes),
            'sha256': fhash,
            'licence': lic,
            'source': src_desc,
        })
        b64 = base64.b64encode(fbytes).decode('ascii')
        asset_chunks.append(
            f'  // LIFT: fonts/{fname} | SHA-256: {fhash} | Licence: {lic} — {src_desc}\n'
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
    generate_lifts_md(lifts)
    out_bytes = OUT_HTML.read_bytes()
    print(f'Built {OUT_HTML} ({len(out_bytes):,} bytes, SHA-256: {sha256_bytes(out_bytes)})')
    print(f'Generated {OUT_LIFTS} ({len(lifts)} verified lifts)')


if __name__ == '__main__':
    build()
