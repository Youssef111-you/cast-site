/**
 * BootScene : génère toutes les textures du jeu par programmation (Canvas 2D),
 * aucun fichier image n'est nécessaire.
 */
import Phaser from 'phaser';
import { BONUS_TYPES, FONT_DISPLAY } from '../constants.js';
import { bus, EVT } from '../EventBus.js';

function canvasTexture(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  draw(tex.getContext(), w, h);
  tex.refresh();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    // Balle : cœur blanc + halo cyan.
    canvasTexture(this, 'ball', 32, 32, (ctx) => {
      const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(160,250,255,1)');
      g.addColorStop(0.5, 'rgba(0,229,255,0.55)');
      g.addColorStop(1, 'rgba(0,229,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 32, 32);
    });

    // Particule lumineuse douce.
    canvasTexture(this, 'spark', 16, 16, (ctx) => {
      const g = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 16, 16);
    });

    // Pixel carré (fragments d'images).
    canvasTexture(this, 'pixel', 6, 6, (ctx) => {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 6, 6);
    });

    // Raquette : barre néon dégradée magenta -> cyan.
    canvasTexture(this, 'paddle', 168, 26, (ctx, w, h) => {
      ctx.shadowColor = '#ff2bd6';
      ctx.shadowBlur = 8;
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#ff2bd6');
      g.addColorStop(0.5, '#b44dff');
      g.addColorStop(1, '#00e5ff');
      ctx.fillStyle = g;
      roundRect(ctx, 6, 6, w - 12, h - 12, 7);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      roundRect(ctx, 14, 8, w - 28, 3, 1.5);
      ctx.fill();
    });

    // Rayon laser.
    canvasTexture(this, 'laser', 6, 22, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,43,214,0.2)');
      ctx.fillStyle = g;
      ctx.fillRect(1, 0, w - 2, h);
    });

    // Capsules de bonus avec leur libellé.
    for (const [key, def] of Object.entries(BONUS_TYPES)) {
      canvasTexture(this, 'bonus-' + key, 96, 30, (ctx, w, h) => {
        const c = hex(def.color);
        ctx.shadowColor = c;
        ctx.shadowBlur = 10;
        ctx.fillStyle = 'rgba(8,6,24,0.92)';
        roundRect(ctx, 5, 5, w - 10, h - 10, 10);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = c;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = c;
        ctx.font = `700 11px ${FONT_DISPLAY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(def.short, w / 2, h / 2 + 1);
      });
    }

    // Tuile de grille de fond.
    canvasTexture(this, 'grid', 48, 48, (ctx) => {
      ctx.strokeStyle = 'rgba(120,80,255,0.13)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, 48, 48);
      ctx.fillStyle = 'rgba(0,229,255,0.25)';
      ctx.fillRect(0, 0, 2, 2);
    });

    bus.emit(EVT.BOOT_READY);
    this.scene.start('MenuScene');
  }
}
