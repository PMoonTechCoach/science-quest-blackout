import { AudioManager } from '../audio';
import { portraitImgHtml } from '../ui/portraits';
import { QuestionOrderCache } from '../utils/shuffle';

export interface NexusProtocolOptions {
  audio: AudioManager;
  initialCompleted: string[];
  onChallengeCompleted: (challengeId: string) => void;
  onOpenJournal: () => void;
  onAllCompleted: () => void;
}

interface ProtocolChallenge {
  id: string;
  num: number;
  sol: string;
  title: string;
  wing: string;
  speaker: 'chen' | 'reed' | 'brooks' | 'rivera' | 'patel' | 'ellis';
  speakerName: string;
  scenario: string;
  diagramSvg: string;
  novaHint: string;
  controls: Array<{
    id: string;
    label: string;
    detail: string;
    correct: boolean;
    wrongFeedback: string;
  }>;
  evidenceQuestion: string;
  evidenceOptions: Array<{
    id: string;
    label: string;
    correct: boolean;
    wrongFeedback: string;
  }>;
}

const PROTOCOL_CHALLENGES: ProtocolChallenge[] = [
  {
    id: 'ch_ps9c',
    num: 1,
    sol: 'SOL PS.9c',
    title: 'Circuit Emergency — Emergency Corridor Bay',
    wing: 'Wing A • Electrical Systems',
    speaker: 'chen',
    speakerName: 'Dr. Maya Chen',
    scenario:
      'In the East Corridor backup panel, Bulb 1 burned out—and suddenly Bulb 2 went completely dark too! Inspect the diagram: both bulbs are wired in a single SERIES loop. Choose the engineering fix so Bulb 2 stays lit even if Bulb 1 fails.',
    diagramSvg: `
      <svg viewBox="0 0 640 160" class="np-diagram-svg" role="img" aria-label="Series circuit with burned-out Bulb 1 causing Bulb 2 to turn off">
        <rect x="6" y="6" width="628" height="148" rx="10" fill="#081a2d" stroke="#ffb742" stroke-width="1.8"/>
        <text x="320" y="28" fill="#ffd27d" font-size="13" font-weight="700" text-anchor="middle">DIAGNOSTIC: SERIES CORRIDOR LIGHTING (BOTH BULBS OUT)</text>
        <path d="M80 62 H220 M280 62 H420 M480 62 H560 V126 H80 V62" fill="none" stroke="#6284a3" stroke-width="4"/>
        <rect x="52" y="76" width="56" height="36" rx="5" fill="#173d61" stroke="#38e0f5" stroke-width="2"/>
        <text x="80" y="99" fill="#38e0f5" font-size="12" font-weight="700" text-anchor="middle">24V DC</text>
        <circle cx="250" cy="62" r="22" fill="#3a141c" stroke="#ff6b7a" stroke-width="2.5"/>
        <text x="250" y="66" fill="#ff9aa4" font-size="11" font-weight="700" text-anchor="middle">BULB 1 ✕</text>
        <circle cx="450" cy="62" r="22" fill="#16293d" stroke="#6284a3" stroke-width="2"/>
        <text x="450" y="66" fill="#9ebbd4" font-size="11" font-weight="700" text-anchor="middle">BULB 2</text>
        <text x="320" y="114" fill="#ffb3bc" font-size="12" font-weight="700" text-anchor="middle">Single path broken at Bulb 1 → Current stops everywhere!</text>
      </svg>
    `,
    novaHint:
      'In a SERIES circuit there is only ONE conducting pathway, so one break stops current everywhere. What type of circuit gives each bulb its own separate closed branch back to the battery?',
    controls: [
      {
        id: 'parallel',
        label: 'Rewire Bulb 1 & Bulb 2 in PARALLEL branches + Close Master Switch',
        detail: 'Each bulb gets its own independent conducting loop to the 24V source.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'open_switch',
        label: 'Keep Series wiring and open the Master Switch',
        detail: 'Creates a second air gap in the circuit.',
        correct: false,
        wrongFeedback: 'Opening the master switch breaks the circuit even further—current cannot flow through an air gap!',
      },
      {
        id: 'add_series',
        label: 'Add a third bulb in SERIES next to Bulb 2',
        detail: 'Still uses only one single loop through the burned-out Bulb 1.',
        correct: false,
        wrongFeedback: 'As long as everything shares one single series loop with burned-out Bulb 1, the pathway stays open!',
      },
    ],
    evidenceQuestion: 'Why did rewiring in parallel restore Bulb 2 immediately?',
    evidenceOptions: [
      {
        id: 'ev_parallel_paths',
        label:
          'A parallel circuit provides separate closed conducting pathways, so Bulb 2 stays in a complete loop even when Bulb 1’s branch is open.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'ev_air_jump',
        label: 'Parallel circuits allow electricity to jump across empty air gaps without wires.',
        correct: false,
        wrongFeedback: 'Electricity still needs a complete closed conducting pathway—parallel wiring gives Bulb 2 its own unbroken loop!',
      },
    ],
  },
  {
    id: 'ch_ps9b',
    num: 2,
    sol: 'SOL PS.9b',
    title: 'Materials Investigation — High-Voltage Junction',
    wing: 'Wing B • Materials Research',
    speaker: 'reed',
    speakerName: 'Dr. Elias Reed',
    scenario:
      'We must rebuild a high-voltage relay connector using two unfamiliar lab samples from the table below: an INNER BUSBAR to carry electric current, and an OUTER SHIELD to protect technicians from shock.',
    diagramSvg: `
      <svg viewBox="0 0 640 164" class="np-diagram-svg" role="img" aria-label="Experimental conductivity data table for unfamiliar materials Alloy-K, Polymer-V, and Carbon-Q">
        <rect x="6" y="6" width="628" height="152" rx="10" fill="#081a2d" stroke="#42e89d" stroke-width="1.8"/>
        <text x="320" y="28" fill="#42e89d" font-size="13" font-weight="700" text-anchor="middle">EXPERIMENTAL CONDUCTIVITY TABLE (UNFAMILIAR SAMPLES)</text>
        <text x="40" y="54" fill="#ffd27d" font-size="12" font-weight="700">SAMPLE</text>
        <text x="200" y="54" fill="#ffd27d" font-size="12" font-weight="700">TEST BULB</text>
        <text x="360" y="54" fill="#ffd27d" font-size="12" font-weight="700">CURRENT METER</text>
        <text x="510" y="54" fill="#ffd27d" font-size="12" font-weight="700">FLEXIBILITY</text>
        <line x1="30" y1="62" x2="610" y2="62" stroke="#38e0f5" stroke-opacity="0.35"/>
        <text x="40" y="84" fill="#eef7ff" font-size="12.5" font-weight="700">Alloy-K (Silver)</text><text x="200" y="84" fill="#42e89d" font-size="12">Bright ON</text><text x="360" y="84" fill="#42e89d" font-size="12">95 mA (High)</text><text x="510" y="84" fill="#cde5f7" font-size="12">Rigid Bar</text>
        <text x="40" y="108" fill="#eef7ff" font-size="12.5" font-weight="700">Polymer-V (Matte)</text><text x="200" y="108" fill="#9ebbd4" font-size="12">Stayed OFF</text><text x="360" y="108" fill="#9ebbd4" font-size="12">0 mA (None)</text><text x="510" y="108" fill="#cde5f7" font-size="12">Flexible Jacket</text>
        <text x="40" y="132" fill="#eef7ff" font-size="12.5" font-weight="700">Carbon-Q (Dull)</text><text x="200" y="132" fill="#ffd27d" font-size="12">Dim ON</text><text x="360" y="132" fill="#ffd27d" font-size="12">42 mA (Med)</text><text x="510" y="132" fill="#cde5f7" font-size="12">Brittle Rod</text>
      </svg>
    `,
    novaHint:
      'Trust the data table! High current (95 mA) and a bright bulb mean strong conductor; 0 mA and bulb OFF mean strong electrical insulator!',
    controls: [
      {
        id: 'alloy_polymer',
        label: 'Inner Busbar: Alloy-K (95 mA)  +  Outer Shield: Polymer-V (0 mA)',
        detail: 'Pairs the strongest tested conductor core with a flexible zero-current insulator.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'polymer_alloy',
        label: 'Inner Busbar: Polymer-V (0 mA)  +  Outer Shield: Alloy-K (95 mA)',
        detail: 'Insulator inside, conductor outside.',
        correct: false,
        wrongFeedback: 'Putting Polymer-V inside blocks electric current, and putting Alloy-K outside creates a shock hazard!',
      },
      {
        id: 'carbon_alloy',
        label: 'Inner Busbar: Carbon-Q (42 mA)  +  Outer Shield: Alloy-K (95 mA)',
        detail: 'Both samples conducted electric current in the test.',
        correct: false,
        wrongFeedback: 'Both Carbon-Q and Alloy-K conducted current! An outer safety shield MUST be an insulator (0 mA).',
      },
    ],
    evidenceQuestion: 'Which experimental evidence justified selecting Polymer-V for the outer shield?',
    evidenceOptions: [
      {
        id: 'ev_zero_ma',
        label:
          'Polymer-V recorded 0 mA and left the test bulb OFF, proving it resists electric charge flow as an insulator.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'ev_matte_color',
        label: 'Polymer-V had a dull matte color, and dull materials never conduct electricity.',
        correct: false,
        wrongFeedback: 'Look at Carbon-Q—it is dull too, yet it conducted 42 mA! Always use test measurements, not appearance!',
      },
    ],
  },
  {
    id: 'ch_ps9a',
    num: 3,
    sol: 'SOL PS.9a',
    title: 'Static Charge Failure — Cleanroom Conveyor',
    wing: 'Wing C • Electrostatics Lab',
    speaker: 'brooks',
    speakerName: 'Dr. Amara Brooks',
    scenario:
      'Friction between the dry conveyor belt and microchip trays is building up huge negative static charge (− − −), causing sudden sparks that reset our sensitive lab computers! Choose the engineering solution to stop unwanted static discharge.',
    diagramSvg: `
      <svg viewBox="0 0 640 154" class="np-diagram-svg" role="img" aria-label="Conveyor belt friction transferring electrons onto microchip tray causing static discharge sparks">
        <rect x="6" y="6" width="628" height="142" rx="10" fill="#081a2d" stroke="#c084fc" stroke-width="1.8"/>
        <text x="320" y="28" fill="#d8b4fe" font-size="13" font-weight="700" text-anchor="middle">CLEANROOM CONVEYOR: EXCESS ELECTRON BUILDUP &amp; SPARKS</text>
        <rect x="70" y="64" width="220" height="44" rx="8" fill="#2c1d3d" stroke="#c084fc" stroke-width="2"/>
        <text x="180" y="84" fill="#eef7ff" font-size="12" font-weight="700" text-anchor="middle">DRY BELT FRICTION</text>
        <text x="180" y="100" fill="#9ceeff" font-size="11" text-anchor="middle">Transfers electrons (−) →</text>
        <rect x="330" y="54" width="140" height="58" rx="8" fill="#132c4a" stroke="#38e0f5" stroke-width="2"/>
        <text x="400" y="78" fill="#38e0f5" font-size="12.5" font-weight="700" text-anchor="middle">CHIP TRAY (− − −)</text>
        <text x="400" y="98" fill="#ffd27d" font-size="11" text-anchor="middle">High Charge Imbalance</text>
        <polyline points="476,82 496,72 492,86 516,74 512,90 534,82" fill="none" stroke="#ffd27d" stroke-width="3"/>
        <rect x="538" y="58" width="76" height="50" rx="6" fill="#3a141c" stroke="#ff6b7a" stroke-width="2"/>
        <text x="576" y="86" fill="#ffb3bc" font-size="11.5" font-weight="700" text-anchor="middle">SPARK!</text>
      </svg>
    `,
    novaHint:
      'To prevent sudden static sparks, excess accumulated electrons need a safe, continuous conducting pathway to drain harmlessly to ground!',
    controls: [
      {
        id: 'ground_strap',
        label: 'Install a Grounded Conducting Discharge Strap on the Conveyor Frame',
        detail: 'Safely drains excess electrons continuously to ground before sparks can form.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'rub_wool',
        label: 'Add a second dry wool brush to rub the trays even faster',
        detail: 'Increases friction between insulating materials.',
        correct: false,
        wrongFeedback: 'More friction transfers even MORE electrons and makes the static sparks worse!',
      },
      {
        id: 'remove_protons',
        label: 'Pump positive protons out of the atomic nuclei to cancel the charge',
        detail: 'Attempts to move protons between objects.',
        correct: false,
        wrongFeedback: 'Remember Chapter 3! Protons stay locked inside atomic nuclei—only electrons move or transfer!',
      },
    ],
    evidenceQuestion: 'What actually happened at the atomic level to create the negative charge buildup?',
    evidenceOptions: [
      {
        id: 'ev_electrons_transfer',
        label:
          'Friction transferred negative electrons onto the tray while protons stayed fixed, creating a charge imbalance that grounded straps safely dissipate.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'ev_protons_destroyed',
        label: 'Friction destroyed the protons inside the tray’s atoms.',
        correct: false,
        wrongFeedback: 'Protons are never destroyed or transferred by rubbing—only negative electrons transfer!',
      },
    ],
  },
  {
    id: 'ch_ps9d',
    num: 4,
    sol: 'SOL PS.9d',
    title: 'Magnetic System — Automated Ore & Sample Sorter',
    wing: 'Wing D • Magnetic Research Center',
    speaker: 'rivera',
    speakerName: 'Dr. Mateo Rivera',
    scenario:
      'A mixed stream of Iron-Nickel pellets, Aluminum shavings, and Copper rings is sliding down our sorting chute! We need Iron-Nickel diverted into Bay A while Aluminum and Copper continue straight into Bay B.',
    diagramSvg: `
      <svg viewBox="0 0 640 154" class="np-diagram-svg" role="img" aria-label="Automated magnetic sample sorter separating iron-nickel pellets from aluminum and copper">
        <rect x="6" y="6" width="628" height="142" rx="10" fill="#081a2d" stroke="#38bdf8" stroke-width="1.8"/>
        <text x="320" y="28" fill="#7dd3fc" font-size="13" font-weight="700" text-anchor="middle">MIXED METAL STREAM: IRON-NICKEL + ALUMINUM + COPPER</text>
        <rect x="36" y="64" width="160" height="44" rx="8" fill="#173452" stroke="#38e0f5" stroke-width="2"/>
        <text x="116" y="90" fill="#eef7ff" font-size="12" font-weight="700" text-anchor="middle">MIXED CHUTE →</text>
        <rect x="246" y="46" width="150" height="44" rx="8" fill="#2c1c3b" stroke="#ffd27d" stroke-width="2"/>
        <text x="321" y="72" fill="#ffd27d" font-size="12" font-weight="700" text-anchor="middle">SORTING MAGNET ZONE</text>
        <rect x="446" y="42" width="164" height="42" rx="6" fill="#10362a" stroke="#42e89d" stroke-width="2"/>
        <text x="528" y="68" fill="#42e89d" font-size="12" font-weight="700" text-anchor="middle">BAY A: FERROMAGNETIC</text>
        <rect x="446" y="96" width="164" height="42" rx="6" fill="#1c2a3a" stroke="#9ebbd4" stroke-width="2"/>
        <text x="528" y="122" fill="#cde5f7" font-size="12" font-weight="700" text-anchor="middle">BAY B: NON-MAGNETIC</text>
      </svg>
    `,
    novaHint:
      'Remember Chapter 4! Magnetic force is strongest at close distance, and ONLY ferromagnetic metals (iron, nickel, cobalt) are attracted—copper and aluminum are NOT magnetic!',
    controls: [
      {
        id: 'close_magnet',
        label: 'Position a Strong Bar Magnet CLOSE to the Chute Leading into Bay A',
        detail: 'Exerts strong non-contact attraction on Iron-Nickel while Aluminum & Copper pass straight to Bay B.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'far_magnet',
        label: 'Place a Weak Magnet 3 Meters Away from the Chute',
        detail: 'Magnetic field strength drops sharply with distance.',
        correct: false,
        wrongFeedback: 'Magnetic force weakens rapidly as distance increases—at 3 meters it won’t pull the Iron-Nickel pellets!',
      },
      {
        id: 'all_metals',
        label: 'Do not use a magnet because magnets attract ALL metals equally (including copper & aluminum)',
        detail: 'Assumes copper and aluminum are magnetic.',
        correct: false,
        wrongFeedback: 'Myth busted in Chapter 4! Copper and aluminum are metals, yet they are NOT magnetic—only iron, nickel, and cobalt respond!',
      },
    ],
    evidenceQuestion: 'Why did the Copper rings and Aluminum shavings travel straight into Bay B?',
    evidenceOptions: [
      {
        id: 'ev_nonmagnetic_metals',
        label:
          'Not all metals are magnetic—copper and aluminum are non-magnetic, while ferromagnetic iron-nickel pellets were pulled into Bay A.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'ev_repelled_copper',
        label: 'Copper and aluminum were repelled backward by the magnet’s North pole.',
        correct: false,
        wrongFeedback: 'Non-magnetic materials like copper and aluminum experience no attraction OR repulsion from a bar magnet.',
      },
    ],
  },
  {
    id: 'ch_ps9e',
    num: 5,
    sol: 'SOL PS.9e',
    title: 'Electromagnetic Control — Containment Lock & Sensor',
    wing: 'Wing E • Electromagnetic Lab',
    speaker: 'patel',
    speakerName: 'Dr. Samira Patel',
    scenario:
      'The central reactor containment gate needs TWO electromagnetic systems verified: (1) a switchable Electromagnetic Lock strong enough to hold 150 kg, and (2) an Induction Motion Sensor that detects if the magnetic safety bolt slides.',
    diagramSvg: `
      <svg viewBox="0 0 640 154" class="np-diagram-svg" role="img" aria-label="Electromagnetic lock and induction motion sensor schematic">
        <rect x="6" y="6" width="628" height="142" rx="10" fill="#081a2d" stroke="#fb923c" stroke-width="1.8"/>
        <text x="320" y="28" fill="#fdba74" font-size="13" font-weight="700" text-anchor="middle">ELECTROMAGNETIC CONTAINMENT LOCK (150 kg) + INDUCTION SENSOR</text>
        <rect x="44" y="48" width="256" height="84" rx="8" fill="#132c4a" stroke="#fb923c" stroke-width="2"/>
        <text x="172" y="72" fill="#fdba74" font-size="12.5" font-weight="700" text-anchor="middle">1. ELECTROMAGNETIC LOCK</text>
        <text x="172" y="96" fill="#eef7ff" font-size="11.5" text-anchor="middle">Target: ≥ 150 kg Holding Force</text>
        <text x="172" y="116" fill="#9ceeff" font-size="11" text-anchor="middle">Must switch ON/OFF remotely</text>
        <rect x="340" y="48" width="256" height="84" rx="8" fill="#132c4a" stroke="#42e89d" stroke-width="2"/>
        <text x="468" y="72" fill="#42e89d" font-size="12.5" font-weight="700" text-anchor="middle">2. INDUCTION MOTION SENSOR</text>
        <text x="468" y="96" fill="#eef7ff" font-size="11.5" text-anchor="middle">Magnetic Bolt inside Wire Coil</text>
        <text x="468" y="116" fill="#ffd27d" font-size="11" text-anchor="middle">Triggers ONLY when bolt moves!</text>
      </svg>
    `,
    novaHint:
      'For maximum electromagnet strength, combine an Iron Core + High Wire Turns + High Current! And remember: electromagnetic induction produces current ONLY when the magnetic field changes (moves)!',
    controls: [
      {
        id: 'max_em',
        label: 'Lock: Iron Core + 60 Turns + High Current (ON)  |  Sensor: Alert on Induced Current Spike',
        detail: 'Delivers >150 kg controllable holding force and detects moving bolt via induction.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'air_core',
        label: 'Lock: Air Core + 10 Turns + Low Current  |  Sensor: Alert on Stationary Magnet',
        detail: 'Weak air-core coil and expects continuous current from a stationary magnet.',
        correct: false,
        wrongFeedback: 'An air core with 10 turns is far too weak for 150 kg—and a stationary magnet induces ZERO current!',
      },
    ],
    evidenceQuestion: 'Why does the induction motion sensor read 0 mA when the magnetic bolt is safely locked and still?',
    evidenceOptions: [
      {
        id: 'ev_changing_field',
        label:
          'Because electromagnetic induction requires a CHANGING magnetic field; a stationary magnet inside a stationary coil induces zero current.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'ev_loses_mag',
        label: 'Because the magnet loses all magnetism whenever it stops moving.',
        correct: false,
        wrongFeedback: 'A bar magnet still has a magnetic field when still—it just doesn’t CHANGE, so no current is induced!',
      },
    ],
  },
  {
    id: 'ch_ps9f',
    num: 6,
    sol: 'SOL PS.9f',
    title: 'Energy Restoration — Central Nexus Power Core',
    wing: 'Wing F • Energy Systems Center',
    speaker: 'ellis',
    speakerName: 'Dr. Jordan Ellis',
    scenario:
      'Final verification! The Central Nexus Power Core pairs our Hydro-Turbine Generator with the Institute Cooling Pump Motor. Verify the energy transformations to push 100% power to every wing of Nexus Research Institute!',
    diagramSvg: `
      <svg viewBox="0 0 640 154" class="np-diagram-svg" role="img" aria-label="Central Nexus Power Core from Turbine Generator to Grid to Cooling Pump Motor and Lights">
        <rect x="6" y="6" width="628" height="142" rx="10" fill="#081a2d" stroke="#facc15" stroke-width="1.8"/>
        <text x="320" y="28" fill="#fde047" font-size="13" font-weight="700" text-anchor="middle">FINAL SYNCHRONIZATION: CENTRAL NEXUS POWER CORE</text>
        <rect x="28" y="54" width="166" height="68" rx="8" fill="#10362a" stroke="#42e89d" stroke-width="2"/>
        <text x="111" y="80" fill="#42e89d" font-size="12" font-weight="700" text-anchor="middle">HYDRO TURBINE</text>
        <text x="111" y="102" fill="#ecfff6" font-size="11" text-anchor="middle">Spinning Generator</text>
        <line x1="198" y1="88" x2="232" y2="88" stroke="#fde047" stroke-width="3.5"/>
        <rect x="236" y="54" width="168" height="68" rx="8" fill="#153554" stroke="#38e0f5" stroke-width="2"/>
        <text x="320" y="80" fill="#9ceeff" font-size="12" font-weight="700" text-anchor="middle">MAIN NEXUS GRID</text>
        <text x="320" y="102" fill="#cde5f7" font-size="11" text-anchor="middle">Electrical Distribution</text>
        <line x1="408" y1="88" x2="442" y2="88" stroke="#fde047" stroke-width="3.5"/>
        <rect x="446" y="54" width="166" height="68" rx="8" fill="#2c2414" stroke="#ffb742" stroke-width="2"/>
        <text x="529" y="80" fill="#ffd27d" font-size="12" font-weight="700" text-anchor="middle">COOLING PUMP MOTOR</text>
        <text x="529" y="102" fill="#fff6d6" font-size="11" text-anchor="middle">+ Institute Lighting</text>
      </svg>
    `,
    novaHint:
      'Generators convert Mechanical → Electrical; Motors convert Electrical → Mechanical; Lights convert Electrical → Light & Thermal!',
    controls: [
      {
        id: 'sync_core',
        label: 'Engage Hydro-Turbine Generator (Mech → Elec) → Power Cooling Motor (Elec → Mech) & Lights',
        detail: 'Synchronizes full institute generation and distribution.',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'wrong_dir',
        label: 'Use the Cooling Motor to generate water flow and shut off the Turbine',
        detail: 'Reverses the power core energy source.',
        correct: false,
        wrongFeedback: 'The Cooling Pump Motor CONSUMES electrical energy to move water—the Hydro-Turbine Generator is what supplies electrical energy to the grid!',
      },
    ],
    evidenceQuestion: 'Confirm the master energy transformation summary for the Nexus Power Core:',
    evidenceOptions: [
      {
        id: 'ev_master_chain',
        label:
          'Mechanical Energy (turbine) → Electrical Energy (generator) → Mechanical Energy (pump motor) + Light & Thermal Energy (institute lights).',
        correct: true,
        wrongFeedback: '',
      },
      {
        id: 'ev_from_nothing',
        label: 'Electrical Energy is created from nothing without any mechanical input.',
        correct: false,
        wrongFeedback: 'Energy is transformed, never created from nothing—mechanical turbine rotation drives electromagnetic induction in the generator!',
      },
    ],
  },
];

