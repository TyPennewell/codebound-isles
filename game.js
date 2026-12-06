/* Codebound Isles — 3D world, battles, code quests */
(() => {
"use strict";
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const LANG_ORDER = ["java", "python", "javascript"];
const MODE_INFO = {
  java: ["Java", "Every fight and quest in Java. Best for your class."],
  python: ["Python", "Same island, Python questions and code."],
  javascript: ["JavaScript", "Same island, JavaScript questions and code."],
  mixed: ["Mixed", "Pick the language in the editor for each fight and quest."]
};

/* ---------------- save state ---------------- */
const SAVE_KEY = "codebound:v1";
const fresh = () => ({ mode: "java", hp: 5, xp: 0, lvl: 1, coins: 0, weapon: "wood", owned: { wood: 1 }, shield: false, potions: 1,
  main: 0, prog: 0, q: {}, drafts: {}, seen: {}, kills: 0, dragonPhase: 0, pos: [0, 8], answered: 0, correct: 0 });
let S = fresh();
let hasSave = false;
try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { S = Object.assign(fresh(), JSON.parse(raw)); hasSave = true; } } catch (e) {}
function save() { try { S.pos = [player.position.x, player.position.z]; localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
const maxHp = () => 5 + (S.shield ? 2 : 0) + Math.floor((S.lvl - 1) / 3);
const xpNeed = () => 50 + S.lvl * 30;
const dmg = () => WEAPONS[S.weapon].dmg;
const DRAGON_STEP = MAIN.findIndex(m => m.id === "dragon");
const unlocked = () => S.main >= DRAGON_STEP;

/* ---------------- terrain ---------------- */
const ZONES = { village: [0, 0], meadow: [46, 2], swamp: [6, 50], forest: [-52, 10], ruins: [-42, -30], volcano: [0, -58] };
const ISL = 90;
const PATHS = [[0, 0, 46, 2], [0, 0, 6, 50], [0, 0, -52, 10], [0, 0, -42, -30], [0, 0, 0, -34], [-42, -30, -30, -22]];
function segDist(x, z, a) { const [x1, z1, x2, z2] = a; const dx = x2 - x1, dz = z2 - z1; let t = ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz); t = Math.max(0, Math.min(1, t)); return Math.hypot(x - x1 - t * dx, z - z1 - t * dz); }
const pathDist = (x, z) => Math.min(...PATHS.map(p => segDist(x, z, p)));
const zd = (x, z, k) => Math.hypot(x - ZONES[k][0], z - ZONES[k][1]);
function hgt(x, z) {
  let h = 1.5 + 0.7 * Math.sin(x * 0.11) * Math.cos(z * 0.09) + 0.35 * Math.sin(x * 0.27 + z * 0.19);
  h += 1.6 * smooth(1 - zd(x, z, "forest") / 26) * (0.6 + 0.4 * Math.sin(x * 0.3) * Math.cos(z * 0.25));
  const dv = zd(x, z, "village"); h = lerp(1.4, h, smooth(dv / 20));
  const ds = zd(x, z, "swamp"); h = lerp(0.25 + 0.45 * Math.sin(x * 0.45) * Math.sin(z * 0.38), h, smooth(ds / 24));
  const dr = zd(x, z, "ruins"); h = lerp(3.4, h, smooth((dr - 10) / 12));
  const dvo = zd(x, z, "volcano"); let cone = 24 * smooth(1 - dvo / 30); if (dvo < 7) cone -= (1 - dvo / 7) * 6; h += cone;
  const d = Math.hypot(x, z * 1.04); if (d > ISL - 16) h = lerp(h, -7, smooth((d - (ISL - 16)) / 24));
  return h;
}
function groundColor(x, z, h) {
  const c = new THREE.Color(0x5fa043);
  const dvo = zd(x, z, "volcano"), ds = zd(x, z, "swamp");
  if (zd(x, z, "meadow") < 24) c.setHex(0x93c457);
  if (zd(x, z, "forest") < 28) c.setHex(0x2f6b34);
  if (zd(x, z, "ruins") < 20) c.setHex(0x7c8a66);
  if (ds < 24) c.setHex(0x55602f);
  if (h < 0.5 && ds >= 22) c.setHex(0xd9c88f);
  if (dvo < 30) c.lerp(new THREE.Color(0x4e3f3b), smooth((30 - dvo) / 9));
  if (dvo < 7) c.setHex(0x6b2a1c);
  if (pathDist(x, z) < 1.7 && dvo > 22 && h > 0.4) c.setHex(0xb89b6a);
  if (zd(x, z, "village") < 11) c.lerp(new THREE.Color(0xb89b6a), 0.45);
  const j = (Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; c.offsetHSL(0, 0, j * 0.035);
  return c;
}

/* ---------------- three setup ---------------- */
const canvas = $("#world");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const SKY = 0x9fd3ea;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 70, 200);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 500);
scene.add(new THREE.HemisphereLight(0xdff2ff, 0x4a5a2a, 0.62));
const sun = new THREE.DirectionalLight(0xfff1d6, 0.85);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 });
scene.add(sun, sun.target);
const M = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, flatShading: true, roughness: 0.85, metalness: 0 }, o));
function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m; }

