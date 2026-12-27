import { initUpdater, checkForUpdates } from './updater.js';
import { addKashida, removeKashida, normalizeKashida } from './arabic-text.js';
import { readPoem, poemSavedMarkup, poemMarkup, poemFollowsText, textFollowsPoem, justifyPoems, POEM_CSS } from './poem.js';
import { SURAHS, loadQuran, verseWords, quoteWords, quranReference, quranSavedMarkup, quranPaperMarkup, quranTextMarkup, parseQuranRef } from './quran.js';
import katex from 'katex';
// The math engine (MathJax with the Times math font) is large: it loads the
// first time a paper is made, not when the app starts.
let mathEngine = null;
const loadMath = () => import('./math-engine.js').then(async (engine) => {
  await engine.loadMath();
  if (mathEngine) return;
  mathEngine = engine;
  // Formula styles for the editor, the keyboard and the preview above it.
  const style = document.createElement('style');
  style.textContent = engine.mathCss();
  document.head.append(style);
  refreshEditorMath();
});
const mathReady = () => Boolean(mathEngine);
import 'katex/dist/katex.min.css';
import katexCssSource from 'katex/dist/katex.min.css?inline';
import 'mathlive';
import 'mathlive/fonts.css';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { PdfGenerator } from '@capgo/capacitor-pdf-generator';
import './style.css';
import { POEM_CSS as POEM_LAYOUT_CSS } from './poem.js';
// Poems in the editor use the same layout as on the paper.
document.head.append(Object.assign(document.createElement('style'), { textContent: POEM_LAYOUT_CSS }));
import { openPdfViewer, closePdfViewer, isPdfViewerOpen } from './pdf-viewer.js';
import { icon, hydrateIcons } from './icons.js';
import { loadFigureMath } from './figure-math.js';
import { loadFigures, saveFigures, createFigure, figureName, figureSvg, figureToPng, openFigureEditor, closeFigureEditor, isFigureEditorOpen } from './figure-editor.js';

const blackboardBoldLayout = {
  id: 'blackboard-bold',
  label: 'ℝ',
  tooltip: 'Blackboard bold letters',
  rows: Array.from({ length: 3 }, (_, row) =>
    [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].slice(row * 9, row * 9 + 9).map((letter) => ({
      latex: `\\mathbb{${letter}}`,
      tooltip: `\\mathbb{${letter}}`,
    })),
  ),
};

// Cases, matrices and systems: MathLive supports them but its default
// keyboard has no keys for them. In a centred ($$) equation, Enter adds a row.
const structuresLayout = {
  id: 'structures',
  label: '{ }',
  tooltip: 'Cases and matrices',
  rows: [
    [
      { latex: '\\begin{cases}#?\\\\#?\\end{cases}', class: 'small', tooltip: 'Cases (2 rows)' },
      { latex: '\\begin{cases}#?\\\\#?\\\\#?\\end{cases}', class: 'small', tooltip: 'Cases (3 rows)' },
      { insert: '\\begin{cases}#? & #?\\\\#? & #?\\end{cases}', label: '{ ⋯ , ⋯', tooltip: 'Cases with conditions' },
      { latex: '\\begin{aligned}#?&=#?\\\\#?&=#?\\end{aligned}', class: 'small', tooltip: 'Aligned system' },
    ],
    [
      { insert: '\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}', label: '(2×2)', tooltip: '2×2 matrix ( )' },
      { insert: '\\begin{bmatrix}#?&#?\\\\#?&#?\\end{bmatrix}', label: '[2×2]', tooltip: '2×2 matrix [ ]' },
      { insert: '\\begin{vmatrix}#?&#?\\\\#?&#?\\end{vmatrix}', label: '|2×2|', tooltip: '2×2 determinant' },
      { latex: '\\begin{pmatrix}#?\\\\#?\\end{pmatrix}', class: 'small', tooltip: 'Column vector' },
    ],
    [
      { insert: '\\begin{pmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{pmatrix}', label: '(3×3)', tooltip: '3×3 matrix ( )' },
      { insert: '\\begin{bmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{bmatrix}', label: '[3×3]', tooltip: '3×3 matrix [ ]' },
      { insert: '\\begin{vmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{vmatrix}', label: '|3×3|', tooltip: '3×3 determinant' },
      { label: '[backspace]', width: 1 },
    ],
    [
      '[left]', '[right]', { label: '[action]', width: 2 },
    ],
  ],
};

// MathLive's built-in numeric layout, except that × inserts \times (MathLive
// inserts \cdot) and · is on shift and in the long-press menu.
const numericLayout = {
  label: "123",
  labelClass: "MLK__tex-math",
  id: "numeric-times",
  tooltip: "Numbers",
  rows: [
    [
      {
        latex: "x",
        shift: "y",
        variants: [
          "y",
          "z",
          "t",
          "r",
          "x^2",
          "x^n",
          "x^{#?}",
          "x_n",
          "x_i",
          "x_{#?}",
          { latex: "f(#?)", class: "small" },
          { latex: "g(#?)", class: "small" }
        ]
      },
      { latex: "n", shift: "a", variants: ["i", "j", "p", "k", "a", "u"] },
      "[separator-5]",
      "[7]",
      "[8]",
      "[9]",
      "[/]",
      "[separator-5]",
      {
        latex: "\\exponentialE",
        shift: "\\ln",
        variants: [
          "\\exp",
          "\\times 10^{#?}",
          "\\ln",
          "\\log_{10}",
          "\\log",
          "\\lg",
          "\\operatorname{lb}"
        ]
      },
      {
        latex: "\\imaginaryI",
        variants: ["\\Re", "\\Im", "\\imaginaryJ", "\\Vert #0 \\Vert"]
      },
      {
        latex: "\\pi",
        shift: "\\sin",
        variants: [
          "\\prod",
          { latex: "\\theta", aside: "theta" },
          { latex: "\\rho", aside: "rho" },
          { latex: "\\tau", aside: "tau" },
          "\\sin",
          "\\cos",
          "\\tan"
        ]
      }
    ],
    [
      {
        label: "<",
        latex: "<",
        class: "hide-shift",
        shift: { latex: "\\le", label: "\u2264" }
      },
      {
        label: ">",
        latex: ">",
        class: "hide-shift",
        shift: { latex: "\\ge", label: "\u2265" }
      },
      "[separator-5]",
      "[4]",
      "[5]",
      "[6]",
      {
        latex: "\\times",
        label: "&times;",
        class: "big-op hide-shift",
        shift: { latex: "\\cdot" },
        variants: ["\\cdot", "\\div", "\\otimes", { latex: "\\prod_{#0}^{#0}", class: "small" }]
      },
      "[separator-5]",
      {
        class: "hide-shift",
        latex: "#@^2}",
        shift: "#@^{\\prime}}"
      },
      {
        latex: "#@^{#0}}",
        class: "hide-shift",
        shift: "#@_{#?}"
      },
      {
        class: "hide-shift",
        latex: "\\sqrt{#0}",
        shift: { latex: "\\sqrt[#0]{#?}}" }
      }
    ],
    [
      "[(]",
      "[)]",
      "[separator-5]",
      "[1]",
      "[2]",
      "[3]",
      "[-]",
      "[separator-5]",
      {
        latex: "\\int^{\\infty}_{0}\\!#?\\,\\mathrm{d}x",
        class: "small hide-shift",
        shift: "\\int",
        variants: [
          { latex: "\\int_{#?}^{#?}", class: "small" },
          { latex: "\\int", class: "small" },
          { latex: "\\iint", class: "small" },
          { latex: "\\iiint", class: "small" },
          { latex: "\\oint", class: "small" },
          "\\mathrm{d}x",
          { latex: "\\dfrac{\\mathrm{d}}{\\mathrm{d} x}", class: "small" },
          { latex: "\\frac{\\partial}{\\partial x}", class: "small" },
          "\\partial"
        ]
      },
      {
        class: "hide-shift",
        latex: "\\forall",
        shift: "\\exists"
      },
      { label: "[backspace]", width: 1 }
    ],
    [
      { label: "[shift]", width: 2 },
      "[separator-5]",
      "[0]",
      "[.]",
      "[=]",
      "[+]",
      "[separator-5]",
      "[left]",
      "[right]",
      { label: "[action]", width: 1 }
    ]
  ]
};

const baseMathKeyboardLayouts = [numericLayout, 'symbols', structuresLayout, 'alphabetic', 'greek', blackboardBoldLayout];

if (window.mathVirtualKeyboard) {
  window.mathVirtualKeyboard.layouts = baseMathKeyboardLayouts;
}

const STORAGE_KEY = 'testmaker-tests-v1';
// New lists are numbered 1-, 2-, 3- with English digits, in every test language.
const DEFAULT_LIST_MARKER_LANGUAGE = 'en';
// The paper's text and math size, in points (figure labels follow it too).
const FONT_SIZES = [10, 11, 12, 13, 14, 15, 16];
const DEFAULT_FONT_SIZE = 12;
// Tests made before the font size setting were printed at 14pt; they stay so.
const LEGACY_FONT_SIZE = 14;
// `$` typed as plain text is stored as `\$` so it is not mistaken for math.
const MATH_PATTERN = /(?<!\\)\$\$([\s\S]+?)\$\$|(?<!\\)\$((?:[^\n$\\]|\\.)+?)\$/g;
const unescapeDollars = (text) => String(text || '').replace(/\\\$/g, '$');
const localFontUrls = import.meta.glob('./assets/fonts/*', {
  eager: true,
  query: '?url',
  import: 'default',
});
const katexFontUrls = import.meta.glob('/node_modules/katex/dist/fonts/*.woff2', {
  eager: true,
  query: '?inline',
  import: 'default',
});
const PdfSaver = registerPlugin('PdfSaver');

const homeScreen = document.querySelector('#home-screen');
const figureList = document.querySelector('#figure-list');
const emptyFigures = document.querySelector('#empty-figures');
let figures = loadFigures();
// Which figures the figures panel shows: math (geometry, graphs) or physics.
let figureTabKind = 'math';
let figureSaveTimer = 0;
const editorScreen = document.querySelector('#editor-screen');
const testList = document.querySelector('#test-list');
const emptyTests = document.querySelector('#empty-tests');
const questionList = document.querySelector('#question-list');
const titleInput = document.querySelector('#paper-title');
const testLanguageInput = document.querySelector('#test-language');
const lineSpacingInput = document.querySelector('#paper-line-spacing');
const fontSizeInput = document.querySelector('#paper-font-size');
const questionSeparatorInput = document.querySelector('#question-separator');
const marksStyleInput = document.querySelector('#marks-style');
const questionLabelInput = document.querySelector('#question-label-style');
const subLettersInput = document.querySelector('#sub-letters');
const numeralsInput = document.querySelector('#paper-numerals');
const paperNoteInput = document.querySelector('#paper-note');
const answerSpaceInput = document.querySelector('#answer-space');
const answerSubquestionsInput = document.querySelector('#answer-subquestions');
const testSettingsPanel = document.querySelector('#test-settings');
const testSettingsBackdrop = document.querySelector('#test-settings-backdrop');
const openTestSettingsButton = document.querySelector('#open-test-settings');
const closeTestSettingsButton = document.querySelector('#close-test-settings');
const wideLayoutQuery = window.matchMedia('(min-width: 1100px)');
const paperHeaderFields = document.querySelector('#paper-header-fields');
const paperLogosList = document.querySelector('#paper-logos-list');
const addPaperLogoButton = document.querySelector('#add-paper-logo');
const footerPiecesList = document.querySelector('#footer-pieces-list');
const addFooterPieceButton = document.querySelector('#add-footer-piece');
const exportButton = document.querySelector('#export-pdf');
const previewPdfButton = document.querySelector('#preview-pdf');
const exportStatus = document.querySelector('#export-status');
const saveStatus = document.querySelector('#save-status');
const saveStatusText = document.querySelector('#save-status-text');
const testsSearchInput = document.querySelector('#tests-search');
const languageButton = document.querySelector('#language-toggle');
const pdfCompactModeInput = document.querySelector('#pdf-compact-mode');
const pdfRepeatCountInput = document.querySelector('#pdf-repeat-count');

let language = localStorage.getItem('testmaker-language') === 'en' ? 'en' : 'ar';
let tests = loadTests();
let currentTestId = null;
let activeRichEditor = null;
let richCaretRange = null;

const translations = {
  en: {
    toolkit: 'TEACHER TOOLKIT', appName: 'Test Maker', myTests: 'MY TESTS', homeTitle: 'Tests',
    homeDescription: 'The tests you create are saved here.', generalSettings: 'General', searchTests: 'Search tests', noResults: 'No matching tests.', emptyTestsTitle: 'Make your first test', emptyFiguresTitle: 'Draw a geometry figure', saving: 'Saving…', duplicate: 'Make a copy', copySuffix: ' (copy)', open: 'Open', undo: 'Undo', testDeleted: 'Test deleted', figureDeleted: 'Figure deleted', questionDeleted: 'Question deleted', testDuplicated: 'Copy made', pressBackAgain: 'Press back again to exit', editedAgo: 'Edited {time}', justNow: 'just now', exportPng: 'Save as PNG', dismiss: 'OK', tabTests: 'Tests', tabFigures: 'Figures', tabPhysics: 'Physics', physicsTitle: 'Physics figures', emptyPhysicsTitle: 'Draw a physics figure', emptyPhysics: 'Draw circuits, forces on blocks, springs and inclined planes, then put them in any question.', makePhysicsFigure: 'New physics figure', myFigures: 'MY FIGURES', figuresTitle: 'Figures', figuresDescription: 'Draw geometry figures and graphs, then use them in any test.', makeFigure: 'New figure', emptyFigures: 'Draw clean triangles, circles and graphs, then put them in any question.', deleteFigure: 'Delete figure', confirmDeleteFigure: 'Delete this figure? Tests that already use it keep their copy.', figureSourceTitle: 'Insert a figure', fromDevice: 'A picture from the phone', figureExported: 'Figure saved to {location}', figureExportFailed: 'Could not save the figure: {message}', figuresSaveFailed: 'The figures could not be saved: storage is full.', makeTest: 'New test', emptyTests: 'Add questions and equations, then save a print-ready PDF.',
    backToTests: 'Back to tests', savedDraft: 'Saved', saveFailed: 'Not saved: storage is full. Remove or shrink logos.', testTitle: 'Test title', testLanguage: 'Test language', languageArabic: 'Arabic', languageEnglish: 'English', lineSpacing: 'Line spacing', fontSize: 'Font size', questionSeparator: 'Lines between questions', marksStyle: 'Marks format', marksStyleFull: 'Full word (3 marks)', marksStyleShort: 'Short (3 M)', separatorNone: 'None', separatorSolid: 'Solid line', separatorDashed: 'Dashed line', untitledTest: 'Untitled test', checkUpdates: 'Check for updates', testNameTitle: 'Name this test', testNameLabel: 'Test name', testNameHint: 'For example: Physics – first month test', testNameRequired: 'The test needs a name.', createTest: 'Create', answerSpace: 'Answers on the test paper', answerSubquestions: 'Treat subquestions as separate questions', answerSpaceHint: 'Up to 2 questions a page, with lines for the answer. Can’t be used with repeating the test on one page.', answerSubquestionsHint: 'Each subquestion is printed as its own question (Q1: A-, Q1: B-). Questions with subquestions have no text before them.', splitTextHidden: 'The text before the subquestions isn’t printed while subquestions are treated as separate questions. It’s kept and comes back when you turn that off.', pageOf: 'Page {current} of {total}', turnPage: 'Turn the page', testSettings: 'Test settings', printSettings: 'Printing', closeSettings: 'Close',
    questionCount: 'questions', questionBuilder: 'QUESTION BUILDER', questions: 'Questions',
    mathHint: 'Use the toolbar under each question to add text, lists, and equations.', displayMathHint: 'or use a centered equation',
    insertInline: '＋ Insert inline math', insertDisplay: '＋ Insert display math', addQuestion: 'Add question',
    addSubquestion: 'Add subquestion', noQuestions: 'No questions yet. Add the first one below.', deleteEquation: 'Delete equation',
    toolList: 'Add list item', toolTable: 'Insert table', toolFigure: 'Insert figure', toolMarks: 'Question marks', marksFor: 'Marks are for', marksWhole: 'The whole question', marksEach: 'Each subquestion', marksLabel: 'Marks for this question (0 = none)', figureSettings: 'Figure settings', figureWidth: 'Width (mm)', figureUpdatedInTests: 'Figure updated in {count} question(s)', figureSizeFixed: 'This figure is printed at its real size, so its labels match the test text. To make it bigger or smaller, change it in Figures and insert it again.', figurePosition: 'Position', figureEdge: 'At the page edge, text beside it', figureOtherEdge: 'At the other edge, text beside it', figureCenter: 'Centered on its own line', figurePush: 'Push to the far side (next to the marks)', figureInsertFailed: 'Couldn’t add this figure. Try opening it in Figures and saving it again.', replaceImage: 'Replace image', deleteFigure: 'Delete figure', tableSettings: 'Table settings', tableRows: 'Rows', tableColumns: 'Columns', tableBorders: 'Show borders', tableHeader: 'Bold first row (header)', deleteTable: 'Delete table', toolNumberList: 'Numbered list', toolAlphaList: 'Lowercase letter list', toolTabularList: 'Tabular list', listType: 'List type', listTypeNumber: 'Numbered', listTypeAlpha: 'Lowercase letters', listTypeTabularNumber: 'Tabular numbers', listTypeTabularAlpha: 'Tabular letters', listColumns: 'Number of columns', listItems: 'Number of items', addItems: 'Additional items to add', listSettings: 'List settings', listMarkerStyle: 'Label style', listMarkerLanguage: 'Numbering language', listEnglish: 'English', listArabic: 'Arabic', listDash: '1-', listDot: '1.', listCloseParen: '1)', listWrapped: '(1)', listAlphaDash: 'a-', listAlphaDot: 'a.', listAlphaCloseParen: 'a)', listAlphaWrapped: '(a)', insertList: 'Save', cancel: 'Cancel', toolInlineMath: 'Inline math', toolDisplayMath: 'Display math', toolQuran: 'Insert Quran verse', quranTitle: 'Insert a Quran verse', quranSurah: 'Surah', quranFrom: 'From verse', quranTo: 'To verse', quranInsert: 'Insert', quranLoading: 'Loading the Quran text…', quranLoadFailed: 'Couldn’t load the Quran text.', quranSource: 'Text: Tanzil.net · Font: King Fahd Complex (Hafs)', quranPartHint: 'For part of a verse: tap its first word, then its last word.', quranWhole: 'Whole verse', quranInsertPart: 'Insert the part', toolPoem: 'Insert poem', poemTitle: 'Poem', poemSadr: 'First half (right)', poemAjuz: 'Second half (left)', poemAddLine: 'Add a line', poemPoet: 'Poet (optional)', poemRemoveLine: 'Remove this line', poemDelete: 'Delete the poem', poemEdit: 'Edit the poem',
    toolBold: 'Bold', toolItalic: 'Italic', toolUnderline: 'Underline', toolColor: 'Text color',
    questionLabel: 'Question', questionMenu: 'Question options', deleteQuestion: 'Delete question',
    moveUp: 'Move up', questionLabelStyle: 'Question labels', labelColon: 'Q1:  (س 1:)', labelSlash: 'Q1/  (س1/)', subLetters: 'Subquestion letters', subLatin: 'A- B- C-', subArabic: 'أ) ب) ج)', numerals: 'Numbers on the paper', numeralsWestern: '123', numeralsEastern: '١٢٣ (Arabic-Indic)', addSection: 'Add a section heading', removeSection: 'Remove the section heading', sectionTitlePlaceholder: 'Section heading, e.g. Grammar', sectionMarks: 'Marks', sectionHeading: 'Section heading', moveDown: 'Move down', deleteTest: 'Delete test', confirmDeleteTest: 'Delete this test and all its questions?',
    readyExport: 'Ready to export?',
    paperHeader: 'Paper header', paperNote: 'Note under the header', paperNotePlaceholder: 'Note: Answer 5 questions only', headerLeft: 'Left', headerCenter: 'Center', headerRight: 'Right',
    headerLogo: 'School logo', addLogo: 'Add another logo', chooseLogo: 'Choose image', noLogoSelected: 'No image selected', logoSelected: 'Image selected', logoSize: 'Logo size (mm)', logoPosition: 'Logo position', logoLeft: 'Left', logoCenter: 'Center', logoRight: 'Right', removeLogo: 'Remove logo',
    paperFooter: 'Footer / teacher signatures', addFooterPiece: 'Add footer piece', footerPiece: 'Footer text or signature', removeFooterPiece: 'Remove footer piece',
    exportHint: 'Create an A4 PDF with your questions and formatted math.', compactPrint: 'Repeat test on one page', pdfRepeatCount: 'Copies on each page', savePdf: 'Save PDF', previewPdf: 'Preview', previewing: 'Preparing the PDF preview…', viewerClose: 'Close', viewerZoomIn: 'Zoom in', viewerZoomOut: 'Zoom out', viewerFit: 'Fit to width', viewerPage: 'Page {current} of {total}', footer: 'Made for clear questions and confident answers.',
    confirmExit: 'Are you sure you want to exit Test Maker?', creating: 'Creating your PDF…', preparing: 'Preparing the print dialog…', popup: 'Allow pop-ups for this site, then try Save PDF again.',
    choosePdf: 'Choose “Save to PDF” in Firefox’s print dialog.', saved: 'Saved to {path}. The previous app copy was replaced.', failed: 'PDF failed: {message}',
  },
  ar: {
    toolkit: 'أدوات للمعلم', appName: 'صانع الاختبارات', myTests: 'اختباراتي', homeTitle: 'الاختبارات',
    homeDescription: 'الاختبارات التي تنشئها محفوظة هنا.', generalSettings: 'عام', searchTests: 'ابحث في الاختبارات', noResults: 'لا توجد اختبارات مطابقة.', emptyTestsTitle: 'ابدأ اختبارك الأول', emptyFiguresTitle: 'ارسم شكلاً هندسياً', saving: 'جارٍ الحفظ…', duplicate: 'إنشاء نسخة', copySuffix: ' (نسخة)', open: 'فتح', undo: 'تراجع', testDeleted: 'تم حذف الاختبار', figureDeleted: 'تم حذف الرسم', questionDeleted: 'تم حذف السؤال', testDuplicated: 'تم إنشاء نسخة', pressBackAgain: 'اضغط رجوع مرة أخرى للخروج', editedAgo: 'آخر تعديل {time}', justNow: 'الآن', exportPng: 'حفظ كصورة PNG', dismiss: 'حسناً', tabTests: 'الاختبارات', tabFigures: 'الرسومات', tabPhysics: 'الفيزياء', physicsTitle: 'الرسومات الفيزيائية', emptyPhysicsTitle: 'ارسم شكلاً فيزيائياً', emptyPhysics: 'ارسم دوائر كهربائية والقوى المؤثرة على الأجسام والنوابض والسطوح المائلة، ثم أدرجها في أي سؤال.', makePhysicsFigure: 'رسم فيزيائي جديد', myFigures: 'رسوماتي', figuresTitle: 'الرسومات', figuresDescription: 'ارسم أشكالاً هندسية ورسوماً بيانية واستخدمها في أي اختبار.', makeFigure: 'رسم جديد', emptyFigures: 'ارسم مثلثات ودوائر ورسوماً بيانية بدقة، ثم أدرجها في أي سؤال.', deleteFigure: 'حذف الرسم', confirmDeleteFigure: 'حذف هذا الرسم؟ الاختبارات التي تستخدمه تحتفظ بنسختها.', figureSourceTitle: 'إدراج شكل', fromDevice: 'صورة من الهاتف', figureExported: 'تم حفظ الرسم في {location}', figureExportFailed: 'تعذر حفظ الرسم: {message}', figuresSaveFailed: 'تعذر حفظ الرسومات: مساحة التخزين ممتلئة.', makeTest: 'اختبار جديد', emptyTests: 'أضف الأسئلة والمعادلات، ثم احفظ ملف PDF جاهزاً للطباعة.',
    backToTests: 'العودة إلى الاختبارات', savedDraft: 'تم الحفظ', saveFailed: 'لم يتم الحفظ: مساحة التخزين ممتلئة. احذف الشعارات أو صغّر حجمها.', testTitle: 'عنوان الاختبار', testLanguage: 'لغة الاختبار', languageArabic: 'العربية', languageEnglish: 'الإنجليزية', lineSpacing: 'تباعد الأسطر', fontSize: 'حجم الخط', questionSeparator: 'خطوط بين الأسئلة', marksStyle: 'صيغة الدرجة', marksStyleFull: 'الكلمة كاملة (3 درجات)', marksStyleShort: 'مختصرة (3 د)', separatorNone: 'بدون', separatorSolid: 'خط متصل', separatorDashed: 'خط متقطع', untitledTest: 'اختبار بلا عنوان', checkUpdates: 'البحث عن تحديثات', testNameTitle: 'سمِّ هذا الاختبار', testNameLabel: 'اسم الاختبار', testNameHint: 'مثال: اختبار الفيزياء – الشهر الأول', testNameRequired: 'اسم الاختبار مطلوب.', createTest: 'إنشاء', answerSpace: 'الإجابة داخل ورقة الأسئلة', answerSubquestions: 'معاملة الفروع كأسئلة مستقلة', answerSpaceHint: 'سؤالان كحد أقصى في كل صفحة مع أسطر للإجابة. لا يمكن استخدامه مع تكرار الاختبار في الصفحة.', answerSubquestionsHint: 'يُطبع كل فرع كسؤال مستقل (س 1: A-، س 1: B-)، ولا يُكتب نص قبل الفروع.', splitTextHidden: 'النص المكتوب قبل الفروع لا يُطبع ما دامت الفروع تُعامل كأسئلة مستقلة. النص محفوظ ويعود عند إلغاء هذا الخيار.', pageOf: 'الصفحة {current} من {total}', turnPage: 'اقلب الصفحة', testSettings: 'إعدادات الاختبار', printSettings: 'الطباعة', closeSettings: 'إغلاق',
    questionCount: 'أسئلة', questionBuilder: 'إعداد الأسئلة', questions: 'الأسئلة',
    mathHint: 'استخدم شريط الأدوات أسفل كل سؤال لإضافة النص والقوائم والمعادلات.', displayMathHint: 'أو استخدم معادلة في سطر مستقل',
    insertInline: '＋ أدرج معادلة ضمن السطر', insertDisplay: '＋ أدرج معادلة في سطر مستقل', addQuestion: 'أضف سؤالاً',
    addSubquestion: 'أضف سؤالاً فرعياً', noQuestions: 'لا توجد أسئلة بعد. أضف السؤال الأول من الأسفل.', deleteEquation: 'حذف المعادلة',
    toolList: 'أضف عنصر قائمة', toolTable: 'إدراج جدول', toolFigure: 'إدراج شكل', toolMarks: 'درجة السؤال', marksFor: 'توزيع الدرجة', marksWhole: 'للسؤال كاملاً', marksEach: 'لكل فرع', marksLabel: 'درجة هذا السؤال (0 = بدون)', figureSettings: 'إعدادات الشكل', figureWidth: 'العرض (مم)', figureUpdatedInTests: 'تم تحديث الشكل في {count} من الأسئلة', figureSizeFixed: 'يُطبع هذا الشكل بحجمه الحقيقي لتكون تسمياته بحجم نص الاختبار نفسه. لتكبيره أو تصغيره عدّله من الرسومات ثم أدرجه من جديد.', figurePosition: 'الموضع', figureEdge: 'على حافة الصفحة والنص بجانبه', figureOtherEdge: 'على الحافة الأخرى والنص بجانبه', figureCenter: 'في الوسط بسطر مستقل', figurePush: 'دفع الشكل إلى الطرف البعيد (بجانب الدرجة)', figureInsertFailed: 'تعذّرت إضافة هذا الشكل. جرّب فتحه من الرسومات وحفظه من جديد.', replaceImage: 'استبدال الصورة', deleteFigure: 'حذف الشكل', tableSettings: 'إعدادات الجدول', tableRows: 'عدد الصفوف', tableColumns: 'عدد الأعمدة', tableBorders: 'إظهار الحدود', tableHeader: 'الصف الأول عريض (عناوين)', deleteTable: 'حذف الجدول', toolNumberList: 'قائمة مرقمة', toolAlphaList: 'قائمة بالحروف الصغيرة', toolTabularList: 'قائمة متعددة الأعمدة', listType: 'نوع القائمة', listTypeNumber: 'أرقام', listTypeAlpha: 'حروف صغيرة', listTypeTabularNumber: 'أرقام في أعمدة', listTypeTabularAlpha: 'حروف في أعمدة', listColumns: 'عدد الأعمدة', listItems: 'عدد العناصر', addItems: 'عدد العناصر الإضافية', listSettings: 'إعدادات القائمة', listMarkerStyle: 'شكل الترقيم', listMarkerLanguage: 'لغة الترقيم', listEnglish: 'الإنجليزية', listArabic: 'العربية', listDash: '1-', listDot: '1.', listCloseParen: '1)', listWrapped: '(1)', listAlphaDash: 'a-', listAlphaDot: 'a.', listAlphaCloseParen: 'a)', listAlphaWrapped: '(a)', insertList: 'حفظ', cancel: 'إلغاء', toolInlineMath: 'معادلة ضمن السطر', toolDisplayMath: 'معادلة في سطر مستقل', toolQuran: 'إدراج آية', quranTitle: 'إدراج آية قرآنية', quranSurah: 'السورة', quranFrom: 'من الآية', quranTo: 'إلى الآية', quranInsert: 'إدراج', quranLoading: 'جارٍ تحميل نص القرآن…', quranLoadFailed: 'تعذّر تحميل نص القرآن.', quranSource: 'النص: Tanzil.net · الخط: مجمع الملك فهد (حفص)', quranPartHint: 'لإدراج جزء من الآية: المس أول كلمة منه ثم آخر كلمة.', quranWhole: 'الآية كاملة', quranInsertPart: 'إدراج الجزء', toolPoem: 'إدراج شعر', poemTitle: 'أبيات شعرية', poemSadr: 'الصدر (يمين)', poemAjuz: 'العجز (يسار)', poemAddLine: 'إضافة بيت', poemPoet: 'اسم الشاعر (اختياري)', poemRemoveLine: 'حذف هذا البيت', poemDelete: 'حذف القصيدة', poemEdit: 'تعديل الأبيات',
    toolBold: 'عريض', toolItalic: 'مائل', toolUnderline: 'تسطير', toolColor: 'لون النص',
    questionLabel: 'السؤال', questionMenu: 'خيارات السؤال', deleteQuestion: 'حذف السؤال',
    moveUp: 'نقل إلى الأعلى', questionLabelStyle: 'ترقيم الأسئلة', labelColon: 'س 1:', labelSlash: 'س1/', subLetters: 'حروف الفروع', subLatin: 'A- B- C-', subArabic: 'أ) ب) ج)', numerals: 'الأرقام في الورقة', numeralsWestern: '123', numeralsEastern: '١٢٣', addSection: 'إضافة عنوان قسم قبله', removeSection: 'إزالة عنوان القسم', sectionTitlePlaceholder: 'عنوان القسم، مثل: قواعد اللغة العربية', sectionMarks: 'الدرجة', sectionHeading: 'عنوان القسم', moveDown: 'نقل إلى الأسفل', deleteTest: 'حذف الاختبار', confirmDeleteTest: 'هل تريد حذف هذا الاختبار وجميع أسئلته؟',
    readyExport: 'هل أنت مستعد للتصدير؟',
    paperHeader: 'ترويسة الورقة', paperNote: 'ملاحظة أسفل الترويسة', paperNotePlaceholder: 'ملاحظة: أجب عن خمسة أسئلة فقط', headerLeft: 'اليسار', headerCenter: 'الوسط', headerRight: 'اليمين',
    headerLogo: 'شعار المدرسة', addLogo: 'أضف شعاراً آخر', chooseLogo: 'اختر صورة', noLogoSelected: 'لم يتم اختيار صورة', logoSelected: 'تم اختيار صورة', logoSize: 'حجم الشعار (مم)', logoPosition: 'موضع الشعار', logoLeft: 'اليسار', logoCenter: 'الوسط', logoRight: 'اليمين', removeLogo: 'حذف الشعار',
    paperFooter: 'تذييل / توقيعات المعلمين', addFooterPiece: 'أضف جزءاً للتذييل', footerPiece: 'نص التذييل أو التوقيع', removeFooterPiece: 'احذف جزء التذييل',
    exportHint: 'أنشئ ملف PDF بحجم A4 يتضمن الأسئلة والمعادلات المنسقة.', compactPrint: 'تكرار الاختبار في الصفحة', pdfRepeatCount: 'عدد النسخ في الصفحة', savePdf: 'حفظ PDF', previewPdf: 'معاينة', previewing: 'جارٍ تجهيز معاينة PDF…', viewerClose: 'إغلاق', viewerZoomIn: 'تكبير', viewerZoomOut: 'تصغير', viewerFit: 'ملاءمة العرض', viewerPage: 'صفحة {current} من {total}', footer: 'لأسئلة واضحة وإجابات واثقة.',
    confirmExit: 'هل أنت متأكد من رغبتك في الخروج من صانع الاختبارات؟', creating: 'جارٍ إنشاء ملف PDF…', preparing: 'جارٍ تجهيز نافذة الطباعة…', popup: 'اسمح بالنوافذ المنبثقة لهذا الموقع، ثم حاول حفظ PDF مجدداً.',
    choosePdf: 'اختر «حفظ بتنسيق PDF» من نافذة طباعة Firefox.', saved: 'حُفظ الملف في {path}. تم استبدال النسخة السابقة.', failed: 'تعذّر إنشاء PDF: {message}',
  },
};

