// La mise en scène : le défilement fait avancer une suite de plans (caméra, éclatement, vitesse).
import * as THREE from './three/three.module.js';
import { creerMontre, studio } from './montre.js';

const heureDuJour = () => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; };
const doux = x => x * x * x * (x * (x * 6 - 15) + 10);

// plans : [{ cam, cible, e, vitesse, x, y, roulis }] un par section [data-plan] de la page.
export function mettreEnScene({ canvas, theme, fond, panneaux, lumieres, exposition = 1, fov = 28, plans, plansTel, sol, arrivee = 0 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposition;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, 1, 600);
  scene.environment = studio(renderer, fond, panneaux);
  const montre = creerMontre(theme);
  scene.add(montre.groupe);
  for (const l of lumieres) {
    const d = new THREE.DirectionalLight(l.couleur ?? 0xffffff, l.force);
    d.position.set(...l.pos);
    if (l.ombre) {
      d.castShadow = true; d.shadow.mapSize.setScalar(innerWidth < 760 ? 1024 : 2048); d.shadow.radius = 5; d.shadow.bias = -.0006; d.shadow.normalBias = .05;
      Object.assign(d.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 260 });
    }
    scene.add(d);
  }
  let ombreSol = null;
  if (sol) {
    const o = ombreSol = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: sol.opacite }));
    o.position.z = sol.z; o.receiveShadow = true; scene.add(o);
  }

  const sections = [...document.querySelectorAll('[data-plan]')], reduitSysteme = matchMedia('(prefers-reduced-motion: reduce)');
  // Système réglé sur « moins de mouvement » : plans fixes, et un bouton pour lancer quand même les animations.
  const bouton = document.querySelector('[data-animations]');
  let lancees = false;
  const calme = () => reduitSysteme.matches && !lancees;
  const majBouton = () => { bouton.hidden = !calme(); };
  bouton.addEventListener('click', () => { lancees = true; debut = 0; majBouton(); });
  reduitSysteme.addEventListener('change', majBouton);
  majBouton();

  let L = 0, H = 0, actifs = plans, finesse = 1;
  const dimensionner = () => {
    L = canvas.clientWidth; H = canvas.clientHeight;
    const tel = L < 760;
    renderer.setPixelRatio(Math.min(devicePixelRatio, tel ? 1.75 : 2) * finesse);
    renderer.setSize(L, H, false);
    camera.aspect = L / H;
    actifs = L / H < .9 ? plansTel : plans;
    // les plans larges sont composés en 16:10 ; sur un écran plus carré, on recule pour garder la même largeur
    camera.fov = actifs === plans && L / H < 1.6 ? Math.atan(Math.tan(fov * Math.PI / 360) * 1.6 / (L / H)) * 360 / Math.PI : fov;
  };
  addEventListener('resize', dimensionner); dimensionner();

  const position = () => { // 0 au premier plan, 1 au deuxième, etc.
    const y = scrollY + innerHeight / 2;
    let i = 0;
    const centre = s => s.offsetTop + s.offsetHeight / 2;
    while (i < sections.length - 1 && centre(sections[i + 1]) <= y) i++;
    if (i === sections.length - 1) return i;
    const a = i ? centre(sections[i]) : innerHeight / 2, b = centre(sections[i + 1]);
    return i + Math.min(Math.max((y - a) / (b - a), 0), 1);
  };

  const souris = { x: 0, y: 0, sx: 0, sy: 0 }, tourne = { x: 0, y: 0, sx: 0, sy: 0, actif: null };
  addEventListener('pointermove', ev => {
    if (tourne.actif === ev.pointerId) { tourne.y += ev.movementX * .006; tourne.x = Math.min(Math.max(tourne.x + ev.movementY * .006, -1.2), 1.2); return; }
    if (ev.pointerType === 'mouse') { souris.x = ev.clientX / innerWidth * 2 - 1; souris.y = ev.clientY / innerHeight * 2 - 1; }
  });
  const poignee = document.querySelector('[data-tourner]');
  if (poignee) {
    poignee.addEventListener('pointerdown', ev => { tourne.actif = ev.pointerId; poignee.setPointerCapture(ev.pointerId); });
    for (const t of ['pointerup', 'pointercancel']) poignee.addEventListener(t, () => { tourne.actif = null; });
    poignee.addEventListener('keydown', ev => {
      const d = { ArrowLeft: [0, -.2], ArrowRight: [0, .2], ArrowUp: [-.2, 0], ArrowDown: [.2, 0] }[ev.key];
      if (d) { ev.preventDefault(); tourne.x = Math.min(Math.max(tourne.x + d[0], -1.2), 1.2); tourne.y += d[1]; }
    });
  }

  const heures = document.querySelectorAll('[data-heure]'), lire = document.querySelectorAll('[data-nombre]');
  lire.forEach(n => { n.textContent = montre.nombre; });
  let p = position(), avant = performance.now(), retard = 0, derniereSeconde = -1, planVu = -1, rendu = -1, debut = 0, lentes = 0;
  const cam = new THREE.Vector3(), cible = new THREE.Vector3(), v = new THREE.Vector3();
  const melange = (a, b, t, k, d = 0) => (a[k] ?? d) * (1 - t) + (b[k] ?? d) * t;

  function image(t) {
    const dt = Math.min((t - avant) / 1000, .1), repos = calme(); avant = t;
    // appareil trop lent (moins de 40 images par seconde qui durent) : on dessine moins de pixels
    lentes = dt > .025 && dt < .1 ? lentes + 1 : Math.max(0, lentes - 2);
    if (lentes > 45 && finesse > .5) { finesse -= .25; lentes = 0; dimensionner(); }
    debut ||= t;
    const a0 = repos || !arrivee ? 1 : Math.min((t - debut) / arrivee, 1), loin = (1 - a0) ** 4;
    const but = position();
    p = repos ? Math.round(but) : p + (but - p) * (1 - Math.exp(-dt * 7));
    if (Math.abs(but - p) < 1e-4) p = but;
    const i = Math.min(Math.floor(p), actifs.length - 1), a = actifs[i], b = actifs[Math.min(i + 1, actifs.length - 1)], k = doux(p - i);

    const reel = heureDuJour(), vitesse = melange(a, b, k, 'vitesse', 1);
    // au ralenti, le mécanisme prend du retard ; au remontage, il rattrape la vraie heure
    if (vitesse < .999) retard += dt * (1 - vitesse); else retard *= Math.exp(-dt * 3);
    const s = Math.floor(reel);
    if (s !== derniereSeconde) {
      derniereSeconde = s;
      const txt = [s / 3600 | 0, (s / 60 | 0) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
      heures.forEach(h => { h.textContent = txt; });
    } else if (repos && rendu === p + L * 10 && !tourne.actif) { requestAnimationFrame(image); return; }
    rendu = p + L * 10;
    montre.regler(repos ? s : reel - retard);
    montre.eclater(melange(a, b, k, 'e'), melange(a, b, k, 'ouvert'), melange(a, b, k, 'sansBracelet'), loin);

    const planActif = Math.round(p);
    if (planActif !== planVu) {
      planVu = planActif;
      sections.forEach((x, j) => x.classList.toggle('vu', j === planActif));
      if (repos) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
    }

    cam.set(...a.cam).lerp(v.set(...b.cam), k); cible.set(...a.cible).lerp(v.set(...b.cible), k);
    const f = 1 - Math.exp(-dt * 5);
    souris.sx += ((repos ? 0 : souris.x) - souris.sx) * f; souris.sy += ((repos ? 0 : souris.y) - souris.sy) * f;
    if (planActif !== actifs.length - 1 && tourne.actif === null) { tourne.x *= 1 - f; tourne.y *= 1 - f; }
    tourne.sx += (tourne.x - tourne.sx) * (repos ? 1 : f * 2); tourne.sy += (tourne.y - tourne.sy) * (repos ? 1 : f * 2);
    montre.groupe.rotation.set(tourne.sx + souris.sy * .035, tourne.sy + souris.sx * .05, melange(a, b, k, 'roulis') + loin * 1.2);
    scene.environmentRotation.set(souris.sy * .35, souris.sx * .55, 0);
    camera.position.copy(cam); camera.up.set(...(a.haut ?? [0, 1, 0])).lerp(v.set(...(b.haut ?? [0, 1, 0])), k).normalize(); camera.lookAt(cible);
    if (ombreSol) { ombreSol.material.opacity = sol.opacite * melange(a, b, k, 'sol'); ombreSol.visible = ombreSol.material.opacity > .01; }
    camera.setViewOffset(L, H, -melange(a, b, k, 'x') * L, -melange(a, b, k, 'y') * H, L, H);
    renderer.render(scene, camera);
    requestAnimationFrame(image);
  }
  // Les programmes graphiques se compilent avant la première image : pas de saccade à l'ouverture.
  renderer.compileAsync(scene, camera).then(() => {
    for (const o of [0, 1]) { montre.eclater(1 - o, o); renderer.render(scene, camera); } // textures et ombres envoyées à l'avance
    canvas.classList.add('pret'); requestAnimationFrame(image); });
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); canvas.classList.remove('pret'); });
  canvas.addEventListener('webglcontextrestored', () => canvas.classList.add('pret'));
  return { montre, camera, scene, renderer };
}
