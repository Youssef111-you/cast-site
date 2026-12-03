/**
 * Brique = représentation d'un élément HTML réel.
 * Rectangle néon + étiquette « <tag> texte » issue des données de la page.
 */
import Phaser from 'phaser';
import { CATEGORIES } from '../../config/categories.js';
import { FONT_MONO } from '../constants.js';
import { withMetrics } from '../textMetrics.js';

export default class Brick extends Phaser.GameObjects.Rectangle {
  constructor(scene, placed, showLabel) {
    const { x, y, w, h, brick } = placed;
    const def = CATEGORIES[brick.category];
    super(scene, x + w / 2, y + h / 2, w, h, def.color, 0.3);
    this.isBrick = true;
    this.alive = true;
    this.info = brick;
    this.def = def;
    this.maxHp = brick.hp;
    this.hp = brick.hp;

    this.setStrokeStyle(1.5, def.color, 1);
    this.setDepth(10);
    scene.add.existing(this);

    this.label = null;
    if (showLabel && w >= 40) {
      const maxChars = Math.max(3, Math.floor((w - 10) / 6.4));
      const prefix = brick.fragment && brick.fragment.index > 0 ? '' : `<${brick.tag}> `;
      let text = prefix + brick.text;
      if (text.length > maxChars) text = text.slice(0, maxChars - 1) + '…';
      this.label = scene.add
        .text(
          this.x,
          this.y,
          text,
          withMetrics(scene, {
            fontFamily: FONT_MONO,
            fontSize: '10.5px',
            color: '#eef6ff',
            resolution: Math.min(2, window.devicePixelRatio || 1),
          }),
        )
        .setOrigin(0.5)
        .setDepth(11)
        .setAlpha(0.92);
    }
    this.refreshLook();
  }

  get category() {
    return this.info.category;
  }

  /** L'opacité reflète la résistance restante. */
  refreshLook() {
    const ratio = this.hp / this.maxHp;
    this.setFillStyle(this.def.color, 0.12 + 0.3 * ratio);
    this.setStrokeStyle(ratio < 1 ? 1 : 1.5, this.def.color, 0.45 + 0.55 * ratio);
  }

  /** Inflige des dégâts ; retourne true si la brique est détruite. */
  damage(amount = 1) {
    if (!this.alive) return false;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.kill();
      return true;
    }
    // Flash blanc puis retour à la couleur (fissurée).
    this.setFillStyle(0xffffff, 0.85);
    this.scene.time.delayedCall(60, () => this.alive && this.refreshLook());
    this.scene.tweens.add({ targets: [this, this.label].filter(Boolean), x: '+=2', duration: 30, yoyo: true, repeat: 1 });
    return false;
  }

  /** Désactive immédiatement la collision puis détruit l'objet à la frame suivante. */
  kill() {
    this.alive = false;
    if (this.body) this.scene.physics.world.disable(this);
    this.setVisible(false);
    this.label?.setVisible(false);
    this.scene.time.delayedCall(0, () => this.destroy());
  }

  destroy(fromScene) {
    this.label?.destroy();
    this.label = null;
    super.destroy(fromScene);
  }
}
