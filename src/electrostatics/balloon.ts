import { AudioManager } from '../audio';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import { QuestionOrderCache } from '../utils/shuffle';

export interface BalloonExperimentCallbacks {
  audio: AudioManager;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onRecordPrediction: (predictionText: string) => void;
  onComplete: () => void;
}

type ExperimentPhase =
  | 'discover'
  | 'predict'
  | 'experiment'
  | 'observe'
  | 'explain_1'
  | 'explain_2'
  | 'apply'
  | 'apply_explain'
  | 'complete';

interface PaperScrap {
  id: number;
  frame: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  restX: number;
  restY: number;
  angle: number;
  restAngle: number;
  angularVel: number;
  size: number;
  polarization: number; // 0..1
  polDirX: number; // unit vector pointing from balloon toward paper (direction electrons shift)
  polDirY: number;
  stuck: boolean;
  stuckOffX: number;
  stuckOffY: number;
  collected: boolean;
  collectSlotX: number;
  collectSlotY: number;
  flutterPhase: number;
}

interface ElectronParticle {
  x: number;
  y: number;
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  t: number;
  speed: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
}

const VW = 1120;
const VH = 540;
const WOOL_X = 228;
const WOOL_Y = 398;
const WOOL_W = 248;
const WOOL_H = 178;
const GROUND_X = 72;
const GROUND_Y = 420;
const COLLECT_X = 528;
const COLLECT_Y = 398;
const COLLECT_RX = 116;
const COLLECT_RY = 62;
const CHALLENGE_GOAL = 4;

const imgCache: {
  bg?: HTMLImageElement;
  balloon?: HTMLImageElement;
  wool?: HTMLImageElement;
  paper?: HTMLImageElement;
} = {};

