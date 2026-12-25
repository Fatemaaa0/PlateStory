# Plate Story - MVP website

"I have these ingredients, tell me what to cook." Plain HTML, CSS and JavaScript. No AI, no login, no payments, no backend of our own.
Recipes come from our own `data/recipes.json`. When none of them fits, the site makes up a simple idea from the user's ingredients with fixed rules
(`js/generator.js`, still no AI) and says clearly that the team has not cooked it. Users can type ingredients OR tap their pictures; every ingredient in a recipe has a picture.
Ratings, comments and Premium clicks can be collected in one Google Sheet (section 6).

## 1. What is in the folder

```
plate-story/
├── index.html                  the page
├── start-local-server.bat      Windows: double-click to run the site on your computer
├── css/style.css               colours (top of the file), layout, Arabic/RTL support
├── js/
│   ├── config.js               ONE setting: the link of our Google Form (section 6)
│   ├── translations.js         ALL on-screen text, English + Arabic, in one object
│   ├── matching.js             matching, ranking, substitutes, CSV (no page code)
│   ├── generator.js            invents recipe ideas when no real recipe fits (fixed rules, English + Arabic, no AI)
│   └── app.js                  the page: chips, picture picker, results, feedback, Premium counter
├── data/
│   ├── recipes.json            33 recipes: 20 from the team ("sample": false) + 13 demo samples  <-- check, then replace the samples
│   ├── substitutes.json        34 substitutes <-- check them by cooking
│   └── ingredients.json        97 ingredients: picture group, emoji placeholder and photo path (filled by the scan tool)
├── images/                     placeholder pictures (SVG)  <-- REPLACE with your photos (invented.svg is the picture for invented ideas)
│   ├── logo-icon.svg / .png    the Plate Story logo (steam bowl) as an app icon: SVG, 512 px and 192 px PNG
│   ├── logo-mark.svg / -512.png the bowl alone in paprika on a transparent background (for slides, posters, the pitch)
│   └── favicon.svg, favicon-32.png, apple-touch-icon.png   browser tab and phone home-screen icons
│   └── ingredients/            drop the ingredient photos here (section 4, step 3)
├── fonts/                      Tajawal (Arabic + Latin), self-hosted, SIL Open Font License
├── tools/check_data.py         checks your JSON after you edit it
├── tools/scan_ingredient_photos.py   connects the photos in images/ingredients to the site
└── README.md
```

## 2. Run it on your computer

The site loads its recipes with `fetch`, so it must be opened through a small local server.
Double-clicking `index.html` shows a message instead of the page (this is normal).

**Windows (easiest):** double-click `start-local-server.bat`. The browser opens at http://localhost:8000.

**Any computer with Python** (open a terminal inside the `plate-story` folder):

```
python -m http.server 8000
```

then open http://localhost:8000. On Windows use `py -m http.server 8000` if `python` is not found.
Press `Ctrl + C` in the terminal to stop it.

**VS Code:** install the "Live Server" extension, right-click `index.html`, choose "Open with Live Server".

To try it on your phone while testing at home: put the phone on the same Wi-Fi, find your computer's IP address,
and open `http://YOUR-IP:8000` on the phone.

## 3. Publish it for free (public link)

Use relative paths only (the project already does), so it works inside a sub-folder like `username.github.io/plate-story/`.

**Option A - GitHub Pages (permanent link, recommended for the pitch)**
1. Create a free GitHub account and click **New repository**. Name it `plate-story`, choose **Public**, click **Create repository**.
2. Click **uploading an existing file**. Drag in the CONTENTS of the folder (`index.html`, `css`, `js`, `data`, `images`, `fonts`...), not the outer folder itself, so `index.html` is at the top of the repository. Click **Commit changes**.
3. Open **Settings > Pages**. Under **Build and deployment**, set **Source = Deploy from a branch**, **Branch = main**, folder **/(root)**, then **Save**.
4. Wait 1 to 2 minutes. Your link is `https://YOUR-USERNAME.github.io/plate-story/` (it is shown at the top of the Pages screen).
5. To update later: upload the changed files again (same repository) and wait a minute.

**Option B - Netlify Drop (fastest, 30 seconds)**
1. Go to https://app.netlify.com/drop and drag the whole `plate-story` folder (or the zip) onto the page.
2. You get a link ending in `netlify.app` immediately.
3. IMPORTANT: a site published without an account is deleted after about an hour. Create a free Netlify account and claim the site to keep it.
4. To update: drag the updated folder onto the site's Deploys page.

Always open the public link on a phone before the pitch, once in English and once in Arabic.

## 4. Replace the sample content (do this before the user test)

