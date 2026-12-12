# Calibre : une montre mécanique qui se démonte

Projet visuel pour le portfolio, en **mode « impression forte »** (section 16 du compte rendu Design) : c'est une vitrine, faite pour surprendre.

## L'idée

Une montre en 3D, entièrement dessinée par le code (aucun modèle importé), à la vraie heure. Le défilement la démonte, montre son cœur au ralenti et la remonte. Références : Lando Norris (un seul objet 3D fort), 1X Neo (mise en scène d'un produit), De Morgen 2020 (lettres énormes), Ribbit et Ponpon Mania (un défilement qui raconte).

## Le mécanisme (assets/montre.js)

- Dents : barillet 80, pignon de centre 10, centre 80, pignon 10, moyenne 75, pignon 10, secondes 84, pignon 7, échappement 20.
- Vérifié par calcul sur une heure simulée : centre 1 tour, secondes 60, échappement 720, barillet 1/8, heures 1/12.
- 8 battements par seconde (28 800 par heure).

## La page (index.html)

Choix de Pierre le 12/12/2026 : l'ouverture de la version A, le détail des pièces de la version C, le fond rose pâle.

1. Ouverture : la montre fait le I de CALIBRE, ses pièces arrivent en 1,7 s.
2. 36 pièces : la montre éclatée.
3. Le barillet, l'échappement (ralenti 25 fois), le balancier : gros plans, texte sur un cartel de la couleur du fond.
4. Remontée, à l'heure : on la fait tourner à la souris, au doigt ou aux flèches.

- Couleurs : rose pâle `oklch(.88 .055 10)`, encre prune `oklch(.24 .06 10)` (contraste 11,4), bracelet rouge, spiral et vis bleus.
- Polices : Big Shoulders (titres), Archivo (texte).
- Lampe à droite et en face : placée à gauche, elle brûlait la platine en blanc sur « L'échappement ».
- Appareil lent : le nombre de pixels dessinés baisse tout seul.
- `commun.css` et `scene.js` portent un `?v=` : le changer à chaque modification (cache de 7 jours sur le serveur).

## Historique (12/12/2026)

Trois propositions : A (vitrine), B (l'éclaté), C (dedans), puis six versions à comparer avec une page de choix (commit 5ed02d0). Ensuite le mélange A + C, en turquoise (commit 2b5c098) puis en rose pâle après comparaison, sans le son ni le bouton d'arrêt des animations (demande de Pierre).

## À tenir

- Mouvement réduit : plans fixes et fondus. Seulement dans ce cas, un bouton « Lancer les animations », qui disparaît après le clic.
- Texte à 16 px au moins et jamais posé sur une zone chargée ; un seul h1 ; tout au clavier.
- Pas de traceur, pas de ressource externe.
