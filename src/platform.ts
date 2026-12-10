import {
  ChapterId,
  ChargeState,
  ConductivityRecord,
  DEFAULT_SAVE,
  ElectromagnetTrialRecord,
  ElectrostaticObjectRecord,
  MagneticMaterialRecord,
  MasteryLevel,
  MysteryRecord,
  SaveData,
  SceneId,
} from './types';

const VALID_CHAPTERS: Set<ChapterId> = new Set([
  'ch1',
  'ch2',
  'ch3',
  'ch4',
  'ch5',
  'ch6',
  'finale',
]);

const SAVE_KEY = 'science_quest_blackout_save_v1';
const memoryFallback = new Map<string, string>();

const VALID_SCENES: Set<SceneId> = new Set([
  'title',
  'arrival',
  'lab_intro',
  'lab_workbench',
  'lab_repair',
  'lab_restored',
  'materials_arrival',
  'materials_demo',
  'materials_experiment',
  'materials_apply',
  'materials_mystery',
  'materials_restored',
  'electrostatics_arrival',
  'electrostatics_phenomenon',
  'electrostatics_balloon',
  'electrostatics_forces',
  'electrostatics_discharge',
  'electrostatics_challenge',
  'electrostatics_restored',
  'magnetic_arrival',
  'magnetic_intro',
  'magnetic_poles',
  'magnetic_materials',
  'magnetic_field',
  'magnetic_transport',
  'magnetic_restored',
  'em_arrival',
  'em_oersted',
  'em_build',
  'em_investigate',
  'em_induction',
  'em_lift',
  'em_restored',
  'energy_arrival',
  'energy_motor',
  'energy_generator',
  'energy_classify',
  'energy_station',
  'energy_restored',
  'finale_arrival',
  'finale_protocol',
  'finale_celebration',
]);

function safeLocalGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}

function safeLocalSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryFallback.set(key, value);
  }
}

function safeLocalDelete(key: string): void {
  memoryFallback.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // already removed from memoryFallback
  }
}

function sanitizeConductivityMap(raw: unknown): Record<string, ConductivityRecord> {
  const out: Record<string, ConductivityRecord> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v && typeof v === 'object') {
      const rec = v as Record<string, unknown>;
      if (
        typeof rec.bulbLit === 'boolean' &&
        (rec.classification === 'conductor' || rec.classification === 'insulator')
      ) {
        out[k] = { bulbLit: rec.bulbLit, classification: rec.classification };
      }
    }
  }
  return out;
}

function sanitizeMysteryMap(raw: unknown): Record<string, MysteryRecord> {
  const out: Record<string, MysteryRecord> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v && typeof v === 'object') {
      const rec = v as Record<string, unknown>;
      if (
        (rec.prediction === 'conductor' || rec.prediction === 'insulator') &&
        typeof rec.bulbLit === 'boolean' &&
        (rec.classification === 'conductor' || rec.classification === 'insulator') &&
        typeof rec.explained === 'boolean'
      ) {
        out[k] = {
          prediction: rec.prediction,
          bulbLit: rec.bulbLit,
          classification: rec.classification,
          explained: rec.explained,
        };
      }
    }
  }
  return out;
}

function isChargeState(v: unknown): v is ChargeState {
  return v === 'positive' || v === 'negative' || v === 'neutral';
}

function sanitizeElectroChallengeMap(raw: unknown): Record<string, ElectrostaticObjectRecord> {
  const out: Record<string, ElectrostaticObjectRecord> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v && typeof v === 'object') {
      const rec = v as Record<string, unknown>;
      if (isChargeState(rec.identifiedCharge) && typeof rec.evidenceVerified === 'boolean') {
        out[k] = {
          testedWithNeg:
            rec.testedWithNeg === 'attract' || rec.testedWithNeg === 'repel'
              ? rec.testedWithNeg
              : null,
          testedWithPos:
            rec.testedWithPos === 'attract' || rec.testedWithPos === 'repel'
              ? rec.testedWithPos
              : null,
          identifiedCharge: rec.identifiedCharge,
          evidenceVerified: rec.evidenceVerified,
        };
      }
    }
  }
  return out;
}

function sanitizeMagneticMaterialsMap(raw: unknown): Record<string, MagneticMaterialRecord> {
  const out: Record<string, MagneticMaterialRecord> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v && typeof v === 'object') {
      const rec = v as Record<string, unknown>;
      if (
        typeof rec.attracted === 'boolean' &&
        (rec.recordedAs === 'magnetic' || rec.recordedAs === 'non_magnetic')
      ) {
        out[k] = { attracted: rec.attracted, recordedAs: rec.recordedAs };
      }
    }
  }
  return out;
}

