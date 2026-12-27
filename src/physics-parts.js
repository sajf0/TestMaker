// Physics parts for the figure editor: circuit symbols and mechanics pieces.
// Every part lies between two points (its ends), like a line, so it snaps,
// drags and deletes like any other shape. Each one is drawn flat in its own
// frame (x along the part, y across it) and then turned to lie between its ends.

export const PART_GROUPS = [
  ['circuit', ['cell', 'battery', 'resistor', 'resistorBox', 'rheostat', 'bulb', 'switchOpen', 'switchClosed', 'ammeter', 'voltmeter', 'galvanometer', 'capacitor', 'inductor', 'diode', 'acSource']],
  ['mechanics', ['block', 'surface', 'spring']],
];
export const PART_KINDS = PART_GROUPS.flatMap(([, kinds]) => kinds);

export const PART_NAMES = {
  ar: {
    cell: 'خلية', battery: 'بطارية', resistor: 'مقاومة', resistorBox: 'مقاومة (مستطيل)', rheostat: 'مقاومة متغيرة',
    bulb: 'مصباح', switchOpen: 'مفتاح مفتوح', switchClosed: 'مفتاح مغلق', ammeter: 'أميتر', voltmeter: 'فولتميتر',
    galvanometer: 'كلفانوميتر', capacitor: 'متسعة', inductor: 'محث', diode: 'ثنائي', acSource: 'مصدر متناوب',
    block: 'جسم', surface: 'سطح', spring: 'نابض',
  },
  en: {
    cell: 'Cell', battery: 'Battery', resistor: 'Resistor', resistorBox: 'Resistor (box)', rheostat: 'Variable resistor',
    bulb: 'Bulb', switchOpen: 'Open switch', switchClosed: 'Closed switch', ammeter: 'Ammeter', voltmeter: 'Voltmeter',
    galvanometer: 'Galvanometer', capacitor: 'Capacitor', inductor: 'Inductor', diode: 'Diode', acSource: 'AC source',
    block: 'Block', surface: 'Surface', spring: 'Spring',
  },
};

// What "flip" does to each part: x turns its direction round (battery
// polarity, diode), y moves it to the other side of its line (hatching, block).
const FLIP_AXIS = {
  cell: 'x', battery: 'x', diode: 'x', rheostat: 'x',
  surface: 'y', block: 'y', switchOpen: 'y', inductor: 'y',
};
export const partFlips = (kind) => Boolean(FLIP_AXIS[kind]);
// The block's name goes inside it; every other part is labelled beside it.
export const partLabelInside = (kind) => kind === 'block';

const r2 = (value) => Math.round(value * 100) / 100;

// Parts with a side (a block, hatching, a switch blade) start on the natural
// one whichever way they were drawn: blocks and blades up the page, hatching
// down. Drawn right to left (or downward), the side is swapped back.
const backwards = (a, b) => {
  const dx = b[0] - a[0]; const dy = b[1] - a[1];
  return Math.abs(dx) > 1e-6 ? dx < 0 : dy > 0;
};
const sideFlipped = (kind, a, b, flip) => (FLIP_AXIS[kind] === 'y' ? Boolean(flip) !== backwards(a, b) : Boolean(flip));

// The block's four corners (y down), for bounds and tapping: it stands on the
// line a-b, as tall as 3/4 of its width, on the side picked by "flip".
export function blockCorners(a, b, flip = false) {
  const dx = b[0] - a[0]; const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy) || 1;
  const height = length * 0.75;
  // Frame y (across) in these coordinates is (-dy, dx) / length; the block is on -y.
  const side = sideFlipped('block', a, b, flip) ? 1 : -1;
  const nx = (-dy / length) * side * height; const ny = (dx / length) * side * height;
  return [a, b, [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]];
}

