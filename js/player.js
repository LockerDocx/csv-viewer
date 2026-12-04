/**
 * First-Person Player Controller.
 * Handles mouse look, WASD movement, collisions, head bobbing,
 * visible male arms and body ("eres un hombre"), and sitting/standing transitions.
 */
class FPSPlayer {
  constructor(camera, domElement, colliders, chair, bed, interactions) {
    this.camera = camera;
    this.domElement = domElement;
    this.colliders = colliders;
    this.chair = chair;
    this.bed = bed;
    this.interactions = interactions;
    this.target = null;
    this.enabled = false;
    this.inputLocked = false;

    // Movement speeds
    this.walkSpeed = 2.4;
    this.runSpeed = 4.2;
    this.height = 1.70;
    this.seatedHeight = 1.12;
    this.radius = 0.32;

    // Player State
    this.state = 'STANDING'; // 'STANDING', 'SITTING_DOWN', 'SEATED', 'STANDING_UP'
    this.position = new THREE.Vector3(0, this.height, 0.8);
    this.velocity = new THREE.Vector3();
    this.isLocked = false;
    this.canSit = false;

    // Camera angles
    this.yaw = 0;
    this.pitch = 0;

    // Input flags
    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false
    };

    // Head bobbing & footsteps
    this.bobTimer = 0;
    this.bobAmount = 0.045;
    this.lastFootstepTime = 0;

    // Sitting transition tween data
    this.transTime = 0;
    this.transDuration = 1.1;
    this.transStartPos = new THREE.Vector3();
    this.transEndPos = new THREE.Vector3();
    this.transStartYaw = 0;
    this.transEndYaw = 0;
    this.transStartPitch = 0;
    this.transEndPitch = 0;
    this.returnPosition = new THREE.Vector3();
    this.returnYaw = 0;
    this.returnPitch = 0;

    // Callbacks
    this.onSitDown = null;
    this.onStandUp = null;
    this.onCompanionGesture = null;
    this.onCompanionEnd = null;
    this.onEndingFrame = null;
    this.onGameOver = null;
    this.activity = null;
    this.ending = null;

    // Compañera y transición de gestos cariñosos (siempre no explícitos).
    this.companion = null;
    this.companionGesture = null;
    this.companionStandPos = new THREE.Vector3();
    this.companionTargetYaw = 0;
    this.companionTargetPitch = 0;
    this.companionTime = 0;

    // Build first-person character visuals (arms, hands, body)
    this.buildCharacterMesh();
    this.initEvents();

