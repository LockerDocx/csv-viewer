(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const viewport = $('viewport');
  const world = $('world');
  const bodyRoot = $('bodyRoot');
  const hud = $('hud');
  const crosshair = $('crosshair');
  const prompt = $('interactPrompt');
  const promptText = $('promptText');
  const startScreen = $('startScreen');
  const startButton = $('startButton');
  const resumePanel = $('resumePanel');
  const resumeText = $('resumeText');
  const resumeButton = $('resumeButton');
  const pcOverlay = $('pcOverlay');
  const pcFrame = $('pcFrame');
  const standButton = $('standButton');
  const transitionFade = $('transitionFade');
  const mapPlayer = $('mapPlayer');

  const PROGRAM_URL = './nostalgiaxml_os_analizador_de_incidencias(1).html?pc=1';
  const EXIT_MESSAGE = 'nostalgiaxml-os:stand-up';

  // 220 px equivalen a un metro. Es una escala cómoda para CSS 3D.
  const M = 220;
  const ROOM = { w: 10, d: 9, h: 3.2 };
  const PLAYER_RADIUS = 0.24;
  const CHAIR = { x: 0, z: -2.62 };
  const PC = { x: 0, z: -3.47 };
  const BOUNDS = { x: ROOM.w / 2 - PLAYER_RADIUS, z: ROOM.d / 2 - PLAYER_RADIUS };

  const obstacles = [
    // Escritorio y silla: lo único que limita el movimiento dentro del mapa.
    { x1: -1.12, x2: 1.12, z1: -4.01, z2: -3.08 },
    { x1: -0.34, x2: 0.34, z1: -2.91, z2: -2.31 },
    // Estantería decorativa junto a la pared derecha.
    { x1: 4.25, x2: 4.98, z1: 1.25, z2: 3.05 }
  ];

  const state = {
    mode: 'menu', // menu | playing | sitting | pc
    camX: 2.35,
    camZ: 2.65,
    eye: 1.65,
    yaw: -0.32,
    pitch: -0.035,
    moving: false,
    walkPhase: 0,
    bob: 0,
    canSit: false,
    savedPose: null,
    autoCamera: null
  };

  let perspective = 700;
  let screenEl = null;
  let chairGroup = null;
  let playerShadow = null;
  let dragging = false;
  let lastDragX = 0;
  let lastDragY = 0;
  let audioCtx = null;
  const keys = new Set();
  const arms = [];

  const movementKeys = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'
  ]);

  const rad = (angle) => angle * 180 / Math.PI;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  function shortestAngle(from, to) {
    let delta = (to - from + Math.PI) % (Math.PI * 2);
    if (delta < 0) delta += Math.PI * 2;
    return from + delta - Math.PI;
  }

  function planeTransform(spec) {
    const x = (spec.x || 0) * M;
    const y = -(spec.y || 0) * M;
    const z = (spec.z || 0) * M;
    const rx = rad(spec.rx || 0);
    const ry = rad(spec.ry || 0);
    const rz = rad(spec.rz || 0);
    return `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
  }

  function makePlane(parent, spec) {
    const el = document.createElement('div');
    const width = spec.w * M;
    const height = spec.h * M;
    el.className = `plane ${spec.className || ''}`;
    el.style.width = `${width}px`;
    el.style.height = `${height}px`;
    el.style.marginLeft = `${-width / 2}px`;
    el.style.marginTop = `${-height / 2}px`;
    el.style.transform = planeTransform(spec);
    if (spec.html) el.innerHTML = spec.html;
    parent.appendChild(el);
    return el;
  }

  function makeGroup(parent, className = '', spec = {}) {
    const group = document.createElement('div');
    group.className = `cuboid ${className}`;
    group.style.transform = planeTransform(spec);
    parent.appendChild(group);
    return group;
  }

  function makeBox(parent, spec) {
    const group = makeGroup(parent, spec.className || '', {
      x: spec.x, y: spec.y, z: spec.z,
      rx: spec.rx || 0, ry: spec.ry || 0, rz: spec.rz || 0
    });

    const w = spec.w * M;
    const h = spec.h * M;
    const d = spec.d * M;
    const faceClasses = spec.faceClasses || {};
    const html = spec.html || {};
    const hiddenFaces = new Set(spec.hiddenFaces || []);

    const faces = [
      { name: 'front', fw: w, fh: h, transform: `translateZ(${d / 2}px)` },
      { name: 'back', fw: w, fh: h, transform: `rotateY(180deg) translateZ(${d / 2}px)` },
      { name: 'right', fw: d, fh: h, transform: `rotateY(90deg) translateZ(${w / 2}px)` },
      { name: 'left', fw: d, fh: h, transform: `rotateY(-90deg) translateZ(${w / 2}px)` },
      { name: 'top', fw: w, fh: d, transform: `rotateX(90deg) translateZ(${h / 2}px)` },
      { name: 'bottom', fw: w, fh: d, transform: `rotateX(-90deg) translateZ(${h / 2}px)` }
    ];

    const result = { group, faces: {} };
    for (const faceSpec of faces) {
      if (hiddenFaces.has(faceSpec.name)) continue;
      const face = document.createElement('div');
      face.className = `face face-${faceSpec.name} ${faceClasses[faceSpec.name] || spec.material || ''}`;
      face.style.width = `${faceSpec.fw}px`;
      face.style.height = `${faceSpec.fh}px`;
      face.style.marginLeft = `${-faceSpec.fw / 2}px`;
      face.style.marginTop = `${-faceSpec.fh / 2}px`;
      face.style.transform = faceSpec.transform;
      if (html[faceSpec.name]) face.innerHTML = html[faceSpec.name];
      group.appendChild(face);
      result.faces[faceSpec.name] = face;
    }
    return result;
  }

  function buildRoom() {
    // Caja que constituye el mapa entero: seis superficies y ninguna salida.
    makePlane(world, {
      w: ROOM.w, h: ROOM.h, x: 0, y: ROOM.h / 2, z: -ROOM.d / 2,
      className: 'wall-back'
    });
    makePlane(world, {
      w: ROOM.w, h: ROOM.h, x: 0, y: ROOM.h / 2, z: ROOM.d / 2,
      ry: Math.PI, className: 'wall-front'
    });
    makePlane(world, {
      w: ROOM.d, h: ROOM.h, x: -ROOM.w / 2, y: ROOM.h / 2, z: 0,
      ry: Math.PI / 2, className: 'wall-left'
    });
    makePlane(world, {
      w: ROOM.d, h: ROOM.h, x: ROOM.w / 2, y: ROOM.h / 2, z: 0,
      ry: -Math.PI / 2, className: 'wall-right'
    });
    makePlane(world, {
      w: ROOM.w, h: ROOM.d, x: 0, y: 0, z: 0,
      rx: Math.PI / 2, className: 'floor-plane'
    });
    makePlane(world, {
      w: ROOM.w, h: ROOM.d, x: 0, y: ROOM.h, z: 0,
      rx: -Math.PI / 2, className: 'ceiling-plane'
    });

    // Luz de persiana, alfombra y lámpara: ambiente, nunca objetos interactivos.
    makePlane(world, {
      w: 5.4, h: 5.4, x: 1.1, y: 0.012, z: -0.2,
      rx: Math.PI / 2, className: 'blind-light'
    });
    makePlane(world, {
      w: 3.5, h: 2.35, x: 0.45, y: 0.018, z: 1.15,
      rx: Math.PI / 2, className: 'rug'
    });
    makePlane(world, {
      w: 1.15, h: 1.15, x: 0, y: ROOM.h - 0.012, z: 0,
      rx: -Math.PI / 2, className: 'ceiling-lamp'
    });

    const windowPlane = makePlane(world, {
      w: 2.15, h: 1.25, x: -ROOM.w / 2 + 0.025, y: 1.72, z: -0.65,
      ry: Math.PI / 2, className: 'window',
      html: '<span class="window-cross-v"></span><span class="window-cross-h"></span>'
    });
    windowPlane.style.overflow = 'visible';

    makePlane(world, {
      w: 1.75, h: 0.72, x: 3.05, y: 2.02, z: -ROOM.d / 2 + 0.025,
      className: 'wall-sign',
      html: 'ESTA ES<br>TODA LA HABITACIÓN<small>NO HAY SALIDAS · NO HAY OTRAS ACCIONES</small>'
    });

    // Zócalos.
    const baseboardMaterial = { material: 'baseboard' };
    makeBox(world, { x: 0, y: 0.07, z: -ROOM.d / 2 + 0.035, w: ROOM.w, h: 0.14, d: 0.07, ...baseboardMaterial });
    makeBox(world, { x: 0, y: 0.07, z: ROOM.d / 2 - 0.035, w: ROOM.w, h: 0.14, d: 0.07, ...baseboardMaterial });
    makeBox(world, { x: -ROOM.w / 2 + 0.035, y: 0.07, z: 0, w: 0.07, h: 0.14, d: ROOM.d, ...baseboardMaterial });
    makeBox(world, { x: ROOM.w / 2 - 0.035, y: 0.07, z: 0, w: 0.07, h: 0.14, d: ROOM.d, ...baseboardMaterial });

    // Escritorio.
    makeBox(world, {
      x: 0, y: 0.76, z: -3.55, w: 2.2, h: 0.09, d: 0.86,
      material: 'wood-side',
      faceClasses: { top: 'wood-top', front: 'desk-front' }
    });
    for (const x of [-1.0, 1.0]) {
      for (const z of [-3.88, -3.22]) {
        makeBox(world, { x, y: 0.36, z, w: 0.09, h: 0.7, d: 0.09, material: 'wood-side' });
      }
    }
    const drawers = makeBox(world, {
      x: 0.73, y: 0.41, z: -3.56, w: 0.56, h: 0.62, d: 0.68,
      material: 'wood-side',
      faceClasses: { front: 'drawer-front', top: 'wood-top' }
    });
    for (let i = 0; i < 3; i++) {
      const handle = document.createElement('span');
      handle.className = 'drawer-handle';
      handle.style.top = `${18 + i * 28}%`;
      drawers.faces.front.appendChild(handle);
    }

    // Monitor CRT con una pantalla de espera antes de sentarse.
    const monitor = makeBox(world, {
      x: 0, y: 1.43, z: -3.72, w: 0.72, h: 0.58, d: 0.48,
      className: 'crt-monitor',
      material: 'crt-case',
      faceClasses: { front: 'crt-case-front', top: 'crt-case' },
      html: {
        front: `
          <div class="crt-screen">
            <div class="mini-os">
              <b>NOSTALGIAXML OS</b>
              <div>STANDBY · 640K OK</div>
              <div class="mini-line"></div>
              <div class="mini-line" style="width:72%"></div>
              <div class="mini-line" style="width:88%"></div>
              <div class="mini-line" style="width:54%"></div>
            </div>
          </div>
          <span class="crt-led"></span>`
      }
    });
    screenEl = monitor.faces.front.querySelector('.crt-screen');
    makeBox(world, { x: 0, y: 1.08, z: -3.72, w: 0.27, h: 0.16, d: 0.26, material: 'crt-case' });
    makeBox(world, { x: 0, y: 0.84, z: -3.72, w: 0.55, h: 0.055, d: 0.42, material: 'crt-case' });

    // Teclado, ratón y torre.
    makeBox(world, {
      x: 0, y: 0.825, z: -3.19, w: 0.82, h: 0.035, d: 0.23,
      material: 'keyboard-side',
      faceClasses: { top: 'keyboard-top' }
    });
    makeBox(world, {
      x: 0.58, y: 0.825, z: -3.18, w: 0.095, h: 0.035, d: 0.13,
      material: 'mouse-side',
      faceClasses: { top: 'mouse-top' }
    });
    makeBox(world, {
      x: -0.92, y: 0.36, z: -3.63, w: 0.31, h: 0.68, d: 0.54,
      material: 'tower-side',
      faceClasses: { front: 'tower-front' },
      html: { front: '<span class="tower-slot"></span><span class="tower-light"></span>' }
    });

    // Silla.
    chairGroup = makeGroup(world, 'chair-group');
    makeBox(chairGroup, {
      x: 0, y: 0.48, z: CHAIR.z, w: 0.54, h: 0.09, d: 0.54,
      material: 'chair-edge',
      faceClasses: { top: 'chair-highlight', front: 'chair-material' }
    });
    makeBox(chairGroup, {
      x: 0, y: 0.90, z: -2.29, w: 0.54, h: 0.68, d: 0.09,
      material: 'chair-edge',
      faceClasses: { front: 'chair-highlight', back: 'chair-material' }
    });
    makeBox(chairGroup, { x: 0, y: 0.23, z: CHAIR.z, w: 0.11, h: 0.44, d: 0.11, material: 'chair-leg' });
    for (const x of [-0.25, 0.25]) {
      for (const z of [-2.84, -2.40]) {
        makeBox(chairGroup, { x, y: 0.045, z, w: 0.07, h: 0.07, d: 0.17, material: 'chair-leg' });
      }
    }

    // Estantería decorativa contra la pared derecha.
    makeBox(world, {
      x: 4.68, y: 0.85, z: 2.15, w: 0.34, h: 1.62, d: 1.7,
      material: 'shelf-material'
    });
    const bookSpecs = [
      { x: 4.47, z: 1.55, w: 0.08, h: 0.38, cls: 'book-a' },
      { x: 4.47, z: 1.65, w: 0.08, h: 0.44, cls: 'book-b' },
      { x: 4.47, z: 1.76, w: 0.08, h: 0.34, cls: 'book-c' },
      { x: 4.47, z: 2.35, w: 0.08, h: 0.42, cls: 'book-d' },
      { x: 4.47, z: 2.46, w: 0.08, h: 0.36, cls: 'book-a' }
    ];
    for (const book of bookSpecs) {
      makeBox(world, {
        x: book.x, y: 1.22, z: book.z, w: book.w, h: book.h, d: 0.11,
        material: book.cls
      });
    }

    playerShadow = makePlane(world, {
      w: 1.25, h: 1.25, x: state.camX, y: 0.02, z: state.camZ,
      rx: Math.PI / 2, className: 'player-shadow'
    });
  }

  function buildBody() {
    // Cuerpo masculino visto desde los ojos: camisa, brazos, vaqueros y zapatos.
    makeBox(bodyRoot, {
      x: 0, y: -0.58, z: -1.25, w: 0.52, h: 0.55, d: 0.25,
      className: 'body-lower', material: 'body-shirt'
    });
    makeBox(bodyRoot, {
      x: -0.16, y: -1.10, z: -1.55, w: 0.22, h: 0.66, d: 0.24,
      className: 'body-lower', material: 'body-jeans'
    });
    makeBox(bodyRoot, {
      x: 0.16, y: -1.10, z: -1.55, w: 0.22, h: 0.66, d: 0.24,
      className: 'body-lower', material: 'body-jeans'
    });
    makeBox(bodyRoot, {
      x: -0.16, y: -1.50, z: -1.70, w: 0.27, h: 0.12, d: 0.38,
      className: 'body-lower', material: 'body-shoe'
    });
    makeBox(bodyRoot, {
      x: 0.16, y: -1.50, z: -1.70, w: 0.27, h: 0.12, d: 0.38,
      className: 'body-lower', material: 'body-shoe'
    });

    const armPositions = [
      { x: -0.36, y: -0.20, z: -1.00 },
      { x: 0.36, y: -0.20, z: -1.00 }
    ];
    for (const pos of armPositions) {
      const arm = makeGroup(bodyRoot, 'body-arm', pos);
      arms.push({ group: arm, base: pos });
      makeBox(arm, {
        x: 0, y: -0.12, z: -0.06, w: 0.13, h: 0.32, d: 0.13,
        material: 'body-sleeve'
      });
      makeBox(arm, {
        x: 0, y: -0.30, z: -0.12, w: 0.12, h: 0.26, d: 0.12,
        material: 'body-skin'
      });
      makeBox(arm, {
        x: 0, y: -0.44, z: -0.18, w: 0.15, h: 0.14, d: 0.16,
        material: 'body-skin'
      });
    }
    makeBox(bodyRoot, {
      x: 0.36, y: -0.57, z: -1.17, w: 0.13, h: 0.045, d: 0.14,
      material: 'body-watch'
    });
  }

  function collides(x, z) {
    if (x < -BOUNDS.x || x > BOUNDS.x || z < -BOUNDS.z || z > BOUNDS.z) return true;
    for (const box of obstacles) {
      const nearestX = clamp(x, box.x1, box.x2);
      const nearestZ = clamp(z, box.z1, box.z2);
      const dx = x - nearestX;
      const dz = z - nearestZ;
      if (dx * dx + dz * dz < PLAYER_RADIUS * PLAYER_RADIUS) return true;
    }
    return false;
  }

  function updateMovement(dt) {
    const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
      - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const strafe = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
      - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);

    state.moving = forward !== 0 || strafe !== 0;
    if (!state.moving) {
      state.bob *= 0.85;
      return;
    }

    const length = Math.hypot(forward, strafe);
    const f = forward / length;
    const s = strafe / length;
    const speed = 2.15 * dt;
    const dx = (Math.sin(state.yaw) * f + Math.cos(state.yaw) * s) * speed;
    const dz = (-Math.cos(state.yaw) * f + Math.sin(state.yaw) * s) * speed;

    if (!collides(state.camX + dx, state.camZ)) state.camX += dx;
    if (!collides(state.camX, state.camZ + dz)) state.camZ += dz;

    state.walkPhase += dt * 8.5;
    state.bob = Math.sin(state.walkPhase) * 0.012;
  }

  function updateInteraction() {
    if (state.mode !== 'playing') {
      state.canSit = false;
      prompt.hidden = true;
      crosshair.classList.remove('active');
      if (chairGroup) chairGroup.classList.remove('can-sit');
      return;
    }

    const toChairX = CHAIR.x - state.camX;
    const toChairZ = CHAIR.z - state.camZ;
    const distance = Math.hypot(toChairX, toChairZ);
    const toPcX = PC.x - state.camX;
    const toPcZ = PC.z - state.camZ;
    const pcDistance = Math.hypot(toPcX, toPcZ) || 1;
    const facing = (Math.sin(state.yaw) * toPcX - Math.cos(state.yaw) * toPcZ) / pcDistance;
    const near = distance < 1.48;
    const lookingAtPc = facing > 0.12;

    state.canSit = near && lookingAtPc;
    if (near) {
      prompt.hidden = false;
      prompt.classList.toggle('muted', !state.canSit);
      promptText.textContent = state.canSit ? 'SENTARSE EN EL PC' : 'MIRA HACIA EL PC';
    } else {
      prompt.hidden = true;
    }
    crosshair.classList.toggle('active', state.canSit);
    chairGroup.classList.toggle('can-sit', near);
  }

  function updateTransforms() {
    const yawDeg = rad(state.yaw);
    const pitchDeg = rad(state.pitch);

    // Inversa de una cámara en (x, eye, z), con el plano de la cámara en z=P.
    world.style.transform =
      `translateZ(${perspective}px) rotateX(${pitchDeg}deg) rotateY(${yawDeg}deg) ` +
      `translate3d(${-state.camX * M}px, ${state.eye * M}px, ${-state.camZ * M}px)`;

    // El cuerpo sigue al hombre, no al movimiento de cabeza: sólo acompaña el pitch.
    bodyRoot.style.transform =
      `translateZ(${perspective}px) rotateX(${pitchDeg}deg) translateY(${state.bob * M}px)`;
    bodyRoot.classList.toggle('looking-down', state.pitch < -0.18);

    const swing = state.moving && state.mode === 'playing'
      ? Math.sin(state.walkPhase) * 7
      : 0;
    const sitting = state.mode === 'sitting' || state.mode === 'pc';
    for (let i = 0; i < arms.length; i++) {
      const { group, base } = arms[i];
      const direction = i === 0 ? 1 : -1;
      const angle = sitting ? -20 : swing * direction;
      group.style.transform =
        `translate3d(${base.x * M}px, ${-base.y * M}px, ${base.z * M}px) rotateX(${angle}deg)`;
    }

    if (playerShadow) {
      playerShadow.style.transform = planeTransform({
        x: state.camX, y: 0.02, z: state.camZ, rx: Math.PI / 2
      });
    }

    const mapX = ((state.camX + ROOM.w / 2) / ROOM.w) * 100;
    const mapZ = ((state.camZ + ROOM.d / 2) / ROOM.d) * 100;
    mapPlayer.style.left = `${mapX}%`;
    mapPlayer.style.top = `${mapZ}%`;
    mapPlayer.style.transform = `rotate(${state.yaw}rad)`;
  }

  function applyLook(dx, dy) {
    if (state.mode !== 'playing') return;
    state.yaw += dx * 0.0022;
    state.pitch = clamp(state.pitch - dy * 0.0019, -1.15, 1.05);
  }

  function updatePerspective() {
    perspective = clamp(window.innerHeight * 0.9, 500, 900);
    viewport.style.perspective = `${perspective}px`;
  }

  function showResume(message = 'Haz clic para volver a capturar el ratón.') {
    if (state.mode !== 'playing') return;
    resumeText.textContent = message;
    resumePanel.hidden = false;
  }

  function hideResume() {
    resumePanel.hidden = true;
  }

  function requestLock() {
    if (state.mode !== 'playing' || !viewport.requestPointerLock) {
      showResume('Arrastra con el ratón para mirar a tu alrededor.');
      return;
    }
    try {
      const result = viewport.requestPointerLock();
      if (result && typeof result.catch === 'function') {
        result.catch(() => showResume('Arrastra con el ratón para mirar a tu alrededor.'));
      }
    } catch (_) {
      showResume('Arrastra con el ratón para mirar a tu alrededor.');
    }
  }

  function enterGame() {
    if (state.mode !== 'menu' && state.mode !== 'playing') return;
    state.mode = 'playing';
    startScreen.hidden = true;
    hud.classList.remove('hud-hidden');
    hideResume();
    requestLock();
  }

  function playPowerBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = audioCtx || new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.045, audioCtx.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.25);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.26);
    } catch (_) {
      // El audio es opcional.
    }
  }

  function sitDown() {
    if (state.mode !== 'playing' || !state.canSit || state.autoCamera) return;
    state.savedPose = {
      camX: state.camX, camZ: state.camZ, eye: state.eye,
      yaw: state.yaw, pitch: state.pitch
    };
    state.mode = 'sitting';
    state.moving = false;
    keys.clear();
    prompt.hidden = true;
    hud.classList.add('hud-hidden');
    hideResume();
    transitionFade.classList.add('active');
    chairGroup.classList.remove('can-sit');
    screenEl.classList.add('on');
    bodyRoot.classList.add('sitting');
    playPowerBeep();

    if (document.pointerLockElement === viewport) document.exitPointerLock();

    const targetYaw = Math.atan2(PC.x - CHAIR.x, -(PC.z - CHAIR.z));
    state.autoCamera = {
      start: performance.now(),
      duration: 820,
      from: { ...state.savedPose },
      to: {
        camX: CHAIR.x, camZ: CHAIR.z, eye: 1.28,
        yaw: shortestAngle(state.yaw, targetYaw),
        pitch: 0.12
      }
    };
  }

  function updateAutoCamera(now) {
    const animation = state.autoCamera;
    if (!animation) return;
    const raw = clamp((now - animation.start) / animation.duration, 0, 1);
    const t = raw < 0.5
      ? 2 * raw * raw
      : 1 - Math.pow(-2 * raw + 2, 2) / 2;
    state.camX = lerp(animation.from.camX, animation.to.camX, t);
    state.camZ = lerp(animation.from.camZ, animation.to.camZ, t);
    state.eye = lerp(animation.from.eye, animation.to.eye, t);
    state.yaw = lerp(animation.from.yaw, animation.to.yaw, t);
    state.pitch = lerp(animation.from.pitch, animation.to.pitch, t);
    state.bob = 0;
    if (raw >= 1) {
      state.autoCamera = null;
      openPC();
    }
  }

  function openPC() {
    state.mode = 'pc';
    document.body.classList.add('pc-open');
    pcOverlay.hidden = false;
    pcOverlay.removeAttribute('aria-hidden');
    transitionFade.classList.remove('active');
    if (!pcFrame.dataset.loaded) {
      pcFrame.src = PROGRAM_URL;
      pcFrame.dataset.loaded = 'true';
    }
    // Permitir que la animación del CRT termine antes de ceder el foco.
    window.setTimeout(() => {
      try { pcFrame.contentWindow.focus(); } catch (_) { /* file:// puede aislar el iframe */ }
    }, 760);
  }

  function standUp(tryToRelock = false) {
    if (state.mode !== 'pc' && state.mode !== 'sitting') return;
    state.autoCamera = null;
    state.mode = 'playing';
    pcOverlay.hidden = true;
    pcOverlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('pc-open');
    transitionFade.classList.remove('active');
    hud.classList.remove('hud-hidden');
    bodyRoot.classList.remove('sitting');
    screenEl.classList.remove('on');

    const pose = state.savedPose || {
      camX: 0, camZ: -1.85, eye: 1.65, yaw: 0, pitch: -0.05
    };
    state.camX = pose.camX;
    state.camZ = pose.camZ;
    state.eye = pose.eye;
    state.yaw = pose.yaw;
    state.pitch = pose.pitch;
    updateTransforms();

    if (tryToRelock) {
      requestLock();
      window.setTimeout(() => {
        if (document.pointerLockElement !== viewport) {
          showResume('Te has levantado. Haz clic para seguir caminando.');
        }
      }, 150);
    } else {
      showResume('Te has levantado. Haz clic para seguir caminando.');
    }
  }

  function frame(now) {
    const dt = Math.min((now - (frame.last ?? now)) / 1000, 0.05);
    frame.last = now;
    if (state.autoCamera) updateAutoCamera(now);
    else if (state.mode === 'playing') updateMovement(dt);
    updateInteraction();
    updateTransforms();
    requestAnimationFrame(frame);
  }

  // Entrada de teclado, ratón y bloqueo de puntero.
  startButton.addEventListener('click', enterGame);
  resumeButton.addEventListener('click', enterGame);
  standButton.addEventListener('click', () => standUp(true));

  viewport.addEventListener('click', (event) => {
    if (state.mode !== 'playing' || event.target.closest('button')) return;
    if (document.pointerLockElement !== viewport) requestLock();
  });

  viewport.addEventListener('mousedown', (event) => {
    if (state.mode !== 'playing' || event.target.closest('button')) return;
    dragging = true;
    lastDragX = event.clientX;
    lastDragY = event.clientY;
  });
  window.addEventListener('mouseup', () => { dragging = false; });

  document.addEventListener('mousemove', (event) => {
    if (state.mode !== 'playing') return;
    if (document.pointerLockElement === viewport) {
      applyLook(event.movementX || 0, event.movementY || 0);
    } else if (dragging) {
      applyLook(event.clientX - lastDragX, event.clientY - lastDragY);
      lastDragX = event.clientX;
      lastDragY = event.clientY;
    }
  });

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === viewport) {
      hideResume();
    } else if (state.mode === 'playing') {
      showResume();
    }
  });
  document.addEventListener('pointerlockerror', () => {
    showResume('Arrastra con el ratón para mirar a tu alrededor.');
  });

  window.addEventListener('keydown', (event) => {
    if (movementKeys.has(event.code)) {
      keys.add(event.code);
      event.preventDefault();
    }
    if (event.code === 'KeyE' && !event.repeat) sitDown();
    if (event.code === 'Escape' && state.mode === 'pc') standUp(true);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    dragging = false;
  });

  window.addEventListener('message', (event) => {
    if (event.source !== pcFrame.contentWindow) return;
    if (event.data && event.data.type === EXIT_MESSAGE) standUp(false);
  });

  window.addEventListener('resize', updatePerspective);

  // API mínima para depuración y pruebas automatizadas.
  window.LaHabitacion = Object.freeze({
    getState: () => ({ ...state, canSit: state.canSit }),
    start: () => enterGame(),
    sitDown: (force = false) => {
      if (force) state.canSit = true;
      sitDown();
    },
    standUp: () => standUp(false)
  });

  updatePerspective();
  buildRoom();
  buildBody();
  updateTransforms();
  requestAnimationFrame(frame);
})();