let activeMathReviewField = null;
let mathReviewPanel = null;

function getMathReviewPanel() {
  if (mathReviewPanel) return mathReviewPanel;
  mathReviewPanel = document.createElement('div');
  mathReviewPanel.className = 'math-equation-review';
  mathReviewPanel.setAttribute('role', 'status');
  mathReviewPanel.setAttribute('aria-label', 'Equation preview');
  mathReviewPanel.hidden = true;
  const content = document.createElement('div');
  content.className = 'math-equation-review-content';
  mathReviewPanel.append(content);
  document.body.append(mathReviewPanel);

  // Tapping or dragging on the preview moves the caret in the real field.
  // The default is prevented so the field keeps focus and the keyboard stays.
  let dragging = false;
  const moveCaretToPoint = (event) => {
    const field = activeMathReviewField;
    const mirrored = mathReviewPanel.querySelector('.math-review-termes svg') || mathMirrorHost?.shadowRoot?.querySelector('.ML__latex');
    const original = field?.shadowRoot?.querySelector('.ML__latex');
    if (!field?.isConnected || !mirrored?.isConnected || !original || typeof field.getOffsetFromPoint !== 'function') return;
    const from = mirrored.getBoundingClientRect();
    const to = original.getBoundingClientRect();
    if (!from.width || !from.height) return;
    const relativeX = Math.min(1, Math.max(0, (event.clientX - from.left) / from.width));
    const relativeY = Math.min(1, Math.max(0, (event.clientY - from.top) / from.height));
    const offset = field.getOffsetFromPoint(to.left + relativeX * to.width, to.top + relativeY * to.height);
    if (Number.isInteger(offset) && offset >= 0) {
      field.position = offset;
      scheduleMathReviewUpdate(field);
    }
  };
  for (const type of ['mousedown', 'touchstart']) {
    mathReviewPanel.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  }
  mathReviewPanel.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    dragging = true;
    mathReviewPanel.setPointerCapture?.(event.pointerId);
    moveCaretToPoint(event);
  });
  mathReviewPanel.addEventListener('pointermove', (event) => {
    if (dragging) moveCaretToPoint(event);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    mathReviewPanel.addEventListener(type, () => { dragging = false; });
  }
  return mathReviewPanel;
}

function positionMathReviewPanel() {
  if (!window.mathVirtualKeyboard) return;
  const panel = getMathReviewPanel();
  const keyboard = window.mathVirtualKeyboard;
  if (!keyboard.visible || !activeMathReviewField?.isConnected) {
    panel.hidden = true;
    return;
  }
  // The keyboard slides up from below the screen, so its top edge is not final
  // yet when it opens. Its height is, and it is always docked at the bottom.
  // The visible plate is measured (it includes the phone's navigation bar
  // space), and measured again whenever it changes size.
  const plate = document.querySelector('.MLK__backdrop');
  const keyboardHeight = plate?.offsetHeight || keyboard.boundingRect?.height;
  if (!Number.isFinite(keyboardHeight) || keyboardHeight <= 0) {
    panel.hidden = true;
    requestAnimationFrame(positionMathReviewPanel);
    return;
  }
  if (plate && plateObserver?.plate !== plate) {
    plateObserver?.disconnect();
    plateObserver = new ResizeObserver(() => positionMathReviewPanel());
    plateObserver.plate = plate;
    plateObserver.observe(plate);
  }
  // The keyboard's own colours (light or dark, as the phone is set).
  const cap = document.querySelector('.MLK__keycap');
  if (plate && cap) {
    const plateStyle = getComputedStyle(plate);
    const capStyle = getComputedStyle(cap);
    panel.style.setProperty('--review-plate', plateStyle.backgroundColor);
    panel.style.setProperty('--review-edge', plateStyle.borderTopColor);
    panel.style.setProperty('--review-field', capStyle.backgroundColor);
    panel.style.setProperty('--review-ink', capStyle.color);
    const [r, g, b] = (capStyle.backgroundColor.match(/\d+(\.\d+)?/g) || [255, 255, 255]).map(Number);
    panel.classList.toggle('is-dark', 0.299 * r + 0.587 * g + 0.114 * b < 128);
  }
  // Flush on the keyboard, covering its top edge, as if part of it.
  panel.style.bottom = `${Math.round(keyboardHeight) - 1}px`;
  panel.hidden = false;
}
let plateObserver = null;

function updateMathReview(field = activeMathReviewField) {
  if (!field) return;
  activeMathReviewField = field;
  const panel = getMathReviewPanel();
  const content = panel.firstElementChild;
  const latex = String(field.value || '').replace(/\\placeholder(?:\[[^\]]*\])?\{\}/g, '').trim();
  content.style.fontSize = '1.15rem';
  if (mathEngine && renderReviewInTermes(field, content)) {
    // The Times math font, with a caret placed where MathLive's caret is.
  } else if (mirrorMathFieldInto(field, content)) {
    // Mirrored MathLive rendering, including the caret and selection.
  } else if (!latex) {
    content.replaceChildren();
  } else {
    try {
      content.innerHTML = katex.renderToString(latex, {
        displayMode: field.classList.contains('question-math-display'),
        throwOnError: false,
        strict: 'ignore',
      });
    } catch {
      content.textContent = latex;
    }
  }
  positionMathReviewPanel();
  requestAnimationFrame(() => {
    if (!content.isConnected || panel.hidden) return;
    const availableWidth = content.clientWidth;
    const renderedWidth = content.scrollWidth;
    if (availableWidth && renderedWidth > availableWidth) {
      content.style.fontSize = `${Math.max(.65, 1.15 * availableWidth / renderedWidth)}rem`;
    }
  });
}

let mathMirrorHost = null;

// Copies MathLive's own rendering of the field (with its blinking caret and
// selection highlight) into the review panel. MathLive keeps that rendering
// and its stylesheets in the field's shadow root, so the copy goes into a
// shadow root that adopts the same stylesheets.
function mirrorMathFieldInto(field, content) {
  const source = field.shadowRoot?.querySelector('.ML__latex');
  const sheets = field.shadowRoot?.adoptedStyleSheets;
  if (!source || !sheets?.length) return false;
  if (!mathMirrorHost) {
    mathMirrorHost = document.createElement('span');
    mathMirrorHost.className = 'math-equation-review-mirror';
    mathMirrorHost.style.cssText = 'display:inline-block;min-height:0;padding:0;margin:0;border:0;background:transparent;box-shadow:none;outline:none;font-size:inherit;width:auto;max-width:none';
    const root = mathMirrorHost.attachShadow({ mode: 'open' });
    root.append(document.createElement('div'));
  }
  const root = mathMirrorHost.shadowRoot;
  root.adoptedStyleSheets = [...sheets];
  for (const style of root.querySelectorAll('style')) style.remove();
  for (const style of field.shadowRoot.querySelectorAll('style')) root.prepend(style.cloneNode(true));
  const wrapper = root.querySelector('div');
  wrapper.className = 'ML__focused';
  wrapper.style.cssText = '--_caret-color:var(--caret-color, #245a46);display:inline-block';
  wrapper.replaceChildren(source.cloneNode(true));
  if (mathMirrorHost.parentNode !== content) content.replaceChildren(mathMirrorHost);
  return true;
}

// ---------- Editor math in the paper's Times math font ----------
// MathLive draws equations with its own fonts while one is being edited. The
// rest of the time (and in the preview above the keyboard, and on the keyboard
// keys) the same LaTeX is drawn by the paper's math engine, so the editor
// looks like the printed test.

// Empty slots show as a light box.
function editorTex(latex) {
  return forceDisplayFractions(normalizeLatexForKatex(String(latex || '')))
    .replace(/\\placeholder(?:\[[^\]]*\])?\{[^{}]*\}/g, '{\\color{#9aa79f}{\\square}}')
    .replace(/#[@0?]/g, '{\\color{#9aa79f}{\\square}}');
}

function editorMathHtml(latex, display) {
  if (!mathEngine) return '';
  const tex = editorTex(latex).trim();
  if (!tex) return '';
  try {
    if (display) return mathEngine.texToSvgHtml(extractDisplayEquationTag(tex).formula, true);
    return mathEngine.texToSvgHtml(`\\displaystyle ${tex}`, false);
  } catch {
    return '';
  }
}

const FIELD_VIEW_CSS = `
  .tm-math-view { display: none; }
  :host([data-termes]:not(:focus-within)) .tm-math-view { display: inline-block; vertical-align: middle; line-height: 0; padding: .12em 0; }
  :host([data-termes]:not(:focus-within)) .ML__content { display: none !important; }
  .tm-math-view mjx-container { display: inline-block !important; margin: 0 !important; padding: 0 !important; direction: ltr; white-space: nowrap; }
  .tm-math-view svg { overflow: visible; }
`;

// Puts the Times drawing of a field's value in its shadow root (shown while it is not being edited).
function updateFieldView(field) {
  const root = field?.shadowRoot;
  if (!root) return;
  const html = editorMathHtml(field.value, field.classList.contains('question-math-display'));
  let view = root.querySelector('.tm-math-view');
  if (!html) {
    view?.remove();
    field.removeAttribute('data-termes');
    return;
  }
  if (!root.querySelector('[data-testmaker-math-view]')) {
    const style = document.createElement('style');
    style.dataset.testmakerMathView = '';
    style.textContent = FIELD_VIEW_CSS;
    root.append(style);
  }
  const content = root.querySelector('.ML__content');
  if (!content) return;
  if (!view || view.parentNode !== content.parentNode) {
    view?.remove();
    view = document.createElement('span');
    view.className = 'tm-math-view';
    content.before(view);
  }
  view.innerHTML = html;
  field.setAttribute('data-termes', '');
}

function refreshEditorMath() {
  for (const field of document.querySelectorAll('math-field.question-math')) updateFieldView(field);
  termesKeycaps();
}

// The keyboard keys: each key's LaTeX drawn in the Times math font.
const keycapCache = new Map();
function termesKeycaps() {
  if (!mathEngine) return;
  for (const cap of document.querySelectorAll('.MLK__keycap[data-keycap-value]:not([data-termes])')) {
    cap.setAttribute('data-termes', '');
    const source = cap.dataset.keycapValue;
    const label = [...cap.childNodes].find((node) => (node.nodeType === Node.ELEMENT_NODE && node.classList.contains('ML__latex'))
      || (node.nodeType === Node.TEXT_NODE && node.textContent.trim()));
    if (!label || !source) continue;
    // A key with a plain label (÷ on the fraction key) shows that label, not what it inserts.
    const tex = label.nodeType === Node.TEXT_NODE ? label.textContent.trim() : source;
    if (!keycapCache.has(tex)) {
      let html = '';
      try { html = mathEngine.texToSvgHtml(editorTex(tex), false); } catch { html = ''; }
      keycapCache.set(tex, html);
    }
    const html = keycapCache.get(tex);
    if (!html) continue;
    const span = document.createElement('span');
    // ML__latex: MathLive's own key sizes (small keys and so on) still apply.
    span.className = 'ML__latex tm-keycap-math';
    span.innerHTML = html;
    label.replaceWith(span);
  }
  requestAnimationFrame(fitKeycapMath);
}

// Tall or wide drawings (the integral key) shrink to fit inside their key.
function fitKeycapMath() {
  for (const span of document.querySelectorAll('.tm-keycap-math:not([data-fitted])')) {
    const cap = span.closest('.MLK__keycap');
    const svg = span.querySelector('svg');
    const capBox = cap?.getBoundingClientRect();
    const box = svg?.getBoundingClientRect();
    if (!capBox?.width || !box?.width) continue; // not on screen yet
    span.setAttribute('data-fitted', '');
    const scale = Math.min(1, (capBox.width * 0.86) / box.width, (capBox.height * 0.78) / box.height);
    if (scale < 0.98) span.style.fontSize = `${(scale * 100).toFixed(1)}%`;
  }
}

let keyboardObserver = null;
function watchKeyboard() {
  termesKeycaps();
  const keyboard = document.querySelector('.ML__keyboard');
  if (!keyboard || keyboardObserver) return;
  keyboardObserver = new MutationObserver(() => termesKeycaps());
  // Other keyboard pages are laid out only when shown.
  keyboard.addEventListener('click', () => requestAnimationFrame(fitKeycapMath));
  keyboardObserver.observe(keyboard, { childList: true, subtree: true });
}

// The preview above the keyboard: the Times drawing with the caret drawn
// inside it. A hidden copy of the field gets a marker symbol typed at the
// caret, so the caret lands in exactly the right spot (in an exponent, a
// fraction, a root...) and takes the size of what is around it.
const CARET_MARK = '\\Finv'; // a symbol no test uses
let caretProbe = null;
function valueWithCaret(field) {
  if (!caretProbe?.isConnected) {
    caretProbe = document.createElement('math-field');
    caretProbe.setAttribute('math-virtual-keyboard-policy', 'manual');
    caretProbe.setAttribute('aria-hidden', 'true');
    caretProbe.tabIndex = -1;
    caretProbe.style.cssText = 'position:fixed;left:-10000px;top:0;width:600px;visibility:hidden;pointer-events:none';
    document.body.append(caretProbe);
    caretProbe.macros = { tag: '\\text{(#1)}' };
  }
  try {
    caretProbe.value = field.value;
    caretProbe.position = field.position;
    caretProbe.insert(CARET_MARK, { format: 'latex', insertionMode: 'replaceSelection', selectionMode: 'after', silenceNotifications: true });
    const value = caretProbe.value;
    return value.includes(CARET_MARK) ? value : null;
  } catch {
    return null;
  }
}

function renderReviewInTermes(field, content) {
  const display = field.classList.contains('question-math-display');
  const marked = valueWithCaret(field);
  const caret = '\\class{tm-caret}{\\rule[-0.24em]{0.055em}{1.06em}}\\kern-0.055em ';
  // In an empty slot the caret sits before the slot's light box, as in MathLive.
  const slot = '{\\color{#9aa79f}{\\square}}';
  const html = marked
    ? editorMathHtml(marked.replace(/\{\s*\\Finv\s*\}/g, `{${caret}${slot}}`).split(CARET_MARK).join(caret), display)
    : editorMathHtml(field.value, display);
  if (!html) return false;
  let box = content.querySelector('.math-review-termes');
  if (!box) {
    box = document.createElement('span');
    box.className = 'math-review-termes';
    content.replaceChildren(box);
  }
  box.innerHTML = html;
  // Long equations scroll so the caret stays in view.
  requestAnimationFrame(() => {
    const mark = box.querySelector('.tm-caret');
    if (!mark) return;
    const at = mark.getBoundingClientRect();
    const view = content.getBoundingClientRect();
    if (at.left < view.left + 16) content.scrollLeft -= view.left + 16 - at.left;
    else if (at.right > view.right - 16) content.scrollLeft += at.right - (view.right - 16);
  });
  return true;
}

let mathReviewFrame = 0;
function scheduleMathReviewUpdate(field) {
  cancelAnimationFrame(mathReviewFrame);
  // MathLive re-renders on the next frame after an edit or caret move.
  mathReviewFrame = requestAnimationFrame(() => requestAnimationFrame(() => updateMathReview(field)));
}

if (window.mathVirtualKeyboard) {
  window.mathVirtualKeyboard.addEventListener('virtual-keyboard-toggle', () => requestAnimationFrame(watchKeyboard));
  window.mathVirtualKeyboard.addEventListener('virtual-keyboard-toggle', positionMathReviewPanel);
  window.mathVirtualKeyboard.addEventListener('geometrychange', positionMathReviewPanel);
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizeLogo(logo = {}) {
  if (!logo || typeof logo !== 'object') logo = {};
  return {
    dataUrl: typeof logo.dataUrl === 'string' ? logo.dataUrl : '',
    size: Math.max(10, Math.min(50, Number.parseInt(logo.size, 10) || 25)),
    position: ['left', 'center', 'right'].includes(logo.position) ? logo.position : 'center',
  };
}

function loadTests() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(stored)) return [];
    return stored.filter((test) => test && typeof test.id === 'string' && Array.isArray(test.questions)).map((test) => ({
      id: test.id,
      title: typeof test.title === 'string' ? test.title : '',
      language: test.language === 'en' ? 'en' : test.language === 'ar' ? 'ar' : (language || 'ar'),
      lineSpacing: normalizeLineSpacing(test.lineSpacing),
      fontSize: test.fontSize === undefined ? LEGACY_FONT_SIZE : normalizeFontSize(test.fontSize),
      questionSeparator: normalizeQuestionSeparator(test.questionSeparator),
      marksStyle: normalizeMarksStyle(test.marksStyle),
      questionLabel: test.questionLabel === 'slash' ? 'slash' : 'colon',
      subLetters: test.subLetters === 'arabic' ? 'arabic' : 'latin',
      numerals: test.numerals === 'eastern' ? 'eastern' : 'western',
      ...(test.listDefaults && typeof test.listDefaults === 'object' ? { listDefaults: test.listDefaults } : {}),
      paperNote: typeof test.paperNote === 'string' ? test.paperNote : '',
      answerSpace: test.answerSpace === true,
      answerSubquestions: test.answerSubquestions === true,
      header: {
        left: typeof test.header?.left === 'string' ? test.header.left : '',
        center: typeof test.header?.center === 'string' ? test.header.center : '',
        right: typeof test.header?.right === 'string' ? test.header.right : '',
        logos: (Array.isArray(test.header?.logos)
          ? test.header.logos
          : test.header?.logo?.dataUrl ? [test.header.logo] : [])
          .map(normalizeLogo)
          .filter((logo) => logo.dataUrl),
      },
      footerPieces: Array.isArray(test.footerPieces) ? test.footerPieces.map((piece) => typeof piece === 'string' ? piece : '') : [],
      updatedAt: test.updatedAt || new Date(0).toISOString(),
      questions: test.questions.filter((question) => question && typeof question === 'object').map((question) => ({
        id: typeof question.id === 'string' ? question.id : makeId(),
        text: typeof question.text === 'string' ? question.text : '',
        marks: normalizeMarks(question.marks),
        section: question.section && typeof question.section.title === 'string'
          ? { title: question.section.title, marks: normalizeMarks(question.section.marks) } : null,
        subquestions: Array.isArray(question.subquestions) ? question.subquestions
          .filter((subquestion) => subquestion && typeof subquestion === 'object')
          .map((subquestion) => ({
            id: typeof subquestion.id === 'string' ? subquestion.id : makeId(),
            text: typeof subquestion.text === 'string' ? subquestion.text : '',
            marks: normalizeMarks(subquestion.marks),
          })) : [],
      })),
    }));
  } catch {
    return [];
  }
}

function currentTest() {
  return tests.find((test) => test.id === currentTestId) || null;
}

function testLanguage(test = currentTest()) {
  return test?.language === 'en' ? 'en' : 'ar';
}

function normalizeMarks(value) {
  const number = Number.parseFloat(value);
  return Number.isFinite(number) && number > 0 ? Math.round(Math.min(number, 1000) * 100) / 100 : null;
}

// "1 mark / 2 marks"; Arabic: درجة واحدة، درجتان، 3-10 درجات، 11+ درجة.
function normalizeMarksStyle(value) {
  return value === 'short' ? 'short' : 'full';
}

function marksText(marks, selectedLanguage, style = normalizeMarksStyle(currentTest()?.marksStyle)) {
  const value = normalizeMarks(marks);
  if (!value) return '';
  const number = localDigits(value);
  if (normalizeMarksStyle(style) === 'short') return selectedLanguage === 'ar' ? `${number} د` : `${number} M`;
  if (selectedLanguage !== 'ar') return value === 1 ? '1 mark' : `${number} marks`;
  if (value === 1) return 'درجة واحدة';
  if (value === 2) return 'درجتان';
  if (Number.isInteger(value) && value >= 3 && value <= 10) return `${number} درجات`;
  return `${number} درجة`;
}

function normalizeQuestionSeparator(value) {
  return ['solid', 'dashed'].includes(value) ? value : 'none';
}

function normalizeFontSize(value) {
  const parsed = Number.parseInt(value, 10);
  return FONT_SIZES.includes(parsed) ? parsed : DEFAULT_FONT_SIZE;
}

// Amiri (the Arabic letters) is tall, so Arabic lines get 1.4 times the
// room at each line spacing; otherwise lines touch. Latin text fits at 1.
const ARABIC_LINE_HEIGHT = 1.4;
function lineHeightFor(lineSpacing, selectedLanguage) {
  const spacing = normalizeLineSpacing(lineSpacing);
  return String(selectedLanguage === 'ar' ? Math.round(spacing * ARABIC_LINE_HEIGHT * 100) / 100 : spacing);
}

function normalizeLineSpacing(value) {
  const parsed = Number.parseFloat(value);
  return [1, 1.15, 1.25, 1.5, 1.75, 2].includes(parsed) ? parsed : 1;
}

let persistTimer = null;
function persistTests() {
  window.clearTimeout(persistTimer);
  saveStatusText.textContent = translations[language].saving;
  saveStatus.classList.add('is-saving');
  persistTimer = window.setTimeout(persistTestsNow, 400);
}

function flushPendingSave() {
  if (persistTimer === null) return;
  persistTestsNow();
}

function persistTestsNow() {
  window.clearTimeout(persistTimer);
  persistTimer = null;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tests));
    saveStatusText.textContent = translations[language].savedDraft;
    saveStatus.classList.remove('save-status--error', 'is-saving');
  } catch (error) {
    console.error('Could not save tests', error);
    saveStatusText.textContent = translations[language].saveFailed;
    saveStatus.classList.remove('is-saving');
    saveStatus.classList.add('save-status--error');
  }
}

function updateCurrentTestTimestamp() {
  const test = currentTest();
  if (!test) return;
  test.updatedAt = new Date().toISOString();
  persistTests();
}

function applyLanguage(nextLanguage) {
  language = nextLanguage;
  const isArabic = language === 'ar';
  const strings = translations[language];
  document.documentElement.lang = language;
  document.documentElement.dir = isArabic ? 'rtl' : 'ltr';
  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = strings[element.dataset.i18n] || '';
  }
  for (const element of document.querySelectorAll('[data-i18n-aria]')) {
    element.setAttribute('aria-label', strings[element.dataset.i18nAria] || '');
  }
  for (const element of document.querySelectorAll('[data-i18n-placeholder]')) {
    element.placeholder = strings[element.dataset.i18nPlaceholder] || '';
  }
  languageButton.querySelector('.language-button-label').textContent = isArabic ? 'English' : 'العربية';
  if (currentTestId) updateEditorTitle();
  renderFigureList();
  languageButton.setAttribute('aria-label', isArabic ? 'Switch to English' : 'Switch to Arabic');
  localStorage.setItem('testmaker-language', language);
  renderTestList();
  if (currentTest()) {
    renderQuestionCards();
    renderFooterPieceInputs(currentTest());
    renderPaperLogoControls(currentTest());
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function renderMixedText(text, selectedLanguage = language, largeInlineMath = false, mathOutput = 'html') {
  const parsed = new DOMParser().parseFromString(`<div>${String(text || '')}</div>`, 'text/html');
  const renderNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return renderMathInText(node.textContent, largeInlineMath, mathOutput);
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const tag = node.tagName.toLowerCase();
    // A Quran quote: its exact text in the Mushaf font, never changed.
    if (node.classList.contains('quran-verse')) return quranPaperMarkup(node.textContent);
    if (node.classList.contains('poem')) {
      const poem = readPoem(node);
      if (!poem.lines.length) return '';
      const inline = poemFollowsText(node);
      // Text after a poem that started on a line of text goes on a new line under it.
      return poemMarkup(poem, inline) + (inline && textFollowsPoem(node) ? '<br>' : '');
    }
    const children = [...node.childNodes].map(renderNode).join('');
    if (tag === 'br') return '<br>';
    if (tag === 'strong' || tag === 'b') return `<strong>${children}</strong>`;
    if (tag === 'em' || tag === 'i') return `<em>${children}</em>`;
    if (tag === 'u') return `<u>${children}</u>`;
    if (tag === 'ol') {
      const items = [...node.children].filter((child) => child.tagName.toLowerCase() === 'li');
      const listDirection = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
      const markerType = node.dataset.markerType === 'alpha' ? 'alpha' : 'number';
      const markerLanguage = node.dataset.markerLanguage === 'ar' ? 'ar'
        : node.dataset.markerLanguage === 'en' ? 'en'
          : DEFAULT_LIST_MARKER_LANGUAGE;
      const markerStyle = normalizeListMarkerStyle(node.dataset.markerStyle, markerType);
      const columns = node.classList.contains('question-tabular-list')
        ? Math.max(1, Math.min(12, Number.parseInt(node.dataset.columns || '1', 10) || 1))
        : 0;
      const classes = `question-numbered-list${markerType === 'alpha' ? ' question-alpha-list' : ''}${columns ? ' question-tabular-list' : ''}`;
      const layout = `${columns ? ` style="--list-columns:${columns}"` : ''} data-marker-type="${markerType}" data-marker-style="${markerStyle}" data-marker-language="${markerLanguage}"`;
      return `<ol class="${classes}" dir="${listDirection}"${layout}>${items.map((item, index) => {
        // Pictures stay inside their list item (they are not moved beside the question).
        const content = trimListItemBreaks([...item.childNodes].map(renderNode).join(''))
          .replace(/class="paper-figure paper-figure--(?:float|center)"/g, 'class="paper-figure paper-figure--in-list"');
        return `<li><bdi class="question-list-marker" dir="ltr">${questionListMarker(index, markerType, markerStyle, markerLanguage, selectedLanguage)}</bdi><span class="question-list-item-content">${content}</span></li>`;
      }).join('')}</ol>`;
    }
    if (tag === 'img') return paperFigureMarkup(node, selectedLanguage);
    if (tag === 'table') {
      const { borders, header } = questionTableOptions(node);
      const rows = [...node.rows].map((row) => `<tr>${[...row.cells].map((cell) => `<td>${trimListItemBreaks([...cell.childNodes].map(renderNode).join(''))}</td>`).join('')}</tr>`).join('');
      return `<table class="question-table" dir="${selectedLanguage === 'ar' ? 'rtl' : 'ltr'}" data-borders="${borders ? 1 : 0}" data-header="${header ? 1 : 0}"><tbody>${rows}</tbody></table>`;
    }
    if (['caption', 'tbody', 'thead', 'tfoot', 'tr', 'td', 'th'].includes(tag)) return '';
    if (tag === 'ul') return `<ul>${children}</ul>`;
    if (tag === 'li') return `<li>${children}</li>`;
    if (tag === 'span') {
      const color = sanitizeTextColor(node.style.color);
      return color ? `<span style="color:${color}">${children}</span>` : children;
    }
    if (tag === 'font') {
      const color = sanitizeTextColor(node.getAttribute('color'));
      return color ? `<span style="color:${color}">${children}</span>` : children;
    }
    if (tag === 'div' || tag === 'p') return `${children}${node.nextElementSibling ? '<br>' : ''}`;
    return children;
  };
  return [...parsed.body.firstElementChild.childNodes].map(renderNode).join('');
}

// A list item can carry the empty-line placeholder <br> before or after its
// content; drawn, it pushes the content below the marker.
function trimListItemBreaks(markup) {
  return String(markup).replace(/^(?:\s|<br>)+/, '').replace(/(?:\s|<br>)+$/, '');
}

