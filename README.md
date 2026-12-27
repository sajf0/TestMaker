# Test Maker

<p dir="rtl">تطبيق أندرويد لإعداد أوراق الاختبارات باللغتين العربية والإنكليزية: اكتب الأسئلة والمعادلات، ارسم الأشكال الهندسية والفيزيائية، ثم احفظ ورقة PDF جاهزة للطباعة.</p>

An Android app for teachers to make test papers in Arabic and English.
Write questions with real math, draw geometry and physics figures, and save
a print-ready A4 PDF.

## Features

### Tests
- Questions and subquestions with marks, numbered lists, tables and pictures.
- Inline and display math typed with a math keyboard (MathLive), including
  fractions, roots, limits, integrals, matrices, cases and numbered equations.
- Arabic (right-to-left) and English papers, with Arabic or English numbering.
- Paper settings: font size (10–16 pt), line spacing, question separators,
  marks style, header with logos, footer, a note under the header, several
  copies per page.
- Answer-on-paper mode: answer lines fill the space under and beside questions.
- Preview and save as PDF; the PDF is built on the phone and works offline.

### Math typesetting
- All math is set with MathJax 4 in **TeX Gyre Termes**, the Times math
  font that LaTeX's `newtx` uses, so formulas match the Termes text
  (Simplified Arabic for Arabic).
- Formulas are drawn as SVG shapes: they print the same on every phone and
  need no embedded math fonts.
- The same font is used on the paper, in figure labels, in the editor, on the
  math keyboard keys, and in the preview strip above the keyboard.

### Figures
- A built-in figure editor with snapping to the grid, points, midpoints,
  crossings, lines and circles.
- **Math figures:** points, segments, rays, lines, vectors, polygons, circles,
  angles (with right-angle marks), text, and function graphs on axes.
- **Physics figures:** circuit symbols (cells, batteries, resistors, bulbs,
  switches, ammeters, voltmeters, capacitors, inductors, diodes…), wires,
  blocks, surfaces, springs, and force arrows that start from a block's centre
  and lock to neat directions.
- Math labels at fixed positions around points and lines, at the test's font size.
- Figures are saved as shapes and turned into a cropped PNG when inserted.
  Editing a figure updates every test that uses it.

## Tech stack

