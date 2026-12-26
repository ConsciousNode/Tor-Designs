// ============================================================================
// STAGE 3: IMAGE DECODERS (PNG, JPEG, TIFF incl. GROUP 4, PSD, SVG) & COLOUR
// ============================================================================
'use strict';

// ----------------------------------------------------------------------------
// Colour Engine (CMYK, RGB, Gray, Spot, Tints)
// ----------------------------------------------------------------------------
const ColorEngine = {
  defaultSwatches() {
    return [
      { name: '[None]', space: 'None', values: [], locked: true },
      { name: '[Paper]', space: 'CMYK', values: [0, 0, 0, 0], locked: true },
      { name: '[Black]', space: 'CMYK', values: [0, 0, 0, 100], locked: true },
      { name: '[Registration]', space: 'CMYK', values: [100, 100, 100, 100], locked: true },
      { name: 'Forest Green', space: 'CMYK', values: [82, 32, 74, 48] },
      { name: 'Accent Pink', space: 'CMYK', values: [5, 82, 18, 0] },
      { name: 'Comic Cyan', space: 'CMYK', values: [85, 10, 0, 0] },
      { name: 'Comic Yellow', space: 'CMYK', values: [0, 8, 92, 0] },
      { name: 'Warm Caption', space: 'CMYK', values: [0, 6, 28, 0] },
      { name: 'Panel Slate', space: 'CMYK', values: [20, 15, 10, 5] },
      { name: 'Spot Gold', space: 'Spot', values: [10, 28, 85, 5] }
    ];
  },

  /** Approximate CMYK -> sRGB (no ICC profile; labelled "approximate" in UI). */
  cmykToRgb(c, m, y, k) {
    const cf = clamp(c, 0, 100) / 100;
    const mf = clamp(m, 0, 100) / 100;
    const yf = clamp(y, 0, 100) / 100;
    const kf = clamp(k, 0, 100) / 100;
    const r = Math.round(255 * (1 - cf) * (1 - kf));
    const g = Math.round(255 * (1 - mf) * (1 - kf));
    const b = Math.round(255 * (1 - yf) * (1 - kf));
    return [r, g, b];
  },

  /** Simple RGB -> CMYK conversion ("simple, no profile" for Press 'fix' mode). */
  rgbToCmyk(r, g, b) {
    const rf = clamp(r, 0, 255) / 255;
    const gf = clamp(g, 0, 255) / 255;
    const bf = clamp(b, 0, 255) / 255;
    const k = 1 - Math.max(rf, gf, bf);
    if (k >= 0.9999) return [0, 0, 0, 100];
    const c = (1 - rf - k) / (1 - k);
    const m = (1 - gf - k) / (1 - k);
    const y = (1 - bf - k) / (1 - k);
    return [
      Math.round(c * 1000) / 10,
      Math.round(m * 1000) / 10,
      Math.round(y * 1000) / 10,
      Math.round(k * 1000) / 10
    ];
  },

  swatchToCss(swatch, tint = 100) {
    if (!swatch || swatch.space === 'None' || swatch.name === '[None]') return 'transparent';
    const t = clamp(tint == null ? 100 : tint, 0, 100) / 100;
    if (swatch.space === 'CMYK' || swatch.space === 'Spot') {
      const [c, m, y, k] = swatch.values || [0, 0, 0, 100];
      const [r, g, b] = ColorEngine.cmykToRgb(c * t, m * t, y * t, k * t);
      return `rgb(${r},${g},${b})`;
    }
    if (swatch.space === 'RGB') {
      const [r, g, b] = swatch.values || [0, 0, 0];
      const tr = Math.round(255 - (255 - r) * t);
      const tg = Math.round(255 - (255 - g) * t);
      const tb = Math.round(255 - (255 - b) * t);
      return `rgb(${tr},${tg},${tb})`;
    }
    if (swatch.space === 'Gray') {
      const gVal = clamp((swatch.values && swatch.values[0]) || 0, 0, 100) * t;
      const v = Math.round(255 * (1 - gVal / 100));
      return `rgb(${v},${v},${v})`;
    }
    return '#000000';
  }
};

