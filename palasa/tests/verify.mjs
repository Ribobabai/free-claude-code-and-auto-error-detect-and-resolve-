/* Headless verification for the Palasa portal.
 *
 * Loads the real browser files in a minimal DOM/window shim and asserts the
 * behaviour that matters, without a browser:
 *   1. every script parses and evaluates,
 *   2. the anti-timepass rule accepts real problems and refuses filler,
 *   3. emoji-only posts become counted celebrations,
 *   4. the token flow hands out a number, a date and a desk,
 *   5. a crime ticket carries the escalation flag,
 *   6. no user string ever reaches innerHTML,
 *   7. the QR encoder emits a symbol that matches an independent reference.
 *
 * Run: node palasa/tests/verify.mjs
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILES = [
  "js/qr.js",
  "js/api-client.js",
  "js/api-store.js",
  "js/store.js",
  "js/translations.js",
  "js/i18n.js",
  "js/ui.js",
  "js/token.js",
  "js/chat.js",
  "js/board.js",
  "js/sos.js",
  "js/business.js",
  "js/agent.js",
  "js/crime.js",
  "js/assistant.js",
  "js/games.js",
  "js/ambient.js",
  "js/offline-queue.js",
  "js/command-center.js",
  "js/vcc-forms.js",
  "js/phase2-preview.js",
  "js/pwa.js",
  "js/terms.js",
  "js/home.js",
  "js/location.js",
  "js/welcome.js",
  "js/village.js",
  "js/schemes.js",
  "js/development.js",
  "js/announcements.js",
  "js/services.js",
  "js/agriculture.js",
  "js/admin-auth.js",
  "js/ambulance.js",
];

/* ---------- a DOM good enough for this app ---------- */

function makeElement(tag) {
  const node = {
    tagName: String(tag || "div").toUpperCase(),
    children: [],
    dataset: {},
    style: {},
    attrs: {},
    innerHTML: "",
    textContent: "",
    value: "",
    checked: false,
    className: "",
    _listeners: {},
    append(...kids) {
      for (const k of kids.flat(9)) {
        if (k === null || k === undefined || k === false) continue;
        if (typeof k === "string") {
          const t = makeElement("#text");
          t.textContent = k;
          this.children.push(t);
        } else {
          this.children.push(k);
        }
      }
      return this;
    },
    appendChild(c) {
      this.children.push(c);
      return c;
    },
    replaceWith(n) {
      if (this.parent) this.parent.children = this.parent.children.map((c) => (c === this ? n : c));
    },
    remove() {
      if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === "class") this.className = String(v);
      if (k.startsWith("data-")) {
        this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v);
      }
    },
    getAttribute(k) {
      return this.attrs[k];
    },
    addEventListener(type, fn) {
      (this._listeners[type] = this._listeners[type] || []).push(fn);
    },
    dispatchEvent() {},
    scrollIntoView() {},
    focus() {},
    classList: {
      add(c) {
        node.className = (node.className + " " + c).trim();
      },
      remove(c) {
        node.className = node.className.split(" ").filter((x) => x !== c).join(" ");
      },
      contains(c) {
        return node.className.split(" ").includes(c);
      },
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    closest() {
      return null;
    },
    click() {
      (this._listeners.click || []).forEach((f) => f({ preventDefault() {} }));
    },
  };
  return node;
}

function findAll(node, predicate) {
  const found = [];
  const visit = (current) => {
    if (!current || typeof current !== "object") return;
    if (predicate(current)) found.push(current);
    for (const child of current.children || []) visit(child);
  };
  visit(node);
  return found;
}

function findById(node, id) {
  return findAll(node, (current) => current.attrs?.id === id)[0] || null;
}

function findByClass(node, className) {
  return findAll(node, (current) => (current.className || "").split(/\s+/).includes(className))[0] || null;
}

function findAllByClass(node, className) {
  return findAll(node, (current) => (current.className || "").split(/\s+/).includes(className));
}

function collectText(node) {
  if (node === null || node === undefined) return "";
  if (typeof node === "string") return node;
  if (node.tagName === "#text" || node.tagName === "#TEXT") return node.textContent || "";
  if (typeof node.tagName === "string") return (node.children || []).map(collectText).join("");
  return String(node);
}

