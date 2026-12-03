/**
 * WEBSITE DESTROYER – point d'entrée.
 * Orchestration : interface DOM (écrans, HUD, tableau de bord) <-> moteur Phaser (via EventBus).
 */
// Polices embarquées dans le build (aucune dépendance réseau externe, fonctionne hors ligne).
import '@fontsource/orbitron/500.css';
import '@fontsource/orbitron/700.css';
import '@fontsource/orbitron/900.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import './styles/main.css';
import { createGame, switchScene } from './game/createGame.js';
import { bus, EVT } from './game/EventBus.js';
import { sound } from './game/audio/SoundSystem.js';
import { BONUS_TYPES } from './game/constants.js';
import { settings, saveSettings } from './services/SettingsService.js';
import { $, showScreen, toast } from './components/dom.js';
import { SelectScreen, renderHowTo } from './components/SelectScreen.js';
import { Hud } from './components/Hud.js';
import { Dashboard } from './components/Dashboard.js';
import { EndScreen } from './components/EndScreen.js';
import { initModals, openModal, anyModalOpen, applyAudioSettings } from './components/Modals.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadFonts() {
  if (!document.fonts?.load) return;
  await Promise.race([
    Promise.all([document.fonts.load('900 32px Orbitron'), document.fonts.load('400 12px "JetBrains Mono"')]).catch(() => {}),
    wait(1500),
  ]);
}

class App {
  constructor() {
    this.game = null;
    this.session = null;
    this.paused = false;
    this.mode = 'menu';
  }

  async start() {
    await loadFonts();
    this.game = createGame('game-root');
    // Le canvas suit la taille réelle de son conteneur (changement d'écran, rotation, dashboard...).
    if ('ResizeObserver' in window) {
      let frame = 0;
      new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => this.game.scale.refresh());
      }).observe(document.getElementById('game-root'));
    }

    this.hud = new Hud();
    this.dashboard = new Dashboard();
    this.endScreen = new EndScreen();
    this.select = new SelectScreen({
      onStart: (session) => this.startGame(session),
      getGameSize: () => ({ width: this.game.scale.gameSize.width, height: this.game.scale.gameSize.height }),
    });
    renderHowTo(BONUS_TYPES);
    initModals();
    applyAudioSettings();

    this.bindGlobalEvents();
    this.bindBus();
    sound.requestMusic(true);
  }

  // --------------------------------------------------------------- liaisons
  bindGlobalEvents() {
    // Le contexte audio ne peut démarrer qu'après un geste de l'utilisateur.
    const unlock = () => sound.unlock();
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'demo' || action === 'self') return; // gérés par SelectScreen
      sound.play('click');
      btn.blur(); // évite qu'ESPACE ne « reclique » le bouton pendant la partie
      this.handleAction(action);
    });

    document.addEventListener('pointerover', (e) => {
      const btn = e.target.closest('.btn, .chip');
      if (btn && !btn.contains(e.relatedTarget)) sound.play('hover');
    });

    $('#btn-pause').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.togglePause();
    });
    $('#btn-mute').addEventListener('click', (e) => {
      e.currentTarget.blur();
      saveSettings({ music: !settings.music });
      applyAudioSettings();
      toast(settings.music ? 'Musique activée' : 'Musique coupée', 1200);
    });

    // Pause / reprise au clavier : gérées uniquement ici (une seule source de vérité).
    document.addEventListener('keydown', (e) => {
      if (this.mode !== 'play' || anyModalOpen() || e.repeat) return;
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') this.togglePause();
    });

    // Pause automatique quand l'onglet est masqué.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'play' && !this.paused) this.togglePause(true);
    });
  }

  bindBus() {
    bus.on(EVT.HUD, (h) => {
      this.hud.update(h);
      this.dashboard.updateScore(h.score);
    });
    bus.on(EVT.STATS, (s) => this.dashboard.updateStats(s));
    bus.on(EVT.LOG, (entry) => this.dashboard.addLog(entry));
    bus.on(EVT.GAME_END, (summary) => this.showEnd(summary));
  }

  handleAction(action) {
    switch (action) {
      case 'play':
      case 'new-site':
        this.goToSelect();
        break;
      case 'howto':
        openModal('modal-howto');
        break;
      case 'settings':
        openModal('modal-settings');
        break;
      case 'home':
      case 'quit':
        this.goHome();
        break;
      case 'resume':
        this.togglePause(false);
        break;
      case 'replay':
        if (this.session) this.startGame(this.session);
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------- navigation
  setMode(mode) {
    this.mode = mode;
    document.body.classList.remove('mode-menu', 'mode-play', 'mode-end');
    document.body.classList.add('mode-' + mode);
    // Le conteneur du canvas change de taille : Phaser doit recalculer son échelle
    // (le ResizeObserver installé dans start() s'en charge aussi ; ceci couvre les navigateurs lents).
    setTimeout(() => this.game.scale.refresh(), 60);
  }

  setPaused(paused) {
    this.paused = paused;
    $('#pause-overlay').hidden = !paused;
  }

  goHome() {
    this.setPaused(false);
    this.setMode('menu');
    switchScene(this.game, 'MenuScene');
    showScreen('screen-home');
  }

  goToSelect() {
    this.setPaused(false);
    if (this.mode !== 'menu') {
      this.setMode('menu');
      switchScene(this.game, 'MenuScene');
    }
    showScreen('screen-select');
    this.select.focus();
  }

  startGame(session) {
    sound.unlock();
    this.session = session;
    this.setPaused(false);
    this.dashboard.reset(session.dataset);
    this.dashboard.toggle(false);
    this.hud.setSource(session.dataset);
    this.setMode('play');
    showScreen('screen-play');
    switchScene(this.game, 'GameScene', { session, settings: { ...settings } });
  }

  togglePause(force) {
    if (this.mode !== 'play') return;
    const next = force ?? !this.paused;
    if (next === this.paused) return;
    if (next) this.game.scene.pause('GameScene');
    else this.game.scene.resume('GameScene');
    this.setPaused(next);
  }

  showEnd(summary) {
    this.setPaused(false);
    this.setMode('end');
    switchScene(this.game, 'EndScene', { victory: summary.victory });
    this.endScreen.show(summary, this.session.dataset);
    showScreen('screen-end');
  }
}

const app = new App();
// En développement uniquement : accès à l'application depuis la console pour le débogage.
if (import.meta.env.DEV) window.__wd = app;

app.start().catch((err) => {
  console.error(err);
  toast("Erreur au démarrage du jeu. Recharge la page.");
});
