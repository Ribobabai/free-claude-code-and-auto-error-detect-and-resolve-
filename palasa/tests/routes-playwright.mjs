/* Headless browser check: load the real index.html, walk every route, and fail
 * on any console error, page error, or failed request. Also opens two tabs to
 * confirm the assistant sees a token created in the villager tab.
 *
 * Run: node palasa/tests/routes-playwright.mjs
 */
/* Playwright is not a project dependency — the portal itself has no build step
   and must stay that way. This test reaches the copy npx cached, so it stays
   runnable without adding anything to package.json. */
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import os from "node:os";

const require = createRequire(import.meta.url);
const NPX = path.join(os.homedir(), "AppData", "Local", "npm-cache", "_npx");
const cached = fs
  .readdirSync(NPX, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => path.join(NPX, d.name, "node_modules", "playwright"))
  .find((p) => fs.existsSync(p));

if (!cached) {
  console.error("playwright not found in the npx cache — run `npx playwright --version` once first");
  process.exit(1);
}

/* require() rather than import(): a CJS require takes a plain path, while a
   dynamic import on Windows wants a file:// URL. */
const { chromium } = require(path.join(cached, "index.js"));

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const URL = process.env.MANA_HAKKU_URL || "file://" + path.join(ROOT, "index.html");
const BASE_ORIGIN = URL.startsWith("file:")
  ? "file://"
  : new globalThis.URL(URL).origin;

const ROUTES = [
  "welcome",
  "location",
  "home",
  "token",
  "chat",
  "board",
  "sos",
  "business",
  "agent",
  "assistant",
  "games",
  "village",
  "village-map",
  "schemes",
  "development",
  "announcements",
  "services",
  "agriculture",
  "admin-signin",
  "ambulance",
  "terms",
];

const GAMES = [
  "clean-palasa",
  "drive-bus",
  "drive-car",
  "ride-bike",
  "plane-sea",
  "traffic-manners",
  "sort-waste",
];

let failures = 0;
const check = (label, ok, detail) => {
  if (ok) console.log("  ok   " + label);
  else {
    failures++;
    console.error("  FAIL " + label + (detail ? " — " + detail : ""));
  }
};

/* System Chrome: the Playwright-bundled headless shell was never downloaded on
   this machine, and Chrome is already here, so this adds nothing new to install. */
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext();

/* ---------- every villager route ---------- */
console.log("routes");
for (const route of ROUTES) {
  const page = await context.newPage();
  const problems = [];
  page.on("console", (m) => {
    if (m.type() === "error") problems.push("console: " + m.text());
  });
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
  page.on("requestfailed", (r) => problems.push("requestfailed: " + r.url()));

  await page.goto(`${URL}#/${route}`, { waitUntil: "load" });
  await page.waitForTimeout(350);

  /* The app must render real content, not the error card. */
  const text = await page.evaluate(() => document.querySelector("main")?.textContent || "");
  const footer = await page.evaluate(() => document.querySelector(".site-footer")?.textContent || "");
  const isError = text.includes("Something went wrong") || text.includes("Page not found");
  check(`#/${route} renders without an error card`, !isError, isError ? text.slice(0, 120) : "");
  check(`#/${route} has content`, text.trim().length > 20, `only ${text.trim().length} chars`);
  check(`#/${route} has Terms and RIBOBabAI footer`, footer.includes("Terms and Conditions") && footer.includes("Designed by RIBOBabAI"));
  check(`#/${route} has no console/page errors`, problems.length === 0, problems.slice(0, 2).join(" | "));

  await page.close();
}

