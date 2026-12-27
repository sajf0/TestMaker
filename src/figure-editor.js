import { icon } from './icons.js';
import { addKashida } from './arabic-text.js';
import { loadFigureMath, mathLabelBox } from './figure-math.js';
import { PART_GROUPS, PART_KINDS, PART_NAMES, partSvg, partPreviewSvg, partFlips, partLabelInside, blockCorners } from './physics-parts.js';
import termesRegularUrl from './assets/fonts/texgyretermes-regular.otf?url';
import termesItalicUrl from './assets/fonts/texgyretermes-italic.otf?url';
import arabicFontUrl from './assets/fonts/simplified-arabic.ttf?url';
// Figure editor: clean geometry figures and function graphs.
// Figures are saved as shapes (small JSON) and turned into a PNG only when
// they are inserted into a test or exported.

const STORAGE_KEY = 'testmaker-figures-v1';
const EXPORT_PX_PER_UNIT = 40; // one grid unit in the exported picture (before the 3x sharpness factor)
const EXPORT_SCALE = 3;
// Fixed places for a point's label, as screen directions (y down).
const LABEL_DIRECTIONS = {
  n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0], nw: [-1, -1],
};
const MM_PER_UNIT = 8; // one grid unit on the paper
// The test paper's text is 12pt by default. In a saved figure, labels are drawn at exactly
// that size: 14pt in mm, over the mm one picture pixel takes on the paper.
// The test's font size (10-16pt) decides the label size; 12pt unless told otherwise.
const PAPER_TEXT_PT = 12;
const labelScaleFor = (textPt = PAPER_TEXT_PT) => ((textPt * 25.4 / 72) / (MM_PER_UNIT / EXPORT_PX_PER_UNIT)) / 18;
// The paper font (Termes for Latin, Simplified Arabic for Arabic), shipped with the app.
const FONT = "'Paper Serif', 'Paper Arabic', serif";
const AUTO_LABELS_KEY = 'testmaker-figure-auto-labels';

// Whether new points get the next letter (A, B, C…). Off unless the teacher turns it on.
export function autoLabelsEnabled() {
  try { return localStorage.getItem(AUTO_LABELS_KEY) === '1'; } catch { return false; }
}
function setAutoLabels(on) {
  try { localStorage.setItem(AUTO_LABELS_KEY, on ? '1' : '0'); } catch { /* storage full: keep the default */ }
}

// A picture made from an SVG cannot use the app's fonts, so the PNG export
// carries the font files inside the SVG.
let embeddedFontCss = null;
function readAsDataUrl(url, type) {
  return fetch(url)
    .then((response) => { if (!response.ok) throw new Error(`Font ${response.status}`); return response.blob(); })
    .then((blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob([blob], { type }));
    }));
}
function figureFontCss() {
  if (!embeddedFontCss) {
    embeddedFontCss = Promise.all([readAsDataUrl(termesRegularUrl, 'font/otf'), readAsDataUrl(termesItalicUrl, 'font/otf'), readAsDataUrl(arabicFontUrl, 'font/ttf')])
      .then(([regular, italic, arabic]) => `@font-face{font-family:'Paper Serif';src:url(${regular}) format('opentype');font-weight:400;font-style:normal}`
        + `@font-face{font-family:'Paper Serif';src:url(${italic}) format('opentype');font-weight:400;font-style:italic}`
        + `@font-face{font-family:'Paper Arabic';src:url(${arabic}) format('truetype');font-weight:400;unicode-range:U+0600-06FF, U+0750-077F, U+0870-08FF, U+200C-200D, U+FB50-FDFF, U+FE70-FEFF}`)
      .catch((error) => { embeddedFontCss = null; throw error; });
  }
  return embeddedFontCss;
}
const INK = '#111';
const STROKE = 2;
const SNAP_PX = 18;

const STRINGS = {
  ar: {
    untitled: 'رسم بلا اسم', back: 'رجوع', namePlaceholder: 'اسم الرسم', undo: 'تراجع', redo: 'إعادة', fit: 'ملاءمة العرض', settings: 'إعدادات الرسم', exportPng: 'حفظ كصورة PNG',
    move: 'تحديد', point: 'نقطة', segment: 'قطعة', polygon: 'مضلع', circle: 'دائرة', angle: 'زاوية', text: 'نص', function: 'دالة',
    moveHint: 'اسحب النقاط لتحريكها، أو اضغط على شكل لتعديله. اسحب بإصبعين للتكبير.',
    pointHint: 'اضغط لوضع نقطة.',
    segmentHint1: 'اضغط على نقطة البداية.', segmentHint2: 'اضغط على نقطة النهاية.',
    polygonHint1: 'اضغط على رؤوس المضلع بالترتيب.', polygonHint2: 'أكمل الرؤوس، ثم اضغط على الرأس الأول لإغلاق المضلع.',
    circleHint1: 'اضغط على مركز الدائرة.', circleHint2: 'اضغط على نقطة على الدائرة.',
    angleHint1: 'اضغط على نقطة على الضلع الأول.', angleHint2: 'اضغط على رأس الزاوية.', angleHint3: 'اضغط على نقطة على الضلع الثاني.',
    textHint: 'اضغط حيث تريد وضع النص.',
    label: 'التسمية', labelPlace: 'موضع التسمية', placeAuto: 'تلقائي', placeAbove: 'أعلى', placeBelow: 'أسفل', placeInside: 'داخل', placeOutside: 'خارج', dirN: 'فوق', dirNE: 'فوق يمين', dirE: 'يمين', dirSE: 'تحت يمين', dirS: 'تحت', dirSW: 'تحت يسار', dirW: 'يسار', dirNW: 'فوق يسار', showDot: 'إظهار النقطة', kind: 'النوع', kindSegment: 'قطعة مستقيمة', kindLine: 'مستقيم', kindRay: 'شعاع', kindVector: 'متجه (سهم)',
    dashed: 'متقطع', ticks: 'علامات التساوي', fill: 'التظليل', fillNone: 'بدون', fillLight: 'خفيف', fillDark: 'غامق', arcs: 'الأقواس', textValue: 'النص', delete: 'حذف',
    settingsTitle: 'إعدادات الرسم', autoLabels: 'تسمية النقاط الجديدة تلقائياً (A، B، C…)', snap: 'الالتصاق (الشبكة، النقاط، المنتصفات، التقاطعات، الخطوط والدوائر)', midpointOf: 'منتصف', onSegment: 'على الخط', onCircle: 'على الدائرة', intersection: 'نقطة تقاطع', blockCentre: 'مركز الجسم', detach: 'فك الارتباط', gridStep: 'خطوة الشبكة', showGrid: 'إظهار الشبكة في الصورة', axes: 'محورا الإحداثيات',
    xFrom: 'x من', yFrom: 'y من', to: 'إلى', tickStep: 'المسافة بين الأرقام', apply: 'تطبيق', cancel: 'إلغاء', add: 'إضافة',
    functionTitle: 'رسم دالة', functionHint: 'مثال: x^2 - 4x + 3 أو sin(x) أو 2/x أو |x|', functionError: 'لم أفهم الدالة. تحقق من كتابتها.',
    dashPart: 'تقطيع جزء', clearDashes: 'إزالة التقطيع', dashHint1: 'اضغط على بداية الجزء المتقطع على الخط المحدد.', dashHint2: 'اضغط على نهاية الجزء المتقطع.',
    multiSelect: 'تحديد عدة أشكال', multiHint: 'اضغط على الأشكال لتحديدها، أو اسحب مستطيلاً حولها.', selectedCount: 'المحدد: {n}', selectAll: 'تحديد الكل', done: 'تم',
    wire: 'سلك', force: 'قوة', part: 'عناصر', partsTitle: 'العناصر', groupCircuit: 'الدوائر الكهربائية', groupMechanics: 'الميكانيك', flip: 'قلب الاتجاه', flipSide: 'إلى الجهة الأخرى',
    wireHint1: 'اضغط على بداية السلك.', wireHint2: 'اضغط على نهاية السلك.', forceHint1: 'اضغط على نقطة تأثير القوة (مركز الجسم معلّم بـ +).', forceHint2: 'اضغط على رأس السهم.',
    partHint1: 'اختر عنصراً من الأسفل، ثم اضغط على طرفه الأول.', partHint2: 'اضغط على طرفه الثاني (يحدد الطول والاتجاه).',
    textPromptTitle: 'إضافة نص', textPromptHint: 'للأسفل والأعلى: x_1 و x^2. حروف يونانية: \\alpha \\theta \\pi. الدرجة: 60^\\circ',
  },
  en: {
    untitled: 'Untitled figure', back: 'Back', namePlaceholder: 'Figure name', undo: 'Undo', redo: 'Redo', fit: 'Fit to screen', settings: 'Figure settings', exportPng: 'Save as PNG',
    move: 'Select', point: 'Point', segment: 'Segment', polygon: 'Polygon', circle: 'Circle', angle: 'Angle', text: 'Text', function: 'Graph',
    moveHint: 'Drag points to move them, or tap a shape to edit it. Use two fingers to zoom.',
    pointHint: 'Tap to place a point.',
    segmentHint1: 'Tap the start point.', segmentHint2: 'Tap the end point.',
    polygonHint1: 'Tap the corners in order.', polygonHint2: 'Add more corners, then tap the first one to close the shape.',
    circleHint1: 'Tap the centre.', circleHint2: 'Tap a point on the circle.',
    angleHint1: 'Tap a point on the first arm.', angleHint2: 'Tap the vertex.', angleHint3: 'Tap a point on the second arm.',
    textHint: 'Tap where the text should go.',
    label: 'Label', labelPlace: 'Label position', placeAuto: 'Auto', placeAbove: 'Above', placeBelow: 'Below', placeInside: 'Inside', placeOutside: 'Outside', dirN: 'Above', dirNE: 'Above right', dirE: 'Right', dirSE: 'Below right', dirS: 'Below', dirSW: 'Below left', dirW: 'Left', dirNW: 'Above left', showDot: 'Show dot', kind: 'Type', kindSegment: 'Segment', kindLine: 'Line', kindRay: 'Ray', kindVector: 'Vector (arrow)',
    dashed: 'Dashed', ticks: 'Equal marks', fill: 'Shading', fillNone: 'None', fillLight: 'Light', fillDark: 'Dark', arcs: 'Arcs', textValue: 'Text', delete: 'Delete',
    settingsTitle: 'Figure settings', autoLabels: 'Name new points automatically (A, B, C…)', snap: 'Snapping (grid, points, midpoints, crossings, lines and circles)', midpointOf: 'Midpoint of', onSegment: 'On the line', onCircle: 'On the circle', intersection: 'Crossing point', blockCentre: 'Centre of the block', detach: 'Detach', gridStep: 'Grid step', showGrid: 'Show the grid in the picture', axes: 'Coordinate axes',
    xFrom: 'x from', yFrom: 'y from', to: 'to', tickStep: 'Numbers every', apply: 'Apply', cancel: 'Cancel', add: 'Add',
    functionTitle: 'Graph a function', functionHint: 'For example: x^2 - 4x + 3, sin(x), 2/x or |x|', functionError: 'That function could not be read. Check how it is written.',
    dashPart: 'Dash a part', clearDashes: 'Remove dashes', dashHint1: 'Tap where the dashed part starts on the selected line.', dashHint2: 'Tap where the dashed part ends.',
    multiSelect: 'Select several', multiHint: 'Tap shapes to select them, or drag a box around them.', selectedCount: '{n} selected', selectAll: 'Select all', done: 'Done',
    wire: 'Wire', force: 'Force', part: 'Part', partsTitle: 'Parts', groupCircuit: 'Circuits', groupMechanics: 'Mechanics', flip: 'Reverse', flipSide: 'Other side',
    wireHint1: 'Tap where the wire starts.', wireHint2: 'Tap where the wire ends.', forceHint1: 'Tap where the force acts (a block\'s centre is marked +).', forceHint2: 'Tap the arrow tip.',
    partHint1: 'Pick a part below, then tap its first end.', partHint2: 'Tap its second end (sets the length and direction).',
    textPromptTitle: 'Add text', textPromptHint: 'Down and up: x_1 and x^2. Greek letters: \\alpha \\theta \\pi. Degrees: 60^\\circ',
  },
};

const TOOL_ICONS = { move: 'select', point: 'point', segment: 'segment', polygon: 'polygon', circle: 'circle', angle: 'angle', text: 'text', function: 'graph', wire: 'wire', force: 'force', part: 'part' };
const TOOLS = {
  math: ['move', 'point', 'segment', 'polygon', 'circle', 'angle', 'text', 'function'],
  physics: ['move', 'point', 'wire', 'force', 'part', 'angle', 'text', 'function'],
};

function makeId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

const num = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const round = (value) => Math.round(value * 100) / 100;

// ---------- Storage ----------

export function normalizeFigure(figure = {}) {
  const axes = figure.axes || {};
  const xmin = num(axes.xmin, -5);
  const xmax = num(axes.xmax, 5);
  const ymin = num(axes.ymin, -5);
  const ymax = num(axes.ymax, 5);
  return {
    id: typeof figure.id === 'string' && figure.id ? figure.id : makeId(),
    name: typeof figure.name === 'string' ? figure.name : '',
    kind: figure.kind === 'physics' ? 'physics' : 'math',
    updatedAt: figure.updatedAt || new Date().toISOString(),
    snap: figure.snap !== false,
    grid: { show: Boolean(figure.grid?.show), step: num(figure.grid?.step, 1) === 0.5 ? 0.5 : 1 },
    axes: {
      show: Boolean(axes.show),
      xmin: Math.min(xmin, xmax - 1), xmax: Math.max(xmax, xmin + 1),
      ymin: Math.min(ymin, ymax - 1), ymax: Math.max(ymax, ymin + 1),
      step: Math.max(0.1, num(axes.step, 1)),
    },
    objects: Array.isArray(figure.objects) ? figure.objects.filter((item) => item && item.id && item.type) : [],
  };
}

export function loadFigures() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(list) ? list.filter((item) => item && item.id).map(normalizeFigure) : [];
  } catch {
    return [];
  }
}