function sanitizeMasteryMap(raw: unknown): Record<string, MasteryLevel> {
  const out: Record<string, MasteryLevel> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === 'introduced' || v === 'practiced' || v === 'mastered') {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeElectromagnetTrials(raw: unknown): ElectromagnetTrialRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: ElectromagnetTrialRecord[] = [];
  for (const item of raw) {
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const cl = rec.currentLevel;
      if (
        typeof rec.turns === 'number' &&
        (cl === 1 || cl === 2 || cl === 3) &&
        typeof rec.hasCore === 'boolean' &&
        typeof rec.clipsLifted === 'number'
      ) {
        out.push({
          turns: rec.turns,
          currentLevel: cl,
          hasCore: rec.hasCore,
          clipsLifted: rec.clipsLifted,
        });
      }
    }
  }
  return out;
}

function hydrateSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const scene =
    typeof obj.scene === 'string' && VALID_SCENES.has(obj.scene as SceneId)
      ? (obj.scene as SceneId)
      : DEFAULT_SAVE.scene;

  const labRestored = Boolean(obj.labRestored);
  const conceptMastery = sanitizeMasteryMap(obj.conceptMastery);
  // Backfill Chapter 1 mastery if loading a v1 save
  if (labRestored) {
    if (!conceptMastery.complete_pathway) conceptMastery.complete_pathway = 'mastered';
    if (!conceptMastery.energy_transfer) conceptMastery.energy_transfer = 'mastered';
  }

  const resolvedScene: SceneId = scene === 'title' ? 'arrival' : scene;
  const unlockedSet = new Set<ChapterId>(['ch1']);
  if (Array.isArray(obj.unlockedChapters)) {
    for (const c of obj.unlockedChapters) {
      if (typeof c === 'string' && VALID_CHAPTERS.has(c as ChapterId)) {
        unlockedSet.add(c as ChapterId);
      }
    }
  }
  if (labRestored) unlockedSet.add('ch2');
  if (Boolean(obj.materialsRestored)) unlockedSet.add('ch3');
  if (Boolean(obj.electrostaticsRestored)) unlockedSet.add('ch4');
  if (Boolean(obj.magneticRestored)) unlockedSet.add('ch5');
  if (Boolean(obj.emRestored)) unlockedSet.add('ch6');
  if (Boolean(obj.energyRestored)) unlockedSet.add('finale');
  if (resolvedScene.startsWith('materials_')) unlockedSet.add('ch2');
  else if (resolvedScene.startsWith('electrostatics_')) unlockedSet.add('ch3');
  else if (resolvedScene.startsWith('magnetic_')) unlockedSet.add('ch4');
  else if (resolvedScene.startsWith('em_')) unlockedSet.add('ch5');
  else if (resolvedScene.startsWith('energy_')) unlockedSet.add('ch6');
  else if (resolvedScene.startsWith('finale_')) unlockedSet.add('finale');

  return {
    ...structuredClone(DEFAULT_SAVE),
    schemaVersion: 5,
    scene: resolvedScene,
    unlockedChapters: Array.from(unlockedSet),
    demoCompleted: Boolean(obj.demoCompleted),
    workbenchGuidedDone: Boolean(obj.workbenchGuidedDone),
    workbenchIndependentDone: Boolean(obj.workbenchIndependentDone),
    labRestored,
    materialsDemoCompleted: Boolean(obj.materialsDemoCompleted),
    conductivityResults: sanitizeConductivityMap(obj.conductivityResults),
    materialsExperimentDone: Boolean(obj.materialsExperimentDone),
    materialsApplyDone: Boolean(obj.materialsApplyDone),
    mysteryResults: sanitizeMysteryMap(obj.mysteryResults),
    materialsRestored: Boolean(obj.materialsRestored),
    electroPhenomenonDone: Boolean(obj.electroPhenomenonDone),
    electroBalloonDone: Boolean(obj.electroBalloonDone),
    electroBalloonPrediction:
      typeof obj.electroBalloonPrediction === 'string' ? obj.electroBalloonPrediction : '',
    electroForcesDone: Boolean(obj.electroForcesDone),
    electroDischargeDone: Boolean(obj.electroDischargeDone),
    electroChallengeResults: sanitizeElectroChallengeMap(obj.electroChallengeResults),
    electrostaticsRestored: Boolean(obj.electrostaticsRestored),
    magneticIntroDone: Boolean(obj.magneticIntroDone),
    magneticPolesDone: Boolean(obj.magneticPolesDone),
    magneticMaterialsResults: sanitizeMagneticMaterialsMap(obj.magneticMaterialsResults),
    magneticMaterialsDone: Boolean(obj.magneticMaterialsDone),
    magneticFieldDone: Boolean(obj.magneticFieldDone),
    magneticTransportDone: Boolean(obj.magneticTransportDone),
    magneticRestored: Boolean(obj.magneticRestored),
    emOerstedDone: Boolean(obj.emOerstedDone),
    emBuildDone: Boolean(obj.emBuildDone),
    emInvestigateTrials: sanitizeElectromagnetTrials(obj.emInvestigateTrials),
    emInvestigateDone: Boolean(obj.emInvestigateDone),
    emInductionDone: Boolean(obj.emInductionDone),
    emLiftDone: Boolean(obj.emLiftDone),
    emRestored: Boolean(obj.emRestored),
    energyMotorDone: Boolean(obj.energyMotorDone),
    energyGeneratorDone: Boolean(obj.energyGeneratorDone),
    energyClassifyDone: Boolean(obj.energyClassifyDone),
    energyStationDone: Boolean(obj.energyStationDone),
    energyRestored: Boolean(obj.energyRestored),
    finaleChallengesDone: Array.isArray(obj.finaleChallengesDone)
      ? obj.finaleChallengesDone.filter((v): v is string => typeof v === 'string')
      : [],
    nexusRestored: Boolean(obj.nexusRestored),
    nexusCompletedDate:
      typeof obj.nexusCompletedDate === 'string' ? obj.nexusCompletedDate : undefined,
    conceptMastery,
    unlockedVocab: Array.isArray(obj.unlockedVocab)
      ? obj.unlockedVocab.filter((v): v is string => typeof v === 'string')
      : [],
    unlockedConcepts: Array.isArray(obj.unlockedConcepts)
      ? obj.unlockedConcepts.filter((v): v is string => typeof v === 'string')
      : [],
    discoveries: Array.isArray(obj.discoveries)
      ? obj.discoveries.filter((v): v is string => typeof v === 'string')
      : [],
    completedMissions: Array.isArray(obj.completedMissions)
      ? obj.completedMissions.filter((v): v is string => typeof v === 'string')
      : [],
    earnedBadges: Array.isArray(obj.earnedBadges)
      ? obj.earnedBadges.filter((v): v is string => typeof v === 'string')
      : [],
    captionsEnabled:
      typeof obj.captionsEnabled === 'boolean'
        ? obj.captionsEnabled
        : DEFAULT_SAVE.captionsEnabled,
    audioEnabled:
      typeof obj.audioEnabled === 'boolean'
        ? obj.audioEnabled
        : DEFAULT_SAVE.audioEnabled,
    reducedMotion: Boolean(obj.reducedMotion),
  };
}