    this.updateCameraTransform();
  }

  // =========================================================================
  // CHARACTER VISUALS: Visible arms/hands & male body when looking down
  // =========================================================================
  buildCharacterMesh() {
    this.characterGroup = new THREE.Group();

    // 1. First-Person Arms & Hands (attached to camera)
    this.armsGroup = new THREE.Group();
    this.camera.add(this.armsGroup);

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xc8997a,
      roughness: 0.75,
      metalness: 0.05
    });

    const sleeveMat = new THREE.MeshStandardMaterial({
      color: 0x223854, // Navy/denim shirt sleeve
      roughness: 0.85
    });

    // Left Forearm & Hand
    this.leftArm = new THREE.Group();
    const leftSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.28, 12), sleeveMat);
    leftSleeve.position.set(0, 0, 0);
    leftSleeve.rotation.x = Math.PI / 4;
    this.leftArm.add(leftSleeve);

    const leftWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.12, 10), skinMat);
    leftWrist.position.set(0, -0.12, 0.12);
    leftWrist.rotation.x = Math.PI / 4;
    this.leftArm.add(leftWrist);

    const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.035, 0.09), skinMat);
    leftHand.position.set(0, -0.17, 0.18);
    this.leftArm.add(leftHand);

    this.leftArm.position.set(-0.24, -0.26, -0.42);
    this.armsGroup.add(this.leftArm);

    // Right Forearm & Hand
    this.rightArm = new THREE.Group();
    const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.28, 12), sleeveMat);
    rightSleeve.position.set(0, 0, 0);
    rightSleeve.rotation.x = Math.PI / 4;
    this.rightArm.add(rightSleeve);

    const rightWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.12, 10), skinMat);
    rightWrist.position.set(0, -0.12, 0.12);
    rightWrist.rotation.x = Math.PI / 4;
    this.rightArm.add(rightWrist);

    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.035, 0.09), skinMat);
    rightHand.position.set(0, -0.17, 0.18);
    this.rightArm.add(rightHand);

    this.rightArm.position.set(0.24, -0.26, -0.42);
    this.armsGroup.add(this.rightArm);

    // Reusable props; no geometry or materials are allocated during animation.
    this.heldPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.025, 20),
      new THREE.MeshStandardMaterial({ color: 0xe9e5da, roughness: 0.6 }));
    this.heldPlate.position.set(-0.13, -0.35, -0.45);
    this.camera.add(this.heldPlate);
    this.heldFood = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0xb77a49, roughness: 0.65 }));
    this.heldFood.position.set(0, 0.04, 0);
    this.heldPlate.add(this.heldFood);
    this.drinkingGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0xb9d9df, transparent: true, opacity: 0.6, roughness: 0.15 }));
    this.drinkingGlass.position.set(0, -0.12, 0.13);
    this.rightArm.add(this.drinkingGlass);
    this.spoon = new THREE.Group();
    const utensil = new THREE.MeshStandardMaterial({ color: 0xb9bfc3, metalness: 0.75, roughness: 0.25 });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.14), utensil);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), utensil);
    bowl.scale.set(1, 0.2, 1.4);
    bowl.position.z = -0.085;
    this.spoon.add(handle);
    this.spoon.add(bowl);
    this.spoon.position.set(0, -0.15, 0.11);
    this.rightArm.add(this.spoon);
    this.heldPlate.visible = this.drinkingGlass.visible = this.spoon.visible = false;

    // 2. Visible Male Body when looking down (Torso, Jeans, Shoes)
    this.bodyGroup = new THREE.Group();
    this.camera.add(this.bodyGroup);

    // Shirt / Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.55, 14), sleeveMat);
    torso.position.set(0, -0.55, 0.02);
    this.bodyGroup.add(torso);

    // Dark Jeans Legs
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x182638, roughness: 0.85 });
    [-0.11, 0.11].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.75, 12), jeansMat);
      leg.position.set(lx, -1.05, 0.04);
      this.bodyGroup.add(leg);

      // Brown leather shoes
      const shoeMat = new THREE.MeshStandardMaterial({ color: 0x482d19, roughness: 0.5 });
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.24), shoeMat);
      shoe.position.set(lx, -1.48, 0.14);
      this.bodyGroup.add(shoe);
    });
  }

  // =========================================================================
  // EVENT LISTENERS & POINTER LOCK
  // =========================================================================
  initEvents() {
    // Keyboard input
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => this.clearMovement());

    // Pointer Lock
    this.domElement.addEventListener('click', () => {
      if (!this.enabled || this.inputLocked) return;
      if ((this.state === 'STANDING' || this.state === 'LYING') && !this.isLocked) {
        this.domElement.requestPointerLock();
      } else if (this.state === 'STANDING' && this.isLocked && this.target) {
        this.interact();
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.isLocked = document.pointerLockElement === this.domElement;
      if (!this.isLocked) this.clearMovement();
    });

    // Mouse look
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled || this.inputLocked || !this.isLocked || (this.state !== 'STANDING' && this.state !== 'LYING')) return;

      const sensitivity = 0.0022;
      this.yaw -= e.movementX * sensitivity;
      this.pitch -= e.movementY * sensitivity;

      // Clamp vertical pitch (-85 deg to +85 deg)
      const maxPitch = Math.PI / 2 - 0.08;
      this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
    });
  }

  onKeyDown(e) {
    if (!this.enabled || this.inputLocked) return;
    if (this.state === 'STANDING') {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.keys.forward = true; break;
        case 'KeyS':
        case 'ArrowDown':
          this.keys.backward = true; break;
        case 'KeyA':
        case 'ArrowLeft':
          this.keys.left = true; break;
        case 'KeyD':
        case 'ArrowRight':
          this.keys.right = true; break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.keys.sprint = true; break;
        case 'KeyE':
        case 'KeyF':
        case 'Enter':
          if (!e.repeat) this.interact();
          break;
        case 'KeyR':
          if (!e.repeat && this.target && this.target.secondaryAction) this.target.secondaryAction();
          break;
      }
    } else if (this.state === 'LYING') {
      if (!e.repeat && (e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'Escape')) this.getOutOfBed();
    } else if (this.state === 'SEATED') {
      // ESC or Q to stand up
      if (e.code === 'Escape' || e.code === 'KeyQ') {
        this.startStanding();
      }
    }
  }

  onKeyUp(e) {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.keys.forward = false; break;
      case 'KeyS':
      case 'ArrowDown':
        this.keys.backward = false; break;
      case 'KeyA':
      case 'ArrowLeft':
        this.keys.left = false; break;
      case 'KeyD':
      case 'ArrowRight':
        this.keys.right = false; break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.keys.sprint = false; break;
    }
  }

  clearMovement() {
    Object.keys(this.keys).forEach(key => { this.keys[key] = false; });
    this.velocity.set(0, 0, 0);
  }

  interact() {
    if (!this.enabled || this.inputLocked || this.state !== 'STANDING' || !this.target) return;
    this.target.action();
    // Longer activities and menus take ownership of the pose themselves.
    if (this.state === 'STANDING' && !this.inputLocked) this.startActivity(0.65, 'reach');
  }

  resetArms() {
    this.leftArm.position.set(-0.24, -0.26, -0.42);
    this.rightArm.position.set(0.24, -0.26, -0.42);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
  }

  startActivity(duration, pose) {
    if (!this.enabled || this.inputLocked || this.state !== 'STANDING') return false;
    this.clearMovement();
    this.target = null;
    this.state = 'ACTIVITY';
    this.activity = { elapsed: 0, duration, pose };
    return true;
  }

  updateActivity(delta) {
    const activity = this.activity;
    activity.elapsed += delta;
    const t = Math.min(1, activity.elapsed / activity.duration);
    // Slow anticipation/recovery around the repeated working motion.
    const envelope = Math.sin(Math.PI * t) ** 2;
    const work = Math.sin(t * Math.PI * 12) * envelope;
    this.resetArms();
    this.rightArm.position.y += envelope * 0.16;
    this.rightArm.position.z -= envelope * 0.16;
    this.rightArm.rotation.x = envelope * 0.35;
    if (activity.pose === 'wash' || activity.pose === 'scrub') {
      this.leftArm.position.x += envelope * 0.12;
      this.rightArm.position.x -= envelope * 0.12;
      this.leftArm.position.y += envelope * 0.12;
      this.rightArm.rotation.z = work * 0.3;
      this.leftArm.rotation.z = -work * 0.3;
    } else if (activity.pose === 'eat' || activity.pose === 'drink') {
      this.rightArm.position.y += envelope * 0.12;
      this.rightArm.position.z += envelope * 0.22;
      this.rightArm.rotation.x = -envelope * 0.6;
    } else if (activity.pose === 'pour') {
      this.rightArm.rotation.z = envelope * 0.45;
    }
    if (t === 1) {
      this.activity = null;
      this.state = 'STANDING';
      this.resetArms();
    }
  }

  // The normal wall collider is never removed. Only a confirmed cinematic can exit.
  startWindowEnding(windowState, reducedMotion = false) {
    if (!this.enabled || this.state !== 'STANDING' || !windowState.canExit()) return false;
    if (Math.hypot(this.position.x + 3.25, this.position.z - 0.2) > 1.6) return false;
    const approach = new THREE.Vector3(-2.72, 1.7, 0.2);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      if (this.checkCollision(THREE.MathUtils.lerp(this.position.x, approach.x, t),
        THREE.MathUtils.lerp(this.position.z, approach.z, t))) return false;
    }
    this.clearMovement();
    this.target = null;
    this.inputLocked = true;
    this.state = 'WINDOW_ENDING';
    this.ending = { elapsed: 0, start: this.position.clone(), yaw: this.yaw, pitch: this.pitch, approach, reducedMotion };
    return true;
  }

  updateWindowEnding(delta) {
    const ending = this.ending;
    ending.elapsed += delta;
    const time = ending.elapsed;
    const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
    if (!ending.reducedMotion) {
      if (time < 0.8) {
        const t = smooth(time / 0.8);
        this.position.lerpVectors(ending.start, ending.approach, t);
        const turn = Math.atan2(Math.sin(Math.PI / 2 - ending.yaw), Math.cos(Math.PI / 2 - ending.yaw));
        this.yaw = ending.yaw + turn * t;
        this.pitch = THREE.MathUtils.lerp(ending.pitch, -0.12, t);
      } else if (time < 1.6) {
        const t = smooth((time - 0.8) / 0.8);
        this.position.set(THREE.MathUtils.lerp(-2.72, -3.85, t), 1.7 + 0.2 * Math.sin(t * Math.PI / 2), 0.2);
        this.pitch = -0.12 - t * 0.18;
        this.leftArm.position.y = this.rightArm.position.y = -0.26 + Math.sin(t * Math.PI) * 0.18;
        this.bodyGroup.visible = false;
      } else {
        // A short ballistic arc. Cut to black well above the pavement (y = -5.4).
        const t = Math.min(time - 1.6, 1.05);
        this.position.set(-3.85 - t * 1.1, 1.9 - 4.905 * t * t, 0.2);
        this.pitch = -0.3 - t * 0.3;
        this.leftArm.rotation.z = -t * 0.3;
        this.rightArm.rotation.z = t * 0.3;
      }
    }
    const opacity = ending.reducedMotion ? smooth(time / 0.8) : smooth((time - 1.95) / 0.45);
    if (this.onEndingFrame) this.onEndingFrame(opacity);
    if (time >= 2.65) this.finishWindowEnding();
  }

  finishWindowEnding() {
    if (this.state !== 'WINDOW_ENDING') return;
    this.state = 'GAME_OVER';
    this.enabled = false;
    this.clearMovement();
    this.armsGroup.visible = this.bodyGroup.visible = false;
    if (this.onEndingFrame) this.onEndingFrame(1);
    if (this.onGameOver) this.onGameOver();
  }

  // =========================================================================
  // SITTING, RESTING & STANDING TRANSITIONS
  // =========================================================================
  startSitting() {
    if (this.state !== 'STANDING') return;
    this.clearMovement();
    this.state = 'SITTING_DOWN';
    this.transTime = 0;
    this.transDuration = 1.1;

    this.transStartPos.copy(this.position);
    this.transEndPos.copy(this.chair.sitCameraPos);

    this.transStartYaw = this.yaw;
    // Target yaw: facing directly towards CRT monitor (z = -2.25)
    this.transEndYaw = 0; // The monitor is on the north (-Z) wall.
    // Normalize angular difference for shortest rotation
    let dy = this.transEndYaw - this.transStartYaw;
    while (dy < -Math.PI) dy += Math.PI * 2;
    while (dy > Math.PI) dy -= Math.PI * 2;
    this.transEndYaw = this.transStartYaw + dy;

    this.transStartPitch = this.pitch;
    this.transEndPitch = -0.04; // Look slightly down towards center of monitor

    window.RetroAudio.playChairSound();
    window.RetroAudio.playPcBootSound();
  }

  startStanding() {
    if (this.state !== 'SEATED') return;
    this.state = 'STANDING_UP';
    this.transTime = 0;
    this.transDuration = 0.9;

    this.transStartPos.copy(this.position);
    this.transEndPos.copy(this.chair.standCameraPos);

    this.transStartYaw = this.yaw;
    this.transEndYaw = this.yaw;
    this.transStartPitch = this.pitch;
    this.transEndPitch = 0;

    window.RetroAudio.playChairSound();
    window.RetroAudio.playPcOffSound();

    if (this.onStandUp) {
      this.onStandUp();
    }
  }

  lieDown() {
    if (this.state !== 'STANDING') return;
    this.returnPosition.copy(this.position);
    this.returnYaw = this.yaw;
    this.returnPitch = this.pitch;
    this.clearMovement();
    this.state = 'LYING_DOWN';
    this.transTime = 0;
    this.transDuration = 1.2;
    this.transStartPos.copy(this.position);
    this.transEndPos.copy(this.bed.lieCameraPos);
    this.transStartYaw = this.yaw;
    this.transEndYaw = this.yaw;
    this.transStartPitch = this.pitch;
    this.transEndPitch = 1.25;
    this.armsGroup.visible = false;
    this.bodyGroup.visible = false;
    window.RetroAudio.playChairSound();
  }

  getOutOfBed() {
    if (this.state !== 'LYING') return;
    this.state = 'GETTING_UP';
    this.transTime = 0;
    this.transDuration = 1.0;
    this.transStartPos.copy(this.position);
    this.transEndPos.copy(this.returnPosition);
    this.transStartYaw = this.yaw;
    this.transEndYaw = this.returnYaw;
    this.transStartPitch = this.pitch;
    this.transEndPitch = this.returnPitch;
    window.RetroAudio.playChairSound();
  }

  updateBedTransition(delta) {
    this.transTime += delta;
    const t = Math.min(1, this.transTime / this.transDuration);
    const ease = t * t * (3 - 2 * t);
    this.position.lerpVectors(this.transStartPos, this.transEndPos, ease);
    this.yaw = THREE.MathUtils.lerp(this.transStartYaw, this.transEndYaw, ease);
    this.pitch = THREE.MathUtils.lerp(this.transStartPitch, this.transEndPitch, ease);
    if (t === 1) {
      if (this.state === 'LYING_DOWN') {
        this.state = 'LYING';
      } else {
        this.state = 'STANDING';
        this.armsGroup.visible = true;
        this.bodyGroup.visible = true;
      }
    }
  }

  // =========================================================================
  // COMPAÑERA: saludo, abrazo, cumplido y beso en la mejilla
  // =========================================================================
  startCompanionGesture(companion, gesture) {
    if (this.state !== 'STANDING' || !companion) return;
    this.clearMovement();
    this.companion = companion;
    this.companionGesture = gesture;
    this.returnPosition.copy(this.position);
    this.returnYaw = this.yaw;
    this.returnPitch = this.pitch;

    // Buscamos a su alrededor un punto cercano libre de paredes y muebles.
    // Así la cámara nunca termina dentro del armario, la cama o la pared.
    const home = companion.homePosition;
    const candidates = [];
    const interiorCandidates = [];
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const x = home.x + Math.cos(angle) * 0.82;
      const z = home.z + Math.sin(angle) * 0.82;
      if (this.checkCollision(x, z)) continue;
      const distanceSq = (x - this.position.x) ** 2 + (z - this.position.z) ** 2;
      const candidate = { x, z, distanceSq };
      candidates.push(candidate);
      // Luna está junto a la pared oeste: preferimos el lado de la habitación
      // para quedar frente a su cara y no entre ella y la pared.
      if (x >= home.x - 0.05) interiorCandidates.push(candidate);
    }
    const pool = interiorCandidates.length ? interiorCandidates : candidates;
    pool.sort((a, b) => a.distanceSq - b.distanceSq);
    const stand = pool[0] || { x: this.position.x, z: this.position.z };
    this.companionStandPos.set(stand.x, 1.48, stand.z);
    const toHomeX = home.x - stand.x;
    const toHomeZ = home.z - stand.z;
    const horizontal = Math.max(0.001, Math.hypot(toHomeX, toHomeZ));
    this.companionTargetYaw = Math.atan2(-toHomeX, -toHomeZ);
    this.companionTargetPitch = Math.atan2(1.62 - 1.48, horizontal);

    this.state = 'COMPANION_IN';
    this.transTime = 0;
    this.transDuration = 0.85;
    this.transStartPos.copy(this.position);
    this.transEndPos.copy(this.companionStandPos);
    this.transStartYaw = this.yaw;
    let dy = this.companionTargetYaw - this.transStartYaw;
    while (dy < -Math.PI) dy += Math.PI * 2;
    while (dy > Math.PI) dy -= Math.PI * 2;
    this.transEndYaw = this.transStartYaw + dy;
    this.transStartPitch = this.pitch;
    this.transEndPitch = this.companionTargetPitch;
    this.target = null;
  }

  updateCompanionIn(delta) {
    this.transTime += delta;
    const t = Math.min(1, this.transTime / this.transDuration);
    const ease = t * t * (3 - 2 * t);
    this.position.lerpVectors(this.transStartPos, this.transEndPos, ease);
    this.yaw = THREE.MathUtils.lerp(this.transStartYaw, this.transEndYaw, ease);
    this.pitch = THREE.MathUtils.lerp(this.transStartPitch, this.transEndPitch, ease);
    // Las manos se acercan con naturalidad, sin gestos bruscos.
    this.leftArm.position.y = THREE.MathUtils.lerp(-0.26, -0.30, ease);
    this.rightArm.position.y = THREE.MathUtils.lerp(-0.26, -0.30, ease);
    if (t >= 1) {
      this.state = 'COMPANION';
      this.companionTime = 0;
      if (this.onCompanionGesture) this.onCompanionGesture(this.companionGesture);
    }
  }

  updateCompanionMoment(delta) {
    this.companionTime += delta;
    const t = this.companionTime;
    // Ligero balanceo de cámara para que la escena respire.
    const sway = Math.sin(t * 2.2) * 0.008;
    this.position.y = this.companionStandPos.y + sway;
    this.yaw = this.companionTargetYaw + Math.sin(t * 1.4) * 0.012;
    this.pitch = this.companionTargetPitch + Math.sin(t * 1.8) * 0.008;

    if (this.companionGesture === 'beso') {
      // Acercamiento suave y asentimiento para el beso en la mejilla.
      const lean = Math.sin(Math.min(1, t / 1.6) * Math.PI) * 0.11;
      const dx = Math.sin(this.companionTargetYaw);
      const dz = Math.cos(this.companionTargetYaw);
      this.position.x = this.companionStandPos.x - dx * lean;
      this.position.z = this.companionStandPos.z - dz * lean;
      this.pitch -= Math.sin(Math.min(1, t / 1.6) * Math.PI) * 0.09;
      this.rightArm.position.z = -0.42 - Math.sin(Math.min(1, t / 1.6) * Math.PI) * 0.10;
      this.rightArm.rotation.x = Math.sin(Math.min(1, t / 1.6) * Math.PI) * 0.5;
    } else if (this.companionGesture === 'abrazo') {
      // Brazos visibles se abren ligeramente para acompañar el abrazo.
      const open = Math.sin(Math.min(1, t / 2) * Math.PI);
      this.leftArm.position.x = -0.24 - open * 0.08;
      this.rightArm.position.x = 0.24 + open * 0.08;
      this.leftArm.rotation.z = -open * 0.25;
      this.rightArm.rotation.z = open * 0.25;
    } else if (this.companionGesture === 'saludar') {
      const wave = Math.max(0, Math.sin(t * 8)) * Math.max(0, 1 - t / 2.6);
      this.rightArm.position.y = -0.30 + wave * 0.16;
      this.rightArm.rotation.z = wave * 0.5;
    }

    if (t >= 2.8) {
      this.state = 'COMPANION_OUT';
      this.transTime = 0;
      this.transDuration = 0.85;
      this.transStartPos.copy(this.position);
      this.transEndPos.copy(this.returnPosition);
      this.transStartYaw = this.yaw;
      this.transEndYaw = this.returnYaw;
      this.transStartPitch = this.pitch;
      this.transEndPitch = this.returnPitch;
      // Devolvemos brazos y manos a su postura de paseo.
      this.leftArm.position.set(-0.24, -0.26, -0.42);
      this.rightArm.position.set(0.24, -0.26, -0.42);
      this.leftArm.rotation.set(0, 0, 0);
      this.rightArm.rotation.set(0, 0, 0);
    }
  }

  updateCompanionOut(delta) {
    this.transTime += delta;
    const t = Math.min(1, this.transTime / this.transDuration);
    const ease = t * t * (3 - 2 * t);
    this.position.lerpVectors(this.transStartPos, this.transEndPos, ease);
    this.yaw = THREE.MathUtils.lerp(this.transStartYaw, this.transEndYaw, ease);
    this.pitch = THREE.MathUtils.lerp(this.transStartPitch, this.transEndPitch, ease);
    if (t >= 1) {
      this.state = 'STANDING';
      this.companion = null;
      this.companionGesture = null;
      if (this.onCompanionEnd) this.onCompanionEnd();
    }
  }

  // =========================================================================
  // UPDATE LOOP (Movement, Collisions, Head Bob, Transitions)
  // =========================================================================
  update(delta) {
    if (this.state === 'STANDING') {
      if (this.enabled && !this.inputLocked) {
        this.updateMovement(delta);
        this.checkInteraction();
      }
    } else if (this.state === 'ACTIVITY') {
      this.updateActivity(delta);
    } else if (this.state === 'WINDOW_ENDING') {
      this.updateWindowEnding(delta);
    } else if (this.state === 'LYING_DOWN' || this.state === 'GETTING_UP') {
      this.updateBedTransition(delta);
    } else if (this.state === 'SITTING_DOWN') {
      this.updateSittingTransition(delta);
    } else if (this.state === 'SEATED') {
      // Idle seated hands subtle animation
      this.leftArm.position.set(-0.16, -0.28, -0.42);
      this.rightArm.position.set(0.18, -0.28, -0.42);
    } else if (this.state === 'COMPANION_IN') {
      this.updateCompanionIn(delta);
    } else if (this.state === 'COMPANION') {
      this.updateCompanionMoment(delta);
    } else if (this.state === 'COMPANION_OUT') {
      this.updateCompanionOut(delta);
    } else if (this.state === 'STANDING_UP') {
      this.updateStandingTransition(delta);
    }

    this.updateCameraTransform();
  }

  updateMovement(delta) {
    // Determine movement direction vector based on camera yaw
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const moveDir = new THREE.Vector3();
    if (this.keys.forward) moveDir.add(forward);
    if (this.keys.backward) moveDir.sub(forward);
    if (this.keys.right) moveDir.add(right);
    if (this.keys.left) moveDir.sub(right);

    const isMoving = moveDir.lengthSq() > 0.001;
    if (isMoving) moveDir.normalize();

    const speed = this.keys.sprint ? this.runSpeed : this.walkSpeed;
    const targetVel = moveDir.multiplyScalar(speed);

    // Smooth velocity interpolation (inertia/damping)
    this.velocity.lerp(targetVel, 10 * delta);

    // Tentative new position
    const moveStep = this.velocity.clone().multiplyScalar(delta);

    // Collision Detection: Resolve X and Z independently for smooth wall sliding
    const nextX = this.position.x + moveStep.x;
    if (!this.checkCollision(nextX, this.position.z)) {
      this.position.x = nextX;
    } else {
      this.velocity.x = 0;
    }

    const nextZ = this.position.z + moveStep.z;
    if (!this.checkCollision(this.position.x, nextZ)) {
      this.position.z = nextZ;
    } else {
      this.velocity.z = 0;
    }

    // Head bobbing & footsteps
    const actualSpeed = new THREE.Vector2(this.velocity.x, this.velocity.z).length();
    if (actualSpeed > 0.3) {
      const bobFreq = this.keys.sprint ? 14 : 9.5;
      this.bobTimer += delta * bobFreq;

      // Footstep sound when bob hits trough
      const cycle = Math.sin(this.bobTimer);
      if (cycle < -0.92 && performance.now() - this.lastFootstepTime > 280) {
        this.lastFootstepTime = performance.now();
        window.RetroAudio.playFootstep(this.keys.sprint);
      }

      // Arms sway with walking
      const armSway = Math.sin(this.bobTimer * 0.5) * 0.04;
      this.leftArm.position.y = -0.26 + armSway;
      this.rightArm.position.y = -0.26 - armSway;
      this.leftArm.position.z = -0.42 + Math.cos(this.bobTimer * 0.5) * 0.03;
      this.rightArm.position.z = -0.42 - Math.cos(this.bobTimer * 0.5) * 0.03;
    } else {
      // Idle breathing sway
      const idle = Math.sin(performance.now() * 0.002) * 0.008;
      this.bobTimer = 0;
      this.leftArm.position.y = -0.26 + idle;
      this.rightArm.position.y = -0.26 + idle;
      this.leftArm.position.z = -0.42;
      this.rightArm.position.z = -0.42;
    }
  }

  checkCollision(x, z) {
    const r = this.radius;
    for (const c of this.colliders) {
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  checkInteraction() {
    const targets = [
      { position: this.chair.position, range: 1.55, label: () => 'Sentarse en el PC', action: () => this.startSitting() },
      { position: this.bed.position, range: 1.65, label: () => 'Tumbarse en la cama', action: () => this.lieDown() },
      ...this.interactions
    ];
    const lookX = -Math.sin(this.yaw), lookZ = -Math.cos(this.yaw);
    let bestScore = -Infinity;
    this.target = null;
    for (const target of targets) {
      const dx = target.position.x - this.position.x;
      const dz = target.position.z - this.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > target.range || distance < 0.01) continue;
      const alignment = (dx * lookX + dz * lookZ) / distance;
      if (alignment < 0.55 || !this.hasLineOfSight(target.position)) continue;
      const score = alignment * 2 - distance / target.range;
      if (score > bestScore) {
        bestScore = score;
        this.target = target;
      }
    }
  }

  // A target can be on/in its own furniture collider, but not behind another wall.
  hasLineOfSight(target) {
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    for (const c of this.colliders) {
      if (target.x >= c.minX && target.x <= c.maxX && target.z >= c.minZ && target.z <= c.maxZ) continue;
      let enter = 0, exit = 1;
      for (const [origin, direction, min, max] of [
        [this.position.x, dx, c.minX, c.maxX],
        [this.position.z, dz, c.minZ, c.maxZ]
      ]) {
        if (Math.abs(direction) < 1e-8) {
          if (origin < min || origin > max) { enter = 2; break; }
        } else {
          const a = (min - origin) / direction, b = (max - origin) / direction;
          enter = Math.max(enter, Math.min(a, b));
          exit = Math.min(exit, Math.max(a, b));
        }
      }
      if (enter <= exit && enter < 1 && exit > 0) return false;
    }
    return true;
  }

  updateSittingTransition(delta) {
    this.transTime += delta;
    const t = Math.min(1, this.transTime / this.transDuration);
    // Smooth cubic ease-in-out
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    this.position.lerpVectors(this.transStartPos, this.transEndPos, ease);
    this.yaw = THREE.MathUtils.lerp(this.transStartYaw, this.transEndYaw, ease);
    this.pitch = THREE.MathUtils.lerp(this.transStartPitch, this.transEndPitch, ease);

    // Animate arms onto desk
    this.leftArm.position.y = THREE.MathUtils.lerp(-0.26, -0.28, ease);
    this.rightArm.position.y = THREE.MathUtils.lerp(-0.26, -0.28, ease);
    this.leftArm.position.z = THREE.MathUtils.lerp(-0.42, -0.40, ease);
    this.rightArm.position.z = THREE.MathUtils.lerp(-0.42, -0.40, ease);

    if (t >= 1) {
      this.state = 'SEATED';
      if (this.onSitDown) {
        this.onSitDown();
      }
    }
  }

  updateStandingTransition(delta) {
    this.transTime += delta;
    const t = Math.min(1, this.transTime / this.transDuration);
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    this.position.lerpVectors(this.transStartPos, this.transEndPos, ease);
    this.pitch = THREE.MathUtils.lerp(this.transStartPitch, this.transEndPitch, ease);

    // Arms return to standing posture
    this.leftArm.position.y = THREE.MathUtils.lerp(-0.28, -0.26, ease);
    this.rightArm.position.y = THREE.MathUtils.lerp(-0.28, -0.26, ease);

    if (t >= 1) {
      this.state = 'STANDING';
    }
  }

  updateCameraTransform() {
    let camY = this.position.y;

    if (this.state === 'STANDING') {
      // Apply head bob
      const bobY = Math.sin(this.bobTimer) * this.bobAmount;
      const bobX = Math.cos(this.bobTimer * 0.5) * (this.bobAmount * 0.4);
      camY += bobY;
      this.camera.position.set(this.position.x + bobX, camY, this.position.z);
    } else {
      this.camera.position.set(this.position.x, this.position.y, this.position.z);
    }

    // Set camera rotation via Euler (YXZ order)
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }
}

window.FPSPlayer = FPSPlayer;
