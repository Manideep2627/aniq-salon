import * as THREE from 'three';
import { createIntro } from './intro.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------- intro */
const hero = document.getElementById('hero');
const introEl = document.getElementById('intro');
const gateEl = document.getElementById('gate');
const still = new URLSearchParams(location.search).has('still');

let introCtl = null;
let entered = false;

function revealSite(){
  if (hero) hero.classList.add('is-ready');
}

function finishIntro(){
  if (introEl) introEl.style.display = 'none';
}

function initIntro(){
  if (introCtl || !introEl) return introCtl;
  introCtl = createIntro(introEl, { onReveal: revealSite, onDone: finishIntro });
  return introCtl;
}

function enter(withSound){
  if (entered) return;
  entered = true;
  if (gateEl){
    gateEl.classList.add('is-gone');
    setTimeout(() => { gateEl.style.display = 'none'; }, 650);
  }
  if (reduce){
    if (introEl) introEl.style.display = 'none';
    revealSite();
    return;
  }
  const ctl = initIntro();
  const go = () => { ctl.build(); ctl.start(withSound); };
  const fontsReady = (document.fonts && document.fonts.load)
    ? Promise.race([
        Promise.all([
          document.fonts.load('500 120px "Cormorant Garamond"'),
          document.fonts.load('400 16px "Inter"')
        ]),
        new Promise(r => setTimeout(r, 1200))
      ])
    : Promise.resolve();
  fontsReady.then(go, go);
}

const gateBtn = document.getElementById('gateBtn');
const gateSkip = document.getElementById('gateSkip');
if (gateBtn) gateBtn.addEventListener('click', () => enter(true));
if (gateSkip) gateSkip.addEventListener('click', () => enter(false));

if (reduce){
  if (gateEl) gateEl.style.display = 'none';
  if (introEl) introEl.style.display = 'none';
  revealSite();
} else if (still){
  if (gateEl) gateEl.style.display = 'none';
  const ctl = initIntro();
  ctl.build();
  window.__seekIntro = ms => {
    ctl.seek(ms);
    const veil = document.getElementById('introVeil');
    if (veil){
      const k = Math.max(0, Math.min(1, (ms - 2770) / 560));
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      veil.style.clipPath = 'circle(' + (e * 145).toFixed(1) + '% at 50% 50%)';
    }
    const sub = document.querySelector('.intro__sub');
    if (sub) sub.classList.toggle('is-on', ms > 1620);
    const rule = document.querySelector('.intro__rule');
    if (rule) rule.classList.toggle('is-on', ms > 1500);
    if (hero) hero.classList.toggle('is-ready', ms > 2530);
  };
} else {
  // warm the stage and its textures up while the gate is on screen
  const ctl = initIntro();
  if (ctl) ctl.build();
}

/* ---------------------------------------------------------------- three.js */
const canvas = document.getElementById('scene');
const inkSection = document.getElementById('ink');
let renderer, scene, camera, group, ribbons = [], dust, clock;
let pointerX = 0, pointerY = 0, camX = 0, camY = 0, visible = true, scrollP = 0;
let ready3d = false;

const goldRibbon = { width: 0.44, color: 0xd8b273, roughness: 0.16, metalness: 1.0, phase: 0, twist: 3.1 };
const darkRibbon = { width: 0.3, color: 0x6d6257, roughness: 0.28, metalness: 1.0, phase: 2.2, twist: 2.4 };

function curvePoints(){
  return [
    new THREE.Vector3(-3.9, 2.9, -1.6),
    new THREE.Vector3(-2.2, 1.7, -0.2),
    new THREE.Vector3(-0.5, 0.9, 0.7),
    new THREE.Vector3(1.0, 0.0, 0.5),
    new THREE.Vector3(2.1, -1.1, -0.3),
    new THREE.Vector3(3.0, -2.4, -1.1),
    new THREE.Vector3(3.9, -3.6, -1.9)
  ];
}

const SEG = 360;

