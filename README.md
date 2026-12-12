# Calibre

Une montre mécanique géante en 3D, entièrement dessinée par le code et à la vraie heure. En défilant, elle se démonte en 36 pièces, puis on voit de près le barillet, l'échappement et le balancier. À la fin, on la fait tourner à la souris, au doigt ou au clavier.

![La montre de Calibre sur fond rose pâle](assets/apercu.jpg)

En ligne : https://dunandchatellet.fr/calibre/

- HTML, CSS et JavaScript sans outil de construction, avec [Three.js](https://threejs.org) 0.187 (licence MIT, `assets/three/LICENSE`).
- `assets/montre.js` dessine les pièces et calcule le rouage, `assets/scene.js` pilote la caméra avec le défilement. Aucun modèle 3D importé.
- Si le visiteur demande moins d'animations, la page montre des plans fixes, avec un bouton pour les lancer.
- Polices Big Shoulders et Archivo (licence OFL).

Pour l'essayer en local : `python -m http.server` dans ce dossier, puis http://localhost:8000.

Codé avec l'IA, idée et choix de Pierre Dunand-Chatellet.
