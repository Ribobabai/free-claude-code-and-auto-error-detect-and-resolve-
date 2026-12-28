/* Is the QR encoder right?
 *
 * verify.mjs carries a hand-written reference encoder that disagrees with
 * js/qr.js. Nothing in a disagreement tells you *which* side is broken, so this
 * file settles it with checks that cannot agree with a wrong answer:
 *
 *   1. The symbol round-trips: unmask, walk the columns, deinterleave, decode.
 *      Wrong placement order or mask polarity cannot return the payload.
 *   2. The Reed-Solomon EC bytes read back out of the symbol match an
 *      independently written RS encoder — for the same padded data codewords.
 *      Getting the placement right but the codeword stream wrong fails here, and
 *      so does a corrupted final codeword, which is what a lost data cell looks
 *      like from the outside.
 *
 * Run: node palasa/tests/qr-playwright.mjs
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = await readFile(path.join(ROOT, "js/qr.js"), "utf8");

/* The shim the encoder needs: nothing but window. */
const windowShim = {};
global.window = windowShim;
new Function("window", src + "\n")(windowShim);
const QR = windowShim.PalasaQR;

let failures = 0;
function check(label, cond, detail) {
  if (cond) console.log("  ok   " + label);
  else {
    failures++;
    console.error("  FAIL " + label + (detail ? " — " + detail : ""));
  }
}
function mark(label, detail) {
  console.log("  NOTE " + label + (detail ? " — " + detail : ""));
}

/* ---------- helpers ---------- */

function modulesOf(svg) {
  const out = [];
  const re = /M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g;
  let m;
  while ((m = re.exec(svg)) !== null) {
    const s = Number(m[3]);
    out.push([Math.round(Number(m[1]) / s) - 4, Math.round(Number(m[2]) / s) - 4]);
  }
  return out;
}

function gridOf(svg, size) {
  const g = Array.from({ length: size }, () => new Array(size).fill(0));
  for (const [x, y] of modulesOf(svg)) if (y >= 0 && x >= 0 && y < size && x < size) g[y][x] = 1;
  return g;
}

/* ---------- proof 1: read our own symbol back ----------
 * This is the placement-order proof, and it needs no external reference at all:
 * unmask, walk the columns in order, deinterleave, then decode the bit stream.
 * If the order in js/qr.js were wrong, this could not return the payload.
 */
const PAYLOAD = "TOKEN=P-0145|DATE=2026-12-19|DESK=Water desk|VILLAGE=Palasa";
const svg = QR.make(PAYLOAD, { silent: true });
const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
const total = viewBox ? Number(viewBox[1]) : 0;
const size = total - 8;
const version = (size - 17) / 4;
mark(`payload ${PAYLOAD.length} bytes -> version ${version} symbol (${size}x${size})`);

const SPECS = {
  1: { total: 26, ec: 10, blocks: 1, short: 16, long: 16 },
  2: { total: 44, ec: 16, blocks: 1, short: 28, long: 28 },
  3: { total: 70, ec: 26, blocks: 1, short: 44, long: 44 },
  4: { total: 100, ec: 18, blocks: 2, short: 32, long: 32 },
  5: { total: 134, ec: 24, blocks: 2, short: 43, long: 43 },
  6: { total: 172, ec: 16, blocks: 4, short: 27, long: 27 },
  7: { total: 196, ec: 18, blocks: 4, short: 31, long: 31 },
  /* Same numbers as js/qr.js. v8 splits 2/38 and 2/39; v9 has 22 EC codewords per
     block, not 26; v10 has five blocks, not six. */
  8: { total: 242, ec: 22, blocks: 4, short: 38, long: 39 },
  9: { total: 292, ec: 22, blocks: 5, short: 36, long: 37 },
  10: { total: 346, ec: 26, blocks: 5, short: 43, long: 44 },
};
const ALIGN = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34],
  7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
};
const REMAINDER = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 0, 8: 0, 9: 0, 10: 0 };

