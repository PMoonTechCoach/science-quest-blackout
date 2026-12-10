import Phaser from 'phaser';
import { SceneId } from '../types';
import { registerAllPhaserPortraits, registerPortraitFromPhaser } from '../ui/portraits';

export class AdventureScene extends Phaser.Scene {
  private bgPrimary?: Phaser.GameObjects.Image;
  private bgSecondary?: Phaser.GameObjects.Image;
  private ambientOverlay?: Phaser.GameObjects.Rectangle;
  private emergencyGlow?: Phaser.GameObjects.Rectangle;
  private sparkDot?: Phaser.GameObjects.Arc;
  private vanDeGraaffHalo?: Phaser.GameObjects.Arc;
  private magLevHalo?: Phaser.GameObjects.Arc;
  private holoPulse?: Phaser.GameObjects.Rectangle;
  private novaSprite?: Phaser.GameObjects.Sprite;
  private drChenSprite?: Phaser.GameObjects.Image;
  private drReedSprite?: Phaser.GameObjects.Image;
  private drBrooksSprite?: Phaser.GameObjects.Image;
  private drRiveraSprite?: Phaser.GameObjects.Image;
  private drPatelSprite?: Phaser.GameObjects.Image;
  private drEllisSprite?: Phaser.GameObjects.Image;
  private particles: Array<{
    dot: Phaser.GameObjects.Arc;
    vx: number;
    vy: number;
    baseAlpha: number;
  }> = [];

  private currentSceneId: SceneId = 'title';
  private blackoutActive = false;
  private materialsDamagedActive = false;
  private materialsPoweredActive = false;
  private electroMalfunctionActive = false;
  private electroRestoredActive = false;
  private magneticMalfunctionActive = false;
  private magneticRestoredActive = false;
  private emMalfunctionActive = false;
  private emRestoredActive = false;
  private energyMalfunctionActive = false;
  private energyRestoredActive = false;
  private emergencyPhase = 0;
  private sparkTimer = 0;
  private novaBaseY = 0;
  private elapsedSec = 0;
  private resizeHandler?: () => void;

  constructor() {
    super('AdventureScene');
  }

  public preload(): void {
    this.load.crossOrigin = 'anonymous';
    this.load.image('bg_exterior', 'assets/backgrounds/nexus_exterior.png');
    this.load.image('bg_exterior_restored', 'assets/backgrounds/nexus_restored_exterior.png');
    this.load.image('bg_lab_dark', 'assets/backgrounds/lab_dark.png');
    this.load.image('bg_lab_powered', 'assets/backgrounds/lab_powered.png');
    this.load.image('bg_materials_dark', 'assets/backgrounds/materials_lab_dark.png');
    this.load.image('bg_materials_powered', 'assets/backgrounds/materials_lab_powered.png');
    this.load.image('bg_electro_malfunction', 'assets/backgrounds/electrostatics_lab_malfunction.png');
    this.load.image('bg_electro_restored', 'assets/backgrounds/electrostatics_lab_restored.png');
    this.load.image('bg_magnetic_malfunction', 'assets/backgrounds/magnetic_lab_malfunction.png');
    this.load.image('bg_magnetic_restored', 'assets/backgrounds/magnetic_lab_restored.png');
    this.load.image('bg_em_malfunction', 'assets/backgrounds/electromagnetic_lab_malfunction.png');
    this.load.image('bg_em_restored', 'assets/backgrounds/electromagnetic_lab_restored.png');
    this.load.image('bg_energy_malfunction', 'assets/backgrounds/energy_center_malfunction.png');
    this.load.image('bg_energy_restored', 'assets/backgrounds/energy_center_restored.png');
    this.load.image('dr_chen', 'assets/sprites/dr_chen.png');
    this.load.image('dr_reed', 'assets/sprites/dr_reed.png');
    this.load.image('dr_brooks', 'assets/sprites/dr_brooks.png');
    this.load.image('dr_rivera', 'assets/sprites/dr_rivera.png');
    this.load.image('dr_patel', 'assets/sprites/dr_patel.png');
    this.load.image('dr_ellis', 'assets/sprites/dr_ellis.png');
    this.load.image('nova_static', 'assets/sprites/nova.png');
    this.load.image('badge_circuit_explorer', 'assets/sprites/badge_circuit_explorer.png');
    this.load.image('badge_materials_investigator', 'assets/sprites/badge_materials_investigator.png');
    this.load.image(
      'badge_electrostatics_investigator',
      'assets/sprites/badge_electrostatics_investigator.png'
    );
    this.load.image(
      'badge_magnetic_investigator',
      'assets/sprites/badge_magnetic_investigator.png'
    );
    this.load.image(
      'badge_electromagnetic_engineer',
      'assets/sprites/badge_electromagnetic_engineer.png'
    );
    this.load.image(
      'badge_energy_systems_engineer',
      'assets/sprites/badge_energy_systems_engineer.png'
    );
    this.load.image(
      'badge_nexus_master_scientist',
      'assets/sprites/badge_nexus_master_scientist.png'
    );
    this.load.spritesheet('nova_idle', 'assets/sprites/nova_idle_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
      endFrame: 26,
    });

