/**
 * MenuScene : « mode attraction » en arrière-plan de l'accueil.
 * Une IA joue toute seule contre un faux wireframe de site : les briques explosent en boucle.
 */
import Phaser from 'phaser';
import Ball from '../objects/Ball.js';
import Paddle from '../objects/Paddle.js';
import Brick from '../objects/Brick.js';
import EffectsSystem from '../systems/EffectsSystem.js';
import { buildLevels, layoutArea } from '../systems/LevelBuilder.js';
import { CATEGORIES } from '../../config/categories.js';

const SAMPLE = [
  ['nav', 'nav'], ['image', 'img'], ['link', 'a'], ['link', 'a'], ['link', 'a'], ['button', 'button'],
  ['heading', 'h1'], ['paragraph', 'p'], ['image', 'img'], ['button', 'button'],
  ['card', 'article'], ['card', 'article'], ['card', 'article'], ['section', 'section'],
  ['paragraph', 'p'], ['link', 'a'], ['form', 'input'], ['button', 'button'], ['media', 'video'],
  ['heading', 'h2'], ['paragraph', 'p'], ['image', 'svg'], ['link', 'a'], ['section', 'footer'],
];

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    const { width: W, height: H } = this.scale;
    this.W = W;
    this.H = H;
    this.grid = this.add.tileSprite(0, 0, W, H, 'grid').setOrigin(0).setDepth(0);
    this.effects = new EffectsSystem(this, 'high');
    this.bricks = this.physics.add.staticGroup();
    this.balls = this.physics.add.group();
    this.physics.world.setBounds(0, 0, W, H);
    this.physics.world.setBoundsCollision(true, true, true, false);
    this.paddle = new Paddle(this, W / 2, H - 50);

    this.physics.add.collider(this.balls, this.bricks, (a, b) => {
      const brick = a.isBrick ? a : b;
      if (!brick.alive) return;
      this.effects.destroyBrick(brick);
      brick.kill();
      if (this.bricks.getChildren().every((br) => !br.alive)) this.time.delayedCall(900, () => this.buildWall());
    });
    this.physics.add.overlap(this.balls, this.paddle, (a, b) => {
      const ball = a.isBall ? a : b;
      if (ball.body.velocity.y < 0) return;
      ball.launch(-90 + Phaser.Math.Between(-50, 50), 520);
    });

    this.buildWall();
    this.serveBall();
  }

  buildWall() {
    this.bricks.clear(true, true);
    const bricks = [];
    for (let i = 0; i < 4; i++) {
      for (const [category, tag] of SAMPLE) {
        bricks.push({ category, tag, text: '', hp: 1, units: CATEGORIES[category].units, fragment: null });
      }
    }
    const [level] = buildLevels([{ title: 'demo', bricks }], layoutArea(this.W, this.H));
    level.placed.forEach((p, i) => {
      const brick = new Brick(this, p, true);
      this.bricks.add(brick);
      brick.setAlpha(0);
      this.tweens.add({ targets: [brick, brick.label].filter(Boolean), alpha: 1, delay: i * 8, duration: 200 });
    });
  }

  serveBall() {
    const ball = new Ball(this, this.W / 2, this.H - 90, this.balls);
    ball.launch(-90 + Phaser.Math.Between(-35, 35), 520);
  }

  update(time, delta) {
    this.grid.tilePositionY -= delta * 0.02;
    const ball = this.balls.getFirstAlive();
    if (ball) {
      this.paddle.setTarget(ball.x + Math.sin(time / 400) * 30);
      ball.normalizeSpeed(520);
      if (ball.y > this.H + 30) {
        ball.destroy();
        this.serveBall();
      }
    } else {
      this.serveBall();
    }
    this.paddle.update(delta);
  }
}
