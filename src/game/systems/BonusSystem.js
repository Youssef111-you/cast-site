/**
 * BonusSystem : apparition des capsules, effets temporaires (LASER, SLOW MOTION),
 * MULTIBALL, EXPLOSION et EXTRA LIFE.
 */
import Phaser from 'phaser';
import { BONUS_TYPES, MAX_BALLS, MAX_LIVES } from '../constants.js';
import { sound } from '../audio/SoundSystem.js';

const MAX_CAPSULES = 4;
const CAPSULE_SPEED = 170;
const LASER_INTERVAL = 260;
const SLOW_FACTOR = 0.55;

function pickWeighted() {
  const entries = Object.entries(BONUS_TYPES);
  const total = entries.reduce((s, [, d]) => s + d.weight, 0);
  let r = Math.random() * total;
  for (const [key, def] of entries) {
    r -= def.weight;
    if (r <= 0) return key;
  }
  return entries[0][0];
}

export default class BonusSystem {
  constructor(scene, bonusMult = 1) {
    this.scene = scene;
    this.bonusMult = bonusMult;
    this.capsules = scene.physics.add.group({ allowGravity: false });
    this.lasers = scene.physics.add.group({ allowGravity: false });
    this.timers = { laser: 0, slow: 0 };
    this.laserCooldown = 0;
    this.collected = 0;
  }

  get slowFactor() {
    return this.timers.slow > 0 ? SLOW_FACTOR : 1;
  }

  /** Liste des bonus temporaires actifs pour l'interface. */
  activeList() {
    const list = [];
    if (this.timers.laser > 0) list.push({ key: 'laser', label: 'LASER', remaining: this.timers.laser });
    if (this.timers.slow > 0) list.push({ key: 'slow', label: 'SLOW', remaining: this.timers.slow });
    const bombs = this.scene.balls.getChildren().filter((b) => b.bombHits > 0).length;
    if (bombs) list.push({ key: 'explosion', label: 'BOOM', remaining: null });
    return list;
  }

  /** Une brique détruite peut lâcher un bonus selon la probabilité de sa catégorie. */
  maybeDrop(brick) {
    if (this.capsules.countActive() >= MAX_CAPSULES) return;
    if (Math.random() < brick.def.bonusChance * this.bonusMult) this.spawn(brick.x, brick.y, pickWeighted());
  }

  spawn(x, y, type) {
    const c = this.capsules.create(x, y, 'bonus-' + type);
    c.bonusType = type;
    c.setDepth(25);
    c.body.setSize(84, 20);
    c.setVelocityY(CAPSULE_SPEED);
    this.scene.tweens.add({ targets: c, scale: { from: 0.4, to: 1 }, duration: 200, ease: 'Back.easeOut' });
  }

  collect(capsule) {
    const type = capsule.bonusType;
    const { x, y } = capsule;
    capsule.disableBody(true, true);
    this.scene.time.delayedCall(0, () => capsule.destroy());
    this.collected++;
    sound.play('bonus');
    const def = BONUS_TYPES[type];
    this.scene.effects.ring(x, y, def.color, 70, 350, 3);
    this.scene.effects.floatText(x, y - 20, def.label, '#' + def.color.toString(16).padStart(6, '0'), 16);
    this.apply(type);
    this.scene.onBonus(type);
  }

  apply(type) {
    const scene = this.scene;
    switch (type) {
      case 'multiball': {
        const balls = scene.balls.getChildren().slice();
        for (const ball of balls) {
          if (ball.attached) scene.launchBall(ball);
          for (const delta of [-28, 28]) {
            if (scene.balls.countActive() >= MAX_BALLS) break;
            const v = ball.body.velocity;
            const angle = Phaser.Math.RadToDeg(Math.atan2(v.y, v.x)) + delta;
            const clone = scene.spawnBall(ball.x, ball.y);
            clone.launch(angle, scene.currentSpeed());
            clone.setBomb(ball.bombHits);
          }
        }
        break;
      }
      case 'laser':
        this.timers.laser = BONUS_TYPES.laser.duration;
        break;
      case 'slow':
        this.timers.slow = BONUS_TYPES.slow.duration;
        break;
      case 'explosion':
        for (const ball of scene.balls.getChildren()) ball.setBomb(3);
        break;
      case 'life':
        scene.lives = Math.min(MAX_LIVES, scene.lives + 1);
        break;
      default:
        break;
    }
  }

  fireLasers() {
    const p = this.scene.paddle;
    for (const dx of [-56, 56]) {
      const l = this.lasers.create(p.x + dx, p.y - 14, 'laser');
      l.setDepth(17).setBlendMode(Phaser.BlendModes.ADD);
      l.setVelocityY(-950);
    }
    sound.play('laser');
  }

  update(delta, canFire) {
    for (const k of Object.keys(this.timers)) this.timers[k] = Math.max(0, this.timers[k] - delta);

    if (this.timers.laser > 0 && canFire) {
      this.laserCooldown -= delta;
      if (this.laserCooldown <= 0) {
        this.fireLasers();
        this.laserCooldown = LASER_INTERVAL;
      }
    }
    const h = this.scene.scale.height;
    for (const c of this.capsules.getChildren().slice()) if (c.y > h + 30) c.destroy();
    for (const l of this.lasers.getChildren().slice()) if (l.y < -30) l.destroy();
  }

  clear() {
    this.capsules.clear(true, true);
    this.lasers.clear(true, true);
    this.timers.laser = 0;
    this.timers.slow = 0;
  }
}
