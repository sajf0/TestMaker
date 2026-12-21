// Updates from GitHub releases (github.com/sajf0/TestMaker, a public
// repository, so no token is needed). The app checks at most once a day, and
// whenever the update button on the home screen is tapped. A newer release's
// APK is downloaded, checked by the native side (same app, higher version),
// and handed to Android's installer, where the user confirms it.
import { Capacitor, registerPlugin } from '@capacitor/core';

const RELEASES_URL = 'https://api.github.com/repos/sajf0/TestMaker/releases/latest';
const LAST_CHECK_KEY = 'testmaker-update-checked';
const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;

const AppUpdater = registerPlugin('AppUpdater');

const STRINGS = {
  ar: {
    title: 'تحديث جديد', version: 'الإصدار {version}', current: 'لديك الإصدار {version}', size: 'الحجم {size}',
    notes: 'ما الجديد', update: 'تحديث', later: 'لاحقاً', downloading: 'جارٍ التنزيل… {percent}', install: 'تثبيت',
    upToDate: 'أنت تستخدم أحدث إصدار ({version}).', checking: 'جارٍ البحث عن تحديثات…',
    offline: 'تعذّر البحث عن تحديثات. تحقق من اتصال الإنترنت.', failed: 'تعذّر تنزيل التحديث: {error}',
    browserOnly: 'التحديث متاح في تطبيق أندرويد فقط.',
    allowTitle: 'السماح بتثبيت التحديث', allowText: 'يحتاج أندرويد إلى إذنك مرة واحدة ليثبّت صانع الاختبارات تحديثاته. فعّل «السماح من هذا المصدر» ثم ارجع إلى التطبيق.',
    openSettings: 'فتح الإعدادات', confirmText: 'سيطلب منك أندرويد تأكيد التثبيت. اختباراتك وأشكالك تبقى كما هي.',
  },
  en: {
    title: 'New update', version: 'Version {version}', current: 'You have version {version}', size: 'Size {size}',
    notes: "What's new", update: 'Update', later: 'Later', downloading: 'Downloading… {percent}', install: 'Install',
    upToDate: "You're using the latest version ({version}).", checking: 'Checking for updates…',
    offline: "Couldn't check for updates. Check your internet connection.", failed: "Couldn't download the update: {error}",
    browserOnly: 'Updates are available in the Android app only.',
    allowTitle: 'Allow installing the update', allowText: 'Android needs your permission once to let Test Maker install its updates. Turn on "Allow from this source", then come back to the app.',
    openSettings: 'Open settings', confirmText: 'Android will ask you to confirm the install. Your tests and figures stay as they are.',
  },
};

let options = { getLanguage: () => 'ar', showSnackbar: () => {}, onUpdateFound: () => {} };
let dialogOpen = false;

const text = (key, values = {}) => {
  const strings = STRINGS[options.getLanguage()] || STRINGS.ar;
  return Object.entries(values).reduce((value, [name, replacement]) => value.replace(`{${name}}`, replacement), strings[key]);
};

// "v1.2.0" / "1.2" → [1, 2, 0]
const versionParts = (value) => String(value || '').replace(/^v/i, '').split('.').map((part) => Number.parseInt(part, 10) || 0);
export function isNewer(candidate, current) {
  const a = versionParts(candidate);
  const b = versionParts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return false;
}

// Isolated so "9.4 MB" keeps its order inside Arabic text.
const formatSize = (bytes) => (bytes ? `\u2066${(bytes / 1024 / 1024).toFixed(1)} MB\u2069` : '');

