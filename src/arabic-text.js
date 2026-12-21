// Amiri (the paper's Arabic font) joins letters very tightly, and stacks a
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