// ground
const W = 200, SEG = 150;
const tgeo = new THREE.PlaneGeometry(W, W, SEG, SEG); tgeo.rotateX(-Math.PI / 2);
const tp = tgeo.attributes.position, tcol = new Float32Array(tp.count * 3);
for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i), h = hgt(x, z); tp.setY(i, h); const c = groundColor(x, z, h); tcol.set([c.r, c.g, c.b], i * 3); }
tgeo.setAttribute("color", new THREE.BufferAttribute(tcol, 3)); tgeo.computeVertexNormals();
const terrain = new THREE.Mesh(tgeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
terrain.receiveShadow = true; scene.add(terrain);
const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0x2f86b8, transparent: true, opacity: 0.82, roughness: 0.3, metalness: 0.1 }));
water.rotation.x = -Math.PI / 2; water.position.y = 0; scene.add(water);
const VC = ZONES.volcano, craterY = hgt(VC[0], VC[1]);
const lava = new THREE.Mesh(new THREE.CircleGeometry(5.2, 24), new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
lava.rotation.x = -Math.PI / 2; lava.position.set(VC[0], craterY + 0.35, VC[1]); scene.add(lava);
const lavaLight = new THREE.PointLight(0xff6a2a, 1.4, 30); lavaLight.position.set(VC[0], craterY + 4, VC[1]); scene.add(lavaLight);

// colliders: [x, z, r]
const solids = [];
function addSolid(x, z, r) { solids.push([x, z, r]); }

// trees (instanced)
function scatter(n, test, tries = 6000) { const out = []; for (let i = 0; i < tries && out.length < n; i++) { const x = rand(-88, 88), z = rand(-88, 88); if (test(x, z)) out.push([x, z]); } return out; }
const okGround = (x, z) => hgt(x, z) > 0.7 && pathDist(x, z) > 3 && zd(x, z, "village") > 20 && zd(x, z, "volcano") > 24 && NPCS.every(n => Math.hypot(n.pos[0] - x, n.pos[1] - z) > 4);
const treeSpots = scatter(150, (x, z) => zd(x, z, "forest") < 27 && okGround(x, z))
  .concat(scatter(60, (x, z) => okGround(x, z) && zd(x, z, "meadow") > 22 && zd(x, z, "swamp") > 24 && zd(x, z, "ruins") > 18 && zd(x, z, "forest") > 27));
const trunkG = new THREE.CylinderGeometry(0.22, 0.32, 1.6, 6), leafG = new THREE.ConeGeometry(1.5, 3.4, 7);
const trunks = new THREE.InstancedMesh(trunkG, M(0x6b4a2b), treeSpots.length), leaves = new THREE.InstancedMesh(leafG, M(0x2b7a3a), treeSpots.length);
trunks.castShadow = leaves.castShadow = true; leaves.receiveShadow = true;
const dm = new THREE.Object3D();
treeSpots.forEach(([x, z], i) => {
  const s = rand(0.8, 1.35), y = hgt(x, z);
  dm.position.set(x, y + 0.8 * s, z); dm.scale.set(s, s, s); dm.rotation.y = rand(0, 6); dm.updateMatrix(); trunks.setMatrixAt(i, dm.matrix);
  dm.position.set(x, y + (1.6 + 1.5) * s, z); dm.updateMatrix(); leaves.setMatrixAt(i, dm.matrix);
  leaves.setColorAt(i, new THREE.Color().setHSL(0.3 + rand(-0.03, 0.03), 0.5, rand(0.22, 0.32)));
  addSolid(x, z, 0.55 * s);
});
scene.add(trunks, leaves);

// swamp reeds and dead trees
for (const [x, z] of scatter(40, (x, z) => zd(x, z, "swamp") < 22 && pathDist(x, z) > 2.5)) {
  const r = mesh(new THREE.ConeGeometry(0.08, 1.4, 4), M(0x7a8a3a), x, hgt(x, z) + 0.6, z, false); scene.add(r);
}
for (const [x, z] of scatter(8, (x, z) => zd(x, z, "swamp") < 20 && pathDist(x, z) > 4 && hgt(x, z) > 0)) {
  const g = new THREE.Group(); g.position.set(x, hgt(x, z), z);
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.3, 3, 5), M(0x3d3426), 0, 1.5, 0));
  const b = mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.6, 4), M(0x3d3426), 0.5, 2.4, 0); b.rotation.z = -0.9; g.add(b);
  scene.add(g); addSolid(x, z, 0.4);
}
// rocks
for (const [x, z] of scatter(45, (x, z) => hgt(x, z) > 0.6 && pathDist(x, z) > 2.5 && zd(x, z, "village") > 16 && NPCS.every(n => Math.hypot(n.pos[0] - x, n.pos[1] - z) > 4))) {
  const s = rand(0.4, 1.3), r = mesh(new THREE.DodecahedronGeometry(s, 0), M(zd(x, z, "volcano") < 28 ? 0x3e3532 : 0x8a8a82), x, hgt(x, z) + s * 0.4, z);
  r.rotation.set(rand(0, 3), rand(0, 3), 0); scene.add(r); if (s > 0.7) addSolid(x, z, s * 0.9);
}
// flowers in meadow
for (const [x, z] of scatter(80, (x, z) => zd(x, z, "meadow") < 22 && pathDist(x, z) > 1.5)) {
  scene.add(mesh(new THREE.SphereGeometry(0.12, 5, 4), new THREE.MeshBasicMaterial({ color: pick([0xffffff, 0xffd34d, 0xff8fb1, 0xb59cff]) }), x, hgt(x, z) + 0.15, z, false));
}
// ruins
{
  const [rx, rz] = ZONES.ruins, stone = M(0xa8a395);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, x = rx + Math.cos(a) * 13, z = rz + Math.sin(a) * 13;
    if (pathDist(x, z) < 3) continue;
    const ht = i % 3 === 0 ? rand(1.2, 2.5) : rand(4, 6);
    scene.add(mesh(new THREE.CylinderGeometry(0.6, 0.7, ht, 8), stone, x, hgt(x, z) + ht / 2, z)); addSolid(x, z, 0.8);
  }
  for (let i = 0; i < 2; i++) {
    const x = rx + (i ? 5 : -5), z = rz - 2, y = hgt(x, z);
    scene.add(mesh(new THREE.BoxGeometry(1, 5, 1), stone, x - 1.6, y + 2.5, z), mesh(new THREE.BoxGeometry(1, 5, 1), stone, x + 1.6, y + 2.5, z), mesh(new THREE.BoxGeometry(4.4, 0.9, 1.2), stone, x, y + 5.3, z));
    addSolid(x - 1.6, z, 0.8); addSolid(x + 1.6, z, 0.8);
  }
}
// village
{
  const spots = [[14, 6, 0.4], [-15, 3, -0.3], [12, -13, 0.9], [-12, -14, -0.8], [4, -17, 0.1], [-4, 16, 3.2], [15, 15, 2.4]];
  for (const [x, z, r] of spots) {
    const g = new THREE.Group(), y = hgt(x, z); g.position.set(x, y, z); g.rotation.y = r;
    g.add(mesh(new THREE.BoxGeometry(4.6, 3, 4), M(0xe8dcc0), 0, 1.5, 0));
    const roof = mesh(new THREE.ConeGeometry(3.7, 2.4, 4), M(pick([0xb5542e, 0x8a3b2a, 0x3f6f8f])), 0, 4.2, 0); roof.rotation.y = Math.PI / 4; g.add(roof);
    g.add(mesh(new THREE.BoxGeometry(1, 1.8, 0.1), M(0x6b4a2b), 0, 0.9, 2.02, false));
    scene.add(g); addSolid(x, z, 3);
  }
  const wy = hgt(0, -3);
  scene.add(mesh(new THREE.CylinderGeometry(1.2, 1.3, 1, 12), M(0x9a968a), 0, wy + 0.5, -3), mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.1, 12), new THREE.MeshBasicMaterial({ color: 0x2f86b8 }), 0, wy + 0.95, -3, false));
  addSolid(0, -3, 1.4);
  const ax = 10.8, az = -7.5, ay = hgt(ax, az);
  scene.add(mesh(new THREE.BoxGeometry(1.1, 0.5, 0.5), M(0x3b3f48, { metalness: 0.6, roughness: 0.4 }), ax, ay + 0.95, az), mesh(new THREE.BoxGeometry(0.5, 0.7, 0.4), M(0x3b3f48), ax, ay + 0.35, az));
  addSolid(ax, az, 0.7);
}
// volcano barrier
const barrier = new THREE.Mesh(new THREE.CylinderGeometry(27, 27, 40, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xa66bff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
barrier.position.set(VC[0], 12, VC[1]); scene.add(barrier);

/* ---------------- characters ---------------- */
function humanoid(color, hat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.3, 8), M(color), 0, 0.95, 0));
  g.add(mesh(new THREE.SphereGeometry(0.38, 10, 8), M(0xf0c9a0), 0, 1.95, 0));
  g.add(mesh(new THREE.SphereGeometry(0.06, 5, 4), M(0x222222), -0.13, 2.0, 0.33, false), mesh(new THREE.SphereGeometry(0.06, 5, 4), M(0x222222), 0.13, 2.0, 0.33, false));
  if (hat) g.add(mesh(new THREE.ConeGeometry(0.45, 0.8, 8), M(hat), 0, 2.5, 0));
  return g;
}
// player
const player = new THREE.Group();
const pBody = humanoid(0x2f5fb3);
pBody.add(mesh(new THREE.ConeGeometry(0.42, 0.45, 8), M(0xf2c14e, { metalness: 0.5, roughness: 0.4 }), 0, 2.38, 0));
const swordPivot = new THREE.Group(); swordPivot.position.set(0.55, 1.1, 0.1);
const swordBlade = mesh(new THREE.BoxGeometry(0.1, 1.3, 0.22), M(0xcfd6e0, { metalness: 0.7, roughness: 0.3 }), 0, 0.75, 0);
swordPivot.add(swordBlade, mesh(new THREE.BoxGeometry(0.5, 0.1, 0.12), M(0x6b4a2b), 0, 0.12, 0));
swordPivot.rotation.x = 0.5; pBody.add(swordPivot);
const shieldMesh = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 10), M(0x8a9bb0, { metalness: 0.6, roughness: 0.4 }), -0.6, 1.1, 0.1); shieldMesh.rotation.z = Math.PI / 2; pBody.add(shieldMesh);
player.add(pBody); scene.add(player);
function dressPlayer() {
  swordBlade.material.color.setHex(S.weapon === "flame" ? 0xff7a3a : S.weapon === "iron" ? 0xcfd6e0 : 0xa07a4a);
  swordBlade.material.emissive = new THREE.Color(S.weapon === "flame" ? 0x7a2200 : 0x000000);
  shieldMesh.visible = !!S.shield;
}
player.position.set(S.pos[0], hgt(S.pos[0], S.pos[1]), S.pos[1]);

// NPCs
const npcObjs = NPCS.map(n => {
  const g = humanoid(n.color, n.id === "elder" ? 0x5a3a8a : n.id === "scholar" ? 0x1f4f7f : null);
  g.position.set(n.pos[0], hgt(n.pos[0], n.pos[1]), n.pos[1]); g.rotation.y = Math.atan2(-n.pos[0], -n.pos[1] + 8);
  scene.add(g); addSolid(n.pos[0], n.pos[1], 0.7);
  return { def: n, obj: g };
});