export function saveFigures(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function createFigure(kind = 'math') {
  return normalizeFigure({ id: makeId(), name: '', kind });
}

export function figureName(figure, language = 'ar') {
  return figure.name?.trim() || STRINGS[language === 'en' ? 'en' : 'ar'].untitled;
}

// ---------- Function formulas ----------

const FUNCTIONS = {
  asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan,
  abs: Math.abs, exp: Math.exp, log: Math.log10, ln: Math.log,
};
const NAMES = ['asin', 'acos', 'atan', 'sqrt', 'sin', 'cos', 'tan', 'abs', 'exp', 'log', 'ln', 'pi', 'x', 'e'];

// A small, safe reader for y = f(x): numbers, x, + - * / ^, brackets, |x|,
// sin cos tan sqrt abs ln log exp, pi and e, and "2x" style products.
export function compileExpression(source) {
  const text = String(source || '').toLowerCase()
    .replace(/^\s*y\s*=\s*/, '').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt')
    .replace(/\s+/g, '');
  if (!text) throw new Error('empty');
  const tokens = [];
  for (let index = 0; index < text.length;) {
    const char = text[index];
    if (/[0-9.]/.test(char)) {
      const match = /^(\d+\.?\d*|\.\d+)/.exec(text.slice(index));
      if (!match) throw new Error('number');
      tokens.push({ t: 'num', v: Number.parseFloat(match[0]) });
      index += match[0].length;
    } else if (/[a-z]/.test(char)) {
      const name = NAMES.find((item) => text.startsWith(item, index));
      if (!name) throw new Error('name');
      tokens.push({ t: FUNCTIONS[name] ? 'fn' : 'id', v: name });
      index += name.length;
    } else if ('+-*/^()|'.includes(char)) {
      tokens.push({ t: char });
      index += 1;
    } else throw new Error('char');
  }
  let position = 0;
  const peek = () => tokens[position];
  const take = (type) => (tokens[position]?.t === type ? (position += 1, true) : false);
  const startsFactor = (token) => token && ['num', 'id', 'fn', '('].includes(token.t);
  const multiply = (a, b) => (x) => a(x) * b(x);
  const expr = () => {
    let left = term();
    for (;;) {
      if (take('+')) { const a = left; const b = term(); left = (x) => a(x) + b(x); }
      else if (take('-')) { const a = left; const b = term(); left = (x) => a(x) - b(x); }
      else return left;
    }
  };
  const term = () => {
    let left = unary();
    for (;;) {
      if (take('*')) left = multiply(left, unary());
      else if (take('/')) { const a = left; const b = unary(); left = (x) => a(x) / b(x); }
      else if (startsFactor(peek())) left = multiply(left, power());
      else return left;
    }
  };
  const unary = () => {
    if (take('-')) { const a = unary(); return (x) => -a(x); }
    if (take('+')) return unary();
    return power();
  };
  const power = () => {
    const base = atom();
    if (take('^')) { const exponent = unary(); return (x) => Math.pow(base(x), exponent(x)); }
    return base;
  };
  const atom = () => {
    const token = tokens[position++];
    if (!token) throw new Error('end');
    if (token.t === 'num') { const value = token.v; return () => value; }
    if (token.t === 'id') {
      if (token.v === 'x') return (x) => x;
      if (token.v === 'pi') return () => Math.PI;
      if (token.v === 'e') return () => Math.E;
    }
    if (token.t === 'fn') {
      const fn = FUNCTIONS[token.v];
      if (peek()?.t === '(') { const arg = atom(); return (x) => fn(arg(x)); }
      let arg = power();
      while (startsFactor(peek()) && peek().t !== 'fn') arg = multiply(arg, power());
      return (x) => fn(arg(x));
    }
    if (token.t === '(') { const inner = expr(); if (!take(')')) throw new Error(')'); return inner; }
    if (token.t === '|') { const inner = expr(); if (!take('|')) throw new Error('|'); return (x) => Math.abs(inner(x)); }
    throw new Error('token');
  };
  const result = expr();
  if (position !== tokens.length) throw new Error('rest');
  result(1);
  return result;
}

// ---------- Labels: x_1, x^2, \alpha, 60^\circ ----------

const SYMBOLS = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', phi: 'φ', omega: 'ω',
  Delta: 'Δ', Omega: 'Ω', circ: '°', degree: '°', times: '×', cdot: '·', pm: '±', sqrt: '√', infty: '∞', le: '≤', ge: '≥', ne: '≠',
  parallel: '∥', perp: '⊥', angle: '∠', triangle: '△',
};

function labelMarkup(text) {
  const source = String(text || '');
  const plain = (value) => escapeXml(value.replace(/\\([a-zA-Z]+)/g, (match, name) => SYMBOLS[name] ?? match));
  let out = '';
  let buffer = '';
  let index = 0;
  const readGroup = () => {
    if (source[index] === '{') {
      let depth = 1;
      let end = index + 1;
      while (end < source.length && depth) {
        if (source[end] === '{') depth += 1;
        else if (source[end] === '}') depth -= 1;
        end += 1;
      }
      const group = source.slice(index + 1, end - 1);
      index = end;
      return group;
    }
    const command = /^\\[a-zA-Z]+/.exec(source.slice(index));
    if (command) { index += command[0].length; return command[0]; }
    return source[index++] || '';
  };
  while (index < source.length) {
    const char = source[index];
    if (char === '_' || char === '^') {
      out += plain(buffer);
      buffer = '';
      index += 1;
      out += `<tspan baseline-shift="${char === '_' ? 'sub' : 'super'}" font-size="70%">${plain(readGroup())}</tspan>`;
    } else {
      buffer += char;
      index += 1;
    }
  }
  return out + plain(buffer);
}

const labelLength = (text) => String(text || '').replace(/\\[a-zA-Z]+/g, 'x').replace(/[_^{}]/g, '').length;

// ---------- Geometry helpers ----------

function objectMap(figure) {
  return new Map(figure.objects.map((item) => [item.id, item]));
}

function pointOf(map, id) {
  const item = map.get(id);
  return item && item.type === 'point' ? item : null;
}

// Clip the line p + t*d (t in [tMin, tMax]) to a rectangle; returns [t0, t1] or null.
function clipToRect(p, d, rect, tMin, tMax) {
  let t0 = tMin;
  let t1 = tMax;
  const edges = [[-d.x, p.x - rect.x0], [d.x, rect.x1 - p.x], [-d.y, p.y - rect.y0], [d.y, rect.y1 - p.y]];
  for (const [q, r] of edges) {
    if (Math.abs(q) < 1e-12) { if (r < 0) return null; continue; }
    const t = r / q;
    if (q < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
    else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [t0, t1];
}

function segmentEnds(segment, map, rect) {
  const a = pointOf(map, segment.a);
  const b = pointOf(map, segment.b);
  if (!a || !b) return null;
  if (segment.kind !== 'line' && segment.kind !== 'ray') return [a, b];
  const d = { x: b.x - a.x, y: b.y - a.y };
  if (Math.hypot(d.x, d.y) < 1e-9) return [a, b];
  const clipped = clipToRect(a, d, rect, segment.kind === 'ray' ? 0 : -Infinity, Infinity);
  if (!clipped) return [a, b];
  return [{ x: a.x + d.x * clipped[0], y: a.y + d.y * clipped[0] }, { x: a.x + d.x * clipped[1], y: a.y + d.y * clipped[1] }];
}

function circleRadius(circle, map) {
  const center = pointOf(map, circle.center);
  const through = pointOf(map, circle.through);
  return center && through ? Math.hypot(through.x - center.x, through.y - center.y) : 0;
}

function sampleFunction(fn, x0, x1, count = 480) {
  const points = [];
  for (let index = 0; index <= count; index += 1) {
    const x = x0 + ((x1 - x0) * index) / count;
    let y;
    try { y = fn.compiled(x); } catch { y = NaN; }
    points.push({ x, y });
  }
  return points;
}

const compiledCache = new Map();
function compiledFunction(expr) {
  if (!compiledCache.has(expr)) {
    let compiled = null;
    try { compiled = compileExpression(expr); } catch { compiled = null; }
    compiledCache.set(expr, compiled);
  }
  return compiledCache.get(expr);
}

// Bounds of everything drawn (in grid units), used to crop the exported picture.
function contentBounds(figure, { margin = 0.9 } = {}) {
  const map = objectMap(figure);
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  const add = (x, y) => { if (!Number.isFinite(x) || !Number.isFinite(y)) return; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  const unit = EXPORT_PX_PER_UNIT;
  for (const item of figure.objects) {
    if (item.type === 'point') add(item.x, item.y);
    else if (item.type === 'circle') {
      const center = pointOf(map, item.center);
      const r = circleRadius(item, map);
      if (center) { add(center.x - r, center.y - r); add(center.x + r, center.y + r); }
    } else if (item.type === 'part') {
      const a = pointOf(map, item.a); const b = pointOf(map, item.b);
      if (!a || !b) continue;
      if (item.part === 'block') {
        // Corners worked out with y up, so the side is flipped.
        for (const [x, y] of blockCorners([a.x, -a.y], [b.x, -b.y], item.flip)) add(x, -y);
      } else {
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = (-(b.y - a.y) / length) * 0.5; const ny = ((b.x - a.x) / length) * 0.5;
        for (const p of [a, b]) { add(p.x + nx, p.y + ny); add(p.x - nx, p.y - ny); }
      }
    } else if (item.type === 'text') {
      const halfWidth = (labelLength(item.text) * 9.5) / 2 / unit;
      add(item.x - halfWidth, item.y - 0.3);
      add(item.x + halfWidth, item.y + 0.3);
    }
  }
  if (figure.axes.show) { add(figure.axes.xmin, figure.axes.ymin); add(figure.axes.xmax, figure.axes.ymax); }
  if (!Number.isFinite(x0)) { x0 = -1; x1 = 1; y0 = -1; y1 = 1; }
  if (figure.objects.some((item) => item.type === 'function') && !figure.axes.show) {
    x0 = Math.min(x0, -5); x1 = Math.max(x1, 5); y0 = Math.min(y0, -5); y1 = Math.max(y1, 5);
  }
  return { x0: x0 - margin, x1: x1 + margin, y0: y0 - margin, y1: y1 + margin };
}

// ---------- Points tied to shapes ----------
// A point can sit on a segment or circle, be a midpoint, or be where two
// shapes cross. Its "on" field says so, and it follows when the shapes move.

const PARAM_RANGE = { segment: [0, 1], vector: [0, 1], ray: [0, Infinity], line: [-Infinity, Infinity] };

function linearOf(segment, map) {
  const a = pointOf(map, segment.a);
  const b = pointOf(map, segment.b);
  if (!a || !b) return null;
  const d = { x: b.x - a.x, y: b.y - a.y };
  if (Math.hypot(d.x, d.y) < 1e-9) return null;
  const [tMin, tMax] = PARAM_RANGE[segment.kind] || PARAM_RANGE.segment;
  return { p: a, d, tMin, tMax };
}

// Dashed parts of a line: [from, to] pairs along it (0 = its first point,
// 1 = its second), so they follow the line when its points move.
function dashRanges(segment) {
  if (!Array.isArray(segment.dashes)) return [];
  return segment.dashes
    .filter((range) => Array.isArray(range) && Number.isFinite(range[0]) && Number.isFinite(range[1]))
    .map(([a, b]) => [Math.min(a, b), Math.max(a, b)]);
}
function mergeRanges(ranges) {
  const sorted = ranges.map(([a, b]) => [Math.min(a, b), Math.max(a, b)]).sort((x, y) => x[0] - y[0]);
  const merged = [];
  for (const range of sorted) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1] + 1e-9) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  return merged.map(([a, b]) => [Math.round(a * 1e4) / 1e4, Math.round(b * 1e4) / 1e4]);
}
// The drawn stretch [t0, t1] of a line, cut into solid and dashed pieces.
function linePieces(t0, t1, ranges) {
  const pieces = [];
  let at = t0;
  for (const [a, b] of ranges) {
    const from = Math.max(a, t0);
    const to = Math.min(b, t1);
    if (to <= from) continue;
    if (from > at) pieces.push([at, from, false]);
    pieces.push([from, to, true]);
    at = to;
  }
  if (at < t1) pieces.push([at, t1, false]);
  return pieces;
}

function circleOf(circle, map) {
  const center = pointOf(map, circle.center);
  const r = circleRadius(circle, map);
  return center && r > 1e-9 ? { c: center, r } : null;
}

function intersections(first, second, map) {
  const shape = (item) => (item?.type === 'segment' ? { line: linearOf(item, map) } : item?.type === 'circle' ? { circle: circleOf(item, map) } : {});
  const A = shape(first);
  const B = shape(second);
  const eps = 1e-9;
  const inRange = (line, t) => t >= line.tMin - eps && t <= line.tMax + eps;
  if (A.line && B.line) {
    const { p: p1, d: d1 } = A.line;
    const { p: p2, d: d2 } = B.line;
    const cross = d1.x * d2.y - d1.y * d2.x;
    if (Math.abs(cross) < 1e-12) return [];
    const wx = p2.x - p1.x; const wy = p2.y - p1.y;
    const t = (wx * d2.y - wy * d2.x) / cross;
    const u = (wx * d1.y - wy * d1.x) / cross;
    return inRange(A.line, t) && inRange(B.line, u) ? [{ x: p1.x + d1.x * t, y: p1.y + d1.y * t }] : [];
  }
  if ((A.line && B.circle) || (A.circle && B.line)) {
    const line = A.line || B.line;
    const { c, r } = A.circle || B.circle;
    const fx = line.p.x - c.x; const fy = line.p.y - c.y;
    const a = line.d.x ** 2 + line.d.y ** 2;
    const b = 2 * (fx * line.d.x + fy * line.d.y);
    const k = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * a * k;
    if (disc < -1e-9) return [];
    const root = Math.sqrt(Math.max(0, disc));
    const ts = disc < 1e-9 ? [-b / (2 * a)] : [(-b - root) / (2 * a), (-b + root) / (2 * a)];
    return ts.filter((t) => inRange(line, t)).map((t) => ({ x: line.p.x + line.d.x * t, y: line.p.y + line.d.y * t }));
  }
  if (A.circle && B.circle) {
    const { c: c1, r: r1 } = A.circle;
    const { c: c2, r: r2 } = B.circle;
    const dx = c2.x - c1.x; const dy = c2.y - c1.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-9 || dist > r1 + r2 + 1e-9 || dist < Math.abs(r1 - r2) - 1e-9) return [];
    const along = (r1 * r1 - r2 * r2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, r1 * r1 - along * along));
    const mx = c1.x + (dx * along) / dist; const my = c1.y + (dy * along) / dist;
    if (h < 1e-9) return [{ x: mx, y: my }];
    return [{ x: mx - (dy * h) / dist, y: my + (dx * h) / dist }, { x: mx + (dy * h) / dist, y: my - (dx * h) / dist }];
  }
  return [];
}

