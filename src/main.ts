import Phaser from 'phaser';
import { AudioManager } from './audio';
import { mountCircuitDemo } from './circuit/demo';
import { mountLabRepairChallenge } from './circuit/repair';
import { mountCircuitWorkbench } from './circuit/workbench';
import {
  ARRIVAL_DIALOGUE,
  CH2_EMERGENCY_DIALOGUE,
  CH3_REPORT_DIALOGUE,
  CH4_REPORT_DIALOGUE,
  CH5_REPORT_DIALOGUE,
  CH6_REPORT_DIALOGUE,
  ELECTRO_ARRIVAL_DIALOGUE,
  ELECTRO_BALLOON_DIALOGUE,
  ELECTRO_CHALLENGE_DIALOGUE,
  ELECTRO_DISCHARGE_DIALOGUE,
  ELECTRO_FORCES_DIALOGUE,
  ELECTRO_RESTORED_DIALOGUE,
  EM_ARRIVAL_DIALOGUE,
  EM_BUILD_DIALOGUE,
  EM_INDUCTION_DIALOGUE,
  EM_INVESTIGATE_DIALOGUE,
  EM_LIFT_DIALOGUE,
  EM_RESTORED_DIALOGUE,
  ENERGY_ARRIVAL_DIALOGUE,
  ENERGY_CLASSIFY_DIALOGUE,
  ENERGY_GENERATOR_DIALOGUE,
  ENERGY_RESTORED_DIALOGUE,
  ENERGY_STATION_DIALOGUE,
  FINALE_CELEBRATION_DIALOGUE,
  FINALE_INTRO_DIALOGUE,
  LAB_INTRO_DIALOGUE,
  MAGNETIC_ARRIVAL_DIALOGUE,
  MAGNETIC_FIELD_DIALOGUE,
  MAGNETIC_MATERIALS_DIALOGUE,
  MAGNETIC_POLES_DIALOGUE,
  MAGNETIC_RESTORED_DIALOGUE,
  MAGNETIC_TRANSPORT_DIALOGUE,
  MATERIALS_APPLY_DIALOGUE,
  MATERIALS_ARRIVAL_DIALOGUE,
  MATERIALS_EXPERIMENT_DIALOGUE,
  MATERIALS_MYSTERY_DIALOGUE,
  MATERIALS_RESTORED_DIALOGUE,
  REPAIR_INTRO_DIALOGUE,
  RESTORED_DIALOGUE,
  WORKBENCH_INTRO_DIALOGUE,
} from './data/story';
import { BuildElectromagnetState, mountBuildElectromagnet } from './electromagnetism/buildElectromagnet';
import { InductionLabState, mountInductionLab } from './electromagnetism/inductionLab';
import { LiftChallengeState, mountLiftChallenge } from './electromagnetism/liftChallenge';
import { OerstedLabState, mountOerstedLab } from './electromagnetism/oerstedLab';
import { StrengthInvestigationState, mountStrengthInvestigation } from './electromagnetism/strengthInvestigation';
import { mountBalloonExperiment } from './electrostatics/balloon';
import { mountElectrostaticChallenge } from './electrostatics/challenge';
import { mountDischargeInvestigation } from './electrostatics/discharge';
import { mountForcesExperiment } from './electrostatics/forces';
import { mountPhenomenonModel } from './electrostatics/phenomenon';
import { GeneratorLabState, mountGeneratorLab } from './energy/generatorLab';
import { MotorLabState, mountMotorLab } from './energy/motorLab';
import { MotorOrGeneratorState, mountMotorOrGeneratorLab } from './energy/motorOrGenerator';
import { PowerStationState, mountPowerStationChallenge } from './energy/powerStationChallenge';
import { mountFinaleCelebration } from './finale/finaleSequence';
import { mountNexusProtocol } from './finale/nexusProtocol';
import { mountMagneticFieldChamber } from './magnetism/fieldChamber';
import { mountMagneticIntroDemo } from './magnetism/introDemo';
import { mountMagneticMaterialsLab } from './magnetism/materialsLab';
import { mountMagneticPolesLab } from './magnetism/polesLab';
import { mountMagneticTransportChallenge } from './magnetism/transportChallenge';
import { mountMaterialsApply } from './materials/apply';
import { mountMaterialsDemo } from './materials/demo';
import { mountConductivityExperiment } from './materials/experiment';
import { mountMysteryChallenge } from './materials/mystery';
import { clearProgress, loadProgress, registerAutoSave, saveProgress } from './platform';
import { AdventureScene } from './scenes/AdventureScene';
import {
  ChapterId,
  DEFAULT_SAVE,
  GameHandle,
  MasteryLevel,
  ModalName,
  SaveData,
  SceneId,
} from './types';
import { mountCompletionCertificate } from './ui/certificate';
import { UIController } from './ui/overlay';
import { mountScienceReport } from './ui/scienceReport';

const MASTERY_RANK: Record<MasteryLevel, number> = {
  introduced: 1,
  practiced: 2,
  mastered: 3,
};

const CHAPTER_META: Record<ChapterId, { label: string; firstScene: SceneId }> = {
  ch1: {
    label: 'Chapter 1: Electrical Systems Laboratory',
    firstScene: 'arrival',
  },
  ch2: {
    label: 'Chapter 2: Materials Research Laboratory',
    firstScene: 'materials_arrival',
  },
  ch3: {
    label: 'Chapter 3: Electrostatics Research Laboratory',
    firstScene: 'electrostatics_arrival',
  },
  ch4: {
    label: 'Chapter 4: Magnetic Research Center',
    firstScene: 'magnetic_arrival',
  },
  ch5: {
    label: 'Chapter 5: Electromagnetic Research Laboratory',
    firstScene: 'em_arrival',
  },
  ch6: {
    label: 'Chapter 6: Energy Systems Engineering Center',
    firstScene: 'energy_arrival',
  },
  finale: {
    label: 'Final Mission: The Nexus Restoration Protocol',
    firstScene: 'finale_arrival',
  },
};

function getChapterForScene(scene: SceneId): ChapterId {
  if (scene.startsWith('materials_')) return 'ch2';
  if (scene.startsWith('electrostatics_')) return 'ch3';
  if (scene.startsWith('magnetic_')) return 'ch4';
  if (scene.startsWith('em_')) return 'ch5';
  if (scene.startsWith('energy_')) return 'ch6';
  if (scene.startsWith('finale_')) return 'finale';
  return 'ch1';
}

class ScienceQuestApp {
  private audio = new AudioManager();
  private ui: UIController;
  private phaserGame: Phaser.Game;
  private adventureScene: AdventureScene | null = null;
  private save: SaveData = structuredClone(DEFAULT_SAVE);
  private hasExistingSave = false;
  private screen: 'title' | 'playing' | 'gameover' = 'title';
  private paused = false;
  private transitioningScene = false;
  private oerstedState?: OerstedLabState;
  private emBuildState?: BuildElectromagnetState;
  private emInvestigateState?: StrengthInvestigationState;
  private emInductionState?: InductionLabState;
  private emLiftState?: LiftChallengeState;
  private motorState?: MotorLabState;
  private generatorState?: GeneratorLabState;
  private classifyState?: MotorOrGeneratorState;
  private stationState?: PowerStationState;