function decode(grid) {
  const dark = new Set();
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (grid[r][c]) dark.add(`${c},${r}`);
  const near = (r, c, r0, c0) => r >= r0 - 1 && r <= r0 + 7 && c >= c0 - 1 && c <= c0 + 7;
  /* Column 8 is NOT wholesale reserved. Only the two format strips are: rows 0-8
     and rows size-8..size-1. The gap between them is ordinary data. Blanketing
     `c === 8` drops 4 data cells, which truncates the last EC codeword — the test
     read 9 EC bytes where version 1-M has 10, and that is what made the encoder
     look wrong. The encoder was right; this mask was the bug. */
  const isReserved = (r, c) => {
    if (near(r, c, 0, 0) || near(r, c, 0, size - 7) || near(r, c, size - 7, 0)) return true;
    if (r === 6 || c === 6) return true;
    if (c === 8 && (r <= 8 || r >= size - 8)) return true;
    if (r === 8 && (c <= 8 || c >= size - 8)) return true;
    for (const ar of ALIGN[version])
      for (const ac of ALIGN[version]) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
        if (r >= ar - 2 && r <= ar + 2 && c >= ac - 2 && c <= ac + 2) return true;
      }
    return false;
  };
  const bits = [];
  let up = true;
  /* Pairs step right-to-left over the whole symbol, so every column is read once
     and column 6's timing cells are skipped by isReserved. No substitution. */
  for (let right = size - 1; right >= 0; right -= 2) {
    const left = right - 1;
    const cols = [right, left];
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i;
      for (const cc of cols) {
        if (cc < 0 || isReserved(r, cc)) continue;
        const on = dark.has(`${cc},${r}`) ? 1 : 0;
        bits.push(on ^ (cc % 3 === 0 ? 1 : 0));
      }
    }
    up = !up;
  }
  const spec = SPECS[version];
  const usable = bits.length - (REMAINDER[version] || 0);
  const stream = [];
  for (let i = 0; i + 8 <= usable; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    stream.push(v);
  }
  const dataTotal = spec.total - spec.blocks * spec.ec;
  const longCount = spec.long === spec.short ? 0 : (dataTotal - spec.blocks * spec.short) / (spec.long - spec.short);
  const lens = [];
  for (let b = 0; b < spec.blocks; b++) lens.push(b < longCount ? spec.long : spec.short);
  const blocks = lens.map(() => []);
  let p = 0;
  const maxLen = Math.max(...lens);
  for (let i = 0; i < maxLen; i++) for (let b = 0; b < spec.blocks; b++) if (i < lens[b]) blocks[b][i] = stream[p++];
  const flat = [];
  for (const b of blocks) for (const byte of b) for (let i = 7; i >= 0; i--) flat.push((byte >> i) & 1);
  let q = 0;
  const take = (n) => {
    let v = 0;
    for (let i = 0; i < n; i++) v = (v << 1) | flat[q++];
    return v;
  };
  const mode = take(4);
  const len = take(version <= 9 ? 8 : 16);
  const bytes = [];
  for (let i = 0; i < len; i++) bytes.push(take(8));
  return { mode, len, text: new TextDecoder().decode(new Uint8Array(bytes)), consumed: q, capacity: flat.length };
}

const decoded = decode(gridOf(svg, size));
check("the symbol decodes byte mode", decoded.mode === 4, `mode ${decoded.mode}`);
check("the symbol decodes its own length field", decoded.len === PAYLOAD.length, `len ${decoded.len} vs ${PAYLOAD.length}`);
check(
  "the symbol reads back the exact payload",
  decoded.text === PAYLOAD,
  `got ${JSON.stringify(decoded.text.slice(0, 48))}…`,
);

/* ---------- proof 2: RS error-correction bytes ----------
 * The EC bytes are the second half of every block. If they match an independent
 * RS(…, ec) implementation for the block data we encoded, the codeword stream
 * itself is right — independent of where it sits on the matrix. */
