/**
 * Récupération côté serveur d'une page web publique, de manière responsable :
 *  - uniquement http/https sur les ports standards ;
 *  - refus des adresses privées / locales (protection SSRF), vérifiées à chaque redirection ;
 *  - respect du robots.txt du site (RFC 9309) ;
 *  - délai maximal et taille maximale de téléchargement ;
 *  - aucune exécution de code : seul le texte HTML est renvoyé au navigateur.
 */
import { lookup } from 'node:dns/promises';
import net, { isIP } from 'node:net';
import { parseRobots, isAllowed } from './robots.js';

export const USER_AGENT =
  'WebsiteDestroyerBot/1.0 (jeu educatif; analyse ponctuelle a la demande; respecte robots.txt)';
const AGENT_TOKEN = 'websitedestroyerbot';
const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 14_000;
const MAX_REDIRECTS = 4;
const ROBOTS_TTL_MS = 10 * 60 * 1000;

// Node tente IPv4/IPv6 en parallèle avec 250 ms par tentative par défaut : trop court sur
// les réseaux lents (connexions ETIMEDOUT). On allonge ce délai.
if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
  net.setDefaultAutoSelectFamilyAttemptTimeout(2500);
}

export class AnalyzeError extends Error {
  constructor(code, message, httpStatus = 400) {
    super(message);
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

/** Valide et normalise l'URL saisie par le joueur. */
export function normalizeTargetUrl(input) {
  if (typeof input !== 'string' || !input.trim()) {
    throw new AnalyzeError('URL_MISSING', 'Aucune URL fournie.');
  }
  let s = input.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;

  let u;
  try {
    u = new URL(s);
  } catch {
    throw new AnalyzeError('URL_INVALID', "Cette URL n'est pas valide.");
  }
  assertAllowedUrlShape(u);
  u.hash = '';
  return u;
}

function assertAllowedUrlShape(u) {
  if (!['http:', 'https:'].includes(u.protocol)) {
    throw new AnalyzeError('URL_PROTOCOL', 'Seuls les protocoles http et https sont acceptés.');
  }
  if (u.username || u.password) {
    throw new AnalyzeError('URL_CREDENTIALS', 'Les URL contenant des identifiants sont refusées.');
  }
  if (u.port && !['80', '443'].includes(u.port)) {
    throw new AnalyzeError('URL_PORT', 'Seuls les ports standards (80 et 443) sont autorisés.');
  }
}

function isForbiddenIp(ip) {
  const v = ip.toLowerCase();
  if (isIP(v) === 4) {
    const [a, b] = v.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // CGNAT
      (a === 169 && b === 254) || // lien local / métadonnées cloud
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224 // multicast & réservé
    );
  }
  if (v === '::' || v === '::1') return true;
  if (v.startsWith('::ffff:')) return isForbiddenIp(v.slice(7));
  return v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
}

async function assertPublicHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const forbidden = new AnalyzeError(
    'HOST_FORBIDDEN',
    'Les adresses locales ou privées ne peuvent pas être analysées.',
    403,
  );
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw forbidden;
  }
  let addresses;
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = (await lookup(host, { all: true })).map((a) => a.address);
    } catch {
      throw new AnalyzeError('DNS_FAILED', `Le domaine « ${host} » est introuvable.`, 404);
    }
  }
  if (!addresses.length || addresses.some(isForbiddenIp)) throw forbidden;
}

/** fetch qui suit les redirections manuellement pour revalider chaque saut. */
async function safeFetch(startUrl, { signal, accept }) {
  let url = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(url.hostname);
    const res = await fetch(url.href, {
      redirect: 'manual',
      signal,
      headers: {
        'user-agent': USER_AGENT,
        accept,
        'accept-language': 'fr,en;q=0.8',
      },
    });
    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel().catch(() => {});
      const next = new URL(location, url);
      assertAllowedUrlShape(next);
      next.hash = '';
      url = next;
      continue;
    }
    return { res, url };
  }
  throw new AnalyzeError('TOO_MANY_REDIRECTS', 'Le site effectue trop de redirections.', 502);
}

const robotsCache = new Map();

