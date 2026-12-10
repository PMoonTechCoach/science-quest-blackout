import { AudioManager } from '../audio';
import { SaveData } from '../types';
import { CREATOR_LOGO_ALT, CREATOR_LOGO_DARK_URI } from './branding';
import { openPrintableView, preparePrintSheet, triggerPrintSheet } from './printManager';

export interface CertificateOptions {
  audio: AudioManager;
  save: SaveData;
  onOpenReport?: () => void;
  onClose: () => void;
}

function buildEmblemSvg(): string {
  return `
    <svg viewBox="0 0 120 120" class="cert-emblem-svg" role="img" aria-label="Nexus Research Institute Scientific Achievement Emblem">
      <defs>
        <linearGradient id="certGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#c9952b"/>
          <stop offset="50%" stop-color="#e5b94c"/>
          <stop offset="100%" stop-color="#9e6d14"/>
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="54" fill="#f5f9ff" stroke="url(#certGold)" stroke-width="4"/>
      <circle cx="60" cy="60" r="46" fill="none" stroke="#1b4d89" stroke-width="2" stroke-dasharray="4 3"/>
      <!-- Orbital / Magnetic Field Loops -->
      <ellipse cx="60" cy="60" rx="34" ry="14" fill="none" stroke="#1b4d89" stroke-width="2" transform="rotate(-30 60 60)"/>
      <ellipse cx="60" cy="60" rx="34" ry="14" fill="none" stroke="#1b4d89" stroke-width="2" transform="rotate(30 60 60)"/>
      <ellipse cx="60" cy="60" rx="34" ry="14" fill="none" stroke="#c9952b" stroke-width="2" transform="rotate(90 60 60)"/>
      <!-- Central Lightning / Energy Core -->
      <circle cx="60" cy="60" r="14" fill="#1b4d89"/>
      <polygon points="62,49 53,61 59,61 57,71 67,58 61,58" fill="#f5c95c"/>
      <text x="60" y="101" fill="#1b4d89" font-size="8.5" font-weight="700" text-anchor="middle" letter-spacing="1.2">SOL PS.9</text>
    </svg>
  `;
}

export function buildCertificateHtml(save: SaveData): string {
  const dateStr =
    save.nexusCompletedDate ||
    new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

  return `
    <article class="cert-sheet">
      <div class="cert-outer-border">
        <div class="cert-inner-border">
          <div class="cert-corner cert-tl"></div>
          <div class="cert-corner cert-tr"></div>
          <div class="cert-corner cert-bl"></div>
          <div class="cert-corner cert-br"></div>

          <div class="cert-top-row">
            ${buildEmblemSvg()}
          </div>

          <div class="cert-org">NEXUS RESEARCH INSTITUTE</div>
          <h1 class="cert-heading">Certificate of Achievement</h1>

          <div class="cert-presented">Presented to:</div>
          <div class="cert-recipient">STUDENT INVESTIGATOR</div>
          <div class="cert-name-line-wrap">
            <span class="cert-name-line"></span>
            <span class="cert-name-caption">(Optional Student Name)</span>
          </div>

          <div class="cert-body-line">For successfully completing:</div>
          <div class="cert-game-title">SCIENCE QUEST: THE BLACKOUT</div>

          <div class="cert-body-line">And demonstrating knowledge and application of:</div>
          <div class="cert-sol-title">Virginia Physical Science SOL PS.9 — Electricity and Magnetism</div>
          <div class="cert-sol-detail">
            PS.9a Static Electricity • PS.9b Conductive Properties • PS.9c Electric Circuits •
            PS.9d Magnetic Fields • PS.9e Electromagnetism • PS.9f Energy Machines
          </div>

          <div class="cert-footer-grid">
            <div class="cert-sig-block">
              <div class="cert-sig-value">${dateStr}</div>
              <div class="cert-sig-rule"></div>
              <div class="cert-sig-label">Date of Completion</div>
            </div>
            <div class="cert-sig-block">
              <div class="cert-sig-value">NOVA • AI Research Guide</div>
              <div class="cert-sig-rule"></div>
              <div class="cert-sig-label">Nexus Research Institute Advisory Team</div>
            </div>
          </div>

          <div class="cert-creator-mark">
            <img class="pm-logo-img" src="${CREATOR_LOGO_DARK_URI}" alt="${CREATOR_LOGO_ALT}" draggable="false" />
          </div>
        </div>
      </div>
    </article>
  `;
}

export function mountCompletionCertificate(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: CertificateOptions
): void {
  if (!opts.save.nexusRestored) {
    bodyEl.innerHTML = `
      <div class="info-card" style="text-align:center; padding:28px;">
        <h3 style="color:#ffd27d; font-size:20px;">Completion Certificate Locked</h3>
        <p style="font-size:15px; max-width:520px; margin:10px auto 0;">
          Successfully complete all six subsystems in <strong>The Nexus Restoration Protocol</strong> to unlock your official printable Certificate of Achievement!
        </p>
      </div>
    `;
    footerEl.innerHTML = `
      <span></span>
      <button class="sq-btn sq-btn-sm" id="cert-close" type="button">Close</button>
    `;
    footerEl.querySelector('#cert-close')?.addEventListener('click', () => {
      opts.audio.playSfx('click');
      opts.onClose();
    });
    return;
  }

  const certHtml = buildCertificateHtml(opts.save);
  preparePrintSheet(certHtml, 'certificate');
  bodyEl.innerHTML = `<div class="cert-modal-wrap">${certHtml}</div>`;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
      ${
        opts.onOpenReport
          ? `<button class="sq-btn sq-btn-sm" id="cert-open-report" type="button">📋 My Science Report</button>`
          : ''
      }
      <span style="font-size:12px; color:#9ebbd4;">Tip: Choose Landscape orientation in your print dialog for best 1-page framing.</span>
    </div>
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
      <button class="sq-btn sq-btn-sm" id="cert-printable-view" type="button">📄 Printable View</button>
      <button class="sq-btn sq-btn-primary" id="cert-print" type="button">🖨 Print / Save Certificate as PDF</button>
      <button class="sq-btn sq-btn-sm" id="cert-close" type="button">Close</button>
    </div>
  `;

  footerEl.querySelector('#cert-print')?.addEventListener('click', () => {
    opts.audio.playSfx('click');
    triggerPrintSheet(certHtml, 'certificate');
  });

  footerEl.querySelector('#cert-printable-view')?.addEventListener('click', () => {
    opts.audio.playSfx('click');
    openPrintableView(certHtml, 'certificate');
  });

  footerEl.querySelector('#cert-open-report')?.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onOpenReport?.();
  });

  footerEl.querySelector('#cert-close')?.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onClose();
  });
}
