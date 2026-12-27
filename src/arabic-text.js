// Off: the paper's Arabic font is now Simplified Arabic, which is open enough
// on its own (its tatweel is also very wide). Set to true to bring it back.
const KASHIDA_ENABLED = false;

// Amiri (the paper's earlier Arabic font) joins letters very tightly, and stacks a
// letter on top of a following ح / ج / خ. One tatweel (ـ) between every two
// joined letters opens the words up and keeps every letter on the line.
// It is added only where text is shown; saved text never contains it.
//
// No tatweel where it would break the writing:
//  - after letters that never join the next one (ا أ إ آ د ذ ر ز و ؤ ة ء …),
//    and before ء, which never joins;
//  - inside لا لأ لإ لآ (the lam-alef ligature);
//  - inside الله / لله (the ligature of the name of God);
//  - next to a tatweel already there (one only; a typed ـــ stays as typed).

// Letters that join to the letter after them.
const JOINS_NEXT = 'بتثجحخسشصضطظعغفقكلمنهيئىپچژگکیڤ';
// Letters that join to the letter before them (all but ء).
const JOINS_PREV = 'آأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيٱپچژڤکگی';
const MARKS = '\\u064B-\\u065F\\u0670';
const ALEFS = 'اأإآٱ';

const PAIR = new RegExp(`([${JOINS_NEXT}])([${MARKS}]*)(?=[${JOINS_PREV}])`, 'g');
const TATWEEL_PAIR = new RegExp(`([${JOINS_NEXT}][${MARKS}]*)\\u0640(?=[${JOINS_PREV}])`, 'g');
// The name of God: (ا/ل/ب/ت/ف/و…)لله, with or without its marks.
const ALLAH = new RegExp(`ل[${MARKS}]*ل[${MARKS}]*ه[${MARKS}]*(?![${JOINS_PREV}ء])`, 'g');

export function addKashida(text) {
  const value = String(text ?? '');
  if (!KASHIDA_ENABLED) return value;
  // Positions inside الله / لله where no tatweel may go.
  const blocked = new Set();
  for (const match of value.matchAll(ALLAH)) {
    for (let i = match.index; i < match.index + match[0].length - 1; i += 1) blocked.add(i);
  }
  return value.replace(PAIR, (whole, letter, marks, offset) => {
    const next = value[offset + whole.length];
    if (letter === 'ل' && ALEFS.includes(next)) return whole;
    if (blocked.has(offset)) return whole;
    return `${letter}${marks}\u0640`;
  });
}

export function removeKashida(text) {
  return String(text ?? '').replace(TATWEEL_PAIR, '$1');
}

// For text being edited: the same result whatever was there before.
export function normalizeKashida(text) {
  return addKashida(removeKashida(text));
}

// Where a kashida (tatweel) may go in a line of text, for stretching a poem's
// half-line to a set width. Same rules as above (never after a non-joining
// letter, inside لا or الله, or before ء). Returns { at, word, score }: `at`
// is the index to insert at (after the letter and its marks); a higher
// score is a better place (letters that stretch well, near the word's end).
const STRETCHES_WELL = 'سشصضطظفقكبتثنيئلعغهحجخ';
export function kashidaCandidates(text) {
  const value = String(text ?? '');
  const blocked = new Set();
  for (const match of value.matchAll(ALLAH)) {
    for (let i = match.index; i < match.index + match[0].length - 1; i += 1) blocked.add(i);
  }
  const candidates = [];
  let word = 0;
  const wordOf = [];
  for (let i = 0; i < value.length; i += 1) {
    if (value[i] === ' ') { if (i && value[i - 1] !== ' ') word += 1; }
    wordOf[i] = word;
  }
  // Letters in each word (short words like قم or من are stretched only as a last resort).
  const lettersInWord = [];
  for (let i = 0; i < value.length; i += 1) {
    if (/[\u0621-\u064A\u0671-\u06D3]/.test(value[i])) lettersInWord[wordOf[i]] = (lettersInWord[wordOf[i]] || 0) + 1;
  }
  for (const match of value.matchAll(PAIR)) {
    const offset = match.index;
    const letter = match[1];
    const at = offset + match[0].length;
    const next = value[at];
    if (letter === 'ل' && ALEFS.includes(next)) continue;
    if (blocked.has(offset) || value[at] === '\u0640' || value[offset - 1] === '\u0640') continue;
    // Is the next letter the word's last one? (Stretching before the last letter reads best.)
    let rest = at + 1;
    while (rest < value.length && new RegExp(`[${MARKS}]`).test(value[rest])) rest += 1;
    const beforeLast = rest >= value.length || /[\s.,،؛:!?؟)»﴾]/.test(value[rest]);
    const score = (STRETCHES_WELL.includes(letter) ? 2 : 1) + (beforeLast ? 1.5 : 0);
    candidates.push({ at, word: wordOf[offset], score, short: (lettersInWord[wordOf[offset]] || 0) < 3 });
  }
  return candidates;
}

// `text` with tatweels added: `counts` maps an insert index to how many.
export function insertKashidas(text, counts) {
  const value = String(text ?? '');
  let out = '';
  for (let i = 0; i <= value.length; i += 1) {
    if (counts.has(i)) out += '\u0640'.repeat(counts.get(i));
    if (i < value.length) out += value[i];
  }
  return out;
}
