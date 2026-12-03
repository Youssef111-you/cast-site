/**
 * WebsiteAnalyzer
 * 1. récupère le HTML d'une page via notre API REST (/api/analyze) — qui respecte robots.txt —
 *    ou, si l'API n'est pas déployée, via un fetch direct autorisé par CORS ;
 * 2. l'analyse avec DOMParser (aucun script de la page n'est exécuté, aucune ressource chargée) ;
 * 3. classe les éléments en catégories de briques.
 */
import { CATEGORIES } from '../config/categories.js';

export class AnalyzerError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const SKIP_TAGS = new Set(['script', 'style', 'noscript', 'template', 'head', 'object']);
const SECTION_TAGS = new Set(['section', 'header', 'footer', 'main', 'aside']);
const FORM_TAGS = new Set(['form', 'input', 'select', 'textarea']);
const MEDIA_TAGS = new Set(['video', 'audio', 'iframe', 'canvas', 'table']);
const TEXT_TAGS = new Set(['p', 'blockquote', 'pre']);

/** Normalise l'URL saisie (ajoute https:// si besoin). */
export function normalizeInputUrl(input) {
  let s = String(input || '').trim();
  if (!s) throw new AnalyzerError('URL_MISSING', 'Saisis une adresse web.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  let u;
  try {
    u = new URL(s);
  } catch {
    throw new AnalyzerError('URL_INVALID', "Cette URL n'est pas valide.");
  }
  if (!['http:', 'https:'].includes(u.protocol)) {
    throw new AnalyzerError('URL_PROTOCOL', 'Seuls les protocoles http et https sont acceptés.');
  }
  return u.href;
}

const clean = (s, max = 60) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
};

const fileName = (src) => {
  if (!src) return '';
  try {
    const path = new URL(src, 'https://x.invalid/').pathname;
    return decodeURIComponent(path.split('/').filter(Boolean).pop() || '');
  } catch {
    return '';
  }
};

function isHidden(el) {
  if (el.hasAttribute('hidden')) return true;
  if (el.getAttribute('aria-hidden') === 'true') return true;
  const style = (el.getAttribute('style') || '').replace(/\s/g, '').toLowerCase();
  if (style.includes('display:none') || style.includes('visibility:hidden')) return true;
  return el.tagName === 'INPUT' && (el.getAttribute('type') || '').toLowerCase() === 'hidden';
}

/** Détermine la catégorie d'un élément du body, ou null s'il n'est pas représenté. */
function classify(el) {
  const tag = el.tagName.toLowerCase();
  const cls = el.getAttribute('class') || '';
  const role = el.getAttribute('role');
  const type = (el.getAttribute('type') || '').toLowerCase();

  if (/^h[1-6]$/.test(tag)) return 'heading';
  if (tag === 'nav' || role === 'navigation') return 'nav';
  if (
    tag === 'button' ||
    role === 'button' ||
    (tag === 'input' && ['submit', 'button', 'reset'].includes(type))
  ) {
    return 'button';
  }
  if (tag === 'a' && el.hasAttribute('href')) {
    return /\b(btn|button|cta)\b/i.test(cls) ? 'button' : 'link';
  }
  if (tag === 'img' || tag === 'svg') return 'image';
  if (TEXT_TAGS.has(tag)) return el.textContent.trim() ? 'paragraph' : null;
  if (tag === 'article' || /(^|[\s_-])card([\s_-]|$)/i.test(cls)) return 'card';
  if (SECTION_TAGS.has(tag)) return 'section';
  if (FORM_TAGS.has(tag)) return 'form';
  if (MEDIA_TAGS.has(tag)) return 'media';
  return null;
}

