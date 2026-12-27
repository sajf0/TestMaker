// Poems in questions: each line (بيت) has its first half (صدر) on the right and
// its second half (عجز) on the left. Every half is stretched to the width of
// the longest one with kashida (ـ), so both columns have straight edges, as in
// printed poetry. The tatweels are added only where the poem is shown; the
// saved text never has them.
import { kashidaCandidates, insertKashidas } from './arabic-text.js';

const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

// { lines: [[sadr, ajuz], …], poet } ← a saved poem element.
export function readPoem(node) {
  const lines = [...node.querySelectorAll('.poem-line')].map((line) => [
    line.querySelector('.poem-sadr')?.textContent.trim() || '',
    line.querySelector('.poem-ajuz')?.textContent.trim() || '',
  ]).filter(([sadr, ajuz]) => sadr || ajuz);
  return { lines, poet: (node.dataset.poet || '').trim() };
}

// How a poem is saved in a question.
export function poemSavedMarkup(poem) {
  const lines = poem.lines.map(([sadr, ajuz]) =>
    `<p class="poem-line"><span class="poem-sadr">${escape(sadr)}</span><span class="poem-ajuz">${escape(ajuz)}</span></p>`).join('');
  return `<div class="poem"${poem.poet ? ` data-poet="${escape(poem.poet)}"` : ''}>${lines}</div>`;
}

// Does the poem come right after text on the same line (e.g. "قال الشاعر:")?
// Then its first line continues that line; otherwise it is centred on its own.
export function poemFollowsText(node) {
  let previous = node.previousSibling;
  while (previous && previous.nodeType === 3 && !previous.textContent.replace(/[\u200B\s]/g, '')) {
    if (/\n/.test(previous.textContent)) return false;
    previous = previous.previousSibling;
  }
  if (!previous) return false;
  if (previous.nodeType === 3) return true;
  if (previous.nodeType !== 1) return false;
  return !previous.matches('br, div, p, ol, ul, table, .poem-block, .question-equation-wrap:has(.question-math-display)');
}

// Is there text (or other inline content) right after the poem, on its line?
// That text belongs on a new line under the poem.
export function textFollowsPoem(node) {
  let next = node.nextSibling;
  while (next && next.nodeType === 3 && !next.textContent.replace(/[\u200B\s]/g, '')) next = next.nextSibling;
  if (!next) return false;
  if (next.nodeType === 3) return true;
  return next.nodeType === 1 && !next.matches('br, div, p, ol, ul, table');
}

// How a poem is shown (paper and editor). The halves are justified later by justifyPoems().
export function poemMarkup(poem, inline = false) {
  const lines = poem.lines.map(([sadr, ajuz]) =>
    `<div class="poem-line"><span class="poem-half poem-sadr" data-text="${escape(sadr)}">${escape(sadr)}</span><span class="poem-gap" aria-hidden="true"></span><span class="poem-half poem-ajuz" data-text="${escape(ajuz)}">${escape(ajuz)}</span></div>`).join('');
  const poet = poem.poet ? `<div class="poem-poet">(${escape(poem.poet)})</div>` : '';
  return `<div class="paper-poem${inline ? ' paper-poem--inline' : ''}" dir="rtl">${lines}${poet}</div>`;
}

// The CSS a poem needs (paper and editor).
export const POEM_CSS = `
.paper-poem { display: block; width: fit-content; max-width: 100%; margin: .2em auto; direction: rtl; }
.paper-poem .poem-line { display: flex; flex-direction: row; justify-content: center; align-items: baseline; padding-block: .14em; break-inside: avoid; }
.paper-poem .poem-half { display: inline-block; white-space: nowrap; text-align: justify; text-align-last: justify; }
.paper-poem .poem-gap { flex: none; width: 2.2em; }
.paper-poem .poem-poet { margin-top: .1em; text-align: left; }
/* After text on the same line: the first line of the poem continues that line
   (it sits on the text's baseline) and the other lines line up under it. */
.paper-poem--inline { display: inline-flex; flex-direction: column; width: auto; margin: 0; margin-inline-start: .8em; vertical-align: baseline; }
/* Too narrow for two columns: each line on two rows, the second half set in. */
.paper-poem--stacked .poem-line { flex-direction: column; align-items: stretch; }
.paper-poem--stacked .poem-gap { display: none; }
.paper-poem--stacked .poem-ajuz { align-self: flex-end; }
.paper-poem--stacked .poem-half { white-space: normal; }
`;

