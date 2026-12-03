/**
 * Jeu de données local du MODE DÉMO : le code HTML d'un site 100 % fictif (« NeonByte Store »).
 * Il passe par exactement le même pipeline d'analyse (DOMParser + classement) qu'une vraie page.
 */
export const DEMO_URL = 'demo://neonbyte-store.local';

export const DEMO_HTML = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Boutique fictive de matériel rétro-futuriste (jeu de données de démonstration).">
  <meta property="og:title" content="NeonByte Store">
  <title>NeonByte Store — Matériel rétro-futuriste</title>
  <link rel="stylesheet" href="/assets/css/main.css">
  <link rel="icon" href="/favicon.ico">
  <style>body{background:#000}</style>
  <script src="/assets/js/analytics.js"></script>
</head>
<body>
  <header class="site-header">
    <img src="/img/logo-neonbyte.svg" alt="Logo NeonByte">
    <nav aria-label="Menu principal">
      <a href="/">Accueil</a>
      <a href="/claviers">Claviers</a>
      <a href="/ecrans">Écrans CRT</a>
      <a href="/consoles">Consoles</a>
      <a href="/promo">Promotions</a>
      <a href="/contact">Contact</a>
    </nav>
    <form action="/recherche" role="search">
      <input type="search" name="q" placeholder="Rechercher un produit">
      <button type="submit">Rechercher</button>
    </form>
    <a class="btn" href="/panier">Panier (3)</a>
  </header>

  <main>
    <section class="hero" id="hero">
      <h1>Le futur a un goût de rétro</h1>
      <p>Des machines reconditionnées, des néons qui brillent et des claviers qui claquent.</p>
      <a class="btn btn-primary" href="/catalogue">Voir le catalogue</a>
      <button>Regarder la vidéo</button>
      <img src="/img/hero-synthwave.jpg" alt="Coucher de soleil synthwave">
    </section>

    <section id="produits">
      <h2>Produits phares</h2>
      <article class="card">
        <img src="/img/clavier-mecanique.jpg" alt="Clavier mécanique 1987">
        <h3>Clavier mécanique 1987</h3>
        <p>Switches bleus, rétroéclairage cyan, câble spiralé.</p>
        <button>Ajouter au panier</button>
      </article>
      <article class="card">
        <img src="/img/ecran-crt.jpg" alt="Écran CRT 14 pouces">
        <h3>Écran CRT 14 pouces</h3>
        <p>Scanlines authentiques, aucune latence.</p>
        <button>Ajouter au panier</button>
      </article>
      <article class="card">
        <img src="/img/console.jpg" alt="Console 16 bits">
        <h3>Console 16 bits</h3>
        <p>Livrée avec deux manettes et une cartouche.</p>
        <button>Ajouter au panier</button>
      </article>
      <article class="card">
        <img src="/img/souris.jpg" alt="Souris à boule">
        <h3>Souris à boule</h3>
        <p>La précision d'antan, nettoyage de la boule inclus.</p>
        <button>Ajouter au panier</button>
      </article>
    </section>

    <section id="pourquoi">
      <h2>Pourquoi NeonByte ?</h2>
      <p>Chaque appareil est testé pendant 48 heures dans notre atelier.</p>
      <p>Garantie deux ans, pièces détachées disponibles et support par des passionnés.</p>
      <blockquote>« Mon vieux Minitel revit grâce à eux ! » — Camille, cliente fictive</blockquote>
      <svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"></circle></svg>
      <svg viewBox="0 0 10 10"><rect width="8" height="8"></rect></svg>
      <svg viewBox="0 0 10 10"><path d="M0 0L10 10"></path></svg>
    </section>

    <section id="video">
      <h2>L'atelier en vidéo</h2>
      <video src="/media/atelier.mp4" controls></video>
      <table>
        <tr><th>Produit</th><th>Stock</th></tr>
        <tr><td>Claviers</td><td>12</td></tr>
        <tr><td>Écrans</td><td>4</td></tr>
      </table>
    </section>

    <section id="newsletter">
      <h2>Newsletter</h2>
      <p>Recevez nos arrivages avant tout le monde.</p>
      <form action="/newsletter">
        <input type="email" name="email" placeholder="votre@email.fr">
        <select name="frequence"><option>Hebdomadaire</option><option>Mensuelle</option></select>
        <button type="submit">S'abonner</button>
      </form>
    </section>

    <section id="blog">
      <h2>Derniers articles</h2>
      <article>
        <h3>Restaurer un écran cathodique</h3>
        <p>Les étapes clés pour redonner vie à un tube fatigué.</p>
        <a href="/blog/crt">Lire l'article</a>
      </article>
      <article>
        <h3>Histoire des claviers mécaniques</h3>
        <p>Du terminal IBM aux claviers custom d'aujourd'hui.</p>
        <a href="/blog/claviers">Lire l'article</a>
      </article>
    </section>
  </main>

  <aside>
    <h4>Promo du moment</h4>
    <p>-20 % sur les câbles spiralés avec le code NEON20.</p>
    <a href="/promo">J'en profite</a>
  </aside>

  <footer>
    <nav aria-label="Liens légaux">
      <a href="/mentions">Mentions légales</a>
      <a href="/cgv">CGV</a>
      <a href="/confidentialite">Confidentialité</a>
    </nav>
    <p>© 2026 NeonByte Store — site fictif de démonstration.</p>
    <a href="https://example.org/reseau">Réseaux sociaux</a>
    <img src="/img/paiement.svg" alt="Moyens de paiement">
  </footer>
  <script>console.log('tracking');</script>
</body>
</html>`;