function sanitizeTextColor(color) {
  const value = String(color || '').trim();
  return /^(#[\da-f]{3,8}|[a-z]{3,20}|rgba?\([\d\s.,%]+\))$/i.test(value) ? value : '';
}

function renderMathInText(value, largeInlineMath = false, mathOutput = 'html') {
  const source = String(value || '');
  const parts = [];
  const mathPattern = MATH_PATTERN;
  const plain = (text) => escapeHtml(unescapeDollars(text)).replace(/\n/g, '<br>');
  // Inline math always has a space on each side, unless one was typed, it is
  // at the start or end, or punctuation/brackets touch it ("(x)", "x.", "x،").
  const invisible = /[\u200B-\u200D\u2060\uFEFF]/g;
  // gap: a space belongs there (typed or not); space: one must be added.
  const gapBefore = (text) => { const visible = text.replace(invisible, ''); return Boolean(visible) && !/[(\[{«"'\u2018\u201C/-]$/.test(visible) && !/^\s*$/.test(visible.slice(-1) === '\n' ? '' : visible); };
  const gapAfter = (text) => { const visible = text.replace(invisible, ''); return Boolean(visible.trim()) && !/^[.,،؛;:!?؟)\]}»"'\u2019\u201D/%-]/.test(visible) && !/^\n/.test(visible); };
  const GAP = '<span class="math-gap"></span>';
  let cursor = 0;
  for (const match of source.matchAll(mathPattern)) {
    const display = match[1] !== undefined;
    const before = source.slice(cursor, match.index);
    if (before) parts.push(plain(before));
    if (!display && gapBefore(before)) parts.push(/\s$/.test(before.replace(invisible, '')) ? GAP : ` ${GAP}`);
    parts.push(renderMathMarkup(display ? match[1] : match[2], display, largeInlineMath, mathOutput));
    cursor = match.index + match[0].length;
    if (!display) {
      const next = source.slice(cursor).match(/^[^$]*/)[0];
      if (gapAfter(next)) parts.push(/^\s/.test(next.replace(invisible, '')) ? GAP : `${GAP} `);
    }
  }
  if (cursor < source.length) parts.push(plain(source.slice(cursor)));
  return parts.join('');
}

// Fractions are always shown big (\dfrac), even inside other fractions, cases,
// matrices and tables. Exponents and subscripts keep the small size, where a
// big fraction would be unreadable. \tfrac stays small on purpose.
function forceDisplayFractions(latex) {
  const source = String(latex || '');
  if (!source.includes('\\frac')) return source;
  let result = '';
  const scriptStack = [false];
  let pendingScript = false;
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (char === '\\') {
      const name = /^[a-zA-Z]+/.exec(source.slice(index + 1))?.[0];
      const token = name ? `\\${name}` : source.slice(index, index + 2);
      const inScript = pendingScript || scriptStack[scriptStack.length - 1];
      result += name === 'frac' && !inScript ? '\\dfrac' : token;
      index += token.length;
      // A command right after ^ or _ (like ^\frac12) is the whole script.
      if (name !== 'frac' || !pendingScript) pendingScript = false;
      continue;
    }
    if (char === '^' || char === '_') {
      pendingScript = true;
    } else if (char === '{') {
      scriptStack.push(pendingScript || scriptStack[scriptStack.length - 1]);
      pendingScript = false;
    } else if (char === '}') {
      if (scriptStack.length > 1) scriptStack.pop();
      pendingScript = false;
    } else if (!/\s/.test(char)) {
      pendingScript = false;
    }
    result += char;
    index += 1;
  }
  return result;
}

function renderMathMarkup(source, display, largeInlineMath = false, mathOutput = 'html') {
  let normalized = forceDisplayFractions(normalizeLatexForKatex(source));
  // Big fractions in neighbouring rows of cases/matrices would touch: add a little room between rows.
  if (normalized.includes('\\dfrac') && normalized.includes('\\begin{')) {
    normalized = normalized.replace(/\\\\(?!\s*\[)/g, '\\\\[0.75em]');
  }
  const { formula, tag: equationTag } = display
    ? extractDisplayEquationTag(normalized)
    : { formula: !display && largeInlineMath ? `\\displaystyle ${normalized}` : normalized, tag: '' };
  let markup;
  if (mathReady()) {
    // Times math (TeX Gyre Termes, as in LaTeX's newtx), drawn as SVG.
    try {
      markup = `<span class="paper-math${display ? ' paper-math--display' : ''}">${mathEngine.texToSvgHtml(formula, display)}</span>`;
    } catch {
      markup = `<span class="paper-math paper-math--error">${escapeHtml(source)}</span>`;
    }
    if (!display) return markup;
    return `<span class="katex-display-row" dir="ltr"><span class="katex-display-formula">${markup}</span>${equationTag ? `<span class="katex-equation-tag">(${escapeHtml(equationTag)})</span>` : ''}</span>`;
  }
  // Fallback if the math engine could not load: KaTeX.
  markup = katex.renderToString(formula, {
    displayMode: display,
    throwOnError: false,
    trust: false,
    strict: 'ignore',
    output: mathOutput,
  }).replace(/\s*\n\s*/g, ' '); // Keep SVG path data on one line.
  if (mathOutput === 'html') {
    // Mark only literal number glyphs. This lets the PDF stylesheet use the
    // embedded paper font without changing KaTeX's symbols/SVGs.
    markup = markup.replace(
      /<span class="mord([^\"]*)">([0-9.,]+)<\/span>/g,
      '<span class="mord$1 pdf-number" style="font-family:\'Paper Serif\',\'Paper Arabic\',serif !important;font-style:normal">$2</span>',
    );
  }
  if (!display) return markup;
  return `<span class="katex-display-row" dir="ltr"><span class="katex-display-formula">${markup}</span>${equationTag ? `<span class="katex-equation-tag">(${escapeHtml(equationTag)})</span>` : ''}</span>`;
}

function extractDisplayEquationTag(source) {
  let formula = String(source || '');
  const explicitTag = formula.match(/\\tag\*?\{([^{}]*)\}|\\text\{\(([^{}]*)\)\}/);
  if (explicitTag) {
    return {
      formula: formula.replace(explicitTag[0], ''),
      tag: (explicitTag[1] ?? explicitTag[2]).replace(/^\((.*)\)$/, '$1'),
    };
  }

  // MathLive may serialize the text template's parentheses as ordinary atoms.
  const ending = formula.match(/\\end\{([^}]+)\}\s*$/);
  const body = ending ? formula.slice(0, ending.index) : formula;
  // Require a space before it, so f(x) or g(1) at the end stays in the formula.
  const trailingNumber = body.match(/(?:\s|\\[;,:]|\\q?quad)\s*\(([\dA-Za-z.-]+)\)\s*$/);
  if (!trailingNumber) return { formula, tag: '' };
  return {
    formula: `${body.slice(0, trailingNumber.index).trimEnd()}${ending ? ending[0] : ''}`,
    tag: trailingNumber[1],
  };
}

function normalizeLatexForKatex(source) {
  const marker = '\\displaylines{';
  let result = '';
  let cursor = 0;
  while (true) {
    const startMarker = source.indexOf(marker, cursor);
    if (startMarker < 0) return result + source.slice(cursor);
    result += source.slice(cursor, startMarker);
    const bodyStart = startMarker + marker.length;
    let depth = 1;
    let index = bodyStart;
    for (; index < source.length && depth > 0; index += 1) {
      if (source[index] === '\\') { index += 1; continue; }
      if (source[index] === '{') depth += 1;
      else if (source[index] === '}') depth -= 1;
    }
    if (depth !== 0) return result + source.slice(startMarker);
    result += `\\begin{gathered}${source.slice(bodyStart, index - 1)}\\end{gathered}`;
    cursor = index;
  }
}

function renderRichEditorMarkup(text, editor) {
  const parsed = new DOMParser().parseFromString(`<div>${String(text || '')}</div>`, 'text/html');
  const fragment = document.createDocumentFragment();
  const appendText = (parent, value) => {
    const mathPattern = MATH_PATTERN;
    let cursor = 0;
    for (const match of String(value || '').matchAll(mathPattern)) {
      let before = String(value).slice(cursor, match.index);
      const display = match[1] !== undefined;
      if (display && before.endsWith('\n')) before = before.slice(0, -1);
      appendPlain(parent, before);
      parent.append(createQuestionEquation(display ? match[1] : match[2], display, editor));
      // An invisible character after every equation gives the caret a place to
      // go (after display math it is the empty line for the next text).
      parent.append(document.createTextNode('\u200B'));
      cursor = match.index + match[0].length;
      if (display && String(value)[cursor] === '\n') cursor += 1;
    }
    appendPlain(parent, String(value || '').slice(cursor));
  };
  const appendPlain = (parent, value) => {
    unescapeDollars(value).split('\n').forEach((line, index) => {
      if (index) parent.append(document.createElement('br'));
      if (line) parent.append(document.createTextNode(addKashida(line)));
    });
  };
  const copyNode = (node, parent) => {
    if (node.nodeType === Node.TEXT_NODE) { appendText(parent, node.textContent); return; }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'br') { parent.append(document.createElement('br')); return; }
    if (node.classList.contains('poem') || node.classList.contains('poem-block')) {
      const poem = node.classList.contains('poem-block') ? JSON.parse(node.dataset.poem || '{"lines":[]}') : readPoem(node);
      if (poem.lines?.length) {
        parent.append(createEditorPoem(poem, editor));
        if (poemFollowsText(node) && textFollowsPoem(node)) parent.append(document.createElement('br'));
        else parent.append(document.createTextNode('\u200B'));
      }
      return;
    }
    if (node.classList.contains('quran-verse')) {
      const text = node.querySelector('.quran-text')?.textContent ?? node.textContent;
      parent.append(createEditorQuran(node.dataset.ref, text));
      return;
    }
    if (tag === 'img') {
      const options = questionFigureOptions(node);
      if (options.src) parent.append(createEditorFigure(options, editor));
      return;
    }
    if (tag === 'table') {
      const rows = [...node.rows].map((row) => [...row.cells]);
      const table = createEditorTable(rows.length, Math.max(1, ...rows.map((cells) => cells.length)), questionTableOptions(node), editor, (cell, rowIndex, columnIndex) => {
        const source = rows[rowIndex]?.[columnIndex];
        if (!source) return;
        cell.replaceChildren();
        [...source.childNodes].forEach((child) => copyNode(child, cell));
        if (!cell.childNodes.length) cell.append(document.createElement('br'));
      });
      parent.append(table);
      return;
    }
    if (tag === 'li') {
      const output = document.createElement('li');
      const marker = document.createElement('bdi');
      marker.className = 'question-list-marker';
      marker.dir = 'ltr';
      marker.contentEditable = 'false';
      const list = node.parentElement;
      const markerType = list.dataset.markerType === 'alpha' ? 'alpha' : 'number';
      const markerStyle = normalizeListMarkerStyle(list.dataset.markerStyle, markerType);
      const selectedLanguage = testLanguage();
      const markerLanguage = list.dataset.markerLanguage === 'ar' ? 'ar'
        : list.dataset.markerLanguage === 'en' ? 'en'
          : DEFAULT_LIST_MARKER_LANGUAGE;
      marker.textContent = questionListMarker([...list.children].filter((item) => item.tagName.toLowerCase() === 'li').indexOf(node), markerType, markerStyle, markerLanguage, selectedLanguage);
      output.append(marker);
      [...node.childNodes].filter((child) => !child.classList?.contains('question-list-marker')).forEach((child) => copyNode(child, output));
      parent.append(output);
      return;
    }
    const outputTag = ['strong', 'b', 'em', 'i', 'u', 'ol', 'ul', 'li', 'span', 'font'].includes(tag)
      ? (tag === 'b' ? 'strong' : tag === 'i' ? 'em' : tag === 'font' ? 'span' : tag)
      : null;
    if (!outputTag) {
      // A <div>/<p> line after text keeps its line break before it, too.
      if (['div', 'p'].includes(tag) && startsNewLine(node)) parent.append(document.createElement('br'));
      [...node.childNodes].forEach((child) => copyNode(child, parent));
      if (['div', 'p'].includes(tag) && node.nextElementSibling) parent.append(document.createElement('br'));
      return;
    }
    const output = document.createElement(outputTag);
    if (outputTag === 'ol') {
      const markerType = node.dataset.markerType === 'alpha' || node.classList.contains('question-alpha-list') ? 'alpha' : 'number';
      output.className = markerType === 'alpha'
        ? 'question-numbered-list question-alpha-list question-numbered-list--editable'
        : 'question-numbered-list question-numbered-list--editable';
      output.dir = testLanguage() === 'ar' ? 'rtl' : 'ltr';
      output.dataset.markerType = markerType;
      output.dataset.markerStyle = normalizeListMarkerStyle(node.dataset.markerStyle, markerType);
      output.dataset.markerLanguage = node.dataset.markerLanguage === 'ar' ? 'ar'
        : node.dataset.markerLanguage === 'en' ? 'en'
          : DEFAULT_LIST_MARKER_LANGUAGE;
      if (node.classList.contains('question-tabular-list')) {
        output.classList.add('question-tabular-list', 'question-tabular-list--editable');
        output.dataset.columns = String(Math.max(1, Math.min(12, Number.parseInt(node.dataset.columns || '1', 10) || 1)));
        output.style.setProperty('--list-columns', output.dataset.columns);
      }
    }
    if (outputTag === 'span') {
      const color = sanitizeTextColor(tag === 'font' ? node.getAttribute('color') : node.style.color);
      if (color) output.style.color = color;
    }
    [...node.childNodes].forEach((child) => copyNode(child, output));
    if (outputTag === 'ol') {
      output.append(createListSettingsButton(output, editor));
    }
    parent.append(output);
  };
  [...parsed.body.firstElementChild.childNodes].forEach((node) => copyNode(node, fragment));
  return fragment;
}

function applyMathFieldFontOverrides(field) {
  // MathLive renders editable equations in a shadow root with its own font
  // classes, so the regular page stylesheet cannot reach their glyphs.
  const root = field.shadowRoot;
  if (!root || root.querySelector('[data-testmaker-math-fonts]')) return;
  const style = document.createElement('style');
  style.dataset.testmakerMathFonts = '';
  style.textContent = `
    .ML__mathit { font-family: "Paper Serif", "Paper Arabic", serif !important; }
    .ML__cmr { font-family: "Paper Serif", "Paper Arabic", serif !important; }
  `;
  root.append(style);
}

function createQuestionMathField(source = '', display = false, editor) {
  const field = document.createElement('math-field');
  applyMathFieldFontOverrides(field);
  field.className = display ? 'question-math question-math-display' : 'question-math';
  field.setAttribute('math-virtual-keyboard-policy', 'auto');
  field.setAttribute('smart-fence', '');
  field.setAttribute('aria-label', display ? 'Display equation' : 'Inline equation');
  // MathLive's `macros` getter throws until the field is mounted. These fields
  // are constructed detached while inserting/rendering question content, so
  // set the custom macro directly instead of reading `field.macros` here.
  field.macros = { tag: '\\text{(#1)}' };
  field.mathModeSpace = '\\;';
  field.dir = 'ltr';
  field.value = forceDisplayFractions(display ? asMultilineDisplayMath(source) : (source || '\\placeholder{}'));
  // The Times drawing once MathLive has built its content (next frame).
  requestAnimationFrame(() => updateFieldView(field));
  field.addEventListener('input', () => {
    // Show new fractions big right away, keeping the caret where it was
    // (\frac and \dfrac have the same structure, so offsets don't move).
    const value = field.value;
    const bigFractions = forceDisplayFractions(value);
    if (bigFractions !== value) {
      const selection = field.selection;
      field.setValue(bigFractions, { silenceNotifications: true });
      try { field.selection = selection; } catch { /* keep the default caret */ }
    }
    syncTestFromEditors();
    updateMathReview(field);
    scheduleMathReviewUpdate(field);
  });
  field.addEventListener('selection-change', () => {
    if (activeMathReviewField === field) scheduleMathReviewUpdate(field);
  });
  field.addEventListener('beforeinput', (event) => {
    if (!display || event.inputType !== 'insertLineBreak') return;
    event.preventDefault();
    field.executeCommand('addRowAfter');
  });
  field.addEventListener('focusin', () => {
    field.classList.add('is-editing');
    activeRichEditor = editor;
    updateMathReview(field);
    scheduleMathReviewUpdate(field);
  });
  field.addEventListener('focusout', () => {
    field.classList.remove('is-editing');
    updateFieldView(field);
    window.setTimeout(() => {
      if (activeMathReviewField === field && !window.mathVirtualKeyboard?.visible) {
        activeMathReviewField = null;
        if (mathReviewPanel) mathReviewPanel.hidden = true;
      }
    }, 120);
    if (!display) return;
    const { formula, tag } = extractDisplayEquationTag(field.value);
    if (!tag) return;
    field.value = formula;
    setEquationNumberLabel(field, tag);
    syncTestFromEditors();
  });
  // The arrows at either end of the equation carry on into the text:
  // right/down after it, left/up before it.
  field.addEventListener('move-out', (event) => {
    event.preventDefault();
    const equation = field.closest('.question-equation-wrap');
    if (equation) placeCaretBesideEquation(equation, ['forward', 'downward'].includes(event.detail?.direction));
  });
  // Backspace in an empty equation removes it (the caret stays where it was).
  field.addEventListener('beforeinput', (event) => {
    if (event.inputType !== 'deleteContentBackward') return;
    if (field.value.replace(/\\placeholder(\[[^\]]*\])?\{[^{}]*\}/g, '').trim()) return;
    event.preventDefault();
    removeQuestionEquation(field, editor);
  });
  return field;
}

function asMultilineDisplayMath(source) {
  let expression = source || '\\placeholder{}';
  expression = expression
    .replaceAll('\\begin{gather}', '\\begin{gathered}')
    .replaceAll('\\end{gather}', '\\end{gathered}');
  if (/\\begin\{(?:aligned|gathered|align\*?|array|matrix|[pbvBV]?matrix|cases|split|multline\*?)\}/.test(expression)) return expression;
  return `\\begin{gathered}${expression}\\end{gathered}`;
}

function createQuestionEquation(source = '', display = false, editor) {
  const equation = document.createElement(display ? 'div' : 'span');
  equation.className = display ? 'question-equation-wrap question-equation-wrap-display' : 'question-equation-wrap';
  const parsed = display ? extractDisplayEquationTag(source) : { formula: source, tag: '' };
  const field = createQuestionMathField(parsed.formula, display, editor);
  equation.append(field, createEquationDeleteButton(field, editor));
  if (parsed.tag) setEquationNumberLabel(field, parsed.tag);
  return equation;
}

function setEquationNumberLabel(field, tag) {
  const equation = field.closest('.question-equation-wrap');
  if (!equation) return;
  equation.dataset.equationTag = tag;
  let label = equation.querySelector('.question-equation-number');
  if (!label) {
    label = document.createElement('span');
    label.className = 'question-equation-number';
    label.setAttribute('contenteditable', 'false');
    equation.append(label);
  }
  label.textContent = `(${tag})`;
}

function appendEquationNumber(source, tag) {
  if (!tag) return source;
  const ending = source.match(/\\end\{([^}]+)\}\s*$/);
  if (!ending) return `${source}\\text{(${tag})}`;
  return `${source.slice(0, ending.index)}\\text{(${tag})}${ending[0]}`;
}

function createEquationDeleteButton(field, editor) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'question-equation-delete';
  button.textContent = '×';
  button.title = translations[language].deleteEquation || 'Delete equation';
  button.setAttribute('aria-label', button.title);
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', (event) => {
    event.preventDefault();
    removeQuestionEquation(field, editor);
  });
  return button;
}

// Text right beside an equation for the caret: the invisible character if it
// is there, otherwise a new one.
function caretHolderBeside(equation, after) {
  const sibling = after ? equation.nextSibling : equation.previousSibling;
  if (sibling?.nodeType === Node.TEXT_NODE) return sibling;
  const holder = document.createTextNode('\u200B');
  if (after) equation.after(holder);
  else equation.before(holder);
  return holder;
}

// Leave an equation: the caret goes into the text right after (or before) it,
// with the phone's keyboard instead of the math one.
function placeCaretBesideEquation(equation, after) {
  const editor = equation.closest('.rich-question-editor');
  if (!editor) return;
  const holder = caretHolderBeside(equation, after);
  equation.querySelector('math-field')?.blur();
  window.mathVirtualKeyboard?.hide();
  editor.focus({ preventScroll: true });
  const range = document.createRange();
  range.setStart(holder, after ? (holder.data.startsWith('\u200B') ? 1 : 0) : holder.data.length);
  range.collapse(true);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  richCaretRange = range.cloneRange();
  activeRichEditor = editor;
}

// The equation right before (or after) the caret, with only invisible
// characters in between, or null.
function equationBesideCaret(editor, backward) {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !selection.isCollapsed) return null;
  const node = selection.anchorNode;
  const offset = selection.anchorOffset;
  if (!node || !editor.contains(node)) return null;
  const blank = (text) => !text.replace(/\u200B/g, '').length;
  let candidate;
  if (node.nodeType === Node.TEXT_NODE) {
    if (!blank(backward ? node.data.slice(0, offset) : node.data.slice(offset))) return null;
    candidate = backward ? node.previousSibling : node.nextSibling;
  } else {
    candidate = backward ? node.childNodes[offset - 1] : node.childNodes[offset];
  }
  while (candidate?.nodeType === Node.TEXT_NODE && blank(candidate.data)) {
    candidate = backward ? candidate.previousSibling : candidate.nextSibling;
  }
  return candidate?.nodeType === Node.ELEMENT_NODE && candidate.classList.contains('question-equation-wrap') ? candidate : null;
}

// Backspace right after an equation goes into it (at its end) instead of
// deleting it whole; Delete right before one goes in at its start.
function enterEquationOnDelete(event, editor) {
  if (!isDeleteEvent(event)) return;
  if (event.type === 'beforeinput' && !/^deleteContent(Backward|Forward)$/.test(event.inputType || '')) return;
  const backward = event.type === 'beforeinput' ? event.inputType === 'deleteContentBackward' : event.key === 'Backspace';
  const equation = equationBesideCaret(editor, backward);
  if (!equation) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const field = equation.querySelector('math-field');
  field.focus();
  field.executeCommand(backward ? 'moveToMathfieldEnd' : 'moveToMathfieldStart');
}

// Removes an equation and puts the caret where it was.
function removeQuestionEquation(field, editor) {
  const equation = field.closest('.question-equation-wrap') || field;
  const trailingText = equation.nextSibling?.nodeType === Node.TEXT_NODE ? equation.nextSibling : null;
  const caretNode = trailingText || document.createTextNode('\u200B');
  if (!trailingText) equation.after(caretNode); // right where the equation was
  equation.remove();
  editor.focus();
  const range = document.createRange();
  range.setStart(caretNode, 0);
  range.collapse(true);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  richCaretRange = range.cloneRange();
  activeRichEditor = editor;
  window.mathVirtualKeyboard?.hide();
  syncTestFromEditors();
}

// A <div>/<p> line that follows inline content (text, bold…) on the line before it.
function startsNewLine(node) {
  let previous = node.previousSibling;
  while (previous && previous.nodeType === Node.TEXT_NODE && !previous.textContent.replace(/[\u200B\s]/g, '')) previous = previous.previousSibling;
  if (!previous) return false;
  if (previous.nodeType === Node.TEXT_NODE) return true;
  return previous.nodeType === Node.ELEMENT_NODE && !previous.matches('br, div, p, ol, ul, table, .poem-block');
}

function serializeRichEditor(editor) {
  const visit = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return escapeHtml(removeKashida(node.textContent.replace(/\u200B/g, '')).replace(/\$/g, '\\$'));
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    if (node.classList.contains('question-equation-delete')) return '';
    if (node.classList.contains('poem-block')) {
      try { return poemSavedMarkup(JSON.parse(node.dataset.poem)); } catch { return ''; }
    }
    if (node.classList.contains('quran-verse')) return quranSavedMarkup(node.dataset.ref || '', node.querySelector('.quran-text')?.textContent || '');
    if (node.classList.contains('question-list-settings')) return '';
    if (node.classList.contains('question-table-settings')) return '';
    if (node.classList.contains('question-figure-wrap')) {
      const { src, width, align, drawing, figureId, push } = questionFigureOptions(node.querySelector('img'));
      return src ? `<img class="question-figure" src="${escapeHtml(src)}" data-width="${width}" data-align="${align}"${drawing ? ' data-kind="drawing"' : ''}${figureId ? ` data-figure-id="${figureId}"` : ''}${push && align === 'edge' ? ' data-push="1"' : ''}>` : '';
    }
    if (node.classList.contains('question-equation-wrap')) {
      const field = node.querySelector('math-field.question-math');
      const latex = appendEquationNumber(
        normalizeLatexForKatex(field?.value || ''),
        node.dataset.equationTag,
      );
      const meaningful = latex.replace(/\\placeholder(?:\[[^\]]*\])?\{\}/g, '')
        .replace(/\\(?:begin|end)\{[^}]+\}/g, '').trim();
      if (!meaningful) return '';
      return escapeHtml(field.classList.contains('question-math-display') ? `$$\n${latex}\n$$` : `$${latex}$`);
    }
    if (node.matches?.('math-field.question-math')) {
      const latex = normalizeLatexForKatex(node.value === '\\placeholder{}' ? '' : node.value);
      if (!latex) return '';
      return escapeHtml(node.classList.contains('question-math-display') ? `$$\n${latex}\n$$` : `$${latex}$`);
    }
    const tag = node.tagName.toLowerCase();
    if (tag === 'br') return '<br>';
    const content = [...node.childNodes].map(visit).join('');
    if (tag === 'ol') {
      const columns = node.classList.contains('question-tabular-list')
        ? Math.max(1, Math.min(12, Number.parseInt(node.dataset.columns || '1', 10) || 1))
        : 0;
      const markerType = node.dataset.markerType === 'alpha' ? 'alpha' : 'number';
      const markerStyle = normalizeListMarkerStyle(node.dataset.markerStyle, markerType);
      const markerLanguage = node.dataset.markerLanguage === 'ar' ? 'ar'
        : node.dataset.markerLanguage === 'en' ? 'en'
          : DEFAULT_LIST_MARKER_LANGUAGE;
      const classes = `question-numbered-list${markerType === 'alpha' ? ' question-alpha-list' : ''}${columns ? ' question-tabular-list' : ''}`;
      return `<ol class="${classes}" data-marker-type="${markerType}" data-marker-style="${markerStyle}" data-marker-language="${markerLanguage}"${columns ? ` data-columns="${columns}"` : ''}>${content}</ol>`;
    }
    if (tag === 'table') {
      const { borders, header } = questionTableOptions(node);
      const rows = [...node.rows].map((row) => `<tr>${[...row.cells].map((cell) => `<td>${trimListItemBreaks([...cell.childNodes].map(visit).join(''))}</td>`).join('')}</tr>`).join('');
      return `<table class="question-table" data-borders="${borders ? 1 : 0}" data-header="${header ? 1 : 0}">${rows}</table>`;
    }
    if (tag === 'ul') return `<ul>${content}</ul>`;
    if (tag === 'li') {
      const itemContent = trimListItemBreaks([...node.childNodes].filter((child) => !child.classList?.contains('question-list-marker')).map(visit).join(''));
      return `<li>${itemContent}</li>`;
    }
    if (tag === 'strong' || tag === 'b') return `<strong>${content}</strong>`;
    if (tag === 'em' || tag === 'i') return `<em>${content}</em>`;
    if (tag === 'u') return `<u>${content}</u>`;
    if (tag === 'span' || tag === 'font') {
      const color = sanitizeTextColor(tag === 'font' ? node.getAttribute('color') : node.style.color);
      return color ? `<span style="color:${color}">${content}</span>` : content;
    }
    // Chrome puts each new line (Enter) in a <div>: text<div>line 2</div><div>line 3</div>.
    // The line break before the first such <div> must be kept too.
    if (['div', 'p'].includes(tag)) return `${startsNewLine(node) ? '<br>' : ''}${content}${node.nextElementSibling ? '<br>' : ''}`;
    return content;
  };
  return [...editor.childNodes].map(visit).join('').replace(/(?:<br>)+$/g, '').trim();
}

