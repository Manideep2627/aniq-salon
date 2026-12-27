import * as THREE from 'three';

/* Opening: a dark stage. Salon tools drop in one after another out of the
   dark, settle, then the camera pushes through them and the ANIQ mark
   strikes. Every frame is a pure function of elapsed ms so it can be seeked. */

export const T = {
  DROPS: [320, 690, 1060, 1430, 1800, 2170],
  FALL: 430,
  ZOOM0: 2380,
  ZOOM1: 3120,
  NAME: 2820,
  HIT: 3450,
  SUB: 3560,
  VEIL: 4040,
  END: 4720
};

const CREAM = '#f2e9dc';
const Z_START = 7.6;
const Z_END = 5.15;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeBack = t => { const c = 1.42; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

const OBJECTS = [
  { src: 'assets/tools/scissors.webp', h: 2.15, x: -1.86, y: -0.28, z: -0.20, rot: -0.30 },
  { src: 'assets/tools/comb.webp', h: 1.28, x: -0.52, y: 0.62, z: -0.85, rot: 0.44 },
  { src: 'assets/tools/dryer.webp', h: 1.78, x: 1.58, y: 0.34, z: -0.45, rot: -0.14 },
  { src: 'assets/tools/lipstick.webp', h: 1.98, x: 2.02, y: -0.60, z: 0.15, rot: 0.26 },
  { src: 'assets/tools/brush.webp', h: 1.46, x: -1.98, y: -1.02, z: 0.25, rot: 0.16 },
  { src: 'assets/tools/bottle.webp', h: 1.66, x: 0.52, y: -0.92, z: 0.45, rot: -0.22 }
];

function metalLetter(ch) {
  const F = 560;
  const font = `500 ${F}px "Cormorant Garamond", Georgia, serif`;
  const meas = document.createElement('canvas').getContext('2d');
  meas.font = font;
  const tw = meas.measureText(ch).width;
  const capH = F * 0.70, pad = F * 0.16;
  const W = Math.ceil(tw + pad * 2), H = Math.ceil(capH + pad * 2);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.font = font; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const cx = W / 2, base = H - pad;
  const depth = F * 0.055, steps = 26;
  for (let i = steps; i >= 1; i--) {
    const k = (i / steps) * depth, shade = lerp(0.16, 0.42, i / steps);
    x.fillStyle = `rgb(${Math.round(96 * shade + 18)},${Math.round(64 * shade + 12)},${Math.round(28 * shade + 6)})`;
    x.fillText(ch, cx + k * 0.28, base + k);
  }
  const top = base - capH;
  const g = x.createLinearGradient(0, top, 0, base);
  g.addColorStop(0.00, '#fff8e8'); g.addColorStop(0.10, '#f6e2b6'); g.addColorStop(0.26, '#dcb26a');
  g.addColorStop(0.42, '#a9772f'); g.addColorStop(0.50, '#7d5119'); g.addColorStop(0.56, '#c99a4e');
  g.addColorStop(0.70, '#f2d9a6'); g.addColorStop(0.84, '#bd8940'); g.addColorStop(1.00, '#6b4717');
  x.fillStyle = g;
  x.fillText(ch, cx, base);
  x.save();
  x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 220; i++) {
    const y = top + Math.random() * capH;
    x.strokeStyle = `rgba(255,255,255,${(Math.random() * 0.05).toFixed(3)})`;
    x.lineWidth = 1; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y + (Math.random() - 0.5) * 2); x.stroke();
  }
  const sh = x.createLinearGradient(W * 0.2, 0, W * 0.8, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,248,226,0.22)');
  sh.addColorStop(0.6, 'rgba(255,255,255,0)');
  x.fillStyle = sh; x.fillRect(0, 0, W, H);
  x.restore();
  x.strokeStyle = 'rgba(255,250,235,0.42)';
  x.lineWidth = Math.max(1, F * 0.004);
  x.strokeText(ch, cx, base);
  const glow = document.createElement('canvas');
  glow.width = W; glow.height = H;
  const gx = glow.getContext('2d');
  gx.filter = `blur(${Math.round(F * 0.045)}px)`;
  gx.drawImage(c, 0, 0);
  gx.filter = 'none';
  return { canvas: c, glow, aspect: W / H };
}

