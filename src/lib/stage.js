// Shared Three.js setup used by the imported STEM Lab games.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const PANEL_SHIFT = 145; // px: nudge 3D view right so left control panel doesn't cover center

export function createStage(el, opts = {}) {
  const {
    background = 0x0b1020,
    fov = 50,
    camPos = [8, 6, 10],
    target = [0, 0, 0],
    controls: useControls = true,
    fog = null,
    shadows = true,
    envIntensity = 0.35,
    shiftForPanel = true,
  } = opts;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = background === null ? null : new THREE.Color(background);
  if (fog) scene.fog = new THREE.Fog(fog.color ?? background, fog.near, fog.far);
  let envTex = null;
  if (envIntensity > 0) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    envTex = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    scene.environment = envTex;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = envIntensity;
    }
  }

  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 3000);
  camera.position.set(...camPos);

  let controls = null;
  if (useControls) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.update();
  } else {
    camera.lookAt(...target);
  }

  const tickers = new Set();
  const clock = new THREE.Clock();
  let elapsed = 0;
  let raf = 0;
  let running = true;

  function resize() {
    if (!running) return;
    const w = Math.max(el.clientWidth || window.innerWidth, 100);
    const h = Math.max(el.clientHeight || window.innerHeight, 100);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px';
    renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h;
    if (shiftForPanel && w > 760) camera.setViewOffset(w, h, -PANEL_SHIFT, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  resize();

  function loop() {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    const rawDt = clock.getDelta();
    if (document.hidden) return;
    const dt = Math.min(rawDt, 1 / 20);
    elapsed += dt;
    for (const fn of tickers) fn(dt, elapsed);
    controls?.update();
    renderer.render(scene, camera);
  }
  loop();

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(event, objects, recursive = true) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.x = ((event.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((event.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObjects(objects, recursive);
  }
  function rayFromEvent(event) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.x = ((event.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((event.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray;
  }

  function disposeMat(mat) {
    if (!mat) return;
    for (const k of Object.keys(mat)) {
      const v = mat[k];
      if (v && v.isTexture) v.dispose();
    }
    mat.dispose?.();
  }

  function dispose() {
    running = false;
    cancelAnimationFrame(raf);
    ro.disconnect();
    controls?.dispose();
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      const m = o.material;
      if (Array.isArray(m)) m.forEach(disposeMat);
      else disposeMat(m);
    });
    envTex?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    THREE,
    scene,
    camera,
    renderer,
    controls,
    dom: renderer.domElement,
    onTick: (fn) => {
      tickers.add(fn);
      return () => tickers.delete(fn);
    },
    pick,
    rayFromEvent,
    dispose,
  };
}

export function addDefaultLights(scene, { sun = [6, 12, 8], intensity = 2.2, shadowSize = 12 } = {}) {
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x2a1f3d, 1.1);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, intensity);
  dir.position.set(...sun);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  const s = shadowSize;
  Object.assign(dir.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 60 });
  dir.shadow.bias = -0.0005;
  scene.add(dir);
  return { hemi, dir };
}

export function textSprite(text, { size = 1, color = '#ffffff', bg = null, font = 'bold 96px Segoe UI, sans-serif' } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  function setText(t) {
    g.font = font;
    const w = Math.ceil(g.measureText(t).width) + 40;
    if (c.width !== w) tex.dispose();
    c.width = w;
    c.height = 140;
    g.font = font;
    if (bg) {
      g.fillStyle = bg;
      g.beginPath();
      g.roundRect(0, 0, w, 140, 30);
      g.fill();
    }
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, w / 2, 74);
    tex.needsUpdate = true;
    sprite.scale.set((size * w) / 140, size, 1);
  }
  setText(String(text));
  sprite.userData.setText = (t) => setText(String(t));
  return sprite;
}

export function addStars(scene, count = 2500, radius = 400) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(radius * (0.6 + Math.random() * 0.4));
    pos.set([v.x, v.y, v.z], i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, transparent: true, opacity: 0.8 });
  const pts = new THREE.Points(g, m);
  scene.add(pts);
  return pts;
}
