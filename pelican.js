import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfe3f2, 25, 110);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(-4.6, 2.4, 5.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 1.2, 0);
controls.enabled = false;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 2;
controls.maxDistance = 40;

const UP = new THREE.Vector3(0, 1, 0);
const XPLUS = new THREE.Vector3(1, 0, 0);
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _c1 = new THREE.Color();

function std(color, metalness = 0, roughness = 0.8) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function setBone(mesh, a, b) {
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  _v1.subVectors(b, a);
  if (_v1.lengthSq() < 1e-8) _v1.set(1, 0, 0);
  _v1.normalize();
  mesh.quaternion.setFromUnitVectors(UP, _v1);
}

function tube(p1, p2, r, mat) {
  const len = p1.distanceTo(p2);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
  setBone(m, p1, p2);
  m.castShadow = true;
  return m;
}

const _ik1 = new THREE.Vector3();
const _ik2 = new THREE.Vector3();

function solveIK(a, b, l1, l2, pole, out) {
  _ik1.subVectors(b, a);
  let d = _ik1.length();
  const maxD = (l1 + l2) * 0.999;
  if (d > maxD) {
    _ik1.multiplyScalar(maxD / d);
    d = maxD;
  }
  if (d < 1e-5) { out.copy(a).addScaledVector(XPLUS, l1); return out; }
  const dir = _ik1.multiplyScalar(1 / d);
  const a1 = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a1 * a1));
  _ik2.copy(pole).addScaledVector(dir, -pole.dot(dir));
  if (_ik2.lengthSq() < 1e-8) _ik2.set(0, 0, 1);
  _ik2.normalize();
  out.copy(a).addScaledVector(dir, a1).addScaledVector(_ik2, h);
  return out;
}

const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x4a5240, 0.65);
scene.add(hemi);

const dirLight = new THREE.DirectionalLight(0xfff1cf, 2.4);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.left = -14;
dirLight.shadow.camera.right = 14;
dirLight.shadow.camera.top = 14;
dirLight.shadow.camera.bottom = -14;
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 90;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);
scene.add(dirLight.target);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTop: { value: new THREE.Color(0x2e6fd0) },
    uHorizon: { value: new THREE.Color(0xbfe0f5) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(0xfff1cf) },
    uDay: { value: 1 },
  },
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uTop;
    uniform vec3 uHorizon;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform float uDay;
    varying vec3 vDir;
    void main() {
      float h = clamp(vDir.y, 0.0, 1.0);
      vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
      if (vDir.y < 0.0) col = mix(uHorizon, uHorizon * 0.55, clamp(-vDir.y * 3.0, 0.0, 1.0));
      float d = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
      col += uSunColor * (pow(d, 600.0) * 1.4 + pow(d, 8.0) * 0.20 * uDay);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 16), skyMat);
scene.add(sky);

const sunMesh = new THREE.Mesh(
  new THREE.SphereGeometry(4, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xffedc0, fog: false })
);
scene.add(sunMesh);

const moonMesh = new THREE.Mesh(
  new THREE.SphereGeometry(2.6, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xdfe6f0, fog: false })
);
scene.add(moonMesh);

const starGeo = new THREE.BufferGeometry();
{
  const n = 420;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(Math.random() * 0.85);
    const r = 150;
    arr[i * 3] = r * Math.sin(ph) * Math.cos(th);
    arr[i * 3 + 1] = r * Math.cos(ph);
    arr[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
}
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.8, transparent: true, opacity: 0, fog: false });
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

const seaMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uDay: { value: 1 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(0xfff1cf) },
    uFogColor: { value: new THREE.Color(0xcfe3f2) },
  },
  vertexShader: `
    uniform float uTime;
    varying vec3 vW;
    varying vec3 vN;
    void main() {
      vec3 wpos = (modelMatrix * vec4(position, 1.0)).xyz;
      float w1 = sin(wpos.x * 0.35 + uTime * 1.2) * 0.09;
      float w2 = sin(wpos.z * 0.5 - uTime * 0.8) * 0.07;
      float w3 = sin((wpos.x + wpos.z) * 0.22 + uTime * 0.5) * 0.05;
      wpos.y += w1 + w2 + w3;
      float dx = 0.35 * cos(wpos.x * 0.35 + uTime * 1.2) * 0.09 + 0.22 * cos((wpos.x + wpos.z) * 0.22 + uTime * 0.5) * 0.05;
      float dz = 0.5 * cos(wpos.z * 0.5 - uTime * 0.8) * 0.07 + 0.22 * cos((wpos.x + wpos.z) * 0.22 + uTime * 0.5) * 0.05;
      vN = normalize(vec3(-dx, 1.0, -dz));
      vW = wpos;
      gl_Position = projectionMatrix * viewMatrix * vec4(wpos, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uDay;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uFogColor;
    varying vec3 vW;
    varying vec3 vN;
    void main() {
      vec3 deep = vec3(0.035, 0.16, 0.30);
      vec3 shallow = vec3(0.10, 0.42, 0.55);
      vec3 col = mix(shallow, deep, smoothstep(6.0, 22.0, vW.z));
      float band = sin(vW.x * 2.1 - uTime * 2.2 + sin(vW.z * 3.0 + uTime) * 1.4);
      float foam = (1.0 - smoothstep(5.0, 5.9, vW.z)) * (0.55 + 0.45 * band);
      foam = max(foam, smoothstep(0.86, 1.0, band) * (1.0 - smoothstep(6.0, 20.0, vW.z)) * 0.5);
      col = mix(col, vec3(0.93, 0.97, 1.0), clamp(foam, 0.0, 1.0));
      vec3 viewDir = normalize(cameraPosition - vW);
      vec3 halfV = normalize(viewDir + normalize(uSunDir));
      float spec = pow(max(dot(vN, halfV), 0.0), 90.0);
      col += uSunColor * spec * 1.3;
      col *= mix(0.28, 1.0, uDay);
      float fogF = smoothstep(30.0, 105.0, distance(vW.xz, cameraPosition.xz));
      col = mix(col, uFogColor, fogF);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const seaGeo = new THREE.PlaneGeometry(260, 130, 100, 50);
seaGeo.rotateX(-Math.PI / 2);
const sea = new THREE.Mesh(seaGeo, seaMat);
sea.position.z = 70;
scene.add(sea);

const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, 70), std(0x5d9b4f, 0, 1));
grass.rotation.x = -Math.PI / 2;
grass.position.set(0, 0, -36.6);
grass.receiveShadow = true;
scene.add(grass);

const sand = new THREE.Mesh(new THREE.PlaneGeometry(260, 3.8), std(0xe6d29a, 0, 1));
sand.rotation.x = -Math.PI / 2;
sand.position.set(0, -0.015, 3.5);
sand.receiveShadow = true;
scene.add(sand);

const wetSand = new THREE.Mesh(new THREE.PlaneGeometry(260, 0.9), std(0xc4ad74, 0, 0.9));
wetSand.rotation.x = -Math.PI / 2;
wetSand.position.set(0, -0.008, 4.9);
scene.add(wetSand);

const road = new THREE.Mesh(new THREE.BoxGeometry(260, 0.12, 3.2), std(0x3a3f46, 0, 0.95));
road.position.y = 0;
road.receiveShadow = true;
scene.add(road);

const lineMat = std(0xe8e8e8, 0, 0.7);
for (const z of [-1.45, 1.45]) {
  const edge = new THREE.Mesh(new THREE.BoxGeometry(260, 0.02, 0.08), lineMat);
  edge.position.set(0, 0.07, z);
  scene.add(edge);
}

const scrollItems = [];

function addScenery(mesh, wrapZ) {
  mesh.position.x = (Math.random() * 2 - 1) * 75;
  scene.add(mesh);
  scrollItems.push({ obj: mesh, wrapZ });
  return mesh;
}

function makePalm() {
  const g = new THREE.Group();
  const h = 2.6 + Math.random() * 1.8;
  const lean = 0.25 + Math.random() * 0.35;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 0.3, h * 0.4, 0.05),
    new THREE.Vector3(lean * 0.8, h * 0.75, -0.06),
    new THREE.Vector3(lean * 1.5, h, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.09, 7), std(0x8a6a45, 0, 0.95));
  trunk.castShadow = true;
  g.add(trunk);
  const crown = new THREE.Group();
  crown.position.copy(curve.getPoint(1));
  const leafMat = std(0x2f8f46, 0, 0.85);
  leafMat.side = THREE.DoubleSide;
  for (let i = 0; i < 8; i++) {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42, 6, 1), leafMat);
    leaf.position.x = 0.75;
    const holder = new THREE.Group();
    holder.rotation.y = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
    holder.rotation.z = -0.45 - Math.random() * 0.4;
    leaf.geometry.translate(0.85, 0, 0);
    holder.add(leaf);
    crown.add(holder);
  }
  for (let i = 0; i < 3; i++) {
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), std(0x6b4e2e, 0, 0.9));
    coco.position.set((Math.random() - 0.5) * 0.25, -0.12, (Math.random() - 0.5) * 0.25);
    crown.add(coco);
  }
  g.add(crown);
  g.userData.crown = crown;
  g.userData.phase = Math.random() * 10;
  const zc = Math.random() < 0.5 ? 2.3 + Math.random() * 1.6 : -(4 + Math.random() * 11);
  g.position.z = zc;
  addScenery(g);
  return g;
}

for (let i = 0; i < 12; i++) makePalm();

for (let i = 0; i < 9; i++) {
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5), std(0x8b8f96, 0, 1));
  rock.scale.set(0.6 + Math.random(), 0.4 + Math.random() * 0.5, 0.6 + Math.random());
  rock.rotation.y = Math.random() * Math.PI;
  rock.castShadow = true;
  rock.position.y = 0.1;
  rock.position.z = Math.random() < 0.5 ? 2.2 + Math.random() * 2 : -(2.5 + Math.random() * 10);
  addScenery(rock);
}

const grassPatch = std(0x6fae5c, 0, 1);
for (let i = 0; i < 55; i++) {
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 5), grassPatch);
  tuft.position.set((Math.random() * 2 - 1) * 75, 0.12, -(2 + Math.random() * 25));
  addScenery(tuft);
}

const flowerColors = [0xff6b81, 0xffd93d, 0xa29bfe, 0xffffff];
for (let i = 0; i < 18; i++) {
  const fg = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), std(0x3f7d3a, 0, 0.9));
  stem.position.y = 0.11;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 8),
    std(flowerColors[i % flowerColors.length], 0, 0.7)
  );
  head.position.y = 0.24;
  fg.add(stem, head);
  fg.position.z = -(2 + Math.random() * 14);
  addScenery(fg);
}

for (let i = 0; i < 2; i++) {
  const pg = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), std(0xd8d8d8, 0.6, 0.4));
  pole.position.y = 0.75;
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.35, 10), std(i ? 0x3b82f6 : 0xe17055, 0, 0.8));
  top.position.y = 1.55;
  pole.castShadow = true;
  top.castShadow = true;
  pg.add(pole, top);
  pg.position.y = 0;
  pg.position.z = 2.2 + Math.random() * 1.2;
  addScenery(pg);
}

for (let i = 0; i < 3; i++) {
  const towel = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 1.1), std([0xff8fa3, 0x74c0fc, 0xffe066][i], 0, 0.9));
  towel.position.set((Math.random() * 2 - 1) * 60, 0.01, 2.4 + Math.random() * 1.4);
  towel.rotation.y = (Math.random() - 0.5) * 0.8;
  addScenery(towel);
}

const buoys = [];
for (let i = 0; i < 3; i++) {
  const bg = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), std(0xe74c3c, 0, 0.6));
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), std(0x2b2f36, 0, 0.7));
  stick.position.y = 0.3;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffb703 }));
  lamp.position.y = 0.58;
  bg.add(body, stick, lamp);
  bg.position.set((Math.random() * 2 - 1) * 70, -0.05, 9 + Math.random() * 14);
  bg.userData.phase = Math.random() * 10;
  scene.add(bg);
  buoys.push(bg);
}

const dashMat = std(0xf2f2f2, 0, 0.7);
for (let i = 0; i < 26; i++) {
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.12), dashMat);
  dash.position.set(-75 + i * 6, 0.07, 0);
  addScenery(dash);
}

const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
for (let i = 0; i < 7; i++) {
  const cg = new THREE.Group();
  const n = 3 + Math.floor(Math.random() * 3);
  for (let j = 0; j < n; j++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9 + Math.random() * 1.1, 10, 8), cloudMat);
    puff.position.set((Math.random() - 0.5) * 3.2, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 1.6);
    puff.scale.y = 0.55;
    cg.add(puff);
  }
  cg.position.set((Math.random() * 2 - 1) * 95, 13 + Math.random() * 8, -35 + Math.random() * 70);
  scene.add(cg);
  clouds.push(cg);
}

const gulls = [];
for (let i = 0; i < 4; i++) {
  const gg = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), std(0xf5f5f5, 0, 0.8));
  body.geometry.rotateX(Math.PI / 2);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.1, 5), std(0xf2a33c, 0, 0.6));
  beak.geometry.rotateX(Math.PI / 2);
  beak.position.z = 0.24;
  const wingGeo = new THREE.PlaneGeometry(0.55, 0.18);
  wingGeo.translate(0.28, 0, 0);
  const wingMat = std(0xe8e8e8, 0, 0.85);
  wingMat.side = THREE.DoubleSide;
  const wl = new THREE.Mesh(wingGeo, wingMat);
  const wr = new THREE.Mesh(wingGeo, wingMat);
  wr.rotation.y = Math.PI;
  gg.add(body, beak, wl, wr);
  gg.userData = {
    wl, wr,
    r: 6 + Math.random() * 8,
    h: 6.5 + Math.random() * 4,
    cx: (Math.random() - 0.5) * 50,
    cz: -15 + Math.random() * 30,
    w: 0.25 + Math.random() * 0.2,
    ph: Math.random() * 10,
  };
  scene.add(gg);
  gulls.push(gg);
}

const MAT = {
  frame: std(0xd64541, 0.4, 0.35),
  tire: std(0x22262b, 0, 0.9),
  rim: std(0xb9c2cc, 0.9, 0.25),
  metal: std(0x9aa4ae, 0.85, 0.3),
  dark: std(0x2b2f36, 0.2, 0.8),
  seat: std(0x30343b, 0.1, 0.85),
  basket: std(0xa9793c, 0, 0.9),
  fish: std(0xc9d6e2, 0.7, 0.25),
  bread: std(0xd9a441, 0, 0.9),
  white: std(0xf7f3ea, 0, 0.8),
  wing: std(0xece7db, 0, 0.85),
  beak: std(0xf2a33c, 0.1, 0.5),
  pouch: std(0xf7b95c, 0.1, 0.6),
  leg: std(0xe8912d, 0.1, 0.6),
  black: std(0x1c1e22, 0.2, 0.6),
  eye: std(0xffffff, 0, 0.4),
  pupil: std(0x14161a, 0, 0.3),
};

const bike = new THREE.Group();
scene.add(bike);

const BB = new THREE.Vector3(0, 0.42, 0);
const WHEEL_R = 0.45;
const WHEEL_Y = 0.51;
const CRANK_R = 0.28;

function makeWheel() {
  const w = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R, 0.035, 10, 40), MAT.tire);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.045, 0.012, 8, 36), MAT.rim);
  w.add(tire, rim);
  for (let i = 0; i < 12; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, WHEEL_R * 2 - 0.1, 4), MAT.rim);
    spoke.rotation.z = (i / 12) * Math.PI;
    w.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10), MAT.metal);
  hub.rotation.x = Math.PI / 2;
  w.add(hub);
  w.traverse((o) => { o.castShadow = true; });
  return w;
}

const wheelR = makeWheel();
wheelR.position.set(-0.62, WHEEL_Y, 0);
bike.add(wheelR);

const steer = new THREE.Group();
steer.position.set(0.52, 0.9, 0);
bike.add(steer);

const wheelF = makeWheel();
wheelF.position.set(0.1, WHEEL_Y - 0.9, 0);
steer.add(wheelF);

const P = (x, y, z = 0) => new THREE.Vector3(x, y, z);
bike.add(tube(BB, P(0.52, 0.82), 0.03, MAT.frame));
bike.add(tube(P(-0.26, 0.98), P(0.5, 1.0), 0.028, MAT.frame));
bike.add(tube(BB, P(-0.26, 0.98), 0.03, MAT.frame));
bike.add(tube(P(-0.26, 0.98), P(-0.62, WHEEL_Y - 0.02, 0.06), 0.02, MAT.frame));
bike.add(tube(P(-0.26, 0.98), P(-0.62, WHEEL_Y - 0.02, -0.06), 0.02, MAT.frame));
bike.add(tube(BB, P(-0.62, WHEEL_Y - 0.02, 0.07), 0.018, MAT.dark));
bike.add(tube(BB, P(-0.62, WHEEL_Y - 0.02, -0.07), 0.018, MAT.dark));
bike.add(tube(P(-0.26, 0.98), P(-0.3, 1.02, 0), 0.022, MAT.metal));

steer.add(tube(P(0, -0.08, 0), P(0, 0.15, 0), 0.032, MAT.frame));
steer.add(tube(P(0, 0.15, 0), P(0.1, 0.24, 0), 0.026, MAT.metal));
const bar = tube(P(0.1, 0.24, -0.22), P(0.1, 0.24, 0.22), 0.022, MAT.metal);
steer.add(bar);
const handleGrips = {};
for (const s of [-1, 1]) {
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 8), MAT.black);
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0.1, 0.24, s * 0.19);
  steer.add(grip);
  handleGrips[s === -1 ? 'L' : 'R'] = grip;
}
steer.add(tube(P(0, -0.08, 0), P(0.1, WHEEL_Y - 0.9, 0), 0.02, MAT.metal));

const forkFender = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 20, Math.PI * 0.7), MAT.frame);
forkFender.rotation.z = Math.PI * 0.15;
forkFender.position.set(0.1, WHEEL_Y - 0.9, 0);
steer.add(forkFender);

const fenderR = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 20, Math.PI * 0.7), MAT.frame);
fenderR.rotation.z = Math.PI * 0.15;
fenderR.position.copy(wheelR.position);
bike.add(fenderR);

const seat = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), MAT.seat);
seat.scale.set(1.15, 0.4, 0.75);
seat.position.set(-0.3, 1.04, 0);
seat.castShadow = true;
bike.add(seat);

const crankR = new THREE.Group();
crankR.position.copy(BB);
bike.add(crankR);
const crankL = new THREE.Group();
crankL.position.copy(BB);
bike.add(crankL);

const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.015, 24), MAT.metal);
chainring.rotation.x = Math.PI / 2;
chainring.position.set(0, 0.42, 0.075);
bike.add(chainring);
const gearR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 16), MAT.metal);
gearR.rotation.x = Math.PI / 2;
gearR.position.set(-0.62, WHEEL_Y, 0.075);
bike.add(gearR);
bike.add(tube(P(-0.6, 0.53, 0.075), P(-0.05, 0.53, 0.075), 0.008, MAT.black));
bike.add(tube(P(-0.6, 0.43, 0.075), P(-0.05, 0.33, 0.075), 0.008, MAT.black));

const pedals = {};
for (const side of ['R', 'L']) {
  const arm = new THREE.Mesh(new THREE.BoxGeometry(CRANK_R, 0.028, 0.028), MAT.metal);
  arm.geometry.translate(CRANK_R / 2, 0, 0);
  arm.position.z = side === 'R' ? 0.1 : -0.1;
  arm.castShadow = true;
  const crank = side === 'R' ? crankR : crankL;
  crank.add(arm);
  const pg = new THREE.Group();
  pg.position.set(CRANK_R, 0, side === 'R' ? 0.16 : -0.16);
  const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.08), MAT.dark);
  pedal.castShadow = true;
  pg.add(pedal);
  crank.add(pg);
  pedals[side] = { crank, pg };
}

const basket = new THREE.Group();
basket.position.set(0.26, 0.42, 0);
steer.add(basket);
const basketBody = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.22, 12, 1, true), MAT.basket);
basketBody.material.side = THREE.DoubleSide;
basketBody.position.y = 0;
basket.add(basketBody);
const basketBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 12), MAT.basket);
basketBottom.position.y = -0.11;
basket.add(basketBottom);
const fish = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.18, 4, 8), MAT.fish);
fish.rotation.z = 1.2;
fish.position.set(0.02, 0.1, 0.03);
basket.add(fish);
const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 4), MAT.fish);
fishTail.position.set(-0.1, 0.16, 0.03);
fishTail.rotation.z = 0.6;
basket.add(fishTail);
const baguette = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.3, 4, 8), MAT.bread);
baguette.rotation.z = 0.9;
baguette.position.set(-0.05, 0.14, -0.06);
basket.add(baguette);

const lens = new THREE.Mesh(
  new THREE.SphereGeometry(0.045, 10, 10),
  new THREE.MeshStandardMaterial({ color: 0xfff7d6, emissive: 0xffe9a8, emissiveIntensity: 0 })
);
lens.position.set(0.3, 0.26, 0);
steer.add(lens);
const headlight = new THREE.SpotLight(0xfff3d0, 0, 35, 0.55, 0.45, 1.4);
headlight.position.set(0.3, 0.26, 0);
const lightTarget = new THREE.Object3D();
lightTarget.position.set(8, -1.2, 0);
steer.add(headlight, lightTarget);
headlight.target = lightTarget;

const bellMesh = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), std(0xf1c40f, 0.9, 0.2));
bellMesh.scale.y = 0.75;
bellMesh.position.set(0.06, 0.29, 0.08);
steer.add(bellMesh);

const pelican = new THREE.Group();
bike.add(pelican);
const bodyGroup = new THREE.Group();
pelican.add(bodyGroup);

const pickables = [];

function addMesh(parent, mesh, pick = false) {
  mesh.castShadow = true;
  parent.add(mesh);
  if (pick) pickables.push(mesh);
  return mesh;
}

const bodyMesh = addMesh(bodyGroup, new THREE.Mesh(new THREE.SphereGeometry(1, 26, 20), MAT.white), true);
bodyMesh.scale.set(0.44, 0.36, 0.3);
bodyMesh.position.set(-0.12, 1.28, 0);
bodyMesh.rotation.z = -0.22;

const belly = addMesh(bodyGroup, new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), std(0xf3e6cf, 0, 0.85)));
belly.scale.set(0.36, 0.28, 0.24);
belly.position.set(-0.04, 1.2, 0);

const tail = new THREE.Group();
tail.position.set(-0.48, 1.34, 0);
tail.rotation.z = 0.55;
bodyGroup.add(tail);
for (let i = -1; i <= 1; i++) {
  const feather = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.07), std(0xd9d2c4, 0, 0.85));
  feather.position.set(-0.14, 0, i * 0.05);
  feather.rotation.y = i * 0.28;
  feather.castShadow = true;
  tail.add(feather);
}

const NECK_N = 6;
const neckSpheres = [];
for (let i = 0; i < NECK_N; i++) {
  const r = 0.1 - i * 0.005;
  const s = addMesh(scene, new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), MAT.white), i === 0);
  neckSpheres.push(s);
}

const headGroup = new THREE.Group();
scene.add(headGroup);
const skull = addMesh(headGroup, new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), MAT.white), true);
skull.scale.set(1.1, 0.95, 0.92);

for (const s of [-1, 1]) {
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), MAT.eye);
  eye.position.set(0.05, 0.045, s * 0.098);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), MAT.pupil);
  pupil.position.set(0.072, 0.05, s * 0.115);
  headGroup.add(eye, pupil);
}

const beakGroup = new THREE.Group();
beakGroup.position.set(0.08, -0.005, 0);
headGroup.add(beakGroup);
const upperGeo = new THREE.ConeGeometry(0.07, 0.52, 4);
upperGeo.rotateZ(-Math.PI / 2);
upperGeo.scale(1, 0.55, 0.7);
upperGeo.translate(0.26, 0, 0);
const upperBeak = addMesh(beakGroup, new THREE.Mesh(upperGeo, MAT.beak), true);
upperBeak.position.set(0.02, 0.008, 0);
const pouchGeo = new THREE.SphereGeometry(1, 14, 12);
pouchGeo.scale(0.26, 0.14, 0.12);
pouchGeo.translate(0.17, -0.05, 0);
const pouch = addMesh(beakGroup, new THREE.Mesh(pouchGeo, MAT.pouch), true);

for (let i = 0; i < 3; i++) {
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.09, 5), MAT.wing);
  crest.position.set(-0.09 - i * 0.03, 0.1 - i * 0.015, (i - 1) * 0.03);
  crest.rotation.z = 0.9;
  headGroup.add(crest);
}

function makeWing(side) {
  const s = side === 'L' ? -1 : 1;
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.34 - 0.11, 4, 10), MAT.wing);
  upper.castShadow = true;
  const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.42 - 0.096, 4, 10), MAT.wing);
  fore.castShadow = true;
  const fluff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), MAT.white);
  fluff.castShadow = true;
  const feathers = [];
  const featherGeo = new THREE.BoxGeometry(0.24, 0.014, 0.06);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(featherGeo, std(0xd9d2c4, 0, 0.85));
    f.castShadow = true;
    scene.add(f);
    feathers.push(f);
  }
  scene.add(upper, fore, fluff);
  return { side: s, upper, fore, fluff, feathers };
}
const wingL = makeWing('L');
const wingR = makeWing('R');

function makeLeg(side) {
  const s = side === 'L' ? -1 : 1;
  const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.42 - 0.09, 4, 10), MAT.white);
  thigh.castShadow = true;
  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.42 - 0.064, 4, 10), MAT.leg);
  shin.castShadow = true;
  const foot = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.085), MAT.leg);
  const toes = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.095), MAT.leg);
  toes.position.set(0.1, 0, 0);
  foot.add(palm, toes);
  foot.traverse((o) => { o.castShadow = true; });
  scene.add(thigh, shin, foot);
  return { s, thigh, shin, foot };
}
const legL = makeLeg('L');
const legR = makeLeg('R');

const sprayGeo = new THREE.BufferGeometry();
const SPRAY_N = 50;
const sprayPos = new Float32Array(SPRAY_N * 3);
const sprayVel = [];
for (let i = 0; i < SPRAY_N; i++) {
  sprayPos[i * 3 + 1] = -999;
  sprayVel.push(new THREE.Vector3());
}
sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
const spray = new THREE.Points(
  sprayGeo,
  new THREE.PointsMaterial({ color: 0xeef7ff, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false })
);
scene.add(spray);
let sprayIdx = 0;
let sprayAcc = 0;

const state = {
  speed: 4.5,
  targetSpeed: 4.5,
  hour: 15.5,
  autoCycle: false,
  camMode: 'follow',
  squawkT: 0,
  bellT: 0,
};

let actx = null;
function audioCtx() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}

function playSquawk() {
  const c = audioCtx();
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(820, t);
  o.frequency.exponentialRampToValueAtTime(230, t + 0.34);
  const lfo = c.createOscillator();
  const lg = c.createGain();
  lfo.frequency.value = 26;
  lg.gain.value = 55;
  lfo.connect(lg);
  lg.connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  lfo.start(t);
  o.stop(t + 0.45);
  lfo.stop(t + 0.45);
}

function playBell() {
  const c = audioCtx();
  const t = c.currentTime;
  [1318.5, 988].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    const t0 = t + i * 0.13;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + 0.55);
  });
}

function squawk() {
  state.squawkT = 1;
  playSquawk();
}

function ringBell() {
  state.bellT = 1;
  playBell();
}

const speedRange = document.getElementById('speed-range');
const hourRange = document.getElementById('hour-range');
const hourValue = document.getElementById('hour-value');
const autoCycle = document.getElementById('auto-cycle');
speedRange.addEventListener('input', () => { state.targetSpeed = parseFloat(speedRange.value); });
hourRange.addEventListener('input', () => { state.hour = parseFloat(hourRange.value); state.autoCycle = false; autoCycle.checked = false; });
autoCycle.addEventListener('change', () => { state.autoCycle = autoCycle.checked; });

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.cam-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.camMode = btn.dataset.mode;
    controls.enabled = state.camMode === 'free';
    if (controls.enabled) {
      controls.target.set(0, 1.2, 0);
    }
  });
});
document.getElementById('btn-squawk').addEventListener('click', squawk);
document.getElementById('btn-bell').addEventListener('click', ringBell);

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp') { state.targetSpeed = Math.min(10, state.targetSpeed + 0.5); speedRange.value = String(state.targetSpeed); }
  if (e.key === 'ArrowDown') { state.targetSpeed = Math.max(0, state.targetSpeed - 0.5); speedRange.value = String(state.targetSpeed); }
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downX = 0;
let downY = 0;

canvas.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  if (raycaster.intersectObjects(pickables, false).length) squawk();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const HIP_L = new THREE.Vector3(0.08, 0.92, -0.12);
const HIP_R = new THREE.Vector3(0.08, 0.92, 0.12);
const SHOULDER_L = new THREE.Vector3(0.06, 1.44, -0.22);
const SHOULDER_R = new THREE.Vector3(0.06, 1.44, 0.22);
const LEG_L1 = 0.42;
const LEG_L2 = 0.42;
const WING_L1 = 0.34;
const WING_L2 = 0.42;
const kneeL = new THREE.Vector3();
const kneeR = new THREE.Vector3();
const elbowL = new THREE.Vector3();
const elbowR = new THREE.Vector3();
const lookTarget = new THREE.Vector3(0.6, 1.2, 0);
const poleLeg = new THREE.Vector3(1, 0.1, 0).normalize();
const poleWingL = new THREE.Vector3(0.25, -1, -0.9).normalize();
const poleWingR = new THREE.Vector3(0.25, -1, 0.9).normalize();
const sunDir = new THREE.Vector3();
const neckBase = new THREE.Vector3();
const neckControl = new THREE.Vector3();
const headWorld = new THREE.Vector3();
const shoulderWorld = new THREE.Vector3();
const hipWorld = new THREE.Vector3();
const ankleWorld = new THREE.Vector3();
const footOffset = new THREE.Vector3();
const wingDirection = new THREE.Vector3();
const featherNormal = new THREE.Vector3();
const featherDirection = new THREE.Vector3();
const gripWorld = { L: new THREE.Vector3(), R: new THREE.Vector3() };
const pedalWorld = { L: new THREE.Vector3(), R: new THREE.Vector3() };

const clock = new THREE.Clock();
let crankAngle = 0;
let elapsed = 0;

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function updateDay() {
  const t = (state.hour - 6) / 12;
  const yN = Math.sin(Math.PI * t);
  sunDir.set(Math.cos(Math.PI * t) * 85, yN * 70, 35).normalize();
  const day = smoothstep(-0.06, 0.18, yN);
  const dusk = Math.exp(-Math.pow((yN - 0.05) / 0.14, 2));

  skyMat.uniforms.uTop.value.setHex(0x060a18).lerp(_c1.setHex(0x2e6fd0), day).lerp(_c1.setHex(0x3d4a8c), dusk * 0.6);
  skyMat.uniforms.uHorizon.value.setHex(0x14203a).lerp(_c1.setHex(0xbfe0f5), day).lerp(_c1.setHex(0xff9e63), dusk * 0.85);
  skyMat.uniforms.uSunDir.value.copy(sunDir);
  skyMat.uniforms.uDay.value = day;

  const fogCol = _c1.setHex(0x0b1120).lerp(new THREE.Color(0xcfe3f2), day).lerp(new THREE.Color(0xe8a172), dusk * 0.8);
  scene.fog.color.copy(fogCol);
  seaMat.uniforms.uFogColor.value.copy(fogCol);

  const sunCol = new THREE.Color(0xfff1cf).lerp(_c1.setHex(0xff8a3d), dusk * 0.8);
  skyMat.uniforms.uSunColor.value.copy(sunCol);
  seaMat.uniforms.uSunColor.value.copy(sunCol);
  seaMat.uniforms.uSunDir.value.copy(sunDir);
  seaMat.uniforms.uDay.value = day;

  if (yN > 0.02) {
    dirLight.position.copy(sunDir).multiplyScalar(45);
    dirLight.color.copy(sunCol);
    dirLight.intensity = 0.15 + 2.4 * smoothstep(0, 0.25, yN);
  } else {
    dirLight.position.set(-30, 35, -12);
    dirLight.color.setHex(0x8fa3d9);
    dirLight.intensity = 0.28;
  }
  hemi.intensity = 0.14 + 0.5 * day;

  sunMesh.position.copy(sunDir).multiplyScalar(120);
  sunMesh.visible = yN > -0.08;
  sunMesh.material.color.copy(sunCol);

  moonMesh.position.set(-sunDir.x * 120, Math.abs(sunDir.y) * 90 + 15, -sunDir.z * 120);
  moonMesh.visible = day < 0.55;
  starMat.opacity = (1 - day) * 0.9;
  stars.visible = day < 0.98;

  headlight.intensity = (1 - day) * 160;
  lens.material.emissiveIntensity = (1 - day) * 2.2;
  buoys.forEach((b) => { b.children[2].visible = day < 0.7; });
}

function updatePelican(dt, v, speedNorm) {
  const cadence = (v / WHEEL_R) * 0.42;
  crankAngle -= cadence * dt;
  crankR.rotation.z = crankAngle;
  crankL.rotation.z = crankAngle + Math.PI;
  pedals.R.pg.rotation.z = -crankAngle;
  pedals.L.pg.rotation.z = -(crankAngle + Math.PI);

  const bob = Math.sin(crankAngle * 2) * 0.018 * (0.3 + speedNorm);
  bodyGroup.position.y = bob;
  bodyGroup.rotation.z = Math.sin(crankAngle * 2 + 0.6) * 0.03 * (0.3 + speedNorm) - speedNorm * 0.06;
  bike.updateWorldMatrix(true, true);

  state.squawkT = Math.max(0, state.squawkT - dt / 0.9);
  state.bellT = Math.max(0, state.bellT - dt / 0.6);
  const open = Math.sin(Math.PI * state.squawkT);
  upperBeak.rotation.z = open * 0.3;
  pouch.rotation.z = -open * 0.45;
  pouch.scale.y = 1 + open * 0.35;

  const swayX = Math.sin(elapsed * 2.6) * 0.03 + Math.sin(elapsed * 7.3) * 0.012 * speedNorm;
  const swayY = Math.sin(elapsed * 3.4) * 0.025 + open * 0.26;
  const swayZ = Math.sin(elapsed * 2.0) * 0.025;

  const base = neckBase.set(0.28, 1.5, 0).applyMatrix4(bodyGroup.matrixWorld);
  const ctrl = neckControl.set(0.5, 1.95, 0).applyMatrix4(bodyGroup.matrixWorld);
  const headW = headWorld.set(0.62 + swayX * 0.4, 1.86 + swayY, swayZ).applyMatrix4(bodyGroup.matrixWorld);

  for (let i = 0; i < NECK_N; i++) {
    const t = (i + 1) / (NECK_N + 1);
    const it = 1 - t;
    neckSpheres[i].position.set(
      it * it * base.x + 2 * it * t * ctrl.x + t * t * headW.x,
      it * it * base.y + 2 * it * t * ctrl.y + t * t * headW.y,
      it * it * base.z + 2 * it * t * ctrl.z + t * t * headW.z
    );
  }

  headGroup.position.copy(headW);
  headGroup.rotation.z = Math.atan2(headW.y - ctrl.y, headW.x - ctrl.x) * 0.5 - open * 0.12 - Math.sin(Math.PI * state.bellT) * 0.5;
  headGroup.rotation.y = swayZ * 0.6;
  tail.rotation.y = Math.sin(crankAngle * 2 + 1.2) * 0.1 * (0.3 + speedNorm);

  handleGrips.L.getWorldPosition(gripWorld.L);
  handleGrips.R.getWorldPosition(gripWorld.R);

  for (const wing of [wingL, wingR]) {
    const side = wing.side === -1 ? 'L' : 'R';
    const shoulder = shoulderWorld.set(0.06, 1.44, wing.side * 0.22).applyMatrix4(bodyGroup.matrixWorld);
    const grip = gripWorld[side];
    const pole = wing.side === -1 ? poleWingL : poleWingR;
    const elbow = wing.side === -1 ? elbowL : elbowR;
    solveIK(shoulder, grip, WING_L1, WING_L2, pole, elbow);
    setBone(wing.upper, shoulder, elbow);
    wing.fluff.position.copy(shoulder);
    setBone(wing.fore, elbow, grip);
    wingDirection.subVectors(elbow, shoulder).normalize();
    featherNormal.crossVectors(wingDirection, pole).normalize();
    featherDirection.subVectors(grip, elbow).normalize().multiplyScalar(-1);
    wing.feathers.forEach((f, i) => {
      const a = (i - 1) * 0.45;
      const fd = featherDirection.clone().applyAxisAngle(featherNormal, a).normalize();
      f.position.copy(grip).addScaledVector(fd, 0.13);
      f.quaternion.setFromUnitVectors(XPLUS, fd);
    });
  }

  for (const leg of [legL, legR]) {
    const side = leg.s === -1 ? 'L' : 'R';
    const hip = hipWorld.set(HIP_L.x, HIP_L.y, leg.s * 0.12).applyMatrix4(bodyGroup.matrixWorld);
    const pedal = pedalWorld[side];
    pedals[side].pg.getWorldPosition(pedal);
    pedals[side].pg.getWorldQuaternion(leg.foot.quaternion);
    const ankle = ankleWorld.copy(pedal).add(footOffset.set(0, 0.09, 0).applyQuaternion(leg.foot.quaternion));
    const knee = leg.s === -1 ? kneeL : kneeR;
    solveIK(hip, ankle, LEG_L1, LEG_L2, poleLeg, knee);
    setBone(leg.thigh, hip, knee);
    setBone(leg.shin, knee, ankle);
    leg.foot.position.copy(pedal).add(footOffset.set(0, 0.025, 0).applyQuaternion(leg.foot.quaternion));
  }

  return { gripL: gripWorld.L, gripR: gripWorld.R };
}

function updateSpray(dt, v) {
  sprayAcc += Math.max(0, v - 4.5) * 6 * dt;
  while (sprayAcc > 1) {
    sprayAcc -= 1;
    const i = sprayIdx % SPRAY_N;
    sprayIdx++;
    sprayPos[i * 3] = -0.62 + (Math.random() - 0.5) * 0.15;
    sprayPos[i * 3 + 1] = 0.08;
    sprayPos[i * 3 + 2] = (Math.random() - 0.5) * 0.2;
    sprayVel[i].set(-1.2 - Math.random() - v * 0.25, 1 + Math.random() * 1.4, (Math.random() - 0.5) * 0.8);
  }
  for (let i = 0; i < SPRAY_N; i++) {
    if (sprayPos[i * 3 + 1] <= -900) continue;
    sprayVel[i].y -= 4.5 * dt;
    sprayPos[i * 3] += sprayVel[i].x * dt;
    sprayPos[i * 3 + 1] += sprayVel[i].y * dt;
    sprayPos[i * 3 + 2] += sprayVel[i].z * dt;
    if (sprayPos[i * 3 + 1] < 0.02) sprayPos[i * 3 + 1] = -999;
  }
  sprayGeo.attributes.position.needsUpdate = true;
  spray.material.opacity = 0.65;
}

function updateWorld(dt, v) {
  for (const item of scrollItems) {
    item.obj.position.x -= v * dt;
    if (item.obj.position.x < -78) {
      item.obj.position.x += 156;
      if (item.wrapZ !== undefined) item.obj.position.z = item.wrapZ();
    }
  }
  for (const palm of scrollItems) {
    if (palm.obj.userData.crown) {
      palm.obj.userData.crown.rotation.z = Math.sin(elapsed * 1.3 + palm.obj.userData.phase) * 0.045;
      palm.obj.userData.crown.rotation.x = Math.cos(elapsed * 1.1 + palm.obj.userData.phase) * 0.03;
    }
  }
  for (const buoy of buoys) {
    buoy.position.y = -0.05 + Math.sin(elapsed * 2 + buoy.userData.phase) * 0.08;
    buoy.rotation.z = Math.sin(elapsed * 1.6 + buoy.userData.phase) * 0.12;
    buoy.position.x -= v * dt;
    if (buoy.position.x < -78) buoy.position.x += 156;
  }
  for (const cloud of clouds) {
    cloud.position.x -= (v * 0.1 + 0.35) * dt;
    if (cloud.position.x < -100) cloud.position.x += 200;
  }
  for (const gull of gulls) {
    const u = gull.userData;
    const a = elapsed * u.w + u.ph;
    gull.position.set(u.cx + Math.cos(a) * u.r, u.h + Math.sin(elapsed * 0.9 + u.ph) * 0.6, u.cz + Math.sin(a) * u.r * 0.6);
    gull.rotation.y = -a;
    const flap = Math.sin(elapsed * 8 + u.ph) * 0.55;
    u.wl.rotation.z = flap;
    u.wr.rotation.z = -flap;
  }
}

function updateCamera(dt, v) {
  if (state.camMode === 'free') {
    controls.update();
    return;
  }
  const speedNorm = v / 10;
  const desired = _v1;
  const look = _v2;
  if (state.camMode === 'follow') {
    desired.set(-4.6 - v * 0.08, 2.4 + Math.sin(elapsed * 2) * 0.06 * speedNorm, 5.2);
    look.set(0.6, 1.2, 0);
    camera.fov = 50 + v * 0.9;
  } else if (state.camMode === 'side') {
    desired.set(1.2, 1.6, 9.5);
    look.set(0, 1.15, 0);
    camera.fov = 50;
  } else {
    const a = elapsed * 0.22;
    desired.set(Math.cos(a) * 7.5, 2.2 + Math.sin(elapsed * 0.31) * 1.2, Math.sin(a) * 7.5);
    look.set(0, 1.3, 0);
    camera.fov = 50;
  }
  camera.updateProjectionMatrix();
  camera.position.lerp(desired, Math.min(1, dt * 3));
  lookTarget.lerp(look, Math.min(1, dt * 3));
  camera.lookAt(lookTarget);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  state.speed += (state.targetSpeed - state.speed) * Math.min(1, dt * 1.2);
  const wobble = state.autoCycle ? Math.sin(elapsed * 0.4) * 1.2 : 0;
  const v = Math.max(0, state.speed + wobble);
  const speedNorm = Math.min(1, v / 10);

  if (state.autoCycle) {
    state.hour = (state.hour + dt * 0.25) % 24;
    hourRange.value = String(state.hour);
  }
  hourValue.textContent = `${String(Math.floor(state.hour)).padStart(2, '0')}h${String(Math.floor((state.hour % 1) * 60)).padStart(2, '0')}`;

  updateDay();
  updateWorld(dt, v);
  bike.rotation.z = Math.sin(elapsed * 0.7) * 0.02 * speedNorm;
  steer.rotation.y = Math.sin(elapsed * 1.8) * 0.05 * (0.25 + speedNorm);
  const wheelRot = (v / WHEEL_R) * dt;
  wheelR.rotation.z -= wheelRot;
  wheelF.rotation.z -= wheelRot;
  bike.updateWorldMatrix(true, true);
  updatePelican(dt, v, speedNorm);
  updateSpray(dt, v);
  seaMat.uniforms.uTime.value = elapsed;
  updateCamera(dt, v);
  renderer.render(scene, camera);
}

updateDay();
updatePelican(0, 4.5, 0.45);
bike.updateWorldMatrix(true, true);
updatePelican(0, 4.5, 0.45);
animate();
