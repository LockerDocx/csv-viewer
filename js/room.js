/**
 * Room Environment Builder for Three.js.
 * Builds the complete 3D bedroom map with all furniture, lighting, and collision bounds.
 */
class RoomBuilder {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.interactiveChair = null;
    this.dynamicScreen = null;
    this.screenLight = null;
    this.deskLight = null;
    this.driveLed = null;
    this.interactiveObjects = [];
    this.companion = null;
  }

  build() {
    this.buildShell();
    this.buildWindow();
    this.buildDeskArea();
    this.buildChair();
    this.buildBedArea();
    this.buildWardrobe();
    this.buildBookshelf();
    this.buildDoor();
    this.buildDecorations();
    this.setupLighting();
    const house = new HouseBuilder(this.scene, this.colliders, this.interactiveObjects);
    house.build();
    this.house = house;
    // Luna: compañera inflable adulta, siempre vestida y con gestos cariñosos
    // aptos para todos los públicos (saludo, abrazo, beso en la mejilla...).
    this.companion = new InflatableCompanion(this.scene);
    this.companion.register(this.interactiveObjects);
    this.colliders.push({
      minX: this.companion.homePosition.x - 0.25,
      maxX: this.companion.homePosition.x + 0.25,
      minZ: this.companion.homePosition.z - 0.25,
      maxZ: this.companion.homePosition.z + 0.25
    });
    this.world = new WorldSimulator(this.scene, {
      ambient: this.ambientLight,
      sun: this.sunLight,
      moon: this.moonLight
    }, this.colliders);

    return {
      colliders: this.colliders,
      chair: this.interactiveChair,
      bed: this.interactiveBed,
      interactions: this.interactiveObjects,
      dynamicScreen: this.dynamicScreen,
      world: this.world,
      companion: this.companion,
      isWindowOpen: () => this.windowOpen,
      house,
      update: (time, delta, playerPos) => this.update(time, delta, playerPos)
    };
  }

  // =========================================================================
  // 1. ROOM SHELL (Walls, Floor, Ceiling, Moldings)
  // =========================================================================
  buildShell() {
    const roomW = 6.8;
    const roomH = 2.9;
    const roomD = 5.6;

    // Floor
    const floorGeo = new THREE.PlaneGeometry(roomW, roomD);
    const floorMat = new THREE.MeshStandardMaterial({
      map: TextureGenerator.createWoodFloorTexture(),
      roughness: 0.45,
      metalness: 0.05
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Ceiling
    const ceilingGeo = new THREE.PlaneGeometry(roomW, roomD);
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0xded8cc,
      roughness: 0.95,
      metalness: 0.0
    });
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = roomH;
    this.scene.add(ceiling);

    // Walls Material
    const wallMat = new THREE.MeshStandardMaterial({
      map: TextureGenerator.createWallTexture(),
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide
    });

    // North Wall (Front wall behind PC desk, Z = -roomD/2)
    const wallNorth = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), wallMat);
    wallNorth.position.set(0, roomH / 2, -roomD / 2);
    wallNorth.receiveShadow = true;
    this.scene.add(wallNorth);

    // South wall has a real opening into the hall.
    const southPiece = (width, height, x, y) => {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMat);
      wall.rotation.y = Math.PI;
      wall.position.set(x, y, roomD / 2);
      wall.receiveShadow = true;
      this.scene.add(wall);
    };
    southPiece(2.6, roomH, -2.1, roomH / 2);
    southPiece(2.6, roomH, 2.1, roomH / 2);
    southPiece(1.6, 0.7, 0, 2.55);

    // East Wall (Right wall, X = +roomW/2)
    const wallEast = new THREE.Mesh(new THREE.PlaneGeometry(roomD, roomH), wallMat);
    wallEast.rotation.y = -Math.PI / 2;
    wallEast.position.set(roomW / 2, roomH / 2, 0);
    wallEast.receiveShadow = true;
    this.scene.add(wallEast);

    // West wall segments leave an actual window opening, rather than a picture on a wall.
    const westPiece = (width, height, z, y) => {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMat);
      wall.rotation.y = Math.PI / 2;
      wall.position.set(-roomW / 2, y, z);
      wall.receiveShadow = true;
      this.scene.add(wall);
    };
    westPiece(2.05, roomH, -1.775, roomH / 2);
    westPiece(1.65, roomH, 1.975, roomH / 2);
    westPiece(1.9, 0.8, 0.2, 0.4);
    westPiece(1.9, 0.6, 0.2, 2.6);

    // Baseboards (Zócalos de madera alrededor de la habitación)
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x3d2616, roughness: 0.6 });
    const addBaseboard = (w, d, x, z, rotY = 0) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), baseMat);
      b.position.set(x, 0.06, z);
      b.rotation.y = rotY;
      this.scene.add(b);
    };
    addBaseboard(roomW, 0.04, 0, -roomD / 2 + 0.02);
    addBaseboard(2.6, 0.04, -2.1, roomD / 2 - 0.02);
    addBaseboard(2.6, 0.04, 2.1, roomD / 2 - 0.02);
    addBaseboard(roomD, 0.04, -roomW / 2 + 0.02, 0, Math.PI / 2);
    addBaseboard(roomD, 0.04, roomW / 2 - 0.02, 0, Math.PI / 2);

    // Crown molding along ceiling
    const moldMat = new THREE.MeshStandardMaterial({ color: 0xede7dd, roughness: 0.8 });
    const addMolding = (w, d, x, z, rotY = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), moldMat);
      m.position.set(x, roomH - 0.04, z);
      m.rotation.y = rotY;
      this.scene.add(m);
    };
    addMolding(roomW, 0.06, 0, -roomD / 2 + 0.03);
    addMolding(roomW, 0.06, 0, roomD / 2 - 0.03);
    addMolding(roomD, 0.06, -roomW / 2 + 0.03, 0, Math.PI / 2);
    addMolding(roomD, 0.06, roomW / 2 - 0.03, 0, Math.PI / 2);

    // Outer Room Colliders (Paredes)
    this.colliders.push({ minX: -roomW / 2, maxX: roomW / 2, minZ: -roomD / 2 - 0.5, maxZ: -roomD / 2 + 0.2 }); // North
    this.colliders.push({ minX: -roomW / 2, maxX: -0.8, minZ: roomD / 2 - 0.08, maxZ: roomD / 2 + 0.08 });
    this.colliders.push({ minX: 0.8, maxX: roomW / 2, minZ: roomD / 2 - 0.08, maxZ: roomD / 2 + 0.08 });
    this.colliders.push({ minX: -roomW / 2 - 0.5, maxX: -roomW / 2 + 0.2, minZ: -roomD / 2, maxZ: roomD / 2 }); // West
    this.colliders.push({ minX: roomW / 2 - 0.2, maxX: roomW / 2 + 0.5, minZ: -roomD / 2, maxZ: roomD / 2 }); // East
  }

  // =========================================================================
  // 2. WINDOW WITH VENETIAN BLINDS & NIGHT SKY VIEW
  // =========================================================================
  buildWindow() {
    const winW = 1.9;
    const winH = 1.5;
    const winX = -3.39;
    const winY = 1.55;
    const winZ = 0.2;

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x66462c, roughness: 0.6 });
    const framePiece = (x, y, z, w, h, d, parent = this.scene) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      mesh.position.set(x, y, z);
      parent.add(mesh);
    };
    for (const z of [winZ - winW / 2, winZ + winW / 2]) {
      framePiece(winX, winY, z, 0.14, winH + 0.14, 0.08);
    }
    for (const y of [winY - winH / 2, winY + winH / 2]) {
      framePiece(winX, y, winZ, 0.14, 0.08, winW);
    }
    framePiece(winX + 0.05, winY - winH / 2 - 0.04, winZ, 0.3, 0.06, winW + 0.2);

    // The view is now the real 3D city built by WorldSimulator beyond the wall.

    const leaf = new THREE.Group();
    leaf.position.set(winX + 0.08, winY, winZ - winW / 2);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH),
      new THREE.MeshStandardMaterial({ color: 0xb7d6e6, transparent: true, opacity: 0.17, roughness: 0.15, side: THREE.DoubleSide }));
    glass.rotation.y = Math.PI / 2;
    glass.position.z = winW / 2;
    leaf.add(glass);
    for (const z of [0, winW]) framePiece(0, 0, z, 0.05, winH, 0.05, leaf);
    for (const y of [-winH / 2, winH / 2]) framePiece(0, y, winW / 2, 0.05, 0.05, winW, leaf);
    this.scene.add(leaf);
    this.windowLeaf = leaf;
    this.windowOpen = true;
    leaf.rotation.y = Math.PI / 3;
    this.interactiveObjects.push({
      position: new THREE.Vector3(-3.25, 1.5, 0.2), range: 1.6,
      isWindow: true,
      label: () => this.windowOpen ? 'Cerrar ventana' : 'Abrir ventana',
      action: () => {
        this.windowOpen = !this.windowOpen;
        if (this.world) this.world.setOpenWindow(this.windowOpen);
        window.RetroAudio.playClickSound();
      }
    });
  }

  // =========================================================================
  // 3. COMPUTER DESK, CRT MONITOR, PC TOWER & ACCESSORIES
  // =========================================================================
  buildDeskArea() {
    const deskGroup = new THREE.Group();
    const deskX = 0;
    const deskY = 0;
    const deskZ = -2.25;

    // Materials
    const deskWoodMat = new THREE.MeshStandardMaterial({ color: 0x4e311a, roughness: 0.45, metalness: 0.08 });
    const beigePlasticMat = new THREE.MeshStandardMaterial({ color: 0xd9d0c1, roughness: 0.55, metalness: 0.05 });
    const darkGrayMat = new THREE.MeshStandardMaterial({ color: 0x222224, roughness: 0.7 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.35, metalness: 0.85 });

    // Tabletop
    const topW = 1.85;
    const topD = 0.90;
    const topH = 0.05;
    const topY = 0.74;
    const tabletop = new THREE.Mesh(new THREE.BoxGeometry(topW, topH, topD), deskWoodMat);
    tabletop.position.set(0, topY, 0);
    tabletop.castShadow = true;
    tabletop.receiveShadow = true;
    deskGroup.add(tabletop);

    // Left support legs
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, topY - 0.02, topD - 0.1), deskWoodMat);
    leftLeg.position.set(-topW / 2 + 0.08, topY / 2, 0);
    deskGroup.add(leftLeg);

    // Right Drawer Cabinet (Cajonera lateral derecha)
    const cabW = 0.46;
    const cabH = topY - 0.02;
    const cabD = topD - 0.1;
    const cabX = topW / 2 - cabW / 2 - 0.04;
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, cabD), deskWoodMat);
    cabinet.position.set(cabX, cabH / 2, 0);
    deskGroup.add(cabinet);

    // 3 Drawer Handles
    for (let d = 0; d < 3; d++) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.025), brassMat);
      handle.position.set(cabX, 0.2 + d * 0.22, cabD / 2 + 0.015);
      deskGroup.add(handle);
    }

    // Modesty Panel (Tablero trasero del escritorio)
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(topW - cabW - 0.2, topY - 0.15, 0.03), deskWoodMat);
    backPanel.position.set(-cabW / 2 - 0.05, topY / 2 + 0.05, -topD / 2 + 0.05);
    deskGroup.add(backPanel);

    // --- CRT MONITOR ---
    const monX = 0;
    const monZ = -0.10;
    const monY = topY + 0.025;

    // Monitor Base and Tilt Swivel Neck
    const monBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.30), beigePlasticMat);
    monBase.position.set(monX, monY + 0.015, monZ);
    deskGroup.add(monBase);

    const monNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.06, 16), beigePlasticMat);
    monNeck.position.set(monX, monY + 0.06, monZ);
    deskGroup.add(monNeck);

    // Monitor Main Bezel Housing
    const monBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.44), beigePlasticMat);
    monBody.position.set(monX, monY + 0.35, monZ - 0.08);
    monBody.castShadow = true;
    deskGroup.add(monBody);

    // CRT Screen Glass (Curved look with dynamic phosphor display)
    this.dynamicScreen = TextureGenerator.createDynamicScreen();
    const screenGeo = new THREE.PlaneGeometry(0.52, 0.39, 12, 10);
    // Add slight convex curvature to screen vertices for authentic CRT look
    const pos = screenGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i);
      const v = pos.getY(i);
      pos.setZ(i, -Math.pow(u, 2) * 0.15 - Math.pow(v, 2) * 0.15 + 0.02);
    }
    screenGeo.computeVertexNormals();

    const screenMat = new THREE.MeshBasicMaterial({
      map: this.dynamicScreen.texture
    });
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(monX, monY + 0.355, monZ + 0.142);
    deskGroup.add(screenMesh);

    // Monitor Front Lower Bezel Bar with Knobs and LEDs
    const monPowerBtn = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.01), darkGrayMat);
    monPowerBtn.position.set(monX + 0.22, monY + 0.13, monZ + 0.145);
    deskGroup.add(monPowerBtn);

    // Green Power LED
    const monLedMat = new THREE.MeshBasicMaterial({ color: 0x51cf66 });
    const monLed = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), monLedMat);
    monLed.position.set(monX + 0.27, monY + 0.13, monZ + 0.146);
    deskGroup.add(monLed);

    // Two Knobs (Brightness & Contrast)
    for (let k = 0; k < 2; k++) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 12), darkGrayMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(monX + 0.12 + k * 0.04, monY + 0.13, monZ + 0.145);
      deskGroup.add(knob);
    }

    // CRT Screen Glow Light
    this.screenLight = new THREE.PointLight(0x38d9a9, 0.55, 2.2);
    this.screenLight.position.set(deskX, topY + 0.45, deskZ + 0.2);
    this.scene.add(this.screenLight);

    // --- MECHANICAL KEYBOARD ---
    const kbW = 0.48;
    const kbD = 0.18;
    const kbH = 0.025;
    const kbMesh = new THREE.Mesh(new THREE.BoxGeometry(kbW, kbH, kbD), beigePlasticMat);
    kbMesh.position.set(monX, topY + 0.038, 0.20);
    kbMesh.rotation.x = 0.06; // Slanted keyboard
    deskGroup.add(kbMesh);

    // Keycaps area
    const keysMat = new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.6 });
    const keysBed = new THREE.Mesh(new THREE.BoxGeometry(kbW - 0.04, 0.01, kbD - 0.04), keysMat);
    keysBed.position.set(monX, topY + 0.052, 0.20);
    keysBed.rotation.x = 0.06;
    deskGroup.add(keysBed);

    // --- MOUSE & MOUSEPAD ---
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9 });
    const mousepad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.005, 0.26), padMat);
    mousepad.position.set(0.42, topY + 0.027, 0.20);
    deskGroup.add(mousepad);

    const mouseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.032, 0.11), beigePlasticMat);
    mouseMesh.position.set(0.42, topY + 0.042, 0.20);
    deskGroup.add(mouseMesh);

    // --- VINTAGE PC TOWER UNIT ---
    const towerW = 0.22;
    const towerH = 0.44;
    const towerD = 0.48;
    const towerX = -0.68;
    const towerZ = -0.12;

    const tower = new THREE.Mesh(new THREE.BoxGeometry(towerW, towerH, towerD), beigePlasticMat);
    tower.position.set(towerX, topY + towerH / 2 + 0.025, towerZ);
    tower.castShadow = true;
    deskGroup.add(tower);

    // 3.5" and 5.25" Drive Bays
    const bayMat = new THREE.MeshStandardMaterial({ color: 0x888277, roughness: 0.7 });
    const bay525 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.01), bayMat);
    bay525.position.set(towerX, topY + towerH - 0.06, towerZ + towerD / 2 + 0.006);
    deskGroup.add(bay525);

    const bay35 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.01), bayMat);
    bay35.position.set(towerX, topY + towerH - 0.13, towerZ + towerD / 2 + 0.006);
    deskGroup.add(bay35);

    // Tower Power & HDD LEDs
    const pwrLed = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), new THREE.MeshBasicMaterial({ color: 0x51cf66 }));
    pwrLed.position.set(towerX - 0.06, topY + towerH - 0.22, towerZ + towerD / 2 + 0.007);
    deskGroup.add(pwrLed);

    this.driveLed = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), new THREE.MeshBasicMaterial({ color: 0xf5a623 }));
    this.driveLed.position.set(towerX - 0.04, topY + towerH - 0.22, towerZ + towerD / 2 + 0.007);
    deskGroup.add(this.driveLed);

    // --- RETRO BANKER'S DESK LAMP ---
    const lampX = 0.68;
    const lampZ = -0.20;
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.025, 18), brassMat);
    lampBase.position.set(lampX, topY + 0.037, lampZ);
    deskGroup.add(lampBase);

    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 12), brassMat);
    lampArm.position.set(lampX, topY + 0.19, lampZ);
    deskGroup.add(lampArm);

    // Emerald Green Glass Shade
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0x0f5132,
      roughness: 0.2,
      metalness: 0.1
    });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.10, 0.20, 16, 1, false, 0, Math.PI), shadeMat);
    shade.rotation.z = Math.PI / 2;
    shade.rotation.y = Math.PI / 2;
    shade.position.set(lampX, topY + 0.36, lampZ);
    deskGroup.add(shade);

    // Warm Banker's Lamp Light
    this.deskLight = new THREE.PointLight(0xffbe6b, 0.85, 3.2);
    this.deskLight.position.set(deskX + lampX, topY + 0.34, deskZ + lampZ + 0.08);
    this.scene.add(this.deskLight);
    this.interactiveObjects.push({
      position: new THREE.Vector3(deskX + lampX, 1, deskZ + lampZ), range: 1.7,
      label: () => this.deskLight.visible ? 'Apagar lámpara del escritorio' : 'Encender lámpara del escritorio',
      action: () => { this.deskLight.visible = !this.deskLight.visible; window.RetroAudio.playClickSound(); }
    });

    // --- DESK MUG & DETAILS ---
    // Coffee Mug
    const mugMat = new THREE.MeshStandardMaterial({ color: 0xf0efe8, roughness: 0.3 });
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.085, 16), mugMat);
    mug.position.set(-0.35, topY + 0.068, 0.22);
    deskGroup.add(mug);

    // Coffee Liquid inside
    const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x2e180c, roughness: 0.2 });
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.036, 16), coffeeMat);
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.set(-0.35, topY + 0.098, 0.22);
    deskGroup.add(coffee);
    let coffeeFull = true;
    this.interactiveObjects.push({
      position: new THREE.Vector3(-0.45, 0.85, -1.95), range: 1.45,
      label: () => coffeeFull ? 'Beber café' : 'Preparar otro café',
      action: () => {
        coffeeFull = !coffeeFull;
        coffee.visible = coffeeFull;
        window.RetroAudio.playClickSound();
        if (window.retroNotify) window.retroNotify(coffeeFull ? 'Una taza de café recién preparada' : 'Disfrutas del café caliente');
      }
    });

    // Sticky Note Pad
    const padYellowMat = new THREE.MeshStandardMaterial({ color: 0xfff566, roughness: 0.8 });
    const stickPad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.08), padYellowMat);
    stickPad.rotation.y = 0.25;
    stickPad.position.set(-0.46, topY + 0.031, 0.08);
    deskGroup.add(stickPad);

    // Position whole desk in room
    deskGroup.position.set(deskX, deskY, deskZ);
    this.scene.add(deskGroup);

    // Desk Collider
    this.colliders.push({
      minX: deskX - topW / 2 - 0.1,
      maxX: deskX + topW / 2 + 0.1,
      minZ: deskZ - topD / 2 - 0.1,
      maxZ: deskZ + topD / 2 + 0.1
    });

    // Trash Can next to desk
    const trashMat = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.4, wireframe: false });
    const trash = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.32, 16, 1, true), trashMat);
    trash.position.set(-1.18, 0.16, deskZ + 0.1);
    this.scene.add(trash);

    // Crumpled papers in trash
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xeeece8, roughness: 0.9 });
    for (let p = 0; p < 4; p++) {
      const paper = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04 + Math.random() * 0.02), paperMat);
      paper.position.set(-1.18 + (Math.random() - 0.5) * 0.1, 0.08 + p * 0.05, deskZ + 0.1 + (Math.random() - 0.5) * 0.1);
      this.scene.add(paper);
    }
  }

  // =========================================================================
  // 4. RETRO ERGONOMIC OFFICE SWIVEL CHAIR (Interactive Sit Target)
  // =========================================================================
  buildChair() {
    const chairGroup = new THREE.Group();
    const chairX = 0;
    const chairY = 0;
    const chairZ = -1.42;

    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.85 });
    const plasticBlackMat = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.7 });

    // 5-Star Wheeled Base
    const baseHub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), chromeMat);
    baseHub.position.y = 0.09;
    chairGroup.add(baseHub);

    for (let leg = 0; leg < 5; leg++) {
      const angle = (leg / 5) * Math.PI * 2;
      const legArm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.26), chromeMat);
      legArm.position.set(Math.sin(angle) * 0.13, 0.08, Math.cos(angle) * 0.13);
      legArm.rotation.y = angle;
      chairGroup.add(legArm);

      // Caster wheels
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 8), plasticBlackMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(Math.sin(angle) * 0.25, 0.035, Math.cos(angle) * 0.25);
      chairGroup.add(wheel);
    }

    // Central Hydraulic Column
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.32, 16), chromeMat);
    piston.position.y = 0.26;
    chairGroup.add(piston);

    // Seat Cushion
    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.46), cushionMat);
    seatCushion.position.set(0, 0.44, 0);
    seatCushion.castShadow = true;
    chairGroup.add(seatCushion);

    // Backrest Support Spine
    const backSpine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.03), plasticBlackMat);
    backSpine.position.set(0, 0.65, 0.22);
    chairGroup.add(backSpine);

    // Curved Ergonomic Backrest Cushion
    const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.06), cushionMat);
    backCushion.position.set(0, 0.74, 0.20);
    backCushion.rotation.x = -0.08;
    backCushion.castShadow = true;
    chairGroup.add(backCushion);

    // Left and Right Armrests
    [-0.26, 0.26].forEach(ax => {
      const armPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.20, 8), plasticBlackMat);
      armPost.position.set(ax, 0.54, 0);
      chairGroup.add(armPost);

      const armPad = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.26), plasticBlackMat);
      armPad.position.set(ax, 0.64, 0);
      chairGroup.add(armPad);
    });

    chairGroup.position.set(chairX, chairY, chairZ);
    // Face towards desk (-Z)
    chairGroup.rotation.y = Math.PI;
    this.scene.add(chairGroup);

    // Interactive chair definition
    this.interactiveChair = {
      mesh: chairGroup,
      position: new THREE.Vector3(chairX, chairY, chairZ),
      // Position where the player sits (camera height ~1.12m above floor)
      sitCameraPos: new THREE.Vector3(chairX, 1.12, chairZ + 0.05),
      // Look directly at CRT monitor center
      sitLookTarget: new THREE.Vector3(chairX, 1.08, -2.25),
      // Position to stand up to
      standCameraPos: new THREE.Vector3(chairX, 1.70, chairZ + 0.75)
    };
  }

  // =========================================================================
  // 5. BED & BEDSIDE NIGHTSTAND
  // =========================================================================
  buildBedArea() {
    const bedX = 2.05;
    const bedZ = 1.25;
    const bedGroup = new THREE.Group();

    const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.5 });
    const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf5f3ee, roughness: 0.9 });
    const quiltMat = new THREE.MeshStandardMaterial({ color: 0x243b55, roughness: 0.8 }); // navy duvet
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });

    // Bed Frame
    const frameW = 1.5;
    const frameD = 2.15;
    const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.22, frameD), woodDarkMat);
    frameMesh.position.set(0, 0.18, 0);
    bedGroup.add(frameMesh);

    // Headboard
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.95, 0.08), woodDarkMat);
    headboard.position.set(0, 0.56, frameD / 2 - 0.04);
    bedGroup.add(headboard);

    // Footboard
    const footboard = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.48, 0.06), woodDarkMat);
    footboard.position.set(0, 0.32, -frameD / 2 + 0.03);
    bedGroup.add(footboard);

    // Mattress
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.08, 0.26, frameD - 0.14), mattressMat);
    mattress.position.set(0, 0.38, -0.02);
    bedGroup.add(mattress);

    // Navy Quilt/Blanket covering lower 70% of bed
    const quilt = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.04, 0.28, frameD * 0.68), quiltMat);
    quilt.position.set(0, 0.39, -0.28);
    bedGroup.add(quilt);

    // Two Fluffy Pillows
    [-0.34, 0.34].forEach(px => {
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.12, 0.36), pillowMat);
      pillow.position.set(px, 0.53, frameD / 2 - 0.32);
      pillow.rotation.x = 0.15;
      bedGroup.add(pillow);
    });

    bedGroup.position.set(bedX, 0, bedZ);
    this.scene.add(bedGroup);
    this.interactiveBed = {
      position: new THREE.Vector3(bedX - 0.5, 0, bedZ),
      lieCameraPos: new THREE.Vector3(bedX - 0.3, 0.76, bedZ + 0.65)
    };

    // Bed Collider
    this.colliders.push({
      minX: bedX - frameW / 2 - 0.1,
      maxX: bedX + frameW / 2 + 0.1,
      minZ: bedZ - frameD / 2 - 0.1,
      maxZ: bedZ + frameD / 2 + 0.1
    });

    // --- BEDSIDE NIGHTSTAND ---
    const standX = 0.95;
    const standZ = 2.45;
    const standW = 0.52;
    const standH = 0.58;
    const standD = 0.48;

    const stand = new THREE.Mesh(new THREE.BoxGeometry(standW, standH, standD), woodDarkMat);
    stand.position.set(standX, standH / 2, standZ);
    this.scene.add(stand);

    // Digital Alarm Clock on nightstand
    const clockMat = new THREE.MeshBasicMaterial({ map: TextureGenerator.createAlarmClockTexture() });
    const clock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.08), clockMat);
    clock.position.set(standX, standH + 0.045, standZ);
    clock.rotation.y = -0.35;
    this.scene.add(clock);

    // Small nightstand reading lamp
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xeed9c4, roughness: 0.8 });
    const nightLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 12), woodDarkMat);
    nightLampBase.position.set(standX + 0.12, standH + 0.01, standZ - 0.08);
    this.scene.add(nightLampBase);

    const nightLampShade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 16, 1, true), lampMat);
    nightLampShade.position.set(standX + 0.12, standH + 0.16, standZ - 0.08);
    this.scene.add(nightLampShade);

    // Night lamp subtle point light
    const nightLight = new THREE.PointLight(0xff9944, 0.35, 1.8);
    nightLight.position.set(standX + 0.12, standH + 0.15, standZ - 0.08);
    this.scene.add(nightLight);
    this.interactiveObjects.push({
      position: new THREE.Vector3(standX, 0.7, standZ), range: 1.5,
      label: () => nightLight.visible ? 'Apagar lámpara de noche' : 'Encender lámpara de noche',
      action: () => { nightLight.visible = !nightLight.visible; window.RetroAudio.playClickSound(); }
    });

    // Nightstand Collider
    this.colliders.push({
      minX: standX - standW / 2 - 0.1,
      maxX: standX + standW / 2 + 0.1,
      minZ: standZ - standD / 2 - 0.1,
      maxZ: standZ + standD / 2 + 0.1
    });
  }

  // =========================================================================
  // 6. WARDROBE / CLOSET
  // =========================================================================
  buildWardrobe() {
    const wardX = 3.08;
    const wardZ = -1.1;
    const wardW = 0.58;
    const wardH = 2.30;
    const wardD = 1.25;

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x422a18, roughness: 0.5 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.8 });

    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(wardW, wardH, wardD), woodMat);
    wardrobe.position.set(wardX, wardH / 2, wardZ);
    wardrobe.castShadow = true;
    this.scene.add(wardrobe);

    // Door bevel divide & handles
    [-0.15, 0.15].forEach(dz => {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), brassMat);
      handle.position.set(wardX - wardW / 2 - 0.015, 1.15, wardZ + dz);
      this.scene.add(handle);
    });

    this.colliders.push({
      minX: wardX - wardW / 2 - 0.1,
      maxX: wardX + wardW / 2 + 0.2,
      minZ: wardZ - wardD / 2 - 0.1,
      maxZ: wardZ + wardD / 2 + 0.1
    });
  }

  // =========================================================================
  // 7. BOOKSHELF WITH BOOKS & PLANT
  // =========================================================================
  buildBookshelf() {
    const shelfX = -1.60;
    const shelfZ = 2.58;
    const shelfW = 1.30;
    const shelfH = 2.05;
    const shelfD = 0.38;

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.55 });
    const shelfGroup = new THREE.Group();

    // Side panels & Top & Bottom & Back
    const back = new THREE.Mesh(new THREE.BoxGeometry(shelfW, shelfH, 0.03), woodMat);
    back.position.set(0, shelfH / 2, 0.17);
    shelfGroup.add(back);

    [-shelfW / 2 + 0.02, shelfW / 2 - 0.02].forEach(sx => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, shelfH, shelfD), woodMat);
      side.position.set(sx, shelfH / 2, 0);
      shelfGroup.add(side);
    });

    // 4 Horizontal Shelves
    const shelfTiers = [0.1, 0.6, 1.1, 1.6, 2.0];
    shelfTiers.forEach(sy => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(shelfW - 0.04, 0.035, shelfD), woodMat);
      plank.position.set(0, sy, 0);
      shelfGroup.add(plank);
    });

    // Books on shelves
    const bookColors = [0x8b1e1e, 0x1b4372, 0x225533, 0xd4a017, 0x2a2a2a, 0x6a2c70];
    const placeBooksOnShelf = (sy, count) => {
      let bx = -shelfW / 2 + 0.08;
      for (let b = 0; b < count; b++) {
        const bw = 0.035 + Math.random() * 0.025;
        const bh = 0.22 + Math.random() * 0.08;
        const bd = 0.22;
        const bMat = new THREE.MeshStandardMaterial({
          color: bookColors[b % bookColors.length],
          roughness: 0.7
        });
        const book = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
        book.position.set(bx + bw / 2, sy + bh / 2 + 0.018, 0.02);
        shelfGroup.add(book);
        bx += bw + 0.005;
      }
    };

    placeBooksOnShelf(0.12, 14);
    placeBooksOnShelf(0.62, 12);
    placeBooksOnShelf(1.12, 15);

    // Decorative potted succulent on shelf tier 1.6
    const potMat = new THREE.MeshStandardMaterial({ color: 0xd97443, roughness: 0.6 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.09, 12), potMat);
    pot.position.set(0.2, 1.6 + 0.045 + 0.018, 0);
    shelfGroup.add(pot);

    const plantMat = new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.7 });
    for (let l = 0; l < 6; l++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), plantMat);
      const la = (l / 6) * Math.PI * 2;
      leaf.position.set(0.2 + Math.cos(la) * 0.035, 1.6 + 0.11, Math.sin(la) * 0.035);
      leaf.scale.set(0.8, 1.4, 0.8);
      shelfGroup.add(leaf);
    }

    shelfGroup.position.set(shelfX, 0, shelfZ);
    this.scene.add(shelfGroup);

    this.colliders.push({
      minX: shelfX - shelfW / 2 - 0.1,
      maxX: shelfX + shelfW / 2 + 0.1,
      minZ: shelfZ - shelfD / 2 - 0.1,
      maxZ: shelfZ + shelfD / 2 + 0.2
    });
  }

  // =========================================================================
  // 8. BEDROOM DOOR
  // =========================================================================
  buildDoor() {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xede7dd, roughness: 0.7 });
    for (const x of [-0.81, 0.81]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.2, 0.16), frameMat);
      jamb.position.set(x, 1.1, 2.8);
      this.scene.add(jamb);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.1, 0.16), frameMat);
    lintel.position.set(0, 2.2, 2.8);
    this.scene.add(lintel);
  }

  // =========================================================================
  // 9. WALL DECORATIONS & POSTERS & RUG
  // =========================================================================
  buildDecorations() {
    // Floor Carpet / Rug in center of room
    const rugGeo = new THREE.PlaneGeometry(2.4, 1.8);
    const rugMat = new THREE.MeshStandardMaterial({
      map: TextureGenerator.createRugTexture(),
      roughness: 0.92
    });
    const rug = new THREE.Mesh(rugGeo, rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-0.15, 0.008, 0.2);
    this.scene.add(rug);

    // Cyber Synthwave Poster (Above Bed on East Wall)
    const cyberPosterGeo = new THREE.PlaneGeometry(0.85, 1.20);
    const cyberPosterMat = new THREE.MeshStandardMaterial({
      map: TextureGenerator.createPosterCyberTexture(),
      roughness: 0.4
    });
    const cyberPoster = new THREE.Mesh(cyberPosterGeo, cyberPosterMat);
    cyberPoster.rotation.y = -Math.PI / 2;
    cyberPoster.position.set(3.38, 1.70, 1.15);
    this.scene.add(cyberPoster);

    // Hardware Architecture Schematic Poster (Above Desk on North Wall)
    const hwPosterGeo = new THREE.PlaneGeometry(0.9, 1.25);
    const hwPosterMat = new THREE.MeshStandardMaterial({
      map: TextureGenerator.createPosterHardwareTexture(),
      roughness: 0.45
    });
    const hwPoster = new THREE.Mesh(hwPosterGeo, hwPosterMat);
    hwPoster.position.set(1.45, 1.80, -2.78);
    this.scene.add(hwPoster);

    // Cork Bulletin Board (Left Wall near Desk)
    const corkGeo = new THREE.PlaneGeometry(1.20, 0.85);
    const corkMat = new THREE.MeshStandardMaterial({
      map: TextureGenerator.createCorkboardTexture(),
      roughness: 0.9
    });
    const corkboard = new THREE.Mesh(corkGeo, corkMat);
    corkboard.rotation.y = Math.PI / 2;
    corkboard.position.set(-3.38, 1.70, -1.35);
    this.scene.add(corkboard);

    // Wooden Frame for corkboard
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3d2716, roughness: 0.6 });
    const cFrame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.90, 1.26), frameMat);
    cFrame.position.set(-3.37, 1.70, -1.35);
    this.scene.add(cFrame);
  }

  // =========================================================================
  // 10. LIGHTING RIG
  // =========================================================================
  setupLighting() {
    // Soft Ambient Light (vintage warm nighttime interior)
    const ambientLight = new THREE.AmbientLight(0x524840, 0.65);
    this.ambientLight = ambientLight;
    this.scene.add(ambientLight);

    // Ceiling Hanging Lamp Fixture in center of room
    const ceilingFixture = new THREE.Group();
    const fixtureBrassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.3 });
    const fixtureStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 12), fixtureBrassMat);
    fixtureStem.position.y = 2.9 - 0.125;
    ceilingFixture.add(fixtureStem);

    const shadeGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfff8ee,
      roughness: 0.3,
      emissive: 0xffe8c2,
      emissiveIntensity: 0.4
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), shadeGlassMat);
    globe.position.y = 2.9 - 0.28;
    ceilingFixture.add(globe);
    this.scene.add(ceilingFixture);

    // Ceiling Main Warm Light
    const ceilingLight = new THREE.PointLight(0xffeedd, 0.85, 7.5);
    ceilingLight.position.set(0, 2.6, 0);
    this.scene.add(ceilingLight);

    // Cool Moonlight through window
    const moonLight = new THREE.DirectionalLight(0x7ea3cc, 0.45);
    this.moonLight = moonLight;
    moonLight.position.set(-5, 3.5, 0.2);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    moonLight.shadow.camera.left = -8;
    moonLight.shadow.camera.right = 8;
    moonLight.shadow.camera.top = 8;
    moonLight.shadow.camera.bottom = -8;
    moonLight.shadow.bias = -0.0005;
    moonLight.target.position.set(0, 0.5, 0.2);
    this.scene.add(moonLight);
    this.scene.add(moonLight.target);

    // Daylight sun (driven by the day/night cycle in WorldSimulator).
    const sunLight = new THREE.DirectionalLight(0xfff3e0, 0.0);
    sunLight.position.set(8, 10, 6);
    this.sunLight = sunLight;
    this.scene.add(sunLight);
  }

  update(time, delta = 0, playerPos = null) {
    if (this.windowLeaf) {
      const target = this.windowOpen ? Math.PI / 3 : 0;
      this.windowLeaf.rotation.y += (target - this.windowLeaf.rotation.y) * (1 - Math.exp(-4 * delta));
    }
    if (this.dynamicScreen) {
      this.dynamicScreen.update(time);
    }
    // Subtle CRT monitor glow pulsation
    if (this.screenLight) {
      this.screenLight.intensity = 0.50 + Math.sin(time * 5) * 0.04;
    }
    // Random HDD activity LED flicker
    if (this.driveLed) {
      const active = Math.random() > 0.82;
      this.driveLed.material.color.setHex(active ? 0xffb74d : 0x4a2e05);
    }
    if (this.house) this.house.update(delta);
    if (this.companion) this.companion.update(delta);
    if (this.world) this.world.update(delta, playerPos);
  }
}

window.RoomBuilder = RoomBuilder;