  constructor() {
    this.ui = new UIController(this.audio, {
      onStartNew: () => this.requestStartNewAdventure(),
      onContinue: () => this.continueAdventure(),
      onRepeat: () => this.repeatCurrentScene(),
      onToggleAudio: () => this.toggleAudio(),
      onToggleCaptions: () => this.toggleCaptions(),
      onToggleReducedMotion: () => this.toggleReducedMotion(),
      onOpenJournal: () => this.openJournal(),
      onOpenReport: () => this.openScienceReport(),
      onOpenSettings: () => this.openSettingsMenu(),
      onReturnToMainMenu: () => this.returnToMainMenu(),
      onRestartChapter: () => this.restartCurrentChapter(),
      onConfirmStartNewFromSettings: () => this.startNewAdventure(),
      onReplayExperiment: (modal) => this.openExperimentByName(modal),
      onRestartExperiment: (modal) => this.restartExperiment(modal),
      onModalClosed: () => this.handleModalClosed(),
    });

    this.phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'phaser-container',
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#071321',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      render: {
        mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
        antialias: true,
      },
      scene: [AdventureScene],
    });

    this.phaserGame.events.once('adventure-ready', (scene: AdventureScene) => {
      this.adventureScene = scene;
      this.adventureScene.setAdventureScene(this.screen === 'title' ? 'title' : this.save.scene);
      this.syncWindowState();
    });

    this.setupWindowHandle();
    this.bootstrap();
  }

  private async bootstrap(): Promise<void> {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
    const loaded = await loadProgress();
    if (loaded) {
      this.save = loaded;
      this.hasExistingSave = true;
    }
    this.audio.setAudioEnabled(this.save.audioEnabled);
    this.audio.setCaptionsEnabled(this.save.captionsEnabled);
    document.body.classList.toggle('reduced-motion', Boolean(this.save.reducedMotion));
    this.ui.showTitle(this.hasExistingSave);
    registerAutoSave(() => (this.hasExistingSave ? this.save : null));
    this.syncWindowState();
  }

  private requestStartNewAdventure(): void {
    if (!this.hasExistingSave) {
      this.startNewAdventure();
      return;
    }
    this.ui.openConfirmNewAdventure(
      () => this.startNewAdventure(),
      () => {
        this.syncWindowState();
      }
    );
    this.syncWindowState();
  }

  private startNewAdventure(): void {
    const keepAudio = this.audio.isAudioEnabled();
    const keepCaptions = this.audio.isCaptionsEnabled();
    const keepReducedMotion = Boolean(this.save.reducedMotion);

    this.ui.closeSettingsMenu();
    this.transitioningScene = true;
    this.ui.closeModal();
    this.transitioningScene = false;
    this.ui.hideDialogue();
    this.ui.clearHotspots();

    clearProgress();
    this.save = structuredClone(DEFAULT_SAVE);
    this.save.audioEnabled = keepAudio;
    this.save.captionsEnabled = keepCaptions;
    this.save.reducedMotion = keepReducedMotion;
    this.hasExistingSave = false;

    // Reset all in-memory experiment & activity states
    this.oerstedState = undefined;
    this.emBuildState = undefined;
    this.emInvestigateState = undefined;
    this.emInductionState = undefined;
    this.emLiftState = undefined;
    this.motorState = undefined;
    this.generatorState = undefined;
    this.classifyState = undefined;
    this.stationState = undefined;

    this.screen = 'playing';
    this.ui.hideTitle();
    this.enterScene('arrival');
  }

  private openSettingsMenu(): void {
    if (this.screen !== 'playing') return;
    const chapterId = getChapterForScene(this.save.scene);
    this.ui.openSettingsMenu(CHAPTER_META[chapterId].label);
    this.syncWindowState();
  }

  private returnToMainMenu(): void {
    this.ui.closeSettingsMenu();
    this.transitioningScene = true;
    this.ui.closeModal();
    this.transitioningScene = false;
    this.ui.hideDialogue();
    this.ui.clearHotspots();

    // Preserve all saved progress without deleting anything
    this.persist();
    this.screen = 'title';
    this.adventureScene?.setAdventureScene('title');
    this.ui.showTitle(true);
    this.syncWindowState();
  }

  private markChapterUnlocked(chapterId: ChapterId): void {
    if (!Array.isArray(this.save.unlockedChapters)) {
      this.save.unlockedChapters = ['ch1'];
    }
    if (!this.save.unlockedChapters.includes(chapterId)) {
      this.save.unlockedChapters.push(chapterId);
    }
  }

  private removeJournalItems(
    vocabIds: string[],
    conceptIds: string[],
    discoveryIds: string[],
    missionIds: string[],
    badgeIds: string[]
  ): void {
    const vSet = new Set(vocabIds);
    const cSet = new Set(conceptIds);
    const dSet = new Set(discoveryIds);
    const mSet = new Set(missionIds);
    const bSet = new Set(badgeIds);

    this.save.unlockedVocab = this.save.unlockedVocab.filter((id) => !vSet.has(id));
    this.save.unlockedConcepts = this.save.unlockedConcepts.filter((id) => !cSet.has(id));
    this.save.discoveries = this.save.discoveries.filter((id) => !dSet.has(id));
    this.save.completedMissions = this.save.completedMissions.filter((id) => !mSet.has(id));
    this.save.earnedBadges = this.save.earnedBadges.filter((id) => !bSet.has(id));
    for (const cid of conceptIds) {
      delete this.save.conceptMastery[cid];
    }
  }

  private restartCurrentChapter(): void {
    const chapterId = getChapterForScene(this.save.scene);

    // Safely close Settings menu and any open experiment/dialogue before resetting
    this.ui.closeSettingsMenu();
    this.transitioningScene = true;
    this.ui.closeModal();
    this.transitioningScene = false;
    this.ui.hideDialogue();
    this.ui.clearHotspots();

    // Preserve previously unlocked chapters before clearing current chapter completion flags
    this.markChapterUnlocked(chapterId);
    if (this.save.labRestored) this.markChapterUnlocked('ch2');
    if (this.save.materialsRestored) this.markChapterUnlocked('ch3');
    if (this.save.electrostaticsRestored) this.markChapterUnlocked('ch4');
    if (this.save.magneticRestored) this.markChapterUnlocked('ch5');
    if (this.save.emRestored) this.markChapterUnlocked('ch6');
    if (this.save.energyRestored) this.markChapterUnlocked('finale');

    if (chapterId === 'ch1') {
      this.save.demoCompleted = false;
      this.save.workbenchGuidedDone = false;
      this.save.workbenchIndependentDone = false;
      this.save.labRestored = false;
      const ch1Vocab = [
        'electric_circuit',
        'voltage_source',
        'switch',
        'open_circuit',
        'closed_circuit',
        'energy_transformation',
      ];
      if (!this.save.materialsDemoCompleted && !this.save.materialsRestored) {
        ch1Vocab.push('conductor');
      }
      this.removeJournalItems(
        ch1Vocab,
        ['complete_pathway', 'energy_transfer'],
        ['disc_demo_switch', 'disc_guided_loop', 'disc_independent_build', 'disc_lab_repair'],
        ['mission_1'],
        ['circuit_explorer']
      );
    } else if (chapterId === 'ch2') {
      this.save.materialsDemoCompleted = false;
      this.save.conductivityResults = {};
      this.save.materialsExperimentDone = false;
      this.save.materialsApplyDone = false;
      this.save.mysteryResults = {};
      this.save.materialsRestored = false;
      const ch2Vocab = ['insulator', 'mobile_electrons', 'electrical_safety', 'semiconductor'];
      if (!this.save.demoCompleted && !this.save.labRestored) {
        ch2Vocab.push('conductor');
      }
      this.removeJournalItems(
        ch2Vocab,
        ['conductors_insulators', 'semiconductors_intro'],
        [
          'disc_conductor_demo',
          'disc_conductivity_pattern',
          'disc_wire_repair',
          'disc_mystery_samples',
        ],
        ['mission_2'],
        ['materials_investigator']
      );
    } else if (chapterId === 'ch3') {
      this.save.electroPhenomenonDone = false;
      this.save.electroBalloonDone = false;
      this.save.electroBalloonPrediction = '';
      this.save.electroForcesDone = false;
      this.save.electroDischargeDone = false;
      this.save.electroChallengeResults = {};
      this.save.electrostaticsRestored = false;
      this.removeJournalItems(
        [
          'positive_negative_charges',
          'protons_electrons',
          'electron_transfer',
          'static_electricity',
          'attraction_repulsion_vocab',
          'charge_redistribution',
          'electrical_discharge',
        ],
        [
          'charge_imbalance',
          'neutral_polarization',
          'attraction_repulsion',
          'electrical_discharge',
        ],
        [
          'disc_charge_model',
          'disc_balloon_experiment',
          'disc_electrostatic_forces',
          'disc_static_discharge',
          'disc_electrostatic_challenge',
        ],
        ['mission_3'],
        ['electrostatics_investigator']
      );
    } else if (chapterId === 'ch4') {
      this.save.magneticIntroDone = false;
      this.save.magneticPolesDone = false;
      this.save.magneticMaterialsResults = {};
      this.save.magneticMaterialsDone = false;
      this.save.magneticFieldDone = false;
      this.save.magneticTransportDone = false;
      this.save.magneticRestored = false;
      this.removeJournalItems(
        [
          'magnetic_field',
          'magnetic_poles',
          'magnetic_attraction',
          'magnetic_repulsion',
          'magnetic_distance',
          'magnetic_materials',
          'ferromagnetic_metals',
          'magnetic_field_lines',
          'compass_model',
        ],
        [
          'magnetic_fields_poles',
          'magnetic_distance_strength',
          'magnetic_materials_concept',
          'magnetic_field_visualization',
        ],
        [
          'disc_magnetic_noncontact',
          'disc_magnetic_poles_distance',
          'disc_magnetic_materials_pattern',
          'disc_compass_field_map',
          'disc_magnetic_transport_repair',
        ],
        ['mission_4'],
        ['magnetic_investigator']
      );
    } else if (chapterId === 'ch5') {
      this.save.emOerstedDone = false;
      this.save.emBuildDone = false;
      this.save.emInvestigateTrials = [];
      this.save.emInvestigateDone = false;
      this.save.emInductionDone = false;
      this.save.emLiftDone = false;
      this.save.emRestored = false;
      this.oerstedState = undefined;
      this.emBuildState = undefined;
      this.emInvestigateState = undefined;
      this.emInductionState = undefined;
      this.emLiftState = undefined;
      this.removeJournalItems(
        [
          'electromagnetism',
          'electromagnet',
          'wire_coil_turns',
          'iron_core',
          'electromagnetic_induction',
          'fair_investigation',
        ],
        [
          'current_magnetic_field',
          'electromagnet_strength',
          'electromagnetic_induction_concept',
        ],
        [
          'disc_em_oersted',
          'disc_em_build',
          'disc_em_investigate',
          'disc_em_induction',
          'disc_em_lift',
        ],
        ['mission_5'],
        ['electromagnetic_engineer']
      );
    } else if (chapterId === 'ch6') {
      this.save.energyMotorDone = false;
      this.save.energyGeneratorDone = false;
      this.save.energyClassifyDone = false;
      this.save.energyStationDone = false;
      this.save.energyRestored = false;
      this.motorState = undefined;
      this.generatorState = undefined;
      this.classifyState = undefined;
      this.stationState = undefined;
      this.removeJournalItems(
        ['electric_motor', 'electric_generator', 'turbine', 'energy_machine_transform'],
        ['electric_motors_concept', 'electric_generators_concept', 'motors_vs_generators'],
        [
          'disc_energy_motor',
          'disc_energy_generator',
          'disc_energy_classify',
          'disc_energy_station',
        ],
        ['mission_6'],
        ['energy_systems_engineer']
      );
    } else if (chapterId === 'finale') {
      this.save.finaleChallengesDone = [];
      this.save.nexusRestored = false;
      this.save.nexusCompletedDate = undefined;
      this.removeJournalItems(
        [],
        [],
        ['disc_nexus_restoration'],
        ['mission_final'],
        ['nexus_master_scientist']
      );
    }

    this.persist();
    this.refreshHud();
    this.enterScene(CHAPTER_META[chapterId].firstScene);
  }

  private continueAdventure(): void {
    this.screen = 'playing';
    this.ui.hideTitle();
    this.enterScene(this.save.scene === 'title' ? 'arrival' : this.save.scene);
  }

  private persist(): void {
    saveProgress(this.save);
    this.hasExistingSave = true;
    this.syncWindowState();
  }

  private setConceptMastery(conceptId: string, level: MasteryLevel): void {
    const prev = this.save.conceptMastery[conceptId];
    if (!prev || MASTERY_RANK[level] > MASTERY_RANK[prev]) {
      this.save.conceptMastery[conceptId] = level;
      this.persist();
    }
  }

  private unlockJournal(vocabIds: string[], conceptIds: string[], discoveryIds: string[]): void {
    let changed = false;
    for (const v of vocabIds) {
      if (!this.save.unlockedVocab.includes(v)) {
        this.save.unlockedVocab.push(v);
        changed = true;
      }
    }
    for (const c of conceptIds) {
      if (!this.save.unlockedConcepts.includes(c)) {
        this.save.unlockedConcepts.push(c);
        changed = true;
      }
    }
    for (const d of discoveryIds) {
      if (!this.save.discoveries.includes(d)) {
        this.save.discoveries.push(d);
        changed = true;
      }
    }
    if (changed) {
      this.persist();
      this.refreshHud();
    }
  }

  private refreshHud(): void {
    const map: Record<SceneId, { loc: string; mission: string }> = {
      title: {
        loc: 'NEXUS RESEARCH INSTITUTE',
        mission: 'SCIENCE QUEST: THE BLACKOUT',
      },
      arrival: {
        loc: 'NEXUS RESEARCH INSTITUTE — EXTERIOR',
        mission: 'MISSION 1: REPORT TO THE ELECTRICAL SYSTEMS LABORATORY',
      },
      lab_intro: {
        loc: 'ELECTRICAL SYSTEMS LAB (POWER OFFLINE)',
        mission: 'LEARN: INSPECT CIRCUIT COMPONENTS WITH DR. CHEN',
      },
      lab_workbench: {
        loc: 'ELECTRICAL SYSTEMS LAB — WORKBENCH',
        mission: 'PRACTICE: BUILD & TEST A WORKING CIRCUIT',
      },
      lab_repair: {
        loc: 'ELECTRICAL SYSTEMS LAB — MAIN PANEL',
        mission: 'APPLY: DIAGNOSE & RESTORE THE LAB LIGHTING CIRCUIT',
      },
      lab_restored: {
        loc: 'ELECTRICAL SYSTEMS LAB — POWER ONLINE',
        mission: 'MISSION 1 COMPLETE • ENTER MATERIALS RESEARCH LAB (CH. 2)',
      },
      materials_arrival: {
        loc: 'MATERIALS RESEARCH LAB — WING B (OFFLINE)',
        mission: 'CHAPTER 2: MEET DR. ELIAS REED & INVESTIGATE CONDUCTIVITY',
      },
      materials_demo: {
        loc: 'MATERIALS RESEARCH LAB — TESTING STATION',
        mission: 'LEARN: CONDUCTORS, INSULATORS & WIRE SAFETY (SOL PS.9b)',
      },
      materials_experiment: {
        loc: 'MATERIALS RESEARCH LAB — CONDUCTIVITY BENCH',
        mission: 'INVESTIGATE: TEST 8 MATERIALS & RECORD PATTERNS',
      },
      materials_apply: {
        loc: 'MATERIALS RESEARCH LAB — DAMAGED POWER PANEL',
        mission: 'APPLY: REBUILD THE DAMAGED CABLE SAFELY',
      },
      materials_mystery: {
        loc: 'MATERIALS RESEARCH LAB — MYSTERY ANALYZER',
        mission: 'CHALLENGE: INVESTIGATE & CLASSIFY 3 UNKNOWN SAMPLES',
      },
      materials_restored: {
        loc: 'MATERIALS RESEARCH LAB — POWER ONLINE',
        mission: 'CHAPTER 2 COMPLETE • ENTER ELECTROSTATICS LAB (CH. 3)',
      },
      electrostatics_arrival: {
        loc: 'ELECTROSTATICS RESEARCH LAB — WING C (SENSOR FAULT)',
        mission: 'CHAPTER 3: MEET DR. AMARA BROOKS & INVESTIGATE STATIC CHARGES',
      },
      electrostatics_phenomenon: {
        loc: 'ELECTROSTATICS RESEARCH LAB — CENTRAL CONSOLE',
        mission: 'SCENE 1: INVESTIGATE CHARGE IMBALANCE & ELECTRON TRANSFER',
      },
      electrostatics_balloon: {
        loc: 'ELECTROSTATICS RESEARCH LAB — BALLOON STATION',
        mission: 'SCENE 2: CONDUCT THE BALLOON & PAPER EXPERIMENT (SOL PS.9a)',
      },
      electrostatics_forces: {
        loc: 'ELECTROSTATICS RESEARCH LAB — DISPLAY CHAMBER',
        mission: 'SCENE 3: PREDICT & TEST ATTRACTION OR REPULSION',
      },
      electrostatics_discharge: {
        loc: 'ELECTROSTATICS RESEARCH LAB — SENSOR WALL',
        mission: 'SCENE 4: DIAGNOSE STATIC DISCHARGE & GROUND THE SENSOR',
      },
      electrostatics_challenge: {
        loc: 'ELECTROSTATICS RESEARCH LAB — CHALLENGE BENCH',
        mission: 'SCENE 5: PROVE UNKNOWN CHARGES WITH SUFFICIENT EVIDENCE',
      },
      electrostatics_restored: {
        loc: 'ELECTROSTATICS RESEARCH LAB — CALIBRATED ONLINE',
        mission: 'CHAPTER 3 COMPLETE • ENTER MAGNETIC RESEARCH CENTER (CH. 4)',
      },
      magnetic_arrival: {
        loc: 'MAGNETIC RESEARCH CENTER — WING D (TRANSPORT OFFLINE)',
        mission: 'CHAPTER 4: MEET DR. MATEO RIVERA & INVESTIGATE MAGNETIC FIELDS',
      },
      magnetic_intro: {
        loc: 'MAGNETIC RESEARCH CENTER — INVISIBLE FORCE TRACK',
        mission: 'SCENE 1: OBSERVE NON-CONTACT MAGNETIC FORCES (SOL PS.9d)',
      },
      magnetic_poles: {
        loc: 'MAGNETIC RESEARCH CENTER — POLES TESTING STATION',
        mission: 'SCENE 2: INVESTIGATE ATTRACTION, REPULSION & DISTANCE',
      },
      magnetic_materials: {
        loc: 'MAGNETIC RESEARCH CENTER — MATERIALS BENCH',
        mission: 'SCENE 3: TEST 9 MATERIALS & IDENTIFY WHICH ARE MAGNETIC',
      },
      magnetic_field: {
        loc: 'MAGNETIC RESEARCH CENTER — FIELD VISUALIZATION CHAMBER',
        mission: 'SCENE 4: MAP THE INVISIBLE FIELD WITH COMPASS & MODELS',
      },
      magnetic_transport: {
        loc: 'MAGNETIC RESEARCH CENTER — TRANSPORT RAIL SYSTEM',
        mission: 'SCENE 5: RESTORE THE MALFUNCTIONING MAGNETIC TRANSPORT RAIL',
      },
      magnetic_restored: {
        loc: 'MAGNETIC RESEARCH CENTER — SYSTEMS ONLINE',
        mission: 'CHAPTER 4 COMPLETE • ENTER ELECTROMAGNETIC LAB (CH. 5)',
      },
      em_arrival: {
        loc: 'ELECTROMAGNETIC RESEARCH LAB — WING E (LIFT OFFLINE)',
        mission: 'CHAPTER 5: MEET DR. SAMIRA PATEL & INVESTIGATE ELECTROMAGNETISM',
      },
      em_oersted: {
        loc: 'ELECTROMAGNETIC RESEARCH LAB — COMPASS BENCH',
        mission: 'SCENE 1: OBSERVE CURRENT-GENERATED MAGNETIC FIELDS (SOL PS.9e)',
      },
      em_build: {
        loc: 'ELECTROMAGNETIC RESEARCH LAB — ASSEMBLY BENCH',
        mission: 'SCENE 2: BUILD & TEST A SWITCHABLE ELECTROMAGNET',
      },
      em_investigate: {
        loc: 'ELECTROMAGNETIC RESEARCH LAB — CONTROLLED RIG',
        mission: 'SCENE 3: INVESTIGATE ELECTROMAGNET STRENGTH (FAIR TEST)',
      },
      em_induction: {
        loc: 'ELECTROMAGNETIC RESEARCH LAB — INDUCTION BENCH',
        mission: 'SCENE 4: EXPLORE ELECTROMAGNETIC INDUCTION',
      },
      em_lift: {
        loc: 'ELECTROMAGNETIC RESEARCH LAB — OVERHEAD CRANE',
        mission: 'SCENE 5: RESTORE THE MAGNETIC LIFTING SYSTEM',
      },
      em_restored: {
        loc: 'ELECTROMAGNETIC RESEARCH LAB — SYSTEMS ONLINE',
        mission: 'CHAPTER 5 COMPLETE • ENTER ENERGY SYSTEMS CENTER (CH. 6)',
      },
      energy_arrival: {
        loc: 'ENERGY SYSTEMS ENGINEERING CENTER — WING F (OFFLINE)',
        mission: 'CHAPTER 6: MEET DR. JORDAN ELLIS & EXPLORE ENERGY MACHINES',
      },
      energy_motor: {
        loc: 'ENERGY SYSTEMS CENTER — MOTOR BENCH',
        mission: 'SCENE 1: UNDERSTANDING ELECTRIC MOTORS (SOL PS.9f)',
      },
      energy_generator: {
        loc: 'ENERGY SYSTEMS CENTER — GENERATOR BENCH',
        mission: 'SCENE 2: UNDERSTANDING ELECTRICAL GENERATORS',
      },
      energy_classify: {
        loc: 'ENERGY SYSTEMS CENTER — MACHINE ANALYZER',
        mission: 'SCENE 3: MOTOR OR GENERATOR? REAL-WORLD INVESTIGATION',
      },
      energy_station: {
        loc: 'ENERGY SYSTEMS CENTER — MAIN POWER STATION',
        mission: 'SCENE 4: RESTORE THE INSTITUTE MAIN GENERATOR',
      },
      energy_restored: {
        loc: 'ENERGY SYSTEMS CENTER — TURBINES ONLINE',
        mission: 'CHAPTER 6 COMPLETE • LAUNCH THE NEXUS RESTORATION PROTOCOL',
      },
      finale_arrival: {
        loc: 'NEXUS CENTRAL GRID — RESTORATION HUB',
        mission: 'FINAL MISSION: THE NEXUS RESTORATION PROTOCOL (SOL PS.9a–f)',
      },
      finale_protocol: {
        loc: 'NEXUS CENTRAL GRID — SUBSYSTEM VERIFICATION',
        mission: 'FINAL MISSION: VERIFY ALL 6 RESEARCH WINGS',
      },
      finale_celebration: {
        loc: 'NEXUS RESEARCH INSTITUTE — FULLY RESTORED!',
        mission: 'NEXUS MASTER SCIENTIST • ALL SYSTEMS ONLINE!',
      },
    };
    const info = map[this.save.scene];
    this.ui.updateHud(info.loc, info.mission, this.save);
  }

  public enterScene(sceneId: SceneId): void {
    this.save.scene = sceneId;
    this.markChapterUnlocked(getChapterForScene(sceneId));
    this.persist();
    this.refreshHud();
    this.transitioningScene = true;
    this.ui.closeModal();
    this.transitioningScene = false;
    this.ui.clearHotspots();
    this.ui.hideDialogue();
    this.adventureScene?.setAdventureScene(sceneId);

    if (sceneId === 'arrival') {
      this.audio.playSfx('blackout', 'Power surge — emergency amber lights activating');
      this.adventureScene?.playBlackoutSequence();
      this.ui.startDialogue(ARRIVAL_DIALOGUE, () => {
        this.showHotspotsForCurrentScene();
      });
    } else if (sceneId === 'lab_intro') {
      this.ui.startDialogue(LAB_INTRO_DIALOGUE, () => {
        this.showLabHotspots();
        this.openCircuitDemo();
      });
    } else if (sceneId === 'lab_workbench') {
      this.ui.startDialogue(WORKBENCH_INTRO_DIALOGUE, () => {
        this.showLabHotspots();
      });
    } else if (sceneId === 'lab_repair') {
      this.ui.startDialogue(REPAIR_INTRO_DIALOGUE, () => {
        this.showLabHotspots();
      });
    } else if (sceneId === 'lab_restored') {
      this.showLabHotspots();
    } else if (sceneId === 'materials_arrival') {
      this.ui.startDialogue(MATERIALS_ARRIVAL_DIALOGUE, () => {
        this.save.scene = 'materials_demo';
        this.persist();
        this.refreshHud();
        this.showMaterialsHotspots();
        this.openMaterialsDemo();
      });
    } else if (sceneId === 'materials_demo') {
      this.showMaterialsHotspots();
    } else if (sceneId === 'materials_experiment') {
      this.ui.startDialogue(MATERIALS_EXPERIMENT_DIALOGUE, () => {
        this.showMaterialsHotspots();
      });
    } else if (sceneId === 'materials_apply') {
      this.ui.startDialogue(MATERIALS_APPLY_DIALOGUE, () => {
        this.showMaterialsHotspots();
      });
    } else if (sceneId === 'materials_mystery') {
      this.ui.startDialogue(MATERIALS_MYSTERY_DIALOGUE, () => {
        this.showMaterialsHotspots();
      });
    } else if (sceneId === 'materials_restored') {
      this.showMaterialsHotspots();
    } else if (sceneId === 'electrostatics_arrival') {
      this.audio.playSfx('spark', 'Electrostatic crackle from the Van de Graaff generator');
      this.ui.startDialogue(ELECTRO_ARRIVAL_DIALOGUE, () => {
        this.save.scene = 'electrostatics_phenomenon';
        this.persist();
        this.refreshHud();
        this.showElectrostaticsHotspots();
        this.openElectroPhenomenon();
      });
    } else if (sceneId === 'electrostatics_phenomenon') {
      this.showElectrostaticsHotspots();
    } else if (sceneId === 'electrostatics_balloon') {
      this.ui.startDialogue(ELECTRO_BALLOON_DIALOGUE, () => {
        this.showElectrostaticsHotspots();
      });
    } else if (sceneId === 'electrostatics_forces') {
      this.ui.startDialogue(ELECTRO_FORCES_DIALOGUE, () => {
        this.showElectrostaticsHotspots();
      });
    } else if (sceneId === 'electrostatics_discharge') {
      this.ui.startDialogue(ELECTRO_DISCHARGE_DIALOGUE, () => {
        this.showElectrostaticsHotspots();
      });
    } else if (sceneId === 'electrostatics_challenge') {
      this.ui.startDialogue(ELECTRO_CHALLENGE_DIALOGUE, () => {
        this.showElectrostaticsHotspots();
      });
    } else if (sceneId === 'electrostatics_restored') {
      this.showElectrostaticsHotspots();
    } else if (sceneId === 'magnetic_arrival') {
      this.audio.playSfx('hum', 'Magnetic field hum inside the Magnetic Research Center');
      this.ui.startDialogue(MAGNETIC_ARRIVAL_DIALOGUE, () => {
        this.save.scene = 'magnetic_intro';
        this.persist();
        this.refreshHud();
        this.showMagneticHotspots();
        this.openMagneticIntro();
      });
    } else if (sceneId === 'magnetic_intro') {
      this.showMagneticHotspots();
    } else if (sceneId === 'magnetic_poles') {
      this.ui.startDialogue(MAGNETIC_POLES_DIALOGUE, () => {
        this.showMagneticHotspots();
      });
    } else if (sceneId === 'magnetic_materials') {
      this.ui.startDialogue(MAGNETIC_MATERIALS_DIALOGUE, () => {
        this.showMagneticHotspots();
      });
    } else if (sceneId === 'magnetic_field') {
      this.ui.startDialogue(MAGNETIC_FIELD_DIALOGUE, () => {
        this.showMagneticHotspots();
      });
    } else if (sceneId === 'magnetic_transport') {
      this.ui.startDialogue(MAGNETIC_TRANSPORT_DIALOGUE, () => {
        this.showMagneticHotspots();
      });
    } else if (sceneId === 'magnetic_restored') {
      this.showMagneticHotspots();
    } else if (sceneId === 'em_arrival') {
      this.audio.playSfx('hum', 'Electromagnetic Research Laboratory — overhead crane offline');
      this.ui.startDialogue(EM_ARRIVAL_DIALOGUE, () => {
        this.save.scene = 'em_oersted';
        this.persist();
        this.refreshHud();
        this.showEmHotspots();
        this.openEmOersted();
      });
    } else if (sceneId === 'em_oersted') {
      this.showEmHotspots();
    } else if (sceneId === 'em_build') {
      this.ui.startDialogue(EM_BUILD_DIALOGUE, () => {
        this.showEmHotspots();
      });
    } else if (sceneId === 'em_investigate') {
      this.ui.startDialogue(EM_INVESTIGATE_DIALOGUE, () => {
        this.showEmHotspots();
      });
    } else if (sceneId === 'em_induction') {
      this.ui.startDialogue(EM_INDUCTION_DIALOGUE, () => {
        this.showEmHotspots();
      });
    } else if (sceneId === 'em_lift') {
      this.ui.startDialogue(EM_LIFT_DIALOGUE, () => {
        this.showEmHotspots();
      });
    } else if (sceneId === 'em_restored') {
      this.showEmHotspots();
    } else if (sceneId === 'energy_arrival') {
      this.audio.playSfx('hum', 'Energy Systems Engineering Center — main generators offline');
      this.ui.startDialogue(ENERGY_ARRIVAL_DIALOGUE, () => {
        this.save.scene = 'energy_motor';
        this.persist();
        this.refreshHud();
        this.showEnergyHotspots();
        this.openEnergyMotor();
      });
    } else if (sceneId === 'energy_motor') {
      this.showEnergyHotspots();
    } else if (sceneId === 'energy_generator') {
      this.ui.startDialogue(ENERGY_GENERATOR_DIALOGUE, () => {
        this.showEnergyHotspots();
      });
    } else if (sceneId === 'energy_classify') {
      this.ui.startDialogue(ENERGY_CLASSIFY_DIALOGUE, () => {
        this.showEnergyHotspots();
      });
    } else if (sceneId === 'energy_station') {
      this.ui.startDialogue(ENERGY_STATION_DIALOGUE, () => {
        this.showEnergyHotspots();
      });
    } else if (sceneId === 'energy_restored') {
      this.showEnergyHotspots();
    } else if (sceneId === 'finale_arrival') {
      this.ui.startDialogue(FINALE_INTRO_DIALOGUE, () => {
        this.save.scene = 'finale_protocol';
        this.persist();
        this.refreshHud();
        this.showFinaleHotspots();
        this.openFinaleProtocol();
      });
    } else if (sceneId === 'finale_protocol') {
      this.showFinaleHotspots();
    } else if (sceneId === 'finale_celebration') {
      this.showFinaleHotspots();
    }

    this.syncWindowState();
  }

  private handleModalClosed(): void {
    if (!this.transitioningScene && this.screen === 'playing' && !this.ui.isDialogueVisible()) {
      this.showHotspotsForCurrentScene();
    }
    this.syncWindowState();
  }

  private showHotspotsForCurrentScene(): void {
    const s = this.save.scene;
    if (s === 'arrival') {
      this.ui.setHotspots([
        {
          id: 'enter_lab',
          label: 'Enter Electrical Systems Laboratory',
          rx: 0.64,
          ry: 0.56,
          onClick: () => this.enterScene('lab_intro'),
        },
      ]);
    } else if (s.startsWith('lab_')) {
      this.showLabHotspots();
    } else if (s.startsWith('materials_')) {
      this.showMaterialsHotspots();
    } else if (s.startsWith('electrostatics_')) {
      this.showElectrostaticsHotspots();
    } else if (s.startsWith('magnetic_')) {
      this.showMagneticHotspots();
    } else if (s.startsWith('em_')) {
      this.showEmHotspots();
    } else if (s.startsWith('energy_')) {
      this.showEnergyHotspots();
    } else if (s.startsWith('finale_')) {
      this.showFinaleHotspots();
    }
  }

  private showLabHotspots(): void {
    if (this.save.scene === 'lab_intro') {
      this.ui.setHotspots([
        {
          id: 'lab_demo_station',
          label: this.save.demoCompleted
            ? 'Replay Interactive Circuit Model'
            : 'Open Interactive Circuit Model',
          rx: 0.46,
          ry: 0.62,
          onClick: () => this.openCircuitDemo(),
        },
      ]);
    } else if (this.save.scene === 'lab_workbench') {
      this.ui.setHotspots([
        {
          id: 'workbench',
          label: 'Use Circuit-Testing Workbench',
          rx: 0.46,
          ry: 0.62,
          onClick: () => this.openWorkbench(),
        },
        {
          id: 'review_demo',
          label: 'Review Circuit Model',
          rx: 0.24,
          ry: 0.68,
          onClick: () => this.openCircuitDemo(),
        },
      ]);
    } else if (this.save.scene === 'lab_repair') {
      this.ui.setHotspots([
        {
          id: 'breaker_panel',
          label: 'Inspect Main Lighting Panel',
          rx: 0.86,
          ry: 0.52,
          onClick: () => this.openRepairChallenge(),
        },
        {
          id: 'workbench_revisit',
          label: 'Practice on Workbench',
          rx: 0.46,
          ry: 0.62,
          onClick: () => this.openWorkbench(),
        },
      ]);
    } else if (this.save.scene === 'lab_restored') {
      this.ui.setHotspots([
        {
          id: 'enter_materials_lab',
          label: 'Enter Materials Research Lab (Ch. 2)',
          rx: 0.86,
          ry: 0.56,
          onClick: () => this.enterScene('materials_arrival'),
        },
        {
          id: 'revisit_workbench',
          label: 'Revisit Circuit Workbench',
          rx: 0.48,
          ry: 0.68,
          onClick: () => this.openWorkbench(),
        },
        {
          id: 'revisit_demo',
          label: 'Review Circuit Model',
          rx: 0.24,
          ry: 0.68,
          onClick: () => this.openCircuitDemo(),
        },
      ]);
    }
  }

  private showMaterialsHotspots(): void {
    if (this.save.scene === 'materials_arrival' || this.save.scene === 'materials_demo') {
      this.ui.setHotspots([
        {
          id: 'mat_demo_station',
          label: this.save.materialsDemoCompleted
            ? 'Replay Conductors & Insulators Demo'
            : 'Start Conductors & Insulators Demo',
          rx: 0.5,
          ry: 0.58,
          onClick: () => this.openMaterialsDemo(),
        },
      ]);
    } else if (this.save.scene === 'materials_experiment') {
      this.ui.setHotspots([
        {
          id: 'mat_exp_station',
          label: 'Use Conductivity Testing Station',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openConductivityExperiment(),
        },
        {
          id: 'mat_review_demo',
          label: 'Review Conductors Demo',
          rx: 0.22,
          ry: 0.66,
          onClick: () => this.openMaterialsDemo(),
        },
      ]);
    } else if (this.save.scene === 'materials_apply') {
      this.ui.setHotspots([
        {
          id: 'mat_damaged_panel',
          label: 'Repair Damaged Electrical Connection',
          rx: 0.84,
          ry: 0.48,
          onClick: () => this.openMaterialsApply(),
        },
        {
          id: 'mat_revisit_exp',
          label: 'Revisit Conductivity Station',
          rx: 0.48,
          ry: 0.6,
          onClick: () => this.openConductivityExperiment(),
        },
      ]);
    } else if (this.save.scene === 'materials_mystery') {
      this.ui.setHotspots([
        {
          id: 'mat_mystery_station',
          label: 'Analyze Unknown Mystery Samples',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openMysteryChallenge(),
        },
        {
          id: 'mat_revisit_exp2',
          label: 'Review Conductivity Station',
          rx: 0.22,
          ry: 0.66,
          onClick: () => this.openConductivityExperiment(),
        },
      ]);
    } else if (this.save.scene === 'materials_restored') {
      this.ui.setHotspots([
        {
          id: 'enter_electrostatics_lab',
          label: 'Enter Electrostatics Research Lab (Ch. 3)',
          rx: 0.85,
          ry: 0.54,
          onClick: () => this.enterScene('electrostatics_arrival'),
        },
        {
          id: 'revisit_conductivity',
          label: 'Revisit Conductivity Lab',
          rx: 0.5,
          ry: 0.62,
          onClick: () => this.openConductivityExperiment(),
        },
        {
          id: 'revisit_mystery',
          label: 'Revisit Mystery Samples',
          rx: 0.26,
          ry: 0.62,
          onClick: () => this.openMysteryChallenge(),
        },
        {
          id: 'back_to_ch1',
          label: '← Electrical Systems Lab (Ch. 1)',
          rx: 0.16,
          ry: 0.78,
          onClick: () => this.enterScene('lab_restored'),
        },
      ]);
    }
  }

  private showElectrostaticsHotspots(): void {
    const s = this.save.scene;
    if (s === 'electrostatics_arrival' || s === 'electrostatics_phenomenon') {
      this.ui.setHotspots([
        {
          id: 'electro_phen_station',
          label: this.save.electroPhenomenonDone
            ? 'Replay Strange Phenomenon Model'
            : 'Open Strange Phenomenon Model',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openElectroPhenomenon(),
        },
      ]);
    } else if (s === 'electrostatics_balloon') {
      this.ui.setHotspots([
        {
          id: 'electro_balloon_station',
          label: 'Start Balloon Experiment',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openElectroBalloon(),
        },
        {
          id: 'electro_review_phen',
          label: 'Review Atomic Charge Model',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openElectroPhenomenon(),
        },
      ]);
    } else if (s === 'electrostatics_forces') {
      this.ui.setHotspots([
        {
          id: 'electro_forces_station',
          label: 'Test Attraction or Repulsion?',
          rx: 0.5,
          ry: 0.54,
          onClick: () => this.openElectroForces(),
        },
        {
          id: 'electro_revisit_balloon',
          label: 'Revisit Balloon Experiment',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openElectroBalloon(),
        },
      ]);
    } else if (s === 'electrostatics_discharge') {
      this.ui.setHotspots([
        {
          id: 'electro_sensor_wall',
          label: 'Inspect Sparking Electrostatic Sensor',
          rx: 0.85,
          ry: 0.48,
          onClick: () => this.openElectroDischarge(),
        },
        {
          id: 'electro_revisit_forces',
          label: 'Revisit Attraction / Repulsion Lab',
          rx: 0.48,
          ry: 0.64,
          onClick: () => this.openElectroForces(),
        },
      ]);
    } else if (s === 'electrostatics_challenge') {
      this.ui.setHotspots([
        {
          id: 'electro_challenge_station',
          label: 'Start Final Electrostatic Challenge',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openElectroChallenge(),
        },
        {
          id: 'electro_revisit_discharge',
          label: 'Review Static Discharge Sensor',
          rx: 0.85,
          ry: 0.52,
          onClick: () => this.openElectroDischarge(),
        },
      ]);
    } else if (s === 'electrostatics_restored') {
      this.ui.setHotspots([
        {
          id: 'enter_magnetic_lab',
          label: 'Enter Magnetic Research Center (Ch. 4)',
          rx: 0.84,
          ry: 0.54,
          onClick: () => this.enterScene('magnetic_arrival'),
        },
        {
          id: 'revisit_electro_balloon',
          label: 'Replay Balloon Experiment',
          rx: 0.48,
          ry: 0.56,
          onClick: () => this.openElectroBalloon(),
        },
        {
          id: 'revisit_electro_challenge',
          label: 'Replay Electrostatic Challenge',
          rx: 0.48,
          ry: 0.72,
          onClick: () => this.openElectroChallenge(),
        },
        {
          id: 'back_to_ch2',
          label: '← Materials Research Lab (Ch. 2)',
          rx: 0.16,
          ry: 0.78,
          onClick: () => this.enterScene('materials_restored'),
        },
      ]);
    }
  }

  private showMagneticHotspots(): void {
    const s = this.save.scene;
    if (s === 'magnetic_arrival' || s === 'magnetic_intro') {
      this.ui.setHotspots([
        {
          id: 'mag_intro_station',
          label: this.save.magneticIntroDone
            ? 'Replay Invisible Force Demo'
            : 'Start Invisible Force Demo',
          rx: 0.48,
          ry: 0.58,
          onClick: () => this.openMagneticIntro(),
        },
      ]);
    } else if (s === 'magnetic_poles') {
      this.ui.setHotspots([
        {
          id: 'mag_poles_station',
          label: 'Open Attraction & Repulsion Workbench',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openMagneticPoles(),
        },
        {
          id: 'mag_revisit_intro',
          label: 'Review Invisible Force Demo',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openMagneticIntro(),
        },
      ]);
    } else if (s === 'magnetic_materials') {
      this.ui.setHotspots([
        {
          id: 'mag_materials_station',
          label: 'Test Which Materials Are Magnetic',
          rx: 0.52,
          ry: 0.56,
          onClick: () => this.openMagneticMaterials(),
        },
        {
          id: 'mag_revisit_poles',
          label: 'Revisit Poles Workbench',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openMagneticPoles(),
        },
      ]);
    } else if (s === 'magnetic_field') {
      this.ui.setHotspots([
        {
          id: 'mag_field_chamber',
          label: 'Enter Magnetic Field Chamber',
          rx: 0.5,
          ry: 0.48,
          onClick: () => this.openMagneticField(),
        },
        {
          id: 'mag_revisit_materials',
          label: 'Review Magnetic Materials Bench',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openMagneticMaterials(),
        },
      ]);
    } else if (s === 'magnetic_transport') {
      this.ui.setHotspots([
        {
          id: 'mag_transport_rail',
          label: 'Repair Magnetic Transport System',
          rx: 0.82,
          ry: 0.52,
          onClick: () => this.openMagneticTransport(),
        },
        {
          id: 'mag_revisit_field',
          label: 'Review Field Visualization Chamber',
          rx: 0.48,
          ry: 0.54,
          onClick: () => this.openMagneticField(),
        },
      ]);
    } else if (s === 'magnetic_restored') {
      this.ui.setHotspots([
        {
          id: 'enter_em_lab',
          label: 'Enter Electromagnetic Lab (Ch. 5)',
          rx: 0.84,
          ry: 0.52,
          onClick: () => this.enterScene('em_arrival'),
        },
        {
          id: 'revisit_mag_field',
          label: 'Replay Field Visualization Chamber',
          rx: 0.5,
          ry: 0.52,
          onClick: () => this.openMagneticField(),
        },
        {
          id: 'revisit_mag_transport',
          label: 'Replay Transport Challenge',
          rx: 0.5,
          ry: 0.68,
          onClick: () => this.openMagneticTransport(),
        },
        {
          id: 'back_to_ch3',
          label: '← Electrostatics Lab (Ch. 3)',
          rx: 0.16,
          ry: 0.78,
          onClick: () => this.enterScene('electrostatics_restored'),
        },
      ]);
    }
  }

  private showEmHotspots(): void {
    const s = this.save.scene;
    if (s === 'em_arrival' || s === 'em_oersted') {
      const inProgress =
        Boolean(this.oerstedState) &&
        this.oerstedState!.stage !== 'connect' &&
        this.oerstedState!.stage !== 'done';
      this.ui.setHotspots([
        {
          id: 'em_oersted_station',
          label: inProgress
            ? 'Resume Unexpected Magnetic Field Lab'
            : this.save.emOerstedDone
              ? 'Replay Unexpected Magnetic Field Lab'
              : 'Open Unexpected Magnetic Field Lab',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openEmOersted(),
        },
      ]);
    } else if (s === 'em_build') {
      this.ui.setHotspots([
        {
          id: 'em_build_station',
          label: 'Build an Electromagnet',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openEmBuild(),
        },
        {
          id: 'em_revisit_oersted',
          label: 'Review Current & Compass Lab',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openEmOersted(),
        },
      ]);
    } else if (s === 'em_investigate') {
      this.ui.setHotspots([
        {
          id: 'em_investigate_station',
          label: 'Investigate Electromagnet Strength',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openEmInvestigate(),
        },
        {
          id: 'em_revisit_build',
          label: 'Revisit Electromagnet Assembly',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openEmBuild(),
        },
      ]);
    } else if (s === 'em_induction') {
      this.ui.setHotspots([
        {
          id: 'em_induction_station',
          label: 'Explore Electromagnetic Induction',
          rx: 0.5,
          ry: 0.54,
          onClick: () => this.openEmInduction(),
        },
        {
          id: 'em_revisit_investigate',
          label: 'Review Strength Investigation',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openEmInvestigate(),
        },
      ]);
    } else if (s === 'em_lift') {
      this.ui.setHotspots([
        {
          id: 'em_lift_crane',
          label: 'Restore Overhead Magnetic Lift',
          rx: 0.82,
          ry: 0.48,
          onClick: () => this.openEmLift(),
        },
        {
          id: 'em_revisit_induction',
          label: 'Review Induction Lab',
          rx: 0.48,
          ry: 0.6,
          onClick: () => this.openEmInduction(),
        },
      ]);
    } else if (s === 'em_restored') {
      this.ui.setHotspots([
        {
          id: 'enter_energy_center',
          label: 'Enter Energy Systems Center (Ch. 6)',
          rx: 0.84,
          ry: 0.52,
          onClick: () => this.enterScene('energy_arrival'),
        },
        {
          id: 'revisit_em_induction',
          label: 'Replay Induction Lab',
          rx: 0.48,
          ry: 0.54,
          onClick: () => this.openEmInduction(),
        },
        {
          id: 'revisit_em_lift',
          label: 'Replay Magnetic Lift Challenge',
          rx: 0.48,
          ry: 0.7,
          onClick: () => this.openEmLift(),
        },
        {
          id: 'back_to_ch4',
          label: '← Magnetic Research Center (Ch. 4)',
          rx: 0.16,
          ry: 0.78,
          onClick: () => this.enterScene('magnetic_restored'),
        },
      ]);
    }
  }

  private showEnergyHotspots(): void {
    const s = this.save.scene;
    if (s === 'energy_arrival' || s === 'energy_motor') {
      const inProgress =
        Boolean(this.motorState) &&
        this.motorState!.stage !== 'connect' &&
        this.motorState!.stage !== 'done';
      this.ui.setHotspots([
        {
          id: 'energy_motor_station',
          label: inProgress
            ? 'Resume Electric Motor Lab'
            : this.save.energyMotorDone
              ? 'Replay Electric Motor Lab'
              : 'Open Electric Motor Lab',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openEnergyMotor(),
        },
      ]);
    } else if (s === 'energy_generator') {
      const inProgress =
        Boolean(this.generatorState) &&
        this.generatorState!.stage !== 'done' &&
        (this.generatorState!.testedSlow || this.generatorState!.testedFast);
      this.ui.setHotspots([
        {
          id: 'energy_gen_station',
          label: inProgress
            ? 'Resume Hand-Cranked Generator Lab'
            : this.save.energyGeneratorDone
              ? 'Replay Hand-Cranked Generator Lab'
              : 'Open Hand-Cranked Generator Lab',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openEnergyGenerator(),
        },
        {
          id: 'energy_revisit_motor',
          label: 'Review Electric Motor Lab',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openEnergyMotor(),
        },
      ]);
    } else if (s === 'energy_classify') {
      const inProgress =
        Boolean(this.classifyState) &&
        this.classifyState!.phase !== 'done' &&
        (this.classifyState!.testedIds.length > 0 || this.classifyState!.solvedIds.length > 0);
      this.ui.setHotspots([
        {
          id: 'energy_classify_station',
          label: inProgress
            ? 'Resume: Motor or Generator?'
            : this.save.energyClassifyDone
              ? 'Replay: Motor or Generator?'
              : 'Investigate: Motor or Generator?',
          rx: 0.5,
          ry: 0.56,
          onClick: () => this.openEnergyClassify(),
        },
        {
          id: 'energy_revisit_gen',
          label: 'Review Generator Lab',
          rx: 0.22,
          ry: 0.68,
          onClick: () => this.openEnergyGenerator(),
        },
      ]);
    } else if (s === 'energy_station') {
      const inProgress =
        Boolean(this.stationState) &&
        this.stationState!.stage !== 'inspect' &&
        this.stationState!.stage !== 'done';
      this.ui.setHotspots([
        {
          id: 'energy_power_station',
          label: inProgress
            ? 'Resume Main Power Station Restoration'
            : this.save.energyStationDone
              ? 'Replay Main Power Station Challenge'
              : 'Restore Main Power Station Generator',
          rx: 0.8,
          ry: 0.52,
          onClick: () => this.openEnergyStation(),
        },
        {
          id: 'energy_revisit_classify',
          label: 'Review Motor vs. Generator',
          rx: 0.46,
          ry: 0.62,
          onClick: () => this.openEnergyClassify(),
        },
      ]);
    } else if (s === 'energy_restored') {
      this.ui.setHotspots([
        {
          id: 'launch_final_mission',
          label: '⚡ Launch Final Mission: Nexus Restoration Protocol',
          rx: 0.56,
          ry: 0.48,
          onClick: () => this.enterScene('finale_arrival'),
        },
        {
          id: 'revisit_energy_gen',
          label: 'Replay Generator Lab',
          rx: 0.46,
          ry: 0.68,
          onClick: () => this.openEnergyGenerator(),
        },
        {
          id: 'back_to_ch5',
          label: '← Electromagnetic Lab (Ch. 5)',
          rx: 0.16,
          ry: 0.78,
          onClick: () => this.enterScene('em_restored'),
        },
      ]);
    }
  }

  private showFinaleHotspots(): void {
    if (this.save.scene === 'finale_arrival' || this.save.scene === 'finale_protocol') {
      this.ui.setHotspots([
        {
          id: 'open_nexus_protocol',
          label: '⚡ Open Nexus Restoration Protocol (6 Challenges)',
          rx: 0.52,
          ry: 0.52,
          onClick: () => this.openFinaleProtocol(),
        },
      ]);
    } else if (this.save.scene === 'finale_celebration') {
      this.ui.setHotspots([
        {
          id: 'view_master_cert',
          label: '🏆 View Master Scientist Certification & Badges',
          rx: 0.52,
          ry: 0.48,
          onClick: () => this.openFinaleCelebration(),
        },
        {
          id: 'print_completion_cert',
          label: '🖨 Printable Completion Certificate',
          rx: 0.52,
          ry: 0.62,
          onClick: () => this.openCompletionCertificate(),
        },
        {
          id: 'revisit_energy_wing',
          label: '← Return to Energy Systems Center',
          rx: 0.2,
          ry: 0.78,
          onClick: () => this.enterScene('energy_restored'),
        },
      ]);
    }
  }

  private resetEmInvestigateData(): void {
    this.emInvestigateState = undefined;
    this.save.emInvestigateTrials = [];
    this.save.emInvestigateDone = false;
    // Remove only Scene 3-specific Science Journal records, preserving all prior scenes, chapters, and badges
    this.save.unlockedVocab = this.save.unlockedVocab.filter((v) => v !== 'fair_investigation');
    this.save.discoveries = this.save.discoveries.filter((d) => d !== 'disc_em_investigate');
    if (!this.save.emRestored && this.save.conceptMastery['electromagnet_strength'] === 'practiced') {
      this.save.conceptMastery['electromagnet_strength'] = 'introduced';
    }
    this.persist();
    this.refreshHud();
  }

  private restartExperiment(name: ModalName): void {
    if (name === 'em_oersted') {
      this.oerstedState = undefined;
    } else if (name === 'em_build') {
      this.emBuildState = undefined;
    } else if (name === 'em_investigate') {
      this.resetEmInvestigateData();
    } else if (name === 'em_induction') {
      this.emInductionState = undefined;
    } else if (name === 'em_lift') {
      this.emLiftState = undefined;
    } else if (name === 'energy_motor') {
      this.motorState = undefined;
    } else if (name === 'energy_generator') {
      this.generatorState = undefined;
    } else if (name === 'energy_classify') {
      this.classifyState = undefined;
    } else if (name === 'energy_station') {
      this.stationState = undefined;
    } else if (name === 'finale_protocol') {
      this.save.finaleChallengesDone = [];
      this.persist();
      this.refreshHud();
    }
    this.openExperimentByName(name);
  }

  private openExperimentByName(name: ModalName): void {
    this.transitioningScene = true;
    this.ui.closeModal();
    this.transitioningScene = false;
    if (name === 'demo') this.openCircuitDemo();
    else if (name === 'workbench') this.openWorkbench();
    else if (name === 'repair') this.openRepairChallenge();
    else if (name === 'journal') this.openJournal();
    else if (name === 'science_report') this.openScienceReport();
    else if (name === 'certificate') this.openCompletionCertificate();
    else if (name === 'materials_demo') this.openMaterialsDemo();
    else if (name === 'materials_experiment') this.openConductivityExperiment();
    else if (name === 'materials_apply') this.openMaterialsApply();
    else if (name === 'materials_mystery') this.openMysteryChallenge();
    else if (name === 'electro_phenomenon') this.openElectroPhenomenon();
    else if (name === 'electro_balloon') this.openElectroBalloon();
    else if (name === 'electro_forces') this.openElectroForces();
    else if (name === 'electro_discharge') this.openElectroDischarge();
    else if (name === 'electro_challenge') this.openElectroChallenge();
    else if (name === 'magnetic_intro') this.openMagneticIntro();
    else if (name === 'magnetic_poles') this.openMagneticPoles();
    else if (name === 'magnetic_materials') this.openMagneticMaterials();
    else if (name === 'magnetic_field') this.openMagneticField();
    else if (name === 'magnetic_transport') this.openMagneticTransport();
    else if (name === 'em_oersted') this.openEmOersted();
    else if (name === 'em_build') this.openEmBuild();
    else if (name === 'em_investigate') this.openEmInvestigate();
    else if (name === 'em_induction') this.openEmInduction();
    else if (name === 'em_lift') this.openEmLift();
    else if (name === 'energy_motor') this.openEnergyMotor();
    else if (name === 'energy_generator') this.openEnergyGenerator();
    else if (name === 'energy_classify') this.openEnergyClassify();
    else if (name === 'energy_station') this.openEnergyStation();
    else if (name === 'finale_protocol') this.openFinaleProtocol();
    else if (name === 'finale_celebration') this.openFinaleCelebration();
  }

  // ============================================================
  // CHAPTER 1 MODALS (PRESERVED)
  // ============================================================

  public openCircuitDemo(): void {
    const { body, footer } = this.ui.openModal(
      'demo',
      'INTERACTIVE CIRCUIT MODEL',
      'Learn & Explore: Inspect each component and toggle the switch (SOL PS.9c)',
      true
    );
    this.setConceptMastery('complete_pathway', 'introduced');
    this.setConceptMastery('energy_transfer', 'introduced');
    mountCircuitDemo(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onComplete: () => {
        this.save.demoCompleted = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'lab_intro') {
          this.enterScene('lab_workbench');
        }
      },
    });
    this.syncWindowState();
  }

  public openWorkbench(): void {
    const { body, footer } = this.ui.openModal(
      'workbench',
      'CIRCUIT-TESTING WORKBENCH',
      'Practice: Build, test, and troubleshoot working electric circuits',
      true
    );
    mountCircuitWorkbench(body, footer, {
      audio: this.audio,
      startAtIndependent: this.save.workbenchGuidedDone && !this.save.workbenchIndependentDone,
      onGuidedDone: () => {
        this.save.workbenchGuidedDone = true;
        this.setConceptMastery('complete_pathway', 'practiced');
        this.unlockJournal([], [], ['disc_guided_loop']);
      },
      onAllComplete: () => {
        this.save.workbenchGuidedDone = true;
        this.save.workbenchIndependentDone = true;
        this.setConceptMastery('complete_pathway', 'practiced');
        this.setConceptMastery('energy_transfer', 'practiced');
        this.unlockJournal([], [], ['disc_guided_loop', 'disc_independent_build']);
        this.ui.closeModal();
        if (this.save.scene === 'lab_workbench') {
          this.enterScene('lab_repair');
        }
      },
    });
    this.syncWindowState();
  }

  public openRepairChallenge(): void {
    const { body, footer } = this.ui.openModal(
      'repair',
      'MAIN LABORATORY LIGHTING PANEL',
      'Apply & Reinforce: Inspect, Predict, Repair, Test, and Explain (SOL PS.1 & PS.9c)',
      true
    );
    mountLabRepairChallenge(body, footer, {
      audio: this.audio,
      onRepairedAndExplained: () => {
        this.ui.closeModal();
        this.triggerLabRestoration();
      },
    });
    this.syncWindowState();
  }

  private triggerLabRestoration(): void {
    this.save.labRestored = true;
    this.save.scene = 'lab_restored';
    this.setConceptMastery('complete_pathway', 'mastered');
    this.setConceptMastery('energy_transfer', 'mastered');
    if (!this.save.completedMissions.includes('mission_1')) {
      this.save.completedMissions.push('mission_1');
    }
    if (!this.save.earnedBadges.includes('circuit_explorer')) {
      this.save.earnedBadges.push('circuit_explorer');
    }
    this.unlockJournal([], [], ['disc_lab_repair']);
    this.persist();
    this.refreshHud();
    this.ui.clearHotspots();

    this.audio.playSfx('powerup', 'Laboratory main power activating — lights and consoles online!');
    this.adventureScene?.playPowerUpSequence(() => {
      this.ui.startDialogue(RESTORED_DIALOGUE, () => {
        this.audio.playSfx('badge', 'Circuit Explorer Research Badge awarded!');
        this.ui.openBadgeCeremony(() => {
          this.ui.startDialogue(CH2_EMERGENCY_DIALOGUE, () => {
            this.showLabHotspots();
          });
        });
      });
    });
  }

  // ============================================================
  // CHAPTER 2 MODALS (PRESERVED — UNLOCKS CHAPTER 3)
  // ============================================================

  public openMaterialsDemo(): void {
    const { body, footer } = this.ui.openModal(
      'materials_demo',
      'CONDUCTORS & INSULATORS DEMONSTRATION',
      'Learn & Explore: Observe how different materials behave in a circuit (SOL PS.9b)',
      true
    );
    mountMaterialsDemo(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.materialsDemoCompleted = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'materials_arrival' || this.save.scene === 'materials_demo') {
          this.enterScene('materials_experiment');
        }
      },
    });
    this.syncWindowState();
  }

  public openConductivityExperiment(): void {
    const { body, footer } = this.ui.openModal(
      'materials_experiment',
      'CONDUCTIVITY TESTING STATION',
      'Investigate: Test 8 materials, record observations, and identify patterns (SOL PS.9b & PS.1)',
      true
    );
    mountConductivityExperiment(body, footer, {
      audio: this.audio,
      initialResults: this.save.conductivityResults,
      onRecordResult: (matId, rec) => {
        this.save.conductivityResults[matId] = rec;
        this.setConceptMastery('conductors_insulators', 'practiced');
        this.persist();
        this.refreshHud();
      },
      onResetAll: () => {
        this.save.conductivityResults = {};
        this.persist();
        this.refreshHud();
      },
      onComplete: () => {
        this.save.materialsExperimentDone = true;
        this.setConceptMastery('conductors_insulators', 'practiced');
        this.unlockJournal([], [], ['disc_conductivity_pattern']);
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'materials_experiment') {
          this.enterScene('materials_apply');
        }
      },
    });
    this.syncWindowState();
  }

  public openMaterialsApply(): void {
    const { body, footer } = this.ui.openModal(
      'materials_apply',
      'DAMAGED ELECTRICAL CONNECTION REPAIR',
      'Apply the Science: Select a safe conductor core and insulating jacket using your evidence',
      true
    );
    mountMaterialsApply(body, footer, {
      audio: this.audio,
      conductivityResults: this.save.conductivityResults,
      onComplete: () => {
        this.save.materialsApplyDone = true;
        this.unlockJournal([], [], ['disc_wire_repair']);
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'materials_apply') {
          this.enterScene('materials_mystery');
        }
      },
    });
    this.syncWindowState();
  }

  public openMysteryChallenge(): void {
    const { body, footer } = this.ui.openModal(
      'materials_mystery',
      'UNKNOWN MATERIAL CHALLENGE',
      'Independent Investigation: Predict, Test, Observe, Record, Classify & Explain (SOL PS.1 & PS.9b)',
      true
    );
    mountMysteryChallenge(body, footer, {
      audio: this.audio,
      initialResults: this.save.mysteryResults,
      onRecordMystery: (sampleId, rec) => {
        this.save.mysteryResults[sampleId] = rec;
        this.persist();
        this.refreshHud();
      },
      onResetAll: () => {
        this.save.mysteryResults = {};
        this.persist();
        this.refreshHud();
      },
      onAllSolved: () => {
        this.ui.closeModal();
        this.triggerMaterialsLabRestoration();
      },
    });
    this.syncWindowState();
  }

  private triggerMaterialsLabRestoration(): void {
    this.save.materialsRestored = true;
    this.save.scene = 'materials_restored';
    this.setConceptMastery('conductors_insulators', 'mastered');
    this.setConceptMastery('semiconductors_intro', 'practiced');
    if (!this.save.completedMissions.includes('mission_2')) {
      this.save.completedMissions.push('mission_2');
    }
    if (!this.save.earnedBadges.includes('materials_investigator')) {
      this.save.earnedBadges.push('materials_investigator');
    }
    this.unlockJournal([], [], ['disc_mystery_samples']);
    this.persist();
    this.refreshHud();
    this.ui.clearHotspots();

    this.audio.playSfx('powerup', 'Materials Research Laboratory powering up — monitors and lights online!');
    this.adventureScene?.playMaterialsPowerUpSequence(() => {
      this.ui.startDialogue(MATERIALS_RESTORED_DIALOGUE, () => {
        this.audio.playSfx('badge', 'Materials Investigator Research Badge awarded!');
        this.ui.openMaterialsBadgeCeremony(() => {
          this.ui.startDialogue(CH3_REPORT_DIALOGUE, () => {
            this.showMaterialsHotspots();
          });
        });
      });
    });
  }

  // ============================================================
  // CHAPTER 3 MODALS (THE STATIC ELECTRICITY MYSTERY — SOL PS.9a)
  // ============================================================

  public openElectroPhenomenon(): void {
    const { body, footer } = this.ui.openModal(
      'electro_phenomenon',
      'SCENE 1: THE STRANGE PHENOMENON',
      'Explore Electric Charges, Fixed Protons, and Transferable Electrons (SOL PS.9a)',
      true
    );
    mountPhenomenonModel(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.electroPhenomenonDone = true;
        this.persist();
        this.ui.closeModal();
        if (
          this.save.scene === 'electrostatics_arrival' ||
          this.save.scene === 'electrostatics_phenomenon'
        ) {
          this.enterScene('electrostatics_balloon');
        }
      },
    });
    this.syncWindowState();
  }

  public openElectroBalloon(): void {
    const { body, footer } = this.ui.openModal(
      'electro_balloon',
      'SCENE 2: THE BALLOON EXPERIMENT',
      'Investigate Friction Electron Transfer & Neutral Paper Charge Redistribution (SOL PS.9a & PS.1)',
      true
    );
    mountBalloonExperiment(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onRecordPrediction: (text) => {
        this.save.electroBalloonPrediction = text;
        this.persist();
      },
      onComplete: () => {
        this.save.electroBalloonDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'electrostatics_balloon') {
          this.enterScene('electrostatics_forces');
        }
      },
    });
    this.syncWindowState();
  }

  public openElectroForces(): void {
    const { body, footer } = this.ui.openModal(
      'electro_forces',
      'SCENE 3: ATTRACTION OR REPULSION?',
      'Predict & Test Non-Contact Electric Forces Between Charged Objects (SOL PS.9a & PS.1)',
      true
    );
    mountForcesExperiment(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.electroForcesDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'electrostatics_forces') {
          this.enterScene('electrostatics_discharge');
        }
      },
    });
    this.syncWindowState();
  }

  public openElectroDischarge(): void {
    const { body, footer } = this.ui.openModal(
      'electro_discharge',
      'SCENE 4: THE STATIC DISCHARGE',
      'Investigate Static Sparks, Doorknobs & Lightning, and Safely Ground the Sensor (SOL PS.9a)',
      true
    );
    mountDischargeInvestigation(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.electroDischargeDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'electrostatics_discharge') {
          this.enterScene('electrostatics_challenge');
        }
      },
    });
    this.syncWindowState();
  }

  public openElectroChallenge(): void {
    const { body, footer } = this.ui.openModal(
      'electro_challenge',
      'SCENE 5: THE ELECTROSTATIC CHALLENGE',
      'Independent Reasoning: Gather Sufficient Evidence to Identify Unknown Charges (SOL PS.9a & PS.1)',
      true
    );
    mountElectrostaticChallenge(body, footer, {
      audio: this.audio,
      initialResults: this.save.electroChallengeResults,
      onRecordResult: (sphereId, rec) => {
        this.save.electroChallengeResults[sphereId] = rec;
        this.persist();
        this.refreshHud();
      },
      onResetAll: () => {
        this.save.electroChallengeResults = {};
        this.persist();
        this.refreshHud();
      },
      onAllSolved: () => {
        this.ui.closeModal();
        this.triggerElectrostaticsRestoration();
      },
    });
    this.syncWindowState();
  }

  private triggerElectrostaticsRestoration(): void {
    this.save.electrostaticsRestored = true;
    this.save.scene = 'electrostatics_restored';
    this.setConceptMastery('charge_imbalance', 'mastered');
    this.setConceptMastery('neutral_polarization', 'mastered');
    this.setConceptMastery('attraction_repulsion', 'mastered');
    this.setConceptMastery('electrical_discharge', 'mastered');
    if (!this.save.completedMissions.includes('mission_3')) {
      this.save.completedMissions.push('mission_3');
    }
    if (!this.save.earnedBadges.includes('electrostatics_investigator')) {
      this.save.earnedBadges.push('electrostatics_investigator');
    }
    this.unlockJournal(
      [
        'positive_negative_charges',
        'protons_electrons',
        'electron_transfer',
        'static_electricity',
        'attraction_repulsion_vocab',
        'charge_redistribution',
        'electrical_discharge',
      ],
      ['charge_imbalance', 'neutral_polarization', 'attraction_repulsion', 'electrical_discharge'],
      ['disc_electrostatic_challenge']
    );
    this.persist();
    this.refreshHud();
    this.ui.clearHotspots();

    this.audio.playSfx(
      'powerup',
      'Electrostatics Research Lab returning to normal calibration!'
    );
    this.adventureScene?.playElectrostaticsPowerUpSequence(() => {
      this.ui.startDialogue(ELECTRO_RESTORED_DIALOGUE, () => {
        this.audio.playSfx('badge', 'Electrostatics Investigator Research Badge awarded!');
        this.ui.openElectrostaticsBadgeCeremony(() => {
          this.ui.startDialogue(CH4_REPORT_DIALOGUE, () => {
            this.showElectrostaticsHotspots();
          });
        });
      });
    });
  }

  // ============================================================
  // CHAPTER 4 MODALS (THE MAGNETIC MYSTERY — SOL PS.9d & PS.1)
  // ============================================================

  public openMagneticIntro(): void {
    const { body, footer } = this.ui.openModal(
      'magnetic_intro',
      'SCENE 1: THE INVISIBLE FORCE',
      'Explore Non-Contact Magnetic Forces & Pole Orientation with Dr. Mateo Rivera (SOL PS.9d)',
      true
    );
    mountMagneticIntroDemo(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.magneticIntroDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'magnetic_arrival' || this.save.scene === 'magnetic_intro') {
          this.enterScene('magnetic_poles');
        }
      },
    });
    this.syncWindowState();
  }

  public openMagneticPoles(): void {
    const { body, footer } = this.ui.openModal(
      'magnetic_poles',
      'SCENE 2: MAGNETIC ATTRACTION & REPULSION',
      'Predict, Drag, Rotate & Test Distance-Dependent Magnetic Forces (SOL PS.9d & PS.1)',
      true
    );
    mountMagneticPolesLab(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.magneticPolesDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'magnetic_poles') {
          this.enterScene('magnetic_materials');
        }
      },
    });
    this.syncWindowState();
  }

  public openMagneticMaterials(): void {
    const { body, footer } = this.ui.openModal(
      'magnetic_materials',
      'SCENE 3: WHICH MATERIALS ARE MAGNETIC?',
      'Test 9 Materials with a Bar Magnet, Record Observations & Bust Misconceptions (SOL PS.9d)',
      true
    );
    mountMagneticMaterialsLab(body, footer, {
      audio: this.audio,
      initialResults: this.save.magneticMaterialsResults,
      onRecordResult: (sampleId, rec) => {
        this.save.magneticMaterialsResults[sampleId] = rec;
        this.setConceptMastery('magnetic_materials_concept', 'practiced');
        this.persist();
        this.refreshHud();
      },
      onResetAll: () => {
        this.save.magneticMaterialsResults = {};
        this.persist();
        this.refreshHud();
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.magneticMaterialsDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'magnetic_materials') {
          this.enterScene('magnetic_field');
        }
      },
    });
    this.syncWindowState();
  }

  public openMagneticField(): void {
    const { body, footer } = this.ui.openModal(
      'magnetic_field',
      'SCENE 4: SEEING THE INVISIBLE FIELD',
      'Investigate Magnetic Fields with a Virtual Compass & Field-Line Models (SOL PS.9d & PS.1)',
      true
    );
    mountMagneticFieldChamber(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.magneticFieldDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'magnetic_field') {
          this.enterScene('magnetic_transport');
        }
      },
    });
    this.syncWindowState();
  }

  public openMagneticTransport(): void {
    const { body, footer } = this.ui.openModal(
      'magnetic_transport',
      'SCENE 5: THE MAGNETIC TRANSPORT FAILURE',
      'Engineering Challenge: Apply Magnetic Poles, Fields & Material Properties (SOL PS.9d & PS.1)',
      true
    );
    mountMagneticTransportChallenge(body, footer, {
      audio: this.audio,
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onAllSolved: () => {
        this.save.magneticTransportDone = true;
        this.ui.closeModal();
        this.triggerMagneticRestoration();
      },
    });
    this.syncWindowState();
  }

  private triggerMagneticRestoration(): void {
    this.save.magneticRestored = true;
    this.save.scene = 'magnetic_restored';
    this.setConceptMastery('magnetic_fields_poles', 'mastered');
    this.setConceptMastery('magnetic_distance_strength', 'mastered');
    this.setConceptMastery('magnetic_materials_concept', 'mastered');
    this.setConceptMastery('magnetic_field_visualization', 'mastered');
    if (!this.save.completedMissions.includes('mission_4')) {
      this.save.completedMissions.push('mission_4');
    }
    if (!this.save.earnedBadges.includes('magnetic_investigator')) {
      this.save.earnedBadges.push('magnetic_investigator');
    }
    this.unlockJournal(
      [
        'magnetic_field',
        'magnetic_poles',
        'magnetic_attraction',
        'magnetic_repulsion',
        'magnetic_distance',
        'magnetic_materials',
        'ferromagnetic_metals',
        'magnetic_field_lines',
        'compass_model',
      ],
      [
        'magnetic_fields_poles',
        'magnetic_distance_strength',
        'magnetic_materials_concept',
        'magnetic_field_visualization',
      ],
      ['disc_magnetic_transport_repair']
    );
    this.persist();
    this.refreshHud();
    this.ui.clearHotspots();

    this.audio.playSfx(
      'powerup',
      'Magnetic Transport System returning to full operation!'
    );
    this.adventureScene?.playMagneticPowerUpSequence(() => {
      this.ui.startDialogue(MAGNETIC_RESTORED_DIALOGUE, () => {
        this.audio.playSfx('badge', 'Magnetic Field Investigator Research Badge awarded!');
        this.ui.openMagneticBadgeCeremony(() => {
          this.ui.startDialogue(CH5_REPORT_DIALOGUE, () => {
            this.showMagneticHotspots();
          });
        });
      });
    });
  }

  // ============================================================
  // CHAPTER 5 MODALS (THE ELECTROMAGNETIC DISCOVERY — SOL PS.9e)
  // ============================================================

  public openEmOersted(): void {
    const { body, footer } = this.ui.openModal(
      'em_oersted',
      'SCENE 1: THE UNEXPECTED MAGNETIC FIELD',
      'Investigate How Electric Current Produces a Directional Magnetic Field (SOL PS.9e)',
      true
    );
    mountOerstedLab(body, footer, {
      audio: this.audio,
      initialState: this.oerstedState,
      onStateChange: (state) => {
        this.oerstedState = state;
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.emOerstedDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'em_arrival' || this.save.scene === 'em_oersted') {
          this.enterScene('em_build');
        }
      },
    });
    this.syncWindowState();
  }

  public openEmBuild(): void {
    const { body, footer } = this.ui.openModal(
      'em_build',
      'SCENE 2: BUILD AN ELECTROMAGNET',
      'Hands-On Construction: Wrap Wire, Connect Circuit, Flip Switch & Test Paper Clips (SOL PS.9e)',
      true
    );
    mountBuildElectromagnet(body, footer, {
      audio: this.audio,
      initialState: this.emBuildState,
      onStateChange: (state) => {
        this.emBuildState = state;
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.emBuildDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'em_build') {
          this.enterScene('em_investigate');
        }
      },
    });
    this.syncWindowState();
  }

  public openEmInvestigate(): void {
    const { body, footer } = this.ui.openModal(
      'em_investigate',
      'SCENE 3: INVESTIGATING ELECTROMAGNET STRENGTH',
      'Controlled Fair Investigation: Wire Turns, Electric Current & Iron Core (SOL PS.9e & PS.1)',
      true
    );
    mountStrengthInvestigation(body, footer, {
      audio: this.audio,
      initialTrials: this.save.emInvestigateTrials,
      initialState: this.emInvestigateState,
      onStateChange: (state) => {
        this.emInvestigateState = state;
      },
      onRecordTrial: (trial) => {
        this.save.emInvestigateTrials.push(trial);
        if (this.save.emInvestigateTrials.length > 12) this.save.emInvestigateTrials.shift();
        this.persist();
        this.refreshHud();
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.emInvestigateDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'em_investigate') {
          this.enterScene('em_induction');
        }
      },
    });
    this.syncWindowState();
  }

  public openEmInduction(): void {
    const { body, footer } = this.ui.openModal(
      'em_induction',
      'SCENE 4: ELECTROMAGNETIC INDUCTION',
      'Hands-On Rotating-Magnet Generator: Changing Magnetic Fields Induce Current (SOL PS.9e)',
      true
    );
    mountInductionLab(body, footer, {
      audio: this.audio,
      initialState: this.emInductionState,
      onStateChange: (state) => {
        this.emInductionState = state;
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.emInductionDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'em_induction') {
          this.enterScene('em_lift');
        }
      },
    });
    this.syncWindowState();
  }

  public openEmLift(): void {
    const { body, footer } = this.ui.openModal(
      'em_lift',
      'SCENE 5: RESTORE THE MAGNETIC LIFT',
      'Engineering Challenge: Inspect, Repair, Configure & Operate the Magnetic Lifting Crane (SOL PS.9e)',
      true
    );
    mountLiftChallenge(body, footer, {
      audio: this.audio,
      initialState: this.emLiftState,
      onStateChange: (state) => {
        this.emLiftState = state;
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onAllSolved: () => {
        this.save.emLiftDone = true;
        this.ui.closeModal();
        this.triggerEmRestoration();
      },
    });
    this.syncWindowState();
  }

  private triggerEmRestoration(): void {
    this.save.emRestored = true;
    this.save.scene = 'em_restored';
    this.setConceptMastery('current_magnetic_field', 'mastered');
    this.setConceptMastery('electromagnet_strength', 'mastered');
    this.setConceptMastery('electromagnetic_induction_concept', 'mastered');
    if (!this.save.completedMissions.includes('mission_5')) {
      this.save.completedMissions.push('mission_5');
    }
    if (!this.save.earnedBadges.includes('electromagnetic_engineer')) {
      this.save.earnedBadges.push('electromagnetic_engineer');
    }
    this.unlockJournal(
      ['electromagnetism', 'electromagnet', 'wire_coil_turns', 'iron_core', 'electromagnetic_induction', 'fair_investigation'],
      ['current_magnetic_field', 'electromagnet_strength', 'electromagnetic_induction_concept'],
      ['disc_em_lift']
    );
    this.persist();
    this.refreshHud();
    this.ui.clearHotspots();

    this.audio.playSfx('powerup', 'Electromagnetic Research Laboratory returning to full power!');
    this.adventureScene?.playEmPowerUpSequence(() => {
      this.ui.startDialogue(EM_RESTORED_DIALOGUE, () => {
        this.audio.playSfx('badge', 'Electromagnetic Engineer Research Badge awarded!');
        this.ui.openEmBadgeCeremony(() => {
          this.ui.startDialogue(CH6_REPORT_DIALOGUE, () => {
            this.showEmHotspots();
          });
        });
      });
    });
  }

  // ============================================================
  // CHAPTER 6 MODALS (THE ENERGY MACHINES — SOL PS.9f, PS.5)
  // ============================================================

  public openEnergyMotor(): void {
    const { body, footer } = this.ui.openModal(
      'energy_motor',
      'SCENE 1: UNDERSTANDING ELECTRIC MOTORS',
      'Investigate Electrical → Mechanical Energy Transformation (SOL PS.9f)',
      true
    );
    mountMotorLab(body, footer, {
      audio: this.audio,
      initialState: this.motorState,
      onStateChange: (state) => {
        this.motorState = state;
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.energyMotorDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'energy_arrival' || this.save.scene === 'energy_motor') {
          this.enterScene('energy_generator');
        }
      },
    });
    this.syncWindowState();
  }

  public openEnergyGenerator(): void {
    const { body, footer } = this.ui.openModal(
      'energy_generator',
      'SCENE 2: UNDERSTANDING GENERATORS',
      'Hand-Cranked Generator: Mechanical → Electrical → Light & Thermal Energy (SOL PS.9f)',
      true
    );
    mountGeneratorLab(body, footer, {
      audio: this.audio,
      initialState: this.generatorState,
      onStateChange: (state) => {
        this.generatorState = state;
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.energyGeneratorDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'energy_generator') {
          this.enterScene('energy_classify');
        }
      },
    });
    this.syncWindowState();
  }

  public openEnergyClassify(): void {
    const { body, footer } = this.ui.openModal(
      'energy_classify',
      'SCENE 3: MOTOR OR GENERATOR?',
      'Hands-On Investigation: Battery Motor, Hydroelectric Dam, Wind Turbine & Appliance (SOL PS.9f & PS.5)',
      true
    );
    mountMotorOrGeneratorLab(body, footer, {
      audio: this.audio,
      initialState: this.classifyState,
      onStateChange: (state) => {
        this.classifyState = state;
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onComplete: () => {
        this.save.energyClassifyDone = true;
        this.persist();
        this.ui.closeModal();
        if (this.save.scene === 'energy_classify') {
          this.enterScene('energy_station');
        }
      },
    });
    this.syncWindowState();
  }

  public openEnergyStation(): void {
    const { body, footer } = this.ui.openModal(
      'energy_station',
      'SCENE 4: THE POWER STATION CHALLENGE',
      'Multi-Step Hands-On Engineering Challenge: Restore the Institute Main Generator (SOL PS.9f & PS.5)',
      true
    );
    mountPowerStationChallenge(body, footer, {
      audio: this.audio,
      initialState: this.stationState,
      onStateChange: (state) => {
        this.stationState = state;
      },
      onUnlockJournal: (v, c, d) => this.unlockJournal(v, c, d),
      onSetMastery: (c, l) => this.setConceptMastery(c, l),
      onAllSolved: () => {
        this.save.energyStationDone = true;
        this.ui.closeModal();
        this.triggerEnergyRestoration();
      },
    });
    this.syncWindowState();
  }

  private triggerEnergyRestoration(): void {
    this.save.energyRestored = true;
    this.save.scene = 'energy_restored';
    this.setConceptMastery('electric_motors_concept', 'mastered');
    this.setConceptMastery('electric_generators_concept', 'mastered');
    this.setConceptMastery('motors_vs_generators', 'mastered');
    if (!this.save.completedMissions.includes('mission_6')) {
      this.save.completedMissions.push('mission_6');
    }
    if (!this.save.earnedBadges.includes('energy_systems_engineer')) {
      this.save.earnedBadges.push('energy_systems_engineer');
    }
    this.unlockJournal(
      ['electric_motor', 'electric_generator', 'turbine', 'energy_machine_transform'],
      ['electric_motors_concept', 'electric_generators_concept', 'motors_vs_generators'],
      ['disc_energy_station']
    );
    this.persist();
    this.refreshHud();
    this.ui.clearHotspots();

    this.audio.playSfx('powerup', 'Energy Systems Engineering Center turbines spinning up!');
    this.adventureScene?.playEnergyPowerUpSequence(() => {
      this.ui.startDialogue(ENERGY_RESTORED_DIALOGUE, () => {
        this.audio.playSfx('badge', 'Energy Systems Engineer Research Badge awarded!');
        this.ui.openEnergyBadgeCeremony(() => {
          this.enterScene('finale_arrival');
        });
      });
    });
  }

  // ============================================================
  // FINAL MISSION: THE NEXUS RESTORATION PROTOCOL & FINALE
  // ============================================================

  public openFinaleProtocol(): void {
    const { body, footer } = this.ui.openModal(
      'finale_protocol',
      'THE NEXUS RESTORATION PROTOCOL',
      'Final Cumulative Mission: Verify All 6 Research Wings Using Unfamiliar Scenarios (SOL PS.9a–f)',
      true
    );
    mountNexusProtocol(body, footer, {
      audio: this.audio,
      initialCompleted: this.save.finaleChallengesDone,
      onChallengeCompleted: (cid) => {
        if (!this.save.finaleChallengesDone.includes(cid)) {
          this.save.finaleChallengesDone.push(cid);
          this.persist();
          this.refreshHud();
        }
      },
      onOpenJournal: () => this.openJournal(),
      onAllCompleted: () => {
        this.ui.closeModal();
        this.triggerFinalNexusRestoration();
      },
    });
    this.syncWindowState();
  }

  private triggerFinalNexusRestoration(): void {
    this.save.nexusRestored = true;
    this.save.nexusCompletedDate =
      this.save.nexusCompletedDate ??
      new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    this.save.scene = 'finale_celebration';
    if (!this.save.completedMissions.includes('mission_final')) {
      this.save.completedMissions.push('mission_final');
    }
    if (!this.save.earnedBadges.includes('nexus_master_scientist')) {
      this.save.earnedBadges.push('nexus_master_scientist');
    }
    this.unlockJournal([], [], ['disc_nexus_restoration']);
    this.persist();
    this.refreshHud();
    this.ui.clearHotspots();

    this.audio.playSfx('powerup', 'Full power surging across Nexus Research Institute!');
    this.adventureScene?.playFinaleExteriorSequence(() => {
      this.ui.startDialogue(FINALE_CELEBRATION_DIALOGUE, () => {
        this.audio.playSfx('badge', 'NEXUS MASTER SCIENTIST certification awarded!');
        this.openFinaleCelebration();
      });
    });
  }

  public openFinaleCelebration(): void {
    const { body, footer } = this.ui.openModal(
      'finale_celebration',
      'NEXUS RESEARCH INSTITUTE RESTORED!',
      'Nexus Master Scientist Certification • Complete Adventure Achievement Showcase',
      true
    );
    mountFinaleCelebration(body, footer, {
      audio: this.audio,
      save: this.save,
      onOpenJournal: () => this.openJournal(),
      onOpenReport: () => this.openScienceReport(),
      onOpenCertificate: () => this.openCompletionCertificate(),
      onReturnToTitle: () => {
        this.ui.closeModal();
        this.screen = 'title';
        this.adventureScene?.setAdventureScene('title');
        this.ui.showTitle(true);
        this.syncWindowState();
      },
    });
    this.syncWindowState();
  }

  public openScienceReport(): void {
    const { body, footer } = this.ui.openModal(
      'science_report',
      'MY SCIENCE REPORT',
      'Student Investigator Progress Report • Virginia Physical Science (SOL PS.9)',
      true
    );
    mountScienceReport(body, footer, {
      audio: this.audio,
      save: this.save,
      onOpenCertificate: this.save.nexusRestored ? () => this.openCompletionCertificate() : undefined,
      onClose: () => this.ui.closeModal(),
    });
    this.syncWindowState();
  }

  public openCompletionCertificate(): void {
    const { body, footer } = this.ui.openModal(
      'certificate',
      'CERTIFICATE OF ACHIEVEMENT',
      'Nexus Research Institute • Virginia Physical Science SOL PS.9',
      true
    );
    mountCompletionCertificate(body, footer, {
      audio: this.audio,
      save: this.save,
      onOpenReport: () => this.openScienceReport(),
      onClose: () => this.ui.closeModal(),
    });
    this.syncWindowState();
  }

  public openJournal(): void {
    this.ui.openScienceJournal(this.save);
    this.syncWindowState();
  }

  private repeatCurrentScene(): void {
    const s = this.save.scene;
    const restore = () => this.showHotspotsForCurrentScene();
    if (s === 'arrival') this.ui.startDialogue(ARRIVAL_DIALOGUE, restore);
    else if (s === 'lab_intro') this.openCircuitDemo();
    else if (s === 'lab_workbench') this.ui.startDialogue(WORKBENCH_INTRO_DIALOGUE, restore);
    else if (s === 'lab_repair') this.ui.startDialogue(REPAIR_INTRO_DIALOGUE, restore);
    else if (s === 'lab_restored') this.ui.startDialogue(RESTORED_DIALOGUE, restore);
    else if (s === 'materials_arrival') this.ui.startDialogue(MATERIALS_ARRIVAL_DIALOGUE, () => { this.save.scene = 'materials_demo'; this.persist(); this.refreshHud(); restore(); this.openMaterialsDemo(); });
    else if (s === 'materials_demo') this.openMaterialsDemo();
    else if (s === 'materials_experiment') this.ui.startDialogue(MATERIALS_EXPERIMENT_DIALOGUE, restore);
    else if (s === 'materials_apply') this.ui.startDialogue(MATERIALS_APPLY_DIALOGUE, restore);
    else if (s === 'materials_mystery') this.ui.startDialogue(MATERIALS_MYSTERY_DIALOGUE, restore);
    else if (s === 'materials_restored') this.ui.startDialogue(MATERIALS_RESTORED_DIALOGUE, restore);
    else if (s === 'electrostatics_arrival') this.ui.startDialogue(ELECTRO_ARRIVAL_DIALOGUE, () => { this.save.scene = 'electrostatics_phenomenon'; this.persist(); this.refreshHud(); restore(); this.openElectroPhenomenon(); });
    else if (s === 'electrostatics_phenomenon') this.openElectroPhenomenon();
    else if (s === 'electrostatics_balloon') this.ui.startDialogue(ELECTRO_BALLOON_DIALOGUE, restore);
    else if (s === 'electrostatics_forces') this.ui.startDialogue(ELECTRO_FORCES_DIALOGUE, restore);
    else if (s === 'electrostatics_discharge') this.ui.startDialogue(ELECTRO_DISCHARGE_DIALOGUE, restore);
    else if (s === 'electrostatics_challenge') this.ui.startDialogue(ELECTRO_CHALLENGE_DIALOGUE, restore);
    else if (s === 'electrostatics_restored') this.ui.startDialogue(ELECTRO_RESTORED_DIALOGUE, restore);
    else if (s === 'magnetic_arrival') this.ui.startDialogue(MAGNETIC_ARRIVAL_DIALOGUE, () => { this.save.scene = 'magnetic_intro'; this.persist(); this.refreshHud(); restore(); this.openMagneticIntro(); });
    else if (s === 'magnetic_intro') this.openMagneticIntro();
    else if (s === 'magnetic_poles') this.ui.startDialogue(MAGNETIC_POLES_DIALOGUE, restore);
    else if (s === 'magnetic_materials') this.ui.startDialogue(MAGNETIC_MATERIALS_DIALOGUE, restore);
    else if (s === 'magnetic_field') this.ui.startDialogue(MAGNETIC_FIELD_DIALOGUE, restore);
    else if (s === 'magnetic_transport') this.ui.startDialogue(MAGNETIC_TRANSPORT_DIALOGUE, restore);
    else if (s === 'magnetic_restored') this.ui.startDialogue(MAGNETIC_RESTORED_DIALOGUE, restore);
    else if (s === 'em_arrival') { this.oerstedState = undefined; this.ui.startDialogue(EM_ARRIVAL_DIALOGUE, () => { this.save.scene = 'em_oersted'; this.persist(); this.refreshHud(); restore(); this.openEmOersted(); }); }
    else if (s === 'em_oersted') { this.oerstedState = undefined; this.openEmOersted(); }
    else if (s === 'em_build') { this.emBuildState = undefined; this.ui.closeModal(); this.ui.startDialogue(EM_BUILD_DIALOGUE, restore); }
    else if (s === 'em_investigate') { this.resetEmInvestigateData(); this.ui.closeModal(); this.ui.startDialogue(EM_INVESTIGATE_DIALOGUE, restore); }
    else if (s === 'em_induction') { this.emInductionState = undefined; this.ui.closeModal(); this.ui.startDialogue(EM_INDUCTION_DIALOGUE, restore); }
    else if (s === 'em_lift') { this.emLiftState = undefined; this.ui.closeModal(); this.ui.startDialogue(EM_LIFT_DIALOGUE, restore); }
    else if (s === 'em_restored') this.ui.startDialogue(EM_RESTORED_DIALOGUE, restore);
    else if (s === 'energy_arrival') { this.motorState = undefined; this.ui.startDialogue(ENERGY_ARRIVAL_DIALOGUE, () => { this.save.scene = 'energy_motor'; this.persist(); this.refreshHud(); restore(); this.openEnergyMotor(); }); }
    else if (s === 'energy_motor') { this.motorState = undefined; this.openEnergyMotor(); }
    else if (s === 'energy_generator') { this.generatorState = undefined; this.ui.closeModal(); this.ui.startDialogue(ENERGY_GENERATOR_DIALOGUE, restore); }
    else if (s === 'energy_classify') { this.classifyState = undefined; this.ui.closeModal(); this.ui.startDialogue(ENERGY_CLASSIFY_DIALOGUE, restore); }
    else if (s === 'energy_station') { this.stationState = undefined; this.ui.closeModal(); this.ui.startDialogue(ENERGY_STATION_DIALOGUE, restore); }
    else if (s === 'energy_restored') this.ui.startDialogue(ENERGY_RESTORED_DIALOGUE, restore);
    else if (s === 'finale_arrival') { this.save.finaleChallengesDone = []; this.persist(); this.ui.startDialogue(FINALE_INTRO_DIALOGUE, () => { this.save.scene = 'finale_protocol'; this.persist(); this.refreshHud(); restore(); this.openFinaleProtocol(); }); }
    else if (s === 'finale_protocol') { this.save.finaleChallengesDone = []; this.persist(); this.openFinaleProtocol(); }
    else if (s === 'finale_celebration') this.openFinaleCelebration();
  }

  private toggleAudio(): void {
    const next = !this.save.audioEnabled;
    this.save.audioEnabled = next;
    this.audio.setAudioEnabled(next);
    if (next) {
      this.audio.unlockAndStartBgm();
      this.audio.playSfx('click', 'Audio enabled');
    }
    this.persist();
    this.refreshHud();
  }

  private toggleCaptions(): void {
    const next = !this.save.captionsEnabled;
    this.save.captionsEnabled = next;
    this.audio.setCaptionsEnabled(next);
    if (next) {
      this.audio.showCaption('Audio captions enabled');
    }
    this.persist();
    this.refreshHud();
  }

  private toggleReducedMotion(): void {
    const next = !this.save.reducedMotion;
    this.save.reducedMotion = next;
    document.body.classList.toggle('reduced-motion', next);
    this.audio.showCaption(next ? 'Reduced motion enabled' : 'Full motion enabled');
    this.persist();
    this.refreshHud();
  }

  private syncWindowState(): void {
    if (!window.game) return;
    const score =
      this.save.unlockedVocab.length * 10 +
      this.save.discoveries.length * 25 +
      Object.keys(this.save.conductivityResults).length * 15 +
      Object.keys(this.save.electroChallengeResults).length * 20 +
      Object.keys(this.save.magneticMaterialsResults).length * 15 +
      this.save.emInvestigateTrials.length * 15 +
      this.save.finaleChallengesDone.length * 40 +
      this.save.earnedBadges.length * 100;
    window.game.state = {
      screen: this.screen,
      scene: this.save.scene,
      score,
      lives: 3,
      labRestored: this.save.labRestored,
      materialsRestored: this.save.materialsRestored,
      electrostaticsRestored: this.save.electrostaticsRestored,
      magneticRestored: this.save.magneticRestored,
      emRestored: this.save.emRestored,
      energyRestored: this.save.energyRestored,
      nexusRestored: this.save.nexusRestored,
      badges: this.save.earnedBadges.length,
      journalEntries:
        this.save.unlockedVocab.length +
        this.save.discoveries.length +
        this.save.earnedBadges.length +
        Object.keys(this.save.conductivityResults).length +
        Object.keys(this.save.electroChallengeResults).length +
        Object.keys(this.save.magneticMaterialsResults).length +
        this.save.emInvestigateTrials.length,
      activeModal: this.ui.getActiveModalName(),
      player: this.adventureScene?.getNovaPosition() ?? { x: 0, y: 0 },
    };
  }

  private setupWindowHandle(): void {
    const handle: GameHandle = {
      state: {
        screen: 'title',
        scene: 'arrival',
        score: 0,
        lives: 3,
        labRestored: false,
        materialsRestored: false,
        electrostaticsRestored: false,
        magneticRestored: false,
        emRestored: false,
        energyRestored: false,
        nexusRestored: false,
        badges: 0,
        journalEntries: 0,
        activeModal: null,
        player: { x: 0, y: 0 },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        for (let i = 0; i < steps; i++) {
          this.adventureScene?.update(i * 16.67, 16.67);
        }
        this.syncWindowState();
      },
      pause: () => {
        this.paused = true;
        this.phaserGame.scene.pause('AdventureScene');
      },
      resume: () => {
        if (!this.paused) return;
        this.paused = false;
        this.phaserGame.scene.resume('AdventureScene');
      },
      jumpToScene: (sceneId: SceneId) => {
        this.screen = 'playing';
        this.ui.hideTitle();
        this.enterScene(sceneId);
      },
      openModal: (name: ModalName) => {
        this.screen = 'playing';
        this.ui.hideTitle();
        this.openExperimentByName(name);
      },
    };
    window.game = handle;
  }
}

new ScienceQuestApp();
