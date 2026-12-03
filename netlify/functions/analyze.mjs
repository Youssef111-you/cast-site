// Fonction Netlify (API Functions v2) exposée sur /api/analyze
import { handleAnalyzeRequest } from '../../server/analyzeHandler.js';

export default async (request) => {
  const url = new URL(request.url).searchParams.get('url');
  const result = await handleAnalyzeRequest(request.method, url);
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: result.headers,
  });
};

export const config = { path: '/api/analyze' };
