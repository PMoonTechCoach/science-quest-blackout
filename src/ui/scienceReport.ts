import { AudioManager } from '../audio';
import { BADGE_ENTRIES, CONCEPT_ENTRIES } from '../data/journal';
import { MasteryLevel, SaveData } from '../types';
import { CREATOR_LOGO_ALT, CREATOR_LOGO_DARK_URI } from './branding';
import {
  openPrintableView,
  preparePrintSheet,
  triggerPrintSheet,
} from './printManager';

export { triggerPrintSheet } from './printManager';

export interface ScienceReportOptions {
  audio: AudioManager;
  save: SaveData;
  onOpenCertificate?: () => void;
  onClose: () => void;
}

interface SolStandardDef {
  code: string;
  name: string;
  chapterNum: number;
  conceptIds: string[];
  chapterDone: (s: SaveData) => boolean;
}

const SOL_STANDARDS: SolStandardDef[] = [
  {
    code: 'PS.9a',
    name: 'Static Electricity',
    chapterNum: 3,
    conceptIds: ['charge_imbalance', 'neutral_polarization', 'attraction_repulsion', 'electrical_discharge'],
    chapterDone: (s) => s.electrostaticsRestored,
  },
  {
    code: 'PS.9b',
    name: 'Conductive Properties',
    chapterNum: 2,
    conceptIds: ['conductors_insulators', 'semiconductors_intro'],
    chapterDone: (s) => s.materialsRestored,
  },
  {
    code: 'PS.9c',
    name: 'Electric Circuits',
    chapterNum: 1,
    conceptIds: ['complete_pathway', 'energy_transfer'],
    chapterDone: (s) => s.labRestored,
  },
  {
    code: 'PS.9d',
    name: 'Magnetic Fields',
    chapterNum: 4,
    conceptIds: [
      'magnetic_fields_poles',
      'magnetic_distance_strength',
      'magnetic_materials_concept',
      'magnetic_field_visualization',
    ],
    chapterDone: (s) => s.magneticRestored,
  },
  {
    code: 'PS.9e',
    name: 'Electricity and Magnetic Fields',
    chapterNum: 5,
    conceptIds: [
      'current_magnetic_field',
      'electromagnet_strength',
      'electromagnetic_induction_concept',
    ],
    chapterDone: (s) => s.emRestored,
  },
  {
    code: 'PS.9f',
    name: 'Electricity and Magnetism Technologies',
    chapterNum: 6,
    conceptIds: ['electric_motors_concept', 'electric_generators_concept', 'motors_vs_generators'],
    chapterDone: (s) => s.energyRestored,
  },
];

interface ChapterSummaryDef {
  num: number;
  title: string;
  sol: string;
  completed: (s: SaveData) => boolean;
  summary: string;
}

const CHAPTER_SUMMARIES: ChapterSummaryDef[] = [
  {
    num: 1,
    title: 'Chapter 1: Electrical Systems Laboratory',
    sol: 'SOL PS.9c',
    completed: (s) => s.labRestored,
    summary:
      'Constructed and investigated complete electrical circuits, tested open vs. closed switches, traced electrical-to-light/thermal energy transformations, and repaired the laboratory lighting panel.',
  },
  {
    num: 2,
    title: 'Chapter 2: Materials Research Laboratory',
    sol: 'SOL PS.9b',
    completed: (s) => s.materialsRestored,
    summary:
      'Tested materials for electrical conductivity, distinguished conductors, insulators, and semiconductors, engineered a safe insulated cable repair, and classified unknown samples using experimental evidence.',
  },
  {
    num: 3,
    title: 'Chapter 3: Electrostatics Research Laboratory',
    sol: 'SOL PS.9a',
    completed: (s) => s.electrostaticsRestored,
    summary:
      'Investigated static electrical charges, electron transfer through friction, neutral charge polarization, non-contact attraction and repulsion, and safe grounding to prevent electrostatic discharge.',
  },
  {
    num: 4,
    title: 'Chapter 4: Magnetic Research Center',
    sol: 'SOL PS.9d',
    completed: (s) => s.magneticRestored,
    summary:
      'Explored magnetic attraction and repulsion, distance-dependent magnetic forces, ferromagnetic vs. non-magnetic materials, compass field-line mapping, and restored the magnetic transport system.',
  },
  {
    num: 5,
    title: 'Chapter 5: Electromagnetic Research Laboratory',
    sol: 'SOL PS.9e',
    completed: (s) => s.emRestored,
    summary:
      'Observed current-generated magnetic fields, built and tested controllable electromagnets, conducted fair tests of turns/current/core variables, investigated electromagnetic induction, and restored the magnetic lifting crane.',
  },
  {
    num: 6,
    title: 'Chapter 6: Energy Systems Engineering Center',
    sol: 'SOL PS.9f',
    completed: (s) => s.energyRestored,
    summary:
      'Investigated electric motors, hand-cranked electrical generators, hydroelectric and wind energy machines, and energy transformations, and restored the institute’s main power station generator.',
  },
];