// enemies
function sheepModel() {
  const g = new THREE.Group(), wool = M(0xf4f1e8), dark = M(0x3a3430);
  const b = mesh(new THREE.IcosahedronGeometry(0.7, 1), wool, 0, 0.85, 0); b.scale.set(1, 0.85, 1.25); g.add(b);
  g.add(mesh(new THREE.BoxGeometry(0.4, 0.45, 0.45), dark, 0, 1.05, 0.85));
  for (const [x, z] of [[-.3, .4], [.3, .4], [-.3, -.4], [.3, -.4]]) g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 5), dark, x, 0.25, z));
  return g;
}
function slimeModel() {
  const g = new THREE.Group();
  const b = mesh(new THREE.SphereGeometry(0.75, 14, 10), M(0x6fd66a, { transparent: true, opacity: 0.85, roughness: 0.3, flatShading: false }), 0, 0.55, 0); b.scale.y = 0.75; g.add(b);
  g.add(mesh(new THREE.SphereGeometry(0.1, 6, 5), M(0x111111), -0.22, 0.75, 0.6, false), mesh(new THREE.SphereGeometry(0.1, 6, 5), M(0x111111), 0.22, 0.75, 0.6, false));
  g.userData.body = b; return g;
}
function wolfModel() {
  const g = new THREE.Group(), fur = M(0x6e6a72), dk = M(0x45414a);
  g.add(mesh(new THREE.BoxGeometry(0.6, 0.6, 1.5), fur, 0, 0.9, 0));
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.55), fur, 0, 1.15, 0.9), mesh(new THREE.BoxGeometry(0.28, 0.24, 0.4), dk, 0, 1.02, 1.3));
  g.add(mesh(new THREE.ConeGeometry(0.1, 0.25, 4), dk, -0.15, 1.5, 0.85), mesh(new THREE.ConeGeometry(0.1, 0.25, 4), dk, 0.15, 1.5, 0.85));
  g.add(mesh(new THREE.SphereGeometry(0.05, 4, 4), new THREE.MeshBasicMaterial({ color: 0xff3b2f }), -0.13, 1.22, 1.18, false), mesh(new THREE.SphereGeometry(0.05, 4, 4), new THREE.MeshBasicMaterial({ color: 0xff3b2f }), 0.13, 1.22, 1.18, false));
  const t = mesh(new THREE.ConeGeometry(0.12, 0.7, 5), dk, 0, 1.05, -0.95); t.rotation.x = -1.1; g.add(t);
  for (const [x, z] of [[-.2, .55], [.2, .55], [-.2, -.55], [.2, -.55]]) g.add(mesh(new THREE.BoxGeometry(0.15, 0.6, 0.15), dk, x, 0.3, z));
  return g;
}
function skeletonModel() {
  const g = new THREE.Group(), bone = M(0xe9e4d4);
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.8, 6), bone, 0, 1.4, 0));
  g.add(mesh(new THREE.SphereGeometry(0.32, 8, 6), bone, 0, 2.05, 0));
  g.add(mesh(new THREE.SphereGeometry(0.08, 4, 4), M(0x111111), -0.11, 2.08, 0.27, false), mesh(new THREE.SphereGeometry(0.08, 4, 4), M(0x111111), 0.11, 2.08, 0.27, false));
  for (const x of [-0.14, 0.14]) g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 4), bone, x, 0.5, 0));
  for (const x of [-0.42, 0.42]) { const a = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 4), bone, x, 1.35, 0.1); a.rotation.x = -0.4; g.add(a); }
  const s = mesh(new THREE.BoxGeometry(0.08, 1, 0.16), M(0x8a5a3a, { metalness: 0.5 }), 0.45, 1.3, 0.5); s.rotation.x = 1.1; g.add(s);
  return g;
}
function dragonModel() {
  const g = new THREE.Group(), red = M(0xb3262a), belly = M(0xe0a050), horn = M(0xf2e6c8);
  const b = mesh(new THREE.SphereGeometry(1.5, 12, 10), red, 0, 2.2, 0); b.scale.set(1.1, 0.9, 1.6); g.add(b);
  g.add(mesh(new THREE.SphereGeometry(1.1, 10, 8), belly, 0, 1.9, 0.5));
  const neck = mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.2, 8), red, 0, 3.5, 2); neck.rotation.x = 0.7; g.add(neck);
  const head = new THREE.Group(); head.position.set(0, 4.5, 2.9);
  head.add(mesh(new THREE.BoxGeometry(1.1, 0.9, 1.5), red, 0, 0, 0), mesh(new THREE.BoxGeometry(0.8, 0.45, 0.8), red, 0, -0.15, 1));
  head.add(mesh(new THREE.ConeGeometry(0.15, 0.8, 5), horn, -0.35, 0.7, -0.3), mesh(new THREE.ConeGeometry(0.15, 0.8, 5), horn, 0.35, 0.7, -0.3));
  head.add(mesh(new THREE.SphereGeometry(0.12, 5, 4), new THREE.MeshBasicMaterial({ color: 0xffd34d }), -0.4, 0.2, 0.6, false), mesh(new THREE.SphereGeometry(0.12, 5, 4), new THREE.MeshBasicMaterial({ color: 0xffd34d }), 0.4, 0.2, 0.6, false));
  g.add(head);
  const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.lineTo(4, 1.5); wingShape.lineTo(3.4, -0.6); wingShape.lineTo(2, -0.2); wingShape.lineTo(0, -1);
  const wg = new THREE.ShapeGeometry(wingShape), wm = M(0x7a1a20, { side: THREE.DoubleSide });
  const wL = new THREE.Mesh(wg, wm), wR = new THREE.Mesh(wg, wm);
  wL.position.set(0.8, 3, 0); wR.position.set(-0.8, 3, 0); wR.scale.x = -1; wL.rotation.x = wR.rotation.x = -Math.PI / 2; g.add(wL, wR);
  const tail = mesh(new THREE.ConeGeometry(0.5, 3.4, 7), red, 0, 1.6, -3.2); tail.rotation.x = -1.3; g.add(tail);
  for (const [x, z] of [[-.9, .9], [.9, .9], [-.9, -.9], [.9, -.9]]) g.add(mesh(new THREE.CylinderGeometry(0.3, 0.35, 1.4, 6), red, x, 0.7, z));
  g.userData = { wL, wR, head }; g.scale.setScalar(1.4);
  return g;
}
const BUILD = { sheep: sheepModel, slime: slimeModel, wolf: wolfModel, skeleton: skeletonModel, dragon: dragonModel };
const HOME = { sheep: ["meadow", 18], slime: ["swamp", 18], wolf: ["forest", 22], skeleton: ["ruins", 11], dragon: ["volcano", 0] };
const enemies = [];
function spawnPoint(type) {
  const [zone, r] = HOME[type], [cx, cz] = ZONES[zone];
  if (!r) return [cx, cz + 1];
  for (let i = 0; i < 60; i++) { const a = rand(0, 6.28), d = Math.sqrt(Math.random()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (hgt(x, z) > 0.1 && !blocked(x, z, 1)) return [x, z]; }
  return [cx, cz];
}
function addEnemy(type) {
  const obj = BUILD[type](); const [x, z] = spawnPoint(type);
  obj.position.set(x, hgt(x, z), z); obj.rotation.y = rand(0, 6); scene.add(obj);
  const e = { type, obj, alive: true, home: [x, z], target: null, wait: rand(0, 3), calm: 0, dying: 0, respawn: 0, phase: rand(0, 6) };
  enemies.push(e); return e;
}
[["sheep", 7], ["slime", 7], ["wolf", 6], ["skeleton", 6], ["dragon", 1]].forEach(([t, n]) => { for (let i = 0; i < n; i++) addEnemy(t); });
const dragon = enemies.find(e => e.type === "dragon");
dragon.obj.rotation.y = 0;

function blocked(x, z, r = 0.6) {
  for (const s of solids) if (Math.hypot(x - s[0], z - s[1]) < s[2] + r) return true;
  return false;
}

/* ---------------- UI helpers ---------------- */
const codex = $("#codex");
let ui = null; // { kind: 'npc'|'battle'|'quest'|'dragon'|'shop'|'log'|'book'|'mode'|'over' }
function openCodex(html, kind, wide = false) {
  codex.innerHTML = html; codex.hidden = false; codex.classList.toggle("wide", wide); ui = { kind }; keys.clear();
  const x = codex.querySelector(".x"); if (x) x.onclick = closeCodex;
  const first = codex.querySelector("[data-focus]") || codex.querySelector("button:not(.x)"); if (first && !matchMedia("(pointer:coarse)").matches) first.focus({ preventScroll: true });
}
function closeCodex() {
  if (ui && ui.kind === "battle" && B && !B.over) return flee();
  codex.hidden = true; codex.innerHTML = ""; ui = null; if (sageAbort) sageAbort.abort(); if (gradeAbort) gradeAbort.abort(); canvas.focus();
}
const head = (title, sub, color) => `<div class="cx-head">${color ? `<span class="portrait" style="background:#${color.toString(16).padStart(6, "0")}"></span>` : ""}<div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ""}</div><button class="btn x" aria-label="Close">Esc</button></div>`;
let toastT = 0;
function toast(t, ms = 2200) { const el = $("#toast"); el.textContent = t; el.hidden = false; el.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.hidden = true, 400); }, ms); }
const flash = document.createElement("div");
Object.assign(flash.style, { position: "fixed", inset: 0, background: "#ff3b2f", opacity: 0, pointerEvents: "none", transition: "opacity .35s", zIndex: 4 });
document.body.appendChild(flash);
function hurtFlash() { flash.style.transition = "none"; flash.style.opacity = 0.35; requestAnimationFrame(() => { flash.style.transition = "opacity .5s"; flash.style.opacity = 0; }); }
function floatText(obj3d, text, color, up = 2.5) {
  const v = new THREE.Vector3(); obj3d.getWorldPosition(v); v.y += up; v.project(camera);
  if (v.z > 1) return;
  const el = document.createElement("div"); el.className = "dmg"; el.textContent = text; el.style.color = color;
  el.style.left = ((v.x + 1) / 2 * innerWidth - 20) + "px"; el.style.top = ((1 - v.y) / 2 * innerHeight) + "px";
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = "translateY(-60px)"; el.style.opacity = 0; });
  setTimeout(() => el.remove(), 1100);
}

/* ---------------- HUD ---------------- */
function hud() {
  const m = maxHp(); S.hp = Math.min(S.hp, m);
  $("#hHearts").innerHTML = "♥".repeat(Math.max(0, S.hp)) + `<span class="e">${"♥".repeat(Math.max(0, m - S.hp))}</span>`;
  $("#hHearts").setAttribute("aria-label", `${S.hp} of ${m} hearts`);
  $("#hLvl").textContent = "Lv " + S.lvl; $("#hXp").style.width = Math.min(100, S.xp / xpNeed() * 100) + "%";
  $("#hCoins").textContent = S.coins + " coins"; $("#hWeapon").textContent = WEAPONS[S.weapon].name + (WEAPONS[S.weapon].bonus > 1 ? " · +" + Math.round((WEAPONS[S.weapon].bonus - 1) * 100) + "% loot" : "");
  $("#hPot").textContent = "Potions: " + S.potions; $("#modeChip").textContent = MODE_INFO[S.mode][0];
  const step = MAIN[S.main];
  let txt = step.text;
  if (step.kind === "kill" && S.prog >= step.n) txt = "Return to Elder Ada";
  else if (step.kind === "kill") txt += ` (${S.prog}/${step.n})`;
  const sideDone = Object.keys(CODE_QUESTS).filter(k => S.q[k] === "done").length;
  $("#tracker").innerHTML = `<h3>${S.main >= MAIN.length - 1 && S.finished ? "Island saved" : "Main quest"}</h3><p>${esc(txt)}</p><p class="side">Side quests: ${sideDone}/${Object.keys(CODE_QUESTS).length} · Programs passed: ${S.passed || 0}</p>`;
  barrier.visible = !unlocked(); dressPlayer();
}
function gainXP(n) {
  S.xp += n;
  while (S.xp >= xpNeed()) { S.xp -= xpNeed(); S.lvl++; S.hp = maxHp(); setTimeout(() => toast("Level up! Lv " + S.lvl), 600); }
}
function drinkPotion() {
  if (S.potions <= 0) return toast("No potions. The Smith sells them.");
  if (S.hp >= maxHp()) return toast("Already at full health");
  S.potions--; S.hp = Math.min(maxHp(), S.hp + 3); floatText(player, "+3 ♥", "#5fd3a7"); hud(); save();
}

/* ---------------- code runners ---------------- */
const JAVA_WORKER = "const JavaRT = " + JavaRT.toString() + ";\nconst RT = JavaRT();\nself.onmessage = e => { postMessage(RT.run(e.data.code, '', { entry: e.data.entry })); };";
let javaUrl = null, jsUrl = null, javaMain = null;
function runJava(code, entry) {
  return new Promise(res => {
    let w; try { javaUrl = javaUrl || URL.createObjectURL(new Blob([JAVA_WORKER], { type: "text/javascript" })); w = new Worker(javaUrl); } catch (e) { javaMain = javaMain || JavaRT(); res(javaMain.run(code, "", { entry })); return; }
    const t = setTimeout(() => { w.terminate(); res({ out: "", err: "Stopped after 8 seconds. Is there a loop that never ends?" }); }, 8000);
    w.onmessage = e => { clearTimeout(t); w.terminate(); res(e.data); };
    w.onerror = e => { clearTimeout(t); w.terminate(); e.preventDefault(); javaMain = javaMain || JavaRT(); res(javaMain.run(code, "", { entry })); };
    w.postMessage({ code, entry });
  });
}
const JS_WORKER = `self.onmessage = e => { const out = []; const fmt = v => typeof v === "string" ? v : v === undefined ? "undefined" : (typeof v === "object" && v !== null) ? (()=>{try{return JSON.stringify(v)}catch(_){return String(v)}})() : String(v);
 const log = (...a) => out.push(a.map(fmt).join(" ")); self.console = { log, info: log, warn: log, error: log };
 try { (new Function(e.data.code))(); postMessage({ out: out.join("\\n") }); } catch (err) { postMessage({ out: out.join("\\n"), err: (err && err.name ? err.name + ": " + err.message : String(err)) }); } };`;
