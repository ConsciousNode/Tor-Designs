// ============================================================================
// STAGE 3: IMAGE DECODERS (PNG, JPEG, TIFF, PSD, SVG) & COLOUR ENGINE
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
// Pure-JS Image Parsers & Decoders
// ----------------------------------------------------------------------------
const ImageEngine = {
  /**
   * Detect format, validate bytes (rejecting truncated/corrupt files cleanly per M4),
   * extract pixelsW, pixelsH, colour ('1bit'|'gray'|'rgb'|'cmyk'), native pixel data,
   * and build a fast screen proxy canvas.
   */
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

  async _decodePNG(bytes, dv, fileName) {
    if (bytes.length < 33) throw new Error(`${fileName}: truncated PNG header.`);
    // Verify chunks walk cleanly to IEND
    let pos = 8;
    let w = 0, h = 0, bitDepth = 8, colorType = 2;
    let sawIHDR = false, sawIEND = false;
    while (pos + 12 <= bytes.length) {
      const len = dv.getUint32(pos, false);
      const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
      if (pos + 12 + len > bytes.length) {
        throw new Error(`${fileName}: truncated PNG chunk "${type}".`);
      }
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
    const { proxy, fullRgba } = await ImageEngine._browserDecodeToProxy(bytes, 'image/png', w, h, fileName);
    return {
      format: 'png',
      fileName,
      pixelsW: w,
      pixelsH: h,
      colour,
      hasAlpha,
      bytes,
      proxy,
      fullRgba
    };
  },

  async _decodeJPEG(bytes, dv, fileName) {
    // Walk markers to find SOF (dimensions & components), APP14 Adobe (CMYK inverted), and EOI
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
      if (len < 2 || pos + len > bytes.length) {
        throw new Error(`${fileName}: truncated JPEG segment 0xFF${marker.toString(16)}.`);
      }
      if ((marker >= 0xC0 && marker <= 0xC3) || (marker >= 0xC5 && marker <= 0xC7) ||
          (marker >= 0xC9 && marker <= 0xCB) || (marker >= 0xCD && marker <= 0xCF)) {
        h = dv.getUint16(pos + 3, false);
        w = dv.getUint16(pos + 5, false);
        comps = bytes[pos + 7];
      } else if (marker === 0xEE && len >= 14) {
        // APP14 "Adobe"
        const sig = String.fromCharCode(bytes[pos + 2], bytes[pos + 3], bytes[pos + 4], bytes[pos + 5], bytes[pos + 6]);
        if (sig === 'Adobe') adobeTransform = bytes[pos + 13];
      } else if (marker === 0xDA) {
        // SOS: scan to end for EOI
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
      // Fallback proxy placeholder if browser can't decode exotic CMYK JPEG
      proxy = ImageEngine._makeFallbackProxy(w, h, `${fileName} (${colour.toUpperCase()})`);
    }
    return {
      format: 'jpeg',
      fileName,
      pixelsW: w,
      pixelsH: h,
      colour,
      cmykInverted,
      hasAlpha: false,
      bytes, // Exact original JPEG bytes preserved!
      proxy
    };
  },

  async _decodeTIFF(bytes, dv, fileName) {
    const le = (bytes[0] === 0x49);
    const u16 = (o) => dv.getUint16(o, le);
    const u32 = (o) => dv.getUint32(o, le);
    const ifdOff = u32(4);
    if (ifdOff === 0 || ifdOff + 2 > bytes.length) {
      throw new Error(`${fileName}: truncated TIFF IFD offset.`);
    }
    const numEntries = u16(ifdOff);
    if (ifdOff + 2 + numEntries * 12 > bytes.length) {
      throw new Error(`${fileName}: truncated TIFF IFD directory.`);
    }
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
      if (valOff + totalBytes > bytes.length) {
        throw new Error(`${fileName}: truncated TIFF tag ${tag}.`);
      }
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
    const photo = tags[262] ? tags[262][0] : 1;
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
    else if (photo === 5 || spp === 4 && photo !== 2) colour = 'cmyk';
    else colour = 'rgb';

    const rowBytes = colour === '1bit' ? Math.ceil(w / 8) : w * spp;
    const rawPixels = new Uint8Array(rowBytes * h);
    let dstRow = 0;

    for (let s = 0; s < stripOffsets.length; s++) {
      const off = stripOffsets[s];
      const cnt = stripCounts[s];
      if (off + cnt > bytes.length) {
        throw new Error(`${fileName}: truncated TIFF strip ${s}.`);
      }
      const stripData = bytes.subarray(off, off + cnt);
      const rowsInStrip = Math.min(rowsPerStrip, h - dstRow);
      const expectedLen = rowsInStrip * rowBytes;
      let dec;
      if (compression === 1) {
        dec = stripData;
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
      // Copy and apply horizontal differencing predictor if predictor === 2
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

    // For 1-bit WhiteIsZero (photo===0), invert bits so 0=black, 1=white (PDF DeviceGray standard)
    let nativePixels = rawPixels;
    if (colour === '1bit' && photo === 0) {
      nativePixels = new Uint8Array(rawPixels.length);
      for (let i = 0; i < rawPixels.length; i++) nativePixels[i] = (~rawPixels[i]) & 0xFF;
    } else if (colour === 'gray' && photo === 0) {
      nativePixels = new Uint8Array(rawPixels.length);
      for (let i = 0; i < rawPixels.length; i++) nativePixels[i] = 255 - rawPixels[i];
    }

    // Build RGBA buffer for screen proxy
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
    return {
      format: 'tiff',
      fileName,
      pixelsW: w,
      pixelsH: h,
      colour,
      hasAlpha: spp === 4 && colour === 'rgb',
      bytes,
      nativePixels, // 1-bit packed, or 8-bit gray/rgb/cmyk interleaved
      spp,
      proxy
    };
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
    // MSB-first TIFF LZW with early code-size bump (TIFF 6.0 spec)
    const out = new Uint8Array(expectedLen + 4096);
    let outPos = 0;
    let bitPos = 0;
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

    let dict = [];
    let codeSize = 9;
    let nextCode = 258;
    const resetDict = () => {
      dict = new Array(4096);
      for (let i = 0; i < 256; i++) dict[i] = [i];
      codeSize = 9;
      nextCode = 258;
    };
    resetDict();

    let prev = null;
    while (outPos < expectedLen) {
      const code = readCode(codeSize);
      if (code === 257) break; // EOI
      if (code === 256) {
        resetDict();
        prev = null;
        continue;
      }
      let entry;
      if (code < nextCode && dict[code]) {
        entry = dict[code];
      } else if (code === nextCode && prev) {
        entry = prev.concat(prev[0]);
      } else {
        break;
      }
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
    const version = dv.getUint16(4, false);
    if (version !== 1) throw new Error(`${fileName}: unsupported PSD version ${version} (only PSD v1 supported).`);
    const channels = dv.getUint16(12, false);
    const h = dv.getUint32(14, false);
    const w = dv.getUint32(18, false);
    const depth = dv.getUint16(22, false);
    const colorMode = dv.getUint16(24, false);
    if (w <= 0 || h <= 0 || depth !== 8) {
      throw new Error(`${fileName}: PSD must be 8-bit with valid dimensions (got ${w}x${h}, ${depth}-bit).`);
    }

    let pos = 26;
    // Skip Color Mode Data, Image Resources, Layer & Mask Info
    for (let s = 0; s < 3; s++) {
      if (pos + 4 > bytes.length) throw new Error(`${fileName}: truncated PSD section ${s}.`);
      const len = dv.getUint32(pos, false);
      pos += 4 + len;
      if (pos > bytes.length) throw new Error(`${fileName}: truncated PSD section ${s} body.`);
    }
    if (pos + 2 > bytes.length) throw new Error(`${fileName}: truncated PSD image data section.`);
    const comp = dv.getUint16(pos, false);
    pos += 2;

    const planeSize = w * h;
    const planes = [];
    if (comp === 0) {
      if (pos + channels * planeSize > bytes.length) throw new Error(`${fileName}: truncated raw PSD image data.`);
      for (let c = 0; c < channels; c++) {
        planes.push(bytes.subarray(pos + c * planeSize, pos + (c + 1) * planeSize));
      }
    } else if (comp === 1) {
      // RLE PackBits per scanline: first channels*h uint16 row byte counts
      const countTableLen = channels * h * 2;
      if (pos + countTableLen > bytes.length) throw new Error(`${fileName}: truncated PSD RLE scanline table.`);
      const rowCounts = new Uint16Array(channels * h);
      for (let i = 0; i < channels * h; i++) rowCounts[i] = dv.getUint16(pos + i * 2, false);
      pos += countTableLen;
      for (let c = 0; c < channels; c++) {
        const plane = new Uint8Array(planeSize);
        for (let r = 0; r < h; r++) {
          const rc = rowCounts[c * h + r];
          if (pos + rc > bytes.length) throw new Error(`${fileName}: truncated PSD RLE data.`);
          const dec = ImageEngine._decodePackBits(bytes.subarray(pos, pos + rc), w);
          plane.set(dec, r * w);
          pos += rc;
        }
        planes.push(plane);
      }
    } else {
      throw new Error(`${fileName}: unsupported PSD image compression ${comp}.`);
    }

    const colour = colorMode === 1 ? 'gray' : (colorMode === 4 ? 'cmyk' : 'rgb');
    const rgba = new Uint8ClampedArray(w * h * 4);
    let nativePixels = null;
    if (colour === 'gray') {
      nativePixels = planes[0];
      for (let i = 0; i < planeSize; i++) {
        const v = planes[0][i];
        rgba[i * 4] = v; rgba[i * 4 + 1] = v; rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255;
      }
    } else if (colour === 'cmyk' && planes.length >= 4) {
      // PSD CMYK stores inverted values (255 = 0% ink, 0 = 100% ink)
      nativePixels = new Uint8Array(planeSize * 4);
      for (let i = 0; i < planeSize; i++) {
        const c = 255 - planes[0][i];
        const m = 255 - planes[1][i];
        const y = 255 - planes[2][i];
        const k = 255 - planes[3][i];
        nativePixels[i * 4] = c; nativePixels[i * 4 + 1] = m; nativePixels[i * 4 + 2] = y; nativePixels[i * 4 + 3] = k;
        const [r, g, b] = ColorEngine.cmykToRgb(c / 2.55, m / 2.55, y / 2.55, k / 2.55);
        rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = 255;
      }
    } else {
      nativePixels = new Uint8Array(planeSize * 3);
      for (let i = 0; i < planeSize; i++) {
        const r = planes[0][i], g = (planes[1] || planes[0])[i], b = (planes[2] || planes[0])[i];
        nativePixels[i * 3] = r; nativePixels[i * 3 + 1] = g; nativePixels[i * 3 + 2] = b;
        rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b;
        rgba[i * 4 + 3] = planes[3] ? planes[3][i] : 255;
      }
    }

    const proxy = ImageEngine._rgbaToProxy(rgba, w, h);
    return {
      format: 'psd',
      fileName,
      pixelsW: w,
      pixelsH: h,
      colour,
      hasAlpha: colour === 'rgb' && planes.length >= 4,
      bytes,
      nativePixels,
      proxy
    };
  },

  async _decodeSVG(bytes, fileName) {
    const svgText = textDecoder.decode(bytes);
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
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
    try {
      const res = await ImageEngine._browserDecodeToProxy(bytes, 'image/svg+xml', w, h, fileName, false);
      proxy = res.proxy;
    } catch (_) {
      proxy = ImageEngine._makeFallbackProxy(w, h, fileName);
    }
    return {
      format: 'svg',
      fileName,
      pixelsW: w,
      pixelsH: h,
      colour: 'rgb',
      hasAlpha: true,
      bytes,
      proxy
    };
  },

  async _browserDecodeToProxy(bytes, mime, w, h, fileName, extractFullRgba = true) {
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
      if (extractFullRgba && w * h <= 4000 * 4000) {
        const fc = document.createElement('canvas');
        fc.width = w; fc.height = h;
        const fctx = fc.getContext('2d');
        fctx.drawImage(img, 0, 0, w, h);
        fullRgba = fctx.getImageData(0, 0, w, h).data;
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
    ctx.fillStyle = '#d8e0dc';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#607068';
    ctx.strokeRect(1, 1, c.width - 2, c.height - 2);
    ctx.fillStyle = '#203028';
    ctx.font = '12px sans-serif';
    ctx.fillText(label, 10, 24);
    return c;
  }
};
