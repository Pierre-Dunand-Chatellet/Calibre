// La montre : géométrie, rouage et heure. Unités en millimètres, cadran vers +z, 12 h vers +y.
import * as THREE from './three/three.module.js';

const TAU = Math.PI * 2;

// Le rouage. Dents choisies pour que les rapports tombent juste :
// centre 1 tour/h, secondes 1 tour/min (80/10 x 75/10 = 60), échappement 12 tours/min (84/7).
export const DENTS = { barillet: 80, pCentre: 10, centre: 80, pMoyenne: 10, moyenne: 75, pSeconde: 10, seconde: 84, pAncre: 7, ancre: 20 };
export const BATTEMENTS = 8; // par seconde, soit 28 800 par heure

const M = { barillet: .17, centre: .13, moyenne: .12, seconde: .09 };
const entraxe = (a, b, m) => (a + b) * m / 2;
const polaire = (o, d, deg) => [o[0] + d * Math.cos(deg * Math.PI / 180), o[1] + d * Math.sin(deg * Math.PI / 180)];
const C = [0, 0];
const BARILLET = polaire(C, entraxe(80, 10, M.barillet), 125);
const SECONDE = [8.2, 0];
const MOYENNE = (() => { // triangle centre / moyenne / seconde
  const a = entraxe(80, 10, M.centre), b = entraxe(75, 10, M.moyenne), c = SECONDE[0];
  const x = (a * a - b * b + c * c) / (2 * c);
  return [x, Math.sqrt(a * a - x * x)];
})();
const ECHAPPEMENT = polaire(SECONDE, entraxe(84, 7, M.seconde), -140);
const BALANCIER = [0, -8.3];
const R_ECH = 2.9;
const dirAncre = Math.atan2(BALANCIER[1] - ECHAPPEMENT[1], BALANCIER[0] - ECHAPPEMENT[0]);
const D_ANCRE = R_ECH / Math.cos(27 * Math.PI / 180);
const ANCRE = [ECHAPPEMENT[0] + D_ANCRE * Math.cos(dirAncre), ECHAPPEMENT[1] + D_ANCRE * Math.sin(dirAncre)];

// Angle de B pour que ses dents tombent dans les creux de A (pA et pB : positions des axes).
export function engrene(thetaA, nA, pA, nB, pB) {
  const phi = Math.atan2(pB[1] - pA[1], pB[0] - pA[0]);
  return phi + Math.PI + (Math.PI - (thetaA - phi) * nA) / nB;
}

// ---------- outils de géométrie ----------

// Normales lissées sauf sur les arêtes franches : c'est ce qui donne un reflet propre au métal.
function lisser(geo, angle = .7) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position.array, n = p.length / 3, f = new Float32Array(p.length), cles = new Map();
  for (let i = 0; i < n; i += 3) {
    const a = i * 3, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2];
    const vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) { f[a + k * 3] = x; f[a + k * 3 + 1] = y; f[a + k * 3 + 2] = z; }
  }
  const cle = i => (Math.round(p[i * 3] * 2e3) * 73856093) ^ (Math.round(p[i * 3 + 1] * 2e3) * 19349663) ^ (Math.round(p[i * 3 + 2] * 2e3) * 83492791);
  for (let i = 0; i < n; i++) { const c = cle(i), l = cles.get(c); if (l) l.push(i); else cles.set(c, [i]); }
  const sortie = new Float32Array(p.length), seuil = Math.cos(angle);
  for (let i = 0; i < n; i++) {
    const ax = f[i * 3], ay = f[i * 3 + 1], az = f[i * 3 + 2], la = Math.hypot(ax, ay, az) || 1;
    let x = 0, y = 0, z = 0;
    for (const j of cles.get(cle(i))) {
      const bx = f[j * 3], by = f[j * 3 + 1], bz = f[j * 3 + 2], lb = Math.hypot(bx, by, bz) || 1;
      if ((ax * bx + ay * by + az * bz) / (la * lb) > seuil) { x += bx; y += by; z += bz; }
    }
    const l = Math.hypot(x, y, z) || 1;
    sortie[i * 3] = x / l; sortie[i * 3 + 1] = y / l; sortie[i * 3 + 2] = z / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(sortie, 3));
  return g;
}

function extrude(forme, ep, biseau = .05, seg = 2, courbe = 24) {
  const g = new THREE.ExtrudeGeometry(forme, { depth: ep - 2 * biseau, bevelEnabled: biseau > 0, bevelSize: biseau, bevelThickness: biseau, bevelOffset: -biseau, bevelSegments: seg, curveSegments: courbe });
  g.translate(0, 0, biseau);
  return lisser(g);
}