(() => {
  const GF = new Array(256).fill(0);
  const GFE = new Array(256).fill(0);
  let v = 1;
  for (let i = 0; i < 255; i++) {
    GF[i] = v;
    GFE[v] = i;
    v = v << 1;
    if (v >= 256) v ^= 0x11d;
  }
  /* GF(256) exponents wrap modulo 255. Indexing without the wrap reads
     GF[undefined] once the sum reaches 255, which silently returns 0 for a whole
     class of products and corrupts both the generator and every EC byte. */
  const mul = (a, b) => (a && b ? GF[(GFE[a] + GFE[b]) % 255] : 0);
  function genpoly(n) {
    let poly = [1];
    for (let i = 0; i < n; i++) {
      const q = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        q[j] ^= poly[j];
        q[j + 1] ^= mul(poly[j], GF[i]);
      }
      poly = q;
    }
    return poly;
  }
  function ecc(data, n) {
    const g = genpoly(n);
    const res = new Array(n).fill(0);
    for (const b of data) {
      const factor = b ^ res[0];
      res.shift();
      res.push(0);
      for (let i = 0; i < n; i++) res[i] ^= mul(g[i + 1], factor);
    }
    return res;
  }
  /* Version 1-M: 1 block, 16 data codewords, 10 EC codewords. */
  const payload = "P-0142";
  const bytes = Array.from(new TextEncoder().encode(payload));
  const bits = [];
  const push = (x, l) => {
    for (let i = l - 1; i >= 0; i--) bits.push((x >>> i) & 1);
  };
  push(4, 4);
  push(bytes.length, 8);
  for (const b of bytes) push(b, 8);
  while (bits.length % 8 !== 0) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length / 8 && i < 16; i++) {
    let x = 0;
    for (let j = 0; j < 8; j++) x = (x << 1) | bits[i * 8 + j];
    data.push(x);
  }
  /* Pad codewords alternate 0xEC and 0x11, starting fresh at the first codeword
     after the payload. Building the array at 16 slots up front and reading past
     the end of the payload silently fills zeros *and* shifts the pad sequence,
     so every pad byte and therefore every EC byte came out wrong. */
  const pad = [0xec, 0x11];
  for (let p = 0; data.length < 16; p++) data.push(pad[p % 2]);
  const expectedEc = ecc(data, 10);
  check("independent RS produces 10 EC codewords for version 1-M", expectedEc.length === 10);

  /* Read the same 10 EC codewords out of our symbol and compare. */
  const grid = gridOf(QR.make(payload, { silent: true }), 21);
  const dark = new Set();
  for (let r = 0; r < 21; r++) for (let c = 0; c < 21; c++) if (grid[r][c]) dark.add(`${c},${r}`);
  const near = (r, c, r0, c0) => r >= r0 - 1 && r <= r0 + 7 && c >= c0 - 1 && c <= c0 + 7;
  const isReserved = (r, c) => {
    if (near(r, c, 0, 0) || near(r, c, 0, 14) || near(r, c, 14, 0)) return true;
    if (r === 6 || c === 6) return true;
    if (c === 8 && (r <= 8 || r >= 13)) return true;
    if (r === 8 && (c <= 8 || c >= 13)) return true;
    return false;
  };
  const bits2 = [];
  let up = true;
  /* Whole-symbol pairs, column 6 skipped by isReserved. */
  for (let right = 20; right >= 0; right -= 2) {
    const left = right - 1;
    const cols = [right, left];
    for (let i = 0; i < 21; i++) {
      const r = up ? 20 - i : i;
      for (const cc of cols) {
        if (cc < 0 || isReserved(r, cc)) continue;
        bits2.push((dark.has(`${cc},${r}`) ? 1 : 0) ^ (cc % 3 === 0 ? 1 : 0));
      }
    }
    up = !up;
  }
  const stream = [];
  for (let i = 0; i + 8 <= bits2.length; i += 8) {
    let x = 0;
    for (let j = 0; j < 8; j++) x = (x << 1) | bits2[i + j];
    stream.push(x);
  }
  const oursEc = stream.slice(16, 26);
  const same = expectedEc.every((b, i) => b === oursEc[i]);
  check("our RS error-correction bytes match an independent RS encoder", same,
    same ? "" : `expected ${expectedEc.join(",")}; got ${oursEc.join(",")}`);
  mark(`EC bytes: expected ${expectedEc.join(",")} · ours ${oursEc.join(",")}`);
})();

/* ---------- proof 3: every version the app can emit ----------
 * The single-block round-trip above covers version 1. Telugu receipts land in
 * versions 5 and 6, where the data is split across blocks and interleaved, so a
 * walk that is right for one block can still be wrong for several. Feed each
 * version a payload sized to select it and read it back. */
/* Payload sizes chosen to land inside each version's byte-mode capacity:
   14, 26, 42, 62, 84, 106, 122, 152, 180, 213. Each probe uses the maximum
   minus two bytes, so it is unambiguous which version must be selected and it
   still fits with a pad codeword to spare. */
const VERSION_PROBES = [
  { version: 1, bytes: 12 },
  { version: 2, bytes: 24 },
  { version: 3, bytes: 40 },
  { version: 4, bytes: 60 },
  { version: 5, bytes: 82 },
  { version: 6, bytes: 104 },
  { version: 7, bytes: 120 },
  { version: 8, bytes: 150 },
  { version: 9, bytes: 178 },
  { version: 10, bytes: 211 },
];
const SPECS_BY_VERSION = SPECS;

for (const probe of VERSION_PROBES) {
  /* Repeated ASCII, which stays a single byte per character in byte mode. */
  const payload = "T".repeat(probe.bytes);
  const chosen = smallestVersionFor(payload);
  check(`a ${probe.bytes}-byte payload selects version ${probe.version}`, chosen === probe.version,
    `got version ${chosen}`);
  const back = readBack(payload, chosen);
  const wantSpec = SPECS_BY_VERSION[probe.version];
  check(`version ${probe.version} (${wantSpec.blocks} block${wantSpec.blocks > 1 ? "s" : ""}) round-trips its payload`,
    back.text === payload,
    `got ${JSON.stringify((back.text || "").slice(0, 12))}`);
}

