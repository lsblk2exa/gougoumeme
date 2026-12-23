# Gougou — refonte du 18 décembre 2026

La branche `refonte-astra` contient la refonte du site, le nouveau logo et les personnages
originaux. Aucun déploiement en production ni fusion dans `main`.

## Ce qui change

- **Connexion et navigation** : le pseudo reste le seul champ.
  Les fenêtres reprennent les barres de titre Windows 98, les biseaux rose et cyan et les ombres
  franches, sur un fond mauve en zigzag. Depuis le 22 décembre, plus rien n’est en pixel :
  texte en M PLUS Rounded 1c, codes et chronos en M PLUS 1 Code, dessins en aplats lissés.
  Les boutons ont des états de survol, de pression, de focus clavier et de chargement.
- **Jeu** : accueil illustré, salon, réglages, création, attente, votes, révélations et podium.
  Le chrono et sa barre de progression restent visibles pendant la création sur téléphone.
  Un nouveau tirage invalide l’image précédente, même si son chargement se termine en retard.
- **Memes** : galerie, aperçu, filtres, bibliothèque de templates et studio libre.
  Les sélecteurs de police et de couleur se placent dans l’écran. Sur une image panoramique,
  le texte tient compte de la hauteur des lignes et des poignées de redimensionnement.
- **Watch2gether** : accueil cinéma, lecteur, recherche, liste des membres, file et chat.
  Sur ordinateur, les commandes tiennent à côté du lecteur. Sur téléphone, elles passent
  sous la vidéo. Les libellés accessibles suivent la lecture, la pause et le son.
- **Administration, crédits et 404** : modération adaptée aux petits écrans et toujours masquée
  sur le site ordinaire, portraits des compagnons, présentation de Tika, retour automatique
  depuis la 404. Les crédits des polices, des fournisseurs de templates et de SponsorBlock restent présents.

Le serveur, les protocoles de jeu et de synchronisation vidéo et le déploiement n’ont pas changé.
Les premiers commits de la refonte sont `feb3393` (graphismes et générateurs) et `7e94e2a`
(interface et animations).

## Écriture

- Tutoie, avec une seule idée par texte et l’apostrophe ’.
- Présente un jeu en une phrase de dix mots au plus.
- Garde seulement les aides indispensables (huit mots) et les confirmations.
- Trois mots par commande, cinq par statut hors pseudo, seize caractères par titre de fenêtre.
- Une erreur dit ce qui s’est passé, puis quoi faire (dix mots). Un compteur dit ce qu’il compte.
- Réserve « … » aux opérations en cours.

## Thèmes

`theme.js` s’exécute dans le `head`, avant les feuilles de style. Le site suit l’appareil
en direct. Le bouton indique le thème de destination et ne retient, sous `theme`, qu’un
choix contraire au réglage de l’appareil (`clair` ou `sombre`) : y revenir efface la clé et
le site suit de nouveau. Les autres onglets et PokéClicker écoutent `storage`. Si le stockage
est bloqué, le choix reste valable sur la page.
Sur PokéClicker, `data-gougou` ne vise que notre étiquette et nos fenêtres.

- Couleur : nommer son rôle dans `:root`, donner sa valeur de nuit dans
  `:root[data-theme=sombre]`, puis utiliser `var(--nom)` dans la règle commune.
  Distinguer le texte sur un aplat vif (`--on-color`) du texte sur une fenêtre (`--ink`).
  Vérifier aussi les contrôles au clavier, les messages d’erreur et les SVG intégrés.
- Dessin : garder le cadrage de jour dans `design/desktop.py`. Pour une scène de `SCENES`,
  accepter `night=False` et placer la lune avec `sky(..., moon=(x, y, échelle))` en mode nuit.
  Déclarer les deux URL (`nom.svg`, `nom-nuit.svg`) dans une même variable CSS : seule la
  version affichée est chargée. Exécuter `python3 design/desktop.py` pour produire les SVG
  et mettre à jour les URL. Ajouter les icônes en fin de planche, par pas de 20 px.
