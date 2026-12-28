/* Open chat — real problems and real appreciation only.
 *
 * Two rules are enforced in code, not by hoping:
 *   1. Plain greetings and filler are refused, with a plain-language reason.
 *   2. Congratulating someone is emoji-only; it becomes a counted celebration on
 *      the village screen rather than a chat line.
 * No private messages exist, which is what removes harassment. Every post is
 * stamp-signed with a village and a phone card that the president and the agent
 * can see, but that is never shown to the village.
 */
(() => {
  "use strict";

  const S = window.PalasaStore;
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  /* Field reads go through this: a re-render (a token landing, a "me too" tap)
     must never turn a half-written message into a crash. */
  function fieldValue(id) {
    const node = document.getElementById(id);
    return node && typeof node.value === "string" ? node.value : "";
  }

  /* ---------- the block list ---------- */

  const GREETINGS = [
    "hi", "hii", "hiii", "hello", "helo", "hey", "heyy", "hy", "hyy",
    "gm", "gn", "good morning", "goodmorning", "good afternoon", "good evening",
    "good night", "goodnight", "wish", "wishes", "vmt", "vm", "wish u",
    "bye", "byee", "byeee", "goodbye", "see you", "cya", "tata",
    "ok", "okay", "okk", "okayy", "k", "kk", "fine", "super", "superr",
    "good", "goodd", "very good", "nice", "nicee", "great", "wow", "awesome",
    "thanks", "thank you", "thankyou", "thnx", "welcome", "most welcome",
    "all the best", "best of luck", "congrats", "congratulations",
    "happy birthday", "hbd", "happy new year", "happy birthday wishes",
    "hi sir", "hello sir", "namaskar", "namaste", "pranam", "sir", "madam",
  ];

  const CURIOSITY = {
    "నమస్కారం": "namaskaram",
    "హాయ్": "hi",
    "సరే": "ok",
  };

  /* Emoji-only congratulation reactions. */
  const REACTIONS = ["👍", "👏", "🎉", "🌾", "❤️", "💪", "🙏", "👌", "✨", "🙂"];

  function emojiOnly(text) {
    if (!text) return false;
    const codes = Array.from(text);
    let sawEmoji = false;
    for (const ch of codes) {
      if (REACTIONS.includes(ch)) {
        sawEmoji = true;
        continue;
      }
      // Variation selectors, ZWJ, combining marks, spaces, punctuation of an emoji run.
      if (/\s/.test(ch)) continue;
      if (/[​-‏️︎⁠]/.test(ch)) continue;
      if (/[✀-➿Ⓜ\u{1F000}-\u{1FAFF}\u{1F300}-\u{1F9FF}]/u.test(ch)) {
        sawEmoji = true;
        continue;
      }
      return false;
    }
    return sawEmoji;
  }

  function normalise(text) {
    return text
      .toLowerCase()
      .replace(/[!?.,'"]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function hasLetters(text) {
    return /[\p{L}]/u.test(text);
  }

  /* Returns {ok, reason} where reason is a bilingual message for the villager. */
  function check(text) {
    const raw = (text || "").trim();
    if (!raw) return { ok: false, reason: I.t("chat.tooshort") };
    if (emojiOnly(raw)) return { ok: true, kind: "emoji" };
    if (!hasLetters(raw)) return { ok: false, reason: I.t("chat.tooshort") };
    const norm = normalise(raw);
    if (norm.length < 8) return { ok: false, reason: I.t("chat.tooshort") };
    if (GREETINGS.includes(norm)) return { ok: false, reason: I.t("chat.filler") };
    // A "greeting + something real" message passes; a greeting with nothing real
    // is what we block. So only block when the whole message is the greeting.
    // Anything else is somebody talking, which is what this page is for.
    return { ok: true, kind: "text" };
  }

  /* ---------- render ---------- */

  function render(main) {
    main.append(U.pageTitle(I.t("chat.title"), I.tEn("chat.title"), "home"));
    main.append(celebrations(), composer(), thread());
  }

  function celebrations() {
    const state = S.get();
    const group = new Map();
    for (const m of state.chat) {
      if (m.kind !== "emoji") continue;
      const emoji = firstEmoji(m.body);
      if (!emoji) continue;
      group.set(emoji, (group.get(emoji) || 0) + 1);
    }
    const strip = U.el("div", { class: "celebrate-strip hidden", id: "celebrate-strip" });
    const total = Array.from(group.values()).reduce((a, b) => a + b, 0);
    strip.style.display = total > 0 ? "" : "none";
    if (!total) return strip;

    strip.append(
      U.el("div", { class: "celebrate-emoji" }, [I.t("chat.congrats")]),
      U.el("div", { class: "celebrate-count" }, [`${total.toLocaleString("en-IN")}`]),
      U.el("div", { class: "meta" }, ["అభినందనల సంఖ్య / congratulations so far"]),
    );
    const list = U.el("div", { class: "celebrate-list" });
    for (const [emoji, count] of [...group.entries()].sort((a, b) => b[1] - a[1])) {
      list.append(U.el("div", { class: "celebrate-item" }, [emoji, U.el("small", {}, [String(count)])]));
    }
    strip.append(list);
    return strip;
  }

  function firstEmoji(text) {
    const found = Array.from(text || "").find((ch) => REACTIONS.includes(ch));
    return found || null;
  }

  function composer() {
    const state = S.get();
    const box = U.el("section", { class: "card" });

    const rules = U.el("p", { class: "hint" }, [U.bi(I.t("chat.rules"), I.tEn("chat.rules"))]);

    const ta = U.el("textarea", { id: "chat-input", "aria-label": I.tEn("chat.placeholder"), placeholder: I.tEn("chat.placeholder") });

    const villageSel = U.el("select", { id: "chat-village", "aria-label": I.tEn("chat.village") });
    villageSel.append(U.el("option", { value: "" }, ["— గ్రామం / village —"]));
    for (const v of state.villages) villageSel.append(U.el("option", { value: v }, [v]));

    const phone = U.el("input", { id: "chat-phone", type: "tel", inputmode: "numeric", "aria-label": I.tEn("chat.phone"), placeholder: "ఫోన్ నంబర్ / phone number" });
    const lname = U.el("input", { id: "chat-lname" });

    const err = U.el("p", { class: "error-text hidden", id: "chat-error" }, []);

    const emojiRow = U.el("div", { class: "celebrate-list", style: "justify-content:flex-start;margin:10px 0;" });
    for (const e of REACTIONS) {
      const b = U.el("button", { class: "celebrate-item", type: "button", style: "font-size:24px;cursor:pointer;" }, [e]);
      b.addEventListener("click", () => {
        ta.value = `${ta.value || ""}${e}`;
        ta.focus();
      });
      emojiRow.append(b);
    }

    const send = U.el("button", { class: "btn btn-green", type: "button" }, [`💬 ${I.t("chat.send")}`]);
    send.addEventListener("click", () => {
      const verdict = check(fieldValue("chat-input") || ta.value);
      if (!verdict.ok) return chatError(verdict.reason);
      const village = fieldValue("chat-village") || villageSel.value || "";
      if (!village) return chatError(I.t("chat.novillage"));
      S.mutate((st) => {
        st.chat.unshift({
          id: `c-${Date.now()}`,
          kind: verdict.kind,
          body: ta.value.trim(),
          village,
          phone: phone.value.trim(),
          lname: lname.value.trim(),
          createdAt: new Date().toISOString(),
          isProblem: verdict.kind === "text",
        });
      });
      ta.value = "";
      if (verdict.kind === "emoji") {
        const total = S.get().chat.filter((m) => m.kind === "emoji").length;
        U.toast(`${I.t("chat.emosent")}${total}`);
      }
      U.render();
    });

    box.append(rules, ta, emojiRow, villageSel, phone, lname, err, send);
    return box;
  }

  function chatError(msg) {
    const err = document.getElementById("chat-error");
    if (err) {
      err.textContent = msg;
      err.classList.remove("hidden");
    } else {
      U.toast(msg);
    }
  }

  function thread() {
    const state = S.get();
    const list = U.el("div", { class: "chat-list" });
    const real = state.chat.filter((m) => m.kind !== "emoji");
    if (!real.length) {
      return U.el("div", { class: "empty-state" }, [I.t("chat.empty"), " / ", I.tEn("chat.empty")]);
    }
    for (const m of real) {
      const item = U.el("div", { class: "chat-item" + (m.isProblem ? " is-problem" : "") });
      const head = U.el("div", { class: "chat-head" });
      head.append(
        U.el("span", { class: "chat-village" }, [m.village]),
        U.el("span", { class: "chat-anon pill pill-open" }, [I.t("chat.anonbadge")]),
        U.el("span", { class: "chat-time" }, [S.timeAgo(m.createdAt)]),
      );
      const body = U.el("p", { class: "chat-body" });
      body.textContent = m.body;     // textContent only — never innerHTML with user data
      item.append(head, body);
      list.append(item);
    }
    return list;
  }

  window.PalasaChat = { render, check };
})();