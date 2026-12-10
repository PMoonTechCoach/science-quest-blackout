import { AudioManager } from '../audio';
import { BADGE_ENTRIES, CONCEPT_ENTRIES } from '../data/journal';
import { SaveData } from '../types';
import { CREATOR_CREDIT_TEXT, CREATOR_LOGO_ALT, CREATOR_LOGO_LIGHT_URI } from '../ui/branding';
import { portraitImgHtml, PortraitKey } from '../ui/portraits';

export interface FinaleSequenceOptions {
  audio: AudioManager;
  save: SaveData;
  onOpenJournal: () => void;
  onOpenReport: () => void;
  onOpenCertificate: () => void;
  onReturnToTitle: () => void;
}

const TEAM_CAST: Array<{ key: PortraitKey; name: string; role: string; quote: string }> = [
  { key: 'chen', name: 'Dr. Maya Chen', role: 'Electrical Systems (PS.9c)', quote: 'Complete pathways restored!' },
  { key: 'reed', name: 'Dr. Elias Reed', role: 'Materials Science (PS.9b)', quote: 'Conductors & insulators perfected!' },
  { key: 'brooks', name: 'Dr. Amara Brooks', role: 'Electrostatics (PS.9a)', quote: 'Static charges safely balanced!' },
  { key: 'rivera', name: 'Dr. Mateo Rivera', role: 'Magnetic Systems (PS.9d)', quote: 'Invisible fields mastered!' },
  { key: 'patel', name: 'Dr. Samira Patel', role: 'Electromagnetism (PS.9e)', quote: 'Current & fields united!' },
  { key: 'ellis', name: 'Dr. Jordan Ellis', role: 'Energy Systems (PS.9f)', quote: 'Turbines & generators at 100%!' },
];