| Part | Used |
| --- | --- |
| App shell | [Capacitor 8](https://capacitorjs.com/) (Android) |
| UI | Vanilla JavaScript, HTML and CSS, built with [Vite 7](https://vite.dev/) |
| Math editing | [MathLive](https://cortexjs.io/mathlive/) |
| Math typesetting | [MathJax 4](https://www.mathjax.org/) with `@mathjax/mathjax-termes-font` (KaTeX as a fallback) |
| PDF | `@capgo/capacitor-pdf-generator`; `pdfjs-dist` for the in-app viewer |
| Icons | [Lucide](https://lucide.dev/) |

## Project layout

```
index.html              App screens (home, test editor, settings)
src/main.js             Tests, the question editor, paper and PDF making
src/math-engine.js      MathJax 4 + Termes: LaTeX to SVG (paper, editor, labels)
src/figure-editor.js    The figure editor, drawing and PNG export
src/figure-math.js      Figure labels (LaTeX clean-up and caching)
src/physics-parts.js    Circuit and mechanics symbols for physics figures
src/pdf-viewer.js       In-app PDF viewer
src/icons.js            Icon set
src/style.css           App styles
src/assets/fonts/       Fonts embedded in the paper and figures
public/                 Logo and empty-state pictures
android/                The Capacitor Android project
```

Data (tests and figures) is stored on the phone in the WebView's
`localStorage`; nothing is sent anywhere.

## Getting started

Requirements: Node.js 20+, Android Studio (or the Android SDK) and JDK 21.

```bash
npm install
npm run dev          # the app in a browser at http://localhost:5173
```

### Build and run on Android

```bash
npm run build        # build the web app into dist/
npx cap sync android # copy it into the Android project
npx cap open android # open in Android Studio (or build from the command line)
```

Debug APK from the command line:

```bash
cd android
./gradlew assembleDebug
# android/app/build/outputs/apk/debug/app-debug.apk
```

### Release build

Release signing reads its settings from a file **outside the repository**:

```
~/.android-keys/testmaker/keystore.properties
```

with these keys:

```properties
storeFile=/absolute/path/to/your-release-key.jks
storePassword=…
keyAlias=…
keyPassword=…
```

Then:

```bash
npm run build && npx cap sync android
cd android
./gradlew assembleRelease
# android/app/build/outputs/apk/release/app-release.apk
```

Keep the keystore and its passwords safe and backed up: updates must be signed
with the same key. They are never committed (see `.gitignore`).

### Publishing an update

The app updates itself from this repository's GitHub Releases: it checks
once a day (and from the update button on the home screen), downloads the
newest APK, and opens Android's installer. To publish a version:

```bash
git add . && git commit -m "…"          # the release script needs a clean tree
npm run release -- 1.2 "What changed"    # or: --notes-file notes.md
```

The script raises `versionCode` / `versionName`, builds the signed release
APK, asks for confirmation, then commits the version, pushes, and creates the
release `v1.2` with the APK attached (needs the GitHub CLI, `gh auth login`).

| | |
| --- | --- |
| Application ID | `com.sajad.testmaker` |
| Min SDK | 24 (Android 7.0) |
| Target SDK | 36 |

## Fonts

Everything on the paper, in the editor and in figures uses two font names:
**Paper Serif** for Latin letters and numbers, then **Paper Arabic** for Arabic.

| Letters | Font | Licence |
| --- | --- | --- |
| Latin (English, numbers) | [TeX Gyre Termes](https://www.gust.org.pl/projects/e-foundry/tex-gyre) — the Times of LaTeX's `newtx` | GUST Font License |
| Arabic | Simplified Arabic (Monotype / Microsoft) | Proprietary — **not in this repository** |

Formulas use TeX Gyre Termes Math (via MathJax), so text and math match.

Simplified Arabic is a Windows font and may not be redistributed, so it is
listed in `.gitignore`. To build the app, copy `simpo.ttf` from
`C:\Windows\Fonts` (or your own licensed copy) to
`src/assets/fonts/simplified-arabic.ttf`. Bold and italic Arabic are made
by the browser from that one file.

### Poems

The **إدراج شعر** button inserts poem lines: for each line (بيت) its first
half (صدر, right) and second half (عجز, left), plus an optional poet name.
On the paper every half is stretched to the width of the longest one with
kashida (ـ), so both columns have straight edges. Browsers cannot justify
Arabic with kashida, so the app measures each half in the paper font and
adds tatweels itself (`src/poem.js`, placement rules in `src/arabic-text.js`);
they are only shown, never saved. Where two columns do not fit (a phone
screen, beside a figure) each line is set on two rows.

### Quran verses

The **إدراج آية** button in the question toolbar inserts verses (pick the
surah and the verse range). They are shown in the Madinah Mushaf font and
saved as locked pieces of the question, so their text is never changed.

- Font: **KFGQPC Uthmanic Script HAFS** by the King Fahd Glorious Quran
  Printing Complex (http://fonts.qurancomplex.gov.sa), free to use, copy and
  distribute, not to be sold or modified (`src/assets/fonts/LICENSES/KFGQPC-Hafs-LICENSE.txt`).
- Text: **Tanzil Quran Text (Uthmani)**, (C) Tanzil Project,
  [tanzil.net](https://tanzil.net), used verbatim
  (`src/assets/quran/quran-uthmani.txt`, with its copyright notice).
  Surah names from the Tanzil metadata (CC BY).

The free fonts are in `src/assets/fonts/` with their licences in
`src/assets/fonts/LICENSES/`. Amiri (SIL OFL) is still there, unused, as a
free fallback.