// Where a point tied to shapes should be now (null = leave it where it is).
// The middle of a block (in grid units), where forces on it start.
function blockCentre(part, map) {
  if (part?.type !== 'part' || part.part !== 'block') return null;
  const a = pointOf(map, part.a); const b = pointOf(map, part.b);
  if (!a || !b) return null;
  // blockCorners works with y down, so y is flipped on the way in and out.
  const corners = blockCorners([a.x, -a.y], [b.x, -b.y], part.flip);
  return { x: corners.reduce((sum, c) => sum + c[0], 0) / 4, y: -corners.reduce((sum, c) => sum + c[1], 0) / 4 };
}

function tiedPosition(point, map) {
  const on = point.on;
  if (on.kind === 'centre') return blockCentre(map.get(on.part), map);
  if (on.kind === 'mid') {
    const a = pointOf(map, on.a); const b = pointOf(map, on.b);
    return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
  }
  if (on.kind === 'segment') {
    const segment = map.get(on.segment);
    const line = segment && linearOf(segment, map);
    if (!line) return null;
    const t = Math.min(line.tMax, Math.max(line.tMin, on.t));
    return { x: line.p.x + line.d.x * t, y: line.p.y + line.d.y * t };
  }
  if (on.kind === 'circle') {
    const circle = map.get(on.circle);
    const shape = circle && circleOf(circle, map);
    return shape ? { x: shape.c.x + shape.r * Math.cos(on.angle), y: shape.c.y + shape.r * Math.sin(on.angle) } : null;
  }
  if (on.kind === 'cross') {
    const options = intersections(map.get(on.first), map.get(on.second), map);
    if (!options.length) return null;
    return options.reduce((best, option) => (Math.hypot(option.x - point.x, option.y - point.y) < Math.hypot(best.x - point.x, best.y - point.y) ? option : best));
  }
  return null;
}

export function resolveTiedPoints(figure) {
  const map = objectMap(figure);
  for (let pass = 0; pass < 4; pass += 1) {
    for (const point of figure.objects) {
      if (point.type !== 'point' || !point.on) continue;
      const position = tiedPosition(point, map);
      if (position) { point.x = position.x; point.y = position.y; }
    }
  }
}

// Everything an object's position depends on.
function referencesOf(item) {
  const on = item.on || {};
  return [item.a, item.b, item.o, item.center, item.through, ...(item.points || []), on.a, on.b, on.segment, on.circle, on.first, on.second, on.part].filter(Boolean);
}

// ---------- Drawing ----------

const FILLS = { none: 'none', light: 'rgba(0,0,0,0.08)', dark: 'rgba(0,0,0,0.2)' };

