export type SceneId =
  | 'title'
  | 'arrival'
  | 'lab_intro'
  | 'lab_workbench'
  | 'lab_repair'
  | 'lab_restored'
  | 'materials_arrival'
  | 'materials_demo'
  | 'materials_experiment'
  | 'materials_apply'
  | 'materials_mystery'
  | 'materials_restored'
  | 'electrostatics_arrival'
  | 'electrostatics_phenomenon'
  | 'electrostatics_balloon'
  | 'electrostatics_forces'
  | 'electrostatics_discharge'
  | 'electrostatics_challenge'
  | 'electrostatics_restored'
  | 'magnetic_arrival'
  | 'magnetic_intro'
  | 'magnetic_poles'
  | 'magnetic_materials'
  | 'magnetic_field'
  | 'magnetic_transport'
  | 'magnetic_restored'
  | 'em_arrival'
  | 'em_oersted'
  | 'em_build'
  | 'em_investigate'
  | 'em_induction'
  | 'em_lift'
  | 'em_restored'
  | 'energy_arrival'
  | 'energy_motor'
  | 'energy_generator'
  | 'energy_classify'
  | 'energy_station'
  | 'energy_restored'
  | 'finale_arrival'
  | 'finale_protocol'
  | 'finale_celebration';

export type ChapterId = 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6' | 'finale';

export type SpeakerId = 'nova' | 'chen' | 'reed' | 'brooks' | 'rivera' | 'patel' | 'ellis' | 'system';

export type MasteryLevel = 'introduced' | 'practiced' | 'mastered';

export type ChargeState = 'positive' | 'negative' | 'neutral';

export interface DialogueChoice {
  label: string;
  reply: string;
  replySpeaker?: SpeakerId;
  nextStep?: number;
}

export interface DialogueLine {
  speaker: SpeakerId;
  text: string;
  choices?: DialogueChoice[];
  onEnter?: () => void;
}

export interface ConductivityRecord {
  bulbLit: boolean;
  classification: 'conductor' | 'insulator';
}

export interface MysteryRecord {
  prediction: 'conductor' | 'insulator';
  bulbLit: boolean;
  classification: 'conductor' | 'insulator';
  explained: boolean;
}

export interface ElectrostaticObjectRecord {
  testedWithNeg: 'attract' | 'repel' | null;
  testedWithPos: 'attract' | 'repel' | null;
  identifiedCharge: ChargeState;
  evidenceVerified: boolean;
}

export interface MagneticMaterialRecord {
  attracted: boolean;
  recordedAs: 'magnetic' | 'non_magnetic';
}

export interface ElectromagnetTrialRecord {
  turns: number;
  currentLevel: 1 | 2 | 3;
  hasCore: boolean;
  clipsLifted: number;
}

export interface SaveData {
  schemaVersion: number;
  scene: SceneId;
  unlockedChapters?: ChapterId[];
  demoCompleted: boolean;
  workbenchGuidedDone: boolean;
  workbenchIndependentDone: boolean;
  labRestored: boolean;
  // Chapter 2: The Materials Mystery
  materialsDemoCompleted: boolean;
  conductivityResults: Record<string, ConductivityRecord>;
  materialsExperimentDone: boolean;
  materialsApplyDone: boolean;
  mysteryResults: Record<string, MysteryRecord>;
  materialsRestored: boolean;
  // Chapter 3: The Static Electricity Mystery
  electroPhenomenonDone: boolean;
  electroBalloonDone: boolean;
  electroBalloonPrediction: string;
  electroForcesDone: boolean;
  electroDischargeDone: boolean;
  electroChallengeResults: Record<string, ElectrostaticObjectRecord>;
  electrostaticsRestored: boolean;
  // Chapter 4: The Magnetic Mystery (SOL PS.9d)
  magneticIntroDone: boolean;
  magneticPolesDone: boolean;
  magneticMaterialsResults: Record<string, MagneticMaterialRecord>;
  magneticMaterialsDone: boolean;
  magneticFieldDone: boolean;
  magneticTransportDone: boolean;
  magneticRestored: boolean;
  // Chapter 5: The Electromagnetic Discovery (SOL PS.9e)
  emOerstedDone: boolean;
  emBuildDone: boolean;
  emInvestigateTrials: ElectromagnetTrialRecord[];
  emInvestigateDone: boolean;
  emInductionDone: boolean;
  emLiftDone: boolean;
  emRestored: boolean;
  // Chapter 6: The Energy Machines (SOL PS.9f)
  energyMotorDone: boolean;
  energyGeneratorDone: boolean;
  energyClassifyDone: boolean;
  energyStationDone: boolean;
  energyRestored: boolean;
  // Final Mission: The Nexus Restoration Protocol
  finaleChallengesDone: string[];
  nexusRestored: boolean;
  nexusCompletedDate?: string;
  conceptMastery: Record<string, MasteryLevel>;
  // Shared Journal & Settings
  unlockedVocab: string[];
  unlockedConcepts: string[];
  discoveries: string[];
  completedMissions: string[];
  earnedBadges: string[];
  captionsEnabled: boolean;
  audioEnabled: boolean;
  reducedMotion?: boolean;
}

