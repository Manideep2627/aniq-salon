import * as THREE from 'three';

/* Cinematic opening: black stage, a shaft of warm light, brushed-gold ANIQ
   rising out of the floor with its own reflection, a light band sweeping the
   metal, a hit with shockwave, then the cream site floods in from the centre.
   Every frame is a pure function of elapsed ms, so it can be seeked. */

const T_HIT = 2350;
const T_END = 3320;
const CREAM = '#f2e9dc';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeBack = t => {
  const c = 1.42;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

function metalLetter(ch) {
  const F = 560;
  const font = `500 ${F}px "Cormorant Garamond", Georgia, serif`;
  const meas = document.createElement('canvas').getContext('2d');
  meas.font = font;
  const tw = meas.measureText(ch).width;
  const capH = F * 0.70;
  const pad = F * 0.16;
  const W = Math.ceil(tw + pad * 2);
  const H = Math.ceil(capH + pad * 2);

  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.font = font;
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  const cx = W / 2;
  const base = H - pad;

  // extruded body: dark bronze offsets down-right
  const depth = F * 0.055;
  const steps = 26;
  for (let i = steps; i >= 1; i--) {
    const k = (i / steps) * depth;
    const shade = lerp(0.16, 0.42, i / steps);
    x.fillStyle = `rgb(${Math.round(96 * shade + 18)},${Math.round(64 * shade + 12)},${Math.round(28 * shade + 6)})`;
    x.fillText(ch, cx + k * 0.28, base + k);
  }

  // face: warm brushed gold with a dark seam across the middle
  const top = base - capH;
  const g = x.createLinearGradient(0, top, 0, base);
  g.addColorStop(0.00, '#fff8e8');
  g.addColorStop(0.10, '#f6e2b6');
  g.addColorStop(0.26, '#dcb26a');
  g.addColorStop(0.42, '#a9772f');
  g.addColorStop(0.50, '#7d5119');
  g.addColorStop(0.56, '#c99a4e');
  g.addColorStop(0.70, '#f2d9a6');
  g.addColorStop(0.84, '#bd8940');
  g.addColorStop(1.00, '#6b4717');
  x.fillStyle = g;
  x.fillText(ch, cx, base);

  // brushed metal grain, clipped to the glyph
  x.save();
  x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 220; i++) {
    const y = top + Math.random() * capH;
    x.strokeStyle = `rgba(255,255,255,${(Math.random() * 0.05).toFixed(3)})`;
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(W, y + (Math.random() - 0.5) * 2);
    x.stroke();
  }
  // soft vertical sheen
  const sh = x.createLinearGradient(W * 0.2, 0, W * 0.8, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0)');
  sh.addColorStop(0.45, 'rgba(255,248,226,0.22)');
  sh.addColorStop(0.6, 'rgba(255,255,255,0)');
  x.fillStyle = sh;
  x.fillRect(0, 0, W, H);
  x.restore();

  // bright bevel edge
  x.strokeStyle = 'rgba(255,250,235,0.42)';
  x.lineWidth = Math.max(1, F * 0.004);
  x.strokeText(ch, cx, base);

  // blurred copy for the halo
  const glow = document.createElement('canvas');
  glow.width = W; glow.height = H;
  const gx = glow.getContext('2d');
  gx.filter = `blur(${Math.round(F * 0.045)}px)`;
  gx.drawImage(c, 0, 0);
  gx.filter = 'none';

  return { canvas: c, glow, aspect: W / H, capH: capH / H };
}

function softDot(size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,244,222,1)');
  g.addColorStop(0.35, 'rgba(255,232,196,0.45)');
  g.addColorStop(1, 'rgba(255,226,180,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return c;
}

function bandTexture(w = 256, h = 64) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,247,228,0)');
  g.addColorStop(0.5, 'rgba(255,250,238,0.95)');
  g.addColorStop(1, 'rgba(255,247,228,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-in';
  const v = x.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.5, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = v;
  x.fillRect(0, 0, w, h);
  return c;
}

function ringTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const r = size / 2;
  const g = x.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,244,220,0)');
  g.addColorStop(0.62, 'rgba(255,244,220,0)');
  g.addColorStop(0.80, 'rgba(255,246,226,0.85)');
  g.addColorStop(0.90, 'rgba(255,232,190,0.20)');
  g.addColorStop(1, 'rgba(255,232,190,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return c;
}