function getSprite(key: keyof typeof imgCache, src: string): HTMLImageElement {
  if (!imgCache[key]) {
    const img = new Image();
    img.src = src;
    imgCache[key] = img;
  }
  return imgCache[key]!;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function mountBalloonExperiment(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: BalloonExperimentCallbacks
): void {
  const bgImg = getSprite('bg', 'assets/backgrounds/balloon_workbench.png');
  const orderCache = new QuestionOrderCache();
  const balloonImg = getSprite('balloon', 'assets/sprites/balloon_lab.png');
  const woolImg = getSprite('wool', 'assets/sprites/wool_cloth.png');
  const paperImg = getSprite('paper', 'assets/sprites/paper_scraps_4x1.png');

  // Experiment progression state
  let phase: ExperimentPhase = 'discover';
  let scienceView = false;
  let showMovePad = false;
  let speaker: 'nova' | 'brooks' = 'nova';
  let dialogueMsg =
    'Welcome to the Electrostatics Workbench! Drag the uncharged balloon near the paper scraps on the right—let’s see what happens before we charge it.';
  let testedUnchargedNearPaper = false;
  let hasRubbedOnce = false;
  let hasAttractedPaper = false;
  let explainUnlocked = false;
  let collectedCount = 0;
  let challengeSolved = false;

  // Physics state
  let charge = 0; // 0..100 (maps to 0..6 transferred electrons)
  let bx = 465;
  let by = 225;
  let bvx = 0;
  let bvy = 0;
  let dragActive = false;
  let dragPointerId: number | null = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let targetX = bx;
  let targetY = by;
  let balloonTilt = 0;
  let balloonSquash = 0;
  let woolSquish = 0;
  let groundFlash = 0;
  let collectFlash = 0;
  let rubAccum = 0;
  let lastRubX = bx;
  let lastRubY = by;
  let lastRubSfxMs = 0;
  let lastFlutterSfxMs = 0;
  let lastMilestone = 0;
  let simTime = 0;

  // Dynamic string points hanging from the balloon knot
  const stringNodes = Array.from({ length: 6 }, (_, i) => ({
    x: bx,
    y: by + 84 + i * 16,
  }));

  // Ambient dust motes in the overhead spotlight
  const dustMotes: DustMote[] = Array.from({ length: 24 }, (_, i) => ({
    x: 240 + ((i * 97) % 680),
    y: 40 + ((i * 61) % 360),
    r: 1.4 + (i % 3) * 0.9,
    vx: ((i % 5) - 2) * 3.5,
    vy: -4 - (i % 4) * 2.2,
    alpha: 0.16 + (i % 4) * 0.08,
  }));

  let scraps: PaperScrap[] = [];
  const electrons: ElectronParticle[] = [];
  const sparks: SparkParticle[] = [];

  // Keyboard & accessible D-pad input state
  const keysDown = new Set<string>();
  const padDir = { dx: 0, dy: 0 };

  function createScraps(forChallenge: boolean): PaperScrap[] {
    const spots = forChallenge
      ? [
          { x: 765, y: 418, a: -0.22 },
          { x: 842, y: 404, a: 0.35 },
          { x: 922, y: 416, a: -0.45 },
          { x: 792, y: 462, a: 0.18 },
          { x: 878, y: 458, a: -0.15 },
          { x: 960, y: 452, a: 0.42 },
        ]
      : [
          { x: 745, y: 412, a: -0.24 },
          { x: 820, y: 400, a: 0.32 },
          { x: 900, y: 412, a: -0.38 },
          { x: 970, y: 424, a: 0.25 },
          { x: 782, y: 458, a: 0.14 },
          { x: 865, y: 462, a: -0.18 },
          { x: 944, y: 464, a: 0.44 },
        ];
    const collectSlots = [
      { x: COLLECT_X - 42, y: COLLECT_Y - 10 },
      { x: COLLECT_X + 32, y: COLLECT_Y - 12 },
      { x: COLLECT_X - 18, y: COLLECT_Y + 14 },
      { x: COLLECT_X + 44, y: COLLECT_Y + 14 },
      { x: COLLECT_X - 52, y: COLLECT_Y + 10 },
      { x: COLLECT_X + 6, y: COLLECT_Y - 4 },
    ];
    return spots.map((s, idx) => ({
      id: idx,
      frame: idx % 4,
      x: s.x,
      y: s.y,
      vx: 0,
      vy: 0,
      restX: s.x,
      restY: s.y,
      angle: s.a,
      restAngle: s.a,
      angularVel: 0,
      size: 64 + (idx % 3) * 4,
      polarization: 0,
      polDirX: 1,
      polDirY: 0,
      stuck: false,
      stuckOffX: 0,
      stuckOffY: 0,
      collected: false,
      collectSlotX: collectSlots[idx % collectSlots.length].x,
      collectSlotY: collectSlots[idx % collectSlots.length].y,
      flutterPhase: idx * 1.37,
    }));
  }

  scraps = createScraps(false);

  // Build stable DOM shell (canvas stays mounted continuously so animation never flickers!)
  bodyEl.innerHTML = `
    <div class="bw-root" id="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective" id="bw-objective">
          <span class="bw-step-badge" id="bw-step-badge">1. DISCOVER</span>
          <span id="bw-objective-text">Drag the uncharged balloon near the paper scraps. Does anything happen?</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn bw-sci-toggle" id="bw-sci-toggle" type="button" aria-pressed="false">
            🔬 Science View: OFF
          </button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="bw-stage-wrap">
        <canvas class="bw-canvas" id="bw-canvas" role="img" aria-label="Interactive static electricity workbench with balloon, wool fabric, and paper scraps"></canvas>

        <div class="bw-kbd-pad" id="bw-kbd-pad" aria-label="Accessible balloon movement controls">
          <button class="sq-btn bw-dpad-btn" data-pad="left" type="button" aria-label="Move balloon left">◀</button>
          <div style="display:flex; flex-direction:column; gap:4px;">
            <button class="sq-btn bw-dpad-btn" data-pad="up" type="button" aria-label="Move balloon up">▲</button>
            <button class="sq-btn bw-dpad-btn" data-pad="down" type="button" aria-label="Move balloon down">▼</button>
          </div>
          <button class="sq-btn bw-dpad-btn" data-pad="right" type="button" aria-label="Move balloon right">▶</button>
          <div class="bw-kbd-hint">Hold arrows or use Arrow / WASD keys to move &amp; rub!</div>
        </div>
      </div>

      <div class="bw-dialogue-dock" id="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait" id="bw-portrait">
          ${portraitImgHtml('nova', 'NOVA')}
        </div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name" id="bw-speaker-name">NOVA</div>
          <p class="bw-dialogue-msg" id="bw-dialogue-msg"></p>
          <div class="bw-choices-row" id="bw-choices-row"></div>
        </div>
        <div class="bw-dialogue-cta" id="bw-dialogue-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
      <button class="sq-btn sq-btn-sm" id="bw-discharge" type="button" title="Discharge balloon to neutral (D)">⚡ Discharge Balloon</button>
      <button class="sq-btn sq-btn-sm" id="bw-kbd-toggle" type="button" aria-pressed="false" title="Toggle on-screen movement buttons">⌨️ Move Controls</button>
      <button class="sq-btn sq-btn-sm" id="bw-reset" type="button" title="Reset experiment (R)">↻ Reset</button>
    </div>
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;" id="bw-footer-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#bw-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#bw-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const stepBadgeEl = bodyEl.querySelector('#bw-step-badge') as HTMLElement;
  const objectiveTextEl = bodyEl.querySelector('#bw-objective-text') as HTMLElement;
  const sciToggleBtn = bodyEl.querySelector('#bw-sci-toggle') as HTMLButtonElement;
  const kbdPadEl = bodyEl.querySelector('#bw-kbd-pad') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#bw-portrait') as HTMLElement;
  const speakerNameEl = bodyEl.querySelector('#bw-speaker-name') as HTMLElement;
  const dialogueMsgEl = bodyEl.querySelector('#bw-dialogue-msg') as HTMLElement;
  const choicesRowEl = bodyEl.querySelector('#bw-choices-row') as HTMLElement;
  const dialogueCtaEl = bodyEl.querySelector('#bw-dialogue-cta') as HTMLElement;
  const dischargeBtn = footerEl.querySelector('#bw-discharge') as HTMLButtonElement;
  const kbdToggleBtn = footerEl.querySelector('#bw-kbd-toggle') as HTMLButtonElement;
  const resetBtn = footerEl.querySelector('#bw-reset') as HTMLButtonElement;
  const footerRightEl = footerEl.querySelector('#bw-footer-right') as HTMLElement;

  function setSpeaker(who: 'nova' | 'brooks', msg: string): void {
    speaker = who;
    dialogueMsg = msg;
    portraitEl.className = `bw-portrait ${who === 'brooks' ? 'speaker-brooks' : ''}`;
    portraitEl.innerHTML = portraitImgHtml(who, who === 'brooks' ? 'Dr. Amara Brooks' : 'NOVA');
    speakerNameEl.className = `bw-speaker-name ${who === 'brooks' ? 'speaker-brooks' : ''}`;
    speakerNameEl.textContent = who === 'brooks' ? 'Dr. Amara Brooks' : 'NOVA';
    dialogueMsgEl.textContent = msg;
  }

  function syncSciToggleUi(): void {
    sciToggleBtn.classList.toggle('active', scienceView);
    sciToggleBtn.setAttribute('aria-pressed', String(scienceView));
    sciToggleBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';
  }

  function updatePhaseUi(): void {
    choicesRowEl.innerHTML = '';
    dialogueCtaEl.innerHTML = '';

    if (phase === 'discover') {
      stepBadgeEl.textContent = '1. DISCOVER';
      objectiveTextEl.textContent = testedUnchargedNearPaper
        ? 'Uncharged balloon observed! Ready to make your prediction.'
        : 'Drag the uncharged balloon near the paper scraps on the right. Does anything happen?';
      dialogueCtaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="bw-next-predict" type="button">Make a Prediction ▸</button>`;
      dialogueCtaEl.querySelector('#bw-next-predict')?.addEventListener('click', () => {
        callbacks.audio.playSfx('click');
        phase = 'predict';
        setSpeaker(
          'nova',
          'Before we rub the balloon on the wool cloth, predict what will happen when you bring the rubbed balloon near the neutral paper!'
        );
        updatePhaseUi();
      });
    } else if (phase === 'predict') {
      stepBadgeEl.textContent = '2. PREDICT';
      objectiveTextEl.textContent = 'Choose your prediction below before charging the balloon.';
      const preds = [
        {
          id: 'electrons_attract',
          label: 'Electrons (−) transfer from wool to balloon, and the charged balloon will attract the paper.',
        },
        {
          id: 'protons_move',
          label: 'Protons (+) rub off the wool onto the balloon to make it magnetic.',
        },
        {
          id: 'nothing',
          label: 'Nothing will happen because paper is electrically neutral.',
        },
      ];
      choicesRowEl.innerHTML = orderCache
        .getOrder('balloon_pred', preds, (p) => p.id === 'electrons_attract')
        .map(
          (p) =>
            `<button class="bw-choice-btn" data-pred="${p.id}" type="button">${p.label}</button>`
        )
        .join('');
      choicesRowEl.querySelectorAll<HTMLButtonElement>('[data-pred]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.pred;
          callbacks.audio.playSfx('click');
          if (id === 'electrons_attract') {
            callbacks.onRecordPrediction(
              'Predicted electrons transfer from wool to balloon and attract neutral paper.'
            );
            setSpeaker(
              'nova',
              'Great hypothesis! Now test it hands-on: drag the balloon back and forth across the purple wool cloth to build charge, then move it near the paper!'
            );
          } else if (id === 'protons_move') {
            callbacks.onRecordPrediction(
              'Predicted protons move — tested and observed only electrons transfer.'
            );
            setSpeaker(
              'nova',
              'Good thing we test predictions! Remember: protons (+) stay locked in atomic nuclei—only electrons (−) transfer. Rub the balloon on the wool and watch!'
            );
          } else {
            callbacks.onRecordPrediction(
              'Predicted neutral paper would not move — tested with charged balloon.'
            );
            setSpeaker(
              'nova',
              'Interesting prediction—let’s put it to the test! Rub the balloon back and forth on the wool cloth, then bring it near the neutral paper scraps!'
            );
          }
          phase = 'experiment';
          updatePhaseUi();
        });
      });
    } else if (phase === 'experiment') {
      stepBadgeEl.textContent = '3. EXPERIMENT';
      objectiveTextEl.textContent =
        charge < 30
          ? 'Rub the balloon back and forth across the wool cloth to transfer electrons!'
          : 'Balloon charged! Now drag it close to the paper scraps on the right!';
    } else if (phase === 'observe') {
      stepBadgeEl.textContent = '4. OBSERVE';
      objectiveTextEl.textContent =
        'Explore how distance and charge change the pull! Toggle Science View to see inside.';
      dialogueCtaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="bw-to-explain" type="button">Explain the Science ▸</button>`;
      dialogueCtaEl.querySelector('#bw-to-explain')?.addEventListener('click', () => {
        callbacks.audio.playSfx('click');
        scienceView = true;
        syncSciToggleUi();
        phase = 'explain_1';
        setSpeaker(
          'nova',
          'Look at Science View! Rubbing transferred negative electrons (−) from the wool onto the balloon. Protons (+) stayed fixed, so the balloon is net negative (−) and the wool is net positive (+).'
        );
        updatePhaseUi();
      });
    } else if (phase === 'explain_1') {
      stepBadgeEl.textContent = '5. EXPLAIN';
      objectiveTextEl.textContent = 'NOVA explains electron transfer by friction (Science View ON).';
      dialogueCtaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="bw-exp-next" type="button">Why Paper Lifts ▸</button>`;
      dialogueCtaEl.querySelector('#bw-exp-next')?.addEventListener('click', () => {
        callbacks.audio.playSfx('click');
        phase = 'explain_2';
        setSpeaker(
          'nova',
          'Now look inside each paper scrap: it STILL has equal (+) and (−) charges (neutral overall)! The negative balloon repels the paper’s electrons slightly away, leaving the near side positive (+) so opposite charges attract!'
        );
        updatePhaseUi();
      });
    } else if (phase === 'explain_2') {
      stepBadgeEl.textContent = '5. EXPLAIN';
      objectiveTextEl.textContent =
        'Charge Redistribution: Electrons shift away inside neutral paper, creating a positive near side.';
      dialogueCtaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="bw-to-apply" type="button">Dr. Brooks’s Challenge ▸</button>`;
      dialogueCtaEl.querySelector('#bw-to-apply')?.addEventListener('click', () => {
        callbacks.audio.playSfx('click');
        startApplyChallenge();
      });
    } else if (phase === 'apply') {
      stepBadgeEl.textContent = '6. APPLY';
      objectiveTextEl.textContent = `Challenge: Use the charged balloon to move ${CHALLENGE_GOAL} paper scraps into the Collection Zone (${collectedCount}/${CHALLENGE_GOAL}).`;
    } else if (phase === 'apply_explain') {
      stepBadgeEl.textContent = '6. EXPLAIN RESULT';
      objectiveTextEl.textContent = 'Explain the scientific reason the neutral paper scraps moved!';
      const reasons = [
        {
          id: 'correct_pol',
          label:
            'Friction transferred electrons (−) to the balloon; its negative charge pushed electrons in the neutral paper away, leaving a positive near side that attracted!',
        },
        {
          id: 'wrong_protons',
          label: 'Positive protons (+) jumped out of the paper and flew across to the balloon.',
        },
        {
          id: 'wrong_glue',
          label: 'Rubbing wool melted the rubber so it acted like sticky glue on the paper.',
        },
      ];
      choicesRowEl.innerHTML = orderCache
        .getOrder('balloon_explain', reasons, (r) => r.id === 'correct_pol')
        .map(
          (r) =>
            `<button class="bw-choice-btn" data-reason="${r.id}" type="button">${r.label}</button>`
        )
        .join('');
      choicesRowEl.querySelectorAll<HTMLButtonElement>('[data-reason]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.reason;
          if (id === 'correct_pol') {
            challengeSolved = true;
            explainUnlocked = true;
            callbacks.audio.playSfx('hum', 'Charge redistribution & electron transfer mastered!');
            callbacks.onUnlockJournal(
              ['charge_redistribution', 'electron_transfer'],
              ['neutral_polarization', 'charge_imbalance'],
              ['disc_balloon_experiment']
            );
            callbacks.onSetMastery('charge_imbalance', 'mastered');
            callbacks.onSetMastery('neutral_polarization', 'mastered');
            phase = 'complete';
            setSpeaker(
              'brooks',
              'Brilliant scientific explanation! Your discovery is logged in the Science Journal. Feel free to keep experimenting with charge levels, distance, and Science View—or continue to the Forces Lab!'
            );
            updatePhaseUi();
          } else if (id === 'wrong_protons') {
            callbacks.audio.playSfx('error', 'Remember: protons stay fixed inside atoms');
            setSpeaker(
              'nova',
              'Careful! Protons (+) stay locked inside atomic nuclei and never jump across the air. Turn on Science View and look at which charges actually shift inside the paper!'
            );
          } else {
            callbacks.audio.playSfx('error', 'Look at how charge and distance affect the pull');
            setSpeaker(
              'nova',
              'Not glue—notice the paper lifted across empty space before touching! Think about how the negatively charged balloon redistributed electrons inside the neutral paper.'
            );
          }
        });
      });
    } else if (phase === 'complete') {
      stepBadgeEl.textContent = '✓ FREE EXPLORE';
      objectiveTextEl.textContent =
        'Experiment freely! Compare charged vs. uncharged, test distances, or toggle Science View.';
      dialogueCtaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="bw-continue-lab" type="button">Continue to Forces Lab ▸</button>`;
      dialogueCtaEl.querySelector('#bw-continue-lab')?.addEventListener('click', () => {
        callbacks.audio.playSfx('click');
        callbacks.onComplete();
      });
    }

    // Footer right status & continue button
    footerRightEl.innerHTML = `
      <span style="font-size:14px; color:#9ceeff; font-weight:700;" id="bw-charge-readout">
        Charge: ${charge < 8 ? 'Neutral (0%)' : `Negative (${Math.round(charge)}%)`}
      </span>
      ${
        explainUnlocked || challengeSolved
          ? `<button class="sq-btn sq-btn-success sq-btn-sm" id="bw-footer-finish" type="button">Continue to Forces Lab ▸</button>`
          : ''
      }
    `;
    footerRightEl.querySelector('#bw-footer-finish')?.addEventListener('click', () => {
      callbacks.audio.playSfx('click');
      callbacks.onComplete();
    });
  }

  function startApplyChallenge(): void {
    phase = 'apply';
    collectedCount = 0;
    charge = 0;
    lastMilestone = 0;
    bx = 420;
    by = 205;
    bvx = 0;
    bvy = 0;
    targetX = bx;
    targetY = by;
    scraps = createScraps(true);
    setSpeaker(
      'brooks',
      `Challenge time! Move ${CHALLENGE_GOAL} paper scraps into the glowing Collection Zone—without touching them with your hands. Decide how much to charge the balloon on the wool and how close to fly!`
    );
    updatePhaseUi();
  }

  function dischargeBalloon(withSound = true): void {
    const wasCharged = charge >= 8;
    charge = 0;
    lastMilestone = 0;
    groundFlash = 1;
    scraps.forEach((s) => {
      if (s.stuck) {
        s.stuck = false;
        s.vx = (Math.random() - 0.5) * 40;
        s.vy = 20;
      }
    });
    if (withSound) {
      callbacks.audio.playSfx('blip', wasCharged ? 'Balloon discharged to Neutral (0)' : 'Balloon is already neutral');
    }
    const readout = footerRightEl.querySelector('#bw-charge-readout');
    if (readout) readout.textContent = 'Charge: Neutral (0%)';
  }

  function resetExperiment(): void {
    callbacks.audio.playSfx('click', 'Experiment reset');
    charge = 0;
    lastMilestone = 0;
    bx = 465;
    by = 225;
    bvx = 0;
    bvy = 0;
    targetX = bx;
    targetY = by;
    electrons.length = 0;
    sparks.length = 0;
    if (phase === 'apply') {
      collectedCount = 0;
      scraps = createScraps(true);
      setSpeaker(
        'brooks',
        `Challenge reset! Charge the balloon on the wool cloth and carry ${CHALLENGE_GOAL} paper scraps into the glowing Collection Zone.`
      );
      updatePhaseUi();
      return;
    }
    if (phase === 'complete') {
      scraps = createScraps(false);
      setSpeaker(
        'nova',
        'Workbench reset! Compare an uncharged balloon with a strongly charged balloon, or inspect charge redistribution in Science View.'
      );
      updatePhaseUi();
      return;
    }
    phase = 'discover';
    testedUnchargedNearPaper = false;
    hasRubbedOnce = false;
    hasAttractedPaper = false;
    collectedCount = 0;
    scraps = createScraps(false);
    setSpeaker(
      'nova',
      'Experiment reset! First, drag the uncharged balloon near the paper scraps on the right to observe what happens.'
    );
    updatePhaseUi();
  }

  // Wire buttons
  sciToggleBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    callbacks.audio.playSfx('click', scienceView ? 'Science View enabled' : 'Science View hidden');
    syncSciToggleUi();
  });

  dischargeBtn.addEventListener('click', () => dischargeBalloon(true));
  resetBtn.addEventListener('click', () => resetExperiment());

  kbdToggleBtn.addEventListener('click', () => {
    showMovePad = !showMovePad;
    kbdPadEl.classList.toggle('visible', showMovePad);
    kbdToggleBtn.setAttribute('aria-pressed', String(showMovePad));
    callbacks.audio.playSfx('click');
  });

  // Accessible D-pad hold handlers
  kbdPadEl.querySelectorAll<HTMLButtonElement>('[data-pad]').forEach((btn) => {
    const dir = btn.dataset.pad;
    const setDir = (active: boolean) => {
      if (!active) {
        padDir.dx = 0;
        padDir.dy = 0;
        return;
      }
      if (dir === 'left') padDir.dx = -1;
      if (dir === 'right') padDir.dx = 1;
      if (dir === 'up') padDir.dy = -1;
      if (dir === 'down') padDir.dy = 1;
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      setDir(true);
    });
    btn.addEventListener('pointerup', () => setDir(false));
    btn.addEventListener('pointerleave', () => setDir(false));
    btn.addEventListener('pointercancel', () => setDir(false));
  });

  // Coordinate mapping between canvas CSS pixels and virtual workbench (VW x VH)
  let viewScale = 1;
  let viewOffX = 0;
  let viewOffY = 0;
  let canvasCssW = VW;
  let canvasCssH = VH;

  function resizeCanvas(): void {
    const rect = stageWrap.getBoundingClientRect();
    const cw = Math.max(320, rect.width);
    const ch = Math.max(220, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasCssW = cw;
    canvasCssH = ch;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    viewScale = Math.min(cw / VW, ch / VH);
    viewOffX = (cw - VW * viewScale) * 0.5;
    viewOffY = (ch - VH * viewScale) * 0.5;
  }

  function clientToVirtual(clientX: number, clientY: number): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    return {
      x: (cx - viewOffX) / viewScale,
      y: (cy - viewOffY) / viewScale,
    };
  }

  function hitBalloon(vx: number, vy: number): boolean {
    const dx = (vx - bx) / 84;
    const dy = (vy - by) / 96;
    return dx * dx + dy * dy <= 1.25;
  }

  canvas.addEventListener('pointerdown', (e) => {
    const pt = clientToVirtual(e.clientX, e.clientY);
    if (hitBalloon(pt.x, pt.y)) {
      dragActive = true;
      dragPointerId = e.pointerId;
      dragOffsetX = bx - pt.x;
      dragOffsetY = by - pt.y;
      targetX = bx;
      targetY = by;
      balloonSquash = 0.14;
      canvas.classList.add('dragging');
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic pointer capture failure
      }
      callbacks.audio.playSfx('click');
      return;
    }

    // If student clicks directly on a paper scrap during the Apply Challenge, gently remind them!
    const clickedPaper = scraps.some(
      (s) => !s.collected && Math.hypot(pt.x - s.x, pt.y - s.y) < 42
    );
    if (clickedPaper) {
      callbacks.audio.playSfx('blip');
      setSpeaker(
        phase === 'apply' ? 'brooks' : 'nova',
        phase === 'apply'
          ? 'Hands off the paper scraps! Pick up the balloon, charge it on the wool, and use electrostatic attraction to lift them!'
          : 'Pick up and drag the red balloon instead—let’s see how the balloon interacts with the wool and paper!'
      );
      return;
    }

    // Clicking the grounding post discharges the balloon
    if (Math.hypot(pt.x - GROUND_X, pt.y - GROUND_Y) < 48) {
      dischargeBalloon(true);
      return;
    }

    // Convenient grab: if clicking open space near the balloon, smoothly glide and grab
    dragActive = true;
    dragPointerId = e.pointerId;
    dragOffsetX = 0;
    dragOffsetY = 0;
    targetX = clamp(pt.x, 82, VW - 82);
    targetY = clamp(pt.y, 95, VH - 108);
    canvas.classList.add('dragging');
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic pointer capture failure
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragActive || e.pointerId !== dragPointerId) return;
    const pt = clientToVirtual(e.clientX, e.clientY);
    targetX = clamp(pt.x + dragOffsetX, 82, VW - 82);
    targetY = clamp(pt.y + dragOffsetY, 95, VH - 108);
  });

  const endDrag = (e: PointerEvent) => {
    if (!dragActive || e.pointerId !== dragPointerId) return;
    dragActive = false;
    dragPointerId = null;
    canvas.classList.remove('dragging');
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Keyboard controls (Arrow keys / WASD to move balloon, V for Science View, D for discharge, R for reset)
  const onKeyDown = (e: KeyboardEvent) => {
    if (!bodyEl.isConnected) return;
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'].includes(k)) {
      if (k === 'd' && !e.shiftKey && !keysDown.has('a') && !keysDown.has('w') && !keysDown.has('s')) {
        // Still allow 'd' for WASD movement!
      }
      keysDown.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
    } else if (k === 'v') {
      scienceView = !scienceView;
      syncSciToggleUi();
      callbacks.audio.playSfx('click');
    } else if (k === 'r') {
      resetExperiment();
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keysDown.delete(e.key.toLowerCase());
  };

  const onResize = () => resizeCanvas();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  function spawnSparkBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 45 + Math.random() * 95;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.25,
        color,
        size: 2.5 + Math.random() * 2.5,
      });
    }
  }

  function spawnElectronTransfer(): void {
    const sx = WOOL_X + (Math.random() - 0.5) * 140;
    const sy = WOOL_Y + (Math.random() - 0.5) * 65;
    const tx = bx + (Math.random() - 0.5) * 68;
    const ty = by + (Math.random() - 0.5) * 68;
    electrons.push({
      x: sx,
      y: sy,
      sx,
      sy,
      cx: (sx + tx) * 0.5 + (Math.random() - 0.5) * 60,
      cy: Math.min(sy, ty) - 45 - Math.random() * 35,
      tx,
      ty,
      t: 0,
      speed: 2.4 + Math.random() * 0.9,
    });
  }

  function stepPhysics(dt: number): void {
    simTime += dt;

    // 1. Balloon movement (pointer drag, keyboard/D-pad, or natural floating)
    let moveX = padDir.dx;
    let moveY = padDir.dy;
    if (keysDown.has('arrowleft') || keysDown.has('a')) moveX -= 1;
    if (keysDown.has('arrowright') || keysDown.has('d')) moveX += 1;
    if (keysDown.has('arrowup') || keysDown.has('w')) moveY -= 1;
    if (keysDown.has('arrowdown') || keysDown.has('s')) moveY += 1;

    if (dragActive) {
      const spring = 18;
      const prevX = bx;
      const prevY = by;
      bx += (targetX - bx) * Math.min(1, spring * dt);
      by += (targetY - by) * Math.min(1, spring * dt);
      bvx = (bx - prevX) / Math.max(dt, 0.008);
      bvy = (by - prevY) / Math.max(dt, 0.008);
    } else if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY) || 1;
      const speed = 380;
      bvx = (moveX / len) * speed;
      bvy = (moveY / len) * speed;
      bx = clamp(bx + bvx * dt, 82, VW - 82);
      by = clamp(by + bvy * dt, 95, VH - 108);
      targetX = bx;
      targetY = by;
    } else {
      // Gentle buoyancy & natural damping when released
      bvx *= Math.pow(0.08, dt);
      bvy *= Math.pow(0.08, dt);
      bx = clamp(bx + bvx * dt, 82, VW - 82);
      by = clamp(by + bvy * dt, 95, VH - 108);
      // Soft ambient float
      by += Math.sin(simTime * 2.1) * 7 * dt;
    }

    const desiredTilt = clamp(bvx * 0.00055, -0.26, 0.26);
    balloonTilt += (desiredTilt - balloonTilt) * Math.min(1, 10 * dt);
    balloonSquash *= Math.pow(0.02, dt);
    woolSquish *= Math.pow(0.04, dt);
    groundFlash = Math.max(0, groundFlash - dt * 2.2);
    collectFlash = Math.max(0, collectFlash - dt * 1.8);

    // Update swaying string from balloon knot
    const knotX = bx - Math.sin(balloonTilt) * 84;
    const knotY = by + Math.cos(balloonTilt) * 84;
    stringNodes[0].x = knotX;
    stringNodes[0].y = knotY;
    for (let i = 1; i < stringNodes.length; i++) {
      const prev = stringNodes[i - 1];
      const cur = stringNodes[i];
      cur.x += Math.sin(simTime * 2.6 + i * 0.7) * 14 * dt - bvx * 0.014 * dt;
      cur.y += 140 * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy) || 1;
      const segLen = 17;
      cur.x = prev.x + (dx / d) * segLen;
      cur.y = prev.y + (dy / d) * segLen;
    }

    // 2. Grounding Post check
    if (charge >= 8 && Math.hypot(bx - GROUND_X, by - (GROUND_Y - 30)) < 78) {
      dischargeBalloon(true);
      spawnSparkBurst(GROUND_X, GROUND_Y - 22, '#38e0f5', 10);
    }

    // 3. Wool Rubbing Mechanics (Interaction B)
    const distWool = Math.hypot((bx - WOOL_X) / 1.15, (by + 20 - WOOL_Y) / 0.85);
    const touchingWool = distWool < 138;
    if (touchingWool) {
      const moveDist = Math.hypot(bx - lastRubX, by - lastRubY);
      if (moveDist > 1.8) {
        rubAccum += moveDist;
        woolSquish = Math.min(1, woolSquish + moveDist * 0.012);
        balloonSquash = Math.min(0.16, balloonSquash + moveDist * 0.0025);

        if (rubAccum >= 18) {
          const ticks = Math.floor(rubAccum / 18);
          rubAccum -= ticks * 18;
          const prevCharge = charge;
          charge = clamp(charge + ticks * 3.4, 0, 100);

          // Spawn electron transfer particles
          if (charge > prevCharge || Math.random() < 0.35) {
            spawnElectronTransfer();
            if (ticks > 1) spawnElectronTransfer();
          }

          // Throttled tactile rubbing SFX
          const now = performance.now();
          if (now - lastRubSfxMs > 230) {
            lastRubSfxMs = now;
            callbacks.audio.playSfx('rub');
          }

          // Charge milestones
          const milestone = charge >= 95 ? 3 : charge >= 65 ? 2 : charge >= 32 ? 1 : 0;
          if (milestone > lastMilestone) {
            lastMilestone = milestone;
            callbacks.audio.playSfx(
              'spark',
              milestone === 3
                ? 'Balloon fully charged! Net Negative (−6)'
                : 'Electrons transferring from wool to balloon!'
            );
            spawnSparkBurst(bx, by + 35, '#38e0f5', 8);
          }

          // Update readout
          const readout = footerRightEl.querySelector('#bw-charge-readout');
          if (readout) {
            readout.textContent = `Charge: Negative (${Math.round(charge)}%)`;
          }

          // Coaching transition during Experiment phase
          if (phase === 'experiment' && !hasRubbedOnce && charge >= 30) {
            hasRubbedOnce = true;
            setSpeaker(
              'nova',
              'Awesome! You’re transferring negative electrons (−) from the wool onto the balloon! Keep rubbing for even stronger charge, then drag the balloon near the paper scraps!'
            );
            updatePhaseUi();
          }
        }
      }
    }
    lastRubX = bx;
    lastRubY = by;

    // 4. Discover step check: bringing uncharged balloon near paper scraps
    if (phase === 'discover' && charge < 8 && !testedUnchargedNearPaper) {
      const nearAnyPaper = scraps.some((s) => Math.hypot(bx - s.x, by - s.y) < 165);
      if (nearAnyPaper) {
        testedUnchargedNearPaper = true;
        callbacks.audio.playSfx('blip');
        setSpeaker(
          'nova',
          'Notice that! The uncharged balloon doesn’t lift the paper scraps at all—both are electrically neutral. Click “Make a Prediction” when you’re ready!'
        );
        updatePhaseUi();
      }
    }

    // 5. Dynamic Paper Scrap Physics (Interaction C)
    const q = charge / 100;
    const isCharged = q >= 0.08;
    const maxRange = isCharged ? 135 + q * 245 : 0;
    let stuckCount = scraps.filter((s) => s.stuck && !s.collected).length;
    const balloonSpeed = Math.hypot(bvx, bvy);

    for (const s of scraps) {
      if (s.collected) {
        // Gently settle inside the Collection Zone tray
        s.x += (s.collectSlotX - s.x) * Math.min(1, 7 * dt);
        s.y += (s.collectSlotY - s.y) * Math.min(1, 7 * dt);
        s.angle += (s.restAngle * 0.5 - s.angle) * Math.min(1, 6 * dt);
        s.polarization *= Math.pow(0.05, dt);
        continue;
      }

      // Check Apply Challenge collection zone capture!
      if (phase === 'apply' && (s.stuck || s.y < s.restY - 22)) {
        const nx = (s.x - COLLECT_X) / COLLECT_RX;
        const ny = (s.y - COLLECT_Y) / COLLECT_RY;
        if (nx * nx + ny * ny <= 1.05) {
          s.collected = true;
          s.stuck = false;
          collectedCount++;
          collectFlash = 1;
          spawnSparkBurst(s.x, s.y, '#42e89d', 14);
          callbacks.audio.playSfx('spark', `Paper scrap delivered! (${collectedCount}/${CHALLENGE_GOAL})`);
          if (collectedCount >= CHALLENGE_GOAL) {
            phase = 'apply_explain';
            setSpeaker(
              'brooks',
              'Outstanding electrostatic delivery! Now explain the science: why did the neutral paper scraps lift and follow the charged balloon into the zone?'
            );
          } else {
            setSpeaker(
              'brooks',
              `Nice capture! That’s ${collectedCount} of ${CHALLENGE_GOAL} paper scraps delivered using electrostatic attraction!`
            );
          }
          updatePhaseUi();
          continue;
        }
      }

      if (s.stuck) {
        // Detach if discharged or shaken very violently
        if (!isCharged || q < 0.16 || balloonSpeed > 1550) {
          s.stuck = false;
          s.vx = bvx * 0.18 + (Math.random() - 0.5) * 45;
          s.vy = 25;
        } else {
          const targetSX = bx + s.stuckOffX;
          const targetSY = by + s.stuckOffY;
          s.x += (targetSX - s.x) * Math.min(1, 22 * dt);
          s.y += (targetSY - s.y) * Math.min(1, 22 * dt);
          const dx = s.x - bx;
          const dy = s.y - by;
          const d = Math.hypot(dx, dy) || 1;
          s.polDirX = dx / d;
          s.polDirY = dy / d;
          s.polarization += (1 - s.polarization) * Math.min(1, 10 * dt);
          s.angle = Math.atan2(dy, dx) + Math.PI * 0.5 + Math.sin(simTime * 6 + s.flutterPhase) * 0.08;
          continue;
        }
      }

      // Compute vector from balloon bottom-center to scrap
      const anchorX = bx;
      const anchorY = by + 22;
      const dx = s.x - anchorX;
      const dy = s.y - anchorY;
      const dist = Math.hypot(dx, dy) || 1;

      if (isCharged && dist < maxRange) {
        const proximity = 1 - dist / maxRange;
        const strength = q * Math.pow(proximity, 1.55);
        s.polDirX = dx / dist;
        s.polDirY = dy / dist;
        const targetPol = clamp(strength * 2.8, 0, 1);
        s.polarization += (targetPol - s.polarization) * Math.min(1, 8 * dt);

        if (strength > 0.07) {
          // Subtle shiver / tilt toward balloon
          const flutter = Math.sin(simTime * 15 + s.flutterPhase) * strength * 12;
          s.angularVel += (Math.atan2(-dy, -dx) * 0.15 - s.angle) * strength * 4 * dt;

          // Lift & accelerate toward balloon when strong enough
          if (strength > 0.19) {
            const pull = (strength - 0.16) * 1450;
            s.vx += (-dx / dist) * pull * dt + flutter * dt * 8;
            s.vy += (-dy / dist) * pull * dt - 65 * strength * dt;

            // Stick when close enough to the balloon surface
            if (dist < 84 && q >= 0.22 && stuckCount < 5) {
              s.stuck = true;
              stuckCount++;
              const stickAng = Math.atan2(s.y - by, s.x - bx);
              s.stuckOffX = Math.cos(stickAng) * 66;
              s.stuckOffY = Math.sin(stickAng) * 72;
              const now = performance.now();
              if (now - lastFlutterSfxMs > 180) {
                lastFlutterSfxMs = now;
                callbacks.audio.playSfx('flutter');
              }

              // Trigger Observe milestone during guided experiment!
              if (phase === 'experiment' && !hasAttractedPaper) {
                hasAttractedPaper = true;
                phase = 'observe';
                callbacks.onUnlockJournal(
                  ['charge_redistribution'],
                  ['neutral_polarization'],
                  ['disc_balloon_experiment']
                );
                callbacks.onSetMastery('neutral_polarization', 'practiced');
                setSpeaker(
                  'nova',
                  'WHOA! Look at the neutral paper scraps lifting and sticking to the charged balloon! Try moving closer and farther—or click Science View to see why!'
                );
                updatePhaseUi();
              }
            }
          }
        }
      } else {
        s.polarization *= Math.pow(0.08, dt);
      }

      // Gravity & realistic paper-flutter air drag back to tabletop
      const onTable = s.y >= s.restY - 1;
      if (!onTable) {
        s.vy += 260 * dt; // gentle lightweight gravity
        s.vx += Math.sin(simTime * 6 + s.flutterPhase) * 35 * dt; // leaf-like flutter sway
        s.vx *= Math.pow(0.22, dt);
        s.vy *= Math.pow(0.35, dt);
      } else {
        s.vx *= Math.pow(0.01, dt);
        s.vy = Math.min(0, s.vy);
        s.angle += (s.restAngle - s.angle) * Math.min(1, 6 * dt);
      }

      s.x = clamp(s.x + s.vx * dt, 100, VW - 70);
      s.y = clamp(s.y + s.vy * dt, 90, s.restY);
      s.angle += s.angularVel * dt;
      s.angularVel *= Math.pow(0.1, dt);
    }

    // 6. Update electron transfer particles
    for (let i = electrons.length - 1; i >= 0; i--) {
      const p = electrons[i];
      p.t += p.speed * dt;
      if (p.t >= 1) {
        electrons.splice(i, 1);
        continue;
      }
      const u = 1 - p.t;
      p.x = u * u * p.sx + 2 * u * p.t * p.cx + p.t * p.t * bx;
      p.y = u * u * p.sy + 2 * u * p.t * p.cy + p.t * p.t * by;
    }

    // 7. Update spark bursts
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 120 * dt;
    }

    // 8. Update ambient dust motes
    for (const m of dustMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < 30) {
        m.y = 420;
        m.x = 240 + Math.random() * 640;
      }
    }
  }

  function drawChargeSymbol(x: number, y: number, sign: '+' | '−', radius = 9, glow = false): void {
    ctx.save();
    if (glow) {
      ctx.shadowColor = sign === '−' ? '#38e0f5' : '#ffb742';
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = sign === '−' ? '#0d3b5c' : '#5c310d';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = sign === '−' ? '#38e0f5' : '#ffb742';
    ctx.stroke();

    ctx.fillStyle = sign === '−' ? '#d4f7ff' : '#fff0c7';
    ctx.font = `700 ${Math.round(radius * 1.45)}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sign, x, y + 0.5);
    ctx.restore();
  }

  function drawPillLabel(
    x: number,
    y: number,
    text: string,
    borderColor: string,
    textColor: string
  ): void {
    ctx.save();
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    const tw = ctx.measureText(text).width;
    const pw = tw + 20;
    const ph = 24;
    ctx.fillStyle = 'rgba(7, 21, 38, 0.9)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - pw * 0.5, y - ph * 0.5, pw, ph, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function render(): void {
    ctx.clearRect(0, 0, canvasCssW, canvasCssH);

    // 1. Full-bleed Workbench Background (cover fit)
    if (bgImg.complete && bgImg.naturalWidth > 0) {
      const bgScale = Math.max(canvasCssW / bgImg.naturalWidth, canvasCssH / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * bgScale;
      const dh = bgImg.naturalHeight * bgScale;
      ctx.drawImage(bgImg, (canvasCssW - dw) * 0.5, (canvasCssH - dh) * 0.5, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, canvasCssH);
      grad.addColorStop(0, '#091b2f');
      grad.addColorStop(1, '#102d47');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasCssW, canvasCssH);
    }

    // Enter virtual workbench coordinate space (1120 x 540)
    ctx.save();
    ctx.translate(viewOffX, viewOffY);
    ctx.scale(viewScale, viewScale);

    // Subtle overhead warm spotlight beam + drifting dust motes
    const spotGrad = ctx.createRadialGradient(560, 110, 20, 560, 320, 440);
    spotGrad.addColorStop(0, 'rgba(255, 224, 155, 0.13)');
    spotGrad.addColorStop(0.55, 'rgba(56, 224, 245, 0.04)');
    spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(0, 0, VW, VH);

    for (const m of dustMotes) {
      ctx.fillStyle = `rgba(210, 242, 255, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Grounding Post (far left edge of bench)
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(GROUND_X, GROUND_Y + 28, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = groundFlash > 0 ? '#38e0f5' : '#244b6b';
    ctx.strokeStyle = groundFlash > 0 ? '#ffffff' : '#65c4db';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(GROUND_X - 18, GROUND_Y + 8, 36, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c88346';
    ctx.strokeStyle = '#ffd27d';
    ctx.beginPath();
    ctx.roundRect(GROUND_X - 6, GROUND_Y - 30, 12, 40, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(GROUND_X, GROUND_Y - 34, 11, 0, Math.PI * 2);
    ctx.fillStyle = groundFlash > 0 ? '#9ceeff' : '#e09b57';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9ceeff';
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GROUND', GROUND_X, GROUND_Y + 46);
    ctx.restore();

    // 3. Wool Cloth on Left
    const transferredE = Math.round((charge / 100) * 6);
    ctx.save();
    ctx.translate(WOOL_X, WOOL_Y);
    const wScaleX = 1 + woolSquish * 0.05;
    const wScaleY = 1 - woolSquish * 0.04;
    ctx.scale(wScaleX, wScaleY);
    // Soft grounded shadow
    ctx.fillStyle = 'rgba(3, 10, 20, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 56, 118, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    // Subtle pulse cue during Experiment / Apply when uncharged
    if ((phase === 'experiment' || phase === 'apply') && charge < 30) {
      const pulse = 0.55 + Math.sin(simTime * 4.5) * 0.35;
      ctx.strokeStyle = `rgba(255, 183, 66, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(0, 14, 126, 72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (woolImg.complete && woolImg.naturalWidth > 0) {
      ctx.drawImage(woolImg, -WOOL_W * 0.5, -WOOL_H * 0.52, WOOL_W, WOOL_H);
    } else {
      ctx.fillStyle = '#7e4e8a';
      ctx.beginPath();
      ctx.roundRect(-100, -45, 200, 90, 18);
      ctx.fill();
    }
    ctx.restore();

    // Wool label
    drawPillLabel(
      WOOL_X,
      WOOL_Y + 94,
      scienceView
        ? transferredE > 0
          ? `WOOL CLOTH • NET POSITIVE (+${transferredE})`
          : 'WOOL CLOTH • NEUTRAL (0)'
        : 'WOOL CLOTH (RUB HERE)',
      transferredE > 0 && scienceView ? '#ffb742' : 'rgba(216, 180, 254, 0.65)',
      transferredE > 0 && scienceView ? '#ffd27d' : '#eef7ff'
    );

    // 4. Collection Zone Tray (during Apply & Apply Explain)
    if (phase === 'apply' || phase === 'apply_explain') {
      ctx.save();
      const pulse = 0.65 + Math.sin(simTime * 4) * 0.25;
      const trayGrad = ctx.createRadialGradient(
        COLLECT_X,
        COLLECT_Y,
        10,
        COLLECT_X,
        COLLECT_Y,
        COLLECT_RX
      );
      trayGrad.addColorStop(
        0,
        collectFlash > 0 ? 'rgba(66, 232, 157, 0.45)' : 'rgba(66, 232, 157, 0.22)'
      );
      trayGrad.addColorStop(1, 'rgba(14, 52, 72, 0.08)');
      ctx.fillStyle = trayGrad;
      ctx.beginPath();
      ctx.ellipse(COLLECT_X, COLLECT_Y, COLLECT_RX, COLLECT_RY, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 3;
      ctx.strokeStyle =
        collectFlash > 0 ? '#ffffff' : `rgba(66, 232, 157, ${pulse})`;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -simTime * 28;
      ctx.beginPath();
      ctx.ellipse(COLLECT_X, COLLECT_Y, COLLECT_RX, COLLECT_RY, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      drawPillLabel(
        COLLECT_X,
        COLLECT_Y + 84,
        `COLLECTION ZONE • ${collectedCount} / ${CHALLENGE_GOAL} COLLECTED`,
        '#42e89d',
        '#d7ffec'
      );
      ctx.restore();
    }

    // 5. Paper Scraps on Right (unstuck & collected drawn before balloon; stuck drawn in front of balloon!)
    const drawPaperScrap = (s: PaperScrap) => {
      // Drop shadow on tabletop
      const heightOffTable = Math.max(0, s.restY - s.y);
      const shadowScale = clamp(1 - heightOffTable / 320, 0.35, 1);
      ctx.fillStyle = `rgba(3, 10, 20, ${0.38 * shadowScale})`;
      ctx.beginPath();
      ctx.ellipse(s.x, s.restY + 14, 24 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Attraction force dashed line in Science View when polarized
      if (scienceView && s.polarization > 0.25 && !s.collected) {
        ctx.save();
        ctx.strokeStyle = `rgba(66, 232, 157, ${0.35 + s.polarization * 0.55})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(bx, by + 25);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Draw paper scrap sprite
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      if (paperImg.complete && paperImg.naturalWidth > 0) {
        ctx.drawImage(
          paperImg,
          s.frame * 256,
          0,
          256,
          256,
          -s.size * 0.5,
          -s.size * 0.5,
          s.size,
          s.size
        );
      } else {
        ctx.fillStyle = '#f5eedc';
        ctx.fillRect(-20, -14, 40, 28);
      }
      ctx.restore();

      // Science View overlay inside each paper scrap:
      // Protons (+) stay FIXED; only electrons (−) shift slightly away from the negative balloon!
      if (scienceView) {
        const shift = s.polarization * 12;
        const perpX = -s.polDirY;
        const perpY = s.polDirX;
        // Subtle near/far polarization tint
        if (s.polarization > 0.2 && !s.collected) {
          ctx.save();
          ctx.fillStyle = `rgba(255, 183, 66, ${0.22 * s.polarization})`;
          ctx.beginPath();
          ctx.arc(s.x - s.polDirX * 10, s.y - s.polDirY * 10, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(56, 224, 245, ${0.22 * s.polarization})`;
          ctx.beginPath();
          ctx.arc(s.x + s.polDirX * 12, s.y + s.polDirY * 12, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        // 2 Fixed protons (+)
        drawChargeSymbol(s.x - s.polDirX * 6 + perpX * 8, s.y - s.polDirY * 6 + perpY * 8, '+', 6.5);
        drawChargeSymbol(s.x - s.polDirX * 6 - perpX * 8, s.y - s.polDirY * 6 - perpY * 8, '+', 6.5);
        // 2 Mobile electrons (−) that shift away when polarized
        drawChargeSymbol(
          s.x + s.polDirX * (5 + shift) + perpX * 8,
          s.y + s.polDirY * (5 + shift) + perpY * 8,
          '−',
          6.5,
          s.polarization > 0.3
        );
        drawChargeSymbol(
          s.x + s.polDirX * (5 + shift) - perpX * 8,
          s.y + s.polDirY * (5 + shift) - perpY * 8,
          '−',
          6.5,
          s.polarization > 0.3
        );
      }
    };

    for (const s of scraps) {
      if (!s.stuck) drawPaperScrap(s);
    }

    // Paper cluster label
    const anyPolarized = scraps.some((s) => !s.collected && s.polarization > 0.28);
    drawPillLabel(
      855,
      504,
      scienceView
        ? anyPolarized
          ? 'PAPER SCRAPS • NEUTRAL OVERALL (POLARIZED + NEAR | − FAR)'
          : 'PAPER SCRAPS • NEUTRAL (EQUAL + AND −)'
        : 'NEUTRAL PAPER SCRAPS',
      anyPolarized && scienceView ? '#42e89d' : 'rgba(56, 224, 245, 0.5)',
      anyPolarized && scienceView ? '#d7ffec' : '#eef7ff'
    );

    // Science View charges on Wool Cloth
    if (scienceView) {
      const woolSlots = [
        { x: -66, y: -16 },
        { x: -22, y: -22 },
        { x: 24, y: -18 },
        { x: 68, y: -12 },
        { x: -42, y: 22 },
        { x: 34, y: 24 },
      ];
      const remainingWoolE = Math.max(0, 6 - transferredE);
      woolSlots.forEach((slot, idx) => {
        // Fixed protons (+)
        drawChargeSymbol(WOOL_X + slot.x - 9, WOOL_Y + slot.y, '+', 8.5, transferredE > 0);
        // Remaining electrons (−)
        if (idx < remainingWoolE) {
          drawChargeSymbol(WOOL_X + slot.x + 11, WOOL_Y + slot.y + 4, '−', 8.5);
        }
      });
    }

    // 6. Balloon Drop Shadow on Tabletop
    const bHeight = clamp(460 - by, 40, 380);
    const bShadowScale = clamp(1 - bHeight / 520, 0.35, 0.95);
    ctx.fillStyle = `rgba(3, 10, 20, ${0.42 * bShadowScale})`;
    ctx.beginPath();
    ctx.ellipse(bx, 466, 78 * bShadowScale, 20 * bShadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 7. Balloon String
    ctx.save();
    ctx.strokeStyle = 'rgba(235, 245, 255, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(stringNodes[0].x, stringNodes[0].y);
    for (let i = 1; i < stringNodes.length; i++) {
      ctx.lineTo(stringNodes[i].x, stringNodes[i].y);
    }
    ctx.stroke();
    ctx.restore();

    // 8. Balloon Sprite + Static Electric Aura
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(balloonTilt);
    const sx = 1 + balloonSquash;
    const sy = 1 - balloonSquash * 0.75;
    ctx.scale(sx, sy);

    // Subtle electric static glow around balloon proportional to charge
    if (charge >= 10) {
      const auraAlpha = (charge / 100) * (0.28 + Math.sin(simTime * 7) * 0.08);
      const auraGrad = ctx.createRadialGradient(0, -6, 36, 0, -6, 118);
      auraGrad.addColorStop(0, `rgba(56, 224, 245, ${auraAlpha})`);
      auraGrad.addColorStop(0.65, `rgba(192, 132, 252, ${auraAlpha * 0.55})`);
      auraGrad.addColorStop(1, 'rgba(56, 224, 245, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, -6, 118, 0, Math.PI * 2);
      ctx.fill();
    }

    if (balloonImg.complete && balloonImg.naturalWidth > 0) {
      ctx.drawImage(balloonImg, -104, -106, 208, 208);
    } else {
      ctx.fillStyle = '#e85555';
      ctx.beginPath();
      ctx.ellipse(0, -8, 70, 82, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Science View charges on Balloon
    if (scienceView) {
      const basePairs = [
        { x: -34, y: -38 },
        { x: 18, y: -42 },
        { x: -40, y: 2 },
        { x: 24, y: 0 },
        { x: -24, y: 38 },
        { x: 18, y: 36 },
      ];
      for (const bp of basePairs) {
        drawChargeSymbol(bp.x - 8, bp.y, '+', 7.5);
        drawChargeSymbol(bp.x + 8, bp.y + 3, '−', 7.5);
      }
      // Extra gained electrons (−) glowing around the balloon's outer edge
      const extraSlots = [
        { x: -62, y: -16 },
        { x: 60, y: -18 },
        { x: -54, y: 28 },
        { x: 54, y: 28 },
        { x: 0, y: -74 },
        { x: 0, y: 60 },
      ];
      for (let i = 0; i < transferredE; i++) {
        const es = extraSlots[i];
        drawChargeSymbol(es.x, es.y, '−', 9.5, true);
      }
    }
    ctx.restore();

    // Draw stuck paper scraps in front of the balloon so students clearly see them clinging!
    for (const s of scraps) {
      if (s.stuck) drawPaperScrap(s);
    }

    // Balloon status label above balloon in Science View
    if (scienceView) {
      drawPillLabel(
        bx,
        by - 114,
        transferredE > 0
          ? `BALLOON • NET NEGATIVE (−${transferredE})`
          : 'BALLOON • NEUTRAL (0)',
        transferredE > 0 ? '#38e0f5' : 'rgba(200, 225, 245, 0.5)',
        transferredE > 0 ? '#9ceeff' : '#eef7ff'
      );
    }

    // 9. Animated Electron Transfer Particles (e⁻ leaping from wool to balloon)
    for (const p of electrons) {
      drawChargeSymbol(p.x, p.y, '−', 8.5, true);
    }

    // 10. Spark Particles
    for (const sp of sparks) {
      const a = 1 - sp.life / sp.maxLife;
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 11. Diegetic Subtle Charge Meter (top-left of workbench)
    ctx.save();
    ctx.fillStyle = 'rgba(7, 21, 38, 0.9)';
    ctx.strokeStyle = charge >= 30 ? '#38e0f5' : 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(22, 18, 272, 58, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9ceeff';
    ctx.font = '700 13.5px "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BALLOON CHARGE', 36, 38);

    const statusLabel =
      charge < 8 ? 'NEUTRAL' : charge < 45 ? 'LOW (−)' : charge < 80 ? 'MEDIUM (−)' : 'HIGH (−)';
    ctx.fillStyle = charge < 8 ? '#9ebbd4' : '#38e0f5';
    ctx.textAlign = 'right';
    ctx.fillText(statusLabel, 280, 38);

    // Bar track
    ctx.fillStyle = 'rgba(20, 48, 76, 0.92)';
    ctx.beginPath();
    ctx.roundRect(36, 49, 244, 14, 7);
    ctx.fill();
    if (charge > 0) {
      const barGrad = ctx.createLinearGradient(36, 0, 280, 0);
      barGrad.addColorStop(0, '#38e0f5');
      barGrad.addColorStop(1, '#c084fc');
      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.roundRect(36, 49, Math.max(10, (244 * charge) / 100), 14, 7);
      ctx.fill();
    }
    ctx.restore();

    // 12. Science View Legend Pill (top-right of workbench when Science View is ON)
    if (scienceView) {
      drawPillLabel(
        VW - 235,
        34,
        '(+) Fixed Protons  •  (−) Mobile Electrons  •  Paper Stays Neutral',
        '#38e0f5',
        '#e8f9ff'
      );
    }

    ctx.restore();
  }

  // Initial UI & resize
  setSpeaker('nova', dialogueMsg);
  syncSciToggleUi();
  updatePhaseUi();
  resizeCanvas();

  // Animation loop with clean teardown when modal closes
  let rafId = 0;
  let lastTs = 0;
  const loop = (ts: number) => {
    if (!bodyEl.isConnected) {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      return;
    }
    if (lastTs === 0) lastTs = ts - 16.67;
    const dt = Math.min(0.05, Math.max(0.008, (ts - lastTs) / 1000));
    lastTs = ts;
    stepPhysics(dt);
    render();
    rafId = window.requestAnimationFrame(loop);
  };
  rafId = window.requestAnimationFrame(loop);

  // Guard against accidental orphan rAF
  void rafId;
}