/* ---------- Phase 2 implementation 1: identity and ambient scene ---------- */
console.log("identity and ambient scene");
try {
  const identityPage = await context.newPage();
  const externalRequests = [];
  identityPage.on("request", (request) => {
    if (!request.url().startsWith(BASE_ORIGIN)) externalRequests.push(request.url());
  });
  await identityPage.goto(`${URL}#/home`, { waitUntil: "load" });
  await identityPage.waitForTimeout(250);
  const identity = await identityPage.evaluate((requests) => ({
    title: document.title,
    header: document.getElementById("masthead")?.textContent || "",
    main: document.querySelector("main")?.textContent || "",
    scene: Boolean(document.querySelector(".ambient-scene")),
    walker: Boolean(document.querySelector(".ambient-walker")),
    birds: document.querySelectorAll(".ambient-bird").length,
    pointerEvents: getComputedStyle(document.querySelector(".ambient-scene")).pointerEvents,
    externalRequests: requests,
  }), externalRequests);
  const commandCount = await identityPage.locator(".command-grid").count();
  const calendarCount = await identityPage.locator(".week-tabs").count();
  check("browser title uses exact Mana Hakku identity", identity.title === "Mana Hakku – మన హక్కు | మన ఊరు — Brahmanatharla Village Digital People's Portal");
  check("shared header uses exact Mana Hakku identity", identity.header.includes("మన హక్కు – మన ఊరు") && identity.header.includes("Mana Hakku – Mana Ooru"));
  check("dashboard uses exact Mana Hakku tagline", identity.main.includes("Our Right. Our Village. Our Responsibility. Our Future."));
  check("command centre statistics are visible", commandCount === 1);
  check("weekly calendar is visible", calendarCount === 1);
  check("ambient scene is mounted", identity.scene && identity.walker && identity.birds >= 2);
  check("ambient scene never intercepts controls", identity.pointerEvents === "none");
  check("identity and ambient scene make no external requests", identity.externalRequests.length === 0, identity.externalRequests.join(" | "));
  await identityPage.close();
} catch (error) {
  failures++;
  console.error("  FAIL identity and ambient scene — " + error.message);
}

/* ---------- Village Command Centre merged into home ---------- */
console.log("village command centre");
try {
  const vccPage = await context.newPage();
  await vccPage.goto(`${URL}#/home`, { waitUntil: "load" });
  await vccPage.waitForTimeout(250);
  const moduleCount = await vccPage.locator(".vcc-module").count();
  const oldPhase2Count = await vccPage.locator("button.phase2-module").count();
  const title = await vccPage.locator(".vcc-heading").textContent();
  await vccPage.locator('[data-module="identity"]').click();
  const requiredFields = await vccPage.locator(".vcc-form [required]").count();
  const consent = await vccPage.locator(".vcc-form input[type='checkbox']").count();
  check("VCC has 23 module cards", moduleCount === 23);
  check("VCC is merged into home", title.includes("Village Command Centre"));
  check("separate Phase 2 button is removed", oldPhase2Count === 0);
  check("VCC identity form has required blank fields", requiredFields >= 3);
  check("VCC identity form has explicit consent", consent === 1);
  await vccPage.close();
} catch (error) {
  failures++;
  console.error("  FAIL village command centre — " + error.message);
}

/* ---------- responsive and reduced-motion scene ---------- */
console.log("responsive scene");
try {
  const responsivePage = await context.newPage();
  await responsivePage.setViewportSize({ width: 320, height: 720 });
  await responsivePage.emulateMedia({ reducedMotion: "reduce" });
  await responsivePage.goto(`${URL}#/home`, { waitUntil: "load" });
  await responsivePage.waitForTimeout(250);
  const mobile = await responsivePage.evaluate(() => ({
    noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
    walkerAnimation: getComputedStyle(document.querySelector(".ambient-walker")).animationName,
    birdAnimation: getComputedStyle(document.querySelector(".ambient-bird")).animationName,
  }));
  check("320px layout has no horizontal overflow", mobile.noOverflow);
  check("reduced motion makes the walker static", mobile.walkerAnimation === "none");
  check("reduced motion makes birds static", mobile.birdAnimation === "none");

  await responsivePage.setViewportSize({ width: 1280, height: 800 });
  await responsivePage.reload({ waitUntil: "load" });
  const desktop = await responsivePage.evaluate(() => ({
    noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
    sceneWidth: document.querySelector(".ambient-scene")?.getBoundingClientRect().width || 0,
  }));
  check("desktop layout has no horizontal overflow", desktop.noOverflow);
  check("ambient scene covers the viewport", desktop.sceneWidth === 1280);
  await responsivePage.close();
} catch (error) {
  failures++;
  console.error("  FAIL responsive scene — " + error.message);
}