function shaftTexture(w = 256, h = 512) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,240,210,0.85)');
  g.addColorStop(0.55, 'rgba(255,232,190,0.28)');
  g.addColorStop(1, 'rgba(255,226,180,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  // soften the sides
  x.globalCompositeOperation = 'destination-in';
  const s = x.createLinearGradient(0, 0, w, 0);
  s.addColorStop(0, 'rgba(0,0,0,0)');
  s.addColorStop(0.5, 'rgba(0,0,0,1)');
  s.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = s;
  x.fillRect(0, 0, w, h);
  return c;
}

export function createIntro(root, { onReveal, onDone } = {}) {
  const canvas = root.querySelector('.intro__canvas');
  const veil = root.querySelector('.intro__veil');
  const sub = root.querySelector('.intro__sub');
  const rule = root.querySelector('.intro__rule');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x060605, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
  camera.position.set(0, 0.1, 7.4);
  camera.lookAt(0, -0.05, 0);

  const tex = c => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const dot = tex(softDot());
  const band = tex(bandTexture());
  const shaft = tex(shaftTexture());

  // ---- the name -------------------------------------------------------
  const group = new THREE.Group();
  scene.add(group);
  const letters = [];
  let built = false;

  function build() {
    if (built) return;
    built = true;
    const CH = ['A', 'N', 'I', 'Q'];
    const data = CH.map(metalLetter);
    const capH = 2.0;
    const tracking = 0.055;
    const widths = data.map(d => d.aspect * capH);
    const total = widths.reduce((a, b) => a + b, 0) + tracking * (CH.length - 1) * capH;

    let x = -total / 2;
    data.forEach((d, i) => {
      const w = widths[i];
      const geo = new THREE.PlaneGeometry(w, capH);
      const mat = new THREE.MeshBasicMaterial({
        map: tex(d.canvas), transparent: true, depthWrite: false, toneMapped: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x + w / 2, 0, -0.12 * i);

      const glowMat = new THREE.MeshBasicMaterial({
        map: tex(d.glow), transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0.5, toneMapped: false
      });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.06, capH * 1.06), glowMat);
      glow.position.set(mesh.position.x, 0, mesh.position.z - 0.01);
      glow.renderOrder = -1;

      const rc = document.createElement('canvas');
      rc.width = d.canvas.width; rc.height = d.canvas.height;
      const rx = rc.getContext('2d');
      rx.filter = 'blur(' + Math.round(d.canvas.width * 0.012) + 'px)';
      rx.drawImage(d.canvas, 0, 0);
      rx.filter = 'none';
      const reflMat = new THREE.MeshBasicMaterial({
        map: tex(rc), transparent: true, depthWrite: false, opacity: 0, toneMapped: false
      });
      const refl = new THREE.Mesh(geo, reflMat);
      refl.scale.y = -1;
      refl.position.set(mesh.position.x, 0, mesh.position.z);

      group.add(glow, mesh, refl);
      letters.push({ mesh, glow, refl, w, baseX: mesh.position.x, i });
      x += w + tracking * capH;
    });
    fit();
  }

  // ---- stage dressing -------------------------------------------------
  const shaftMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 9),
    new THREE.MeshBasicMaterial({ map: shaft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
  );
  shaftMesh.position.set(0, 2.2, -2.4);
  scene.add(shaftMesh);

  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 5),
    new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.18 })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0, -1.55, 0);
  scene.add(floorGlow);

  const sweep = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2.9),
    new THREE.MeshBasicMaterial({ map: band, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
  );
  sweep.position.set(-5, 0, 0.35);
  sweep.rotation.z = -0.22;
  scene.add(sweep);

  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: tex(ringTexture()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false })
  );
  ring.position.set(0, 0, 0.6);
  scene.add(ring);

  const flash = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false })
  );
  flash.position.set(0, 0, 0.9);
  scene.add(flash);

  // drifting motes
  const N = window.innerWidth < 760 ? 200 : 380;
  const pos = new Float32Array(N * 3);
  const seed = [];
  for (let i = 0; i < N; i++) {
    const s = { x: (Math.random() - 0.5) * 16, y: (Math.random() - 0.5) * 9, z: -4.5 + Math.random() * 6, r: Math.random(), sp: 0.25 + Math.random() * 0.9 };
    seed.push(s);
    pos[i * 3] = s.x; pos[i * 3 + 1] = s.y; pos[i * 3 + 2] = s.z;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const moteMat = new THREE.PointsMaterial({
    size: 0.042, map: dot, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0, color: 0xffe9c6, sizeAttenuation: true
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  // hair-thin light streaks
  const streaks = [];
  const streakGeo = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({
      map: band, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      opacity: 0, color: i % 3 === 0 ? 0xffffff : 0xffdfa8
    }));
    const t0 = 80 + Math.random() * 2000;
    streaks.push({
      mesh: m, t0, dur: 420 + Math.random() * 380,
      y: (Math.random() - 0.5) * 6.4, z: -3 + Math.random() * 5,
      w: 2.4 + Math.random() * 7, h: 0.012 + Math.random() * 0.05,
      dir: Math.random() > 0.25 ? 1 : -1, a: 0.25 + Math.random() * 0.6
    });
    scene.add(m);
  }

  const burst = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({
      map: band, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      opacity: 0, color: 0xfff1d2
    }));
    const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
    burst.push({ mesh: m, a, len: 1.1 + Math.random() * 1.8, z: 0.2 + Math.random() * 0.6, sp: 2.4 + Math.random() * 2.6 });
    scene.add(m);
  }

  function fit() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!built) return;
    const visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    const visW = visH * camera.aspect;
    const totalW = letters.reduce((a, l) => a + l.w, 0) + 0.055 * 2.0 * (letters.length - 1);
    const wf = camera.aspect < 1 ? 0.86 : 0.90;
    const s = Math.min((visW * wf) / totalW, (visH * 0.40) / 2.0);
    group.scale.setScalar(s);
    group.position.y = h > w ? 0.05 : 0;
    const floorY = -1.0;
    letters.forEach(l => {
      l.refl.position.y = 2 * floorY - 0;
      l.refl.scale.y = -1;
    });
    floorGlow.position.y = floorY;
  }

  // ---- frame ----------------------------------------------------------
  function render(t) {
    const env = t < 300 ? t / 300 : 1;

    // camera: slow push, tiny drift, shake on the hit
    const push = easeInOut(clamp((t - 150) / 2100));
    camera.position.z = lerp(7.4, 6.05, push);
    camera.position.y = 0.1 + Math.sin(t / 1400) * 0.05;
    const hitAge = t - T_HIT;
    let shakeX = 0, shakeY = 0;
    if (hitAge > 0 && hitAge < 420) {
      const k = (1 - hitAge / 420) ** 2;
      shakeX = Math.sin(hitAge * 0.09) * 0.06 * k;
      shakeY = Math.cos(hitAge * 0.11) * 0.05 * k;
    }
    camera.position.x = shakeX;
    camera.position.y += shakeY;
    camera.lookAt(0, -0.02 + shakeY * 0.3, 0);

    shaftMesh.material.opacity = 0.55 * easeOut(clamp(t / 520)) * (1 - clamp((t - 1900) / 600) * 0.75);

    moteMat.opacity = 0.85 * easeOut(clamp(t / 600)) * (1 - clamp((t - 2450) / 700));
    const p = moteGeo.attributes.position;
    for (let i = 0; i < N; i++) {
      const s = seed[i];
      p.array[i * 3] = s.x + Math.sin(t / 2600 + s.r * 9) * 0.5;
      p.array[i * 3 + 1] = s.y + (t / 1000) * s.sp * 0.35;
      if (p.array[i * 3 + 1] > 4.5) p.array[i * 3 + 1] -= 9;
    }
    p.needsUpdate = true;

    streaks.forEach(s => {
      const k = (t - s.t0) / s.dur;
      const on = k > 0 && k < 1;
      s.mesh.visible = on;
      if (!on) return;
      const e = easeOut(k);
      const from = s.dir > 0 ? -9 : 9;
      const to = s.dir > 0 ? 9 : -9;
      s.mesh.position.set(lerp(from, to, e), s.y, s.z);
      s.mesh.scale.set(s.w, s.h, 1);
      s.mesh.material.opacity = s.a * Math.sin(Math.PI * k) * env;
    });

    // letters rise
    letters.forEach(l => {
      const t0 = 250 + l.i * 120;
      const q = clamp((t - t0) / 560);
      const e = easeBack(q);
      const y = lerp(-1.75, 0, clamp(e));
      l.mesh.position.y = y;
      l.glow.position.y = y;
      l.mesh.material.opacity = clamp(q * 2.6);
      l.glow.material.opacity = 0.42 * clamp(q * 1.8);
      l.mesh.rotation.z = (1 - q) * (l.i % 2 ? 0.05 : -0.05);
      l.mesh.rotation.x = (1 - q) * 0.22;

      // reflection appears once the letter is standing
      const rq = clamp((t - t0 - 380) / 520);
      l.refl.material.opacity = 0.2 * rq;
      l.refl.position.y = 2 * -1.0 - y;
      l.refl.position.z = l.mesh.position.z;
      l.refl.rotation.z = -l.mesh.rotation.z;
      l.refl.scale.y = -1;
      l.refl.visible = rq > 0.01;

      // hit pop
      const pop = hitAge > 0 ? 1 + 0.045 * Math.sin(clamp(hitAge / 340) * Math.PI) : 1;
      const sc = pop;
      l.mesh.scale.setScalar(sc);
      l.glow.scale.setScalar(sc);
    });

    // light band sweeps the metal
    const sw = clamp((t - 980) / 820);
    sweep.visible = sw > 0 && sw < 1;
    if (sweep.visible) {
      sweep.position.x = lerp(-4.2, 4.2, easeInOut(sw));
      sweep.material.opacity = 0.34 * Math.pow(Math.sin(Math.PI * sw), 0.8);
    }

    // hit: shockwave
    ring.visible = hitAge > 0 && hitAge < 780;
    if (ring.visible) {
      const k = hitAge / 780;
      const r = lerp(0.5, 7.5, easeOut(k));
      ring.scale.setScalar(r);
      ring.material.opacity = 0.75 * Math.pow(1 - k, 1.6);
    }

    flash.visible = hitAge > -1 && hitAge < 240;
    if (flash.visible) {
      const k = clamp(hitAge / 240);
      flash.material.opacity = 0.45 * Math.pow(1 - k, 2);
      flash.scale.setScalar(1 + k * 0.6);
    }

    burst.forEach(b => {
      const on = hitAge > 0 && hitAge < 460;
      b.mesh.visible = on;
      if (!on) return;
      const k = hitAge / 460;
      const d = easeOut(k) * b.sp;
      b.mesh.position.set(Math.cos(b.a) * d, Math.sin(b.a) * d * 0.6, b.z);
      b.mesh.rotation.z = b.a;
      b.mesh.scale.set(b.len, 0.03 + 0.05 * (1 - k), 1);
      b.mesh.material.opacity = 0.6 * Math.pow(1 - k, 2.4);
    });

    renderer.render(scene, camera);
  }

  // ---- control --------------------------------------------------------
  let raf = 0, start = 0, running = false, revealed = false;

  function frame() {
    const t = performance.now() - start;
    render(t);
    if (!revealed && t > T_HIT + 450) {
      revealed = true;
      if (onReveal) onReveal();
    }
    if (t > T_HIT + 420 && veil) {
      const k = clamp((t - T_HIT - 420) / 560);
      const r = easeInOut(k) * 145;
      veil.style.clipPath = `circle(${r}% at 50% 50%)`;
    }
    if (t > T_END - 330) root.style.opacity = String(Math.max(0, 1 - (t - (T_END - 330)) / 330));
    if (t > T_END) {
      running = false;
      cancelAnimationFrame(raf);
      if (onDone) onDone();
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  const api = {
    ready: false,
    build: () => { build(); api.ready = true; render(0); },
    start(withAudio) {
      if (!built) build();
      if (veil) veil.style.clipPath = 'circle(0% at 50% 50%)';
      if (sub) sub.classList.remove('is-on');
      start = performance.now();
      running = true;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      if (sub) setTimeout(() => sub.classList.add('is-on'), 1620);
      if (rule) setTimeout(() => rule.classList.add('is-on'), 1500);
      if (withAudio) {
        const audio = document.getElementById('introAudio');
        if (audio) {
          try { audio.currentTime = 0; audio.volume = 0.95; audio.play().catch(() => {}); } catch (e) {}
        }
      }
    },
    seek(ms) { if (!built) build(); render(ms); },
    stop() { running = false; cancelAnimationFrame(raf); },
    get running() { return running; }
  };

  if (new URLSearchParams(location.search).has('still')) window.__introScene = { scene, camera, ring, flash, burst, motes, sweep };

  window.addEventListener('resize', () => { if (built) fit(); });
  return api;
}
