/**
 * Sons et musique 100 % synthétisés avec la Web Audio API (aucun fichier audio à charger).
 * Le contexte audio n'est créé qu'après une interaction du joueur (règle des navigateurs).
 */
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // numéro MIDI -> fréquence

const CATEGORY_PITCH = {
  heading: 62,
  nav: 65,
  button: 67,
  link: 76,
  image: 69,
  paragraph: 72,
  card: 64,
  section: 57,
  form: 71,
  media: 60,
  meta: 74,
};

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.sfxVolume = 0.7;
    this.musicEnabled = true;
    this.musicWanted = false;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
  }

  /** À appeler lors d'un geste utilisateur : crée/relance le contexte audio. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = this.sfxVolume;
      this.sfx.connect(this.master);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.16;
      this.music.connect(this.master);
      this.noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.musicWanted) this.startMusic();
  }

  get ready() {
    return this.ctx && this.ctx.state === 'running';
  }

  setSfxVolume(v) {
    this.sfxVolume = v;
    if (this.sfx) this.sfx.gain.value = v;
  }

  setMusicEnabled(on) {
    this.musicEnabled = on;
    if (on && this.musicWanted) this.startMusic();
    else this.stopMusic(true);
  }

  tone({ freq = 440, to = null, dur = 0.12, type = 'square', vol = 0.25, delay = 0, out = null }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(out || this.sfx);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise({ dur = 0.25, vol = 0.3, freq = 1800, to = 200, delay = 0 }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.sfx);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  /** Joue un effet sonore nommé. */
  play(name, param) {
    if (!this.ready) return;
    switch (name) {
      case 'click':
        this.tone({ freq: 880, to: 1320, dur: 0.06, type: 'triangle', vol: 0.15 });
        break;
      case 'hover':
        this.tone({ freq: 1400, dur: 0.03, type: 'sine', vol: 0.05 });
        break;
      case 'paddle':
        this.tone({ freq: 220, to: 330, dur: 0.08, type: 'triangle', vol: 0.3 });
        break;
      case 'wall':
        this.tone({ freq: 160, dur: 0.04, type: 'sine', vol: 0.12 });
        break;
      case 'hit': {
        const n = CATEGORY_PITCH[param] ?? 67;
        this.tone({ freq: NOTE(n), dur: 0.07, type: 'square', vol: 0.12 });
        break;
      }
      case 'break': {
        const n = CATEGORY_PITCH[param?.category] ?? 67;
        const combo = Math.min(param?.combo || 0, 12);
        this.tone({ freq: NOTE(n + combo), to: NOTE(n + combo + 12), dur: 0.12, type: 'square', vol: 0.16 });
        this.noise({ dur: 0.12, vol: 0.12, freq: 4000, to: 600 });
        break;
      }
      case 'explosion':
        this.noise({ dur: 0.6, vol: 0.5, freq: 1200, to: 60 });
        this.tone({ freq: 90, to: 30, dur: 0.5, type: 'sawtooth', vol: 0.3 });
        break;
      case 'laser':
        this.tone({ freq: 1800, to: 400, dur: 0.09, type: 'sawtooth', vol: 0.07 });
        break;
      case 'bonus':
        [0, 4, 7, 12].forEach((s, i) =>
          this.tone({ freq: NOTE(72 + s), dur: 0.1, type: 'triangle', vol: 0.2, delay: i * 0.05 }),
        );
        break;
      case 'life-lost':
        this.tone({ freq: 440, to: 55, dur: 0.7, type: 'sawtooth', vol: 0.3 });
        this.noise({ dur: 0.5, vol: 0.2, freq: 900, to: 80 });
        break;
      case 'level':
        [0, 3, 7, 10, 12, 15].forEach((s, i) =>
          this.tone({ freq: NOTE(60 + s), dur: 0.16, type: 'square', vol: 0.15, delay: i * 0.08 }),
        );
        break;
      case 'victory':
        [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) =>
          this.tone({ freq: NOTE(64 + s), dur: 0.22, type: 'square', vol: 0.16, delay: i * 0.11 }),
        );
        break;
      case 'gameover':
        [12, 7, 3, 0].forEach((s, i) =>
          this.tone({ freq: NOTE(48 + s), dur: 0.35, type: 'sawtooth', vol: 0.2, delay: i * 0.22 }),
        );
        break;
      case 'launch':
        this.tone({ freq: 330, to: 990, dur: 0.12, type: 'triangle', vol: 0.2 });
        break;
      default:
        break;
    }
  }

  // ---------- Musique procédurale (séquenceur synthwave minimaliste) ----------
  requestMusic(on) {
    this.musicWanted = on;
    if (on) this.startMusic();
    else this.stopMusic(false);
  }

  startMusic() {
    if (!this.ready || !this.musicEnabled || this.timer) return;
    this.music.gain.cancelScheduledValues(this.ctx.currentTime);
    this.music.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.3);
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  stopMusic(immediate) {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
    if (this.ctx && !immediate) this.music.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
  }

  schedule() {
    const stepDur = 60 / 112 / 4; // doubles-croches à 112 BPM
    const bass = [45, 45, 57, 45, 48, 48, 60, 48, 43, 43, 55, 43, 40, 40, 52, 47];
    const arp = [69, 72, 76, 72];
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      const delay = this.nextTime - this.ctx.currentTime;
      const bar = Math.floor(this.step / 16) % 4;
      const s = this.step % 16;
      if (s % 2 === 0) {
        this.tone({ freq: NOTE(bass[(bar * 4 + s / 2) % 16]), dur: stepDur * 1.8, type: 'sawtooth', vol: 0.22, delay, out: this.music });
      }
      const shift = [0, 3, -4, -2][bar];
      this.tone({ freq: NOTE(arp[s % 4] + shift), dur: stepDur * 0.9, type: 'triangle', vol: 0.1, delay, out: this.music });
      this.nextTime += stepDur;
      this.step++;
    }
  }
}

export const sound = new SoundSystem();