1. **Recipes** - edit `data/recipes.json`. The 20 team recipes (cookbook dishes and the family basbousa) are already in, written in our own words
   with brand names removed. Their `time_minutes` and `servings` are ESTIMATES - correct them when you cook each dish. The 13 demo recipes
   (Indian, Mexican, some Italian/American/Gulf) still say `"sample": true`: cook each one, fix the amounts and steps, then set
   `"sample": false` (the small "Sample recipe" note disappears). Rules: one `name_en` and one `name_ar` per ingredient everywhere;
   `cuisine` is `bahraini`, `gulf`, `indian`, `italian`, `mexican` or `american`; `tags` can be `vegan`, `vegetarian`, `no-dairy`, `no-gluten`
   (a vegan recipe also needs `vegetarian` and `no-dairy`). `"optional": true` ingredients are shown but not counted.
   **Main or not?** Every ingredient line is a MAIN ingredient by default. Add `"main": false` to flavour and basics that can be swapped or left out
   (oil, water, salt, spices, herbs, garlic, sauces). Keep 1 to 5 main ingredients per recipe: the ones that make the dish what it is.
2. **Photos** - every recipe still has a PLACEHOLDER picture. Take your own photo of the finished dish (do not use pictures from the cookbook), save it in `images/` (for example `images/chicken-machboos.jpg`, about 1200 x 750 px, under 300 KB)
   and change the recipe's `"image"` path.
3. **Ingredient photos** - the site already shows a picture for each of the 97 ingredients, but they are placeholders (an emoji, or a coloured letter
   when there is no emoji). They appear on the tap-the-picture tiles, on the chips and next to every ingredient of a recipe.
   To use your own photos: take a square photo (about 240 x 240 px, under 40 KB), save it in `images/ingredients/` named after the ingredient with dashes
   instead of spaces (`chicken.jpg`, `tomato-paste.jpg`, `dried-lime.png`; jpg, png, webp or svg), then run `python tools/scan_ingredient_photos.py`
   and reload the site. You do not need all 97: any ingredient without a photo keeps its placeholder. `--list` shows what is still missing.
   (A new ingredient in `recipes.json` also needs a line in `data/ingredients.json`; `check_data.py` tells you.)
4. **Substitutes** - edit `data/substitutes.json`. "a" is the missing ingredient and "b" the replacement; `"two_way": true` works both ways.
   Only keep a substitute after you have tried it.
5. **Words on screen** - edit `js/translations.js` (English and Arabic side by side).
6. **Colours** - top of `css/style.css`.
7. **Check your work** - run `python tools/check_data.py` (it lists mistakes and wrong diet tags), then reload the site.

## 5. How the matching works (for your pitch)

- The user's words are cleaned (capital letters, plurals, Arabic spelling variants) and matched to the ingredient names in the database.
  Words we do not know are kept but ignored, and the page says so.
- **Main ingredients decide.** Each recipe has a few MAIN ingredients (chicken, rice, onion for the machboos) and some flavour/basics
  (`"main": false`: oil, spices, garlic, herbs, sauces, water, salt). A recipe is shown only if the user has at least ONE of its main ingredients.
- `match % = main ingredients covered / main ingredients`. A main ingredient is covered if the user has it OR has a substitute for it from
  `substitutes.json` (the basics salt, pepper, oil and water count if that box is ticked). Optional ingredients are never counted.
- Flavour and basics are never a problem: they are shown in "Flavour and basics: swap or leave out" with a substitute when we know one
  (for example olive oil -> the vegetable oil you have) or the note that the dish still works without them.
- **Strict box (on by default):** only recipes with every main ingredient covered ("You can cook this now"). Untick it to also see partly matching recipes.
- Order: recipes that can be cooked now first, then by a score: 65% how complete the recipe is + 35% how many of the user's own ingredients it uses.
- **If no recipe fits**, `js/generator.js` makes up to 3 simple ideas from the user's ingredients (rice pot, pasta, eggs, skillet, potato bake, soup,
  bean stew, wrap or sandwich, salad, pancakes, smoothie). The rules are fixed, not AI. The ideas respect vegan, vegetarian, no dairy and no gluten, use
  safe wording (meat, fish and eggs must be fully cooked), say which ingredients were not used, and are marked "Plate Story idea - not cooked by our team".
  The page also offers "Show recipes that use some of my ingredients" when real recipes exist that use only part of the ingredients.
  If even the generator has nothing (for example only garlic and cumin), the page says "nothing found".
- "Gulf" also shows Bahraini recipes. Preferences filter recipes by their tags. The cuisine you pick only nudges which invented idea comes first.
- A substitute that would break the chosen diet (for example honey for a vegan) is hidden.
- "Give me another one" goes down the sorted list and never repeats until the list is finished.

### Changing the generator
Open `js/generator.js`: `KIND` says what each ingredient is (meat, veg, flour ...), `Q` the amounts for 2 servings (English and Arabic), and each
`TEMPLATES.push({ id: ..., ok: ..., build: ... })` is one kind of dish with its steps in both languages. After a change ALWAYS open the site, try a few baskets
(for example chicken + potato + cheese + milk) and read the English and Arabic text once. To see the old default (show partly matching recipes first), set `strict: true`
to `false` in the `S` object at the top of `js/app.js`.

