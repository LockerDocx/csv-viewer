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
  house.update(5); // finish any timed household action before testing the next object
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
// The reachability sweep above exercises actions; start this scenario with an empty counter.
house.sim.plate.held = false;
house.sim.plate.content = null;
house.sim.plate.dirty = false;
const takeChicken = room.interactions.find(i => i.label() === 'Coger pollo de la nevera');
takeChicken.action();
assert.equal(house.sim.carrying, null, 'closed fridge does not allow taking food');
room.interactions.find(i => i.label() === 'Abrir nevera').action();
house.update(1);
takeChicken.action();
assert.equal(house.sim.carrying.name, 'pollo');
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
const eat = room.interactions.find(i => i.label() === 'Comer pollo cocinado');
eat.action();
assert.equal(house.sim.plate.content, 'pollo cocinado', 'food is not consumed until the animation ends');
for (let i = 0; i < 35; i++) house.update(0.1);
assert.equal(house.sim.plate.content, null, 'the food is eaten');
assert.equal(house.sim.plate.dirty, true, 'eating leaves a dirty plate');

// Toilet: lid, use (dirty chance), clean with the brush.
const lid = room.interactions.find(i => i.label() === 'Levantar la tapa del retrete');
lid.action();
const useToilet = room.interactions.find(i => i.label() === 'Usar el retrete');
const originalRandom = Math.random;
Math.random = () => 0;               // force the "gets dirty" path (65% chance)
useToilet.action();
Math.random = originalRandom;
assert.equal(house.sim.toilet.dirty, true, 'the toilet can get dirty after use');
const clean = room.interactions.find(i => i.label() === 'Limpiar el retrete con el cepillo');
clean.action();
assert.equal(house.sim.toilet.dirty, true, 'cleaning is not instantaneous');
for (let i = 0; i < 31; i++) house.update(0.1);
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
showerToggle.action();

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

// --------------------------------------------------- timed chores and hinges --
const actionNamed = label => {
  const action = room.interactions.find(i => i.label() === label);
  assert(action, `missing interaction: ${label}`);
  return action;
};
const washPlate = actionNamed('Lavar el plato usado');
washPlate.action();
assert.equal(house.activity, null, 'washing requires running water');
actionNamed('Abrir grifo').action();
washPlate.action();
assert(house.activity);
house.update(1);
assert.equal(house.sim.plate.dirty, true, 'washing takes time');
assert.equal(house.runActivity('overlap', 1, 'wash', () => assert.fail('overlapped')), false);
house.update(3);
assert.equal(house.sim.plate.dirty, false);
assert.equal(house.activity, null);
actionNamed('Dejar el plato').action();
actionNamed('Lavarse las manos').action();
house.update(3.1);
assert.equal(house.sim.handsClean, true);
actionNamed('Beber un vaso de agua').action();
assert.equal(house.activity.pose, 'drink');
house.update(3);

house.sim.plantWatered = false;
actionNamed('Regar la planta con la regadera').action();
house.update(1.5);
assert.equal(house.sim.plantWatered, false);
house.update(1.5);
assert.equal(house.sim.plantWatered, true);
actionNamed('La tierra sigue húmeda').action();
assert.equal(house.activity, null, 'cannot overwater the plant');

house.update(2); // finish any previous hinge tween
const fridgeClose = actionNamed('Cerrar nevera');
fridgeClose.action();
assert.equal(house.fridgeDoor.rotation.y, Math.PI / 2, 'hinge does not snap');
house.update(0.375);
assert(Math.abs(house.fridgeDoor.rotation.y - Math.PI / 4) < 1e-6, 'smooth midpoint');
const halfway = house.fridgeDoor.rotation.y;
actionNamed('Abrir nevera').action();
assert.equal(house.fridgeDoor.rotation.y, halfway, 'reversal starts at current pose');
house.update(1);
assert.equal(house.fridgeDoor.rotation.y, Math.PI / 2);

