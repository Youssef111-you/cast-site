/**
 * Écran de sélection du site : saisie d'URL, journal d'analyse façon terminal,
 * puis aperçu des données réellement extraites avant de lancer la partie.
 */
import { $, $$, el, fmt, formatBytes, renderCategoryBars, sourceBadge } from './dom.js';
import { CATEGORIES, cssColor } from '../config/categories.js';
import { loadLiveDataset, loadDemoDataset, loadSelfDataset, buildSession } from '../services/DataService.js';
import { buildLevels, layoutArea } from '../game/systems/LevelBuilder.js';
import { sound } from '../game/audio/SoundSystem.js';

export class SelectScreen {
  /**
   * @param {{ onStart:(session)=>void, getGameSize:()=>{width:number,height:number} }} opts
   */
  constructor({ onStart, getGameSize }) {
    this.onStart = onStart;
    this.getGameSize = getGameSize;
    this.session = null;
    this.busy = false;

    this.form = $('#url-form');
    this.input = $('#url-input');
    this.terminal = $('#terminal');
    this.log = $('#terminal-log');
    this.errorBox = $('#an-error');
    this.analysis = $('#analysis');

    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.runLive(this.input.value);
    });
    for (const chip of $$('.chip[data-url]')) {
      chip.addEventListener('click', () => {
        this.input.value = chip.dataset.url;
        this.runLive(chip.dataset.url);
      });
    }
    for (const b of $$('#screen-select [data-action="demo"]')) b.addEventListener('click', () => this.runLocal('demo'));
    $('#screen-select [data-action="self"]').addEventListener('click', () => this.runLocal('self'));
    $('#btn-start').addEventListener('click', () => this.session && this.onStart(this.session));
  }

  focus() {
    setTimeout(() => this.input.focus(), 50);
  }

  setBusy(busy) {
    this.busy = busy;
    for (const b of $$('#screen-select button')) b.disabled = busy;
  }

  resetView() {
    this.terminal.hidden = false;
    this.log.replaceChildren();
    this.errorBox.hidden = true;
    this.analysis.hidden = true;
    this.session = null;
  }

  step(message, kind = '') {
    const prev = this.log.lastElementChild;
    if (prev) prev.classList.remove('busy');
    const li = el('li', { class: `${kind} busy`.trim() }, message);
    this.log.append(li);
    this.terminal.scrollTop = this.terminal.scrollHeight;
  }

  finishSteps() {
    this.log.lastElementChild?.classList.remove('busy');
  }

  async runLive(url) {
    if (this.busy) return;
    sound.play('click');
    this.resetView();
    this.setBusy(true);
    try {
      const dataset = await loadLiveDataset(url, (m, k) => this.step(m, k));
      this.showAnalysis(dataset);
    } catch (err) {
      this.showError(err);
    } finally {
      this.finishSteps();
      this.setBusy(false);
    }
  }

  runLocal(kind) {
    if (this.busy) return;
    sound.play('click');
    this.resetView();
    try {
      const step = (m, k) => this.step(m, k);
      const dataset = kind === 'self' ? loadSelfDataset(step) : loadDemoDataset(step);
      this.showAnalysis(dataset);
    } catch (err) {
      this.showError(err);
    } finally {
      this.finishSteps();
    }
  }

  showError(err) {
    this.step(err?.message || 'Erreur inconnue.', 'err');
    $('#an-error-msg').textContent =
      (err?.message || "Le site n'a pas pu être analysé.") + ' Tu peux essayer une autre adresse ou jouer avec le jeu de données de démonstration.';
    this.errorBox.hidden = false;
  }

  showAnalysis(dataset) {
    const session = buildSession(dataset);
    const { width, height } = this.getGameSize();
    const levelCount = buildLevels(session.groups, layoutArea(width, height)).length;
    this.session = session;

    sourceBadge($('#an-badge'), dataset.source);
    $('#an-title').textContent = dataset.title;
    const extra = [];
    if (dataset.httpStatus) extra.push(`HTTP ${dataset.httpStatus}`);
    extra.push(formatBytes(dataset.bytes));
    if (dataset.fetchMs) extra.push(`${dataset.fetchMs} ms`);
    $('#an-url').textContent = `${dataset.url} · ${extra.join(' · ')}`;

    $('#an-total').textContent = fmt(dataset.totalElements);
    $('#an-classified').textContent = fmt(dataset.classified.length);
    $('#an-bricks').textContent = fmt(session.bricks.length);
    $('#an-levels').textContent = fmt(levelCount);

    const max = Math.max(...Object.values(dataset.categoryCounts), 1);
    renderCategoryBars($('#an-cats'), (key) => {
      const n = dataset.categoryCounts[key];
      return n ? { value: n, max, text: fmt(n) } : null;
    });

    const sample = $('#an-sample');
    sample.replaceChildren(
      ...session.selected.slice(0, 40).map((e) =>
        el(
          'li',
          {},
          el('span', { class: 'tag', style: `color:${cssColor(e.category)}` }, `<${e.tag}>`),
          ' ',
          e.label,
          ' ',
          el('span', { class: 'muted' }, e.detail),
        ),
      ),
    );

    const notes = [];
    if (dataset.source === 'demo') notes.push('Mode démo : données locales d\'un site fictif, aucune requête réseau.');
    if (dataset.source === 'self') notes.push('Auto-destruction : la structure analysée est celle de cette page.');
    if (session.sampled) notes.push(`Page volumineuse : ${fmt(session.selected.length)} éléments représentatifs sur ${fmt(dataset.classified.length)} ont été retenus (proportions par catégorie respectées).`);
    if (session.fragmented) notes.push('Page légère : les titres et paragraphes sont découpés en fragments de leur vrai texte.');
    if (dataset.truncated) notes.push('Page tronquée à 2 Mo.');
    $('#an-note').textContent = notes.join(' ');

    this.analysis.hidden = false;
    this.analysis.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    sound.play('bonus');
  }
}

/** Contenu dynamique de la modale « Comment jouer ». */
export function renderHowTo(bonusTypes) {
  $('#howto-cats').replaceChildren(
    ...Object.entries(CATEGORIES).map(([key, c]) =>
      el(
        'div',
        { class: 'howto-cat', style: `--c:${cssColor(key)}` },
        el('i', { class: 'cat-dot' }),
        el('div', {}, el('b', {}, c.label.toUpperCase()), el('small', {}, `${c.tags} · ${c.points} pts · ${c.hp} PV`), el('small', {}, c.description)),
      ),
    ),
  );
  $('#howto-bonus').replaceChildren(
    ...Object.values(bonusTypes).map((b) =>
      el(
        'div',
        { class: 'howto-cat', style: `--c:#${b.color.toString(16).padStart(6, '0')}` },
        el('i', { class: 'cat-dot' }),
        el('div', {}, el('b', {}, b.label), el('small', {}, b.description)),
      ),
    ),
  );
}