function runJS(code) {
  return new Promise(res => {
    let w; try { jsUrl = jsUrl || URL.createObjectURL(new Blob([JS_WORKER], { type: "text/javascript" })); w = new Worker(jsUrl); } catch (e) { res({ out: "", err: "This browser blocked the code runner." }); return; }
    const t = setTimeout(() => { w.terminate(); res({ out: "", err: "Stopped after 5 seconds. Is there a loop that never ends?" }); }, 5000);
    w.onmessage = e => { clearTimeout(t); w.terminate(); res(e.data); };
    w.onerror = e => { clearTimeout(t); w.terminate(); e.preventDefault(); res({ out: "", err: (e.message || "SyntaxError").replace(/^Uncaught /, "") }); };
    w.postMessage({ code });
  });
}
const SKULPT = ["https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt.min.js", "https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt-stdlib.js"];
let skulptP = null;
const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
async function runPython(code) {
  try { skulptP = skulptP || loadScript(SKULPT[0]).then(() => loadScript(SKULPT[1])); await skulptP; } catch (e) { skulptP = null; return { out: "", err: "Couldn't load the Python engine. Check your connection and try again." }; }
  let out = "";
  Sk.configure({ output: t => { out += t; }, read: f => { if (!Sk.builtinFiles || !Sk.builtinFiles.files[f]) throw "File not found: '" + f + "'"; return Sk.builtinFiles.files[f]; }, inputfun: () => "", __future__: Sk.python3, execLimit: 5000 });
  try { await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("<stdin>", false, code, true)); return { out }; }
  catch (e) { let m = e.toString(); if (/TimeLimit/i.test(m)) m = "Stopped after 5 seconds. Is there a loop that never ends?"; return { out, err: m }; }
}
function runCode(lang, code, entry) { return lang === "java" ? runJava(code, entry) : lang === "python" ? runPython(code) : runJS(code); }
const outLines = s => { const a = String(s || "").replace(/\r/g, "").split("\n").map(l => l.replace(/\s+$/, "")); while (a.length && a[a.length - 1] === "") a.pop(); return a; };

/* ---------------- battles: every monster is a program to write ---------------- */
let B = null;
function pickChallenge(tier) {
  const bank = MOB_CHALLENGES[tier], key = "mob:" + tier, recent = S.seen[key] || [];
  const pool = bank.map((_, i) => i).filter(i => !recent.includes(i));
  const idx = pick(pool.length ? pool : bank.map((_, i) => i));
  S.seen[key] = recent.concat(idx).slice(-Math.min(4, bank.length - 1));
  return idx;
}
function startBattle(en) {
  if (en.type === "dragon") return openDragon(en);
  const def = ENEMIES[en.type];
  if (en.ch == null) en.ch = pickChallenge(def.tier);
  const q = MOB_CHALLENGES[def.tier][en.ch];
  B = { en, def, over: false, tries: 0 };
  en.obj.rotation.y = Math.atan2(player.position.x - en.obj.position.x, player.position.z - en.obj.position.z);
  player.rotation.y = Math.atan2(en.obj.position.x - player.position.x, en.obj.position.z - player.position.z);
  openCodeChallenge({ id: "mob:" + def.tier + ":" + en.ch, q, kind: "battle", title: def.name + ": " + q.title, color: def.color,
    sub: "Write it from scratch, test it, read the grade, fix it, repeat. Passing every test defeats the " + def.name.toLowerCase() + ".",
    passLabel: "Strike! (test my code)",
    onPass: () => winBattle(),
    onFail: () => { B.tries++; B.en.lunge = 0.5; } });
}
function killEnemy(en) { en.alive = false; en.dying = 0.5; en.ch = null; en.respawn = performance.now() + (en.type === "dragon" ? 60000 : 30000); }
function reward(def, mult = 1) {
  const coins = Math.round(rand(def.coins[0], def.coins[1]) * mult);
  const xp = Math.round(def.xp * mult);
  S.coins += coins; gainXP(xp); S.kills++;
  return [coins, xp];
}
function winBattle() {
  const en = B.en, def = B.def; B.over = true; swing(); en.hit = 0.4; floatText(en.obj, "Defeated!", "#f2c14e");
  const mult = Math.max(0.5, 1 - B.tries * 0.15) * WEAPONS[S.weapon].bonus;
  setTimeout(() => killEnemy(en), 300);
  const [coins, xp] = reward(def, mult);
  const step = MAIN[S.main]; let extra = "";
  if (step.kind === "kill" && step.enemy === en.type && S.prog < step.n) { S.prog++; extra = S.prog >= step.n ? ` That's ${step.n}! Go back to Elder Ada.` : ` Main quest: ${S.prog}/${step.n}.`; }
  if (Math.random() < 0.15) { S.potions++; extra += " It dropped a potion!"; }
  hud(); save();
  $("#results").insertAdjacentHTML("beforeend", `<div class="why good" style="margin-top:8px"><strong>${def.name} defeated${B.tries ? ` after ${B.tries + 1} tries` : " on the first try"}!</strong><br>+${xp} XP · +${coins} coins.${esc(extra)}</div>
    <div class="row" style="margin-top:8px"><button class="btn gold" id="bDone">Back to exploring</button></div>`);
  $("#bDone").onclick = () => { B = null; closeCodex(); };
}
function knockedOut() {
  if (B) B.over = true;
  const lost = Math.floor(S.coins * 0.1); S.coins -= lost; S.hp = maxHp();
  openCodex(head("Knocked out", "You wake up by the village well") + `<div class="cx-body"><p class="say">Elder Ada patched you up. You dropped ${lost} coins on the way back.</p><p class="say">Tip: open the Spellbook (B) before the next try, or drink a potion (H) when hearts get low.</p><div class="row"><button class="btn gold" id="koOk" data-focus>Get back up</button></div></div>`, "over");
  $("#koOk").onclick = () => { B = null; closeCodex(); };
  player.position.set(0, hgt(0, 8), 8); hud(); save();
}
function flee() {
  if (!B) return; B.en.calm = performance.now() + 8000; B = null;
  codex.hidden = true; codex.innerHTML = ""; ui = null; if (sageAbort) sageAbort.abort(); if (gradeAbort) gradeAbort.abort();
  toast("You backed off. Your code is saved for next time.");
}
let swingT = 0;
function swing() { swingT = 0.35; }

