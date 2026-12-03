/**
 * Parseur minimal de robots.txt (sous-ensemble de la RFC 9309).
 * Gère les groupes User-agent, les règles Allow / Disallow et les jokers « * » et « $ ».
 */

/** Transforme le texte d'un robots.txt en liste de groupes { agents, rules }. */
export function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;

  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();

    if (key === 'user-agent') {
      // Plusieurs lignes User-agent consécutives partagent le même groupe.
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (!current) continue;
      if (key === 'allow' || key === 'disallow') {
        current.rules.push({ allow: key === 'allow', path: value });
      }
    }
  }
  return groups;
}

function patternToRegExp(pattern) {
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const source = body
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp('^' + source + (anchored ? '$' : ''));
}

/**
 * Indique si `path` est autorisé pour le robot `agentToken`.
 * La règle la plus spécifique (chemin le plus long) l'emporte ; Allow gagne en cas d'égalité.
 */
export function isAllowed(groups, agentToken, path) {
  const token = agentToken.toLowerCase();
  let matching = groups.filter((g) => g.agents.some((a) => a !== '*' && token.includes(a)));
  if (!matching.length) matching = groups.filter((g) => g.agents.includes('*'));

  // Une directive « Disallow: » vide signifie « tout est autorisé » : on l'ignore.
  const rules = matching.flatMap((g) => g.rules).filter((r) => r.path !== '');

  let best = null;
  for (const rule of rules) {
    let re;
    try {
      re = patternToRegExp(rule.path);
    } catch {
      continue;
    }
    if (!re.test(path)) continue;
    if (
      !best ||
      rule.path.length > best.path.length ||
      (rule.path.length === best.path.length && rule.allow)
    ) {
      best = rule;
    }
  }
  return best ? best.allow : true;
}
