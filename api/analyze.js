// Fonction serverless Vercel : GET /api/analyze?url=...
import { nodeAnalyzeMiddleware } from '../server/analyzeHandler.js';

export const config = { maxDuration: 20 };

export default async function handler(req, res) {
  await nodeAnalyzeMiddleware(req, res);
}