// Household animations own movement until completion, without moving the camera into furniture.
house.onActivityStart = (duration, pose) => player.startActivity(duration, pose);
player.position.set(0, 1.7, 10);
player.keys.forward = true;
actionNamed('Lavarse las manos').action();
assert.equal(player.state, 'ACTIVITY');
assert.equal(player.keys.forward, false);
player.onKeyDown({ code: 'KeyW' });
player.onKeyDown({ code: 'KeyE', repeat: true });
for (let i = 0; i < 12; i++) { player.update(0.1); house.update(0.1); }
assert.equal(player.position.z, 10);
assert(Math.abs(player.rightArm.rotation.z) > 0.1, 'hands scrub during washing');
for (let i = 0; i < 19; i++) { player.update(0.1); house.update(0.1); }
assert.equal(player.state, 'STANDING');
assert.equal(player.rightArm.rotation.z, 0);
assert.equal(house.activity, null);
player.inputLocked = true;
assert.equal(player.startActivity(1, 'drink'), false);
player.inputLocked = false;

// ------------------------------------------------------------- optional ending --
const windowAction = actionNamed('Cerrar ventana');
windowAction.action();
house.update(1.1);
assert.equal(room.window.canExit(), false);
assert.equal(windowAction.secondaryLabel(), '');
player.position.set(-2.5, 1.7, 0.2);
assert.equal(player.startWindowEnding(room.window), false, 'closed glass cannot be crossed');
windowAction.action();
assert.equal(room.window.canExit(), false, 'must wait until the window is fully open');
house.update(1.1);
assert.equal(room.window.canExit(), true);
player.position.set(0, 1.7, 0.2);
assert.equal(player.startWindowEnding(room.window), false, 'cannot activate ending remotely');
player.position.set(-2.5, 1.7, 0.2);
player.yaw = Math.PI / 2;
player.keys.forward = true;
for (let i = 0; i < 30; i++) player.update(0.1);
assert.equal(player.state, 'STANDING', 'walking into an open window never triggers the ending');
assert(player.position.x > -3, 'normal wall collision remains active');
player.clearMovement();

let gameOvers = 0, fade = 0;
player.onGameOver = () => gameOvers++;
player.onEndingFrame = opacity => { fade = opacity; };
assert.equal(player.startWindowEnding(room.window), true);
assert.equal(player.startWindowEnding(room.window), false, 'no double activation');
assert.equal(player.state, 'WINDOW_ENDING');
player.onKeyDown({ code: 'KeyW' });
assert.equal(player.keys.forward, false);
for (let i = 0; i < 27; i++) {
  player.update(0.1);
  if (fade < 1) assert(player.position.y > -2, 'fade finishes well before any impact');
}
assert.equal(player.state, 'GAME_OVER');
assert.equal(gameOvers, 1);
assert.equal(fade, 1);
assert.equal(player.enabled, false);
const finalPosition = player.position.clone();
player.finishWindowEnding();
player.onKeyDown({ code: 'KeyE' });
player.update(10);
assert.equal(gameOvers, 1, 'terminal callback runs only once');
assert.deepEqual(player.position, finalPosition);

// Reduced-motion and skip use the same terminal state, never a second death path.
const reducedPlayer = new windowStub.FPSPlayer(new Object3D(), events, room.colliders, room.chair, room.bed, room.interactions);
reducedPlayer.enabled = true;
reducedPlayer.position.set(-2.5, 1.7, 0.2);
const stillPosition = reducedPlayer.position.clone();
assert(reducedPlayer.startWindowEnding(room.window, true));
reducedPlayer.update(1);
assert.deepEqual(reducedPlayer.position, stillPosition, 'reduced-motion mode keeps camera still');
reducedPlayer.finishWindowEnding();
assert.equal(reducedPlayer.state, 'GAME_OVER');

