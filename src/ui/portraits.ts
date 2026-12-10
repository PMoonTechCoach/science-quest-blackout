import Phaser from 'phaser';
import { BUNDLED_PORTRAIT_DATA_URIS } from './portraitBundle';

export type PortraitKey =
  | 'nova'
  | 'chen'
  | 'reed'
  | 'brooks'
  | 'rivera'
  | 'patel'
  | 'ellis'
  | 'system'
  | 'badge_circuit_explorer'
  | 'badge_materials_investigator'
  | 'badge_electrostatics_investigator'
  | 'badge_magnetic_investigator'
  | 'badge_electromagnetic_engineer'
  | 'badge_energy_systems_engineer'
  | 'badge_nexus_master_scientist';

export interface PortraitRegistryEntry {
  key: PortraitKey;
  displayName: string;
  role: string;
  accentClass: string;
  assetPath: string;
  phaserKey: string;
  dataUri: string;
}

/**
 * Centralized, self-contained Character Portrait & Badge Registry.
 * Every portrait uses a bundled, project-local data URI generated directly from
 * assets/sprites/*.png so dialogue boxes, workbench docks, Science Journal badges,
 * page reloads, save restorations, and standalone exports NEVER suffer from broken
 * paths, CORS canvas tainting, or expiring external URLs.
 */
export const PORTRAIT_REGISTRY: Record<PortraitKey, PortraitRegistryEntry> = {
  nova: {
    key: 'nova',
    displayName: 'NOVA',
    role: 'AI Science Companion',
    accentClass: 'speaker-nova',
    assetPath: 'assets/sprites/nova.png',
    phaserKey: 'nova_static',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.nova,
  },
  chen: {
    key: 'chen',
    displayName: 'Dr. Maya Chen',
    role: 'Electrical Systems Engineer',
    accentClass: 'speaker-chen',
    assetPath: 'assets/sprites/dr_chen.png',
    phaserKey: 'dr_chen',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.chen,
  },
  reed: {
    key: 'reed',
    displayName: 'Dr. Elias Reed',
    role: 'Materials Scientist',
    accentClass: 'speaker-reed',
    assetPath: 'assets/sprites/dr_reed.png',
    phaserKey: 'dr_reed',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.reed,
  },
  brooks: {
    key: 'brooks',
    displayName: 'Dr. Amara Brooks',
    role: 'Electrostatics Researcher',
    accentClass: 'speaker-brooks',
    assetPath: 'assets/sprites/dr_brooks.png',
    phaserKey: 'dr_brooks',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.brooks,
  },
  rivera: {
    key: 'rivera',
    displayName: 'Dr. Mateo Rivera',
    role: 'Magnetic Systems Physicist',
    accentClass: 'speaker-rivera',
    assetPath: 'assets/sprites/dr_rivera.png',
    phaserKey: 'dr_rivera',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.rivera,
  },
  patel: {
    key: 'patel',
    displayName: 'Dr. Samira Patel',
    role: 'Electromagnetic Systems Engineer',
    accentClass: 'speaker-patel',
    assetPath: 'assets/sprites/dr_patel.png',
    phaserKey: 'dr_patel',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.patel,
  },
  ellis: {
    key: 'ellis',
    displayName: 'Dr. Jordan Ellis',
    role: 'Energy Systems Engineer',
    accentClass: 'speaker-ellis',
    assetPath: 'assets/sprites/dr_ellis.png',
    phaserKey: 'dr_ellis',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.ellis,
  },
  system: {
    key: 'system',
    displayName: 'Nexus Terminal',
    role: 'Facility Diagnostics',
    accentClass: 'speaker-nova',
    assetPath: 'assets/sprites/badge_circuit_explorer.png',
    phaserKey: 'badge_circuit_explorer',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.badge_circuit_explorer,
  },
  badge_circuit_explorer: {
    key: 'badge_circuit_explorer',
    displayName: 'Circuit Explorer',
    role: 'Research Badge',
    accentClass: 'speaker-chen',
    assetPath: 'assets/sprites/badge_circuit_explorer.png',
    phaserKey: 'badge_circuit_explorer',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.badge_circuit_explorer,
  },
  badge_materials_investigator: {
    key: 'badge_materials_investigator',
    displayName: 'Materials Investigator',
    role: 'Research Badge',
    accentClass: 'speaker-reed',
    assetPath: 'assets/sprites/badge_materials_investigator.png',
    phaserKey: 'badge_materials_investigator',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.badge_materials_investigator,
  },
  badge_electrostatics_investigator: {
    key: 'badge_electrostatics_investigator',
    displayName: 'Electrostatics Investigator',
    role: 'Research Badge',
    accentClass: 'speaker-brooks',
    assetPath: 'assets/sprites/badge_electrostatics_investigator.png',
    phaserKey: 'badge_electrostatics_investigator',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.badge_electrostatics_investigator,
  },
  badge_magnetic_investigator: {
    key: 'badge_magnetic_investigator',
    displayName: 'Magnetic Field Investigator',
    role: 'Research Badge',
    accentClass: 'speaker-rivera',
    assetPath: 'assets/sprites/badge_magnetic_investigator.png',
    phaserKey: 'badge_magnetic_investigator',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.badge_magnetic_investigator,
  },
  badge_electromagnetic_engineer: {
    key: 'badge_electromagnetic_engineer',
    displayName: 'Electromagnetic Engineer',
    role: 'Research Badge',
    accentClass: 'speaker-patel',
    assetPath: 'assets/sprites/badge_electromagnetic_engineer.png',
    phaserKey: 'badge_electromagnetic_engineer',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.badge_electromagnetic_engineer,
  },
  badge_energy_systems_engineer: {
    key: 'badge_energy_systems_engineer',
    displayName: 'Energy Systems Engineer',
    role: 'Research Badge',
    accentClass: 'speaker-ellis',
    assetPath: 'assets/sprites/badge_energy_systems_engineer.png',
    phaserKey: 'badge_energy_systems_engineer',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.badge_energy_systems_engineer,
  },
  badge_nexus_master_scientist: {
    key: 'badge_nexus_master_scientist',
    displayName: 'Nexus Master Scientist',
    role: 'Master Certification',
    accentClass: 'speaker-chen',
    assetPath: 'assets/sprites/badge_nexus_master_scientist.png',
    phaserKey: 'badge_nexus_master_scientist',
    dataUri: BUNDLED_PORTRAIT_DATA_URIS.badge_nexus_master_scientist,
  },
};