/* ---------------- editor + code quests ---------------- */
let sageAbort = null;
function editorHTML(lang, code, langSelectable) {
  return `<div class="ed"><div class="ed-bar"><span class="f">${LANGS[lang].file}</span>${langSelectable ? `<select id="edLang" aria-label="Language">${LANG_ORDER.map(l => `<option value="${l}" ${l === lang ? "selected" : ""}>${LANGS[l].name}</option>`).join("")}</select>` : ""}<span class="sp"></span><button class="btn" id="edReset" title="Start over from the starter code">Reset</button></div>
  <div class="ed-in"><div class="gut" id="gut"></div><textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Code editor">${esc(code)}</textarea></div>
  <div class="out" id="out" aria-live="polite">Output appears here.</div></div>`;
}
function wireEditor(onChange) {
  const ta = $("#code"), gut = $("#gut");
  const sync = () => { const n = ta.value.split("\n").length; gut.textContent = Array.from({ length: n }, (_, i) => i + 1).join("\n"); gut.scrollTop = ta.scrollTop; ta.style.height = "auto"; ta.style.height = Math.max(300, ta.scrollHeight + 4) + "px"; onChange(ta.value); };
  ta.addEventListener("input", sync); ta.addEventListener("scroll", () => gut.scrollTop = ta.scrollTop);
  ta.addEventListener("keydown", e => {
    if (e.key === "Tab") { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText("    ", s, ta.selectionEnd, "end"); sync(); }
    else if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
      const s = ta.selectionStart, line = ta.value.slice(0, s).split("\n").pop(), ind = (line.match(/^\s*/) || [""])[0];
      const more = /[{:]\s*$/.test(line) ? "    " : ""; e.preventDefault(); ta.setRangeText("\n" + ind + more, s, ta.selectionEnd, "end"); sync();
    }
  });
  sync();
}
function md(text) {
  const parts = String(text).split(/```[a-z]*\n?/);
  return parts.map((p, i) => i % 2 ? `<pre>${esc(p.replace(/\n$/, ""))}</pre>` : p.split(/\n{2,}/).map(par => par.trim() ? `<p>${esc(par).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>")}</p>` : "").join("")).join("");
}
let samplerP = null;
function getSampler() {
  samplerP = samplerP || (async () => { try { if (!window.claude || typeof window.claude.use !== "function") return null; return await window.claude.use("sample"); } catch (e) { return null; } })();
  return samplerP;
}
async function askSage(ctx) {
  const box = $("#sage"); if (!box) return;
  const sample = await getSampler();
  if (!sample) { box.hidden = false; box.innerHTML = "<p>The Sage only answers inside Claude. Use the hint above for now.</p>"; return; }
  if (sageAbort) sageAbort.abort(); sageAbort = new AbortController();
  box.hidden = false; box.innerHTML = "<p>The Sage is reading your code…</p>";
  const prompt = `You are the Sage in a fantasy coding game, tutoring a college student who is learning ${LANGS[ctx.lang].name} in an intro programming class.
Task: ${ctx.task.replace(/<[^>]+>/g, "")}
Their current code:
\`\`\`
${ctx.code}
\`\`\`
Latest result when testing: ${ctx.result || "not run yet"}
Give a short hint (under 120 words) that points to the single most important problem or next step. Name the line or idea it's about. Do not write the full solution and don't rewrite their whole method; at most show one line of code. Plain, friendly language.`;
  try {
    await sample(prompt, { cache: false, signal: sageAbort.signal, onText: ({ text }) => { box.innerHTML = md(text); } });
  } catch (e) {
    if (e && e.code === "cancelled") return;
    box.innerHTML = `<p>${e && e.code === "rate_limited" ? "The Sage needs a moment. Try again shortly." : e && e.code === "not_granted" ? "The Sage wasn't allowed to answer. Use the hint above." : "The Sage couldn't answer right now."}</p>`;
  }
}
function questLang() { return S.mode === "mixed" ? (S.qlang || "java") : S.mode; }
function draftKey(id, lang) { return id + ":" + lang; }
function taskText(q, lang) { return typeof q.task === "string" ? q.task : q.task[lang]; }
function examples(q, lang) {
  if (q.cls) return `<p class="say">The game creates <code>new Monster(10)</code>, hits it for 3, then for 20, and prints the results. It expects: <code>${CG.expected(q, lang).join(", ")}</code></p>`;
  return `<div class="tests">${q.tests.slice(0, 3).map((_, i) => `<div>${esc(CG.callText(q, i, lang))}</div>`).join("")}</div>`;
}
let gradeAbort = null;
function testReport(q, lang, r, got, exp) {
  return exp.map((e, i) => ({ test: q.cls ? `output line ${i + 1}` : CG.callText(q, i, lang).replace(/ → .*$/, ""), expected: e, got: r.err ? "(didn't run)" : got[i] === undefined ? "(nothing printed)" : got[i], pass: !r.err && got[i] === e }));
}
function renderGrade(box, g, passed, total, allPass) {
  let score = Number(g.score); if (!isFinite(score)) score = allPass ? 9 : Math.round(passed / total * 6);
  score = allPass ? Math.max(8, Math.min(10, score)) : Math.min(7, Math.max(0, score));
  const issues = Array.isArray(g.issues) ? g.issues.slice(0, 4) : [];
  box.innerHTML = `<div class="grade"><div class="gscore ${allPass ? "good" : "bad"}"><b>${score % 1 ? score.toFixed(1) : score}</b><span>/10</span></div>
    <div style="display:grid;gap:6px"><strong>${esc(g.verdict || (allPass ? "All tests pass." : passed + " of " + total + " tests pass."))}</strong>
    ${issues.length ? `<ol class="fixes">${issues.map(it => `<li>${it.line ? `<span class="ln">Line ${esc(it.line)}</span> ` : ""}${esc(it.problem || "")}${it.fix ? `<div class="fx"><b>How to fix:</b> ${md(it.fix).replace(/^<p>|<\/p>$/g, "")}</div>` : ""}</li>`).join("")}</ol>` : ""}
    ${g.next_step ? `<div class="fx"><b>${allPass ? "To level up:" : "Do this next:"}</b> ${esc(g.next_step)}</div>` : ""}</div></div>`;
  box.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
}
async function gradeCode(ctx) {
  const box = $("#grade"); if (!box) return;
  const { q, lang, code, r, rows, allPass } = ctx, passed = rows.filter(x => x.pass).length;
  const fallback = () => renderGrade(box, {
    verdict: allPass ? "Every test passes." : r.err ? "Your code didn't run yet." : `${passed} of ${rows.length} tests pass.`,
    issues: r.err ? [{ problem: r.err.split("\n")[0], fix: "Read the line number in the error, fix that line, then test again." }] : rows.filter(x => !x.pass).slice(0, 2).map(x => ({ problem: `${x.test} should give ${x.expected}, but gave ${x.got}.`, fix: q.hint })),
    next_step: allPass ? "Try writing it again without looking, or take on the next monster." : "Fix the first failing test, then press Strike again." }, passed, rows.length, allPass);
  const sample = await getSampler();
  if (!sample) { fallback(); return; }
  if (gradeAbort) gradeAbort.abort(); gradeAbort = new AbortController();
  box.innerHTML = `<div class="sage">Claude is grading your code…</div>`;
  const numbered = code.split("\n").map((l, i) => `${String(i + 1).padStart(3)}| ${l}`).join("\n");
  const prompt = `You are grading a college student's ${LANGS[lang].name} code in an intro programming class (they're practising inside a game). They wrote it from scratch.
TASK: ${taskText(q, lang).replace(/<[^>]+>/g, "")}
THEIR CODE (line numbers added):
${numbered}
${r.err ? "COMPILE/RUN ERROR: " + r.err + "\n" : ""}HIDDEN TEST RESULTS: ${passed}/${rows.length} passed
${rows.map(x => `- ${x.test}: expected ${x.expected}, got ${x.got} ${x.pass ? "PASS" : "FAIL"}`).join("\n")}

Grade it and teach them how to fix it. Reply with JSON only:
{"score": number 0-10 (${allPass ? "8-10 since every test passes; take off for style only" : "at most 7 since tests fail"}),
 "verdict": "one short sentence on how close they are",
 "issues": [{"line": line number, "problem": "what is wrong, in plain words", "fix": "how to fix it; you may show at most one line of code"}],
 "next_step": "one concrete thing to do now"}
Rules: list the issues in the order they should fix them, at most 3. Point at their real line numbers. Never write the whole solution or rewrite the whole method. If everything passes, give one style tip in issues (or none) and a next_step that stretches them.`;
  try {
    const g = await sample.json(prompt, { cache: false, signal: gradeAbort.signal });
    renderGrade(box, g || {}, passed, rows.length, allPass);
  } catch (e) {
    if (e && e.code === "cancelled") return;
    fallback(); box.insertAdjacentHTML("beforeend", `<p class="keys">${e && e.code === "rate_limited" ? "Claude needs a moment, so this is the built-in grade." : "Claude couldn't grade right now, so this is the built-in grade."}</p>`);
  }
}
function openCodeChallenge(opts) {
  // opts: { id, q, title, sub, color, story, onPass, onFail, passLabel, kind }
  const lang = questLang(), q = opts.q;
  const code = S.drafts[draftKey(opts.id, lang)] || CG.blank(q, lang);
  const showExamples = q.cls ? `<p class="say"><b>Example:</b> <code>${esc(q.show || "")}</code></p>` : examples(q, lang);
  openCodex(head(opts.title, opts.sub, opts.color) + `<div class="cx-body"><div class="cols">
    <div style="display:grid;gap:12px">
      ${opts.story ? `<p class="say">${esc(opts.story)}</p>` : ""}
      <div class="taskbox"><span class="langtag">${LANGS[lang].name}</span><p class="task">${taskText(q, lang)}</p>${q.cls && q.harness ? "" : ""}${showExamples}</div>
      <ol class="loop"><li>Write the code yourself</li><li>Press <b>${esc(opts.passLabel)}</b> to run the hidden tests and get graded</li><li>Read how to fix it, fix it, and test again</li></ol>
      <details><summary>Hint</summary><p class="say">${esc(q.hint)}</p></details>
      <div class="row"><button class="btn" id="outlineBtn">Stuck? Show the outline</button><button class="btn" id="sageBtn">Ask the Sage</button></div>
      <div class="sage" id="sage" hidden></div>
    </div>
    <div style="display:grid;gap:10px">
      ${editorHTML(lang, code, S.mode === "mixed")}
      <div class="row"><button class="btn" id="runBtn">Run</button><button class="btn gold" id="subBtn">${esc(opts.passLabel)}</button><span class="keys">Ctrl+Enter</span></div>
      <div class="tests" id="results"></div>
      <div id="grade" aria-live="polite"></div>
    </div></div></div>`, opts.kind || "quest", true);
  let last = "";
  wireEditor(v => { S.drafts[draftKey(opts.id, lang)] = v; });
  const ta = () => $("#code");
  if (!matchMedia("(pointer:coarse)").matches) { const t = ta(); t.focus({ preventScroll: true }); t.selectionStart = t.selectionEnd = t.value.length; }
  $("#edReset").onclick = () => { ta().value = CG.blank(q, lang); ta().dispatchEvent(new Event("input")); };
  $("#outlineBtn").onclick = () => {
    const t = ta(); const cur = t.value.trim();
    if (cur && cur !== CG.blank(q, lang).trim() && !confirmOutline) { confirmOutline = true; $("#outlineBtn").textContent = "Replace my code with the outline?"; return; }
    confirmOutline = false; t.value = CG.starter(q, lang); t.dispatchEvent(new Event("input")); $("#outlineBtn").textContent = "Stuck? Show the outline";
  };
  let confirmOutline = false;
  const sel = $("#edLang"); if (sel) sel.onchange = () => { S.qlang = sel.value; save(); openCodeChallenge(opts); };
  $("#sageBtn").onclick = () => askSage({ lang, task: taskText(q, lang), code: ta().value, result: last });
  const out = $("#out"), res = $("#results");
  const showOut = r => { out.innerHTML = esc(r.out || "") + (r.err ? `<span class="err">${r.out ? "\n" : ""}${esc(r.err)}</span>` : ""); };
  $("#runBtn").onclick = async () => {
    out.textContent = "Running…";
    const r = await runCode(lang, ta().value, null);
    if (lang === "java" && r.err && /no main method found/.test(r.err)) { out.innerHTML = "It compiles. There's no main method to run, so press the gold button to test it."; return; }
    showOut(r); if (!r.out && !r.err) out.textContent = "(no output) It ran without errors. Press the gold button to test it.";
  };
  let busy = false;
  const submit = async () => {
    if (busy || (B && B.over)) return; busy = true;
    const btn = $("#subBtn"); btn.disabled = true; res.innerHTML = "Running the hidden tests…"; $("#grade").innerHTML = "";
    const src = ta().value, exp = CG.expected(q, lang);
    const r = await runCode(lang, src + CG.harness(q, lang), "CheckMain");
    busy = false; if (!$("#subBtn")) return; btn.disabled = false;
    if (r.err && lang === "java") r.err = r.err.replace(/CheckMain/g, "the test");
    const got = outLines(r.out).slice(-exp.length);
    while (got.length < exp.length) got.unshift(undefined);
    const rows = testReport(q, lang, r, got, exp), okAll = rows.every(x => x.pass);
    res.scrollIntoView({ block: "nearest" }); res.innerHTML = `<div class="${okAll ? "ok" : "no"}" style="font-weight:700">${rows.filter(x => x.pass).length}/${rows.length} hidden tests passed</div>` + (r.err ? `<div class="no">${esc(r.err)}</div>` : "") + rows.map(x =>
      `<div class="${x.pass ? "ok" : "no"}">${x.pass ? "✓" : "✗"} ${esc(x.test)} → ${esc(x.expected)}${x.pass || r.err ? "" : ` · got ${esc(x.got)}`}</div>`).join("");
    last = r.err ? "error: " + r.err : rows.filter(x => !x.pass).map(x => `${x.test} expected ${x.expected} got ${x.got}`).join("; ") || "all tests pass";
    S.attempts = (S.attempts || 0) + 1; if (okAll) S.passed = (S.passed || 0) + 1;
    save();
    gradeCode({ q, lang, code: src, r, rows, allPass: okAll });
    if (okAll) opts.onPass(); else opts.onFail && opts.onFail();
  };
  $("#subBtn").onclick = submit;
  ta().addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } });
}
function openQuest(id) {
  const q = CODE_QUESTS[id], npc = NPCS.find(n => n.id === q.npc);
  S.q[id] = S.q[id] || "active"; hud();
  openCodeChallenge({ id, q, title: q.title, sub: npc.name, color: npc.color, story: q.story, passLabel: S.q[id] === "done" ? "Test again" : "Test & claim reward",
    onPass: () => {
      if (S.q[id] === "done") { toast("Still works!"); return; }
      S.q[id] = "done"; const r = q.reward;
      if (r.item === "iron") { S.owned.iron = 1; if (WEAPONS[S.weapon].dmg < 2) S.weapon = "iron"; }
      if (r.item === "shield") { S.shield = true; S.hp = maxHp(); }
      if (r.potions) S.potions += r.potions;
      S.coins += r.coins || 0; gainXP(r.xp || 0); hud(); save();
      $("#results").insertAdjacentHTML("beforeend", `<div class="why good" style="margin-top:8px"><strong>Quest complete!</strong><br>${esc(r.text)} +${r.xp} XP${r.coins ? ", +" + r.coins + " coins" : ""}.</div>`);
      toast("Quest complete: " + q.title, 2600);
    } });
}