/* ---------- location flow ---------- */
console.log("location flow");
try {
  const locationPage = await context.newPage();
  await locationPage.goto(`${URL}#/location`, { waitUntil: "load" });
  await locationPage.waitForTimeout(250);
  await locationPage.locator(".location-card select").nth(4).selectOption("Other village");
  await locationPage.getByRole("button", { name: /Continue to My Village/ }).click();
  const comingSoon = await locationPage.locator('.location-card p[role="status"]').textContent();
  check("unsupported village shows coming soon", comingSoon.includes("coming soon"));

  await locationPage.locator(".location-card select").nth(4).selectOption("Brahmanatharla");
  await locationPage.getByRole("button", { name: /Continue to My Village/ }).click();
  await locationPage.waitForTimeout(100);
  check("Brahmanatharla reaches the dashboard", locationPage.url().includes("#/home"));
  await locationPage.evaluate(() => localStorage.removeItem("mana-hakku.location.v1"));
  await locationPage.close();
} catch (error) {
  failures++;
  console.error("  FAIL location flow — " + error.message);
}

/* ---------- every game page ---------- */
console.log("games");
for (const game of GAMES) {
  const page = await context.newPage();
  const problems = [];
  page.on("console", (m) => {
    if (m.type() === "error") problems.push("console: " + m.text());
  });
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
  page.on("requestfailed", (r) => problems.push("requestfailed: " + r.url()));

  await page.goto(`file://${path.join(ROOT, "games", game + ".html")}`, { waitUntil: "load" });
  await page.waitForTimeout(300);

  const hasMasthead = await page.evaluate(() => {
    const m = document.getElementById("masthead");
    return Boolean(m && m.textContent.trim().length > 0);
  });
  check(`${game} boots its masthead`, hasMasthead);
  check(`${game} has no console/page errors`, problems.length === 0, problems.slice(0, 2).join(" | "));

  await page.close();
}

/* ---------- two-tab sync: villager takes a token, assistant sees it ---------- */
console.log("cross-tab sync");
try {
  const villager = await context.newPage();
  await villager.goto(`${URL}#/token`, { waitUntil: "load" });
  await villager.waitForTimeout(300);

  await villager.click('[data-person="p-president"]');
  await villager.click('[data-topic="t-water"]');
  await villager.fill("#token-text", "తాగునీరు రావడం లేదు. No drinking water for three days.");
  await villager.selectOption("#token-village", { index: 1 });
  await villager.fill("#token-phone", "9876543210");
  await villager.click("#token-submit");
  await villager.waitForTimeout(400);

  /* A receipt with a token number must appear. */
  const receipt = await villager.evaluate(() => document.querySelector("#receipt")?.textContent || "");
  const tokenMatch = /P-\d{4}/.exec(receipt);
  check("taking a token produces a numbered receipt", Boolean(tokenMatch), receipt.slice(0, 80));

  const assistant = await context.newPage();
  await assistant.goto(`${URL}#/assistant`, { waitUntil: "load" });
  await assistant.waitForTimeout(700);

  const inbox = await assistant.evaluate(() => document.querySelector("main")?.textContent || "");
  check("the assistant inbox shows the new token", Boolean(tokenMatch && inbox.includes(tokenMatch[0])), inbox.slice(0, 100));
  check("the assistant marks it new", inbox.includes("కొత్త"), inbox.slice(0, 120));

  await villager.close();
  await assistant.close();
} catch (e) {
  failures++;
  console.error("  FAIL cross-tab sync threw — " + e.message);
}

/* ---------- no innerHTML with user data ---------- */
console.log("security");
try {
  const page = await context.newPage();
  await page.goto(`${URL}#/chat`, { waitUntil: "load" });
  await page.waitForTimeout(250);

  /* Attempt an injection through the composer. */
  await page.fill("#chat-input", "<img src=x onerror=window.__xss=1>water problem in ward 3");
  await page.click(".btn-green");
  await page.waitForTimeout(500);

  const xss = await page.evaluate(() => window.__xss === 1);
  const imgCount = await page.evaluate(
    () => document.querySelectorAll(".chat-body img").length,
  );
  check("a script tag in a chat post never executes", xss !== true);
  check("a chat post renders as text, not markup", imgCount === 0, `${imgCount} img nodes`);

  await page.close();
} catch (e) {
  failures++;
  console.error("  FAIL security check threw — " + e.message);
}

await browser.close();

console.log("");
if (failures) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("all checks passed");