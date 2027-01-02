# World Geography Quiz

A JetPunk-style geography quiz that runs in the browser, on both PC and phone. Name places on the map, type them from memory, find them by clicking, and guess flags, capitals and country shapes. Every quiz starts on a blank map: correct answers turn green and wrong ones red as you go. The globe on the menu shows which countries you already know.

**▶ Play:** (https://geoquiz.my.id/)

## What's inside

The quiz has two sections, each with its own map, plus a Learn mode with no score or timer.

### A · Countries (197)

All UN member states, plus Vatican City, Palestine, Taiwan and Kosovo.

| Mode | What you do | Questions |
|---|---|---|
| Name the countries | A country is selected for you, and you type its name. Press Enter to move on to the nearest unanswered one. | 197 |
| Free typing | Type any country name. Correct answers light up on the map. | 197 |
| Find on the map | A name is shown and you tap where it is. You get three tries. | 197 |
| Country flags | Name the country from its flag | 197 |
| Country capitals | The same, but you type the capital | 197 |
| Country shapes | Guess the country from its outline | 197 |

### B · Territories (252)

This section covers dependencies, autonomous regions, separatist movements, peoples, parts of countries and remote islands. The list follows JetPunk's territory flag quizzes, plus some extras.

| Mode | Questions |
|---|---|
| Name the territories | 238 |
| Free typing | 238 |
| Find on the map | 238 |
| Territory flags | 247 |
| Territory capitals | 204 |

Not every territory appears in every mode. A few have no shape on the map (for example Esperantujo or the Berbers), some have no flag, and some have no capital. Small territories are circled on the map, so zoom in on the circle to answer.

### Learn

Click anywhere on the map, or search by name or capital, to see a flag, name, capital and status card. Some places share land with another entry, such as Crimean Tatars and Crimea, or the overlapping Antarctic claims. Searching for one of these highlights its area on the map.

## Features

- **Forgiving answers.** Small typos are accepted, and so are common alternative names (e.g. *Ivory Coast* / *Côte d'Ivoire*, *Burma* / *Myanmar*), abbreviations (*KSA*, *ROK*, *DPRK*, *UAE*) and frequent misspellings (*Phillipines*, *Columbia*).
- **Filter by continent** before starting a quiz.
- **Save and resume.** An unfinished quiz is saved automatically, so you can come back to it later.
- **Best scores and statistics.** The *Most missed* section lists the questions you get wrong most often and lets you practice just those.
- **Optional Google sync.** Everyone plays without an account by default. To keep progress the same on a phone and a PC, open *Settings* and sign in with Google on both.
- **Move progress between devices without an account.** Under *Move progress by code*, copy a progress code (or download a file) and paste it on the other device. The data is merged, and the best scores are kept.
- **Your globe.** Countries you get right at least half the time turn green on the menu globe, and the others turn red. Drag it to look around, or select it to explore the map.
- **Light and dark mode**, following your device.
- **Works offline and can be installed.** On a phone, open the site and choose *Add to Home Screen* or *Install app*.

All progress is stored in each browser's local storage. Nothing is sent to a server unless you sign in with Google. In that case, best scores, unfinished quizzes and statistics are also stored in Firebase.

## Controls

- **Map:** drag to move. Zoom with the mouse wheel, by pinching, or with the + / − buttons. The button below them shows the whole map.
- **Answering:** type in the box and press **Enter**. In Free typing, correct answers are accepted without pressing Enter.
- **Choosing a place yourself:** click or tap it on the map, or use *Random*.
- **Esc** clears the current selection.
- **Globe:** drag it, or press ← and → while it is focused.

## Project structure

```
index.html            page layout and menu text
css/
  token.css           colors, font sizes and spacing (font scale: --skala-huruf at the top)
  ui.css              layout of every screen, using the values from token.css
  gerak.css           all CSS transitions
app.js                quiz logic
globe.js              the globe on the menu
sinkron.js            Settings and optional Google sync, loaded only when needed
firebase-config.js    which Firebase project to use (null = sync off)
fonts/                the Archivo font, trimmed to the characters the site uses
vendor/three.js       the parts of Three.js that globe.js needs
vendor/firebase.js    the parts of Firebase that sinkron.js needs
sw.js                 offline cache (bump VERSI after each update)
manifest.webmanifest  app name and icons
data/
  entities.json       countries and territories: names, capitals, accepted answers, status
  flags.json          flag list (inline SVG or a file name in flags/)
  flags/              flag images (.webp)
  map.json            the world map (generated, do not edit by hand)
  shapes.json         country outlines for "Country shapes" (generated)
DESIGN.md             design rules: colors, type, layout and motion (Indonesian)
PRODUCT.md            who the site is for and what matters (Indonesian)
docs/                 feature checklist and review notes (Indonesian)
tes/                  automated tests, not used by the site
```

To accept another spelling or abbreviation, add it to that place's `al` list in `data/entities.json`. Capitals, accents, spaces and punctuation don't matter. Skip any spelling that could also mean another place: a name listed for two places is not accepted for either. The tests in `tes/` check this.

To change a color, edit `css/token.css` only. Each color is written as `light-dark(light, dark)`. If you change the background (`--bg`), use the same value in `manifest.webmanifest` and in the two `theme-color` tags in `index.html`.

## Running it locally

The page loads its data with `fetch`, so opening `index.html` by double-clicking it won't work. Serve the folder instead, using either of these:

- **VS Code:** install the *Live Server* extension, right-click `index.html`, and choose *Open with Live Server*.
- **Python:** run `python -m http.server` in this folder, then open http://localhost:8000.

## Running the tests

You need [Node.js](https://nodejs.org/) 20.11 or newer.

```
cd tes
npm install
npx playwright install chromium
npm run tes
```

## Updating the site

1. Edit or replace the files and push them to this repository (or use *Add file → Upload files* on GitHub).
2. In `sw.js`, raise the version number, for example `kgd-split-8` → `kgd-split-9`. Use the same number after `app.js?v=` in `index.html`. This makes every visitor's browser drop the old cache.
3. GitHub Pages can take a few minutes to update. After that, reload the site once or twice.

## Setting up Google sync

Use a Firebase project that is only for this quiz.

1. In the [Firebase console](https://console.firebase.google.com/), create a project and add a web app to it. Copy the `firebaseConfig` values into `firebase-config.js`.
2. In *Authentication*, enable the **Google** sign-in method, then add `geoquiz.my.id` to the authorized domains in its settings.
3. In *Firestore*, create a database in production mode. Replace its rules with `docs/firestore.rules` and publish them.

The values in `firebase-config.js` are meant to be public. Access is controlled by the Firestore rules: each player can only read and write their own progress.

## Map and data notes

- The map uses the Miller projection with Natural Earth 1:10m borders (admin-0 and admin-1).
  - Crimea is shown as part of Ukraine, the Golan Heights as part of Syria, and East Jerusalem as part of Palestine.
  - Section A hides Antarctica.
- Some section B areas are approximations, especially those for peoples and separatist movements (e.g. Puntland, Rojava, Nunatsiavut, Aymara).
- A few section B flags are unofficial, following : Bouvet Island, Kingman Reef, Navassa Island, and Baker/Howland/Jarvis, which share one flag.
- Capitals and statuses are current as of November 2026.

## Credits

- Map borders: [Natural Earth](https://www.naturalearthdata.com/), plus [geoBoundaries](https://www.geoboundaries.org/) for a few small areas.
- Map processing: [d3-geo](https://github.com/d3/d3-geo) and [mapshaper](https://github.com/mbloch/mapshaper).
- Country flags: svg-country-flags, flag-icons and region-flags.
- Territory flags (section B): images from the JetPunk territory flag quizzes.
- Font: [Archivo](https://github.com/Omnibus-Type/Archivo) (SIL Open Font License, see `fonts/OFL.txt`).
- Globe: [Three.js](https://threejs.org/) (MIT, see `vendor/three.LICENSE`).
- Sync: [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk) (Apache 2.0, see `vendor/firebase.LICENSE`).
- Inspired by [JetPunk](https://www.jetpunk.com/).