export function mountFinaleCelebration(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: FinaleSequenceOptions
): void {
  let tab: 'certificate' | 'badges' | 'mastery' | 'credits' = 'certificate';

  function render(): void {
    const masteredCount = Object.values(opts.save.conceptMastery).filter((m) => m === 'mastered').length;

    let tabHtml = '';
    if (tab === 'certificate') {
      tabHtml = `
        <div style="text-align:center; padding:12px 8px;">
          <div style="position:relative; border-radius:12px; overflow:hidden; border:2px solid #ffd27d; margin-bottom:14px; max-height:220px;">
            <img src="assets/backgrounds/nexus_restored_exterior.png" alt="Nexus Research Institute fully illuminated at twilight" style="width:100%; height:220px; object-fit:cover; display:block;" />
            <div style="position:absolute; inset:0; background:linear-gradient(180deg, rgba(6,17,31,0.12), rgba(6,17,31,0.88)); display:flex; flex-direction:column; justify-content:flex-end; padding:16px;">
              <div style="font-size:13px; letter-spacing:0.16em; color:#ffd27d; font-weight:700;">NEXUS RESEARCH INSTITUTE • FULL POWER ONLINE</div>
              <h2 style="margin:4px 0 0; font-size:28px; color:#ffffff; text-shadow:0 2px 8px rgba(0,0,0,0.8);">NEXUS MASTER SCIENTIST CERTIFICATION</h2>
            </div>
          </div>

          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:20px; margin:10px 0 14px;">
            <div style="width:136px; height:136px;">
              ${portraitImgHtml('badge_nexus_master_scientist', 'Nexus Master Scientist Certification Crest', 'style="width:100%; height:100%; object-fit:contain;"')}
            </div>
            <div style="max-width:540px; text-align:left;">
              <div class="status-pill status-closed" style="margin-bottom:8px;">OFFICIAL CERTIFICATION AWARDED</div>
              <p style="font-size:18px; line-height:1.5; margin:0 0 8px; color:#f4faff;">
                Presented to our <strong>Junior Scientist</strong> for mastering Virginia Grade 8 Physical Science Electricity &amp; Magnetism (<strong>SOL PS.9a–f &amp; PS.1</strong>) and restoring full power across Nexus Research Institute!
              </p>
              <p style="font-size:14px; color:#9ceeff; margin:0;">
                “You investigated with curiosity, trusted experimental evidence, and solved unfamiliar engineering challenges like a true scientist!” — <strong>NOVA</strong>
              </p>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-top:12px;">
            ${TEAM_CAST.map(
              (m) => `
              <div class="info-card" style="padding:10px; text-align:center;">
                <div class="bw-portrait speaker-${m.key}" style="width:58px; height:58px; margin:0 auto 6px;">
                  ${portraitImgHtml(m.key, m.name)}
                </div>
                <div style="font-size:13px; font-weight:700; color:#ffd27d;">${m.name}</div>
                <div style="font-size:11px; color:#9ceeff;">${m.role}</div>
                <div style="font-size:12px; color:#cde5f7; margin-top:4px;">“${m.quote}”</div>
              </div>
            `
            ).join('')}
          </div>
        </div>
      `;
    } else if (tab === 'badges') {
      tabHtml = `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:12px;">
          ${BADGE_ENTRIES.map((b) => {
            const earned = opts.save.earnedBadges.includes(b.id);
            return `
              <div class="info-card badge-showcase" style="border-color:${earned ? '#ffd27d' : 'rgba(56,224,245,0.25)'};">
                ${portraitImgHtml(b.portraitKey, b.title)}
                <div class="status-pill ${earned ? 'status-closed' : 'status-open'}" style="font-size:11px; padding:2px 8px;">
                  ${earned ? '★ EARNED' : 'IN PROGRESS'}
                </div>
                <h3 style="margin:4px 0; color:#ffd27d;">${b.title}</h3>
                <p style="font-size:13px; margin:0;">${b.description}</p>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (tab === 'mastery') {
      tabHtml = `
        <div class="info-card" style="margin-bottom:12px;">
          <h3>SOL PS.9a–f &amp; PS.1 Scientific Mastery Summary (${masteredCount}/${CONCEPT_ENTRIES.length} Concepts Mastered)</h3>
          <p>Every electricity and magnetism standard investigated across all six research wings:</p>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(290px, 1fr)); gap:10px;">
          ${CONCEPT_ENTRIES.map((c) => {
            const lvl = opts.save.conceptMastery[c.id] ?? 'introduced';
            return `
              <div class="info-card" style="padding:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
                  <strong style="font-size:14px; color:#9ceeff;">${c.title}</strong>
                  <span class="status-pill ${lvl === 'mastered' ? 'status-closed' : 'status-open'}" style="font-size:10px; padding:2px 6px;">${lvl.toUpperCase()}</span>
                </div>
                <p style="font-size:13px; margin:0; color:#cde5f7;">${c.summary}</p>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      tabHtml = `
        <div class="info-card" style="text-align:center; padding:24px;">
          <h2 style="color:#ffd27d; margin:0 0 8px;">SCIENCE QUEST: THE BLACKOUT</h2>
          <p style="font-size:16px; color:#9ceeff; margin:0 0 16px;">Complete Electricity &amp; Magnetism Educational Adventure</p>
          <p style="font-size:15px; line-height:1.7; max-width:620px; margin:0 auto 14px; color:#eef7ff;">
            <strong>Curriculum Alignment:</strong> Virginia Grade 8 Physical Science SOL PS.9a, PS.9b, PS.9c, PS.9d, PS.9e, PS.9f, PS.5 &amp; PS.1<br/>
            <strong>Featuring:</strong> NOVA, Dr. Maya Chen, Dr. Elias Reed, Dr. Amara Brooks, Dr. Mateo Rivera, Dr. Samira Patel &amp; Dr. Jordan Ellis<br/>
            <strong>Thank You for Playing &amp; Investigating!</strong> Keep asking questions, testing ideas, and following the evidence!
          </p>
          <div class="pm-finale-credit">
            <img class="pm-logo-img" src="${CREATOR_LOGO_LIGHT_URI}" alt="${CREATOR_LOGO_ALT}" draggable="false" />
            <span class="pm-finale-credit-text">${CREATOR_CREDIT_TEXT}</span>
          </div>
        </div>
      `;
    }

    bodyEl.innerHTML = `
      <div class="journal-tabs" role="tablist">
        <button class="journal-tab ${tab === 'certificate' ? 'active' : ''}" data-ftab="certificate" type="button">🏆 Master Certification</button>
        <button class="journal-tab ${tab === 'badges' ? 'active' : ''}" data-ftab="badges" type="button">🎖 All Research Badges (${opts.save.earnedBadges.length}/${BADGE_ENTRIES.length})</button>
        <button class="journal-tab ${tab === 'mastery' ? 'active' : ''}" data-ftab="mastery" type="button">🔬 SOL PS.9a–f Mastery</button>
        <button class="journal-tab ${tab === 'credits' ? 'active' : ''}" data-ftab="credits" type="button">★ Credits</button>
      </div>
      ${tabHtml}
    `;

    footerEl.innerHTML = `
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="sq-btn sq-btn-success sq-btn-sm" id="fin-cert" type="button">🏆 Printable Completion Certificate</button>
        <button class="sq-btn sq-btn-sm" id="fin-report" type="button">📋 My Science Report</button>
        <button class="sq-btn sq-btn-sm" id="fin-journal" type="button">📓 Science Journal</button>
      </div>
      <button class="sq-btn sq-btn-primary" id="fin-menu" type="button">Return to Main Menu ▸</button>
    `;

    bodyEl.querySelectorAll<HTMLButtonElement>('[data-ftab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tab = btn.dataset.ftab as typeof tab;
        opts.audio.playSfx('click');
        render();
      });
    });

    footerEl.querySelector('#fin-cert')?.addEventListener('click', () => {
      opts.audio.playSfx('click');
      opts.onOpenCertificate();
    });

    footerEl.querySelector('#fin-report')?.addEventListener('click', () => {
      opts.audio.playSfx('click');
      opts.onOpenReport();
    });

    footerEl.querySelector('#fin-journal')?.addEventListener('click', () => {
      opts.audio.playSfx('click');
      opts.onOpenJournal();
    });

    footerEl.querySelector('#fin-menu')?.addEventListener('click', () => {
      opts.audio.playSfx('click');
      opts.onReturnToTitle();
    });
  }

  render();
}
