/**
 * DataService : sources de données (site réel, démo locale, la page du jeu elle-même)
 * et transformation d'un jeu de données en « session » de jeu (briques + groupes de niveaux).
 */
import { CATEGORIES } from '../config/categories.js';
import { analyzeWebsite, extractFromHtml } from './WebsiteAnalyzer.js';
import { DEMO_HTML, DEMO_URL } from '../data/demoSite.js';

const MAX_ELEMENTS = 240; // éléments représentés au maximum (lisibilité et performances)
const MIN_GROUP_BRICKS = 10; // en dessous, un groupe est fusionné avec son voisin
const FRAGMENT_THRESHOLD = 40; // page trop petite : on découpe les textes en fragments

const GROUP_TITLES = {
  top: 'En-tête & navigation',
  content: 'Contenu principal',
  bottom: 'Pied de page',
  head: 'Coulisses : <head> & scripts',
};

/** Source 1 : un site réel analysé via l'API. */
export function loadLiveDataset(url, onStep) {
  return analyzeWebsite(url, onStep);
}

/** Source 2 : le jeu de données local de démonstration. */
export function loadDemoDataset(onStep = () => {}) {
  onStep('Chargement du jeu de données local (site fictif NeonByte Store)…');
  const dataset = extractFromHtml(DEMO_HTML, {
    source: 'demo',
    via: 'local',
    url: DEMO_URL,
    host: 'neonbyte-store (démo)',
    httpStatus: null,
    bytes: new Blob([DEMO_HTML]).size,
    truncated: false,
    fetchMs: 0,
    fetchedAt: new Date().toISOString(),
    robots: 'sans objet',
  });
  onStep(`${dataset.totalElements} éléments HTML détectés · ${dataset.classified.length} classés en briques`, 'ok');
  return dataset;
}

/** Source 3 : le DOM réel de cette application (auto-destruction !). */
export function loadSelfDataset(onStep = () => {}) {
  onStep('Lecture du DOM de WEBSITE DESTROYER lui-même…');
  const html = '<!doctype html>' + document.documentElement.outerHTML;
  const dataset = extractFromHtml(html, {
    source: 'self',
    via: 'dom',
    url: location.href,
    host: location.host || 'website-destroyer',
    httpStatus: null,
    bytes: new Blob([html]).size,
    truncated: false,
    fetchMs: 0,
    fetchedAt: new Date().toISOString(),
    robots: 'sans objet',
  });
  onStep(`${dataset.totalElements} éléments HTML détectés · ${dataset.classified.length} classés en briques`, 'ok');
  return dataset;
}

/**
 * Si la page compte trop d'éléments, on en garde un échantillon représentatif :
 * chaque catégorie conserve une part proportionnelle (au moins 3 éléments), en ordre du document.
 */
function selectElements(classified) {
  if (classified.length <= MAX_ELEMENTS) return classified.slice();
  const byCat = {};
  for (const el of classified) (byCat[el.category] ||= []).push(el);
  const picked = [];
  for (const list of Object.values(byCat)) {
    const quota = Math.min(list.length, Math.max(3, Math.round((MAX_ELEMENTS * list.length) / classified.length)));
    const step = list.length / quota;
    for (let i = 0; i < quota; i++) picked.push(list[Math.floor(i * step)]);
  }
  picked.sort((a, b) => a.order - b.order);
  return picked.slice(0, MAX_ELEMENTS);
}

function chunkWords(text, size) {
  const words = text.split(' ').filter(Boolean);
  const out = [];
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(' '));
  return out;
}

/** Crée les briques : une par élément, ou plusieurs fragments de texte si la page est petite. */
function makeBricks(selected) {
  const fragment = selected.length < FRAGMENT_THRESHOLD;
  const bricks = [];
  for (const el of selected) {
    const def = CATEGORIES[el.category];
    const hp = el.headingLevel === 1 ? 3 : def.hp;
    const splittable = fragment && (el.category === 'paragraph' || el.category === 'heading');
    const parts = splittable ? chunkWords(el.label, 3).slice(0, 10) : [el.label];
    parts.forEach((text, i) => {
      const units = splittable
        ? Math.max(2, Math.min(4, Math.ceil(text.length / 7)))
        : el.headingLevel === 1
          ? 7
          : def.units;
      bricks.push({
        id: `b${bricks.length}`,
        elementId: el.id,
        category: el.category,
        tag: el.tag,
        text: parts.length > 1 ? text : el.label,
        detail: el.detail,
        hp: splittable ? 1 : hp,
        points: splittable ? Math.round(def.points / 2) : def.points,
        units,
        fragment: parts.length > 1 ? { index: i, count: parts.length } : null,
        region: el.region,
      });
    });
  }
  return bricks;
}

/** Regroupe les briques par zone de la page : chaque groupe devient un ou plusieurs niveaux. */
function groupBricks(bricks) {
  const order = ['top', 'content', 'bottom', 'head'];
  let groups = order
    .map((key) => ({ key, title: GROUP_TITLES[key], bricks: bricks.filter((b) => b.region === key) }))
    .filter((g) => g.bricks.length);

  // Fusion des groupes trop petits avec le suivant (ou le précédent pour le dernier).
  let merged = true;
  while (merged && groups.length > 1) {
    merged = false;
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].bricks.length >= MIN_GROUP_BRICKS) continue;
      const j = i < groups.length - 1 ? i + 1 : i - 1;
      const [a, b] = i < j ? [groups[i], groups[j]] : [groups[j], groups[i]];
      const fused = { key: `${a.key}+${b.key}`, title: `${a.title} + ${b.title}`, bricks: [...a.bricks, ...b.bricks] };
      groups.splice(Math.min(i, j), 2, fused);
      merged = true;
      break;
    }
  }
  return groups;
}

/** Construit la session de jeu à partir d'un jeu de données analysé. */
export function buildSession(dataset) {
  const selected = selectElements(dataset.classified);
  const bricks = makeBricks(selected);
  return {
    dataset,
    selected,
    bricks,
    groups: groupBricks(bricks),
    sampled: selected.length < dataset.classified.length,
    fragmented: bricks.length > selected.length,
  };
}