function letterForIndex(index) {
  let value = index + 1;
  let result = '';
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

// How questions, subquestions and numbers are written on a test's paper.
function numberingFor(test) {
  const arabic = testLanguage(test) === 'ar';
  return {
    slash: test?.questionLabel === 'slash',
    arabicLetters: arabic && test?.subLetters === 'arabic',
    eastern: arabic && test?.numerals === 'eastern',
  };
}
// Set while a paper is built, so it uses that test's choices.
let numberingOverride = null;
const activeNumbering = () => numberingOverride || numberingFor(currentTest());
const localDigits = (value) => (activeNumbering().eastern ? toArabicDigits(value) : String(value));

// Arabic-Indic digits in a paper's text, outside tags, entities, formulas
// (SVG / KaTeX) and pictures.
function easternDigitsInMarkup(html) {
  let skipDepth = 0;
  let skipTag = '';
  return html.replace(/(<\/?([a-zA-Z][\w-]*)[^>]*>)|([^<]+)/g, (whole, tag, name, text) => {
    if (tag) {
      const lower = name.toLowerCase();
      const closing = tag.startsWith('</');
      if (!skipDepth && !closing && (lower === 'svg' || /class="[^"]*\bkatex\b/.test(tag))) { skipTag = lower; skipDepth = 1; }
      else if (skipDepth && lower === skipTag && !tag.endsWith('/>')) skipDepth += closing ? -1 : 1;
      return whole;
    }
    if (skipDepth) return whole;
    return text.replace(/(&#?\w+;)|[0-9]/g, (match, entity) => entity || toArabicDigits(match));
  });
}

// أ ب ج د هـ و ز ح ط ي … (abjad order, as on Iraqi papers).
const ABJAD_LETTERS = ['أ', 'ب', 'ج', 'د', 'ه\u200d', 'و', 'ز', 'ح', 'ط', 'ي', 'ك', 'ل', 'م', 'ن', 'س', 'ع', 'ف', 'ص', 'ق', 'ر', 'ش', 'ت', 'ث', 'خ', 'ذ', 'ض', 'ظ', 'غ'];

function subquestionMarker(index, selectedLanguage = language) {
  // Arabic letters: "أ)" typed right-to-left (the bracket shows on the letter's left).
  if (selectedLanguage === 'ar' && activeNumbering().arabicLetters) return `\u2067${ABJAD_LETTERS[index % ABJAD_LETTERS.length]})\u2069`;
  const letter = letterForIndex(index);
  // Isolate the marker from surrounding Arabic/English text. Some Android PDF
  // renderers otherwise reorder the hyphen even when the element has dir="ltr".
  // Arabic: hyphen after the letter in reading order (on its left), like "-١" in lists.
  return selectedLanguage === 'ar' ? `\u2066-${letter}\u2069` : `\u2066${letter}-\u2069`;
}

function numberedListMarker(index, selectedLanguage = language) {
  const number = index + 1;
  return formatQuestionListMarker(String(selectedLanguage === 'ar' ? toArabicDigits(number) : number), 'dash', selectedLanguage);
}

const arabicListLetters = [...'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'];
function toArabicDigits(value) {
  return String(value).replace(/[0-9]/g, (digit) => String.fromCharCode(0x0660 + Number(digit)));
}

function alphaListToken(index, selectedLanguage) {
  const alphabet = selectedLanguage === 'ar' ? arabicListLetters : [...'abcdefghijklmnopqrstuvwxyz'];
  let value = index + 1;
  let result = '';
  while (value > 0) {
    value -= 1;
    result = alphabet[value % alphabet.length] + result;
    value = Math.floor(value / alphabet.length);
  }
  return result;
}

function normalizeListMarkerStyle(style, markerType = 'number') {
  const allowed = markerType === 'alpha'
    ? ['dash', 'dot', 'close-paren', 'wrapped']
    : ['dash', 'dot', 'close-paren', 'wrapped'];
  return allowed.includes(style) ? style : 'dash';
}

function formatQuestionListMarker(token, style, markerLanguage = 'en') {
  if (markerLanguage === 'ar') {
    if (style === 'dot') return `.${token}`;
    if (style === 'close-paren') return `\u00a0(${token}`;
    if (style === 'wrapped') return `(${token})`;
    return `-${token}`;
  }
  if (style === 'dot') return `${token}.`;
  if (style === 'close-paren') return `${token})`;
  if (style === 'wrapped') return `(${token})`;
  return `${token}-`;
}

function questionListMarker(index, markerType = 'number', markerStyle = 'dash', markerLanguage = 'en', layoutLanguage = markerLanguage) {
  const token = markerType === 'alpha'
    ? alphaListToken(index, markerLanguage)
    : String(markerLanguage === 'ar' ? toArabicDigits(index + 1) : index + 1);
  return formatQuestionListMarker(token, normalizeListMarkerStyle(markerStyle, markerType), layoutLanguage);
}

function questionPrefixMarkup(index, selectedLanguage = language) {
  const { slash } = activeNumbering();
  const number = localDigits(index + 1);
  if (selectedLanguage === 'ar') return slash ? `<bdi dir="rtl">س${number}/</bdi>` : `س <bdi dir="ltr">:${number}</bdi>`;
  return slash ? `Q${number}/` : `Q${number}:`;
}

// A Quran quote in the editor: one locked piece (deleted whole, never edited).
function createEditorQuran(ref, text) {
  const wrap = document.createElement('span');
  wrap.className = 'quran-verse';
  wrap.contentEditable = 'false';
  wrap.dir = 'rtl';
  wrap.dataset.ref = ref || '';
  const parsed = parseQuranRef(ref);
  if (parsed) wrap.title = quranReference(parsed.surah, parsed.from, parsed.to, parsed.partial);
  const open = document.createElement('span');
  open.className = 'quran-bracket';
  open.textContent = '\uFD3F';
  const body = document.createElement('span');
  body.className = 'quran-text';
  body.innerHTML = quranTextMarkup(text);
  const close = document.createElement('span');
  close.className = 'quran-bracket';
  close.textContent = '\uFD3E';
  wrap.append(open, body, close);
  return wrap;
}

function insertQuranIntoEditor(editor, ref, text) {
  const range = restoreRichSelection(editor);
  if (!range) return;
  range.deleteContents();
  const verse = createEditorQuran(ref, text);
  // A space after it gives the caret somewhere to go.
  const after = document.createTextNode('\u00a0');
  range.insertNode(after);
  range.insertNode(verse);
  const caret = document.createRange();
  caret.setStartAfter(after);
  caret.collapse(true);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(caret);
  richCaretRange = caret.cloneRange();
  activeRichEditor = editor;
  syncTestFromEditors();
}

// A poem in the editor: a locked block, drawn like on the paper; a tap opens it for editing.
function createEditorPoem(poem, editor) {
  const block = document.createElement('div');
  block.className = 'poem-block';
  block.contentEditable = 'false';
  block.dir = 'rtl';
  block.dataset.poem = JSON.stringify({ lines: poem.lines, poet: poem.poet || '' });
  block.innerHTML = poemMarkup(poem);
  block.title = translations[language].poemEdit;
  block.addEventListener('click', () => openPoemDialog(editor, block));
  // Laid out once it is on the screen (it needs its place, the real width and fonts).
  const justify = () => {
    if (!block.isConnected) return;
    const inline = poemFollowsText(block);
    block.classList.toggle('poem-block--inline', inline);
    block.querySelector('.paper-poem')?.classList.toggle('paper-poem--inline', inline);
    justifyPoems(block);
  };
  requestAnimationFrame(() => { justify(); document.fonts?.ready.then(justify); });
  return block;
}

function openPoemDialog(editor, existingBlock = null) {
  const strings = translations[language];
  const poem = existingBlock ? JSON.parse(existingBlock.dataset.poem) : { lines: [['', '']], poet: '' };
  const dialog = document.createElement('dialog');
  dialog.className = 'tabular-list-dialog poem-dialog';
  const form = document.createElement('form');
  form.className = 'tabular-list-form';
  form.dir = 'rtl';
  const heading = document.createElement('strong');
  heading.textContent = strings.poemTitle;
  const rows = document.createElement('div');
  rows.className = 'poem-rows';
  const textInput = (placeholder, value) => {
    const input = document.createElement('input');
    input.type = 'text';
    input.dir = 'rtl';
    input.placeholder = placeholder;
    input.value = value || '';
    input.setAttribute('aria-label', placeholder);
    return input;
  };
  const addRow = ([sadr, ajuz] = ['', ''], focus = false) => {
    const row = document.createElement('div');
    row.className = 'poem-row';
    const number = document.createElement('span');
    number.className = 'poem-row-number';
    const sadrInput = textInput(strings.poemSadr, sadr);
    sadrInput.className = 'poem-sadr-input';
    const ajuzInput = textInput(strings.poemAjuz, ajuz);
    ajuzInput.className = 'poem-ajuz-input';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'poem-row-remove';
    remove.title = strings.poemRemoveLine;
    remove.setAttribute('aria-label', remove.title);
    remove.append(icon('close', { size: 18 }));
    remove.addEventListener('click', () => {
      row.remove();
      if (!rows.children.length) addRow();
      renumber();
    });
    row.append(number, sadrInput, ajuzInput, remove);
    rows.append(row);
    renumber();
    if (focus) sadrInput.focus();
  };
  const renumber = () => [...rows.children].forEach((row, index) => {
    row.querySelector('.poem-row-number').textContent = toArabicDigits(index + 1);
  });
  poem.lines.forEach((line) => addRow(line));
  const addLine = document.createElement('button');
  addLine.type = 'button';
  addLine.className = 'poem-add-line';
  addLine.append(icon('plus', { size: 18 }), document.createTextNode(strings.poemAddLine));
  addLine.addEventListener('click', () => addRow(['', ''], true));
  const poet = textInput(strings.poemPoet, poem.poet);
  poet.className = 'poem-poet-input';
  const actions = document.createElement('div');
  actions.className = 'tabular-list-actions';
  if (existingBlock) {
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'poem-delete';
    remove.textContent = strings.poemDelete;
    remove.addEventListener('click', () => {
      dialog.close();
      existingBlock.remove();
      syncTestFromEditors();
    });
    actions.append(remove);
  }
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = strings.cancel;
  cancel.addEventListener('click', () => dialog.close());
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'tabular-list-submit';
  submit.textContent = existingBlock ? strings.insertList : strings.quranInsert;
  actions.append(cancel, submit);
  form.append(heading, rows, addLine, poet, actions);
  dialog.append(form);
  document.body.append(dialog);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const lines = [...rows.children].map((row) => [
      row.querySelector('.poem-sadr-input').value.trim(),
      row.querySelector('.poem-ajuz-input').value.trim(),
    ]).filter(([sadr, ajuz]) => sadr || ajuz);
    dialog.close();
    if (!lines.length) return;
    const result = { lines, poet: poet.value.trim() };
    const block = createEditorPoem(result, editor);
    if (existingBlock?.isConnected) {
      existingBlock.replaceWith(block);
      syncTestFromEditors();
      return;
    }
    const range = restoreRichSelection(editor);
    if (!range) return;
    range.deleteContents();
    const after = document.createTextNode('\u200B');
    range.insertNode(after);
    range.insertNode(block);
    // A poem that starts on a line of text: what follows goes on a new line under it.
    if (poemFollowsText(block)) block.after(document.createElement('br'));
    const caret = document.createRange();
    caret.setStartAfter(after);
    caret.collapse(true);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(caret);
    richCaretRange = caret.cloneRange();
    activeRichEditor = editor;
    syncTestFromEditors();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.showModal();
  if (!existingBlock) rows.querySelector('.poem-sadr-input')?.focus();
}

let lastQuranChoice = { surah: 1, from: 1, to: 1 };
function openQuranDialog(editor) {
  const strings = translations[language];
  const dialog = document.createElement('dialog');
  dialog.className = 'tabular-list-dialog quran-dialog';
  const form = document.createElement('form');
  form.className = 'tabular-list-form';
  const heading = document.createElement('strong');
  heading.textContent = strings.quranTitle;
  const field = (labelText, control) => {
    const label = document.createElement('label');
    label.className = 'tabular-list-field';
    label.textContent = labelText;
    label.append(control);
    return label;
  };
  const surahSelect = document.createElement('select');
  surahSelect.name = 'surah';
  SURAHS.forEach(([name], index) => {
    const option = document.createElement('option');
    option.value = String(index + 1);
    option.textContent = `${toArabicDigits(index + 1)}. ${name}`;
    surahSelect.append(option);
  });
  const numberInput = (name) => {
    const input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.name = name;
    input.min = '1';
    input.step = '1';
    input.required = true;
    return input;
  };
  const fromInput = numberInput('from');
  const toInput = numberInput('to');
  const range = document.createElement('div');
  range.className = 'quran-range';
  range.append(field(strings.quranFrom, fromInput), field(strings.quranTo, toInput));
  const preview = document.createElement('div');
  preview.className = 'quran-preview';
  preview.dir = 'rtl';
  const partBar = document.createElement('div');
  partBar.className = 'quran-part-bar';
  const partHint = document.createElement('p');
  partHint.className = 'quran-part-hint';
  partHint.textContent = strings.quranPartHint;
  const wholeButton = document.createElement('button');
  wholeButton.type = 'button';
  wholeButton.className = 'quran-whole-button';
  wholeButton.textContent = strings.quranWhole;
  wholeButton.hidden = true;
  partBar.append(partHint, wholeButton);
  const source = document.createElement('p');
  source.className = 'quran-source';
  source.textContent = strings.quranSource;
  const actions = document.createElement('div');
  actions.className = 'tabular-list-actions';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = strings.cancel;
  cancel.addEventListener('click', () => dialog.close());
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'tabular-list-submit';
  submit.textContent = strings.quranInsert;
  submit.disabled = true;
  actions.append(cancel, submit);
  form.append(heading, field(strings.quranSurah, surahSelect), range, preview, partBar, source, actions);
  dialog.append(form);
  document.body.append(dialog);

  let verses = null;
  let words = [];
  // The chosen words (indexes into `words`); null = the whole verses.
  let part = null;
  const current = () => {
    const surah = Number(surahSelect.value);
    const count = SURAHS[surah - 1][2];
    const from = Math.max(1, Math.min(count, Number.parseInt(fromInput.value, 10) || 1));
    const to = Math.max(from, Math.min(count, Number.parseInt(toInput.value, 10) || from));
    return { surah, from, to, count };
  };
  const refresh = () => {
    const { surah, from, to, count } = current();
    fromInput.max = String(count);
    toInput.max = String(count);
    toInput.min = String(from);
    if (!verses) return;
    words = verseWords(verses, surah, from, to);
    part = null;
    drawPreview();
  };
  // The preview: every word can be tapped to choose part of the verses.
  const drawPreview = () => {
    const chosen = (index) => part && index >= part.start && index <= part.end;
    const pieces = words.map((word, index) => {
      const number = word.last ? ` <span class="quran-number">${escapeHtml(toArabicDigits(word.verse))}</span>` : '';
      return `<span class="quran-keep"><span class="quran-word${chosen(index) ? ' is-chosen' : ''}${part && part.start === part.end && part.start === index && part.open ? ' is-first' : ''}" data-index="${index}">${escapeHtml(word.text)}</span>${number}</span>`;
    });
    preview.innerHTML = `<span class="paper-quran" dir="rtl"><span class="quran-bracket">\uFD3F</span><span class="quran-text">${pieces.join(' ')}</span><span class="quran-bracket">\uFD3E</span></span>`;
    preview.classList.toggle('has-part', Boolean(part));
    wholeButton.hidden = !part;
    submit.textContent = part ? strings.quranInsertPart : strings.quranInsert;
    submit.disabled = !words.length;
  };
  preview.addEventListener('click', (event) => {
    const word = event.target.closest('.quran-word');
    if (!word) return;
    const index = Number(word.dataset.index);
    if (!part || !part.open) part = { start: index, end: index, open: true }; // first word (or start again)
    else part = { start: Math.min(part.start, index), end: Math.max(part.start, index), open: false }; // last word
    drawPreview();
  });
  wholeButton.addEventListener('click', () => { part = null; drawPreview(); });
  surahSelect.addEventListener('change', () => {
    fromInput.value = '1';
    toInput.value = '1';
    refresh();
  });
  fromInput.addEventListener('input', () => {
    if ((Number.parseInt(toInput.value, 10) || 0) < (Number.parseInt(fromInput.value, 10) || 0)) toInput.value = fromInput.value;
    refresh();
  });
  toInput.addEventListener('input', refresh);
  surahSelect.value = String(lastQuranChoice.surah);
  fromInput.value = String(lastQuranChoice.from);
  toInput.value = String(lastQuranChoice.to);
  preview.textContent = strings.quranLoading;
  loadQuran()
    .then((loaded) => { verses = loaded; refresh(); })
    .catch(() => { preview.textContent = strings.quranLoadFailed; });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!verses) return;
    const { surah, from, to } = current();
    const whole = !part || (part.start === 0 && part.end === words.length - 1);
    const text = whole ? quoteWords(words) : quoteWords(words, part.start, part.end);
    if (!text) return;
    lastQuranChoice = { surah, from, to };
    dialog.close();
    insertQuranIntoEditor(editor, `${surah}:${from}-${to}${whole ? '' : `/w${part.start}-${part.end}`}`, text);
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.showModal();
  surahSelect.focus();
}

function createEditable(source, className, ariaLabel) {
  const editor = document.createElement('div');
  editor.className = `rich-question-editor ${className}`;
  editor.contentEditable = 'true';
  editor.setAttribute('role', 'textbox');
  editor.setAttribute('aria-multiline', 'true');
  editor.setAttribute('aria-label', ariaLabel);
  editor.append(renderRichEditorMarkup(source, editor));
  editor.classList.toggle('is-empty', !String(source || '').trim());
  editor.addEventListener('focusin', () => { activeRichEditor = editor; });
  let editingList = null;
  editor.addEventListener('beforeinput', () => {
    const selection = window.getSelection();
    const anchor = selection?.rangeCount ? selection.anchorNode : null;
    const element = anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
    editingList = element && editor.contains(element) ? element.closest('.question-numbered-list') : null;
  });
  editor.addEventListener('input', () => {
    const list = editingList;
    editingList = null;
    if (list?.isConnected) renumberQuestionList(list);
  });
  // Tatweels between joined letters as words are typed (not while the keyboard is
  // still composing a word), and over all the text when editing ends.
  editor.addEventListener('input', (event) => { if (!event.isComposing) addKashidaAtCaret(editor); });
  editor.addEventListener('compositionend', () => addKashidaAtCaret(editor));
  editor.addEventListener('focusout', () => addKashidaInEditor(editor));
  editor.addEventListener('click', (event) => caretToListItemEnd(event, editor));
  editor.addEventListener('keyup', () => saveRichCaret(editor));
  editor.addEventListener('mouseup', () => saveRichCaret(editor));
  // Android soft keyboards report Backspace as "Unidentified" on keydown, so
  // also listen for the beforeinput delete events they do send.
  for (const type of ['keydown', 'beforeinput']) {
    editor.addEventListener(type, (event) => enterEquationOnDelete(event, editor));
    editor.addEventListener(type, (event) => deleteEmptyNumberedListItem(event, editor));
    editor.addEventListener(type, (event) => exitListOnEmptyEnter(event, editor));
    editor.addEventListener(type, (event) => removeEmptySubquestion(event, editor));
  }
  return editor;
}

// A list line is a flex row (number + text): a tap in the empty part after
// the text gives the browser no text there, and it puts the caret at the
// start of the line. A tap past the end of the line's last row goes to its end.
function caretToListItemEnd(event, editor) {
  const item = event.target;
  if (!(item instanceof HTMLLIElement) || !editor.contains(item)) return;
  const parts = [...item.childNodes].filter((node) => !node.classList?.contains('question-list-marker') && !node.classList?.contains('question-list-settings'));
  while (parts.length && (parts.at(-1).nodeName === 'BR' || (parts.at(-1).nodeType === Node.TEXT_NODE && !parts.at(-1).data.replace(/\u200B/g, '').trim() && parts.length > 1))) parts.pop();
  const last = parts.at(-1);
  if (!last) return;
  const range = document.createRange();
  range.setStartBefore(parts[0]);
  range.setEndAfter(last);
  const rows = [...range.getClientRects()].filter((rect) => rect.width || rect.height);
  if (!rows.length) return;
  const lastRow = rows.reduce((low, rect) => (rect.bottom > low.bottom ? rect : low));
  if (event.clientY < lastRow.top) return;
  const rtl = getComputedStyle(item).direction === 'rtl';
  const pastEnd = rtl ? event.clientX < lastRow.left : event.clientX > lastRow.right;
  if (!pastEnd && event.clientY <= lastRow.bottom) return;
  placeCaretAtListItemEnd(item);
  saveRichCaret(editor);
}

// The caret after the last thing typed in a list item (before the <br> an
// empty item holds, after the number when there is nothing at all).
function placeCaretAtListItemEnd(item) {
  const parts = [...item.childNodes].filter((node) => !node.classList?.contains('question-list-marker') && !node.classList?.contains('question-list-settings'));
  while (parts.length && (parts.at(-1).nodeName === 'BR' || (parts.at(-1).nodeType === Node.TEXT_NODE && !parts.at(-1).data.replace(/\u200B/g, '').trim()))) parts.pop();
  const last = parts.at(-1);
  const selection = window.getSelection();
  const range = document.createRange();
  if (last?.nodeType === Node.TEXT_NODE) range.setStart(last, last.length);
  else if (last) range.setStartAfter(last);
  else {
    const marker = item.querySelector(':scope > .question-list-marker');
    if (marker) range.setStartAfter(marker);
    else range.setStart(item, 0);
  }
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  return range;
}

// Enter on an empty list item ends the list (as in Word / Google Docs): the
// empty item goes away and the caret moves to a new line under the list.
function exitListOnEmptyEnter(event, editor) {
  if (event.type !== 'beforeinput' || event.inputType !== 'insertParagraph' || !editor.isConnected) return;
  const selection = window.getSelection();
  if (!selection?.rangeCount || !editor.contains(selection.anchorNode)) return;
  const anchor = selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement;
  const row = anchor?.closest('li');
  const list = row?.closest('.question-numbered-list');
  if (!row || !list || !editor.contains(list) || !isTabularListItemEmpty(row)) return;
  event.preventDefault();
  row.remove();
  const remaining = [...list.children].filter((node) => node.tagName === 'LI');
  // A new empty line right after the list; following text stays on its own line.
  const line = document.createTextNode('\u200B');
  const next = list.nextSibling;
  const followedByText = next && !(next.nodeType === Node.TEXT_NODE && !next.data.replace(/\u200B/g, '').trim() && !next.nextSibling);
  if (followedByText && next.nodeName !== 'BR') list.after(line, document.createElement('br'));
  else list.after(line);
  if (remaining.length) renumberQuestionList(list);
  else list.remove();
  const range = document.createRange();
  range.setStart(line, 1);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  richCaretRange = range.cloneRange();
  activeRichEditor = editor;
  syncTestFromEditors();
}

function addKashidaAtCaret(editor) {
  const selection = window.getSelection();
  const node = selection?.rangeCount ? selection.anchorNode : null;
  if (!node || node.nodeType !== Node.TEXT_NODE || !editor.contains(node)) return;
  const text = node.data;
  const updated = normalizeKashida(text);
  if (updated === text) return;
  const offset = normalizeKashida(text.slice(0, selection.anchorOffset)).length;
  node.data = updated;
  selection.collapse(node, Math.min(offset, updated.length));
}

function addKashidaInEditor(editor) {
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const updated = normalizeKashida(node.data);
    if (updated !== node.data) node.data = updated;
  }
}

function isDeleteEvent(event) {
  return event.type === 'beforeinput'
    ? /^deleteContent/.test(event.inputType || '')
    : ['Backspace', 'Delete'].includes(event.key);
}

function removeEmptySubquestion(event, editor) {
    if (!isDeleteEvent(event) || !editor.classList.contains('subquestion-editor') || !editor.isConnected) return;
    if (serializeRichEditor(editor).trim()) return;
    event.preventDefault();
    const row = editor.closest('.subquestion-row');
    const questionCard = editor.closest('.question-card');
    removeSubquestion(questionCard.dataset.questionId, row.dataset.subquestionId);
}

function saveRichCaret(editor) {
  const selection = window.getSelection();
  if (selection?.rangeCount && editor.contains(selection.anchorNode)) {
    activeRichEditor = editor;
    richCaretRange = selection.getRangeAt(0).cloneRange();
  }
}

// ---------- Interface helpers ----------

let snackbarTimer = 0;

// A short message at the bottom of the screen, optionally with one action (such as Undo).
function showSnackbar(message, { actionLabel = '', onAction = null, duration = 4000, error = false } = {}) {
  const host = document.querySelector('#snackbar-host');
  window.clearTimeout(snackbarTimer);
  host.replaceChildren();
  const bar = document.createElement('div');
  bar.className = `snackbar${error ? ' snackbar--error' : ''}`;
  bar.setAttribute('role', error ? 'alert' : 'status');
  const text = document.createElement('span');
  text.className = 'snackbar-text';
  text.textContent = message;
  bar.append(text);
  const dismiss = () => {
    window.clearTimeout(snackbarTimer);
    bar.classList.add('is-leaving');
    window.setTimeout(() => {
      bar.remove();
      if (!host.childElementCount) document.body.classList.remove('has-snackbar');
    }, 180);
  };
  if (actionLabel && onAction) {
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'snackbar-action';
    action.textContent = actionLabel;
    action.addEventListener('click', () => { dismiss(); onAction(); });
    bar.append(action);
  } else if (duration > 5000) {
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'snackbar-action';
    close.textContent = translations[language].dismiss;
    close.addEventListener('click', dismiss);
    bar.append(close);
  }
  host.append(bar);
  document.body.classList.add('has-snackbar');
  snackbarTimer = window.setTimeout(dismiss, duration);
}

let openMenu = null;

function closePopoverMenu() {
  if (!openMenu) return false;
  openMenu.scrim.remove();
  openMenu.menu.remove();
  openMenu.anchor?.setAttribute('aria-expanded', 'false');
  openMenu = null;
  return true;
}

// A small menu next to a button. items: { icon, label, onSelect, danger, disabled } or 'divider'.
function openPopoverMenu(anchor, items) {
  closePopoverMenu();
  const scrim = document.createElement('div');
  scrim.className = 'menu-scrim';
  const menu = document.createElement('div');
  menu.className = 'popover-menu';
  menu.setAttribute('role', 'menu');
  menu.dir = document.documentElement.dir;
  for (const item of items) {
    if (item === 'divider') { menu.append(document.createElement('hr')); continue; }
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'menuitem');
    button.disabled = Boolean(item.disabled);
    if (item.danger) button.classList.add('is-danger');
    const label = document.createElement('span');
    label.textContent = item.label;
    button.append(icon(item.icon, { size: 20 }), label);
    button.addEventListener('click', () => { closePopoverMenu(); item.onSelect(); });
    menu.append(button);
  }
  scrim.addEventListener('pointerdown', (event) => { event.preventDefault(); closePopoverMenu(); });
  document.body.append(scrim, menu);
  const box = anchor.getBoundingClientRect();
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  const rtl = document.documentElement.dir === 'rtl';
  let left = rtl ? box.left : box.right - width;
  left = Math.max(8, Math.min(window.innerWidth - width - 8, left));
  let top = box.bottom + 4;
  if (top + height > window.innerHeight - 8) {
    top = Math.max(8, box.top - height - 4);
    menu.style.transformOrigin = 'bottom';
  }
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  anchor.setAttribute('aria-expanded', 'true');
  openMenu = { scrim, menu, anchor };
}

function moreButton(label, items) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-button card-more';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-haspopup', 'menu');
  button.append(icon('more', { size: 22 }));
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    openPopoverMenu(button, items());
  });
  return button;
}

// "Edited 2 hours ago", with Western digits as everywhere else in the app.
function relativeTimeLabel(isoDate) {
  const strings = translations[language];
  const date = new Date(isoDate || 0);
  const seconds = (date.getTime() - Date.now()) / 1000;
  if (!Number.isFinite(seconds)) return '';
  const locale = language === 'ar' ? 'ar-u-nu-latn' : 'en';
  if (seconds > -60) return strings.editedAgo.replace('{time}', strings.justNow);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  let time;
  if (seconds > -3600) time = format.format(Math.round(seconds / 60), 'minute');
  else if (seconds > -86400) time = format.format(Math.round(seconds / 3600), 'hour');
  else if (seconds > -7 * 86400) time = format.format(Math.round(seconds / 86400), 'day');
  else {
    const sameYear = date.getFullYear() === new Date().getFullYear();
    time = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(date);
  }
  return strings.editedAgo.replace('{time}', time);
}

// While a PDF is being made, the button's icon turns into a spinner.
function setButtonBusy(button, busy) {
  button.disabled = busy;
  button.classList.toggle('is-busy', busy);
  button.setAttribute('aria-busy', String(busy));
  const slot = button.querySelector('[data-icon]');
  if (slot) slot.replaceChildren(icon(busy ? 'spinner' : slot.dataset.icon, { size: Number(slot.dataset.iconSize) || 22 }));
}

// ---------- My figures ----------

function persistFiguresNow() {
  clearTimeout(figureSaveTimer);
  figureSaveTimer = 0;
  try {
    saveFigures(figures);
  } catch (error) {
    console.error(error);
    showSnackbar(translations[language].figuresSaveFailed, { error: true, duration: 8000 });
  }
}

function persistFigures() {
  clearTimeout(figureSaveTimer);
  figureSaveTimer = setTimeout(persistFiguresNow, 400);
}

function figureThumbnail(figure) {
  const holder = document.createElement('div');
  holder.className = 'figure-thumb';
  const { svg } = figureSvg(figure, 24);
  holder.innerHTML = svg;
  const element = holder.querySelector('svg');
  element?.removeAttribute('width');
  element?.removeAttribute('height');
  return holder;
}

function renderFigureList() {
  figureList.replaceChildren();
  const strings = translations[language];
  const shown = figures.filter((figure) => (figure.kind === 'physics' ? 'physics' : 'math') === figureTabKind);
  emptyFigures.hidden = shown.length > 0;
  document.querySelector('#figures-count').textContent = shown.length ? String(shown.length) : '';
  [...shown].sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)).forEach((figure, index) => {
    const card = document.createElement('article');
    card.className = 'figure-card';
    card.style.animationDelay = `${Math.min(index, 8) * 25}ms`;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'figure-card-open';
    const name = document.createElement('strong');
    name.textContent = figureName(figure, language);
    open.append(figureThumbnail(figure), name);
    open.addEventListener('click', () => openFigure(figure.id));
    const more = moreButton(strings.questionMenu, () => [
      { icon: 'download', label: strings.exportPng, onSelect: () => exportFigurePng(figure) },
      { icon: 'copy', label: strings.duplicate, onSelect: () => duplicateFigure(figure.id) },
      'divider',
      { icon: 'delete', label: strings.deleteFigure, danger: true, onSelect: () => deleteFigure(figure.id) },
    ]);
    card.append(open, more);
    figureList.append(card);
  });
}

function deleteFigure(figureId) {
  const index = figures.findIndex((item) => item.id === figureId);
  if (index < 0) return;
  const [removed] = figures.splice(index, 1);
  persistFiguresNow();
  renderFigureList();
  showSnackbar(translations[language].figureDeleted, {
    actionLabel: translations[language].undo,
    onAction: () => {
      figures.splice(Math.min(index, figures.length), 0, removed);
      persistFiguresNow();
      renderFigureList();
    },
  });
}

function duplicateFigure(figureId) {
  const source = figures.find((item) => item.id === figureId);
  if (!source) return;
  const copy = JSON.parse(JSON.stringify(source));
  copy.id = makeId();
  copy.name = figureName(source, language) + translations[language].copySuffix;
  copy.updatedAt = new Date().toISOString();
  figures.push(copy);
  persistFiguresNow();
  renderFigureList();
  showSnackbar(translations[language].testDuplicated);
}

function openFigure(figureId) {
  const figure = figures.find((item) => item.id === figureId);
  if (!figure) return;
  const openedAt = figure.updatedAt;
  openFigureEditor(figure, {
    language,
    onChange: (updated) => {
      figures = figures.map((item) => (item.id === updated.id ? updated : item));
      persistFigures();
    },
    onClose: () => {
      persistFiguresNow();
      renderFigureList();
      const edited = figures.find((item) => item.id === figureId);
      if (edited && edited.updatedAt !== openedAt) updateFigureInTests(edited);
    },
    onExportPng: exportFigurePng,
  });
}

// Puts a new picture of a figure into every question of a test that uses it.
// Returns how many places were updated.
function replaceFigureInTest(test, figureId, png) {
  const marker = `data-figure-id="${figureId}"`;
  const tag = new RegExp(`<img\\b[^>]*\\b${marker}[^>]*>`, 'g');
  let count = 0;
  const refresh = (html) => html.replace(tag, (img) => {
    count += 1;
    return img
      .replace(/\bsrc="[^"]*"/, `src="${png.dataUrl}"`)
      .replace(/\bdata-width="[^"]*"/, `data-width="${png.widthMm}"`);
  });
  // Question text, subquestions and anything else holding question HTML.
  const walk = (value) => {
    if (typeof value === 'string') return value.includes(marker) ? refresh(value) : value;
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item)]));
    return value;
  };
  test.questions = walk(test.questions);
  return count;
}

// The figure ids a test uses (figures inserted from "My Figures").
function figureIdsInTest(test) {
  return [...new Set([...JSON.stringify(test.questions).matchAll(/data-figure-id=\\"([\w-]+)\\"/g)].map((match) => match[1]))];
}

// A figure was changed in "My Figures": redraw it and put the new picture
// (at each test's font size) into every question that uses it.
async function updateFigureInTests(figure) {
  const using = tests.filter((test) => figureIdsInTest(test).includes(figure.id));
  if (!using.length) return;
  const pictures = new Map();
  let count = 0;
  try {
    for (const test of using) {
      const textPt = normalizeFontSize(test.fontSize);
      if (!pictures.has(textPt)) pictures.set(textPt, await figureToPng(figure, { textPt }));
      count += replaceFigureInTest(test, figure.id, pictures.get(textPt));
    }
  } catch (error) {
    console.error(error);
    return;
  }
  persistTestsNow();
  if (count) showSnackbar(translations[language].figureUpdatedInTests.replace('{count}', String(count)));
}

// The test's font size changed: redraw its figures so their labels match.
async function refreshFiguresInTest(test) {
  const textPt = normalizeFontSize(test.fontSize);
  let changed = false;
  for (const id of figureIdsInTest(test)) {
    const figure = figures.find((item) => item.id === id);
    if (!figure) continue; // deleted from My Figures: keep the last picture
    try {
      const png = await figureToPng(figure, { textPt });
      if (normalizeFontSize(test.fontSize) !== textPt) return; // changed again meanwhile
      changed = replaceFigureInTest(test, id, png) > 0 || changed;
    } catch (error) {
      console.error(error);
    }
  }
  if (!changed) return;
  persistTestsNow();
  if (currentTest()?.id === test.id) renderQuestionCards();
}

function createNewFigure() {
  const figure = createFigure(figureTabKind);
  figures.push(figure);
  persistFiguresNow();
  openFigure(figure.id);
}

