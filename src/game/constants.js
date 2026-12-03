/** Réglages de gameplay. */
export const DIFFICULTY = {
  facile: { label: 'Facile', lives: 5, speed: 360, speedPerLevel: 22, maxSpeed: 620, bonusMult: 1.4 },
  normal: { label: 'Normal', lives: 3, speed: 430, speedPerLevel: 30, maxSpeed: 760, bonusMult: 1 },
  difficile: { label: 'Difficile', lives: 2, speed: 520, speedPerLevel: 38, maxSpeed: 900, bonusMult: 0.75 },
};

export const BONUS_TYPES = {
  multiball: { label: 'MULTIBALL', short: 'MULTI', color: 0x00e5ff, weight: 3, description: 'Chaque balle se divise en trois.' },
  laser: { label: 'LASER', short: 'LASER', color: 0xff2bd6, weight: 2.5, duration: 9000, description: 'La raquette tire des lasers pendant 9 s.' },
  explosion: { label: 'EXPLOSION', short: 'BOOM', color: 0xff9f1c, weight: 2.5, description: 'Les 3 prochains impacts de chaque balle explosent.' },
  slow: { label: 'SLOW MOTION', short: 'SLOW', color: 0x39ff88, weight: 2, duration: 9000, description: 'Les balles ralentissent pendant 9 s.' },
  life: { label: 'EXTRA LIFE', short: '+1 VIE', color: 0xff3b5c, weight: 1, description: 'Une vie supplémentaire.' },
};

export const MAX_BALLS = 9;
export const MAX_LIVES = 9;
export const FONT_MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';
export const FONT_DISPLAY = 'Orbitron, "Segoe UI", sans-serif';
