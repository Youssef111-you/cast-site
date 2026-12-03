/**
 * GameScene : la partie de casse-briques construite à partir des éléments HTML analysés.
 * Elle ne touche jamais au DOM : elle communique avec l'interface via le bus d'événements.
 */
import Phaser from 'phaser';
import Ball from '../objects/Ball.js';
import Paddle from '../objects/Paddle.js';
import Brick from '../objects/Brick.js';
import CollisionSystem from '../systems/CollisionSystem.js';
import ScoreSystem from '../systems/ScoreSystem.js';
import BonusSystem from '../systems/BonusSystem.js';
import EffectsSystem from '../systems/EffectsSystem.js';
import StatsSystem from '../systems/StatsSystem.js';
import { buildLevels, layoutArea } from '../systems/LevelBuilder.js';
import { bus, EVT } from '../EventBus.js';
import { sound } from '../audio/SoundSystem.js';
import { DIFFICULTY, FONT_DISPLAY, FONT_MONO } from '../constants.js';

const CHAIN_RADIUS = 70;
const LEVEL_CLEAR_BONUS = 500;

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.session = data.session;
    this.settings = data.settings;
  }

  create() {
    const { width: W, height: H } = this.scale;
    this.W = W;
    this.H = H;
    this.diff = DIFFICULTY[this.settings.difficulty] || DIFFICULTY.normal;

    this.drawBackground();
    this.physics.world.setBounds(0, 0, W, H);
    this.physics.world.setBoundsCollision(true, true, true, false);

    this.effects = new EffectsSystem(this, this.settings.particles);
    this.score = new ScoreSystem();
    this.stats = new StatsSystem(this.session);
    this.bricks = this.physics.add.staticGroup();
    this.balls = this.physics.add.group();
    this.paddle = new Paddle(this, W / 2, H - (H > W ? 110 : 46));
    this.bonus = new BonusSystem(this, this.diff.bonusMult);
    this.collisions = new CollisionSystem(this);

    this.lives = this.diff.lives;
    this.levels = buildLevels(this.session.groups, layoutArea(W, H));
    this.levelIndex = 0;
    this.speed = this.diff.speed;
    this.state = 'ready';
    this.startedAt = this.time.now;
    this.livesLost = 0;

    this.setupInput();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());

    bus.emit(EVT.STATS, this.stats.snapshot());
    this.startLevel(0);
  }

  // ------------------------------------------------------------------ décor
  drawBackground() {
    this.add.tileSprite(0, 0, this.W, this.H, 'grid').setOrigin(0).setAlpha(0.8).setDepth(0);
    const g = this.add.graphics().setDepth(1);
    // Ligne de « danger » sous la raquette.
    g.lineStyle(2, 0xff2bd6, 0.25);
    g.lineBetween(0, this.H - 4, this.W, this.H - 4);
  }

  // ---------------------------------------------------------------- entrées
  setupInput() {
    const kb = this.input.keyboard;
    // enableCapture = false : on ne bloque pas les touches pour le reste de la page.
    this.keys = kb.addKeys('LEFT,RIGHT,A,D,Q,SPACE', false);

    this.input.on('pointermove', (p) => {
      if (p.wasTouch && !p.isDown) return;
      this.paddle.setTarget(p.x);
    });
    this.input.on('pointerdown', (p) => {
      this.paddle.setTarget(p.x);
      this.launchAttached();
    });
    this.keys.SPACE.on('down', () => this.launchAttached());
    // La pause (P / Échap) est gérée par l'interface DOM.
  }

  // ---------------------------------------------------------------- niveaux
  startLevel(index) {
    this.levelIndex = index;
    const level = this.levels[index];
    this.bricks.clear(true, true);
    this.balls.clear(true, true);
    this.bonus.clear();

    level.placed.forEach((placed, i) => {
      const brick = new Brick(this, placed, this.settings.labels);
      this.bricks.add(brick);
      // Apparition en cascade, dans l'ordre du document.
      brick.setAlpha(0);
      if (brick.label) brick.label.setAlpha(0);
      this.tweens.add({
        targets: [brick, brick.label].filter(Boolean),
        alpha: { from: 0, to: 1 },
        y: { from: brick.y - 18, to: brick.y },
        delay: Math.min(1200, i * 12),
        duration: 260,
        ease: 'Cubic.easeOut',
      });
    });
    this.remaining = level.placed.length;

    this.speed = Math.min(this.diff.maxSpeed, this.diff.speed + index * this.diff.speedPerLevel);
    this.spawnAttachedBall();
    this.state = 'ready';
    this.showBanner(level, index);
    bus.emit(EVT.LEVEL, { index, count: this.levels.length, title: level.title, subtitle: level.subtitle });
    this.emitHud();
  }

  showBanner(level, index) {
    const cx = this.W / 2;
    const cy = this.H * 0.68;
    const title = this.add
      .text(cx, cy, `NIVEAU ${index + 1}/${this.levels.length}`, {
        fontFamily: FONT_DISPLAY,
        fontSize: '40px',
        fontStyle: '900',
        color: '#ffffff',
        stroke: '#b44dff',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setShadow(0, 0, '#ff2bd6', 18, true, true);
    const sub = this.add
      .text(cx, cy + 40, `${level.title}${level.subtitle ? ' · ' + level.subtitle : ''}`, {
        fontFamily: FONT_MONO,
        fontSize: '16px',
        color: '#00e5ff',
        align: 'center',
        wordWrap: { width: this.W - 60 },
      })
      .setOrigin(0.5)
      .setDepth(50);
    const hint = this.add
      .text(cx, cy + 74, 'Clic, tap ou ESPACE pour lancer', { fontFamily: FONT_MONO, fontSize: '13px', color: '#9aa3b5' })
      .setOrigin(0.5)
      .setDepth(50);
    const items = [title, sub, hint];
    items.forEach((t) => t.setAlpha(0));
    this.tweens.add({ targets: items, alpha: 1, duration: 300 });
    this.tweens.add({ targets: items, alpha: 0, delay: 2200, duration: 500, onComplete: () => items.forEach((t) => t.destroy()) });
  }

  levelComplete() {
    this.state = 'transition';
    sound.play('level');
    this.effects.levelClear();
    const gained = this.score.addFlat(LEVEL_CLEAR_BONUS * (this.levelIndex + 1));
    this.effects.floatText(this.W / 2, this.H / 2, `NIVEAU NETTOYÉ +${gained}`, '#00e5ff', 26);
    // Souvent appelé depuis un callback de collision : on nettoie à la frame suivante.
    this.time.delayedCall(0, () => {
      this.balls.clear(true, true);
      this.bonus.clear();
      this.emitHud();
    });

    this.time.delayedCall(1600, () => {
      if (this.levelIndex + 1 < this.levels.length) this.startLevel(this.levelIndex + 1);
      else this.endGame(true);
    });
  }

  // ------------------------------------------------------------------ balles
  spawnBall(x, y) {
    return new Ball(this, x, y, this.balls, this.settings.particles === 'low');
  }

  spawnAttachedBall() {
    const ball = this.spawnBall(this.paddle.x, this.paddle.y - 24);
    ball.attached = true;
    ball.attachOffset = Phaser.Math.Between(-20, 20);
    ball.body.setVelocity(0, 0);
    return ball;
  }

  currentSpeed() {
    return this.speed * this.bonus.slowFactor;
  }

  launchBall(ball) {
    const angle = -90 + Phaser.Math.Clamp(ball.attachOffset / 20, -1, 1) * 30 + Phaser.Math.Between(-6, 6);
    ball.launch(angle, this.currentSpeed());
  }

  launchAttached() {
    if (this.state === 'over' || this.state === 'transition') return;
    sound.unlock();
    let launched = false;
    for (const ball of this.balls.getChildren()) {
      if (ball.attached) {
        this.launchBall(ball);
        launched = true;
      }
    }
    if (launched) {
      this.state = 'playing';
      sound.play('launch');
    }
  }

  // ------------------------------------------------------------- briques
  /** Inflige des dégâts à une brique (appelé par les collisions, lasers, explosions). */
  hitBrick(brick, amount = 1) {
    if (!brick.alive) return;
    const destroyed = brick.damage(amount);
    if (!destroyed) {
      sound.play('hit', brick.category);
      return;
    }
    this.onBrickDestroyed(brick);
  }

  onBrickDestroyed(brick) {
    this.remaining--;
    const elementDestroyed = this.stats.registerDestroyed(brick.info);
    const gained = this.score.addBrick(brick.info.points, this.levelIndex);
    this.effects.destroyBrick(brick);
    this.effects.floatText(brick.x, brick.y - 6, `+${gained}`, '#' + brick.def.color.toString(16).padStart(6, '0'));
    sound.play('break', { category: brick.category, combo: this.score.combo });
    this.bonus.maybeDrop(brick);

    bus.emit(EVT.LOG, {
      category: brick.category,
      tag: brick.info.tag,
      text: brick.info.text,
      detail: brick.info.detail,
      points: gained,
      elementDestroyed,
      fragment: brick.info.fragment,
    });
    bus.emit(EVT.STATS, this.stats.snapshot());
    this.emitHud();

    // Les sections endommagent leurs voisines (réaction en chaîne).
    if (brick.def.effect === 'chain') {
      const { x, y } = brick;
      this.time.delayedCall(120, () => this.damageArea(x, y, CHAIN_RADIUS, 1));
    }

    if (this.remaining <= 0 && this.state !== 'transition' && this.state !== 'over') this.levelComplete();
  }

  damageArea(x, y, radius, amount) {
    if (this.state === 'transition' || this.state === 'over') return;
    for (const brick of this.bricks.getChildren().slice()) {
      if (!brick.alive) continue;
      const dx = Math.max(Math.abs(brick.x - x) - brick.width / 2, 0);
      const dy = Math.max(Math.abs(brick.y - y) - brick.height / 2, 0);
      if (dx * dx + dy * dy <= radius * radius) this.hitBrick(brick, amount);
    }
  }

  explodeAt(x, y, radius) {
    sound.play('explosion');
    this.effects.explosion(x, y);
    this.damageArea(x, y, radius, 2);
  }

  // ---------------------------------------------------------------- événements
  onPaddleHit(ball) {
    this.score.resetCombo();
    sound.play('paddle');
    this.effects.paddleHit(ball.x, ball.y + 8);
    this.emitHud();
  }

  onBonus() {
    this.emitHud();
  }

  loseLife() {
    this.lives--;
    this.livesLost++;
    this.score.resetCombo();
    this.bonus.clear();
    sound.play('life-lost');
    this.effects.lifeLost();
    this.emitHud();
    if (this.lives <= 0) {
      this.endGame(false);
      return;
    }
    this.state = 'ready';
    this.spawnAttachedBall();
  }

  endGame(victory) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.time.delayedCall(0, () => {
      this.balls.clear(true, true);
      this.bonus.clear();
    });
    sound.play(victory ? 'victory' : 'gameover');
    const snap = this.stats.snapshot();
    this.time.delayedCall(victory ? 900 : 1300, () => {
      bus.emit(EVT.GAME_END, {
        victory,
        score: this.score.score,
        bestCombo: this.score.bestCombo,
        levelReached: this.levelIndex + 1,
        levelCount: this.levels.length,
        livesLost: this.livesLost,
        bonusesCollected: this.bonus.collected,
        durationMs: this.time.now - this.startedAt,
        stats: snap,
      });
    });
  }

  emitHud() {
    bus.emit(EVT.HUD, {
      score: this.score.score,
      lives: this.lives,
      combo: this.score.combo,
      multiplier: this.score.multiplier,
      level: this.levelIndex + 1,
      levelCount: this.levels.length,
      levelTitle: this.levels[this.levelIndex]?.title || '',
      bonuses: this.bonus.activeList(),
    });
  }

  // ------------------------------------------------------------------ boucle
  update(time, delta) {
    if (this.state === 'over') return;

    const k = this.keys;
    const left = k.LEFT.isDown || k.A.isDown || k.Q.isDown;
    const right = k.RIGHT.isDown || k.D.isDown;
    if (left !== right) this.paddle.nudge(left ? -1 : 1, delta);
    this.paddle.update(delta);

    const speed = this.currentSpeed();
    for (const ball of this.balls.getChildren().slice()) {
      if (ball.attached) {
        ball.x = this.paddle.x + ball.attachOffset;
        ball.y = this.paddle.y - 24;
        ball.body.reset(ball.x, ball.y);
        continue;
      }
      ball.normalizeSpeed(speed);
      if (ball.y > this.H + 40) ball.destroy();
    }

    if (this.state === 'playing') {
      if (this.balls.countActive() === 0) this.loseLife();
      // Légère accélération continue pour maintenir la tension.
      this.speed = Math.min(this.diff.maxSpeed, this.speed + delta * 0.0025);
    }

    const hadBonuses = this.bonus.activeList().length;
    this.bonus.update(delta, this.state === 'playing');
    // Rafraîchit le HUD des bonus temporaires ~4 fois par seconde.
    this.hudTimer = (this.hudTimer || 0) + delta;
    if (this.hudTimer > 250 && (hadBonuses || this.bonus.activeList().length)) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  cleanup() {
    this.input.keyboard?.removeAllKeys(true);
  }
}
