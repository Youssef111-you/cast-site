/**
 * Petits utilitaires DOM.
 * IMPORTANT : les données issues des sites analysés sont toujours insérées via textContent
 * (jamais innerHTML) afin d'éviter toute injection de code.
 */
import { CATEGORIES, CATEGORY_KEYS, cssColor } from '../config/categories.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Crée un élément : el('div', { class: 'x', style: '--c:red' }, 'texte', enfant...) */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else node.setAttribute(k, v);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const nf = new Intl.NumberFormat('fr-FR');
export const fmt = (n) => nf.format(Math.round(n));
export const pct = (n) => `${n.toFixed(n > 0 && n < 10 ? 1 : 0).replace('.', ',')} %`;

export function formatDuration(ms) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  if (bytes == null) return '—';
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1).replace('.', ',')} Ko` : `${(bytes / 1048576).toFixed(2).replace('.', ',')} Mo`;
}

/** Affiche un écran et masque les autres. */
export function showScreen(id) {
  for (const s of $$('.screen')) s.classList.toggle('is-active', s.id === id);
}

let toastTimer = null;
export function toast(message, ms = 2600) {
  const t = $('#toast');
  t.textContent = message;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), ms);
}

/**
 * Rendu (ou mise à jour) des barres par catégorie.
 * @param {HTMLElement} container
 * @param {(key:string)=>{value:number,max:number,text:string}|null} getRow
 */
export function renderCategoryBars(container, getRow) {
  if (!container._rows) {
    container._rows = {};
    container.replaceChildren();
    for (const key of CATEGORY_KEYS) {
      const fill = el('div', { class: 'cat-fill' });
      const num = el('span', { class: 'cat-num' });
      const row = el(
        'div',
        { class: 'cat-row', style: `--c:${cssColor(key)}`, title: CATEGORIES[key].tags },
        el('span', { class: 'cat-name' }, el('i', { class: 'cat-dot' }), CATEGORIES[key].label),
        el('div', { class: 'cat-track' }, fill),
        num,
      );
      container.append(row);
      container._rows[key] = { row, fill, num };
    }
  }
  for (const key of CATEGORY_KEYS) {
    const data = getRow(key);
    const r = container._rows[key];
    r.row.hidden = !data;
    if (!data) continue;
    r.fill.style.width = `${data.max ? Math.min(100, (data.value / data.max) * 100) : 0}%`;
    r.num.textContent = data.text;
  }
}

export function resetCategoryBars(container) {
  container._rows = null;
}

/** Badge de source de données. */
export function sourceBadge(node, source) {
  const map = { live: ['live', 'DONNÉES RÉELLES'], demo: ['demo', 'MODE DÉMO'], self: ['self', 'AUTO-DESTRUCTION'] };
  const [cls, text] = map[source] || map.demo;
  node.className = `badge ${cls}`;
  node.textContent = text;
}