// M: { toPx(x, y) -> [px, py], s: px per unit, rect: visible/exported area in units }
function drawFigure(figure, M, options = {}) {
  const { editor = false, selectedId = null, selectedIds = [], marquee = null, showCentres = false, pending = [], clipId = 'fc', labelRects = null, textScale = 1, dashNodes = [] } = options;
  // Label size in px: as given on screen; on paper every label is the paper's text size.
  const fit = (size) => (textScale === 1 ? size : 18 * textScale);
  const T = (value) => value * textScale; // gaps around text grow with it
  const map = objectMap(figure);
  const parts = [];
  const P = (point) => M.toPx(point.x, point.y);
  // A math label (LaTeX drawn by MathJax), placed like text: anchor = which side
  // of the box sits at x, baseline = which part of the box sits at y.
  // The label's size (in px), for pushing wide labels clear of their line.
  const labelSize = (source, size = 18) => {
    const box = mathLabelBox(source);
    if (!box) return [labelLength(source) * size * 0.5, size];
    return [box.viewBox[2] * size / 1000, box.viewBox[3] * size / 1000];
  };
  // A label centred on the point `gap` px beyond (x, y) in direction (ux, uy),
  // far enough that the whole label clears the line, however wide it is.
  const pushedSpot = (x, y, ux, uy, gap, source, size = 18) => {
    const [w, h] = labelSize(source, fit(size));
    const reach = T(gap) + Math.abs(ux) * w / 2 + Math.abs(uy) * h / 2;
    return [x + ux * reach, y + uy * reach];
  };
  const mathText = (x, y, source, { size = 18, anchor = 'middle', baseline = 'central' } = {}) => {
    const px = fit(size);
    const box = mathLabelBox(source);
    if (!box) return text(x, y, labelMarkup(source), { size: px / textScale, anchor, baseline });
    const [vx, vy, vw, vh] = box.viewBox;
    const k = px / 1000;
    const w = vw * k;
    const h = vh * k;
    const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
    const top = baseline === 'hanging' || baseline === 'top' ? y : baseline === 'bottom' ? y - h : baseline === 'alphabetic' ? y - h * 0.85 : y - h / 2;
    labelRects?.push({ left, top, right: left + w, bottom: top + h });
    return `<svg x="${round(left)}" y="${round(top)}" width="${round(w)}" height="${round(h)}" viewBox="${vx} ${vy} ${vw} ${vh}" overflow="visible" color="${INK}">${box.inner}</svg>`;
  };
  // Labels moved by hand in older versions keep their offset (in label pixels).
  const labelSpots = new Map();
  const shift = (item, x, y) => {
    const spot = [x + T(num(item.labelOffset?.x, 0)), y + T(num(item.labelOffset?.y, 0))];
    labelSpots.set(item.id, spot);
    return spot;
  };
  const line = (a, b, extra = '') => `<line x1="${round(a[0])}" y1="${round(a[1])}" x2="${round(b[0])}" y2="${round(b[1])}"${extra}/>`;
  // Each attribute once: the saved picture is strict SVG, where a repeated one is an error.
  const stroke = (dashed, width = STROKE, color = INK, fill = 'none') => ` stroke="${color}" stroke-width="${width}" stroke-linecap="round"${dashed ? ' stroke-dasharray="7 5"' : ''} fill="${fill}"`;
  // Labels run left to right ("6 cm", "−1"), except Arabic ones, which run right to left.
  const text = (x, y, content, { size: baseSize = 18, anchor = 'middle', baseline: baselineIn = 'central', italic = false, color = INK } = {}) => {
    let baseline = baselineIn;
    const size = baseSize * textScale;
    if (baseline === 'top') baseline = 'hanging';
    if (baseline === 'bottom') baseline = 'text-after-edge';
    const rtl = /[\u0590-\u08ff]/.test(content);
    const side = rtl && anchor !== 'middle' ? (anchor === 'start' ? 'end' : 'start') : anchor;
    if (labelRects) {
      // Rough size of plain text, enough to keep it inside the picture.
      const w = labelLength(content.replace(/<[^>]*>/g, '')) * size * 0.55;
      const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
      const top = baseline === 'hanging' ? y : baseline === 'alphabetic' ? y - size : y - size / 2;
      labelRects.push({ left, top, right: left + w, bottom: top + size * 1.1 });
    }
    return `<text x="${round(x)}" y="${round(y)}" direction="${rtl ? 'rtl' : 'ltr'}" font-family="${escapeXml(FONT)}" font-size="${size}"${italic ? ' font-style="italic"' : ''} text-anchor="${side}" dominant-baseline="${baseline}" fill="${color}">${addKashida(content)}</text>`;
  };
  const arrowHead = (tip, from, size = 11) => {
    const dx = tip[0] - from[0]; const dy = tip[1] - from[1];
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length; const uy = dy / length;
    const back = [tip[0] - ux * size, tip[1] - uy * size];
    const left = [back[0] - uy * size * 0.42, back[1] + ux * size * 0.42];
    const right = [back[0] + uy * size * 0.42, back[1] - ux * size * 0.42];
    return `<path d="M${round(tip[0])} ${round(tip[1])}L${round(left[0])} ${round(left[1])}L${round(right[0])} ${round(right[1])}Z" fill="${INK}"/>`;
  };

  // Grid: always visible in the editor (it is what points snap to); in the picture only when asked for.
  if (editor || figure.grid.show) {
    let step = figure.grid.step;
    while (step * M.s < 12) step *= 2;
    const color = editor ? '#e3e8e4' : '#c9c9c9';
    const width = editor ? 1 : 0.7;
    const x0 = editor ? M.rect.x0 : (figure.axes.show ? figure.axes.xmin : Math.ceil(M.rect.x0 + 0.5));
    const x1 = editor ? M.rect.x1 : (figure.axes.show ? figure.axes.xmax : Math.floor(M.rect.x1 - 0.5));
    const y0 = editor ? M.rect.y0 : (figure.axes.show ? figure.axes.ymin : Math.ceil(M.rect.y0 + 0.5));
    const y1 = editor ? M.rect.y1 : (figure.axes.show ? figure.axes.ymax : Math.floor(M.rect.y1 - 0.5));
    for (let x = Math.ceil(x0 / step) * step; x <= x1 + 1e-9; x += step) parts.push(line(M.toPx(x, y0), M.toPx(x, y1), ` stroke="${color}" stroke-width="${width}"`));
    for (let y = Math.ceil(y0 / step) * step; y <= y1 + 1e-9; y += step) parts.push(line(M.toPx(x0, y), M.toPx(x1, y), ` stroke="${color}" stroke-width="${width}"`));
  }

  // Shaded polygons first, under everything else.
  for (const item of figure.objects) {
    if (item.type !== 'polygon' || (item.fill || 'none') === 'none') continue;
    const corners = item.points.map((id) => pointOf(map, id)).filter(Boolean).map(P);
    if (corners.length >= 3) parts.push(`<path d="M${corners.map((c) => `${round(c[0])} ${round(c[1])}`).join('L')}Z" fill="${FILLS[item.fill]}" stroke="none"/>`);
  }

  // Axes with numbered ticks.
  if (figure.axes.show) {
    const { xmin, xmax, ymin, ymax, step } = figure.axes;
    const axisY = Math.min(Math.max(0, ymin), ymax);
    const axisX = Math.min(Math.max(0, xmin), xmax);
    const xStart = M.toPx(xmin, axisY); const xEnd = M.toPx(xmax, axisY);
    const yStart = M.toPx(axisX, ymin); const yEnd = M.toPx(axisX, ymax);
    parts.push(line(xStart, xEnd, stroke(false, 1.6)), arrowHead([xEnd[0] + 8, xEnd[1]], xStart, 10));
    parts.push(line(yStart, yEnd, stroke(false, 1.6)), arrowHead([yEnd[0], yEnd[1] - 8], yStart, 10));
    const format = (value) => String(Number(value.toFixed(6)));
    for (let x = Math.ceil(xmin / step) * step; x <= xmax - step * 0.5 + 1e-9; x += step) {
      if (Math.abs(x) < 1e-9) continue;
      const [px, py] = M.toPx(x, axisY);
      parts.push(line([px, py - 4], [px, py + 4], stroke(false, 1.3)));
      parts.push(text(px, py + T(15), escapeXml(format(x).replace('-', '−')), { size: 13 }));
    }
    for (let y = Math.ceil(ymin / step) * step; y <= ymax - step * 0.5 + 1e-9; y += step) {
      if (Math.abs(y) < 1e-9) continue;
      const [px, py] = M.toPx(axisX, y);
      parts.push(line([px - 4, py], [px + 4, py], stroke(false, 1.3)));
      parts.push(text(px - T(8), py, escapeXml(format(y).replace('-', '−')), { size: 13, anchor: 'end' }));
    }
    if (axisX === 0 && axisY === 0) {
      const [ox, oy] = M.toPx(0, 0);
      parts.push(text(ox - T(7), oy + T(14), 'O', { size: 14, anchor: 'end' }));
    }
    parts.push(text(xEnd[0] + T(12), xEnd[1] + T(16), 'x', { size: 17, anchor: 'middle', italic: true }));
    parts.push(text(yEnd[0] - T(14), yEnd[1] - T(6), 'y', { size: 17, anchor: 'middle', italic: true }));
  }

  // Function graphs, clipped to the axes area.
  const clipRect = figure.axes.show ? figure.axes : M.rect;
  const [cx0, cy1] = M.toPx(clipRect.xmin ?? clipRect.x0, clipRect.ymax ?? clipRect.y1);
  const [cx1, cy0] = M.toPx(clipRect.xmax ?? clipRect.x1, clipRect.ymin ?? clipRect.y0);
  parts.push(`<clipPath id="${clipId}"><rect x="${round(cx0)}" y="${round(cy1)}" width="${round(cx1 - cx0)}" height="${round(cy0 - cy1)}"/></clipPath>`);
  const functionPaths = new Map();
  for (const item of figure.objects) {
    if (item.type !== 'function') continue;
    const compiled = compiledFunction(item.expr);
    if (!compiled) continue;
    const x0 = clipRect.xmin ?? clipRect.x0; const x1 = clipRect.xmax ?? clipRect.x1;
    const yLow = clipRect.ymin ?? clipRect.y0; const yHigh = clipRect.ymax ?? clipRect.y1;
    const span = yHigh - yLow;
    let d = '';
    let previous = null;
    for (const sample of sampleFunction({ compiled }, x0, x1)) {
      const ok = Number.isFinite(sample.y) && Math.abs(sample.y) < 1e6;
      if (!ok || (previous && Math.abs(sample.y - previous.y) > span * 3)) {
        previous = ok ? sample : null;
        if (ok) { const [px, py] = M.toPx(sample.x, Math.max(yLow - span, Math.min(yHigh + span, sample.y))); d += `M${round(px)} ${round(py)}`; }
        continue;
      }
      const [px, py] = M.toPx(sample.x, Math.max(yLow - span, Math.min(yHigh + span, sample.y)));
      d += `${previous ? 'L' : 'M'}${round(px)} ${round(py)}`;
      previous = sample;
    }
    functionPaths.set(item.id, d);
    if (d) parts.push(`<path d="${d}" clip-path="url(#${clipId})" stroke-linejoin="round"${stroke(item.dashed, 2.2)}/>`);
  }

  // Circles.
  for (const item of figure.objects) {
    if (item.type !== 'circle') continue;
    const center = pointOf(map, item.center);
    if (!center) continue;
    const [px, py] = P(center);
    const r = circleRadius(item, map) * M.s;
    parts.push(`<circle cx="${round(px)}" cy="${round(py)}" r="${round(r)}"${stroke(item.dashed, STROKE, INK, FILLS[item.fill || 'none'])}/>`);
  }

  // Segments, lines, rays and vectors, with equal-length ticks and labels.
  const allPoints = figure.objects.filter((item) => item.type === 'point');
  const centroid = allPoints.length
    ? M.toPx(allPoints.reduce((sum, p) => sum + p.x, 0) / allPoints.length, allPoints.reduce((sum, p) => sum + p.y, 0) / allPoints.length)
    : [0, 0];
  for (const item of figure.objects) {
    if (item.type !== 'segment') continue;
    const ends = segmentEnds(item, map, M.rect);
    if (!ends) continue;
    const a = P(ends[0]); const b = P(ends[1]);
    const ranges = item.dashed ? [] : dashRanges(item);
    const linear = ranges.length ? linearOf(item, map) : null;
    if (!linear) parts.push(line(a, b, stroke(item.dashed)));
    else {
      // Solid with dashed parts.
      const length2 = linear.d.x ** 2 + linear.d.y ** 2;
      const tOf = (q) => ((q.x - linear.p.x) * linear.d.x + (q.y - linear.p.y) * linear.d.y) / length2;
      const at = (t) => P({ x: linear.p.x + linear.d.x * t, y: linear.p.y + linear.d.y * t });
      for (const [from, to, dashed] of linePieces(tOf(ends[0]), tOf(ends[1]), ranges)) parts.push(line(at(from), at(to), stroke(dashed)));
    }
    if (item.kind === 'vector') parts.push(arrowHead(P(pointOf(map, item.b)), P(pointOf(map, item.a))));
    const pa = P(pointOf(map, item.a)); const pb = P(pointOf(map, item.b));
    const mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
    const length = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) || 1;
    const u = [(pb[0] - pa[0]) / length, (pb[1] - pa[1]) / length];
    let n = [-u[1], u[0]];
    if ((mid[0] - centroid[0]) * n[0] + (mid[1] - centroid[1]) * n[1] < 0) n = [-n[0], -n[1]];
    if (item.labelSide === 'above' || item.labelSide === 'below') {
      // "Above" is the side up the page; for an upright line, the left side.
      const up = Math.abs(n[1]) < 0.02 ? n[0] < 0 : n[1] < 0;
      if (up !== (item.labelSide === 'above')) n = [-n[0], -n[1]];
    }
    const ticks = Math.max(0, Math.min(3, Number(item.ticks) || 0));
    for (let k = 0; k < ticks; k += 1) {
      const offset = (k - (ticks - 1) / 2) * 5;
      const c = [mid[0] + u[0] * offset, mid[1] + u[1] * offset];
      parts.push(line([c[0] - n[0] * 6, c[1] - n[1] * 6], [c[0] + n[0] * 6, c[1] + n[1] * 6], stroke(false, 1.6)));
    }
    if (item.label && item.labelAt === 'tip' && item.kind === 'vector') {
      // A force: its name goes just past the arrow's tip.
      const [lx, ly] = pushedSpot(pb[0], pb[1], u[0], u[1], 5, item.label);
      parts.push(mathText(lx, ly, item.label));
    } else if (item.label) {
      const spot = pushedSpot(mid[0], mid[1], n[0], n[1], 7, item.label);
      const [lx, ly] = item.labelSide ? spot : shift(item, ...spot);
      parts.push(mathText(lx, ly, item.label));
    }
  }

  // Physics parts (circuit symbols, blocks, springs, surfaces), each between its two ends.
  const partShapes = new Map();
  for (const item of figure.objects) {
    if (item.type !== 'part') continue;
    const pa = pointOf(map, item.a); const pb = pointOf(map, item.b);
    if (!pa || !pb) continue;
    const a = P(pa); const b = P(pb);
    const drawn = partSvg(item.part, a, b, { s: M.s, ink: INK, flip: Boolean(item.flip), fill: FILLS[item.fill || 'none'], strokeWidth: STROKE });
    partShapes.set(item.id, { a, b });
    parts.push(drawn.svg);
    if (showCentres && item.part === 'block') {
      // While drawing forces: a small cross where they can start.
      const c = blockCentre(item, map);
      if (c) { const [cx, cy] = P(c); parts.push(`<path d="M${round(cx - 6)} ${round(cy)}H${round(cx + 6)}M${round(cx)} ${round(cy - 6)}V${round(cy + 6)}" stroke="#2f9e6e" stroke-width="1.6"/>`); }
    }
    if (drawn.letter) parts.push(text(drawn.letter.at[0], drawn.letter.at[1], drawn.letter.text, { size: drawn.letter.size / textScale }));
    if (!item.label) continue;
    if (partLabelInside(item.part)) { parts.push(mathText(drawn.inside[0], drawn.inside[1], item.label)); continue; }
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let n = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    if ((mid[0] - centroid[0]) * n[0] + (mid[1] - centroid[1]) * n[1] < 0) n = [-n[0], -n[1]];
    if (item.labelSide === 'above' || item.labelSide === 'below') {
      const up = Math.abs(n[1]) < 0.02 ? n[0] < 0 : n[1] < 0;
      if (up !== (item.labelSide === 'above')) n = [-n[0], -n[1]];
    }
    const reach = drawn.reachToward(n[0], n[1]);
    const [lx, ly] = pushedSpot(mid[0] + n[0] * reach, mid[1] + n[1] * reach, n[0], n[1], 6, item.label);
    parts.push(mathText(lx, ly, item.label));
  }

  // Angle marks: an arc, or a small square for a right angle.
  const angleShapes = new Map();
  for (const item of figure.objects) {
    if (item.type !== 'angle') continue;
    const a = pointOf(map, item.a); const o = pointOf(map, item.o); const b = pointOf(map, item.b);
    if (!a || !o || !b) continue;
    const po = P(o); const pa = P(a); const pb = P(b);
    const angA = Math.atan2(pa[1] - po[1], pa[0] - po[0]);
    let delta = Math.atan2(pb[1] - po[1], pb[0] - po[0]) - angA;
    while (delta <= -Math.PI) delta += 2 * Math.PI;
    while (delta > Math.PI) delta -= 2 * Math.PI;
    const arcs = Math.max(1, Math.min(3, Number(item.arcs) || 1));
    const right = arcs === 1 && Math.abs(Math.abs(delta) - Math.PI / 2) < 0.6 * Math.PI / 180;
    let d = '';
    if (right) {
      const size = 13;
      const ua = [Math.cos(angA), Math.sin(angA)]; const ub = [Math.cos(angA + delta), Math.sin(angA + delta)];
      const p1 = [po[0] + ua[0] * size, po[1] + ua[1] * size];
      const p2 = [p1[0] + ub[0] * size, p1[1] + ub[1] * size];
      const p3 = [po[0] + ub[0] * size, po[1] + ub[1] * size];
      d = `M${round(p1[0])} ${round(p1[1])}L${round(p2[0])} ${round(p2[1])}L${round(p3[0])} ${round(p3[1])}`;
    } else {
      for (let k = 0; k < arcs; k += 1) {
        const r = 20 + k * 5;
        const s0 = [po[0] + Math.cos(angA) * r, po[1] + Math.sin(angA) * r];
        const s1 = [po[0] + Math.cos(angA + delta) * r, po[1] + Math.sin(angA + delta) * r];
        d += `M${round(s0[0])} ${round(s0[1])}A${r} ${r} 0 0 ${delta > 0 ? 1 : 0} ${round(s1[0])} ${round(s1[1])}`;
      }
    }
    angleShapes.set(item.id, { d, po, bisector: angA + delta / 2 });
    parts.push(`<path d="${d}"${stroke(false, 1.6)}/>`);
    if (item.label) {
      const r = (right ? 24 : 20 + (arcs - 1) * 5) + 5;
      const ux = Math.cos(angA + delta / 2); const uy = Math.sin(angA + delta / 2);
      const [lx, ly] = item.labelSide === 'outside'
        // Outside: on the bisector the other way, clear of the vertex.
        ? pushedSpot(po[0], po[1], -ux, -uy, 7, item.label, 16)
        : shift(item, ...pushedSpot(po[0] + ux * r, po[1] + uy * r, ux, uy, 2, item.label, 16));
      parts.push(mathText(lx, ly, item.label, { size: 16 }));
    }
  }

  // Points and their labels, placed away from the shapes they belong to.
  const neighbours = new Map();
  const link = (p, q) => { if (!p || !q) return; (neighbours.get(p) || neighbours.set(p, []).get(p)).push(q); };
  for (const item of figure.objects) {
    if (item.type === 'segment' || item.type === 'part') { link(item.a, item.b); link(item.b, item.a); }
    else if (item.type === 'circle') { link(item.center, item.through); link(item.through, item.center); }
    else if (item.type === 'angle') { link(item.o, item.a); link(item.o, item.b); }
    else if (item.type === 'polygon') {
      item.points.forEach((id, index) => { link(id, item.points[(index + 1) % item.points.length]); link(id, item.points[(index - 1 + item.points.length) % item.points.length]); });
    }
  }
  for (const item of allPoints) {
    const [px, py] = P(item);
    if (pending.includes(item.id)) parts.push(`<circle cx="${round(px)}" cy="${round(py)}" r="10" fill="rgba(47,158,110,0.18)" stroke="#2f9e6e" stroke-width="1.5"/>`);
    if (item.dot) parts.push(`<circle cx="${round(px)}" cy="${round(py)}" r="3.6" fill="${INK}"/>`);
    else if (editor) parts.push(`<circle cx="${round(px)}" cy="${round(py)}" r="4.5" fill="#fff" stroke="#8fa89a" stroke-width="1.4"/>`);
    if (!item.label) continue;
    let vx = 0; let vy = 0;
    for (const id of neighbours.get(item.id) || []) {
      const other = pointOf(map, id);
      if (!other) continue;
      const [qx, qy] = P(other);
      const length = Math.hypot(qx - px, qy - py);
      if (length > 1e-6) { vx += (qx - px) / length; vy += (qy - py) / length; }
    }
    // A point on a line has the line on both sides: put its label beside the line,
    // away from the middle of the figure. A point on a circle gets it outside the circle.
    const line = item.on?.kind === 'segment' || item.on?.kind === 'mid' || item.on?.kind === 'cross'
      ? (() => {
        const segment = item.on.kind === 'segment' ? map.get(item.on.segment)
          : item.on.kind === 'mid' ? { a: item.on.a, b: item.on.b }
            : [map.get(item.on.first), map.get(item.on.second)].find((shape) => shape?.type === 'segment');
        const a = segment && pointOf(map, segment.a); const b = segment && pointOf(map, segment.b);
        return a && b ? [P(a), P(b)] : null;
      })()
      : null;
    if (line) {
      const length = Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]) || 1;
      let nx = -(line[1][1] - line[0][1]) / length; let ny = (line[1][0] - line[0][0]) / length;
      if ((px - centroid[0]) * nx + (py - centroid[1]) * ny < 0) { nx = -nx; ny = -ny; }
      vx -= nx * 1.6; vy -= ny * 1.6;
    } else if (item.on?.kind === 'circle' || item.on?.kind === 'cross') {
      const circle = item.on.kind === 'circle' ? map.get(item.on.circle) : [map.get(item.on.first), map.get(item.on.second)].find((shape) => shape?.type === 'circle');
      const center = circle && pointOf(map, circle.center);
      if (center) {
        const [qx, qy] = P(center);
        const length = Math.hypot(px - qx, py - qy) || 1;
        vx -= ((px - qx) / length) * 1.6; vy -= ((py - qy) / length) * 1.6;
      }
    }
    const fixed = LABEL_DIRECTIONS[item.labelPos];
    if (fixed) {
      // A chosen direction: the label's facing edge (or corner) sits a small gap
      // from the point, so a bigger label grows away from the drawing.
      const [ux, uy] = fixed;
      const gap = T(ux && uy ? 5 : 7);
      const anchor = ux > 0 ? 'start' : ux < 0 ? 'end' : 'middle';
      const baseline = uy > 0 ? 'top' : uy < 0 ? 'bottom' : 'central';
      parts.push(mathText(px + ux * gap, py + uy * gap, item.label, { anchor, baseline }));
      continue;
    }
    let dx = -vx; let dy = -vy;
    const length = Math.hypot(dx, dy);
    if (length < 0.15) { dx = 0.7; dy = -0.7; } else { dx /= length; dy /= length; }
    const anchor = dx > 0.35 ? 'start' : dx < -0.35 ? 'end' : 'middle';
    const baseline = dy > 0.35 ? 'hanging' : dy < -0.35 ? 'alphabetic' : 'central';
    const [lx, ly] = shift(item, px + dx * T(12), py + dy * T(12));
    parts.push(mathText(lx, ly, item.label, { anchor, baseline }));
  }

  // Free text.
  for (const item of figure.objects) {
    if (item.type !== 'text') continue;
    const [px, py] = P(item);
    const [lx, ly] = shift(item, px, py);
    parts.push(text(lx, ly, labelMarkup(item.text)));
  }

  // Pending polygon corners in the editor.
  if (editor && pending.length > 1) {
    const corners = pending.map((id) => pointOf(map, id)).filter(Boolean).map(P);
    parts.push(`<path d="M${corners.map((c) => `${round(c[0])} ${round(c[1])}`).join('L')}" stroke="#2f9e6e" stroke-width="1.5" stroke-dasharray="4 4" fill="none"/>`);
  }

  // The first end tapped while dashing part of a line.
  for (const node of editor ? dashNodes : []) {
    const [nx, ny] = P(node);
    parts.push(`<circle cx="${round(nx)}" cy="${round(ny)}" r="7" fill="#fff" stroke="#2f9e6e" stroke-width="2.5"/>`);
  }

  // Selection highlight: the selected shape, or every one picked in multi-select.
  for (const id of editor ? [selectedId, ...selectedIds] : []) {
    const selected = id ? map.get(id) : null;
    if (!selected) continue;
    const glow = ' stroke="#2f9e6e" stroke-width="9" stroke-opacity="0.32" stroke-linecap="round" stroke-linejoin="round" fill="none"';
    // The label being moved gets a dashed ring.
    if (selected.type !== 'text' && labelSpots.has(selected.id)) {
      const [lx, ly] = labelSpots.get(selected.id);
      parts.push(`<circle cx="${round(lx)}" cy="${round(ly)}" r="14" fill="none" stroke="#2f9e6e" stroke-width="1.3" stroke-dasharray="3 3"/>`);
    }
    if (selected.type === 'point' || selected.type === 'text') {
      const [px, py] = selected.type === 'text' ? labelSpots.get(selected.id) || P(selected) : P(selected);
      parts.push(`<circle cx="${round(px)}" cy="${round(py)}" r="${selected.type === 'text' ? 18 : 11}" fill="rgba(47,158,110,0.2)" stroke="#2f9e6e" stroke-width="1.5"/>`);
    } else if (selected.type === 'segment') {
      const ends = segmentEnds(selected, map, M.rect);
      if (ends) parts.push(line(P(ends[0]), P(ends[1]), glow));
    } else if (selected.type === 'circle') {
      const center = pointOf(map, selected.center);
      if (center) { const [px, py] = P(center); parts.push(`<circle cx="${round(px)}" cy="${round(py)}" r="${round(circleRadius(selected, map) * M.s)}"${glow}/>`); }
    } else if (selected.type === 'polygon') {
      const corners = selected.points.map((id) => pointOf(map, id)).filter(Boolean).map(P);
      parts.push(`<path d="M${corners.map((c) => `${round(c[0])} ${round(c[1])}`).join('L')}Z"${glow} fill="rgba(47,158,110,0.12)"/>`);
    } else if (selected.type === 'part' && partShapes.get(selected.id)) {
      const { a, b } = partShapes.get(selected.id);
      if (selected.part === 'block') {
        const corners = blockCorners(a, b, selected.flip);
        parts.push(`<path d="M${corners.map((c) => `${round(c[0])} ${round(c[1])}`).join('L')}Z"${glow}/>`);
      } else parts.push(line(a, b, glow));
    } else if (selected.type === 'angle' && angleShapes.get(selected.id)) {
      parts.push(`<path d="${angleShapes.get(selected.id).d}"${glow}/>`);
    } else if (selected.type === 'function' && functionPaths.get(selected.id)) {
      parts.push(`<path d="${functionPaths.get(selected.id)}" clip-path="url(#${clipId})"${glow}/>`);
    }
  }
  if (editor && marquee) {
    const [x0, y0, x1, y1] = marquee;
    parts.push(`<rect x="${round(Math.min(x0, x1))}" y="${round(Math.min(y0, y1))}" width="${round(Math.abs(x1 - x0))}" height="${round(Math.abs(y1 - y0))}" fill="rgba(47,158,110,0.1)" stroke="#2f9e6e" stroke-width="1.3" stroke-dasharray="5 4"/>`);
  }
  return parts.join('');
}