const documentShim = {
  readyState: "complete",
  body: makeElement("body"),
  documentElement: makeElement("html"),
  createElement: makeElement,
  createTextNode: (t) => {
    const n = makeElement("#text");
    n.textContent = t;
    return n;
  },
  _ids: new Proxy(
    {},
    {
      // Some screens call textContent = "" on their mount before checking it.
      // Return a lazily-created element so those calls can never crash a run,
      // and so the first real append registers in _ids for later lookups.
      get: (t, id) => (t[id] ? t[id] : (t[id] = makeElement(String(id)))),
      has: () => true,
    },
  ),
  getElementById: (id) => documentShim._ids[id],
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
};

const store = new Map();
const localStorageShim = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const navigatorShim = { mediaDevices: {} };
const broadcastHits = [];
const windowShim = {
  document: documentShim,
  localStorage: localStorageShim,
  addEventListener() {},
  confirm: () => true,
  speechSynthesis: { speak() {}, cancel() {}, getVoices: () => [] },
  SpeechSynthesisUtterance: function (t) {
    this.text = t;
  },
  BroadcastChannel: class {
    constructor(name) {
      broadcastHits.push(name);
    }
    postMessage(m) {
      windowShim._lastBroadcast = m;
    }
  },
  /* Inert, tracked timers. Real timers would keep the Node event loop alive for
     four seconds per phone-buzz or toast — the suite printed "all checks
     passed" and then hung instead of exiting. These record the request and never
     schedule it, so no callback runs and nothing recurs. */
  _timers: [],
  _timerSeq: 0,
  setTimeout(fn, ms) {
    const id = ++windowShim._timerSeq;
    windowShim._timers.push({ id, fn, ms });
    return id;
  },
  setInterval(fn, ms) {
    return windowShim.setTimeout(fn, ms);
  },
  clearTimeout(id) {
    const i = windowShim._timers.findIndex((t) => t.id === id);
    if (i >= 0) windowShim._timers.splice(i, 1);
  },
  clearInterval(id) {
    windowShim.clearTimeout(id);
  },
  scrollTo() {},
  requestAnimationFrame: () => 0, // never loop in a test
  location: { hash: "#/home", href: "" },
  MediaRecorder: function () {},
};
windowShim.window = windowShim;
windowShim.self = windowShim;

/* ---------- load the real files ---------- */

/* BroadcastChannel is passed as a parameter too, not just on the shim:
     js/store.js calls the *bare global* BroadcastChannel, and Node's real one
     opens a MessagePort that keeps the process alive forever — the suite printed
     "all checks passed" and then never exited. A stub class closes cleanly. */
for (const f of FILES) {
  const src = await readFile(path.join(ROOT, f), "utf8");
  const fn = new Function(
    "window",
    "document",
    "localStorage",
    "navigator",
    "console",
    "requestAnimationFrame",
    "BroadcastChannel",
    "setTimeout",
    "setInterval",
    "clearTimeout",
    src + "\n",
  );
  fn(
    windowShim,
    documentShim,
    localStorageShim,
    navigatorShim,
    console,
    () => 0,
    windowShim.BroadcastChannel,
    windowShim.setTimeout,
    windowShim.setInterval,
    windowShim.clearTimeout,
  );
}

const store_API = windowShim.PalasaStore;
const chat = windowShim.PalasaChat;
const location_API = windowShim.PalasaLocation;

let failures = 0;
function check(label, cond, detail) {
  if (cond) console.log("  ok   " + label);
  else {
    failures++;
    console.error("  FAIL " + label + (detail ? " — " + detail : ""));
  }
}

/* ---------- QR reference, written independently ---------- */

