import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const canvas = document.getElementById('scene');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10141c);
scene.fog = new THREE.Fog(0x10141c, 30, 90);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
camera.position.set(10, 8, 12);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 2, 0);

scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x20262f, 0.7));

const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(8, 14, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -12;
sun.shadow.camera.right = 12;
sun.shadow.camera.top = 12;
sun.shadow.camera.bottom = -12;
scene.add(sun);

const grid = new THREE.GridHelper(40, 40, 0x2a3242, 0x1b2230);
grid.position.y = -0.01;
scene.add(grid);

const metal = new THREE.MeshStandardMaterial({ color: 0x8a94a6, metalness: 0.8, roughness: 0.35 });
const darkMetal = new THREE.MeshStandardMaterial({ color: 0x59616f, metalness: 0.85, roughness: 0.3 });
const accentMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.4, roughness: 0.5 });
const gold = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.9, roughness: 0.25 });

function box(w, h, d, mat, pos, rotY = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(...pos);
  m.rotation.y = rotY;
  return m;
}

function cylinder(r, h, mat, pos) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), mat);
  m.position.set(...pos);
  return m;
}

const PARTS = [
  {
    name: 'Plaque de base',
    desc: 'Socle en aluminium usiné, 6 × 4 unités, trous de fixation aux quatre coins.',
    mesh: box(6, 0.5, 4, metal, [0, 0.25, 0]),
    dir: [0, 0, 0],
  },
  {
    name: 'Pilier avant gauche',
    desc: 'Colonne de support cylindrique, fixée à la plaque de base par 2 boulons M8.',
    mesh: cylinder(0.28, 3, darkMetal, [-2.5, 2, -1.5]),
    dir: [-0.8, 1.4, -0.6],
  },
  {
    name: 'Pilier avant droit',
    desc: 'Colonne de support cylindrique, fixée à la plaque de base par 2 boulons M8.',
    mesh: cylinder(0.28, 3, darkMetal, [2.5, 2, -1.5]),
    dir: [0.8, 1.4, -0.6],
  },
  {
    name: 'Pilier arrière gauche',
    desc: 'Colonne de support cylindrique, fixée à la plaque de base par 2 boulons M8.',
    mesh: cylinder(0.28, 3, darkMetal, [-2.5, 2, 1.5]),
    dir: [-0.8, 1.4, 0.6],
  },
  {
    name: 'Pilier arrière droit',
    desc: 'Colonne de support cylindrique, fixée à la plaque de base par 2 boulons M8.',
    mesh: cylinder(0.28, 3, darkMetal, [2.5, 2, 1.5]),
    dir: [0.8, 1.4, 0.6],
  },
  {
    name: 'Plateau supérieur',
    desc: 'Plateau de montage supérieur, 6 × 4 unités, reposant sur les quatre piliers.',
    mesh: box(6, 0.4, 4, metal, [0, 3.7, 0]),
    dir: [0, 2.2, 0],
  },
  {
    name: 'Bloc moteur',
    desc: 'Unité motrice principale montée sur le plateau supérieur.',
    mesh: box(1.8, 1.4, 1.4, accentMat, [1.4, 4.6, 0]),
    dir: [1.2, 1.6, 0.4],
  },
  {
    name: 'Carte de contrôle',
    desc: 'Module électronique de pilotage, connecté au bloc moteur.',
    mesh: box(1.4, 0.25, 1, darkMetal, [-1.2, 4.1, 0.6]),
    dir: [-1.4, 1.8, 0.8],
  },
  {
    name: 'Arbre de transmission',
    desc: 'Arbre acier reliant le bloc moteur au réducteur.',
    mesh: cylinder(0.16, 2.2, gold, [1.4, 4.6, 1.2]),
    dir: [0.6, 2.4, 1.4],
  },
  {
    name: 'Boulon central',
    desc: 'Boulon de bridage M12, couple de serrage 45 N·m.',
    mesh: cylinder(0.22, 0.6, gold, [0, 4.2, 0]),
    dir: [0, 3, 0],
  },
];

const partsGroup = new THREE.Group();
scene.add(partsGroup);

PARTS.forEach((part, index) => {
  part.mesh.castShadow = true;
  part.mesh.receiveShadow = true;
  part.home = new THREE.Vector3(...part.mesh.position.toArray());
  part.dir = new THREE.Vector3(...part.dir).multiplyScalar(2.2);
  part.index = index;
  part.mesh.userData.part = part;
  partsGroup.add(part.mesh);
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let selected = null;

const partsList = document.getElementById('parts-list');
const partInfo = document.getElementById('part-info');

PARTS.forEach((part) => {
  const li = document.createElement('li');
  li.textContent = part.name;
  li.addEventListener('click', () => selectPart(part));
  partsList.appendChild(li);
  part.listItem = li;
});

function selectPart(part) {
  if (selected) {
    selected.mesh.material.emissive.setHex(0x000000);
    selected.listItem.classList.remove('selected');
  }
  selected = part;
  if (part) {
    part.mesh.material.emissive.setHex(0x1d3f8f);
    part.listItem.classList.add('selected');
    partInfo.classList.remove('empty');
    partInfo.innerHTML = `<strong>${part.name}</strong>${part.desc}`;
  } else {
    partInfo.classList.add('empty');
    partInfo.textContent = 'Cliquez sur une pièce dans la scène';
  }
}

function pick(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(partsGroup.children);
  return hits.length ? hits[0].object.userData.part : null;
}

let downX = 0;
let downY = 0;

canvas.addEventListener('pointerdown', (e) => {
  downX = e.clientX;
  downY = e.clientY;
});

canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
  selectPart(pick(e));
});

const slider = document.getElementById('explode-slider');
const btnAssemble = document.getElementById('btn-assemble');
const btnExplode = document.getElementById('btn-explode');

let currentT = 0.35;
let targetT = 0.35;
slider.value = String(Math.round(currentT * 100));

slider.addEventListener('input', () => {
  targetT = slider.value / 100;
  currentT = targetT;
});

btnAssemble.addEventListener('click', () => {
  targetT = 0;
});

btnExplode.addEventListener('click', () => {
  targetT = 1;
});

function applyT(t) {
  PARTS.forEach((part) => {
    part.mesh.position.copy(part.home).addScaledVector(part.dir, t);
  });
}

function resize() {
  const width = canvas.clientWidth || window.innerWidth - 300;
  const height = canvas.clientHeight || window.innerHeight;
  camera.aspect(width / height);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  currentT += (targetT - currentT) * Math.min(1, dt * 6);
  applyT(currentT);
  if (selected && targetT === 0 && currentT < 0.01) {
    selected.mesh.position.y += Math.sin(clock.elapsedTime * 4) * 0.004;
  }
  controls.update();
  renderer.render(scene, camera);
}

animate();