const tour = (pts, seg = 128) => { // solide de révolution autour de z ; pts = [rayon, z]
  const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg);
  g.rotateX(Math.PI / 2); // l'axe y du tour devient z
  return lisser(g, .5);
};
const anneau = (r1, r2, z1, z2, b = .06, seg) => tour([[r1, z1 + b], [r1 + b, z1], [r2 - b, z1], [r2, z1 + b], [r2, z2 - b], [r2 - b, z2], [r1 + b, z2], [r1, z2 - b], [r1, z1 + b]], seg);
const disque = (r, z1, z2, b = .06, seg) => tour([[0, z1], [r - b, z1], [r, z1 + b], [r, z2 - b], [r - b, z2], [0, z2]], seg);

function trousRayons(forme, n, ri, ro, w) {
  for (let k = 0; k < n; k++) {
    const a = k * TAU / n, b = (k + 1) * TAU / n, h = new THREE.Path();
    const o1 = a + Math.asin(w / 2 / ro), o2 = b - Math.asin(w / 2 / ro), i1 = a + Math.asin(w / 2 / ri), i2 = b - Math.asin(w / 2 / ri);
    h.absarc(0, 0, ro, o1, o2, false);
    h.absarc(0, 0, ri, i2, i1, true);
    h.closePath();
    forme.holes.push(h);
  }
}

// Roue dentée, dent en ogive comme en horlogerie. Une dent est centrée sur l'angle 0.
function roue(N, m, ep, { bras = 0, jante = 2.6, moyeu = .9, largeur = .55, biseau = .03, tete = 1.05 } = {}) {
  const r = N * m / 2, pas = TAU / N, s = new THREE.Shape();
  const profil = [[-.29, r - 1.3 * m], [-.25, r - .6 * m], [-.23, r], [-.17, r + .6 * tete * m], [-.07, r + tete * m], [.07, r + tete * m], [.17, r + .6 * tete * m], [.23, r], [.25, r - .6 * m], [.29, r - 1.3 * m]];
  for (let k = 0; k < N; k++) for (const [o, ray] of profil) {
    const a = (k + o) * pas, x = ray * Math.cos(a), y = ray * Math.sin(a);
    k || o > -.29 ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  s.closePath();
  if (bras) trousRayons(s, bras, moyeu, r - jante * m - .3, largeur);
  return extrude(s, ep, biseau, 1);
}

function roueEchappement(R, N, ep) {
  const s = new THREE.Shape(), pas = TAU / N;
  const profil = [[0, .77], [.38, .775], [.6, .85], [.72, .965], [1.02, 1], [1.04, .965], [.9, .9], [.93, .8]];
  for (let k = 0; k < N; k++) profil.forEach(([o, r], i) => {
    const a = (k + o) * pas, x = R * r * Math.cos(a), y = R * r * Math.sin(a);
    k || i ? s.lineTo(x, y) : s.moveTo(x, y);
  });
  s.closePath();
  trousRayons(s, 4, .62, R * .64, .34);
  return extrude(s, ep, .025, 1);
}

// Bras effilé entre deux cercles (ponts, ancre, aiguilles).
function bras(a, ra, b, rb) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), t = Math.atan2(dy, dx), k = Math.acos((ra - rb) / d), s = new THREE.Shape();
  s.absarc(a[0], a[1], ra, t + k, t - k + TAU, false);
  s.absarc(b[0], b[1], rb, t - k, t + k, false);
  s.closePath();
  return s;
}

const rond = r => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false); return s; };

// ---------- textures dessinées par le code ----------

function toile(taille, dessin) {
  const c = document.createElement('canvas');
  c.width = c.height = taille;
  dessin(c.getContext('2d'), taille);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}
const plan = (t, mm) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / mm, 1 / mm); t.offset.set(.5, .5); return t; };

// Perlage : des ronds brossés qui se chevauchent, la finition classique d'une platine.
const perlage = () => plan(toile(1024, (x, t) => {
  x.fillStyle = '#777'; x.fillRect(0, 0, t, t);
  const pas = t / 16, r = pas * .78;
  for (let j = -1; j < 18; j++) for (let i = -1; i < 18; i++) {
    const cx = i * pas, cy = j * pas, g = x.createConicGradient((i + j) * .6, cx, cy);
    for (let k = 0; k <= 12; k++) g.addColorStop(k / 12, k % 2 ? '#a9a9a9' : '#5c5c5c');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    x.strokeStyle = '#3a3a3a'; x.lineWidth = 1.5; x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 1;
    for (let q = 3; q < r; q += 4) { x.beginPath(); x.arc(cx, cy, q, 0, TAU); x.stroke(); }
  }
}), 20);

