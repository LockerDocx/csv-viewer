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
  updateMatrix() {}
}
class Geometry {
  constructor() { this.attributes = { position: { count: 0 } }; }
  computeVertexNormals() {}
}
class Material { constructor(options = {}) { Object.assign(this, options); this.color = { setHex() {} }; } }
class Mesh extends Object3D { constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; } }
class Light extends Object3D { constructor() { super(); this.target = new Object3D(); this.shadow = { mapSize: { set() {} }, camera: {} }; } }
const THREE = {
  Vector3, Color: class { constructor(c) { this._c = c; } setHex(h) { this._c = h; return this; } },
  Vector2: class { constructor(x, y) { this.x = x; this.y = y; } length() { return Math.hypot(this.x, this.y); } },
  CanvasTexture: class { constructor() { this.needsUpdate = false; } },
  Group: Object3D, Mesh, Euler: class {},
  MathUtils: { lerp: (a, b, t) => a + (b - a) * t }, DoubleSide: 2
};
for (const name of ['Box', 'Plane', 'Cylinder', 'Sphere', 'Cone', 'Circle', 'Torus', 'Dodecahedron']) THREE[name + 'Geometry'] = Geometry;
for (const name of ['Standard', 'Basic', 'Physical']) THREE['Mesh' + name + 'Material'] = Material;
for (const name of ['Point', 'Ambient', 'Directional']) THREE[name + 'Light'] = Light;
THREE.CanvasTexture = THREE.CanvasTexture;
const texture = {};
const TextureGenerator = new Proxy({}, { get: (_, name) => name === 'createDynamicScreen' ? () => ({ texture, update() {} }) : () => texture });
const canvasStub = { width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {} }) };
const events = { addEventListener() {}, createElement: () => canvasStub };
const windowStub = { ...events, RetroAudio: new Proxy({}, { get: () => () => {} }) };
const context = vm.createContext({ THREE, TextureGenerator, window: windowStub, document: events, performance: { now: () => 0 }, console, Math });
for (const file of ['js/world.js', 'js/life.js', 'js/house.js', 'js/room.js', 'js/player.js']) vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
const world = new windowStub.WorldEnvironment(new Object3D());
world.update(0.016, 1);
const room = new windowStub.RoomBuilder(new Object3D()).build();
assert(world.cars.length >= 8, 'the city should have moving traffic');
world.setWindowOpen(false);
assert.equal(world.windowOpen, false);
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
  if (String(interaction.label()) === String(initialLabel)) {
    // Conditional no-op: the action only gives feedback (a toast) without changing state.
    assert(room.life.toast, `${initialLabel} did nothing silently`);
    room.life.toast = null;
    continue;
  }
  interaction.action();
  if (interaction.label() !== initialLabel) {
    // Stateful interactions (cooking, TV channels, carrying items) advance instead of toggling.
    assert.equal(typeof interaction.label(), 'string', `${initialLabel} broke its label`);
  }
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
// --- Life simulation: cook, plate up, eat, use the toilet, flush, clean ---
const life = room.life;
assert(life, 'room exposes the life simulation');
const byLabel = (needle) => room.interactions.filter(i => String(i.label()).includes(needle));

// Reset the kitchen to a known state.
life.carrying = null;
life.fireOn = false;
life.setFire(false);
life.panContent = null;
life.rawEgg.visible = false;
life.tortilla.visible = false;
for (const p of life.plateMeshes) p.visible = true;
life.tablePlate.visible = false;
life.tableFood.visible = false;
life.plateFood = null;

const fridge = byLabel('Coger un huevo')[0];
const fire = byLabel('Encender el fuego')[0];
const plates = byLabel('Coger un plato')[0];
const table = room.interactions.find(i => i.position.x === 1.9 && i.position.z === 10.7);
assert(fridge && fire && plates && table, 'all kitchen stations must exist');

fridge.action();
assert.equal(life.carrying, 'huevo', 'should take an egg from the fridge');
const panSpot = byLabel('Romper el huevo')[0];
assert(panSpot, 'the pan prompt should offer to crack the egg');
panSpot.action();
assert.equal(life.panContent, 'huevo crudo');
fire.action();
assert.equal(life.fireOn, true);
for (let i = 0; i < 60; i++) life.update(0.2, i);
assert.equal(life.panContent, 'huevo cocido', 'the egg should cook over time');

// Take a plate and plate up the tortilla.
plates.action();
assert.equal(life.carrying, 'plato');
byLabel('Sacar la tortilla')[0].action();
assert.equal(life.carrying, 'plato con tortilla', 'cooked food goes onto the plate');
table.action();
assert.equal(life.carrying, null);
assert.equal(life.tablePlate.visible, true);
assert.equal(life.tableFood.visible, true);

// Eat at the table: hunger restored, dirty plate in hand.
life.hunger = 20;
table.action(); // same station: label is now 'Sentarse a comer la tortilla' and it feeds the player
assert(life.hunger > 70, 'eating must satisfy hunger');
assert.equal(life.carrying, 'plato sucio');
byLabel('Fregar el plato')[0].action();
assert.equal(life.carrying, 'plato', 'washing cleans the plate');
byLabel('Llevas')[0].action(); // store the clean plate back
assert.equal(life.carrying, null);

// Toilet cycle
life.toiletLidUp = false;
life.bladder = 10;
const lid = byLabel('Levantar la tapa')[0];
const flush = byLabel('Tirar de la cadena')[0];
lid.action();
assert.equal(life.toiletLidUp, true);
const use = byLabel('Usar el inodoro')[0];
assert(use, 'using the toilet must be offered once the lid is up');
use.action();
assert.equal(life.bladder, 100, 'bladder should be relieved');
assert.equal(life.toiletDirty, true, 'there is a big chance it stays dirty');
flush.action();
assert.equal(life.toiletDirty, false, 'flushing cleans the bowl');
life.setDirty(true);
const brush = byLabel('Limpiar el retrete')[0];
brush.action();
assert.equal(life.toiletDirty, false, 'the brush must clean the bowl');

// Shower restores hygiene
life.hygiene = 20;
byLabel('Ducharse')[0].action();
assert.equal(life.hygiene, 100);
byLabel('Salir de la ducha')[0].action();

// Needs must drift over time
const hungerBefore = life.hunger;
life.update(10, 1);
assert(life.hunger < hungerBefore, 'hunger should grow while time passes');

// TV channel cycling
const tv = room.interactions.find(i => i.position.x === 2.8 && i.position.z === 6.2);
assert(tv, 'TV must be present');
if (!String(tv.label()).includes('televisor') || String(tv.label()).startsWith('Apagar')) tv.action();
if (!String(tv.label()).includes('Cambiar')) tv.action();
const channelLabel = String(tv.label());
assert(channelLabel.includes('Cambiar de canal'), `TV should offer channels, got: ${channelLabel}`);
tv.action();
assert.notEqual(String(tv.label()), channelLabel, 'channel should advance');
// Four channels: after 4 more presses the label must come full circle.
const afterOne = String(tv.label());
for (let i = 0; i < 4; i++) tv.action();
assert.equal(String(tv.label()), afterOne, 'channels should cycle back around');

console.log(`House smoke test passed: ${queue.length} reachable cells, ${room.interactions.length} toggles, bed and PC transitions.`);