export const DEFAULT_SAVE: SaveData = {
  schemaVersion: 5,
  scene: 'arrival',
  unlockedChapters: ['ch1'],
  demoCompleted: false,
  workbenchGuidedDone: false,
  workbenchIndependentDone: false,
  labRestored: false,
  materialsDemoCompleted: false,
  conductivityResults: {},
  materialsExperimentDone: false,
  materialsApplyDone: false,
  mysteryResults: {},
  materialsRestored: false,
  electroPhenomenonDone: false,
  electroBalloonDone: false,
  electroBalloonPrediction: '',
  electroForcesDone: false,
  electroDischargeDone: false,
  electroChallengeResults: {},
  electrostaticsRestored: false,
  magneticIntroDone: false,
  magneticPolesDone: false,
  magneticMaterialsResults: {},
  magneticMaterialsDone: false,
  magneticFieldDone: false,
  magneticTransportDone: false,
  magneticRestored: false,
  emOerstedDone: false,
  emBuildDone: false,
  emInvestigateTrials: [],
  emInvestigateDone: false,
  emInductionDone: false,
  emLiftDone: false,
  emRestored: false,
  energyMotorDone: false,
  energyGeneratorDone: false,
  energyClassifyDone: false,
  energyStationDone: false,
  energyRestored: false,
  finaleChallengesDone: [],
  nexusRestored: false,
  conceptMastery: {},
  unlockedVocab: [],
  unlockedConcepts: [],
  discoveries: [],
  completedMissions: [],
  earnedBadges: [],
  captionsEnabled: true,
  audioEnabled: true,
  reducedMotion: false,
};

export interface HotspotDef {
  id: string;
  label: string;
  rx: number; // 0..1 viewport X
  ry: number; // 0..1 viewport Y
  onClick: () => void;
}

export type ModalName =
  | 'demo'
  | 'workbench'
  | 'repair'
  | 'journal'
  | 'materials_demo'
  | 'materials_experiment'
  | 'materials_apply'
  | 'materials_mystery'
  | 'electro_phenomenon'
  | 'electro_balloon'
  | 'electro_forces'
  | 'electro_discharge'
  | 'electro_challenge'
  | 'magnetic_intro'
  | 'magnetic_poles'
  | 'magnetic_materials'
  | 'magnetic_field'
  | 'magnetic_transport'
  | 'em_oersted'
  | 'em_build'
  | 'em_investigate'
  | 'em_induction'
  | 'em_lift'
  | 'energy_motor'
  | 'energy_generator'
  | 'energy_classify'
  | 'energy_station'
  | 'finale_protocol'
  | 'finale_celebration'
  | 'science_report'
  | 'certificate';

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    scene: SceneId;
    score: number;
    lives: number;
    labRestored: boolean;
    materialsRestored: boolean;
    electrostaticsRestored: boolean;
    magneticRestored: boolean;
    emRestored: boolean;
    energyRestored: boolean;
    nexusRestored: boolean;
    badges: number;
    journalEntries: number;
    activeModal: string | null;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  jumpToScene?: (scene: SceneId) => void;
  openModal?: (name: ModalName) => void;
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get<T>(key: string, defaultValue?: T): Promise<T>;
        set(key: string, value: unknown): Promise<void>;
        delete(key: string): Promise<void>;
        onAutoSave?: (
          callback: () => Record<string, unknown>,
          options?: { intervalMs?: number }
        ) => () => void;
      };
      gamepad?: {
        setControls?: (config: unknown) => void;
      };
      multiplayer?: unknown;
    };
  }
}