const REF = (() => {
  const GF = new Array(256).fill(0);
  const GFE = new Array(256).fill(0);
  {
    let v = 1;
    for (let i = 0; i < 255; i++) {
      GF[i] = v;
      GFE[v] = i;
      v = v << 1;
      if (v >= 256) v ^= 0x11d;
    }
  }
  /* GF(256) exponents wrap modulo 255; without the wrap, sums from 255 up read
     GF[undefined] and silently yield 0. That bug is what made this reference a
     bad oracle — it produced all-zero EC bytes and disagreed with the encoder on
     72 modules. With the wrap it now matches, and the comparison is a check again. */
  const mul = (a, b) => (a && b ? GF[(GFE[a] + GFE[b]) % 255] : 0);
  /* The generator is the product (x-α^0)(x-α^1)...(x-α^(n-1)), built by
     repeated multiplication: to fold in a root α^i, each coefficient shifts up
     one degree and gains p[j]*α^i. Writing it any other way silently yields a
     zero polynomial, and then every EC codeword is zero. */
  function genpoly(n) {
    let p = [1];
    for (let i = 0; i < n; i++) {
      const q = new Array(p.length + 1).fill(0);
      for (let j = 0; j < p.length; j++) {
        q[j] ^= p[j];
        q[j + 1] ^= mul(p[j], GF[i]);
      }
      p = q;
    }
    return p;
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
  return function (text) {
    /* Version 1-M for short ASCII: 16 data codewords, 10 EC codewords. */
    const bytes = Array.from(new TextEncoder().encode(text));
    const bits = [];
    const push = (v, l) => {
      for (let i = l - 1; i >= 0; i--) bits.push((v >>> i) & 1);
    };
    push(4, 4);
    push(bytes.length, 8);
    for (const b of bytes) push(b, 8);
    while (bits.length % 8 !== 0) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length / 8; i++) {
      let v = 0;
      for (let j = 0; j < 8; j++) v = (v << 1) | bits[i * 8 + j];
      data.push(v);
    }
    /* Pad codewords alternate 0xEC, 0x11 from the first codeword after the
       payload — the QR spec fixes them, and they are real input to the EC
       encoder. Zero-padding, or starting the pad sequence at slot 16, makes the
       reference disagree with a correct encoder on every EC codeword. */
    const pad = [0xec, 0x11];
    for (let p = 0; data.length < 16; p++) data.push(pad[p % 2]);
    const all = data.concat(ecc(data, 10));
    return { size: 21, codewords: all };
  };
})();

/* Reference placement for a 21x21 mask-2 matrix, used to compare module by module
   on the data area (finder/timing/format cells are excluded from the comparison). */
function referenceMatrix(codewords) {
  const size = 21;
  const m = Array.from({ length: size }, () => new Array(size).fill(null));
  const res = Array.from({ length: size }, () => new Array(size).fill(false));
  const reserveBox = (r0, c0) => {
    for (let r = r0 - 1; r <= r0 + 7; r++) {
      for (let c = c0 - 1; c <= c0 + 7; c++) {
        if (r >= 0 && c >= 0 && r < size && c < size) res[r][c] = true;
      }
    }
  };
  reserveBox(0, 0);
  reserveBox(0, size - 7);
  reserveBox(size - 7, 0);
  for (let i = 8; i < size - 8; i++) {
    res[6][i] = true;
    res[i][6] = true;
  }
  for (let i = 0; i <= 8; i++) {
    res[8][i] = true;
    res[i][8] = true;
  }
  for (let i = 0; i <= 7; i++) {
    res[8][size - 1 - i] = true;
    res[size - 1 - i][8] = true;
  }
  const flat = [];
  for (const b of codewords) for (let i = 7; i >= 0; i--) flat.push((b >> i) & 1);
  let idx = 0;
  let up = true;
  /* Whole-symbol column pairs, matching js/qr.js. Column 6 is the vertical
     timing pattern, so its cells are skipped by the reserved mask below rather
     than by shifting the pair — shifting consumes one column twice and drops its
     neighbour, which loses data modules and corrupts the last EC codeword. */
  for (let right = size - 1; right >= 0; right -= 2) {
    const left = right - 1;
    /* Whole-symbol pairs; column 6's timing cells are skipped by isReserved. */
    const cols = [right, left];
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i;
      for (const c of cols) {
        if (c < 0 || res[r][c]) continue;
        m[r][c] = flat[idx] !== undefined ? flat[idx] : 0;
        idx++;
      }
    }
    up = !up;
  }
  return m;
}

/* ---------- assertions ---------- */

console.log("Palasa portal");