export function mountNexusProtocol(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: NexusProtocolOptions
): void {
  const completed = new Set<string>(opts.initialCompleted);
  const orderCache = new QuestionOrderCache();
  let activeIdx = PROTOCOL_CHALLENGES.findIndex((c) => !completed.has(c.id));
  if (activeIdx < 0) activeIdx = 0;
  let step: 'action' | 'evidence' = 'action';
  let showingHint = false;
  let feedbackMsg = '';
  let feedbackOk = false;

  function render(): void {
    const ch = PROTOCOL_CHALLENGES[activeIdx];
    const allDone = PROTOCOL_CHALLENGES.every((c) => completed.has(c.id));
    const shuffledControls = orderCache.getOrder(`${ch.id}:action`, ch.controls, (c) => c.correct);
    const shuffledEvidence = orderCache.getOrder(
      `${ch.id}:evidence`,
      ch.evidenceOptions,
      (e) => e.correct
    );

    bodyEl.innerHTML = `
      <div class="np-root">
        <div class="np-nav-row">
          <div class="np-pills">
            ${PROTOCOL_CHALLENGES.map((c, idx) => {
              const isDone = completed.has(c.id);
              const isCurr = idx === activeIdx;
              return `
                <button type="button" class="sq-btn sq-btn-sm np-pill" data-pidx="${idx}"
                  style="border-color:${isDone ? '#42e89d' : isCurr ? '#ffd27d' : 'rgba(56,224,245,0.35)'};
                         background:${isDone ? 'rgba(22,122,86,0.45)' : isCurr ? 'rgba(224,141,31,0.28)' : 'rgba(10,28,48,0.9)'};">
                  ${isDone ? '✓' : c.num + '.'} ${c.sol}
                </button>
              `;
            }).join('')}
          </div>
          <div class="np-tools">
            <button type="button" class="sq-btn sq-btn-sm" id="np-hint">${showingHint ? '💡 Hide Hint' : '💡 NOVA Hint'}</button>
            <button type="button" class="sq-btn sq-btn-sm" id="np-journal">📓 Journal</button>
          </div>
        </div>

        <div class="np-grid">
          <!-- Left Column: Scenario + Diagnostic Diagram -->
          <div class="np-panel np-panel-left">
            <div class="np-header-compact">
              <div class="bw-portrait speaker-${ch.speaker}" style="width:52px; height:52px; flex-shrink:0;">
                ${portraitImgHtml(ch.speaker, ch.speakerName)}
              </div>
              <div style="min-width:0;">
                <div class="np-kicker">CHALLENGE ${ch.num} OF 6 • ${ch.wing.toUpperCase()} (${ch.sol})</div>
                <h3 class="np-title">${ch.title}</h3>
              </div>
            </div>
            <p class="np-scenario">${ch.scenario}</p>
            <div class="np-diagram-wrap">${ch.diagramSvg}</div>
            ${
              showingHint
                ? `<div class="np-banner np-banner-hint"><strong>NOVA’S HINT:</strong> ${ch.novaHint}</div>`
                : ''
            }
          </div>

          <!-- Right Column: Active Question & Answer Choices -->
          <div class="np-panel np-panel-right">
            ${
              feedbackMsg
                ? `<div class="np-banner ${feedbackOk ? 'np-banner-ok' : 'np-banner-err'}">${feedbackMsg}</div>`
                : ''
            }

            ${
              completed.has(ch.id)
                ? `<div class="np-verified-box">
                    <div style="font-size:17px; font-weight:700; color:#42e89d; margin-bottom:6px;">
                      ✓ SUBSYSTEM ${ch.num} (${ch.sol}) VERIFIED &amp; ONLINE!
                    </div>
                    <p style="margin:0; font-size:14px; color:#cde5f7;">
                      ${
                        allDone
                          ? 'All 6 Nexus subsystems are verified! Click the activation button below to restore full institute power.'
                          : 'Select another unverified subsystem tab above to continue the restoration protocol.'
                      }
                    </p>
                  </div>`
                : step === 'action'
                ? `
                  <div class="np-step-tag">STEP A — CONFIGURE &amp; TEST SOLUTION</div>
                  <div class="np-question-lead">Choose the engineering action that solves this subsystem fault:</div>
                  <div class="np-choices">
                    ${shuffledControls
                      .map(
                        (ctrl) => `
                      <button type="button" class="np-choice-btn" data-pctrl-id="${ctrl.id}">
                        <div class="np-choice-label">${ctrl.label}</div>
                        <div class="np-choice-detail">${ctrl.detail}</div>
                      </button>`
                      )
                      .join('')}
                  </div>
                `
                : `
                  <div class="np-step-tag np-step-tag-b">STEP B — EXPLAIN WITH SCIENTIFIC EVIDENCE</div>
                  <div class="np-question-lead">${ch.evidenceQuestion}</div>
                  <div class="np-choices">
                    ${shuffledEvidence
                      .map(
                        (ev) => `
                      <button type="button" class="np-choice-btn" data-pevid-id="${ev.id}">
                        <div class="np-choice-label">${ev.label}</div>
                      </button>`
                      )
                      .join('')}
                  </div>
                `
            }
          </div>
        </div>
      </div>
    `;

    footerEl.innerHTML = `
      <span style="font-size:14px; color:#9ceeff;">Verified Subsystems: <strong>${completed.size} / 6</strong> (SOL PS.9a–f)</span>
      ${
        allDone
          ? `<button class="sq-btn sq-btn-primary" id="np-launch-finale" type="button">⚡ ACTIVATE FULL NEXUS POWER RESTORATION ▸</button>`
          : `<span style="font-size:13px; color:#9ebbd4;">Complete all 6 subsystems to restore Nexus Research Institute!</span>`
      }
    `;

    bodyEl.querySelectorAll<HTMLButtonElement>('[data-pidx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeIdx = Number(btn.dataset.pidx);
        step = 'action';
        showingHint = false;
        feedbackMsg = '';
        opts.audio.playSfx('click');
        render();
      });
    });

    bodyEl.querySelector('#np-hint')?.addEventListener('click', () => {
      showingHint = !showingHint;
      opts.audio.playSfx('blip');
      render();
    });

    bodyEl.querySelector('#np-journal')?.addEventListener('click', () => {
      opts.audio.playSfx('click');
      opts.onOpenJournal();
    });

    bodyEl.querySelectorAll<HTMLButtonElement>('[data-pctrl-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ctrl = ch.controls.find((c) => c.id === btn.dataset.pctrlId);
        if (!ctrl) return;
        if (ctrl.correct) {
          opts.audio.playSfx('powerup', `${ch.title} test passed!`);
          feedbackOk = true;
          feedbackMsg = '✓ Test passed! Now confirm the scientific reasoning behind your solution.';
          step = 'evidence';
          render();
        } else {
          opts.audio.playSfx('error');
          feedbackOk = false;
          feedbackMsg = `⚠ ${ctrl.wrongFeedback}`;
          render();
        }
      });
    });

    bodyEl.querySelectorAll<HTMLButtonElement>('[data-pevid-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ev = ch.evidenceOptions.find((e) => e.id === btn.dataset.pevidId);
        if (!ev) return;
        if (ev.correct) {
          opts.audio.playSfx('badge', `${ch.sol} subsystem verified!`);
          completed.add(ch.id);
          opts.onChallengeCompleted(ch.id);
          feedbackOk = true;
          feedbackMsg = `★ ${ch.sol} verified with scientific evidence!`;
          const nextUnfinished = PROTOCOL_CHALLENGES.findIndex((c) => !completed.has(c.id));
          if (nextUnfinished >= 0) {
            activeIdx = nextUnfinished;
            step = 'action';
            showingHint = false;
          }
          render();
        } else {
          opts.audio.playSfx('error');
          feedbackOk = false;
          feedbackMsg = `⚠ ${ev.wrongFeedback}`;
          render();
        }
      });
    });

    footerEl.querySelector('#np-launch-finale')?.addEventListener('click', () => {
      opts.audio.playSfx('powerup', 'Initiating Nexus Research Institute full restoration!');
      opts.onAllCompleted();
    });
  }

  render();
}
