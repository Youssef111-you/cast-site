/** Barre supérieure : score, niveau, vies, combo et bonus actifs. */
import { $, el, fmt, sourceBadge } from './dom.js';
import { BONUS_TYPES } from '../game/constants.js';

export class Hud {
  constructor() {
    this.score = $('#hud-score');
    this.level = $('#hud-level');
    this.combo = $('#hud-combo');
    this.lives = $('#hud-lives');
    this.bonuses = $('#hud-bonuses');
    this.lastScore = 0;
    this.lastBonusKeys = '';
  }

  setSource(dataset) {
    sourceBadge($('#hud-source'), dataset.source);
    $('#hud-host').textContent = dataset.host;
    $('#hud-host').title = dataset.url;
  }

  update(h) {
    if (h.score !== this.lastScore) {
      this.score.textContent = fmt(h.score);
      this.score.classList.remove('bump');
      void this.score.offsetWidth; // relance l'animation
      this.score.classList.add('bump');
      this.lastScore = h.score;
    }
    this.level.textContent = `${h.level}/${h.levelCount}`;
    this.level.title = h.levelTitle;
    this.combo.textContent = h.combo > 1 ? `${h.combo} · x${h.multiplier.toFixed(1)}` : 'x1.0';
    this.lives.textContent = h.lives > 5 ? `♥ x${h.lives}` : '♥'.repeat(Math.max(0, h.lives));

    const keys = h.bonuses.map((b) => b.key).join(',');
    if (keys !== this.lastBonusKeys) {
      this.lastBonusKeys = keys;
      this.bonuses.replaceChildren(
        ...h.bonuses.map((b) =>
          el(
            'span',
            { class: 'bonus-chip', 'data-key': b.key, style: `--c:#${BONUS_TYPES[b.key].color.toString(16).padStart(6, '0')}` },
            b.label,
            el('i'),
          ),
        ),
      );
    }
    for (const b of h.bonuses) {
      const bar = this.bonuses.querySelector(`[data-key="${b.key}"] i`);
      if (bar) bar.style.width = b.remaining == null ? '100%' : `${(b.remaining / BONUS_TYPES[b.key].duration) * 100}%`;
    }
  }
}