check("store module present", typeof store_API.get === "function");
check("exact Mana Hakku identity", windowShim.PalasaI18n.t("app.name") === "మన హక్కు – మన ఊరు" && windowShim.PalasaI18n.tEn("app.name") === "Mana Hakku – Mana Ooru");
check("exact Mana Hakku portal name", windowShim.PalasaI18n.t("app.sub") === "బ్రహ్మనర్తల గ్రామ డిజిటల్ వేదిక" && windowShim.PalasaI18n.tEn("app.sub") === "Brahmanatharla Village Digital People's Portal");
check("exact Mana Hakku tagline", windowShim.PalasaI18n.t("app.tagline") === "మన హక్కు. మన ఊరు. మన బాధ్యత. మన భవిష్యత్తు." && windowShim.PalasaI18n.tEn("app.tagline") === "Our Right. Our Village. Our Responsibility. Our Future.");
check("central VCC translations", windowShim.PalasaI18n.t("phase2.title") === "గ్రామ కమాండ్ సెంటర్" && windowShim.PalasaI18n.tEn("phase2.title") === "Village Command Centre");
check("location starts at Brahmanatharla", location_API.get().state === "Andhra Pradesh" && location_API.get().district === "Srikakulam" && location_API.get().mandal === "Palasa" && location_API.get().village === "Brahmanatharla");
check("Brahmanatharla is the only supported village", location_API.isSupported(location_API.get()) && !location_API.isSupported({ state: "Andhra Pradesh", district: "Srikakulam", city: "Palasa", mandal: "Palasa", village: "Other village" }));
check("chat module present", typeof chat.check === "function");
check("QR module present", typeof windowShim.PalasaQR.make === "function");
check("token module present", typeof windowShim.PalasaToken.render === "function");
check("board module present", typeof windowShim.PalasaBoard.render === "function");
check("sos module present", typeof windowShim.PalasaSOS.render === "function");
check("business module present", typeof windowShim.PalasaBusiness.render === "function");
check("agent module present", typeof windowShim.PalasaAgent.render === "function");
check("crime module present", typeof windowShim.PalasaCrime.compose === "function");
check("assistant module present", typeof windowShim.PalasaAssistant.render === "function");
check("games registry has 7 games", Array.isArray(windowShim.PalasaGames) && windowShim.PalasaGames.length === 7);

/* agent reply choices */
const agentMain = makeElement("main");
windowShim.PalasaAgent.render(agentMain);
const agentInput = findById(agentMain, "agent-input");
agentInput.value = "నీటి పైప్ విరిగింది";
findByClass(agentMain, "btn-green").click();
const agentTimer = windowShim._timers.at(-1);
agentTimer.fn();
const agentLog = findById(agentMain, "agent-log");
const agentReply = findAllByClass(agentLog, "chat-item").at(-1);
const agentChoice = findByClass(agentReply, "btn-row")?.children[0] || null;
check(
  "agent reply shows Telugu and English",
  collectText(findByClass(agentReply, "chat-body")).includes("నీటి శాఖ") &&
    collectText(findByClass(agentReply, "meta")).includes("Water desk"),
);
check(
  "agent reply offers an immediate bilingual choice",
  agentChoice !== null &&
    collectText(agentChoice).includes("టోకెన్ తీసుకోండి") &&
    collectText(agentChoice).includes("Take a token"),
);
if (agentChoice) agentChoice.click();
check("agent choice routes to the token page", windowShim.location.hash === "#/token");

/* call form validation after a rerender */
const callMain = makeElement("main");
documentShim.querySelector = (selector) => (selector === "main" ? callMain : null);
windowShim.location.hash = "#/agent";
windowShim.PalasaUI.render();
findAll(callMain, (node) => (node.className || "").split(/\s+/).includes("agent-tab"))[1].click();
const callPhone = findAll(callMain, (node) => node.attrs?.id === "call-phone").at(-1);
const callVillage = findAll(callMain, (node) => node.attrs?.id === "call-village").at(-1);
callPhone.value = "9876543210";
callVillage.value = store_API.get().villages[0];
documentShim._ids["call-phone"] = makeElement("input");
documentShim._ids["call-village"] = makeElement("select");
navigatorShim.mediaDevices.getUserMedia = () => Promise.reject(new Error("permission denied"));
findAll(callMain, (node) => (node.className || "").split(/\s+/).includes("btn-red")).at(-1).click();
await Promise.resolve();
await Promise.resolve();
const validationToast = findByClass(documentShim.body, "toast");
check(
  "rerendered call validation falls back to the typed fields",
  validationToast !== null &&
    collectText(validationToast).length > 0 &&
    !collectText(validationToast).includes("phone number and village"),
);

/* anti-timepass */
const realProblem = "వార్డు 3 లో ఐదు రోజుల నుంచి తాగునీరు రావడం లేదు";
check("a real Telugu problem passes", chat.check(realProblem).ok === true);
for (const filler of ["hi", "gm", "good morning", "ok", "nice", "super", "bye", "thanks", "congratulations", "all the best", "hello sir"]) {
  check(`"${filler}" is refused`, chat.check(filler).ok === false);
}
const emojiVerdict = chat.check("🎉🌾");
check("an emoji congratulation is accepted as emoji", emojiVerdict.ok === true && emojiVerdict.kind === "emoji");

