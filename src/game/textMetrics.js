/**
 * Cache des métriques de police pour les objets Text de Phaser.
 * Sans cela, chaque nouveau texte (étiquettes de briques, « +120 » flottants, lettres qui tombent)
 * déclenche une mesure via getImageData : une relecture GPU coûteuse répétée des centaines de fois.
 * Avec `metrics` fourni dans le style, Phaser saute cette mesure.
 */
const cache = new Map();

/** Retourne un style enrichi de ses métriques (mesurées une seule fois par combinaison). */
export function withMetrics(scene, style) {
  const key = `${style.fontFamily}|${style.fontSize}|${style.fontStyle || ''}|${style.strokeThickness || 0}`;
  let metrics = cache.get(key);
  if (!metrics) {
    const probe = scene.add.text(-1000, -1000, 'ÉMgjp|', style);
    metrics = probe.style.getTextMetrics();
    probe.destroy();
    cache.set(key, metrics);
  }
  return { ...style, metrics };
}