// Côtes de Genève : larges bandes brossées, sur les ponts.
const cotes = () => plan(toile(1024, (x, t) => {
  const n = 6, l = t / n;
  for (let i = 0; i < n; i++) {
    const g = x.createLinearGradient(i * l, 0, (i + 1) * l, 0);
    g.addColorStop(0, '#4a4a4a'); g.addColorStop(.5, '#b5b5b5'); g.addColorStop(.97, '#6a6a6a'); g.addColorStop(1, '#222');
    x.fillStyle = g; x.fillRect(i * l, 0, l + 1, t);
  }
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${k % 2 ? 255 : 0},${k % 2 ? 255 : 0},${k % 2 ? 255 : 0},.05)`; x.fillRect(Math.random() * t, 0, 1, t); }
}), 13);

const brosse = () => plan(toile(512, (x, t) => {
  x.fillStyle = '#808080'; x.fillRect(0, 0, t, t);
  for (let k = 0; k < 2600; k++) { const v = Math.random() * 255 | 0; x.fillStyle = `rgba(${v},${v},${v},.12)`; x.fillRect(0, Math.random() * t, t, 1); }
}), 12);

// Brossage circulaire : le reflet tourne avec la lumière, comme sur un vrai cadran soleillé.
const soleil = () => plan(toile(512, (x, t) => {
  const d = x.createImageData(t, t);
  for (let j = 0; j < t; j++) for (let i = 0; i < t; i++) {
    const a = Math.atan2(t / 2 - j, i - t / 2), k = (j * t + i) * 4;
    d.data[k] = 127.5 - 127.5 * Math.sin(a); d.data[k + 1] = 127.5 + 127.5 * Math.cos(a); d.data[k + 2] = 255; d.data[k + 3] = 255;
  }
  x.putImageData(d, 0, 0);
}), 32);

function impression(th) { // minuterie imprimée sur le cadran, 30 mm de côté
  const t = toile(2048, (x, t) => {
    x.fillStyle = th.cadran; x.fillRect(0, 0, t, t);
    const u = t / 32;
    const cercle = (cx, cy, n, r, l, l5, e) => {
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, g = i % 5 === 0;
        x.save(); x.translate(t / 2 + cx * u, t / 2 - cy * u); x.rotate(a);
        x.fillStyle = g ? th.encreForte || th.encre : th.encre; x.fillRect(-(g ? e * 1.6 : e) * u / 2, -r * u, (g ? e * 1.6 : e) * u, (g ? l5 : l) * u); x.restore();
      }
    };
    cercle(0, 0, 60, 15, .5, .72, .08);
    cercle(SECONDE[0], SECONDE[1], 60, 3.62, .3, .55, .05);
  });
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1 / 32, 1 / 32); t.offset.set(.5, .5);
  return t;
}

// ---------- la montre ----------

export const THEME = {
  acier: 0xc8ccd2, boite: 0xc8ccd2, boiteRugosite: .16, laiton: 0xe0ac4c, pont: 0xbfc4ca, platine: 0xaeb3b8, rubis: 0xc3092b, vis: 0x1c3fae, aiguilles: 0x1c3fae, trotteuse: 0xc3092b,
  index: 0xd9dce0, cadran: '#e9eaea', encre: '#22262b', cadranMetal: .1, cadranRugosite: .42,
};

export function creerMontre(theme = {}) {
  const th = { ...THEME, ...theme }, groupe = new THREE.Group(), pieces = [];
  const T = { perlage: perlage(), cotes: cotes(), brosse: brosse(), soleil: soleil() };
  const metal = (color, roughness, plus = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 1, envMapIntensity: 1, ...plus });
  const mat = {
    acier: metal(th.acier, .14),
    brosse: metal(th.acier, .3, { bumpMap: T.brosse, bumpScale: .25, roughnessMap: T.brosse }),
    boite: metal(th.boite, th.boiteRugosite),
    laiton: metal(th.laiton, .2),
    laitonMat: metal(th.laiton, .3, { anisotropy: .8, anisotropyMap: T.soleil }),
    pont: metal(th.pont, .34, { bumpMap: T.cotes, bumpScale: .9, roughnessMap: T.cotes }),
    platine: metal(th.platine, .5, { bumpMap: T.perlage, bumpScale: .3, roughnessMap: T.perlage }),
    vis: metal(th.vis, .16),
    aiguilles: metal(th.aiguilles, .17),
    trotteuse: new THREE.MeshPhysicalMaterial({ color: th.trotteuse, roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .1 }),
    index: metal(th.index, .12),
    rubis: new THREE.MeshPhysicalMaterial({ color: th.rubis, roughness: .06, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, emissive: th.rubis, emissiveIntensity: .22, specularIntensity: 1 }),
    cadran: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: impression(th), metalness: th.cadranMetal, roughness: th.cadranRugosite, anisotropy: th.cadranMetal > .5 ? .85 : 0, anisotropyMap: T.soleil }),
    verre: new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: .02, metalness: 0, transparent: true, opacity: .06, envMapIntensity: 1, depthWrite: false, side: THREE.DoubleSide }),
    noir: metal(0x15171a, .5),
  };
  let nombre = 0;
  const maille = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = m !== mat.verre; o.receiveShadow = m !== mat.verre; return o; };
  // Une pièce : des mailles sur un axe, une course d'éclatement (mm) et son ordre de départ (0..1).
  const piece = (nom, pos, course, ordre, ...mailles) => {
    const g = new THREE.Group();
    g.name = nom; g.position.set(pos[0], pos[1], pos[2] || 0); g.add(...mailles); groupe.add(g);
    const p = { nom, g, z: g.position.z, course, ordre };
    pieces.push(p); nombre++;
    return g;
  };
  const cyl = (r, l, m, z = 0, seg = 32) => maille(disque(r, 0, l, Math.min(.05, r * .25), seg), m, 0, 0, z);

  // Boîte
  const corps = maille(tour([[15.3, -3.2], [17.2, -3.2], [18.6, -2.5], [19.3, -1], [19.5, 1], [19.5, 3.6], [19.2, 4.7], [18.9, 5], [15.9, 5], [15.3, 4.6], [15.3, -3.2]], 192), mat.boite);
  const corne = new THREE.Shape();
  corne.moveTo(13, 4.2); corne.lineTo(18.5, 4.2); corne.quadraticCurveTo(22.6, 3.6, 24.4, -.6); corne.quadraticCurveTo(25, -2.4, 24.3, -3.6); corne.quadraticCurveTo(22.8, -4, 21.6, -2.8); corne.lineTo(17.5, -2.6); corne.lineTo(13, -2.4); corne.closePath();
  const gCorne = extrude(corne, 3, .28, 4);
  const cornes = [];
  for (const sx of [-1, 1]) for (const sy of [0, 1]) {
    const o = maille(gCorne, mat.boite);
    // profil (y, z) extrudé le long de x
    o.matrixAutoUpdate = false;
    const x0 = sx * 11.6, b = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
    b.setPosition(x0 - 1.5, 0, 0);
    if (sy) b.premultiply(new THREE.Matrix4().makeRotationZ(Math.PI));
    o.matrix.copy(b);
    cornes.push(o);
  }
  piece('boîte', [0, 0], -26, 0, corps, ...cornes);
  const couronne = maille(roue(36, .165, 2.6, { biseau: .14, tete: .5 }), mat.boite);
  couronne.rotation.y = Math.PI / 2;
  const capuchon = maille(disque(2.2, 0, .3, .12, 48), mat.boite, 2.5); capuchon.rotation.y = Math.PI / 2;
  const tige = maille(disque(.6, 0, 6.5, .05, 24), mat.acier, -6.2); tige.rotation.y = Math.PI / 2;
  const gCouronne = piece('couronne', [20.1, 0, .9], -26, 0, couronne, capuchon, tige);
  piece('fond', [0, 0, -3.7], -36, 0, maille(anneau(11.5, 17, 0, .6, .12, 160), mat.boite), maille(disque(11.5, .15, .35, .03, 96), mat.verre));

  // Platine
  piece('platine', [0, 0, -1.3], -15, .08, maille(extrude(rond(15.1), 1.3, .12, 2, 160), mat.platine));
  for (let i = 0; i < 3; i++) { const a = (.12 + i / 3) * TAU; vis([14 * Math.cos(a), 14 * Math.sin(a), 0], -7, .08, .75); }

  function vis(pos, course, ordre, r = .7) {
    const s = new THREE.Shape(), w = r * .17, a = Math.asin(w / r); // tête fendue
    s.absarc(0, 0, r, a, Math.PI - a, false); s.closePath();
    const g = extrude(s, .5, .06, 2, 20), h = maille(g, mat.vis), b = maille(g, mat.vis);
    b.rotation.z = Math.PI;
    const o = piece('vis', pos, course, ordre, h, b, cyl(r * .97, .22, mat.vis, -.02), cyl(r * .45, 1.8, mat.acier, -1.8, 20));
    o.rotation.z = pos[0] * 1.7 + pos[1];
    return o;
  }
  const rubis = (pos, course, ordre, r = .62) => piece('rubis', pos, course, ordre, maille(anneau(r, r + .24, 0, .3, .07, 48), mat.laiton), maille(anneau(.17, r, .02, .24, .09, 48), mat.rubis));

  // Rouage
  const R = {};
  R.barillet = piece('barillet', [...BARILLET, .35], -5, .16, maille(roue(80, M.barillet, .5, { biseau: .05 }), mat.laiton, 0, 0, .1), maille(extrude(rond(6.05), 1.9, .12, 2, 128), mat.laitonMat), maille(anneau(2, 5.5, 0, .12, .04, 96), mat.laiton, 0, 0, 1.86), cyl(1.15, .55, mat.acier, 1.8, 48), cyl(.5, 1.1, mat.acier, 1.9));
  // rochet : la roue qui retient le ressort, posée sur le barillet
  R.barillet.add(maille(roue(48, .13, .28, { bras: 5, moyeu: 1.2, largeur: .6 }), mat.brosse, 0, 0, 2.02));
  const mobile = (nom, pos, course, ordre, N, m, zR, ep, Np, mp, zP, lP, nb, axe, matR = mat.laiton, g = roue(N, m, ep, { bras: nb, largeur: .5 })) =>
    piece(nom, pos, course, ordre, maille(g, matR, 0, 0, zR), maille(roue(Np, mp, lP, { tete: .8, biseau: .04 }), mat.acier, 0, 0, zP), cyl(.2, axe[1] - axe[0], mat.acier, axe[0], 20), cyl(.62, .18, mat.acier, zR + ep - .02, 24));
  R.centre = mobile('roue de centre', [0, 0, 0], 3, .3, 80, M.centre, 2.75, .28, 10, M.barillet, .25, 1.5, 5, [0, 6.6]);
  R.moyenne = mobile('roue moyenne', [...MOYENNE, 0], 8, .36, 75, M.moyenne, 3.3, .26, 10, M.centre, 2.45, .8, 5, [.1, 4.6]);
  R.seconde = mobile('roue de secondes', [...SECONDE, 0], 0, .26, 84, M.seconde, 1.65, .24, 10, M.moyenne, 2.9, .95, 4, [.1, 6.9]);
  R.echappement = mobile("roue d'échappement", [...ECHAPPEMENT, 0], -4, .2, 0, 0, .75, .26, 7, M.seconde, 1.3, .9, 0, [.1, 4.4], mat.acier, roueEchappement(R_ECH, DENTS.ancre, .26));

  // Ancre : axe local x vers le balancier
  {
    const L = Math.hypot(BALANCIER[0] - ANCRE[0], BALANCIER[1] - ANCRE[1]), px = a => [-D_ANCRE + R_ECH * Math.cos(a), R_ECH * Math.sin(a)], s = 27 * Math.PI / 180;
    const f = (a, ra, b, rb) => maille(extrude(bras(a, ra, b, rb), .24, .04, 2, 10), mat.acier, 0, 0, .78);
    const p1 = px(s), p2 = px(-s), palette = (p, sens) => { const o = maille(extrude(bras([-.42, 0], .16, [.35, 0], .16), .34, .03, 1, 6), mat.rubis, p[0], p[1], .73); o.rotation.z = sens; return o; };
    R.ancre = piece('ancre', [...ANCRE, 0], -8, .2, f([0, 0], .42, p1, .2), f([0, 0], .42, p2, .2), f([0, 0], .36, [L - .95, 0], .15), f([L - 1, 0], .17, [L - .5, .34], .09), f([L - 1, 0], .17, [L - .5, -.34], .09), palette(p1, .5), palette(p2, -.5), cyl(.17, 2.1, mat.acier, 0, 20));
    R.ancre.rotation.z = dirAncre;
  }

  // Balancier et spiral
  {
    const jante = maille(anneau(3.65, 4.2, 0, .75, .08, 128), mat.laiton, 0, 0, 3.4), ms = [jante];
    for (let k = 0; k < 2; k++) ms.push(maille(extrude(bras([-3.75, 0], .2, [3.75, 0], .2001), .3, .05, 2, 8), mat.laiton, 0, 0, 3.55));
    ms[2].rotation.z = Math.PI / 2;
    const gv = disque(.27, 0, .5, .07, 20); gv.rotateY(Math.PI / 2);
    for (let k = 0; k < 14; k++) if (k % 7) { const a = k / 14 * TAU, v = maille(gv, mat.laiton, 4.15 * Math.cos(a), 4.15 * Math.sin(a), 3.77); v.rotation.z = a; ms.push(v); }
    ms.push(cyl(.75, .25, mat.acier, 1.35, 40), cyl(.22, 4.6, mat.acier, .2, 20), cyl(.5, .5, mat.acier, 3.85), maille(disque(.13, 0, .5, .03, 12), mat.rubis, .55, 0, .95));
    R.balancier = piece('balancier', [...BALANCIER, 0], 13, .44, ...ms);
  }
  const spiral = creerSpiral(metal(th.vis, .2, { side: THREE.DoubleSide }));
  piece('spiral', [...BALANCIER, 4.32], 17, .48, spiral.mesh);

  // Ponts squelettes, posés par-dessus le rouage
  const pont = (nom, course, ordre, z, ep, bs) => piece(nom, [0, 0, z], course, ordre, ...bs.map(([a, ra, b, rb], i) => maille(extrude(bras(a, ra, b, rb), ep - i * .006, .16, 3, 28), mat.pont)));
  const v1 = [-13.1, .4], v2 = [1.4, 13.2], v3 = [12.2, 6.2], v4 = [12.4, -5.2], v5 = [-11.6, -6.6];
  pont('pont de barillet', 14, .5, 4.35, .7, [[v1, 1.35, BARILLET, 1.75], [BARILLET, 1.75, v2, 1.35]]);
  pont('pont de rouage', 14, .5, 4.35, .7, [[v3, 1.35, MOYENNE, 1.25], [MOYENNE, 1.25, C, 1.45], [MOYENNE, 1.2, SECONDE, 1.2], [SECONDE, 1.2, v4, 1.3], [SECONDE, 1.2, ECHAPPEMENT, 1.05]]);
  pont('coq', 23, .56, 5, .62, [[v5, 1.5, BALANCIER, 1.15]]);
  for (const [p, c, z] of [[v1, 19, 4.98], [v2, 19, 4.98], [v3, 19, 4.98], [v4, 19, 4.98], [v5, 28, 5.55]]) vis([...p, z], c, .6);
  for (const [p, c, z, r] of [[BARILLET, 16.5, 4.95, .85], [MOYENNE, 16.5, 4.95, .55], [ECHAPPEMENT, 16.5, 4.95, .5], [BALANCIER, 25.5, 5.52, .6]]) rubis([...p, z], c, .58, r);

  // Minuterie : 12/36 puis 12/48, soit 1 pour 12 entre la minute et l'heure
  {
    const D = 3.4, p = polaire(C, D, 200);
    R.chaussee = piece('chaussée', [0, 0, 5.15], 21, .62, maille(roue(12, D * 2 / 48, .5, { tete: .8 }), mat.acier), maille(anneau(.22, .55, 0, 2, .05, 32), mat.acier));
    R.renvoi = piece('roue de minuterie', [...p, 5.15], 24, .64, maille(roue(36, D * 2 / 48, .22, { bras: 4, moyeu: .6, largeur: .4 }), mat.laiton), maille(roue(12, D * 2 / 60, .6, { tete: .8 }), mat.acier), cyl(.2, .9, mat.acier));
    R.canon = piece('roue des heures', [0, 0, 5.55], 27, .66, maille(roue(48, D * 2 / 60, .22, { bras: 4, moyeu: 1, largeur: .5 }), mat.laiton), maille(anneau(.58, .85, 0, 1.1, .05, 32), mat.laiton));
    R.pRenvoi = p;
  }

  // Cadran ajouré
  {
    const s = new THREE.Shape(); s.absarc(0, 0, 15.2, 0, TAU, false);
    const a = new THREE.Path(), ri = 12.1, rs = 3.9, d = SECONDE[0];
    // l'ouverture contourne le petit cadran des secondes
    const x = (d * d + ri * ri - rs * rs) / (2 * d), y = Math.sqrt(ri * ri - x * x), ai = Math.atan2(y, x), as = Math.atan2(y, x - d);
    a.absarc(0, 0, ri, ai, TAU - ai, false); a.absarc(d, 0, rs, -as, as - TAU, true); a.closePath();
    const t = new THREE.Path(); t.absarc(d, 0, 2.75, 0, TAU, true);
    s.holes.push(a, t);
    const ms = [maille(extrude(s, .4, .05, 2, 160), mat.cadran)];
    for (let h = 0; h < 12; h++) {
      if (h === 3) continue;
      const g = h * TAU / 12, gros = h % 3 === 0, o = maille(extrude(bras([0, -.62], gros ? .4 : .24, [0, .62], gros ? .4001 : .2401), .42, .1, 2, 4), mat.index, 13.15 * Math.sin(g), 13.15 * Math.cos(g), .36);
      o.rotation.z = -g; ms.push(o);
    }
    ms.push(maille(anneau(2.6, 2.85, .3, .55, .06, 96), mat.index, d, 0));
    piece('cadran', [0, 0, 6.2], 36, .74, ...ms);
  }

  // Aiguilles
  const aiguille = (L, q, rb, rp, ep) => maille(extrude(bras([0, -q], rb, [0, L], rp), ep, .07, 2, 10), mat.aiguilles);
  R.heures = piece('aiguille des heures', [0, 0, 6.95], 43, .82, aiguille(7.6, 1.6, .55, .17, .24), maille(anneau(.4, 1.1, -.02, .3, .07, 48), mat.aiguilles));
  R.minutes = piece('aiguille des minutes', [0, 0, 7.4], 47, .85, aiguille(12.2, 2, .46, .11, .22), maille(anneau(.2, .95, -.02, .28, .07, 48), mat.aiguilles), cyl(.5, .45, mat.acier, .05));
  R.secondes = piece('aiguille des secondes', [...SECONDE, 6.85], 47, .85, maille(extrude(bras([0, -1], .16, [0, 3], .05), .14, .04, 1, 8), mat.trotteuse), maille(disque(.42, -.02, .2, .05, 32), mat.trotteuse));

  // Bracelet : deux brins posés à plat, qui glissent hors du cadre au démontage
  const brins = [];
  if (th.bracelet) {
    const s = new THREE.Shape(), mBracelet = new THREE.MeshPhysicalMaterial({ color: th.bracelet, roughness: .62, metalness: 0, sheen: .4, sheenRoughness: .5 });
    s.moveTo(-9.8, 19); s.lineTo(9.8, 19); s.lineTo(8.8, 130); s.lineTo(-8.8, 130); s.closePath();
    const g = extrude(s, 2.6, .7, 5, 4);
    for (const sens of [1, -1]) { const o = maille(g, mBracelet, 0, 0, -3.4); o.rotation.z = sens > 0 ? 0 : Math.PI; groupe.add(o); brins.push([o, sens]); }
  }

  // Lunette et glace
  piece('lunette', [0, 0, 5], 54, .92, maille(tour([[15.6, 0], [18.8, 0], [18.8, .5], [18.2, 1.9], [17.4, 2.8], [16.5, 3.1], [16.1, 3], [15.2, 1.7], [15.2, 1.2], [15.6, 1.1], [15.6, 0]], 192), mat.boite));
  piece('glace', [0, 0, 7.6], 64, 1, maille(new THREE.LatheGeometry([[0, 1.15], [6, 1.02], [11, .75], [14.6, .42], [16.05, .1], [16.1, -.35], [14.6, -.1], [11, .3], [6, .6], [0, .75]].map(([r, z]) => new THREE.Vector2(r, z)), 128).rotateX(Math.PI / 2), mat.verre));

  // ---------- mouvement ----------
  const impulsion = f => { const x = Math.min(f / .16, 1); return x * x * (3 - 2 * x); };

  // s : secondes depuis minuit (heure locale). Tout le mécanisme en découle.
  function regler(s) {
    const b = s * BATTEMENTS, n = Math.floor(b), f = b - n, k = impulsion(f), pas = (n + k) / BATTEMENTS;
    const tc = -TAU * pas / 3600, tm = engrene(tc, DENTS.centre, C, DENTS.pMoyenne, MOYENNE), ts = engrene(tm, DENTS.moyenne, MOYENNE, DENTS.pSeconde, SECONDE);
    R.centre.rotation.z = tc; R.moyenne.rotation.z = tm; R.seconde.rotation.z = ts;
    R.echappement.rotation.z = engrene(ts, DENTS.seconde, SECONDE, DENTS.pAncre, ECHAPPEMENT);
    R.barillet.rotation.z = engrene(tc, DENTS.pCentre, C, DENTS.barillet, BARILLET);
    const cote = n % 2 ? 1 : -1;
    R.ancre.rotation.z = dirAncre + cote * (2 * k - 1) * .13;
    const oscille = -cote * 4.6 * Math.sin(Math.PI * f);
    R.balancier.rotation.z = oscille; spiral.tordre(oscille);
    R.chaussee.rotation.z = tc; R.renvoi.rotation.z = engrene(tc, 12, C, 36, R.pRenvoi); R.canon.rotation.z = engrene(R.renvoi.rotation.z, 12, R.pRenvoi, 48, C);
    R.heures.rotation.z = -TAU * pas / 43200; R.minutes.rotation.z = tc; R.secondes.rotation.z = -TAU * pas / 60;
    return n;
  }

  // e : 0 montée, 1 éclatée. Les pièces du dessus partent les premières, les autres suivent.
  // loin : 1 disperse les pièces hors du cadre, le long de l'axe (arrivée du site).
  // ouvert : 1 retire seulement le dessus (ponts, cadran, aiguilles, glace) et la boîte, et laisse le rouage en marche.
  const doux = x => { x = Math.min(Math.max(x, 0), 1); return x * x * x * (x * (x * 6 - 15) + 10); };
  function eclater(e, ouvert = 0, sansBracelet = 0, loin = 0) {
    for (const p of pieces) {
      const d = p.course < 0 ? .3 : (1 - p.ordre) * .5;
      p.g.position.z = p.z + p.course * (doux((e - d) / .5) + 3 * loin);
      if (p.ordre === 0) { p.g.position.z -= 140 * doux(ouvert); p.g.visible = ouvert < .995; } // la boîte recule, seule la platine reste
      if (p.ordre >= .5) { p.g.position.z += (20 + p.course * 3.5) * ouvert; p.g.visible = ouvert < .995; }
    }
    for (const [o, sens] of brins) { const k = doux(Math.max(e, ouvert, sansBracelet) * 2); o.position.y = sens * 110 * k; o.visible = k < .999; }
  }
  regler(0);
  return { groupe, pieces, nombre: pieces.length, regler, eclater, mat, R, points: { C, BARILLET, MOYENNE, SECONDE, ECHAPPEMENT, ANCRE, BALANCIER } };
}

// Le spiral respire : son centre tourne avec le balancier, son bout extérieur reste fixe.
function creerSpiral(m) {
  const tours = 10, n = tours * 40, r0 = .55, r1 = 2.75, h = .3, e = .035, g = new THREE.BufferGeometry();
  const pos = new Float32Array((n + 1) * 6 * 3), nor = new Float32Array(pos.length), idx = [];
  for (let i = 0; i < n; i++) for (let f = 0; f < 3; f++) { const a = i * 6 + f * 2, b = a + 6; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  const tordre = t => {
    for (let i = 0; i <= n; i++) {
      const s = i / n, a = s * tours * TAU + t * (1 - s), c = Math.cos(a), d = Math.sin(a), r = r0 + (r1 - r0) * s, k = i * 18;
      const p = (j, ray, z, nx, ny, nz) => { const q = k + j * 3; pos[q] = ray * c; pos[q + 1] = ray * d; pos[q + 2] = z; nor[q] = nx; nor[q + 1] = ny; nor[q + 2] = nz; };
      p(0, r + e, 0, c, d, 0); p(1, r + e, h, c, d, 0); p(2, r + e, h, 0, 0, 1); p(3, r - e, h, 0, 0, 1); p(4, r - e, h, -c, -d, 0); p(5, r - e, 0, -c, -d, 0);
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  };
  tordre(0);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.castShadow = true;
  return { mesh, tordre };
}

// Studio photo : des panneaux lumineux autour de la montre, que le métal reflète.
export function studio(renderer, fond, panneaux) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.MeshBasicMaterial({ color: fond, side: THREE.BackSide })));
  const fondu = toile(256, (x, t) => { // boîte à lumière : plus claire au centre
    const g = x.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, t * .62);
    g.addColorStop(0, '#fff'); g.addColorStop(.6, '#b8b8b8'); g.addColorStop(1, '#222'); x.fillStyle = g; x.fillRect(0, 0, t, t);
  });
  for (const { pos, taille, couleur = 0xffffff, force = 1, net = false } of panneaux) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(...taille), new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(force), map: net ? null : fondu, side: THREE.DoubleSide }));
    p.position.set(...pos); p.lookAt(0, 0, 0); s.add(p);
  }
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .01, .1, 200).texture;
  g.dispose();
  return t;
}
