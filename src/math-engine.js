// The app's math typesetting: MathJax 4 with the TeX Gyre Termes math font
// (the Times font family that LaTeX's newtx uses), drawn as SVG shapes.
// Letters, digits, symbols, radicals and big brackets all come from one Times
// design, so formulas match the Termes text around them, and the
// shapes print the same in the PDF on every phone (no fonts to embed).
// The engine is loaded once (loadMath) and then converts synchronously.
import { mathjax } from '@mathjax/src/js/mathjax.js';
import { addKashida } from './arabic-text.js';
import { TeX } from '@mathjax/src/js/input/tex.js';
import { SVG } from '@mathjax/src/js/output/svg.js';
import { browserAdaptor } from '@mathjax/src/js/adaptors/browserAdaptor.js';
import { RegisterHTMLHandler } from '@mathjax/src/js/handlers/html.js';
import '@mathjax/src/js/input/tex/base/BaseConfiguration.js';
import '@mathjax/src/js/input/tex/ams/AmsConfiguration.js';
import '@mathjax/src/js/input/tex/newcommand/NewcommandConfiguration.js';
import '@mathjax/src/js/input/tex/boldsymbol/BoldsymbolConfiguration.js';
import '@mathjax/src/js/input/tex/cancel/CancelConfiguration.js';
import '@mathjax/src/js/input/tex/color/ColorConfiguration.js';
import '@mathjax/src/js/input/tex/textmacros/TextMacrosConfiguration.js';
import '@mathjax/src/js/input/tex/gensymb/GensymbConfiguration.js';
import '@mathjax/src/js/input/tex/configmacros/ConfigMacrosConfiguration.js';
import '@mathjax/src/js/input/tex/html/HtmlConfiguration.js';
import { MathJaxTermesFont } from '@mathjax/mathjax-termes-font/js/svg.js';

// Glyph ranges outside the basic set (arrows, accents, big delimiters...) are
// separate files; they ship with the app and are all loaded up front.
const dynamicFiles = import.meta.glob('/node_modules/@mathjax/mathjax-termes-font/mjs/svg/dynamic/*.js');
mathjax.asyncLoad = (name) => {
  const file = String(name).replace(/^.*\//, '').replace(/(\.js)?$/, '.js');
  const load = dynamicFiles[`/node_modules/@mathjax/mathjax-termes-font/mjs/svg/dynamic/${file}`];
  return load ? load() : Promise.reject(new Error(`No math font file ${name}`));
};

export const MATH_TEXT_FONT = "'Paper Serif', 'Paper Arabic', serif";

// What MathLive writes that plain LaTeX does not know.
const MACROS = {
  degree: '{^{\\circ}}',
  differentialD: '\\mathrm{d}',
  exponentialE: '\\mathrm{e}',
  imaginaryI: '\\mathrm{i}',
  imaginaryJ: '\\mathrm{j}',
  mleft: '\\left',
  mright: '\\right',
  lg: '\\operatorname{lg}',
  placeholder: ['', 2, ''],
};

let documents = null;
let loading = null;

function makeDocuments() {
  RegisterHTMLHandler(browserAdaptor());
  const tex = () => new TeX({
    packages: ['base', 'ams', 'newcommand', 'boldsymbol', 'cancel', 'color', 'textmacros', 'gensymb', 'configmacros', 'html'],
    macros: MACROS,
    // A mistake shows as the typed source (paper) or plain text (figures), never a red box.
    formatError: (jax, error) => { throw error; },
  });
  const svg = () => new SVG({
    fontData: MathJaxTermesFont,
    // Every glyph drawn in place: each formula stands alone (copy, print, PNG).
    fontCache: 'none',
    // \text{…} (words, units, Arabic) is set in the paper font (Termes / Amiri).
    mtextInheritFont: true,
    mtextFont: MATH_TEXT_FONT,
    merrorInheritFont: true,
    unknownFamily: MATH_TEXT_FONT,
    // A formula stays in one piece, as before (no automatic breaks inside inline math).
    linebreaks: { inline: false },
  });
  const paper = mathjax.document(document, { InputJax: tex(), OutputJax: svg() });
  const labels = mathjax.document(document, { InputJax: tex(), OutputJax: svg() });
  return { paper, labels };
}

export function loadMath() {
  if (!loading) {
    loading = (async () => {
      const docs = makeDocuments();
      await docs.paper.outputJax.font.loadDynamicFiles();
      await docs.labels.outputJax.font.loadDynamicFiles();
      documents = docs;
    })().catch((error) => { loading = null; throw error; });
  }
  return loading;
}

export function mathReady() {
  return Boolean(documents);
}

// The formula as HTML (an <mjx-container> holding an SVG), sized in ex so it
// follows the surrounding text size. Throws on a LaTeX mistake.
export function texToSvgHtml(source, display = false) {
  if (!documents) throw new Error('Math is not loaded yet');
  const node = documents.paper.convert(addKashida(source), { display, em: 16, ex: 7.2, containerWidth: 1200 });
  return node.outerHTML;
}

// The CSS the formulas need (alignment of display math and the SVG box).
export function mathCss() {
  if (!documents) return '';
  const sheet = documents.paper.outputJax.styleSheet(documents.paper);
  return (sheet?.textContent || '') + MATH_INK_CSS;
}

// MathJax outlines every glyph (and fraction bars, radicals, big brackets)
// with a hairline to darken them on screen. PDF viewers draw any outline at
// least one screen pixel wide, so on a phone every formula looked bold. Only
// fill those shapes; real strokes (\boxed, \cancel, table rules) keep theirs.
const MATH_INK_CSS = `
mjx-container[jax="SVG"] path[data-c], mjx-container[jax="SVG"] use[data-c],
mjx-container[jax="SVG"] rect:not([fill="none"]):not([data-frame]) { stroke: none; }
`;

// A figure label: the SVG contents and viewBox (1000 units = 1 em, baseline at y = 0).
export function texToSvgBox(source) {
  if (!documents) throw new Error('Math is not loaded yet');
  const container = documents.labels.convert(addKashida(source), { display: false, em: 18, ex: 8.1, containerWidth: 2000 });
  const svg = container.querySelector('svg');
  if (!svg) throw new Error('No output');
  return { viewBox: svg.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number), inner: svg.innerHTML };
}