function makeRibbon(cfg){
  const curve = new THREE.CatmullRomCurve3(curvePoints(), false, 'catmullrom', 0.5);
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((SEG + 1) * 2 * 3);
  const uvs = new Float32Array((SEG + 1) * 2 * 2);
  const indices = [];
  for (let i = 0; i <= SEG; i++){
    uvs[i * 4] = i / SEG; uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = i / SEG; uvs[i * 4 + 3] = 1;
    if (i < SEG){
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      indices.push(a, b, c, b, d, c);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new THREE.MeshPhysicalMaterial({
    color: cfg.color,
    metalness: cfg.metalness,
    roughness: cfg.roughness,
    clearcoat: 1,
    clearcoatRoughness: 0.15,
    side: THREE.DoubleSide,
    envMapIntensity: 1.35
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData = { curve, cfg };
  return mesh;
}

const up = new THREE.Vector3(0, 1, 0);
const tmpN = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpP = new THREE.Vector3(),
      tmpT = new THREE.Vector3(), dir = new THREE.Vector3();

function updateRibbon(mesh, time){
  const { curve, cfg } = mesh.userData;
  const pos = mesh.geometry.attributes.position.array;
  for (let i = 0; i <= SEG; i++){
    const t = i / SEG;
    curve.getPointAt(t, tmpP);
    curve.getTangentAt(t, tmpT).normalize();

    tmpP.x += Math.sin(t * 6.2 + time * 0.55 + cfg.phase) * 0.13;
    tmpP.y += Math.cos(t * 5.1 + time * 0.45 + cfg.phase) * 0.11;
    tmpP.z += Math.sin(t * 4.3 + time * 0.38 + cfg.phase) * 0.16;

    tmpN.crossVectors(tmpT, up);
    if (tmpN.lengthSq() < 1e-6) tmpN.set(1, 0, 0);
    tmpN.normalize();
    tmpB.crossVectors(tmpT, tmpN).normalize();

    const a = t * Math.PI * cfg.twist + time * 0.22 + cfg.phase;
    const w = cfg.width * (0.55 + 0.45 * Math.sin(t * Math.PI));
    dir.copy(tmpN).multiplyScalar(Math.cos(a)).addScaledVector(tmpB, Math.sin(a)).multiplyScalar(w);

    const k = i * 6;
    pos[k]     = tmpP.x + dir.x; pos[k + 1] = tmpP.y + dir.y; pos[k + 2] = tmpP.z + dir.z;
    pos[k + 3] = tmpP.x - dir.x; pos[k + 4] = tmpP.y - dir.y; pos[k + 5] = tmpP.z - dir.z;
  }
  mesh.geometry.attributes.position.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

function init3d(){
  try{
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch(e){ return; }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 6.4);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();

  group = new THREE.Group();
  scene.add(group);

  const g1 = makeRibbon(goldRibbon);
  const g2 = makeRibbon(darkRibbon);
  g2.rotation.z = 0.32;
  g2.position.set(0.25, -0.15, -0.5);
  ribbons = [g1, g2];
  ribbons.forEach(r => { group.add(r); updateRibbon(r, 0); });

  const count = window.innerWidth < 760 ? 320 : 720;
  const p = new Float32Array(count * 3);
  for (let i = 0; i < count; i++){
    p[i * 3]     = (Math.random() - 0.5) * 14;
    p[i * 3 + 1] = (Math.random() - 0.5) * 9;
    p[i * 3 + 2] = (Math.random() - 0.5) * 7 - 1;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(p, 3));
  dust = new THREE.Points(pg, new THREE.PointsMaterial({
    color: 0xf0dfc0, size: 0.02, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  scene.add(dust);

  const ambient = new THREE.AmbientLight(0xffffff, 0.25);
  const key = new THREE.DirectionalLight(0xffe6c2, 1.2);
  key.position.set(3, 4, 5);
  scene.add(ambient, key);

  clock = new THREE.Clock();
  ready3d = true;
  resize();
  renderer.setAnimationLoop(tick);
}

function resize(){
  if (!ready3d) return;
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // keep the ribbon to the right of the type on wide screens
  const wide = w / h > 1.1;
  camera.position.x = 0;
  if (group){
    group.position.x = wide ? 1.5 : 0.35;
    group.position.y = 0.15;
    group.scale.setScalar(wide ? 0.82 : 0.62);
  }
  camera.updateProjectionMatrix();
}

function tick(){
  if (!ready3d) return;
  const t = clock.getElapsedTime();
  if (visible){
    const time = reduce ? 0 : t;
    ribbons.forEach(r => updateRibbon(r, time));
    if (dust && !reduce){
      dust.rotation.y = time * 0.02;
      dust.position.y = Math.sin(time * 0.25) * 0.25;
    }
    camX += (pointerX * 0.55 - camX) * 0.045;
    camY += (pointerY * 0.4 - camY) * 0.045;
    camera.position.y = camY * 0.8;
    camera.position.z = 6.4;
    camera.lookAt(0, 0, 0);
    group.rotation.y = camX * 0.22 + t * 0.05;
    group.rotation.x = -camY * 0.12;
    renderer.render(scene, camera);
  }
}

window.addEventListener('pointermove', e => {
  pointerX = (e.clientX / window.innerWidth) * 2 - 1;
  pointerY = -((e.clientY / window.innerHeight) * 2 - 1);
}, { passive: true });

window.addEventListener('resize', resize);
try{ init3d(); }catch(e){ ready3d = false; }

if ('IntersectionObserver' in window && inkSection){
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
  }, { threshold: 0.01, rootMargin: '120px 0px' }).observe(inkSection);
}
if ('ResizeObserver' in window && inkSection){
  new ResizeObserver(() => resize()).observe(inkSection);
}

/* ---------------------------------------------------------------- flying tools + looks */
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeIO = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const flierA = document.getElementById('flierA');
const flierB = document.getElementById('flierB');
const flierC = document.getElementById('flierC');

function fly(el, t, from, to, rot0, rot1){
  if (!el) return;
  if (t <= 0 || t >= 1){ el.style.opacity = '0'; return; }
  const e = easeIO(t);
  const x = from[0] + (to[0] - from[0]) * e;
  const y = from[1] + (to[1] - from[1]) * e;
  const r = rot0 + (rot1 - rot0) * e;
  const edge = Math.min(t, 1 - t) / 0.09;
  el.style.opacity = Math.min(1, edge).toFixed(2);
  el.style.transform = `translate3d(${x.toFixed(1)}vw,${y.toFixed(1)}vh,0) rotate(${r.toFixed(1)}deg)`;
}

const looksSec = document.getElementById('looks');
const looksTrack = document.getElementById('looksTrack');
const looksVp = looksSec ? looksSec.querySelector('.looks__viewport') : null;
const lookCards = Array.from(document.querySelectorAll('.look'));

function looksDist(){
  if (!looksTrack || !looksVp) return 0;
  return Math.max(0, looksTrack.scrollWidth - looksVp.clientWidth);
}

function layoutLooks(){
  if (!looksSec) return;
  if (reduce){ looksSec.classList.add('is-static'); looksSec.style.height = ''; return; }
  looksSec.style.height = Math.round(window.innerHeight + looksDist() * 0.92) + 'px';
}

function sectionProgress(id){
  const el = document.getElementById(id);
  if (!el) return -1;
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const total = r.height - vh;
  if (total > 40) return clamp01(-r.top / total);
  return clamp01((vh - r.top) / (vh + r.height));
}

function updateMotion(pageP){
  if (reduce) return;

  fly(flierA, clamp01(pageP / 0.11), [-16, 74], [94, -20], 14, -310);
  fly(flierB, clamp01((sectionProgress('work') - 0.04) / 0.9), [96, 8], [-18, 86], -18, 250);
  fly(flierC, clamp01((sectionProgress('looks') - 0.08) / 0.84), [-14, 62], [92, 88], -6, 190);

  if (looksSec && looksTrack && !looksSec.classList.contains('is-static')){
    const dist = looksDist();
    const total = looksSec.offsetHeight - window.innerHeight;
    const r = looksSec.getBoundingClientRect();
    const t = total > 0 ? clamp01(-r.top / total) : 0;
    looksTrack.style.transform = `translate3d(${(-t * dist).toFixed(1)}px,0,0)`;
  }
}

if (lookCards.length){
  if ('IntersectionObserver' in window && !reduce){
    const lio = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting){ en.target.classList.add('in'); lio.unobserve(en.target); } });
    }, { threshold: 0.12 });
    lookCards.forEach(c => lio.observe(c));
  } else {
    lookCards.forEach(c => c.classList.add('in'));
  }
}

layoutLooks();
let looksRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(looksRaf);
  looksRaf = requestAnimationFrame(() => { layoutLooks(); layoutServices(); updateMotion(scrollP); updateServices(); });
});
window.addEventListener('load', layoutLooks);

