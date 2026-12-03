/** Écran de fin : victoire ou défaite, avec le bilan calculé sur les données réelles. */
import { $, fmt, pct, formatDuration, renderCategoryBars } from './dom.js';
import { recordScore } from '../services/SettingsService.js';

export class EndScreen {
  show(summary, dataset) {
    const { victory, stats } = summary;
    const panel = $('.end-panel');
    panel.classList.toggle('victory', victory);
    panel.classList.toggle('defeat', !victory);

    const title = victory ? 'SITE DÉTRUIT !' : 'GAME OVER';
    $('#end-kicker').textContent = victory ? `${dataset.host} · représentation pulvérisée` : `${dataset.host} · connexion perdue`;
    $('#end-title').textContent = title;
    $('#end-title').dataset.text = title;
    $('#end-sub').textContent = victory
      ? `Les ${fmt(stats.totalBricks)} briques générées à partir de « ${dataset.title} » ont été détruites.`
      : `Niveau ${summary.levelReached}/${summary.levelCount} atteint. Le site résiste encore… pour l'instant.`;

    $('#end-score').textContent = fmt(summary.score);
    const rec = recordScore(dataset.host, summary.score);
    $('#end-record').textContent = rec.isRecord
      ? rec.previous
        ? `Nouveau record pour ce site (ancien : ${fmt(rec.previous)})`
        : 'Premier record pour ce site'
      : `Record pour ce site : ${fmt(rec.best)}`;

    $('#end-percent').textContent = pct(stats.destructionPercent);
    $('#end-elements').textContent = `${fmt(stats.destroyedElements)}/${fmt(stats.representedElements)}`;
    $('#end-bricks').textContent = `${fmt(stats.destroyedBricks)}/${fmt(stats.totalBricks)}`;
    $('#end-combo').textContent = fmt(summary.bestCombo);
    $('#end-time').textContent = formatDuration(summary.durationMs);
    $('#end-bonus').textContent = fmt(summary.bonusesCollected);

    renderCategoryBars($('#end-cats'), (key) => {
      const c = stats.byCategory[key];
      if (!c.bricks) return null;
      return { value: c.destroyedBricks, max: c.bricks, text: `${c.destroyedElements}/${c.represented}` };
    });
  }
}
