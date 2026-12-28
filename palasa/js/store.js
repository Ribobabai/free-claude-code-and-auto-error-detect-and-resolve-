/* Palasa Mandal Portal — data layer.
 *
 * One localStorage object holds everything. Cross-tab sync uses BroadcastChannel
 * with a `storage`-event fallback, so the villager view and the leader's
 * assistant view talk to each other on the same device. A second *phone* talking
 * to the first needs a real backend; the screens stay the same when that lands.
 */
(() => {
  "use strict";

  const KEY = "palasa.v1";
  const CHANNEL_NAME = "palasa.sync";
  const listeners = new Set();

  function hasBroadcast() {
    return typeof BroadcastChannel === "function";
  }

  const channel = hasBroadcast() ? new BroadcastChannel(CHANNEL_NAME) : null;

  /* ---------- seed data ---------- */

  const desks = [
    { id: "revenue", te: "ఆదాయ శాఖ", en: "Revenue desk" },
    { id: "panchayat", te: "పంచాయతీ శాఖ", en: "Panchayat desk" },
    { id: "water", te: "నీటి శాఖ", en: "Water desk" },
    { id: "roads", te: "రోడ్ల శాఖ", en: "Roads desk" },
    { id: "power", te: "విద్యుత్ శాఖ", en: "Power desk" },
    { id: "education", te: "విద్యా శాఖ", en: "Education desk" },
    { id: "health", te: "ఆరోగ్య శాఖ", en: "Health desk" },
    { id: "safety", te: "మహిళా సురక్ష శాఖ", en: "Women's safety desk" },
    { id: "welfare", te: "పొదుపు శాఖ", en: "Welfare desk" },
  ];

  const people = [
    {
      id: "p-president",
      nameTe: "బ్రహ్మనర్తల గ్రామ ప్రతినిధి",
      nameEn: "Brahmanatharla Village Representative",
      desk: "panchayat",
      color: "#8a2b06",
      availability: [
        { day: 0, from: "10:00", to: "12:00", place: "పలాస మండల కార్యాలయం" },
        { day: 2, from: "10:00", to: "12:00", place: "పలాస మండల కార్యాలయం" },
        { day: 4, from: "16:00", to: "18:00", place: "గ్రామ ప్రజా సభ" },
      ],
    },
    {
      id: "p-agent",
      nameTe: "మండల న్యాయ వ్యవస్థాధికారి",
      nameEn: "Mandal Agent (the assistant)",
      desk: "revenue",
      color: "#0b4a7a",
      availability: [
        { day: 1, from: "11:00", to: "13:00", place: "మండల కార్యాలయం" },
        { day: 3, from: "11:00", to: "13:00", place: "మండల కార్యాలయం" },
      ],
    },
    {
      id: "p-sarpanch",
      nameTe: "పంచాయతీ అధ్యక్షురాలు",
      nameEn: "Sarpanch",
      desk: "panchayat",
      color: "#14562d",
      availability: [{ day: 5, from: "10:00", to: "13:00", place: "పంచాయతీ భవనం" }],
    },
    {
      id: "p-mro",
      nameTe: "మండల రెవన్యూ అధికారి",
      nameEn: "Mandal Revenue Officer",
      desk: "revenue",
      color: "#8a5b00",
      availability: [{ day: 2, from: "11:00", to: "14:00", place: "తహసీల్దారు కార్యాలయం" }],
    },
    {
      id: "p-vet",
      nameTe: "పశు వైద్యుడు",
      nameEn: "Veterinary Officer",
      desk: "welfare",
      color: "#0b4a7a",
      availability: [{ day: 1, from: "09:00", to: "12:00", place: "పశు వైద్య శాల" }],
    },
    {
      id: "p-angan",
      nameTe: "ఆంగన్‌వాడీ కేంద్రప్రముఖురాలు",
      nameEn: "Anganwadi Supervisor",
      desk: "welfare",
      color: "#96131b",
      availability: [{ day: 3, from: "10:00", to: "12:00", place: "ఆంగన్‌వాడీ కేంద్రం" }],
    },
  ];

  const topics = [
    { id: "t-road", te: "రోడ్లు", en: "Roads", desk: "roads" },
    { id: "t-water", te: "తాగునీరు", en: "Drinking water", desk: "water" },
    { id: "t-power", te: "కరెంట్‌/లైట్లు", en: "Power & street lights", desk: "power" },
    { id: "t-school", te: "పాఠశాల", en: "School", desk: "education" },
    { id: "t-health", te: "ఆరోగ్యం", en: "Health", desk: "health" },
    { id: "t-land", te: "భూమి / జాబితా", en: "Land & records", desk: "revenue" },
    { id: "t-pension", te: "పింఛన్‌/పథివీ ప్రయోజనాలు", en: "Pension & welfare", desk: "welfare" },
    { id: "t-drain", te: "కాలువలు / చెత్త", en: "Drains & sanitation", desk: "panchayat" },
    { id: "t-women", te: "మహిళా సురక్ష", en: "Women's safety", desk: "safety" },
    { id: "t-job", te: "పని / ఉద్యోగం", en: "Job or work", desk: "welfare" },
    { id: "t-crime", te: "నేరం / చట్టం", en: "Crime & legal", desk: "safety", crime: true },
    { id: "t-other", te: "ఇతర things", en: "Anything else", desk: "panchayat" },
  ];

  const villages = [
    "బ్రహ్మనర్తల (Brahmanatharla)",
    "పలాస (Palasa)",
    "నరసన్నపాలి (Narasannapalli)",
    "కరదిగం (Karadigam)",
    "పొట్నూరు (Potnuru)",
    "లక్ష్మీదేవిపేట (Laxmidevipeta)",
    "తెగడ (Tegada)",
    "కుంటమ్ (Kuntam)",
    "అనకపల్లి (Anakapalli)",
    "మూడుగుల వేంకటరామపురం (Moodugula)",
  ];

  const team = [
    {
      id: "m1",
      nameTe: "శ్రీమతి సాయి కుమారి",
      nameEn: "Smt. Sai Kumari",
      roleTe: "మహిళా సురక్ష సంఘ్ ప్రముఖురాలు",
      roleEn: "Women's Safety Team Lead",
      phone: "+91 90000 11111",
    },
    {
      id: "m2",
      nameTe: "శ్రీమతి రాజేశ్వరి",
      nameEn: "Smt. Rajeswari",
      roleTe: "కౌన్సెలర్",
      roleEn: "Counsellor",
      phone: "+91 90000 22222",
    },
    {
      id: "m3",
      nameTe: "శ్రీమతి లక్ష్మి",
      nameEn: "Smt. Lakshmi",
      roleTe: "గ్రామ స్వయంసేవకి",
      roleEn: "Village Volunteer",
      phone: "+91 90000 33333",
    },
  ];

  const businesses = [
    {
      id: "b1",
      nameTe: "శ్రీ లక్ష్మి స్నాన పదార్థాల దుకాణం",
      nameEn: "Sri Lakshmi Provisions",
      type: "దుకాణం / shop",
      rating: "good",
      improve: "రాత్రి 10 వరకు తెరిచి ఉంటే మంచిది — keep open till 10pm",
      jobs: [
        { id: "b1j1", title: "కౌంటర్ సహాయకుడు / counter helper", pay: "₹9,000 నెలకు / month", localFirst: true },
      ],
    },
    {
      id: "b2",
      nameTe: "వెంకటేశ్వర రైస్ మిల్",
      nameEn: "Venkateswara Rice Mill",
      type: "మిల్ / mill",
      rating: "slipping",
      improve: "కసరలు శుభ్రంగా ఉంచాలి — packing area needs cleaning",
      jobs: [
        { id: "b2j1", title: "లోడింగ్ కూలీ / loading worker", pay: "₹450 రోజుకు / per day", localFirst: true },
        { id: "b2j2", title: "స్టోర్ కీపర్ / store keeper", pay: "₹12,000 నెలకు / month", localFirst: false },
      ],
    },
    {
      id: "b3",
      nameTe: "పలాస కుండపు నీళ్లు",
      nameEn: "Palasa Water Cans",
      type: "నీళ్లు / water",
      rating: "ok",
      improve: "డెలివరీ సమయం పాటించాలి — deliver on time",
      jobs: [],
    },
    {
      id: "b4",
      nameTe: "సుజన రధ మెకానిక్ షెడ్",
      nameEn: "Sujan Auto Mechanic Shed",
      type: "మెకానిక్ / mechanic",
      rating: "good",
      improve: "స్పేర్ పార్టుల అండర్‌లైట్ పెట్టాలి — better lighting helps repairs",
      jobs: [
        { id: "b4j1", title: "షెడ్ సహాయకుడు / shed helper", pay: "₹8,000 నెలకు / month", localFirst: true },
      ],
    },
    {
      id: "b5",
      nameTe: "దుర్గ టైల్స్ & సనిలైట్",
      nameEn: "Durga Tiles & Sunlight",
      type: "నిర్మాణ సామగ్రి / building material",
      rating: "ok",
      improve: "ధరలు బోర్డు మీద రాయాలి — put prices on a board",
      jobs: [],
    },
  ];

  const chatSeed = [
    {
      id: "c1",
      kind: "text",
      body: "వార్డు 3 లో ఐదు రోజుల నుంచి తాగునీరు రావడం లేదు. పాపం పిల్లలు ఎదురు చూస్తున్నారు. No drinking water in ward 3 for 5 days.",
      village: "పలాస (Palasa)",
      createdAt: "2026-12-16T07:40:00.000Z",
      isProblem: true,
    },
    {
      id: "c2",
      kind: "text",
      body: "పాఠశాల బస్సు రూట్ మార్చారు. కొంత కుటుంబాలు దూరమైపోయారు. School bus route changed and some families are now far.",
      village: "నరసన్నపాలి (Narasannapalli)",
      createdAt: "2026-12-17T04:10:00.000Z",
      isProblem: true,
    },
    {
      id: "c3",
      kind: "emoji",
      body: "🎉🌾",
      village: "పలాస (Palasa)",
      createdAt: "2026-12-17T05:20:00.000Z",
      isProblem: false,
    },
    {
      id: "c4",
      kind: "text",
      body: "మండల కార్యాలయంలో క్యూరియస్ రిజిస్ట్రీ బాగా పనిచేస్తోంది. సూర్య కుమారి ఇచ్చిన సహాయానికి ధన్యవాదాలు. The counter registry at the mandal office is working well.",
      village: "కరదిగం (Karadigam)",
      createdAt: "2026-12-17T06:05:00.000Z",
      isProblem: false,
    },
  ];

  const boardSeed = [
    {
      id: "tk-seed-1",
      tokenNo: "P-0142",
      personId: "p-president",
      topicId: "t-water",
      text: "వార్డు 3 లో తాగునీటి పైపు పగలగంది. ఐదు రోజులుగా నీళ్లు రావడం లేదు. Ward 3 drinking water pipe is broken; no water for 5 days.",
      village: "పలాస (Palasa)",
      phone: "+91 90000 10001",
      status: "work",
      meToo: [11, 7, 3],
      createdAt: "2026-12-16T07:40:00.000Z",
      slotAt: "2026-12-19T04:30:00.000Z",
      crime: false,
      repVisit: false,
      channel: "text",
      history: [
        { at: "2026-12-16T07:40:00.000Z", te: "ఫిర్యాదు నమోదైంది", en: "Complaint registered" },
        { at: "2026-12-16T09:05:00.000Z", te: "నీటి శాఖకు అప్పగింపబడింది", en: "Sent to Water desk" },
        { at: "2026-12-17T03:15:00.000Z", te: "పని మొదలైంది — పైప్ తీసుకు వెళ్లారు", en: "Work started — pipe crew dispatched" },
      ],
    },
    {
      id: "tk-seed-2",
      tokenNo: "P-0143",
      personId: "p-president",
      topicId: "t-power",
      text: "పలాస మెయిన్ రోడ్‌లో 8 స్ట్రీట్ లైట్లు ఆఫ్. రాత్రి మహిళలు భయంతో నడవడం లేదు. 8 street lights off on Palasa main road; women are afraid to walk at night.",
      village: "పలాస (Palasa)",
      phone: "+91 90000 10002",
      status: "open",
      meToo: [22, 9, 5],
      createdAt: "2026-12-17T09:20:00.000Z",
      slotAt: "2026-12-19T10:30:00.000Z",
      crime: false,
      repVisit: false,
      channel: "text",
      history: [
        { at: "2026-12-17T09:20:00.000Z", te: "ఫిర్యాదు నమోదైంది", en: "Complaint registered" },
      ],
    },
    {
      id: "tk-seed-3",
      tokenNo: "P-0139",
      personId: "p-sarpanch",
      topicId: "t-road",
      text: "కుంట గ్రామానికి వెళ్లే రోడ్ కుళ్ళు నిండి ఉన్నాయి. బస్సు రావడం లేదు. The approach road to Kuntam is full of pits; the bus will not come.",
      village: "కుంట (Kuntam)",
      phone: "+91 90000 10003",
      status: "done",
      meToo: [14],
      createdAt: "2026-12-05T05:00:00.000Z",
      slotAt: "2026-12-06T04:30:00.000Z",
      crime: false,
      repVisit: false,
      channel: "text",
      history: [
        { at: "2026-12-05T05:00:00.000Z", te: "ఫిర్యాదు నమోదైంది", en: "Complaint registered" },
        { at: "2026-12-06T06:00:00.000Z", te: "కుళ్ళు నివరించారు", en: "Pits filled" },
        { at: "2026-12-07T04:00:00.000Z", te: "ముగిసింది — బస్సు రావడం మొదలైంది", en: "Done — bus service resumed" },
      ],
    },
  ];

  function seed() {
    return {
      version: 1,
      desks,
      people,
      topics,
      villages,
      team,
      businesses,
      chat: chatSeed,
      tickets: boardSeed,
      sos: [],
      cards: [],
      seq: 144,
    };
  }

  /* ---------- read / write ---------- */

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) {
        const fresh = seed();
        localStorage.setItem(KEY, JSON.stringify(fresh));
        return fresh;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !parsed.topics) {
        const fresh = seed();
        localStorage.setItem(KEY, JSON.stringify(fresh));
        return fresh;
      }
      // Fill in anything a newer seed added but this device never saw.
      const base = seed();
      for (const k of Object.keys(base)) {
        if (parsed[k] === undefined) parsed[k] = base[k];
      }
      if (parsed.seq === undefined) parsed.seq = base.seq;
      return parsed;
    } catch {
      const fresh = seed();
      try {
        localStorage.setItem(KEY, JSON.stringify(fresh));
      } catch {
        /* storage may be unavailable; in-memory only */
      }
      return fresh;
    }
  }

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked — the demo keeps working in memory */
    }
    broadcast();
  }

  function broadcast() {
    const msg = { at: Date.now() };
    if (channel) {
      try {
        channel.postMessage(msg);
      } catch {
        /* channel closed — fall through to storage event */
      }
    }
  }

  if (channel) {
    channel.onmessage = () => {
      for (const fn of listeners) fn();
    };
  }

  window.addEventListener("storage", (event) => {
    if (event.key === KEY) {
      for (const fn of listeners) fn();
    }
  });

  /* ---------- public API ---------- */

  function get() {
    return load();
  }

  function mutate(fn) {
    const state = load();
    const result = fn(state);
    save(state);
    if (window.PalasaApiStore) {
      window.PalasaApiStore.putState(state);
    }
    return result === undefined ? null : result;
  }

  async function refresh() {
    if (!window.PalasaApiStore) return false;
    const result = await window.PalasaApiStore.getState();
    if (!result.ok || !result.data || typeof result.data !== "object") return false;
    const current = load();
    const merged = { ...current, ...result.data };
    try {
      localStorage.setItem(KEY, JSON.stringify(merged));
    } catch {
      /* local cache remains optional */
    }
    for (const fn of listeners) fn();
    return true;
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function nextTokenNo(state) {
    state.seq = (state.seq || 144) + 1;
    return `P-${String(state.seq).padStart(4, "0")}`;
  }

  function deskOf(state, topicId) {
    const topic = state.topics.find((t) => t.id === topicId);
    const deskId = topic ? topic.desk : "panchayat";
    return {
      id: deskId,
      label:
        (state.desks.find((d) => d.id === deskId) || {
          te: "పంచాయతీ శాఖ",
          en: "Panchayat desk",
        }),
    };
  }

  const dayNames = [
    { day: 0, te: "ఆదివారం", en: "Sunday" },
    { day: 1, te: "సోమవారం", en: "Monday" },
    { day: 2, te: "మంగళవారం", en: "Tuesday" },
    { day: 3, te: "బుధవారం", en: "Wednesday" },
    { day: 4, te: "గురువారం", en: "Thursday" },
    { day: 5, te: "శుక్రవారం", en: "Friday" },
    { day: 6, te: "శనివారం", en: "Saturday" },
  ];

  function fmtDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso || "—";
    return dayNames[d.getDay()].te + " · " + d.toLocaleDateString("en-IN");
  }

  function fmtDateTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso || "—";
    const hh = d.getHours();
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ampm = hh < 12 ? "ఉదయం AM" : "మధ్యాహ్నం PM";
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    return `${dayNames[d.getDay()].te} ${d.toLocaleDateString("en-IN")} · ${h12}:${mm} ${ampm}`;
  }

  function timeAgo(iso) {
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return "";
    const secs = Math.floor((Date.now() - then) / 1000);
    if (secs < 60) return "ఇప్పుడే / just now";
    if (secs < 3600) return `${Math.floor(secs / 60)} నిమిషాల క్రితం / min ago`;
    if (secs < 86400) return `${Math.floor(secs / 3600)} గంటల క్రితం / hrs ago`;
    return `${Math.floor(secs / 86400)} రోజుల క్రితం / days ago`;
  }

  function resetAll() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    broadcast();
  }

  window.PalasaStore = {
    get,
    mutate,
    refresh,
    onChange,
    resetAll,
    nextTokenNo,
    deskOf,
    dayNames,
    fmtDate,
    fmtDateTime,
    timeAgo,
  };
})();