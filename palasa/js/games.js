/* Games registry — shared by the home page's games tile and each game page's
 * "back to all games" link. Every game is a plain page: no installs, no scripts
 * from anywhere but here, and each one is small enough to load on a weak phone. */
(() => {
  "use strict";

  const GAMES = [
    {
      slug: "clean-palasa",
      glyph: "🧹",
      titleTe: "పలాస శుభ్రం",
      titleEn: "Clean Palasa",
      noteTe: "చెత్తను చూపు మీదికి లాగండి",
      noteEn: "Drag the rubbish into the bin",
      wide: true,
    },
    {
      slug: "drive-bus",
      glyph: "🚌",
      titleTe: "బస్సు డ్రైవ్",
      titleEn: "Drive the Bus",
      noteTe: "గుంటలను తప్పించండి",
      noteEn: "Avoid the potholes",
    },
    {
      slug: "drive-car",
      glyph: "🚗",
      titleTe: "కారు డ్రైవ్",
      titleEn: "Drive the Car",
      noteTe: "ఆవు మరియు గాడ్లను తప్పించండి",
      noteEn: "Dodge the cows and carts",
    },
    {
      slug: "ride-bike",
      glyph: "🏍️",
      titleTe: "బైక్ సవారీ",
      titleEn: "Ride the Bike",
      noteTe: "రోడ్ మీద దూసుకు పోండి",
      noteEn: "Run the road on two wheels",
    },
    {
      slug: "plane-sea",
      glyph: "✈️",
      titleTe: "సముద్రం పై విమానం",
      titleEn: "Plane over the Sea",
      noteTe: "పక్షులను తప్పించి ఎగురుడీండి",
      noteEn: "Fly and dodge the birds",
    },
    {
      slug: "traffic-manners",
      glyph: "🚦",
      titleTe: "ట్రాఫిక్ మ్యానర్స్",
      titleEn: "Traffic Manners",
      noteTe: "కలపు వద్ద అందరినీ కాపాడండి",
      noteEn: "Keep the crossing safe",
    },
    {
      slug: "sort-waste",
      glyph: "♻️",
      titleTe: "చెత్త వేరు చేయండి",
      titleEn: "Sort the Waste",
      noteTe: "ప్లాస్టిక్, కాగితం, తడి చెత్త",
      noteEn: "Plastic, paper, wet waste",
      wide: true,
    },
  ];

  window.PalasaGames = GAMES.map((g) => ({
    ...g,
    href: `games/${g.slug}.html`,
  }));
})();