/** Libellé lisible d'un élément, issu de ses vraies données (texte, alt, src, href...). */
function labelFor(el, category) {
  const tag = el.tagName.toLowerCase();
  const text = () => clean(el.textContent);
  switch (category) {
    case 'heading':
    case 'paragraph':
      return text();
    case 'link':
    case 'button':
      return (
        text() ||
        clean(el.getAttribute('aria-label')) ||
        clean(el.getAttribute('value')) ||
        clean(el.getAttribute('title')) ||
        fileName(el.getAttribute('href')) ||
        tag
      );
    case 'image':
      return (
        clean(el.getAttribute('alt')) ||
        clean(el.getAttribute('aria-label')) ||
        fileName(el.getAttribute('src')) ||
        (tag === 'svg' ? 'icône vectorielle' : 'image')
      );
    case 'nav': {
      const n = el.querySelectorAll('a[href]').length;
      return clean(el.getAttribute('aria-label')) || `${n} lien${n > 1 ? 's' : ''}`;
    }
    case 'card':
    case 'section': {
      const h = el.querySelector('h1,h2,h3,h4,h5,h6');
      return (
        (h && clean(h.textContent, 40)) ||
        clean(el.getAttribute('aria-label')) ||
        (el.id ? '#' + el.id : '') ||
        clean((el.getAttribute('class') || '').split(/\s+/)[0]) ||
        tag
      );
    }
    case 'form':
      return (
        clean(el.getAttribute('placeholder')) ||
        clean(el.getAttribute('name')) ||
        clean(el.getAttribute('aria-label')) ||
        fileName(el.getAttribute('action')) ||
        tag
      );
    case 'media':
      if (tag === 'table') return `${el.querySelectorAll('tr').length} lignes`;
      return fileName(el.getAttribute('src')) || clean(el.getAttribute('title')) || tag;
    default:
      return tag;
  }
}

/** Détail technique court (attribut significatif) affiché dans le journal. */
function detailFor(el) {
  for (const attr of ['href', 'src', 'action', 'id', 'name', 'type', 'rel', 'content', 'charset']) {
    const v = el.getAttribute(attr);
    if (v) return `${attr}="${clean(v, 40)}"`;
  }
  const cls = (el.getAttribute('class') || '').trim().split(/\s+/)[0];
  return cls ? `class="${clean(cls, 30)}"` : '';
}

function regionOf(el) {
  if (el.closest('footer') && !el.closest('main, article')) return 'bottom';
  if (el.closest('header, nav, [role="navigation"], [role="banner"]') && !el.closest('main, article')) {
    return 'top';
  }
  return 'content';
}

/** Label pour les éléments du <head> et les scripts. */
function metaLabel(el) {
  const tag = el.tagName.toLowerCase();
  if (tag === 'title') return clean(el.textContent) || 'title';
  if (tag === 'meta') {
    if (el.hasAttribute('charset')) return `charset ${el.getAttribute('charset')}`;
    const key = el.getAttribute('name') || el.getAttribute('property') || el.getAttribute('http-equiv');
    return clean(key || 'meta', 30);
  }
  if (tag === 'script') {
    const src = el.getAttribute('src');
    return src ? fileName(src) || 'script externe' : `inline · ${el.textContent.length} car.`;
  }
  if (tag === 'link') {
    return `${el.getAttribute('rel') || 'link'} ${fileName(el.getAttribute('href'))}`.trim();
  }
  if (tag === 'style') return `${el.textContent.length} car. de CSS`;
  return tag;
}

/**
 * Transforme un document HTML en jeu de données exploitable par le jeu.
 * @param {string} html
 * @param {object} meta Informations sur la source (url, mode, statut HTTP...)
 */
export function extractFromHtml(html, meta) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const body = doc.body;
  const classified = [];
  let order = 0;

  const push = (el, category, region, label) => {
    classified.push({
      id: 'e' + order,
      order: order++,
      tag: el.tagName.toLowerCase(),
      category,
      label: label || el.tagName.toLowerCase(),
      detail: detailFor(el),
      region,
      headingLevel: /^h([1-6])$/i.test(el.tagName) ? Number(el.tagName[1]) : null,
    });
  };

  // Parcours récursif du body : on ignore les éléments cachés et l'intérieur des <svg>.
  const walk = (el) => {
    for (const child of el.children) {
      const tag = child.tagName.toLowerCase();
      if (SKIP_TAGS.has(tag) || isHidden(child)) continue;
      const category = classify(child);
      if (category) push(child, category, regionOf(child), labelFor(child, category));
      if (tag !== 'svg') walk(child);
    }
  };
  if (body) walk(body);

  // Les « coulisses » : éléments du <head> et scripts de la page.
  doc.querySelectorAll('head > meta, head > title, head > link, head > style, script').forEach((el) => {
    push(el, 'meta', 'head', metaLabel(el));
  });

  const tagCounts = {};
  const all = doc.getElementsByTagName('*');
  for (const el of all) {
    const t = el.tagName.toLowerCase();
    tagCounts[t] = (tagCounts[t] || 0) + 1;
  }
  const categoryCounts = Object.fromEntries(Object.keys(CATEGORIES).map((k) => [k, 0]));
  for (const c of classified) categoryCounts[c.category]++;

  return {
    ...meta,
    title: clean(doc.title, 80) || meta.host || 'Page sans titre',
    description: clean(doc.querySelector('meta[name="description"]')?.getAttribute('content'), 160),
    lang: doc.documentElement.getAttribute('lang') || '',
    totalElements: all.length,
    distinctTags: Object.keys(tagCounts).length,
    tagCounts,
    classified,
    categoryCounts,
  };
}