// Release notes are written in Markdown on GitHub; shown here as plain text.
const plainNotes = (body) => String(body || '')
  .replace(/\r/g, '')
  .replace(/^#+\s*/gm, '')
  .replace(/\*\*(.+?)\*\*/g, '$1')
  .replace(/^\s*[-*]\s+/gm, '• ')
  .trim();

async function latestRelease() {
  const response = await fetch(RELEASES_URL, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
  if (!response.ok) throw new Error(`GitHub ${response.status}`);
  const release = await response.json();
  const apk = (release.assets || []).find((asset) => /\.apk$/i.test(asset.name));
  if (!apk) return null;
  return { version: String(release.tag_name || '').replace(/^v/i, ''), notes: plainNotes(release.body), url: apk.browser_download_url, size: apk.size };
}

export function initUpdater(settings) {
  options = { ...options, ...settings };
  if (!Capacitor.isNativePlatform()) return;
  // A quiet check once a day, a little after the app opens.
  const last = Number(localStorage.getItem(LAST_CHECK_KEY)) || 0;
  if (Date.now() - last > CHECK_EVERY_MS) window.setTimeout(() => checkForUpdates({ quiet: true }), 4000);
}

export async function checkForUpdates({ quiet = false } = {}) {
  if (!Capacitor.isNativePlatform()) {
    if (!quiet) options.showSnackbar(text('browserOnly'));
    return;
  }
  if (dialogOpen) return;
  if (!quiet) options.showSnackbar(text('checking'), { duration: 2000 });
  try {
    const [{ versionName }, release] = await Promise.all([AppUpdater.getInfo(), latestRelease()]);
    localStorage.setItem(LAST_CHECK_KEY, String(Date.now()));
    if (release && isNewer(release.version, versionName)) {
      options.onUpdateFound(release);
      showUpdateDialog(release, versionName);
    } else if (!quiet) {
      options.showSnackbar(text('upToDate', { version: versionName }));
    }
  } catch (error) {
    if (!quiet) options.showSnackbar(text('offline'), { error: true });
    console.warn('Update check failed', error);
  }
}

function showUpdateDialog(release, currentVersion) {
  const language = options.getLanguage();
  dialogOpen = true;
  const dialog = document.createElement('dialog');
  dialog.className = 'tabular-list-dialog update-dialog';
  dialog.dir = language === 'ar' ? 'rtl' : 'ltr';
  const body = document.createElement('div');
  body.className = 'tabular-list-form';

  const heading = document.createElement('strong');
  heading.textContent = `${text('title')} — ${release.version}`;
  const meta = document.createElement('p');
  meta.className = 'update-meta';
  meta.textContent = [text('current', { version: currentVersion }), formatSize(release.size) && text('size', { size: formatSize(release.size) })].filter(Boolean).join(' · ');
  body.append(heading, meta);
  if (release.notes) {
    const notesTitle = document.createElement('span');
    notesTitle.className = 'update-notes-title';
    notesTitle.textContent = text('notes');
    const notes = document.createElement('div');
    notes.className = 'update-notes';
    notes.dir = 'auto';
    notes.textContent = release.notes;
    body.append(notesTitle, notes);
  }

  const status = document.createElement('p');
  status.className = 'update-status';
  status.hidden = true;
  const progress = document.createElement('progress');
  progress.className = 'update-progress';
  progress.max = 1;
  progress.value = 0;
  progress.hidden = true;
  body.append(progress, status);

  const actions = document.createElement('div');
  actions.className = 'tabular-list-actions';
  const later = document.createElement('button');
  later.type = 'button';
  later.textContent = text('later');
  const primary = document.createElement('button');
  primary.type = 'button';
  primary.className = 'tabular-list-submit';
  primary.textContent = text('update');
  actions.append(later, primary);
  body.append(actions);
  dialog.append(body);
  document.body.append(dialog);

  let downloaded = false;
  let waitingForPermission = false;
  let busy = false;
  let progressListener = null;
  const close = () => dialog.close();
  later.addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => { if (busy) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    dialogOpen = false;
    progressListener?.remove?.();
    document.removeEventListener('visibilitychange', onReturn);
    dialog.remove();
  }, { once: true });

  const showStatus = (message) => { status.hidden = !message; status.textContent = message || ''; };

  // Install, or first ask for Android's "install unknown apps" permission.
  const install = async () => {
    const { allowed } = await AppUpdater.canInstall();
    if (!allowed) {
      heading.textContent = text('allowTitle');
      showStatus(text('allowText'));
      primary.textContent = text('openSettings');
      primary.onclick = () => { waitingForPermission = true; AppUpdater.openInstallSettings(); };
      return;
    }
    heading.textContent = `${text('title')} — ${release.version}`;
    showStatus(text('confirmText'));
    primary.textContent = text('install');
    primary.onclick = install;
    await AppUpdater.install();
  };
  // Back from the permission screen (only there; not after closing the installer): try again.
  const onReturn = () => {
    if (document.visibilityState !== 'visible' || !downloaded || !waitingForPermission) return;
    waitingForPermission = false;
    install().catch((error) => showStatus(text('failed', { error: error.message })));
  };
  document.addEventListener('visibilitychange', onReturn);

  primary.onclick = async () => {
    if (busy) return;
    busy = true;
    primary.disabled = true;
    later.disabled = true;
    progress.hidden = false;
    progress.removeAttribute('value');
    showStatus(text('downloading', { percent: '' }));
    try {
      progressListener = await AppUpdater.addListener('downloadProgress', ({ received, total }) => {
        const size = total > 0 ? total : release.size;
        if (!size) return;
        progress.value = Math.min(1, received / size);
        showStatus(text('downloading', { percent: `${Math.round(progress.value * 100)}%` }));
      });
      await AppUpdater.download({ url: release.url });
      downloaded = true;
      progress.value = 1;
      busy = false;
      primary.disabled = false;
      later.disabled = false;
      await install();
    } catch (error) {
      busy = false;
      primary.disabled = false;
      later.disabled = false;
      progress.hidden = true;
      showStatus(text('failed', { error: error.message || '' }));
    }
  };

  dialog.showModal();
  primary.focus();
}