// ---------- Export ----------

// Standalone SVG of the figure, cropped to its content.
export function figureSvg(figure, pxPerUnit = EXPORT_PX_PER_UNIT, fontCss = '', textPt = PAPER_TEXT_PT) {
  const fig = normalizeFigure(figure);
  // Labels at the paper's text size, whatever the picture's scale.
  const textScale = labelScaleFor(textPt) * pxPerUnit / EXPORT_PX_PER_UNIT;
  const bounds = contentBounds(fig, { margin: 0.5 });
  // Measure where every label lands, then widen the picture so none is cut off.
  const labelRects = [];
  drawFigure(fig, { s: pxPerUnit, rect: bounds, toPx: (x, y) => [(x - bounds.x0) * pxPerUnit, (bounds.y1 - y) * pxPerUnit] }, { clipId: 'measure', labelRects, textScale });
  const pad = 6;
  const origin = { x0: bounds.x0, y1: bounds.y1 };
  for (const rect of labelRects) {
    if (![rect.left, rect.right, rect.top, rect.bottom].every(Number.isFinite)) continue; // a broken point
    bounds.x0 = Math.min(bounds.x0, origin.x0 + (rect.left - pad) / pxPerUnit);
    bounds.x1 = Math.max(bounds.x1, origin.x0 + (rect.right + pad) / pxPerUnit);
    bounds.y1 = Math.max(bounds.y1, origin.y1 - (rect.top - pad) / pxPerUnit);
    bounds.y0 = Math.min(bounds.y0, origin.y1 - (rect.bottom + pad) / pxPerUnit);
  }
  const width = (bounds.x1 - bounds.x0) * pxPerUnit;
  const height = (bounds.y1 - bounds.y0) * pxPerUnit;
  const M = {
    s: pxPerUnit,
    rect: bounds,
    toPx: (x, y) => [(x - bounds.x0) * pxPerUnit, (bounds.y1 - y) * pxPerUnit],
  };
  const body = drawFigure(fig, M, { clipId: `fc${fig.id}`, textScale });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${round(width)}" height="${round(height)}" viewBox="0 0 ${round(width)} ${round(height)}">${fontCss ? `<style>${fontCss}</style>` : ''}<rect width="100%" height="100%" fill="#fff"/>${body}</svg>`;
  return { svg, width, height, widthMm: ((bounds.x1 - bounds.x0) * MM_PER_UNIT) };
}

// PNG of the figure (3x sharp) and its natural width on the paper in mm.
export async function figureToPng(figure, { textPt = PAPER_TEXT_PT } = {}) {
  await loadFigureMath().catch(() => {});
  const { svg, width, height, widthMm } = figureSvg(figure, EXPORT_PX_PER_UNIT, await figureFontCss(), textPt);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(wellFormedSvg(svg))}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * EXPORT_SCALE));
  canvas.height = Math.max(1, Math.round(height * EXPORT_SCALE));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  // No margins: crop to the drawn pixels, so the picture lines up exactly with the text.
  const crop = trimWhite(canvas);
  const mm = widthMm * crop.width / canvas.width;
  return { dataUrl: crop.toDataURL('image/png'), widthMm: Math.min(184, Math.round(mm * 10) / 10) };
}

// The editor shows figures through the forgiving HTML parser, but a picture
// needs strict SVG. Reading the markup the forgiving way and writing it back
// out strictly means anything the editor can show, the picture can show too
// (a repeated attribute, a stray character in a label...).
function wellFormedSvg(svg) {
  try {
    const holder = document.createElement('div');
    holder.innerHTML = svg;
    const root = holder.querySelector('svg');
    if (!root) return svg;
    root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return new XMLSerializer().serializeToString(root);
  } catch {
    return svg;
  }
}

// A copy of the canvas cut to its non-white pixels (plus 1px so edges stay smooth).
function trimWhite(canvas) {
  const { width, height } = canvas;
  const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  let left = width; let right = -1; let top = height; let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (data[i] < 250 || data[i + 1] < 250 || data[i + 2] < 250) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0) return canvas;
  left = Math.max(0, left - 1); top = Math.max(0, top - 1);
  right = Math.min(width - 1, right + 1); bottom = Math.min(height - 1, bottom + 1);
  const out = document.createElement('canvas');
  out.width = right - left + 1;
  out.height = bottom - top + 1;
  const context = out.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, out.width, out.height);
  context.drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

// ---------- Small dialogs ----------

function promptDialog({ title, value = '', hint = '', submitLabel, cancelLabel, validate, dir }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'tabular-list-dialog figure-dialog';
    dialog.dir = dir;
    const form = document.createElement('form');
    form.className = 'tabular-list-form';
    const heading = document.createElement('strong');
    heading.textContent = title;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    input.dir = 'ltr';
    input.className = 'figure-dialog-input';
    input.autocomplete = 'off';
    input.spellcheck = false;
    const note = document.createElement('p');
    note.className = 'figure-dialog-hint';
    note.textContent = hint;
    const error = document.createElement('p');
    error.className = 'figure-dialog-error';
    const actions = document.createElement('div');
    actions.className = 'tabular-list-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = cancelLabel;
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'tabular-list-submit';
    submit.textContent = submitLabel;
    actions.append(cancel, submit);
    form.append(heading, input, note, error, actions);
    dialog.append(form);
    let result = null;
    cancel.addEventListener('click', () => dialog.close());
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const message = validate ? validate(input.value) : '';
      if (message) { error.textContent = message; return; }
      result = input.value;
      dialog.close();
    });
    dialog.addEventListener('close', () => { dialog.remove(); resolve(result); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
    input.select();
  });
}

// ---------- The editor ----------

let active = null;

export function isFigureEditorOpen() {
  return Boolean(active);
}

export function closeFigureEditor() {
  active?.close();
}