/* ---------------- dragon ---------------- */
function openDragon(en) {
  if (!unlocked()) return toast("A barrier still guards the volcano");
  const ph = DRAGON_PHASES[S.dragonPhase % DRAGON_PHASES.length];
  const left = DRAGON_PHASES.length - S.dragonPhase;
  openCodeChallenge({ id: "dragon" + S.dragonPhase, q: ph, kind: "dragon", title: "Null the Dragon", sub: `Phase ${S.dragonPhase + 1} of ${DRAGON_PHASES.length}: ${ph.title} · ${left} hit${left > 1 ? "s" : ""} left · a failed strike costs 1 ♥`, color: 0xb3262a,
    story: S.dragonPhase === 0 ? "Null rears up from the lava. Books won't hurt it. Only working code will." : "Null roars and the lava boils. Strike again!", passLabel: "Strike!",
    onPass: () => {
      S.dragonPhase++; swing(); en.hit = 0.6; floatText(en.obj, "HIT!", "#f2c14e", 7); gainXP(40); hud(); save();
      if (S.dragonPhase >= DRAGON_PHASES.length) {
        S.dragonPhase = 0; killEnemy(en); const coins = reward(ENEMIES.dragon);
        if (MAIN[S.main].id === "dragon") S.prog = 1;
        hud(); save();
        openCodex(head("Null is defeated!", "The volcano goes quiet") + `<div class="cx-body"><p class="say">Your code held. Null breaks apart into harmless semicolons.</p><p class="say">+${ENEMIES.dragon.xp} XP · +${coins} coins</p>${MAIN[S.main].id === "dragon" ? `<p class="say done">Return to Elder Ada in the village.</p>` : ""}<div class="row"><button class="btn gold" id="dDone" data-focus>Victory</button></div></div>`, "over");
        $("#dDone").onclick = closeCodex;
      } else {
        $("#results").insertAdjacentHTML("beforeend", `<div class="why good" style="margin-top:8px"><strong>Direct hit!</strong> Null staggers.</div><div class="row" style="margin-top:8px"><button class="btn gold" id="dNext">Next phase</button></div>`);
        $("#dNext").onclick = () => openDragon(en);
      }
    },
    onFail: () => {
      S.hp -= 1; hurtFlash(); en.lunge = 0.6; floatText(player, "-1 ♥", "#ff6b5b"); hud(); save();
      if (S.hp <= 0) setTimeout(knockedOut, 900);
    } });
}