// Test actual UI handlers without WebGL. Native dialog focus trapping still needs a browser.
const nodes = new Map();
const node = id => {
  if (!nodes.has(id)) nodes.set(id, {
    open: false, checked: false, style: {}, handlers: {},
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(type, handler) { this.handlers[type] = handler; },
    showModal() { this.open = true; }, close() { this.open = false; }, focus() {},
    requestPointerLock() {},
    fire(type, event = {}) { this.handlers[type](event); }
  });
  return nodes.get(id);
};
events.getElementById = node;
events.exitPointerLock = () => {};
let reloads = 0;
windowStub.location = { reload: () => reloads++ };
vm.runInContext(fs.readFileSync('js/game.js', 'utf8'), context, { filename: 'js/game.js' });
const game = Object.create(vm.runInContext('RetroGame.prototype', context));
for (const [property, id] of Object.entries({
  windowConfirm: 'window-confirm', gameOver: 'game-over', skipEnding: 'skip-ending',
  endingFade: 'ending-fade', canvas: 'game-canvas', startBtn: 'start-btn', startScreen: 'start-screen',
  standUpBtn: 'stand-up-btn', muteBtn: 'mute-btn', pcIframe: 'pc-iframe',
  hudCrosshair: 'hud-crosshair', sitPrompt: 'sit-prompt'
})) game[property] = node(id);
game.player = new windowStub.FPSPlayer(new Object3D(), events, room.colliders, room.chair, room.bed, room.interactions);
game.player.enabled = true;
game.player.position.set(-2.5, 1.7, 0.2);
game.room = room;
game.isStarted = true;
game.showToast = () => {};
game.player.onGameOver = () => game.showGameOver();
game.initUI();
game.requestWindowEnding();
assert.equal(game.windowConfirm.open, true);
assert.equal(game.player.inputLocked, true);
let prevented = false;
game.windowConfirm.fire('cancel', { preventDefault() { prevented = true; } });
assert(prevented);
assert.equal(game.windowConfirm.open, false);
assert.equal(game.player.inputLocked, false, 'Escape cancels without ending the game');
assert.equal(game.player.state, 'STANDING');
game.requestWindowEnding();
node('window-cancel').fire('click');
assert.equal(game.player.inputLocked, false, 'cancel button restores control');
game.requestWindowEnding();
node('ending-reduced-motion').checked = true;
node('window-confirm-btn').fire('click');
assert.equal(game.windowConfirm.open, false);
assert.equal(game.player.state, 'WINDOW_ENDING');
assert.equal(game.player.ending.reducedMotion, true);
game.skipEnding.fire('click');
assert.equal(game.gameOver.open, true);
assert.equal(game.endingFade.style.opacity, 1);
assert.equal(game.player.state, 'GAME_OVER');
prevented = false;
game.gameOver.fire('cancel', { preventDefault() { prevented = true; } });
assert(prevented, 'Escape must not dismiss a terminal screen');
node('restart-btn').fire('click');
assert.equal(reloads, 1, 'restart reloads all world and player state');
context.requestAnimationFrame = () => {};
game.clock = { getDelta: () => 0.1, getElapsedTime: () => 0 };
game.renderer = { render: () => assert.fail('rendering after game over') };
game.animate();

// Muting must silence an already running shower, and closing it while muted still stops it.
const audio = windowStub.RetroAudio;
let showerLevel = 0.055, showerStopped = false;
context.setTimeout = callback => callback();
audio.ctx = { currentTime: 1, state: 'running' };
audio.enabled = true;
audio.showerNodes = {
  gain: { gain: { cancelScheduledValues() {}, setValueAtTime(value) { showerLevel = value; }, linearRampToValueAtTime(value) { showerLevel = value; } } },
  source: { stop() { showerStopped = true; } }
};
audio.toggleMute();
assert.equal(showerLevel, 0);
audio.setShowerSound(false);
assert(showerStopped);
assert.equal(audio.showerNodes, null);
audio.ctx = null;
audio.enabled = true;

console.log('Ending UI tests passed: confirm/cancel/Escape/skip/restart and frozen end state.');
console.log('Interaction animation tests passed: timed chores, dirty plates, water prerequisites, smooth hinges, movement lock.');
console.log('Ending tests passed: closed/distant guards, normal collisions, fall, pre-impact fade, reduced motion and terminal state.');
console.log(`House smoke test passed: ${queue.length} reachable cells, ${room.interactions.length} interactions, bed and PC transitions.`);
console.log(`World test passed: day/night cycle, attenuated street noise, moving traffic, cooking, toilet and shower simulation.`);
console.log('Companion test passed: Luna is dressed, has friendly gestures and a cheek-kiss animation with hearts.');
