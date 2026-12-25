#!/usr/bin/env python3
"""Connects your ingredient photos to the website.

1. Save each photo in  images/ingredients/  named after the ingredient, spaces -> dashes:
      chicken.jpg   tomato-paste.jpg   dried-lime.png   (jpg, jpeg, png, webp or svg)
2. Run:   python tools/scan_ingredient_photos.py
   It fills the "image" field in data/ingredients.json for every photo it finds.
3. Reload the site. Photos replace the placeholder pictures everywhere.
Use  python tools/scan_ingredient_photos.py --list  to see which ingredients still have no photo.
Tip: square photos, about 240 x 240 px and under 40 KB each, keep the site fast on a phone.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, "data", "ingredients.json")
FOLDER = os.path.join(ROOT, "images", "ingredients")
EXTS = (".jpg", ".jpeg", ".png", ".webp", ".svg")

doc = json.load(open(PATH, encoding="utf-8"))
items = doc["ingredients"]
files = {}
if os.path.isdir(FOLDER):
    for f in sorted(os.listdir(FOLDER)):
        stem, ext = os.path.splitext(f)
        if ext.lower() in EXTS:
            files[stem.lower()] = f

found, missing = [], []
for key, rec in items.items():
    slug = key.replace(" ", "-")
    if slug in files:
        rec["image"] = "images/ingredients/" + files[slug]
        found.append(key)
    else:
        rec["image"] = ""        # no file (any more) -> back to the placeholder
        missing.append(key)

slugs = {k.replace(" ", "-") for k in items}
unknown = [f for s, f in files.items() if s not in slugs]

if "--list" not in sys.argv:
    with open(PATH, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, indent=2)

print("Photos connected: %d of %d ingredients." % (len(found), len(items)))
for f in found:
    size = os.path.getsize(os.path.join(FOLDER, files[f.replace(' ', '-')])) // 1024
    if size > 100:
        print("  WARN  %s is %d KB - please shrink it (about 240 x 240 px, under 40 KB)." % (files[f.replace(' ', '-')], size))
if unknown:
    print("Files that match no ingredient name (check the spelling):", ", ".join(unknown))
if missing:
    print("Still no photo (%d): %s" % (len(missing), ", ".join(missing)))
