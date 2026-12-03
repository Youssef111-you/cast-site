/**
 * Logique HTTP commune à toutes les plateformes (Vite dev/preview, Vercel, Netlify).
 * Route REST : GET /api/analyze?url=<adresse>
 */
import { fetchPage, AnalyzeError } from './pageFetcher.js';

const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'x-content-type-options': 'nosniff',
};

/** @returns {Promise<{status:number, headers:Record<string,string>, body:object}>} */
export async function handleAnalyzeRequest(method, rawUrl) {
  if (method && method !== 'GET') {
    return {
      status: 405,
      headers: { ...BASE_HEADERS, allow: 'GET', 'cache-control': 'no-store' },
      body: { ok: false, code: 'METHOD', message: 'Seule la méthode GET est acceptée.' },
    };
  }
  try {
    const data = await fetchPage(rawUrl);
    return {
      status: 200,
      headers: { ...BASE_HEADERS, 'cache-control': 'public, max-age=0, s-maxage=300' },
      body: data,
    };
  } catch (e) {
    const err =
      e instanceof AnalyzeError
        ? e
        : new AnalyzeError('INTERNAL', "Erreur interne du service d'analyse.", 500);
    return {
      status: err.httpStatus,
      headers: { ...BASE_HEADERS, 'cache-control': 'no-store' },
      body: { ok: false, code: err.code, message: err.message },
    };
  }
}

/** Adaptateur pour les serveurs de type Node (req/res) : Vite et Vercel. */
export async function nodeAnalyzeMiddleware(req, res) {
  const url = new URL(req.url, 'http://localhost').searchParams.get('url');
  const result = await handleAnalyzeRequest(req.method, url);
  res.statusCode = result.status;
  for (const [k, v] of Object.entries(result.headers)) res.setHeader(k, v);
  res.end(JSON.stringify(result.body));
}
