// Figure labels are LaTeX, drawn as SVG by the app's math engine (MathJax with
// the Times math font, as on the paper). It is loaded on first use; until then
// labels are drawn as plain text.
let engine = null;
let loading = null;
const cache = new Map();

export function loadFigureMath() {
  if (!loading) {
    loading = Promise.all([
      import('./math-engine.js').then(async (module) => { await module.loadMath(); return module; }),
      // Text in labels (numbers, units, Arabic) is measured, so its font must be ready.
      document.fonts?.load?.("18px 'Paper Serif'", 'x').catch(() => {}),
      document.fonts?.load?.("italic 18px 'Paper Serif'", 'x').catch(() => {}),
      document.fonts?.load?.("18px 'Paper Arabic'", 'ب').catch(() => {}),
    ]).then(([module]) => { engine = module; }).catch((error) => { loading = null; throw error; });
  }
  return loading;
}

const UNITS = 'cm|mm|km|m|kg|g|mL|ml|L|s|min|h';

// Turn what a teacher types into tidy LaTeX that looks like the tests: the
// math font is Times (letters italic, numbers upright), units and Arabic
// words are upright text, and fractions are big.
export function prepareLabel(source) {
  let tex = String(source || '')
    .replace(/\\placeholder(\[[^\]]*\])?\{[^{}]*\}/g, '')
    .replace(/\\degree\b/g, '^{\\circ}')
    .replace(/°/g, '^{\\circ}')
    // Fractions are always big, as in the tests.
    .replace(/\\frac(?![a-zA-Z])/g, '\\dfrac')
    .trim();
  // Leave anything with layout arguments (arrays, spacing, colours) exactly as written.
  if (/\\(begin|end|hspace|vspace|kern|mkern|rule|color|textcolor|raisebox)\b/.test(tex)) return tex;
  // Units after a number are upright ("5 cm"); Arabic words are text.
  // (MathLive may put a thin space \, between them.)
  tex = tex.replace(new RegExp(`(\\d)\\s*(?:\\\\[,;: ]\\s*)*(${UNITS})(?![A-Za-z])`, 'g'), '$1\\,\\text{$2}');
  return tex.split(/(\\(?:text|textrm|textit|textbf|mbox)\{[^{}]*\})/).map((part, index) => (index % 2
    ? part
    : part.replace(/[\u0600-\u06FF][\u0600-\u06FF\s]*/g, (arabic) => `\\text{${arabic.trim()}}`))).join('');
}

// { viewBox: [x, y, w, h], inner } for a label, or null (not loaded yet, or not valid LaTeX).
export function mathLabelBox(source) {
  if (!engine) return null;
  if (!cache.has(source)) {
    let box = null;
    try {
      const tex = prepareLabel(source);
      if (tex) box = engine.texToSvgBox(tex);
    } catch {
      box = null;
    }
    cache.set(source, box);
  }
  return cache.get(source);
}