- Spectacle : déclarer les couleurs de décor dans `show.css` et leurs noms dans `palette()`
  de `atelier.js`. Lire `Atelier.paint` au dessin, pas avant le début du plan. L’événement
  `gougou:theme` renouvelle les aplats sans rejouer la scène. Les personnages, le logo,
  les illustrations du joueur et le canevas d’export gardent leurs propres couleurs.

## Jeux à deux

L’accueil de Jeu propose les memes, les échecs, la bataille navale, pierre-papier-ciseaux et
pile ou face, contre l’ordi ou dans un salon à code (`/?duel=CODE`). Un même champ accepte
les codes de tous les jeux : le serveur répond quel jeu correspond.

- **Règles** : `app/public/duel-rules.js` et `app/public/chess.js` tournent des deux côtés.
  Le serveur arbitre les salons ; la page arbitre seule les parties contre l’ordi.
  L’état est du JSON, `view()` retire ce que l’adversaire ne doit pas voir.
- **Salons** : `app/duel.js`, messages `d:*` sur le WebSocket commun, en mémoire. Une place
  est gardée deux minutes après une coupure. La revanche demande l’accord des deux et inverse
  les Blancs ou le premier tour. Le tirage de la pièce utilise `crypto.randomInt`.
- **Ordi** : aux échecs, recherche alpha-bêta dans `chess-worker.js` (1,4 s au plus en
  Difficile). À la bataille navale, carte de probabilités, sans accès à ta flotte.
  La partie en cours survit à un rechargement grâce à `sessionStorage`.
- **Spectacle** : sur `animations-astra`, `app/public/atelier.js` dessine les scènes dans
  la fenêtre du jeu selon le temps écoulé, indépendamment de la fréquence de l’écran.
  `fx.js` libère les calques, animations et minuteries de chaque scène. Un appui ne coupe
  pas ses 450 premières millisecondes, pour absorber le double-clic sans bloquer les boutons.
  Échap fonctionne dès la première image. Une riposte ou une finale a son propre délai.
  `duel.js` présente les états un par un : `reveal()` affiche le plateau, `tell()` le score.
  Couper le dernier coup affiche le bon état puis laisse jouer la finale. Quitter, masquer
  l’onglet ou réduire les animations ne met pas de scènes en attente.
  - `show.js` : l’éclair part des poings, puis le VS s’ouvre au-dessus des visages. Le cadre
    s’élargit pour le saut du vainqueur. Les phrases du bas font au moins 17 px CSS, sur
    deux lignes si nécessaire. Défaite sous le parapluie, réconciliation en cas de nul.
  - `moves.js` : six allures et prises, coups spéciaux, échec et mat. La caméra centre le roi
    sous la herse, en découvrant les remparts si elle dépasse le bord de l’échiquier.
  - `sea.js` : suivi de l’obus, impact, cassure et naufrage. Les cinq profils de
    `design/flotte.py` sont visibles sur sa propre flotte et lors d’un naufrage. Un simple
    « touché » adverse utilise uniquement `hullUnknown`.
  - `hands.js` : ouverture des mains, puis gros plan sur le choc entre les signes, encadré
    par les réactions des compagnons. `coin.js` : lancer, orbite et rebond avant la révélation.
  - `meme-show.js` : rideau de 0,98 s pendant le chargement, rose et or pour la dernière
    manche, décompte près du texte, envoi, vote et note. À partir de 4/5, les confettis
    contournent l’image. Sur le podium, les marches montent avant la révélation des premiers ;
    les ex æquo ont le même rang dans le tableau et sur les marches.
- **Tests** : `cd app && node --test`, lancé aussi par GitHub Actions. Les comptages de
  positions d’échecs viennent de chessprogramming.org.

## Notes

La branche `notes` ajoute `#notes` à côté de Jeu, Memes et Watch2gether. Une page Markdown
unique permet de chercher un lien et de réordonner les rubriques sans ouvrir plusieurs fiches.
Les titres de niveaux 1 à 3 forment le sommaire de `notes.exe`, affiché à gauche sur ordinateur
et repliable sur téléphone. La date de modification s’affiche dans l’heure locale du lecteur.

