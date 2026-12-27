// Line icons (Lucide, ISC licence). Only the icons imported here end up in the app.
import {
  createElement, Plus, ArrowLeft, ArrowRight, SlidersHorizontal, Eye, FileDown, EllipsisVertical, Trash2, Copy,
  FileText, Shapes, Languages, Search, X, ListOrdered, ImagePlus, Table2, Bold, Italic, Underline, Baseline, Sigma,
  SquareSigma, ArrowUp, ArrowDown, Undo2, Redo2, Scan, Check, CircleAlert, MousePointer2, Dot, Slash, Triangle,
  Circle, Type, ChartSpline, Download, Settings2, LoaderCircle, Award, Pencil, CornerDownLeft, ZoomIn, ZoomOut,
  Atom, Cable, MoveUpRight, CircuitBoard, SquareDashedMousePointer, RefreshCw, Heading, BookOpenText, Feather,
} from 'lucide';

// Not in Lucide: an angle (two arms and an arc).
const Angle = [['path', { d: 'M4 20h16' }], ['path', { d: 'M4 20 14 5' }], ['path', { d: 'M11 20a7 7 0 0 0-2.6-5.4' }]];

const ICONS = {
  heading: Heading, quran: BookOpenText, poem: Feather,
  plus: Plus, back: ArrowLeft, forward: ArrowRight, settings: SlidersHorizontal, preview: Eye, savePdf: FileDown,
  more: EllipsisVertical, delete: Trash2, copy: Copy, test: FileText, figures: Shapes, language: Languages, search: Search,
  close: X, list: ListOrdered, image: ImagePlus, table: Table2, bold: Bold, italic: Italic, underline: Underline,
  color: Baseline, inlineMath: Sigma, displayMath: SquareSigma, up: ArrowUp, down: ArrowDown, undo: Undo2, redo: Redo2,
  fit: Scan, check: Check, alert: CircleAlert, select: MousePointer2, point: Dot, segment: Slash, polygon: Triangle,
  circle: Circle, text: Type, graph: ChartSpline, download: Download, gear: Settings2, spinner: LoaderCircle,
  marks: Award, rename: Pencil, enter: CornerDownLeft, angle: Angle, zoomIn: ZoomIn, zoomOut: ZoomOut,
  physics: Atom, wire: Cable, force: MoveUpRight, part: CircuitBoard, multiSelect: SquareDashedMousePointer,
  update: RefreshCw,
  // Plain directions, never mirrored (used by the label arrows).
  left: ArrowLeft, right: ArrowRight,
};

// Icons that point somewhere are mirrored in right-to-left layouts.
const MIRRORED = new Set(['back', 'forward', 'enter', 'undo', 'redo']);

export function icon(name, { size = 22, strokeWidth = 1.9, className = '' } = {}) {
  const svg = createElement(ICONS[name] || Circle, { width: size, height: size, 'stroke-width': strokeWidth });
  svg.classList.add('icon');
  if (MIRRORED.has(name)) svg.classList.add('icon--mirror');
  if (className) svg.classList.add(...className.split(' '));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  return svg;
}

// Fill every <span data-icon="name"> placeholder in the page.
export function hydrateIcons(root = document) {
  for (const slot of root.querySelectorAll('[data-icon]')) {
    if (slot.firstElementChild?.classList.contains('icon')) continue;
    slot.replaceChildren(icon(slot.dataset.icon, { size: Number(slot.dataset.iconSize) || 22 }));
  }
}
