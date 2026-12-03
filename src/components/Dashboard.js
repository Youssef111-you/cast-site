/**
 * Tableau de bord temps réel : statistiques calculées à partir des données chargées
 * et journal des éléments supprimés de la représentation.
 */
import { $, el, fmt, pct, formatBytes, renderCategoryBars, resetCategoryBars } from './dom.js';
import { cssColor } from '../config/categories.js';

const CIRCUMFERENCE = 2 * Math.PI * 50;
const MAX_LOG = 40;

export class Dashboard {
  constructor() {
    this.root = $('#dashboard');
    this.log = $('#log-list');
    this.donut = $('#donut-value');
    this.donut.style.strokeDasharray = CIRCUMFERENCE;
    $('#btn-dash').addEventListener('click', () => this.toggle());
    $('.dash-close', this.root).addEventListener('click', () => this.toggle(false));
  }

  toggle(force) {
    this.root.classList.toggle('is-open', force);
  }

  /** Initialise le panneau pour une nouvelle partie. */
  reset(dataset) {
    const rows = [
      ['Source', dataset.source === 'live' ? `Site réel (${dataset.via === 'api' ? 'API /api/analyze' : 'lecture CORS'})` : dataset.source === 'demo' ? 'Démo (local)' : 'Cette page (DOM)'],
      ['URL', dataset.url],
      ['Titre', dataset.title],
      ['HTTP', dataset.httpStatus ? String(dataset.httpStatus) : '—'],
      ['Taille', formatBytes(dataset.bytes)],
      ['Temps', dataset.fetchMs ? `${dataset.fetchMs} ms` : '—'],
      ['robots.txt', dataset.robots === 'present' ? 'présent · autorisé' : dataset.robots === 'absent' ? 'absent · autorisé' : dataset.robots],
      ['Balises', `${fmt(dataset.distinctTags)} types distincts`],
    ];
    $('#dash-source').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', { title: v }, v)]));
    this.log.replaceChildren(el('li', { class: 'empty' }, '// en attente de la première destruction…'));
    resetCategoryBars($('#dash-cats'));
    $('#dash-score').textContent = '0';
  }

  updateStats(s) {
    $('#dash-total').textContent = fmt(s.totalElements);
    $('#dash-represented').textContent = fmt(s.representedElements);
    $('#dash-remaining').textContent = fmt(s.remainingBricks);
    $('#dash-destroyed').textContent = fmt(s.destroyedBricks);
    $('#dash-elements').textContent = fmt(s.destroyedElements);
    $('#dash-percent').textContent = pct(s.destructionPercent);
    this.donut.style.strokeDashoffset = CIRCUMFERENCE * (1 - s.destructionPercent / 100);

    renderCategoryBars($('#dash-cats'), (key) => {
      const c = s.byCategory[key];
      if (!c.bricks) return null;
      return { value: c.destroyedBricks, max: c.bricks, text: `${c.destroyedElements}/${c.represented}` };
    });
  }

  updateScore(score) {
    $('#dash-score').textContent = fmt(score);
  }

  addLog(entry) {
    this.log.querySelector('.empty')?.remove();
    const label = entry.fragment ? `« ${entry.text} »` : entry.text;
    const li = el(
      'li',
      { title: `<${entry.tag} ${entry.detail}> ${entry.text}` },
      el('span', { class: 'del' }, entry.elementDestroyed ? 'DEL ' : 'HIT '),
      el('span', { style: `color:${cssColor(entry.category)}` }, `<${entry.tag}>`),
      ' ',
      label,
      ' ',
      el('span', { class: 'pts' }, `+${entry.points}`),
    );
    this.log.prepend(li);
    while (this.log.children.length > MAX_LOG) this.log.lastElementChild.remove();
  }
}