// Draws a part between a and b (pixels, y down). s is pixels per grid unit.
// Returns the SVG, an upright letter to write in it (meters), the label's
// distance from the line, and where a label inside it goes.
export function partSvg(kind, a, b, { s = 40, ink = '#111', flip = false, fill = 'none', strokeWidth = 2 } = {}) {
  const dx = b[0] - a[0]; const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  if (L < 1) return { svg: '', letter: null, reach: 0, reachToward: () => 0, inside: [a[0], a[1]] };
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const cx = (a[0] + b[0]) / 2; const cy = (a[1] + b[1]) / 2;
  const axis = sideFlipped(kind, a, b, flip) ? FLIP_AXIS[kind] : '';
  // Frame point -> picture point.
  const cos = dx / L; const sin = dy / L;
  const toPicture = (x, y) => {
    const fx = axis === 'x' ? -x : x; const fy = axis === 'y' ? -y : y;
    return [cx + fx * cos - fy * sin, cy + fx * sin + fy * cos];
  };

  const h = s * 0.28; // half the height of most symbols
  const body = (wanted) => Math.min(L * 0.72, wanted); // symbol length, leaving some wire
  const half = L / 2;
  const paths = [];
  const lead = (inner) => { if (inner < half) paths.push(`M${r2(-half)} 0H${r2(-inner)}M${r2(inner)} 0H${r2(half)}`); };
  const zigzag = (length, amplitude, teeth) => {
    let d = `M${r2(-length / 2)} 0`;
    for (let i = 1; i < teeth * 2; i += 2) d += `L${r2(-length / 2 + (i * length) / (teeth * 2))} ${r2(((i % 4 === 1) ? -1 : 1) * amplitude)}`;
    return `${d}L${r2(length / 2)} 0`;
  };
  const extra = []; // shapes with their own stroke or fill
  let letter = null;
  let reach = h;
  let lo = null; let hi = null; // how far the part goes each side of its line, if not the same
  let inside = [cx, cy];

  switch (kind) {
    case 'resistor': case 'rheostat': {
      const B = body(s * 1.2);
      lead(B / 2);
      paths.push(zigzag(B, h * 0.75, 6));
      reach = h * 0.75;
      if (kind === 'rheostat') {
        const from = [-B * 0.42, h * 1.45]; const to = [B * 0.42, -h * 1.45];
        paths.push(`M${r2(from[0])} ${r2(from[1])}L${r2(to[0])} ${r2(to[1])}`);
        const ux = to[0] - from[0]; const uy = to[1] - from[1]; const ul = Math.hypot(ux, uy);
        const k = h * 0.7; const bx = to[0] - (ux / ul) * k; const by = to[1] - (uy / ul) * k;
        extra.push(`<path d="M${r2(to[0])} ${r2(to[1])}L${r2(bx - (uy / ul) * k * 0.45)} ${r2(by + (ux / ul) * k * 0.45)}L${r2(bx + (uy / ul) * k * 0.45)} ${r2(by - (ux / ul) * k * 0.45)}Z" fill="${ink}" stroke="none"/>`);
        reach = h * 1.45;
      }
      break;
    }
    case 'resistorBox': {
      const B = body(s * 1.1);
      lead(B / 2);
      paths.push(`M${r2(-B / 2)} ${r2(-h * 0.55)}H${r2(B / 2)}V${r2(h * 0.55)}H${r2(-B / 2)}Z`);
      reach = h * 0.55;
      break;
    }
    case 'cell': case 'battery': {
      // Long thin plate (+) and short thick plate (−), repeated for a battery.
      const gap = Math.min(h * 0.7, L * 0.2);
      const plates = kind === 'cell' ? [-0.5, 0.5] : [-1.5, -0.5, 0.5, 1.5];
      const B = gap * (plates.length - 1);
      lead(B / 2);
      plates.forEach((position, index) => {
        const x = position * gap;
        const tall = index % 2 === 0;
        const y = tall ? h * 1.3 : h * 0.65;
        extra.push(`<path d="M${r2(x)} ${r2(-y)}V${r2(y)}" stroke="${ink}" stroke-width="${tall ? strokeWidth : strokeWidth * 2.2}" fill="none"/>`);
      });
      reach = h * 1.3;
      break;
    }
    case 'bulb': {
      const r = Math.min(h * 1.3, L * 0.3);
      lead(r);
      paths.push(`M${r2(-r)} 0A${r2(r)} ${r2(r)} 0 1 0 ${r2(r)} 0A${r2(r)} ${r2(r)} 0 1 0 ${r2(-r)} 0Z`);
      const k = r * 0.707;
      paths.push(`M${r2(-k)} ${r2(-k)}L${r2(k)} ${r2(k)}M${r2(-k)} ${r2(k)}L${r2(k)} ${r2(-k)}`);
      reach = r;
      break;
    }
    case 'ammeter': case 'voltmeter': case 'galvanometer': case 'acSource': {
      const r = Math.min(h * 1.45, L * 0.3);
      lead(r);
      paths.push(`M${r2(-r)} 0A${r2(r)} ${r2(r)} 0 1 0 ${r2(r)} 0A${r2(r)} ${r2(r)} 0 1 0 ${r2(-r)} 0Z`);
      if (kind === 'acSource') {
        const w = r * 0.62;
        paths.push(`M${r2(-w)} 0C${r2(-w * 0.6)} ${r2(-w * 1.1)} ${r2(-w * 0.4)} ${r2(-w * 1.1)} 0 0S${r2(w * 0.6)} ${r2(w * 1.1)} ${r2(w)} 0`);
      } else {
        letter = { at: [cx, cy], text: { ammeter: 'A', voltmeter: 'V', galvanometer: 'G' }[kind], size: r * 1.25 };
      }
      reach = r;
      break;
    }
    case 'switchOpen': case 'switchClosed': {
      const B = body(s * 1.1);
      lead(B / 2);
      const open = kind === 'switchOpen';
      const tip = open ? [-B / 2 + B * Math.cos(Math.PI / 7), -B * Math.sin(Math.PI / 7)] : [B / 2, 0];
      paths.push(`M${r2(-B / 2)} 0L${r2(tip[0])} ${r2(tip[1])}`);
      const dot = Math.max(2.2, h * 0.22);
      for (const x of [-B / 2, B / 2]) extra.push(`<circle cx="${r2(x)}" cy="0" r="${r2(dot)}" fill="#fff" stroke="${ink}" stroke-width="${strokeWidth * 0.8}"/>`);
      reach = dot;
      if (open) { lo = B * Math.sin(Math.PI / 7); hi = dot; }
      break;
    }
    case 'capacitor': {
      const gap = Math.min(h * 0.6, L * 0.2);
      lead(gap / 2);
      paths.push(`M${r2(-gap / 2)} ${r2(-h * 1.25)}V${r2(h * 1.25)}M${r2(gap / 2)} ${r2(-h * 1.25)}V${r2(h * 1.25)}`);
      reach = h * 1.25;
      break;
    }
    case 'inductor': {
      const B = body(s * 1.3);
      lead(B / 2);
      const turns = 4;
      const r = B / (turns * 2);
      let d = `M${r2(-B / 2)} 0`;
      for (let i = 0; i < turns; i += 1) d += `A${r2(r)} ${r2(r)} 0 0 1 ${r2(-B / 2 + (i + 1) * 2 * r)} 0`;
      paths.push(d);
      reach = r; lo = r; hi = 1;
      break;
    }
    case 'diode': {
      const B = body(s * 0.7);
      lead(B / 2);
      paths.push(`M${r2(-B / 2)} ${r2(-h)}L${r2(B / 2)} 0L${r2(-B / 2)} ${r2(h)}ZM${r2(B / 2)} ${r2(-h)}V${r2(h)}`);
      reach = h;
      break;
    }
    case 'spring': {
      const B = L * 0.8;
      lead(B / 2);
      const teeth = Math.max(5, Math.round(B / (h * 0.55)));
      paths.push(zigzag(B, h * 0.8, teeth));
      reach = h * 0.8;
      break;
    }
    case 'surface': {
      // The line, with short slanted hatching on one side (the ground, a wall or a ceiling).
      paths.push(`M${r2(-half)} 0H${r2(half)}`);
      const step = Math.max(6, s * 0.22);
      const k = step * 0.85;
      let d = '';
      for (let x = -half + step * 0.6; x <= half + 0.01; x += step) d += `M${r2(x)} 0L${r2(x - k)} ${r2(k)}`;
      extra.push(`<path d="${d}" stroke="${ink}" stroke-width="${strokeWidth * 0.6}" stroke-linecap="round" fill="none"/>`);
      reach = 2; lo = 2; hi = step * 0.85;
      break;
    }
    case 'block': {
      const H = L * 0.75;
      extra.push(`<path d="M${r2(-half)} 0H${r2(half)}V${r2(-H)}H${r2(-half)}Z" stroke="${ink}" stroke-width="${strokeWidth}" stroke-linejoin="round" fill="${fill}"/>`);
      inside = toPicture(0, -H / 2);
      reach = 2; lo = H; hi = 2;
      break;
    }
    default:
      paths.push(`M${r2(-half)} 0H${r2(half)}`);
  }

  const flipTransform = axis === 'x' ? ' scale(-1 1)' : axis === 'y' ? ' scale(1 -1)' : '';
  const svg = `<g transform="translate(${r2(cx)} ${r2(cy)}) rotate(${r2(angle)})${flipTransform}">`
    + (paths.length ? `<path d="${paths.join('')}" stroke="${ink}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` : '')
    + `${extra.join('')}</g>`;
  // How far the part reaches from its line toward the picture direction (nx, ny).
  const reachToward = (nx, ny) => {
    if (lo === null) return reach;
    // The frame's +y in the picture, after any flip.
    const sign = axis === 'y' ? -1 : 1;
    const along = (-sin * nx + cos * ny) * sign;
    return along >= 0 ? hi : lo;
  };
  return { svg, letter, reach, reachToward, inside };
}

// A small picture of a part for the parts palette.
export function partPreviewSvg(kind, ink = 'currentColor') {
  const tall = kind === 'block';
  const { svg, letter } = partSvg(kind, tall ? [8, 27] : [3, 16], tall ? [36, 27] : [41, 16], { s: 26, ink, strokeWidth: 1.6, fill: 'none' });
  const text = letter ? `<text x="${letter.at[0]}" y="${letter.at[1]}" font-family="'Paper Serif', 'Paper Arabic', serif" font-size="${letter.size}" text-anchor="middle" dominant-baseline="central" fill="${ink}">${letter.text}</text>` : '';
  return `<svg viewBox="0 0 44 32" width="44" height="32" aria-hidden="true">${svg}${text}</svg>`;
}
