import { inlineCreatorLogoForStandalone, preloadCreatorLogoDataUri } from './branding';

export type PrintDocumentMode = 'report' | 'certificate';

export interface PrintableViewOptions {
  restrictedNotice?: boolean;
  customNotice?: string;
}

export interface PrintTriggerResult {
  nativeDialogOpened: boolean;
  fallbackOpened: boolean;
}

const DOC_META: Record<
  PrintDocumentMode,
  { title: string; fileName: string; badgeLabel: string; printTip: string }
> = {
  report: {
    title: 'Science Quest: The Blackout — Student Investigator Progress Report',
    fileName: 'Science_Quest_Progress_Report.html',
    badgeLabel: 'Student Investigator Progress Report',
    printTip: 'Choose your printer or select "Save as PDF" as the destination.',
  },
  certificate: {
    title: 'Science Quest: The Blackout — Certificate of Achievement',
    fileName: 'Science_Quest_Certificate_of_Achievement.html',
    badgeLabel: 'Certificate of Achievement',
    printTip: 'Landscape orientation is recommended for single-page framing. Choose "Save as PDF" to keep a digital copy.',
  },
};

let activeOverlayEl: HTMLElement | null = null;
let keydownBound = false;

function isInEmbeddedFrame(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function ensurePrintRoot(): HTMLElement {
  let printRoot = document.getElementById('print-sheet-root');
  if (!printRoot) {
    printRoot = document.createElement('div');
    printRoot.id = 'print-sheet-root';
    document.body.appendChild(printRoot);
  }
  return printRoot;
}

export function preparePrintSheet(html: string, mode: PrintDocumentMode): HTMLElement {
  void preloadCreatorLogoDataUri();
  const printRoot = ensurePrintRoot();
  printRoot.className = mode === 'certificate' ? 'print-mode-certificate' : 'print-mode-report';
  printRoot.innerHTML = html;
  document.body.dataset.printMode = mode;
  return printRoot;
}

export function clearPrintSheet(): void {
  if (activeOverlayEl) return;
  delete document.body.dataset.printMode;
  const printRoot = document.getElementById('print-sheet-root');
  if (printRoot) {
    printRoot.innerHTML = '';
    printRoot.className = '';
  }
}

export function isPrintableViewOpen(): boolean {
  return activeOverlayEl !== null;
}

export function closePrintableView(): void {
  if (!activeOverlayEl) return;
  activeOverlayEl.remove();
  activeOverlayEl = null;
  document.body.classList.remove('printable-view-active');
}

function buildStandaloneStyles(): string {
  return `
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #e2e8f0;
      color: #111827;
      font-family: Georgia, 'Times New Roman', serif;
    }
    .pv-standalone-bar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 20px;
      background: #0b223d;
      color: #eef7ff;
      border-bottom: 2px solid #38e0f5;
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
    }
    .pv-standalone-title {
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: #9ceeff;
    }
    .pv-standalone-tip {
      font-size: 12.5px;
      color: #cbd5e1;
      margin-top: 2px;
    }
    .pv-standalone-btn {
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 14px;
      font-weight: 700;
      padding: 9px 18px;
      border-radius: 6px;
      border: 1.5px solid #ffb742;
      background: linear-gradient(180deg, #e08d1f, #a85c0b);
      color: #fffaf0;
      cursor: pointer;
    }
    .pv-standalone-btn:hover {
      background: linear-gradient(180deg, #f09e2e, #be6b12);
    }
    .pv-standalone-stage {
      display: flex;
      justify-content: center;
      padding: 24px 16px 36px;
    }

    /* Progress Report Styles */
    .rep-sheet {
      width: 100%;
      max-width: 820px;
      background: #ffffff;
      color: #111827;
      border-radius: 8px;
      padding: 26px 30px;
      box-shadow: 0 8px 28px rgba(15, 23, 42, 0.18);
      font-family: Georgia, 'Times New Roman', serif;
    }
    .rep-header {
      text-align: center;
      border-bottom: 2px solid #1b4d89;
      padding-bottom: 12px;
      margin-bottom: 14px;
    }
    .rep-kicker {
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.14em;
      color: #1b4d89;
      text-transform: uppercase;
    }
    .rep-title {
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 24px;
      font-weight: 700;
      margin: 4px 0 2px;
      color: #0b223d;
      letter-spacing: 0.04em;
    }
    .rep-subtitle { font-size: 16px; font-weight: 700; color: #1f2937; }
    .rep-curriculum { font-size: 13px; color: #374151; margin-top: 2px; }
    .rep-id-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      font-size: 13.5px;
      padding: 8px 12px;
      background: #f3f6fa;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      margin-bottom: 16px;
    }
    .rep-write-line {
      display: inline-block;
      min-width: 170px;
      border-bottom: 1.5px solid #334155;
      vertical-align: baseline;
    }
    .rep-section { margin-bottom: 16px; }
    .rep-h2 {
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 15px;
      font-weight: 700;
      color: #1b4d89;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 4px;
      margin: 0 0 10px;
    }
    .rep-stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 10px;
    }
    .rep-stat-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 10px;
      text-align: center;
      background: #f8fafc;
    }
    .rep-stat-num {
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 20px;
      font-weight: 700;
      color: #0b223d;
    }
    .rep-stat-lbl { font-size: 12px; color: #475569; }
    .rep-mastery-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      font-size: 13px;
      color: #1f2937;
      margin-bottom: 8px;
    }
    .rep-badges-list { font-size: 13px; line-height: 1.6; color: #1f2937; }
    .rep-badge-tag {
      display: inline-block;
      border: 1px solid #b48323;
      background: #fef9ec;
      color: #6b4b08;
      border-radius: 4px;
      padding: 1px 7px;
      font-size: 12px;
      font-weight: 700;
      margin: 2px 3px 2px 0;
    }
    .rep-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .rep-table th, .rep-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
    }
    .rep-table th {
      background: #f1f5f9;
      color: #0f172a;
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 12px;
      text-transform: uppercase;
    }
    .rep-pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 11px;
      font-weight: 700;
      border: 1px solid #94a3b8;
    }
    .rep-pill-mastered { background: #ecfdf5; color: #065f46; border-color: #10b981; }
    .rep-pill-practiced { background: #eff6ff; color: #1e40af; border-color: #3b82f6; }
    .rep-pill-introduced { background: #fffbeb; color: #92400e; border-color: #f59e0b; }
    .rep-pill-none { background: #f8fafc; color: #475569; border-color: #cbd5e1; }
    .rep-summary-list { margin: 0; padding-left: 18px; font-size: 13.5px; line-height: 1.52; color: #1f2937; }
    .rep-summary-list li { margin-bottom: 6px; }
    .rep-muted { color: #475569; font-style: italic; font-size: 13.5px; }
    .rep-sheet-footer {
      border-top: 1px solid #cbd5e1;
      padding-top: 8px;
      margin-top: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      text-align: left;
      font-size: 11.5px;
      color: #475569;
    }
    .rep-avoid-break { break-inside: avoid; page-break-inside: avoid; }

    /* Certificate Styles */
    .cert-sheet {
      width: 100%;
      max-width: 880px;
      background: #ffffff;
      color: #0f172a;
      border-radius: 8px;
      padding: 16px;
      box-shadow: 0 10px 32px rgba(15, 23, 42, 0.22);
    }
    .cert-outer-border { border: 4px solid #1b4d89; padding: 6px; background: #ffffff; }
    .cert-inner-border {
      border: 2px solid #c9952b;
      padding: 22px 34px;
      text-align: center;
      position: relative;
      background: linear-gradient(180deg, #ffffff 0%, #f9fbff 100%);
    }
    .cert-corner {
      position: absolute;
      width: 18px;
      height: 18px;
      border-color: #1b4d89;
      border-style: solid;
    }
    .cert-tl { top: 8px; left: 8px; border-width: 3px 0 0 3px; }
    .cert-tr { top: 8px; right: 8px; border-width: 3px 3px 0 0; }
    .cert-bl { bottom: 8px; left: 8px; border-width: 0 0 3px 3px; }
    .cert-br { bottom: 8px; right: 8px; border-width: 0 3px 3px 0; }
    .cert-emblem-svg { width: 86px; height: 86px; display: block; margin: 0 auto 6px; }
    .cert-org {
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.22em;
      color: #1b4d89;
      text-transform: uppercase;
    }
    .cert-heading {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 32px;
      font-weight: 700;
      color: #0b223d;
      margin: 4px 0 12px;
    }
    .cert-presented { font-size: 14px; font-style: italic; color: #475569; }
    .cert-recipient {
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: 0.1em;
      color: #9e6d14;
      margin: 4px 0 6px;
    }
    .cert-name-line-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      margin-bottom: 12px;
    }
    .cert-name-line { width: 280px; border-bottom: 1.5px solid #64748b; height: 18px; }
    .cert-name-caption { font-size: 11px; color: #64748b; margin-top: 3px; }
    .cert-body-line { font-size: 14px; color: #334155; margin-top: 6px; }
    .cert-game-title {
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 21px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #1b4d89;
      margin: 2px 0 8px;
    }
    .cert-sol-title { font-size: 16px; font-weight: 700; color: #0f172a; margin: 3px 0 4px; }
    .cert-sol-detail {
      font-size: 12px;
      color: #475569;
      max-width: 640px;
      margin: 0 auto 18px;
      line-height: 1.45;
    }
    .cert-footer-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 36px;
      margin-top: 10px;
      padding: 0 24px;
    }
    .cert-sig-block { text-align: center; }
    .cert-sig-value {
      font-family: 'Chakra Petch', 'Segoe UI', Arial, sans-serif;
      font-size: 14px;
      font-weight: 700;
      color: #1b4d89;
      margin-bottom: 4px;
    }
    .cert-sig-rule { border-top: 1.5px solid #475569; margin-bottom: 4px; }
    .cert-sig-label { font-size: 11.5px; color: #475569; }
    .cert-creator-mark {
      margin-top: 8px;
      display: flex;
      justify-content: flex-end;
      align-items: center;
      padding-right: 4px;
      pointer-events: none;
      user-select: none;
    }
    .cert-creator-mark img {
      height: 30px;
      width: auto;
      display: block;
      object-fit: contain;
      background: transparent;
      pointer-events: none;
      user-select: none;
    }
    .rep-creator-mark {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      pointer-events: none;
      user-select: none;
    }
    .rep-creator-mark img {
      height: 26px;
      width: auto;
      display: block;
      object-fit: contain;
      background: transparent;
      pointer-events: none;
      user-select: none;
    }

    @media print {
      @page { margin: 0.45in; }
      @page cert-landscape { size: landscape; margin: 0.35in; }
      html, body {
        background: #ffffff !important;
        color: #111827 !important;
      }
      .pv-standalone-bar { display: none !important; }
      .pv-standalone-stage { padding: 0 !important; display: block !important; }
      .rep-sheet, .cert-sheet {
        max-width: none !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }
      .print-mode-certificate { page: cert-landscape; }
      .cert-sheet { break-inside: avoid; page-break-inside: avoid; }
      .cert-inner-border { padding: 16px 24px !important; background: #ffffff !important; }
      .cert-creator-mark { margin-top: 6px !important; }
      .rep-section, .rep-table tr, .rep-stat-card { break-inside: avoid; page-break-inside: avoid; }
      .rep-table thead { display: table-header-group; }
      .rep-stat-card, .rep-id-row, .rep-table th, .rep-pill, .rep-badge-tag,
      .cert-outer-border, .cert-inner-border, .cert-corner,
      .cert-creator-mark, .rep-creator-mark, .pm-logo-img {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  `;
}

export function buildStandaloneDocumentHtml(html: string, mode: PrintDocumentMode): string {
  const meta = DOC_META[mode];
  const modeClass = mode === 'certificate' ? 'print-mode-certificate' : 'print-mode-report';
  const embeddedHtml = inlineCreatorLogoForStandalone(html);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${meta.title}</title>
  <style>${buildStandaloneStyles()}</style>
</head>
<body class="${modeClass}">
  <div class="pv-standalone-bar">
    <div>
      <div class="pv-standalone-title">${meta.badgeLabel} — Printable View</div>
      <div class="pv-standalone-tip">${meta.printTip}</div>
    </div>
    <button class="pv-standalone-btn" type="button" onclick="window.print()">🖨 Print / Save as PDF</button>
  </div>
  <main class="pv-standalone-stage ${modeClass}">
    ${embeddedHtml}
  </main>
</body>
</html>`;
}

function tryNativePrint(html: string, mode: PrintDocumentMode): boolean {
  const printRoot = preparePrintSheet(html, mode);
  // Force synchronous layout so Chrome captures the prepared print DOM immediately.
  void printRoot.offsetHeight;

  const prevTitle = document.title;
  document.title = DOC_META[mode].title;

  let beforePrintFired = false;
  let afterPrintFired = false;
  let threwError = false;

  const onBeforePrint = () => {
    beforePrintFired = true;
  };
  const onAfterPrint = () => {
    afterPrintFired = true;
    document.title = prevTitle;
  };

  window.addEventListener('beforeprint', onBeforePrint, { once: true });
  window.addEventListener('afterprint', onAfterPrint, { once: true });

  const startMs = performance.now();
  try {
    if (typeof window.print !== 'function') {
      threwError = true;
    } else {
      window.print();
    }
  } catch {
    threwError = true;
  }
  const elapsedMs = performance.now() - startMs;

  window.removeEventListener('beforeprint', onBeforePrint);

  // In a sandboxed iframe without allow-modals, Chrome silently ignores window.print():
  // it does not throw, does not fire beforeprint, and returns in <50ms.
  const dialogOpened = !threwError && (beforePrintFired || elapsedMs >= 80);

  if (!afterPrintFired) {
    if (!dialogOpened) {
      window.removeEventListener('afterprint', onAfterPrint);
    }
    document.title = prevTitle;
  }

  return dialogOpened;
}

export function openPrintableInNewTab(html: string, mode: PrintDocumentMode): boolean {
  try {
    const standaloneHtml = buildStandaloneDocumentHtml(html, mode);
    const blob = new Blob([standaloneHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (win) {
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return true;
    }
    URL.revokeObjectURL(url);
    return false;
  } catch {
    return false;
  }
}

export function downloadPrintableHtml(html: string, mode: PrintDocumentMode): boolean {
  try {
    const standaloneHtml = buildStandaloneDocumentHtml(html, mode);
    const blob = new Blob([standaloneHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = DOC_META[mode].fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch {
    return false;
  }
}

export function openPrintableView(
  html: string,
  mode: PrintDocumentMode,
  options: PrintableViewOptions = {}
): void {
  preparePrintSheet(html, mode);
  closePrintableView();

  const meta = DOC_META[mode];
  const overlay = document.createElement('div');
  overlay.id = 'printable-view-overlay';
  overlay.className = 'pv-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `${meta.badgeLabel} Printable View`);

  const defaultNotice = options.customNotice
    ? options.customNotice
    : options.restrictedNotice
      ? 'The embedded preview environment restricts the browser\'s native print dialog. Your printable document is ready below — click "Open in New Tab" or "Download Printable File (.html)" to open it in Chrome and Print / Save as PDF, or print directly in the standalone exported game.'
      : meta.printTip;

  overlay.innerHTML = `
    <div class="pv-toolbar no-print">
      <div class="pv-toolbar-left">
        <button class="sq-btn sq-btn-sm" id="pv-back" type="button">← Back to Game</button>
        <div class="pv-toolbar-meta">
          <div class="pv-toolbar-title">${meta.badgeLabel}</div>
          <div class="pv-toolbar-sub">Clean Printable Document • Saved Progress Preserved</div>
        </div>
      </div>
      <div class="pv-toolbar-actions">
        <button class="sq-btn sq-btn-primary sq-btn-sm" id="pv-print-now" type="button">🖨 Print / Save as PDF</button>
        <button class="sq-btn sq-btn-sm" id="pv-new-tab" type="button">↗ Open in New Tab</button>
        <button class="sq-btn sq-btn-sm" id="pv-download" type="button">⬇ Download Printable File</button>
      </div>
    </div>
    <div class="pv-notice no-print ${options.restrictedNotice ? 'pv-notice-warn' : ''}" id="pv-notice" role="status" aria-live="polite">
      ${defaultNotice}
    </div>
    <div class="pv-stage">
      <div class="pv-sheet-host ${mode === 'certificate' ? 'print-mode-certificate' : 'print-mode-report'}">
        ${html}
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  document.body.classList.add('printable-view-active');
  activeOverlayEl = overlay;

  const noticeEl = overlay.querySelector<HTMLElement>('#pv-notice')!;
  const setNotice = (msg: string, isWarn = false) => {
    noticeEl.textContent = msg;
    noticeEl.classList.toggle('pv-notice-warn', isWarn);
  };

  overlay.querySelector('#pv-back')?.addEventListener('click', () => {
    closePrintableView();
  });

  overlay.querySelector('#pv-print-now')?.addEventListener('click', () => {
    const opened = tryNativePrint(html, mode);
    if (opened) {
      setNotice('Browser print dialog opened. Select a printer or choose "Save as PDF".', false);
    } else if (isInEmbeddedFrame()) {
      setNotice(
        'Native printing is still blocked by this embedded preview iframe. Use "Open in New Tab" or "Download Printable File" to open this document in Chrome and Print / Save as PDF.',
        true
      );
    } else {
      setNotice(
        'Your browser did not open the print dialog automatically. Try pressing Ctrl+P (or Cmd+P on Mac), or click "Download Printable File".',
        true
      );
    }
  });

  overlay.querySelector('#pv-new-tab')?.addEventListener('click', () => {
    const opened = openPrintableInNewTab(html, mode);
    if (opened) {
      setNotice('Opened the printable document in a new browser tab. Click "Print / Save as PDF" there.', false);
    } else {
      setNotice(
        'Opening a new tab is restricted by this embedded preview or popup blocker. Click "Download Printable File" to save the document and open it in Chrome, or print in the standalone game.',
        true
      );
    }
  });

  overlay.querySelector('#pv-download')?.addEventListener('click', () => {
    const ok = downloadPrintableHtml(html, mode);
    if (ok) {
      setNotice(
        `Downloaded "${meta.fileName}". Open that file in Chrome and click "Print / Save as PDF" to print or save as a PDF.`,
        false
      );
    } else {
      setNotice(
        'File downloads are restricted in this embedded preview. To print or save as PDF, open the standalone exported version of Science Quest in Chrome.',
        true
      );
    }
  });

  if (!keydownBound) {
    keydownBound = true;
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && activeOverlayEl) {
          e.stopImmediatePropagation();
          e.preventDefault();
          closePrintableView();
        }
      },
      true
    );
  }
}

export function triggerPrintSheet(html: string, mode: PrintDocumentMode): PrintTriggerResult {
  // Always invoke browser-native window.print() synchronously inside the user's click gesture.
  const nativeDialogOpened = tryNativePrint(html, mode);
  if (nativeDialogOpened) {
    return { nativeDialogOpened: true, fallbackOpened: false };
  }

  // If the embedded preview sandbox suppressed window.print(), never fail silently:
  // immediately present the dedicated printable document view with clear guidance & actions.
  openPrintableView(html, mode, {
    restrictedNotice: true,
  });
  return { nativeDialogOpened: false, fallbackOpened: true };
}