function countExperimentsCompleted(s: SaveData): { done: number; total: number } {
  const flags = [
    s.demoCompleted,
    s.workbenchGuidedDone,
    s.workbenchIndependentDone,
    s.labRestored,
    s.materialsDemoCompleted,
    s.materialsExperimentDone,
    s.materialsApplyDone,
    s.materialsRestored,
    s.electroPhenomenonDone,
    s.electroBalloonDone,
    s.electroForcesDone,
    s.electroDischargeDone,
    s.electrostaticsRestored,
    s.magneticIntroDone,
    s.magneticPolesDone,
    s.magneticMaterialsDone,
    s.magneticFieldDone,
    s.magneticTransportDone,
    s.emOerstedDone,
    s.emBuildDone,
    s.emInvestigateDone,
    s.emInductionDone,
    s.emLiftDone,
    s.energyMotorDone,
    s.energyGeneratorDone,
    s.energyClassifyDone,
    s.energyStationDone,
  ];
  return {
    done: flags.filter(Boolean).length,
    total: flags.length,
  };
}

function getSolStatus(std: SolStandardDef, save: SaveData): {
  statusLabel: string;
  statusClass: string;
  mastered: number;
  practiced: number;
  introduced: number;
  total: number;
} {
  let mastered = 0;
  let practiced = 0;
  let introduced = 0;
  for (const cid of std.conceptIds) {
    const lvl: MasteryLevel | undefined = save.conceptMastery[cid];
    if (lvl === 'mastered') mastered++;
    else if (lvl === 'practiced') practiced++;
    else if (lvl === 'introduced') introduced++;
  }
  const total = std.conceptIds.length;
  if (mastered === total && total > 0) {
    return { statusLabel: 'Mastered', statusClass: 'rep-pill-mastered', mastered, practiced, introduced, total };
  }
  if (mastered > 0 || practiced > 0) {
    return { statusLabel: 'Practiced', statusClass: 'rep-pill-practiced', mastered, practiced, introduced, total };
  }
  if (introduced > 0 || std.chapterDone(save)) {
    return { statusLabel: 'Introduced', statusClass: 'rep-pill-introduced', mastered, practiced, introduced, total };
  }
  return { statusLabel: 'Not Yet Started', statusClass: 'rep-pill-none', mastered, practiced, introduced, total };
}

