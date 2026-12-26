# `.tord` Native File Format Specification (Schema Version 1)

A `.tord` file is a standard ZIP archive containing a human-readable, deterministic JSON document (`document.json`) alongside the **exact, unmodified original bytes** of every placed picture and user-loaded font. Nothing is proprietary or obfuscated; any standard ZIP tool and JSON parser can extract and read all text, layout geometry, swatches, and media without Tor Designs.

## Archive Structure

```
my-comic.tord (ZIP)
├── document.json                  # Canonical UTF-8 JSON (keys sorted alphabetically)
├── assets/
│   ├── img1002_cover.jpg          # Original untouched bytes of placed picture
│   └── img1005_page2_ink.tif      # Original untouched bytes of 1-bit TIFF
└── fonts/
    └── CustomLettering.ttf        # Original untouched bytes of user-loaded font
```

## Coordinate System & Units

- All spatial measurements in `document.json` are in **PostScript points** (`72 pt = 1 inch`).
- Origin `(0, 0)` for every frame is the **top-left trim corner** of its owning page, with `x` increasing right and `y` increasing downward.
- `bleed`, `slug`, `margins`, `columnGutter`, and `strokeWeight` are in points.
- Swatch values:
  - `CMYK` and `Spot` (CMYK alternate): `[C, M, Y, K]` in `0–100`.
  - `RGB`: `[R, G, B]` in `0–255`.
  - `Gray`: `[K]` in `0–100`.

## Complete Example (`document.json`)

```json
{
  "activeLayerId": "layer-lettering",
  "appVersion": "1.0.0",
  "assets": {
    "img1002": {
      "archivePath": "assets/img1002_cover.jpg",
      "colour": "cmyk",
      "fileName": "cover.jpg",
      "format": "jpeg",
      "pixelsH": 3150,
      "pixelsW": 2063
    }
  },
  "bleed": 9,
  "columns": 1,
  "embeddedFonts": {},
  "facingPages": true,
  "frames": [
    {
      "fill": "[Paper]",
      "h": 738,
      "id": "u1001",
      "imageAssetId": "img1002",
      "imageFit": { "offsetX": 0, "offsetY": 0, "scaleX": 0.2312, "scaleY": 0.2343 },
      "kind": "Rectangle",
      "layerId": "layer-art",
      "opacity": 1,
      "pageId": "p1",
      "stroke": "[Black]",
      "strokeWeight": 1.5,
      "subKind": "picture",
      "w": 477,
      "x": 0,
      "y": 0
    },
    {
      "balloon": {
        "shape": "speech-oval",
        "tails": [{ "baseWidth": 14, "ctrlX": 60, "ctrlY": 80, "tipX": 42, "tipY": 98 }]
      },
      "fill": "[Paper]",
      "h": 68,
      "id": "u1003",
      "kind": "TextFrame",
      "layerId": "layer-lettering",
      "opacity": 1,
      "pageId": "p1",
      "storyId": "st1004",
      "stroke": "[Black]",
      "strokeWeight": 1.5,
      "subKind": "balloon",
      "w": 165,
      "x": 72,
      "y": 72
    }
  ],
  "layers": [
    { "color": "#2ecc71", "id": "layer-art", "locked": false, "name": "Artwork", "printable": true, "visible": true },
    { "color": "#3498db", "id": "layer-lettering", "locked": false, "name": "Lettering", "printable": true, "visible": true }
  ],
  "margins": { "bottom": 18, "inside": 18, "outside": 18, "top": 18 },
  "pages": [
    { "h": 738, "id": "p1", "name": "1", "overriddenParentItems": [], "parentId": "parent-A", "w": 477 }
  ],
  "schemaVersion": 1,
  "stories": {
    "st1004": {
      "id": "st1004",
      "style": { "align": "center", "composer": "paragraph", "family": "Comic Neue", "fill": "[Black]", "leading": 11.5, "size": 10, "style": "Bold" },
      "styleName": "Comic Dialogue",
      "text": "SIGNAL RECEIVED!"
    }
  },
  "swatches": [
    { "locked": true, "name": "[None]", "space": "None", "values": [] },
    { "locked": true, "name": "[Paper]", "space": "CMYK", "values": [0, 0, 0, 0] },
    { "locked": true, "name": "[Black]", "space": "CMYK", "values": [0, 0, 0, 100] }
  ],
  "title": "Signal in the Pines",
  "unit": "in"
}
```