- **Lecture** : toute session connectée peut lire la page et ses images. Le serveur envoie
  `notes:changed` sur le WebSocket existant ; les lecteurs de l’onglet actif rechargent le texte.
  La page est aussi relue à l’ouverture de l’onglet et à la reconnexion du socket.
- **Édition** : les outils n’apparaissent que pour une session admin. L’aperçu suit la saisie
  à droite ou dans l’onglet Aperçu sur mobile. `Ctrl+S` ou `Cmd+S` enregistre. Quitter avec
  des modifications déclenche un avertissement. Une révision dépassée renvoie `409` sans
  remplacer le brouillon : le copier avant de reprendre la dernière version.
- **Stockage** : `app/db.js` initialise `notes` (une ligne, 100 000 caractères maximum côté API)
  et `note_images` (BYTEA). `PUT /api/notes` et `POST /api/notes/images` passent par `auth` et
  `admin`, en plus du contrôle d’origine du site. Import, dépôt et collage insèrent une URL
  privée `/n/…` après validation du format et de la signature (PNG, JPEG, GIF, WebP ; 8 Mo max).
  L’import écrit immédiatement en base ; annuler le texte ne supprime pas l’image.
- **Rendu** : `app/public/notes.js` charge Marked et DOMPurify depuis l’application, sans CDN.
  Lecture et aperçu ignorent le HTML brut, filtrent les balises, les attributs et les URL.
  Les liens externes s’ouvrent avec `noopener noreferrer`. Seule la directive `img-src` de la
  CSP a été élargie pour les images HTTPS, chargées sans référent par le navigateur.

Essais locaux sur l’image Docker Node 22 avec PostgreSQL 17 jetable : contrôle par `curl`
des réponses `401` sans session, `403` pour les deux écritures sans droits ou avec une origine
étrangère, y compris deux sessions de même pseudo. Vérification du contenu binaire après import,
des limites et des conflits de version. Dans Chromium : connexion admin par le chemin local,
barre d’outils, trois modes d’import, image HTTPS, raccourci, avertissements et mise à jour des
lecteurs. Aucun script, gestionnaire `onerror` ou lien `javascript:` / `data:` actif en aperçu,
en lecture ou après rechargement. Contrôle de la disposition de 320 à 1860 px, mobile émulé.

Captures hors dépôt : `notes-{vide,lecture,edition,image}-{desktop,mobile}.png`,
`notes-apercu-mobile.png` et `notes-sommaire-mobile.png`.

## Logo

Sur `logo-elfe`, le lettrage du logo est **lsblk2exa**. Le site, ses titres et ses textes
restent « gougou ». Le chat rose reste un compagnon de curseur.

- **Portrait** : `design/elfe.py` trace le profil gauche dans `mascot.svg` (800 × 800).
  La tête, les cheveux et le regard restent ceux de `7631a3d` : paupière basse sur l’iris
  gris clair (`#d6d6d6`), petite pupille noire sans reflet. Le rose (`#ff84c7`) est réservé
  à la boucle d’oreille. Les références `logo-elfe-profil-ref.jpg` et `style-aplat-ref.png`
  restent en local dans `design/ref/`, hors du générateur.
- **Buste** : un filet blanc suit le bord du col roulé et le devant du pull. Les plis
  s’affinent vers la nuque. La couture de la manche rejoint l’épaule puis suit la pente
  du dos sous les cheveux. Le bas du cadre coupe le buste sans les deux arcs isolés.
  En superposition, la signature et le numéro 404 occupent l’espace noir à gauche du col
  pour laisser les plis visibles.
- **Exports** : dans `app/public/logo/`, `elfe-profil-noir.svg` est identique à `mascot.svg`.
  `elfe-profil-transparent.svg` remplace le fond par une silhouette noire qui suit le vêtement
  et les mèches. Chaque version existe aussi en PNG de 512, 1024 et 2048 px.