/** Vérifie robots.txt. Retourne 'present' ou 'absent', ou lève une erreur si l'accès est interdit. */
async function checkRobots(u, signal) {
  let entry = robotsCache.get(u.origin);
  if (!entry || Date.now() - entry.at > ROBOTS_TTL_MS) {
    entry = { groups: [], status: 'absent', at: Date.now() };
    try {
      const { res } = await safeFetch(new URL('/robots.txt', u.origin), {
        signal,
        accept: 'text/plain,*/*;q=0.5',
      });
      if (res.ok) {
        const text = (await res.text()).slice(0, 500_000);
        entry.groups = parseRobots(text);
        entry.status = 'present';
      } else if (res.status >= 500) {
        // RFC 9309 §2.3.1.4 : serveur en erreur => on suppose une interdiction totale.
        entry.status = 'server-error';
      } else {
        await res.body?.cancel().catch(() => {});
      }
    } catch (err) {
      if (err instanceof AnalyzeError) throw err;
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') throw err;
      // Échec réseau (DNS, connexion refusée/expirée) : le site lui-même est injoignable.
      throw new AnalyzeError('FETCH_FAILED', 'Impossible de contacter ce site (connexion refusée ou expirée).', 502);
    }
    robotsCache.set(u.origin, entry);
  }

  if (entry.status === 'server-error') {
    throw new AnalyzeError(
      'ROBOTS_UNREACHABLE',
      "Le serveur renvoie une erreur pour son robots.txt : par prudence (RFC 9309), l'analyse est annulée.",
      403,
    );
  }
  if (entry.status === 'present' && !isAllowed(entry.groups, AGENT_TOKEN, u.pathname + u.search)) {
    throw new AnalyzeError(
      'ROBOTS_DISALLOWED',
      "Le robots.txt de ce site interdit l'analyse automatique de cette page. Nous respectons ce choix.",
      403,
    );
  }
  return entry.status;
}

function charsetFrom(contentType, headBytes) {
  const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType || '');
  if (fromHeader) return fromHeader[1];
  const sniff = new TextDecoder('latin1').decode(headBytes.slice(0, 2048));
  const fromMeta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(sniff);
  return fromMeta ? fromMeta[1] : 'utf-8';
}

/** Lit le corps de la réponse sans dépasser `maxBytes`. */
async function readLimited(res, maxBytes, contentType) {
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const remaining = maxBytes - total;
    if (value.byteLength > remaining) {
      chunks.push(value.slice(0, remaining));
      total += remaining;
      truncated = true;
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
    total += value.byteLength;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  let decoder;
  try {
    decoder = new TextDecoder(charsetFrom(contentType, bytes));
  } catch {
    decoder = new TextDecoder('utf-8');
  }
  return { text: decoder.decode(bytes), bytes: total, truncated };
}

/** Point d'entrée : récupère la page et renvoie ses métadonnées + son HTML brut. */
export async function fetchPage(input) {
  const target = normalizeTargetUrl(input);
  const t0 = Date.now();
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  try {
    const robots = await checkRobots(target, signal);
    const { res, url } = await safeFetch(target, {
      signal,
      accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
    });
    // Si la page a redirigé ailleurs, on vérifie aussi le robots.txt de la destination.
    if (url.href !== target.href) await checkRobots(url, signal);

    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw new AnalyzeError(
        'HTTP_' + res.status,
        `Le site a répondu avec le code HTTP ${res.status}.`,
        502,
      );
    }
    const contentType = res.headers.get('content-type') || '';
    if (contentType && !/html|xml/i.test(contentType)) {
      await res.body?.cancel().catch(() => {});
      throw new AnalyzeError(
        'NOT_HTML',
        `Cette adresse ne renvoie pas une page HTML (${contentType.split(';')[0]}).`,
        415,
      );
    }
    const { text, bytes, truncated } = await readLimited(res, MAX_BYTES, contentType);

    return {
      ok: true,
      requestedUrl: target.href,
      finalUrl: url.href,
      httpStatus: res.status,
      contentType: contentType.split(';')[0] || 'text/html',
      bytes,
      truncated,
      robots,
      fetchMs: Date.now() - t0,
      fetchedAt: new Date().toISOString(),
      html: text,
    };
  } catch (err) {
    if (err instanceof AnalyzeError) throw err;
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new AnalyzeError('TIMEOUT', 'Le site met trop de temps à répondre.', 504);
    }
    throw new AnalyzeError('FETCH_FAILED', 'Impossible de contacter ce site.', 502);
  }
}
