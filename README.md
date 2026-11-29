# World Geography Quiz

A JetPunk-style geography quiz that runs in the browser, on both PC and phone. Name places on the map, type them from memory, find them by clicking, and guess flags, capitals and country shapes. Correct answers turn green, wrong ones red, and unanswered ones stay yellow.

**▶ Play:** (https://zakyarkan.github.io/geography-quiz/#)

## What's inside

The quiz has two sections, each with its own map, plus a Learn mode with no score or timer.

### A · Countries (197)

All UN member states, plus Vatican City, Palestine, Taiwan and Kosovo.

| Mode | What you do | Questions |
|---|---|---|
| Name the countries | Click a country on the map, then type its name | 197 |
| Free typing | Type any country name. Correct answers light up on the map. | 197 |
| Find on the map | A name is shown and you tap where it is. You get three tries. | 197 |
| Country flags | Name the country from its flag | 197 |
| Country capitals | Click a country, then type its capital | 197 |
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

- **Forgiving answers.** Small typos are accepted, and so are common alternative names (e.g. *Ivory Coast* / *Côte d'Ivoire*, *Burma* / *Myanmar*).
- **Filter by continent** before starting a quiz.
- **Save and resume.** An unfinished quiz is saved automatically, so you can come back to it later.
- **Best scores and statistics.** The *Most missed* section lists the questions you get wrong most often and lets you practise just those.
- **Move progress between devices.** Under *Sync phone & PC*, copy a progress code (or download a file) and paste it on the other device. The data is merged, and the best scores are kept.
- **Works offline and can be installed.** On a phone, open the site and choose *Add to Home Screen* or *Install app*.

All progress is stored in each browser's local storage. Nothing is sent to a server.

## Controls

- **Map:** drag to move. Zoom with the mouse wheel, by pinching, or with the + / − buttons. ⟲ shows the whole map.
- **Answering:** type in the box and press **Enter**. In Free typing, correct answers are accepted without pressing Enter.
- **Esc** clears the current selection.

## Project structure

```
index.html            page layout and menu text
style.css             colors, fonts and sizes (font scale: --skala-huruf at the top)
app.js                quiz logic
sw.js                 offline cache (bump VERSI after each update)
manifest.webmanifest  app name and icons
data/
  entities.json       countries and territories: names, capitals, accepted answers, status
  flags.json          flag list (inline SVG or a file name in flags/)
  flags/              flag images (.webp)
  map.json            the world map (generated, do not edit by hand)
  shapes.json         country outlines for "Country shapes" (generated)
```

## Running it locally

The page loads its data with `fetch`, so opening `index.html` by double-clicking it won't work. Serve the folder instead, using either of these:

- **VS Code:** install the *Live Server* extension, right-click `index.html`, and choose *Open with Live Server*.
- **Python:** run `python -m http.server` in this folder, then open http://localhost:8000.

## Updating the site

1. Edit or replace the files and push them to this repository (or use *Add file → Upload files* on GitHub).
2. In `sw.js`, raise the version number, for example `kgd-split-5` → `kgd-split-6`. This makes every visitor's browser drop the old cache.
3. GitHub Pages can take a few minutes to update. After that, reload the site once or twice.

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
- Font: [Rubik](https://fonts.google.com/specimen/Rubik) via Google Fonts.
- Inspired by [JetPunk](https://www.jetpunk.com/).