export function openFigureEditor(figure, { language = 'ar', onChange = () => {}, onClose = () => {}, onExportPng = () => {} } = {}) {
  closeFigureEditor();
  const S = STRINGS[language === 'en' ? 'en' : 'ar'];
  const dir = language === 'en' ? 'ltr' : 'rtl';
  let fig = normalizeFigure(JSON.parse(JSON.stringify(figure)));
  const history = [];
  const future = [];
  let tool = 'move';
  let pending = [];
  let partKind = 'resistor';
  // Multi-select (for deleting several shapes at once).
  let multi = false;
  const picked = new Set();
  let marquee = null;
  let selectedId = null;
  // Dashing part of the selected line: { segmentId, first: { t, x, y } | null }.
  let dashMode = null;
  let liveEditing = false;
  const camera = { cx: 0, cy: 0, s: 40 };

  const el = (tag, className, textContent) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (textContent !== undefined) node.textContent = textContent;
    return node;
  };
  const iconButton = (iconName, label, onClick, className = 'figure-icon-button') => {
    const button = el('button', className);
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.append(icon(iconName, { size: 22 }));
    button.addEventListener('click', onClick);
    return button;
  };

  const root = el('div', 'figure-editor');
  root.dir = dir;
  const top = el('div', 'figure-topbar');
  const nameInput = el('input', 'figure-name');
  nameInput.type = 'text';
  nameInput.maxLength = 60;
  nameInput.placeholder = S.namePlaceholder;
  nameInput.value = fig.name;
  nameInput.dir = 'auto';
  const undoButton = iconButton('undo', S.undo, () => undo());
  const multiButton = iconButton('multiSelect', S.multiSelect, () => setMulti(!multi));
  const redoButton = iconButton('redo', S.redo, () => redo());
  top.append(
    iconButton('back', S.back, () => close(), 'figure-icon-button figure-back'),
    nameInput, undoButton, redoButton,
    iconButton('fit', S.fit, () => { fitView(); render(); }),
    multiButton,
    iconButton('gear', S.settings, () => openSettings()),
    iconButton('download', S.exportPng, () => onExportPng(clone())),
  );
  const stage = el('div', 'figure-stage');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('figure-canvas');
  stage.append(svg);
  const hint = el('div', 'figure-hint');
  const props = el('div', 'figure-props');
  const tools = el('div', 'figure-tools');
  const toolButtons = new Map();
  for (const name of TOOLS[fig.kind] || TOOLS.math) {
    const button = el('button', 'figure-tool');
    button.type = 'button';
    const iconSlot = el('span', 'figure-tool-icon');
    iconSlot.append(icon(TOOL_ICONS[name], { size: 22 }));
    button.append(iconSlot, el('span', 'figure-tool-label', S[name]));
    button.addEventListener('click', () => setTool(name));
    toolButtons.set(name, button);
    tools.append(button);
  }
  // The parts palette (physics): shown while the Part tool is on.
  const partsBar = el('div', 'figure-parts');
  partsBar.hidden = true;
  const partButtons = new Map();
  for (const [group, kinds] of PART_GROUPS) {
    partsBar.append(el('span', 'figure-parts-group', S[group === 'circuit' ? 'groupCircuit' : 'groupMechanics']));
    for (const kind of kinds) {
      const button = el('button', 'figure-part');
      button.type = 'button';
      const name = PART_NAMES[language === 'en' ? 'en' : 'ar'][kind];
      button.title = name;
      button.setAttribute('aria-label', name);
      const picture = el('span', 'figure-part-icon');
      picture.innerHTML = partPreviewSvg(kind);
      button.append(picture, el('span', 'figure-part-label', name));
      button.addEventListener('click', () => { partKind = kind; pending = []; renderPartsBar(); render(); });
      partButtons.set(kind, button);
      partsBar.append(button);
    }
  }
  const renderPartsBar = () => {
    partsBar.hidden = tool !== 'part';
    for (const [kind, button] of partButtons) {
      button.classList.toggle('is-selected', kind === partKind);
      button.setAttribute('aria-pressed', String(kind === partKind));
    }
  };
  // The options float over the canvas, so the drawing never shifts when a shape is selected.
  stage.append(props);
  root.append(top, stage, hint, partsBar, tools);
  document.body.append(root);
  document.body.classList.add('figure-editor-open');

  const clone = () => JSON.parse(JSON.stringify(fig));
  const byId = (id) => fig.objects.find((item) => item.id === id);
  const snapshot = () => JSON.stringify(fig);
  const notify = () => { fig.updatedAt = new Date().toISOString(); onChange(clone()); };
  const commit = (mutate) => {
    history.push(snapshot());
    if (history.length > 150) history.shift();
    future.length = 0;
    mutate();
    resolveTiedPoints(fig);
    notify();
    render();
    renderProps();
  };
  const liveEdit = (mutate) => {
    if (!liveEditing) { history.push(snapshot()); future.length = 0; liveEditing = true; }
    mutate();
    resolveTiedPoints(fig);
    notify();
    render();
  };
  const endLiveEdit = () => { liveEditing = false; };
  const restore = (state) => {
    fig = normalizeFigure(JSON.parse(state));
    if (selectedId && !byId(selectedId)) selectedId = null;
    pending = pending.filter((id) => byId(id));
    nameInput.value = fig.name;
    notify();
    render();
    renderProps();
  };
  const undo = () => { if (!history.length) return; future.push(snapshot()); restore(history.pop()); };
  const redo = () => { if (!future.length) return; history.push(snapshot()); restore(future.pop()); };

  nameInput.addEventListener('input', () => { fig.name = nameInput.value; notify(); });

  // ----- View -----
  const size = () => ({ W: stage.clientWidth || 360, H: stage.clientHeight || 400 });
  const mapper = () => {
    const { W, H } = size();
    return {
      W, H, s: camera.s,
      toPx: (x, y) => [W / 2 + (x - camera.cx) * camera.s, H / 2 - (y - camera.cy) * camera.s],
      rect: { x0: camera.cx - W / 2 / camera.s, x1: camera.cx + W / 2 / camera.s, y0: camera.cy - H / 2 / camera.s, y1: camera.cy + H / 2 / camera.s },
    };
  };
  const fromPx = (px, py) => {
    const { W, H } = size();
    return { x: camera.cx + (px - W / 2) / camera.s, y: camera.cy - (py - H / 2) / camera.s };
  };
  const fitView = () => {
    const { W, H } = size();
    const box = fig.axes.show
      ? { x0: fig.axes.xmin - 0.8, x1: fig.axes.xmax + 0.8, y0: fig.axes.ymin - 0.8, y1: fig.axes.ymax + 0.8 }
      : fig.objects.length ? contentBounds(fig, { margin: 1.5 }) : { x0: -5, x1: 5, y0: -5, y1: 5 };
    camera.s = Math.max(8, Math.min(160, Math.min(W / (box.x1 - box.x0), H / (box.y1 - box.y0))));
    camera.cx = (box.x0 + box.x1) / 2;
    camera.cy = (box.y0 + box.y1) / 2;
  };

  const render = () => {
    const M = mapper();
    svg.setAttribute('viewBox', `0 0 ${M.W} ${M.H}`);
    // Shapes removed by undo or by deleting what they hang on drop out of the selection.
    for (const id of picked) if (!byId(id)) picked.delete(id);
    svg.innerHTML = drawFigure(fig, M, { editor: true, selectedId, selectedIds: [...picked], marquee, showCentres: tool === 'force', pending, clipId: 'fc-editor', dashNodes: dashMode?.first ? [dashMode.first] : [] });
    multiButton.classList.toggle('is-active', multi);
    multiButton.setAttribute('aria-pressed', String(multi));
    undoButton.disabled = !history.length;
    redoButton.disabled = !future.length;
    renderHint();
  };

  const renderHint = () => {
    const keys = {
      move: ['moveHint'], point: ['pointHint'], segment: ['segmentHint1', 'segmentHint2'], polygon: ['polygonHint1', 'polygonHint2', 'polygonHint2'],
      circle: ['circleHint1', 'circleHint2'], angle: ['angleHint1', 'angleHint2', 'angleHint3'], text: ['textHint'], function: ['moveHint'],
      wire: ['wireHint1', 'wireHint2'], force: ['forceHint1', 'forceHint2'], part: ['partHint1', 'partHint2'],
    }[tool];
    if (dashMode) { hint.textContent = dashMode.first ? S.dashHint2 : S.dashHint1; return; }
    hint.textContent = multi ? S.multiHint : S[keys[Math.min(pending.length, keys.length - 1)]];
  };

  const setMulti = (on) => {
    dashMode = null;
    multi = on;
    picked.clear();
    marquee = null;
    if (on) { selectedId = null; if (tool !== 'move') { setTool('move'); multi = true; } }
    render();
    renderProps();
  };
  const setTool = (name) => {
    dashMode = null;
    if (name === 'function') { addFunction(); return; }
    if (name !== 'move') { multi = false; picked.clear(); }
    tool = name;
    pending = [];
    if (name !== 'move') selectedId = null;
    for (const [key, button] of toolButtons) button.classList.toggle('is-active', key === tool);
    renderPartsBar();
    render();
    renderProps();
  };

  // ----- Snapping -----
  // Objects that move with a point: a dragged point must not snap onto them.
  const dependentsOf = (id) => {
    const set = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const item of fig.objects) {
        if (!set.has(item.id) && referencesOf(item).some((ref) => set.has(ref))) { set.add(item.id); grew = true; }
      }
    }
    return set;
  };

  // Closest spot on a segment or circle; prefers a grid point that lies on it.
  const projectOnto = (item, position, M) => {
    const map = objectMap(fig);
    const gridSpot = () => {
      const step = fig.grid.step;
      return { x: Math.round(position.x / step) * step, y: Math.round(position.y / step) * step };
    };
    if (item.type === 'segment') {
      const line = linearOf(item, map);
      if (!line) return null;
      const lengthSquared = line.d.x ** 2 + line.d.y ** 2;
      const tOf = (q) => ((q.x - line.p.x) * line.d.x + (q.y - line.p.y) * line.d.y) / lengthSquared;
      let t = Math.min(line.tMax, Math.max(line.tMin, tOf(position)));
      if (fig.snap) {
        const grid = gridSpot();
        const tg = tOf(grid);
        const onLine = Math.hypot(line.p.x + line.d.x * tg - grid.x, line.p.y + line.d.y * tg - grid.y) < 1e-6;
        const [gx, gy] = M.toPx(grid.x, grid.y);
        const [qx, qy] = M.toPx(line.p.x + line.d.x * t, line.p.y + line.d.y * t);
        if (onLine && tg >= line.tMin - 1e-9 && tg <= line.tMax + 1e-9 && Math.hypot(gx - qx, gy - qy) < SNAP_PX) t = tg;
      }
      return { x: line.p.x + line.d.x * t, y: line.p.y + line.d.y * t, on: { kind: 'segment', segment: item.id, t } };
    }
    if (item.type === 'circle') {
      const shape = circleOf(item, map);
      if (!shape) return null;
      let angle = Math.atan2(position.y - shape.c.y, position.x - shape.c.x);
      if (fig.snap) {
        const grid = gridSpot();
        const onCircle = Math.abs(Math.hypot(grid.x - shape.c.x, grid.y - shape.c.y) - shape.r) < 1e-6;
        const [gx, gy] = M.toPx(grid.x, grid.y);
        const [qx, qy] = M.toPx(shape.c.x + shape.r * Math.cos(angle), shape.c.y + shape.r * Math.sin(angle));
        if (onCircle && Math.hypot(gx - qx, gy - qy) < SNAP_PX) angle = Math.atan2(grid.y - shape.c.y, grid.x - shape.c.x);
      }
      return { x: shape.c.x + shape.r * Math.cos(angle), y: shape.c.y + shape.r * Math.sin(angle), on: { kind: 'circle', circle: item.id, angle } };
    }
    return null;
  };

  // Where a tap lands, in order: an existing point, a crossing of two shapes,
  // a midpoint, a spot on a segment or circle, a grid point.
  const snapAt = (px, py, excludeId = null) => {
    const M = mapper();
    const map = objectMap(fig);
    const skip = excludeId ? dependentsOf(excludeId) : new Set();
    const distancePx = (q) => { const [qx, qy] = M.toPx(q.x, q.y); return Math.hypot(qx - px, qy - py); };
    const nearest = (candidates, limit) => {
      let best = null;
      let bestDistance = limit;
      for (const candidate of candidates) {
        const distance = distancePx(candidate);
        if (distance < bestDistance) { best = candidate; bestDistance = distance; }
      }
      return best;
    };
    const point = nearest(fig.objects.filter((item) => item.type === 'point' && !skip.has(item.id)), SNAP_PX);
    if (point) return { x: point.x, y: point.y, pointId: point.id };
    // The centre of a block, where forces start (the point then moves with the block).
    const centres = fig.objects.filter((item) => item.type === 'part' && item.part === 'block' && !skip.has(item.id))
      .map((item) => { const c = blockCentre(item, map); return c && { ...c, on: { kind: 'centre', part: item.id } }; }).filter(Boolean);
    const centre = nearest(centres, SNAP_PX * 1.4);
    if (centre) return centre;
    const position = fromPx(px, py);
    if (fig.snap) {
      const shapes = fig.objects.filter((item) => (item.type === 'segment' || item.type === 'circle') && !skip.has(item.id));
      const crossings = [];
      for (let i = 0; i < shapes.length; i += 1) {
        for (let j = i + 1; j < shapes.length; j += 1) {
          for (const spot of intersections(shapes[i], shapes[j], map)) crossings.push({ ...spot, on: { kind: 'cross', first: shapes[i].id, second: shapes[j].id } });
        }
      }
      const crossing = nearest(crossings, SNAP_PX);
      if (crossing) return crossing;
      const midpoints = shapes.filter((item) => item.type === 'segment').map((item) => {
        const a = pointOf(map, item.a); const b = pointOf(map, item.b);
        return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: { kind: 'mid', a: item.a, b: item.b } } : null;
      }).filter(Boolean);
      const midpoint = nearest(midpoints, SNAP_PX);
      if (midpoint) return midpoint;
      const onShape = nearest(shapes.map((item) => projectOnto(item, position, M)).filter(Boolean), SNAP_PX * 0.75);
      if (onShape) return onShape;
      const step = fig.grid.step;
      return { x: Math.round(position.x / step) * step, y: Math.round(position.y / step) * step };
    }
    return { x: round(position.x), y: round(position.y) };
  };

  const nextLabel = () => {
    const used = new Set(fig.objects.filter((item) => item.type === 'point').map((item) => item.label));
    for (let round_ = 0; ; round_ += 1) {
      for (let code = 65; code <= 90; code += 1) {
        const label = String.fromCharCode(code) + (round_ ? `_${round_}` : '');
        if (!used.has(label)) return label;
      }
    }
  };

  // A point under the finger (snapped), created when there is none yet.
  const pointAt = (px, py, { label = true, dot = false } = {}) => {
    const spot = snapAt(px, py);
    if (spot.pointId) return spot.pointId;
    const point = { id: makeId(), type: 'point', x: spot.x, y: spot.y, label: label && autoLabelsEnabled() ? nextLabel() : '', dot, on: spot.on || null };
    commit(() => fig.objects.push(point));
    return point.id;
  };

  // ----- Hit testing -----
  const hitTest = (px, py) => {
    const M = mapper();
    const map = objectMap(fig);
    const near = (limit) => (distance) => distance < limit;
    const distanceToSegment = (p, a, b) => {
      const dx = b[0] - a[0]; const dy = b[1] - a[1];
      const lengthSquared = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared));
      return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
    };
    const p = [px, py];
    const ordered = ['point', 'text', 'part', 'angle', 'segment', 'circle', 'function', 'polygon'];
    for (const type of ordered) {
      let best = null;
      let bestDistance = Infinity;
      for (const item of fig.objects) {
        if (item.type !== type) continue;
        let distance = Infinity;
        if (type === 'point' || type === 'text') {
          let [qx, qy] = M.toPx(item.x, item.y);
          if (type === 'text') { qx += num(item.labelOffset?.x, 0); qy += num(item.labelOffset?.y, 0); }
          distance = Math.hypot(qx - px, qy - py);
          if (!near(type === 'text' ? 24 : 20)(distance)) distance = Infinity;
        } else if (type === 'part') {
          const a = pointOf(map, item.a); const b = pointOf(map, item.b);
          if (a && b) {
            const pa = M.toPx(a.x, a.y); const pb = M.toPx(b.x, b.y);
            if (item.part === 'block') {
              const corners = blockCorners(pa, pb, item.flip);
              let inside = false;
              for (let i = 0, j = corners.length - 1; i < corners.length; j = i, i += 1) {
                const [xi, yi] = corners[i]; const [xj, yj] = corners[j];
                if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
              }
              distance = inside ? 1 : Infinity;
            } else {
              distance = distanceToSegment(p, pa, pb);
              if (distance > Math.max(16, M.s * 0.4)) distance = Infinity;
            }
          }
        } else if (type === 'segment') {
          const ends = segmentEnds(item, map, M.rect);
          if (ends) distance = distanceToSegment(p, M.toPx(ends[0].x, ends[0].y), M.toPx(ends[1].x, ends[1].y));
          if (distance > 14) distance = Infinity;
        } else if (type === 'circle') {
          const center = pointOf(map, item.center);
          if (center) {
            const [qx, qy] = M.toPx(center.x, center.y);
            distance = Math.abs(Math.hypot(qx - px, qy - py) - circleRadius(item, map) * M.s);
          }
          if (distance > 14) distance = Infinity;
        } else if (type === 'angle') {
          const o = pointOf(map, item.o);
          if (o) {
            const [qx, qy] = M.toPx(o.x, o.y);
            const distanceToVertex = Math.hypot(qx - px, qy - py);
            distance = distanceToVertex > 8 && distanceToVertex < 40 ? Math.abs(distanceToVertex - 22) : Infinity;
          }
        } else if (type === 'function') {
          const compiled = compiledFunction(item.expr);
          if (compiled) {
            const range = fig.axes.show ? [fig.axes.xmin, fig.axes.xmax] : [M.rect.x0, M.rect.x1];
            for (const sample of sampleFunction({ compiled }, range[0], range[1], 600)) {
              if (!Number.isFinite(sample.y)) continue;
              const [qx, qy] = M.toPx(sample.x, sample.y);
              distance = Math.min(distance, Math.hypot(qx - px, qy - py));
            }
          }
          if (distance > 14) distance = Infinity;
        } else if (type === 'polygon') {
          const corners = item.points.map((id) => pointOf(map, id)).filter(Boolean).map((q) => M.toPx(q.x, q.y));
          let inside = false;
          for (let i = 0, j = corners.length - 1; i < corners.length; j = i, i += 1) {
            const [xi, yi] = corners[i]; const [xj, yj] = corners[j];
            if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
          }
          distance = inside ? 0 : Infinity;
        }
        if (distance < bestDistance) { best = item; bestDistance = distance; }
      }
      if (best) return best;
    }
    return null;
  };

  // ----- Actions -----
  const removeObject = (id) => {
    const item = byId(id);
    if (!item) return;
    const doomed = new Set([id]);
    if (item.type === 'polygon') for (const edge of item.edges || []) doomed.add(edge);
    let grew = true;
    while (grew) {
      grew = false;
      for (const other of fig.objects) {
        if (doomed.has(other.id)) continue;
        const refs = [other.a, other.b, other.o, other.center, other.through, ...(other.points || [])].filter(Boolean);
        if (refs.some((ref) => doomed.has(ref))) { doomed.add(other.id); grew = true; }
      }
    }
    // A circle's hidden handle point goes with it.
    if (item.type === 'circle') {
      const through = byId(item.through);
      if (through && !through.label && !through.dot) doomed.add(through.id);
    }
    fig.objects = fig.objects.filter((other) => !doomed.has(other.id));
    for (const other of fig.objects) {
      if (other.on && referencesOf({ on: other.on }).some((ref) => doomed.has(ref))) other.on = null;
    }
  };

  // Everything whose defining points all lie inside the box (pixels).
  const pickInBox = ([x0, y0, x1, y1]) => {
    const M = mapper();
    const map = objectMap(fig);
    const left = Math.min(x0, x1); const right = Math.max(x0, x1); const top = Math.min(y0, y1); const bottom = Math.max(y0, y1);
    const inside = (id) => {
      const point = typeof id === 'string' ? pointOf(map, id) : id;
      if (!point) return false;
      const [px, py] = M.toPx(point.x, point.y);
      return px >= left && px <= right && py >= top && py <= bottom;
    };
    for (const item of fig.objects) {
      const keys = item.type === 'point' || item.type === 'text' ? [item]
        : item.type === 'circle' ? [item.center, item.through]
          : item.type === 'angle' ? [item.a, item.o, item.b]
            : item.type === 'polygon' ? item.points
              : item.type === 'segment' || item.type === 'part' ? [item.a, item.b] : [];
      if (keys.length && keys.every(inside)) picked.add(item.id);
    }
  };
  const deletePicked = () => {
    const ids = [...picked];
    picked.clear();
    if (ids.length) commit(() => {
      for (const id of ids) removeObject(id);
      // Unnamed, hidden end points left with nothing attached go too.
      const used = new Set(fig.objects.flatMap((item) => (item.type === 'point' ? [] : referencesOf(item))));
      fig.objects = fig.objects.filter((item) => item.type !== 'point' || item.dot || item.label || used.has(item.id));
    });
    else renderProps();
  };

  // The tip of a force arrow: an existing point if tapped, otherwise the tap
  // turned to the nearest neat direction (straight down, across or along the
  // slope of the block it starts from, or every 15°) and a tidy length.
  const forceTip = (startId, px, py) => {
    const spot = snapAt(px, py);
    if (spot.pointId && spot.pointId !== startId) return spot.pointId;
    const start = byId(startId);
    const raw = fromPx(px, py);
    const dx = raw.x - start.x; const dy = raw.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.1) return startId;
    const angle = Math.atan2(dy, dx);
    const choices = [];
    for (let k = 0; k < 24; k += 1) choices.push((k * Math.PI) / 12);
    const block = start.on?.kind === 'centre' ? byId(start.on.part) : null;
    const a = block && byId(block.a); const b = block && byId(block.b);
    if (a && b) {
      const base = Math.atan2(b.y - a.y, b.x - a.x);
      for (let k = 0; k < 4; k += 1) choices.push(base + (k * Math.PI) / 2);
    }
    const gap = (u) => Math.abs(Math.atan2(Math.sin(u - angle), Math.cos(u - angle)));
    const best = choices.reduce((p, q) => (gap(q) < gap(p) ? q : p));
    const direction = gap(best) < (8 * Math.PI) / 180 ? best : angle;
    const tidy = Math.max(0.5, Math.round(length * 4) / 4);
    const point = { id: makeId(), type: 'point', x: start.x + Math.round(Math.cos(direction) * tidy * 1e4) / 1e4, y: start.y + Math.round(Math.sin(direction) * tidy * 1e4) / 1e4, label: '', dot: false, on: null };
    commit(() => fig.objects.push(point));
    return point.id;
  };

  const segmentBetween = (a, b) => fig.objects.find((item) => item.type === 'segment' && ((item.a === a && item.b === b) || (item.a === b && item.b === a)));

  // A tap while dashing: the spot on the selected line (an existing point on
  // it, a grid point on it, or the closest spot), then the dashed part.
  const dashTap = (px, py) => {
    const item = byId(dashMode.segmentId);
    const M = mapper();
    const linear = item && linearOf(item, objectMap(fig));
    if (!linear) { dashMode = null; render(); renderProps(); return; }
    const length2 = linear.d.x ** 2 + linear.d.y ** 2;
    const tOf = (q) => ((q.x - linear.p.x) * linear.d.x + (q.y - linear.p.y) * linear.d.y) / length2;
    const onLine = (q) => Math.hypot(linear.p.x + linear.d.x * tOf(q) - q.x, linear.p.y + linear.d.y * tOf(q) - q.y) < 1e-6;
    let spot = null;
    const snapped = snapAt(px, py);
    const snappedPoint = snapped.pointId ? byId(snapped.pointId) : null;
    if (snappedPoint && onLine(snappedPoint)) spot = { x: snappedPoint.x, y: snappedPoint.y, t: tOf(snappedPoint) };
    else {
      const projected = projectOnto(item, fromPx(px, py), M);
      if (projected) spot = { x: projected.x, y: projected.y, t: projected.on.t };
    }
    if (!spot) return;
    // Taps far from the line are ignored.
    const [sx, sy] = M.toPx(spot.x, spot.y);
    if (Math.hypot(sx - px, sy - py) > 44) return;
    if (!dashMode.first) { dashMode.first = spot; render(); return; }
    const from = dashMode.first.t;
    dashMode = null;
    if (Math.abs(spot.t - from) < 1e-4) { render(); renderProps(); return; }
    commit(() => { const target = byId(item.id); target.dashes = mergeRanges([...dashRanges(target), [from, spot.t]]); });
  };

  const tap = async (px, py) => {
    if (dashMode) { dashTap(px, py); return; }
    if (tool === 'move' && multi) {
      const hit = hitTest(px, py);
      if (hit) { if (picked.has(hit.id)) picked.delete(hit.id); else picked.add(hit.id); }
      render();
      renderProps();
      return;
    }
    if (tool === 'move') {
      selectedId = hitTest(px, py)?.id ?? null;
      render();
      renderProps();
      return;
    }
    if (tool === 'point') {
      const spot = snapAt(px, py);
      if (spot.pointId) {
        commit(() => { byId(spot.pointId).dot = true; });
      } else {
        commit(() => fig.objects.push({ id: makeId(), type: 'point', x: spot.x, y: spot.y, label: autoLabelsEnabled() ? nextLabel() : '', dot: true, on: spot.on || null }));
      }
      return;
    }
    if (tool === 'text') {
      const spot = snapAt(px, py);
      const value = await promptDialog({ title: S.textPromptTitle, hint: S.textPromptHint, submitLabel: S.add, cancelLabel: S.cancel, dir });
      if (value?.trim()) commit(() => fig.objects.push({ id: makeId(), type: 'text', x: spot.x, y: spot.y, text: value.trim() }));
      return;
    }
    if (tool === 'circle' && pending.length === 1) {
      const center = pending[0];
      const through = pointAt(px, py, { label: false });
      pending = [];
      if (through !== center) commit(() => fig.objects.push({ id: makeId(), type: 'circle', center, through, dashed: false, fill: 'none' }));
      else render();
      return;
    }
    // Physics: wire ends, force arrows and part ends are plain points, never named.
    const physicsTool = tool === 'wire' || tool === 'force' || tool === 'part';
    const id = tool === 'force' && pending.length === 1 ? forceTip(pending[0], px, py) : pointAt(px, py, { label: !physicsTool });
    if (physicsTool) {
      if (pending[pending.length - 1] !== id) pending.push(id);
      if (pending.length === 2) {
        const [a, b] = pending;
        pending = [];
        if (tool === 'wire' && !segmentBetween(a, b)) commit(() => fig.objects.push({ id: makeId(), type: 'segment', a, b, kind: 'segment', dashed: false, ticks: 0, label: '' }));
        else if (tool === 'force') commit(() => fig.objects.push({ id: makeId(), type: 'segment', a, b, kind: 'vector', dashed: false, ticks: 0, label: '', labelAt: 'tip' }));
        else if (tool === 'part') {
          const part = { id: makeId(), type: 'part', part: partKind, a, b, label: '', flip: false };
          commit(() => fig.objects.push(part));
        }
      }
      render();
      return;
    }
    if (tool === 'segment') {
      pending.push(id);
      if (pending.length === 2) {
        const [a, b] = pending;
        pending = [];
        if (a !== b && !segmentBetween(a, b)) commit(() => fig.objects.push({ id: makeId(), type: 'segment', a, b, kind: 'segment', dashed: false, ticks: 0, label: '' }));
      }
    } else if (tool === 'circle') {
      pending = [id];
    } else if (tool === 'angle') {
      if (pending[pending.length - 1] !== id) pending.push(id);
      if (pending.length === 3) {
        const [a, o, b] = pending;
        pending = [];
        if (a !== o && b !== o && a !== b) commit(() => fig.objects.push({ id: makeId(), type: 'angle', a, o, b, arcs: 1, label: '' }));
      }
    } else if (tool === 'polygon') {
      if (pending.length >= 3 && id === pending[0]) {
        const corners = pending;
        pending = [];
        commit(() => {
          const edges = corners.map((a, index) => {
            const b = corners[(index + 1) % corners.length];
            const existing = segmentBetween(a, b);
            if (existing) return existing.id;
            const edge = { id: makeId(), type: 'segment', a, b, kind: 'segment', dashed: false, ticks: 0, label: '' };
            fig.objects.push(edge);
            return edge.id;
          });
          fig.objects.push({ id: makeId(), type: 'polygon', points: corners, edges, fill: 'none' });
        });
      } else if (!pending.includes(id)) pending.push(id);
    }
    render();
  };

  const addFunction = async (existing = null) => {
    const value = await promptDialog({
      title: S.functionTitle, value: existing?.expr || '', hint: S.functionHint, submitLabel: existing ? S.apply : S.add, cancelLabel: S.cancel, dir,
      validate: (text) => { try { compileExpression(text); return ''; } catch { return S.functionError; } },
    });
    if (value == null) return;
    const expr = value.trim().replace(/^\s*y\s*=\s*/i, '');
    if (existing) { commit(() => { byId(existing.id).expr = expr; }); return; }
    const hadAxes = fig.axes.show;
    commit(() => {
      fig.axes.show = true;
      fig.objects.push({ id: makeId(), type: 'function', expr, dashed: false });
    });
    if (!hadAxes) { fitView(); render(); }
  };

  // ----- Properties of the selected shape -----
  const field = (labelText, control) => {
    const wrap = el('label', 'figure-prop');
    wrap.append(el('span', 'figure-prop-label', labelText), control);
    return wrap;
  };
  const textControl = (value, apply, ltr = true) => {
    const input = el('input', 'figure-prop-input');
    input.type = 'text';
    input.value = value || '';
    if (ltr) input.dir = 'ltr';
    input.addEventListener('input', () => liveEdit(() => apply(input.value)));
    input.addEventListener('change', () => { endLiveEdit(); renderProps(); });
    input.addEventListener('blur', endLiveEdit);
    return input;
  };
  // Labels are typed as math, with the app's math keyboard.
  const mathControl = (item, value, apply) => {
    const field = document.createElement('math-field');
    field.className = 'figure-prop-math';
    field.setAttribute('math-virtual-keyboard-policy', 'auto');
    field.setAttribute('smart-fence', '');
    field.dir = 'ltr';
    field.mathModeSpace = '\\,';
    field.value = value || '';
    field.addEventListener('input', () => {
      liveEdit(() => apply(field.value));
    });
    field.addEventListener('change', endLiveEdit);
    field.addEventListener('focusin', () => props.classList.add('is-typing'));
    field.addEventListener('focusout', () => {
      endLiveEdit();
      window.setTimeout(() => { if (!props.contains(document.activeElement)) props.classList.remove('is-typing'); }, 150);
    });
    // Keep the caret inside the label when the arrows reach either end.
    field.addEventListener('move-out', (event) => event.preventDefault());
    return field;
  };
  const selectControl = (value, options, apply) => {
    const select = el('select', 'figure-prop-select');
    for (const [optionValue, optionLabel] of options) {
      const option = el('option', '', optionLabel);
      option.value = optionValue;
      select.append(option);
    }
    select.value = String(value);
    select.addEventListener('change', () => commit(() => apply(select.value)));
    return select;
  };
  const checkControl = (value, apply) => {
    const input = el('input', 'figure-prop-check');
    input.type = 'checkbox';
    input.checked = Boolean(value);
    input.addEventListener('change', () => commit(() => apply(input.checked)));
    return input;
  };

  // Where a label goes: picked from fixed places, so it never runs into the
  // drawing when it grows to the paper's text size. Picking one drops any old
  // hand-moved offset.
  const placeLabel = (id, key, value) => commit(() => {
    const item = byId(id);
    if (!item) return;
    if (value) item[key] = value; else delete item[key];
    delete item.labelOffset;
  });
  // A 3x3 compass for points: eight directions around Auto.
  const compass = (item) => {
    const grid = el('div', 'figure-compass');
    grid.dir = 'ltr';
    const current = LABEL_DIRECTIONS[item.labelPos] ? item.labelPos : '';
    const cells = [['nw', '↖', S.dirNW], ['n', '↑', S.dirN], ['ne', '↗', S.dirNE], ['w', '←', S.dirW], ['', '', S.placeAuto], ['e', '→', S.dirE], ['sw', '↙', S.dirSW], ['s', '↓', S.dirS], ['se', '↘', S.dirSE]];
    for (const [value, glyph, label] of cells) {
      const button = el('button', `figure-compass-button${value ? '' : ' figure-compass-auto'}${value === current ? ' is-selected' : ''}`, value ? glyph : S.placeAuto);
      button.type = 'button';
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(value === current));
      button.addEventListener('click', () => placeLabel(item.id, 'labelPos', value));
      grid.append(button);
    }
    return grid;
  };
  // A row of choices for sides (Auto / Above / Below) and angles (Inside / Outside).
  const segmented = (item, choices) => {
    const row = el('div', 'figure-segmented');
    const current = item.labelSide || '';
    for (const [value, label] of choices) {
      const button = el('button', `figure-segmented-button${value === current ? ' is-selected' : ''}`, label);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(value === current));
      button.addEventListener('click', () => placeLabel(item.id, 'labelSide', value));
      row.append(button);
    }
    return row;
  };
  const placeControl = (item) => {
    if (item.type === 'point') return compass(item);
    if (item.type === 'segment' && item.kind === 'vector' && item.labelAt === 'tip') return null;
    if (item.type === 'segment' || (item.type === 'part' && !partLabelInside(item.part))) return segmented(item, [['', S.placeAuto], ['above', S.placeAbove], ['below', S.placeBelow]]);
    if (item.type === 'angle') return segmented(item, [['', S.placeInside], ['outside', S.placeOutside]]);
    return null;
  };

  const renderProps = () => {
    props.replaceChildren();
    props.classList.toggle('figure-props--multi', multi);
    if (multi) {
      props.hidden = false;
      const count = el('span', 'figure-multi-count', S.selectedCount.replace('{n}', String(picked.size)));
      const all = el('button', 'figure-prop-button', S.selectAll);
      all.type = 'button';
      all.addEventListener('click', () => { for (const item of fig.objects) if (item.type !== 'point' || item.dot || item.label) picked.add(item.id); render(); renderProps(); });
      const remove = el('button', 'figure-prop-delete', S.delete);
      remove.type = 'button';
      remove.disabled = !picked.size;
      remove.addEventListener('click', deletePicked);
      const done = el('button', 'figure-prop-button', S.done);
      done.type = 'button';
      done.addEventListener('click', () => setMulti(false));
      props.append(count, all, remove, done);
      return;
    }
    const item = selectedId ? byId(selectedId) : null;
    if (dashMode && dashMode.segmentId !== item?.id) dashMode = null;
    props.hidden = !item;
    if (!item) return;
    const fills = [['none', S.fillNone], ['light', S.fillLight], ['dark', S.fillDark]];
    if (item.type === 'point') {
      props.append(field(S.label, mathControl(item, item.label, (v) => { byId(item.id).label = v; })), field(S.showDot, checkControl(item.dot, (v) => { byId(item.id).dot = v; })));
      if (item.on) {
        const nameOf = (id) => byId(id)?.label || '';
        const tied = {
          mid: () => `${S.midpointOf} ${nameOf(item.on.a)}${nameOf(item.on.b)}`,
          segment: () => S.onSegment, circle: () => S.onCircle, cross: () => S.intersection, centre: () => S.blockCentre,
        }[item.on.kind]?.() || '';
        const detach = el('button', 'figure-prop-detach', `🔗 ${tied} · ${S.detach}`);
        detach.type = 'button';
        detach.addEventListener('click', () => commit(() => { byId(item.id).on = null; }));
        props.append(detach);
      }
    } else if (item.type === 'segment') {
      props.append(
        field(S.kind, selectControl(item.kind || 'segment', [['segment', S.kindSegment], ['line', S.kindLine], ['ray', S.kindRay], ['vector', S.kindVector]], (v) => { byId(item.id).kind = v; })),
        field(S.ticks, selectControl(item.ticks || 0, [['0', '—'], ['1', '|'], ['2', '||'], ['3', '|||']], (v) => { byId(item.id).ticks = Number(v); })),
        field(S.dashed, checkControl(item.dashed, (v) => { byId(item.id).dashed = v; })),
        field(S.label, mathControl(item, item.label, (v) => { byId(item.id).label = v; })),
      );
      // Dash only a part of the line: tap its two ends on the line.
      if (!item.dashed) {
        const dashing = dashMode?.segmentId === item.id;
        const dashButton = el('button', `figure-prop-button figure-prop-text-button${dashing ? ' is-active' : ''}`, dashing ? S.cancel : S.dashPart);
        dashButton.type = 'button';
        dashButton.addEventListener('click', () => { dashMode = dashing ? null : { segmentId: item.id, first: null }; render(); renderProps(); });
        props.append(dashButton);
        if (dashRanges(item).length && !dashing) {
          const clear = el('button', 'figure-prop-button figure-prop-text-button', S.clearDashes);
          clear.type = 'button';
          clear.addEventListener('click', () => commit(() => { delete byId(item.id).dashes; }));
          props.append(clear);
        }
      }
    } else if (item.type === 'part') {
      const names = PART_NAMES[language === 'en' ? 'en' : 'ar'];
      props.append(
        field(S.kind, selectControl(item.part, PART_KINDS.map((kind) => [kind, names[kind]]), (v) => { byId(item.id).part = v; })),
        field(S.label, mathControl(item, item.label, (v) => { byId(item.id).label = v; })),
      );
      if (partFlips(item.part)) props.append(field(['surface', 'block', 'switchOpen', 'inductor'].includes(item.part) ? S.flipSide : S.flip, checkControl(item.flip, (v) => { byId(item.id).flip = v; })));
      if (item.part === 'block') props.append(field(S.fill, selectControl(item.fill || 'none', fills, (v) => { byId(item.id).fill = v; })));
    } else if (item.type === 'polygon') {
      props.append(field(S.fill, selectControl(item.fill || 'none', fills, (v) => { byId(item.id).fill = v; })));
    } else if (item.type === 'circle') {
      props.append(field(S.dashed, checkControl(item.dashed, (v) => { byId(item.id).dashed = v; })), field(S.fill, selectControl(item.fill || 'none', fills, (v) => { byId(item.id).fill = v; })));
    } else if (item.type === 'angle') {
      props.append(
        field(S.label, mathControl(item, item.label, (v) => { byId(item.id).label = v; })),
        field(S.arcs, selectControl(item.arcs || 1, [['1', '1'], ['2', '2'], ['3', '3']], (v) => { byId(item.id).arcs = Number(v); })),
      );
    } else if (item.type === 'text') {
      props.append(field(S.textValue, textControl(item.text, (v) => { byId(item.id).text = v; })));
    } else if (item.type === 'function') {
      const edit = el('button', 'figure-prop-button', `y = ${item.expr}`);
      edit.type = 'button';
      edit.dir = 'ltr';
      edit.addEventListener('click', () => addFunction(item));
      props.append(edit, field(S.dashed, checkControl(item.dashed, (v) => { byId(item.id).dashed = v; })));
    }
    const place = placeControl(item);
    if (place) {
      // A plain box, not a <label>: tapping the caption must not press a button.
      const wrap = el('div', 'figure-prop figure-prop--place');
      wrap.append(el('span', 'figure-prop-label', S.labelPlace), place);
      props.append(wrap);
    }
    const remove = el('button', 'figure-prop-delete', S.delete);
    remove.type = 'button';
    remove.addEventListener('click', () => {
      const id = selectedId;
      selectedId = null;
      commit(() => removeObject(id));
    });
    props.append(remove);
  };

  // ----- Settings -----
  const openSettings = () => {
    const dialog = el('dialog', 'tabular-list-dialog figure-dialog');
    dialog.dir = dir;
    const form = el('form', 'tabular-list-form figure-settings-form');
    const check = (labelText, value) => {
      const label = el('label', 'figure-settings-check');
      const input = el('input');
      input.type = 'checkbox';
      input.checked = value;
      label.append(input, el('span', '', labelText));
      return [label, input];
    };
    const number = (value) => {
      const input = el('input', 'figure-settings-number');
      input.type = 'number';
      input.step = 'any';
      input.value = String(value);
      input.dir = 'ltr';
      return input;
    };
    const range = (labelText, from, to) => {
      const row = el('div', 'figure-settings-range');
      row.append(el('span', '', labelText), from, el('span', '', S.to), to);
      return row;
    };
    const [snapRow, snapInput] = check(S.snap, fig.snap);
    const [labelsRow, labelsInput] = check(S.autoLabels, autoLabelsEnabled());
    const stepSelect = el('select', 'figure-prop-select');
    for (const value of ['1', '0.5']) { const option = el('option', '', value); option.value = value; stepSelect.append(option); }
    stepSelect.value = String(fig.grid.step);
    const stepRow = el('label', 'figure-settings-row');
    stepRow.append(el('span', '', S.gridStep), stepSelect);
    const [gridRow, gridInput] = check(S.showGrid, fig.grid.show);
    const [axesRow, axesInput] = check(S.axes, fig.axes.show);
    const xmin = number(fig.axes.xmin); const xmax = number(fig.axes.xmax);
    const ymin = number(fig.axes.ymin); const ymax = number(fig.axes.ymax);
    const tick = number(fig.axes.step);
    const tickRow = el('label', 'figure-settings-row');
    tickRow.append(el('span', '', S.tickStep), tick);
    const axesBox = el('div', 'figure-settings-axes');
    axesBox.append(range(S.xFrom, xmin, xmax), range(S.yFrom, ymin, ymax), tickRow);
    const syncAxes = () => { axesBox.hidden = !axesInput.checked; };
    axesInput.addEventListener('change', syncAxes);
    syncAxes();
    const actions = el('div', 'tabular-list-actions');
    const cancel = el('button', '', S.cancel);
    cancel.type = 'button';
    cancel.addEventListener('click', () => dialog.close());
    const submit = el('button', 'tabular-list-submit', S.apply);
    submit.type = 'submit';
    actions.append(cancel, submit);
    form.append(el('strong', '', S.settingsTitle), snapRow, stepRow, labelsRow, gridRow, axesRow, axesBox, actions);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const axesWereShown = fig.axes.show;
      commit(() => {
        fig.snap = snapInput.checked;
        setAutoLabels(labelsInput.checked);
        fig.grid = { show: gridInput.checked, step: stepSelect.value === '0.5' ? 0.5 : 1 };
        fig.axes = normalizeFigure({ axes: { show: axesInput.checked, xmin: xmin.value, xmax: xmax.value, ymin: ymin.value, ymax: ymax.value, step: tick.value } }).axes;
      });
      if (fig.axes.show && !axesWereShown) { fitView(); render(); }
      dialog.close();
    });
    dialog.append(form);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
  };

  // ----- Touch and mouse -----
  const pointers = new Map();
  let gesture = null;
  const local = (event) => {
    const box = svg.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  svg.addEventListener('pointerdown', (event) => {
    svg.setPointerCapture(event.pointerId);
    const [x, y] = local(event);
    pointers.set(event.pointerId, [x, y]);
    if (pointers.size === 2) {
      if (gesture?.type === 'drag') endLiveEdit();
      marquee = null;
      const [[x1, y1], [x2, y2]] = [...pointers.values()];
      const mid = [(x1 + x2) / 2, (y1 + y2) / 2];
      gesture = { type: 'pinch', distance: Math.hypot(x2 - x1, y2 - y1) || 1, s: camera.s, anchor: fromPx(mid[0], mid[1]) };
    } else if (pointers.size === 1) {
      const hit = tool === 'move' && !multi ? hitTest(x, y) : null;
      // Midpoints and crossing points are fixed by their shapes, so they cannot be dragged.
      const movable = hit && (hit.type === 'text' || (hit.type === 'point' && !['mid', 'cross', 'centre'].includes(hit.on?.kind)));
      gesture = { type: 'press', x0: x, y0: y, hit: movable ? hit : null, camera: { ...camera } };
    }
  });
  svg.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    const [x, y] = local(event);
    pointers.set(event.pointerId, [x, y]);
    if (!gesture) return;
    if (gesture.type === 'pinch' && pointers.size >= 2) {
      const [[x1, y1], [x2, y2]] = [...pointers.values()];
      const { W, H } = size();
      camera.s = Math.max(6, Math.min(400, gesture.s * (Math.hypot(x2 - x1, y2 - y1) / gesture.distance)));
      const mid = [(x1 + x2) / 2, (y1 + y2) / 2];
      camera.cx = gesture.anchor.x - (mid[0] - W / 2) / camera.s;
      camera.cy = gesture.anchor.y + (mid[1] - H / 2) / camera.s;
      render();
      return;
    }
    if (gesture.type === 'press' && Math.hypot(x - gesture.x0, y - gesture.y0) > 6) {
      if (gesture.hit) {
        gesture = { type: 'drag', id: gesture.hit.id };
        selectedId = gesture.id;
        liveEditing = false;
        renderProps();
      } else if (multi && !hitTest(gesture.x0, gesture.y0)) {
        gesture = { type: 'box', x0: gesture.x0, y0: gesture.y0 };
      } else {
        gesture = { type: 'pan', x0: gesture.x0, y0: gesture.y0, camera: gesture.camera };
      }
    }
    if (gesture.type === 'box') {
      marquee = [gesture.x0, gesture.y0, x, y];
      render();
      return;
    }
    if (gesture.type === 'drag') {
      const item = byId(gesture.id);
      const tiedTo = item?.on && byId(item.on.segment || item.on.circle);
      if (tiedTo) {
        // A point on a segment or circle slides along it.
        const spot = projectOnto(tiedTo, fromPx(x, y), mapper());
        if (spot) liveEdit(() => { item.on = spot.on; item.x = spot.x; item.y = spot.y; });
      } else if (item) {
        const spot = snapAt(x, y, gesture.id);
        liveEdit(() => {
          item.x = spot.x;
          item.y = spot.y;
          if (item.type === 'point') item.on = spot.on || null;
        });
      }
    } else if (gesture.type === 'pan') {
      camera.cx = gesture.camera.cx - (x - gesture.x0) / camera.s;
      camera.cy = gesture.camera.cy + (y - gesture.y0) / camera.s;
      render();
    }
  });
  const release = (event) => {
    if (!pointers.has(event.pointerId)) return;
    const [x, y] = local(event);
    pointers.delete(event.pointerId);
    if (gesture?.type === 'press' && event.type === 'pointerup') tap(x, y);
    if (gesture?.type === 'drag') endLiveEdit();
    if (gesture?.type === 'box') {
      if (marquee) pickInBox(marquee);
      marquee = null;
      render();
      renderProps();
    }
    if (!pointers.size || gesture?.type === 'pinch') gesture = null;
  };
  svg.addEventListener('pointerup', release);
  svg.addEventListener('pointercancel', release);
  svg.addEventListener('wheel', (event) => {
    event.preventDefault();
    const [x, y] = local(event);
    const anchor = fromPx(x, y);
    const { W, H } = size();
    camera.s = Math.max(6, Math.min(400, camera.s * Math.exp(-event.deltaY * 0.0015)));
    camera.cx = anchor.x - (x - W / 2) / camera.s;
    camera.cy = anchor.y + (y - H / 2) / camera.s;
    render();
  }, { passive: false });
  const onKey = (event) => {
    if (document.querySelector('dialog[open]') || event.target.closest?.('input, select, textarea')) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); }
    else if ((event.key === 'Delete' || event.key === 'Backspace') && multi) deletePicked();
    else if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) { const id = selectedId; selectedId = null; commit(() => removeObject(id)); }
  };
  document.addEventListener('keydown', onKey);
  const resizeObserver = new ResizeObserver(() => render());
  resizeObserver.observe(stage);

  function close() {
    if (!active) return;
    active = null;
    resizeObserver.disconnect();
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('figure-editor-open');
    root.remove();
    onClose(clone());
  }

  active = { close };
  setTool('move');
  requestAnimationFrame(() => { fitView(); render(); });
  loadFigureMath().then(() => { if (active) render(); }).catch(() => {});
  return active;
}
