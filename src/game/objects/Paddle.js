/** Raquette contrôlée au clavier, à la souris ou au doigt. */
import Phaser from 'phaser';

const KEYBOARD_SPEED = 900; // px/s

export default class Paddle extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'paddle');
    this.isPaddle = true;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setImmovable(true);
    this.body.setAllowGravity(false);
    this.body.setSize(152, 14).setOffset(8, 6);
    this.setDepth(18);
    this.targetX = x;
    if (this.preFX) this.preFX.addGlow(0xb44dff, 2, 0, false, 0.1, 10);
  }

  get halfWidth() {
    return 76;
  }

  setTarget(x) {
    this.targetX = x;
  }

  nudge(direction, deltaMs) {
    this.targetX = this.x + direction * KEYBOARD_SPEED * (deltaMs / 1000);
  }

  update(deltaMs) {
    const w = this.scene.scale.width;
    const clamped = Phaser.Math.Clamp(this.targetX, this.halfWidth, w - this.halfWidth);
    // Suivi rapide mais lissé pour une sensation fluide.
    const t = 1 - Math.pow(0.0001, deltaMs / 1000);
    this.x = Phaser.Math.Linear(this.x, clamped, Math.min(1, t * 2.2));
  }

  /** Petit rebond visuel lors d'un impact. */
  bump() {
    this.scene.tweens.add({ targets: this, scaleY: 0.7, scaleX: 1.06, duration: 60, yoyo: true, ease: 'Quad.easeOut' });
  }
}