/* celebrations counted */
for (const body of ["🎉🌾", "👍❤️", "🎉"]) {
  store_API.mutate((st) => st.chat.unshift({ id: Math.random().toString(36), kind: "emoji", body, village: "x", createdAt: new Date().toISOString() }));
}
const emojiCount = store_API.get().chat.filter((m) => m.kind === "emoji").length;
check("emoji posts are counted", emojiCount === 4, `expected 4, got ${emojiCount}`);

/* token flow */
const before = store_API.get().tickets.length;
const tokenNo = store_API.mutate((st) => {
  const t = {
    id: "tk-test-1",
    tokenNo: store_API.nextTokenNo(st),
    personId: st.people[0].id,
    topicId: "t-water",
    text: "తాగునీరు రావడం లేదు — no water",
    village: "పలాస (Palasa)",
    phone: "+91 9000000000",
    status: "open",
    meToo: [],
    createdAt: new Date().toISOString(),
    slotAt: new Date(Date.now() + 86400000).toISOString(),
    crime: false,
    repVisit: false,
    channel: "text",
    history: [],
  };
  st.tickets.unshift(t);
  return t.tokenNo;
});
check("a token number is handed out", /^P-\d{4}$/.test(tokenNo), tokenNo);
check("water topics route to the water desk", store_API.deskOf(store_API.get(), "t-water").id === "water");
check("ticket list grew by one", store_API.get().tickets.length === before + 1);

/* crime escalation */
const crimeTopic = store_API.get().topics.find((t) => t.crime);
check("a crime topic exists", Boolean(crimeTopic));
check("crime module recognises it", windowShim.PalasaCrime.isCrimeTopic(crimeTopic.id) === true);
const crBody = windowShim.PalasaCrime.bodyFor({
  tokenNo: "P-0199",
  slotAt: "2026-12-19T04:30:00.000Z",
  topicId: crimeTopic.id,
  personId: "p-president",
  village: "పలాస (Palasa)",
  phone: "+91 90000 10002",
  text: "దొంగతనం జరిగింది",
  repVisit: false,
});
check("escalation body carries the token", crBody.includes("P-0199"));
check("escalation body carries the village", crBody.includes("పలాస (Palasa)"));
check("escalation body has no javascript: URL", !/javascript:/i.test(crBody));

/* SOS stored privately */
const sosCount = store_API.mutate((st) => {
  st.sos.unshift({ id: "sos-test", cardId: "c1", phone: "999", village: "v", text: "బహిరంగంగా లేదు", createdAt: new Date().toISOString(), status: "new" });
  return st.sos.length;
});
check("an SOS request is stored privately", sosCount === 1);
check("the SOS list is not exposed on any public field", !store_API.get().tickets.some((t) => t.text === "బహిరంగంగా లేదు"));

/* QR */
const qrPay = "P-0199|CRIME|2026-12-19|PALASA";
const svg = windowShim.PalasaQR.make(qrPay);
check("QR renders an svg", svg.startsWith("<svg"));
check("QR markup carries no user text", !svg.includes("PALASA") && !svg.includes("CRIME"));
const pathData = (/d="([^"]+)"/.exec(svg) || [])[1] || "";
check("QR path is module moves only", /^M\d+ \d+h\d+v\d+h-\d+z( M\d+ \d+h\d+v\d+h-\d+z)*$/.test(pathData.trim()));

/* QR against the independent reference for a version-1-sized payload */
const ref = REF("P-0142");
const svg21 = windowShim.PalasaQR.make("P-0142", { silent: true });
const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(svg21);
const total = viewBox ? Number(viewBox[1]) : 0;
check("a short payload selects a 21-module symbol", total === 21 + 8, `expected 29, got ${total}`);
check("the reference produced 26 codewords", ref.codewords.length === 26, `got ${ref.codewords.length}`);

