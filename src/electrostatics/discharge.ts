import { AudioManager } from '../audio';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import { QuestionOrderCache } from '../utils/shuffle';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawRoundRect,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';

export interface DischargeCallbacks {
  audio: AudioManager;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

type StationKey = 'doorknob' | 'lightning' | 'sensor';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface BoltSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

function buildBranchingBolt(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  spread: number,
  branches = true
): BoltSegment[] {
  const segs: BoltSegment[] = [];
  const steps = 11;
  let px = x1;
  let py = y1;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const jitter = i === steps ? 0 : (Math.random() - 0.5) * spread;
    const nx = x1 + (x2 - x1) * t + jitter;
    const ny = y1 + (y2 - y1) * t + (i === steps ? 0 : (Math.random() - 0.5) * 10);
    segs.push({ x1: px, y1: py, x2: nx, y2: ny, width: 4.5 - t * 1.4 });

    if (branches && i >= 2 && i <= steps - 2 && Math.random() < 0.55) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const bLen = 45 + Math.random() * 68;
      let bx = nx;
      let by = ny;
      for (let b = 1; b <= 3; b++) {
        const bnx = bx + side * (bLen * 0.36) + (Math.random() - 0.5) * 20;
        const bny = by + bLen * 0.34;
        segs.push({ x1: bx, y1: by, x2: bnx, y2: bny, width: Math.max(1.2, 2.4 - b * 0.5) });
        bx = bnx;
        by = bny;
      }
    }
    px = nx;
    py = ny;
  }
  return segs;
}

