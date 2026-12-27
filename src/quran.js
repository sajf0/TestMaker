// Quran verses for questions, in the Madinah Mushaf font (KFGQPC Uthmanic
// Script HAFS). The text is the Tanzil Quran Text (Uthmani), used verbatim as
// its licence requires: (C) Tanzil Project, https://tanzil.net
import quranTextUrl from './assets/quran/quran-uthmani.txt?url';
import { SURAHS } from './quran-surahs.js';

export { SURAHS };

let versesPromise = null;

// All 6236 verses, keyed "surah:verse". Loaded once, the first time it is needed.
export function loadQuran() {
  if (!versesPromise) {
    versesPromise = fetch(quranTextUrl)
      .then((response) => {
        if (!response.ok) throw new Error(`Quran text ${response.status}`);
        return response.text();
      })
      .then((text) => {
        const verses = new Map();
        for (const line of text.split('\n')) {
          const match = /^(\d+)\|(\d+)\|(.+)$/.exec(line.trim());
          if (match) verses.set(`${match[1]}:${match[2]}`, match[3]);
        }
        return verses;
      })
      .catch((error) => {
        versesPromise = null;
        throw error;
      });
  }
  return versesPromise;
}

const toArabicIndic = (value) => String(value).replace(/[0-9]/g, (digit) => String.fromCharCode(0x0660 + Number(digit)));

// The file puts the basmala before verse 1 of every surah (but at-Tawbah).
// It is not part of the verse (except in al-Fatihah), so a quote leaves it out.
function verseForQuote(verses, surah, verse) {
  let text = verses.get(`${surah}:${verse}`) || '';
  if (verse === 1 && surah !== 1) {
    const basmala = verses.get('1:1');
    if (basmala && text.startsWith(`${basmala} `)) text = text.slice(basmala.length + 1);
  }
  // A hizb-quarter sign (۞) at the start of a verse marks the Mushaf's
  // divisions, not the verse; it is left out of a quote.
  return text.replace(/^\u06DE\s*/, '');
}

const PAUSE_MARK = /^[\u06D6-\u06DC\u06E9]$/;

// The words of verses from..to, for choosing part of a verse. A pause mark
// (ۖ ۗ ۚ …) belongs to the word before it. `last` marks a verse's last word.
export function verseWords(verses, surah, from, to) {
  const words = [];
  for (let verse = from; verse <= to; verse += 1) {
    const start = words.length;
    for (const token of verseForQuote(verses, surah, verse).split(' ').filter(Boolean)) {
      if (PAUSE_MARK.test(token) && words.length > start) words[words.length - 1].text += ` ${token}`;
      else words.push({ verse, text: token, last: false });
    }
    if (words.length > start) words[words.length - 1].last = true;
  }
  return words;
}

// Words start..end as a quote. A verse's number (drawn inside the verse-end
// ornament by the font) follows its last word, so a quote that stops in the
// middle of a verse has no number, as on exam papers.
export function quoteWords(words, start = 0, end = words.length - 1) {
  const parts = [];
  for (let index = Math.max(0, start); index <= Math.min(end, words.length - 1); index += 1) {
    parts.push(words[index].text);
    if (words[index].last) parts.push(toArabicIndic(words[index].verse));
  }
  return parts.join(' ');
}

// Whole verses from..to, each followed by its number.
export function quoteVerses(verses, surah, from, to) {
  return quoteWords(verseWords(verses, surah, from, to));
}

export function quranReference(surah, from, to, partial = false) {
  const name = SURAHS[surah - 1]?.[0] || '';
  return `${name} ${toArabicIndic(from)}${to > from ? `-${toArabicIndic(to)}` : ''}${partial ? ' (جزء)' : ''}`;
}

const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

// How a quote is saved in a question (the reference and the exact text).
export function quranSavedMarkup(ref, text) {
  return `<span class="quran-verse" data-ref="${escape(ref)}">${escape(text)}</span>`;
}

// A pause mark (ۖ ۗ ۚ …), sajdah sign or verse number stays on the same line
// as the word before it. Only the layout changes: the text is kept exactly.
const KEEP_WITH_WORD = /\S+(?: (?:[\u06D6-\u06DC\u06E9]|[\u0660-\u0669]+))+/g;
export function quranTextMarkup(text) {
  const value = String(text ?? '');
  let html = '';
  let cursor = 0;
  for (const match of value.matchAll(KEEP_WITH_WORD)) {
    html += escape(value.slice(cursor, match.index));
    html += `<span class="quran-keep">${escape(match[0])}</span>`;
    cursor = match.index + match[0].length;
  }
  return html + escape(value.slice(cursor));
}

// How a quote is shown on the paper: ﴿ text ﴾, the brackets in the paper font.
export function quranPaperMarkup(text) {
  return `<span class="paper-quran" dir="rtl"><span class="quran-bracket">\uFD3F</span><span class="quran-text">${quranTextMarkup(text)}</span><span class="quran-bracket">\uFD3E</span></span>`;
}

// "24:35-35" (whole verses) or "24:35-35/w2-6" (words 2..6 of them) → parts.
export function parseQuranRef(ref) {
  const match = /^(\d+):(\d+)-(\d+)(?:\/w(\d+)-(\d+))?$/.exec(String(ref || ''));
  if (!match) return null;
  return {
    surah: Number(match[1]), from: Number(match[2]), to: Number(match[3]),
    partial: match[4] !== undefined, start: Number(match[4] ?? 0), end: Number(match[5] ?? 0),
  };
}
