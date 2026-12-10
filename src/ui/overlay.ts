import { AudioManager } from '../audio';
import {
  BADGE_ENTRIES,
  CONCEPT_ENTRIES,
  DISCOVERY_ENTRIES,
  MISSION_ENTRIES,
  VOCAB_ENTRIES,
  renderConceptDiagramSvg,
} from '../data/journal';
import { UNKNOWN_SPHERES } from '../electrostatics/data';
import { MAGNETIC_SAMPLES } from '../magnetism/data';
import { EXPERIMENT_MATERIALS, MYSTERY_SAMPLES } from '../materials/data';
import { DialogueLine, HotspotDef, MasteryLevel, ModalName, SaveData, SpeakerId } from '../types';
import { hydrateCreatorLogos } from './branding';
import {
  PORTRAIT_REGISTRY,
  PortraitKey,
  applyPortraitToElement,
  portraitImgHtml,
  preloadAllPortraitsFallback,
} from './portraits';
import { clearPrintSheet } from './printManager';

export interface UIHandlers {
  onStartNew: () => void;
  onContinue: () => void;
  onRepeat: () => void;
  onToggleAudio: () => void;
  onToggleCaptions: () => void;
  onToggleReducedMotion: () => void;
  onOpenJournal: () => void;
  onOpenReport: () => void;
  onOpenSettings: () => void;
  onReturnToMainMenu: () => void;
  onRestartChapter: () => void;
  onConfirmStartNewFromSettings: () => void;
  onReplayExperiment: (modal: ModalName) => void;
  onRestartExperiment: (modal: ModalName) => void;
  onModalClosed: () => void;
}

const SPEAKER_META: Record<
  SpeakerId,
  { name: string; role: string; portraitKey: PortraitKey; cls: string }
> = {
  nova: {
    name: PORTRAIT_REGISTRY.nova.displayName,
    role: PORTRAIT_REGISTRY.nova.role,
    portraitKey: 'nova',
    cls: PORTRAIT_REGISTRY.nova.accentClass,
  },
  chen: {
    name: PORTRAIT_REGISTRY.chen.displayName,
    role: PORTRAIT_REGISTRY.chen.role,
    portraitKey: 'chen',
    cls: PORTRAIT_REGISTRY.chen.accentClass,
  },
  reed: {
    name: PORTRAIT_REGISTRY.reed.displayName,
    role: PORTRAIT_REGISTRY.reed.role,
    portraitKey: 'reed',
    cls: PORTRAIT_REGISTRY.reed.accentClass,
  },
  brooks: {
    name: PORTRAIT_REGISTRY.brooks.displayName,
    role: PORTRAIT_REGISTRY.brooks.role,
    portraitKey: 'brooks',
    cls: PORTRAIT_REGISTRY.brooks.accentClass,
  },
  rivera: {
    name: PORTRAIT_REGISTRY.rivera.displayName,
    role: PORTRAIT_REGISTRY.rivera.role,
    portraitKey: 'rivera',
    cls: PORTRAIT_REGISTRY.rivera.accentClass,
  },
  patel: {
    name: PORTRAIT_REGISTRY.patel.displayName,
    role: PORTRAIT_REGISTRY.patel.role,
    portraitKey: 'patel',
    cls: PORTRAIT_REGISTRY.patel.accentClass,
  },
  ellis: {
    name: PORTRAIT_REGISTRY.ellis.displayName,
    role: PORTRAIT_REGISTRY.ellis.role,
    portraitKey: 'ellis',
    cls: PORTRAIT_REGISTRY.ellis.accentClass,
  },
  system: {
    name: PORTRAIT_REGISTRY.system.displayName,
    role: PORTRAIT_REGISTRY.system.role,
    portraitKey: 'system',
    cls: PORTRAIT_REGISTRY.system.accentClass,
  },
};

function renderMasteryPill(level: MasteryLevel | undefined): string {
  if (level === 'mastered') {
    return `<span class="status-pill status-closed" style="font-size:11px; padding:2px 8px;">★ MASTERED</span>`;
  }
  if (level === 'practiced') {
    return `<span class="status-pill status-open" style="font-size:11px; padding:2px 8px;">◐ PRACTICED</span>`;
  }
  return `<span class="status-pill" style="font-size:11px; padding:2px 8px; border:1px solid rgba(56,224,245,0.45); color:#9ceeff;">○ DISCOVERED</span>`;
}

export class UIController {
  private titleOverlay = document.getElementById('title-overlay')!;
  private btnStartNew = document.getElementById('btn-start-new') as HTMLButtonElement;
  private btnContinue = document.getElementById('btn-continue') as HTMLButtonElement;

  private hudTop = document.getElementById('hud-top')!;
  private hudLocation = document.getElementById('hud-location')!;
  private hudMission = document.getElementById('hud-mission')!;
  private journalCount = document.getElementById('journal-count')!;
  private btnJournal = document.getElementById('btn-journal') as HTMLButtonElement;
  private btnReport = document.getElementById('btn-report') as HTMLButtonElement | null;
  private btnTitleReport = document.getElementById('btn-title-report') as HTMLButtonElement | null;
  private btnRepeat = document.getElementById('btn-repeat') as HTMLButtonElement;
  private btnCaptions = document.getElementById('btn-captions') as HTMLButtonElement;
  private btnMotion = document.getElementById('btn-motion') as HTMLButtonElement | null;
  private btnAudio = document.getElementById('btn-audio') as HTMLButtonElement;
  private btnSettings = document.getElementById('btn-settings') as HTMLButtonElement | null;

  private hotspotLayer = document.getElementById('hotspot-layer')!;

  private dialogueContainer = document.getElementById('dialogue-container')!;
  private dialoguePortraitWrap = document.getElementById('dialogue-portrait-wrap')!;
  private dialoguePortrait = document.getElementById('dialogue-portrait') as HTMLImageElement;
  private dialogueSpeaker = document.getElementById('dialogue-speaker')!;
  private dialogueRole = document.getElementById('dialogue-role')!;
  private dialogueText = document.getElementById('dialogue-text')!;
  private dialogueChoices = document.getElementById('dialogue-choices')!;
  private dialogueFooter = document.getElementById('dialogue-footer')!;
  private btnDialogueNext = document.getElementById('btn-dialogue-next') as HTMLButtonElement;
  private btnDialogueBack = document.getElementById('btn-dialogue-back') as HTMLButtonElement;

  private modalBackdrop = document.getElementById('modal-backdrop')!;
  private modalTitle = document.getElementById('modal-title')!;
  private modalSubtitle = document.getElementById('modal-subtitle')!;
  private modalBody = document.getElementById('modal-body')!;
  private modalFooter = document.getElementById('modal-footer')!;
  private btnModalRestart = document.getElementById('btn-modal-restart') as HTMLButtonElement | null;
  private btnModalSettings = document.getElementById('btn-modal-settings') as HTMLButtonElement | null;
  private btnModalClose = document.getElementById('btn-modal-close') as HTMLButtonElement;

