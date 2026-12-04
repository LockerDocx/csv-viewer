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
  remove(o) { this.children = this.children.filter(child => child !== o); }
}
class Geometry {
  constructor() { this.attributes = { position: { count: 0 } }; }
  computeVertexNormals() {}
}
class Material { constructor(options = {}) { Object.assign(this, options); this.color = { setHex() {} }; } }
class Mesh extends Object3D { constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; } }
class Light extends Object3D {
  constructor() {
    super();
    this.target = new Object3D();
    this.shadow = { mapSize: { set() {} }, camera: {} };
    this.color = { setHex() {} };
  }
}
class Color {
  constructor(hex) { this.r = this.g = this.b = 0; if (hex !== undefined) this.setHex(hex); }
  setHex() { return this; }
  copy() { return this; }
  lerp() { return this; }
}
class Points extends Object3D {
  constructor(geometry, material) { super(); this.geometry = geometry; this.material = material || {}; }
}
class BufferGeometry { setAttribute() {} }
class Float32BufferAttribute { constructor(a) { this.array = a; } }
const THREE = {
  Vector3, Vector2: class { constructor(x, y) { this.x = x; this.y = y; } length() { return Math.hypot(this.x, this.y); } },
  Group: Object3D, Mesh, Euler: class {}, Color, Points, BufferGeometry, Float32BufferAttribute, PointsMaterial: class {},
  MathUtils: { lerp: (a, b, t) => a + (b - a) * t }, DoubleSide: 2
};
for (const name of ['Box', 'Plane', 'Cylinder', 'Sphere', 'Cone', 'Circle', 'Torus', 'Dodecahedron']) THREE[name + 'Geometry'] = Geometry;
for (const name of ['Standard', 'Basic', 'Physical']) THREE['Mesh' + name + 'Material'] = Material;
for (const name of ['Point', 'Ambient', 'Directional']) THREE[name + 'Light'] = Light;
const texture = {};
const TextureGenerator = new Proxy({}, { get: (_, name) => name === 'createDynamicScreen' ? () => ({ texture, update() {} }) : () => texture });
const events = { addEventListener() {} };
const windowStub = { ...events, RetroAudio: new Proxy({}, { get: () => () => {} }), retroNotify: () => {} };
const context = vm.createContext({ THREE, TextureGenerator, window: windowStub, document: events, performance: { now: () => 0 }, console, Math });
for (const file of ['js/audio.js', 'js/world.js', 'js/companion.js', 'js/house.js', 'js/room.js', 'js/player.js']) vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
const room = new windowStub.RoomBuilder(new Object3D()).build();
const world = room.world;
const house = room.house;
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
  assert(typeof initialLabel === 'string' && initialLabel.length > 0, 'interaction label must be a non-empty string');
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
  assert.notEqual(interaction.label(), undefined, `${initialLabel} broke its label`);
  if (!interaction.multiState) {
    interaction.action();
    assert.equal(interaction.label(), initialLabel);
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

// Sofa transition returns to the same free spot and allows looking around.
const sofa = room.interactions.find(i => i.label() === 'Sentarse en el sofá');
room.house.onSofa = () => player.sitOnSofa();
player.position.set(-1.7, 1.7, 7.3);
assert(!player.checkCollision(player.position.x, player.position.z));
player.yaw = Math.PI / 2;
sofa.action();
assert.equal(player.state, 'SOFA_IN');
for (let i = 0; i < 12; i++) player.update(0.1);
assert.equal(player.state, 'SOFA');
assert.equal(player.position.y, 1.05);
player.onSofaTV = action => action === 'power' ? house.toggleTV() : house.nextTVChannel();
player.onKeyDown({ code: 'KeyT', repeat: false });
assert.equal(house.sim.tv.on, true);
const sofaChannel = house.sim.tv.channel;
player.onKeyDown({ code: 'KeyC', repeat: false });
assert.equal(house.sim.tv.channel, (sofaChannel + 1) % house.channels.length);
player.onKeyDown({ code: 'KeyT', repeat: false });
assert.equal(house.sim.tv.on, false);
player.onKeyDown({ code: 'KeyE', repeat: false });
for (let i = 0; i < 12; i++) player.update(0.1);
assert.equal(player.state, 'STANDING');
assert.equal(player.position.x, -1.7);
assert.equal(player.position.z, 7.3);
assert(!player.checkCollision(player.position.x, player.position.z));

// An ordinary interaction animates the player's hand and returns it to rest.
const coffee = room.interactions.find(i => i.label() === 'Beber café');
player.target = coffee;
player.activateTarget();
assert.equal(coffee.label(), 'Preparar otro café');
player.update(0.2);
assert(player.rightArm.rotation.x > 0);
player.update(0.5);
player.update(0.1);
assert.equal(player.rightArm.rotation.x, 0);
coffee.action();

// ------------------------------------------------------------------ world ---
// Day/night cycle advances and drives light/sky values.
const startHours = world.hours;
world.update(10, { x: 0, z: 0 });
assert(world.hours !== startHours, 'the clock must advance');
assert.equal(world.phaseName(), 'Noche', 'late evening is night');
world.hours = 12; world.update(0.016, { x: 0, z: 0 });
assert.equal(world.phaseName(), 'Día', 'noon is day');
assert(world.lights.sun && world.lights.sun.intensity > 1, 'sun brightens at noon');
assert.equal(world.clockString(), '12:00');
world.hours = 23.6;

// Street noise is much louder with the window open than closed.
const audioLevels = [];
windowStub.RetroAudio.setStreetLevel = (level) => audioLevels.push(level);
world.setOpenWindow(true);
world.update(0.016, { x: 0, z: 0 });
world.setOpenWindow(false);
world.update(0.016, { x: 0, z: 0 });
assert(audioLevels.length >= 2);
assert(audioLevels[audioLevels.length - 1] < audioLevels[0] / 3, 'closing the window must attenuate street noise');

// Traffic moves along the avenue.
const car = world.cars[0];
const carZ = car.userData.z;
world.update(0.5, { x: 0, z: 0 });
assert.notEqual(car.userData.z, carZ, 'traffic must move');
assert(car.userData.z > -34.001 && car.userData.z < 34.001, 'traffic stays on the road');

// --------------------------------------------------------- house simulation --
// Cooking flow: take raw chicken, fry it, serve it on a plate and eat it.
const takeChicken = room.interactions.find(i => i.label() === 'Coger pollo de la nevera');
takeChicken.action();
assert.equal(house.sim.carrying, null, 'food cannot be taken through a closed fridge');
const fridge = room.interactions.find(i => i.label() === 'Abrir nevera');
fridge.action();
assert.equal(house.fridgeDoor.rotation.y, 0, 'door starts moving rather than teleporting');
house.update(0.1);
assert(house.fridgeDoor.rotation.y > 0 && house.fridgeDoor.rotation.y < Math.PI / 2);
takeChicken.action();
assert.equal(house.sim.carrying.name, 'pollo');
room.interactions.find(i => i.label() === 'Coger tomate de la nevera').action();
assert.equal(house.sim.carrying.name, 'pollo', 'occupied hands do not replace food');
const fry = room.interactions.find(i => i.label() === 'Poner pollo a cocinar');
assert(fry, 'the pan must accept raw food');
fry.action();
assert.equal(house.sim.pan.content, 'pollo');
assert.equal(house.sim.carrying, null);
for (let i = 0; i < 61; i++) house.update(0.1);           // 6.1 s of frying
assert.equal(house.sim.pan.cooking, false, 'cooking finishes');
const serve = room.interactions.find(i => i.label() === 'Sacar pollo de la sartén');
serve.action();
assert.equal(house.sim.carrying.cooked, true, 'food comes out cooked');
const plateInteraction = room.interactions.find(i => i.label() === 'Servir comida en un plato y cogerlo');
plateInteraction.action();          // picks up the plate and serves the food
assert.equal(house.sim.plate.held, true);
assert.equal(house.sim.plate.content, 'pollo cocinado');
assert.equal(house.sim.carrying, null);
house.update(0.1);
assert.equal(house.plateMesh.visible, false);
assert.equal(house.plateFood.visible, false, 'carried food does not float on the counter');
const eat = room.interactions.find(i => i.label() === 'Comer pollo cocinado');
eat.action();
assert.equal(house.sim.plate.content, null, 'the food is eaten');

// Toilet: lid, use (dirty chance), clean with the brush.
const lid = room.interactions.find(i => i.label() === 'Levantar la tapa del retrete');
lid.action();
assert.equal(house.toiletLid.rotation.x, Math.PI / 2);
house.update(0.1);
assert(house.toiletLid.rotation.x < Math.PI / 2 && house.toiletLid.rotation.x > 0);
const useToilet = room.interactions.find(i => i.label() === 'Usar el retrete');
const originalRandom = Math.random;
Math.random = () => 0;               // force the "gets dirty" path (65% chance)
useToilet.action();
Math.random = originalRandom;
assert.equal(house.sim.toilet.dirty, true, 'the toilet can get dirty after use');
const clean = room.interactions.find(i => i.label() === 'Limpiar el retrete con el cepillo');
clean.action();
assert.equal(house.sim.toilet.dirty, false);
lid.action();

// Showering with the spray on toggles the simulation state.
const showerToggle = room.interactions.find(i => i.label() === 'Abrir ducha');
showerToggle.action();
const showerUse = room.interactions.find(i => i.label() === 'Ducharse');
showerUse.action();
assert.equal(house.sim.showering, true);
room.interactions.find(i => i.label() === 'Salir de la ducha').action();
assert.equal(house.sim.showering, false);
showerUse.action();
assert.equal(house.sim.showering, true);
let showerStopped = false;
windowStub.RetroAudio.setShowerSound = active => { if (!active) showerStopped = true; };
showerToggle.action();
assert.equal(house.sim.showering, false);
assert(showerStopped, 'closing the shower also stops its sound');

// The looping shower respects mute, including starting/stopping while muted.
const AudioManager = vm.runInContext('RetroAudioManager', context);
const audio = new AudioManager();
const param = () => ({ value: 0, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
const audioNode = () => ({ connect() {}, start() {}, stop() {}, frequency: param(), gain: param() });
audio.ctx = {
  currentTime: 0, sampleRate: 10, destination: {},
  createBuffer: () => ({ getChannelData: () => new Float32Array(20) }),
  createBufferSource: audioNode, createBiquadFilter: audioNode, createGain: audioNode
};
context.setTimeout = fn => fn();
audio.setShowerSound(true);
assert(audio.showerNodes);
audio.toggleMute();
assert.equal(audio.showerNodes.gain.gain.value, 0);
audio.setShowerSound(false);
assert.equal(audio.showerNodes, null);
audio.setShowerSound(true);
assert.equal(audio.showerNodes, null, 'muted shower waits until sound is enabled');
audio.toggleMute();
assert(audio.showerNodes, 'unmuting restores the active shower');
audio.setShowerSound(false);

// TV: channels cycle while it is on.
const tvPower = room.interactions.find(i => i.label() === 'Encender televisor');
tvPower.action();
assert.equal(house.sim.tv.on, true);
const channelBefore = house.sim.tv.channel;
room.interactions.find(i => i.multiState && i.label().startsWith('Cambiar canal')).action();
assert.equal(house.sim.tv.channel, (channelBefore + 1) % house.channels.length, 'channels cycle');
tvPower.action();

// ------------------------------------------------------- Luna (todo público) --
// Muñeca inflable adulta, siempre vestida: saludos, abrazos, cumplidos y un
// beso en la mejilla. No hay desnudez ni contenido sexual.
const companion = room.companion;
assert(companion, 'Luna must exist in the bedroom');
assert.equal(typeof companion.state, 'string');
const meetLuna = room.interactions.find(i => i.label() === 'Saludar a Luna' || i.label() === 'Hablar con Luna');
assert(meetLuna, 'Luna must be interactable');
meetLuna.action();
assert.equal(companion.menuOpen, true);
assert.equal(companion.greeted, true);
assert.equal(companion.choose('gesture-inexistente'), false, 'invalid gestures are rejected');

// Flujo completo del menú, como en el juego: elegir -> acercarse -> gesto -> volver.
let gestureSeen = null, returned = false;
player.onCompanionGesture = (gesture) => {
  gestureSeen = gesture;
  companion.activateGesture(gesture); // como RetroGame.handleCompanionGesture
};
player.onCompanionEnd = () => { returned = true; };
companion.onRequestGesture = (gesture) => {
  player.inputLocked = true;
  player.startCompanionGesture(companion, gesture);
};
for (const gesture of ['saludar', 'cumplido', 'beso', 'abrazo']) {
  player.position.set(-1.87, 1.7, 1.35);
  player.yaw = Math.PI / 2;
  player.state = 'STANDING';
  gestureSeen = null;
  returned = false;
  const affectionBefore = companion.affection;
  companion.choose(gesture);
  assert.equal(companion.menuOpen, false, 'choosing closes the menu');
  assert.equal(player.state, 'COMPANION_IN');
  for (let i = 0; i < 12; i++) { player.update(0.1); companion.update(0.1); }
  assert.equal(player.state, 'COMPANION');
  assert.equal(gestureSeen, gesture);
  assert.equal(companion.lastGesture, gesture);
  assert(companion.affection > affectionBefore, 'every gesture increases affection');
  assert(!player.checkCollision(player.position.x, player.position.z), 'the cinematic camera stays outside colliders');
  if (gesture === 'beso') {
    assert(companion.hearts.length > 0, 'the cheek kiss creates floating hearts');
  }
  for (let i = 0; i < 40; i++) { player.update(0.1); companion.update(0.1); }
  assert.equal(player.state, 'STANDING', 'the player returns to walking');
  assert(returned);
  assert(Math.abs(player.position.x - (-1.87)) < 0.01, 'the player returns to the starting spot');
  assert.equal(player.inputLocked, true, 'the game releases input at the end');
  player.inputLocked = false;
}
assert.equal(companion.hearts.length, 0, 'hearts fade away');
assert.equal(companion.state, 'idle', 'the gesture animation ends on its own');

// Abrir y cerrar el menú sin elegir gesto no bloquea al jugador.
meetLuna.action();
assert.equal(companion.menuOpen, true);
companion.closeMenu();
assert.equal(companion.menuOpen, false);
player.inputLocked = false;

// UI del final: ventana cerrada, cancelar y confirmar. Nunca es accidental.
class FakeElement {
  constructor(hidden = false) {
    const classes = new Set(hidden ? ['hidden'] : []);
    this.classList = { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) };
    this.handlers = {};
  }
  addEventListener(type, fn) { this.handlers[type] = fn; }
  click() { this.handlers.click({ stopPropagation() {} }); }
  focus() { this.focused = true; }
}
const nodes = {};
for (const id of ['ending-confirm', 'ending-screen']) nodes[id] = new FakeElement(true);
for (const id of ['ending-cancel', 'ending-accept', 'ending-restart', 'ending-fade']) nodes[id] = new FakeElement();
context.document.getElementById = id => nodes[id];
context.document.exitPointerLock = () => {};
const documentHandlers = {};
context.document.addEventListener = (type, fn) => { documentHandlers[type] = fn; };
let reloaded = false;
context.location = { reload: () => { reloaded = true; } };
vm.runInContext(fs.readFileSync('js/game.js', 'utf8'), context, { filename: 'js/game.js' });
const RetroGame = vm.runInContext('RetroGame', context);
const game = Object.create(RetroGame.prototype);
Object.assign(game, {
  player, room, canvas: new FakeElement(), sitPrompt: new FakeElement(), hudCrosshair: new FakeElement(),
  startBtn: new FakeElement(), startScreen: new FakeElement(), standUpBtn: new FakeElement(), muteBtn: new FakeElement(),
  pcIframe: new FakeElement(), companionPanel: null, toast: null
});
game.initUI();
player.onWindowEndingRequest = () => game.requestWindowEnding();
let ended = 0;
player.onEndingComplete = () => { ended++; nodes['ending-screen'].classList.remove('hidden'); };
const windowTarget = room.interactions.find(i => i.isWindow);
player.position.set(-2.3, 1.7, 0.1);
player.yaw = Math.PI / 2;
player.checkInteraction();
assert.equal(player.target, windowTarget, 'window must be selectable');
windowTarget.action();
assert.equal(room.isWindowOpen(), false);
player.onKeyDown({ code: 'KeyR', repeat: false });
assert(nodes['ending-confirm'].classList.contains('hidden'), 'closed window cannot start the ending');
windowTarget.action();
player.onKeyDown({ code: 'KeyR', repeat: false });
assert(!nodes['ending-confirm'].classList.contains('hidden'));
assert(player.inputLocked);
// Even if the window is closed while the dialog is open, confirmation is rejected.
windowTarget.action();
nodes['ending-accept'].click();
assert.equal(player.state, 'STANDING');
assert(!player.inputLocked);
windowTarget.action();
player.onKeyDown({ code: 'KeyR', repeat: false });
nodes['ending-cancel'].click();
assert.equal(player.state, 'STANDING');
assert(!player.inputLocked);
player.onKeyDown({ code: 'KeyR', repeat: false });
documentHandlers.keydown({ code: 'Escape', preventDefault() {}, stopPropagation() {} });
assert(nodes['ending-confirm'].classList.contains('hidden'));
assert(!player.inputLocked);
player.onKeyDown({ code: 'KeyR', repeat: false });
nodes['ending-accept'].click();
assert.equal(player.state, 'ENDING');
assert(nodes['ending-fade'].classList.contains('active'));
player.onKeyDown({ code: 'KeyW', repeat: false });
assert.equal(player.keys.forward, false);
for (let i = 0; i < 40; i++) player.update(0.1);
assert.equal(player.state, 'ENDED');
assert.equal(ended, 1);
assert(!nodes['ending-screen'].classList.contains('hidden'));
nodes['ending-restart'].click();
assert(reloaded);

console.log(`House smoke test passed: ${queue.length} reachable cells, ${room.interactions.length} interactions, bed and PC transitions.`);
console.log(`World test passed: day/night cycle, attenuated street noise, moving traffic, cooking, toilet and shower simulation.`);
console.log('Companion test passed: Luna is dressed, has friendly gestures and a cheek-kiss animation with hearts.');