- **Navigation** : `design/logo.py` associe un profil simplifié au lettrage vectoriel de
  `wordmark.svg`. Les neuf caractères sont tracés sans police externe. `logo.svg` s’affiche
  à 284 × 64 ou 142 × 32 px ; `logo.png` mesure 568 × 128 px. Le portrait et la signature
  restent séparés à la connexion et dans les crédits. La 404 conserve son numéro.
- **Icônes** : à 16 px, `mini.svg` (barres de titre) et `favicon.svg` gardent une seule
  mèche devant la joue, un trait de cils, l’oreille effilée et la goutte rose. Les entrées
  32 et 48 px de `app/public/favicon.ico` reprennent le buste de la barre de navigation ;
  celle de 16 px reprend `favicon.svg`. `favicon-32.png` est identique à l’entrée 32 px.
  `apple-touch-icon.png` reprend le grand portrait sur noir à 180 × 180 px.
- **Rendu** : les PNG et l’ICO sont suréchantillonnés avec CairoSVG, puis réduits avec
  Lanczos. Les images du logo et le pseudo-élément qui affiche `--app-icon` utilisent
  un lissage normal, comme le reste du site.

Depuis la racine, avec Python 3, Pillow et CairoSVG (bibliothèque système Cairo) :

```sh
python3 design/logo.py --preview --export "$TMPDIR/logo-elfe-export"
```

Sans options, le script régénère `app/public/logo/` et `app/public/favicon.ico`.
`--preview` écrit `gougou-logo-preview.png` dans le répertoire temporaire de Python.
`--export` copie les deux SVG et les six PNG `elfe-profil-*` dans le dossier indiqué.
Aucune dépendance côté serveur.

Vérifications locales : régénération à l’identique, contrôle de la découpe des trois PNG
transparents et comparaison des entrées ICO avec les rendus SVG. Aucun dégradé, attribut
d’opacité ou `crispEdges` dans les SVG. Par rapport à `7631a3d`, les 1360 premières lignes
des deux portraits de 2048 px sont identiques, tout comme les petites icônes et le logo
de navigation. L’icône Apple reprend le nouveau buste.

`node --check` sur les neuf fichiers JavaScript. Dans Chromium : connexion par pseudo,
retour de la 404 et contrôle du placement de la signature et du numéro sur huit formats.
Aucun chevauchement ni débordement de la barre de navigation à 130 largeurs de 320 à
1860 px avec un pseudo de 24 caractères.

Captures du logo hors dépôt :

- `logo-elfe-torse-avant-apres.png` : gros plans du buste avant et après sur noir et sur blanc.
- `logo-elfe-comparaison.png` : référence, portrait, déclinaisons, œil à ×4, favicons à
  taille réelle et à ×4, puis détails vectoriels.
- `logo-elfe-transparent.png` : portrait sur blanc, rose `#ff84c7`, damier et bleu nuit `#0b1230`.
- `logo-elfe-{connexion,topbar,jeu,404,credits,cinema,notes}-{desktop,mobile}.png`.

## Personnages et animations

Les 43 anciens ensembles de curseurs et les deux planches de Kotone ont été retirés.
Gougou, le chat rose, est accompagné de sept filles chibi : Suzu, Menthe, Prune, Miel,
Neige, Cacao et Lune. Un compagnon est tiré au sort à chaque visite. Un clic sur son
portrait à côté du pseudo permet de passer au suivant.

Chaque compagnon a 13 animations de six images, avec point actif et durée par image dans
`app/public/cursors/manifest.json` :

- Pointeur normal, lien, sélection de texte, attente et progression.
- Prise, glisser, action interdite et déplacement.
- Redimensionnement horizontal, vertical et dans les deux diagonales.

`mascot.js` anime uniquement le geste survolé. Le personnage bouge, pas l’outil : les
coordonnées `hx`, `hy`, la taille de 48 px et la densité 2× sont conservées. Les 104
combinaisons ont été vérifiées dans les WebP et les variables CSS (quatre à six poses
distinctes). Pas de minuterie en arrière-plan ni en mouvement réduit. Les appareils
uniquement tactiles gardent le pointeur natif.

