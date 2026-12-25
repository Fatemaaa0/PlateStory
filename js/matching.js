/* Plate Story - matching logic (no page code here, so it can be tested on its own).
   Works in the browser (window.PlateMatch) and in Node (require) for the unit tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PlateMatch = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- text normalising (English and Arabic) ---------- */
  var AR_MARKS = /[\u064B-\u065F\u0670\u0640]/g; // tashkeel + tatweel

  function singularWord(w) {
    if (!/^[a-z]{4,}$/.test(w)) return w;
    if (/ies$/.test(w)) return w.slice(0, -3) + "y";
    if (/(oes|ches|shes|sses)$/.test(w)) return w.slice(0, -2);
    if (/(ss|us|is)$/.test(w)) return w;
    if (/s$/.test(w)) return w.slice(0, -1);
    return w;
  }

  function normalize(text) {
    var s = String(text == null ? "" : text).toLowerCase().normalize("NFKC");
    s = s.replace(AR_MARKS, "")
      .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627") // alef forms -> alef
      .replace(/\u0649/g, "\u064A")                      // alef maksura -> ya
      .replace(/\u0629/g, "\u0647")                      // ta marbuta -> ha
      .replace(/[^a-z0-9\u0621-\u064A\s]/g, " ");
    var words = s.split(/\s+/).filter(Boolean).map(function (w) {
      if (w.length > 3 && w.indexOf("\u0627\u0644") === 0) w = w.slice(2); // Arabic "al-"
      return singularWord(w);
    });
    return words.join(" ");
  }

  function keyOf(ing) { return String(ing.name_en).toLowerCase().trim(); }

  /* ---------- index of every known ingredient name ---------- */
  function buildIndex(recipesDoc, subsDoc) {
    var entries = {};           // key -> {key, name_en, name_ar, count}
    var lookup = {};            // normalized name -> key
    var staples = {};
    (recipesDoc.staples || []).forEach(function (k) { staples[String(k).toLowerCase()] = true; });

    function add(en, ar, counts) {
      var key = String(en).toLowerCase().trim();
      if (!entries[key]) entries[key] = { key: key, name_en: en, name_ar: ar, count: 0 };
      if (counts) entries[key].count++;
      return key;
    }
    recipesDoc.recipes.forEach(function (r) {
      r.ingredients.forEach(function (i) { add(i.name_en, i.name_ar, !i.optional); });
    });
    ((subsDoc && subsDoc.substitutes) || []).forEach(function (s) {
      add(s.a.name_en, s.a.name_ar, false);
      add(s.b.name_en, s.b.name_ar, false);
    });
    Object.keys(entries).forEach(function (k) {
      lookup[normalize(entries[k].name_en)] = k;
      lookup[normalize(entries[k].name_ar)] = k;
    });
    var aliases = recipesDoc.aliases || {};
    Object.keys(aliases).forEach(function (canon) {
      var k = canon.toLowerCase();
      if (!entries[k]) return;
      aliases[canon].forEach(function (a) { var n = normalize(a); if (n && !lookup[n]) lookup[n] = k; });
    });
    return { entries: entries, lookup: lookup, staples: staples };
  }

  /* what the user typed -> ingredient key, or null if we don't know it */
  function resolve(text, index) {
    var n = normalize(text);
    if (!n) return null;
    if (index.lookup[n]) return index.lookup[n];
    var names = Object.keys(index.lookup), best = null, i;
    if (n.length >= 3) {                       // partial word: "chick" -> chicken (shortest name wins)
      for (i = 0; i < names.length; i++) {
        if (names[i].indexOf(n) === 0 && (best === null || names[i].length < best.length)) best = names[i];
      }
      if (best) return index.lookup[best];
    }
    best = null;                               // longer phrase: "red onion" -> onion (longest name wins)
    var padded = " " + n + " ";
    for (i = 0; i < names.length; i++) {
      if (names[i].length >= 3 && padded.indexOf(" " + names[i] + " ") !== -1 && (best === null || names[i].length > best.length)) best = names[i];
    }
    return best ? index.lookup[best] : null;
  }

  /* suggestions while typing */
  function suggest(query, index, lang, exclude, limit) {
    var q = normalize(query);
    if (!q) return [];
    var out = [];
    Object.keys(index.entries).forEach(function (k) {
      if (exclude && exclude[k]) return;
      var e = index.entries[k];
      var nameShown = normalize(lang === "ar" ? e.name_ar : e.name_en);
      var nameOther = normalize(lang === "ar" ? e.name_en : e.name_ar);
      var rank = -1;
      if (nameShown.indexOf(q) === 0) rank = 0;
      else if ((" " + nameShown).indexOf(" " + q) !== -1) rank = 1;
      else if (nameOther.indexOf(q) === 0) rank = 2;
      else if (nameShown.indexOf(q) !== -1) rank = 3;
      if (rank >= 0) out.push({ e: e, rank: rank, len: nameShown.length });
    });
    out.sort(function (a, b) { return a.rank - b.rank || a.len - b.len || b.e.count - a.e.count; });
    return out.slice(0, limit || 6).map(function (x) { return x.e; });
  }

  /* most useful ingredients to offer as one-tap buttons */
  function popular(index, limit, exclude) {
    return Object.keys(index.entries)
      .filter(function (k) { return !index.staples[k] && !(exclude && exclude[k]) && index.entries[k].count > 0; })
      .sort(function (a, b) { return index.entries[b].count - index.entries[a].count || a.localeCompare(b); })
      .slice(0, limit)
      .map(function (k) { return index.entries[k]; });
  }

  /* ---------- scoring one recipe ----------
     MAIN ingredients (what the dish is built from) decide the match. Ingredients marked "main": false in recipes.json
     (oil, water, salt, spices, herbs, sauces, garlic...) never block a recipe: the user gets a swap, or can leave them out.
     Optional ingredients are shown but are not counted either way.
     A main ingredient the user does not have is "swapped" when a substitute from substitutes.json is something the user has. */
  function scoreRecipe(recipe, haveKeys, staples, staplesOn, subs, prefs) {
    var res = { have: [], missing: [], swapped: [], uncovered: [], flavourHave: [], flavourMissing: [], optionalHave: [], optionalMissing: [], basics: [],
      total: 0, haveCount: 0, coveredCount: 0, percent: 0, ready: false };
    var haveAll = {};                                   // what the user has + the basics (salt, oil...) if they ticked that box
    Object.keys(haveKeys).forEach(function (k) { haveAll[k] = true; });
    if (staplesOn) Object.keys(staples || {}).forEach(function (k) { haveAll[k] = true; });
    recipe.ingredients.forEach(function (ing) {
      var k = keyOf(ing);
      if (staplesOn && staples[k] && !ing.optional) { res.basics.push(ing); return; }
      var has = !!haveKeys[k];
      if (ing.optional) { (has ? res.optionalHave : res.optionalMissing).push(ing); return; }
      if (ing.main === false) { (has ? res.flavourHave : res.flavourMissing).push(ing); return; }
      if (has) { res.have.push(ing); return; }
      res.missing.push(ing);
      var covered = subs && subs.length && findSubstitutes(ing, recipe, subs, haveAll, prefs, 20).some(function (x) { return x.have; });
      (covered ? res.swapped : res.uncovered).push(ing);
    });
    res.total = res.have.length + res.missing.length;
    res.haveCount = res.have.length;
    res.coveredCount = res.have.length + res.swapped.length;
    res.percent = res.total ? Math.round((100 * res.coveredCount) / res.total) : 0;
    res.ready = res.total > 0 && res.uncovered.length === 0;   // every main ingredient is there, or has a swap the user holds
    return res;
  }

  function cuisineMatches(recipeCuisine, selected) {
    if (!selected || selected === "any") return true;
    if (recipeCuisine === selected) return true;
    return selected === "gulf" && recipeCuisine === "bahraini"; // Bahrain is part of the Gulf
  }

  function hasAllTags(recipe, prefs) {
    var tags = recipe.tags || [];
    return prefs.every(function (p) { return tags.indexOf(p) !== -1; });
  }

  /* Ranking: recipes the user can cook now (every main ingredient there or swappable) come first. Inside each group:
     how complete the recipe is (65%) + how many of the user's own ingredients it uses (35%).
     The second part stops a bean dish from beating a chicken dish when the user typed chicken. */
  var WEIGHT_COMPLETE = 0.65, WEIGHT_USED = 0.35;

  /* best match first. options: {haveKeys, cuisine, prefs[], staples, staplesOn, strict, subs}
     A recipe needs at least one MAIN ingredient the user really has.
     strict = only recipes the user can cook now (score.ready), so the missing main ingredients all have a swap the user holds. */
  function rankRecipes(recipes, o) {
    var list = [];
    var userKeys = Object.keys(o.haveKeys);
    recipes.forEach(function (r, order) {
      if (!cuisineMatches(r.cuisine, o.cuisine)) return;
      if (!hasAllTags(r, o.prefs || [])) return;
      var s = scoreRecipe(r, o.haveKeys, o.staples, o.staplesOn, o.subs || [], o.prefs);
      if (s.haveCount === 0) return;           // none of the main ingredients is something the user has
      if (o.strict && !s.ready) return;
      var inRecipe = {};
      r.ingredients.forEach(function (i) { inRecipe[keyOf(i)] = true; });
      var used = userKeys.filter(function (k) { return inRecipe[k]; }).length;
      s.usedCount = used;
      s.rank = WEIGHT_COMPLETE * s.percent + WEIGHT_USED * (userKeys.length ? (100 * used) / userKeys.length : 0);
      list.push({ recipe: r, score: s, order: order });
    });
    list.sort(function (a, b) {
      return (b.score.ready ? 1 : 0) - (a.score.ready ? 1 : 0) ||
        b.score.rank - a.score.rank ||
        b.score.percent - a.score.percent ||
        b.score.haveCount - a.score.haveCount ||
        a.score.uncovered.length - b.score.uncovered.length ||
        (a.recipe.sample ? 1 : 0) - (b.recipe.sample ? 1 : 0) ||   // on a tie, the team's real recipes come before demo samples
        a.recipe.time_minutes - b.recipe.time_minutes ||
        a.order - b.order;
    });
    return list;
  }

  /* ---------- substitutes ---------- */
  function expandPrefs(prefs) {            // vegan also means vegetarian and no dairy
    var set = {};
    (prefs || []).forEach(function (p) { set[p] = true; });
    if (set.vegan) { set.vegetarian = true; set["no-dairy"] = true; }
    return set;
  }

  /* options for one missing ingredient: [{name_en,name_ar,note_en,note_ar,have}] */
  function findSubstitutes(ing, recipe, subs, haveKeys, prefs, limit) {
    var key = keyOf(ing), wanted = expandPrefs(prefs), inRecipe = {}, out = [];
    recipe.ingredients.forEach(function (i) { inRecipe[keyOf(i)] = true; });
    subs.forEach(function (s) {
      var use = null;
      if (keyOf(s.a) === key) use = s.b;
      else if (s.two_way && keyOf(s.b) === key) use = s.a;
      if (!use) return;
      var uk = keyOf(use);
      if (inRecipe[uk]) return;                                   // recipe already needs it
      if ((s.breaks || []).some(function (t) { return wanted[t]; })) return; // would break the diet
      out.push({ name_en: use.name_en, name_ar: use.name_ar, note_en: s.note_en, note_ar: s.note_ar, have: !!haveKeys[uk] });
    });
    out.sort(function (a, b) { return (b.have ? 1 : 0) - (a.have ? 1 : 0); });
    return out.slice(0, limit || 2);
  }

  /* ---------- CSV ---------- */
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;                      // stop spreadsheet formulas
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function toCsv(columns, rows) {
    var lines = [columns.map(csvCell).join(",")];
    rows.forEach(function (r) { lines.push(columns.map(function (c) { return csvCell(r[c]); }).join(",")); });
    return "\ufeff" + lines.join("\r\n") + "\r\n";                // BOM so Excel shows Arabic correctly
  }

  return {
    normalize: normalize, keyOf: keyOf, buildIndex: buildIndex, resolve: resolve, suggest: suggest,
    popular: popular, scoreRecipe: scoreRecipe, cuisineMatches: cuisineMatches, rankRecipes: rankRecipes,
    expandPrefs: expandPrefs, findSubstitutes: findSubstitutes, toCsv: toCsv
  };
});