// ----------------------------------------------------------------------------
// Pure-JS ITU-T T.6 (CCITT Group 4) 1-bit Fax Decoder (B6 / R8)
// ----------------------------------------------------------------------------
const CCITTG4 = (() => {
  const WHITE_TERM = [
    ['00110101', 0], ['000111', 1], ['0111', 2], ['1000', 3], ['1011', 4], ['1100', 5], ['1110', 6], ['1111', 7],
    ['10011', 8], ['10100', 9], ['00111', 10], ['01000', 11], ['001000', 12], ['000011', 13], ['110100', 14], ['110101', 15],
    ['101010', 16], ['101011', 17], ['0100111', 18], ['0001100', 19], ['0001000', 20], ['0010111', 21], ['0000011', 22], ['0000100', 23],
    ['0101000', 24], ['0101011', 25], ['0010011', 26], ['0100100', 27], ['0011000', 28], ['00000010', 29], ['00000011', 30], ['00011010', 31],
    ['00011011', 32], ['00010010', 33], ['00010011', 34], ['00010100', 35], ['00010101', 36], ['00010110', 37], ['00010111', 38], ['00101000', 39],
    ['00101001', 40], ['00101010', 41], ['00101011', 42], ['00101100', 43], ['00101101', 44], ['00000100', 45], ['00000101', 46], ['00001010', 47],
    ['00001011', 48], ['01010010', 49], ['01010011', 50], ['01010100', 51], ['01010101', 52], ['00100100', 53], ['00100101', 54], ['01011000', 55],
    ['01011001', 56], ['01011010', 57], ['01011011', 58], ['01001010', 59], ['01001011', 60], ['00110010', 61], ['00110011', 62], ['00110100', 63]
  ];
  const WHITE_MAKEUP = [
    ['11011', 64], ['10010', 128], ['010111', 192], ['0110111', 256], ['00110110', 320], ['00110111', 384],
    ['01100100', 448], ['01100101', 512], ['01101000', 576], ['01100111', 640], ['011001100', 704], ['011001101', 768],
    ['011010010', 832], ['011010011', 896], ['011010100', 960], ['011010101', 1024], ['011010110', 1088], ['011010111', 1152],
    ['011011000', 1216], ['011011001', 1280], ['011011010', 1344], ['011011011', 1408], ['010011000', 1472], ['010011001', 1536],
    ['010011010', 1600], ['011000', 1664], ['010011011', 1728]
  ];
  const BLACK_TERM = [
    ['0000110111', 0], ['010', 1], ['11', 2], ['10', 3], ['011', 4], ['0011', 5], ['0010', 6], ['00011', 7],
    ['000101', 8], ['000100', 9], ['0000100', 10], ['0000101', 11], ['0000111', 12], ['00000100', 13], ['00000111', 14], ['000011000', 15],
    ['0000010111', 16], ['0000011000', 17], ['0000001000', 18], ['00001100111', 19], ['00001101000', 20], ['00001101100', 21], ['00000110111', 22], ['00000101000', 23],
    ['00000010111', 24], ['00000011000', 25], ['000011001010', 26], ['000011001011', 27], ['000011001100', 28], ['000011001101', 29], ['000001101000', 30], ['000001101001', 31],
    ['000001101010', 32], ['000001101011', 33], ['000011010010', 34], ['000011010011', 35], ['000011010100', 36], ['000011010101', 37], ['000011010110', 38], ['000011010111', 39],
    ['000001101100', 40], ['000001101101', 41], ['000011011010', 42], ['000011011011', 43], ['000001010100', 44], ['000001010101', 45], ['000001010110', 46], ['000001010111', 47],
    ['000001100100', 48], ['000001100101', 49], ['000001010010', 50], ['000001010011', 51], ['000000100100', 52], ['000000110111', 53], ['000000111000', 54], ['000000100111', 55],
    ['000000101000', 56], ['000001011000', 57], ['000001011001', 58], ['000000101011', 59], ['000000101100', 60], ['000001011010', 61], ['000001100110', 62], ['000001100111', 63]
  ];
  const BLACK_MAKEUP = [
    ['0000001111', 64], ['000011001000', 128], ['000011001001', 192], ['000001011011', 256], ['000000110011', 320], ['000000110100', 384],
    ['000000110101', 448], ['0000001101100', 512], ['0000001101101', 576], ['0000001001010', 640], ['0000001001011', 704], ['0000001001100', 768],
    ['0000001001101', 832], ['0000001110010', 896], ['0000001110011', 960], ['0000001110100', 1024], ['0000001110101', 1088], ['0000001110110', 1152],
    ['0000001110111', 1216], ['0000001010010', 1280], ['0000001010011', 1344], ['0000001010100', 1408], ['0000001010101', 1472], ['0000001011010', 1536],
    ['0000001011011', 1600], ['0000001100100', 1664], ['0000001100101', 1728]
  ];
  const COMMON_MAKEUP = [
    ['00000001000', 1792], ['00000001100', 1856], ['00000001101', 1920], ['000000010010', 1984], ['000000010011', 2048],
    ['000000010100', 2112], ['000000010101', 2176], ['000000010110', 2240], ['000000010111', 2304], ['000000011100', 2368],
    ['000000011101', 2432], ['000000011110', 2496], ['000000011111', 2560]
  ];
  const MODES = [
    ['0001', 'P'], ['001', 'H'], ['1', 'V0'], ['011', 'VR1'], ['000011', 'VR2'], ['0000011', 'VR3'],
    ['010', 'VL1'], ['000010', 'VL2'], ['0000010', 'VL3'], ['000000000001', 'EOL']
  ];

  function buildTree(entries) {
    const root = {};
    for (const [bits, val] of entries) {
      let node = root;
      for (let i = 0; i < bits.length; i++) {
        const b = bits[i];
        if (!node[b]) node[b] = {};
        node = node[b];
      }
      node.v = val;
    }
    return root;
  }

  const whiteTree = buildTree([...WHITE_TERM.map(([b, v]) => [b, { v, m: false }]), ...WHITE_MAKEUP.map(([b, v]) => [b, { v, m: true }]), ...COMMON_MAKEUP.map(([b, v]) => [b, { v, m: true }])]);
  const blackTree = buildTree([...BLACK_TERM.map(([b, v]) => [b, { v, m: false }]), ...BLACK_MAKEUP.map(([b, v]) => [b, { v, m: true }]), ...COMMON_MAKEUP.map(([b, v]) => [b, { v, m: true }])]);
  const modeTree = buildTree(MODES);

  function decode(src, width, height, fillOrder = 1) {
    const rowBytes = Math.ceil(width / 8);
    const out = new Uint8Array(rowBytes * height);
    let bitPos = 0;
    const totalBits = src.length * 8;
    const readBit = () => {
      if (bitPos >= totalBits) return -1;
      const byte = src[bitPos >> 3];
      const shift = fillOrder === 2 ? (bitPos & 7) : (7 - (bitPos & 7));
      bitPos++;
      return (byte >> shift) & 1;
    };
    const readTree = (tree) => {
      let node = tree;
      while (node && node.v === undefined) {
        const b = readBit();
        if (b < 0) return null;
        node = node[b];
      }
      return node ? node.v : null;
    };
    const readRun = (isBlack) => {
      const tree = isBlack ? blackTree : whiteTree;
      let total = 0;
      while (true) {
        const res = readTree(tree);
        if (!res) return total;
        total += res.v;
        if (!res.m) return total;
      }
    };

    // Reference line starts all white (0 = white, 1 = black in T.6)
    let refLine = new Uint8Array(width);
    const curLine = new Uint8Array(width);

    const findB1B2 = (ref, a0, color) => {
      let i = a0 < 0 ? 0 : a0;
      if (a0 >= 0) {
        // Move past current color run if starting on opposite color? Spec: first changing element strictly right of a0 with opposite color to a0
        const startColor = ref[i];
        if (startColor === (color ^ 1)) {
          while (i < width && ref[i] === startColor) i++;
        }
        while (i < width && ref[i] !== (color ^ 1)) i++;
      } else {
        while (i < width && ref[i] !== (color ^ 1)) i++;
      }
      const b1 = i;
      let j = b1;
      while (j < width && ref[j] === (color ^ 1)) j++;
      return [b1, j];
    };

    for (let y = 0; y < height; y++) {
      curLine.fill(0);
      let a0 = -1;
      let color = 0; // 0 = white, 1 = black

      while (a0 < width) {
        const mode = readTree(modeTree);
        if (!mode || mode === 'EOL') break;
        const [b1, b2] = findB1B2(refLine, a0, color);
        if (mode === 'P') {
          const from = a0 < 0 ? 0 : a0;
          if (color === 1) curLine.fill(1, from, Math.min(b2, width));
          a0 = b2;
        } else if (mode === 'H') {
          const r1 = readRun(color === 1);
          const r2 = readRun(color === 0);
          const from = a0 < 0 ? 0 : a0;
          const mid = Math.min(width, from + r1);
          const end = Math.min(width, mid + r2);
          if (color === 1) curLine.fill(1, from, mid);
          else curLine.fill(1, mid, end);
          a0 = end;
        } else {
          const delta = { V0: 0, VR1: 1, VR2: 2, VR3: 3, VL1: -1, VL2: -2, VL3: -3 }[mode] || 0;
          const a1 = clamp(b1 + delta, 0, width);
          const from = a0 < 0 ? 0 : a0;
          if (color === 1) curLine.fill(1, from, a1);
          a0 = a1;
          color ^= 1;
        }
      }

      // Pack curLine (0=white, 1=black) into WhiteIsZero TIFF strip format (bit 0=white, bit 1=black)
      const rOff = y * rowBytes;
      for (let x = 0; x < width; x++) {
        if (curLine[x]) out[rOff + (x >> 3)] |= (1 << (7 - (x & 7)));
      }
      refLine.set(curLine);
    }
    return out;
  }

  return { decode };
})();