export function mountDischargeInvestigation(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: DischargeCallbacks
): void {
  const labBgImg = getWorkbenchImage('assets/backgrounds/balloon_workbench.png');
  const orderCache = new QuestionOrderCache();
  const handImg = getWorkbenchImage('assets/sprites/human_hand_reach.png');
  const knobImg = getWorkbenchImage('assets/sprites/brass_doorknob.png');
  const carpetImg = getWorkbenchImage('assets/sprites/carpet_strip.png');
  const stormBgImg = getWorkbenchImage('assets/backgrounds/thunderstorm_landscape.png');
  const cloudImg = getWorkbenchImage('assets/sprites/storm_cloud.png');

  // 3-Station flow: 1. Hand/Carpet/Doorknob -> 2. Thunderstorm & Lightning -> 3. Sensor Grounding Apply
  let station: StationKey = 'doorknob';
  let scienceView = false;
  let speaker: 'brooks' | 'nova' = 'brooks';
  let feedback =
    'Station 1 (Simplified Body-Charge Model): Drag the hand back and forth across the textured carpet to build simulated static charge—just like shoes rubbing across dry carpet—then move it toward the brass doorknob!';

  // Station 1: Hand, Carpet & Doorknob physics state
  let handX = 270;
  let handY = 270;
  let draggingHand = false;
  let dragOffX = 0;
  let dragOffY = 0;
  let handCharge = 0; // 0..100
  let lastRubX = handX;
  let doorknobSparkTimer = 0;
  let doorknobSparkBolt: BoltSegment[] = [];
  let doorknobShockCount = 0;
  let doorknobLowChargeTested = false;
  let doorknobExplained = false;

  // Station 2: Thunderstorm & Lightning simulation state
  let cloudSeparation = 35; // 0..100 student-controlled slider
  let cloudHeightKm = 2.4; // 1.2..3.6 km student-controlled slider
  let cloudDriftX = 560;
  let lightningFlash = 0;
  let lightningBolt: BoltSegment[] = [];
  let lightningStrikeCount = 0;
  let stormScenarioName = 'Building Squall';
  let stormExplained = false;
  const rainDrops: RainDrop[] = Array.from({ length: 65 }, (_, i) => ({
    x: (i * 47) % WB_VW,
    y: (i * 83) % WB_VH,
    len: 12 + (i % 4) * 5,
    speed: 320 + (i % 5) * 65,
  }));

  // Station 3: Nexus Sensor Grounding Apply state
  let sensorStep: 'observe' | 'diagnose' | 'solve' | 'done' = 'observe';
  let sensorCharge = 25;
  let sensorSparking = false;
  let sensorGrounded = false;
  let sensorBolt: BoltSegment[] = [];

  let simTime = 0;
  const keysDown = new Set<string>();

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="di-badge">1. DOORKNOB LAB</span>
          <span id="di-obj">Move the hand across the carpet to build charge, then approach the brass doorknob!</span>
        </div>
        <div class="bw-top-actions" id="di-top-actions">
          <button class="sq-btn sq-btn-sm" data-dtab="doorknob" type="button">1. Doorknob Spark</button>
          <button class="sq-btn sq-btn-sm" data-dtab="lightning" type="button">2. Thunderstorm</button>
          <button class="sq-btn sq-btn-sm" data-dtab="sensor" type="button">3. Ground Sensor</button>
          <button class="sq-btn bw-sci-toggle" id="di-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="di-stage">
        <canvas class="bw-canvas" id="di-canvas" role="img" aria-label="Interactive electrical discharge simulation: doorknob spark, thunderstorm lightning, and lab sensor grounding"></canvas>

        <!-- Student-controlled Thunderstorm Variables Panel (visible on Station 2) -->
        <div class="bw-slider-panel" id="di-storm-panel" style="display:none;" aria-label="Thunderstorm simulation controls">
          <div class="bw-slider-group">
            <label class="bw-slider-label" for="di-sep-slider">
              <span>Charge Separation</span>
              <span id="di-sep-val">35%</span>
            </label>
            <input class="bw-slider-input" id="di-sep-slider" type="range" min="0" max="100" step="1" value="35" />
          </div>
          <div class="bw-slider-group">
            <label class="bw-slider-label" for="di-height-slider">
              <span>Cloud Base Height</span>
              <span id="di-height-val">2.4 km</span>
            </label>
            <input class="bw-slider-input" id="di-height-slider" type="range" min="1.2" max="3.6" step="0.1" value="2.4" />
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="sq-btn sq-btn-sm" data-preset="calm" type="button">Calm Cumulus</button>
            <button class="sq-btn sq-btn-sm" data-preset="squall" type="button">Building Squall</button>
            <button class="sq-btn sq-btn-sm" data-preset="supercell" type="button">Severe Supercell</button>
          </div>
        </div>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-brooks" id="di-portrait">${portraitImgHtml('brooks', 'Dr. Amara Brooks')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-brooks" id="di-speaker">Dr. Amara Brooks</div>
          <p class="bw-dialogue-msg" id="di-msg"></p>
          <div class="bw-choices-row" id="di-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="di-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;" id="di-foot-left"></div>
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;" id="di-foot-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#di-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#di-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#di-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#di-obj') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#di-sci') as HTMLButtonElement;
  const stormPanel = bodyEl.querySelector('#di-storm-panel') as HTMLElement;
  const sepSlider = bodyEl.querySelector('#di-sep-slider') as HTMLInputElement;
  const sepValEl = bodyEl.querySelector('#di-sep-val') as HTMLElement;
  const heightSlider = bodyEl.querySelector('#di-height-slider') as HTMLInputElement;
  const heightValEl = bodyEl.querySelector('#di-height-val') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#di-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#di-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#di-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#di-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#di-cta') as HTMLElement;
  const footLeft = footerEl.querySelector('#di-foot-left') as HTMLElement;
  const footRight = footerEl.querySelector('#di-foot-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  // Electric field model: E ∝ ChargeSeparation / CloudHeight
  function computeStormFieldPct(): number {
    // At 75% separation & 1.6 km height => ~100% breakdown threshold
    const raw = (cloudSeparation / Math.max(1.0, cloudHeightKm)) * 2.15;
    return clamp(Math.round(raw), 0, 120);
  }

  function triggerLightningStrike(): void {
    const startX = cloudDriftX + (Math.random() - 0.5) * 140;
    const cloudBottomY = 120 + (3.6 - cloudHeightKm) * 32 + 92;
    const endX = clamp(startX + (Math.random() - 0.5) * 120, 220, 900);
    const groundY = 398;
    lightningBolt = buildBranchingBolt(startX, cloudBottomY, endX, groundY, 54, true);
    lightningFlash = 1.0;
    lightningStrikeCount++;
    // Discharge cloud charge imbalance after strike!
    cloudSeparation = 18;
    sepSlider.value = '18';
    sepValEl.textContent = '18%';
    callbacks.audio.playSfx('spark', 'Lightning strike! Massive cloud-to-ground electrical discharge!');
    callbacks.onUnlockJournal(['electrical_discharge'], ['electrical_discharge'], []);
    callbacks.onSetMastery('electrical_discharge', 'introduced');
    speaker = 'brooks';
    feedback =
      'BOOM—LIGHTNING! When the electric field between the negatively charged cloud base and positively induced ground exceeded the breakdown threshold, charge discharged through the air! Try another storm height or scenario, or explain why lightning occurred!';
    syncUi();
  }

  function addSensorCharge(): void {
    if (sensorGrounded) return;
    sensorCharge = Math.min(100, sensorCharge + 38);
    if (sensorCharge >= 90) {
      sensorSparking = true;
      sensorBolt = buildBranchingBolt(450, 240, 668, 240, 26, false);
      callbacks.audio.playSfx('spark', 'Static discharge jumped across the sensor gap!');
      speaker = 'brooks';
      feedback =
        'ZAP! Just like the doorknob spark and lightning, excess static charge jumped across the gap into our sensitive sensor chip! Now diagnose the cause!';
    } else {
      callbacks.audio.playSfx('blip', `Sensor charge building (${sensorCharge}%)`);
      speaker = 'nova';
      feedback = `Static charge on the metal housing is at ${sensorCharge}%. Build it a bit higher to reach the discharge threshold!`;
    }
    syncUi();
  }

  function syncUi(): void {
    bodyEl.querySelectorAll<HTMLButtonElement>('[data-dtab]').forEach((b) => {
      const key = b.dataset.dtab as StationKey;
      b.classList.toggle('sq-btn-primary', key === station);
      if (key === 'doorknob') b.textContent = `${doorknobShockCount > 0 ? '✓ ' : ''}1. Doorknob`;
      if (key === 'lightning') b.textContent = `${lightningStrikeCount > 0 ? '✓ ' : ''}2. Thunderstorm`;
      if (key === 'sensor') b.textContent = `${sensorGrounded ? '✓ ' : ''}3. Ground Sensor`;
    });

    stormPanel.style.display = station === 'lightning' ? 'flex' : 'none';
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';

    const isBrooks = speaker === 'brooks';
    portraitEl.className = `bw-portrait ${isBrooks ? 'speaker-brooks' : ''}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isBrooks ? 'Dr. Amara Brooks' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isBrooks ? 'speaker-brooks' : ''}`;
    speakerEl.textContent = isBrooks ? 'Dr. Amara Brooks' : 'NOVA';
    msgEl.textContent = feedback;

    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';

    if (station === 'doorknob') {
      badgeEl.textContent = '1. DOORKNOB LAB';
      objEl.textContent =
        handCharge < 55
          ? 'Rub hand on carpet (≥55% charge), then approach the brass doorknob!'
          : 'Charge ready! Move hand close to the brass doorknob!';

      if (doorknobShockCount > 0 && !doorknobExplained) {
        const dkOpts = orderCache.getOrder(
          'dis_doorknob',
          [
            {
              id: 'correct',
              label:
                'Contact &amp; separation (like shoes on carpet) built excess electrons that suddenly discharged to the metal doorknob when close enough.',
            },
            {
              id: 'wrong',
              label: 'The brass doorknob always creates sparks even when your body has zero static charge.',
            },
          ],
          (o) => o.id === 'correct'
        );
        choicesEl.innerHTML = dkOpts
          .map((o) => `<button class="bw-choice-btn" data-dkq="${o.id}" type="button">${o.label}</button>`)
          .join('');
        choicesEl.querySelectorAll<HTMLButtonElement>('[data-dkq]').forEach((b) => {
          b.addEventListener('click', () => {
            if (b.dataset.dkq === 'correct') {
              doorknobExplained = true;
              callbacks.audio.playSfx('hum', 'Static discharge condition verified!');
              callbacks.onUnlockJournal(['electrical_discharge'], ['electrical_discharge'], []);
              callbacks.onSetMastery('electrical_discharge', 'introduced');
              speaker = 'brooks';
              feedback =
                'Scientifically spot-on! Remember: moving the hand here is a simplified model for contact and separation (like shoes on dry carpet). Ready to investigate giant-scale discharge in our Thunderstorm Simulator?';
            } else {
              callbacks.audio.playSfx('error');
              speaker = 'nova';
              feedback =
                'Try moving the hand to the doorknob at 0% charge! Without enough built-up charge imbalance, no spark occurs.';
            }
            syncUi();
          });
        });
      } else if (doorknobExplained) {
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="di-go-storm" type="button">Investigate Thunderstorm ▸</button>`;
        ctaEl.querySelector('#di-go-storm')?.addEventListener('click', () => {
          station = 'lightning';
          scienceView = true;
          speaker = 'brooks';
          feedback =
            'Welcome to the Thunderstorm Simulator! Adjust Charge Separation and Cloud Base Height—or compare storm presets—to discover what conditions trigger lightning!';
          callbacks.audio.playSfx('click');
          syncUi();
        });
      }
    } else if (station === 'lightning') {
      const fieldPct = computeStormFieldPct();
      badgeEl.textContent = '2. THUNDERSTORM';
      objEl.textContent =
        lightningStrikeCount === 0
          ? `E-Field: ${fieldPct}% — Adjust sliders to reach 100% breakdown!`
          : `Lightning struck (${lightningStrikeCount}x)! Compare scenarios or explain below.`;

      if (lightningStrikeCount > 0 && !stormExplained) {
        const stOpts = orderCache.getOrder(
          'dis_storm',
          [
            {
              id: 'correct',
              label: 'Charge separation built a huge electric field with the ground until lightning discharged it.',
            },
            {
              id: 'wrong',
              label: 'Raindrops bumped the sun to make fire fall from the sky.',
            },
          ],
          (o) => o.id === 'correct'
        );
        choicesEl.innerHTML = stOpts
          .map((o) => `<button class="bw-choice-btn" data-stq="${o.id}" type="button">${o.label}</button>`)
          .join('');
        choicesEl.querySelectorAll<HTMLButtonElement>('[data-stq]').forEach((b) => {
          b.addEventListener('click', () => {
            if (b.dataset.stq === 'correct') {
              stormExplained = true;
              callbacks.audio.playSfx('hum', 'Lightning as electrical discharge verified!');
              callbacks.onSetMastery('electrical_discharge', 'practiced');
              speaker = 'brooks';
              feedback =
                'Brilliant explanation! Real lightning involves complex ice-crystal collisions and stepped leaders, but at its core it is a massive electrical discharge! Now apply this to fix our Nexus Lab Sensor!';
            } else {
              callbacks.audio.playSfx('error');
              speaker = 'nova';
              feedback =
                'Toggle Science View and look at the (+) and (−) charges in the cloud and terrain! Lightning happens when charge separation creates a huge electric field that discharges.';
            }
            syncUi();
          });
        });
      } else if (stormExplained) {
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="di-go-sensor" type="button">Apply: Fix Lab Sensor ▸</button>`;
        ctaEl.querySelector('#di-go-sensor')?.addEventListener('click', () => {
          station = 'sensor';
          speaker = 'brooks';
          feedback =
            'Time to apply what you discovered! Build static charge on our glitching lab sensor housing to observe the fault, then diagnose and ground it safely!';
          callbacks.audio.playSfx('click');
          syncUi();
        });
      }
    } else {
      // Station 3: Sensor Grounding Apply
      if (sensorStep === 'observe') {
        badgeEl.textContent = '3. APPLY — OBSERVE FAULT';
        objEl.textContent = 'Build static charge on the sensor housing to observe the discharge fault!';
        ctaEl.innerHTML = sensorSparking
          ? `<button class="sq-btn sq-btn-primary" id="di-s-diag" type="button">Diagnose Fault ▸</button>`
          : `<button class="sq-btn sq-btn-primary" id="di-s-build" type="button">⚡ Build Charge (${sensorCharge}%)</button>`;
        ctaEl.querySelector('#di-s-build')?.addEventListener('click', addSensorCharge);
        ctaEl.querySelector('#di-s-diag')?.addEventListener('click', () => {
          sensorStep = 'diagnose';
          speaker = 'brooks';
          feedback = 'Based on your doorknob and thunderstorm investigations, what caused the sensor chip to glitch?';
          callbacks.audio.playSfx('click');
          syncUi();
        });
      } else if (sensorStep === 'diagnose') {
        badgeEl.textContent = '3. APPLY — DIAGNOSE';
        objEl.textContent = 'Identify the scientific cause of the sensor malfunction!';
        const dgOpts = orderCache.getOrder(
          'dis_diagnose',
          [
            {
              id: 'discharge',
              label:
                'Excess static charge accumulated on the housing and suddenly discharged across the gap into the chip.',
            },
            {
              id: 'protons',
              label: 'The sensor ran out of protons because protons flowed out of the wall.',
            },
          ],
          (o) => o.id === 'discharge'
        );
        choicesEl.innerHTML = dgOpts
          .map((o) => `<button class="bw-choice-btn" data-dg="${o.id}" type="button">${o.label}</button>`)
          .join('');
        choicesEl.querySelectorAll<HTMLButtonElement>('[data-dg]').forEach((b) => {
          b.addEventListener('click', () => {
            if (b.dataset.dg === 'discharge') {
              sensorStep = 'solve';
              callbacks.audio.playSfx('hum');
              speaker = 'brooks';
              feedback = 'Exactly right! Now engineer the safest solution to prevent static buildup on the housing!';
            } else {
              callbacks.audio.playSfx('error');
              speaker = 'nova';
              feedback = 'Remember: protons stay fixed in atoms. Excess electrons accumulated and discharged across the gap!';
            }
            syncUi();
          });
        });
      } else if (sensorStep === 'solve') {
        badgeEl.textContent = '3. APPLY — GROUND SENSOR';
        objEl.textContent = 'Choose the safest engineering solution to dissipate excess static charge!';
        const fxOpts = orderCache.getOrder(
          'dis_solve',
          [
            {
              id: 'ground',
              label: 'Attach a grounded copper discharge strap so excess electrons drain safely to Earth.',
            },
            {
              id: 'wool',
              label: 'Rub the sensor housing with dry wool to add more friction.',
            },
            {
              id: 'plastic',
              label: 'Wrap dry plastic around the housing to trap static charge.',
            },
          ],
          (o) => o.id === 'ground'
        );
        choicesEl.innerHTML = fxOpts
          .map((o) => `<button class="bw-choice-btn" data-fx="${o.id}" type="button">${o.label}</button>`)
          .join('');
        choicesEl.querySelectorAll<HTMLButtonElement>('[data-fx]').forEach((b) => {
          b.addEventListener('click', () => {
            if (b.dataset.fx === 'ground') {
              sensorGrounded = true;
              sensorSparking = false;
              sensorCharge = 0;
              sensorStep = 'done';
              callbacks.audio.playSfx('powerup', 'Electrostatic sensor safely grounded!');
              callbacks.onUnlockJournal(
                ['electrical_discharge'],
                ['electrical_discharge'],
                ['disc_static_discharge']
              );
              callbacks.onSetMastery('electrical_discharge', 'mastered');
              speaker = 'brooks';
              feedback =
                'Brilliant engineering! The grounded copper strap drains excess electrons harmlessly to Earth before a spark can form! Ready for the Final Electrostatic Challenge?';
            } else {
              callbacks.audio.playSfx('error');
              speaker = 'nova';
              feedback =
                b.dataset.fx === 'wool'
                  ? 'Rubbing with wool transfers even MORE electrons through friction!'
                  : 'Plastic is an insulator and traps static charge—we need a conducting grounding path!';
            }
            syncUi();
          });
        });
      } else {
        badgeEl.textContent = '✓ DISCHARGE LAB MASTERED';
        objEl.textContent = 'Sensor grounded and all discharge investigations complete!';
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="di-fin" type="button">Final Challenge ▸</button>`;
        ctaEl.querySelector('#di-fin')?.addEventListener('click', () => callbacks.onComplete());
      }
    }

    // Footer controls tailored to active station
    if (station === 'doorknob') {
      footLeft.innerHTML = `
        <button class="sq-btn sq-btn-sm" id="di-dk-rub" type="button">⚡ Rub Across Carpet (+25%)</button>
        <button class="sq-btn sq-btn-sm" id="di-dk-clear" type="button">Discharge to 0%</button>
        <span style="font-size:13px; color:#9ebbd4;">Drag hand or use Arrow / WASD keys</span>
      `;
      footLeft.querySelector('#di-dk-rub')?.addEventListener('click', () => {
        handX = 360;
        handY = 398;
        handCharge = clamp(handCharge + 25, 0, 100);
        callbacks.audio.playSfx('rub', `Charge built to ${Math.round(handCharge)}%`);
        syncUi();
      });
      footLeft.querySelector('#di-dk-clear')?.addEventListener('click', () => {
        handCharge = 0;
        handX = 270;
        handY = 270;
        callbacks.audio.playSfx('blip', 'Charge reset to 0%');
        syncUi();
      });
    } else if (station === 'lightning') {
      footLeft.innerHTML = `
        <button class="sq-btn sq-btn-sm" id="di-st-reset" type="button">↻ Reset Storm Trial</button>
        <span style="font-size:13px; color:#9ebbd4;">Simplified model: real lightning involves complex ice collisions &amp; stepped leaders.</span>
      `;
      footLeft.querySelector('#di-st-reset')?.addEventListener('click', () => {
        cloudSeparation = 30;
        cloudHeightKm = 2.4;
        sepSlider.value = '30';
        sepValEl.textContent = '30%';
        heightSlider.value = '2.4';
        heightValEl.textContent = '2.4 km';
        stormScenarioName = 'Custom Trial';
        lightningFlash = 0;
        callbacks.audio.playSfx('click', 'Storm trial reset');
        syncUi();
      });
    } else {
      footLeft.innerHTML = `
        <button class="sq-btn sq-btn-sm" id="di-s-reset" type="button">↻ Reset Sensor</button>
      `;
      footLeft.querySelector('#di-s-reset')?.addEventListener('click', () => {
        sensorStep = 'observe';
        sensorCharge = 25;
        sensorSparking = false;
        sensorGrounded = false;
        speaker = 'brooks';
        feedback = 'Sensor reset! Build static charge on the housing to observe the discharge fault.';
        callbacks.audio.playSfx('click');
        syncUi();
      });
    }

    footRight.innerHTML = `
      <span style="font-size:14px; color:#ffd27d; font-weight:700;">
        ${
          station === 'doorknob'
            ? `Charge: ${Math.round(handCharge)}%`
            : station === 'lightning'
            ? `E-Field: ${computeStormFieldPct()}%`
            : sensorGrounded
            ? '● GROUNDED & SAFE'
            : `Sensor Charge: ${sensorCharge}%`
        }
      </span>
      ${
        sensorGrounded
          ? `<button class="sq-btn sq-btn-success sq-btn-sm" id="di-foot-fin" type="button">Final Challenge ▸</button>`
          : ''
      }
    `;
    footRight.querySelector('#di-foot-fin')?.addEventListener('click', () => callbacks.onComplete());
  }

  // Station tabs
  bodyEl.querySelectorAll<HTMLButtonElement>('[data-dtab]').forEach((b) => {
    b.addEventListener('click', () => {
      station = b.dataset.dtab as StationKey;
      callbacks.audio.playSfx('click');
      if (station === 'doorknob') {
        speaker = 'brooks';
        feedback =
          'Drag the hand across the textured carpet to build static charge (a simplified model of shoes on carpet), then move it near the brass doorknob!';
      } else if (station === 'lightning') {
        speaker = 'brooks';
        feedback =
          'Adjust Charge Separation and Cloud Base Height—or select a storm preset—to observe how the electric field builds until lightning discharges!';
      } else {
        speaker = 'brooks';
        feedback =
          sensorGrounded
            ? 'The electrostatic sensor is safely grounded and online!'
            : 'Apply what you learned from doorknob sparks and lightning to diagnose and ground our lab sensor!';
      }
      syncUi();
    });
  });

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    callbacks.audio.playSfx('click', scienceView ? 'Science View enabled' : 'Science View hidden');
    syncUi();
  });

  // Thunderstorm sliders & presets
  const checkStormThreshold = () => {
    const field = computeStormFieldPct();
    if (field >= 100 && lightningFlash <= 0.05) {
      triggerLightningStrike();
    } else {
      const readout = footRight.querySelector('span');
      if (readout && station === 'lightning') readout.textContent = `E-Field: ${field}%`;
      if (station === 'lightning' && lightningStrikeCount === 0) {
        objEl.textContent = `Electric Field: ${field}% — Increase Charge Separation or lower Cloud Height to reach 100% breakdown!`;
      }
    }
  };

  sepSlider.addEventListener('input', () => {
    cloudSeparation = Number(sepSlider.value);
    sepValEl.textContent = `${cloudSeparation}%`;
    stormScenarioName = 'Custom Trial';
    checkStormThreshold();
  });

  heightSlider.addEventListener('input', () => {
    cloudHeightKm = Number(heightSlider.value);
    heightValEl.textContent = `${cloudHeightKm.toFixed(1)} km`;
    stormScenarioName = 'Custom Trial';
    checkStormThreshold();
  });

  stormPanel.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.preset;
      callbacks.audio.playSfx('click');
      if (p === 'calm') {
        stormScenarioName = 'Calm Cumulus';
        cloudSeparation = 22;
        cloudHeightKm = 3.2;
        speaker = 'nova';
        feedback =
          'Calm Cumulus: high cloud base (3.2 km) and low charge separation (22%). The electric field stays weak—no lightning!';
      } else if (p === 'squall') {
        stormScenarioName = 'Building Squall';
        cloudSeparation = 62;
        cloudHeightKm = 2.0;
        speaker = 'nova';
        feedback =
          'Building Squall: charge separation is climbing (62%) and the cloud base is lower (2.0 km). Nudge either variable slightly to cross the 100% breakdown threshold!';
      } else {
        stormScenarioName = 'Severe Supercell';
        cloudSeparation = 92;
        cloudHeightKm = 1.4;
      }
      sepSlider.value = String(cloudSeparation);
      sepValEl.textContent = `${cloudSeparation}%`;
      heightSlider.value = String(cloudHeightKm);
      heightValEl.textContent = `${cloudHeightKm.toFixed(1)} km`;
      syncUi();
      checkStormThreshold();
    });
  });

  // Pointer interaction on canvas
  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (station === 'doorknob') {
      if (Math.hypot(pt.x - handX, pt.y - handY) < 135) {
        draggingHand = true;
        dragOffX = handX - pt.x;
        dragOffY = handY - pt.y;
        lastRubX = handX;
        canvas.classList.add('dragging');
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    } else if (station === 'sensor' && sensorStep === 'observe') {
      if (pt.x > 120 && pt.x < 460 && pt.y > 100 && pt.y < 380) {
        addSensorCharge();
      }
    }
  });

  function updateHandPosition(nx: number, ny: number): void {
    handX = clamp(nx, 150, 725);
    handY = clamp(ny, 130, 412);

    // Check rubbing across carpet strip (y > 350, x between 140 and 740)
    if (handY >= 348 && handX >= 140 && handX <= 740) {
      const dx = Math.abs(handX - lastRubX);
      if (dx > 6) {
        const prev = handCharge;
        handCharge = clamp(handCharge + dx * 0.24, 0, 100);
        if (Math.floor(handCharge / 25) > Math.floor(prev / 25)) {
          callbacks.audio.playSfx('rub', `Static charge building (${Math.round(handCharge)}%)`);
          syncUi();
        }
        lastRubX = handX;
      }
    } else {
      lastRubX = handX;
    }

    // Check proximity of fingertip (handX + 120, handY - 12) to brass doorknob (848, 250)
    const tipX = handX + 118;
    const tipY = handY - 10;
    const knobDist = Math.hypot(812 - tipX, 250 - tipY);
    if (knobDist < 78) {
      if (handCharge >= 55 && doorknobSparkTimer <= 0) {
        doorknobSparkBolt = buildBranchingBolt(tipX, tipY, 822, 250, 18, false);
        doorknobSparkTimer = 0.75;
        handCharge = 0;
        doorknobShockCount++;
        callbacks.audio.playSfx('spark', 'ZAP! Static spark discharged to the brass doorknob!');
        speaker = 'brooks';
        feedback =
          'ZAP! Your built-up static charge suddenly discharged across the tiny air gap into the metal doorknob! Explain what happened below, or test low vs. high charge!';
        syncUi();
      } else if (handCharge < 55 && !doorknobLowChargeTested && doorknobSparkTimer <= 0) {
        doorknobLowChargeTested = true;
        callbacks.audio.playSfx('blip');
        speaker = 'nova';
        feedback = `No spark! Your charge is only ${Math.round(handCharge)}% (below the discharge threshold). Rub the hand back and forth across the carpet first to build a stronger static charge!`;
        syncUi();
      }
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingHand || station !== 'doorknob') return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    updateHandPosition(pt.x + dragOffX, pt.y + dragOffY);
  });

  const endDrag = (e: PointerEvent) => {
    if (!draggingHand) return;
    draggingHand = false;
    canvas.classList.remove('dragging');
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!bodyEl.isConnected) return;
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'].includes(k)) {
      keysDown.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
    } else if (k === 'v') {
      scienceView = !scienceView;
      syncUi();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keysDown.delete(e.key.toLowerCase());
  const onResize = () => vp.resize();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  function drawBoltSegments(
    ctx: CanvasRenderingContext2D,
    segs: BoltSegment[],
    glowColor: string,
    alpha = 1
  ): void {
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.lineCap = 'round';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18;
    for (const s of segs) {
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = s.width + 3;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, s.width * 0.55);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  let lastTs = performance.now();
  function frame(ts: number): void {
    if (!bodyEl.isConnected) {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      return;
    }
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const reduced = isReducedMotion();
    simTime += reduced ? 0 : dt;

    if (doorknobSparkTimer > 0) doorknobSparkTimer = Math.max(0, doorknobSparkTimer - dt);
    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 1.4);

    // Keyboard movement for Hand in Station 1
    if (station === 'doorknob') {
      let mx = 0;
      let my = 0;
      if (keysDown.has('arrowleft') || keysDown.has('a')) mx -= 1;
      if (keysDown.has('arrowright') || keysDown.has('d')) mx += 1;
      if (keysDown.has('arrowup') || keysDown.has('w')) my -= 1;
      if (keysDown.has('arrowdown') || keysDown.has('s')) my += 1;
      if (mx !== 0 || my !== 0) {
        const mag = Math.hypot(mx, my) || 1;
        updateHandPosition(handX + (mx / mag) * 320 * dt, handY + (my / mag) * 260 * dt);
      }
    }

    const { ctx } = vp;
    vp.beginFrame();

    if (station === 'doorknob') {
      drawWorkbenchBackdrop(ctx, labBgImg, WB_VW, WB_VH, 0.22);

      // Textured realistic carpet strip along bottom
      if (carpetImg.complete && carpetImg.naturalWidth > 0) {
        ctx.drawImage(carpetImg, 96, 404, 710, 88);
      } else {
        drawRoundRect(ctx, 100, 412, 700, 60, 10);
        ctx.fillStyle = '#3a244d';
        ctx.fill();
      }
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#d8b4fe';
      ctx.textAlign = 'center';
      ctx.fillText(
        'SIMPLIFIED MODEL: CONTACT & SEPARATION ON DRY CARPET (LIKE SHOES ON CARPET)',
        450,
        506
      );

      // Realistic gleaming brass doorknob on door edge (right)
      if (knobImg.complete && knobImg.naturalWidth > 0) {
        ctx.drawImage(knobImg, 10, 180, 236, 330, 804, 116, 200, 280);
      } else {
        ctx.beginPath();
        ctx.arc(870, 250, 56, 0, Math.PI * 2);
        ctx.fillStyle = '#d4a13e';
        ctx.fill();
      }
      ctx.font = '700 15px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.textAlign = 'center';
      ctx.fillText('BRASS METAL DOORKNOB', 905, 422);

      // Charge aura around hand when charged
      if (handCharge > 10) {
        const g = ctx.createRadialGradient(handX + 30, handY, 16, handX + 30, handY, 130);
        g.addColorStop(0, `rgba(56, 224, 245, ${(handCharge / 100) * 0.35})`);
        g.addColorStop(1, 'rgba(56, 224, 245, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(handX + 30, handY, 130, 0, Math.PI * 2);
        ctx.fill();
      }

      // Realistic human hand sprite
      if (handImg.complete && handImg.naturalWidth > 0) {
        ctx.drawImage(handImg, 44, 0, 424, 128, handX - 135, handY - 48, 270, 86);
      } else {
        drawRoundRect(ctx, handX - 110, handY - 30, 220, 60, 28);
        ctx.fillStyle = '#c48f6e';
        ctx.fill();
      }

      // Science View charge overlay on hand, carpet & doorknob
      if (scienceView) {
        const eCount = Math.round((handCharge / 100) * 6);
        ctx.font = '700 18px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < eCount; i++) {
          const ex = handX - 65 + i * 32;
          const ey = handY - 26 + (i % 2) * 34;
          ctx.beginPath();
          ctx.arc(ex, ey, 11, 0, Math.PI * 2);
          ctx.fillStyle = '#114b73';
          ctx.fill();
          ctx.strokeStyle = '#38e0f5';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillText('−', ex, ey + 0.5);
        }
        // Positive charges left behind on carpet
        if (eCount > 0) {
          for (let i = 0; i < eCount; i++) {
            const px = 210 + i * 85;
            ctx.beginPath();
            ctx.arc(px, 444, 11, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(120, 65, 14, 0.9)';
            ctx.fill();
            ctx.strokeStyle = '#ffb742';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#ffd27d';
            ctx.fillText('+', px, 444.5);
          }
        }
        // Induced positive charge on near side of metal doorknob
        if (handCharge >= 30 && handX > 460) {
          for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.arc(828, 248 + i * 26, 10, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(120, 65, 14, 0.9)';
            ctx.fill();
            ctx.strokeStyle = '#ffb742';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#ffd27d';
            ctx.fillText('+', 828, 248.5 + i * 26);
          }
        }
        ctx.textBaseline = 'alphabetic';
      }

      // Live electrical discharge spark!
      if (doorknobSparkTimer > 0) {
        drawBoltSegments(ctx, doorknobSparkBolt, '#38e0f5', doorknobSparkTimer / 0.75);
        ctx.font = '700 20px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#ffd27d';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ ELECTRICAL DISCHARGE SPARK!', 690, 154);
      }

      // Charge meter HUD (top left)
      drawRoundRect(ctx, 28, 24, 310, 74, 10);
      ctx.fillStyle = 'rgba(7, 21, 37, 0.92)';
      ctx.fill();
      ctx.strokeStyle = handCharge >= 55 ? '#38e0f5' : 'rgba(156, 238, 255, 0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '700 15px "Chakra Petch", sans-serif';
      ctx.fillStyle = handCharge >= 55 ? '#42e89d' : '#9ceeff';
      ctx.textAlign = 'left';
      ctx.fillText(
        handCharge >= 55
          ? `BODY CHARGE: ${Math.round(handCharge)}% (SPARK READY!)`
          : `BODY CHARGE: ${Math.round(handCharge)}% (RUB CARPET)`,
        44,
        50
      );
      drawRoundRect(ctx, 44, 62, 276, 18, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      if (handCharge > 0) {
        drawRoundRect(ctx, 44, 62, Math.max(12, (276 * handCharge) / 100), 18, 8);
        ctx.fillStyle = handCharge >= 55 ? '#38e0f5' : '#c084fc';
        ctx.fill();
      }
    } else if (station === 'lightning') {
      // Immersive Thunderstorm Landscape
      drawWorkbenchBackdrop(ctx, stormBgImg, WB_VW, WB_VH, 0.08);

      // Atmospheric lightning sky illumination
      if (lightningFlash > 0) {
        ctx.fillStyle = `rgba(210, 242, 255, ${lightningFlash * 0.42})`;
        ctx.fillRect(0, 0, WB_VW, WB_VH);
      }

      // Animated wind & slanted rain streaks
      const rainIntensity = 0.25 + (cloudSeparation / 100) * 0.75;
      ctx.save();
      ctx.strokeStyle = `rgba(176, 226, 255, ${0.28 * rainIntensity})`;
      ctx.lineWidth = 1.6;
      for (const r of rainDrops) {
        if (!reduced) {
          r.y += r.speed * dt * rainIntensity;
          r.x -= r.speed * 0.22 * dt * rainIntensity;
          if (r.y > WB_VH) {
            r.y = -20;
            r.x = Math.random() * (WB_VW + 120);
          }
          if (r.x < -20) r.x = WB_VW + 20;
        }
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.len * 0.24, r.y + r.len);
        ctx.stroke();
      }
      ctx.restore();

      // Natural drifting cumulonimbus thunderhead cloud
      cloudDriftX = 560 + (reduced ? 0 : Math.sin(simTime * 0.35) * 44);
      const cloudY = 120 + (3.6 - cloudHeightKm) * 32;
      const cloudW = 540;
      const cloudH = 215;

      // Internal cloud glow when highly charged
      const fieldPct = computeStormFieldPct();
      if (fieldPct > 40) {
        const cg = ctx.createRadialGradient(cloudDriftX, cloudY + 35, 30, cloudDriftX, cloudY + 35, 250);
        cg.addColorStop(0, `rgba(148, 224, 255, ${((fieldPct - 40) / 80) * 0.35})`);
        cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cloudDriftX, cloudY + 35, 250, 0, Math.PI * 2);
        ctx.fill();
      }

      if (cloudImg.complete && cloudImg.naturalWidth > 0) {
        ctx.drawImage(cloudImg, 0, 224, 512, 288, cloudDriftX - cloudW * 0.5, cloudY - cloudH * 0.5, cloudW, cloudH);
      }

      // Science View charge distribution & electric field vectors
      if (scienceView) {
        const pairs = Math.max(2, Math.round((cloudSeparation / 100) * 6));
        ctx.font = '700 18px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Upper cloud positive (+) charges
        for (let i = 0; i < pairs; i++) {
          const cx = cloudDriftX - ((pairs - 1) * 44) * 0.5 + i * 44;
          const cy = cloudY - 46;
          ctx.beginPath();
          ctx.arc(cx, cy, 12, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(130, 72, 12, 0.92)';
          ctx.fill();
          ctx.strokeStyle = '#ffd27d';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#ffd27d';
          ctx.fillText('+', cx, cy + 0.5);
        }

        // Cloud base negative (−) charges
        for (let i = 0; i < pairs; i++) {
          const cx = cloudDriftX - ((pairs - 1) * 52) * 0.5 + i * 52;
          const cy = cloudY + 62;
          ctx.beginPath();
          ctx.arc(cx, cy, 12, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(10, 62, 100, 0.92)';
          ctx.fill();
          ctx.strokeStyle = '#38e0f5';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillText('−', cx, cy + 0.5);

          // Induced positive (+) charges on terrain/trees directly below
          const gy = 408;
          ctx.beginPath();
          ctx.arc(cx, gy, 12, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(130, 72, 12, 0.92)';
          ctx.fill();
          ctx.strokeStyle = '#ffd27d';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#ffd27d';
          ctx.fillText('+', cx, gy + 0.5);

          // Electric field dashed lines from ground (+) up to cloud base (−)
          ctx.save();
          ctx.strokeStyle = `rgba(156, 238, 255, ${0.22 + (fieldPct / 120) * 0.45})`;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(cx, cy + 16);
          ctx.lineTo(cx, gy - 16);
          ctx.stroke();
          ctx.restore();
        }
        ctx.textBaseline = 'alphabetic';
      }

      // Branching lightning bolt during discharge!
      if (lightningFlash > 0 && lightningBolt.length > 0) {
        drawBoltSegments(ctx, lightningBolt, '#9ceeff', Math.min(1, lightningFlash * 1.4));
      }

      // Live Electric Field Meter (top-right)
      drawRoundRect(ctx, WB_VW - 328, 20, 304, 80, 10);
      ctx.fillStyle = 'rgba(6, 18, 34, 0.92)';
      ctx.fill();
      ctx.strokeStyle = fieldPct >= 80 ? '#ffd27d' : 'rgba(56, 224, 245, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '700 15px "Chakra Petch", sans-serif';
      ctx.fillStyle = fieldPct >= 80 ? '#ffd27d' : '#9ceeff';
      ctx.textAlign = 'left';
      ctx.fillText(`ELECTRIC FIELD: ${Math.min(100, fieldPct)}%`, WB_VW - 312, 46);
      drawRoundRect(ctx, WB_VW - 312, 56, 270, 16, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      drawRoundRect(ctx, WB_VW - 312, 56, Math.max(8, (270 * Math.min(100, fieldPct)) / 100), 16, 8);
      ctx.fillStyle = fieldPct >= 85 ? '#ffd27d' : '#38e0f5';
      ctx.fill();
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#cde5f7';
      ctx.fillText(`100% = Air Breakdown → Lightning Strike!`, WB_VW - 312, 90);
    } else {
      // Station 3: Nexus Electrostatic Sensor Wall (Apply)
      drawWorkbenchBackdrop(ctx, labBgImg, WB_VW, WB_VH, 0.25);

      // Left Metal Sensor Housing
      drawRoundRect(ctx, 130, 110, 320, 260, 16);
      ctx.fillStyle = '#162d47';
      ctx.fill();
      ctx.strokeStyle = sensorGrounded ? '#42e89d' : sensorSparking ? '#ff6b7a' : '#ffb742';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.font = '700 18px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef7ff';
      ctx.fillText('METAL SENSOR HOUSING', 290, 152);

      drawRoundRect(ctx, 170, 232, 240, 28, 8);
      ctx.fillStyle = '#071321';
      ctx.fill();
      if (!sensorGrounded && sensorCharge > 0) {
        drawRoundRect(ctx, 170, 232, (240 * sensorCharge) / 100, 28, 8);
        ctx.fillStyle = sensorCharge >= 80 ? '#ff6b7a' : '#c084fc';
        ctx.fill();
      }
      ctx.font = '700 16px "Chakra Petch", sans-serif';
      ctx.fillStyle = sensorGrounded ? '#42e89d' : '#ffd27d';
      ctx.fillText(sensorGrounded ? 'NEUTRAL (0% • SAFE)' : `STATIC BUILDUP: ${sensorCharge}%`, 290, 294);

      if (scienceView && !sensorGrounded) {
        ctx.font = '700 22px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#38e0f5';
        const cnt = Math.max(1, Math.round(sensorCharge / 16));
        ctx.fillText(Array.from({ length: cnt }).map(() => '−').join('  '), 290, 202);
      }

      // Right Sensitive Sensor Chip
      drawRoundRect(ctx, 670, 110, 320, 260, 16);
      ctx.fillStyle = '#10253a';
      ctx.fill();
      ctx.strokeStyle = sensorGrounded ? '#42e89d' : sensorSparking ? '#ff6b7a' : '#38e0f5';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#9ceeff';
      ctx.font = '700 18px "Chakra Petch", sans-serif';
      ctx.fillText('SENSITIVE SENSOR CHIP', 830, 152);

      drawRoundRect(ctx, 730, 198, 200, 88, 12);
      ctx.fillStyle = sensorGrounded ? '#123d30' : sensorSparking ? '#4a1b24' : '#18334e';
      ctx.fill();
      ctx.strokeStyle = sensorGrounded ? '#42e89d' : '#ffb742';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = sensorGrounded ? '#42e89d' : sensorSparking ? '#ff9aa4' : '#ffd27d';
      ctx.fillText(sensorGrounded ? 'STATUS: ONLINE' : sensorSparking ? 'GLITCH / FAULT!' : 'AT RISK', 830, 248);

      if (sensorSparking && !sensorGrounded) {
        if (!reduced && Math.random() < 0.25) {
          sensorBolt = buildBranchingBolt(452, 240, 668, 240, 22, false);
        }
        drawBoltSegments(ctx, sensorBolt, '#ffd27d', 0.95);
        ctx.fillStyle = '#ff9aa4';
        ctx.font = '700 18px "Chakra Petch", sans-serif';
        ctx.fillText('⚡ STATIC DISCHARGE!', 560, 188);
      }

      if (sensorGrounded) {
        ctx.strokeStyle = '#42e89d';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(290, 370);
        ctx.lineTo(290, 444);
        ctx.lineTo(540, 444);
        ctx.stroke();
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(540, 424);
        ctx.lineTo(540, 464);
        ctx.moveTo(552, 431);
        ctx.lineTo(552, 457);
        ctx.moveTo(564, 438);
        ctx.lineTo(564, 450);
        ctx.stroke();
        ctx.fillStyle = '#42e89d';
        ctx.font = '700 16px "Chakra Petch", sans-serif';
        ctx.fillText('COPPER GROUNDING STRAP DRAINS EXCESS ELECTRONS SAFELY', 760, 450);
      }
    }

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  syncUi();
  requestAnimationFrame(frame);
}