/* ---------------- NPCs, shop, logs ---------------- */
function npcHasNews(id) {
  if (id === "elder") { const s = MAIN[S.main]; return s.kind === "talk" ? !S.finished : S.prog >= s.n; }
  const n = NPCS.find(x => x.id === id); return S.q[n.quest] !== "done";
}
function talk(n) {
  if (n.id === "elder") return talkElder(n);
  const q = CODE_QUESTS[n.quest], done = S.q[n.quest] === "done";
  openCodex(head(n.name, done ? "Quest complete" : q.title, n.color) + `<div class="cx-body">
    <p class="say">${done ? "Thanks again, coder. Come back any time to practice that one." : esc(q.story)}</p>
    ${done ? "" : `<p class="task">${taskText(q, questLang())}</p>`}
    <div class="row"><button class="btn gold" id="nQ" data-focus>${done ? "Practice it again" : "Take the quest"}</button>${n.shop ? `<button class="btn" id="nShop">Shop</button>` : ""}<button class="btn" id="nBye">Goodbye</button></div></div>`, "npc");
  $("#nQ").onclick = () => openQuest(n.quest); $("#nBye").onclick = closeCodex; if (n.shop) $("#nShop").onclick = openShop;
}
function talkElder(n) {
  let lines = [], btn = "Off I go";
  const step = MAIN[S.main];
  if (step.kind === "talk" && S.main === 0) {
    lines = ["Welcome to the Codebound Isles, traveler. Our monsters are made of broken code, and only a coder can beat them.", "Every monster is a small program. Write it from scratch, I grade it and show you how to fix it, and once it passes the hidden tests, the monster falls. The villagers have bigger coding quests that earn real gear."];
    S.main = 1; S.prog = 0; lines = lines.concat(MAIN[1].lines);
  } else if (step.kind === "kill" && S.prog >= step.n) {
    S.coins += 20; gainXP(30); S.main++; S.prog = 0; const nx = MAIN[S.main];
    lines = ["Well done! Here are 20 coins for your trouble."].concat(nx.lines || []);
    if (nx.id === "dragon") toast("The volcano barrier is gone!", 3000);
  } else if (step.kind === "kill") {
    lines = [step.text + `. So far: ${S.prog}/${step.n}.`, "If a program feels hard, open the Spellbook (B) or press 'Show the outline'. The Smith's quest gets you a better sword, too."];
  } else if (step.id === "done") {
    lines = step.lines.slice(); if (!S.finished) { S.finished = true; S.coins += 100; gainXP(100); lines.push("Take these 100 coins. You've earned them."); }
    btn = "Thank you";
  }
  hud(); save();
  openCodex(head(n.name, "Village elder", n.color) + `<div class="cx-body">${lines.map(l => `<p class="say">${esc(l)}</p>`).join("")}
    <div class="row"><button class="btn gold" id="nBye" data-focus>${btn}</button><button class="btn" id="nLog">Quest log</button></div></div>`, "npc");
  $("#nBye").onclick = closeCodex; $("#nLog").onclick = openLog;
}
function openShop() {
  const items = [["flame", "Flame Blade", "+50% coins and XP from every monster", WEAPONS.flame.price], ["potion", "Healing potion", "Restores 3 hearts (H)", 15]];
  openCodex(head("Smith Grace's shop", `You have ${S.coins} coins`, 0xb5542e) + `<div class="cx-body"><div class="list">
    ${items.map(([id, name, desc, price]) => { const owned = id !== "potion" && S.owned[id]; return `<div class="item"><span class="portrait" style="width:14px;height:14px;background:${id === "potion" ? "#ff6b5b" : "#ff9a3a"}"></span><span class="t">${name}<small>${desc}</small></span>${owned ? `<span class="done">Owned</span>` : `<button class="btn ${S.coins >= price ? "gold" : ""}" data-buy="${id}" ${S.coins >= price ? "" : "disabled"}>${price} coins</button>`}</div>`; }).join("")}
    <div class="item"><span class="portrait" style="width:14px;height:14px;background:#cfd6e0"></span><span class="t">Iron Sword<small>+25% coins and XP. Can't be bought: finish the Smith's forge quest.</small></span><span class="${S.owned.iron ? "done" : "keys"}">${S.owned.iron ? "Owned" : "Quest"}</span></div>
    </div><p class="say">Equipped: ${WEAPONS[S.weapon].name}. You always fight with your best sword.</p><div class="row"><button class="btn" id="sBack">Done</button></div></div>`, "shop");
  codex.querySelectorAll("[data-buy]").forEach(b => b.onclick = () => {
    const id = b.dataset.buy;
    if (id === "potion") { S.coins -= 15; S.potions++; } else { S.coins -= WEAPONS[id].price; S.owned[id] = 1; S.weapon = id; toast("Equipped the Flame Blade"); }
    hud(); save(); openShop();
  });
  $("#sBack").onclick = closeCodex;
}
function openLog() {
  const where = { smith: "village", herbalist: "village", captain: "village", shepherd: "eastern meadow", scholar: "near the ruins" };
  openCodex(head("Quest log", `${MODE_INFO[S.mode][0]} mode`) + `<div class="cx-body">
    <h3 style="margin:0;font-family:var(--disp);font-weight:400;color:var(--gold)">Elder Ada's quest</h3>
    <div class="list">${MAIN.slice(1).map((m, i) => { const k = i + 1, st = k < S.main || (k === MAIN.length - 1 && S.finished) ? "done" : k === S.main ? "now" : "later";
      return `<div class="item"><span class="${st === "done" ? "done" : "keys"}">${st === "done" ? "✓" : st === "now" ? "▶" : "·"}</span><span class="t" style="font-weight:${st === "now" ? 700 : 400}">${esc(m.text)}${st === "now" && m.kind === "kill" ? `<small>${Math.min(S.prog, m.n)}/${m.n}</small>` : ""}</span><span></span></div>`; }).join("")}</div>
    <h3 style="margin:0;font-family:var(--disp);font-weight:400;color:var(--gold)">Code quests</h3>
    <div class="list">${Object.entries(CODE_QUESTS).map(([id, q]) => { const n = NPCS.find(x => x.id === q.npc); return `<div class="item"><span class="${S.q[id] === "done" ? "done" : "keys"}">${S.q[id] === "done" ? "✓" : "·"}</span><span class="t">${esc(q.title)}<small>${n.name}, ${where[n.id]}</small></span><button class="btn" data-q="${id}">${S.q[id] === "done" ? "Redo" : "Open"}</button></div>`; }).join("")}</div>
    <p class="say">Programs passed: ${S.passed || 0} · test runs: ${S.attempts || 0} · monsters beaten: ${S.kills}</p></div>`, "log");
  codex.querySelectorAll("[data-q]").forEach(b => b.onclick = () => openQuest(b.dataset.q));
}
function openBook(lang) {
  lang = lang || (S.mode === "mixed" ? "java" : S.mode);
  openCodex(head("Spellbook", "Quick reference: study before a fight") + `<div class="cx-body">
    <div class="row">${LANG_ORDER.map(l => `<button class="chip" data-l="${l}" style="${l === lang ? "border-color:var(--gold);color:var(--gold)" : ""}">${LANGS[l].name}</button>`).join("")}</div>
    ${SPELLBOOK[lang].map(([t, c]) => `<div><h3 style="margin:0 0 6px;font-family:var(--disp);font-weight:400;color:var(--gold);font-size:19px">${esc(t)}</h3><pre class="code">${esc(c)}</pre></div>`).join("")}</div>`, "book");
  codex.querySelectorAll("[data-l]").forEach(b => b.onclick = () => openBook(b.dataset.l));
}
function modeButtons(sel) {
  return Object.entries(MODE_INFO).map(([k, [n, d]]) => `<button class="mode ${k === sel ? "on" : ""}" data-m="${k}" aria-pressed="${k === sel}"><b>${n}</b><span>${d}</span></button>`).join("");
}
function openMode() {
  openCodex(head("Language mode", "Change any time; progress is kept") + `<div class="cx-body"><div class="modes" style="grid-template-columns:repeat(2,minmax(0,1fr))">${modeButtons(S.mode)}</div></div>`, "mode");
  codex.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { S.mode = b.dataset.m; hud(); save(); openMode(); toast(MODE_INFO[S.mode][0] + " mode"); });
}

/* ---------------- input ---------------- */
const keys = new Set();
const typing = e => /^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName);
addEventListener("keydown", e => {
  if (!started) return;
  if (typing(e)) { if (e.key === "Escape") { e.target.blur(); } return; }
  const k = e.key.toLowerCase();
  if (ui) {
    if (k === "escape") { e.preventDefault(); closeCodex(); return; }
    if (k === "h") drinkPotion();
    return;
  }
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (k === " " || k === "e" || k === "enter") return act();
  if (k === "q") return openLog();
  if (k === "b") return openBook();
  if (k === "h") return drinkPotion();
  if (k === "m") return openMode();
  keys.add(k);
});
addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());
let yaw = 0, pitch = 0.45, dist = 11, drag = null;
canvas.tabIndex = 0;
canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", e => { if (!drag || drag.id !== e.pointerId) return; yaw -= (e.clientX - drag.x) * 0.006; pitch = Math.min(1.25, Math.max(0.08, pitch + (e.clientY - drag.y) * 0.004)); drag.x = e.clientX; drag.y = e.clientY; });
canvas.addEventListener("pointerup", () => drag = null); canvas.addEventListener("pointercancel", () => drag = null);
canvas.addEventListener("wheel", e => { e.preventDefault(); dist = Math.min(24, Math.max(5, dist + e.deltaY * 0.01)); }, { passive: false });
// touch stick
const touch = matchMedia("(pointer:coarse)").matches;
const stick = $("#stick"), knob = stick.firstElementChild; let stickV = [0, 0];
stick.addEventListener("pointerdown", e => { stick.setPointerCapture(e.pointerId); moveStick(e); });
stick.addEventListener("pointermove", e => { if (stick.hasPointerCapture(e.pointerId)) moveStick(e); });
const endStick = () => { stickV = [0, 0]; knob.style.transform = ""; };
stick.addEventListener("pointerup", endStick); stick.addEventListener("pointercancel", endStick);
function moveStick(e) { const r = stick.getBoundingClientRect(); let dx = e.clientX - r.left - 60, dy = e.clientY - r.top - 60; const l = Math.hypot(dx, dy); if (l > 45) { dx *= 45 / l; dy *= 45 / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; stickV = [dx / 45, dy / 45]; }
$("#actBtn").onclick = () => act();
$("#bQuests").onclick = openLog; $("#bBook").onclick = () => openBook(); $("#hPot").onclick = drinkPotion; $("#modeChip").onclick = openMode;

/* ---------------- interaction ---------------- */
let focus = null;
function nearest() {
  const p = player.position; let best = null, bd = 1e9;
  for (const n of npcObjs) { const d = Math.hypot(n.obj.position.x - p.x, n.obj.position.z - p.z); if (d < 3.4 && d < bd) { bd = d; best = { kind: "npc", n: n.def, obj: n.obj }; } }
  for (const e of enemies) { if (!e.alive) continue; const r = e.type === "dragon" ? 10 : 3.2; const d = Math.hypot(e.obj.position.x - p.x, e.obj.position.z - p.z); if (d < r && d < bd + (e.type === "dragon" ? 10 : 0)) { bd = d; best = { kind: "enemy", e }; } }
  return best;
}
function act() {
  if (ui || !started) return;
  if (!focus) return;
  if (focus.kind === "npc") talk(focus.n); else startBattle(focus.e);
}

/* ---------------- labels & minimap ---------------- */
const labelLayer = $("#labels"), labelPool = [];
function label(i) { if (!labelPool[i]) { const d = document.createElement("div"); d.className = "label"; labelLayer.appendChild(d); labelPool[i] = d; } return labelPool[i]; }
const tmpV = new THREE.Vector3();
function drawLabels() {
  let i = 0; const p = player.position;
  const put = (obj, y, html) => { tmpV.copy(obj.position); tmpV.y += y; tmpV.project(camera); if (tmpV.z > 1 || Math.abs(tmpV.x) > 1.1 || Math.abs(tmpV.y) > 1.1) return; const el = label(i++); el.hidden = false; el.innerHTML = html; el.style.left = ((tmpV.x + 1) / 2 * innerWidth) + "px"; el.style.top = ((1 - tmpV.y) / 2 * innerHeight) + "px"; };
  if (started && !ui) {
    for (const n of npcObjs) { const d = n.obj.position.distanceTo(p); if (d < 40) put(n.obj, 3.1, (npcHasNews(n.def.id) ? `<span class="mk">!</span>` : "") + (d < 18 ? esc(n.def.name) : "")); }
    for (const e of enemies) { if (!e.alive) continue; const d = e.obj.position.distanceTo(p); if (d < (e.type === "dragon" ? 40 : 14)) put(e.obj, e.type === "dragon" ? 9 : 2.6, `<span style="color:${ENEMIES[e.type].passive ? "#f3ecd8" : "#ff9a8f"}">${ENEMIES[e.type].name}</span>`); }
  }
  for (; i < labelPool.length; i++) labelPool[i].hidden = true;
}
const mm = $("#minimap"), mctx = mm.getContext("2d"), MMR = 100;
const mmBase = document.createElement("canvas"); mmBase.width = mmBase.height = 160;
{
  const c = mmBase.getContext("2d"), img = c.createImageData(160, 160);
  for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
    const wx = (x / 160 * 2 - 1) * MMR, wz = (y / 160 * 2 - 1) * MMR, h = hgt(wx, wz);
    const col = h < 0 ? new THREE.Color(0x2f86b8) : groundColor(wx, wz, h); const k = (y * 160 + x) * 4;
    img.data[k] = col.r * 255; img.data[k + 1] = col.g * 255; img.data[k + 2] = col.b * 255; img.data[k + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}
function drawMinimap() {
  const s = mm.width, f = s / (2 * MMR), X = x => (x + MMR) * f;
  mctx.imageSmoothingEnabled = true; mctx.drawImage(mmBase, 0, 0, s, s);
  if (!unlocked()) { mctx.strokeStyle = "rgba(166,107,255,.9)"; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(X(VC[0]), X(VC[1]), 27 * f, 0, 7); mctx.stroke(); }
  for (const e of enemies) { if (!e.alive) continue; mctx.fillStyle = e.type === "dragon" ? "#ff3b2f" : ENEMIES[e.type].passive ? "#f3ecd8" : "#ff8a7a"; mctx.beginPath(); mctx.arc(X(e.obj.position.x), X(e.obj.position.z), e.type === "dragon" ? 6 : 3, 0, 7); mctx.fill(); }
  for (const n of npcObjs) { mctx.fillStyle = "#f2c14e"; mctx.strokeStyle = "#121626"; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(X(n.obj.position.x), X(n.obj.position.z), npcHasNews(n.def.id) ? 6 : 4, 0, 7); mctx.fill(); mctx.stroke(); }
  const px = X(player.position.x), pz = X(player.position.z), a = player.rotation.y;
  mctx.save(); mctx.translate(px, pz); mctx.rotate(-a + Math.PI); mctx.fillStyle = "#fff"; mctx.strokeStyle = "#121626"; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.moveTo(0, -9); mctx.lineTo(6, 6); mctx.lineTo(0, 3); mctx.lineTo(-6, 6); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
}

/* ---------------- main loop ---------------- */
let started = false, last = performance.now(), mmT = 0, saveT = 0, titleA = 0;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener("resize", resize); resize();
function movePlayer(dt) {
  let f = 0, r = 0;
  if (keys.has("w") || keys.has("arrowup")) f += 1; if (keys.has("s") || keys.has("arrowdown")) f -= 1;
  if (keys.has("d") || keys.has("arrowright")) r += 1; if (keys.has("a") || keys.has("arrowleft")) r -= 1;
  if (stickV[0] || stickV[1]) { r += stickV[0]; f -= stickV[1]; }
  const l = Math.hypot(f, r); if (l < 0.05) return false;
  const sp = (keys.has("shift") ? 11 : 7) * Math.min(1, l) * dt; f /= l; r /= l;
  const dx = (-Math.sin(yaw) * f + Math.cos(yaw) * r) * sp, dz = (-Math.cos(yaw) * f - Math.sin(yaw) * r) * sp;
  const p = player.position;
  const ok = (x, z) => hgt(x, z) > -0.5 && Math.hypot(x, z) < 96 && !blocked(x, z) && (unlocked() || Math.hypot(x - VC[0], z - VC[1]) > 27.5);
  if (ok(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; } else if (ok(p.x + dx, p.z)) p.x += dx; else if (ok(p.x, p.z + dz)) p.z += dz;
  else if (!unlocked() && Math.hypot(p.x + dx - VC[0], p.z + dz - VC[1]) <= 27.5 && !barrierWarned) { barrierWarned = true; toast("A magic barrier. Finish Elder Ada's quests to open it.", 2800); setTimeout(() => barrierWarned = false, 4000); }
  player.rotation.y = Math.atan2(dx, dz);
  return true;
}
let barrierWarned = false;
function updateEnemies(dt, now) {
  const p = player.position;
  for (const e of enemies) {
    const o = e.obj;
    if (!e.alive) {
      if (e.dying > 0) { e.dying -= dt; o.scale.setScalar(Math.max(0.01, e.dying / 0.5) * (e.type === "dragon" ? 1.4 : 1)); if (e.dying <= 0) o.visible = false; }
      else if (now > e.respawn) { const [x, z] = spawnPoint(e.type); o.position.set(x, hgt(x, z), z); o.scale.setScalar(e.type === "dragon" ? 1.4 : 1); o.visible = true; e.alive = true; }
      continue;
    }
    e.phase += dt;
    if (e.type === "dragon") {
      o.visible = unlocked() || true;
      const { wL, wR, head } = o.userData; const fl = Math.sin(e.phase * 2) * 0.35; wL.rotation.y = fl; wR.rotation.y = -fl;
      head.rotation.x = Math.sin(e.phase * 1.3) * 0.12; o.position.y = craterY + 0.3 + Math.sin(e.phase * 1.5) * 0.15;
      o.rotation.y = lerp(o.rotation.y, Math.atan2(p.x - o.position.x, p.z - o.position.z), 0.02);
    } else if (!ui || (B && B.en !== e)) {
      const d = Math.hypot(p.x - o.position.x, p.z - o.position.z);
      const aggro = !ENEMIES[e.type].passive && d < 10 && now > e.calm && started && !ui;
      let tx, tz, sp;
      if (aggro) { tx = p.x; tz = p.z; sp = e.type === "wolf" ? 5.2 : 3.4; if (d < 1.9) { startBattle(e); continue; } }
      else {
        if (!e.target || e.wait > 0) { e.wait -= dt; if (e.wait <= 0 || !e.target) { const a = rand(0, 6.28), r = rand(0, 7); e.target = [e.home[0] + Math.cos(a) * r, e.home[1] + Math.sin(a) * r]; e.wait = 0; } }
        [tx, tz] = e.target; sp = e.type === "slime" ? 1.4 : 1.8;
      }
      const dx = tx - o.position.x, dz = tz - o.position.z, l = Math.hypot(dx, dz);
      if (l > 0.3) {
        const nx = o.position.x + dx / l * sp * dt, nz = o.position.z + dz / l * sp * dt;
        if (hgt(nx, nz) > 0 && !blocked(nx, nz, 0.4) && (unlocked() || Math.hypot(nx - VC[0], nz - VC[1]) > 28)) { o.position.x = nx; o.position.z = nz; } else e.target = null;
        o.rotation.y = lerp(o.rotation.y, Math.atan2(dx, dz), 0.15);
      } else if (!aggro && !e.wait) e.wait = rand(1.5, 4);
      o.position.y = hgt(o.position.x, o.position.z);
      if (e.type === "slime") { const b = Math.abs(Math.sin(e.phase * 4)); o.position.y += b * 0.4; o.userData.body.scale.set(1 + (1 - b) * 0.15, 0.75 - (1 - b) * 0.12, 1 + (1 - b) * 0.15); }
      else if (l > 0.3) o.position.y += Math.abs(Math.sin(e.phase * 9)) * 0.08;
    }
    if (e.hit > 0) { e.hit -= dt; o.position.y += Math.sin(e.hit * 40) * 0.08; o.rotation.z = Math.sin(e.hit * 30) * 0.15; } else o.rotation.z = 0;
    if (e.lunge > 0) { e.lunge -= dt; const k = Math.sin((0.5 - e.lunge) * Math.PI * 2) * 0.4; o.translateZ(k * dt * 6); }
  }
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const p = player.position;
  if (started) {
    const moving = !ui && movePlayer(dt);
    p.y = hgt(p.x, p.z);
    pBody.position.y = moving ? Math.abs(Math.sin(now / 90)) * 0.12 : 0;
    if (swingT > 0) { swingT -= dt; swordPivot.rotation.x = 0.5 - Math.sin((0.35 - swingT) / 0.35 * Math.PI) * 2.2; } else swordPivot.rotation.x = 0.5;
    updateEnemies(dt, now);
    const f = !ui ? nearest() : null;
    if ((f && f.e) !== (focus && focus.e) || (f && f.n) !== (focus && focus.n)) {
      focus = f; const pr = $("#prompt");
      if (f) { pr.hidden = false; pr.innerHTML = `<kbd>${touch ? "Act" : "Space"}</kbd>${f.kind === "npc" ? "Talk to " + esc(f.n.name) : f.e.type === "dragon" ? (unlocked() ? "Face Null the Dragon" : "The barrier holds") : "Fight the " + ENEMIES[f.e.type].name}`; }
      else pr.hidden = true;
    }
    if (ui) $("#prompt").hidden = true; else if (focus) $("#prompt").hidden = false;
    mmT -= dt; if (mmT <= 0) { mmT = 0.12; drawMinimap(); }
    saveT -= dt; if (saveT <= 0) { saveT = 5; save(); }
  } else {
    titleA += dt * 0.08; yaw = titleA; p.y = hgt(p.x, p.z); updateEnemies(dt, now);
  }
  // camera
  const tx = p.x, ty = p.y + 1.6, tz = p.z, d = started ? dist : 26, pt = started ? pitch : 0.5;
  let cx = tx + Math.sin(yaw) * Math.cos(pt) * d, cz = tz + Math.cos(yaw) * Math.cos(pt) * d, cy = ty + Math.sin(pt) * d;
  cy = Math.max(cy, hgt(cx, cz) + 0.8);
  camera.position.lerp(new THREE.Vector3(cx, cy, cz), started ? 0.25 : 1); camera.lookAt(tx, ty, tz);
  sun.position.set(p.x + 30, p.y + 50, p.z + 20); sun.target.position.set(p.x, p.y, p.z);
  lava.material.color.setHSL(0.04 + Math.sin(now / 400) * 0.01, 1, 0.5 + Math.sin(now / 300) * 0.04); lavaLight.intensity = 1.3 + Math.sin(now / 200) * 0.3;
  barrier.material.opacity = 0.14 + Math.sin(now / 500) * 0.05;
  water.position.y = Math.sin(now / 1500) * 0.06;
  renderer.render(scene, camera);
  drawLabels();
  requestAnimationFrame(frame);
}

/* ---------------- title ---------------- */
let chosen = S.mode;
function renderModes() {
  $("#modes").innerHTML = modeButtons(chosen);
  $("#modes").querySelectorAll("[data-m]").forEach(b => b.onclick = () => { chosen = b.dataset.m; renderModes(); });
}
renderModes();
if (hasSave) { $("#startBtn").textContent = "Continue adventure"; $("#resetBtn").hidden = false; $("#saveNote").textContent = `Saved: Lv ${S.lvl}, ${S.coins} coins`; }
let resetArm = false;
$("#resetBtn").onclick = () => {
  if (!resetArm) { resetArm = true; $("#resetBtn").textContent = "Click again to erase your save"; return; }
  const m = chosen; S = fresh(); S.mode = m; try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  player.position.set(0, hgt(0, 8), 8); hasSave = false; $("#resetBtn").hidden = true; $("#saveNote").textContent = "Fresh start"; $("#startBtn").textContent = "Start adventure"; hud();
};
$("#startBtn").onclick = () => {
  S.mode = chosen; started = true; $("#title").hidden = true; $("#hud").hidden = false;
  if (touch) { $("#stick").hidden = false; $("#actBtn").hidden = false; }
  yaw = Math.PI * 0 + 0.0; pitch = 0.45; camera.position.set(player.position.x, player.position.y + 8, player.position.z + 12);
  hud(); save(); canvas.focus();
  if (S.main === 0) toast(touch ? "Walk to Elder Ada (the gold !) and tap Act" : "Walk to Elder Ada (the gold ! ahead) and press Space", 4200);
};
player.position.set(S.pos[0], hgt(S.pos[0], S.pos[1]), S.pos[1]);
player.rotation.y = Math.PI;
hud();
requestAnimationFrame(frame);
window.__cb = { S: () => S, focus: () => focus, ui: () => ui, B: () => B, startBattle, enemies, openQuest, openDragon, player, talk: id => talk(NPCS.find(n => n.id === id)) };
})();
