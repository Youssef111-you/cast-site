/** Score, combos (briques enchaînées sans toucher la raquette) et multiplicateur de niveau. */
export default class ScoreSystem {
  constructor() {
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
  }

  get multiplier() {
    return 1 + Math.min(this.combo, 20) * 0.1;
  }

  /** Ajoute les points d'une brique détruite et retourne le gain réel. */
  addBrick(points, levelIndex) {
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const gained = Math.round(points * this.multiplier * (1 + levelIndex * 0.2));
    this.score += gained;
    return gained;
  }

  addFlat(points) {
    this.score += points;
    return points;
  }

  resetCombo() {
    this.combo = 0;
  }
}
