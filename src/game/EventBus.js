/**
 * Bus d'événements partagé entre le moteur Phaser et l'interface DOM.
 * Le jeu n'accède jamais au DOM : il publie des événements que l'interface écoute.
 */
import Phaser from 'phaser';

export const bus = new Phaser.Events.EventEmitter();

export const EVT = {
  BOOT_READY: 'boot-ready',
  HUD: 'hud', // { score, lives, level, levelCount, levelTitle, combo, bonuses }
  STATS: 'stats', // instantané du StatsSystem
  LOG: 'log', // { category, tag, text, detail, points }
  LEVEL: 'level', // { index, count, title, subtitle }
  GAME_END: 'game-end', // résumé de partie
};
