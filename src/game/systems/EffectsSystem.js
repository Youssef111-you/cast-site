/**
 * EffectsSystem : particules et animations de destruction.
 * Chaque catégorie de brique a son propre comportement visuel.
 */
import Phaser from 'phaser';
import { FONT_MONO, FONT_DISPLAY } from '../constants.js';
import { withMetrics } from '../textMetrics.js';

const MAX_FLOATING_TEXTS = 30;

export default class EffectsSystem {
  constructor(scene, quality = 'high') {
    this.scene = scene;
    this.low = quality === 'low';
    this.floating = 0;

    this.sparks = scene.add
      .particles(0, 0, 'spark', {
        lifespan: { min: 300, max: 750 },
        speed: { min: 80, max: 360 },
        scale: { start: 0.75, end: 0 },
        alpha: { start: 1, end: 0 },
        blendMode: 'ADD',
        emitting: false,
      })
      .setDepth(30);

    this.pixels = scene.add
      .particles(0, 0, 'pixel', {
        lifespan: { min: 600, max: 1100 },
        speed: { min: 60, max: 260 },
        angle: { min: 200, max: 340 },
        gravityY: 750,
        scale: { start: 1, end: 0.3 },
        rotate: { min: 0, max: 360 },
        alpha: { start: 1, end: 0 },
        emitting: false,
      })
      .setDepth(30);
  }

  n(count) {
    return this.low ? Math.max(1, Math.ceil(count / 3)) : count;
  }

  burst(emitter, x, y, color, count) {
    emitter.setParticleTint(color);
    emitter.explode(this.n(count), x, y);
  }

  ring(x, y, color, radius = 60, duration = 380, width = 3) {
    const c = this.scene.add.circle(x, y, 8).setStrokeStyle(width, color, 1).setDepth(29);
    c.setFillStyle(color, 0);
    this.scene.tweens.add({
      targets: c,
      scale: radius / 8,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => c.destroy(),
    });
  }

  ghost(brick, color = brick.def.color, alpha = 0.6) {
    return this.scene.add
      .rectangle(brick.x, brick.y, brick.width, brick.height, color, alpha)
      .setStrokeStyle(1.5, color, 1)
      .setDepth(28);
  }

  floatText(x, y, text, color = '#ffffff', size = 14) {
    if (this.floating >= MAX_FLOATING_TEXTS) return;
    this.floating++;
    const t = this.scene.add
      .text(x, y, text, withMetrics(this.scene, { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, fontStyle: '700', color, stroke: '#05040f', strokeThickness: 3 }))
      .setOrigin(0.5)
      .setDepth(40);
    this.scene.tweens.add({
      targets: t,
      y: y - 42,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        t.destroy();
        this.floating--;
      },
    });
  }

  /** Animation de destruction selon le comportement de la catégorie. */
  destroyBrick(brick) {
    const { x, y } = brick;
    const color = brick.def.color;
    const scene = this.scene;

    switch (brick.def.effect) {
      case 'spark':
        this.burst(this.sparks, x, y, color, 14);
        break;

      case 'burst':
        this.burst(this.sparks, x, y, color, 26);
        this.ring(x, y, color, 40, 260, 2);
        break;

      case 'shatter': {
        // Les « pixels » de l'image tombent sous l'effet de la gravité.
        const slices = this.low ? 2 : 5;
        for (let i = 0; i < slices; i++) {
          const px = brick.x - brick.width / 2 + (brick.width * (i + 0.5)) / slices;
          this.burst(this.pixels, px, y, color, 7);
        }
        break;
      }

      case 'letters': {
        // Les lettres du vrai texte du paragraphe tombent en cascade.
        const chars = brick.info.text.replace(/\s+/g, '').slice(0, this.low ? 3 : 8).split('');
        chars.forEach((ch, i) => {
          if (this.floating >= MAX_FLOATING_TEXTS) return;
          this.floating++;
          const t = scene.add
            .text(
              x - brick.width / 2 + ((i + 0.5) * brick.width) / chars.length,
              y,
              ch,
              withMetrics(scene, { fontFamily: FONT_MONO, fontSize: '15px', color: '#39ff88' }),
            )
            .setOrigin(0.5)
            .setDepth(30);
          scene.tweens.add({
            targets: t,
            x: t.x + Phaser.Math.Between(-50, 50),
            y: y + Phaser.Math.Between(80, 180),
            angle: Phaser.Math.Between(-200, 200),
            alpha: 0,
            duration: Phaser.Math.Between(650, 1050),
            ease: 'Quad.easeIn',
            onComplete: () => {
              t.destroy();
              this.floating--;
            },
          });
        });
        this.burst(this.sparks, x, y, color, 6);
        break;
      }

      case 'shockwave':
        this.ring(x, y, color, 110, 450, 4);
        this.ring(x, y, 0xffffff, 60, 300, 2);
        this.burst(this.sparks, x, y, color, 20);
        scene.cameras.main.shake(120, 0.004);
        break;

      case 'glitch': {
        // Décalage RVB façon bug d'affichage.
        const a = this.ghost(brick, 0xff2bd6, 0.5);
        const b = this.ghost(brick, 0x00e5ff, 0.5);
        a.setBlendMode(Phaser.BlendModes.ADD);
        b.setBlendMode(Phaser.BlendModes.ADD);
        scene.tweens.add({
          targets: a,
          x: a.x - 10,
          alpha: { from: 0.8, to: 0 },
          scaleY: 0.2,
          duration: 280,
          ease: 'Stepped',
          easeParams: [4],
          onComplete: () => a.destroy(),
        });
        scene.tweens.add({
          targets: b,
          x: b.x + 10,
          alpha: { from: 0.8, to: 0 },
          scaleY: 1.6,
          duration: 280,
          ease: 'Stepped',
          easeParams: [4],
          onComplete: () => b.destroy(),
        });
        this.burst(this.sparks, x, y, color, 10);
        break;
      }

      case 'fold': {
        const g = this.ghost(brick, color, 0.55);
        scene.tweens.add({
          targets: g,
          scaleY: 0,
          scaleX: 0.6,
          angle: Phaser.Math.Between(-12, 12),
          duration: 300,
          ease: 'Back.easeIn',
          onComplete: () => g.destroy(),
        });
        this.burst(this.sparks, x, y, color, 10);
        break;
      }

      case 'chain':
        this.ring(x, y, color, 90, 420, 3);
        this.burst(this.sparks, x, y, color, 22);
        scene.cameras.main.shake(100, 0.003);
        break;

      default:
        this.burst(this.sparks, x, y, color, 12);
    }
  }

  explosion(x, y) {
    this.ring(x, y, 0xff9f1c, 120, 420, 5);
    this.ring(x, y, 0xffffff, 70, 260, 2);
    this.burst(this.sparks, x, y, 0xff9f1c, 40);
    this.burst(this.sparks, x, y, 0xffe14d, 20);
    this.scene.cameras.main.shake(180, 0.008);
  }

  paddleHit(x, y) {
    this.burst(this.sparks, x, y, 0xb44dff, 6);
  }

  lifeLost() {
    this.scene.cameras.main.shake(350, 0.012);
    this.scene.cameras.main.flash(250, 255, 40, 90);
  }

  levelClear() {
    this.scene.cameras.main.flash(300, 0, 229, 255);
  }
}