**Tika** est un pantin vectoriel (`tika.js`, `sprites/horloge.js`), y compris dans les
crédits. Elle retourne le sablier, marche, regarde autour d’elle, trébuche, le ramasse,
se repose, sprinte sous dix secondes et fête le résultat. Le verre, son contour et le
sable tournent autour du même pivot. `design/tika.py` calcule la hauteur correspondant
à chaque pourcentage d’aire de l’ampoule. Le temps restant vient du même chrono que
la barre ; une reconnexion en création conserve la durée prévue pour la manche.
`IntersectionObserver` arrête le dessin hors champ. En mouvement réduit, le chrono
met à jour le sable sans animer le personnage.

**La scène de `memes.exe`** (`design/joueuse.py`) montre l’elfe de trois quarts, d’après
`logo-elfe-ref.jpg` (en local dans `design/ref/`). Elle joue sans ciller, Suzu lui tend un
meme, Menthe jubile. Les mêmes tracés servent le jour et la nuit : `DAY` et `NIGHT` donnent
les couleurs, `lights()` les lumières du ciel. Certaines largeurs rognent 135 unités en haut
et en bas, et la page fait scintiller deux étoiles autour de (375, 280) et (1385, 185) :
laisser ces endroits sans rien d’important.

### Régénérer les graphismes

Depuis la racine du dépôt, avec Python 3, Pillow et CairoSVG. `design/trait.py` fournit
l’encre et les formes communes. `casting.py` exporte les curseurs, `theatre.py` assemble
les pantins, navires et accessoires dans `sprites/traits.js`. `desktop.py` exporte les décors,
dont la scène de `joueuse.py`. Avec `casting.py`, il réécrit aussi les empreintes des images
dans le CSS. Les fichiers produits sont versionnés : le serveur n’a pas besoin de Python.

```sh
python3 design/casting.py --preview "$TMPDIR/astra-shots"
python3 design/theatre.py
python3 design/tika.py
python3 design/desktop.py --preview "$TMPDIR/astra-shots"
```

Définir `TMPDIR` sur un répertoire de travail accessible en écriture, ou omettre `--preview`
et son argument. La régénération locale n’a produit aucune différence avec les fichiers versionnés.

## Vérifications des animations

- Chromium, 1366 × 768, 1920 × 1080 et 390 × 844 émulé. Double appui à 130 ms à la
  souris et au toucher sur le lancement, la main et le tir. Coupure du dernier coup puis
  de la finale dans les quatre duels. Mat sur un bord, dans un coin et au centre.
- Sans capture ni ralenti, sur le VS, le mat suivi de la finale, le naufrage suivi de
  la riposte et le chifoumi : médiane 16,7 ms, pire 95e centile 27,9 ms. Le sablier a
  été contrôlé du plein au vide, après défilement, onglet masqué et mouvement réduit.
- Salon de memes avec un robot, deux manches, envois, notes de 2/5, 4/5 et 5/5 et podium.
  Le podium à trois et les égalités ont aussi été rejoués à partir d’états de test.
- Les films `final-*.mp4` et les planches `final-*.png` restent hors dépôt. La planche
  `final-navires.png` compare les profils avant, pendant et après la cassure.

## Vérifications locales de la refonte initiale

- **Partie complète sur l’image Docker** : salon `JJWS`, deux navigateurs Chrome dont un en
  émulation tactile, deux bots WebSocket, deux manches de 30 secondes. Nouveau tirage, envoi
  manuel et à l’échéance, votes, impossibilité de voter pour soi, révélations, podium et retour
  au salon validés. PostgreSQL et la galerie ont confirmé huit memes. Les deux clients affichaient
  les mêmes scores : Nina et Suzu 28 points, Astra et Miel 26. Les huit animations de Tika ont été observées.
- **Sablier** : lecture des pixels du canevas à cinq niveaux de remplissage. Les deux ampoules
  passent de 23 et 0 grains à 12 et 11 à mi-temps, puis à 0 et 23 en fin de phase.
