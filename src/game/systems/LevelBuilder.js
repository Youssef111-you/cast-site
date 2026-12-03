/**
 * LevelBuilder : dispose les briques comme un « wireframe » de la page.
 * Les éléments sont posés dans l'ordre du document, ligne par ligne, avec une largeur
 * dépendant de leur type (un titre est plus large qu'un lien, etc.).
 * Quand la zone de jeu est pleine, la suite passe au niveau suivant.
 */

/** Calcule la zone disponible pour les briques selon l'orientation de l'écran. */
export function layoutArea(width, height) {
  const portrait = height > width;
  const top = portrait ? 90 : 64;
  const rowH = portrait ? 32 : 26;
  const gap = 5;
  const bottomLimit = height * (portrait ? 0.56 : 0.6);
  return {
    x: 20,
    y: top,
    width: width - 40,
    cols: portrait ? 8 : 16,
    unitScale: portrait ? 0.5 : 1,
    rowH,
    gap,
    maxRows: Math.max(4, Math.floor((bottomLimit - top) / (rowH + gap))),
  };
}

function paginate(bricks, area) {
  const pages = [];
  let rows = [];
  let row = [];
  let used = 0;

  const flushRow = () => {
    if (row.length) rows.push(row);
    row = [];
    used = 0;
    if (rows.length >= area.maxRows) {
      pages.push(rows);
      rows = [];
    }
  };

  for (const brick of bricks) {
    const units = Math.max(1, Math.min(area.cols, Math.round(brick.units * area.unitScale)));
    if (used + units > area.cols) flushRow();
    row.push({ brick, units });
    used += units;
  }
  flushRow();
  if (rows.length) pages.push(rows);
  return pages;
}

function positionPage(rows, area) {
  const unitW = (area.width - (area.cols - 1) * area.gap) / area.cols;
  const placed = [];
  rows.forEach((row, r) => {
    const widths = row.map((c) => c.units * unitW + (c.units - 1) * area.gap);
    const rowW = widths.reduce((a, b) => a + b, 0) + area.gap * (row.length - 1);
    let x = area.x + (area.width - rowW) / 2; // lignes centrées
    const y = area.y + r * (area.rowH + area.gap);
    row.forEach((c, i) => {
      placed.push({ brick: c.brick, x, y, w: widths[i], h: area.rowH });
      x += widths[i] + area.gap;
    });
  });
  return placed;
}

/** Transforme les groupes de la session en liste de niveaux jouables. */
export function buildLevels(groups, area) {
  const levels = [];
  for (const group of groups) {
    const pages = paginate(group.bricks, area);
    pages.forEach((rows, i) => {
      levels.push({
        title: group.title,
        subtitle: pages.length > 1 ? `Partie ${i + 1}/${pages.length}` : '',
        placed: positionPage(rows, area),
      });
    });
  }
  return levels;
}