    this.load.on('filecomplete', (key: string) => {
      registerPortraitFromPhaser(key, this.textures);
    });
  }

  public create(): void {
    this.particles = [];
    this.blackoutActive = false;
    this.materialsDamagedActive = false;
    this.materialsPoweredActive = false;
    this.electroMalfunctionActive = false;
    this.electroRestoredActive = false;
    this.magneticMalfunctionActive = false;
    this.magneticRestoredActive = false;
    this.emMalfunctionActive = false;
    this.emRestoredActive = false;
    this.energyMalfunctionActive = false;
    this.energyRestoredActive = false;
    this.emergencyPhase = 0;
    this.sparkTimer = 0;
    this.elapsedSec = 0;

    registerAllPhaserPortraits(this.textures);

    if (!this.anims.exists('nova_hover')) {
      this.anims.create({
        key: 'nova_hover',
        frames: this.anims.generateFrameNumbers('nova_idle', { start: 0, end: 23 }),
        frameRate: 10,
        repeat: -1,
      });
    }

    this.bgPrimary = this.add.image(0, 0, 'bg_exterior').setOrigin(0.5, 0.5).setDepth(0);
    this.bgSecondary = this.add
      .image(0, 0, 'bg_lab_powered')
      .setOrigin(0.5, 0.5)
      .setAlpha(0)
      .setDepth(1);

    this.ambientOverlay = this.add
      .rectangle(0, 0, 1280, 720, 0x040d1a, 0)
      .setOrigin(0.5, 0.5)
      .setDepth(2);

    this.emergencyGlow = this.add
      .rectangle(0, 0, 1280, 720, 0xff9b26, 0)
      .setOrigin(0.5, 0.5)
      .setDepth(3);

    this.holoPulse = this.add
      .rectangle(0, 0, 320, 140, 0x38e0f5, 0)
      .setOrigin(0.5, 0.5)
      .setDepth(3);

    this.vanDeGraaffHalo = this.add
      .circle(0, 0, 68, 0xc084fc, 0)
      .setDepth(3);

    this.magLevHalo = this.add
      .circle(0, 0, 74, 0x38e0f5, 0)
      .setDepth(3);

    this.sparkDot = this.add
      .circle(0, 0, 14, 0xffd27d, 0)
      .setDepth(4);

    for (let i = 0; i < 24; i++) {
      const color = i % 3 === 0 ? 0xffb742 : i % 3 === 1 ? 0x38e0f5 : 0xc084fc;
      const dot = this.add
        .circle(
          Phaser.Math.Between(20, this.scale.width - 20),
          Phaser.Math.Between(20, this.scale.height - 20),
          Phaser.Math.FloatBetween(1.8, 3.8),
          color,
          0.45
        )
        .setDepth(4);
      this.particles.push({
        dot,
        vx: Phaser.Math.FloatBetween(-10, 10),
        vy: Phaser.Math.FloatBetween(-22, -7),
        baseAlpha: Phaser.Math.FloatBetween(0.25, 0.65),
      });
    }

    this.drChenSprite = this.add
      .image(0, 0, 'dr_chen')
      .setOrigin(0.5, 1)
      .setDepth(6)
      .setVisible(false);

    this.drReedSprite = this.add
      .image(0, 0, 'dr_reed')
      .setOrigin(0.5, 1)
      .setDepth(6)
      .setVisible(false);

    this.drBrooksSprite = this.add
      .image(0, 0, 'dr_brooks')
      .setOrigin(0.5, 1)
      .setDepth(6)
      .setVisible(false);

    this.drRiveraSprite = this.add
      .image(0, 0, 'dr_rivera')
      .setOrigin(0.5, 1)
      .setDepth(6)
      .setVisible(false);

    this.drPatelSprite = this.add
      .image(0, 0, 'dr_patel')
      .setOrigin(0.5, 1)
      .setDepth(6)
      .setVisible(false);

    this.drEllisSprite = this.add
      .image(0, 0, 'dr_ellis')
      .setOrigin(0.5, 1)
      .setDepth(6)
      .setVisible(false);

    this.novaSprite = this.add
      .sprite(0, 0, 'nova_idle', 0)
      .setOrigin(0.5, 0.5)
      .setDepth(7)
      .setVisible(false);
    this.novaSprite.play('nova_hover');

    this.layoutScene();

    this.resizeHandler = () => this.layoutScene();
    this.scale.on('resize', this.resizeHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
    });

    this.game.events.emit('adventure-ready', this);
  }

  public setAdventureScene(sceneId: SceneId): void {
    this.currentSceneId = sceneId;
    if (
      !this.bgPrimary ||
      !this.bgSecondary ||
      !this.novaSprite ||
      !this.drChenSprite ||
      !this.drReedSprite ||
      !this.drBrooksSprite ||
      !this.drRiveraSprite ||
      !this.drPatelSprite ||
      !this.drEllisSprite
    ) {
      return;
    }

    this.tweens.killTweensOf([
      this.bgSecondary,
      this.ambientOverlay,
      this.emergencyGlow,
      this.novaSprite,
      this.drChenSprite,
      this.drReedSprite,
      this.drBrooksSprite,
      this.drRiveraSprite,
      this.drPatelSprite,
      this.drEllisSprite,
    ]);

    this.bgSecondary.setAlpha(0);
    this.ambientOverlay?.setAlpha(0);
    this.emergencyGlow?.setAlpha(0);
    this.holoPulse?.setAlpha(0);
    this.vanDeGraaffHalo?.setAlpha(0);
    this.magLevHalo?.setAlpha(0);
    this.sparkDot?.setAlpha(0);
    this.blackoutActive = false;
    this.materialsDamagedActive = false;
    this.materialsPoweredActive = false;
    this.electroMalfunctionActive = false;
    this.electroRestoredActive = false;
    this.magneticMalfunctionActive = false;
    this.magneticRestoredActive = false;
    this.emMalfunctionActive = false;
    this.emRestoredActive = false;
    this.energyMalfunctionActive = false;
    this.energyRestoredActive = false;

    this.drChenSprite.setVisible(false);
    this.drReedSprite.setVisible(false);
    this.drBrooksSprite.setVisible(false);
    this.drRiveraSprite.setVisible(false);
    this.drPatelSprite.setVisible(false);
    this.drEllisSprite.setVisible(false);

    if (sceneId === 'title') {
      this.bgPrimary.setTexture('bg_exterior');
      this.novaSprite.setVisible(false);
    } else if (sceneId === 'arrival') {
      this.bgPrimary.setTexture('bg_exterior');
      this.novaSprite.setVisible(true);
    } else if (
      sceneId === 'lab_intro' ||
      sceneId === 'lab_workbench' ||
      sceneId === 'lab_repair'
    ) {
      this.bgPrimary.setTexture('bg_lab_dark');
      this.novaSprite.setVisible(true);
      this.drChenSprite.setVisible(true);
      this.blackoutActive = true;
    } else if (sceneId === 'lab_restored') {
      this.bgPrimary.setTexture('bg_lab_powered');
      this.novaSprite.setVisible(true);
      this.drChenSprite.setVisible(true);
    } else if (
      sceneId === 'materials_arrival' ||
      sceneId === 'materials_demo' ||
      sceneId === 'materials_experiment' ||
      sceneId === 'materials_apply' ||
      sceneId === 'materials_mystery'
    ) {
      this.bgPrimary.setTexture('bg_materials_dark');
      this.novaSprite.setVisible(true);
      this.drReedSprite.setVisible(true);
      this.blackoutActive = true;
      this.materialsDamagedActive = true;
    } else if (sceneId === 'materials_restored') {
      this.bgPrimary.setTexture('bg_materials_powered');
      this.novaSprite.setVisible(true);
      this.drReedSprite.setVisible(true);
      this.materialsPoweredActive = true;
    } else if (
      sceneId === 'electrostatics_arrival' ||
      sceneId === 'electrostatics_phenomenon' ||
      sceneId === 'electrostatics_balloon' ||
      sceneId === 'electrostatics_forces' ||
      sceneId === 'electrostatics_discharge' ||
      sceneId === 'electrostatics_challenge'
    ) {
      this.bgPrimary.setTexture('bg_electro_malfunction');
      this.novaSprite.setVisible(true);
      this.drBrooksSprite.setVisible(true);
      this.electroMalfunctionActive = true;
    } else if (sceneId === 'electrostatics_restored') {
      this.bgPrimary.setTexture('bg_electro_restored');
      this.novaSprite.setVisible(true);
      this.drBrooksSprite.setVisible(true);
      this.electroRestoredActive = true;
    } else if (
      sceneId === 'magnetic_arrival' ||
      sceneId === 'magnetic_intro' ||
      sceneId === 'magnetic_poles' ||
      sceneId === 'magnetic_materials' ||
      sceneId === 'magnetic_field' ||
      sceneId === 'magnetic_transport'
    ) {
      this.bgPrimary.setTexture('bg_magnetic_malfunction');
      this.novaSprite.setVisible(true);
      this.drRiveraSprite.setVisible(true);
      this.magneticMalfunctionActive = true;
    } else if (sceneId === 'magnetic_restored') {
      this.bgPrimary.setTexture('bg_magnetic_restored');
      this.novaSprite.setVisible(true);
      this.drRiveraSprite.setVisible(true);
      this.magneticRestoredActive = true;
    } else if (
      sceneId === 'em_arrival' ||
      sceneId === 'em_oersted' ||
      sceneId === 'em_build' ||
      sceneId === 'em_investigate' ||
      sceneId === 'em_induction' ||
      sceneId === 'em_lift'
    ) {
      this.bgPrimary.setTexture('bg_em_malfunction');
      this.novaSprite.setVisible(true);
      this.drPatelSprite.setVisible(true);
      this.blackoutActive = true;
      this.emMalfunctionActive = true;
    } else if (sceneId === 'em_restored') {
      this.bgPrimary.setTexture('bg_em_restored');
      this.novaSprite.setVisible(true);
      this.drPatelSprite.setVisible(true);
      this.emRestoredActive = true;
    } else if (
      sceneId === 'energy_arrival' ||
      sceneId === 'energy_motor' ||
      sceneId === 'energy_generator' ||
      sceneId === 'energy_classify' ||
      sceneId === 'energy_station'
    ) {
      this.bgPrimary.setTexture('bg_energy_malfunction');
      this.novaSprite.setVisible(true);
      this.drEllisSprite.setVisible(true);
      this.blackoutActive = true;
      this.energyMalfunctionActive = true;
    } else if (sceneId === 'energy_restored' || sceneId === 'finale_arrival' || sceneId === 'finale_protocol') {
      this.bgPrimary.setTexture('bg_energy_restored');
      this.novaSprite.setVisible(true);
      this.drEllisSprite.setVisible(true);
      this.energyRestoredActive = true;
    } else if (sceneId === 'finale_celebration') {
      this.bgPrimary.setTexture('bg_exterior_restored');
      this.novaSprite.setVisible(true);
      this.energyRestoredActive = true;
    }

    this.layoutScene();
  }

  public playBlackoutSequence(): void {
    if (!this.ambientOverlay || !this.emergencyGlow) return;
    this.blackoutActive = true;
    this.tweens.chain({
      targets: this.ambientOverlay,
      tweens: [
        { alpha: 0.65, duration: 90 },
        { alpha: 0.15, duration: 70 },
        { alpha: 0.72, duration: 110 },
        { alpha: 0.25, duration: 80 },
        { alpha: 0.42, duration: 400 },
      ],
    });
    if (this.novaSprite) {
      this.novaSprite.setVisible(true);
      this.novaSprite.setAlpha(0);
      this.tweens.add({
        targets: this.novaSprite,
        alpha: 1,
        duration: 500,
        ease: 'Quad.easeOut',
      });
    }
  }

  public playPowerUpSequence(onDone?: () => void): void {
    this.playGenericPowerUp('bg_lab_powered', 'lab_restored', onDone);
  }

  public playMaterialsPowerUpSequence(onDone?: () => void): void {
    this.materialsDamagedActive = false;
    this.materialsPoweredActive = true;
    this.sparkDot?.setAlpha(0);
    this.playGenericPowerUp('bg_materials_powered', 'materials_restored', onDone);
  }

  public playElectrostaticsPowerUpSequence(onDone?: () => void): void {
    this.electroMalfunctionActive = false;
    this.electroRestoredActive = true;
    this.sparkDot?.setAlpha(0);
    this.playGenericPowerUp('bg_electro_restored', 'electrostatics_restored', onDone);
  }

  public playMagneticPowerUpSequence(onDone?: () => void): void {
    this.magneticMalfunctionActive = false;
    this.magneticRestoredActive = true;
    this.sparkDot?.setAlpha(0);
    this.playGenericPowerUp('bg_magnetic_restored', 'magnetic_restored', onDone);
  }

  public playEmPowerUpSequence(onDone?: () => void): void {
    this.emMalfunctionActive = false;
    this.emRestoredActive = true;
    this.sparkDot?.setAlpha(0);
    this.playGenericPowerUp('bg_em_restored', 'em_restored', onDone);
  }

  public playEnergyPowerUpSequence(onDone?: () => void): void {
    this.energyMalfunctionActive = false;
    this.energyRestoredActive = true;
    this.sparkDot?.setAlpha(0);
    this.playGenericPowerUp('bg_energy_restored', 'energy_restored', onDone);
  }

  public playFinaleExteriorSequence(onDone?: () => void): void {
    this.energyRestoredActive = true;
    this.sparkDot?.setAlpha(0);
    this.playGenericPowerUp('bg_exterior_restored', 'finale_celebration', onDone);
  }

  private playGenericPowerUp(
    targetTexture: string,
    targetSceneId: SceneId,
    onDone?: () => void
  ): void {
    if (!this.bgPrimary || !this.bgSecondary) {
      onDone?.();
      return;
    }
    this.blackoutActive = false;
    this.emergencyGlow?.setAlpha(0);
    this.ambientOverlay?.setAlpha(0);

    this.bgSecondary.setTexture(targetTexture).setAlpha(0);
    this.layoutScene();

    const flash = this.add
      .rectangle(
        this.scale.width / 2,
        this.scale.height / 2,
        this.scale.width,
        this.scale.height,
        0x9ceeff,
        0
      )
      .setDepth(10);

    this.tweens.add({
      targets: flash,
      alpha: { from: 0, to: 0.58 },
      duration: 300,
      yoyo: true,
      onComplete: () => flash.destroy(),
    });

    this.tweens.add({
      targets: this.bgSecondary,
      alpha: 1,
      duration: 1050,
      ease: 'Cubic.easeInOut',
      onComplete: () => {
        this.bgPrimary?.setTexture(targetTexture);
        this.bgSecondary?.setAlpha(0);
        this.currentSceneId = targetSceneId;
        this.layoutScene();
        onDone?.();
      },
    });
  }

  public layoutScene(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    const coverFit = (img?: Phaser.GameObjects.Image) => {
      if (!img) return;
      const sx = w / img.width;
      const sy = h / img.height;
      const scale = Math.max(sx, sy);
      img.setPosition(w / 2, h / 2).setScale(scale);
    };

    coverFit(this.bgPrimary);
    coverFit(this.bgSecondary);

    this.ambientOverlay?.setPosition(w / 2, h / 2).setSize(w, h);
    this.emergencyGlow?.setPosition(w / 2, h / 2).setSize(w, h);
    this.holoPulse?.setPosition(w * 0.5, h * 0.38).setSize(w * 0.28, h * 0.2);
    this.vanDeGraaffHalo?.setPosition(w * 0.15, h * 0.28);
    this.magLevHalo?.setPosition(w * 0.19, h * 0.52);
    this.sparkDot?.setPosition(w * 0.88, h * 0.43);

    if (this.novaSprite) {
      const novaScale = Phaser.Math.Clamp((h * 0.27) / 512, 0.22, 0.45);
      this.novaSprite.setScale(novaScale);
      const nx = this.currentSceneId === 'arrival' ? w * 0.26 : w * 0.2;
      this.novaBaseY = h * 0.46;
      this.novaSprite.setPosition(nx, this.novaBaseY);
    }

    if (this.drChenSprite) {
      const chenScale = Phaser.Math.Clamp((h * 0.58) / 512, 0.42, 0.94);
      this.drChenSprite.setScale(chenScale);
      this.drChenSprite.setPosition(w * 0.73, h);
    }

    if (this.drReedSprite) {
      const reedScale = Phaser.Math.Clamp((h * 0.6) / 512, 0.42, 0.96);
      this.drReedSprite.setScale(reedScale);
      this.drReedSprite.setPosition(w * 0.74, h);
    }

    if (this.drBrooksSprite) {
      const brooksScale = Phaser.Math.Clamp((h * 0.58) / 512, 0.42, 0.94);
      this.drBrooksSprite.setScale(brooksScale);
      this.drBrooksSprite.setPosition(w * 0.74, h);
    }

    if (this.drRiveraSprite) {
      const riveraScale = Phaser.Math.Clamp((h * 0.58) / 512, 0.42, 0.92);
      this.drRiveraSprite.setScale(riveraScale);
      // Naturally positioned on the wide accessible center-right floor pathway
      this.drRiveraSprite.setPosition(w * 0.72, h * 0.98);
    }

    if (this.drPatelSprite) {
      const patelScale = Phaser.Math.Clamp((h * 0.58) / 512, 0.42, 0.94);
      this.drPatelSprite.setScale(patelScale);
      this.drPatelSprite.setPosition(w * 0.74, h);
    }

    if (this.drEllisSprite) {
      const ellisScale = Phaser.Math.Clamp((h * 0.66) / 512, 0.48, 1.04);
      this.drEllisSprite.setScale(ellisScale);
      this.drEllisSprite.setPosition(w * 0.74, h * 0.98);
    }
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsedSec += dt;

    if (this.novaSprite && this.novaSprite.visible) {
      this.novaSprite.y = this.novaBaseY + Math.sin(this.elapsedSec * 2.4) * 8;
    }

    if (this.blackoutActive && this.emergencyGlow) {
      this.emergencyPhase += dt * 1.9;
      this.emergencyGlow.setAlpha(0.05 + 0.06 * (0.5 + 0.5 * Math.sin(this.emergencyPhase)));
    }

    if (
      (this.materialsDamagedActive ||
        this.electroMalfunctionActive ||
        this.magneticMalfunctionActive ||
        this.emMalfunctionActive ||
        this.energyMalfunctionActive) &&
      this.sparkDot
    ) {
      this.sparkTimer += dt;
      if (this.sparkTimer > (this.electroMalfunctionActive ? 1.6 : 2.1)) {
        this.sparkTimer = 0;
        this.sparkDot.setAlpha(0.9);
        this.sparkDot.setScale(Phaser.Math.FloatBetween(0.75, 1.45));
      } else {
        this.sparkDot.setAlpha(Math.max(0, this.sparkDot.alpha - dt * 4.2));
      }
    }

    if ((this.electroMalfunctionActive || this.electroRestoredActive) && this.vanDeGraaffHalo) {
      const rate = this.electroMalfunctionActive ? 4.4 : 2.1;
      const base = this.electroMalfunctionActive ? 0.14 : 0.1;
      this.vanDeGraaffHalo.setAlpha(base + 0.08 * (0.5 + 0.5 * Math.sin(this.elapsedSec * rate)));
      this.vanDeGraaffHalo.setScale(0.95 + 0.08 * Math.sin(this.elapsedSec * rate));
    }

    if ((this.magneticMalfunctionActive || this.magneticRestoredActive) && this.magLevHalo) {
      const rate = this.magneticRestoredActive ? 2.4 : 4.2;
      const base = this.magneticRestoredActive ? 0.16 : 0.08;
      this.magLevHalo.setAlpha(base + 0.08 * (0.5 + 0.5 * Math.sin(this.elapsedSec * rate)));
      this.magLevHalo.setScale(0.92 + 0.1 * Math.sin(this.elapsedSec * rate));
    }

    if (
      (this.materialsPoweredActive ||
        this.electroRestoredActive ||
        this.magneticRestoredActive ||
        this.emRestoredActive ||
        this.energyRestoredActive) &&
      this.holoPulse
    ) {
      this.holoPulse.setAlpha(0.04 + 0.06 * (0.5 + 0.5 * Math.sin(this.elapsedSec * 2.6)));
    }

    const w = this.scale.width;
    const h = this.scale.height;
    for (const p of this.particles) {
      p.dot.x += p.vx * dt;
      p.dot.y += p.vy * dt;
      if (p.dot.y < -10) {
        p.dot.y = h + 10;
        p.dot.x = Phaser.Math.Between(16, Math.max(32, w - 16));
      }
      if (p.dot.x < -10) p.dot.x = w + 10;
      if (p.dot.x > w + 10) p.dot.x = -10;
      p.dot.alpha =
        p.baseAlpha * (0.65 + 0.35 * Math.sin(this.elapsedSec * 2 + p.dot.x * 0.01));
    }
  }

  public getNovaPosition(): { x: number; y: number } {
    return {
      x: Math.round(this.novaSprite?.x ?? 0),
      y: Math.round(this.novaSprite?.y ?? 0),
    };
  }
}