export const PORTRAIT_PATHS: Record<PortraitKey, string> = Object.fromEntries(
  (Object.keys(PORTRAIT_REGISTRY) as PortraitKey[]).map((k) => [k, PORTRAIT_REGISTRY[k].assetPath])
) as Record<PortraitKey, string>;

export function getPortraitEntry(key: PortraitKey): PortraitRegistryEntry {
  return PORTRAIT_REGISTRY[key] ?? PORTRAIT_REGISTRY.nova;
}

/**
 * Always returns the guaranteed-valid bundled data URI synchronously on frame 0.
 */
export function getPortraitSrc(key: PortraitKey): string {
  return getPortraitEntry(key).dataUri;
}

export function portraitImgHtml(
  key: PortraitKey,
  alt?: string,
  extraAttrs = ''
): string {
  const entry = getPortraitEntry(key);
  const safeAlt = (alt ?? entry.displayName).replace(/"/g, '&quot;');
  return `<img src="${entry.dataUri}" data-portrait-key="${entry.key}" alt="${safeAlt}" decoding="async" ${extraAttrs} />`;
}

export function applyPortraitToElement(
  img: HTMLImageElement,
  key: PortraitKey,
  alt?: string
): void {
  const entry = getPortraitEntry(key);
  img.dataset.portraitKey = entry.key;
  img.alt = alt ?? entry.displayName;
  if (img.getAttribute('src') !== entry.dataUri) {
    img.src = entry.dataUri;
  }
}

export function syncAllDomPortraits(): void {
  const imgs = document.querySelectorAll<HTMLImageElement>('img[data-portrait-key]');
  imgs.forEach((img) => {
    const key = img.dataset.portraitKey as PortraitKey | undefined;
    if (!key || !(key in PORTRAIT_REGISTRY)) return;
    const target = PORTRAIT_REGISTRY[key].dataUri;
    if (img.getAttribute('src') !== target) {
      img.src = target;
    }
  });
}

// Retained as safe no-ops for backwards compatibility with AdventureScene lifecycle hooks
export function registerPortraitFromPhaser(
  _phaserTextureKey: string,
  _textures: Phaser.Textures.TextureManager
): void {
  syncAllDomPortraits();
}

export function registerAllPhaserPortraits(_textures: Phaser.Textures.TextureManager): void {
  syncAllDomPortraits();
}

export function preloadAllPortraitsFallback(): void {
  syncAllDomPortraits();
}