export function buildScienceReportHtml(save: SaveData): string {
  const chaptersCompleted = CHAPTER_SUMMARIES.filter((c) => c.completed(save));
  const expCounts = countExperimentsCompleted(save);

  const masteryValues = Object.values(save.conceptMastery);
  const masteredCount = masteryValues.filter((m) => m === 'mastered').length;
  const practicedCount = masteryValues.filter((m) => m === 'practiced').length;
  const introducedCount = masteryValues.filter((m) => m === 'introduced').length;
  const totalConcepts = CONCEPT_ENTRIES.length;

  const earnedBadgeObjs = BADGE_ENTRIES.filter((b) => save.earnedBadges.includes(b.id));
  const todayStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return `
    <article class="rep-sheet">
      <header class="rep-header">
        <div class="rep-kicker">NEXUS RESEARCH INSTITUTE • PROGRESS REPORT</div>
        <h1 class="rep-title">SCIENCE QUEST: THE BLACKOUT</h1>
        <div class="rep-subtitle">Student Investigator Progress Report</div>
        <div class="rep-curriculum">Virginia Physical Science — Electricity and Magnetism (PS.9)</div>
      </header>

      <section class="rep-id-row">
        <div><strong>Role:</strong> Student Investigator</div>
        <div><strong>Student Name (Optional):</strong> <span class="rep-write-line"></span></div>
        <div><strong>Report Date:</strong> ${todayStr}</div>
      </section>

      <section class="rep-section">
        <h2 class="rep-h2">Progress Summary</h2>
        <div class="rep-stats-grid">
          <div class="rep-stat-card">
            <div class="rep-stat-num">${chaptersCompleted.length} / 6</div>
            <div class="rep-stat-lbl">Chapters Completed</div>
          </div>
          <div class="rep-stat-card">
            <div class="rep-stat-num">${expCounts.done} / ${expCounts.total}</div>
            <div class="rep-stat-lbl">Experiments Completed</div>
          </div>
          <div class="rep-stat-card">
            <div class="rep-stat-num">${earnedBadgeObjs.length} / ${BADGE_ENTRIES.length}</div>
            <div class="rep-stat-lbl">Research Badges Earned</div>
          </div>
          <div class="rep-stat-card">
            <div class="rep-stat-num">${save.nexusRestored ? 'Complete' : `${save.finaleChallengesDone.length} / 6`}</div>
            <div class="rep-stat-lbl">Nexus Restoration Protocol</div>
          </div>
        </div>

        <div class="rep-mastery-bar">
          <span><strong>SOL Concepts Mastered:</strong> ${masteredCount} / ${totalConcepts}</span>
          <span><strong>Practiced:</strong> ${practicedCount}</span>
          <span><strong>Introduced:</strong> ${introducedCount}</span>
          <span><strong>Vocabulary Logged:</strong> ${save.unlockedVocab.length}</span>
        </div>

        ${
          earnedBadgeObjs.length > 0
            ? `<div class="rep-badges-list">
                <strong>Earned Research Badges:</strong>
                ${earnedBadgeObjs.map((b) => `<span class="rep-badge-tag">★ ${b.title}</span>`).join(' ')}
              </div>`
            : `<div class="rep-badges-list rep-muted">No research badges earned yet. Complete laboratory chapters to earn badges.</div>`
        }
      </section>

      <section class="rep-section">
        <h2 class="rep-h2">Virginia SOL Coverage (PS.9a – PS.9f)</h2>
        <table class="rep-table">
          <thead>
            <tr>
              <th>Standard</th>
              <th>Science Topic</th>
              <th>Status</th>
              <th>Concepts Recorded</th>
            </tr>
          </thead>
          <tbody>
            ${SOL_STANDARDS.map((std) => {
              const st = getSolStatus(std, save);
              return `
                <tr>
                  <td><strong>${std.code}</strong></td>
                  <td>${std.name}</td>
                  <td><span class="rep-pill ${st.statusClass}">${st.statusLabel}</span></td>
                  <td>${st.mastered} mastered, ${st.practiced} practiced, ${st.introduced} introduced (of ${st.total})</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </section>

      <section class="rep-section rep-avoid-break">
        <h2 class="rep-h2">Learning Summary (Completed Chapters)</h2>
        ${
          chaptersCompleted.length === 0
            ? `<p class="rep-muted">No chapters completed yet. Complete laboratory investigations and challenges to record your science learning summary here.</p>`
            : `<ul class="rep-summary-list">
                ${chaptersCompleted
                  .map(
                    (c) => `
                  <li>
                    <strong>${c.title} (${c.sol}):</strong> ${c.summary}
                  </li>`
                  )
                  .join('')}
                ${
                  save.nexusRestored
                    ? `<li><strong>Final Mission: The Nexus Restoration Protocol (SOL PS.9a–f):</strong> Successfully applied all six Electricity and Magnetism standards to unfamiliar engineering scenarios to restore Nexus Research Institute.</li>`
                    : ''
                }
              </ul>`
        }
      </section>

      <footer class="rep-sheet-footer">
        <div>Generated from actual saved investigation progress in Science Quest: The Blackout • Guided by NOVA</div>
        <div class="rep-creator-mark">
          <img class="pm-logo-img" src="${CREATOR_LOGO_DARK_URI}" alt="${CREATOR_LOGO_ALT}" draggable="false" />
        </div>
      </footer>
    </article>
  `;
}

export function mountScienceReport(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: ScienceReportOptions
): void {
  const reportHtml = buildScienceReportHtml(opts.save);
  preparePrintSheet(reportHtml, 'report');
  bodyEl.innerHTML = `<div class="rep-modal-wrap">${reportHtml}</div>`;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
      ${
        opts.save.nexusRestored && opts.onOpenCertificate
          ? `<button class="sq-btn sq-btn-success sq-btn-sm" id="rep-open-cert" type="button">🏆 Open Completion Certificate</button>`
          : `<span style="font-size:12px; color:#9ebbd4;">Complete the Nexus Restoration Protocol to unlock your Completion Certificate.</span>`
      }
    </div>
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
      <button class="sq-btn sq-btn-sm" id="rep-printable-view" type="button">📄 Printable View</button>
      <button class="sq-btn sq-btn-primary" id="rep-print" type="button">🖨 Print / Save as PDF</button>
      <button class="sq-btn sq-btn-sm" id="rep-close" type="button">Close</button>
    </div>
  `;

  footerEl.querySelector('#rep-print')?.addEventListener('click', () => {
    opts.audio.playSfx('click');
    triggerPrintSheet(reportHtml, 'report');
  });

  footerEl.querySelector('#rep-printable-view')?.addEventListener('click', () => {
    opts.audio.playSfx('click');
    openPrintableView(reportHtml, 'report');
  });

  footerEl.querySelector('#rep-open-cert')?.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onOpenCertificate?.();
  });

  footerEl.querySelector('#rep-close')?.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onClose();
  });
}
