# Calibre : une montre mécanique qui se démonte

Projet visuel pour le portfolio, en **mode « impression forte »** (section 16 du compte rendu Design) : c'est une vitrine, faite pour surprendre.

## L'idée

Une montre en 3D, entièrement dessinée par le code (aucun modèle importé), à la vraie heure. Le défilement la démonte, montre son cœur au ralenti et la remonte. Références : Lando Norris (un seul objet 3D fort), 1X Neo (mise en scène d'un produit), De Morgen 2020 (lettres énormes), Ribbit et Ponpon Mania (un défilement qui raconte).

## Le mécanisme (assets/montre.js)

- Dents : barillet 80, pignon de centre 10, centre 80, pignon 10, moyenne 75, pignon 10, secondes 84, pignon 7, échappement 20.
- Vérifié par calcul sur une heure simulée : centre 1 tour, secondes 60, échappement 720, barillet 1/8, heures 1/12.
- 8 battements par seconde (28 800 par heure).

## Trois propositions (12/12/2026), choix à faire

- A, la vitrine : fond clair, la montre et son bracelet rouge forment le I de CALIBRE. Le défilement démonte.
- B, l'éclaté : fond orange, montre noire et or déjà en pièces, le titre passe entre elles. Le défilement remonte.
- C, dedans : nuit, caméra au milieu des rouages, visite pièce par pièce, puis on sort de la montre.

## À tenir

- Mouvement réduit : plans fixes et fondus, un tic par seconde, bouton « Lancer les animations » (choix gardé dans le navigateur).
- Texte à 16 px au moins et jamais posé sur une zone chargée ; un seul h1 ; tout au clavier (flèches pour tourner la montre).
- Pas de traceur, pas de ressource externe.
