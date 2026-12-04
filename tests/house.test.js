// Dependency-free smoke tests for the world layout and player state machine.
// Run with: node tests/house.test.js
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { return this.set(v.x, v.y, v.z); }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  multiplyScalar(n) { this.x *= n; this.y *= n; this.z *= n; return this; }
  lengthSq() { return this.x ** 2 + this.y ** 2 + this.z ** 2; }
  normalize() { return this.multiplyScalar(1 / (Math.sqrt(this.lengthSq()) || 1)); }
  lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
  lerpVectors(a, b, t) { return this.copy(a).lerp(b, t); }
}
class Object3D {
  constructor() {
    this.position = new Vector3(); this.rotation = new Vector3(); this.scale = new Vector3(1, 1, 1);
    this.quaternion = { setFromEuler() {} }; this.children = []; this.visible = true;
  }
  add(o) { this.children.push(o); }
}
class Geometry {
  constructor() { this.attributes = { position: { count: 0 } }; }
  computeVertexNormals() {}
}
class Material { constructor(options = {}) { Object.assign(this, options); this.color = { setHex() {} }; } }
class Mesh extends Object3D { constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; } }
class Light extends Object3D { constructor() { super(); this.target = new Object3D(); this.shadow = { mapSize: { set() {} }, camera: {} }; } }
const THREE = {
  Vector3, Vector2: class { constructor(x, y) { this.x = x; this.y = y; } length() { return Math.hypot(this.x, this.y); } },
  Group: Object3D, Mesh, Euler: class {},
  MathUtils: { lerp: (a, b, t) => a + (b - a) * t }, DoubleSide: 2
};
for (const name of ['Box', 'Plane', 'Cylinder', 'Sphere', 'Cone', 'Circle', 'Torus', 'Dodecahedron']) THREE[name + 'Geometry'] = Geometry;
for (const name of ['Standard', 'Basic', 'Physical']) THREE['Mesh' + name + 'Material'] = Material;
for (const name of ['Point', 'Ambient', 'Directional']) THREE[name + 'Light'] = Light;
const texture = {};
const TextureGenerator = new Proxy({}, { get: (_, name) => name === 'createDynamicScreen' ? () => ({ texture, update() {} }) : () => texture });
const events = { addEventListener() {} };
const windowStub = { ...events, RetroAudio: new Proxy({}, { get: () => () => {} }) };
const context = vm.createContext({ THREE, TextureGenerator, window: windowStub, document: events, performance: { now: () => 0 }, console, Math });
for (const file of ['js/house.js', 'js/room.js', 'js/player.js']) vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
const room = new windowStub.RoomBuilder(new Object3D()).build();
const player = new windowStub.FPSPlayer(new Object3D(), events, room.colliders, room.chair, room.bed, room.interactions);
player.enabled = true;

// Flood fill with the real collision method verifies all thresholds are walkable.
const step = 0.1, key = (x, z) => `${x},${z}`;
const queue = [[0, 8]], seen = new Set([key(0, 8)]);
for (let i = 0; i < queue.length; i++) {
  const [x, z] = queue[i];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, nz = z + dz, id = key(nx, nz);
    if (nx < -40 || nx > 75 || nz < -35 || nz > 135 || seen.has(id) || player.checkCollision(nx * step, nz * step)) continue;
    seen.add(id); queue.push([nx, nz]);
  }
}
for (const [name, x, z] of [['bedroom', 0, 0.8], ['hall', 0, 3.5], ['living room', 0.7, 6], ['kitchen', 0, 10], ['bathroom', 5, 10]]) {
  assert(seen.has(key(Math.round(x / step), Math.round(z / step))), `${name} is unreachable`);
}

// Interactions cannot be activated through the bathroom wall.
player.position.set(2.8, 1.7, 12.3);
const shower = room.interactions.find(item => item.label() === 'Abrir ducha');
assert(!player.hasLineOfSight(shower.position));
player.position.set(4.2, 1.7, 11.3);
assert(player.hasLineOfSight(shower.position));

// Each object must be reachable and selectable by looking at it from a reachable cell.
for (const interaction of room.interactions) {
  const initialLabel = interaction.label();
  let found = false;
  for (const [x, z] of queue) {
    const dx = interaction.position.x - x * step, dz = interaction.position.z - z * step;
    if (Math.hypot(dx, dz) > interaction.range || Math.hypot(dx, dz) < 0.1) continue;
    player.position.set(x * step, 1.7, z * step);
    player.yaw = Math.atan2(-dx, -dz);
    player.checkInteraction();
    if (player.target === interaction) { found = true; break; }
  }
  assert(found, `${initialLabel} cannot be selected from a reachable position`);
  interaction.action();
  assert.notEqual(interaction.label(), initialLabel, `${initialLabel} did not change state`);
  interaction.action();
  assert.equal(interaction.label(), initialLabel);
}

player.position.set(0.5, 1.7, 1.2);
player.yaw = -Math.PI / 2;
player.checkInteraction();
assert.equal(player.target.label(), 'Tumbarse en la cama');
player.keys.forward = true;
player.target.action();
assert.equal(player.state, 'LYING_DOWN');
assert.equal(player.keys.forward, false);
for (let i = 0; i < 20; i++) player.update(0.1);
assert.equal(player.state, 'LYING');
assert.equal(player.position.y, room.bed.lieCameraPos.y);
player.onKeyDown({ code: 'KeyE', repeat: false });
for (let i = 0; i < 20; i++) player.update(0.1);
assert.equal(player.state, 'STANDING');
assert.equal(player.position.x, 0.5);
assert(!player.checkCollision(player.position.x, player.position.z));

player.position.set(0, 1.7, -0.3);
player.yaw = 0;
player.checkInteraction();
assert.equal(player.target.label(), 'Sentarse en el PC');
let opened = false, closed = false;
player.onSitDown = () => { opened = true; };
player.onStandUp = () => { closed = true; };
player.target.action();
for (let i = 0; i < 20; i++) player.update(0.1);
assert.equal(player.state, 'SEATED');
assert(opened);
assert(Math.abs(player.yaw) < 0.01, 'sitting should face the monitor');
player.startStanding();
for (let i = 0; i < 20; i++) player.update(0.1);
assert.equal(player.state, 'STANDING');
assert(closed);
assert(!player.checkCollision(player.position.x, player.position.z));
console.log(`House smoke test passed: ${queue.length} reachable cells, ${room.interactions.length} toggles, bed and PC transitions.`);