## 6. Feedback, Google Form, CSV and the Premium button

**What the user sees.** Every recipe has 1 to 5 stars and a comment box. The **Premium (coming soon)** button only counts clicks: no payment, no name, no personal data.

**Where it is saved.**
- Always: in the browser of the device that was used, plus **For the team and testers > Download feedback (CSV)** (opens in Excel or Google Sheets, Arabic is fine).
- Also, once you connect a Google Form (below): every rating, comment and Premium click from EVERY visitor is sent to one Google Sheet. If the visitor is offline, it is
  kept on their device and sent automatically the next time they open the site. Without a form, nothing is sent anywhere and the page says "saved on this device".

**Connect the Google Form (about 5 minutes, once).**
1. Create the form on a PERSONAL Google account (school or company accounts often block anonymous answers). Add 6 questions, all "Short answer" or "Paragraph", none required:
   Type, Recipe, Stars, Comment, Language, Details.
2. In the form's Settings > Responses: turn OFF "Collect email addresses", OFF "Limit to 1 response", and do not restrict it to an organisation.
3. Top-right menu (three dots) > **Get pre-filled link**. In each question type exactly this one word: `type`, `recipe`, `stars`, `comment`, `language`, `details`
   (the word that matches the question). Press **Get link**, then **Copy link**.
4. Open `js/config.js` and paste the link between the quotation marks of `FORM_PREFILLED_URL`. Save and publish the site again.
5. Responses tab > **Link to Sheets**. Every answer becomes a row (Google adds the time column by itself).
6. Test it: open the published site, rate a recipe, press Premium, then check the Sheet. **Always do this test** - a website cannot see Google's reply, so the page
   says "sent" when the request left the phone, not when Google confirmed it. If the Sheet stays empty, the pre-filled link is the usual reason (re-do step 3).
   If the link is not valid, the "For the team" panel says so.
- Columns in the Sheet: `type` = `feedback` or `premium_click`; `recipe` = recipe id; `stars`; `comment` ("-" when empty); `language` (en/ar);
  `details` = accepted yes/no, match %, ingredients typed, cuisine, preferences, seconds until the first recipe.
- Privacy: the page tells the visitor that the rating and comment are sent to the team and not to write personal details. We never ask for a name or contact details.
  Do not ask testers to put their name in the comment box.
- "Clear saved data" (press twice) wipes the data on THAT device, including anything still waiting to be sent. It does not delete rows already in your Sheet.
- Clearing the browser data also deletes the local copy, so download the CSV after every testing session if you are not using the form.

## 7. What is NOT in the MVP (and what we would add next)

Not in the MVP:
- AI-generated recipes, a chatbot, or **recognising ingredients from a photo the user takes or uploads** (that needs an AI model; the MVP has tap-the-picture instead).
  The "invented" ideas use fixed templates, not AI, and nobody on the team has cooked them yet.
- User accounts, saved recipes, favourites, shopping lists
- Payments, real Premium features, ads, store sponsors or grocery ordering
- Ingredient amounts that scale with the number of people; unit conversion; calories and nutrition
- Allergy checks (the tags are only filters, not medical advice)
- A real database or dashboard: feedback goes into a Google Sheet, which is enough for 5 to 50 testers
- Many more recipes, user-submitted recipes, videos
- An app in the app stores (it is a website that works on phones)

Next, in order:
1. Cook and photograph 30+ recipes (more Bahraini and Gulf dishes) and verify every substitute.
2. After the 5-user test, fix the top 3 confusing things people reported.
3. A small chart of the Sheet (average stars per recipe, Premium clicks per day) for the pitch.
4. Save favourite recipes (accounts) and a shopping list for the missing ingredients.
5. Sponsored placement for grocery stores and food brands, then a commission on grocery orders. Premium last.

## 8. Test plan

See `Plate_Story_5_User_Test_Plan.docx` (one-page script + 6 questions + a results sheet for the 5 testers).

## Update log
- Logo: the steam bowl (option C) is now the site logo in the header, the browser tab icon and the phone home-screen icon.
  Colours: paprika #B8430F and cream #FFF8EE (same as the site). The logo files are in `images/`; if you change the logo, change the `<svg class="brand__logo">` in `index.html` too.
- Strict mode (tick box, on by default) was added by the team: only recipes that can be cooked are shown.
- Main ingredients and swaps: only MAIN ingredients decide; flavour and basics can be swapped or left out. Recipes need `"main": false` on those lines.
- Invented ideas when nothing fits (`js/generator.js`, `images/invented.svg`), "Show recipes that use some of my ingredients" button.
- Changed files: index.html, css/style.css, js/app.js, js/matching.js, js/translations.js, js/generator.js (new), data/recipes.json (`"main": false` flags),
  images/invented.svg (new), tools/check_data.py, README.md.
- Tip: more recipes with 3 to 5 main ingredients means fewer invented ideas. Cook the invented ideas before you show them to testers.