export async function loadProgress(): Promise<SaveData | null> {
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const raw = await Promise.race([
        storage.get<unknown>(SAVE_KEY, null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 700)),
      ]);
      const hydrated = hydrateSave(raw);
      if (hydrated) return hydrated;
    } catch {
      // fall back to localStorage
    }
  }
  const str = safeLocalGet(SAVE_KEY);
  if (!str) return null;
  try {
    return hydrateSave(JSON.parse(str));
  } catch {
    return null;
  }
}

export function saveProgress(data: SaveData): void {
  const payload = structuredClone(data);
  const storage = window.pillowfort?.storage;
  if (storage) {
    void storage.set(SAVE_KEY, payload).catch(() => {});
  }
  safeLocalSet(SAVE_KEY, JSON.stringify(payload));
}

export function clearProgress(): void {
  const storage = window.pillowfort?.storage;
  if (storage) {
    void storage.delete(SAVE_KEY).catch(() => {});
  }
  safeLocalDelete(SAVE_KEY);
}

export function registerAutoSave(getSave: () => SaveData | null): () => void {
  const storage = window.pillowfort?.storage;
  if (storage?.onAutoSave) {
    return storage.onAutoSave(
      () => {
        const current = getSave();
        if (!current) return undefined;
        return { [SAVE_KEY]: structuredClone(current) };
      },
      {
        intervalMs: 12000,
      }
    );
  }
  return () => {};
}