// Stretch every half-line of the poems under `root` to the same width.
export function justifyPoems(root) {
  for (const poem of root.querySelectorAll('.paper-poem')) justifyPoem(poem);
}

function justifyPoem(poem) {
  const halves = [...poem.querySelectorAll('.poem-half')];
  if (!halves.length) return;
  // Start from the plain text, at its natural width.
  poem.classList.remove('paper-poem--stacked');
  for (const half of halves) {
    half.textContent = half.dataset.text ?? half.textContent;
    half.style.width = '';
  }
  const widthOf = (half) => half.getBoundingClientRect().width;
  const target = Math.ceil(Math.max(...halves.map(widthOf)));
  if (!target) return;
  const gap = poem.querySelector('.poem-gap')?.getBoundingClientRect().width || 0;
  // The width of the nearest block around the poem (a poem after text sits inside an inline span).
  let box = poem.parentElement;
  const view = poem.ownerDocument.defaultView;
  while (box && view.getComputedStyle(box).display.startsWith('inline')) box = box.parentElement;
  const available = box?.getBoundingClientRect().width || Infinity;
  const stacked = target * 2 + gap > available;
  if (stacked) {
    poem.classList.add('paper-poem--stacked');
    // A half wider than the column wraps; no stretching then.
    if (target > available) return;
  }
  // The width one tatweel adds, measured in this font.
  const probe = poem.ownerDocument.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
  probe.textContent = 'ـــــــــــــــــــ';
  poem.append(probe);
  const tatweel = probe.getBoundingClientRect().width / 10;
  probe.remove();
  if (!(tatweel > 0)) return;
  for (const half of halves) {
    const text = half.dataset.text ?? '';
    let width = widthOf(half);
    const candidates = kashidaCandidates(text);
    if (candidates.length && target - width >= tatweel * 0.9) {
      let count = Math.floor((target - width) / tatweel);
      const counts = stretch(candidates, count);
      half.textContent = insertKashidas(text, counts);
      width = widthOf(half);
      // Shaping can make a tatweel a little wider or narrower: take them back one by one if too wide.
      while (width > target + 0.5 && count > 0) {
        count -= 1;
        half.textContent = insertKashidas(text, stretch(candidates, count));
        width = widthOf(half);
      }
    }
    // The last small gap: the half takes the full width and its spaces widen (text-align-last: justify).
    half.style.width = `${target}px`;
  }
}

// Spread `count` tatweels over the candidate places: the best places first,
// at most one per word until every word has one, then round again (so no word
// is stretched much more than the others).
function stretch(candidates, count) {
  const counts = new Map();
  if (count <= 0) return counts;
  const byWord = new Map();
  for (const candidate of candidates) {
    const best = byWord.get(candidate.word);
    if (!best || candidate.score > best.score || (candidate.score === best.score && candidate.at > best.at)) byWord.set(candidate.word, candidate);
  }
  // Longer words first; short ones (قم، من) only when the long words already have one each.
  const best = (a, b) => b.score - a.score || a.word - b.word;
  const long = [...byWord.values()].filter((candidate) => !candidate.short).sort(best);
  const short = [...byWord.values()].filter((candidate) => candidate.short).sort(best);
  const rounds = [];
  for (let placed = 0; placed < count; placed += 1) {
    const round = Math.floor(placed / Math.max(1, long.length));
    // Round 1 uses only long words; later rounds add the short ones too.
    const pool = long.length && (round === 0 || !short.length) ? long : [...long, ...short];
    rounds.push(pool[(placed - (round && pool !== long ? long.length : 0)) % pool.length]);
  }
  for (const candidate of rounds) counts.set(candidate.at, (counts.get(candidate.at) || 0) + 1);
  return counts;
}
