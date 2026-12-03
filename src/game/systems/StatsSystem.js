/**
 * StatsSystem : statistiques calculées à partir des données réellement chargées.
 * Distingue bien : éléments détectés dans la page / éléments représentés / briques.
 */
import { CATEGORY_KEYS } from '../../config/categories.js';

export default class StatsSystem {
  constructor(session) {
    const { dataset, selected, bricks } = session;
    this.dataset = dataset;
    this.totalBricks = bricks.length;
    this.destroyedBricks = 0;
    this.destroyedElements = 0;
    this.representedElements = selected.length;

    this.elements = new Map();
    for (const el of selected) this.elements.set(el.id, { category: el.category, left: 0 });
    for (const b of bricks) this.elements.get(b.elementId).left++;

    this.byCategory = {};
    for (const key of CATEGORY_KEYS) {
      this.byCategory[key] = { detected: dataset.categoryCounts[key] || 0, represented: 0, bricks: 0, destroyedBricks: 0, destroyedElements: 0 };
    }
    for (const el of selected) this.byCategory[el.category].represented++;
    for (const b of bricks) this.byCategory[b.category].bricks++;
  }

  /** Enregistre la destruction d'une brique ; retourne true si l'élément HTML entier est détruit. */
  registerDestroyed(brick) {
    this.destroyedBricks++;
    const cat = this.byCategory[brick.category];
    cat.destroyedBricks++;
    const el = this.elements.get(brick.elementId);
    el.left--;
    if (el.left === 0) {
      this.destroyedElements++;
      cat.destroyedElements++;
      return true;
    }
    return false;
  }

  get destructionPercent() {
    return this.totalBricks ? (this.destroyedBricks / this.totalBricks) * 100 : 0;
  }

  snapshot() {
    return {
      totalElements: this.dataset.totalElements,
      classifiedElements: this.dataset.classified.length,
      representedElements: this.representedElements,
      totalBricks: this.totalBricks,
      destroyedBricks: this.destroyedBricks,
      remainingBricks: this.totalBricks - this.destroyedBricks,
      destroyedElements: this.destroyedElements,
      destructionPercent: this.destructionPercent,
      byCategory: this.byCategory,
    };
  }
}
