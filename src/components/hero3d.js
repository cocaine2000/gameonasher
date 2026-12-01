import * as THREE from 'three';
import { sound } from '../utils/audio.js';
import { progressStore } from '../utils/storage.js';

export function initHero3D(canvas) {
  if (!canvas) return () => {};
  const parent = canvas.parentElement;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, parent.clientWidth / parent.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 15);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(parent.clientWidth, parent.clientHeight, false);

  scene.add(new THREE.AmbientLight(0x93c5fd, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(8, 12, 10);
  scene.add(key);

  const toys = [];

  // 1. Ringed Planet (Left)
  const planetGroup = new THREE.Group();
  const planetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 28, 28),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.15 })
  );
  const ringMesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.16, 12, 48),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.4 })
  );
  ringMesh.rotation.x = Math.PI * 0.38;
  planetGroup.add(planetMesh, ringMesh);
  planetGroup.position.set(-7.2, 1.8, -1.5);
  scene.add(planetGroup);
  toys.push({ mesh: planetGroup, basePos: planetGroup.position.clone(), rotSpeed: [0.005, 0.012], spinBoost: 0, phase: 0 });

  // 2. Glowing Laser Octahedron (Bottom Left)
  const prism = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.15, 0),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.65,
      flatShading: true,
    })
  );
  prism.position.set(-5.8, -2.1, 0.5);
  scene.add(prism);
  toys.push({ mesh: prism, basePos: prism.position.clone(), rotSpeed: [0.014, 0.01], spinBoost: 0, phase: 1.4 });

  // 3. 3D Atom Toy (Top Right)
  const atomGroup = new THREE.Group();
  atomGroup.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 20, 20),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.5 })
    )
  );
  for (let i = 0; i < 3; i++) {
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.05, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    orbit.rotation.set((i * Math.PI) / 3, (i * Math.PI) / 4, 0);
    atomGroup.add(orbit);
  }
  atomGroup.position.set(7.1, 1.9, -1);
  scene.add(atomGroup);
  toys.push({ mesh: atomGroup, basePos: atomGroup.position.clone(), rotSpeed: [0.012, 0.018], spinBoost: 0, phase: 2.6 });

  // 4. Voxel Holo Cluster (Bottom Right)
  const voxelGroup = new THREE.Group();
  const cubeGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
  const offsets = [
    [0, 0, 0, 0xa855f7],
    [0.65, 0, 0, 0x38bdf8],
    [0, 0.65, 0, 0xfbbf24],
    [0, 0, 0.65, 0x34d399],
  ];
  offsets.forEach(([x, y, z, col]) => {
    const c = new THREE.Mesh(cubeGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.25 }));
    c.position.set(x - 0.2, y - 0.2, z - 0.2);
    voxelGroup.add(c);
  });
  voxelGroup.position.set(6.0, -2.0, 0.5);
  scene.add(voxelGroup);
  toys.push({ mesh: voxelGroup, basePos: voxelGroup.position.clone(), rotSpeed: [0.01, 0.015], spinBoost: 0, phase: 3.9 });

  // 5. Wireframe Torus Knot (Far Background Top)
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.85, 0.24, 64, 12),
    new THREE.MeshStandardMaterial({ color: 0x818cf8, wireframe: true })
  );
  knot.position.set(0, 2.8, -3.5);
  scene.add(knot);
  toys.push({ mesh: knot, basePos: knot.position.clone(), rotSpeed: [0.008, 0.011], spinBoost: 0, phase: 5.1 });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let targetMouseX = 0;
  let targetMouseY = 0;

  const onPointerMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    targetMouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    targetMouseY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };

  const onClick = (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(scene.children, true);
    if (hits.length > 0) {
      let root = hits[0].object;
      while (root.parent && root.parent !== scene) root = root.parent;
      const toy = toys.find((t) => t.mesh === root);
      if (toy) {
        toy.spinBoost = 0.32;
        sound.pop(420 + Math.random() * 340);
        progressStore.addBonusXp(5);
      }
    }
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('click', onClick);

  const ro = new ResizeObserver(() => {
    if (!parent.clientWidth || !parent.clientHeight) return;
    camera.aspect = parent.clientWidth / parent.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(parent.clientWidth, parent.clientHeight, false);
  });
  ro.observe(parent);

  let raf = 0;
  let routePaused = false;
  let offscreenPaused = false;
  const clock = new THREE.Clock();

  // Pause hero WebGL rendering when scrolled off-screen across 100+ game cards
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        offscreenPaused = !entry.isIntersecting;
      });
    },
    { rootMargin: '200px' }
  );
  io.observe(parent);

  function tick() {
    raf = requestAnimationFrame(tick);
    if (routePaused || offscreenPaused || document.hidden) return;
    const t = clock.getElapsedTime();
    camera.position.x += (targetMouseX * 1.1 - camera.position.x) * 0.05;
    camera.position.y += (targetMouseY * 0.65 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);

    for (const toy of toys) {
      toy.mesh.position.y = toy.basePos.y + Math.sin(t * 1.6 + toy.phase) * 0.35;
      toy.mesh.rotation.x += toy.rotSpeed[0] + toy.spinBoost;
      toy.mesh.rotation.y += toy.rotSpeed[1] + toy.spinBoost;
      const s = 1 + toy.spinBoost * 1.2;
      toy.mesh.scale.setScalar(s);
      toy.spinBoost *= 0.92;
    }

    renderer.render(scene, camera);
  }
  tick();

  return {
    setPaused(val) {
      routePaused = val;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('click', onClick);
      renderer.dispose();
    },
  };
}