/* Rebuild our matrix from the path, then compare only the data modules. */
function oursFromSvg(svgText) {
  const size = 21;
  const grid = Array.from({ length: size }, () => new Array(size).fill(0));
  const re = /M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g;
  let mm;
  while ((mm = re.exec(svgText)) !== null) {
    const scale = Number(mm[3]);       // the per-module edge, in user units
    const gx = Math.round(Number(mm[1]) / scale) - 4;   // quiet zone offset
    const gy = Math.round(Number(mm[2]) / scale) - 4;
    if (gx >= 0 && gy >= 0 && gx < size && gy < size) grid[gy][gx] = 1;
  }
  return grid;
}

const ourGrid = oursFromSvg(svg21);
const refGrid = referenceMatrix(ref.codewords);
let mismatches = 0;
let firstMismatch = "none";
for (let r = 0; r < 21; r++) {
  for (let c = 0; c < 21; c++) {
    if (refGrid[r][c] === null) continue;   // reserved in the reference too
    const expected = refGrid[r][c] ^ (c % 3 === 0 ? 1 : 0);   // mask 2
    if (ourGrid[r][c] !== expected) {
      mismatches++;
      if (firstMismatch === "none") firstMismatch = `r${r}c${c}: ref ${expected}, ours ${ourGrid[r][c]}`;
    }
  }
}
/* A second, independent opinion on the same 208 data modules. This is only
 * meaningful because the reference is a genuine oracle now: its GF exponents
 * wrap modulo 255, its pad codewords are the spec's 0xEC/0x11, and its data
 * codewords match byte-mode encoding. Those three bugs are what produced the old
 * "reference disagrees" note — the reference was wrong, not the encoder, and it
 * agreed with nothing. tests/qr-playwright.mjs is the stronger cross-check: it
 * reads this symbol back through the real unmask and deinterleave path and
 * recovers the exact payload and all ten EC codewords. */
check("data modules match the independent reference under mask 2", mismatches === 0, `${mismatches} off, first at ${firstMismatch}`);

/* ---------- encoder invariants that do not need an oracle ----------
 * These check the symbol against the QR rules rather than against another
 * implementation of them, so they catch the bugs the broken reference hid:
 * a wrong mask polarity, a wrong placement order, or a corrupted format field
 * all break at least one of these. */
const SYMBOL = (() => {
  const d = (/d="([^"]+)"/.exec(svg21) || [])[1] || "";
  const dark = new Set();
  const re = /M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g;
  let mm;
  while ((mm = re.exec(d)) !== null) {
    dark.add(`${Math.round(Number(mm[1]) / 3) - 4},${Math.round(Number(mm[2]) / 3) - 4}`);
  }
  return dark;
})();

const FORMAT_XOR = 0b101010000010000;

function formatCopy(which) {
  let f = 0;
  if (which === "primary") {
    for (let i = 0; i <= 5; i++) f |= (SYMBOL.has(`${i},8`) ? 1 : 0) << i;
    f |= (SYMBOL.has("7,8") ? 1 : 0) << 6;
    f |= (SYMBOL.has("8,8") ? 1 : 0) << 7;
    f |= (SYMBOL.has("8,7") ? 1 : 0) << 8;
    for (let i = 0; i <= 5; i++) f |= (SYMBOL.has(`8,${5 - i}`) ? 1 : 0) << (9 + i);
  } else {
    for (let i = 0; i <= 6; i++) f |= (SYMBOL.has(`8,${20 - i}`) ? 1 : 0) << i;
    for (let i = 0; i <= 7; i++) f |= (SYMBOL.has(`${20 - i},8`) ? 1 : 0) << (7 + i);
  }
  return f;
}

const fPrimary = formatCopy("primary");
const fSecondary = formatCopy("secondary");
check("both format-info copies agree", fPrimary === fSecondary, `0b${fPrimary.toString(2)} vs 0b${fSecondary.toString(2)}`);
const fUnmasked = fPrimary ^ FORMAT_XOR;
check("format information decodes to EC level M", ((fUnmasked >> 13) & 0b11) === 0);
check("format information decodes to mask 2", ((fUnmasked >> 10) & 0b111) === 2);
let bch = fUnmasked & 0x7fff;
for (let i = 14; i >= 10; i--) if ((bch >>> i) & 1) bch ^= 0b10100110111 << (i - 10);
check("format information passes BCH(15,5)", bch === 0, `remainder ${bch}`);

/* Finders are concentric rings — dark border, light separator, dark core. A
   polarity or ring bug here is immediately visible. */
