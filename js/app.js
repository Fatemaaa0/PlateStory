/* Plate Story - page logic: ingredient chips + picture picker, results, language, feedback, CSV, Premium counter.
   No AI and no server of our own: everything runs in the browser. Feedback and Premium clicks can be sent to the team's
   Google Form (see js/config.js). Matching rules are in matching.js. */
(function () {
  "use strict";

  var PM = window.PlateMatch;
  var PG = window.PlateGen;
  var TR = window.TRANSLATIONS;
  var CUISINES = ["bahraini", "gulf", "indian", "italian", "mexican", "american"];
  var PREFS = ["vegan", "vegetarian", "no-dairy", "no-gluten"];
  var KEYS = { lang: "ps_lang", feedback: "ps_feedback", premium: "ps_premium_clicks", outbox: "ps_outbox" };
  var CFG = window.PS_CONFIG || {};
  var FORM_FIELDS = ["type", "recipe", "stars", "comment", "language", "details"];
  var CSV_COLUMNS = ["timestamp", "recipe_id", "recipe_name_en", "stars", "comment", "language", "accepted",
    "match_percent", "ingredients_entered", "cuisine_filter", "preferences", "seconds_to_first_recipe"];

  /* ---------- safe browser storage (falls back to memory if blocked) ---------- */
  var store = (function () {
    try {
      var t = "__ps_test__";
      window.localStorage.setItem(t, "1"); window.localStorage.removeItem(t);
      return window.localStorage;
    } catch (e) {
      var mem = {};
      return {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
        setItem: function (k, v) { mem[k] = String(v); },
        removeItem: function (k) { delete mem[k]; }
      };
    }
  })();

  /* ---------- state ---------- */
  var S = {
    lang: "en", recipesDoc: null, subsDoc: null, recipes: [], subs: [], index: null,
    chips: [],                       // {key, text, known}
    cuisine: "any", prefs: [], staplesOn: true, strict: true,
    matches: [], pos: 0, haveKeys: {}, view: "boot",
    mode: "real", genKind: "strict", canClosest: false,       // mode: "real" recipes or "invented" ideas
    accepted: {}, stars: 0,
    firstChipAt: null, firstRecipeSecs: null,
    suggestions: [], activeSuggestion: -1, clearArmed: false, clearTimer: null,
    premiumThanked: false, teamMsgKey: "",
    pics: {}, pickTab: "popular", pickGroups: {}, pickOrder: ["popular"], flushing: null
  };

  var $ = function (id) { return document.getElementById(id); };

  function t(key, vars) {
    var str = (TR[S.lang] && TR[S.lang][key]);
    if (str == null) str = TR.en[key];
    if (str == null) str = key;
    if (vars) Object.keys(vars).forEach(function (k) { str = str.split("{" + k + "}").join(vars[k]); });
    return str;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function pick(obj, field) { return S.lang === "ar" ? (obj[field + "_ar"] || obj[field + "_en"]) : (obj[field + "_en"] || obj[field + "_ar"]); }
  function nameOf(ing) { var n = pick(ing, "name"); return S.lang === "en" ? cap(n) : n; }
  function readJSON(key, fallback) { try { var v = JSON.parse(store.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } }

  /* ---------- ingredient pictures: the team's photo if there is one, else a placeholder (emoji or coloured letter) ---------- */
  function pic(key, size, label) {
    var info = S.pics[key] || {};
    var cls = "pic pic--" + size + " pic--g-" + (info.group || "pantry");
    if (info.image) return '<img class="' + cls + ' pic--photo" src="' + esc(info.image) + '" alt="" width="56" height="56" loading="lazy" decoding="async">';
    if (info.emoji) return '<span class="' + cls + ' pic--emoji" aria-hidden="true">' + esc(info.emoji) + "</span>";
    var ch = String(label || key).trim().charAt(0);
    return '<span class="' + cls + ' pic--letter" aria-hidden="true">' + esc(S.lang === "en" ? ch.toUpperCase() : ch) + "</span>";
  }

  /* ---------- Google Form (optional): turn the "pre-filled link" into the address + field ids ---------- */
  function parseForm(url) {
    if (!url || typeof url !== "string") return null;
    try {
      var u = new URL(url.trim());
      var m = u.pathname.match(/^(.*\/forms\/d\/e\/[^\/]+)\/viewform$/);
      if (!m || !/(^|\.)google\.com$/.test(u.hostname)) return null;
      var fields = {};
      u.searchParams.forEach(function (value, name) {
        var k = String(value).trim().toLowerCase();
        if (/^entry\.\d+$/.test(name) && FORM_FIELDS.indexOf(k) !== -1) fields[k] = name;
      });
      if (!FORM_FIELDS.every(function (k) { return fields[k]; })) return null;
      return { action: u.origin + m[1] + "/formResponse", fields: fields };
    } catch (e) { return null; }
  }
  var FORM = parseForm(CFG.FORM_PREFILLED_URL);

  function sendToForm(payload) {          // resolves true when the request left this device, false when offline
    if (!FORM || typeof fetch !== "function" || typeof URLSearchParams !== "function") return Promise.resolve(false);
    var body = new URLSearchParams();
    FORM_FIELDS.forEach(function (k) {
      var v = payload[k];
      body.append(FORM.fields[k], v == null || v === "" ? "-" : String(v).slice(0, 1500));
    });
    return fetch(FORM.action, { method: "POST", mode: "no-cors", body: body, keepalive: true }).then(function () { return true; }, function () { return false; });
  }
  function enqueue(payload) {
    var q = readJSON(KEYS.outbox, []);
    q.push(payload);
    if (q.length > 200) q = q.slice(q.length - 200);
    try { store.setItem(KEYS.outbox, JSON.stringify(q)); } catch (e) { /* ignore */ }
  }
  function flushOutbox() {                // sends what is waiting, oldest first; stops at the first failure (offline)
    if (!FORM) return Promise.resolve();
    if (S.flushing) return S.flushing;
    function next() {                     // always re-reads the queue, so an item saved while a send is in flight is not lost
      var q = readJSON(KEYS.outbox, []);
      if (!q.length) return Promise.resolve();
      return sendToForm(q[0]).then(function (ok) {
        if (!ok) return;                  // offline: keep everything, try again on the next visit or the "online" event
        var rest = readJSON(KEYS.outbox, []);
        rest.shift();
        try { store.setItem(KEYS.outbox, JSON.stringify(rest)); } catch (e) { /* ignore */ }
        return next();
      });
    }
    function finish() { S.flushing = null; renderTeamStats(); }
    S.flushing = next().then(finish, finish);   // .then is always asynchronous, so S.flushing is set before finish() runs
    return S.flushing;
  }

  /* ---------- small inline icons (no icon font needed) ---------- */
  var ICON = {
    check: '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cross: '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    dash: '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5 10h10" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    people: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14c2 .6 3.5 2.3 3.5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    chevron: '<svg class="rtl-flip" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    back: '<svg class="rtl-flip" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M13 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z" stroke-linejoin="round"/></svg>',
    swap: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false" style="vertical-align:-3px"><path d="M4 7h11l-3-3M16 13H5l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  /* ================================================================= language */
  function applyLang(lang) {
    S.lang = lang;
    var dict = TR[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = dict.dir;
    document.title = lang === "ar" ? "Plate Story - ماذا أطبخ بما لدي؟" : "Plate Story - What can I cook with what I have?";
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n]"), function (el) {
      var key = el.getAttribute("data-i18n");
      // the buttons that carry an icon keep it
      if (el.getAttribute("data-action") === "home") el.innerHTML = ICON.back + "<span>" + esc(t(key)) + "</span>";
      else el.textContent = t(key);
    });
    $("ing-input").setAttribute("placeholder", t("ing_placeholder"));
    var lb = $("lang-btn");
    lb.textContent = dict.other_lang_button;
    lb.setAttribute("lang", lang === "ar" ? "en" : "ar");
    lb.setAttribute("aria-label", dict.other_lang_label);
    try { store.setItem(KEYS.lang, lang); } catch (e) { /* ignore */ }
    if (S.recipes.length) { renderOptions(); renderChips(); renderPicker(); hideSuggest(); renderTeamStats(); renderCurrentView(); }
  }

  /* ================================================================= home: options */
  function renderOptions() {
    var c = $("cuisine-opts"), p = $("pref-opts");
    var html = '<label class="pill"><input type="radio" name="cuisine" value="any"' + (S.cuisine === "any" ? " checked" : "") + "><span>" + esc(t("cuisine_any")) + "</span></label>";
    CUISINES.forEach(function (k) {
      html += '<label class="pill"><input type="radio" name="cuisine" value="' + k + '"' + (S.cuisine === k ? " checked" : "") + "><span>" + esc(t("cuisine_" + k)) + "</span></label>";
    });
    c.innerHTML = html;
    p.innerHTML = PREFS.map(function (k) {
      return '<label class="pill"><input type="checkbox" name="pref" value="' + k + '"' + (S.prefs.indexOf(k) !== -1 ? " checked" : "") + "><span>" + esc(t("pref_" + k)) + "</span></label>";
    }).join("");
    $("staples").checked = S.staplesOn;
    $("strict").checked = S.strict;
  }

  /* ================================================================= home: chips + suggestions */
  function chipLabel(c) {
    if (!c.known) return S.lang === "en" ? cap(c.text) : c.text;
    var e = S.index.entries[c.key];
    return e ? nameOf(e) : c.text;
  }

  function renderChips() {
    var html = S.chips.map(function (c, i) {
      var label = chipLabel(c);
      return '<li class="chip' + (c.known ? " chip--pic" : " chip--unknown") + '"' + (c.known ? "" : ' title="' + esc(t("chip_unknown")) + '"') + ">" + (c.known ? pic(c.key, "xs", label) : "") + "<span>" + esc(label) + '</span>' +
        '<button type="button" data-remove="' + i + '" aria-label="' + esc(t("chip_remove", { name: label })) + '">' + ICON.cross + "</button></li>";
    }).join("");
    $("chips").innerHTML = html;
    if (S.chips.length) $("form-error").hidden = true;
    var unknown = S.chips.filter(function (c) { return !c.known; }).map(function (c) { return c.text; });
    var note = $("unknown-note");
    if (unknown.length) { note.textContent = t("unknown_note", { names: unknown.join(", ") }); note.hidden = false; } else { note.hidden = true; }
    syncPicker();
  }

  /* ---------- the picture picker: tap a photo instead of typing ---------- */
  function buildPicker() {
    var order = ["protein", "veg", "herbs", "dairy", "grain", "spice", "pantry"], groups = {};
    order.forEach(function (g) { groups[g] = []; });
    Object.keys(S.index.entries).forEach(function (key) {
      if (S.index.staples[key]) return;                      // salt, pepper, oil and water have their own tick box
      var g = (S.pics[key] && S.pics[key].group) || "pantry";
      (groups[g] || groups.pantry).push(key);
    });
    order.forEach(function (g) {
      groups[g].sort(function (x, y) { return S.index.entries[y].count - S.index.entries[x].count || x.localeCompare(y); });
    });
    S.pickGroups = groups;
    S.pickOrder = ["popular"].concat(order.filter(function (g) { return groups[g].length; }));
  }

  function tileHtml(key) {
    var label = nameOf(S.index.entries[key]);
    return '<button type="button" class="tile" data-pick="' + esc(key) + '" aria-pressed="false">' + pic(key, "lg", label) +
      '<span class="tile__name">' + esc(label) + '</span><span class="tile__check" aria-hidden="true">' + ICON.check + "</span></button>";
  }

  /* the first screen of the picker: everyday basics a student is likely to have (filled up from the data if one is missing) */
  var STARTERS = ["chicken", "rice", "egg", "onion", "tomato", "potato", "garlic", "pasta", "cheese", "milk", "lemon", "minced meat"];
  function starterKeys() {
    var keys = STARTERS.filter(function (k) { return S.index.entries[k] && !S.index.staples[k]; });
    if (keys.length < STARTERS.length) {
      PM.popular(S.index, 30, null).forEach(function (e) { if (keys.length < STARTERS.length && keys.indexOf(e.key) < 0) keys.push(e.key); });
    }
    return keys;
  }

  function renderPicker() {
    if (!S.index) return;
    $("picker-tabs").innerHTML = S.pickOrder.map(function (g) {
      return '<button type="button" class="ptab" data-tab="' + g + '" aria-pressed="' + (S.pickTab === g ? "true" : "false") + '">' + esc(t("grp_" + g)) + "</button>";
    }).join("");
    var keys = S.pickTab === "popular" ? starterKeys() : (S.pickGroups[S.pickTab] || []);
    var grid = $("picker-grid");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", t("grp_" + S.pickTab));
    grid.innerHTML = keys.map(tileHtml).join("");
    syncPicker();
  }

  function syncPicker() {                     // marks the tiles of the ingredients that are already chosen
    var grid = $("picker-grid");
    if (!grid) return;
    var have = {};
    S.chips.forEach(function (c) { if (c.known) have[c.key] = true; });
    Array.prototype.forEach.call(grid.querySelectorAll("[data-pick]"), function (b) {
      var on = !!have[b.getAttribute("data-pick")];
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.classList.toggle("is-on", on);
    });
  }
  function renderQuick() { syncPicker(); }    // (old name, still called whenever the chips change)

  function togglePick(key) {
    var i, found = -1;
    for (i = 0; i < S.chips.length; i++) if (S.chips[i].key === key) found = i;
    if (found >= 0) S.chips.splice(found, 1);
    else if (S.index.entries[key]) {
      S.chips.push({ key: key, text: S.index.entries[key].name_en, known: true });
      if (S.firstChipAt == null) S.firstChipAt = performance.now();
    }
    renderChips();
  }

  function addChipFromText(text) {
    var clean = String(text || "").trim();
    var n = PM.normalize(clean);
    if (!n) return false;
    var key = PM.resolve(clean, S.index);
    var chip = key ? { key: key, text: S.index.entries[key].name_en, known: true } : { key: "?" + n, text: clean, known: false };
    var exists = S.chips.some(function (c) { return c.key === chip.key; });
    if (!exists) {
      S.chips.push(chip);
      if (S.firstChipAt == null) S.firstChipAt = performance.now();
    }
    return true;
  }
  function commitText(raw) {
    var parts = String(raw || "").split(/[,\u060C;\u061B\n]+/);
    var added = false;
    parts.forEach(function (p) { if (addChipFromText(p)) added = true; });
    if (added) { renderChips(); renderQuick(); }
    return added;
  }

  function updateSuggest() {
    var input = $("ing-input");
    var q = input.value;
    var have = {};
    S.chips.forEach(function (c) { if (c.known) have[c.key] = true; });
    S.suggestions = PM.suggest(q, S.index, S.lang, have, 6);
    S.activeSuggestion = -1;
    var ul = $("suggest");
    if (!S.suggestions.length) { hideSuggest(); return; }
    ul.innerHTML = S.suggestions.map(function (e, i) {
      return '<li role="option" id="sg-' + i + '" data-sg="' + i + '" aria-selected="false">' + esc(nameOf(e)) + "</li>";
    }).join("");
    ul.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }
  function hideSuggest() {
    $("suggest").hidden = true;
    S.suggestions = []; S.activeSuggestion = -1;
    var input = $("ing-input");
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  function moveSuggest(delta) {
    var n = S.suggestions.length;
    if (!n) return;
    var next = S.activeSuggestion + delta;
    if (next >= n) next = 0; else if (next < 0) next = n - 1;
    S.activeSuggestion = next;
    Array.prototype.forEach.call($("suggest").children, function (li, i) { li.setAttribute("aria-selected", i === next ? "true" : "false"); });
    $("ing-input").setAttribute("aria-activedescendant", "sg-" + next);
  }
  function chooseSuggestion(i) {
    var e = S.suggestions[i];
    if (!e) return;
    addChipFromText(e.name_en);
    $("ing-input").value = "";
    hideSuggest(); renderChips(); renderQuick();
    $("ing-input").focus();
  }

  function bindHome() {
    var input = $("ing-input");
    input.addEventListener("input", function () {
      if (/[,\u060C;\u061B\n]/.test(input.value)) {           // typed or pasted a list
        var parts = input.value.split(/[,\u060C;\u061B\n]+/);
        var rest = parts.pop();
        commitText(parts.join(","));
        input.value = rest;
      }
      updateSuggest();
    });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown") { ev.preventDefault(); if ($("suggest").hidden) updateSuggest(); moveSuggest(1); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); moveSuggest(-1); }
      else if (ev.key === "Escape") { hideSuggest(); }
      else if (ev.key === "Enter") {
        ev.preventDefault();
        if (S.activeSuggestion >= 0) chooseSuggestion(S.activeSuggestion);
        else if (input.value.trim()) { commitText(input.value); input.value = ""; hideSuggest(); }
        else submitHome();
      } else if (ev.key === "Backspace" && !input.value && S.chips.length) {
        S.chips.pop(); renderChips(); renderQuick();
      }
    });
    $("add-btn").addEventListener("click", function () {
      if (input.value.trim()) { commitText(input.value); input.value = ""; hideSuggest(); }
      input.focus();
    });
    $("suggest").addEventListener("pointerdown", function (ev) { ev.preventDefault(); });   // keep focus in the input
    $("suggest").addEventListener("click", function (ev) {
      var li = ev.target.closest("[data-sg]");
      if (li) chooseSuggestion(Number(li.getAttribute("data-sg")));
    });
    $("chips").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-remove]");
      if (!b) return;
      S.chips.splice(Number(b.getAttribute("data-remove")), 1);
      renderChips(); renderQuick(); input.focus();
    });
    $("picker-grid").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-pick]");
      if (b) togglePick(b.getAttribute("data-pick"));
    });
    $("picker-tabs").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-tab]");
      if (!b) return;
      S.pickTab = b.getAttribute("data-tab");
      renderPicker();
      var again = $("picker-tabs").querySelector('[data-tab="' + S.pickTab + '"]');
      if (again) again.focus({ preventScroll: true });
    });
    document.addEventListener("click", function (ev) { if (!$("chipbox").contains(ev.target)) hideSuggest(); });
    $("cuisine-opts").addEventListener("change", function (ev) { if (ev.target.name === "cuisine") S.cuisine = ev.target.value; });
    $("pref-opts").addEventListener("change", function () {
      S.prefs = Array.prototype.map.call($("pref-opts").querySelectorAll("input:checked"), function (i) { return i.value; });
    });
    $("staples").addEventListener("change", function (ev) { S.staplesOn = ev.target.checked; });
    $("strict").addEventListener("change", function (ev) { S.strict = ev.target.checked; });
    $("closest-btn").addEventListener("click", function () { runSearch(false); });
    $("home-form").addEventListener("submit", function (ev) { ev.preventDefault(); submitHome(); });
  }

  /* ================================================================= results */
  function submitHome() {
    var input = $("ing-input");
    if (input.value.trim()) { commitText(input.value); input.value = ""; }
    hideSuggest();
    var err = $("form-error");
    if (!S.chips.length) { err.textContent = t("need_ingredient"); err.hidden = false; input.focus(); return; }
    err.hidden = true;
    var have = {};
    S.chips.forEach(function (c) { if (c.known) have[c.key] = true; });
    S.haveKeys = have;
    try { history.pushState({ ps: 1 }, ""); } catch (e) { /* ignore */ }
    runSearch(S.strict);
  }

  function rankOptions(strict) {
    return { haveKeys: S.haveKeys, cuisine: S.cuisine, prefs: S.prefs, staples: S.index.staples, staplesOn: S.staplesOn, strict: strict, subs: S.subs };
  }

  /* 1) real recipes (strict: every MAIN ingredient is there or can be swapped)  2) if none: Plate Story invents ideas
     3) if it cannot even do that: the "nothing found" page (with a button for recipes that use only some of the ingredients) */
  function runSearch(strict) {
    S.mode = "real"; S.canClosest = false; S.pos = 0;
    S.matches = PM.rankRecipes(S.recipes, rankOptions(strict));
    if (!S.matches.length) {
      var ideas = PG && PG.invent({ haveKeys: S.haveKeys, index: S.index, prefs: S.prefs, cuisine: S.cuisine, staplesOn: S.staplesOn });
      S.canClosest = !!strict && PM.rankRecipes(S.recipes, rankOptions(false)).length > 0;
      if (ideas && ideas.length) {
        S.mode = "invented"; S.genKind = strict ? "strict" : "none";
        S.matches = ideas.map(function (r) { return { recipe: r, score: PM.scoreRecipe(r, S.haveKeys, S.index.staples, S.staplesOn, S.subs, S.prefs) }; });
      }
    }
    showResultsOrNone();
  }

  function showResultsOrNone() {
    if (S.matches.length) { showRecipe(); return; }
    $("none-text").textContent = t(S.canClosest ? "none_strict_text" : "none_text");
    $("closest-btn").hidden = !S.canClosest;
    showView("none");
  }

  function showRecipe() {
    if (S.firstChipAt != null && S.firstRecipeSecs == null) S.firstRecipeSecs = Math.max(0, Math.round((performance.now() - S.firstChipAt) / 1000));
    S.stars = 0;
    showView("recipe");
  }

  /* what the user has + the basics (salt, pepper, oil, water) when the "I always have..." box is ticked */
  function haveWithBasics() {
    var h = {};
    Object.keys(S.haveKeys).forEach(function (k) { h[k] = true; });
    if (S.staplesOn) Object.keys(S.index.staples).forEach(function (k) { h[k] = true; });
    return h;
  }

  /* kinds: have, miss (main, missing), swap (main, covered by a swap), flavHave, flav (flavour/basics, missing), optHave, opt */
  function ingredientRow(ing, kind, recipe) {
    var icon = kind === "have" || kind === "optHave" || kind === "flavHave" ? '<span class="ico ico--ok">' + ICON.check + "</span>"
      : kind === "miss" ? '<span class="ico ico--miss">' + ICON.cross + "</span>"
      : kind === "swap" ? '<span class="ico ico--opt">' + ICON.swap + "</span>"
      : '<span class="ico ico--opt">' + ICON.dash + "</span>";
    var subs = "";
    if (kind === "miss" || kind === "swap" || kind === "flav") {
      var list = PM.findSubstitutes(ing, recipe, S.subs, haveWithBasics(), S.prefs, 2);
      subs = list.map(function (s) {
        var nm = esc(S.lang === "en" ? cap(pick(s, "name")) : pick(s, "name"));
        return '<div class="sub">' + ICON.swap + " " + t("sub_use", { name: "<strong>" + nm + "</strong>" }) +
          (s.have ? '<span class="tag">' + esc(t("sub_have_it")) + "</span>" : "") +
          "<small>" + esc(pick(s, "note")) + "</small></div>";
      }).join("");
      if (kind === "flav" && !list.some(function (x) { return x.have; })) subs += '<div class="sub sub--skip">' + esc(t("flav_skip")) + "</div>";
    }
    return "<li>" + icon + pic(String(ing.name_en).toLowerCase(), "sm", nameOf(ing)) + '<span class="ing__name">' + esc(nameOf(ing)) + '</span><span class="ing__qty">' + esc(pick(ing, "qty")) + "</span>" + subs + "</li>";
  }

  function recipeHtml() {
    var m = S.matches[S.pos], r = m.recipe, sc = m.score;
    var done = !!S.accepted[r.id];
    var cuisineName = t("cuisine_" + r.cuisine);
    var have = sc.have.map(function (i) { return ingredientRow(i, "have", r); }).join("");
    var miss = sc.uncovered.map(function (i) { return ingredientRow(i, "miss", r); }).join("");
    var swapped = sc.swapped.map(function (i) { return ingredientRow(i, "swap", r); }).join("");
    var flavour = sc.flavourHave.map(function (i) { return ingredientRow(i, "flavHave", r); }).join("") +
      sc.flavourMissing.map(function (i) { return ingredientRow(i, "flav", r); }).join("");
    var opt = sc.optionalHave.map(function (i) { return ingredientRow(i, "optHave", r); }).join("") +
      sc.optionalMissing.map(function (i) { return ingredientRow(i, "opt", r); }).join("");
    var basics = sc.basics.map(function (i) { return ingredientRow(i, "have", r); }).join("");
    var steps = (S.lang === "ar" ? r.steps_ar : r.steps_en) || r.steps_en;
    var high = sc.percent >= 75 ? " is-high" : "";
    var gen = !!r.generated;
    var banner = "";
    if (S.mode === "invented") {
      banner = '<div class="gen-banner" role="status"><p>' + esc(t(S.genKind === "strict" ? "gen_banner_strict" : "gen_banner_none")) + "</p>" +
        (S.canClosest ? '<button type="button" class="btn btn--small" data-action="closest">' + esc(t("closest_btn")) + "</button>" : "") + "</div>";
    }
    var unusedNames = (r.unused || []).map(function (k) { var e = S.index.entries[k]; return e ? nameOf(e) : k; });
    var genNote = gen ? '<div class="gen-note"><p>' + esc(t("gen_note")) + "</p>" + (unusedNames.length ? "<p>" + esc(t("gen_unused", { names: unusedNames.join(S.lang === "ar" ? "، " : ", ") })) + "</p>" : "") + "</div>" : "";
    var matchBlock = gen ? "" :
      '<div class="match"><div class="match__row"><span class="match__big">' + esc(t("percent_match", { p: sc.percent })) + '</span><span class="match__text">' +
      esc(t("you_have_x_of_y", { have: sc.haveCount, total: sc.total })) + '</span></div><div class="meter' + high + '" role="presentation"><i style="width:' + sc.percent + '%"></i></div>' +
      (sc.swapped.length ? '<p class="match__swaps">' + esc(t("swaps_note", { n: sc.swapped.length })) + "</p>" : "") +
      (sc.ready ? '<p class="match__ready">' + ICON.check.replace("<svg ", '<svg width="18" height="18" style="vertical-align:-3px" ') + " " + esc(t("ready_now")) + "</p>" : "") + "</div>";
    var starBtns = [1, 2, 3, 4, 5].map(function (n) {
      return '<button type="button" class="star" data-star="' + n + '" aria-pressed="false" aria-label="' + esc(t("star_label", { n: n })) + '">' + ICON.star + "</button>";
    }).join("");

    return '<div class="recipe-top"><button type="button" class="btn btn--ghost btn--small" data-action="home">' + ICON.back + "<span>" + esc(t("back_btn")) + "</span></button>" +
      '<span class="counter">' + esc(t("match_n_of_m", { n: S.pos + 1, m: S.matches.length })) + "</span></div>" +
      banner +

      '<article aria-labelledby="recipe-title"><div class="hero"><img class="photo" src="' + esc(r.image) + '" alt="' + esc(pick(r, "name")) + '" width="800" height="500">' +
      "<div><h2 id=\"recipe-title\" tabindex=\"-1\">" + esc(pick(r, "name")) + "</h2>" +
      '<ul class="meta"><li>' + ICON.clock + esc(t("time_min", { n: r.time_minutes })) + "</li><li>" + ICON.people + esc(t("servings", { n: r.servings })) + "</li><li>" + (gen ? '<span class="badge">' + esc(t("gen_badge")) + "</span>" : esc(t("cuisine_tag", { c: cuisineName }))) + "</li></ul>" +
      (r.sample ? '<p class="sample">' + esc(t("sample_note")) + "</p>" : "") + "</div></div>" +

      genNote + matchBlock +

      '<div class="cols"><section class="panel" aria-labelledby="ing-title"><h3 id="ing-title">' + esc(t("h_ingredients")) + "</h3>" +
      (have ? '<h3 class="h-have">' + esc(t("h_have")) + ' <span class="count">' + sc.have.length + '</span></h3><ul class="ings">' + have + "</ul>" : "") +
      (miss ? '<h3 class="h-miss">' + esc(t("h_missing")) + ' <span class="count">' + sc.uncovered.length + '</span></h3><ul class="ings">' + miss + "</ul>"
            : (swapped ? "" : '<p class="allset">' + esc(t("all_set")) + "</p>")) +
      (swapped ? '<h3 class="h-swap">' + esc(t("h_swapped")) + ' <span class="count">' + sc.swapped.length + '</span></h3><ul class="ings">' + swapped + "</ul>" : "") +
      (flavour ? "<h3>" + esc(t("h_flavour")) + '</h3><ul class="ings">' + flavour + "</ul>" : "") +
      (basics ? "<h3>" + esc(t("h_basics")) + '</h3><ul class="ings">' + basics + "</ul>" : "") +
      (opt ? "<h3>" + esc(t("h_optional")) + '</h3><ul class="ings">' + opt + "</ul>" : "") +
      '</section><section class="panel" aria-labelledby="steps-title"><h3 id="steps-title">' + esc(t("h_steps")) + '</h3><ol class="steps">' +
      steps.map(function (s) { return "<li><span>" + esc(s) + "</span></li>"; }).join("") + "</ol></section></div></article>" +

      '<p id="accepted-msg" class="accepted-msg" role="status"' + (done ? "" : " hidden") + ">" + esc(t("accepted_msg")) + "</p>" +

      '<section id="feedback" class="card feedback" aria-labelledby="fb-title"><h3 id="fb-title">' + esc(t("feedback_title")) + '</h3>' +
      '<div class="stars" role="group" aria-label="' + esc(t("feedback_title")) + '">' + starBtns + "</div>" +
      '<label class="label" for="fb-comment">' + esc(t("comment_label")) + '</label><textarea id="fb-comment" rows="3" maxlength="500" placeholder="' + esc(t("comment_ph")) + '"></textarea>' +
      (FORM ? '<p class="hint">' + esc(t("feedback_privacy")) + "</p>" : "") +
      '<button type="button" class="btn btn--soft" data-action="save-feedback">' + esc(t("save_feedback")) + '</button><p id="fb-status" class="fbstatus" role="status"></p></section>' +

      '<div class="actionbar"><button type="button" class="btn ' + (done ? "btn--done" : "btn--primary") + ' wide" data-action="accept"' + (done ? ' aria-disabled="true"' : "") + ">" +
      (done ? ICON.check : "") + "<span>" + esc(done ? t("accepted_btn") : t("accept_btn")) + "</span></button>" +
      '<button type="button" class="btn btn--soft" data-action="another"><span>' + esc(t("another_btn")) + "</span></button></div>";
  }

  function renderRecipe() {
    var box = $("view-recipe");
    box.innerHTML = recipeHtml();
    updateStars();
  }
  function updateStars() {
    Array.prototype.forEach.call(document.querySelectorAll("#view-recipe .star"), function (b) {
      var on = Number(b.getAttribute("data-star")) <= S.stars;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function bindRecipe() {
    $("view-recipe").addEventListener("click", function (ev) {
      var star = ev.target.closest("[data-star]");
      if (star) { S.stars = Number(star.getAttribute("data-star")); updateStars(); var st = $("fb-status"); if (st) { st.textContent = ""; st.className = "fbstatus"; } return; }
      var a = ev.target.closest("[data-action]");
      if (!a) return;
      var action = a.getAttribute("data-action");
      if (action === "accept") acceptRecipe();
      else if (action === "another") nextRecipe();
      else if (action === "save-feedback") saveFeedback();
      else if (action === "home") goHome();
      else if (action === "closest") runSearch(false);
    });
    document.addEventListener("click", function (ev) {
      var a = ev.target.closest("#view-done [data-action='home'], #view-none [data-action='home']");
      if (a) goHome();
    });
    $("again-btn").addEventListener("click", function () { S.pos = 0; showRecipe(); });
    window.addEventListener("popstate", function () { if (S.view !== "home" && S.view !== "boot") showView("home", true); });
  }

  function goHome() {
    if (history.state && history.state.ps) history.back(); else showView("home");
  }

  function acceptRecipe() {
    var r = S.matches[S.pos].recipe;
    S.accepted[r.id] = true;
    var btn = document.querySelector('#view-recipe [data-action="accept"]');
    btn.className = "btn btn--done wide";
    btn.setAttribute("aria-disabled", "true");
    btn.innerHTML = ICON.check + "<span>" + esc(t("accepted_btn")) + "</span>";
    var msg = $("accepted-msg");
    msg.hidden = false;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    $("feedback").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  }

  function nextRecipe() {
    if (S.pos + 1 >= S.matches.length) { $("done-text").textContent = t("done_text", { n: S.matches.length }); showView("done"); }
    else { S.pos++; showRecipe(); }
  }

  /* ================================================================= feedback + CSV + premium */
  function saveFeedback() {
    var st = $("fb-status");
    if (!S.stars) { st.textContent = t("pick_stars"); st.className = "fbstatus err"; return; }
    var m = S.matches[S.pos], r = m.recipe;
    var rows = readJSON(KEYS.feedback, []);
    rows.push({
      timestamp: new Date().toISOString(),
      recipe_id: r.id, recipe_name_en: r.name_en,
      stars: S.stars, comment: ($("fb-comment").value || "").trim(),
      language: S.lang, accepted: S.accepted[r.id] ? "yes" : "no",
      match_percent: m.score.percent,
      ingredients_entered: S.chips.map(function (c) { return c.text; }).join("; "),
      cuisine_filter: S.cuisine, preferences: S.prefs.join("; "),
      seconds_to_first_recipe: S.firstRecipeSecs == null ? "" : S.firstRecipeSecs
    });
    try { store.setItem(KEYS.feedback, JSON.stringify(rows)); } catch (e) { /* storage full or blocked */ }
    S.stars = 0; updateStars();
    var last = rows[rows.length - 1];
    $("fb-comment").value = "";
    renderTeamStats();
    if (!FORM) { st.textContent = t("feedback_saved"); st.className = "fbstatus ok"; return; }
    enqueue({
      type: "feedback", recipe: last.recipe_id, stars: last.stars, comment: last.comment, language: last.language,
      details: ["accepted=" + last.accepted, "match=" + last.match_percent + "%", "ingredients=" + last.ingredients_entered,
        "cuisine=" + last.cuisine_filter, "preferences=" + (last.preferences || "none"),
        "seconds_to_first_recipe=" + (last.seconds_to_first_recipe === "" ? "-" : last.seconds_to_first_recipe), "recipe_name=" + last.recipe_name_en].join(" | ")
    });
    flushOutbox().then(function () {
      var el = $("fb-status");
      if (!el) return;
      el.textContent = t(readJSON(KEYS.outbox, []).length ? "feedback_queued" : "feedback_sent"); el.className = "fbstatus ok";
    });
  }

  function downloadCsv() {
    var rows = readJSON(KEYS.feedback, []);
    if (!rows.length) { S.teamMsgKey = "csv_none"; renderTeamStats(); return; }
    S.teamMsgKey = ""; renderTeamStats();
    var blob = new Blob([PM.toCsv(CSV_COLUMNS, rows)], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = "plate-story-feedback-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function countPremium() {
    var n = Number(store.getItem(KEYS.premium) || 0) + 1;
    try { store.setItem(KEYS.premium, String(n)); } catch (e) { /* ignore */ }
    S.premiumThanked = true;
    renderTeamStats();
    if (FORM) { enqueue({ type: "premium_click", language: S.lang, details: "clicks_on_this_device=" + n }); flushOutbox(); }
  }

  function renderTeamStats() {
    $("premium-thanks").textContent = S.premiumThanked ? t("premium_thanks") : "";
    $("team-msg").textContent = S.teamMsgKey ? t(S.teamMsgKey) : "";
    $("team-text").textContent = t(FORM ? "team_text_on" : (CFG.FORM_PREFILLED_URL ? "team_text_bad" : "team_text_off"));
    var pending = FORM ? readJSON(KEYS.outbox, []).length : 0;
    $("team-stats").textContent = t("stat_feedback", { n: readJSON(KEYS.feedback, []).length }) + "  ·  " + t("stat_premium", { n: Number(store.getItem(KEYS.premium) || 0) }) +
      (pending ? "  ·  " + t("stat_pending", { n: pending }) : "");
  }

  function clearData() {
    var btn = $("clear-btn");
    if (!S.clearArmed) {                       // first click only asks "are you sure?" (no pop-up)
      S.clearArmed = true;
      btn.textContent = t("clear_confirm");
      clearTimeout(S.clearTimer);
      S.clearTimer = setTimeout(function () { S.clearArmed = false; btn.textContent = t("clear_btn"); }, 4000);
      return;
    }
    clearTimeout(S.clearTimer);
    S.clearArmed = false;
    store.removeItem(KEYS.feedback); store.removeItem(KEYS.premium); store.removeItem(KEYS.outbox);
    btn.textContent = t("clear_btn");
    S.teamMsgKey = "clear_done"; S.premiumThanked = false;
    renderTeamStats();
  }

  /* ================================================================= views */
  function renderCurrentView() {
    if (S.view === "recipe" && S.matches.length) renderRecipe();
    if (S.view === "done") $("done-text").textContent = t("done_text", { n: S.matches.length });
    if (S.view === "none") $("none-text").textContent = t(S.canClosest ? "none_strict_text" : "none_text");
  }

  function showView(name, noFocus) {
    S.view = name;
    ["home", "recipe", "done", "none"].forEach(function (v) { $("view-" + v).hidden = v !== name; });
    $("boot-msg").hidden = true;
    $("main").classList.toggle("wrap--recipe", name === "recipe");
    if (name === "recipe") renderRecipe();
    window.scrollTo(0, 0);
    if (!noFocus) {
      var h = name === "home" ? $("home-title") : name === "recipe" ? $("recipe-title") : name === "done" ? $("done-title") : $("none-title");
      if (h) h.focus({ preventScroll: true });
    }
  }

  /* ================================================================= start */
  function boot() {
    var saved = store.getItem(KEYS.lang);
    var lang = saved === "ar" || saved === "en" ? saved : ((navigator.language || "en").toLowerCase().indexOf("ar") === 0 ? "ar" : "en");
    applyLang(lang);
    $("lang-btn").addEventListener("click", function () { applyLang(S.lang === "ar" ? "en" : "ar"); });
    $("premium-btn").addEventListener("click", countPremium);
    $("csv-btn").addEventListener("click", downloadCsv);
    $("clear-btn").addEventListener("click", clearData);
    bindHome(); bindRecipe();

    // the picture list is optional: if it fails to load, the site still works (letter tiles instead of pictures)
    var picsReq = fetch("data/ingredients.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    Promise.all([fetch("data/recipes.json"), fetch("data/substitutes.json"), picsReq]).then(function (res) {
      if (!res[0].ok || !res[1].ok) throw new Error("HTTP error");
      return Promise.all([res[0].json(), res[1].json(), res[2]]);
    }).then(function (docs) {
      S.recipesDoc = docs[0]; S.subsDoc = docs[1];
      S.pics = (docs[2] && docs[2].ingredients) || {};
      S.recipes = S.recipesDoc.recipes; S.subs = S.subsDoc.substitutes;
      S.index = PM.buildIndex(S.recipesDoc, S.subsDoc);
      buildPicker();
      renderOptions(); renderChips(); renderPicker(); renderTeamStats();
      showView("home", true);
      window.addEventListener("online", flushOutbox);
      flushOutbox();
    }).catch(function () {
      var b = $("boot-msg");
      b.textContent = t("load_error");
      b.classList.add("is-error");
    });
  }

  boot();
})();
