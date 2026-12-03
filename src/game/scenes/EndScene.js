/**
 * EndScene : arrière-plan animé de l'écran de fin.
 * Victoire : feu d'artifice néon. Défaite : pluie de codes d'erreur.
 */
import Phaser from 'phaser';
import EffectsSystem from '../systems/EffectsSystem.js';
import { FONT_MONO } from '../constants.js';
import { withMetrics } from '../textMetrics.js';

const COLORS = [0x00e5ff, 0xff2bd6, 0xb44dff, 0x39ff88, 0xffe14d];
const ERRORS = ['404', '500', 'ERR', 'null', 'NaN', '503', 'undefined', '0xDEAD', '</>', '418'];

export default class EndScene extends Phaser.Scene {
  constructor() {
    super('EndScene');
  }

  init(data) {
    this.victory = !!data.victory;
  }

  create() {
    const { width: W, height: H } = this.scale;
    this.add.tileSprite(0, 0, W, H, 'grid').setOrigin(0).setAlpha(0.6);
    this.effects = new EffectsSystem(this, 'high');

    if (this.victory) {
      this.time.addEvent({
        delay: 380,
        loop: true,
        callback: () => {
          const x = Phaser.Math.Between(W * 0.1, W * 0.9);
          const y = Phaser.Math.Between(H * 0.1, H * 0.6);
          const c = Phaser.Utils.Array.GetRandom(COLORS);
          this.effects.burst(this.effects.sparks, x, y, c, 40);
          this.effects.ring(x, y, c, 80, 500, 2);
        },
      });
    } else {
      this.time.addEvent({
        delay: 120,
        loop: true,
        callback: () => {
          const t = this.add
            .text(
              Phaser.Math.Between(0, W),
              -20,
              Phaser.Utils.Array.GetRandom(ERRORS),
              withMetrics(this, {
                fontFamily: FONT_MONO,
                fontSize: `${Phaser.Utils.Array.GetRandom([12, 16, 20])}px`,
                color: Phaser.Math.Between(0, 3) ? '#ff3b5c' : '#ff2bd6',
              }),
            )
            .setAlpha(Phaser.Math.FloatBetween(0.3, 0.8));
          this.tweens.add({
            targets: t,
            y: H + 30,
            duration: Phaser.Math.Between(2500, 5000),
            onComplete: () => t.destroy(),
          });
        },
      });
    }
  }
}
