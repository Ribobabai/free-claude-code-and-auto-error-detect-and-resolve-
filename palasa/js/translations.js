/* Central Mana Hakku translation dictionary for Phase 2 preview modules. */
(() => {
  "use strict";

  const STRINGS = {
    "phase2.title": ["గ్రామ కమాండ్ సెంటర్", "Village Command Centre"],
    "phase2.notice": ["ప్రత్యక్ష API స్థితి — బయటి సేవలు అనుమతి మరియు క్రెడెన్షియల్స్ పొందే వరకు ఇంటిగ్రేషన్-రెడీ.", "Live API status — external services remain integration-ready until approval and credentials."],
    "phase2.command": ["గ్రామ కమాండ్ సెంటర్", "Village Command Centre"],
    "phase2.identity": ["నివాసి గుర్తింపు", "Resident Identity"],
    "phase2.discussion": ["గ్రామ చర్చా మండలి", "Village Discussion Board"],
    "phase2.ai": ["తెలుగు AI సహాయకుడు", "Telugu AI Assistant"],
    "phase2.emergency": ["అత్యవసర సేవలు", "Emergency Services"],
    "phase2.healthcare": ["ఆరోగ్య నిర్వహణ", "Healthcare Management"],
    "phase2.education": ["విద్య & పిల్లల సంరక్షణ", "Education & Child Protection"],
    "phase2.ratings": ["అధికారిక రేటింగ్", "Official Ratings"],
    "phase2.volunteer": ["స్వచ్ఛంద నేతలు", "Volunteer Leads"],
    "phase2.performance": ["పనితీరు బాధ్యత", "Performance Accountability"],
    "phase2.admin": ["మండల సహాయకుల పోర్టల్", "Mandal Assistant Portal"],
    "phase2.legal": ["చట్టపరమైన & గోప్యతా నమూనాలు", "Legal & Privacy Drafts"],
    "phase2.offline": ["ఆఫ్‌లైన్ PWA", "Offline PWA"],
    "phase2.integrations": ["ఇంటిగ్రేషన్ స్థితి", "Integration Status"],
    "command.stats": ["సమాజ గణాంకాలు", "Community Statistics"],
    "command.demo": ["ప్రదర్శన డేటా — నిజమైన విశ్లేషణ బ్యాక్‌ఎండ్ అవసరం.", "Demo data — real analytics backend required."],
    "command.visits": ["వెబ్‌సైట్ సందర్శనలు", "Website visits"],
    "command.unique": ["ప్రత్యేక బ్రౌజర్లు", "Unique browsers"],
    "command.residents": ["ధృవీకృత నివాసులు", "Verified residents"],
    "command.active": ["ప్రస్తుత కార్యకర్తలు", "Active users"],
    "command.month": ["ఈ నెల నమోదులు", "Registrations this month"],
    "command.completed": ["పూర్తి చేసిన అభ్యర్థనలు", "Completed requests"],
    "command.milestone": ["100వ ధృవీకృత నివాసి పురస్కారం", "100th verified resident milestone"],
    "command.milestone.note": ["అనుమతి తర్వాత మాత్రమే బహుమతి నమోదు.", "Gift eligibility only after authorized approval."],
    "command.calendar": ["వారపు గ్రామ క్యాలెండర్", "Weekly Village Calendar"],
    "command.calendar.note": ["ప్రదర్శన కార్యక్రమాలు — అధికారికంగా ధృవీకరించిన షెడ్యూల్ కాదు.", "Demo events — not an official confirmed schedule."],
    "phase2.consent": ["ప్రదర్శన కోసం గోప్యతా సమ్మతి ఇచ్చాను.", "I consent to this preview demonstration."],
    "phase2.register": ["ప్రివ్యూ నమోదు సృష్టించండి", "Create Preview Registration"],
    "phase2.post": ["ప్రివ్యూ పోస్ట్ చేయండి", "Post Preview Thread"],
    "phase2.ask": ["ప్రివ్యూ ప్రశ్న అడగండి", "Ask Preview Assistant"],
    "phase2.save": ["స్థానిక అత్యవసర అభ్యర్థన సేవ్ చేయండి", "Save Local Emergency Request"],
    "phase2.book": ["ప్రివ్యూ అపాయింట్మెంట్ బుక్ చేయండి", "Book Preview Appointment"],
    "phase2.submit": ["ప్రివ్యూ ఫిర్యాదు సమర్పించండి", "Submit Preview Complaint"],
    "phase2.rate": ["ప్రివ్యూ రేటింగ్ నమోదు చేయండి", "Save Preview Rating"],
    "phase2.assign": ["ప్రివ్యూ అసైన్‌మెంట్ చూడండి", "View Preview Assignment"],
    "phase2.calculate": ["49% స్కోరు లెక్కించండి", "Calculate 49% Score"],
  };

  function get(key) {
    return STRINGS[key] || null;
  }

  window.PalasaTranslations = { get };
})();
