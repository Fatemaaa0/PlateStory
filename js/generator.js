/* Plate Story - "invent a recipe" (no AI, no server).
   Used ONLY when none of the recipes in data/recipes.json can be cooked with what the user has.
   It builds up to 3 simple, safe ideas from the user's own ingredients with fixed templates (rice pot, pasta, eggs, skillet,
   potato bake, soup, bean stew, wrap/sandwich, salad, pancakes, smoothie). Every idea is in English and Arabic and is clearly marked
   as an idea that the team has not cooked.  Works in the browser (window.PlateGen) and in Node (require) for the tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PlateGen = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- what each known ingredient is (for cooking). Anything not listed is ignored ("not used") ---------- */
  var KIND = {
    "chicken": "meat", "minced meat": "meat", "lamb": "meat", "turkey slices": "deli", "fish": "fish", "egg": "egg",
    "black beans": "legume", "kidney beans": "legume", "chickpeas": "legume", "fava beans": "legume", "red lentils": "lentil",
    "rice": "rice", "pasta": "pasta", "potato": "potato", "onion": "onion", "tomato": "tomato", "tomato paste": "paste",
    "eggplant": "veg", "zucchini": "veg", "bell pepper": "veg", "carrot": "veg", "mushrooms": "veg", "okra": "veg", "spinach": "veg",
    "sweet corn": "veg", "celery": "veg", "green onion": "veg", "lettuce": "leaf",
    "pita bread": "bread", "tortilla": "bread", "sliced bread": "bread", "flour": "flour", "bread crumbs": "crumbs",
    "milk": "milk", "almond milk": "milk", "cheese": "cheese", "cream": "cream", "sour cream": "cream", "yogurt": "yogurt",
    "butter": "fat", "ghee": "fat", "banana": "banana", "dates": "dates", "sugar": "sugar", "honey": "honey", "baking powder": "leaven",
    "garlic": "aromatic", "fresh ginger": "aromatic", "green chili": "aromatic",
    "lemon": "citrus", "lime": "citrus", "parsley": "herb", "fresh coriander": "herb", "dill": "herb", "fresh basil": "herb",
    "mayonnaise": "sauce", "mustard": "sauce", "ketchup": "sauce", "tahina": "sauce"
  };
  ["baharat", "cardamom", "cinnamon", "cumin", "turmeric", "ground coriander", "dried lime", "dried oregano", "garam masala", "sumac",
    "chili powder", "curry powder", "garlic powder", "saffron", "bay leaves", "ground ginger", "stock cubes"].forEach(function (k) { KIND[k] = "spice"; });

  /* ---------- quantities for 2 servings: [English, Arabic] ---------- */
  var Q = {
    "chicken": ["300 g, cut into small pieces", "300 جرام مقطّعة قطعًا صغيرة"],
    "lamb": ["300 g, cut into small pieces", "300 جرام مقطّعة قطعًا صغيرة"],
    "minced meat": ["250 g", "250 جرام"],
    "turkey slices": ["4 slices", "4 شرائح"],
    "fish": ["2 fillets (about 300 g)", "قطعتا فيليه (حوالي 300 جرام)"],
    "black beans": ["1 can (about 1½ cups), drained and rinsed", "علبة (حوالي كوب ونصف) مصفّاة ومغسولة"],
    "kidney beans": ["1 can (about 1½ cups), drained and rinsed", "علبة (حوالي كوب ونصف) مصفّاة ومغسولة"],
    "chickpeas": ["1 can (about 1½ cups), drained and rinsed", "علبة (حوالي كوب ونصف) مصفّاة ومغسولة"],
    "fava beans": ["1 can (about 1½ cups), drained and rinsed", "علبة (حوالي كوب ونصف) مصفّاة ومغسولة"],
    "red lentils": ["½ cup, rinsed", "نصف كوب مغسول"],
    "rice": ["1 cup", "كوب"], "pasta": ["200 g", "200 جرام"],
    "potato": ["2 medium", "حبتان متوسطتان"], "onion": ["1 medium, chopped", "حبة متوسطة مفرومة"],
    "tomato": ["2 medium, chopped", "حبتان متوسطتان مفرومتان"], "tomato paste": ["2 tbsp", "ملعقتان كبيرتان"],
    "eggplant": ["1 medium, diced", "حبة متوسطة مقطّعة مكعبات"], "zucchini": ["1 medium, diced", "حبة متوسطة مقطّعة مكعبات"],
    "bell pepper": ["1, chopped", "حبة مفرومة"], "carrot": ["1 medium, diced", "حبة متوسطة مقطّعة مكعبات"],
    "mushrooms": ["150 g, sliced", "150 جرام شرائح"], "okra": ["200 g", "200 جرام"], "spinach": ["2 handfuls", "حفنتان"],
    "sweet corn": ["½ cup", "نصف كوب"], "celery": ["1 stalk, sliced", "ساق واحدة شرائح"], "green onion": ["2, sliced", "حبتان شرائح"],
    "lettuce": ["a few leaves", "بضع ورقات"], "pita bread": ["2 pieces", "قطعتان"], "tortilla": ["2", "حبتان"], "sliced bread": ["4 slices", "4 شرائح"],
    "flour": ["1 cup", "كوب"], "bread crumbs": ["¼ cup", "ربع كوب"], "cheese": ["½ cup, grated", "نصف كوب مبشور"],
    "cream": ["½ cup", "نصف كوب"], "sour cream": ["½ cup", "نصف كوب"], "yogurt": ["¾ cup", "ثلاثة أرباع الكوب"],
    "butter": ["1 tbsp", "ملعقة كبيرة"], "ghee": ["1 tbsp", "ملعقة كبيرة"],
    "banana": ["2", "حبتان"], "dates": ["4, pitted", "4 حبات منزوعة النوى"], "sugar": ["1 tbsp", "ملعقة كبيرة"], "honey": ["1 tbsp", "ملعقة كبيرة"],
    "baking powder": ["1 tsp", "ملعقة صغيرة"],
    "garlic": ["2 cloves, chopped", "فصّان مفرومان"], "fresh ginger": ["1 tsp, grated", "ملعقة صغيرة مبشورة"], "green chili": ["1, chopped", "حبة مفرومة"],
    "lemon": ["½", "نصف حبة"], "lime": ["½", "نصف حبة"],
    "parsley": ["a small handful, chopped", "حفنة صغيرة مفرومة"], "fresh coriander": ["a small handful, chopped", "حفنة صغيرة مفرومة"],
    "dill": ["a small handful, chopped", "حفنة صغيرة مفرومة"], "fresh basil": ["a few leaves", "بضع ورقات"],
    "mayonnaise": ["1 tbsp", "ملعقة كبيرة"], "mustard": ["1 tsp", "ملعقة صغيرة"], "ketchup": ["1 tbsp", "ملعقة كبيرة"], "tahina": ["1 tbsp", "ملعقة كبيرة"],
    "cinnamon": ["¼ tsp", "ربع ملعقة صغيرة"], "saffron": ["a pinch", "رشة"], "bay leaves": ["1", "ورقة واحدة"], "stock cubes": ["1 cube", "مكعب واحد"],
    "dried lime": ["1", "حبة واحدة"]
  };
  var Q_SPICE = ["1 tsp", "ملعقة صغيرة"];

  /* the basics: [English name, Arabic name] is only a fallback when the data has no entry */
  var FALLBACK_NAME = {
    "vegetable oil": ["vegetable oil", "زيت نباتي"], "salt": ["salt", "ملح"], "black pepper": ["black pepper", "فلفل أسود"], "water": ["water", "ماء"]
  };

  /* ---------- diet: which kinds a preference removes ---------- */
  var NO_MEAT = { meat: 1, fish: 1, deli: 1 };
  var NO_DAIRY = { milk: 1, cheese: 1, cream: 1, yogurt: 1, fat: 1 };
  var NO_GLUTEN = { flour: 1, pasta: 1, bread: 1, crumbs: 1 };
  function allowedKey(key, wanted) {
    var kind = KIND[key];
    if (!kind) return true;
    if ((wanted.vegetarian || wanted.vegan) && NO_MEAT[kind]) return false;
    if ((wanted.vegan || wanted["no-dairy"]) && NO_DAIRY[kind]) return false;
    if (wanted["no-gluten"] && NO_GLUTEN[kind]) return false;
    if (wanted.vegan && (kind === "egg" || key === "honey" || key === "mayonnaise")) return false;
    return true;
  }
  function wantedSet(prefs) {
    var set = {};
    (prefs || []).forEach(function (p) { set[p] = true; });
    if (set.vegan) { set.vegetarian = true; set["no-dairy"] = true; }
    return set;
  }

  /* ---------- small text helpers ---------- */
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function listEn(a) { return a.length < 2 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function listAr(a) { return a.length < 2 ? (a[0] || "") : a.slice(0, -1).join("، ") + " و" + a[a.length - 1]; }
  /* Arabic "the": names in the data have no "ال". Phrases that already contain one (معجون الطماطم) are left alone. */
  var DEF_FIX = { "turkey slices": "شرائح الديك الرومي", "lamb": "لحم الضأن", "sliced bread": "خبز التوست", "baking powder": "البيكنج باودر", "stock cubes": "مكعبات المرق" };
  function defAr(key, name) {
    if (DEF_FIX[key]) return DEF_FIX[key];
    var words = String(name).split(" ");
    if (words.some(function (w) { return w.indexOf("ال") === 0; })) return name;
    return words.map(function (w) { return "ال" + w; }).join(" ");
  }

  /* ================================================================= build */
  function invent(o) {
    var index = o.index, staples = o.staples || index.staples || {};
    var wanted = wantedSet(o.prefs);
    var picks = Object.keys(o.haveKeys || {}).filter(function (k) { return index.entries[k] && !staples[k]; });
    var usable = picks.filter(function (k) { return allowedKey(k, wanted) && KIND[k]; });

    var P = {};                                  // kind -> [keys]
    usable.forEach(function (k) { (P[KIND[k]] = P[KIND[k]] || []).push(k); });
    function get(kind) { return P[kind] || []; }
    function some() { for (var i = 0; i < arguments.length; i++) if (get(arguments[i]).length) return true; return false; }
    function many() { var out = []; for (var i = 0; i < arguments.length; i++) out = out.concat(get(arguments[i])); return out; }

    function nm(key, lang) {
      var e = index.entries[key], f = FALLBACK_NAME[key];
      return lang === "ar" ? (e ? e.name_ar : f ? f[1] : key) : (e ? e.name_en : f ? f[0] : key);
    }
    function names(keys, lang) { return keys.map(function (k) { return nm(k, lang); }); }
    function dn(key) { return defAr(key, nm(key, "ar")); }                       // "the ..." in Arabic
    function listOf(keys, lang) { return lang === "ar" ? listAr(keys.map(dn)) : listEn(names(keys, "en")); }   // used inside sentences
    function listT(keys, lang) { return lang === "ar" ? listAr(names(keys, "ar")) : listEn(names(keys, "en")); } // used in titles (no "the")
    function qty(key) { var k = KIND[key]; return Q[key] || (k === "spice" ? Q_SPICE : ["1", "1"]); }

    var fatKey = get("fat")[0] || "vegetable oil";
    var fatWord = fatKey === "vegetable oil" ? ["oil", "الزيت"] : [nm(fatKey, "en"), nm(fatKey, "ar")];
    var rawMeat = get("meat").filter(function (k) { return k !== "minced meat"; });
    var hasMinced = get("meat").indexOf("minced meat") !== -1;
    var aromatics = get("aromatic"), spices = get("spice"), citrus = get("citrus"), herbs = get("herb"), sauces = get("sauce");
    var bread = get("bread"), vegAll = many("veg");
    var chopKeys = many("onion", "veg", "tomato", "potato");

    /* ---------- reusable steps: [English, Arabic] ---------- */
    function meatStep(keys) {
      var l = [listOf(keys, "en"), listOf(keys, "ar")];
      return ["Add the " + l[0] + ". Cook, stirring now and then" + (hasMinced ? " and breaking up the minced meat" : "") + ", for 8 to 10 minutes until it is browned and no pink is left inside.",
        "أضف " + l[1] + ". اطبخ مع التقليب من حين لآخر" + (hasMinced ? " وتفتيت اللحم المفروم" : "") + " من 8 إلى 10 دقائق حتى يتحمّر ولا يبقى في داخله لون وردي."];
    }
    function aromaticStep() {
      if (!aromatics.length) return null;
      return ["Add the " + listOf(aromatics, "en") + " and stir for 30 seconds until you can smell it.", "أضف " + listOf(aromatics, "ar") + " وقلّب نحو 30 ثانية حتى تفوح رائحته."];
    }
    function seasonStep() {
      if (spices.length) return ["Stir in the " + listOf(spices, "en") + " with the salt and pepper and cook for 1 minute.", "أضف " + listOf(spices, "ar") + " مع الملح والفلفل وقلّب دقيقة."];
      return ["Season with salt and pepper.", "تبّل بالملح والفلفل."];
    }
    function finishSteps() {
      var out = [];
      if (citrus.length) out.push(["Squeeze the " + listOf(citrus, "en") + " over the dish.", "اعصر " + listOf(citrus, "ar") + " فوق الطبق."]);
      if (herbs.length) out.push(["Sprinkle the " + listOf(herbs, "en") + " on top.", "رشّ " + listOf(herbs, "ar") + " فوق الطبق."]);
      return out;
    }
    function serveWith(keys) {
      if (!keys.length) return null;
      return ["Serve hot with the " + listOf(keys, "en") + ".", "قدّمه ساخنًا مع " + listOf(keys, "ar") + "."];
    }
    function chopStep(skipPotato) {
      var parts = [], ck = skipPotato ? chopKeys.filter(function (k) { return k !== "potato"; }) : chopKeys;
      if (ck.length) parts.push(["Chop the " + listOf(ck, "en") + " into small pieces.", "قطّع " + listOf(ck, "ar") + " قطعًا صغيرة."]);
      if (rawMeat.length) parts.push(["Cut the " + listOf(rawMeat, "en") + " into bite-size pieces.", "قطّع " + listOf(rawMeat, "ar") + " إلى قطع بحجم اللقمة."]);
      if (!parts.length) return null;
      return [parts.map(function (p) { return p[0]; }).join(" "), parts.map(function (p) { return p[1]; }).join(" ")];
    }
    function heatStep(withOnion) {
      var en = "Heat the " + fatWord[0] + " in a wide pot or pan over medium heat.", ar = "سخّن " + fatWord[1] + " في قدر أو مقلاة واسعة على نار متوسطة.";
      if (withOnion && get("onion").length) { en += " Fry the onion for about 5 minutes until golden."; ar += " قلّب البصل نحو 5 دقائق حتى يصبح ذهبيًا."; }
      return [en, ar];
    }
    function potatoStep() {
      return ["Cut the potato into small cubes. Fry them in the " + fatWord[0] + " over medium heat, covered, for 12 to 15 minutes, stirring now and then, until soft.",
        "قطّع البطاطس مكعبات صغيرة. قلّبها في " + fatWord[1] + " على نار متوسطة والغطاء مغلق من 12 إلى 15 دقيقة مع التحريك من حين لآخر حتى تلين."];
    }

    /* ---------- ingredient list helper ---------- */
    function Recipe() {
      var self = { items: [], keys: {} };
      self.add = function (key, q, flavour, basic) {
        if (self.keys[key]) return;
        self.keys[key] = true;
        self.items.push({ key: key, q: q || qty(key), flavour: !!flavour, basic: !!basic });
      };
      self.main = function (keys) { keys.forEach(function (k) { self.add(k); }); };
      self.flavour = function (keys) { keys.forEach(function (k) { self.add(k, null, true); }); };
      self.basics = function (waterQ, noPepper) {
        if (fatKey === "vegetable oil") self.add("vegetable oil", ["2 tbsp", "ملعقتان كبيرتان"], true, true);
        else self.add(fatKey, qty(fatKey), true, true);
        self.add("salt", ["to taste", "حسب الذوق"], true, true);
        if (!noPepper) self.add("black pepper", ["to taste", "حسب الذوق"], true, true);
        if (waterQ) self.add("water", waterQ, true, true);
      };
      return self;
    }
    function steps(list) { return list.filter(Boolean); }

    /* ================================================================= templates */
    var TEMPLATES = [];

    /* ---- rice pot ---- */
    TEMPLATES.push({ id: "rice-pot", cuisines: ["bahraini", "gulf", "indian", "mexican"], prio: 5,
      ok: function () { return some("rice") && some("meat", "legume", "lentil", "veg", "tomato", "potato"); },
      build: function () {
        var r = Recipe(), parts = many("meat", "legume", "lentil", "tomato", "veg").slice(0, 2), lent = some("lentil");
        r.add("rice"); r.main(many("meat", "legume", "lentil", "onion", "tomato", "veg", "potato"));
        r.flavour(aromatics.concat(spices, citrus, herbs)); r.basics(lent ? ["2½ cups (twice the rice, plus ½ cup for the lentils)", "كوبان ونصف (ضعف الأرز، ونصف كوب إضافي للعدس)"] : ["2 cups (twice the amount of rice)", "كوبان (ضعف كمية الأرز)"]);
        var s = steps([
          ["Rinse the rice in a bowl of water until the water is almost clear, then leave it soaking while you prepare the rest.", "اغسل الأرز بالماء حتى يصفو الماء تقريبًا، ثم اتركه منقوعًا بينما تجهّز بقية المكونات."],
          chopStep(), heatStep(true),
          rawMeat.length || hasMinced ? meatStep(get("meat")) : null,
          aromaticStep(),
          many("tomato", "veg", "potato").length ? ["Add the " + listOf(many("tomato", "veg", "potato"), "en") + " and stir for 3 to 4 minutes.", "أضف " + listOf(many("tomato", "veg", "potato"), "ar") + " وقلّب من 3 إلى 4 دقائق."] : null,
          seasonStep(),
          ["Drain the rice and add it to the pot" + (some("legume", "lentil") ? " together with the " + listOf(many("legume", "lentil"), "en") : "") + ". Stir for 1 minute so every grain is coated, then pour in the water (" + (lent ? "2½ cups" : "2 cups") + ") and bring to a boil.",
            "صفِّ الأرز وأضفه إلى القدر" + (some("legume", "lentil") ? " مع " + listOf(many("legume", "lentil"), "ar") : "") + ". قلّب دقيقة حتى يتغلّف كل حبّ، ثم اسكب الماء (" + (lent ? "كوبان ونصف" : "كوبان") + ") واتركه حتى يغلي."],
          ["Cover the pot, turn the heat to the lowest setting and cook for 15 to 18 minutes without lifting the lid, until the water is absorbed and the rice is soft. Turn off the heat and leave it covered for 5 minutes.",
            "غطِّ القدر وخفّض النار إلى أقل درجة واطبخ من 15 إلى 18 دقيقة دون رفع الغطاء، حتى يُمتصّ الماء ويصبح الأرز طريًا. أطفئ النار واترك القدر مغطّى 5 دقائق."],
          ["Fluff the rice with a fork" + (some("meat") ? " and check that the meat is cooked through, with no pink inside" : "") + ".", "فكّك الأرز بالشوكة" + (some("meat") ? " وتأكّد أن اللحم أو الدجاج ناضج تمامًا ولا يوجد فيه لون وردي" : "") + "."]
        ].concat(finishSteps()));
        return { name: [cap(listOf(parts, "en")) + " rice", "أرز مع " + listT(parts, "ar")], time: 45, r: r, steps: s };
      } });

    /* ---- pasta ---- */
    TEMPLATES.push({ id: "pasta", cuisines: ["italian", "american"], prio: 4,
      ok: function () { return some("pasta"); },
      build: function () {
        var r = Recipe(), tomato = some("tomato", "paste"), creamy = !tomato && some("cream", "milk", "cheese");
        var extras = many("meat", "deli", "legume", "veg", "onion"), tag = tomato ? "tomato" : creamy ? "creamy" : "oil";
        r.add("pasta"); r.main(extras.concat(many("tomato", "paste"), tomato ? [] : many("cream", "milk"), many("cheese")));
        r.flavour(aromatics.concat(spices, citrus, herbs)); r.basics(["1.5 L, for boiling", "1.5 لتر، للسلق"]);
        var cheese = get("cheese"), creamKeys = many("cream", "milk");
        var sauceStep = tomato
          ? ["Add the " + (get("tomato").length ? "tomatoes" : "tomato paste with ½ cup of water") + ", season, and simmer for 10 minutes until the sauce thickens.",
             "أضف " + (get("tomato").length ? "الطماطم" : "معجون الطماطم مع نصف كوب ماء") + " وتبّل واتركه على نار هادئة 10 دقائق حتى تثخن الصلصة."]
          : creamy ? (creamKeys.length
            ? ["Lower the heat, pour in the " + listOf(creamKeys, "en") + " and simmer gently for 3 minutes" + (cheese.length ? ", then stir in the " + listOf(cheese, "en") + " until it melts" : "") + ".",
               "خفّض النار واسكب " + listOf(creamKeys, "ar") + " واتركه يغلي بهدوء 3 دقائق" + (cheese.length ? "، ثم أضف " + listOf(cheese, "ar") + " وحرّك حتى يذوب" : "") + "."]
            : ["Lower the heat, add ¼ cup of the pasta cooking water and the " + listOf(cheese, "en") + ", and stir for 1 to 2 minutes until the cheese melts into a sauce.",
               "خفّض النار وأضف ربع كوب من ماء سلق المعكرونة و" + listOf(cheese, "ar") + " وحرّك من دقيقة إلى دقيقتين حتى يذوب الجبن ويصبح صلصة."])
          : ["Add a splash of the pasta cooking water to the pan and let it bubble for a minute.", "أضف قليلًا من ماء سلق المعكرونة إلى المقلاة واتركه يغلي دقيقة."];
        var s = steps([
          ["Boil 1.5 L of water with 1 tsp of salt in a large pot. Add the pasta and cook it for the time on the packet (usually 8 to 10 minutes) until just tender. Keep a cup of the cooking water, then drain the pasta.",
            "اغلِ 1.5 لتر ماء مع ملعقة صغيرة ملح في قدر كبير. أضف المعكرونة واطبخها حسب الوقت المكتوب على العبوة (غالبًا 8 إلى 10 دقائق) حتى تنضج وتبقى متماسكة. احتفظ بكوب من ماء السلق ثم صفِّ المعكرونة."],
          ["While the pasta cooks, heat the " + fatWord[0] + " in a wide pan over medium heat." + (get("onion").length ? " Fry the onion for 4 minutes until soft." : ""),
            "أثناء سلق المعكرونة سخّن " + fatWord[1] + " في مقلاة واسعة على نار متوسطة." + (get("onion").length ? " قلّب البصل 4 دقائق حتى يذبل." : "")],
          chopStep(),
          rawMeat.length || hasMinced ? meatStep(get("meat")) : null,
          get("deli").length ? ["Cut the " + listOf(get("deli"), "en") + " into strips and add them at the end, just to warm them through.", "قطّع " + listOf(get("deli"), "ar") + " شرائح رفيعة وأضفها في النهاية لتسخن فقط."] : null,
          vegAll.length ? ["Add the " + listOf(vegAll, "en") + " and cook for 4 to 5 minutes until tender.", "أضف " + listOf(vegAll, "ar") + " واطبخ من 4 إلى 5 دقائق حتى تلين."] : null,
          many("legume").length ? ["Add the " + listOf(get("legume"), "en") + " and stir for 2 minutes.", "أضف " + listOf(get("legume"), "ar") + " وقلّب دقيقتين."] : null,
          aromaticStep(), seasonStep(), sauceStep,
          ["Add the pasta to the pan and toss for 1 minute. If it looks dry, add a little of the cooking water. Taste and adjust the salt and pepper." + (tomato && cheese.length ? " Sprinkle the " + listOf(cheese, "en") + " on top." : ""),
            "أضف المعكرونة إلى المقلاة وقلّب دقيقة. إذا بدت جافة أضف قليلًا من ماء السلق. تذوّق وعدّل الملح والفلفل." + (tomato && cheese.length ? " رشّ " + listOf(cheese, "ar") + " فوقها." : "")]
        ].concat(finishSteps()));
        var nameEn, nameAr, ex = extras.slice(0, 2);
        if (tag === "tomato") { nameEn = ex.length ? "Pasta with " + listOf(ex, "en") + " in tomato sauce" : "Pasta in tomato sauce"; nameAr = "معكرونة بصلصة الطماطم" + (ex.length ? " مع " + listT(ex, "ar") : ""); }
        else if (tag === "creamy") { nameEn = ex.length ? "Creamy pasta with " + listOf(ex, "en") : (cheese.length ? "Creamy cheese pasta" : "Creamy pasta"); nameAr = "معكرونة بالكريمة" + (ex.length ? " مع " + listT(ex, "ar") : ""); }
        else { nameEn = ex.length ? "Pasta with " + listOf(ex, "en") : (aromatics.length ? "Garlic and oil pasta" : "Simple pasta"); nameAr = ex.length ? "معكرونة مع " + listT(ex, "ar") : "معكرونة بالزيت" + (aromatics.length ? " والثوم" : ""); }
        return { name: [nameEn, nameAr], time: 30, r: r, steps: s };
      } });

    /* ---- eggs: tomato-egg skillet or omelette ---- */
    TEMPLATES.push({ id: "eggs", cuisines: ["bahraini", "gulf", "american", "italian"], prio: 4,
      ok: function () { return some("egg"); },
      build: function () {
        var r = Recipe(), tomato = some("tomato", "paste"), cheese = get("cheese");
        if (tomato) {
          r.add("egg", ["3", "3 بيضات"]); r.main(many("onion", "tomato", "paste", "veg", "cheese"));
          r.flavour(aromatics.concat(spices, citrus, herbs)); r.basics();
          var s = steps([
            chopStep(),
            ["Heat the " + fatWord[0] + " in a wide frying pan over medium heat." + (get("onion").length ? " Fry the onion for 4 minutes until soft." : ""),
              "سخّن " + fatWord[1] + " في مقلاة واسعة على نار متوسطة." + (get("onion").length ? " قلّب البصل 4 دقائق حتى يذبل." : "")],
            vegAll.length ? ["Add the " + listOf(vegAll, "en") + " and cook for 3 minutes.", "أضف " + listOf(vegAll, "ar") + " واطبخ 3 دقائق."] : null,
            aromaticStep(), seasonStep(),
            ["Add the " + (get("tomato").length ? "tomatoes" : "tomato paste mixed with ½ cup of water") + " and cook for 8 to 10 minutes, stirring now and then, until the sauce is thick.",
              "أضف " + (get("tomato").length ? "الطماطم" : "معجون الطماطم المذاب في نصف كوب ماء") + " واطبخ من 8 إلى 10 دقائق مع التحريك من حين لآخر حتى تثخن الصلصة."],
            ["Make 3 small wells in the sauce and crack an egg into each one. Cover the pan and cook on low heat for 5 to 6 minutes, until the egg whites are completely set." + (cheese.length ? " Sprinkle the " + listOf(cheese, "en") + " on top for the last minute." : ""),
              "اصنع 3 حفر صغيرة في الصلصة واكسر في كل واحدة بيضة. غطِّ المقلاة واطبخ على نار هادئة من 5 إلى 6 دقائق حتى يتماسك بياض البيض تمامًا." + (cheese.length ? " رشّ " + listOf(cheese, "ar") + " فوقه في الدقيقة الأخيرة." : "")]
          ].concat(finishSteps()));
          return { name: [get("tomato").length ? "Tomato and egg skillet" : "Eggs in tomato sauce", get("tomato").length ? "بيض بالطماطم في المقلاة" : "بيض بصلصة الطماطم"], time: 25, r: r, steps: s };
        }
        var filling = many("potato", "veg", "onion"), liquid = get("milk");
        r.add("egg", ["3", "3 بيضات"]); r.main(many("potato", "veg", "onion", "cheese").concat(liquid.slice(0, 1)));
        r.items.forEach(function (it) { if (it.key === liquid[0]) it.q = ["2 tbsp", "ملعقتان كبيرتان"]; });
        r.flavour(aromatics.concat(spices, citrus, herbs)); r.basics();
        var s2 = steps([
          chopStep(true),
          get("potato").length ? potatoStep() : null,
          many("veg", "onion").length ? ["Add the " + listOf(many("onion", "veg"), "en") + " and cook for 4 minutes until soft. Move everything to a plate.", "أضف " + listOf(many("onion", "veg"), "ar") + " واطبخ 4 دقائق حتى تلين المكونات. انقل كل شيء إلى طبق."] : null,
          aromaticStep(),
          ["Whisk the eggs in a bowl with salt and pepper" + (liquid.length ? " and 2 tbsp of " + listOf(liquid.slice(0, 1), "en") : "") + (spices.length ? " and the " + listOf(spices, "en") : "") + ".",
            "اخفق البيض في وعاء مع الملح والفلفل" + (liquid.length ? " وملعقتين كبيرتين من " + listOf(liquid.slice(0, 1), "ar") : "") + (spices.length ? " و" + listOf(spices, "ar") : "") + "."],
          ["Heat a little " + fatWord[0] + " in a non-stick pan over medium-low heat. Pour in the eggs" + (filling.length ? ", add the cooked filling" : "") + (cheese.length ? " and the " + listOf(cheese, "en") : "") + ", and cook for 4 to 5 minutes until the bottom is set.",
            "سخّن قليلًا من " + fatWord[1] + " في مقلاة غير لاصقة على نار متوسطة إلى هادئة. اسكب البيض" + (filling.length ? " وأضف الحشوة المطبوخة" : "") + (cheese.length ? " و" + listOf(cheese, "ar") : "") + " واطبخ من 4 إلى 5 دقائق حتى يتماسك الوجه السفلي."],
          ["Cover the pan and cook for 2 to 3 more minutes (or flip it carefully) until there is no liquid egg left on top. Serve hot.", "غطِّ المقلاة واطبخ من دقيقتين إلى 3 دقائق إضافية (أو اقلبها بحذر) حتى لا يبقى بيض سائل في الأعلى. قدّمها ساخنة."]
        ].concat(finishSteps()));
        var fx = many("potato", "veg", "onion", "cheese").slice(0, 2);
        return { name: [fx.length ? cap(listOf(fx, "en")) + " omelette" : "Simple omelette", fx.length ? "أومليت مع " + listT(fx, "ar") : "أومليت بسيط"], time: 20, r: r, steps: s2 };
      } });

    /* ---- skillet: meat / fish / vegetables in one pan ---- */
    TEMPLATES.push({ id: "skillet", cuisines: ["bahraini", "gulf", "indian", "mexican", "italian"], prio: 3,
      ok: function () { return some("meat", "fish") || many("potato", "onion", "tomato", "veg").length >= 2; },
      build: function () {
        var r = Recipe(), head = many("meat", "fish").slice(0, 2), tail = many("potato", "onion", "tomato", "veg").slice(0, 2);
        var sideRice = some("fish") && some("rice"), pasteWater = some("paste") && !some("tomato");
        r.main(many("meat", "fish", "potato", "onion", "veg", "tomato", "paste", "legume")); r.main(bread.slice(0, 1)); if (sideRice) r.add("rice");
        r.flavour(aromatics.concat(spices, citrus, herbs));
        r.basics(sideRice ? (pasteWater ? ["2½ cups (2 for the rice, ½ for the sauce)", "كوبان ونصف (كوبان للأرز ونصف كوب للصلصة)"] : ["2 cups, for the rice", "كوبان، للأرز"]) : pasteWater ? ["½ cup", "نصف كوب"] : null);
        var softVeg = many("veg", "tomato");
        var s = steps([
          sideRice ? ["Cook the rice first: rinse it, put it in a pot with 2 cups of water and a pinch of salt, bring to a boil, then cover, turn the heat to the lowest setting and cook for 15 minutes. Leave it covered while you cook the rest.",
            "اطبخ الأرز أولًا: اغسله وضعه في قدر مع كوبين من الماء ورشة ملح، واتركه حتى يغلي، ثم غطِّ القدر وخفّض النار إلى أقل درجة واطبخه 15 دقيقة. اتركه مغطّى بينما تطبخ بقية الطبق."] : null,
          chopStep(true),
          get("potato").length ? potatoStep() : heatStep(false),
          many("onion").length ? ["Add the onion" + (get("potato").length ? " to the potatoes" : "") + " and fry for 4 minutes until golden.", "أضف البصل" + (get("potato").length ? " إلى البطاطس" : "") + " وقلّب 4 دقائق حتى يصبح ذهبيًا."] : null,
          aromaticStep(),
          rawMeat.length || hasMinced ? meatStep(get("meat")) : null,
          softVeg.length ? ["Add the " + listOf(softVeg, "en") + " and cook for 5 to 8 minutes until soft.", "أضف " + listOf(softVeg, "ar") + " واطبخ من 5 إلى 8 دقائق حتى تلين."] : null,
          some("paste") && !some("tomato") ? ["Stir the tomato paste into ½ cup of water and add it to the pan. Simmer for 5 minutes.", "حلّ معجون الطماطم في نصف كوب ماء وأضفه إلى المقلاة. اتركه على نار هادئة 5 دقائق."] : null,
          many("legume").length ? ["Add the " + listOf(get("legume"), "en") + " and warm them through for 3 to 4 minutes.", "أضف " + listOf(get("legume"), "ar") + " وسخّنها 3 إلى 4 دقائق."] : null,
          seasonStep(),
          some("fish") ? ["Push the vegetables to the side, add the fish and cook for 3 to 4 minutes on each side, until it is white all the way through and flakes easily. Spoon the vegetables over it.",
            "أزح الخضار إلى جانب المقلاة وضع السمك واطبخه من 3 إلى 4 دقائق من كل جهة حتى يصبح أبيض من الداخل ويتفتّت بسهولة. ضع الخضار فوقه."] : null
        ].concat(finishSteps(), [serveWith(bread.slice(0, 1).concat(sideRice ? ["rice"] : [])) || ["Serve hot, straight from the pan.", "قدّمه ساخنًا مباشرةً من المقلاة."]]));
        var nameEn = cap(listOf(head.concat(tail), "en")) + (sideRice ? " with rice" : " skillet");
        var nameAr = (sideRice ? listT(head.concat(tail), "ar") + " مع أرز" : (head.length && tail.length ? listT(head, "ar") + " مع " + listT(tail, "ar") : listT(head.length ? head : tail, "ar")) + " في المقلاة");
        return { name: [nameEn, nameAr], time: 30, r: r, steps: s };
      } });

    /* ---- creamy potato bake ---- */
    TEMPLATES.push({ id: "potato-bake", cuisines: ["american", "italian", "gulf"], prio: 3,
      ok: function () { return some("potato") && some("milk", "cream"); },
      build: function () {
        var r = Recipe(), liquid = get("milk").concat(get("cream")).slice(0, 1), cheese = get("cheese"), meat = get("meat");
        r.add("potato", ["3 medium", "3 حبات متوسطة"]); r.main(meat.concat(many("onion", "veg"), cheese, many("crumbs")));
        r.add(liquid[0], KIND[liquid[0]] === "milk" ? ["1 cup", "كوب"] : ["½ cup", "نصف كوب"]);
        r.flavour(aromatics.concat(spices, citrus, herbs)); r.basics(KIND[liquid[0]] === "cream" ? ["½ cup, mixed into the cream", "نصف كوب، يُخلط مع الكريمة"] : null);
        var s = steps([
          ["Heat the oven to 200°C (400°F). Peel the potatoes and slice them very thin (about 3 mm). Lightly grease a baking dish.", "سخّن الفرن على 200 درجة مئوية. قشّر البطاطس وقطّعها شرائح رفيعة جدًا (حوالي 3 ملم). ادهن صينية الفرن بقليل من الدهن."],
          chopStep(true),
          many("onion", "veg").length || meat.length ? ["In a frying pan with a little " + fatWord[0] + ", " + (many("onion", "veg").length ? "cook the " + listOf(many("onion", "veg"), "en") + " for 4 minutes" + (meat.length ? ". Then add" : ".") : "add") + (meat.length ? " the " + listOf(meat, "en") + " and cook for 8 to 10 minutes until it is browned and no pink is left inside." : ""),
            "في مقلاة مع قليل من " + fatWord[1] + (many("onion", "veg").length ? " اطبخ " + listOf(many("onion", "veg"), "ar") + " 4 دقائق" + (meat.length ? ". ثم أضف" : ".") : " ضع") + (meat.length ? " " + listOf(meat, "ar") + " واطبخها من 8 إلى 10 دقائق حتى تتحمّر ولا يبقى فيها لون وردي." : "")] : null,
          ["Layer half of the potato slices in the dish" + (many("onion", "veg").length || meat.length ? ", spread the filling over them, then add the rest of the potatoes" : " and add the rest on top") + ". Season each layer with salt and pepper" + (spices.length ? " and the " + listOf(spices, "en") : "") + ".",
            "ضع نصف شرائح البطاطس في الصينية" + (many("onion", "veg").length || meat.length ? " ووزّع الحشوة فوقها ثم ضع باقي البطاطس" : " ثم ضع الباقي فوقها") + ". تبّل كل طبقة بالملح والفلفل" + (spices.length ? " و" + listOf(spices, "ar") : "") + "."],
          aromaticStep(),
          ["Pour the " + listOf(liquid, "en") + (KIND[liquid[0]] === "cream" ? " (mixed with ½ cup of water)" : "") + " over the potatoes so it almost covers them. " + (cheese.length || get("crumbs").length ? "Sprinkle the " + listOf(cheese.concat(get("crumbs")), "en") + " on top, then c" : "C") + "over the dish with foil and bake for 30 minutes.",
            "اسكب " + listOf(liquid, "ar") + (KIND[liquid[0]] === "cream" ? " (مخلوطة مع نصف كوب ماء)" : "") + " فوق البطاطس حتى تغطيها تقريبًا. " + (cheese.length || get("crumbs").length ? "وزّع " + listOf(cheese.concat(get("crumbs")), "ar") + " فوقها، ثم " : "") + "غطِّ الصينية بورق ألمنيوم وادخلها الفرن 30 دقيقة."],
          ["Remove the foil and bake for 15 to 20 more minutes, until a knife slides easily through the potatoes and the top is golden. Leave it for 5 minutes before serving.", "ارفع الورق وأعدها إلى الفرن من 15 إلى 20 دقيقة حتى تدخل السكين في البطاطس بسهولة ويصبح وجهها ذهبيًا. اتركها 5 دقائق قبل التقديم."]
        ].concat(finishSteps()));
        var nameEn = meat.length ? cap(listOf(meat.slice(0, 2), "en")) + " and potato bake" : cheese.length ? "Cheesy potato bake" : "Creamy potato bake";
        var nameAr = meat.length ? listT(meat.slice(0, 2), "ar") + " وبطاطس في الفرن" : cheese.length ? "بطاطس بالجبن في الفرن" : "بطاطس بالكريمة في الفرن";
        return { name: [nameEn, nameAr], time: 65, r: r, steps: s };
      } });

    /* ---- soup ---- */
    TEMPLATES.push({ id: "soup", cuisines: ["bahraini", "gulf", "indian"], prio: 3,
      ok: function () { var veg = many("potato", "tomato", "veg").length; return some("lentil") || (veg >= 1 && (veg + get("onion").length) >= 2); },
      build: function () {
        var r = Recipe(), lent = some("lentil"), veg = many("potato", "tomato", "veg"), parts = many("lentil").concat(veg).slice(0, 2);
        r.main(many("lentil", "onion", "potato", "veg", "tomato")); r.flavour(aromatics.concat(spices, citrus, herbs)); r.basics(["4 cups", "4 أكواب"]);
        var s = steps([
          chopStep(),
          lent ? ["Rinse the " + listOf(get("lentil"), "en") + " under cold water until the water runs clear.", "اغسل " + listOf(get("lentil"), "ar") + " بالماء البارد حتى يصفو الماء."] : null,
          ["Heat 2 tbsp of the " + fatWord[0] + " in a pot over medium heat." + (get("onion").length ? " Fry the onion for 4 minutes until soft." : ""), "سخّن ملعقتين كبيرتين من " + fatWord[1] + " في قدر على نار متوسطة." + (get("onion").length ? " قلّب البصل 4 دقائق حتى يذبل." : "")],
          aromaticStep(),
          ["Add the " + listOf(veg.concat(get("lentil")), "en") + " and stir for 2 minutes.", "أضف " + listOf(veg.concat(get("lentil")), "ar") + " وقلّب دقيقتين."],
          seasonStep(),
          ["Pour in 4 cups of water, add 1 tsp of salt and bring to a boil. Lower the heat, partly cover the pot and simmer for " + (lent ? "20 to 25" : "20") + " minutes until everything is very soft.", "اسكب 4 أكواب ماء وأضف ملعقة صغيرة ملح واتركها حتى تغلي. خفّف النار وغطِّ القدر جزئيًا واتركها على نار هادئة " + (lent ? "من 20 إلى 25" : "20") + " دقيقة حتى يصبح كل شيء طريًا جدًا."],
          ["Blend the soup with a hand blender (or mash it with a spoon) until it is as smooth as you like. Taste and adjust the salt and pepper.", "اهرس الشوربة بالخلاط اليدوي (أو بملعقة) حتى تصبح بالقوام الذي تحبه. تذوّق وعدّل الملح والفلفل."]
        ].concat(finishSteps()));
        var nameEn = lent ? (veg.length ? "Red lentil and " + listOf(veg.slice(0, 1), "en") + " soup" : "Red lentil soup") : cap(listOf(parts, "en")) + " soup";
        var nameAr = lent ? (veg.length ? "شوربة عدس أحمر مع " + listT(veg.slice(0, 1), "ar") : "شوربة عدس أحمر") : "شوربة " + listT(parts, "ar");
        return { name: [nameEn, nameAr], time: 40, r: r, steps: s };
      } });

    /* ---- bean stew ---- */
    TEMPLATES.push({ id: "bean-stew", cuisines: ["bahraini", "indian", "mexican"], prio: 3,
      ok: function () { return some("legume") && (some("onion", "tomato", "paste") || aromatics.length); },
      build: function () {
        var r = Recipe(), beans = get("legume"), tomato = some("tomato", "paste");
        r.main(beans.concat(many("onion", "tomato", "paste", "veg"), bread.slice(0, 1), get("rice").slice(0, 1))); r.flavour(aromatics.concat(spices, citrus, herbs)); r.basics(["½ cup", "نصف كوب"]);
        var s = steps([
          chopStep(),
          ["Heat the " + fatWord[0] + " in a pot over medium heat." + (get("onion").length ? " Fry the onion for 4 minutes until soft." : ""), "سخّن " + fatWord[1] + " في قدر على نار متوسطة." + (get("onion").length ? " قلّب البصل 4 دقائق حتى يذبل." : "")],
          aromaticStep(),
          tomato ? ["Add the " + (get("tomato").length ? "tomatoes" : "tomato paste mixed with ½ cup of water") + " and cook for 6 to 8 minutes until thick.", "أضف " + (get("tomato").length ? "الطماطم" : "معجون الطماطم المذاب في نصف كوب ماء") + " واطبخ من 6 إلى 8 دقائق حتى تثخن."] : null,
          vegAll.length ? ["Add the " + listOf(vegAll, "en") + " and cook for 5 minutes.", "أضف " + listOf(vegAll, "ar") + " واطبخ 5 دقائق."] : null,
          seasonStep(),
          ["Add the " + listOf(beans, "en") + " and ½ cup of water. Simmer for 10 minutes, pressing a few beans against the side of the pot so the sauce thickens.", "أضف " + listOf(beans, "ar") + " ونصف كوب ماء. اتركها على نار هادئة 10 دقائق مع هرس بعض الحبّات على جدار القدر حتى تثخن الصلصة."]
        ].concat(finishSteps(), [serveWith(bread.slice(0, 1).concat(get("rice").slice(0, 1)))]));
        var nameEn = cap(listOf(beans.slice(0, 2), "en")) + (tomato ? " in tomato sauce" : get("onion").length ? " with onion" : " stew");
        var nameAr = listT(beans.slice(0, 2), "ar") + (tomato ? " بصلصة الطماطم" : get("onion").length ? " مع البصل" : " مطبوخة");
        return { name: [nameEn, nameAr], time: 25, r: r, steps: s };
      } });

    /* ---- wrap / sandwich ---- */
    TEMPLATES.push({ id: "wrap", cuisines: ["gulf", "mexican", "american"], prio: 2,
      ok: function () { return bread.length && (some("meat", "deli", "cheese", "egg", "legume") || (sauces.length && some("tomato", "veg", "leaf"))); },
      build: function () {
        var b = bread[0], isSliced = b === "sliced bread", fill = many("meat", "deli", "egg", "legume", "cheese", "tomato", "veg", "leaf"), cheese = get("cheese");
        var r = Recipe();
        var cooked = many("meat"), sliceKeys = many("tomato", "veg", "leaf").concat(cooked.length ? [] : get("onion").slice(0, 1));
        r.add(b, isSliced ? ["4 slices", "4 شرائح"] : ["2", "قطعتان"]); r.main(fill.concat(get("onion").slice(0, 1)));
        if (get("egg").length) r.items.forEach(function (it) { if (it.key === "egg") it.q = ["2", "بيضتان"]; });
        r.flavour((cooked.length ? aromatics.concat(spices) : []).concat(citrus, herbs, sauces)); r.basics();
        var s = steps([
          cooked.length ? ["Slice the " + listOf(cooked, "en") + " very thin" + (get("onion").length ? " and chop the onion" : "") + ". Heat the " + fatWord[0] + " in a pan and cook for 6 to 8 minutes, stirring, until browned and no pink is left" + (aromatics.length || spices.length ? ". Add the " + listOf(aromatics.concat(spices), "en") + ", salt and pepper in the last minute" : ", seasoning with salt and pepper") + ".",
            "قطّع " + listOf(cooked, "ar") + " شرائح رفيعة جدًا" + (get("onion").length ? " وافرم البصل" : "") + ". سخّن " + fatWord[1] + " في مقلاة واطبخ من 6 إلى 8 دقائق مع التحريك حتى يتحمّر ولا يبقى فيه لون وردي" + (aromatics.length || spices.length ? ". أضف " + listOf(aromatics.concat(spices), "ar") + " والملح والفلفل في الدقيقة الأخيرة" : " مع الملح والفلفل") + "."] : null,
          get("legume").length ? ["Warm the " + listOf(get("legume"), "en") + " in a small pan for 3 minutes with a pinch of salt.", "سخّن " + listOf(get("legume"), "ar") + " في قدر صغير 3 دقائق مع رشة ملح."] : null,
          get("egg").length ? ["Heat a little " + fatWord[0] + " in a pan, beat the eggs with a pinch of salt and scramble them for about 2 minutes until fully set.", "سخّن قليلًا من " + fatWord[1] + " في مقلاة، واخفق البيض مع رشة ملح وقلّبه نحو دقيقتين حتى يتماسك تمامًا."] : null,
          sliceKeys.length ? ["Slice the " + listOf(sliceKeys, "en") + " and set aside.", "قطّع " + listOf(sliceKeys, "ar") + " شرائح وضعها جانبًا."] : null,
          cheese.length ? ["Slice or grate the " + listOf(cheese, "en") + ".", "قطّع " + listOf(cheese, "ar") + " شرائح أو ابشره."] : null,
          sauces.length ? ["Mix or spread the " + listOf(sauces, "en") + " on the bread.", "ادهن الخبز ب" + listOf(sauces, "ar") + "."] : null,
          isSliced
            ? (cheese.length ? ["Put the " + listOf(cheese, "en") + " and the other fillings between the slices of bread. Toast the sandwich in a pan with a little " + fatWord[0] + " for 2 to 3 minutes on each side, until golden and the cheese has melted.",
                "ضع " + listOf(cheese, "ar") + " وبقية الحشوات بين شريحتي الخبز. حمّص الساندويتش في مقلاة مع قليل من " + fatWord[1] + " من دقيقتين إلى 3 دقائق من كل جهة حتى يصبح ذهبيًا ويذوب الجبن."]
              : ["Put the fillings between the slices of bread. Toast the sandwich in a pan for 2 minutes on each side, until golden.", "ضع الحشوات بين شرائح الخبز. حمّص الساندويتش في مقلاة دقيقتين من كل جهة حتى يصبح ذهبيًا."])
            : ["Warm the " + nm(b, "en") + " in a dry pan for 30 seconds on each side. Add the fillings" + (cheese.length ? " and the " + listOf(cheese, "en") : "") + ", fold or roll it tightly and cut it in half.",
                "سخّن " + dn(b) + " في مقلاة جافة 30 ثانية من كل جهة. ضع الحشوات" + (cheese.length ? " و" + listOf(cheese, "ar") : "") + "، ثم اطوِه أو لفّه بإحكام وقطّعه نصفين."]
        ].concat(finishSteps(), [["Serve right away, while the bread is still warm.", "قدّمها فورًا والخبز ما زال دافئًا."]]));
        var f = fill.slice(0, 3);
        return { name: [cap(listOf(f, "en")) + (isSliced ? " sandwich" : " wrap"), (isSliced ? "ساندويتش " : "لفافة ") + listT(f, "ar")], time: 15, r: r, steps: s };
      } });

    /* ---- salad (nothing but raw vegetables, plus boiled egg / canned beans / cheese / sliced turkey) ---- */
    var RAW_OK = { "carrot": 1, "celery": 1, "green onion": 1, "bell pepper": 1, "zucchini": 1, "sweet corn": 1, "spinach": 1 };
    function rawKeys() { return get("tomato").concat(get("leaf"), get("veg").filter(function (k) { return RAW_OK[k]; })); }
    TEMPLATES.push({ id: "salad", cuisines: ["gulf", "american", "italian"], prio: 2,
      ok: function () { return rawKeys().length >= 2 || (rawKeys().length >= 1 && some("legume", "egg", "cheese", "deli")); },
      build: function () {
        var raw = rawKeys(), on = get("onion").slice(0, 1), eggs = get("egg"), beans = get("legume"), cut = many("deli", "cheese"), prot = many("egg", "legume", "deli", "cheese");
        var chopKeys2 = raw.concat(on), r = Recipe();
        r.main(raw.concat(on, prot));
        if (eggs.length) r.items.forEach(function (it) { if (it.key === "egg") it.q = ["2", "بيضتان"]; });
        r.flavour(citrus.concat(herbs, sauces));
        r.add("vegetable oil", ["2 tbsp", "ملعقتان كبيرتان"], true, true); r.add("salt", ["to taste", "حسب الذوق"], true, true); r.add("black pepper", ["to taste", "حسب الذوق"], true, true);
        var s = steps([
          eggs.length ? ["Put the eggs in a pot of cold water, bring it to a boil and cook for 10 minutes until the yolks are fully set. Cool them in cold water, peel and cut into quarters.",
            "ضع البيض في قدر فيه ماء بارد وضعه على النار حتى يغلي، ثم اتركه 10 دقائق حتى يتماسك الصفار تمامًا. برّده بالماء البارد وقشّره وقطّعه أرباعًا."] : null,
          beans.length ? ["Drain and rinse the " + listOf(beans, "en") + ".", "صفِّ واغسل " + listOf(beans, "ar") + "."] : null,
          ["Wash and chop the " + listOf(chopKeys2, "en") + " into bite-size pieces and put them in a large bowl.", "اغسل وقطّع " + listOf(chopKeys2, "ar") + " قطعًا صغيرة وضعها في وعاء كبير."],
          cut.length ? ["Cut the " + listOf(cut, "en") + " into small pieces.", "قطّع " + listOf(cut, "ar") + " إلى قطع صغيرة."] : null,
          ["In a small bowl, whisk together 2 tablespoons of oil, " + listEn(["a pinch of salt and pepper"].concat(citrus.length ? ["the juice of the " + listOf(citrus, "en")] : [], sauces.length ? ["the " + listOf(sauces, "en")] : [])) + ".",
            "في وعاء صغير اخلط ملعقتين كبيرتين من الزيت مع " + listAr(["رشة ملح وفلفل"].concat(citrus.length ? ["عصير " + listOf(citrus, "ar")] : [], sauces.length ? [listOf(sauces, "ar")] : [])) + "."],
          ["Pour the dressing over the vegetables and toss gently" + (prot.length ? ". Top with the " + listOf(prot, "en") : "") + (herbs.length ? " and sprinkle the " + listOf(herbs, "en") + " on top" : "") + ".",
            "اسكب الصلصة على الخضار وقلّبها برفق" + (prot.length ? ". ضع " + listOf(prot, "ar") + " فوقها" : "") + (herbs.length ? " ورشّ " + listOf(herbs, "ar") + " عليها" : "") + "."],
          ["Serve right away while the vegetables are crisp.", "قدّمها فورًا والخضار ما زالت مقرمشة."]
        ]);
        var f = prot.concat(raw).slice(0, 3);
        return { name: [cap(listOf(f, "en")) + " salad", "سلطة " + listT(f, "ar")], time: eggs.length ? 20 : 10, r: r, steps: s };
      } });

    /* ---- pancakes ---- */
    TEMPLATES.push({ id: "pancakes", cuisines: ["american"], prio: 2,
      ok: function () { return some("flour") && some("egg", "milk"); },
      build: function () {
        var r = Recipe(), leaven = some("leaven"), milk = get("milk")[0], egg = some("egg");
        r.add("flour"); if (egg) r.add("egg", ["1", "بيضة واحدة"]); if (milk) r.add(milk, ["¾ cup", "ثلاثة أرباع الكوب"]);
        r.main(many("leaven", "sugar", "banana", "honey")); r.basics(milk ? null : ["¾ cup", "ثلاثة أرباع الكوب"], true);
        r.items.forEach(function (it) { if (it.key === "baking powder") it.flavour = false; });
        var liquidEn = milk ? "the " + nm(milk, "en") : "the water", liquidAr = milk ? nm(milk, "ar") : "الماء";
        var s = steps([
          ["In a bowl, mix the flour" + (leaven ? ", the baking powder" : "") + (get("sugar").length ? ", the sugar" : "") + " and a pinch of salt.", "في وعاء اخلط الدقيق" + (leaven ? " والبيكنج باودر" : "") + (get("sugar").length ? " والسكر" : "") + " مع رشة ملح."],
          ["In another bowl whisk " + (egg ? "the egg with " : "") + liquidEn + ". Pour it into the flour and stir just until combined (a few small lumps are fine)" + (leaven ? "." : ", then add 2 more tbsp of liquid so the batter is thin.") + " Leave the batter to rest for 5 minutes.",
            "في وعاء آخر اخفق " + (egg ? "البيض مع " : "") + liquidAr + ". اسكبه على الدقيق وحرّك حتى يمتزج فقط (لا بأس ببعض الكتل الصغيرة)" + (leaven ? "." : "، ثم أضف ملعقتين كبيرتين من السائل ليصبح الخليط خفيفًا.") + " اترك الخليط يرتاح 5 دقائق."],
          ["Lightly grease a pan with a little " + fatWord[0] + " and heat it over medium heat. Pour in about ¼ cup of batter for each pancake. Cook 2 to 3 minutes until bubbles appear on top, flip, and cook 1 to 2 minutes until golden.",
            "ادهن مقلاة بقليل من " + fatWord[1] + " وسخّنها على نار متوسطة. اسكب حوالي ربع كوب من الخليط لكل فطيرة. اطبخ من دقيقتين إلى 3 حتى تظهر فقاعات على الوجه، ثم اقلبها واطبخها من دقيقة إلى دقيقتين حتى تصبح ذهبية."],
          get("banana").length || get("honey").length ? ["Serve the pancakes warm" + (get("banana").length ? " with sliced banana" : "") + (get("honey").length ? " and a drizzle of honey" : "") + ".", "قدّم الفطائر دافئة" + (get("banana").length ? " مع شرائح الموز" : "") + (get("honey").length ? " وقليل من العسل" : "") + "."] : null
        ]);
        return { name: [leaven ? "Fluffy pancakes" : "Thin pancakes", leaven ? "فطائر بانكيك منفوشة" : "فطائر بانكيك رفيعة"], time: 20, r: r, steps: s };
      } });

    /* ---- smoothie / fruit bowl ---- */
    TEMPLATES.push({ id: "smoothie", cuisines: ["gulf", "american"], prio: 1,
      ok: function () { return some("banana", "dates") && some("milk", "yogurt"); },
      build: function () {
        var r = Recipe(), base = get("milk").concat(get("yogurt"))[0], fruit = many("banana", "dates");
        r.main(fruit); r.add(base, KIND[base] === "yogurt" ? ["¾ cup, plus ¼ cup of cold water", "ثلاثة أرباع الكوب مع ربع كوب ماء بارد"] : ["1 cup, cold", "كوب بارد"]);
        r.flavour(get("honey"));
        var s = steps([
          get("banana").length || get("dates").length ? [(get("banana").length ? "Peel the banana" : "") + (get("banana").length && get("dates").length ? " and make sure the dates have no pits" : get("dates").length ? "Make sure the dates have no pits" : "") + ".",
            (get("banana").length ? "قشّر الموز" : "") + (get("banana").length && get("dates").length ? " وتأكّد أن التمر منزوع النوى" : get("dates").length ? "تأكّد أن التمر منزوع النوى" : "") + "."] : null,
          ["Put the " + listOf(fruit.concat([base]), "en") + " in a blender" + (KIND[base] === "yogurt" ? " with ¼ cup of cold water" : "") + " and blend for about 1 minute until smooth.", "ضع " + listOf(fruit.concat([base]), "ar") + " في الخلاط" + (KIND[base] === "yogurt" ? " مع ربع كوب ماء بارد" : "") + " واخلطها نحو دقيقة حتى تصبح ناعمة."],
          ["Taste it" + (get("honey").length ? ", add the honey if you want it sweeter" : "") + " and serve it cold right away.", "تذوّقه" + (get("honey").length ? " وأضف العسل إن أردته أحلى" : "") + " وقدّمه باردًا فورًا."]
        ]);
        return { name: [fruit.indexOf("banana") !== -1 ? "Banana " + (KIND[base] === "yogurt" ? "yogurt" : "milk") + " smoothie" : "Date " + (KIND[base] === "yogurt" ? "yogurt" : "milk") + " smoothie",
          fruit.indexOf("banana") !== -1 ? "سموذي موز بال" + (KIND[base] === "yogurt" ? "زبادي" : "حليب") : "سموذي تمر بال" + (KIND[base] === "yogurt" ? "زبادي" : "حليب")], time: 5, r: r, steps: s };
      } });

    /* ================================================================= choose the best ideas */
    var pickedSet = {};
    picks.forEach(function (k) { pickedSet[k] = true; });
    var out = [];
    TEMPLATES.forEach(function (tp) {
      if (!tp.ok()) return;
      var b = tp.build();
      var used = b.r.items.filter(function (it) { return pickedSet[it.key] && KIND[it.key] !== "spice" && KIND[it.key] !== "herb" && KIND[it.key] !== "citrus" && KIND[it.key] !== "aromatic" && KIND[it.key] !== "sauce"; }).length;
      var mainUsed = b.r.items.filter(function (it) { return !it.flavour && pickedSet[it.key]; }).length;
      if (!mainUsed) return;
      var cuisineBonus = o.cuisine && o.cuisine !== "any" && (tp.cuisines.indexOf(o.cuisine) !== -1 || (o.cuisine === "gulf" && tp.cuisines.indexOf("bahraini") !== -1)) ? 1.5 : 0;
      out.push({ tp: tp, b: b, used: used, score: used + cuisineBonus + tp.prio / 100 });
    });
    out.sort(function (x, y) { return y.score - x.score; });

    var BASIC_WORD = { "vegetable oil": "oil", "salt": "salt", "black pepper": "pepper", "water": "water" };
    return out.slice(0, 3).map(function (x) {
      var stepText = x.b.steps.map(function (st) { return st[0]; }).join(" ").toLowerCase();
      x.b.r.items = x.b.r.items.filter(function (it) {          // a basic (oil, salt, pepper, water) is listed only if a step really uses it
        return !it.basic || stepText.indexOf(BASIC_WORD[it.key] || String(it.key).toLowerCase()) !== -1;
      });
      x.b.r.keys = {}; x.b.r.items.forEach(function (it) { x.b.r.keys[it.key] = true; });
      var r = x.b.r, keys = Object.keys(r.keys);
      var ingredients = r.items.map(function (it) {
        var line = { name_en: nm(it.key, "en"), name_ar: nm(it.key, "ar"), qty_en: it.q[0], qty_ar: it.q[1] };
        if (it.flavour) line.main = false;
        return line;
      });
      var kinds = keys.map(function (k) { return KIND[k] || ""; });
      var meaty = kinds.some(function (k) { return NO_MEAT[k]; }), dairy = kinds.some(function (k) { return NO_DAIRY[k]; });
      var eggy = keys.indexOf("egg") !== -1 || keys.indexOf("mayonnaise") !== -1 || keys.indexOf("honey") !== -1;
      var gluten = kinds.some(function (k) { return NO_GLUTEN[k]; });
      var tags = [];
      if (!meaty) tags.push("vegetarian");
      if (!meaty && !dairy && !eggy) tags.push("vegan");
      if (!dairy) tags.push("no-dairy");
      if (!gluten) tags.push("no-gluten");
      var unused = picks.filter(function (k) { return !r.keys[k]; });
      return {
        id: "gen-" + x.tp.id + "-" + keys.filter(function (k) { return pickedSet[k]; }).sort().join("-").replace(/[^a-z0-9-]+/g, "_"),
        generated: true, sample: false, cuisine: "any", name_en: x.b.name[0], name_ar: x.b.name[1],
        time_minutes: x.b.time, servings: 2, tags: tags, image: "images/invented.svg",
        ingredients: ingredients, steps_en: x.b.steps.map(function (s) { return s[0]; }), steps_ar: x.b.steps.map(function (s) { return s[1]; }),
        unused: unused
      };
    });
  }

  return { invent: invent, KIND: KIND, allowedKey: allowedKey };
});