/* ---------------------------------------------------------------- scroll */
const nav = document.getElementById('nav');
const line = document.getElementById('scrollLine');
const parallax = Array.from(document.querySelectorAll('[data-parallax]'));
let scrollY = window.scrollY;

function onScroll(){
  scrollY = window.scrollY;
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, scrollY / max) : 0;
  if (line) line.style.transform = `scaleX(${p})`;
  if (nav) nav.classList.toggle('is-scrolled', scrollY > 40);
  scrollP = Math.min(1, scrollY / Math.max(1, window.innerHeight));
  const objS = document.getElementById('objScissors');
  const objC = document.getElementById('objComb');
  const objB = document.getElementById('objBottle');
  if (objS) objS.style.transform = `translate3d(0,${(scrollY * -0.14).toFixed(1)}px,0) rotate(${(-14 + scrollY * 0.02).toFixed(2)}deg)`;
  if (objC) objC.style.transform = `translate3d(0,${(scrollY * -0.26).toFixed(1)}px,0) rotate(${(16 - scrollY * 0.03).toFixed(2)}deg)`;
  if (objB) objB.style.transform = `translate3d(0,${(scrollY * -0.34).toFixed(1)}px,0) rotate(${(-7 + scrollY * 0.04).toFixed(2)}deg)`;

  updateMotion(p);
  updateServices();

  parallax.forEach(el => {
    const r = el.getBoundingClientRect();
    const mid = r.top + r.height / 2 - window.innerHeight / 2;
    const f = parseFloat(el.dataset.parallax) || 0.05;
    el.style.transform = `translate3d(0,${(-mid * f).toFixed(2)}px,0) scale(1.06)`;
  });
}
window.addEventListener('scroll', onScroll, { passive: true });