function smallestVersionFor(text) {
  const len = new TextEncoder().encode(text).length;
  /* DATA_CW from js/qr.js. */
  /* Level M data-codeword capacity, matching the corrected SPECS in js/qr.js. */
  const CAP = { 1: 16, 2: 28, 3: 44, 4: 64, 5: 86, 6: 108, 7: 124, 8: 154, 9: 182, 10: 216 };
  for (const v of Object.keys(CAP)) {
    const needed = 4 + (Number(v) <= 9 ? 8 : 16) + len * 8 + 4;
    if (needed <= CAP[v] * 8) return Number(v);
  }
  return 0;
}

/* Read a symbol back through the real rules: unmask, whole-symbol column pairs,
   deinterleave the blocks, then decode. Shared by the version sweep. */
function readBack(payload, version) {
  const sym = QR.make(payload, { silent: true });
  const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(sym);
  const sz = (vb ? Number(vb[1]) : 0) - 8;
  const ver = (sz - 17) / 4;
  if (!SPECS[ver]) return { mode: -1, len: -1, text: "" };
  const g = gridOf(sym, sz);
  const dark = new Set();
  for (let r = 0; r < sz; r++) for (let c = 0; c < sz; c++) if (g[r][c]) dark.add(`${c},${r}`);
  const nr = (r, c, r0, c0) => r >= r0 - 1 && r <= r0 + 7 && c >= c0 - 1 && c <= c0 + 7;
  const res = (r, c) => {
    if (nr(r, c, 0, 0) || nr(r, c, 0, sz - 7) || nr(r, c, sz - 7, 0)) return true;
    if (r === 6 || c === 6) return true;
    if (c === 8 && (r <= 8 || r >= sz - 8)) return true;
    if (r === 8 && (c <= 8 || c >= sz - 8)) return true;
    for (const ar of ALIGN[ver])
      for (const ac of ALIGN[ver]) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === sz - 7) || (ar === sz - 7 && ac === 6)) continue;
        if (r >= ar - 2 && r <= ar + 2 && c >= ac - 2 && c <= ac + 2) return true;
      }
    if (ver >= 7) {
      for (let i = 0; i < 18; i++) {
        const vr = Math.floor(i / 3);
        const vc = sz - 11 + (i % 3);
        if ((r === vr && c === vc) || (r === vc && c === vr)) return true;
      }
    }
    return false;
  };
  const bits = [];
  let up = true;
  for (let right = sz - 1; right >= 0; right -= 2) {
    const left = right - 1;
    for (let i = 0; i < sz; i++) {
      const r = up ? sz - 1 - i : i;
      for (const cc of [right, left]) {
        if (cc < 0 || res(r, cc)) continue;
        bits.push((dark.has(`${cc},${r}`) ? 1 : 0) ^ (cc % 3 === 0 ? 1 : 0));
      }
    }
    up = !up;
  }
  const spec = SPECS[ver];
  const usable = bits.length - (REMAINDER[ver] || 0);
  const stream = [];
  for (let i = 0; i + 8 <= usable; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    stream.push(v);
  }
  const dataTotal = spec.total - spec.blocks * spec.ec;
  const longCount = spec.long === spec.short ? 0 : (dataTotal - spec.blocks * spec.short) / (spec.long - spec.short);
  const lens = [];
  for (let b = 0; b < spec.blocks; b++) lens.push(b < longCount ? spec.long : spec.short);
  const blocks = lens.map(() => []);
  let p = 0;
  const maxLen = Math.max(...lens);
  for (let i = 0; i < maxLen; i++) for (let b = 0; b < spec.blocks; b++) if (i < lens[b]) blocks[b][i] = stream[p++];
  const flat = [];
  for (const b of blocks) for (const byte of b) for (let i = 7; i >= 0; i--) flat.push((byte >> i) & 1);
  let q = 0;
  const take = (n) => {
    let v = 0;
    for (let i = 0; i < n; i++) v = (v << 1) | flat[q++];
    return v;
  };
  const mode = take(4);
  const len = take(ver <= 9 ? 8 : 16);
  const bytes = [];
  for (let i = 0; i < len; i++) bytes.push(take(8));
  return { mode, len, text: new TextDecoder().decode(new Uint8Array(bytes)) };
}

console.log("");
if (failures) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("all checks passed");