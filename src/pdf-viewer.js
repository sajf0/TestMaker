import { icon } from './icons.js';
// Full-screen viewer for the real generated PDF, drawn with pdf.js.
// Pages fit the screen width by default; pinch or use the buttons to zoom.

const MIN_ZOOM = 0.5; // relative to fit-to-width
const MAX_ZOOM = 5;

let pdfjsPromise = null;
function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist/legacy/build/pdf.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjs, worker]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    });
    pdfjsPromise.catch(() => { pdfjsPromise = null; });
  }
  return pdfjsPromise;
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

let viewer = null;

export function isPdfViewerOpen() {
  return Boolean(viewer);
}

export function closePdfViewer() {
  if (!viewer) return;
  const { overlay, pdf, onKey, onResize } = viewer;
  viewer = null;
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('resize', onResize);
  overlay.remove();
  document.documentElement.classList.remove('pdf-viewer-open');
  pdf?.destroy();
}

// strings: { close, zoomIn, zoomOut, fitWidth, page }
export async function openPdfViewer({ base64, title, strings, direction = 'ltr' }) {
  closePdfViewer();
  const pdfjs = await loadPdfjs();
  const pdf = await pdfjs.getDocument({ data: base64ToBytes(base64), isEvalSupported: false }).promise;

  const overlay = document.createElement('div');
  overlay.className = 'pdf-viewer';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', title);

  const toolbar = document.createElement('div');
  toolbar.className = 'pdf-viewer-toolbar';
  toolbar.dir = direction;
  const makeButton = (text, label, onClick, className = '') => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `pdf-viewer-button ${className}`.trim();
    if (text.startsWith('icon:')) button.append(icon(text.slice(5), { size: 22 }));
    else button.textContent = text;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', onClick);
    return button;
  };
  const heading = document.createElement('strong');
  heading.className = 'pdf-viewer-title';
  heading.textContent = title;
  const pageInfo = document.createElement('span');
  pageInfo.className = 'pdf-viewer-page-info';
  const zoomLabel = document.createElement('button');
  zoomLabel.type = 'button';
  zoomLabel.className = 'pdf-viewer-button pdf-viewer-zoom-label';
  zoomLabel.title = strings.fitWidth;
  zoomLabel.setAttribute('aria-label', strings.fitWidth);
  const zoomGroup = document.createElement('div');
  zoomGroup.className = 'pdf-viewer-zoom';
  zoomGroup.dir = 'ltr';

  const scroller = document.createElement('div');
  scroller.className = 'pdf-viewer-scroller';
  // Keep scrolling left-to-right even in the Arabic UI: the zoom anchoring
  // below uses LTR scrollLeft values.
  scroller.dir = 'ltr';
  const pagesWrap = document.createElement('div');
  pagesWrap.className = 'pdf-viewer-pages';
  scroller.append(pagesWrap);

  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const page = await pdf.getPage(number);
    const holder = document.createElement('div');
    holder.className = 'pdf-viewer-page';
    const canvas = document.createElement('canvas');
    holder.append(canvas);
    pagesWrap.append(holder);
    pages.push({ page, holder, canvas, base: page.getViewport({ scale: 1 }), task: null });
  }

  overlay.append(toolbar, scroller);
  document.body.append(overlay);
  document.documentElement.classList.add('pdf-viewer-open');

  let zoom = 1; // 1 = page width fits the screen
  let renderToken = 0;
  const fitScale = () => {
    const available = Math.max(100, scroller.clientWidth - 24);
    return available / pages[0].base.width;
  };

  const layout = () => {
    const scale = fitScale() * zoom;
    for (const item of pages) {
      item.holder.style.width = `${item.base.width * scale}px`;
      item.holder.style.height = `${item.base.height * scale}px`;
    }
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  };

  const render = () => {
    const token = ++renderToken;
    const scale = fitScale() * zoom;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 3);
    for (const item of pages) {
      item.task?.cancel();
      const viewport = item.page.getViewport({ scale: scale * pixelRatio });
      // Draw into a new canvas and swap it in, so the old one stays visible
      // while zooming instead of flashing white.
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const task = item.page.render({ canvasContext: canvas.getContext('2d'), viewport });
      item.task = task;
      task.promise.then(() => {
        if (token !== renderToken || !viewer) return;
        item.canvas.replaceWith(canvas);
        item.canvas = canvas;
      }).catch(() => {});
    }
  };

  // Zoom to `next`, keeping the content point under (clientX, clientY) in place.
  const setZoom = (next, clientX, clientY) => {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    const rect = scroller.getBoundingClientRect();
    const anchorX = (clientX ?? rect.left + rect.width / 2) - rect.left;
    const anchorY = (clientY ?? rect.top + rect.height / 2) - rect.top;
    const contentX = scroller.scrollLeft + anchorX;
    const contentY = scroller.scrollTop + anchorY;
    const ratio = clamped / zoom;
    zoom = clamped;
    layout();
    scroller.scrollLeft = contentX * ratio - anchorX;
    scroller.scrollTop = contentY * ratio - anchorY;
    render();
  };

  zoomGroup.append(
    makeButton('icon:zoomOut', strings.zoomOut, () => setZoom(zoom / 1.25)),
    zoomLabel,
    makeButton('icon:zoomIn', strings.zoomIn, () => setZoom(zoom * 1.25)),
  );
  zoomLabel.addEventListener('click', () => setZoom(1));
  toolbar.append(
    makeButton('icon:back', strings.close, closePdfViewer, 'pdf-viewer-close'),
    heading,
    pageInfo,
    zoomGroup,
  );

  const updatePageInfo = () => {
    const middle = scroller.scrollTop + scroller.clientHeight / 2;
    let current = 1;
    pages.forEach((item, index) => {
      if (item.holder.offsetTop <= middle) current = index + 1;
    });
    pageInfo.textContent = strings.page.replace('{current}', current).replace('{total}', pages.length);
  };
  scroller.addEventListener('scroll', updatePageInfo, { passive: true });

  // Pinch to zoom: scale the pages with a CSS transform while the fingers
  // move, then lay out and redraw sharply at the new zoom when they lift.
  let pinch = null;
  const distance = (touches) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  scroller.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 2) return;
    event.preventDefault();
    const rect = pagesWrap.getBoundingClientRect();
    const centerX = (event.touches[0].clientX + event.touches[1].clientX) / 2;
    const centerY = (event.touches[0].clientY + event.touches[1].clientY) / 2;
    pinch = { start: distance(event.touches), centerX, centerY, factor: 1 };
    pagesWrap.style.transformOrigin = `${centerX - rect.left}px ${centerY - rect.top}px`;
  }, { passive: false });
  scroller.addEventListener('touchmove', (event) => {
    if (!pinch || event.touches.length !== 2) return;
    event.preventDefault();
    const factor = distance(event.touches) / pinch.start;
    pinch.factor = Math.min(MAX_ZOOM / zoom, Math.max(MIN_ZOOM / zoom, factor));
    pagesWrap.style.transform = `scale(${pinch.factor})`;
  }, { passive: false });
  const endPinch = (event) => {
    if (!pinch || event.touches.length >= 2) return;
    const { factor, centerX, centerY } = pinch;
    pinch = null;
    pagesWrap.style.transform = '';
    pagesWrap.style.transformOrigin = '';
    if (Math.abs(factor - 1) > 0.01) setZoom(zoom * factor, centerX, centerY);
  };
  scroller.addEventListener('touchend', endPinch);
  scroller.addEventListener('touchcancel', endPinch);

  // Double-tap toggles between fit-to-width and 2×.
  let lastTap = 0;
  scroller.addEventListener('touchend', (event) => {
    if (event.touches.length || event.changedTouches.length !== 1) return;
    const now = Date.now();
    if (now - lastTap < 300) {
      const touch = event.changedTouches[0];
      setZoom(zoom > 1.05 ? 1 : 2, touch.clientX, touch.clientY);
      lastTap = 0;
    } else lastTap = now;
  });

  // Ctrl + wheel zoom for desktop browsers.
  scroller.addEventListener('wheel', (event) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    setZoom(zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1), event.clientX, event.clientY);
  }, { passive: false });

  const onKey = (event) => {
    if (event.key === 'Escape') closePdfViewer();
  };
  document.addEventListener('keydown', onKey);

  const onResize = () => { if (viewer) { layout(); render(); } };
  window.addEventListener('resize', onResize);

  viewer = { overlay, pdf, onKey, onResize };
  layout();
  render();
  updatePageInfo();
}