/* ---------------------------------------------------------------- reveal */
const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
if ('IntersectionObserver' in window && !reduce){
  const io = new IntersectionObserver(entries => {
    entries.forEach((en, i) => {
      if (en.isIntersecting){
        en.target.style.transitionDelay = `${Math.min(i * 70, 240)}ms`;
        en.target.classList.add('in');
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });
  revealEls.forEach(el => io.observe(el));
} else {
  revealEls.forEach(el => el.classList.add('in'));
}

/* ---------------------------------------------------------------- services reveal */
const servicesSec = document.getElementById('services');
const steps = Array.from(document.querySelectorAll('.step'));
const stepRail = document.getElementById('stepRail');
const dots = Array.from(document.querySelectorAll('.svc__dot'));
if (dots[0]) dots[0].classList.add('is-active');

function layoutServices(){
  if (!servicesSec) return;
  if (reduce || !steps.length){
    servicesSec.classList.add('is-static');
    servicesSec.style.height = '';
    return;
  }
  servicesSec.classList.remove('is-static');
  const per = window.innerHeight * (window.innerWidth < 760 ? 0.58 : 0.62);
  servicesSec.style.height = Math.round(window.innerHeight + per * steps.length) + 'px';
}

function sparkle(step){
  if (reduce || !step) return;
  const meta = step.querySelector('.step__meta');
  if (!meta) return;
  const burst = document.createElement('span');
  burst.className = 'spark-burst';
  burst.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 9; i++){
    const bit = document.createElement('i');
    const a = (i / 9) * Math.PI * 2 + 0.35;
    const r = 30 + Math.random() * 40;
    bit.style.setProperty('--x', (Math.cos(a) * r).toFixed(1) + 'px');
    bit.style.setProperty('--y', (Math.sin(a) * r * 0.62 - 12).toFixed(1) + 'px');
    bit.style.setProperty('--d', String(i * 22) + 'ms');
    bit.style.setProperty('--s', (6 + Math.random() * 5).toFixed(1) + 'px');
    burst.appendChild(bit);
  }
  const core = document.createElement('b');
  burst.appendChild(core);
  meta.appendChild(burst);
  setTimeout(() => burst.remove(), 900);
}

function sparklePhoto(dot){
  if (reduce || !dot) return;
  const burst = document.createElement('span');
  burst.className = 'spark-ring';
  burst.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 12; i++){
    const bit = document.createElement('i');
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const edge = 47 + Math.random() * 5;          /* start on the rim of the circle */
    const out = 16 + Math.random() * 20;
    bit.style.left = (Math.cos(a) * edge).toFixed(1) + '%';
    bit.style.top = (Math.sin(a) * edge).toFixed(1) + '%';
    bit.style.setProperty('--x', (Math.cos(a) * out).toFixed(1) + 'px');
    bit.style.setProperty('--y', (Math.sin(a) * out * 0.8 - 6).toFixed(1) + 'px');
    bit.style.setProperty('--d', String(i * 18) + 'ms');
    bit.style.setProperty('--s', (5 + Math.random() * 5).toFixed(1) + 'px');
    burst.appendChild(bit);
  }
  dot.appendChild(burst);
  setTimeout(() => burst.remove(), 1000);
}

function updateServices(){
  if (!servicesSec || !steps.length) return;
  if (servicesSec.classList.contains('is-static')) return;
  const total = servicesSec.offsetHeight - window.innerHeight;
  const r = servicesSec.getBoundingClientRect();
  const p = total > 0 ? clamp01(-r.top / total) : 0;
  const f = p * steps.length;

  steps.forEach((el, i) => {
    const local = f - i;
    const enter = clamp01((local + 0.28) / 0.45);
    const exit = clamp01((local - 0.82) / 0.32);
    const on = local > -0.32 && local < 1.2;
    el.style.opacity = on ? (enter * (1 - exit)).toFixed(3) : '0';
    el.classList.toggle('is-on', local > -0.15 && local < 1.0);
    /* the text hands over cleanly: one name on screen at a time, never two */
    const meta = el.querySelector('.step__meta');
    if (meta){
      const tIn = clamp01((local + 0.10) / 0.10);
      const tOut = clamp01((local - 0.72) / 0.14);
      meta.style.opacity = (tIn * (1 - tOut)).toFixed(3);
      meta.style.visibility = (tIn * (1 - tOut)) > 0.02 ? 'visible' : 'hidden';
    }
    const obj = el.querySelector('.step__obj');
    if (obj){
      const drift = Math.max(-0.6, Math.min(1.4, local));
      obj.style.transform = `translate3d(0,${(-drift * 26).toFixed(1)}px,0) rotate(${(drift * 8 - 4).toFixed(2)}deg) scale(${(1 + drift * 0.05).toFixed(3)})`;
    }
    const ghost = el.querySelector('.step__ghost');
    if (ghost) ghost.style.transform = `translate3d(0,${(-local * 40).toFixed(1)}px,0)`;
  });

  if (stepRail){
    stepRail.style.setProperty('--p', p.toFixed(4));
    const idx = Math.min(steps.length - 1, Math.max(0, Math.floor(f)));
    const prev = stepRail.dataset.active;
    stepRail.dataset.active = String(idx);
    dots.forEach((d, i) => {
      const was = d.classList.contains('is-active');
      d.classList.toggle('is-active', i === idx);
      if (!was && i === idx) sparklePhoto(d);
    });
    if (prev !== undefined && prev !== '' && prev !== String(idx)) sparkle(steps[idx]);
  }
}

layoutServices();
window.addEventListener('load', layoutServices);

/* ---------------------------------------------------------------- booking */
const form = document.getElementById('booking');
const note = document.getElementById('bookingNote');
const SALON_WA = '919121428989';

if (form){
  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = new FormData(form);
    const name = (data.get('name') || '').toString().trim();
    const phone = (data.get('phone') || '').toString().replace(/\D/g, '');
    const service = (data.get('service') || '').toString();
    const date = (data.get('date') || '').toString();

    if (name.length < 2){
      note.textContent = 'Add your name so the salon knows who is coming.';
      note.classList.remove('ok');
      form.querySelector('[name="name"]').focus();
      return;
    }
    if (phone.length < 10){
      note.textContent = 'Add a 10-digit mobile number.';
      note.classList.remove('ok');
      form.querySelector('[name="phone"]').focus();
      return;
    }

    const when = date ? ` on ${date}` : '';
    const msg = `Hi Aniq, I would like to book ${service}${when}. Name: ${name}. Phone: ${phone}.`;
    window.open(`https://wa.me/${SALON_WA}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    note.textContent = 'WhatsApp is opening with your details. Press send there to confirm the slot.';
    note.classList.add('ok');
  });
}

/* kick the first pass after every block above is wired */
onScroll();