  private settingsBackdrop = document.getElementById('settings-backdrop')!;
  private settingsModal = document.getElementById('settings-modal')!;
  private settingsTitle = document.getElementById('settings-title')!;
  private settingsSubtitle = document.getElementById('settings-subtitle')!;
  private settingsBody = document.getElementById('settings-body')!;
  private settingsFooter = document.getElementById('settings-footer')!;
  private btnSettingsClose = document.getElementById('btn-settings-close') as HTMLButtonElement;

  private activeLines: DialogueLine[] = [];
  private activeIndex = 0;
  private showingChoiceReply = false;
  private onDialogueDone: (() => void) | null = null;
  private activeModalName: string | null = null;
  private settingsOpen = false;

  constructor(private audio: AudioManager, private handlers: UIHandlers) {
    preloadAllPortraitsFallback();
    hydrateCreatorLogos();
    applyPortraitToElement(this.dialoguePortrait, 'nova', 'NOVA');

    this.btnStartNew.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playSfx('click');
      this.handlers.onStartNew();
    });
    this.btnContinue.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playSfx('click');
      this.handlers.onContinue();
    });
    this.btnJournal.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.handlers.onOpenJournal();
    });
    this.btnReport?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.handlers.onOpenReport();
    });
    this.btnTitleReport?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.handlers.onOpenReport();
    });
    this.btnRepeat.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.handlers.onRepeat();
    });
    this.btnCaptions.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.handlers.onToggleCaptions();
    });
    this.btnMotion?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.handlers.onToggleReducedMotion();
    });
    this.btnAudio.addEventListener('click', () => {
      this.handlers.onToggleAudio();
    });
    this.btnSettings?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.handlers.onOpenSettings();
    });
    this.btnModalSettings?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.handlers.onOpenSettings();
    });
    this.btnSettingsClose.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.closeSettingsMenu();
    });

    this.btnDialogueNext.addEventListener('click', () => this.advanceDialogue());
    this.btnDialogueBack.addEventListener('click', () => this.prevDialogue());
    this.btnModalClose.addEventListener('click', () => this.closeModal());
    this.btnModalRestart?.addEventListener('click', () => {
      if (!this.activeModalName) return;
      this.audio.playSfx('click');
      this.handlers.onRestartExperiment(this.activeModalName as ModalName);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.settingsOpen) {
        e.preventDefault();
        this.audio.playSfx('click');
        this.closeSettingsMenu();
        return;
      }
      if (e.key === 'Escape' && this.activeModalName) {
        this.closeModal();
        return;
      }
      if (this.settingsOpen) return;
      if ((e.key === 'j' || e.key === 'J') && this.titleOverlay.classList.contains('hidden')) {
        if (this.activeModalName === 'journal') {
          this.closeModal();
        } else if (!this.activeModalName) {
          this.handlers.onOpenJournal();
        }
        return;
      }
      if (
        (e.key === 'Enter' || e.key === ' ') &&
        this.dialogueContainer.classList.contains('visible') &&
        !this.activeModalName &&
        document.activeElement?.tagName !== 'BUTTON'
      ) {
        const line = this.activeLines[this.activeIndex];
        if (!line?.choices || this.showingChoiceReply) {
          e.preventDefault();
          this.advanceDialogue();
        }
      }
    });
  }

  public showTitle(hasSave: boolean): void {
    this.titleOverlay.classList.remove('hidden');
    this.hudTop.classList.remove('visible');
    this.hideDialogue();
    this.clearHotspots();
    this.btnContinue.style.display = hasSave ? 'inline-flex' : 'none';
  }

  public hideTitle(): void {
    this.titleOverlay.classList.add('hidden');
    this.hudTop.classList.add('visible');
  }

  public updateHud(location: string, mission: string, save: SaveData): void {
    this.hudLocation.textContent = location;
    this.hudMission.textContent = mission;
    const total =
      save.unlockedVocab.length +
      save.discoveries.length +
      save.earnedBadges.length +
      Object.keys(save.conductivityResults).length +
      Object.keys(save.electroChallengeResults).length +
      Object.keys(save.magneticMaterialsResults).length +
      save.emInvestigateTrials.length;
    this.journalCount.textContent = String(total);

    this.btnAudio.textContent = save.audioEnabled ? 'SFX: ON' : 'SFX: OFF';
    this.btnAudio.setAttribute('aria-pressed', String(save.audioEnabled));
    this.btnCaptions.textContent = save.captionsEnabled ? 'CC: ON' : 'CC: OFF';
    this.btnCaptions.setAttribute('aria-pressed', String(save.captionsEnabled));
    if (this.btnMotion) {
      const rm = Boolean(save.reducedMotion);
      this.btnMotion.textContent = rm ? 'Motion: REDUCED' : 'Motion: FULL';
      this.btnMotion.setAttribute('aria-pressed', String(rm));
    }
  }

  public setHotspots(hotspots: HotspotDef[]): void {
    this.hotspotLayer.innerHTML = '';
    for (const h of hotspots) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scene-hotspot';
      btn.id = `hotspot-${h.id}`;
      btn.style.left = `${h.rx * 100}%`;
      btn.style.top = `${h.ry * 100}%`;
      btn.innerHTML = `<span class="hotspot-dot" aria-hidden="true"></span><span>${h.label}</span>`;
      btn.addEventListener('click', () => {
        this.audio.playSfx('click');
        h.onClick();
      });
      this.hotspotLayer.appendChild(btn);
    }
  }

  public clearHotspots(): void {
    this.hotspotLayer.innerHTML = '';
  }

  public startDialogue(lines: DialogueLine[], onDone?: () => void): void {
    this.activeLines = lines;
    this.activeIndex = 0;
    this.showingChoiceReply = false;
    this.onDialogueDone = onDone ?? null;
    this.dialogueContainer.classList.add('visible');
    this.renderCurrentLine();
  }

  public hideDialogue(): void {
    this.dialogueContainer.classList.remove('visible');
    this.activeLines = [];
  }

  public isDialogueVisible(): boolean {
    return this.dialogueContainer.classList.contains('visible');
  }

  private renderCurrentLine(customSpeaker?: SpeakerId, customText?: string): void {
    const line = this.activeLines[this.activeIndex];
    if (!line) {
      this.hideDialogue();
      this.onDialogueDone?.();
      return;
    }

    const speaker = customSpeaker ?? line.speaker;
    const meta = SPEAKER_META[speaker];
    applyPortraitToElement(this.dialoguePortrait, meta.portraitKey, meta.name);
    this.dialoguePortraitWrap.className = `dialogue-portrait-wrap ${meta.cls}`;
    this.dialogueSpeaker.className = `dialogue-speaker ${meta.cls}`;
    this.dialogueSpeaker.textContent = meta.name;
    this.dialogueRole.textContent = meta.role;
    this.dialogueText.textContent = customText ?? line.text;

    this.btnDialogueBack.style.display = this.activeIndex > 0 ? 'inline-flex' : 'none';
    this.audio.playSfx('blip');

    this.dialogueChoices.innerHTML = '';
    if (line.choices && !this.showingChoiceReply) {
      this.dialogueFooter.style.display = 'none';
      line.choices.forEach((choice) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sq-btn sq-btn-sm';
        btn.textContent = choice.label;
        btn.addEventListener('click', () => {
          this.audio.playSfx('click');
          this.showingChoiceReply = true;
          this.renderCurrentLine(choice.replySpeaker ?? line.speaker, choice.reply);
        });
        this.dialogueChoices.appendChild(btn);
      });
    } else {
      this.dialogueFooter.style.display = 'flex';
      this.btnDialogueNext.textContent =
        this.activeIndex >= this.activeLines.length - 1 ? 'Got It ▸' : 'Continue ▸';
    }
  }

  private advanceDialogue(): void {
    this.audio.playSfx('click');
    this.showingChoiceReply = false;
    this.activeIndex++;
    if (this.activeIndex >= this.activeLines.length) {
      this.hideDialogue();
      const cb = this.onDialogueDone;
      this.onDialogueDone = null;
      cb?.();
    } else {
      this.renderCurrentLine();
    }
  }

  private prevDialogue(): void {
    if (this.activeIndex <= 0) return;
    this.audio.playSfx('click');
    this.showingChoiceReply = false;
    this.activeIndex--;
    this.renderCurrentLine();
  }

  public openModal(
    name: string,
    title: string,
    subtitle: string,
    allowClose = true
  ): { body: HTMLElement; footer: HTMLElement } {
    const modalEl = this.modalBackdrop.querySelector('.sq-modal');
    if (modalEl) {
      const immersiveModals = new Set([
        'demo',
        'workbench',
        'repair',
        'materials_demo',
        'materials_experiment',
        'materials_apply',
        'materials_mystery',
        'electro_phenomenon',
        'electro_balloon',
        'electro_forces',
        'electro_discharge',
        'electro_challenge',
        'magnetic_intro',
        'magnetic_poles',
        'magnetic_materials',
        'magnetic_field',
        'magnetic_transport',
        'em_oersted',
        'em_build',
        'em_investigate',
        'em_induction',
        'em_lift',
        'energy_motor',
        'energy_generator',
        'energy_classify',
        'energy_station',
      ]);
      modalEl.classList.toggle('sq-modal--immersive', immersiveModals.has(name));
      modalEl.classList.toggle('sq-modal--protocol', name === 'finale_protocol');
      modalEl.classList.toggle('sq-modal--confirm', name === 'confirm_new_adventure');
    }
    const nonExperimentModals = new Set([
      'journal',
      'science_report',
      'certificate',
      'badge',
      'materials_badge',
      'electrostatics_badge',
      'magnetic_badge',
      'em_badge',
      'energy_badge',
      'finale_celebration',
      'confirm_new_adventure',
    ]);
    this.activeModalName = name;
    this.modalTitle.textContent = title;
    this.modalSubtitle.textContent = subtitle;
    this.modalBody.innerHTML = '';
    this.modalFooter.innerHTML = '';
    if (this.btnModalRestart) {
      this.btnModalRestart.style.display = nonExperimentModals.has(name) ? 'none' : 'inline-flex';
    }
    if (this.btnModalSettings) {
      const onTitleScreen = !this.titleOverlay.classList.contains('hidden');
      const hideSettings = onTitleScreen || name === 'confirm_new_adventure';
      this.btnModalSettings.style.display = hideSettings ? 'none' : 'inline-flex';
    }
    this.btnModalClose.style.display = allowClose ? 'inline-flex' : 'none';
    this.modalBackdrop.classList.add('visible');
    return { body: this.modalBody, footer: this.modalFooter };
  }

  public closeModal(): void {
    if (!this.activeModalName) return;
    const modalEl = this.modalBackdrop.querySelector('.sq-modal');
    if (modalEl) {
      modalEl.classList.remove('sq-modal--immersive');
      modalEl.classList.remove('sq-modal--protocol');
      modalEl.classList.remove('sq-modal--confirm');
    }
    this.activeModalName = null;
    this.modalBody.innerHTML = '';
    this.modalFooter.innerHTML = '';
    if (this.btnModalRestart) {
      this.btnModalRestart.style.display = 'none';
    }
    if (this.btnModalSettings) {
      this.btnModalSettings.style.display = 'none';
    }
    this.modalBackdrop.classList.remove('visible');
    clearPrintSheet();
    this.handlers.onModalClosed();
  }

  public getActiveModalName(): string | null {
    return this.activeModalName;
  }

  public isSettingsOpen(): boolean {
    return this.settingsOpen;
  }

  public closeSettingsMenu(): void {
    if (!this.settingsOpen) return;
    this.settingsOpen = false;
    this.settingsModal.classList.remove('is-confirm-chapter', 'is-confirm-new');
    this.settingsBody.innerHTML = '';
    this.settingsFooter.innerHTML = '';
    this.settingsBackdrop.classList.remove('visible');
  }

  public openSettingsMenu(chapterLabel: string): void {
    this.settingsOpen = true;
    this.settingsBackdrop.classList.add('visible');

    const renderMainMenu = () => {
      this.settingsModal.classList.remove('is-confirm-chapter', 'is-confirm-new');
      this.settingsTitle.textContent = 'SETTINGS & PAUSE MENU';
      this.settingsSubtitle.textContent = `Currently in: ${chapterLabel}`;
      this.btnSettingsClose.textContent = 'Resume ✕';

      this.settingsBody.innerHTML = `
        <div class="settings-menu-stack">
          <div class="settings-section">
            <div class="settings-section-info">
              <div class="settings-section-label">Navigation</div>
              <h3 class="settings-section-title">Return to Main Menu</h3>
              <p class="settings-section-desc">
                Go back to the title screen without deleting your saved progress. You can continue your adventure right where you left off.
              </p>
            </div>
            <div class="settings-section-action">
              <button class="sq-btn" id="btn-settings-main-menu" type="button">Return to Main Menu</button>
            </div>
          </div>

          <div class="settings-section settings-section--chapter">
            <div class="settings-section-info">
              <div class="settings-section-label">Current Chapter</div>
              <h3 class="settings-section-title">Restart Chapter</h3>
              <p class="settings-section-desc">
                Reset experiments, trials, and scene progress for <strong>${chapterLabel}</strong> and replay from Scene 1. Progress from earlier chapters stays saved.
              </p>
            </div>
            <div class="settings-section-action">
              <button class="sq-btn sq-btn-warning" id="btn-settings-restart-chapter" type="button">Restart Chapter</button>
            </div>
          </div>

          <div class="settings-section-divider" role="separator"></div>

          <div class="settings-section settings-section--danger">
            <div class="settings-section-info">
              <div class="settings-section-label">Full Adventure Reset</div>
              <h3 class="settings-section-title">Start New Adventure</h3>
              <p class="settings-section-desc">
                Permanently erase all saved progress, completed experiments, research badges, and Science Journal discoveries to begin fresh from Chapter 1.
              </p>
            </div>
            <div class="settings-section-action">
              <button class="sq-btn sq-btn-danger" id="btn-settings-start-new" type="button">Start New Adventure</button>
            </div>
          </div>
        </div>
      `;

      this.settingsFooter.innerHTML = `
        <span style="font-size:12px; color:#9ebbd4;">Tip: Press <strong>Esc</strong> anytime to return to your investigation.</span>
        <button class="sq-btn sq-btn-primary sq-btn-sm" id="btn-settings-resume" type="button">Resume Adventure</button>
      `;

      this.settingsBody.querySelector('#btn-settings-main-menu')?.addEventListener('click', () => {
        this.audio.playSfx('click');
        this.closeSettingsMenu();
        this.handlers.onReturnToMainMenu();
      });

      this.settingsBody.querySelector('#btn-settings-restart-chapter')?.addEventListener('click', () => {
        this.audio.playSfx('click');
        renderConfirmRestartChapter();
      });

      this.settingsBody.querySelector('#btn-settings-start-new')?.addEventListener('click', () => {
        this.audio.playSfx('click');
        renderConfirmStartNew();
      });

      const resumeBtn = this.settingsFooter.querySelector('#btn-settings-resume') as HTMLButtonElement | null;
      resumeBtn?.addEventListener('click', () => {
        this.audio.playSfx('click');
        this.closeSettingsMenu();
      });
      resumeBtn?.focus();
    };

    const renderConfirmRestartChapter = () => {
      this.settingsModal.classList.remove('is-confirm-new');
      this.settingsModal.classList.add('is-confirm-chapter');
      this.settingsTitle.textContent = 'RESTART CHAPTER?';
      this.settingsSubtitle.textContent = chapterLabel;

      this.settingsBody.innerHTML = `
        <div class="confirm-reset-content">
          <p class="confirm-reset-message">
            Restart this chapter? Your progress and experiment results for this chapter will be reset. Progress from earlier chapters will be saved.
          </p>
          <div class="confirm-reset-reminder" role="note">
            <strong>What will happen:</strong>
            You will return to Scene 1 of <strong>${chapterLabel}</strong> with its original introduction and dialogue. All earlier chapters, unlocked chapters, and earlier Science Journal records remain preserved.
          </div>
        </div>
      `;

      this.settingsFooter.innerHTML = `
        <div class="confirm-reset-actions">
          <button class="sq-btn" id="btn-confirm-chapter-cancel" type="button">Cancel</button>
          <button class="sq-btn sq-btn-warning" id="btn-confirm-chapter-yes" type="button">Yes, Restart Chapter</button>
        </div>
      `;

      const cancelBtn = this.settingsFooter.querySelector('#btn-confirm-chapter-cancel') as HTMLButtonElement | null;
      const yesBtn = this.settingsFooter.querySelector('#btn-confirm-chapter-yes') as HTMLButtonElement | null;

      cancelBtn?.addEventListener('click', () => {
        this.audio.playSfx('click');
        renderMainMenu();
      });

      yesBtn?.addEventListener('click', () => {
        this.audio.playSfx('click');
        this.closeSettingsMenu();
        this.handlers.onRestartChapter();
      });

      cancelBtn?.focus();
    };

    const renderConfirmStartNew = () => {
      this.settingsModal.classList.remove('is-confirm-chapter');
      this.settingsModal.classList.add('is-confirm-new');
      this.settingsTitle.textContent = 'START NEW ADVENTURE?';
      this.settingsSubtitle.textContent = 'Permanent Progress Reset';

      this.settingsBody.innerHTML = `
        <div class="confirm-reset-content">
          <p class="confirm-reset-message">
            Are you sure you want to start a new adventure? This will permanently erase your current progress, completed experiments, research badges, and Science Journal discoveries.
          </p>
          <div class="confirm-reset-reminder" role="note">
            <strong>Save Your Accomplishments First:</strong>
            Before resetting, you can print or save your <strong>Science Report</strong> and <strong>Certificate of Achievement</strong> (via <em>My Science Report</em>) if you want to keep a record of your work.
          </div>
        </div>
      `;

      this.settingsFooter.innerHTML = `
        <div class="confirm-reset-actions">
          <button class="sq-btn" id="btn-confirm-new-cancel" type="button">Cancel — Keep My Progress</button>
          <button class="sq-btn sq-btn-danger" id="btn-confirm-new-yes" type="button">Yes, Start New Adventure</button>
        </div>
      `;

      const cancelBtn = this.settingsFooter.querySelector('#btn-confirm-new-cancel') as HTMLButtonElement | null;
      const yesBtn = this.settingsFooter.querySelector('#btn-confirm-new-yes') as HTMLButtonElement | null;

      cancelBtn?.addEventListener('click', () => {
        this.audio.playSfx('click');
        renderMainMenu();
      });

      yesBtn?.addEventListener('click', () => {
        this.audio.playSfx('click');
        this.closeSettingsMenu();
        this.handlers.onConfirmStartNewFromSettings();
      });

      cancelBtn?.focus();
    };

    renderMainMenu();
  }

  public openConfirmNewAdventure(onConfirm: () => void, onCancel: () => void): void {
    const { body, footer } = this.openModal(
      'confirm_new_adventure',
      'START NEW ADVENTURE?',
      'Confirm Reset of Saved Progress',
      true
    );

    body.innerHTML = `
      <div class="confirm-reset-content">
        <p class="confirm-reset-message">
          Are you sure you want to start a new adventure? This will permanently erase your current progress, completed experiments, research badges, and Science Journal discoveries.
        </p>
        <div class="confirm-reset-reminder" role="note">
          <strong>Save Your Accomplishments First:</strong>
          Before resetting, you can print or save your <strong>Science Report</strong> and <strong>Certificate of Achievement</strong> (via <em>My Science Report</em> on the Main Menu) if you want to keep a record of your work.
        </div>
      </div>
    `;

    footer.innerHTML = `
      <div class="confirm-reset-actions">
        <button class="sq-btn" id="btn-confirm-cancel" type="button">Cancel — Keep My Progress</button>
        <button class="sq-btn sq-btn-danger" id="btn-confirm-reset" type="button">Yes, Start New Adventure</button>
      </div>
    `;

    const cancelBtn = footer.querySelector('#btn-confirm-cancel') as HTMLButtonElement | null;
    const confirmBtn = footer.querySelector('#btn-confirm-reset') as HTMLButtonElement | null;

    cancelBtn?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.closeModal();
      onCancel();
    });

    confirmBtn?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.closeModal();
      onConfirm();
    });

    cancelBtn?.focus();
  }

  public openScienceJournal(save: SaveData): void {
    const { body, footer } = this.openModal(
      'journal',
      'SCIENCE JOURNAL',
      'Virginia Grade 8 Physical Science • SOL PS.9a–f, PS.5 & PS.1 Study Log',
      true
    );

    let activeTab: 'vocab' | 'concepts' | 'discoveries' | 'missions' = 'vocab';

    const replayableExperiments: Array<{ label: string; modal: ModalName; unlocked: boolean }> = [
      { label: 'Ch. 1: Interactive Circuit Model', modal: 'demo', unlocked: save.demoCompleted || save.labRestored },
      { label: 'Ch. 1: Circuit Workbench', modal: 'workbench', unlocked: save.workbenchGuidedDone || save.labRestored },
      { label: 'Ch. 1: Lab Lighting Repair', modal: 'repair', unlocked: save.labRestored },
      { label: 'Ch. 2: Conductors & Insulators Demo', modal: 'materials_demo', unlocked: save.materialsDemoCompleted || save.materialsRestored },
      { label: 'Ch. 2: Conductivity Testing Station', modal: 'materials_experiment', unlocked: save.materialsExperimentDone || save.materialsRestored },
      { label: 'Ch. 2: Damaged Wire Repair', modal: 'materials_apply', unlocked: save.materialsApplyDone || save.materialsRestored },
      { label: 'Ch. 2: Unknown Material Challenge', modal: 'materials_mystery', unlocked: Object.keys(save.mysteryResults).length > 0 || save.materialsRestored },
      { label: 'Ch. 3: Strange Phenomenon & Atomic Model', modal: 'electro_phenomenon', unlocked: save.electroPhenomenonDone || save.electrostaticsRestored },
      { label: 'Ch. 3: The Balloon Experiment', modal: 'electro_balloon', unlocked: save.electroBalloonDone || save.electrostaticsRestored },
      { label: 'Ch. 3: Attraction or Repulsion?', modal: 'electro_forces', unlocked: save.electroForcesDone || save.electrostaticsRestored },
      { label: 'Ch. 3: Static Discharge Investigation', modal: 'electro_discharge', unlocked: save.electroDischargeDone || save.electrostaticsRestored },
      { label: 'Ch. 3: The Electrostatic Challenge', modal: 'electro_challenge', unlocked: Object.keys(save.electroChallengeResults).length > 0 || save.electrostaticsRestored },
      { label: 'Ch. 4: Invisible Force Demo', modal: 'magnetic_intro', unlocked: save.magneticIntroDone || save.magneticRestored },
      { label: 'Ch. 4: Magnetic Attraction & Repulsion', modal: 'magnetic_poles', unlocked: save.magneticPolesDone || save.magneticRestored },
      { label: 'Ch. 4: Which Materials Are Magnetic?', modal: 'magnetic_materials', unlocked: save.magneticMaterialsDone || save.magneticRestored || Object.keys(save.magneticMaterialsResults).length > 0 },
      { label: 'Ch. 4: Magnetic Field Chamber & Compass', modal: 'magnetic_field', unlocked: save.magneticFieldDone || save.magneticRestored },
      { label: 'Ch. 4: Magnetic Transport Challenge', modal: 'magnetic_transport', unlocked: save.magneticTransportDone || save.magneticRestored },
      { label: 'Ch. 5: Unexpected Magnetic Field (Ørsted)', modal: 'em_oersted', unlocked: save.emOerstedDone || save.emRestored },
      { label: 'Ch. 5: Build an Electromagnet', modal: 'em_build', unlocked: save.emBuildDone || save.emRestored },
      { label: 'Ch. 5: Electromagnet Strength Lab', modal: 'em_investigate', unlocked: save.emInvestigateDone || save.emRestored || save.emInvestigateTrials.length > 0 },
      { label: 'Ch. 5: Electromagnetic Induction Lab', modal: 'em_induction', unlocked: save.emInductionDone || save.emRestored },
      { label: 'Ch. 5: Overhead Magnetic Lift Challenge', modal: 'em_lift', unlocked: save.emLiftDone || save.emRestored },
      { label: 'Ch. 6: Electric Motor Lab', modal: 'energy_motor', unlocked: save.energyMotorDone || save.energyRestored },
      { label: 'Ch. 6: Hand-Cranked Generator Lab', modal: 'energy_generator', unlocked: save.energyGeneratorDone || save.energyRestored },
      { label: 'Ch. 6: Motor or Generator? Analyzer', modal: 'energy_classify', unlocked: save.energyClassifyDone || save.energyRestored },
      { label: 'Ch. 6: Main Power Station Challenge', modal: 'energy_station', unlocked: save.energyStationDone || save.energyRestored },
      { label: 'Final Mission: Nexus Restoration Protocol', modal: 'finale_protocol', unlocked: save.finaleChallengesDone.length > 0 || save.nexusRestored },
    ];

    const renderTab = () => {
      const unlockedV = new Set(save.unlockedVocab);
      const unlockedC = new Set(save.unlockedConcepts);
      const unlockedD = new Set(save.discoveries);
      const completedM = new Set(save.completedMissions);
      const earnedB = new Set(save.earnedBadges);
      const condEntries = Object.keys(save.conductivityResults);
      const mysEntries = Object.keys(save.mysteryResults);
      const electroEntries = Object.keys(save.electroChallengeResults);
      const magEntries = Object.keys(save.magneticMaterialsResults);

      let content = '';
      if (activeTab === 'vocab') {
        const list = VOCAB_ENTRIES.filter((v) => unlockedV.has(v.id));
        content =
          list.length === 0
            ? `<div class="info-card"><h3>No Vocabulary Recorded Yet</h3><p>Explore Nexus Research Institute and talk with Dr. Maya Chen, Dr. Elias Reed, Dr. Amara Brooks, and Dr. Mateo Rivera to record key physical science vocabulary here!</p></div>`
            : `<div class="journal-grid">${list
                .map(
                  (v) => `
              <div class="vocab-card">
                <div class="vocab-term">${v.term} <span style="font-size:11px; color:#ffb742; font-weight:400;">(${v.solTag})</span></div>
                <p class="vocab-def">${v.definition}</p>
              </div>`
                )
                .join('')}</div>`;
      } else if (activeTab === 'concepts') {
        const list = CONCEPT_ENTRIES.filter((c) => unlockedC.has(c.id));
        content =
          list.length === 0
            ? `<div class="info-card"><h3>Concept Diagrams Locked</h3><p>Complete the interactive laboratory demonstrations to unlock labeled science diagrams and mastery trackers!</p></div>`
            : list
                .map(
                  (c) => `
              <div class="info-card">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                  <h3 style="margin:0;">${c.title}</h3>
                  ${renderMasteryPill(save.conceptMastery[c.id])}
                </div>
                <p>${c.summary}</p>
                <div style="margin:10px 0;">${renderConceptDiagramSvg(c.diagramType)}</div>
                <ul style="margin:6px 0 0 18px; padding:0; font-size:13px; color:#cde5f7; line-height:1.5;">
                  ${c.keyPoints.map((kp) => `<li>${kp}</li>`).join('')}
                </ul>
              </div>`
                )
                .join('');
      } else if (activeTab === 'discoveries') {
        const list = DISCOVERY_ENTRIES.filter((d) => unlockedD.has(d.id));
        const unlockedReplays = replayableExperiments.filter((r) => r.unlocked);
        const replayHtml =
          unlockedReplays.length > 0
            ? `
          <div class="info-card" style="border-color:rgba(192,132,252,0.5);">
            <h3>Replay Completed Lab Experiments</h3>
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
              ${unlockedReplays
                .map(
                  (r) => `<button class="sq-btn sq-btn-sm" data-jreplay="${r.modal}" type="button">↻ ${r.label}</button>`
                )
                .join('')}
            </div>
          </div>
        `
            : '';

        const magTableHtml =
          magEntries.length > 0
            ? `
          <div class="info-card" style="border-color:rgba(56,189,248,0.5);">
            <h3>Magnetic Materials Investigation Data (${magEntries.length}/${MAGNETIC_SAMPLES.length})</h3>
            <div style="overflow-x:auto;">
              <table style="width:100%; border-collapse:collapse; font-size:13px; margin-top:6px;">
                <thead>
                  <tr style="border-bottom:1px solid rgba(56,224,245,0.3); color:#9ceeff; text-align:left;">
                    <th style="padding:6px;">Material</th>
                    <th style="padding:6px;">Category</th>
                    <th style="padding:6px;">Magnetic Result</th>
                  </tr>
                </thead>
                <tbody>
                  ${MAGNETIC_SAMPLES.filter((m) => save.magneticMaterialsResults[m.id])
                    .map((m) => {
                      const r = save.magneticMaterialsResults[m.id];
                      return `
                        <tr style="border-bottom:1px solid rgba(56,224,245,0.12);">
                          <td style="padding:6px; font-weight:700;">${m.name}</td>
                          <td style="padding:6px; color:#9ebbd4;">${m.category === 'metal' ? 'Metal' : 'Non-Metal'}</td>
                          <td style="padding:6px; font-weight:700; color:${r.attracted ? '#42e89d' : '#ffd27d'};">${r.attracted ? '★ Attracted (Magnetic)' : '○ Not Attracted'}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
            : '';

        const electroTableHtml =
          electroEntries.length > 0 || save.electroBalloonPrediction
            ? `
          <div class="info-card">
            <h3>Electrostatics Investigation Log (SOL PS.9a)</h3>
            ${
              save.electroBalloonPrediction
                ? `<p>• <strong>Balloon Friction Prediction:</strong> ${save.electroBalloonPrediction}</p>`
                : ''
            }
            ${UNKNOWN_SPHERES.filter((s) => save.electroChallengeResults[s.id])
              .map((s) => {
                const r = save.electroChallengeResults[s.id];
                return `<p>• <strong>${s.code}:</strong> (−) Rod: ${r.testedWithNeg?.toUpperCase() ?? '—'} | (+) Rod: ${r.testedWithPos?.toUpperCase() ?? '—'} → Proven <strong style="color:#d8b4fe;">${r.identifiedCharge.toUpperCase()}</strong>.</p>`;
              })
              .join('')}
          </div>
        `
            : '';

        const condTableHtml =
          condEntries.length > 0
            ? `
          <div class="info-card">
            <h3>Recorded Conductivity Test Results (${condEntries.length}/${EXPERIMENT_MATERIALS.length})</h3>
            <div style="overflow-x:auto;">
              <table style="width:100%; border-collapse:collapse; font-size:13px; margin-top:6px;">
                <thead>
                  <tr style="border-bottom:1px solid rgba(56,224,245,0.3); color:#9ceeff; text-align:left;">
                    <th style="padding:6px;">Material</th>
                    <th style="padding:6px;">Bulb Observation</th>
                    <th style="padding:6px;">Recorded Property</th>
                  </tr>
                </thead>
                <tbody>
                  ${EXPERIMENT_MATERIALS.filter((m) => save.conductivityResults[m.id])
                    .map((m) => {
                      const r = save.conductivityResults[m.id];
                      return `
                        <tr style="border-bottom:1px solid rgba(56,224,245,0.12);">
                          <td style="padding:6px; font-weight:700;">${m.name}</td>
                          <td style="padding:6px; color:${r.bulbLit ? '#ffd27d' : '#9ebbd4'};">${r.bulbLit ? '💡 Illuminated' : '○ Stayed Off'}</td>
                          <td style="padding:6px; font-weight:700; color:${r.classification === 'conductor' ? '#42e89d' : '#9ceeff'};">${r.classification === 'conductor' ? 'Conductor' : 'Insulator'}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
            : '';

        const mysteryTableHtml =
          mysEntries.length > 0
            ? `
          <div class="info-card">
            <h3>Unknown Material Investigation Log (${mysEntries.length}/${MYSTERY_SAMPLES.length})</h3>
            ${MYSTERY_SAMPLES.filter((s) => save.mysteryResults[s.id])
              .map((s) => {
                const r = save.mysteryResults[s.id];
                return `<p>• <strong>${s.code} (${s.revealName}):</strong> Predicted ${r.prediction} → Observed ${r.bulbLit ? 'Bulb ON' : 'Bulb OFF'} → Classified as <strong style="color:${r.classification === 'conductor' ? '#42e89d' : '#9ceeff'};">${r.classification.toUpperCase()}</strong>.</p>`;
              })
              .join('')}
          </div>
        `
            : '';

        const discHtml = list
          .map(
            (d) => `
          <div class="info-card">
            <h3>✓ ${d.title}</h3>
            <p>${d.text}</p>
          </div>`
          )
          .join('');

        content =
          !replayHtml && !magTableHtml && !electroTableHtml && !condTableHtml && !mysteryTableHtml && !discHtml
            ? `<div class="info-card"><h3>No Experiment Discoveries Yet</h3><p>Test switches, circuits, materials, electrostatic charges, and magnetic fields in the laboratories to log your scientific evidence!</p></div>`
            : `${replayHtml}${magTableHtml}${electroTableHtml}${condTableHtml}${mysteryTableHtml}${discHtml}`;
      } else {
        content = `
          <div class="lab-grid-layout">
            <div>
              ${MISSION_ENTRIES.map(
                (m) => `
                <div class="info-card">
                  <h3>${completedM.has(m.id) ? '✓ COMPLETED: ' : '▸ MISSION: '}${m.title}</h3>
                  <p>${m.description}</p>
                </div>`
              ).join('')}
            </div>
            <div>
              ${BADGE_ENTRIES.map((b) =>
                earnedB.has(b.id)
                  ? `
                <div class="info-card badge-showcase">
                  ${portraitImgHtml(b.portraitKey, `${b.title} badge`)}
                  <h3 style="color:#ffd27d; margin:0;">${b.title}</h3>
                  <p>${b.description}</p>
                </div>`
                  : `
                <div class="info-card">
                  <h3>Locked Badge: ${b.title}</h3>
                  <p>Complete this laboratory chapter to earn the ${b.title} research badge!</p>
                </div>`
              ).join('')}
            </div>
          </div>
        `;
      }

      body.innerHTML = `
        <div class="journal-tabs" role="tablist">
          <button class="journal-tab ${activeTab === 'vocab' ? 'active' : ''}" data-jtab="vocab" type="button">Vocabulary (${unlockedV.size}/${VOCAB_ENTRIES.length})</button>
          <button class="journal-tab ${activeTab === 'concepts' ? 'active' : ''}" data-jtab="concepts" type="button">Concepts &amp; Mastery (${unlockedC.size}/${CONCEPT_ENTRIES.length})</button>
          <button class="journal-tab ${activeTab === 'discoveries' ? 'active' : ''}" data-jtab="discoveries" type="button">Lab Data &amp; Replay (${unlockedD.size + condEntries.length + electroEntries.length + magEntries.length})</button>
          <button class="journal-tab ${activeTab === 'missions' ? 'active' : ''}" data-jtab="missions" type="button">Missions &amp; Badges (${earnedB.size}/${BADGE_ENTRIES.length})</button>
        </div>
        ${content}
      `;

      body.querySelectorAll<HTMLButtonElement>('[data-jtab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.dataset.jtab as typeof activeTab;
          this.audio.playSfx('click');
          renderTab();
        });
      });

      body.querySelectorAll<HTMLButtonElement>('[data-jreplay]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const modal = btn.dataset.jreplay as ModalName;
          this.audio.playSfx('click');
          this.handlers.onReplayExperiment(modal);
        });
      });
    };

    footer.innerHTML = `
      <span style="font-size:12px; color:#9ebbd4;">Tip: Press <strong>J</strong> anytime during exploration to review your notes and replay experiments.</span>
      <button class="sq-btn sq-btn-primary sq-btn-sm" id="journal-done" type="button">Close Journal</button>
    `;
    footer.querySelector('#journal-done')?.addEventListener('click', () => this.closeModal());

    renderTab();
  }

  public openBadgeCeremony(onContinue: () => void): void {
    const { body, footer } = this.openModal(
      'badge',
      'MISSION 1 COMPLETE!',
      'Electrical Systems Laboratory Restored • SOL PS.9c Mastery',
      false
    );

    body.innerHTML = `
      <div class="badge-showcase">
        ${portraitImgHtml('badge_circuit_explorer', 'Circuit Explorer Research Badge')}
        <div class="status-pill status-closed">RESEARCH BADGE EARNED</div>
        <h3 style="font-size:26px; margin:4px 0; color:#ffd27d;">CIRCUIT EXPLORER</h3>
        <p style="max-width:580px; font-size:15px; line-height:1.5; margin:0;">
          Congratulations, Junior Scientist! You mastered how electric circuits transfer energy and restored power to the Electrical Systems Laboratory.
        </p>
        <div class="info-card" style="max-width:620px; text-align:left; margin-top:8px;">
          <h3>SOL PS.9c Key Takeaways Logged to Your Journal</h3>
          <p>• <strong>Complete Conducting Pathway:</strong> Current only flows in a <em>closed circuit</em> connecting both terminals of the voltage source through the load.</p>
          <p>• <strong>Switch Control:</strong> Opening a switch breaks the pathway (open circuit); closing it completes the loop (closed circuit).</p>
          <p>• <strong>Energy Transformation:</strong> Inside a lit bulb, electrical energy transforms into <em>light (radiant)</em> and <em>thermal (heat)</em> energy.</p>
        </div>
      </div>
    `;

    footer.innerHTML = `
      <span style="font-size:13px; color:#9ceeff;">Chapter 2: Materials Research Laboratory is now unlocked!</span>
      <button class="sq-btn sq-btn-primary" id="badge-continue" type="button">Continue to Powered Lab ▸</button>
    `;

    footer.querySelector('#badge-continue')?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.closeModal();
      onContinue();
    });
  }

  public openMaterialsBadgeCeremony(onContinue: () => void): void {
    const { body, footer } = this.openModal(
      'materials_badge',
      'CHAPTER 2 COMPLETE!',
      'Materials Research Laboratory Restored • SOL PS.9b & PS.1 Mastery',
      false
    );

    body.innerHTML = `
      <div class="badge-showcase">
        ${portraitImgHtml('badge_materials_investigator', 'Materials Investigator Research Badge')}
        <div class="status-pill status-closed">RESEARCH BADGE EARNED</div>
        <h3 style="font-size:26px; margin:4px 0; color:#42e89d;">MATERIALS INVESTIGATOR</h3>
        <p style="max-width:580px; font-size:15px; line-height:1.5; margin:0;">
          Outstanding scientific investigation! You tested conductors and insulators, engineered a safe insulated repair, and classified unknown samples using real experimental evidence.
        </p>
        <div class="info-card" style="max-width:620px; text-align:left; margin-top:8px;">
          <h3>SOL PS.9b Key Takeaways Mastered</h3>
          <p>• <strong>Conductors:</strong> Metals like copper, aluminum, steel, and brass (plus graphite) allow electric charges to move easily via mobile electrons.</p>
          <p>• <strong>Insulators:</strong> Rubber, plastic, glass, ceramic, dry wood, and dry cloth strongly resist electric charge movement.</p>
          <p>• <strong>Electrical Safety &amp; Semiconductors:</strong> Wires pair conductive metal cores with insulating jackets; semiconductors like silicon conduct under specific conditions.</p>
        </div>
      </div>
    `;

    footer.innerHTML = `
      <span style="font-size:13px; color:#9ceeff;">Chapter 3: Electrostatics Research Laboratory is now unlocked!</span>
      <button class="sq-btn sq-btn-primary" id="mbadge-continue" type="button">Continue to Restored Lab ▸</button>
    `;

    footer.querySelector('#mbadge-continue')?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.closeModal();
      onContinue();
    });
  }

  public openElectrostaticsBadgeCeremony(onContinue: () => void): void {
    const { body, footer } = this.openModal(
      'electrostatics_badge',
      'CHAPTER 3 COMPLETE!',
      'Electrostatics Research Laboratory Calibrated • SOL PS.9a & PS.1 Mastery',
      false
    );

    body.innerHTML = `
      <div class="badge-showcase">
        ${portraitImgHtml('badge_electrostatics_investigator', 'Electrostatics Investigator Research Badge')}
        <div class="status-pill status-closed">RESEARCH BADGE EARNED</div>
        <h3 style="font-size:26px; margin:4px 0; color:#d8b4fe;">ELECTROSTATICS INVESTIGATOR</h3>
        <p style="max-width:580px; font-size:15px; line-height:1.5; margin:0;">
          Incredible scientific work! You investigated electron transfer, neutral paper polarization, non-contact electric forces, safe static grounding, and evidence-based charge identification!
        </p>
        <div class="info-card" style="max-width:620px; text-align:left; margin-top:8px;">
          <h3>SOL PS.9a Key Takeaways Mastered</h3>
          <p>• <strong>Charge Imbalance &amp; Electron Transfer:</strong> Protons (+) stay fixed inside atomic nuclei while electrons (−) transfer between materials through friction.</p>
          <p>• <strong>Attraction, Repulsion &amp; Polarization:</strong> Like charges repel, opposite charges attract across space, and charged objects attract neutral objects via charge redistribution.</p>
          <p>• <strong>Electrical Discharge:</strong> Built-up static charge can discharge rapidly (sparks, doorknobs, lightning); grounding safely dissipates excess charge.</p>
        </div>
      </div>
    `;

    footer.innerHTML = `
      <span style="font-size:13px; color:#7dd3fc;">Chapter 4: Magnetic Research Center is now unlocked!</span>
      <button class="sq-btn sq-btn-primary" id="ebadge-continue" type="button">Continue to Calibrated Lab ▸</button>
    `;

    footer.querySelector('#ebadge-continue')?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.closeModal();
      onContinue();
    });
  }

  public openMagneticBadgeCeremony(onContinue: () => void): void {
    const { body, footer } = this.openModal(
      'magnetic_badge',
      'CHAPTER 4 COMPLETE!',
      'Magnetic Research Center Restored • SOL PS.9d & PS.1 Mastery',
      false
    );

    body.innerHTML = `
      <div class="badge-showcase">
        ${portraitImgHtml('badge_magnetic_investigator', 'Magnetic Field Investigator Research Badge')}
        <div class="status-pill status-closed">RESEARCH BADGE EARNED</div>
        <h3 style="font-size:26px; margin:4px 0; color:#7dd3fc;">MAGNETIC FIELD INVESTIGATOR</h3>
        <p style="max-width:580px; font-size:15px; line-height:1.5; margin:0;">
          Phenomenal physics mastery! You investigated magnetic fields, North &amp; South poles, distance-dependent forces, ferromagnetic vs. non-magnetic materials, compass field models, and brought the Magnetic Transport System back online!
        </p>
        <div class="info-card" style="max-width:620px; text-align:left; margin-top:8px;">
          <h3>SOL PS.9d Key Takeaways Mastered</h3>
          <p>• <strong>Magnetic Fields &amp; Poles:</strong> Magnets exert non-contact forces across space; opposite poles (N↔S) attract, like poles (N↔N, S↔S) repel, and force increases sharply as distance decreases.</p>
          <p>• <strong>Magnetic Materials:</strong> Iron, nickel, cobalt, and ordinary iron-based magnetic steel are attracted to magnets—NOT all metals are magnetic (copper &amp; aluminum are not!).</p>
          <p>• <strong>Visualizing Invisible Fields:</strong> Compasses align along local magnetic field lines pointing out of North and into South; field lines are visual models, not physical objects.</p>
        </div>
      </div>
    `;

    footer.innerHTML = `
      <span style="font-size:13px; color:#fdba74;">Chapter 5: Electromagnetic Research Laboratory is now unlocked!</span>
      <button class="sq-btn sq-btn-primary" id="magbadge-continue" type="button">Return to Operational Center ▸</button>
    `;

    footer.querySelector('#magbadge-continue')?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.closeModal();
      onContinue();
    });
  }

  public openEmBadgeCeremony(onContinue: () => void): void {
    const { body, footer } = this.openModal(
      'em_badge',
      'CHAPTER 5 COMPLETE!',
      'Electromagnetic Research Laboratory Restored • SOL PS.9e & PS.1 Mastery',
      false
    );

    body.innerHTML = `
      <div class="badge-showcase">
        ${portraitImgHtml('badge_electromagnetic_engineer', 'Electromagnetic Engineer Research Badge')}
        <div class="status-pill status-closed">RESEARCH BADGE EARNED</div>
        <h3 style="font-size:26px; margin:4px 0; color:#fdba74;">ELECTROMAGNETIC ENGINEER</h3>
        <p style="max-width:580px; font-size:15px; line-height:1.5; margin:0;">
          Incredible engineering! You proved that electric current produces magnetic fields, built and tested controllable electromagnets, investigated electromagnetic induction, and restored the Magnetic Lifting Crane!
        </p>
        <div class="info-card" style="max-width:620px; text-align:left; margin-top:8px;">
          <h3>SOL PS.9e Key Takeaways Mastered</h3>
          <p>• <strong>Current &amp; Magnetic Fields:</strong> Electric current flowing through a wire creates a directional magnetic field that deflects a compass needle.</p>
          <p>• <strong>Electromagnet Strength:</strong> More wire turns, higher electric current, and a ferromagnetic iron core all strengthen a switchable electromagnet.</p>
          <p>• <strong>Electromagnetic Induction:</strong> A changing magnetic field induces electric current; a stationary magnet induces zero continuous current.</p>
        </div>
      </div>
    `;

    footer.innerHTML = `
      <span style="font-size:13px; color:#fde047;">Chapter 6: Energy Systems Engineering Center is now unlocked!</span>
      <button class="sq-btn sq-btn-primary" id="embadge-continue" type="button">Continue to Powered Lab ▸</button>
    `;

    footer.querySelector('#embadge-continue')?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.closeModal();
      onContinue();
    });
  }

  public openEnergyBadgeCeremony(onContinue: () => void): void {
    const { body, footer } = this.openModal(
      'energy_badge',
      'CHAPTER 6 COMPLETE!',
      'Energy Systems Engineering Center Online • SOL PS.9f, PS.5 & PS.1 Mastery',
      false
    );

    body.innerHTML = `
      <div class="badge-showcase">
        ${portraitImgHtml('badge_energy_systems_engineer', 'Energy Systems Engineer Research Badge')}
        <div class="status-pill status-closed">RESEARCH BADGE EARNED</div>
        <h3 style="font-size:26px; margin:4px 0; color:#fde047;">ENERGY SYSTEMS ENGINEER</h3>
        <p style="max-width:580px; font-size:15px; line-height:1.5; margin:0;">
          Phenomenal work! You mastered electric motors and electrical generators, classified real-world energy machines with evidence, and brought Nexus Research Institute’s Main Power Station Generator online!
        </p>
        <div class="info-card" style="max-width:620px; text-align:left; margin-top:8px;">
          <h3>SOL PS.9f Key Takeaways Mastered</h3>
          <p>• <strong>Electric Motors:</strong> Transform Electrical Energy → Mechanical Energy (fans, blenders, washers, EVs).</p>
          <p>• <strong>Electrical Generators:</strong> Transform Mechanical Energy → Electrical Energy via electromagnetic induction (hand cranks, wind &amp; hydro turbines).</p>
          <p>• <strong>Power Station Chain:</strong> Mechanical Energy → Electrical Energy → Light, Thermal &amp; Mechanical Energy.</p>
        </div>
      </div>
    `;

    footer.innerHTML = `
      <span style="font-size:13px; color:#38e0f5;">FINAL MISSION: The Nexus Restoration Protocol is now unlocked!</span>
      <button class="sq-btn sq-btn-primary" id="enbadge-continue" type="button">Launch Final Mission ▸</button>
    `;

    footer.querySelector('#enbadge-continue')?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.closeModal();
      onContinue();
    });
  }
}
