/** Balle physique (Arcade) avec traînée lumineuse et mode « bombe ». */
import Phaser from 'phaser';

const RADIUS = 9;
const TRAIL_COLOR = 0x00e5ff;
const BOMB_COLOR = 0xff9f1c;

export default class Ball extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y, group, lowFx = false) {
    super(scene, x, y, 'ball');
    this.isBall = true;
    this.attached = false;
    this.attachOffset = 0;
    this.bombHits = 0;
    this.radius = RADIUS;

    scene.add.existing(this);
    group.add(this); // crée le corps physique avec les valeurs par défaut du groupe
    this.setBlendMode(Phaser.BlendModes.ADD);
    this.setDepth(20);
    this.body.setCircle(RADIUS, 16 - RADIUS, 16 - RADIUS);
    this.body.setCollideWorldBounds(true);
    this.body.setBounce(1, 1);
    this.body.onWorldBounds = true;

    this.trail = scene.add.particles(0, 0, 'spark', {
      lifespan: lowFx ? 160 : 280,
      frequency: lowFx ? 40 : 14,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 0.55, end: 0 },
      speed: 0,
      blendMode: 'ADD',
      tint: TRAIL_COLOR,
    });
    this.trail.setDepth(19);
    this.trail.startFollow(this);
  }

  /** Active ou désactive le mode explosif (bonus EXPLOSION). */
  setBomb(hits) {
    this.bombHits = hits;
    const color = hits > 0 ? BOMB_COLOR : TRAIL_COLOR;
    this.trail.setParticleTint(color);
    if (hits > 0) this.setTint(0xffc070);
    else this.clearTint();
  }

  launch(angleDeg, speed) {
    this.attached = false;
    const a = Phaser.Math.DegToRad(angleDeg);
    this.body.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
  }

  /**
   * Maintient la vitesse constante et évite les trajectoires quasi horizontales
   * (qui rendraient la partie interminable).
   */
  normalizeSpeed(speed) {
    const v = this.body.velocity;
    if (v.lengthSq() < 1) {
      v.set(0, -speed);
      return;
    }
    const minVy = speed * 0.28;
    if (Math.abs(v.y) < minVy) v.y = (v.y >= 0 ? 1 : -1) * minVy;
    v.normalize().scale(speed);
  }

  destroy(fromScene) {
    this.trail?.destroy();
    this.trail = null;
    super.destroy(fromScene);
  }
}
