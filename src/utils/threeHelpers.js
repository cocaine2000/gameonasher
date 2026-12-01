import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Creates a managed Three.js stage inside `container` with shadows, OrbitControls,
 * automatic ResizeObserver, particle burst helper, and leak-free disposal.
 */
export function createStage(container, options = {}) {
  const {
    background = 0x080d1a,
    cameraPos = [0, 12, 22],
    fov = 50,
    enableOrbit = true,
    stars = false,
    fog = true,
  } = options;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  if (fog) {
    scene.fog = new THREE.FogExp2(background, 0.0085);
  }

  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 240);

  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 500);
  camera.position.set(...cameraPos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.prepend(renderer.domElement);

  // Crisp 3-point studio + hemisphere lighting
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.55);
  dirLight.position.set(16, 28, 18);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 95;
  const d = 28;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.5);
  rimLight.position.set(-18, 10, -15);
  scene.add(rimLight);

  let controls = null;
  if (enableOrbit) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxDistance = 120;
    controls.minDistance = 4;
  }

  if (stars) {
    const starGeo = new THREE.BufferGeometry();
    const count = 900;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 70 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
      const tint = 0.75 + Math.random() * 0.25;
      colors[i * 3] = tint;
      colors[i * 3 + 1] = tint;
      colors[i * 3 + 2] = 1.0;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.7, vertexColors: true, transparent: true, opacity: 0.85 });
    scene.add(new THREE.Points(starGeo, starMat));
  }

  // Lightweight 3D particle burst manager
  const bursts = [];
  const particleGeo = new THREE.SphereGeometry(0.16, 6, 6);

  function spawnBurst(origin, color = 0xfbbf24, count = 22, speed = 8) {
    const mat = new THREE.MeshBasicMaterial({ color });
    const group = new THREE.Group();
    const items = [];
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.copy(origin);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.4 + 0.2,
        (Math.random() - 0.5) * 2
      )
        .normalize()
        .multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      group.add(mesh);
      items.push({ mesh, vel });
    }
    scene.add(group);
    bursts.push({ group, mat, items, age: 0, maxAge: 0.85 });
  }

  let rafId = 0;
  let disposed = false;
  const clock = new THREE.Clock();
  const tickCallbacks = new Set();

  function onTick(fn) {
    tickCallbacks.add(fn);
    return () => tickCallbacks.delete(fn);
  }

  function disposeMaterial(mat) {
    if (!mat) return;
    for (const key of Object.keys(mat)) {
      const val = mat[key];
      if (val && val.isTexture) {
        val.dispose();
      }
    }
    mat.dispose?.();
  }

  function animate() {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    const rawDt = clock.getDelta();
    if (document.hidden) return;
    const dt = Math.min(rawDt, 0.05);
    const elapsed = clock.elapsedTime;

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const life = 1 - b.age / b.maxAge;
      if (life <= 0) {
        scene.remove(b.group);
        b.mat.dispose();
        bursts.splice(i, 1);
        continue;
      }
      for (const p of b.items) {
        p.vel.y -= 9.8 * dt * 0.6;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.setScalar(Math.max(0.01, life));
      }
    }

    if (controls) controls.update();
    for (const cb of tickCallbacks) cb(dt, elapsed);
    renderer.render(scene, camera);
  }
  animate();

  const ro = new ResizeObserver(() => {
    if (disposed) return;
    const w = Math.max(container.clientWidth, 100);
    const h = Math.max(container.clientHeight, 100);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(container);

  function dispose() {
    disposed = true;
    cancelAnimationFrame(rafId);
    ro.disconnect();
    if (controls) controls.dispose();
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(disposeMaterial);
        else disposeMaterial(obj.material);
      }
    });
    particleGeo.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    THREE,
    scene,
    camera,
    renderer,
    controls,
    dirLight,
    onTick,
    spawnBurst,
    dispose,
  };
}

/**
 * Syncs range slider CSS custom properties (--attr-min, --attr-max, --control-value)
 * per modern-web-guidance `slider` fallbacks so active track fill works everywhere.
 */
export function wireRangeSliders(root) {
  const sliders = root.querySelectorAll('input[type="range"]');
  sliders.forEach((slider) => {
    const sync = () => {
      slider.style.setProperty('--attr-min', slider.min || '0');
      slider.style.setProperty('--attr-max', slider.max || '100');
      slider.style.setProperty('--control-value', slider.value);
    };
    sync();
    slider.addEventListener('input', sync);
  });
}
