/** Création de l'instance Phaser et utilitaires de navigation entre scènes. */
import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';
import MenuScene from './scenes/MenuScene.js';
import GameScene from './scenes/GameScene.js';
import EndScene from './scenes/EndScene.js';

export function createGame(parent) {
  // Résolution logique choisie selon l'orientation : paysage (PC) ou portrait (mobile).
  const portrait = window.innerHeight > window.innerWidth * 1.05;
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: portrait ? 720 : 1280,
    height: portrait ? 1280 : 720,
    transparent: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    audio: { noAudio: true }, // tout le son passe par notre SoundSystem (Web Audio)
    render: { antialias: true, powerPreference: 'high-performance' },
    banner: false,
    scene: [BootScene, MenuScene, GameScene, EndScene],
  });
}

/** Arrête toutes les scènes actives puis démarre `key`. */
export function switchScene(game, key, data) {
  for (const scene of game.scene.getScenes(false)) {
    const k = scene.sys.settings.key;
    if (k !== 'BootScene' && k !== key && (scene.sys.isActive() || scene.sys.isPaused())) {
      game.scene.stop(k);
    }
  }
  // start() redémarre proprement la scène si elle tourne déjà.
  game.scene.start(key, data);
}
