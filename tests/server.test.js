// Tests unitaires de la logique serveur (node --test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRobots, isAllowed } from '../server/robots.js';
import { normalizeTargetUrl, AnalyzeError } from '../server/pageFetcher.js';
import { handleAnalyzeRequest } from '../server/analyzeHandler.js';

const ROBOTS = `
User-agent: *
Disallow: /private
Allow: /private/public
Disallow: /*.pdf$

User-agent: WebsiteDestroyerBot
Disallow: /no-games
`;

test('robots.txt : groupe spécifique prioritaire sur *', () => {
  const g = parseRobots(ROBOTS);
  assert.equal(isAllowed(g, 'WebsiteDestroyerBot', '/no-games/x'), false);
  assert.equal(isAllowed(g, 'WebsiteDestroyerBot', '/private'), true); // le groupe * ne s'applique plus
});

test('robots.txt : règle la plus longue, Allow et jokers', () => {
  const g = parseRobots(ROBOTS);
  assert.equal(isAllowed(g, 'AutreBot', '/private/data'), false);
  assert.equal(isAllowed(g, 'AutreBot', '/private/public/page'), true);
  assert.equal(isAllowed(g, 'AutreBot', '/doc/file.pdf'), false);
  assert.equal(isAllowed(g, 'AutreBot', '/doc/file.pdf?x=1'), true);
  assert.equal(isAllowed(g, 'AutreBot', '/'), true);
});

test('robots.txt : Disallow vide = tout autorisé', () => {
  assert.equal(isAllowed(parseRobots('User-agent: *\nDisallow:'), 'x', '/a'), true);
  assert.equal(isAllowed(parseRobots('User-agent: *\nDisallow: /'), 'x', '/a'), false);
});

test('URL : normalisation et refus', () => {
  assert.equal(normalizeTargetUrl('example.com').href, 'https://example.com/');
  assert.equal(normalizeTargetUrl('https://example.com/a#b').href, 'https://example.com/a');
  for (const bad of ['', 'ftp://x.com', 'https://u:p@x.com', 'https://x.com:8080', 'http://[']) {
    assert.throws(() => normalizeTargetUrl(bad), AnalyzeError, bad);
  }
});

test('API : refuse les adresses privées et les méthodes non GET', async () => {
  for (const u of ['http://localhost', 'http://127.0.0.1', 'http://192.168.0.1', 'http://169.254.169.254/latest', 'http://[::1]/']) {
    const r = await handleAnalyzeRequest('GET', u);
    assert.equal(r.status, 403, u);
    assert.equal(r.body.code, 'HOST_FORBIDDEN');
  }
  const r = await handleAnalyzeRequest('POST', 'https://example.com');
  assert.equal(r.status, 405);
});
