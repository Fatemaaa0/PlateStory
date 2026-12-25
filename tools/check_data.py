#!/usr/bin/env python3
"""Checks data/recipes.json and data/substitutes.json after you edit them.

Run from the project folder:   python tools/check_data.py
It prints ERROR lines (the site may break) and WARN lines (probably a mistake, please look).
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CUISINES = {"bahraini", "gulf", "indian", "italian", "mexican", "american"}
TAGS = {"vegan", "vegetarian", "no-dairy", "no-gluten"}

# Which ingredient names break which diet tag (used only to WARN about wrong tags).
MEAT = {"chicken", "lamb", "beef", "fish", "shrimp", "meat", "turkey", "minced meat", "turkey slices"}
ANIMAL = MEAT | {"egg", "milk", "butter", "ghee", "yogurt", "sour cream", "cheese", "honey", "cream", "powdered milk", "mayonnaise"}
DAIRY = {"milk", "butter", "ghee", "yogurt", "sour cream", "cheese", "cream", "powdered milk"}
GLUTEN = {"flour", "pasta", "vermicelli", "tortilla", "pita bread", "bread", "couscous", "bulgur", "semolina", "sliced bread", "bread crumbs", "digestive biscuits"}

errors, warns = [], []
err = lambda m: errors.append("ERROR  " + m)
warn = lambda m: warns.append("WARN   " + m)


def load(name):
    path = os.path.join(ROOT, "data", name)
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:  # noqa
        print("ERROR  cannot read %s: %s" % (name, e))
        sys.exit(1)


rd, sd = load("recipes.json"), load("substitutes.json")
recipes, subs = rd.get("recipes", []), sd.get("substitutes", [])
names, ids = {}, set()

for r in recipes:
    rid = r.get("id", "?")
    if rid in ids: err("duplicate recipe id: " + rid)
    ids.add(rid)
    for f in ("id", "name_en", "name_ar", "cuisine", "time_minutes", "servings", "tags", "image", "ingredients", "steps_en", "steps_ar"):
        if f == "tags":  # an empty list is fine: it means "no diet claims"
            if not isinstance(r.get("tags"), list): err("%s: 'tags' must be a list (it can be empty: [])" % rid)
        elif f not in r or r[f] in ("", None, []): err("%s: missing or empty field '%s'" % (rid, f))
    if r.get("cuisine") not in CUISINES: err("%s: cuisine must be one of %s" % (rid, sorted(CUISINES)))
    for t in r.get("tags", []):
        if t not in TAGS: err("%s: unknown tag '%s'" % (rid, t))
    if r.get("image") and not os.path.exists(os.path.join(ROOT, r["image"])): err("%s: image file not found: %s" % (rid, r["image"]))
    if len(r.get("steps_en", [])) != len(r.get("steps_ar", [])): warn("%s: English and Arabic have a different number of steps" % rid)
    keys = set()
    mains = 0
    for i in r.get("ingredients", []):
        if "main" in i and i["main"] is not False: err("%s: '%s': \"main\" can only be false (leave it out for a main ingredient)" % (rid, i.get("name_en", "?")))
        if i.get("main") is False and i.get("optional"): warn("%s: '%s' is optional AND main:false - use only \"optional\": true" % (rid, i.get("name_en", "?")))
        if not i.get("optional") and i.get("main") is not False: mains += 1
        en, ar = i.get("name_en", "").strip().lower(), i.get("name_ar", "").strip()
        if not en or not ar: err("%s: an ingredient has no name_en or name_ar" % rid); continue
        if names.setdefault(en, ar) != ar: warn("%s: '%s' has two different Arabic names: '%s' and '%s'" % (rid, en, names[en], ar))
        if en != i["name_en"]: warn("%s: name_en '%s' should be lowercase" % (rid, i["name_en"]))
        keys.add(en)
    if mains == 0: err("%s: no MAIN ingredient (every line is optional or main:false). Leave main:false off the ingredients that make the dish" % rid)
    elif mains > 6: warn("%s: %d main ingredients. Fewer (1 to 5) means the recipe appears more often; mark flavour/basics with \"main\": false" % (rid, mains))
    tags, optional_free = set(r.get("tags", [])), {i["name_en"].lower() for i in r.get("ingredients", []) if i.get("name_en")}
    if "vegan" in tags and optional_free & ANIMAL: warn("%s: tagged vegan but contains %s" % (rid, sorted(optional_free & ANIMAL)))
    if "vegetarian" in tags and optional_free & MEAT: warn("%s: tagged vegetarian but contains %s" % (rid, sorted(optional_free & MEAT)))
    if "no-dairy" in tags and optional_free & DAIRY: warn("%s: tagged no-dairy but contains %s" % (rid, sorted(optional_free & DAIRY)))
    if "no-gluten" in tags and optional_free & GLUTEN: warn("%s: tagged no-gluten but contains %s" % (rid, sorted(optional_free & GLUTEN)))
    if "vegan" in tags and not {"vegetarian", "no-dairy"} <= tags: warn("%s: a vegan recipe should also have vegetarian and no-dairy" % rid)

for s in subs:
    for side in ("a", "b"):
        n = s.get(side, {})
        if not n.get("name_en") or not n.get("name_ar"): err("substitute %s: side '%s' needs name_en and name_ar" % (s.get("id", "?"), side))
        elif n["name_en"].lower() in names and names[n["name_en"].lower()] != n["name_ar"]:
            warn("substitute %s: Arabic name of '%s' differs from recipes.json" % (s.get("id", "?"), n["name_en"]))

# ---- ingredient pictures (data/ingredients.json): every ingredient the site knows needs an entry, photo files must exist
GROUPS = {"protein", "veg", "herbs", "dairy", "grain", "spice", "pantry"}
try:
    with open(os.path.join(ROOT, "data", "ingredients.json"), encoding="utf-8") as f:
        pics = json.load(f).get("ingredients", {})
except (OSError, ValueError) as e:
    pics = None
    warn("data/ingredients.json cannot be read (%s). The site still works, but it will show letter tiles only." % e)
if pics is not None:
    every = set(names)
    for s in subs:
        for side in ("a", "b"):
            if s.get(side, {}).get("name_en"): every.add(s[side]["name_en"].lower())
    for k in sorted(every - set(pics)): warn("ingredients.json has no entry for '%s' (it will be shown as a letter tile in the 'Pantry' group)" % k)
    for k in sorted(set(pics) - every): warn("ingredients.json has '%s' but no recipe or substitute uses it" % k)
    for k, v in pics.items():
        if v.get("group") not in GROUPS: err("ingredients.json: '%s' has an unknown group '%s'" % (k, v.get("group")))
        if v.get("image") and not os.path.exists(os.path.join(ROOT, v["image"])): err("ingredients.json: photo for '%s' not found: %s" % (k, v["image"]))
    with_photo = sum(1 for v in pics.values() if v.get("image"))
    print("Ingredient pictures: %d of %d have a photo (the rest use an emoji or a letter tile)" % (with_photo, len(pics)))

cu = [r.get("cuisine") for r in recipes]
print("Recipes: %d   Substitutes: %d   Different ingredient names: %d" % (len(recipes), len(subs), len(names)))
print("By cuisine:", ", ".join("%s %d" % (c, cu.count(c)) for c in sorted(CUISINES)))
if any(r.get("sample") for r in recipes):
    print("NOTE   %d recipes still have \"sample\": true. Replace them with your tested recipes and photos." % sum(1 for r in recipes if r.get("sample")))
for line in errors + warns: print(line)
print("\n%d error(s), %d warning(s)." % (len(errors), len(warns)))
sys.exit(1 if errors else 0)