// ----------------------------------------------------------------------------
// Pure-JS Image Parsers & Decoders
// ----------------------------------------------------------------------------
const ImageEngine = {
  async decode(arrayBuffer, fileName = 'image') {
    if (!arrayBuffer || arrayBuffer.byteLength < 8) {
      throw new Error(`${fileName}: file is empty or too small to be a valid image.`);
    }
    const bytes = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);
    const lower = String(fileName || '').toLowerCase();

    // 1. PDF check (M26: labelled STAND-IN)
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      throw new Error(`${fileName}: Placing PDF pages is currently a STAND-IN (not supported for direct vector placement). Export the PDF page as PNG, JPEG, or TIFF to place it.`);
    }
    // 2. PNG
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
      return await ImageEngine._decodePNG(bytes, dv, fileName);
    }
    // 3. JPEG
    if (bytes[0] === 0xFF && bytes[1] === 0xD8) {
      return await ImageEngine._decodeJPEG(bytes, dv, fileName);
    }
    // 4. TIFF (II*\0 or MM\0*)
    if ((bytes[0] === 0x49 && bytes[1] === 0x49 && dv.getUint16(2, true) === 42) ||
        (bytes[0] === 0x4D && bytes[1] === 0x4D && dv.getUint16(2, false) === 42)) {
      return await ImageEngine._decodeTIFF(bytes, dv, fileName);
    }
    // 5. PSD (8BPS)
    if (bytes[0] === 0x38 && bytes[1] === 0x42 && bytes[2] === 0x50 && bytes[3] === 0x53) {
      return await ImageEngine._decodePSD(bytes, dv, fileName);
    }
    // 6. SVG
    const headStr = textDecoder.decode(bytes.subarray(0, Math.min(512, bytes.length))).trim();
    if (headStr.startsWith('<svg') || (headStr.startsWith('<?xml') && headStr.includes('<svg')) || lower.endsWith('.svg')) {
      return await ImageEngine._decodeSVG(bytes, fileName);
    }
    throw new Error(`${fileName}: unrecognized or unsupported image format.`);
  },

  /**
   * B1 / R3: Decode ORIGINAL full-resolution RGBA pixels from img.bytes on demand
   * (never downsampled to the 1024px screen proxy!).
   */
  async getFullResolutionRGBA(img) {
    if (img.fullRgba && img.fullRgba.length === img.pixelsW * img.pixelsH * 4) {
      return { rgba: img.fullRgba, w: img.pixelsW, h: img.pixelsH };
    }
    const mime = img.format === 'jpeg' ? 'image/jpeg' : (img.format === 'png' ? 'image/png' : (img.format === 'svg' ? 'image/svg+xml' : null));
    if (mime && img.bytes) {
      const blob = new Blob([img.bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      try {
        const im = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error(`Failed to decode full-resolution ${img.fileName}`));
          el.src = url;
        });
        const w = img.pixelsW || im.naturalWidth;
        const h = img.pixelsH || im.naturalHeight;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(im, 0, 0, w, h);
        return { rgba: c.getContext('2d').getImageData(0, 0, w, h).data, w, h };
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (img.proxy) {
      const w = img.proxy.width, h = img.proxy.height;
      return { rgba: img.proxy.getContext('2d').getImageData(0, 0, w, h).data, w, h };
    }
    throw new Error(`No pixel source available for ${img.fileName}`);
  },

  async _decodePNG(bytes, dv, fileName) {
    if (bytes.length < 33) throw new Error(`${fileName}: truncated PNG header.`);
    let pos = 8;
    let w = 0, h = 0, bitDepth = 8, colorType = 2;
    let sawIHDR = false, sawIEND = false;
    while (pos + 12 <= bytes.length) {
      const len = dv.getUint32(pos, false);
      const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
      if (pos + 12 + len > bytes.length) throw new Error(`${fileName}: truncated PNG chunk "${type}".`);
      if (type === 'IHDR') {
        w = dv.getUint32(pos + 8, false);
        h = dv.getUint32(pos + 12, false);
        bitDepth = bytes[pos + 16];
        colorType = bytes[pos + 17];
        sawIHDR = true;
      } else if (type === 'IEND') {
        sawIEND = true;
        break;
      }
      pos += 12 + len;
    }
    if (!sawIHDR || !sawIEND || w <= 0 || h <= 0) {
      throw new Error(`${fileName}: incomplete or truncated PNG (missing IHDR or IEND).`);
    }
    const colour = (colorType === 0 && bitDepth === 1) ? '1bit' : ((colorType === 0 || colorType === 4) ? 'gray' : 'rgb');
    const hasAlpha = (colorType === 4 || colorType === 6);
    const { proxy, fullRgba } = await ImageEngine._browserDecodeToProxy(bytes, 'image/png', w, h, fileName, w * h <= 2000 * 2000);
    return { format: 'png', fileName, pixelsW: w, pixelsH: h, colour, hasAlpha, bytes, proxy, fullRgba };
  },

  async _decodeJPEG(bytes, dv, fileName) {
    let pos = 2;
    let w = 0, h = 0, comps = 0;
    let adobeTransform = -1;
    let sawEOI = false;
    while (pos < bytes.length - 1) {
      if (bytes[pos] !== 0xFF) { pos++; continue; }
      while (pos < bytes.length && bytes[pos] === 0xFF) pos++;
      if (pos >= bytes.length) break;
      const marker = bytes[pos++];
      if (marker === 0xD9) { sawEOI = true; break; }
      if (marker === 0x00 || (marker >= 0xD0 && marker <= 0xD8)) continue;
      if (pos + 2 > bytes.length) throw new Error(`${fileName}: truncated JPEG marker 0xFF${marker.toString(16)}.`);
      const len = dv.getUint16(pos, false);
      if (len < 2 || pos + len > bytes.length) throw new Error(`${fileName}: truncated JPEG segment 0xFF${marker.toString(16)}.`);
      if ((marker >= 0xC0 && marker <= 0xC3) || (marker >= 0xC5 && marker <= 0xC7) ||
          (marker >= 0xC9 && marker <= 0xCB) || (marker >= 0xCD && marker <= 0xCF)) {
        h = dv.getUint16(pos + 3, false);
        w = dv.getUint16(pos + 5, false);
        comps = bytes[pos + 7];
      } else if (marker === 0xEE && len >= 14) {
        const sig = String.fromCharCode(bytes[pos + 2], bytes[pos + 3], bytes[pos + 4], bytes[pos + 5], bytes[pos + 6]);
        if (sig === 'Adobe') adobeTransform = bytes[pos + 13];
      } else if (marker === 0xDA) {
        for (let k = bytes.length - 2; k >= pos; k--) {
          if (bytes[k] === 0xFF && bytes[k + 1] === 0xD9) { sawEOI = true; break; }
        }
        break;
      }
      pos += len;
    }
    if (w <= 0 || h <= 0 || !sawEOI) {
      throw new Error(`${fileName}: truncated or invalid JPEG (missing SOF dimensions or EOI marker).`);
    }
    const colour = comps === 1 ? 'gray' : (comps === 4 ? 'cmyk' : 'rgb');
    const cmykInverted = (colour === 'cmyk' && adobeTransform >= 0);
    let proxy = null;
    try {
      const res = await ImageEngine._browserDecodeToProxy(bytes, 'image/jpeg', w, h, fileName, false);
      proxy = res.proxy;
    } catch (_) {
      proxy = ImageEngine._makeFallbackProxy(w, h, `${fileName} (${colour.toUpperCase()})`);
    }
    return { format: 'jpeg', fileName, pixelsW: w, pixelsH: h, colour, cmykInverted, hasAlpha: false, bytes, proxy };
  },

  async _decodeTIFF(bytes, dv, fileName) {
    const le = (bytes[0] === 0x49);
    const u16 = (o) => dv.getUint16(o, le);
    const u32 = (o) => dv.getUint32(o, le);
    const ifdOff = u32(4);
    if (ifdOff === 0 || ifdOff + 2 > bytes.length) throw new Error(`${fileName}: truncated TIFF IFD offset.`);
    const numEntries = u16(ifdOff);
    if (ifdOff + 2 + numEntries * 12 > bytes.length) throw new Error(`${fileName}: truncated TIFF IFD directory.`);
    const tags = {};
    const typeSize = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8 };
    for (let i = 0; i < numEntries; i++) {
      const eOff = ifdOff + 2 + i * 12;
      const tag = u16(eOff);
      const type = u16(eOff + 2);
      const count = u32(eOff + 4);
      const tsz = typeSize[type] || 1;
      const totalBytes = count * tsz;
      const valOff = totalBytes <= 4 ? (eOff + 8) : u32(eOff + 8);
      if (valOff + totalBytes > bytes.length) throw new Error(`${fileName}: truncated TIFF tag ${tag}.`);
      const vals = [];
      for (let k = 0; k < count; k++) {
        if (type === 1) vals.push(bytes[valOff + k]);
        else if (type === 3) vals.push(u16(valOff + k * 2));
        else if (type === 4) vals.push(u32(valOff + k * 4));
        else if (type === 5) vals.push(u32(valOff + k * 8) / (u32(valOff + k * 8 + 4) || 1));
      }
      tags[tag] = vals;
    }

    const w = tags[256] ? tags[256][0] : 0;
    const h = tags[257] ? tags[257][0] : 0;
    if (w <= 0 || h <= 0) throw new Error(`${fileName}: TIFF missing ImageWidth or ImageLength.`);
    const bps = tags[258] || [1];
    const compression = tags[259] ? tags[259][0] : 1;
    const photo = tags[262] ? tags[262][0] : 0;
    const fillOrder = tags[266] ? tags[266][0] : 1;
    const stripOffsets = tags[273] || [];
    const spp = tags[277] ? tags[277][0] : bps.length;
    const rowsPerStrip = tags[278] ? tags[278][0] : h;
    const stripCounts = tags[279] || [];
    const predictor = tags[317] ? tags[317][0] : 1;

    if (stripOffsets.length === 0 || stripOffsets.length !== stripCounts.length) {
      throw new Error(`${fileName}: TIFF missing StripOffsets/StripByteCounts.`);
    }

    let colour = 'rgb';
    if (bps[0] === 1 && spp === 1) colour = '1bit';
    else if (photo === 0 || photo === 1) colour = 'gray';
    else if (photo === 5 || (spp === 4 && photo !== 2)) colour = 'cmyk';
    else colour = 'rgb';

    const rowBytes = colour === '1bit' ? Math.ceil(w / 8) : w * spp;
    const rawPixels = new Uint8Array(rowBytes * h);
    let dstRow = 0;

    for (let s = 0; s < stripOffsets.length; s++) {
      const off = stripOffsets[s];
      const cnt = stripCounts[s];
      if (off + cnt > bytes.length) throw new Error(`${fileName}: truncated TIFF strip ${s}.`);
      const stripData = bytes.subarray(off, off + cnt);
      const rowsInStrip = Math.min(rowsPerStrip, h - dstRow);
      const expectedLen = rowsInStrip * rowBytes;
      let dec;
      if (compression === 1) {
        dec = stripData;
      } else if (compression === 4) {
        // B6 / R8: CCITT Group 4 (ITU-T T.6)
        dec = CCITTG4.decode(stripData, w, rowsInStrip, fillOrder);
      } else if (compression === 32773) {
        dec = ImageEngine._decodePackBits(stripData, expectedLen);
      } else if (compression === 5) {
        dec = ImageEngine._decodeTIFFLZW(stripData, expectedLen);
      } else if (compression === 8 || compression === 32946) {
        dec = await zlibInflate(stripData);
      } else {
        throw new Error(`${fileName}: unsupported TIFF compression ${compression}.`);
      }
      if (dec.length < expectedLen) {
        throw new Error(`${fileName}: TIFF strip ${s} decoded shorter than expected (${dec.length} < ${expectedLen}).`);
      }
      for (let r = 0; r < rowsInStrip; r++) {
        const srcOff = r * rowBytes;
        const outOff = (dstRow + r) * rowBytes;
        rawPixels.set(dec.subarray(srcOff, srcOff + rowBytes), outOff);
        if (predictor === 2 && colour !== '1bit') {
          for (let x = spp; x < rowBytes; x++) {
            rawPixels[outOff + x] = (rawPixels[outOff + x] + rawPixels[outOff + x - spp]) & 0xFF;
          }
        }
      }
      dstRow += rowsInStrip;
    }

    // For 1-bit: PDF DeviceGray uses 0=black, 1=white. Invert WhiteIsZero (photo===0) or Group 4 (always WhiteIsZero in T.6)
    let nativePixels = rawPixels;
    if (colour === '1bit' && (photo === 0 || compression === 4)) {
      nativePixels = new Uint8Array(rawPixels.length);
      for (let i = 0; i < rawPixels.length; i++) nativePixels[i] = (~rawPixels[i]) & 0xFF;
    } else if (colour === 'gray' && photo === 0) {
      nativePixels = new Uint8Array(rawPixels.length);
      for (let i = 0; i < rawPixels.length; i++) nativePixels[i] = 255 - rawPixels[i];
    }

    const rgba = new Uint8ClampedArray(w * h * 4);
    if (colour === '1bit') {
      for (let y = 0; y < h; y++) {
        const rOff = y * rowBytes;
        for (let x = 0; x < w; x++) {
          const bit = (nativePixels[rOff + (x >> 3)] >> (7 - (x & 7))) & 1;
          const v = bit ? 255 : 0;
          const idx = (y * w + x) * 4;
          rgba[idx] = v; rgba[idx + 1] = v; rgba[idx + 2] = v; rgba[idx + 3] = 255;
        }
      }
    } else if (colour === 'gray') {
      for (let i = 0; i < w * h; i++) {
        const v = nativePixels[i * spp];
        const idx = i * 4;
        rgba[idx] = v; rgba[idx + 1] = v; rgba[idx + 2] = v; rgba[idx + 3] = 255;
      }
    } else if (colour === 'cmyk') {
      for (let i = 0; i < w * h; i++) {
        const c = nativePixels[i * spp] / 255;
        const m = nativePixels[i * spp + 1] / 255;
        const y = nativePixels[i * spp + 2] / 255;
        const k = nativePixels[i * spp + 3] / 255;
        const idx = i * 4;
        rgba[idx] = Math.round(255 * (1 - c) * (1 - k));
        rgba[idx + 1] = Math.round(255 * (1 - m) * (1 - k));
        rgba[idx + 2] = Math.round(255 * (1 - y) * (1 - k));
        rgba[idx + 3] = 255;
      }
    } else {
      for (let i = 0; i < w * h; i++) {
        const idx = i * 4;
        rgba[idx] = nativePixels[i * spp];
        rgba[idx + 1] = nativePixels[i * spp + 1];
        rgba[idx + 2] = nativePixels[i * spp + 2];
        rgba[idx + 3] = spp >= 4 ? nativePixels[i * spp + 3] : 255;
      }
    }

    const proxy = ImageEngine._rgbaToProxy(rgba, w, h);
    return { format: 'tiff', fileName, pixelsW: w, pixelsH: h, colour, hasAlpha: spp === 4 && colour === 'rgb', bytes, nativePixels, spp, proxy };
  },

  _decodePackBits(src, expectedLen) {
    const out = new Uint8Array(expectedLen);
    let i = 0, o = 0;
    while (i < src.length && o < expectedLen) {
      let n = src[i++];
      if (n > 127) n -= 256;
      if (n >= 0) {
        const cnt = n + 1;
        for (let k = 0; k < cnt && i < src.length && o < expectedLen; k++) out[o++] = src[i++];
      } else if (n !== -128) {
        const cnt = 1 - n;
        const val = i < src.length ? src[i++] : 0;
        for (let k = 0; k < cnt && o < expectedLen; k++) out[o++] = val;
      }
    }
    return out.subarray(0, o);
  },

  _decodeTIFFLZW(src, expectedLen) {
    const out = new Uint8Array(expectedLen + 4096);
    let outPos = 0, bitPos = 0;
    const totalBits = src.length * 8;
    const readCode = (bits) => {
      if (bitPos + bits > totalBits) return 257;
      let val = 0;
      for (let i = 0; i < bits; i++) {
        const bp = bitPos + i;
        val = (val << 1) | ((src[bp >> 3] >> (7 - (bp & 7))) & 1);
      }
      bitPos += bits;
      return val;
    };
    let dict = [], codeSize = 9, nextCode = 258;
    const resetDict = () => {
      dict = new Array(4096);
      for (let i = 0; i < 256; i++) dict[i] = [i];
      codeSize = 9; nextCode = 258;
    };
    resetDict();
    let prev = null;
    while (outPos < expectedLen) {
      const code = readCode(codeSize);
      if (code === 257) break;
      if (code === 256) { resetDict(); prev = null; continue; }
      let entry = (code < nextCode && dict[code]) ? dict[code] : (code === nextCode && prev ? prev.concat(prev[0]) : null);
      if (!entry) break;
      for (let k = 0; k < entry.length && outPos < expectedLen; k++) out[outPos++] = entry[k];
      if (prev && nextCode < 4096) {
        dict[nextCode++] = prev.concat(entry[0]);
        if (nextCode === 511) codeSize = 10;
        else if (nextCode === 1023) codeSize = 11;
        else if (nextCode === 2047) codeSize = 12;
      }
      prev = entry;
    }
    return out.subarray(0, outPos);
  },

  async _decodePSD(bytes, dv, fileName) {
    if (bytes.length < 34) throw new Error(`${fileName}: truncated PSD header.`);
    if (dv.getUint16(4, false) !== 1) throw new Error(`${fileName}: only PSD v1 is supported.`);
    const channels = dv.getUint16(12, false);
    const h = dv.getUint32(14, false);
    const w = dv.getUint32(18, false);
    const depth = dv.getUint16(22, false);
    const colorMode = dv.getUint16(24, false);
    if (w <= 0 || h <= 0 || depth !== 8) throw new Error(`${fileName}: PSD must be 8-bit with valid dimensions.`);
    let pos = 26;
    for (let s = 0; s < 3; s++) {
      if (pos + 4 > bytes.length) throw new Error(`${fileName}: truncated PSD section ${s}.`);
      pos += 4 + dv.getUint32(pos, false);
      if (pos > bytes.length) throw new Error(`${fileName}: truncated PSD section ${s} body.`);
    }
    if (pos + 2 > bytes.length) throw new Error(`${fileName}: truncated PSD image data.`);
    const comp = dv.getUint16(pos, false);
    pos += 2;
    const planeSize = w * h;
    const planes = [];
    if (comp === 0) {
      if (pos + channels * planeSize > bytes.length) throw new Error(`${fileName}: truncated raw PSD image data.`);
      for (let c = 0; c < channels; c++) planes.push(bytes.subarray(pos + c * planeSize, pos + (c + 1) * planeSize));
    } else if (comp === 1) {
      const countTableLen = channels * h * 2;
      if (pos + countTableLen > bytes.length) throw new Error(`${fileName}: truncated PSD RLE table.`);
      const rowCounts = new Uint16Array(channels * h);
      for (let i = 0; i < channels * h; i++) rowCounts[i] = dv.getUint16(pos + i * 2, false);
      pos += countTableLen;
      for (let c = 0; c < channels; c++) {
        const plane = new Uint8Array(planeSize);
        for (let r = 0; r < h; r++) {
          const rc = rowCounts[c * h + r];
          if (pos + rc > bytes.length) throw new Error(`${fileName}: truncated PSD RLE data.`);
          plane.set(ImageEngine._decodePackBits(bytes.subarray(pos, pos + rc), w), r * w);
          pos += rc;
        }
        planes.push(plane);
      }
    } else {
      throw new Error(`${fileName}: unsupported PSD compression ${comp}.`);
    }
    const colour = colorMode === 1 ? 'gray' : (colorMode === 4 ? 'cmyk' : 'rgb');
    const rgba = new Uint8ClampedArray(w * h * 4);
    let nativePixels = null;
    if (colour === 'gray') {
      nativePixels = planes[0];
      for (let i = 0; i < planeSize; i++) { const v = planes[0][i]; rgba[i * 4] = v; rgba[i * 4 + 1] = v; rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255; }
    } else if (colour === 'cmyk' && planes.length >= 4) {
      nativePixels = new Uint8Array(planeSize * 4);
      for (let i = 0; i < planeSize; i++) {
        const c = 255 - planes[0][i], m = 255 - planes[1][i], y = 255 - planes[2][i], k = 255 - planes[3][i];
        nativePixels[i * 4] = c; nativePixels[i * 4 + 1] = m; nativePixels[i * 4 + 2] = y; nativePixels[i * 4 + 3] = k;
        const [r, g, b] = ColorEngine.cmykToRgb(c / 2.55, m / 2.55, y / 2.55, k / 2.55);
        rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = 255;
      }
    } else {
      nativePixels = new Uint8Array(planeSize * 3);
      for (let i = 0; i < planeSize; i++) {
        const r = planes[0][i], g = (planes[1] || planes[0])[i], b = (planes[2] || planes[0])[i];
        nativePixels[i * 3] = r; nativePixels[i * 3 + 1] = g; nativePixels[i * 3 + 2] = b;
        rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = planes[3] ? planes[3][i] : 255;
      }
    }
    return { format: 'psd', fileName, pixelsW: w, pixelsH: h, colour, hasAlpha: colour === 'rgb' && planes.length >= 4, bytes, nativePixels, proxy: ImageEngine._rgbaToProxy(rgba, w, h) };
  },

  async _decodeSVG(bytes, fileName) {
    const svgText = textDecoder.decode(bytes);
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    if (doc.querySelector('parsererror') || !doc.documentElement || doc.documentElement.tagName.toLowerCase() !== 'svg') {
      throw new Error(`${fileName}: invalid or truncated SVG XML.`);
    }
    const root = doc.documentElement;
    let w = parseFloat(root.getAttribute('width')) || 0;
    let h = parseFloat(root.getAttribute('height')) || 0;
    const vb = root.getAttribute('viewBox');
    if ((!w || !h) && vb) {
      const parts = vb.trim().split(/[\s,]+/).map(Number);
      if (parts.length === 4) { w = w || parts[2]; h = h || parts[3]; }
    }
    w = Math.max(1, Math.round(w || 300));
    h = Math.max(1, Math.round(h || 300));
    let proxy;
    try { proxy = (await ImageEngine._browserDecodeToProxy(bytes, 'image/svg+xml', w, h, fileName, false)).proxy; }
    catch (_) { proxy = ImageEngine._makeFallbackProxy(w, h, fileName); }
    return { format: 'svg', fileName, pixelsW: w, pixelsH: h, colour: 'rgb', hasAlpha: true, bytes, proxy };
  },

  async _browserDecodeToProxy(bytes, mime, w, h, fileName, extractFullRgba = false) {
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error(`${fileName}: browser failed to decode ${mime}.`));
        im.src = url;
      });
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const pw = Math.max(1, Math.round(w * scale));
      const ph = Math.max(1, Math.round(h * scale));
      const proxy = document.createElement('canvas');
      proxy.width = pw; proxy.height = ph;
      proxy.getContext('2d').drawImage(img, 0, 0, pw, ph);
      let fullRgba = null;
      if (extractFullRgba) {
        const fc = document.createElement('canvas');
        fc.width = w; fc.height = h;
        fc.getContext('2d').drawImage(img, 0, 0, w, h);
        fullRgba = fc.getContext('2d').getImageData(0, 0, w, h).data;
      }
      return { proxy, fullRgba };
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  _rgbaToProxy(rgba, w, h) {
    const full = document.createElement('canvas');
    full.width = w; full.height = h;
    full.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
    const maxDim = 1024;
    if (w <= maxDim && h <= maxDim) return full;
    const scale = maxDim / Math.max(w, h);
    const pw = Math.max(1, Math.round(w * scale));
    const ph = Math.max(1, Math.round(h * scale));
    const proxy = document.createElement('canvas');
    proxy.width = pw; proxy.height = ph;
    proxy.getContext('2d').drawImage(full, 0, 0, pw, ph);
    return proxy;
  },

  _makeFallbackProxy(w, h, label) {
    const c = document.createElement('canvas');
    c.width = Math.min(w, 400); c.height = Math.min(h, 400);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d8e0dc'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#607068'; ctx.strokeRect(1, 1, c.width - 2, c.height - 2);
    ctx.fillStyle = '#203028'; ctx.font = '12px sans-serif'; ctx.fillText(label, 10, 24);
    return c;
  }
};
