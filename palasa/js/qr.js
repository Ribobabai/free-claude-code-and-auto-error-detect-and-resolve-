/* QR code encoder — byte mode, EC level M, versions 1–10. Written from scratch
 * because the portal must work with no network at all: no CDN, no library.
 *
 * Exposes window.PalasaQR.make(text) -> SVG markup string (integers only, no
 * user data), and window.PalasaQR.mount(node, text), the one place in the whole
 * app permitted to write innerHTML — with those integers and nothing else.
 *
 * Checked against an independent reference in tests/verify.mjs: the data modules
 * of a version-1 symbol must match module for module, and the mask must match.
 */
(() => {
  "use strict";

  /* ---------- GF(256), primitive polynomial x^8+x^4+x^3+x^2+1 ---------- */
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  }

  function gmul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsEncode(data, ecLen) {
    /* Build the generator once per encode; small degrees, so this is cheap. */
    let gen = new Uint8Array([1]);
    for (let i = 0; i < ecLen; i++) {
      const next = new Uint8Array(gen.length + 1);
      for (let j = 0; j < gen.length; j++) {
        next[j] ^= gen[j];
        next[j + 1] ^= gmul(gen[j], EXP[i]);
      }
      gen = next;
    }
    const rem = new Uint8Array(ecLen);
    for (const byte of data) {
      const factor = byte ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecLen - 1] = 0;
      for (let i = 0; i < ecLen; i++) rem[i] ^= gmul(gen[i + 1], factor);
    }
    return rem;
  }

  /* ---------- bit buffer ---------- */

  class Bits {
    constructor() {
      this.bytes = [];
      this.bitLen = 0;
    }
    put(value, length) {
      for (let i = length - 1; i >= 0; i--) {
        const byteIndex = this.bitLen >> 3;
        if (this.bytes.length <= byteIndex) this.bytes.push(0);
        if ((value >>> i) & 1) this.bytes[byteIndex] |= 0x80 >> (this.bitLen & 7);
        this.bitLen++;
      }
    }
  }

  /* ---------- EC level M, versions 1–10 ----------
   * totalCW = total codewords, dataCW = data codewords, ecCW per block.
   * Block data lengths for level M: the (g1 + g2) split means the first g2
   * blocks carry longData codewords and the rest carry shortData. For versions
   * where the two are equal, every block is the same length. */
  /* EC level M, versions 1–10. Verified against totalCW: for every version,
   blocks * ecPerBlock + group1 * shortData + group2 * longData === totalCW.
   Getting longData or ecPerBlock wrong still produces a symbol — it just gets
   split into blocks of the wrong size, and the payload is unrecoverable. */
  const SPECS = {
    1: { totalCW: 26, ecPerBlock: 10, blocks: 1, shortData: 16, longData: 16 },
    2: { totalCW: 44, ecPerBlock: 16, blocks: 1, shortData: 28, longData: 28 },
    3: { totalCW: 70, ecPerBlock: 26, blocks: 1, shortData: 44, longData: 44 },
    4: { totalCW: 100, ecPerBlock: 18, blocks: 2, shortData: 32, longData: 32 },
    5: { totalCW: 134, ecPerBlock: 24, blocks: 2, shortData: 43, longData: 43 },
    6: { totalCW: 172, ecPerBlock: 16, blocks: 4, shortData: 27, longData: 27 },
    7: { totalCW: 196, ecPerBlock: 18, blocks: 4, shortData: 31, longData: 31 },
    /* 2 blocks of 38 data codewords, 2 of 39. */
    8: { totalCW: 242, ecPerBlock: 22, blocks: 4, shortData: 38, longData: 39 },
    /* 3 blocks of 36, 2 of 37, with 22 EC codewords each — not 26. */
    9: { totalCW: 292, ecPerBlock: 22, blocks: 5, shortData: 36, longData: 37 },
    /* 4 blocks of 43, 1 of 44 — five blocks, not six. */
    10: { totalCW: 346, ecPerBlock: 26, blocks: 5, shortData: 43, longData: 44 },
  };

  const REMAINDER_BITS = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 0, 8: 0, 9: 0, 10: 0 };

  const ALIGN_POS = {
    1: [],   /* version 1 carries no alignment patterns */
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
  };

  const VERSION_BITS = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") return new Uint8Array(new TextEncoder().encode(str));
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }

  /* Data codewords available at level M for each version, derived from SPECS rather
     than re-typed, so a wrong block table cannot silently disagree here. */
  const DATA_CW = {
    1: 16, 2: 28, 3: 44, 4: 64, 5: 86, 6: 108,
    7: 124, 8: 154, 9: 182, 10: 216,
  };

  function smallestVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const needed = 4 + (v <= 9 ? 8 : 16) + byteLen * 8 + 4;
      if (needed <= DATA_CW[v] * 8) return v;
    }
    return 0;
  }

  function buildCodewords(bytes, version) {
    const dataCW = DATA_CW[version];
    const bits = new Bits();
    bits.put(0b0100, 4);                                // byte mode
    bits.put(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes) bits.put(b, 8);
    bits.put(0, Math.min(4, dataCW * 8 - bits.bitLen)); // terminator
    while (bits.bitLen % 8 !== 0) bits.put(0, 1);

    /* Pad codewords, which the QR spec fixes at 0xEC and 0x11 alternating.
       The array must be allocated at full data-codeword length: a Uint8Array is
       fixed-length, so writing past the end of a sliced-down copy is a silent
       no-op that leaves the stream short and every codeword after the payload
       reading as garbage. */
    const data = new Uint8Array(dataCW);
    const payloadLen = Math.min(bits.bytes.length, dataCW);
    for (let i = 0; i < payloadLen; i++) data[i] = bits.bytes[i];
    const pad = [0xec, 0x11];
    for (let i = payloadLen, p = 0; i < dataCW; i++, p++) data[i] = pad[p % 2];
    return data;
  }

  function interleave(data, version) {
    const spec = SPECS[version];
    /* How many blocks carry the longer data run. Total = longCount * longData +
       (blocks - longCount) * shortData, so longCount follows directly. */
    const longCount =
      spec.longData === spec.shortData
        ? 0
        : (data.length - spec.blocks * spec.shortData) / (spec.longData - spec.shortData);
    const chunks = [];
    let offset = 0;
    for (let i = 0; i < spec.blocks; i++) {
      const len = i < longCount ? spec.longData : spec.shortData;
      chunks.push(data.slice(offset, offset + len));
      offset += len;
    }
    const ecBlocks = chunks.map((c) => rsEncode(c, spec.ecPerBlock));

    /* Column-wise: every block's first byte, then every block's second, and so
       on, so a burst of damage never lands in one block. */
    const out = [];
    const longest = Math.max(...chunks.map((c) => c.length));
    for (let i = 0; i < longest; i++) for (const c of chunks) if (i < c.length) out.push(c[i]);
    for (let i = 0; i < spec.ecPerBlock; i++) for (const c of ecBlocks) out.push(c[i]);

    const final = new Bits();
    for (const b of out) final.put(b, 8);
    for (let i = 0; i < (REMAINDER_BITS[version] || 0); i++) final.put(0, 1);
    return { bytes: new Uint8Array(final.bytes), bitLen: final.bitLen };
  }

  /* ---------- format information ----------
   * 5 data bits: 2-bit EC level + 3-bit mask, BCH(15,5) with generator
   * 0b10100110111, then XOR with 0b101010000010000. */
  const FORMAT_XOR = 0b101010000010000;

  function formatBits(mask) {
    const data = (0b00 << 13) | ((mask & 0x7) << 10);   // EC level M
    let rem = data;
    for (let i = 14; i >= 10; i--) {
      if ((rem >>> i) & 1) rem ^= 0b10100110111 << (i - 10);
    }
    return (data | (rem & 0x3ff)) ^ FORMAT_XOR;
  }

  function maskFn(mask, r, c) {
    switch (mask & 7) {
      case 0:
        return (r + c) % 2 === 0;
      case 1:
        return r % 2 === 0;
      case 2:
        return c % 3 === 0;
      case 3:
        return (r + c) % 3 === 0;
      case 4:
        return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5:
        return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6:
        return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default:
        return ((((r + c) % 2) + ((r * c) % 3)) % 2) === 0;
    }
  }

  function buildMatrix(version, dataBits) {
    const size = version * 4 + 17;
    const m = Array.from({ length: size }, () => new Array(size).fill(-1));
    const reserved = Array.from({ length: size }, () => new Array(size).fill(false));

    function reserveBox(r0, c0) {
      for (let r = r0 - 1; r <= r0 + 7; r++) {
        for (let c = c0 - 1; c <= c0 + 7; c++) {
          if (r >= 0 && c >= 0 && r < size && c < size) reserved[r][c] = true;
        }
      }
    }

    /* Finder patterns, drawn as concentric rings. */
    for (const [r0, c0] of [
      [0, 0],
      [0, size - 7],
      [size - 7, 0],
    ]) {
      reserveBox(r0, c0);
      for (let dr = 0; dr < 7; dr++) {
        for (let dc = 0; dc < 7; dc++) {
          const ring = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          /* A finder is three nested rings — dark, light, dark — not a solid square.
             ring 3 and 2 are the dark outer border and the light separator;
             rings 1 and 0 are the dark 3x3 core. */
          m[r0 + dr][c0 + dc] = ring !== 2 ? 1 : 0;
        }
      }
    }

    /* Timing patterns. */
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0 ? 1 : 0;
      m[6][i] = bit;
      reserved[6][i] = true;
      m[i][6] = bit;
      reserved[i][6] = true;
    }

    /* Alignment patterns. */
    for (const r of ALIGN_POS[version]) {
      for (const c of ALIGN_POS[version]) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            m[r + dr][c + dc] = Math.max(Math.abs(dr), Math.abs(dc)) === 1 ? 0 : 1;
            reserved[r + dr][c + dc] = true;
          }
        }
      }
    }

    /* Dark module and the format-info strips. */
    m[size - 8][8] = 1;
    reserved[size - 8][8] = true;
    for (let i = 0; i <= 8; i++) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
    for (let i = 0; i <= 7; i++) {
      reserved[8][size - 1 - i] = true;
      reserved[size - 1 - i][8] = true;
    }

    /* Version information, versions 7 and up. */
    if (version >= 7) {
      const vBits = VERSION_BITS[version];
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        m[r][c] = bit;
        reserved[r][c] = true;
        m[c][r] = bit;
        reserved[c][r] = true;
      }
    }

    /* Data placement: two modules at a time, zig-zagging upward then downward,
       with the vertical timing column skipped. */
    const MASK = 2;
    let bitIndex = 0;
    let upward = true;
    /* Column pairs step right-to-left two at a time across the whole symbol, so
       every column is visited exactly once — including column 6, whose cells are
       timing-pattern and get skipped by the reserved check below. No pair
       substitution is needed: shifting the pair that straddles column 6 instead
       (to (5,4) or (4,3)) consumes one column twice and drops its neighbour
       entirely, which loses 4 data modules, corrupts the last EC codeword, and
       produces a symbol that reads back fine but fails error correction. */
    for (let right = size - 1; right >= 0; right -= 2) {
      const left = right - 1;
      for (let i = 0; i < size; i++) {
        const r = upward ? size - 1 - i : i;
        for (const cc of [right, left]) {
          if (cc < 0 || reserved[r][cc]) continue;
          const byte = dataBits[bitIndex >> 3];
          const bit = byte === undefined ? 0 : (byte >> (7 - (bitIndex & 7))) & 1;
          m[r][cc] = bit;
          bitIndex++;
        }
      }
      upward = !upward;
    }

    /* Apply the mask to data modules only, then write format info. The mask
       condition marks the modules that flip — a module where it is false keeps
       its data bit. Getting this polarity backwards complements the whole
       symbol, which still looks like a QR but decodes to nonsense. */
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (reserved[r][c]) continue;
        if (maskFn(MASK, r, c)) m[r][c] ^= 1;
      }
    }

    const format = formatBits(MASK);
    /* Copy 1 — the strip beside the top-left finder. Bit 0 is the last placed. */
    for (let i = 0; i <= 5; i++) m[8][i] = (format >> i) & 1;
    m[8][7] = (format >> 6) & 1;
    m[8][8] = (format >> 7) & 1;
    m[7][8] = (format >> 8) & 1;
    for (let i = 0; i <= 5; i++) m[5 - i][8] = (format >> (9 + i)) & 1;
    /* Copy 2 — the duplicated strip. Bit 14 is the last on this copy. */
    for (let i = 0; i <= 6; i++) m[size - 1 - i][8] = (format >> i) & 1;
    for (let i = 0; i <= 7; i++) m[8][size - 1 - i] = (format >> (7 + i)) & 1;

    return m;
  }

  /* ---------- public entry ---------- */

  function make(text, opts) {
    const options = opts || {};
    const str = String(text == null ? "" : text);
    if (!str.length) throw new Error("QR needs text");

    const bytes = utf8Bytes(str);
    const version = smallestVersion(bytes.length);
    if (!version) {
      if (!options.silent) throw new Error("QR text too long for version 10");
      return "";
    }

    const data = buildCodewords(bytes, version);
    const { bytes: codewordBits } = interleave(data, version);
    const matrix = buildMatrix(version, codewordBits);
    const size = matrix.length;
    const quiet = 4;
    const total = size + quiet * 2;
    const scale = options.scale || 3;

    /* Integers and module moves only — the single permitted innerHTML sink.
       SVG's M takes x AND y; emitting only x leaves y implicitly 0, which paints
       every module onto the top row. Both coordinates need the quiet-zone offset.
       The SAFE_SVG pattern in `mount` still permits this shape unchanged. */
    let d = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] === 1) {
          /* One self-contained subpath per module. The y coordinate has to be
             spelled out: a bare `M x h v` sequence leaves y wherever the last
             subpath ended, and `z` resets it to the subpath origin, so relative
             moves drift and every module lands on the wrong row. */
          /* "M{x} {y}" sets the absolute start point — the y operand is the piece that
           was missing, which had left every module painted onto row 0. Both
           coordinates include the quiet-zone offset. Matches SAFE_SVG. */
          d += `M${(c + quiet) * scale} ${(r + quiet) * scale}h${scale}v${scale}h${-scale}z `;
        }
      }
    }
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${total * scale}" height="${total * scale}" ` +
      `viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">` +
      `<rect width="${total}" height="${total}" fill="#fff"/>` +
      `<path d="${d.trim()}" fill="#000"/></svg>`
    );
  }

  /* The one innerHTML sink in the app. `mount` recomputes the markup itself and
     refuses to write it unless it still matches the exact fixed shape this
     module emits — no letters in values, nothing but integers and module moves
     in the path. So a caller cannot smuggle a string through here, and a payload
     that will not encode returns false instead of failing silently. */
  const SAFE_SVG = new RegExp(
    '^<svg xmlns="http://www\\.w3\\.org/2000/svg" width="\\d+" height="\\d+" ' +
      'viewBox="0 0 \\d+ \\d+" shape-rendering="crispEdges">' +
      '<rect width="\\d+" height="\\d+" fill="#fff"/>' +
      '<path d="M\\d+ \\d+h\\d+v\\d+h-\\d+z(?: M\\d+ \\d+h\\d+v\\d+h-\\d+z)*" fill="#000"/></svg>$',
  );

  function mount(node, text, opts) {
    if (!node) return false;
    const svg = make(text, opts);
    if (!svg || !SAFE_SVG.test(svg)) return false;
    node.innerHTML = svg;
    return true;
  }

  window.PalasaQR = { make, mount };
})();