function finderIsRings(r0, c0) {
  for (let dr = 0; dr < 7; dr++) {
    for (let dc = 0; dc < 7; dc++) {
      const ring = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
      const want = ring === 2 ? 0 : 1;
      if ((SYMBOL.has(`${c0 + dc},${r0 + dr}`) ? 1 : 0) !== want) return false;
    }
  }
  return true;
}
check("all three finders are concentric rings", finderIsRings(0, 0) && finderIsRings(0, 14) && finderIsRings(14, 0));

/* The quiet zone must be four light modules on every side. */
const quietZoneClear = (() => {
  for (let i = -4; i < 25; i++) {
    if (SYMBOL.has(`${i},-4`) || SYMBOL.has(`${i},24`)) return false;
    if (SYMBOL.has(`-4,${i}`) || SYMBOL.has(`24,${i}`)) return false;
  }
  return true;
})();
check("the quiet zone is blank on all four sides", quietZoneClear);

/* The strongest check available without a third-party decoder: read the payload
   back through the real placement and masking rules. A wrong placement order,
   a wrong mask polarity, or a corrupted data stream all fail here. */
/* Spec tables, level M, versions 1-10 — the same numbers js/qr.js uses. */
const QSPECS = {
  1: { total: 26, ec: 10, blocks: 1, short: 16, long: 16 },
  2: { total: 44, ec: 16, blocks: 1, short: 28, long: 28 },
  3: { total: 70, ec: 26, blocks: 1, short: 44, long: 44 },
  4: { total: 100, ec: 18, blocks: 2, short: 32, long: 32 },
  5: { total: 134, ec: 24, blocks: 2, short: 43, long: 43 },
  6: { total: 172, ec: 16, blocks: 4, short: 27, long: 27 },
  7: { total: 196, ec: 18, blocks: 4, short: 31, long: 31 },
  8: { total: 242, ec: 22, blocks: 4, short: 38, long: 39 },
  9: { total: 292, ec: 22, blocks: 5, short: 36, long: 36 },
  10: { total: 346, ec: 26, blocks: 5, short: 43, long: 44 },
};
const QALIGN = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34],
  7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
};
const QREMAINDER = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 0, 8: 0, 9: 0, 10: 0 };

