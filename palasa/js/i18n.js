/* Bilingual strings + read-aloud. Telugu first, English second — both are always
 * shown; the audio is there for people who speak Telugu but do not read it.
 *
 * Read-aloud uses the phone's own voice (SpeechSynthesis). When the phone has no
 * Telugu voice installed it falls back to English, and when speech is missing
 * entirely the buttons simply stay quiet rather than throwing. */
(() => {
  "use strict";

  const STRINGS = {
    "app.name": ["మన హక్కు – మన ఊరు", "Mana Hakku – Mana Ooru"],
    "app.sub": ["బ్రహ్మనర్తల గ్రామ డిజిటల్ వేదిక", "Brahmanatharla Village Digital People's Portal"],
    "app.tagline": ["మన హక్కు. మన ఊరు. మన బాధ్యత. మన భవిష్యత్తు.", "Our Right. Our Village. Our Responsibility. Our Future."],
    "nav.home": ["ముంగిల ఇల్లు", "Home"],
    "nav.speak": ["చదివి వినిపించు", "Read this aloud"],

    "home.title": ["మన హక్కు – మన ఊరు", "Mana Hakku – Mana Ooru"],
    "home.sub": ["మన హక్కు. మన ఊరు. మన బాధ్యత. మన భవిష్యత్తు.", "Our Right. Our Village. Our Responsibility. Our Future."],

    "tile.token.t": ["టోకెన్ తీసుకోండి", "Get a meeting token"],
    "tile.token.h": ["ఎవరినైనా ఎంచుకోండి, సమయం పొందండి", "Pick a person, get a day and time"],
    "tile.chat.t": ["గ్రామ చర్చ", "Village discussion"],
    "tile.chat.h": ["నిజమైన సమస్యలు మాత్రమే", "Real problems and thanks only"],
    "tile.board.t": ["సమస్యల బోర్డు", "Problem board"],
    "tile.board.h": ["ఎప్పటిలో ఏమి జరుగుతోంది", "Live status of every complaint"],
    "tile.sos.t": ["మహిళా సురక్ష — SOS", "Women's safety — SOS"],
    "tile.sos.h": ["రహస్యంగా సహాయ పొందండి", "Get help privately, or call us"],
    "tile.biz.t": ["వ్యాపారాలు & ఉద్యోగాలు", "Business & jobs"],
    "tile.biz.h": ["మండల లోపల ఉద్యోగాలు ముందు", "Local jobs, local first"],
    "tile.game.t": ["పిల్లల ఆటలు", "Games for children"],
    "tile.game.h": ["7 సరళ ఆటలు", "7 simple games"],
    "tile.agent.t": ["తెలుగులో మాట్లాడండి", "Talk in Telugu"],
    "tile.agent.h": ["జీవిత ఏజెంట్‌తో లేదా మస్తాంతో", "To a live agent, or record your voice"],

    "village.title": ["గ్రామ సమాచారం", "Village information"],
    "village.sub": ["చరిత్ర, భూభాగం, ప్రదేశాలు", "History, geography and landmarks"],
    "schemes.title": ["పథకాలు & ప్రయోజనాలు", "Schemes & benefits"],
    "schemes.sub": ["అర్హత, పత్రాలు, అధికారిక లింకులు", "Eligibility, documents and official links"],
    "development.title": ["గ్రామ అభివృద్ధి", "Village development"],
    "development.sub": ["రోడ్లు, నీరు, డ్రైనేజ్, విద్యుత్", "Roads, water, drainage and power"],
    "announcements.title": ["ప్రజా ప్రకటనలు", "Public announcements"],
    "announcements.sub": ["గ్రామ సభ, ఆరోగ్య శిబిరం, ఉద్యోగాలు", "Meetings, health camps and jobs"],
    "map.title": ["గ్రామ పటం", "Village map"],
    "map.sub": ["ప్రధాన ప్రదేశాలు మరియు మార్గాలు", "Important places and routes"],
    "services.title": ["విద్య & ఆరోగ్యం", "Education & healthcare"],
    "services.sub": ["పాఠశాలలు, ఆసుపత్రులు, సేవలు", "Schools, hospitals and services"],
    "agriculture.title": ["వ్యవసాయం", "Agriculture"],
    "agriculture.sub": ["రైతు సహాయం, సీజన్ సూచనలు", "Farmer support and seasonal advice"],
    "ambulance.title": ["అంబులెన్స్", "Ambulance"],
    "ambulance.sub": ["బ్రహ్మనర్తల సేవ — ముందుగా ధృవీకరించండి", "Brahmanatharla service — verify before use"],

    "token.title": ["టోకెన్ తీసుకోండి", "Get a meeting token"],
    "token.step1": ["1. ఎవరిని కలవాలనుకుంటున్నారు?", "1. Who do you want to meet?"],
    "token.step2": ["2. మీ సమస్య ఏదిలేది?", "2. What is your problem about?"],
    "token.step3": ["3. మీ సమస్యను చెప్పండి", "3. Tell us your problem"],
    "token.step4": ["4. మీ గ్రామ కార్డు", "4. Your village card"],
    "token.write": ["రాయండి / Write (a few words is enough)"],
    "token.record": ["గొంతు రికార్డు చేయండి", "Record your voice"],
    "token.stop": ["ఆపండి", "Stop recording"],
    "token.cantcome": [
      "నేను అక్కడికి రాలేను — ప్రతినిధి మా గ్రామానికి రండి",
      "I cannot come there — send a representative to my village",
    ],
    "token.submit": ["టోకెన్ పొందండి", "Get my token"],
    "token.result": ["మీ టోకెన్ సిద్ధంగా ఉంది", "Your token is ready"],
    "token.print": ["POS కాగితంపై ప్రింట్ చేయండి", "Print on POS paper"],
    "token.deskGoes": ["ఈ ఫిర్యాదు వెళ్లే శాఖ", "This goes to"],
    "token.needperson": ["ముందు ఒక వ్యక్తిని ఎంచుకోండి", "Please choose a person first"],
    "token.needtopic": ["ముందు ఒక విషయాన్ని ఎంచుకోండి", "Please choose a topic first"],
    "token.needtext": [
      "దయచేసి మీ సమస్యను రాయండి లేదా గొంతు నమోదు చేయండి",
      "Please write your problem or record your voice",
    ],
    "token.needcard": ["గ్రామం పేరు మరియు ఫోన్ నంబర్ అవసరం", "Village name and phone number are needed"],
    "token.needvill": ["గ్రామం పేరు అవసరం", "Village name is needed"],
    "token.tryagain": ["మళ్లీ ప్రయత్నించండి", "Try again"],

    "chat.title": ["గ్రామ చర్చ", "Village discussion"],
    "chat.rules": [
      "కేవలం పండుగ సందేశాలు కావాలంటే ఎమోజీ మాత్రమే పంపండి.",
      "Only emoji for congratulations.",
    ],
    "chat.placeholder": ["మీ సమస్యను క్లాపంగా రాయండి…", "Write your problem in a few words…"],
    "chat.send": ["పంపండి", "Send"],
    "chat.village": ["గ్రామం", "Village"],
    "chat.phone": ["ఫోన్ నంబర్ (రహస్యంగా ఉంచబడుతుంది)", "Phone number (kept private)"],
    "chat.secret": ["రహస్యంగా పంపండి", "Send secretly"],
    "chat.anonbadge": ["రహస్యం", "Private"],
    "chat.congrats": ["ఇవి పూర్తిగా పండుగ సందేశాలు", "These are all congratulations"],
    "chat.empty": ["ఇంకా ఎటూ సందేశాలు లేవు", "No messages yet"],
    "chat.novillage": ["గ్రామం పేరు అవసరం", "Village name is needed"],
    "chat.tooshort": ["చాలా చిన్న సందేశం", "That message is too short"],
    "chat.filler": [
      '"హాయ్", "గుడ్ మార్నింగ్" వంటి పొడుపు సందేశాలు వీడు — నిజమైన సమస్యను చెప్పండి',
      'This site blocks greetings like "hi" or "good morning" — please write a real problem',
    ],
    "chat.emosent": ["అభినందన నమోదైంది — మొత్తం లెక్క: ", "Congratulations counted — total: "],

    "board.title": ["సమస్యల బోర్డు", "Problem board"],
    "board.filter.all": ["అన్నీ", "All"],
    "board.filter.open": ["పూర్తికాలేదు", "Open"],
    "board.filter.work": ["పని జరుగుతోంది", "In progress"],
    "board.filter.done": ["పూర్తైంది", "Done"],
    "board.metoo": [" నానా ఇదే సమస్య", " me too"],
    "board.desk": ["శాఖ", "Desk"],
    "board.token": ["టోకెన్", "Token"],
    "board.prograss": ["పురోగతి", "Progress"],
    "board.empty": ["ఈ వర్గంలో ఇప్పటికి ఏమీ లేదు", "Nothing in this filter yet"],

    "sos.title": ["మహిళా సురక్ష — SOS", "Women's safety — SOS"],
    "sos.head": ["మీకు ఇప్పుడే సహాయం కావాలా?", "Do you need help right now?"],
    "sos.btn": ["నాకు సహాయం కావాలి", "I need help now"],
    "sos.team": ["మహిళా సురక్ష తండ", "Women's safety team"],
    "sos.name": ["మీ పేరు (వేసవచ్చు)", "Your name (optional)"],
    "sos.loc": ["మీరు ఉన్న చోటు", "Where you are"],
    "sos.what": ["ఏం జరిగింది?", "What happened?"],
    "sos.submit": ["సభ్యులకు పంపండి", "Send to the team"],
    "sos.note": [
      "మీ సందేశం బహిరంగంగా ప్రదర్శించబడదు. సభ్యులు మొబైల్‌లో తక్షణమే సందేశం పొందుతారు.",
      "This is never shown publicly. The team gets it on their phones at once.",
    ],
    "sos.sent": ["సహాయం వెతుకుతోంది. సభ్యులు మిమ్మల్ని సంప్రదిస్తారు.", "Help is on the way. The team will contact you."],
    "sos.call": ["కాల్ చేయండి", "Call"],

    "biz.title": ["వ్యాపారాలు & ఉద్యోగాలు", "Business & jobs"],
    "biz.ratings": ["మా మండలలో రేటింగ్", "Ratings in our mandal"],
    "biz.good": ["బాగుంది", "Good"],
    "biz.ok": ["మంచిది కాదు", "So-so"],
    "biz.slipping": ["క్రమంగా దిగజారుతోంది", "Slipping"],
    "biz.improve": ["మెరుగుకు సూచన", "What to improve"],
    "biz.jobs": ["ఉద్యోగ అవకాశాలు", "Job openings"],
    "biz.localfirst": ["మండల వాళ్లకు ముందు", "Locals first"],
    "biz.apply": ["దరఖాస్తు చేయండి", "Apply"],
    "biz.nojobs": ["ఇప్పుడు ఉద్యోగాలు లేవు", "No openings right now"],
    "biz.applied": ["మీ దరఖాస్తు నమోదైంది", "Your application is noted"],

    "game.title": ["పిల్లల ఆటలు", "Games for children"],
    "game.sub": [
      "ఏ ఆటైనా నేరుగా బ్రౌజర్‌లో పనిచేస్తుంది — ఇన్‌స్టాల్ అవసరం లేదు.",
      "Every game runs straight in the browser — nothing to install.",
    ],
    "game.play": ["ఆడండి", "Play"],

    "agent.title": ["తెలుగులో మాట్లాడండి", "Talk in Telugu"],
    "agent.live": ["జీవిత ఏజెంట్", "Live agent"],
    "agent.call": ["కాల్ చేసి రికార్డు చేయండి", "Call and record"],
    "agent.typing": ["ఏజెంట్ రాస్తున్నారు…", "Agent is typing…"],
    "agent.send": ["పంపండి", "Send"],
    "agent.start": ["కాల్ మొదలుపెట్టండి", "Start the call"],
    "agent.hangup": ["కాల్ ఆపండి", "Hang up"],
    "agent.recorded": ["మీ సందేశం నమోదైంది", "Your message is saved"],
    "agent.recording": ["రికార్డు అవుతోంది… మాట్లాడండి", "Recording… speak now"],

    "asst.title": ["మండల కార్యాలయ అసిస్టెంట్", "Mandal office assistant"],
    "asst.availability": ["నేను అందుబాటులో ఉన్న సమయాలు", "Times I am available"],
    "asst.newreq": ["కొత్త అభ్యర్థనలు", "New requests"],
    "asst.allot": ["టోకెన్ ఇవ్వండి", "Allot token"],
    "asst.rep": ["గ్రామానికి ప్రతినిధి పంపండి", "Send a representative"],
    "asst.markwork": ["పని మొదలైంది", "Mark as in progress"],
    "asst.markdone": ["పూర్తైంది", "Mark as done"],
    "asst.empty": ["కొత్త అభ్యర్థనలు లేవు", "No new requests"],
    "asst.phonebuzz": ["ఫోన్‌లో సందేశం వచ్చింది", "Message arrived on the phone"],
    "asst.mailcompose": ["పోలీస్ మరియు అధ్యక్షుడికి మెయిల్ రాయండి", "Compose mail to police & president"],

    "common.back": ["వెనక్కి", "Back"],
    "common.save": ["దాస్తాన", "Saved"],
    "common.reset": ["డెమో డేటాను మళ్లీ మొదలు పెట్టండి", "Reset demo data"],
  };

  const LANG_KEY = "palasa.lang";

  function t(key) {
    const pair = STRINGS[key] || (window.PalasaTranslations && window.PalasaTranslations.get(key));
    if (!pair) return key;
    return pair[0];
  }

  function tEn(key) {
    const pair = STRINGS[key] || (window.PalasaTranslations && window.PalasaTranslations.get(key));
    if (!pair) return "";
    return pair[1] || "";
  }

  /* Write a bilingual string into an element as two stacked lines. */
  function biInto(el, key) {
    if (!el) return;
    el.textContent = "";
    const te = document.createElement("span");
    te.className = "te";
    te.textContent = t(key);
    const en = document.createElement("span");
    en.className = "en";
    en.textContent = tEn(key);
    el.append(te, en);
  }

  /* ---------- read aloud ---------- */

  let voices = [];
  function refreshVoices() {
    if (!("speechSynthesis" in window)) return;
    voices = window.speechSynthesis.getVoices() || [];
  }
  if ("speechSynthesis" in window) {
    refreshVoices();
    window.speechSynthesis.onvoiceschanged = refreshVoices;
  }

  function pickVoice(lang) {
    if (!voices.length) refreshVoices();
    return voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(lang)) || null;
  }

  function speak(text, lang) {
    if (!("speechSynthesis" in window)) {
      toastSafe("ఈ ఫోన్‌లో గొంతు లేదు / no voice on this phone");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === "en" ? "en-IN" : "te-IN";
      const v = pickVoice(lang === "en" ? "en" : "te");
      if (v) utter.voice = v;
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {
      /* a phone without TTS must never break the page */
    }
  }

  function speakPage() {
    const main = document.querySelector("main");
    if (!main) return;
    const raw = (main.innerText || "").replace(/\s+/g, " ").trim().slice(0, 1200);
    if (!raw) return;
    speak(raw, "te");
  }

  function speakKey(key) {
    speak(`${t(key)} ${tEn(key)}`, "te");
  }

  function toastSafe(msg) {
    if (window.PalasaUI && typeof window.PalasaUI.toast === "function") {
      window.PalasaUI.toast(msg);
    }
  }

  window.PalasaI18n = { t, tEn, biInto, speak, speakPage, speakKey };
})();