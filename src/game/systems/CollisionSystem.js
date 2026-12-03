/**
 * CollisionSystem : enregistre toutes les interactions physiques de la scène de jeu.
 *  - balle / brique : rebond géré par Arcade, puis dégâts (ou explosion en mode bombe) ;
 *  - balle / raquette : angle de renvoi selon le point d'impact (contrôle du joueur) ;
 *  - laser / brique, capsule / raquette.
 */
import Phaser from 'phaser';
import { sound } from '../audio/SoundSystem.js';

const MAX_BOUNCE_ANGLE = 62; // degrés par rapport à la verticale
const EXPLOSION_RADIUS = 105;

// Arcade ne garantit pas l'ordre des arguments du callback : on identifie chaque objet.
const pick = (a, b, flag) => (a[flag] ? [a, b] : [b, a]);

export default class CollisionSystem {
  constructor(scene) {
    this.scene = scene;
    const { physics } = scene;

    physics.add.collider(scene.balls, scene.bricks, (a, b) => {
      const [ball, brick] = pick(a, b, 'isBall');
      this.onBallBrick(ball, brick);
    });

    physics.add.overlap(scene.balls, scene.paddle, (a, b) => {
      const [ball, paddle] = pick(a, b, 'isBall');
      this.onBallPaddle(ball, paddle);
    });

    physics.add.overlap(scene.bonus.lasers, scene.bricks, (a, b) => {
      const [brick, laser] = pick(a, b, 'isBrick');
      if (!laser.active || !brick.alive) return;
      // Désactivation immédiate, destruction à la frame suivante (on est dans un callback physique).
      laser.disableBody(true, true);
      scene.time.delayedCall(0, () => laser.destroy());
      scene.hitBrick(brick, 1);
    });

    physics.add.overlap(scene.bonus.capsules, scene.paddle, (a, b) => {
      const [, capsule] = pick(a, b, 'isPaddle');
      if (capsule.active) scene.bonus.collect(capsule);
    });

    physics.world.on('worldbounds', (body) => {
      if (body.gameObject?.isBall) sound.play('wall');
    });
  }

  onBallBrick(ball, brick) {
    if (!brick.alive) return;
    if (ball.bombHits > 0) {
      ball.setBomb(ball.bombHits - 1);
      this.scene.explodeAt(brick.x, brick.y, EXPLOSION_RADIUS);
    } else {
      this.scene.hitBrick(brick, 1);
    }
  }

  onBallPaddle(ball, paddle) {
    if (ball.attached || ball.body.velocity.y < 0) return;
    const rel = Phaser.Math.Clamp((ball.x - paddle.x) / paddle.halfWidth, -1, 1);
    const angle = -90 + rel * MAX_BOUNCE_ANGLE;
    ball.launch(angle, this.scene.currentSpeed());
    ball.y = paddle.y - 12 - ball.radius;
    paddle.bump();
    this.scene.onPaddleHit(ball);
  }
}
