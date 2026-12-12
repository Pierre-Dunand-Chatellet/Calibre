# Calibre : une montre mécanique qui se démonte

Projet visuel pour le portfolio, en **mode « impression forte »** (section 16 du compte rendu Design) : c'est une vitrine, faite pour surprendre.

## L'idée

Une montre en 3D, entièrement dessinée par le code (aucun modèle importé), à la vraie heure. Le défilement la démonte, montre son cœur au ralenti et la remonte. Références : Lando Norris (un seul objet 3D fort), 1X Neo (mise en scène d'un produit), De Morgen 2020 (lettres énormes), Ribbit et Ponpon Mania (un défilement qui raconte).

## Le mécanisme (assets/montre.js)

- Dents : barillet 80, pignon de centre 10, centre 80, pignon 10, moyenne 75, pignon 10, secondes 84, pignon 7, échappement 20.
- Vérifié par calcul sur une heure simulée : centre 1 tour, secondes 60, échappement 720, barillet 1/8, heures 1/12.
- 8 battements par seconde (28 800 par heure).

## Les fichiers

- `index.html` : page de choix provisoire, les 6 versions en images.
- `versions/` : `a-vitrine`, `c-dedans`, `b-bleu`, `b-rose`, `b-turquoise`, `b-creme`. Toutes ont l'arrivée des pièces, le tic-tac et les infos de partage, et sont en `noindex`.
- Version choisie : elle devient `index.html` (chemins `../assets` en `assets`, sans `noindex`, image de partage `apercu.jpg`), et le reste s'en va.

## La version B (versions/b-*.html)

La montre est en pièces à l'ouverture, le titre passe entre elles, et le défilement la remonte : arrivée des pièces (1,7 s), « Chaque dent compte », « Tic tac » (ralenti 25 fois), puis la montre montée, à l'heure, qu'on fait tourner.

- Couleurs : bleu cobalt `oklch(.47 .2 258)`, crème, montre noire et or. Le bleu est l'opposé du doré : les rouages ressortent.
- Polices : Anton (titres), Schibsted Grotesk (texte).
- Le titre HTML s'affiche tout de suite, celui de la scène le remplace quand la 3D est prête.
- Son coupé par défaut, bouton « Activer le son » : un claquement par battement, plus grave au ralenti.
- Appareil lent : le nombre de pixels dessinés baisse tout seul.

## Historique des choix (12/12/2026)

Trois propositions : A (la vitrine, fond clair), B (l'éclaté, orange), C (dedans, nuit). Pierre a choisi B, sans l'orange ; six couleurs comparées, bleu mis en attendant. Il a ensuite voulu comparer lui-même, d'où la page de choix. Choix à faire.

## À tenir

- Mouvement réduit : plans fixes et fondus, un tic par seconde, bouton « Lancer les animations » (choix gardé dans le navigateur).
- Texte à 16 px au moins et jamais posé sur une zone chargée ; un seul h1 ; tout au clavier (flèches pour tourner la montre).
- Pas de traceur, pas de ressource externe.