async function readJson(res) {
  const type = res.headers.get('content-type') || '';
  if (!type.includes('application/json')) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Analyse une URL réelle.
 * @param {string} input URL saisie
 * @param {(msg:string, kind?:string)=>void} onStep journal de progression
 */
export async function analyzeWebsite(input, onStep = () => {}) {
  const url = normalizeInputUrl(input);
  const host = new URL(url).host;
  onStep(`Cible : ${url}`);
  onStep('GET /api/analyze → récupération côté serveur (robots.txt respecté)…');

  let payload = null;
  let via = 'api';
  let apiAvailable = true;
  try {
    const res = await fetch('/api/analyze?url=' + encodeURIComponent(url), {
      headers: { accept: 'application/json' },
    });
    payload = await readJson(res);
    if (!payload) apiAvailable = false; // pas de fonction serveur déployée (ex. hébergement statique)
  } catch {
    apiAvailable = false;
  }

  if (payload && !payload.ok) {
    // Refus explicite du service (robots.txt, adresse privée, site injoignable...) :
    // on respecte la décision et on ne tente AUCUN contournement.
    throw new AnalyzerError(payload.code, payload.message);
  }

  if (!apiAvailable) {
    onStep("API indisponible : tentative de lecture directe (autorisée uniquement si le site l'accepte via CORS)…", 'warn');
    via = 'cors';
    const t0 = performance.now();
    let res;
    try {
      res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    } catch {
      throw new AnalyzerError(
        'CORS_BLOCKED',
        "Ce site n'autorise pas la lecture depuis un autre domaine (CORS) et l'API d'analyse n'est pas disponible.",
      );
    }
    if (!res.ok) throw new AnalyzerError('HTTP_' + res.status, `Le site a répondu avec le code HTTP ${res.status}.`);
    const html = await res.text();
    payload = {
      ok: true,
      requestedUrl: url,
      finalUrl: res.url || url,
      httpStatus: res.status,
      contentType: (res.headers.get('content-type') || 'text/html').split(';')[0],
      bytes: new Blob([html]).size,
      truncated: false,
      robots: 'non vérifié (lecture CORS)',
      fetchMs: Math.round(performance.now() - t0),
      fetchedAt: new Date().toISOString(),
      html,
    };
  }

  onStep(
    `HTTP ${payload.httpStatus} · ${(payload.bytes / 1024).toFixed(1)} Ko · ${payload.fetchMs} ms` +
      (payload.truncated ? ' (tronqué à 2 Mo)' : ''),
    'ok',
  );
  if (via === 'api') {
    onStep(`robots.txt : ${payload.robots === 'present' ? 'présent, page autorisée' : 'absent, accès autorisé'}`, 'ok');
  }
  onStep('Analyse du DOM avec DOMParser (aucun script exécuté)…');

  const dataset = extractFromHtml(payload.html, {
    source: 'live',
    via,
    url: payload.finalUrl,
    requestedUrl: payload.requestedUrl,
    host: new URL(payload.finalUrl).host || host,
    httpStatus: payload.httpStatus,
    bytes: payload.bytes,
    truncated: payload.truncated,
    fetchMs: payload.fetchMs,
    fetchedAt: payload.fetchedAt,
    robots: payload.robots,
  });
  if (!dataset.classified.length) {
    throw new AnalyzerError(
      'EMPTY',
      "La page a bien été récupérée, mais elle ne contient aucun élément exploitable (elle est peut-être générée entièrement en JavaScript).",
    );
  }
  onStep(`${dataset.totalElements} éléments HTML détectés · ${dataset.classified.length} classés en briques`, 'ok');
  return dataset;
}