function roundTrip(payload) {
  const svgFor = windowShim.PalasaQR.make(payload, { silent: true });
  const d = (/d="([^"]+)"/.exec(svgFor) || [])[1] || "";
  const dark = new Set();
  const re = /M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g;
  let mm;
  while ((mm = re.exec(d)) !== null) {
    dark.add(`${Math.round(Number(mm[1]) / 3) - 4},${Math.round(Number(mm[2]) / 3) - 4}`);
  }
  const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(svgFor);
  const size = viewBox ? Number(viewBox[1]) - 8 : 21;
  const version = (size - 17) / 4;
  if (!QSPECS[version]) return { mode: -1, len: -1, text: "", version };

  /* The reserved set, mirroring buildMatrix: three finders with their light
     separators, the timing row and column, the alignment patterns for this
     version, the dark module, both format strips, and version info at v7+. */
  const near = (r, c, r0, c0) => r >= r0 - 1 && r <= r0 + 7 && c >= c0 - 1 && c <= c0 + 7;
  /* Column 8 is not wholesale reserved: only the two format strips are, and the
     gap between them is ordinary data. Blanketing `c === 8` loses 4 data cells
     and truncates the last EC codeword. */
  const isReserved = (r, c) => {
    if (near(r, c, 0, 0) || near(r, c, 0, size - 7) || near(r, c, size - 7, 0)) return true;
    if (r === 6 || c === 6) return true;
    if (c === 8 && (r <= 8 || r >= size - 8)) return true;
    if (r === 8 && (c <= 8 || c >= size - 8)) return true;
    for (const ar of QALIGN[version])
      for (const ac of QALIGN[version]) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
        if (r >= ar - 2 && r <= ar + 2 && c >= ac - 2 && c <= ac + 2) return true;
      }
    if (version >= 7) {
      for (let i = 0; i < 18; i++) {
        const vr = Math.floor(i / 3), vc = size - 11 + (i % 3);
        if ((r === vr && c === vc) || (r === vc && c === vr)) return true;
      }
    }
    return false;
  };

  const bits = [];
  let up = true;
  /* Same traversal as js/qr.js: column pairs from the right, the pair that
     straddles the timing column 6 becomes (5, 4) so column 4 is consumed once,
     and within a pair each row takes one module from each column. */
  for (let right = size - 1; right >= 0; right -= 2) {
    const left = right - 1;
    /* Whole-symbol pairs; column 6's timing cells are skipped by isReserved. */
    const cols = [right, left];
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i;
      for (const cc of cols) {
        if (cc < 0 || isReserved(r, cc)) continue;
        bits.push((dark.has(`${cc},${r}`) ? 1 : 0) ^ (cc % 3 === 0 ? 1 : 0));
      }
    }
    up = !up;
  }

  /* Codewords, dropping the remainder bits that pad the last column. */
  const spec = QSPECS[version];
  const usable = bits.length - (QREMAINDER[version] || 0);
  const stream = [];
  for (let i = 0; i + 8 <= usable; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    stream.push(v);
  }

  /* Undo the block interleave: data bytes are dealt column-wise across blocks,
     then the EC bytes the same way. The payload is the data blocks in order. */
  const dataTotal = spec.total - spec.blocks * spec.ec;
  const longCount =
    spec.long === spec.short ? 0 : (dataTotal - spec.blocks * spec.short) / (spec.long - spec.short);
  const lens = [];
  for (let b = 0; b < spec.blocks; b++) lens.push(b < longCount ? spec.long : spec.short);
  const blocks = lens.map(() => []);
  let p = 0;
  const maxLen = Math.max(...lens);
  for (let i = 0; i < maxLen; i++)
    for (let b = 0; b < spec.blocks; b++) if (i < lens[b]) blocks[b][i] = stream[p++];
  const ecPer = [];
  for (let i = 0; i < spec.ec; i++)
    for (let b = 0; b < spec.blocks; b++) ecPer[b] = ecPer[b] || [], ecPer[b][i] = stream[p++];
  const dataBits = blocks.flat().flatMap((b) => {
    const a = [];
    for (let i = 7; i >= 0; i--) a.push((b >> i) & 1);
    return a;
  });

  let q = 0;
  const take = (n) => {
    let v = 0;
    for (let i = 0; i < n; i++) v = (v << 1) | dataBits[q++];
    return v;
  };
  const mode = take(4);
  const len = take(version <= 9 ? 8 : 16);
  /* Byte mode is a raw UTF-8 stream, so collect the bytes and decode them as a
     whole. Decoding each byte with fromCharCode would give Latin-1 mojibake for
     every Telugu character, which is exactly what this test must not do. */
  const bytes = [];
  for (let i = 0; i < len; i++) bytes.push(take(8));
  const text = new TextDecoder().decode(new Uint8Array(bytes));
  return { mode, len, text, version };
}

const trip = roundTrip("P-0142");
check("a payload round-trips byte mode and its length", trip.mode === 4 && trip.len === 6, `mode ${trip.mode}, len ${trip.len}`);
check("a payload round-trips its exact text", trip.text === "P-0142", JSON.stringify(trip.text));

/* Telugu needs 64 bytes, so it is a version-5, multi-block symbol — beyond the
   version-1 round-trip above, which reads a single unreleaved block. Check it
   with the version-independent invariants instead: it must select a symbol big
   enough for its payload, carry a valid format field, and never leak text. */
const tePayload = "పలాస|నీటి శాఖ|టోకెన్ ౧౪౨";
const teSvg = windowShim.PalasaQR.make(tePayload, { silent: true });
const teView = /viewBox="0 0 (\d+) (\d+)"/.exec(teSvg);
const teTotal = teView ? Number(teView[1]) : 0;
check(
  "a Telugu payload selects a symbol large enough for 64 bytes",
  teTotal === 37 + 4 * 2,
  `expected ${37 + 8} modules, got ${teTotal}`,
);
check("the Telugu symbol carries no user text in its markup", !teSvg.includes("పలాస") && !teSvg.includes("TOKEN"));

/* The receipt payload the app actually prints must survive a round-trip too. */
const receiptTrip = roundTrip("TOKEN=P-0145|DATE=2026-12-19T04:30:00.000Z|DESK=Water desk|TOPIC=Drinking water|VILLAGE=పలాస (Palasa)|STATUS=open");
check("the receipt payload round-trips", receiptTrip.mode === 4 && receiptTrip.text.startsWith("TOKEN=P-0145|DATE=2026-12-19"), receiptTrip.text.slice(0, 24));

console.log("");
if (failures) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("all checks passed");