function softDot(size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,244,222,1)');
  g.addColorStop(0.35, 'rgba(255,232,196,0.45)');
  g.addColorStop(1, 'rgba(255,226,180,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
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
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-in';
  const v = x.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.5, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = v; x.fillRect(0, 0, w, h);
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
  x.fillStyle = g; x.fillRect(0, 0, size, size);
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
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-in';
  const s = x.createLinearGradient(0, 0, w, 0);
  s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(0.5, 'rgba(0,0,0,1)'); s.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = s; x.fillRect(0, 0, w, h);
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
  camera.position.set(0, 0.1, Z_START);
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
  const ringTex = tex(ringTexture());
  const loader = new THREE.TextureLoader();

  const FLOOR = -1.62;

  /* ---- stage ------------------------------------------------------- */
  const shaftMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 9),
    new THREE.MeshBasicMaterial({ map: shaft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
  );
  shaftMesh.position.set(0, 2.0, -2.6);
  scene.add(shaftMesh);

  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 6),
    new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0, FLOOR, -0.3);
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
    new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false })
  );
  ring.position.set(0, 0, 0.6);
  scene.add(ring);

  const flash = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false })
  );
  flash.position.set(0, 0, 0.9);
  scene.add(flash);

  const N = window.innerWidth < 760 ? 190 : 360;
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

  /* ---- the tools ---------------------------------------------------- */
  const toolGroup = new THREE.Group();
  scene.add(toolGroup);
  const tools = [];

  OBJECTS.forEach((o, i) => {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.renderOrder = 10 + i;
    toolGroup.add(mesh);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, opacity: 0, color: 0x000000 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1, 1, 1);
    scene.add(shadow);

    const puff = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false })
    );
    puff.position.set(o.x, o.y - 0.1, 0.5);
    scene.add(puff);

    const item = { ...o, mesh, mat, shadow, puff, aspect: 1, i };
    tools.push(item);
    loader.load(o.src, t => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      item.aspect = t.image.width / t.image.height;
      mat.map = t;
      mat.needsUpdate = true;
      item.shadow.scale.set(1.1 * Math.min(1.5, item.aspect), 0.55, 1);
      if (!running) render(lastT);
    });
  });

  /* ---- the name ----------------------------------------------------- */
  const group = new THREE.Group();
  scene.add(group);
  const letters = [];
  let built = false;

  function build() {
    if (built) return;
    built = true;
    const CH = ['A', 'N', 'I', 'Q'];
    const data = CH.map(metalLetter);
    const capH = 2.0, tracking = 0.055;
    const widths = data.map(d => d.aspect * capH);
    const total = widths.reduce((a, b) => a + b, 0) + tracking * (CH.length - 1) * capH;
    let x = -total / 2;
    data.forEach((d, i) => {
      const w = widths[i];
      const geo = new THREE.PlaneGeometry(w, capH);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(d.canvas), transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
      mesh.position.set(x + w / 2, 0, -0.12 * i);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.06, capH * 1.06),
        new THREE.MeshBasicMaterial({ map: tex(d.glow), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false }));
      glow.position.set(mesh.position.x, 0, mesh.position.z - 0.01);
      glow.renderOrder = -1;
      const rc = document.createElement('canvas');
      rc.width = d.canvas.width; rc.height = d.canvas.height;
      const rx = rc.getContext('2d');
      rx.filter = 'blur(' + Math.round(d.canvas.width * 0.012) + 'px)';
      rx.drawImage(d.canvas, 0, 0);
      rx.filter = 'none';
      const refl = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(rc), transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
      refl.scale.y = -1;
      refl.position.set(mesh.position.x, 0, mesh.position.z);
      group.add(glow, mesh, refl);
      letters.push({ mesh, glow, refl, w, i });
      x += w + tracking * capH;
    });
    fit();
  }

  function fit() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * Z_END;
    const visW = visH * camera.aspect;
    const narrow = camera.aspect < 1;

    // tools: keep the cluster inside the frame, stacked taller on phones
    const sx = narrow ? 0.30 : 1;
    const sy = narrow ? 1.02 : 1;
    const sz = narrow ? 0.60 : 1;
    tools.forEach(t => {
      t.px = t.x * sx;
      t.py = t.y * sy;
      t.pz = t.z;
      const hh = t.h * sz;
      t.mesh.geometry.dispose();
      t.mesh.geometry = new THREE.PlaneGeometry(hh * (t.aspect || 0.8), hh);
    });

    if (!built) return;
    const totalW = letters.reduce((a, l) => a + l.w, 0) + 0.055 * 2.0 * (letters.length - 1);
    const wf = narrow ? 0.82 : 0.84;
    const s = Math.min((visW * wf) / totalW, (visH * 0.40) / 2.0);
    group.scale.setScalar(s);
    group.position.y = narrow ? 0.05 : 0;
    const floorY = -1.0;
    letters.forEach(l => { l.refl.position.y = 2 * floorY; l.refl.scale.y = -1; });
  }

  /* ---- frame -------------------------------------------------------- */
  let lastT = 0;

  function render(t) {
    lastT = t;
    const env = t < 300 ? t / 300 : 1;

    const zoom = easeInOut(clamp((t - T.ZOOM0) / (T.ZOOM1 - T.ZOOM0)));
    camera.position.z = lerp(Z_START, Z_END, zoom);
    camera.position.y = 0.1 + Math.sin(t / 1400) * 0.05;
    const hitAge = t - T.HIT;
    let shakeX = 0, shakeY = 0;
    if (hitAge > 0 && hitAge < 420) {
      const k = Math.pow(1 - hitAge / 420, 2);
      shakeX = Math.sin(hitAge * 0.09) * 0.06 * k;
      shakeY = Math.cos(hitAge * 0.11) * 0.05 * k;
    }
    camera.position.x = shakeX;
    camera.position.y += shakeY;
    camera.lookAt(0, -0.02 + shakeY * 0.3, 0);

    shaftMesh.material.opacity = 0.5 * easeOut(clamp(t / 520)) * (1 - zoom * 0.85);
    floorGlow.material.opacity = 0.5 * easeOut(clamp(t / 460)) * (1 - zoom);

    moteMat.opacity = 0.75 * easeOut(clamp(t / 600)) * (1 - clamp((t - 3200) / 700));
    const p = moteGeo.attributes.position;
    for (let i = 0; i < N; i++) {
      const s = seed[i];
      p.array[i * 3] = s.x + Math.sin(t / 2600 + s.r * 9) * 0.5;
      p.array[i * 3 + 1] = s.y + (t / 1000) * s.sp * 0.35;
      if (p.array[i * 3 + 1] > 4.5) p.array[i * 3 + 1] -= 9;
    }
    p.needsUpdate = true;

    // the tools drop in, settle, then blow past the camera
    tools.forEach(tool => {
      const land = T.DROPS[tool.i];
      const start = land - T.FALL;
      const q = clamp((t - start) / T.FALL);
      const fall = Math.pow(q, 2.1);
      const age = t - land;

      let y = lerp(tool.py + 5.6, tool.py, fall);
      if (age > 0) y += 0.20 * Math.sin(Math.PI * clamp(age / 300)) * (1 - clamp(age / 300));

      const rot = tool.rot + (1 - easeOut(q)) * 0.55;
      const push = Math.pow(zoom, 2);
      const dirx = tool.px === 0 ? 0 : Math.sign(tool.px);
      const px = tool.px + dirx * push * 7.5;
      const py = y + (tool.py > 0 ? 1 : -1) * push * 4.5;

      tool.mesh.position.set(px, py, tool.pz + push * 2.4);
      tool.mesh.rotation.z = rot + push * dirx * 0.9;
      tool.mesh.visible = q > 0 && zoom < 0.995;
      const vis = q > 0 ? Math.min(1, q * 3.2) * (1 - Math.pow(zoom, 1.35)) : 0;
      tool.mat.opacity = vis;

      // shadow on the stage floor
      const sh = clamp(q * 1.1);
      tool.shadow.position.set(px, FLOOR + 0.01, tool.pz + 0.2);
      tool.shadow.material.opacity = 0.34 * sh * (1 - zoom);
      const ssc = 0.55 + 0.55 * sh;
      tool.shadow.scale.set(1.25 * Math.min(1.5, tool.aspect) * ssc, 0.6 * ssc, 1);

      // landing puff
      const pk = age > 0 ? age / 430 : 0;
      tool.puff.visible = pk > 0 && pk < 1;
      if (tool.puff.visible) {
        tool.puff.scale.setScalar(lerp(0.45, 1.9, easeOut(pk)) * Math.min(1.6, Math.max(0.7, tool.aspect)));
        tool.puff.material.opacity = 0.32 * Math.pow(1 - pk, 1.8) * (1 - zoom);
      }
    });

    // name
    letters.forEach(l => {
      const t0 = T.NAME + l.i * 90;
      const q = clamp((t - t0) / 470);
      const e = easeBack(q);
      const y = lerp(-1.75, 0, clamp(e));
      l.mesh.position.y = y;
      l.glow.position.y = y;
      l.mesh.material.opacity = clamp(q * 2.6);
      l.glow.material.opacity = 0.42 * clamp(q * 1.8);
      l.mesh.rotation.z = (1 - q) * (l.i % 2 ? 0.05 : -0.05);
      l.mesh.rotation.x = (1 - q) * 0.22;
      const rq = clamp((t - t0 - 380) / 520);
      l.refl.material.opacity = 0.2 * rq;
      l.refl.position.y = 2 * -1.0 - y;
      l.refl.position.z = l.mesh.position.z;
      l.refl.rotation.z = -l.mesh.rotation.z;
      l.refl.scale.y = -1;
      l.refl.visible = rq > 0.01;
      const pop = hitAge > 0 ? 1 + 0.045 * Math.sin(clamp(hitAge / 340) * Math.PI) : 1;
      l.mesh.scale.setScalar(pop);
      l.glow.scale.setScalar(pop);
    });

    const sw = clamp((t - (T.HIT + 40)) / 780);
    sweep.visible = sw > 0 && sw < 1;
    if (sweep.visible) {
      sweep.position.x = lerp(-4.2, 4.2, easeInOut(sw));
      sweep.material.opacity = 0.34 * Math.pow(Math.sin(Math.PI * sw), 0.8);
    }

    ring.visible = hitAge > 0 && hitAge < 780;
    if (ring.visible) {
      const k = hitAge / 780;
      ring.scale.setScalar(lerp(0.5, 7.5, easeOut(k)));
      ring.material.opacity = 0.75 * Math.pow(1 - k, 1.6);
    }

    flash.visible = hitAge > -1 && hitAge < 240;
    if (flash.visible) {
      const k = clamp(hitAge / 240);
      flash.material.opacity = 0.45 * Math.pow(1 - k, 2);
      flash.scale.setScalar(1 + k * 0.6);
    }

    renderer.render(scene, camera);
  }

  /* ---- control ------------------------------------------------------ */
  let raf = 0, start = 0, running = false, revealed = false;

  function paintDom(t) {
    if (veil) {
      const k = clamp((t - T.VEIL) / 550);
      veil.style.clipPath = `circle(${(easeInOut(k) * 145).toFixed(1)}% at 50% 50%)`;
    }
    if (sub) sub.classList.toggle('is-on', t > T.SUB);
    if (rule) rule.classList.toggle('is-on', t > T.SUB - 120);
    root.style.opacity = t > T.END - 330 ? String(Math.max(0, 1 - (t - (T.END - 330)) / 330)) : '';
  }

  function frame() {
    const t = performance.now() - start;
    render(t);
    paintDom(t);
    if (!revealed && t > T.HIT + 450) {
      revealed = true;
      if (onReveal) onReveal();
    }
    if (t > T.END) {
      running = false;
      cancelAnimationFrame(raf);
      if (onDone) onDone();
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  const api = {
    ready: false,
    build: () => { build(); api.ready = true; render(0); paintDom(0); },
    start(withAudio) {
      if (!built) build();
      if (veil) veil.style.clipPath = 'circle(0% at 50% 50%)';
      start = performance.now();
      running = true;
      revealed = false;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      if (withAudio) {
        const audio = document.getElementById('introAudio');
        if (audio) {
          try { audio.currentTime = 0; audio.volume = 0.95; audio.play().catch(() => {}); } catch (e) {}
        }
      }
    },
    seek(ms) {
      if (!built) build();
      render(ms);
      paintDom(ms);
      if (ms > T.HIT + 450) { revealed = true; if (onReveal) onReveal(); }
    },
    stop() { running = false; cancelAnimationFrame(raf); },
    get running() { return running; }
  };

  window.addEventListener('resize', () => { if (built) { fit(); render(lastT); } });
  return api;
}