async function exportFigurePng(figure) {
  const strings = translations[language];
  const filename = pdfFilenameFromTitle(figureName(figure, language));
  try {
    const { dataUrl } = await figureToPng(figure);
    if (Capacitor.isNativePlatform()) {
      const saved = await PdfSaver.save({ base64: dataUrl.split(',')[1], fileName: `${filename}.png`, mimeType: 'image/png' });
      showSnackbar(strings.figureExported.replace('{location}', saved.location || saved.fileName), { duration: 6000 });
    } else {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${filename}.png`;
      link.click();
    }
  } catch (error) {
    console.error(error);
    showSnackbar(strings.figureExportFailed.replace('{message}', error?.message || String(error)), { error: true, duration: 8000 });
  }
}

// Choose one of "my figures" (or a picture from the phone) for a question.
function chooseFigureSource() {
  if (!figures.length) return Promise.resolve({ source: 'device' });
  const strings = translations[language];
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'tabular-list-dialog figure-source-dialog';
    const form = document.createElement('form');
    form.className = 'tabular-list-form';
    form.method = 'dialog';
    const heading = document.createElement('strong');
    heading.textContent = strings.figureSourceTitle;
    const grid = document.createElement('div');
    grid.className = 'figure-source-grid';
    let result = null;
    for (const figure of [...figures].sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))) {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.className = 'figure-source-choice';
      const name = document.createElement('span');
      name.textContent = figureName(figure, language);
      choice.append(figureThumbnail(figure), name);
      choice.addEventListener('click', () => { result = { source: 'figure', figure }; dialog.close(); });
      grid.append(choice);
    }
    const device = document.createElement('button');
    device.type = 'button';
    device.className = 'figure-source-device';
    const deviceLabel = document.createElement('span');
    deviceLabel.textContent = strings.fromDevice;
    device.append(icon('image', { size: 20 }), deviceLabel);
    device.addEventListener('click', () => { result = { source: 'device' }; dialog.close(); });
    const actions = document.createElement('div');
    actions.className = 'tabular-list-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = strings.cancel;
    cancel.addEventListener('click', () => dialog.close());
    actions.append(cancel);
    form.append(heading, grid, device, actions);
    dialog.append(form);
    dialog.addEventListener('close', () => { dialog.remove(); resolve(result); }, { once: true });
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
    dialog.showModal();
  });
}

function showHomeTab(tab) {
  const figuresTab = tab === 'figures' || tab === 'physics';
  if (figuresTab) {
    // One panel for both kinds of figure; only the words and the list change.
    figureTabKind = tab === 'physics' ? 'physics' : 'math';
    const physics = figureTabKind === 'physics';
    const strings = translations[language];
    for (const [selector, mathKey, physicsKey] of [
      ['#figures-heading', 'figuresTitle', 'physicsTitle'], ['#empty-figures-title', 'emptyFiguresTitle', 'emptyPhysicsTitle'],
      ['#empty-figures-text', 'emptyFigures', 'emptyPhysics'], ['#make-figure-label', 'makeFigure', 'makePhysicsFigure'],
    ]) {
      const element = document.querySelector(selector);
      element.dataset.i18n = physics ? physicsKey : mathKey;
      element.textContent = strings[element.dataset.i18n];
    }
  }
  document.querySelector('#tests-panel').hidden = figuresTab;
  document.querySelector('#figures-panel').hidden = !figuresTab;
  document.querySelector('#make-test').hidden = figuresTab;
  document.querySelector('#make-figure').hidden = !figuresTab;
  for (const button of document.querySelectorAll('[data-home-tab]')) {
    const selected = button.dataset.homeTab === tab;
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-selected', String(selected));
  }
  window.scrollTo(0, 0);
  if (figuresTab) {
    renderFigureList();
    // Math labels in the previews appear once the math engine has loaded.
    loadFigureMath().then(() => { if (currentHomeTab() !== 'tests') renderFigureList(); }).catch(() => {});
  }
}

function currentHomeTab() {
  if (document.querySelector('#figures-panel').hidden) return 'tests';
  return figureTabKind === 'physics' ? 'physics' : 'figures';
}

function renderTestList() {
  testList.replaceChildren();
  const strings = translations[language];
  emptyTests.hidden = tests.length > 0;
  document.querySelector('#tests-count').textContent = tests.length ? String(tests.length) : '';
  const searchable = tests.length >= 5;
  document.querySelector('#tests-search-field').hidden = !searchable;
  const query = searchable ? testsSearchInput.value.trim().toLowerCase() : '';
  const shown = [...tests]
    .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
    .filter((test) => !query || (test.title?.trim() || strings.untitledTest).toLowerCase().includes(query));
  document.querySelector('#no-search-results').hidden = !(query && !shown.length);
  shown.forEach((test, index) => {
    const card = document.createElement('article');
    card.className = 'test-card';
    card.style.animationDelay = `${Math.min(index, 8) * 25}ms`;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'test-card-open';
    const tile = document.createElement('span');
    tile.className = 'test-card-icon';
    tile.append(icon('test', { size: 24 }));
    const text = document.createElement('span');
    text.className = 'test-card-text';
    const title = document.createElement('span');
    title.className = 'test-card-title';
    title.textContent = test.title?.trim() || strings.untitledTest;
    const meta = document.createElement('span');
    meta.className = 'test-card-meta';
    const count = document.createElement('span');
    count.textContent = questionCountLabel(test.questions.length);
    const dot = document.createElement('span');
    dot.className = 'dot-sep';
    const time = document.createElement('span');
    time.textContent = relativeTimeLabel(test.updatedAt);
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = testLanguage(test) === 'ar' ? 'AR' : 'EN';
    meta.append(count, dot, time, chip);
    text.append(title, meta);
    open.append(tile, text);
    open.addEventListener('click', () => openTest(test.id));
    const more = moreButton(strings.questionMenu, () => [
      { icon: 'copy', label: strings.duplicate, onSelect: () => duplicateTest(test.id) },
      'divider',
      { icon: 'delete', label: strings.deleteTest, danger: true, onSelect: () => deleteTest(test.id) },
    ]);
    card.append(open, more);
    testList.append(card);
  });
}

function deleteTest(testId) {
  const index = tests.findIndex((item) => item.id === testId);
  if (index < 0) return;
  const [removed] = tests.splice(index, 1);
  persistTestsNow();
  renderTestList();
  showSnackbar(translations[language].testDeleted, {
    actionLabel: translations[language].undo,
    onAction: () => {
      tests.splice(Math.min(index, tests.length), 0, removed);
      persistTestsNow();
      renderTestList();
    },
  });
}

function duplicateTest(testId) {
  const source = tests.find((item) => item.id === testId);
  if (!source) return;
  const strings = translations[language];
  const copy = JSON.parse(JSON.stringify(source));
  copy.id = makeId();
  copy.title = (source.title?.trim() || strings.untitledTest) + strings.copySuffix;
  copy.updatedAt = new Date().toISOString();
  for (const question of copy.questions) {
    question.id = makeId();
    for (const subquestion of question.subquestions || []) subquestion.id = makeId();
  }
  tests.unshift(copy);
  persistTestsNow();
  renderTestList();
  showSnackbar(strings.testDuplicated);
}

function questionCountLabel(count) {
  if (language === 'en') return `${count} ${count === 1 ? 'question' : 'questions'}`;
  if (count === 0) return 'لا توجد أسئلة';
  if (count === 1) return 'سؤال واحد';
  if (count === 2) return 'سؤالان';
  if (count <= 10) return `${count} أسئلة`;
  return `${count} سؤالاً`;
}

// Every test has a name: it is asked for before a test is made (and before an
// old test without one is opened). Resolves to the name, or null if cancelled.
function askTestName({ value = '', submitLabel, title } = {}) {
  const strings = translations[language];
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'tabular-list-dialog test-name-dialog';
    dialog.dir = language === 'ar' ? 'rtl' : 'ltr';
    const form = document.createElement('form');
    form.className = 'tabular-list-form';
    const heading = document.createElement('strong');
    heading.textContent = title || strings.testNameTitle;
    const field = document.createElement('label');
    field.className = 'tabular-list-field';
    field.textContent = strings.testNameLabel;
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 80;
    input.required = true;
    input.autocomplete = 'off';
    input.enterKeyHint = 'done';
    input.placeholder = strings.testNameHint;
    input.value = value;
    field.append(input);
    const actions = document.createElement('div');
    actions.className = 'tabular-list-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = strings.cancel;
    cancel.addEventListener('click', () => dialog.close());
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'tabular-list-submit';
    submit.textContent = submitLabel || strings.createTest;
    const refresh = () => { submit.disabled = !input.value.trim(); };
    input.addEventListener('input', refresh);
    refresh();
    actions.append(cancel, submit);
    form.append(heading, field, actions);
    let name = null;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!input.value.trim()) return;
      name = input.value.trim();
      dialog.close();
    });
    dialog.append(form);
    document.body.append(dialog);
    dialog.addEventListener('close', () => { dialog.remove(); resolve(name); }, { once: true });
    dialog.showModal();
    input.focus();
  });
}

async function createTest() {
  const title = await askTestName({ title: translations[language].makeTest });
  if (!title) return;
  const test = { id: makeId(), title, language, lineSpacing: 1, fontSize: DEFAULT_FONT_SIZE, questionSeparator: 'none', marksStyle: 'full', questionLabel: 'colon', subLetters: 'latin', numerals: 'western', paperNote: '', answerSpace: false, answerSubquestions: false, header: { left: '', center: '', right: '', logos: [] }, footerPieces: [], updatedAt: new Date().toISOString(), questions: [] };
  tests.unshift(test);
  persistTests();
  openTest(test.id);
}

async function openTest(testId) {
  // A test without a name (made by an older version) gets one first.
  const unnamed = tests.find((item) => item.id === testId);
  if (unnamed && !unnamed.title?.trim()) {
    const title = await askTestName({ submitLabel: translations[language].open });
    if (!title) return;
    unnamed.title = title;
    unnamed.updatedAt = new Date().toISOString();
    persistTests();
  }
  // The Times math font for the equations in the editor.
  loadMath().catch(() => {});
  currentTestId = testId;
  const test = currentTest();
  if (!test) return;
  homeScreen.hidden = true;
  editorScreen.hidden = false;
  document.body.classList.add('on-editor');
  activeQuestionId = null;
  window.scrollTo(0, 0);
  titleInput.value = test.title || '';
  updateEditorTitle();
  testLanguageInput.value = testLanguage(test);
  lineSpacingInput.value = String(normalizeLineSpacing(test.lineSpacing));
  fontSizeInput.value = String(normalizeFontSize(test.fontSize));
  questionSeparatorInput.value = normalizeQuestionSeparator(test.questionSeparator);
  marksStyleInput.value = normalizeMarksStyle(test.marksStyle);
  questionLabelInput.value = test.questionLabel === 'slash' ? 'slash' : 'colon';
  subLettersInput.value = test.subLetters === 'arabic' ? 'arabic' : 'latin';
  numeralsInput.value = test.numerals === 'eastern' ? 'eastern' : 'western';
  syncArabicOnlyFields(test);
  paperNoteInput.value = test.paperNote || '';
  syncPrintControls(test);
  paperNoteInput.dir = testLanguage(test) === 'ar' ? 'rtl' : 'ltr';
  paperNoteInput.placeholder = translations[testLanguage(test)].paperNotePlaceholder;
  for (const input of paperHeaderFields.querySelectorAll('[data-header-slot]')) {
    input.value = test.header[input.dataset.headerSlot] || '';
    input.dir = testLanguage(test) === 'ar' ? 'rtl' : 'ltr';
    input.closest('.field').dir = input.dir;
    input.closest('.field').style.direction = input.dir;
  }
  renderPaperLogoControls(test);
  renderFooterPieceInputs(test);
  exportStatus.textContent = '';
  renderQuestionCards();
}

function renderPaperLogoControls(test) {
  paperLogosList.replaceChildren();
  if (!test) return;
  test.header.logos.forEach((logo, index) => {
    const row = document.createElement('div');
    row.className = 'paper-logo-row';

    const fileField = document.createElement('div');
    fileField.className = 'field paper-logo-file-field';
    const fileCaption = document.createElement('span');
    fileCaption.textContent = `${translations[language].headerLogo} ${index + 1}`;
    const picker = document.createElement('label');
    picker.className = 'paper-logo-file-picker';
    const choose = document.createElement('span');
    choose.className = 'paper-logo-file-action';
    choose.textContent = translations[language].chooseLogo;
    const fileName = document.createElement('span');
    fileName.className = 'paper-logo-file-name';
    fileName.textContent = logo.dataUrl ? translations[language].logoSelected : translations[language].noLogoSelected;
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
    picker.append(choose, fileName, fileInput);
    fileField.append(fileCaption, picker);

    const sizeField = document.createElement('label');
    sizeField.className = 'field paper-logo-size-field';
    const sizeCaption = document.createElement('span');
    sizeCaption.textContent = translations[language].logoSize;
    const sizeInput = document.createElement('input');
    sizeInput.type = 'number';
    sizeInput.min = '10';
    sizeInput.max = '50';
    sizeInput.step = '1';
    sizeInput.value = String(logo.size);
    sizeField.append(sizeCaption, sizeInput);

    const positionField = document.createElement('label');
    positionField.className = 'field paper-logo-position-field';
    const positionCaption = document.createElement('span');
    positionCaption.textContent = translations[language].logoPosition;
    const positionInput = document.createElement('select');
    for (const [value, text] of [
      ['left', translations[language].logoLeft],
      ['center', translations[language].logoCenter],
      ['right', translations[language].logoRight],
    ]) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      positionInput.append(option);
    }
    positionInput.value = logo.position;
    positionField.append(positionCaption, positionInput);

    const previewWrap = document.createElement('div');
    previewWrap.className = 'paper-logo-preview-wrap';
    const preview = document.createElement('img');
    preview.alt = '';
    preview.hidden = !logo.dataUrl;
    if (logo.dataUrl) preview.src = logo.dataUrl;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-footer-piece-button';
    remove.append(icon('delete', { size: 20 }));
    remove.title = translations[language].removeLogo;
    remove.setAttribute('aria-label', remove.title);
    previewWrap.append(preview, remove);
    row.append(fileField, sizeField, positionField, previewWrap);
    paperLogosList.append(row);

    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      fileName.textContent = file.name;
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        if (typeof reader.result !== 'string') return;
        logo.dataUrl = reader.result;
        preview.src = logo.dataUrl;
        preview.hidden = false;
        updateCurrentTestTimestamp();
      });
      reader.readAsDataURL(file);
    });
    sizeInput.addEventListener('input', () => {
      const value = Number.parseInt(sizeInput.value, 10);
      if (!Number.isFinite(value) || value < 10 || value > 50) return;
      logo.size = value;
      updateCurrentTestTimestamp();
    });
    sizeInput.addEventListener('change', () => {
      logo.size = Math.max(10, Math.min(50, Number.parseInt(sizeInput.value, 10) || 25));
      sizeInput.value = String(logo.size);
      updateCurrentTestTimestamp();
    });
    positionInput.addEventListener('change', () => {
      logo.position = ['left', 'center', 'right'].includes(positionInput.value) ? positionInput.value : 'center';
      updateCurrentTestTimestamp();
    });
    remove.addEventListener('click', () => {
      test.header.logos.splice(index, 1);
      updateCurrentTestTimestamp();
      renderPaperLogoControls(test);
    });
  });
}

function renderFooterPieceInputs(test) {
  footerPiecesList.replaceChildren();
  if (!test) return;
  test.footerPieces.forEach((value, index) => {
    const row = document.createElement('div');
    row.className = 'footer-piece-row';
    const label = document.createElement('label');
    label.className = 'field';
    const caption = document.createElement('span');
    caption.textContent = `${translations[language].footerPiece} ${index + 1}`;
    const input = document.createElement('textarea');
    input.rows = 2;
    input.value = value;
    input.dataset.footerIndex = String(index);
    label.append(caption, input);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-footer-piece-button';
    remove.append(icon('delete', { size: 20 }));
    remove.title = translations[language].removeFooterPiece;
    remove.setAttribute('aria-label', remove.title);
    remove.addEventListener('click', () => {
      test.footerPieces.splice(index, 1);
      renderFooterPieceInputs(test);
      updateCurrentTestTimestamp();
    });
    row.append(label, remove);
    footerPiecesList.append(row);
  });
}

function closeTest() {
  syncTestFromEditors();
  flushPendingSave();
  closeTestSettings();
  currentTestId = null;
  editorScreen.hidden = true;
  homeScreen.hidden = false;
  document.body.classList.remove('on-editor');
  window.scrollTo(0, 0);
  renderTestList();
}

function updateEditorTitle() {
  // The title is typed right in the top bar; an empty one shows the "untitled" hint.
  titleInput.placeholder = translations[language].testNameRequired;
  // Lined up like the rest of the bar, even while empty.
  titleInput.dir = language === 'ar' ? 'rtl' : 'ltr';
  if (document.activeElement !== titleInput) titleInput.value = currentTest()?.title || '';
}

// Test settings sidebar: a slide-in drawer on phones, always beside the questions on wide screens.
function isTestSettingsOpen() {
  return testSettingsPanel.classList.contains('is-open') && !wideLayoutQuery.matches;
}

function openTestSettings() {
  testSettingsPanel.classList.add('is-open');
  testSettingsBackdrop.hidden = false;
  openTestSettingsButton.setAttribute('aria-expanded', 'true');
  document.body.classList.add('test-settings-locked');
  testSettingsPanel.querySelector('.test-settings-body').scrollTop = 0;
  closeTestSettingsButton.focus({ preventScroll: true });
}

function closeTestSettings() {
  if (!testSettingsPanel.classList.contains('is-open')) return;
  testSettingsPanel.classList.remove('is-open');
  testSettingsBackdrop.hidden = true;
  openTestSettingsButton.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('test-settings-locked');
}

openTestSettingsButton.addEventListener('click', openTestSettings);
closeTestSettingsButton.addEventListener('click', closeTestSettings);
testSettingsBackdrop.addEventListener('click', closeTestSettings);
wideLayoutQuery.addEventListener('change', () => { if (wideLayoutQuery.matches) closeTestSettings(); });
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isTestSettingsOpen() && !document.querySelector('dialog[open]')) closeTestSettings();
});

let lastBackPress = 0;

window.handleNativeBack = () => {
  if (closePopoverMenu()) return true;
  if (isPdfViewerOpen()) {
    closePdfViewer();
    return true;
  }
  const openDialog = document.querySelector('dialog[open]');
  if (openDialog) {
    openDialog.close();
    return true;
  }
  if (window.mathVirtualKeyboard?.visible) {
    window.mathVirtualKeyboard.hide();
    document.activeElement?.blur?.();
    return true;
  }
  if (isFigureEditorOpen()) {
    closeFigureEditor();
    return true;
  }
  const openMenu = document.querySelector('details.question-menu[open]');
  if (openMenu) {
    openMenu.open = false;
    return true;
  }
  if (isTestSettingsOpen()) {
    closeTestSettings();
    return true;
  }
  if (!editorScreen.hidden) {
    closeTest();
    return true;
  }
  if (currentHomeTab() !== 'tests') {
    showHomeTab('tests');
    return true;
  }
  // Like most Android apps: press back twice to leave.
  const now = Date.now();
  if (now - lastBackPress < 2000) return false;
  lastBackPress = now;
  showSnackbar(translations[language].pressBackAgain, { duration: 2000 });
  return true;
};

function renderQuestionCards() {
  const test = currentTest();
  questionList.replaceChildren();
  if (!test) return;
  questionList.dir = testLanguage(test) === 'ar' ? 'rtl' : 'ltr';
  questionList.style.lineHeight = lineHeightFor(test.lineSpacing, testLanguage(test));
  document.querySelector('#questions-count').textContent = test.questions.length ? String(test.questions.length) : '';
  if (!test.questions.length) {
    const empty = document.createElement('p');
    empty.className = 'no-questions';
    empty.textContent = translations[language].noQuestions;
    questionList.append(empty);
    return;
  }
  test.questions.forEach((question, index) => {
    questionList.append(createQuestionCard(question, index, test.questions.length, testLanguage(test)));
  });
  const active = activeQuestionId && questionList.querySelector(`[data-question-id="${CSS.escape(activeQuestionId)}"]`);
  if (active) active.classList.add('is-active');
}

// The formatting tools show only on the question being edited, to keep the page calm.
let activeQuestionId = null;
function setActiveQuestionCard(card) {
  if (card.classList.contains('is-active')) return;
  for (const other of questionList.querySelectorAll('.question-card.is-active')) other.classList.remove('is-active');
  card.classList.add('is-active');
  activeQuestionId = card.dataset.questionId;
}

function createQuestionCard(question, index, total, selectedLanguage = testLanguage()) {
  const card = document.createElement('article');
  card.className = 'question-card';
  card.dir = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
  card.dataset.questionId = question.id;

  const header = document.createElement('header');
  header.className = 'question-card-header';
  const number = document.createElement('span');
  number.className = 'question-card-number';
  number.textContent = `${translations[language].questionLabel} ${index + 1}`;
  const marksBadge = document.createElement('span');
  marksBadge.className = 'question-card-marks';
  marksBadge.dir = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
  marksBadge.textContent = question.marks ? marksText(question.marks, selectedLanguage) : '';
  marksBadge.hidden = !question.marks;
  header.append(number, marksBadge, createQuestionMenu(question.id, index, total));

  const body = document.createElement('div');
  body.dir = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
  // Subquestions treated as separate questions: no text before them.
  const splitMode = Boolean(currentTest()?.answerSubquestions) && question.subquestions.length > 0;
  const hasPrompt = !splitMode && Boolean(question.text?.trim());
  body.className = `question-card-body${hasPrompt ? ' question-card-body--has-prompt' : question.subquestions.length ? ' question-card-body--no-prompt' : ''}`;
  body.style.lineHeight = lineHeightFor(currentTest()?.lineSpacing, selectedLanguage);
  const mainLine = document.createElement('div');
  mainLine.className = 'question-main-line';
  const prefix = document.createElement('strong');
  prefix.className = 'question-prefix';
  prefix.innerHTML = questionPrefixMarkup(index, selectedLanguage);
  const mainEditor = createEditable(question.text, 'question-text-editor', translations[language].questionLabel);
  mainEditor.dir = body.dir;
  mainEditor.style.direction = body.dir;
  mainEditor.style.unicodeBidi = 'normal';
  mainEditor.style.textAlign = body.dir === 'rtl' ? 'right' : 'left';
  mainLine.append(prefix, mainEditor);
  body.append(mainLine);
  let splitNote = null;
  if (splitMode) {
    // Kept in the page (and saved) but hidden; it comes back when the option is off.
    mainEditor.hidden = true;
    if (question.text?.trim()) {
      splitNote = document.createElement('p');
      splitNote.className = 'question-split-note';
      splitNote.textContent = translations[language].splitTextHidden;
    }
  }

  if (question.subquestions.length) {
    const subList = document.createElement('div');
    subList.className = 'subquestion-list';
    subList.dir = body.dir;
    question.subquestions.forEach((subquestion, subIndex) => {
      const row = document.createElement('div');
      row.className = 'subquestion-row';
      row.dir = body.dir;
      row.dataset.subquestionId = subquestion.id;
      const letter = document.createElement('strong');
      letter.className = 'subquestion-label';
      letter.contentEditable = 'false';
      letter.dir = body.dir;
      const bidiLetter = document.createElement('bdi');
      bidiLetter.dir = 'ltr';
      bidiLetter.textContent = subquestionMarker(subIndex, selectedLanguage);
      letter.append(bidiLetter);
      const subEditor = createEditable(subquestion.text, 'subquestion-editor', `${translations[language].addSubquestion} ${letter.textContent}`);
      subEditor.dir = body.dir;
      subEditor.style.direction = body.dir;
      subEditor.style.unicodeBidi = 'normal';
      subEditor.style.textAlign = body.dir === 'rtl' ? 'right' : 'left';
      row.append(letter, subEditor);
      if (subquestion.marks) {
        const subMarks = document.createElement('span');
        subMarks.className = 'question-card-marks subquestion-card-marks';
        subMarks.contentEditable = 'false';
        subMarks.textContent = `(${marksText(subquestion.marks, selectedLanguage)})`;
        row.append(subMarks);
      }
      subList.append(row);
    });
    body.append(subList);
  }

  const addSub = document.createElement('button');
  addSub.type = 'button';
  addSub.className = 'add-subquestion-button';
  const addSubLabel = document.createElement('span');
  addSubLabel.textContent = translations[language].addSubquestion;
  addSub.append(icon('plus', { size: 18 }), addSubLabel);
  addSub.addEventListener('click', () => addSubquestion(question.id));

  card.append(...(question.section ? [createSectionEditor(question, selectedLanguage)] : []), header, ...(splitNote ? [splitNote] : []), body, createQuestionToolbar(card), addSub);
  card.addEventListener('focusin', () => setActiveQuestionCard(card));
  card.addEventListener('pointerdown', () => setActiveQuestionCard(card));
  return card;
}

// The section heading printed before this question (title + optional marks).
function createSectionEditor(question, selectedLanguage) {
  const row = document.createElement('div');
  row.className = 'question-section-editor';
  row.dir = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
  const title = document.createElement('input');
  title.type = 'text';
  title.className = 'section-title-input';
  title.value = question.section.title || '';
  title.placeholder = translations[language].sectionTitlePlaceholder;
  title.setAttribute('aria-label', translations[language].sectionHeading);
  const marks = document.createElement('input');
  marks.type = 'number';
  marks.inputMode = 'decimal';
  marks.min = '0';
  marks.className = 'section-marks-input';
  marks.value = question.section.marks ?? '';
  marks.placeholder = translations[language].sectionMarks;
  marks.setAttribute('aria-label', translations[language].sectionMarks);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'section-remove-button';
  remove.title = translations[language].removeSection;
  remove.setAttribute('aria-label', remove.title);
  remove.append(icon('close', { size: 18 }));
  const save = () => {
    question.section = { title: title.value, marks: normalizeMarks(marks.value) };
    updateCurrentTestTimestamp();
  };
  title.addEventListener('input', save);
  marks.addEventListener('input', save);
  remove.addEventListener('click', () => handleQuestionAction(question.id, 'section'));
  row.append(icon('heading', { size: 18 }), title, marks, remove);
  return row;
}

function createQuestionToolbar(card) {
  const toolbar = document.createElement('div');
  toolbar.className = 'question-toolbar';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', language === 'ar' ? 'أدوات تنسيق السؤال' : 'Question formatting tools');
  const makeButton = (tool, label, symbol, action) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `question-tool question-tool--${tool}`;
    button.dataset.tool = tool;
    const iconSlot = document.createElement('span');
    iconSlot.className = 'question-list-menu-icon';
    iconSlot.append(icon(symbol, { size: 21 }));
    button.append(iconSlot);
    button.title = label;
    button.setAttribute('aria-label', label);
    button.addEventListener('mousedown', (event) => {
      const editor = getQuestionToolEditor(card);
      if (editor) saveRichCaret(editor);
      event.preventDefault();
    });
    button.addEventListener('click', () => action(getQuestionToolEditor(card)));
    toolbar.append(button);
  };
  const divider = () => {
    const line = document.createElement('span');
    line.className = 'question-toolbar-divider';
    line.setAttribute('aria-hidden', 'true');
    toolbar.append(line);
  };
  makeButton('inline-math', translations[language].toolInlineMath, 'inlineMath', (editor) => {
    if (!editor) return;
    activeRichEditor = editor;
    insertEquationIntoQuestion(false);
  });
  makeButton('display-math', translations[language].toolDisplayMath, 'displayMath', (editor) => {
    if (!editor) return;
    activeRichEditor = editor;
    insertEquationIntoQuestion(true);
  });
  makeButton('quran', translations[language].toolQuran, 'quran', (editor) => {
    if (editor) openQuranDialog(editor);
  });
  makeButton('poem', translations[language].toolPoem, 'poem', (editor) => {
    if (editor) openPoemDialog(editor);
  });
  divider();
  makeButton('list', translations[language].toolList, 'list', (editor) => {
    if (editor) insertNumberedList(editor, null);
  });
  makeButton('table', translations[language].toolTable, 'table', (editor) => {
    if (editor) showTableDialog(editor, null);
  });
  makeButton('figure', translations[language].toolFigure, 'image', (editor) => {
    if (editor) insertQuestionFigure(editor);
  });
  makeButton('marks', translations[language].toolMarks, 'marks', () => {
    showMarksDialog(card.dataset.questionId);
  });
  divider();
  makeButton('bold', translations[language].toolBold, 'bold', (editor) => applyRichFormat(editor, 'bold'));
  makeButton('italic', translations[language].toolItalic, 'italic', (editor) => applyRichFormat(editor, 'italic'));
  makeButton('underline', translations[language].toolUnderline, 'underline', (editor) => applyRichFormat(editor, 'underline'));

  const colorLabel = document.createElement('label');
  colorLabel.className = 'question-tool-color-wrap';
  colorLabel.title = translations[language].toolColor;
  colorLabel.setAttribute('aria-label', translations[language].toolColor);
  const colorIcon = document.createElement('span');
  colorIcon.className = 'question-tool-color-icon';
  colorIcon.append(icon('color', { size: 21 }));
  colorIcon.setAttribute('aria-hidden', 'true');
  const colorInput = document.createElement('input');
  colorInput.type = 'color';
  colorInput.className = 'question-tool-color';
  colorInput.value = '#245a46';
  colorInput.setAttribute('aria-label', translations[language].toolColor);
  colorInput.addEventListener('pointerdown', () => {
    const editor = getQuestionToolEditor(card);
    if (editor) saveRichCaret(editor);
  });
  colorInput.addEventListener('input', () => applyRichFormat(getQuestionToolEditor(card), 'foreColor', colorInput.value));
  colorLabel.append(colorIcon, colorInput);
  toolbar.append(colorLabel);
  return toolbar;
}

function openTabularListDialog(card, editor) {
  showTabularListDialog(card, editor, null);
}

function createListSettingsButton(list, editor) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'question-list-settings';
  button.append(icon('gear', { size: 17 }));
  button.title = translations[language].listSettings;
  button.setAttribute('aria-label', button.title);
  button.contentEditable = 'false';
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    showTabularListDialog(editor.closest('.question-card'), editor, list);
  });
  return button;
}

// The printable width of an A4 page inside the margins, used to show figures
// in the editor at the same share of the line as in the PDF.
const PAPER_CONTENT_WIDTH_MM = 184;
const FIGURE_ALIGNS = ['edge', 'other-edge', 'center'];

function questionFigureOptions(img) {
  const src = img?.getAttribute?.('src') || '';
  // A drawing from the Figures screen keeps its exact width (to 0.1 mm), so its
  // labels print at the test's text size. Other pictures can be any width.
  const drawing = img?.dataset?.kind === 'drawing';
  const width = drawing
    ? Math.max(3, Math.min(PAPER_CONTENT_WIDTH_MM, Math.round((Number.parseFloat(img?.dataset?.width) || 60) * 10) / 10))
    : Math.max(15, Math.min(PAPER_CONTENT_WIDTH_MM, Number.parseInt(img?.dataset?.width, 10) || 60));
  return {
    src: /^data:image\/(png|jpe?g|gif|webp|svg\+xml);/i.test(src) ? src : '',
    width,
    align: FIGURE_ALIGNS.includes(img?.dataset?.align) ? img.dataset.align : 'edge',
    drawing,
    // At the page edge: pushed all the way to the far side instead of next to the text.
    push: img?.dataset?.push === '1',
    // Which figure in "My Figures" it came from, so later changes reach the test.
    figureId: drawing && /^[\w-]{1,64}$/.test(img?.dataset?.figureId || '') ? img.dataset.figureId : '',
  };
}

function paperFigureMarkup(img, selectedLanguage) {
  const { src, width, align, push } = questionFigureOptions(img);
  if (!src) return '';
  const rtl = selectedLanguage === 'ar';
  // "edge" is the end of the line: right in English, left in Arabic.
  const side = align === 'center' ? '' : (align === 'edge') !== rtl ? 'right' : 'left';
  const placement = align === 'center' ? 'center' : align === 'other-edge' ? 'before' : 'after';
  return `<img class="paper-figure${side ? ' paper-figure--float' : ' paper-figure--center'}" data-placement="${placement}"${push && align === 'edge' ? ' data-push="1"' : ''} src="${escapeHtml(src)}" alt="" style="width:${width}mm;max-width:100%">`;
}

function createEditorFigure(options, editor) {
  const wrap = document.createElement('span');
  wrap.className = 'question-figure-wrap';
  wrap.contentEditable = 'false';
  const img = document.createElement('img');
  img.className = 'question-figure';
  img.alt = '';
  wrap.append(img);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'question-list-settings question-figure-settings';
  button.append(icon('gear', { size: 17 }));
  button.title = translations[language].figureSettings;
  button.setAttribute('aria-label', button.title);
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    showFigureDialog(editor, wrap);
  });
  wrap.append(button);
  applyEditorFigureOptions(wrap, options);
  return wrap;
}

function applyEditorFigureOptions(wrap, { src, width, align, drawing = false, figureId = '', push = false }) {
  const img = wrap.querySelector('img');
  if (push && align === 'edge') img.dataset.push = '1';
  else delete img.dataset.push;
  img.src = src;
  img.dataset.width = String(width);
  if (drawing) img.dataset.kind = 'drawing';
  else delete img.dataset.kind;
  if (drawing && figureId) img.dataset.figureId = figureId;
  else delete img.dataset.figureId;
  img.dataset.align = align;
  wrap.dataset.align = align;
  wrap.style.width = `${(width / PAPER_CONTENT_WIDTH_MM) * 100}%`;
}

// Scales big photos down so they do not fill the app's storage; SVG and small
// images are kept as they are.
function prepareFigureImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (/^data:image\/svg/i.test(dataUrl)) { resolve(dataUrl); return; }
      const image = new Image();
      image.onerror = () => reject(new Error('Could not read the image.'));
      image.onload = () => {
        const keepTransparency = /^data:image\/(png|gif|webp)/i.test(dataUrl);
        // Draw at full size first to find the drawing's real edges.
        const full = document.createElement('canvas');
        full.width = image.naturalWidth;
        full.height = image.naturalHeight;
        const fullContext = full.getContext('2d', { willReadFrequently: true });
        if (!keepTransparency) { fullContext.fillStyle = '#fff'; fullContext.fillRect(0, 0, full.width, full.height); }
        fullContext.drawImage(image, 0, 0);
        const box = contentBounds(fullContext, full.width, full.height);
        const maxSide = 1400;
        const scale = Math.min(1, maxSide / Math.max(box.width, box.height));
        const trimmed = box.width < full.width || box.height < full.height;
        if (!trimmed && scale === 1 && dataUrl.length < 600000) { resolve(dataUrl); return; }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(box.width * scale));
        canvas.height = Math.max(1, Math.round(box.height * scale));
        const context = canvas.getContext('2d');
        if (!keepTransparency) { context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); }
        context.drawImage(full, box.x, box.y, box.width, box.height, 0, 0, canvas.width, canvas.height);
        resolve(keepTransparency ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.88));
      };
      image.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

// The smallest box around everything that is not (near-)white or transparent,
// with a 2px edge, so blank borders in a picture do not push the text away.
function contentBounds(context, width, height) {
  const whole = { x: 0, y: 0, width, height };
  let data;
  try { data = context.getImageData(0, 0, width, height).data; } catch { return whole; }
  let top = height, left = width, right = -1, bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const blank = data[i + 3] < 16 || (data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245);
      if (blank) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return whole;
  const pad = 2;
  const x = Math.max(0, left - pad);
  const y = Math.max(0, top - pad);
  return { x, y, width: Math.min(width, right + pad + 1) - x, height: Math.min(height, bottom + pad + 1) - y };
}

function pickFigureImage() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) { resolve(''); return; }
      try { resolve(await prepareFigureImage(file)); } catch (error) { console.error(error); resolve(''); }
    });
    input.click();
  });
}

async function insertQuestionFigure(editor) {
  // Remember where to insert before the (asynchronous) image picker opens.
  const range = safeInsertionRange(restoreRichSelection(editor)?.cloneRange(), editor);
  const choice = await chooseFigureSource();
  if (!choice) return;
  let src = '';
  let width = 60;
  const drawing = choice.source === 'figure';
  if (drawing) {
    // Sized so its labels come out at the same size as the question text.
    try {
      const png = await figureToPng(choice.figure, { textPt: normalizeFontSize(currentTest()?.fontSize) });
      src = png.dataUrl;
      width = png.widthMm;
    } catch (error) {
      // Never fail silently: say so, and keep the details for logcat.
      console.error('Figure to PNG failed', error);
      showSnackbar(translations[language].figureInsertFailed, { error: true, duration: 6000 });
      return;
    }
  } else src = await pickFigureImage();
  if (!src || !editor.isConnected) return;
  const figure = createEditorFigure({ src, width, align: 'edge', drawing, figureId: drawing ? choice.figure.id : '' }, editor);
  const target = range && editor.contains(range.commonAncestorContainer) ? range : null;
  if (target) {
    target.deleteContents();
    target.insertNode(figure);
  } else editor.prepend(figure);
  figure.after(document.createTextNode('\u200B'));
  syncTestFromEditors();
}

function showMarksDialog(questionId) {
  const strings = translations[language];
  syncTestFromEditors();
  const question = currentTest()?.questions.find((item) => item.id === questionId);
  if (!question) return;
  const selectedLanguage = testLanguage();
  const subquestions = question.subquestions || [];
  const dialog = document.createElement('dialog');
  dialog.className = 'tabular-list-dialog';
  const form = document.createElement('form');
  form.className = 'tabular-list-form';
  const heading = document.createElement('strong');
  heading.textContent = strings.toolMarks;
  form.append(heading);

  const makeMarksInput = (value) => {
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.max = '1000';
    input.step = '0.5';
    input.inputMode = 'decimal';
    input.value = value ? String(value) : '';
    return input;
  };
  const makeSample = (input) => {
    const sample = document.createElement('span');
    sample.className = 'marks-dialog-sample';
    sample.dir = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
    const update = () => {
      const text = marksText(input.value, selectedLanguage);
      sample.textContent = text ? `(${text})` : '—';
    };
    input.addEventListener('input', update);
    update();
    return sample;
  };

  // Whole question or each subquestion: only one of the two can hold marks.
  const usesSubquestionMarks = subquestions.some((item) => item.marks);
  let mode = subquestions.length && usesSubquestionMarks ? 'each' : 'whole';
  const modeField = document.createElement('div');
  modeField.className = 'tabular-list-field marks-mode';
  if (subquestions.length) {
    const caption = document.createElement('span');
    caption.textContent = strings.marksFor;
    const choices = document.createElement('div');
    choices.className = 'marks-mode-choices';
    for (const [value, text] of [['whole', strings.marksWhole], ['each', strings.marksEach]]) {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'marks-mode';
      radio.value = value;
      radio.checked = mode === value;
      radio.addEventListener('change', () => { mode = value; refresh(); });
      label.append(radio, document.createTextNode(text));
      choices.append(label);
    }
    modeField.append(caption, choices);
    form.append(modeField);
  }

  const wholeField = document.createElement('label');
  wholeField.className = 'tabular-list-field';
  wholeField.textContent = strings.marksLabel;
  const wholeInput = makeMarksInput(question.marks);
  wholeField.append(wholeInput, makeSample(wholeInput));

  const eachField = document.createElement('div');
  eachField.className = 'marks-each';
  const subInputs = subquestions.map((subquestion, index) => {
    const row = document.createElement('label');
    row.className = 'marks-each-row';
    row.dir = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
    const letter = document.createElement('bdi');
    letter.className = 'marks-each-letter';
    letter.textContent = subquestionMarker(index, selectedLanguage);
    const input = makeMarksInput(subquestion.marks);
    row.append(letter, input, makeSample(input));
    eachField.append(row);
    return input;
  });
  form.append(wholeField, eachField);

  const refresh = () => {
    wholeField.hidden = mode !== 'whole';
    eachField.hidden = mode !== 'each';
  };
  refresh();

  const actions = document.createElement('div');
  actions.className = 'tabular-list-actions';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = strings.cancel;
  cancel.addEventListener('click', () => dialog.close());
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'tabular-list-submit';
  submit.textContent = strings.insertList;
  actions.append(cancel, submit);
  form.append(actions);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    dialog.close();
    if (mode === 'each') {
      question.marks = null;
      subquestions.forEach((subquestion, index) => { subquestion.marks = normalizeMarks(subInputs[index].value); });
    } else {
      question.marks = normalizeMarks(wholeInput.value);
      subquestions.forEach((subquestion) => { subquestion.marks = null; });
    }
    updateCurrentTestTimestamp();
    renderQuestionCards();
  });
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.showModal();
  const first = mode === 'each' ? subInputs[0] : wholeInput;
  first?.focus();
  first?.select();
}

function showFigureDialog(editor, wrap) {
  const strings = translations[language];
  if (!editor?.isConnected || !wrap?.isConnected) return;
  const current = questionFigureOptions(wrap.querySelector('img'));
  let src = current.src;
  let drawing = current.drawing;
  const dialog = document.createElement('dialog');
  dialog.className = 'tabular-list-dialog';
  const form = document.createElement('form');
  form.className = 'tabular-list-form';
  const heading = document.createElement('strong');
  heading.textContent = strings.figureSettings;
  const preview = document.createElement('img');
  preview.className = 'figure-dialog-preview';
  preview.alt = '';
  preview.src = src;
  const widthLabel = document.createElement('label');
  widthLabel.className = 'tabular-list-field';
  widthLabel.textContent = strings.figureWidth;
  const widthInput = document.createElement('input');
  widthInput.type = 'number';
  widthInput.min = '15';
  widthInput.max = String(PAPER_CONTENT_WIDTH_MM);
  widthInput.step = '1';
  widthInput.required = true;
  widthInput.inputMode = 'numeric';
  widthInput.value = String(current.width);
  widthLabel.append(widthInput);
  // Drawings have no width box: their size is what makes the labels 14pt.
  const sizeNote = document.createElement('p');
  sizeNote.className = 'figure-dialog-hint';
  sizeNote.textContent = strings.figureSizeFixed;
  widthLabel.hidden = drawing;
  widthInput.disabled = drawing; // not checked while hidden
  sizeNote.hidden = !drawing;
  const alignLabel = document.createElement('label');
  alignLabel.className = 'tabular-list-field';
  alignLabel.textContent = strings.figurePosition;
  const alignSelect = document.createElement('select');
  for (const [value, text] of [['edge', strings.figureEdge], ['other-edge', strings.figureOtherEdge], ['center', strings.figureCenter]]) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    alignSelect.append(option);
  }
  alignSelect.value = current.align;
  alignLabel.append(alignSelect);
  const pushLabel = document.createElement('label');
  pushLabel.className = 'tabular-list-check';
  const pushInput = document.createElement('input');
  pushInput.type = 'checkbox';
  pushInput.checked = current.push;
  pushLabel.append(document.createTextNode(strings.figurePush), pushInput);
  // Only for "at the page edge"; the other places are already at a side or centred.
  const syncPush = () => { pushLabel.hidden = alignSelect.value !== 'edge'; };
  alignSelect.addEventListener('change', syncPush);
  syncPush();
  const replace = document.createElement('button');
  replace.type = 'button';
  replace.className = 'figure-dialog-replace';
  replace.textContent = strings.replaceImage;
  replace.addEventListener('click', async () => {
    const next = await pickFigureImage();
    if (next) {
      src = next;
      preview.src = next;
      // A photo in its place can be resized again.
      drawing = false;
      widthLabel.hidden = false;
      widthInput.disabled = false;
      widthInput.value = String(Math.max(15, Math.round(current.width)));
      sizeNote.hidden = true;
    }
  });
  const actions = document.createElement('div');
  actions.className = 'tabular-list-actions';
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'tabular-list-delete';
  remove.textContent = strings.deleteFigure;
  remove.addEventListener('click', () => {
    dialog.close();
    wrap.remove();
    editor.focus();
    syncTestFromEditors();
  });
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = strings.cancel;
  cancel.addEventListener('click', () => dialog.close());
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'tabular-list-submit';
  submit.textContent = strings.insertList;
  actions.append(remove, cancel, submit);
  form.append(heading, preview, replace, widthLabel, sizeNote, alignLabel, pushLabel, actions);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    dialog.close();
    if (!wrap.isConnected) return;
    applyEditorFigureOptions(wrap, {
      src,
      width: drawing ? current.width : Math.max(15, Math.min(PAPER_CONTENT_WIDTH_MM, Number.parseInt(widthInput.value, 10) || 60)),
      align: FIGURE_ALIGNS.includes(alignSelect.value) ? alignSelect.value : 'edge',
      drawing,
      figureId: drawing ? current.figureId : '',
      push: alignSelect.value === 'edge' && pushInput.checked,
    });
    syncTestFromEditors();
  });
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.showModal();
}

function questionTableOptions(table) {
  return { borders: table?.dataset?.borders !== '0', header: table?.dataset?.header === '1' };
}

function clampTableSize(value, max) {
  return Math.max(1, Math.min(max, Number.parseInt(value, 10) || 1));
}

function createEditorTableCell() {
  const cell = document.createElement('td');
  cell.append(document.createElement('br'));
  return cell;
}

// Builds an editable table. `fill(cell, row, column)` can put content in cells.
function createEditorTable(rowCount, columnCount, options, editor, fill) {
  const table = document.createElement('table');
  table.className = 'question-table question-table--editable';
  table.dir = testLanguage() === 'ar' ? 'rtl' : 'ltr';
  table.dataset.borders = options.borders ? '1' : '0';
  table.dataset.header = options.header ? '1' : '0';
  const caption = document.createElement('caption');
  caption.className = 'question-table-settings';
  caption.contentEditable = 'false';
  caption.append(createTableSettingsButton(table, editor));
  const body = document.createElement('tbody');
  for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
    const row = document.createElement('tr');
    for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
      const cell = createEditorTableCell();
      fill?.(cell, rowIndex, columnIndex);
      row.append(cell);
    }
    body.append(row);
  }
  table.append(caption, body);
  return table;
}

function createTableSettingsButton(table, editor) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'question-list-settings question-table-settings-button';
  button.append(icon('gear', { size: 17 }));
  button.title = translations[language].tableSettings;
  button.setAttribute('aria-label', button.title);
  button.contentEditable = 'false';
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    showTableDialog(editor, table);
  });
  return button;
}

function placeCaretInCell(cell, editor) {
  const range = document.createRange();
  range.selectNodeContents(cell);
  range.collapse(true);
  editor.focus();
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  richCaretRange = range.cloneRange();
  activeRichEditor = editor;
}

// Moves an insertion point out of boxes that only keep part of their content
// when saved (an equation keeps only its LaTeX, a list marker nothing, ...).
function safeInsertionRange(range, editor) {
  if (!range) return range;
  const start = range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
  const box = start?.closest('.question-equation-wrap, .question-figure-wrap, .question-list-marker, .question-table-settings, math-field');
  if (box && editor.contains(box)) {
    const outer = box.closest('.question-equation-wrap') || box;
    range.setStartAfter(outer);
    range.collapse(true);
  }
  return range;
}

function insertQuestionTable(editor, rows, columns, options) {
  const range = safeInsertionRange(restoreRichSelection(editor), editor);
  if (!range) return;
  // Inside a list item or another table, put the new table after it instead.
  const start = range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
  const container = start?.closest('table.question-table, ol.question-numbered-list');
  if (container && editor.contains(container)) {
    range.setStartAfter(container);
    range.collapse(true);
  } else range.deleteContents();
  const table = createEditorTable(rows, columns, options, editor);
  range.insertNode(table);
  // A caret position after the table, so typing can continue below it.
  table.after(document.createTextNode('\u200B'));
  placeCaretInCell(table.querySelector('td'), editor);
  syncTestFromEditors();
}

function resizeQuestionTable(table, rows, columns) {
  const body = table.tBodies[0] || table.appendChild(document.createElement('tbody'));
  while (body.rows.length > rows) body.rows[body.rows.length - 1].remove();
  while (body.rows.length < rows) body.append(document.createElement('tr'));
  for (const row of body.rows) {
    while (row.cells.length > columns) row.cells[row.cells.length - 1].remove();
    while (row.cells.length < columns) row.append(createEditorTableCell());
  }
}

function showTableDialog(editor, existingTable) {
  const strings = translations[language];
  if (!editor?.isConnected) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'tabular-list-dialog';
  const form = document.createElement('form');
  form.className = 'tabular-list-form';
  const heading = document.createElement('strong');
  heading.textContent = existingTable ? strings.tableSettings : strings.toolTable;
  const numberField = (labelText, value, max) => {
    const label = document.createElement('label');
    label.className = 'tabular-list-field';
    label.textContent = labelText;
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    input.max = String(max);
    input.step = '1';
    input.required = true;
    input.value = String(value);
    input.inputMode = 'numeric';
    label.append(input);
    return { label, input };
  };
  const checkField = (labelText, checked) => {
    const label = document.createElement('label');
    label.className = 'tabular-list-field tabular-list-check';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    label.append(input, document.createTextNode(labelText));
    return { label, input };
  };
  const options = existingTable ? questionTableOptions(existingTable) : { borders: true, header: false };
  const rowsField = numberField(strings.tableRows, existingTable ? existingTable.rows.length : 3, 30);
  const columnsField = numberField(strings.tableColumns, existingTable ? Math.max(1, ...[...existingTable.rows].map((row) => row.cells.length)) : 3, 12);
  const bordersField = checkField(strings.tableBorders, options.borders);
  const headerField = checkField(strings.tableHeader, options.header);
  const actions = document.createElement('div');
  actions.className = 'tabular-list-actions';
  if (existingTable) {
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'tabular-list-delete';
    remove.textContent = strings.deleteTable;
    remove.addEventListener('click', () => {
      dialog.close();
      existingTable.remove();
      editor.focus();
      syncTestFromEditors();
    });
    actions.append(remove);
  }
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = strings.cancel;
  cancel.addEventListener('click', () => dialog.close());
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'tabular-list-submit';
  submit.textContent = strings.insertList;
  actions.append(cancel, submit);
  form.append(heading, rowsField.label, columnsField.label, bordersField.label, headerField.label, actions);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const rows = clampTableSize(rowsField.input.value, 30);
    const columns = clampTableSize(columnsField.input.value, 12);
    const next = { borders: bordersField.input.checked, header: headerField.input.checked };
    dialog.close();
    if (existingTable?.isConnected) {
      existingTable.dataset.borders = next.borders ? '1' : '0';
      existingTable.dataset.header = next.header ? '1' : '0';
      resizeQuestionTable(existingTable, rows, columns);
      syncTestFromEditors();
    } else insertQuestionTable(editor, rows, columns, next);
  });
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.showModal();
  rowsField.input.focus();
  rowsField.input.select();
}

function isTabularListItemEmpty(row) {
  const text = [...row.childNodes]
    .filter((node) => !node.classList?.contains('question-list-marker'))
    .map((node) => node.textContent || '')
    .join('')
    .replace(/[\u200B\s]/g, '');
  const hasMath = [...row.querySelectorAll('math-field.question-math')]
    .some((field) => field.value && field.value !== '\\placeholder{}');
  return !text && !hasMath;
}

function deleteEmptyNumberedListItem(event, editor) {
  if (!isDeleteEvent(event) || !editor.isConnected) return;
  const selection = window.getSelection();
  if (!selection?.rangeCount || !editor.contains(selection.anchorNode)) return;
  const anchor = selection.anchorNode.nodeType === Node.ELEMENT_NODE
    ? selection.anchorNode
    : selection.anchorNode.parentElement;
  const row = anchor?.closest('li');
  const list = row?.closest('.question-numbered-list');
  if (!row || !list || !isTabularListItemEmpty(row)) return;

  event.preventDefault();
  const rows = [...list.children].filter((node) => node.tagName === 'LI');
  const rowIndex = rows.indexOf(row);
  row.remove();
  renumberQuestionList(list);
  const remaining = [...list.children].filter((node) => node.tagName === 'LI');

  if (!remaining.length) {
    list.remove();
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
    richCaretRange = range.cloneRange();
  } else {
    // Back to the end of the item before (the first item if it was the first).
    editor.focus();
    if (rowIndex > 0) {
      richCaretRange = placeCaretAtListItemEnd(remaining[rowIndex - 1]).cloneRange();
    } else {
      const marker = remaining[0].querySelector(':scope > .question-list-marker');
      const range = document.createRange();
      if (marker) range.setStartAfter(marker);
      else { range.selectNodeContents(remaining[0]); range.collapse(true); }
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      richCaretRange = range.cloneRange();
    }
  }
  activeRichEditor = editor;
  syncTestFromEditors();
}

function showTabularListDialog(card, editor, existingList) {
  const strings = translations[language];
  if (!editor?.isConnected) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'tabular-list-dialog';
  const form = document.createElement('form');
  form.className = 'tabular-list-form';
  const heading = document.createElement('strong');
  heading.textContent = existingList ? strings.listSettings : strings.toolTabularList;
  const makeNumberField = (name, labelText, value, max, min = 1) => {
    const label = document.createElement('label');
    label.className = 'tabular-list-field';
    label.textContent = labelText;
    const input = document.createElement('input');
    input.type = 'number';
    input.name = name;
    input.min = String(min);
    input.max = String(max);
    input.step = '1';
    input.value = String(value);
    input.required = true;
    label.append(input);
    return { label, input };
  };
  const startsTabular = (type) => type.startsWith('tabular-');
  const isAlphaType = (type) => type.endsWith('alpha');
  const initialType = existingList
    ? `${existingList.classList.contains('question-tabular-list') ? 'tabular-' : ''}${existingList.dataset.markerType === 'alpha' ? 'alpha' : 'number'}`
    : 'tabular-number';
  const currentColumns = existingList ? Number.parseInt(existingList.dataset.columns || '1', 10) || 1 : 3;
  const { label: columnsLabel, input: columnsInput } = makeNumberField('columns', strings.listColumns, currentColumns, 12);
  const { label: itemsLabel, input: itemsInput } = makeNumberField(
    'items', existingList ? strings.addItems : strings.listItems, existingList ? 1 : 6, 100, existingList ? 0 : 1,
  );
  const makeSelectField = (name, labelText, options, selectedValue) => {
    const label = document.createElement('label');
    label.className = 'tabular-list-field';
    label.textContent = labelText;
    const select = document.createElement('select');
    select.name = name;
    for (const [value, text] of options) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      select.append(option);
    }
    select.value = selectedValue;
    label.append(select);
    return { label, select };
  };
  const typeOptions = [
    ['number', strings.listTypeNumber], ['alpha', strings.listTypeAlpha],
    ['tabular-number', strings.listTypeTabularNumber], ['tabular-alpha', strings.listTypeTabularAlpha],
  ];
  const { label: typeLabel, select: typeSelect } = makeSelectField('listType', strings.listType, typeOptions, initialType);
  const getStyleOptions = (type) => isAlphaType(type)
    ? [['dash', strings.listAlphaDash], ['dot', strings.listAlphaDot], ['close-paren', strings.listAlphaCloseParen], ['wrapped', strings.listAlphaWrapped]]
    : [['dash', strings.listDash], ['dot', strings.listDot], ['close-paren', strings.listCloseParen], ['wrapped', strings.listWrapped]];
  const initialMarkerType = isAlphaType(initialType) ? 'alpha' : 'number';
  const { label: styleLabel, select: styleSelect } = makeSelectField('markerStyle', strings.listMarkerStyle, getStyleOptions(initialType), normalizeListMarkerStyle(existingList ? existingList.dataset.markerStyle : listDefaults().markerStyle, initialMarkerType));
  const languageOptions = [['en', strings.listEnglish], ['ar', strings.listArabic]];
  const { label: languageLabel, select: languageSelect } = makeSelectField('markerLanguage', strings.listMarkerLanguage, languageOptions, existingList?.dataset.markerLanguage || listDefaults().markerLanguage);
  const actions = document.createElement('div');
  actions.className = 'tabular-list-actions';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = strings.cancel;
  cancel.addEventListener('click', () => dialog.close());
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'tabular-list-submit';
  submit.textContent = strings.insertList;
  actions.append(cancel, submit);
  form.append(heading);
  if (existingList) form.append(typeLabel);
  // Editing an existing list: no "additional items" field (add items by typing).
  form.append(columnsLabel);
  if (!existingList) form.append(itemsLabel);
  form.append(styleLabel, languageLabel, actions);
  const refreshTypeFields = () => {
    const tabular = startsTabular(typeSelect.value);
    columnsLabel.hidden = itemsLabel.hidden = !tabular;
    const currentStyle = styleSelect.value;
    styleSelect.replaceChildren(...getStyleOptions(typeSelect.value).map(([value, text]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      return option;
    }));
    styleSelect.value = normalizeListMarkerStyle(currentStyle, isAlphaType(typeSelect.value) ? 'alpha' : 'number');
  };
  typeSelect.addEventListener('change', refreshTypeFields);
  refreshTypeFields();
  dialog.append(form);
  document.body.append(dialog);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const columns = Math.max(1, Math.min(12, Number.parseInt(columnsInput.value, 10) || 1));
    const items = existingList ? 0 : Math.max(1, Math.min(100, Number.parseInt(itemsInput.value, 10) || 0));
    const selectedType = existingList ? typeSelect.value : 'tabular-number';
    const tabular = startsTabular(selectedType);
    const markerType = isAlphaType(selectedType) ? 'alpha' : 'number';
    dialog.close();
    // Lists added after this one use the same numbering.
    // (A new tabular list has no type choice, so the remembered type stays.)
    rememberListDefaults(existingList ? markerType : listDefaults().markerType, styleSelect.value, languageSelect.value);
    if (existingList?.isConnected) {
      existingList.dataset.markerType = markerType;
      existingList.dataset.markerStyle = styleSelect.value;
      existingList.dataset.markerLanguage = languageSelect.value;
      existingList.classList.toggle('question-alpha-list', markerType === 'alpha');
      existingList.classList.toggle('question-tabular-list', tabular);
      existingList.classList.toggle('question-tabular-list--editable', tabular);
      if (tabular) {
        existingList.dataset.columns = String(columns);
        existingList.style.setProperty('--list-columns', String(columns));
        updateTabularList(existingList, columns, items);
      } else {
        delete existingList.dataset.columns;
        existingList.style.removeProperty('--list-columns');
        renumberQuestionList(existingList);
      }
      syncTestFromEditors();
    } else insertTabularList(editor, columns, items, styleSelect.value, languageSelect.value);
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.showModal();
  (existingList ? typeSelect : columnsInput).focus();
  if (!existingList) columnsInput.select();
}

function getQuestionToolEditor(card) {
  if (activeRichEditor?.isConnected && card.contains(activeRichEditor)) return activeRichEditor;
  return card.querySelector('.question-text-editor');
}

function restoreRichSelection(editor) {
  if (!editor) return null;
  editor.focus();
  const range = richCaretRange?.cloneRange();
  const selectionRange = range && editor.contains(range.commonAncestorContainer) ? range : null;
  const nextRange = selectionRange || document.createRange();
  if (!selectionRange) {
    nextRange.selectNodeContents(editor);
    nextRange.collapse(false);
  }
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(nextRange);
  activeRichEditor = editor;
  richCaretRange = nextRange.cloneRange();
  return nextRange;
}

function applyRichFormat(editor, command, value = null) {
  if (!editor) return;
  restoreRichSelection(editor);
  document.execCommand(command, false, value);
  saveRichCaret(editor);
  syncTestFromEditors();
}

// The numbering last chosen in a test's list settings; new lists in that test start with it.
function listDefaults(test = currentTest()) {
  const saved = test?.listDefaults || {};
  const markerType = saved.markerType === 'alpha' ? 'alpha' : 'number';
  return {
    markerType,
    markerStyle: normalizeListMarkerStyle(saved.markerStyle, markerType),
    markerLanguage: saved.markerLanguage === 'ar' || saved.markerLanguage === 'en' ? saved.markerLanguage : DEFAULT_LIST_MARKER_LANGUAGE,
  };
}
function rememberListDefaults(markerType, markerStyle, markerLanguage) {
  const test = currentTest();
  if (!test) return;
  test.listDefaults = { markerType, markerStyle: normalizeListMarkerStyle(markerStyle, markerType), markerLanguage };
  updateCurrentTestTimestamp();
}

function insertNumberedList(editor, requestedMarkerType = 'number') {
  const range = restoreRichSelection(editor);
  if (!range) return;
  const startElement = range.startContainer.nodeType === Node.ELEMENT_NODE
    ? range.startContainer
    : range.startContainer.parentElement;
  let existingItem = startElement?.closest('li');
  let existingList = existingItem?.closest('.question-numbered-list');
  if (!existingList && range.collapsed) {
    const editorEnd = document.createRange();
    editorEnd.selectNodeContents(editor);
    editorEnd.collapse(false);
    const caretIsAtEnd = range.compareBoundaryPoints(Range.START_TO_START, editorEnd) === 0;
    const lastContentNode = [...editor.childNodes].reverse().find((node) => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent.replace(/[\u200B\s]/g, '').length > 0;
      return node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'BR';
    });
    if (caretIsAtEnd && lastContentNode?.matches?.('ol.question-numbered-list')) {
      existingList = lastContentNode;
      existingItem = [...existingList.children].filter((node) => node.tagName === 'LI').at(-1) || null;
    }
  }
  const defaults = listDefaults();
  const markerTypeToInsert = requestedMarkerType || (existingList
    ? (existingList.dataset.markerType === 'alpha' || existingList.classList.contains('question-alpha-list') ? 'alpha' : 'number')
    : defaults.markerType);
  let item;
  if (existingList && existingItem) {
    existingList.classList.add('question-numbered-list--editable');
    existingList.dataset.markerType = markerTypeToInsert;
    existingList.classList.toggle('question-alpha-list', markerTypeToInsert === 'alpha');
    existingList.dataset.markerStyle = normalizeListMarkerStyle(existingList.dataset.markerStyle, markerTypeToInsert);
    if (!existingList.querySelector(':scope > .question-list-settings')) {
      existingList.append(createListSettingsButton(existingList, editor));
    }
    item = document.createElement('li');
    const marker = document.createElement('bdi');
    marker.className = 'question-list-marker';
    marker.dir = 'ltr';
    marker.contentEditable = 'false';
    item.append(marker);
    existingItem.after(item);
    item.append(document.createElement('br'));
    renumberQuestionList(existingList);
  } else {
    const list = document.createElement('ol');
    list.className = `question-numbered-list question-numbered-list--editable${markerTypeToInsert === 'alpha' ? ' question-alpha-list' : ''}`;
    list.dir = testLanguage() === 'ar' ? 'rtl' : 'ltr';
    list.dataset.markerType = markerTypeToInsert;
    list.dataset.markerStyle = normalizeListMarkerStyle(defaults.markerStyle, markerTypeToInsert);
    list.dataset.markerLanguage = defaults.markerLanguage;
    item = document.createElement('li');
    const marker = document.createElement('bdi');
    marker.className = 'question-list-marker';
    marker.dir = 'ltr';
    marker.contentEditable = 'false';
    marker.textContent = questionListMarker(0, markerTypeToInsert, list.dataset.markerStyle, list.dataset.markerLanguage, testLanguage());
    item.append(marker);
    const selected = range.extractContents();
    if (selected.childNodes.length) item.append(selected);
    else item.append(document.createElement('br'));
    list.append(item);
    list.append(createListSettingsButton(list, editor));
    range.insertNode(list);
  }
  const selection = window.getSelection();
  const nextRange = document.createRange();
  const placeholder = item.lastChild?.nodeName === 'BR' ? item.lastChild : null;
  if (placeholder && item.childNodes.length <= 2) nextRange.setStartBefore(placeholder);
  else nextRange.selectNodeContents(item);
  nextRange.collapse(!placeholder || item.childNodes.length > 2 ? false : true);
  selection.removeAllRanges();
  selection.addRange(nextRange);
  richCaretRange = nextRange.cloneRange();
  activeRichEditor = editor;
  syncTestFromEditors();
}

function insertTabularList(editor, columns, itemCount, markerStyle = 'dash', markerLanguage = DEFAULT_LIST_MARKER_LANGUAGE) {
  const range = restoreRichSelection(editor);
  if (!range) return;
  range.deleteContents();
  const list = document.createElement('ol');
  list.className = 'question-numbered-list question-numbered-list--editable question-tabular-list question-tabular-list--editable';
  list.dataset.columns = String(columns);
  list.dataset.markerType = 'number';
  list.dataset.markerStyle = normalizeListMarkerStyle(markerStyle, 'number');
  list.dataset.markerLanguage = markerLanguage;
  list.dir = testLanguage() === 'ar' ? 'rtl' : 'ltr';
  list.style.setProperty('--list-columns', String(columns));
  let firstItem;
  for (let index = 0; index < itemCount; index += 1) {
    const item = document.createElement('li');
    const marker = document.createElement('bdi');
    marker.className = 'question-list-marker';
    marker.dir = 'ltr';
    marker.contentEditable = 'false';
    marker.textContent = questionListMarker(index, 'number', list.dataset.markerStyle, list.dataset.markerLanguage, testLanguage());
    item.append(marker, document.createElement('br'));
    list.append(item);
    if (!firstItem) firstItem = item;
  }
  list.append(createListSettingsButton(list, editor));
  range.insertNode(list);
  const firstMarker = firstItem?.querySelector('.question-list-marker');
  if (firstMarker) {
    const caret = document.createRange();
    caret.setStartAfter(firstMarker);
    caret.collapse(true);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(caret);
    richCaretRange = caret.cloneRange();
  }
  activeRichEditor = editor;
  editor.focus();
  syncTestFromEditors();
}

function updateTabularList(list, columns, additionalItems) {
  list.dataset.columns = String(columns);
  list.style.setProperty('--list-columns', String(columns));
  const items = [...list.children].filter((node) => node.tagName === 'LI');
  const editor = list.closest('.rich-question-editor');
  for (let index = 0; index < additionalItems; index += 1) {
    const item = document.createElement('li');
    const marker = document.createElement('bdi');
    marker.className = 'question-list-marker';
    marker.dir = 'ltr';
    marker.contentEditable = 'false';
    item.append(marker, document.createElement('br'));
    list.insertBefore(item, list.querySelector('.question-list-settings'));
  }
  renumberQuestionList(list);
  if (editor) syncTestFromEditors();
}

function renumberQuestionList(list) {
  const markerType = list.dataset.markerType === 'alpha' || list.classList.contains('question-alpha-list') ? 'alpha' : 'number';
  const markerStyle = normalizeListMarkerStyle(list.dataset.markerStyle, markerType);
  const markerLanguage = list.dataset.markerLanguage === 'ar' ? 'ar'
    : list.dataset.markerLanguage === 'en' ? 'en'
      : DEFAULT_LIST_MARKER_LANGUAGE;
  list.dataset.markerType = markerType;
  list.dataset.markerStyle = markerStyle;
  list.dataset.markerLanguage = markerLanguage;
  list.classList.toggle('question-alpha-list', markerType === 'alpha');
  [...list.children].filter((item) => item.tagName.toLowerCase() === 'li').forEach((item, index) => {
    let marker = item.querySelector(':scope > .question-list-marker');
    if (!marker) {
      marker = document.createElement('bdi');
      marker.className = 'question-list-marker';
      marker.dir = 'ltr';
      marker.contentEditable = 'false';
      item.prepend(marker);
    }
    marker.textContent = questionListMarker(index, markerType, markerStyle, markerLanguage, testLanguage());
  });
}

function createQuestionMenu(questionId, index, total) {
  const menu = document.createElement('details');
  menu.className = 'question-menu';
  const summary = document.createElement('summary');
  summary.append(icon('more', { size: 22 }));
  summary.title = translations[language].questionMenu;
  summary.setAttribute('aria-label', summary.title);
  const actions = document.createElement('div');
  actions.className = 'question-menu-actions';
  const makeAction = (action, iconName, label, disabled = false) => {
    const button = document.createElement('button');
    button.type = 'button';
    const text = document.createElement('span');
    text.textContent = label;
    button.append(icon(iconName, { size: 20 }), text);
    button.disabled = disabled;
    if (action === 'delete') button.classList.add('is-danger');
    button.addEventListener('click', () => {
      menu.open = false;
      handleQuestionAction(questionId, action);
    });
    return button;
  };
  actions.append(
    makeAction('up', 'up', translations[language].moveUp, index === 0),
    makeAction('down', 'down', translations[language].moveDown, index === total - 1),
    makeAction('duplicate', 'copy', translations[language].duplicate),
    makeAction('section', 'heading', currentTest()?.questions.find((item) => item.id === questionId)?.section ? translations[language].removeSection : translations[language].addSection),
    makeAction('delete', 'delete', translations[language].deleteQuestion),
  );
  menu.append(summary, actions);
  // Only one menu open at a time; a tap elsewhere closes it.
  menu.addEventListener('toggle', () => {
    if (!menu.open) return;
    for (const other of document.querySelectorAll('details.question-menu[open]')) if (other !== menu) other.open = false;
    const close = (event) => {
      if (menu.contains(event.target)) return;
      menu.open = false;
      document.removeEventListener('pointerdown', close, true);
    };
    document.addEventListener('pointerdown', close, true);
  });
  return menu;
}

function handleQuestionAction(questionId, action) {
  const test = currentTest();
  if (!test) return;
  syncTestFromEditors();
  const index = test.questions.findIndex((question) => question.id === questionId);
  if (index < 0) return;
  if (action === 'delete') {
    const [removed] = test.questions.splice(index, 1);
    const testId = test.id;
    showSnackbar(translations[language].questionDeleted, {
      actionLabel: translations[language].undo,
      onAction: () => {
        const owner = tests.find((item) => item.id === testId);
        if (!owner) return;
        owner.questions.splice(Math.min(index, owner.questions.length), 0, removed);
        owner.updatedAt = new Date().toISOString();
        persistTests();
        if (currentTestId === testId) renderQuestionCards();
      },
    });
  } else if (action === 'section') {
    const question = test.questions[index];
    question.section = question.section ? null : { title: '', marks: null };
    activeQuestionId = question.id;
    updateCurrentTestTimestamp();
    renderQuestionCards();
    if (question.section) questionList.querySelector(`[data-question-id="${CSS.escape(question.id)}"] .section-title-input`)?.focus();
    return;
  } else if (action === 'duplicate') {
    const copy = JSON.parse(JSON.stringify(test.questions[index]));
    copy.id = makeId();
    for (const subquestion of copy.subquestions || []) subquestion.id = makeId();
    test.questions.splice(index + 1, 0, copy);
    activeQuestionId = copy.id;
  } else {
    const nextIndex = action === 'up' ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= test.questions.length) return;
    [test.questions[index], test.questions[nextIndex]] = [test.questions[nextIndex], test.questions[index]];
  }
  updateCurrentTestTimestamp();
  renderQuestionCards();
}

function addQuestion() {
  const test = currentTest();
  if (!test) return;
  const question = { id: makeId(), text: '', subquestions: [] };
  test.questions.push(question);
  updateCurrentTestTimestamp();
  renderQuestionCards();
  const editor = questionList.querySelector(`[data-question-id="${CSS.escape(question.id)}"] .question-text-editor`);
  editor?.focus();
}

function addSubquestion(questionId) {
  syncTestFromEditors();
  const question = currentTest()?.questions.find((item) => item.id === questionId);
  if (!question) return;
  const subquestion = { id: makeId(), text: '' };
  question.subquestions.push(subquestion);
  updateCurrentTestTimestamp();
  renderQuestionCards();
  const editor = questionList.querySelector(`[data-subquestion-id="${CSS.escape(subquestion.id)}"] .subquestion-editor`);
  editor?.focus();
}

function removeSubquestion(questionId, subquestionId) {
  syncTestFromEditors();
  const question = currentTest()?.questions.find((item) => item.id === questionId);
  if (!question) return;
  question.subquestions = question.subquestions.filter((item) => item.id !== subquestionId);
  updateCurrentTestTimestamp();
  renderQuestionCards();
  questionList.querySelector(`[data-question-id="${CSS.escape(questionId)}"] .question-text-editor`)?.focus();
}

function syncTestFromEditors() {
  const test = currentTest();
  if (!test || !questionList.isConnected) return;
  const before = JSON.stringify(test.questions);
  for (const card of questionList.querySelectorAll('.question-card')) {
    const question = test.questions.find((item) => item.id === card.dataset.questionId);
    if (!question) continue;
    const mainEditor = card.querySelector('.question-text-editor');
    question.text = serializeRichEditor(mainEditor);
    mainEditor.classList.toggle('is-empty', !question.text.trim());
    const previousMarks = new Map(question.subquestions.map((item) => [item.id, item.marks]));
    question.subquestions = [...card.querySelectorAll('.subquestion-row')].map((row) => ({
      id: row.dataset.subquestionId,
      text: serializeRichEditor(row.querySelector('.subquestion-editor')),
      marks: normalizeMarks(previousMarks.get(row.dataset.subquestionId)),
    }));
    for (const row of card.querySelectorAll('.subquestion-row')) {
      const editor = row.querySelector('.subquestion-editor');
      editor.classList.toggle('is-empty', !serializeRichEditor(editor).trim());
    }
    card.querySelector('.question-card-body').classList.toggle('question-card-body--has-prompt', Boolean(question.text.trim()));
    card.querySelector('.question-card-body').classList.toggle('question-card-body--no-prompt', !question.text.trim() && question.subquestions.length > 0);
  }
  if (JSON.stringify(test.questions) !== before) updateCurrentTestTimestamp();
}

function logoImagesByPosition(logos) {
  const items = Array.isArray(logos)
    ? logos.map(normalizeLogo).filter((logo) => logo.dataUrl)
    : logos?.dataUrl ? [normalizeLogo(logos)] : [];
  const byPosition = { left: '', center: '', right: '' };
  for (const logo of items) {
    if (!(logo.position in byPosition)) continue;
    byPosition[logo.position] += `<img src="${escapeHtml(logo.dataUrl)}" alt="" style="width:${logo.size}mm;height:${logo.size}mm;object-fit:contain" />`;
  }
  return byPosition;
}

function insertEquationIntoQuestion(displayMode) {
  let editor = activeRichEditor;
  if (!editor || !editor.isConnected) {
    editor = questionList.querySelector('.question-text-editor');
    if (!editor) {
      addQuestion();
      editor = questionList.querySelector('.question-text-editor');
    }
  }
  if (!editor) return;
  editor.focus();
  let range = richCaretRange?.cloneRange();
  if (!range || !editor.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
  }
  range.deleteContents();
  const equation = createQuestionEquation('', displayMode, editor);
  const field = equation.querySelector('math-field');
  range.insertNode(equation);
  equation.after(document.createTextNode('\u200B'));
  richCaretRange = null;
  syncTestFromEditors();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!field.isConnected) return;
      field.insert(field.value, {
        insertionMode: 'replaceAll',
        selectionMode: 'placeholder',
        focus: true,
      });
    });
  });
}

const embeddedFontCache = new Map();
// Arabic letters (and the joiners between them) come from Simplified Arabic.
const ARABIC_UNICODE_RANGE = 'U+0600-06FF, U+0750-077F, U+0870-08FF, U+200C-200D, U+FB50-FDFF, U+FE70-FEFF';

function getEmbeddedFont(filename, mimeType) {
  if (!embeddedFontCache.has(filename)) {
    const pending = loadEmbeddedFont(filename, mimeType);
    pending.catch(() => embeddedFontCache.delete(filename));
    embeddedFontCache.set(filename, pending);
  }
  return embeddedFontCache.get(filename);
}

async function loadEmbeddedFont(filename, mimeType) {
  const fontUrl = Object.entries(localFontUrls).find(([path]) => path.endsWith(`/${filename}`))?.[1];
  if (!fontUrl) throw new Error(`Missing font file: ${filename}`);
  const response = await fetch(fontUrl);
  if (!response.ok) throw new Error(`Could not load font file: ${filename}`);
  const blob = new Blob([await response.arrayBuffer()], { type: mimeType });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error(`Could not read font file: ${filename}`));
    reader.readAsDataURL(blob);
  });
}

function paperQuestionSection(question, index, subquestionEntries, part, selectedLanguage, mathOutput, marksStyle) {
  const hasPrompt = Boolean(question.text?.trim());
  const questionPrefix = questionPrefixMarkup(index, selectedLanguage);
  const textDirection = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
  const subMarkup = subquestionEntries.map(({ subquestion, index }) =>
    `<div class="paper-subquestion paper-subquestion--${selectedLanguage === 'ar' ? 'rtl' : 'ltr'}" dir="${textDirection}" style="direction:ltr;flex-direction:${selectedLanguage === 'ar' ? 'row-reverse' : 'row'}"><strong dir="${textDirection}"><bdi dir="ltr">${subquestionMarker(index, selectedLanguage)}</bdi></strong><span dir="${textDirection}" style="direction:${textDirection};unicode-bidi:normal;text-align:${selectedLanguage === 'ar' ? 'right' : 'left'}">${renderMixedText(subquestion.text, selectedLanguage, true, mathOutput)}</span>${subquestion.marks ? `<span class="paper-question-marks" dir="${textDirection}">(${escapeHtml(marksText(subquestion.marks, selectedLanguage, marksStyle))})</span>` : ''}</div>`,
  ).join('');
  const questionText = hasPrompt
    ? `<span class="paper-question-text">${renderMixedText(question.text, selectedLanguage, true, mathOutput)}</span>`
    : '';
  const inlineSubquestions = !hasPrompt && subMarkup
    ? `<div class="paper-subquestion-list" dir="${textDirection}">${subMarkup}</div>`
    : '';
  // Floating figures sit in the question's top corner; the text, lists and
  // subquestions narrow beside them (they are flex blocks, which avoid floats).
  const floats = [];
  const takeFloats = (markup) => markup.replace(/<img class="paper-figure paper-figure--float"[^>]*>/g, (figure) => { floats.push(figure); return ''; });
  // Marks: in brackets at the far edge, on the question's first line.
  const marks = question.marks ? `<span class="paper-question-marks" dir="${textDirection}">(${escapeHtml(marksText(question.marks, selectedLanguage, marksStyle))})</span>` : '';
  const figureTop = /^<span class="paper-question-text">(?:\s|<br>)*<img class="paper-figure paper-figure--center"/.test(questionText);
  const main = takeFloats(`<div class="paper-question-main${figureTop ? ' paper-question-main--figure-top' : ''}"><strong class="paper-question-prefix">${questionPrefix}</strong>${questionText}${inlineSubquestions}</div>`);
  const trailingSubquestions = takeFloats(hasPrompt && subMarkup ? `<div class="paper-subquestion-list" dir="${textDirection}">${subMarkup}</div>` : '');
  const sectionClass = `paper-question${hasPrompt ? ' paper-question--has-prompt' : ' paper-question--no-prompt'}${part.continued ? ' paper-question--continued' : ''}${part.hasNext ? ' paper-question--has-next-part' : ''}`;
  if (!floats.length) return `<section class="${sectionClass}" dir="${textDirection}">${main.replace(/<\/div>$/, `${marks}</div>`)}${trailingSubquestions}</section>`;
  // Text block (only as wide as its lines) with the figures right beside it.
  const before = floats.filter((figure) => figure.includes('data-placement="before"')).join('');
  const after = floats.filter((figure) => !figure.includes('data-placement="before"')).join('');
  const column = (figures) => figures ? `<div class="paper-question-figures">${figures}</div>` : '';
  // A pushed figure: the text side takes the free width, so the figure sits at the far side, against the marks.
  const far = after.includes('data-push="1"') ? ' paper-question--figure-far' : '';
  return `<section class="${sectionClass} paper-question--with-figure${far}" dir="${textDirection}">${column(before)}<div class="paper-question-body">${main}${trailingSubquestions}</div>${column(after)}${marks}</section>`;
}

// A section heading ("قواعد اللغة العربية: (٥٠ درجة)") before a question.
function paperSectionHeading(question, selectedLanguage, marksStyle) {
  const title = question.section?.title?.trim();
  if (!title && !question.section?.marks) return '';
  const dir = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
  const marks = question.section.marks ? ` <span class="paper-section-marks">(${escapeHtml(marksText(question.section.marks, selectedLanguage, marksStyle))})</span>` : '';
  return `<div class="paper-section-heading" dir="${dir}">${title ? `<span class="paper-section-title">${escapeHtml(title)}${/[:：]$/.test(title) ? '' : ':'}</span>` : ''}${marks}</div>`;
}

function paperQuestionsMarkup(questions, selectedLanguage, mathOutput = 'html', marksStyle = 'full', splitSubquestions = false) {
  return questions.map((question, index) => paperSectionHeading(question, selectedLanguage, marksStyle) + (() => {
    const entries = (question.subquestions || []).map((subquestion, subIndex) => ({ subquestion, index: subIndex }));
    if (!splitSubquestions || !entries.length) return paperQuestionSection(question, index, entries, {}, selectedLanguage, mathOutput, marksStyle);
    // Each subquestion becomes its own question ("Q1: A-", "Q1: B-", ...). No text
    // before the subquestions in this mode; the question's marks go on its first part.
    return entries.map((entry, part) => paperQuestionSection(
      { ...question, text: '', marks: part === 0 ? question.marks : null },
      index, [entry], { continued: part > 0, hasNext: part < entries.length - 1 }, selectedLanguage, mathOutput, marksStyle,
    )).join('');
  })()).join('');
}

let katexPdfCss = null;
function getKatexPdfCss() {
  if (katexPdfCss) return katexPdfCss;
  // The PDF is rendered from a standalone HTML string, so KaTeX's stylesheet
  // and fonts must be embedded in it (data URIs), not referenced by URL.
  katexPdfCss = katexCssSource
    .replace(/,url\([^)]*\.woff\)\s*format\("woff"\)/g, '')
    .replace(/,url\([^)]*\.ttf\)\s*format\("truetype"\)/g, '')
    .replace(/url\((["']?)(?:[^)"']*\/)?(KaTeX_[^\)"']+\.woff2)\1\)/g, (match, quote, file) => {
      // Vite may add an eight-character hash to the filename in the imported
      // stylesheet. Match that URL back to the original KaTeX font asset.
      const originalFile = file.replace(/-[A-Za-z0-9_-]{8}(?=\.woff2$)/, '');
      const dataUri = Object.entries(katexFontUrls).find(([path]) => path.endsWith(`/${originalFile}`))?.[1];
      return dataUri ? `url(${dataUri})` : match;
    });
  return katexPdfCss;
}

async function makePaperHtml(title, questions, selectedLanguage, header = {}, footerPieces = [], repeatCount = 1, lineSpacing = 1, questionSeparator = 'none', marksStyle = 'full', paperNote = '', answerOptions = {}, fontSize = DEFAULT_FONT_SIZE) {
  await loadMath().catch((error) => console.warn('Math engine failed, using KaTeX', error));
  // The paper font (Termes for Latin, Simplified Arabic for Arabic), carried inside the page.
  const PAPER_FONT_FILES = [
    ['texgyretermes-regular.otf', 400, 'normal'], ['texgyretermes-bold.otf', 700, 'normal'],
    ['texgyretermes-italic.otf', 400, 'italic'], ['texgyretermes-bolditalic.otf', 700, 'italic'],
    // One Arabic file: Chrome makes its bold and italic.
    ['simplified-arabic.ttf', 400, 'normal', true],
    // Quran quotes (the Madinah Mushaf font).
    ['kfgqpc-hafs.otf', 400, 'normal', 'quran'],
  ];
  const fontData = await Promise.all(PAPER_FONT_FILES.map(([file]) => getEmbeddedFont(file, file.endsWith('.otf') ? 'font/otf' : 'font/ttf')));
  const paperFonts = PAPER_FONT_FILES.map(([file, weight, style, arabic], index) =>
    (arabic === 'quran'
      ? `@font-face { font-family: "Quran Hafs"; src: url(${fontData[index]}) format("opentype"); font-weight: 400; font-style: normal; }`
      : `@font-face { font-family: "${arabic ? 'Paper Arabic' : 'Paper Serif'}"; src: url(${fontData[index]}) format("${file.endsWith('.otf') ? 'opentype' : 'truetype'}"); font-weight: ${weight}; font-style: ${style};${arabic ? ` unicode-range: ${ARABIC_UNICODE_RANGE};` : ''} }`)).join('\n');

  const headerValues = {
    left: String(header.left || '').trim(),
    center: String(header.center || '').trim(),
    right: String(header.right || '').trim(),
  };
  // Each column: its logos sit right on top of its own text, and the columns line up at the bottom.
  const headerLogos = logoImagesByPosition(header.logos);
  const textDirection = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
  const hasHeader = ['left', 'center', 'right'].some((slot) => headerValues[slot] || headerLogos[slot]);
  const headerColumn = (slot) => `<div class="paper-header-${slot}">${headerLogos[slot] ? `<div class="paper-header-logos">${headerLogos[slot]}</div>` : ''}${headerValues[slot] ? `<div class="paper-header-text" dir="${textDirection}">${escapeHtml(headerValues[slot]).replace(/\n/g, '<br>')}</div>` : ''}</div>`;
  const headerMarkup = hasHeader
    ? `<header class="paper-header" dir="ltr">${headerColumn('left')}${headerColumn('center')}${headerColumn('right')}</header>`
    : '';
  // Note under the header, between two rules (e.g. "Note: Answer 5 questions only").
  const noteText = String(paperNote || '').trim();
  const noteMarkup = noteText ? `<div class="paper-note" dir="${textDirection}">${escapeHtml(noteText).replace(/\n/g, '<br>')}</div>` : '';
  const filledFooterPieces = footerPieces.map((piece) => String(piece || '').trim()).filter(Boolean);
  const footerMarkup = filledFooterPieces.length
    ? `<footer class="paper-footer" dir="ltr" style="--footer-count:${filledFooterPieces.length}">${filledFooterPieces.map((piece) => `<div dir="${selectedLanguage === 'ar' ? 'rtl' : 'ltr'}">${escapeHtml(piece).replace(/\n/g, '<br>')}</div>`).join('')}</footer>`
    : '';
  const safeRepeatCount = Math.max(1, Math.min(12, Number.parseInt(repeatCount, 10) || 1));
  // One tatweel between joined Arabic letters (see arabic-text.js).
  const copyMarkupRaw = addKashida(`<div class="paper-copy" dir="ltr" style="font-size:${normalizeFontSize(fontSize)}pt;line-height:${lineHeightFor(lineSpacing, selectedLanguage)};--extra-space:${(normalizeLineSpacing(lineSpacing) - 1).toFixed(2)}em"><main class="paper-content" data-separator="${normalizeQuestionSeparator(questionSeparator)}" dir="${selectedLanguage === 'ar' ? 'rtl' : 'ltr'}">${headerMarkup}${noteMarkup}${paperQuestionsMarkup(questions, selectedLanguage, 'html', marksStyle, Boolean(answerOptions.splitSubquestions))}</main>${footerMarkup}</div>`);
  // Arabic-Indic digits on the paper when the test asks for them.
  const copyMarkup = activeNumbering().eastern ? easternDigitsInMarkup(copyMarkupRaw) : copyMarkupRaw;
  const paperBodyMarkup = safeRepeatCount > 1
    ? `<div class="paper-stack" data-repeat-count="${safeRepeatCount}">${Array.from({ length: safeRepeatCount }, () => `<div class="paper-copy-slot">${copyMarkup}</div>`).join('')}</div><script>(function(){const stack=document.querySelector('.paper-stack');if(!stack)return;const slots=[...stack.querySelectorAll('.paper-copy-slot')];// Copies have a fixed width in mm (see CSS), so their height does not depend// on how wide the PDF generator's WebView happens to be when this runs.const fit=()=>{  const copies=slots.map((slot)=>slot.querySelector('.paper-copy'));  if(!copies[0])return;  for(const copy of copies){copy.style.transform='none';}  for(const slot of slots){slot.style.height='auto';}  const available=stack.getBoundingClientRect().height;  const natural=copies[0].getBoundingClientRect().height;  if(!available||!natural)return;  const scale=Math.min(1,available/(natural*slots.length));  slots.forEach((slot,index)=>{    const copy=copies[index];    slot.style.height=(copy.getBoundingClientRect().height*scale)+'px';    copy.style.transform='scale('+scale+')';  });};fit();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>requestAnimationFrame(fit));window.addEventListener('load',fit);window.addEventListener('resize',fit);window.addEventListener('beforeprint',fit);if(window.matchMedia){const print=window.matchMedia('print');if(print.addEventListener)print.addEventListener('change',fit);}})();</script>`
    : copyMarkup;
  return `<!doctype html>
<html lang="${selectedLanguage}" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(pdfFilenameFromTitle(title))}</title>
  <style>
    @page { size: A4; margin: 10mm 10mm 5mm; }
    * { box-sizing: border-box; }
    ${paperFonts}
    ${mathReady() ? `${mathEngine.mathCss()}
    .paper-math mjx-container[jax="SVG"] { display: inline-block; margin: 0; padding: 0; }
    .paper-math--display mjx-container[jax="SVG"][display] { display: inline-block; margin: 0; padding: 0; text-align: center; }
    .paper-math { direction: ltr; unicode-bidi: isolate; text-indent: 0; white-space: nowrap; break-inside: avoid; }
    .paper-math--display { display: inline-block; max-width: 100%; }
    /* Extra room beside inline math, on top of the space there. */
    .math-gap { display: inline-block; width: .25em; }
    .paper-math--error { font-family: monospace; font-size: .85em; color: #8a2b20; }` : getKatexPdfCss()}
    body { display: flex; min-height: 282mm; flex-direction: column; margin: 0; padding-inline: 3mm; color: #20231f; font-family: "Paper Serif", "Paper Arabic", serif; font-size: 14pt; line-height: 1.7; direction: ltr; }
    .paper-copy { display: flex; min-height: 282mm; flex-direction: column; }
    /* A4 is 210mm wide; minus 2 x 10mm page margin and 2 x 3mm body padding = 184mm. */
    .paper-stack { display: flex; width: 184mm; height: 282mm; flex-direction: column; overflow: hidden; }
    .paper-copy-slot { position: relative; width: 184mm; flex: 0 0 auto; }
    .paper-stack .paper-copy { width: 184mm; min-height: 0; transform-origin: top center; }
    .paper-stack .paper-content { flex: 0 0 auto; }
    .paper-stack .paper-footer { margin-top: 3mm; }
    .paper-content { min-width: 0; flex: 1 0 auto; }
    .katex { direction: ltr; unicode-bidi: isolate; font-size: 1em !important; text-indent: 0; }
    /* Keep letters and numbers in the paper font while KaTeX continues to
       provide Computer Modern for operators, relations, radicals, and SVGs. */
    .katex .mathnormal, .katex .mathit { font-family: "Paper Serif", "Paper Arabic", serif !important; font-style: italic; }
    body .katex .mathrm, body .katex span.pdf-number { font-family: "Paper Serif", "Paper Arabic", serif !important; font-style: normal; }
    body .katex .sqrt .mord[style*="padding-left"] { font-family: "Paper Serif", "Paper Arabic", serif !important; }
    .katex-display { margin: 0; }
    .paper-header { display: grid; width: 100%; min-width: 0; max-width: 100%; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: end; margin: 0 0 8mm; font-size: 14pt; }
    .paper-header > div { display: flex; min-width: 0; flex-direction: column; justify-content: flex-end; overflow-wrap: anywhere; }
    .paper-header-logos { display: flex; gap: 2mm; margin: 0 0 2mm; line-height: 0; }
    .paper-header-logos img { display: block; max-width: 100%; object-fit: contain; }
    .paper-header-left .paper-header-logos { justify-content: flex-start; }
    .paper-header-center .paper-header-logos { justify-content: center; }
    .paper-header-right .paper-header-logos { justify-content: flex-end; }
    .paper-header-left { text-align: left; }
    .paper-header-center { text-align: center; }
    .paper-header-right { text-align: right; }
    .paper-note { margin: 0 0 5mm; padding: 2mm 0; border-top: 2px solid #222; border-bottom: 2px solid #222; font-weight: 700; text-align: center; break-inside: avoid; }
    .paper-header + .paper-note { margin-top: -3mm; }
    h1 { margin: 0 0 8mm; font-size: 21pt; text-align: center; }
    /* --extra-space = (line spacing - 1) em: 0 at spacing 1, so the base layout is unchanged. */
    .paper-question { display: flow-root; margin: 0 0 calc(2mm + var(--extra-space, 0em)); break-inside: avoid; }
    .paper-figure { display: block; height: auto; object-fit: contain; }
    .paper-content[data-separator="solid"] .paper-question + .paper-question,
    .paper-content[data-separator="dashed"] .paper-question + .paper-question { padding-top: calc(2mm + var(--extra-space, 0em)); border-top: 1px solid #8a8f8b; }
    .paper-content[data-separator="dashed"] .paper-question + .paper-question { border-top-style: dashed; }
    ${POEM_CSS}
    /* Quran quotes: the Mushaf font, a little larger than the text, never bold or stretched. */
    .paper-quran { font-weight: 400; font-style: normal; text-decoration: none; white-space: normal; }
    /* Tall enough for the Mushaf's stacked marks, so wrapped lines never touch. */
    .paper-quran .quran-text { font-family: "Quran Hafs", "Paper Arabic", serif; font-size: 1.22em; line-height: 1.95; font-weight: 400; }
    .paper-quran .quran-keep { white-space: nowrap; }
    .paper-quran .quran-bracket { font-family: "Paper Arabic", serif; font-weight: 400; padding-inline: .08em; }
    /* Section headings: bold, the title underlined, marks beside it. */
    .paper-section-heading { margin: calc(.5em + var(--extra-space, 0em) / 2) 0 calc(.25em + var(--extra-space, 0em) / 2); font-weight: 700; text-align: start; break-after: avoid; }
    .paper-section-title { text-decoration: underline; }
    /* Underlines go below the whole word (under ع ي ق ة …), as one unbroken line. */
    body { text-underline-position: under; text-underline-offset: .06em; text-decoration-skip-ink: none; }
    .paper-section-marks { font-weight: 700; }
    .paper-content > .paper-section-heading:first-child, .paper-header + .paper-section-heading { margin-top: 0; }
    .paper-content[data-separator="solid"] .paper-question + .paper-section-heading,
    .paper-content[data-separator="dashed"] .paper-question + .paper-section-heading { padding-top: calc(2mm + var(--extra-space, 0em)); border-top: 1px solid #8a8f8b; }
    .paper-content[data-separator="dashed"] .paper-question + .paper-section-heading { border-top-style: dashed; }
    /* Subquestions printed as separate questions: no rule or big gap between parts of one question. */
    .paper-question--has-next-part { margin-bottom: calc(var(--extra-space, 0em) / 2); }
    .paper-content[data-separator] .paper-question + .paper-question--continued { padding-top: 0; border-top: 0; }
    .paper-question-marks { flex: none; margin-inline-start: auto; padding-inline-start: 4mm; white-space: nowrap; font-weight: 700; }
    .paper-question--with-figure > .paper-question-marks { align-self: flex-start; }
    .paper-subquestion > .paper-question-marks { flex: none; min-width: auto; margin: 0; padding: 0 0 0 4mm; }
    .paper-subquestion--rtl > .paper-question-marks { padding: 0 4mm 0 0; }
    .paper-question--with-figure { display: flex; align-items: flex-start; gap: 3mm; }
    .paper-question-body { min-width: 0; flex: 0 1 auto; }
    .paper-question--figure-far > .paper-question-body { flex: 1 1 auto; }
    /* Answer lines in the empty space beside a figure, ending level with its bottom. */
    .paper-answer-beside { display: flex; flex-direction: column; }
    .paper-answer-beside > .paper-answer-line { flex: none; height: 9mm; }
    .paper-question-figures { display: flex; flex: none; flex-direction: column; gap: 2mm; max-width: 70%; }
    .paper-figure--center { margin: 2mm auto; }
    /* Beside a floating figure the question blocks shrink instead of going under it. */
    .paper-question--with-figure .paper-question-main { width: auto; }
    .paper-question-main { display: flex; width: 100%; max-width: 100%; min-width: 0; align-items: baseline; gap: .35em; }
    .paper-question--no-prompt .paper-question-main { gap: .35em; }
    .paper-question-prefix { flex: none; font-weight: 700; }
    /* A picture in the question itself: "Q1:" sits at the picture's top, not its bottom.
       (Pictures in list items stay centred on their number.) */
    .paper-question-main--figure-top { align-items: flex-start; }
    .paper-question-text > .paper-figure--center:first-child { margin-top: 0; }
    .paper-question-text { min-width: 0; max-width: 100%; flex: 1; text-align: start; unicode-bidi: plaintext; overflow-wrap: anywhere; word-break: normal; }
    .question-numbered-list { max-width: 100%; margin: calc(.3em + var(--extra-space, 0em) / 2) 0; padding-inline-start: 0; list-style: none; }
    .question-numbered-list > li { display: flex; max-width: 100%; min-width: 0; flex-wrap: wrap; align-items: baseline; gap: 0; direction: inherit; }
    .question-list-marker { display: flex; width: max-content; min-width: 0; flex: none; justify-content: flex-start; margin-right: .4em; margin-inline-end: .4em; direction: ltr; unicode-bidi: isolate; text-align: left; white-space: nowrap; }
    .question-numbered-list[dir="rtl"] > li > .question-list-marker { margin-right: 0; margin-inline-end: 0; margin-left: .4em; }
    .question-list-item-content { min-width: 0; flex: 1; }
    /* A list item with a picture: the number (and any text) lines up with the picture's middle. */
    .question-numbered-list > li:has(.paper-figure--in-list) { align-items: center; }
    .question-list-item-content:has(> .paper-figure--in-list) { display: flex; flex-wrap: wrap; align-items: center; column-gap: .4em; }
    .paper-figure--in-list { display: block; flex: none; margin: 1mm 0; }
    /* Room between items so tall math (limits, fractions) does not touch the next item. */
    .question-numbered-list:not(.question-tabular-list) > li + li { margin-top: calc(.35em + var(--extra-space, 0em) / 2); }
    .question-tabular-list { row-gap: calc(.5em + var(--extra-space, 0em) / 2) !important; }
    .question-tabular-list { display: grid; grid-template-columns: repeat(var(--list-columns, 2), minmax(0, 1fr)); column-gap: 1rem; row-gap: .25em; }
    .question-tabular-list > li { min-width: 0; }
    .question-numbered-list > li > :first-child { min-width: 0; }
    .question-numbered-list > li > .katex-display-row { flex: 1 0 100%; min-width: 0; }
    .katex-display-row { position: relative; display: flex; width: 100%; min-height: 1em; align-items: center; justify-content: center; direction: ltr; }
    /* Room above and below display math (as LaTeX leaves), so it never touches
       the letters that hang below the line before it. */
    .katex-display-row { margin-block: calc(.35em + var(--extra-space, 0em) / 2) calc(.25em + var(--extra-space, 0em) / 2); }
    .paper-question-text .katex { display: inline-block; max-width: 100%; white-space: normal; overflow-wrap: anywhere; direction: ltr; unicode-bidi: isolate; break-inside: avoid; font-size: 1em !important; }
    .paper-question-text .katex .base { white-space: normal; }
    .katex-display-formula { display: block; max-width: 100%; overflow: visible; text-align: center; }
    .katex-equation-tag { position: absolute; inset-inline-end: 0; white-space: nowrap; }
    .paper-question--no-prompt .paper-question-text:empty { display: none; }
    .question-table { margin: calc(.3em + var(--extra-space, 0em) / 2) 0; border-collapse: collapse; max-width: 100%; }
    .question-table td { height: 1.8em; min-width: 2em; padding: calc(.15em + var(--extra-space, 0em) / 4) .6em; text-align: center; vertical-align: middle; border: 0; }
    .question-table[data-borders="1"] td { border: 1px solid #333; }
    .question-table[data-header="1"] tr:first-child td { font-weight: 700; }
    .question-table td .katex-display-row { width: auto; }
    .paper-subquestion-list { display: flex; flex-direction: column; gap: calc(var(--extra-space, 0em) / 2); }
    .paper-question--has-prompt .paper-subquestion-list { margin-top: calc(var(--extra-space, 0em) / 2); }
    .paper-question--no-prompt .paper-subquestion-list { min-width: 0; flex: 1; }
    .paper-question--has-prompt .paper-subquestion-list { margin-inline-start: 2.2em; }
    .paper-subquestion { display: flex; width: 100%; max-width: 100%; min-width: 0; align-items: baseline; gap: .5em; direction: ltr; }
    .paper-subquestion--ltr { flex-direction: row; }
    .paper-subquestion--rtl { flex-direction: row-reverse; }
    .paper-subquestion > span { min-width: 0; flex: 1; }
    .paper-subquestion .katex-display-row { display: flex; width: 100%; }
    .paper-subquestion > strong { display: flex; width: 1.8em; flex: none; justify-content: flex-start; text-align: start; white-space: nowrap; }
    .paper-subquestion bdi { display: inline-block; direction: ltr; unicode-bidi: isolate; white-space: nowrap; }
    .answer-line { height: 12mm; margin-top: 3mm; border-bottom: 1px solid #b8b8b8; }
    .paper-footer { display: grid; width: 100%; min-width: 0; max-width: 100%; grid-template-columns: repeat(var(--footer-count, 1), minmax(0, 1fr)); gap: 4mm; margin-top: auto; padding-top: 3mm; border-top: 1px solid #ddd; color: #555; font-size: 14pt; text-align: center; break-inside: avoid; }
    .paper-footer > div { min-width: 0; overflow-wrap: anywhere; }
    /* Tests longer than one page: fixed A4 pages with a page bar at the bottom. */
    body.paper-paginated { display: block; min-height: 0; }
    .paper-page { width: 184mm; height: 282mm; overflow: hidden; break-after: page; }
    .paper-page:last-child { break-after: auto; }
    .paper-page > .paper-copy { height: 100%; min-height: 0; }
    .paper-page .paper-content { flex: 1 1 0; min-height: 0; overflow: hidden; }
    .paper-page-bar { position: relative; display: flex; flex: none; align-items: center; justify-content: center; min-height: 1.4em; margin-top: 2mm; color: #444; font-size: 12pt; line-height: 1.4; }
    .paper-page-turn { position: absolute; inset-inline-end: 0; font-weight: 700; }
    /* Answer space: up to two questions a page, each followed by ruled lines. */
    .paper-content--answers { display: flex; flex-direction: column; }
    .paper-content--answers > :not(.paper-answer-slot) { flex: none; }
    .paper-answer-slot { display: flex; flex: 1 1 0; flex-direction: column; }
    .paper-answer-slot > .paper-question { flex: none; margin-bottom: 0; }
    .paper-answer-area { display: flex; flex: 1 1 auto; flex-direction: column; min-height: 27mm; margin: 1mm 0 4mm; }
    .paper-answer-line { flex: 1 1 0; min-height: 0; border-bottom: 0.5px solid #bcbcbc; }
    .paper-content[data-separator="solid"] .paper-answer-slot + .paper-answer-slot,
    .paper-content[data-separator="dashed"] .paper-answer-slot + .paper-answer-slot { padding-top: calc(2mm + var(--extra-space, 0em)); border-top: 1px solid #8a8f8b; }
    .paper-content[data-separator="dashed"] .paper-answer-slot + .paper-answer-slot { border-top-style: dashed; }
    .paper-content[data-separator] .paper-answer-slot + .paper-answer-slot--continued { padding-top: 0; border-top: 0; }
  </style>
</head>
<body>${paperBodyMarkup}</body>
</html>`;
}

function pdfFilenameFromTitle(title) {
  const cleaned = String(title || '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/_+/g, '_')
    .replace(/^[._]+|[._]+$/g, '');
  return cleaned || 'test-paper';
}

function pdfRepeatCount() {
  const requested = pdfCompactModeInput.checked ? Number.parseInt(pdfRepeatCountInput.value, 10) || 1 : 1;
  const repeatCount = Math.max(1, Math.min(12, requested));
  pdfRepeatCountInput.value = String(repeatCount);
  return repeatCount;
}

function pdfFilenameForTest(test) {
  const title = test.title?.trim() || '';
  const sameTitle = tests.some((other) => other.id !== test.id && pdfFilenameFromTitle(other.title) === pdfFilenameFromTitle(title));
  return sameTitle ? `${pdfFilenameFromTitle(title)}_${test.id.slice(0, 6)}` : pdfFilenameFromTitle(title);
}

async function paperHtmlForTest(test) {
  const answerOptions = { answerSpace: Boolean(test.answerSpace), splitSubquestions: Boolean(test.answerSubquestions) };
  // Answer space needs whole pages, so it never uses repeated copies.
  const repeatCount = answerOptions.answerSpace ? 1 : pdfRepeatCount();
  // The paper is written with this test's numbering choices.
  numberingOverride = numberingFor(test);
  try {
    const html = await makePaperHtml(test.title?.trim() || '', test.questions, testLanguage(test), test.header, test.footerPieces, repeatCount, test.lineSpacing, test.questionSeparator, normalizeMarksStyle(test.marksStyle), test.paperNote, answerOptions, normalizeFontSize(test.fontSize));
    // Repeated copies are scaled to fit one page, so only a single copy is split into pages.
    // (Page numbers also follow the test's digits, so this stays inside the try.)
    return repeatCount > 1 ? html : await paginatePaperHtml(html, testLanguage(test), answerOptions);
  } finally {
    numberingOverride = null;
  }
}

// Lay the paper out in a hidden A4-wide frame and split it into real pages there.
// The finished pages go to the PDF generator, so nothing depends on fonts
// loading in time inside the generator's own WebView.
async function paginatePaperHtml(html, selectedLanguage, answerOptions = {}) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  // 190mm = A4 width minus the 10mm page margins; the body's 3mm padding leaves 184mm, as in print.
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:190mm;height:1200px;border:0;visibility:hidden;pointer-events:none';
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  frame.srcdoc = html;
  document.body.append(frame);
  try {
    await loaded;
    const doc = frame.contentDocument;
    void doc.body.offsetHeight;
    await doc.fonts?.ready;
    await new Promise((resolve) => frame.contentWindow.requestAnimationFrame(() => resolve()));
    // Poems are stretched with kashida here, where the real paper fonts are measured.
    const hasPoems = Boolean(doc.querySelector('.paper-poem'));
    if (hasPoems) justifyPoems(doc);
    if (!paginatePaperDocument(doc, selectedLanguage, answerOptions) && !hasPoems) return html;
    return `<!doctype html>\n${doc.documentElement.outerHTML}`;
  } catch (error) {
    console.warn('Could not split the paper into pages', error);
    return html;
  } finally {
    frame.remove();
  }
}

const PAPER_SPLITTABLE = [
  '.paper-question:not(.paper-question--with-figure)',
  '.paper-question-main',
  '.paper-question-text',
  '.paper-subquestion-list',
  '.paper-subquestion',
  '.paper-subquestion > span',
  'ol.question-numbered-list:not(.question-tabular-list)',
  'table.question-table',
  '.question-table > tbody',
].join(', ');

// Returns a copy of `el` holding the children that do not fit above `limit`
// (they are moved out of `el`), or null when `el` cannot be split there.
function splitPaperNode(el, limit, doc) {
  const view = doc.defaultView;
  const nodes = [...el.childNodes];
  const rectOf = (node) => {
    if (node.nodeType === Node.ELEMENT_NODE) return node.getBoundingClientRect();
    if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
      const range = doc.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect();
    }
    return null;
  };
  const isMarks = (node) => node.nodeType === Node.ELEMENT_NODE && node.matches('.paper-question-marks');
  const isLabel = (node) => node.nodeType === Node.ELEMENT_NODE && node.matches('.paper-question-prefix, .paper-subquestion > strong');
  const isBlock = (node) => node.nodeType === Node.ELEMENT_NODE && node.nodeName !== 'BR' && !view.getComputedStyle(node).display.startsWith('inline');
  const index = nodes.findIndex((node) => {
    if (isMarks(node)) return false;
    const rect = rectOf(node);
    return rect && rect.height > 0 && rect.bottom > limit + 0.5;
  });
  if (index < 0) return null;
  const continuation = () => {
    const copy = el.cloneNode(false);
    // Keep the continued text lined up under the first line, after an invisible "Q1:" / "A-".
    const label = [...el.children].find(isLabel);
    if (label) {
      const ghost = label.cloneNode(true);
      ghost.style.visibility = 'hidden';
      copy.append(ghost);
    }
    return copy;
  };
  const moveFrom = (start, target) => {
    for (const node of nodes.slice(start)) if (!isMarks(node)) target.append(node);
  };
  const node = nodes[index];
  if (node.nodeType === Node.ELEMENT_NODE && node.matches(PAPER_SPLITTABLE)) {
    const rest = splitPaperNode(node, limit, doc);
    if (rest) {
      const copy = continuation();
      copy.append(rest);
      moveFrom(index + 1, copy);
      return copy;
    }
  }
  // Never cut a line in half: go back to the start of the line this node is on.
  let start = index;
  if (!isBlock(node)) {
    while (start > 0 && !isBlock(nodes[start - 1]) && nodes[start - 1].nodeName !== 'BR') start -= 1;
  }
  const hasBefore = nodes.slice(0, start).some((item) => !isMarks(item) && !isLabel(item) && rectOf(item)?.height > 0);
  if (!hasBefore) return null;
  const copy = continuation();
  moveFrom(start, copy);
  return copy;
}

function paginatePaperDocument(doc, selectedLanguage, { answerSpace = false } = {}) {
  const copy = doc.querySelector('body > .paper-copy');
  if (!copy) return false;
  const pxPerMm = 96 / 25.4;
  // Fits on one page: keep the single page exactly as it was.
  if (!answerSpace && copy.getBoundingClientRect().height <= 282 * pxPerMm + 1) return false;
  const content = copy.querySelector('.paper-content');
  const footer = copy.querySelector('.paper-footer');
  const blocks = [...content.children];
  const strings = translations[selectedLanguage === 'ar' ? 'ar' : 'en'];
  const direction = selectedLanguage === 'ar' ? 'rtl' : 'ltr';
  doc.body.classList.add('paper-paginated');
  copy.remove();
  footer?.remove();
  const pages = [];
  const newPage = () => {
    const page = doc.createElement('div');
    page.className = 'paper-page';
    const pageCopy = copy.cloneNode(false);
    const pageContent = content.cloneNode(false);
    if (answerSpace) pageContent.classList.add('paper-content--answers');
    const bar = doc.createElement('div');
    bar.className = 'paper-page-bar';
    bar.dir = direction;
    // Sized like the final text so the space it needs is reserved while filling the page.
    bar.innerHTML = `<span class="paper-page-number">${escapeHtml(strings.pageOf.replace('{current}', '00').replace('{total}', '00'))}</span><span class="paper-page-turn">${escapeHtml(strings.turnPage)} <bdi>${direction === 'rtl' ? '←' : '→'}</bdi></span>`;
    pageCopy.append(pageContent, bar);
    page.append(pageCopy);
    doc.body.append(page);
    const entry = { page, copy: pageCopy, content: pageContent, bar };
    pages.push(entry);
    return entry;
  };
  const fits = (entry) => entry.content.scrollHeight <= entry.content.clientHeight + 1;
  const limitOf = (entry) => entry.content.getBoundingClientRect().bottom;
  let current = newPage();

  if (answerSpace) {
    // At most two questions on a page, each followed by ruled lines for the answer.
    const makeSlot = (unit) => {
      const slot = doc.createElement('div');
      slot.className = `paper-answer-slot${unit.classList.contains('paper-question--continued') ? ' paper-answer-slot--continued' : ''}`;
      const area = doc.createElement('div');
      area.className = 'paper-answer-area';
      slot.append(unit, area);
      return slot;
    };
    let slotsOnPage = 0;
    let heading = null;
    for (const block of blocks) {
      // A section heading goes into the next question's slot (same page).
      if (block.classList.contains('paper-section-heading')) { heading = block; continue; }
      if (heading) { block.prepend(heading); heading = null; }
      if (!block.matches('section.paper-question')) {
        current.content.append(block); // header and note
        continue;
      }
      if (slotsOnPage >= 2) {
        current = newPage();
        slotsOnPage = 0;
      }
      let slot = makeSlot(block);
      current.content.append(slot);
      if (fits(current)) {
        slotsOnPage += 1;
        continue;
      }
      if (slotsOnPage > 0) {
        current = newPage();
        current.content.append(slot);
        slotsOnPage = 0;
      }
      // Taller than a whole page: continue it on the next page; the answer
      // lines follow its last part.
      let unit = block;
      while (!fits(current)) {
        const area = slot.querySelector(':scope > .paper-answer-area');
        area.remove();
        const rest = splitPaperNode(unit, limitOf(current), doc);
        if (!rest) {
          slot.append(area);
          break;
        }
        current = newPage();
        slot = makeSlot(rest);
        current.content.append(slot);
        unit = rest;
      }
      slotsOnPage = 1;
    }
  } else {
    for (let block of blocks) {
      current.content.append(block);
      if (fits(current)) continue;
      // A section heading moves to the next page together with its question.
      const heading = block.previousElementSibling?.classList.contains('paper-section-heading') ? block.previousElementSibling : null;
      if (current.content.children.length > (heading ? 2 : 1)) {
        // Questions are kept whole when they fit on a page of their own. A question
        // taller than a whole page starts right here and continues on the next page.
        const tallerThanPage = block.getBoundingClientRect().height > current.content.clientHeight;
        const rest = tallerThanPage ? splitPaperNode(block, limitOf(current), doc) : null;
        current = newPage();
        if (rest) block = rest;
        else if (heading) current.content.append(heading);
        current.content.append(block);
      }
      while (!fits(current)) {
        const rest = splitPaperNode(block, limitOf(current), doc);
        if (!rest) break;
        current = newPage();
        current.content.append(rest);
        block = rest;
      }
    }
  }
  if (footer) {
    // The teachers' names go at the bottom of the last page.
    current.copy.insertBefore(footer, current.bar);
    if (!fits(current) && current.content.children.length > 1) {
      const last = current.content.lastElementChild;
      footer.remove();
      current = newPage();
      current.content.append(last);
      current.copy.insertBefore(footer, current.bar);
    }
  }
  pages.forEach((entry, index) => {
    if (pages.length === 1) {
      entry.bar.remove(); // A single page needs no page number.
      return;
    }
    entry.bar.querySelector('.paper-page-number').textContent = strings.pageOf
      .replace('{current}', localDigits(index + 1))
      .replace('{total}', localDigits(pages.length));
    if (index === pages.length - 1) entry.bar.querySelector('.paper-page-turn').remove();
  });
  if (answerSpace) {
    // Beside a figure: lines under the question text, down to the figure's bottom,
    // so the answer can start next to the figure and carry on below it.
    for (const section of doc.querySelectorAll('.paper-answer-slot > .paper-question--with-figure')) {
      const body = section.querySelector(':scope > .paper-question-body');
      const figuresBottom = Math.max(...[...section.querySelectorAll(':scope > .paper-question-figures')].map((column) => column.getBoundingClientRect().bottom));
      if (!body || !Number.isFinite(figuresBottom)) continue;
      const free = figuresBottom - body.getBoundingClientRect().bottom;
      const count = Math.floor(free / (9 * pxPerMm));
      if (count < 1) continue;
      const beside = doc.createElement('div');
      beside.className = 'paper-answer-beside';
      beside.style.marginTop = `${free - count * 9 * pxPerMm}px`;
      for (let line = 0; line < count; line += 1) {
        const rule = doc.createElement('div');
        rule.className = 'paper-answer-line';
        beside.append(rule);
      }
      body.append(beside);
    }
    // Fill each answer area with evenly spaced lines, about 9mm apart.
    for (const area of doc.querySelectorAll('.paper-answer-area')) {
      const count = Math.max(1, Math.floor(area.getBoundingClientRect().height / (9 * pxPerMm)));
      for (let line = 0; line < count; line += 1) {
        const rule = doc.createElement('div');
        rule.className = 'paper-answer-line';
        area.append(rule);
      }
    }
  }
  return true;
}

async function generatePdfBase64(test, paperHtml) {
  const result = await PdfGenerator.fromData({ data: paperHtml, documentSize: 'A4', orientation: 'portrait', type: 'base64', fileName: `${pdfFilenameForTest(test)}.pdf` });
  if (result.type !== 'base64' || !result.base64) throw new Error('The PDF generator returned no file data.');
  return result.base64;
}

function pdfErrorMessage(error) {
  const message = typeof error === 'string' ? error : error?.message || 'Unknown PDF error';
  return translations[language].failed.replace('{message}', message).slice(0, 180);
}

async function previewPdf() {
  const test = currentTest();
  if (!test) return;
  syncTestFromEditors();
  const isAndroidApp = Capacitor.isNativePlatform();
  // Browsers cannot make the PDF file itself, so show the paper page instead.
  const browserWindow = isAndroidApp ? null : window.open('', '_blank');
  if (!isAndroidApp && !browserWindow) {
    exportStatus.textContent = translations[language].popup;
    showSnackbar(exportStatus.textContent, { error: true, duration: 6000 });
    return;
  }
  setButtonBusy(previewPdfButton, true);
  exportButton.disabled = true;
  exportStatus.textContent = translations[language].previewing;
  try {
    const paperHtml = await paperHtmlForTest(test);
    if (!isAndroidApp) {
      browserWindow.document.open();
      browserWindow.document.write(paperHtml);
      browserWindow.document.close();
      exportStatus.textContent = '';
      return;
    }
    const base64 = await generatePdfBase64(test, paperHtml);
    const strings = translations[language];
    await openPdfViewer({
      base64,
      title: test.title?.trim() || strings.untitledTest,
      direction: language === 'ar' ? 'rtl' : 'ltr',
      strings: { close: strings.viewerClose, zoomIn: strings.viewerZoomIn, zoomOut: strings.viewerZoomOut, fitWidth: strings.viewerFit, page: strings.viewerPage },
    });
    exportStatus.textContent = '';
  } catch (error) {
    console.error('PDF preview failed', error);
    exportStatus.textContent = pdfErrorMessage(error);
    showSnackbar(exportStatus.textContent, { error: true, duration: 8000 });
  } finally {
    setButtonBusy(previewPdfButton, false);
    exportButton.disabled = false;
  }
}

async function exportPdf() {
  const test = currentTest();
  if (!test) return;
  const isAndroidApp = Capacitor.isNativePlatform();
  const printWindow = isAndroidApp ? null : window.open('', '_blank');
  if (!isAndroidApp && !printWindow) {
    exportStatus.textContent = translations[language].popup;
    showSnackbar(exportStatus.textContent, { error: true, duration: 6000 });
    return;
  }
  setButtonBusy(exportButton, true);
  exportStatus.textContent = translations[language][isAndroidApp ? 'creating' : 'preparing'];
  try {
    const filename = pdfFilenameForTest(test);
    const paperHtml = await paperHtmlForTest(test);
    if (!isAndroidApp) {
      printWindow.document.open();
      printWindow.document.write(paperHtml);
      printWindow.document.close();
      await printWindow.document.fonts.ready;
      printWindow.focus();
      printWindow.print();
      exportStatus.textContent = translations[language].choosePdf;
      showSnackbar(exportStatus.textContent, { duration: 6000 });
      return;
    }
    const base64 = await generatePdfBase64(test, paperHtml);
    const savedFile = await PdfSaver.save({ base64, fileName: `${filename}.pdf` });
    exportStatus.textContent = translations[language].saved.replace('{path}', savedFile.location);
    showSnackbar(exportStatus.textContent, { duration: 6000 });
  } catch (error) {
    console.error('PDF export failed', error);
    exportStatus.textContent = pdfErrorMessage(error);
    showSnackbar(exportStatus.textContent, { error: true, duration: 8000 });
  } finally {
    setButtonBusy(exportButton, false);
  }
}

document.querySelector('#make-test').addEventListener('click', createTest);
// Updates from GitHub releases: a quiet daily check, and this button.
const updateButton = document.querySelector('#check-updates');
updateButton.addEventListener('click', () => checkForUpdates());
initUpdater({
  getLanguage: () => language,
  showSnackbar: (message, options) => showSnackbar(message, options),
  onUpdateFound: () => updateButton.classList.add('has-update'),
});
document.querySelector('#make-figure').addEventListener('click', createNewFigure);
for (const button of document.querySelectorAll('[data-home-tab]')) button.addEventListener('click', () => showHomeTab(button.dataset.homeTab));
testsSearchInput.addEventListener('input', renderTestList);
hydrateIcons();
// The top bar gets a hairline once the page scrolls under it.
window.addEventListener('scroll', () => {
  const scrolled = window.scrollY > 4;
  for (const bar of document.querySelectorAll('.app-bar')) bar.classList.toggle('is-scrolled', scrolled);
}, { passive: true });
document.querySelector('#back-to-tests').addEventListener('click', closeTest);
document.querySelector('#add-question').addEventListener('click', addQuestion);
document.querySelector('#export-pdf').addEventListener('click', exportPdf);
previewPdfButton.addEventListener('click', previewPdf);
// Answer space and repeated copies cannot be used together.
function syncPrintControls(test = currentTest()) {
  const answerSpace = Boolean(test?.answerSpace);
  answerSpaceInput.checked = answerSpace;
  answerSubquestionsInput.checked = Boolean(test?.answerSubquestions);
  if (answerSpace) pdfCompactModeInput.checked = false;
  pdfCompactModeInput.disabled = answerSpace;
  pdfRepeatCountInput.disabled = answerSpace || !pdfCompactModeInput.checked;
}

pdfCompactModeInput.addEventListener('change', () => {
  pdfRepeatCountInput.disabled = !pdfCompactModeInput.checked;
});
answerSpaceInput.addEventListener('change', () => {
  const test = currentTest();
  if (!test) return;
  test.answerSpace = answerSpaceInput.checked;
  updateCurrentTestTimestamp();
  syncPrintControls(test);
});
answerSubquestionsInput.addEventListener('change', () => {
  const test = currentTest();
  if (!test) return;
  syncTestFromEditors();
  test.answerSubquestions = answerSubquestionsInput.checked;
  updateCurrentTestTimestamp();
  renderQuestionCards();
});
titleInput.addEventListener('input', () => {
  const test = currentTest();
  if (!test) return;
  // The name is required: while the field is empty the last name is kept.
  titleInput.classList.toggle('is-invalid', !titleInput.value.trim());
  if (!titleInput.value.trim()) return;
  test.title = titleInput.value;
  updateCurrentTestTimestamp();
  updateEditorTitle();
});
// Enter (the keyboard's Done) finishes editing the title.
titleInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { event.preventDefault(); titleInput.blur(); }
});
titleInput.addEventListener('blur', () => {
  const test = currentTest();
  if (!test) return;
  titleInput.classList.remove('is-invalid');
  const name = titleInput.value.trim();
  if (!name) {
    // Left empty: the name comes back.
    titleInput.value = test.title || '';
    showSnackbar(translations[language].testNameRequired);
    return;
  }
  titleInput.value = name;
  if (test.title !== name) { test.title = name; updateCurrentTestTimestamp(); }
});
testLanguageInput.addEventListener('change', () => {
  const test = currentTest();
  if (!test) return;
  syncTestFromEditors();
  test.language = testLanguageInput.value === 'en' ? 'en' : 'ar';
  const direction = testLanguage(test) === 'ar' ? 'rtl' : 'ltr';
  paperNoteInput.dir = direction;
  paperNoteInput.placeholder = translations[testLanguage(test)].paperNotePlaceholder;
  for (const input of paperHeaderFields.querySelectorAll('[data-header-slot]')) {
    input.dir = direction;
    input.closest('.field').dir = direction;
    input.closest('.field').style.direction = direction;
  }
  updateCurrentTestTimestamp();
  syncArabicOnlyFields();
  renderQuestionCards();
});
paperNoteInput.addEventListener('input', () => {
  const test = currentTest();
  if (!test) return;
  test.paperNote = paperNoteInput.value;
  updateCurrentTestTimestamp();
});
// Arabic letters and Arabic-Indic digits only apply to Arabic tests.
function syncArabicOnlyFields(test = currentTest()) {
  for (const field of document.querySelectorAll('.arabic-only-field')) field.hidden = testLanguage(test) !== 'ar';
}
for (const [input, key, normalize] of [
  [questionLabelInput, 'questionLabel', (v) => (v === 'slash' ? 'slash' : 'colon')],
  [subLettersInput, 'subLetters', (v) => (v === 'arabic' ? 'arabic' : 'latin')],
  [numeralsInput, 'numerals', (v) => (v === 'eastern' ? 'eastern' : 'western')],
]) {
  input.addEventListener('change', () => {
    const test = currentTest();
    if (!test) return;
    syncTestFromEditors();
    test[key] = normalize(input.value);
    updateCurrentTestTimestamp();
    renderQuestionCards();
  });
}
marksStyleInput.addEventListener('change', () => {
  const test = currentTest();
  if (!test) return;
  test.marksStyle = normalizeMarksStyle(marksStyleInput.value);
  updateCurrentTestTimestamp();
  renderQuestionCards();
});
questionSeparatorInput.addEventListener('change', () => {
  const test = currentTest();
  if (!test) return;
  test.questionSeparator = normalizeQuestionSeparator(questionSeparatorInput.value);
  updateCurrentTestTimestamp();
});
fontSizeInput.addEventListener('change', () => {
  const test = currentTest();
  if (!test) return;
  syncTestFromEditors();
  test.fontSize = normalizeFontSize(fontSizeInput.value);
  fontSizeInput.value = String(test.fontSize);
  updateCurrentTestTimestamp();
  // Figures drawn in the app get their labels redrawn at the new size.
  refreshFiguresInTest(test);
});
lineSpacingInput.addEventListener('change', () => {
  const test = currentTest();
  if (!test) return;
  test.lineSpacing = normalizeLineSpacing(lineSpacingInput.value);
  lineSpacingInput.value = String(test.lineSpacing);
  updateCurrentTestTimestamp();
  renderQuestionCards();
});
paperHeaderFields.addEventListener('input', (event) => {
  const test = currentTest();
  const slot = event.target.dataset.headerSlot;
  if (!test || !slot) return;
  test.header[slot] = event.target.value;
  updateCurrentTestTimestamp();
});
addPaperLogoButton.addEventListener('click', () => {
  const test = currentTest();
  if (!test) return;
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
  picker.addEventListener('change', () => {
    const file = picker.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result !== 'string' || currentTest() !== test) return;
      test.header.logos.push(normalizeLogo({ dataUrl: reader.result }));
      updateCurrentTestTimestamp();
      renderPaperLogoControls(test);
    });
    reader.readAsDataURL(file);
  });
  picker.click();
});
footerPiecesList.addEventListener('input', (event) => {
  const test = currentTest();
  const index = Number.parseInt(event.target.dataset.footerIndex, 10);
  if (!test || !Number.isInteger(index)) return;
  test.footerPieces[index] = event.target.value;
  updateCurrentTestTimestamp();
});
addFooterPieceButton.addEventListener('click', () => {
  const test = currentTest();
  if (!test) return;
  test.footerPieces.push('');
  renderFooterPieceInputs(test);
  updateCurrentTestTimestamp();
  footerPiecesList.querySelector('textarea:last-of-type')?.focus();
});
questionList.addEventListener('input', (event) => {
  if (event.target.matches?.('.rich-question-editor')) syncTestFromEditors();
});
questionList.addEventListener('keyup', (event) => {
  const editor = event.target.closest?.('.rich-question-editor');
  if (editor) saveRichCaret(editor);
});
questionList.addEventListener('mouseup', (event) => {
  const editor = event.target.closest?.('.rich-question-editor');
  if (editor) saveRichCaret(editor);
});
document.addEventListener('selectionchange', () => {
  if (activeRichEditor?.isConnected) saveRichCaret(activeRichEditor);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushPendingSave();
});
window.addEventListener('pagehide', flushPendingSave);
languageButton.addEventListener('click', () => applyLanguage(language === 'en' ? 'ar' : 'en'));

renderTestList();
applyLanguage(language);