- **Studio et galerie** : import, recherche, choix du template, déplacement, redimensionnement,
  police, couleurs, sauvegarde, filtre personnel et export JPEG. Sur un panorama de 1066 × 600,
  l’export correspond au rendu sans guides et les guides réapparaissent dans l’éditeur.
- **Administration isolée** : vérification des droits, recherche, sélection multiple, suppression
  et déconnexion. Affichage contrôlé de 320 à 1366 pixels de large.
- **Watch2gether à deux clients** : recherche YouTube avec 20 résultats, chat, lecture, son, pause,
  file, passage automatique au MP4 suivant et réglages SponsorBlock partagés. Le saut de 0:55
  à 2:13 puis le bouton « Revoir » ont été observés. Voir la réserve sur YouTube ci-dessous.
- **Synchronisation MP4** : sur 272 comparaisons pendant la lecture, l’écart absolu médian était
  de 67 ms. Les positions des deux clients ont été comparées au même instant par interpolation.
  Cette mesure locale n’est pas une garantie de performance sur Internet.
- **Affichage** : tests sur ordinateur à 1366 × 650, 1400 × 900 et 1860 × 940. Le lecteur mobile
  a été mesuré à 320, 360, 375, 390 et 412 pixels de large sans débordement horizontal.
- **Construction** : `node --check` sur les huit fichiers JavaScript, y compris dans l’image
  Node 22, compilation des scripts Python, `git diff --check` et `docker build -t gougoumeme:astra app`
  réussis. L’image a démarré avec PostgreSQL 17 jetable et a passé son contrôle de santé.
  Les serveurs, conteneurs et le réseau dédiés aux essais ont été arrêtés ou supprimés.

## Captures et mesures

Aperçu de la refonte initiale : `apercu-refonte.png`. Les 93 PNG se trouvent hors du dépôt.
Voici les fichiers à ouvrir en priorité :

| Écran | Fichiers |
| --- | --- |
| Graphismes | `casting.png`, `curseurs.png`, `tika.png`, `tika-detail.png`, `decors.png` |
| Connexion et accueil | `auth.png`, `auth-mobile.png`, `jeu.png`, `jeu-mobile.png` |
| Salon et création | `salon.png`, `salon-mobile.png`, `creation-compact.png`, `creation-320.png`, `panique.png` |
| Votes et résultats | `vote.png`, `vote-mobile-2.png`, `revelation.png`, `manche-1.png`, `podium.png`, `podium-mobile.png` |
| Galerie et studio | `galerie.png`, `galerie-mobile.png`, `templates-mobile.png`, `studio-texte-large.png`, `studio-texte-mobile.png` |
| Vidéo | `watch-accueil.png`, `watch-docker-compact.png`, `watch-docker-mobile.png`, `watch-320-lecture.png`, `recherche.png` |
| SponsorBlock | `sponsorblock.png`, `saut-mobile.png`, `revoir-mobile.png` |
| Administration | `admin-connexion.png`, `admin.png`, `admin-mobile.png` |
| Pages annexes | `credits.png`, `credits-mobile.png`, `404.png`, `404-mobile.png` |

Traces dans le même dossier : `partie.json`, `curseurs-css.json`, `desktop.json`, `mobile.json`
et `youtube.json`. Ce répertoire de cache est temporaire ; les captures ne sont pas publiées sur GitHub.

## Limites et suites

- **YouTube** : la reprise après un saut SponsorBlock n’est pas fiable à chaque essai. Un lecteur a
  signalé l’erreur 5. Lors d’un autre essai, « Revoir » a bien ramené l’horloge des deux clients
  vers 0:56 et la lecture a repris sur mobile, mais le lecteur de bureau chargeait encore au moment
  de la pause. La reprise simultanée sur les deux appareils reste à confirmer.
- Les essais mobiles ont utilisé l’émulation tactile de Chrome, pas un téléphone physique ni Safari.
  Sur petit écran, la création, le podium et les panneaux sous la vidéo défilent verticalement.
- Aucune validation en production ni fusion dans `main` n’a été effectuée.
