# WEBSITE DESTROYER – Break the Web!

> Défi UPPA – Département Informatique · Interprétation originale du casse-briques.

Le joueur saisit l'adresse d'un **vrai site web**. Le code HTML de la page est récupéré par une API REST,
analysé dans le navigateur, et **chaque élément réel** (titres, liens, images, boutons, paragraphes,
cartes, sections, formulaires, composants, balises du `<head>`) devient une brique. Les briques sont
disposées comme un *wireframe* de la page, dans l'ordre du document, et les niveaux suivent la
structure du site : **en-tête & navigation → contenu → pied de page → coulisses (`<head>` & scripts)**.

Seule la **représentation** du site est détruite : le site distant n'est jamais modifié.

---

## Démarrage rapide

Prérequis : **Node.js ≥ 18.17** (testé avec Node 24).

```bash
npm install        # installation des dépendances
npm run dev        # serveur de développement : http://localhost:5173 (API /api/analyze incluse)
npm run build      # compilation de production dans dist/
npm run preview    # prévisualise le build (API incluse)
npm test           # tests unitaires du service d'analyse (robots.txt, validation d'URL, SSRF)
```

## Fonctionnalités

| Domaine | Détails |
|---|---|
| **Accueil** | Logo néon animé (glitch), briques HTML qui explosent en boucle, partie jouée par une IA en arrière-plan, boutons JOUER / COMMENT JOUER / PARAMÈTRES |
| **Sources de données** | 1) site réel via l'API · 2) **mode démo** (HTML local d'un site fictif, clairement signalé) · 3) **auto-destruction** (le DOM de la page du jeu) |
| **Analyse** | `DOMParser` (aucun script de la page exécuté), éléments cachés ignorés, 11 catégories, échantillonnage proportionnel pour les très grosses pages, fragmentation du vrai texte pour les très petites pages |
| **Briques** | Catégorie, couleur, points, résistance (PV), largeur, étiquette `<tag> contenu réel`, comportement de destruction propre (onde de choc, glitch RVB, pixels, lettres qui tombent, pliage, réaction en chaîne…) |
| **Gameplay** | Balle physique (Arcade), raquette clavier/souris/tactile, angle de rebond contrôlé, vies, score, combos multiplicateurs, plusieurs niveaux, accélération progressive |
| **Bonus** | MULTIBALL, LASER, EXPLOSION, SLOW MOTION, EXTRA LIFE |
| **Tableau de bord** | Source, HTTP, taille, temps, robots.txt, éléments détectés/représentés, briques restantes/détruites, % de destruction, points, répartition par catégorie, journal des suppressions en direct |
| **Fin de partie** | Victoire ou défaite, score final, % de destruction, éléments supprimés de la représentation, record par site, REJOUER / NOUVEAU SITE |
| **Son** | Effets et musique synthwave **générés en Web Audio** (aucun fichier audio) |
| **Paramètres** | Volume, musique, difficulté, qualité des effets, étiquettes HTML sur les briques (sauvegardés en localStorage) |

### Commandes

- `←` `→` ou `Q` `D` / `A` `D` : déplacer la raquette · souris ou doigt : la raquette suit le pointeur
- `Espace`, clic ou tap : lancer la balle · `P` ou `Échap` : pause

## Éthique et sécurité de la récupération

Le navigateur ne peut pas lire une page d'un autre domaine (CORS). Plutôt que de contourner cette
protection, une **fonction serveur** dédiée (`GET /api/analyze?url=…`) récupère la page :

- **robots.txt respecté** (RFC 9309, groupe `WebsiteDestroyerBot` puis `*`, jokers `*`/`$`), y compris après redirection ;
- **protection SSRF** : refus des adresses privées/locales/métadonnées cloud, vérifiées à **chaque** redirection, ports 80/443 uniquement ;
- User-Agent explicite, délai maximal de 14 s, taille maximale de 2 Mo, type `text/html` exigé ;
- aucune exécution de code distant : le HTML est analysé par `DOMParser`, et tout texte issu d'un site est inséré via `textContent` (jamais `innerHTML`).

Si l'API refuse (robots.txt, site injoignable…), le jeu **ne tente aucun contournement** et propose le mode démo.
Si l'API n'est pas déployée (hébergement purement statique), le jeu tente une lecture directe **uniquement si le site l'autorise via CORS**.

## Architecture

```
api/analyze.js                 Fonction serverless Vercel
netlify/functions/analyze.mjs  Fonction Netlify (route /api/analyze)
server/
  analyzeHandler.js            Logique HTTP commune (Vite dev/preview, Vercel, Netlify)
  pageFetcher.js               Récupération sécurisée (SSRF, redirections, taille, délai, charset)
  robots.js                    Parseur robots.txt
src/
  main.js                      Orchestration UI <-> moteur (EventBus)
  config/categories.js         Catalogue des catégories de briques
  data/demoSite.js             Jeu de données local du mode démo
  services/
    WebsiteAnalyzer.js         Appel API + analyse DOM + classement
    DataService.js             Sources de données, échantillonnage, briques, groupes de niveaux
    SettingsService.js         Paramètres et records (localStorage)
  components/                  Interface DOM : écrans, HUD, tableau de bord, modales
  game/
    createGame.js              Configuration Phaser
    EventBus.js                Communication moteur -> interface
    constants.js               Difficultés, bonus
    audio/SoundSystem.js       Sons et musique Web Audio
    scenes/                    BootScene, MenuScene, GameScene, EndScene
    objects/                   Ball, Paddle, Brick
    systems/                   Collision, Score, Bonus, Effects, Stats, LevelBuilder
  styles/main.css              Direction artistique néon, responsive
tests/server.test.js           Tests unitaires (node --test)
```

Séparation claire : le moteur Phaser ne touche jamais au DOM ; il publie des événements
(`hud`, `stats`, `log`, `level`, `game-end`) que l'interface affiche.

## Déploiement

### Vercel (recommandé)

1. Pousser le projet sur GitHub.
2. Sur [vercel.com](https://vercel.com) : *Add New → Project* → importer le dépôt.
3. Vercel détecte Vite grâce à `vercel.json` (build `npm run build`, sortie `dist/`) et déploie
   automatiquement `api/analyze.js` comme fonction serverless.

Ou en ligne de commande :

```bash
npm i -g vercel
vercel          # déploiement de prévisualisation
vercel --prod   # mise en production
```

### Netlify

1. *Add new site → Import an existing project* → choisir le dépôt.
2. `netlify.toml` configure tout : build `npm run build`, publication `dist/`, fonctions dans
   `netlify/functions` (la fonction est exposée sur `/api/analyze`).

Ou en ligne de commande :

```bash
npm i -g netlify-cli
netlify deploy           # prévisualisation
netlify deploy --prod    # production
```

### Hébergement statique seul

`dist/` fonctionne sur n'importe quel hébergeur statique : le mode démo, l'auto-destruction et les sites
qui autorisent CORS restent jouables ; l'analyse de sites arbitraires nécessite la fonction serveur.

## Limites connues

- Les sites entièrement générés en JavaScript (SPA) renvoient peu de HTML : peu de briques (le jeu le signale).
- Les pages très volumineuses sont échantillonnées (240 éléments max., proportions respectées) ; le tableau de bord indique le total réellement détecté.
- La vérification DNS anti-SSRF est faite avant chaque requête ; une attaque de type *DNS rebinding* très ciblée reste théoriquement possible (risque faible pour une API publique sans secret).
