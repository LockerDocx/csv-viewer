/** The rooms beyond the bedroom. Dimensions and collision boxes use world coordinates. */
class HouseBuilder {
  constructor(scene, colliders, interactions) {
    this.scene = scene;
    this.colliders = colliders;
    this.interactions = interactions;
    this.materials = {
      wall: new THREE.MeshStandardMaterial({ color: 0xc6bbaa, roughness: 0.95 }),
      trim: new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.8 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x60422e, roughness: 0.7 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x292d30, roughness: 0.7 }),
      fabric: new THREE.MeshStandardMaterial({ color: 0x69766e, roughness: 1 }),
      white: new THREE.MeshStandardMaterial({ color: 0xe9e5da, roughness: 0.65 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xa7aaa6, metalness: 0.75, roughness: 0.3 })
    };
    // Household simulation state shared by kitchen, bathroom and living room.
    this.sim = {
      carrying: null,                                   // {name, cooked}
      pan: { content: null, cooking: false, elapsed: 0 },
      plate: { held: false, content: null },
      toilet: { lidOpen: false, dirty: false },
      showering: false,
      tv: { on: false, channel: 0 }
    };
    this.tweens = [];
    this.activity = null;
    this.onActivityStart = null;
    this.sim.plate.dirty = false;
    this.sim.handsClean = false;
    this.sim.plantWatered = false;
    this.channels = [
      { name: 'Telenoticias 24h', sky: '#12233d', accent: '#e8b23a' },
      { name: 'Deportes: Liga', sky: '#1d3a1f', accent: '#7ddc6a' },
      { name: 'Cine Clásico', sky: '#2b1420', accent: '#d08098' },
      { name: 'Documental: Océanos', sky: '#0d2c44', accent: '#7cc7e8' },
      { name: 'Música Retro', sky: '#26103d', accent: '#b48ae8' }
    ];
    this.notify = (message) => {
      if (typeof window.retroNotify === 'function') window.retroNotify(message);
    };
  }

  // Retarget from the current pose: reversing a hinge never snaps it back.
  tween(object, axis, end, duration = 0.75) {
    this.tweens = this.tweens.filter(t => t.object !== object || t.axis !== axis);
    this.tweens.push({ object, axis, start: object[axis], end, duration, elapsed: 0 });
  }

  runActivity(label, duration, pose, complete, animate = () => {}) {
    if (this.activity) return false;
    if (this.onActivityStart && !this.onActivityStart(duration, pose)) return false;
    this.activity = { label, duration, pose, elapsed: 0, complete, animate };
    return true;
  }

  box(x, y, z, w, h, d, material, parent = this.scene) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  obstacle(x, z, w, d) {
    this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  wall(x, z, w, d) {
    this.box(x, 1.45, z, w, 2.9, d, this.materials.wall);
    this.obstacle(x, z, w, d);
  }

  interaction(x, z, range, label, action) {
    this.interactions.push({ position: new THREE.Vector3(x, 1, z), range, label, action });
  }

  light(x, z, color = 0xffdfb0) {
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff5db, emissive: 0xffd99f, emissiveIntensity: 0.5 }));
    globe.position.set(x, 2.69, z);
    this.scene.add(globe);
    this.box(x, 2.82, z, 0.035, 0.16, 0.035, this.materials.metal);
    const light = new THREE.PointLight(color, 0.85, 7);
    light.position.set(x, 2.55, z);
    this.scene.add(light);
    return { light, globe };
  }

  build() {
    const m = this.materials;
    const floorMat = new THREE.MeshStandardMaterial({ map: TextureGenerator.createWoodFloorTexture(), roughness: 0.7 });
    this.box(0, -0.06, 7.8, 6.8, 0.12, 10, floorMat);
    const tileMat = new THREE.MeshStandardMaterial({ map: TextureGenerator.createTileTexture(), roughness: 0.75 });
    this.box(5.1, -0.06, 10.5, 3.4, 0.12, 4.6, tileMat);
    this.box(0, 2.96, 7.8, 6.8, 0.12, 10, m.trim);
    this.box(5.1, 2.96, 10.5, 3.4, 0.12, 4.6, m.trim);

    // Continuous exterior walls, with an open doorway into the bathroom.
    this.wall(-3.4, 7.8, 0.12, 10);
    this.wall(3.4, 6.05, 0.12, 6.5);
    this.wall(3.4, 11.85, 0.12, 1.9);
    this.box(3.4, 2.55, 10.1, 0.12, 0.7, 1.6, m.wall);
    this.wall(0, 12.8, 6.8, 0.12);
    this.wall(5.1, 8.2, 3.4, 0.12);
    this.wall(6.8, 10.5, 0.12, 4.6);
    this.wall(5.1, 12.8, 3.4, 0.12);

    // Wide opening separates living room and kitchen without blocking circulation.
    this.wall(-2.7, 8.2, 1.4, 0.12);
    this.wall(2.7, 8.2, 1.4, 0.12);
    this.box(0, 2.55, 8.2, 4, 0.7, 0.12, m.wall);
    for (const x of [-2, 2]) this.box(x, 1.1, 8.2, 0.08, 2.2, 0.16, m.trim);
    this.box(0, 2.2, 8.2, 4.08, 0.1, 0.16, m.trim);
    for (const z of [9.3, 10.9]) this.box(3.4, 1.1, z, 0.16, 2.2, 0.08, m.trim);
    this.box(3.4, 2.2, 10.1, 0.16, 0.1, 1.68, m.trim);

    this.buildEntrance();
    this.buildLivingRoom();
    this.buildKitchen();
    this.buildBathroom();
    this.light(0, 4);
    const living = this.light(0, 6.4);
    const kitchen = this.light(0, 10.4);
    const bathroom = this.light(5.1, 10.5, 0xe4edff);
    const toggle = (fixture) => {
      fixture.light.visible = !fixture.light.visible;
      fixture.globe.material.emissiveIntensity = fixture.light.visible ? 0.5 : 0;
      window.RetroAudio.playClickSound();
    };
    this.interaction(2.15, 8.1, 1.45, () => living.light.visible ? 'Apagar luz del salón' : 'Encender luz del salón', () => toggle(living));
    this.interaction(-2.15, 8.3, 1.45, () => kitchen.light.visible ? 'Apagar luz de la cocina' : 'Encender luz de la cocina', () => toggle(kitchen));
    this.interaction(3.5, 9.05, 1.3, () => bathroom.light.visible ? 'Apagar luz del baño' : 'Encender luz del baño', () => toggle(bathroom));
    for (const [x, z] of [[2.15, 8.11], [-2.15, 8.29]]) {
      this.box(x, 1.25, z, 0.12, 0.16, 0.04, m.trim);
    }
    this.box(3.49, 1.25, 9.05, 0.04, 0.16, 0.12, m.trim);
  }

  buildEntrance() {
    const m = this.materials;
    // Skirting, a narrow console, framed print and a bowl in the entrance.
    this.box(-3.31, 0.08, 7.8, 0.06, 0.16, 9.8, m.trim);
    this.box(3.31, 0.08, 6.05, 0.06, 0.16, 6.35, m.trim);
    this.box(-2.85, 0.72, 3.8, 0.65, 0.06, 1.25, m.wood);
    for (const z of [3.3, 4.3]) this.box(-2.85, 0.36, z, 0.07, 0.72, 0.07, m.wood);
    this.obstacle(-2.85, 3.8, 0.65, 1.25);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.08, 16), m.white);
    bowl.position.set(-2.8, 0.79, 3.8);
    this.scene.add(bowl);
    this.box(-3.31, 1.7, 3.8, 0.07, 0.9, 0.75, m.wood);
    const print = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.8),
      new THREE.MeshStandardMaterial({ map: TextureGenerator.createPosterHardwareTexture(), roughness: 0.7 }));
    print.rotation.y = Math.PI / 2;
    print.position.set(-3.26, 1.7, 3.8);
    this.scene.add(print);
  }

  buildLivingRoom() {
    const m = this.materials;
    // Sofa against the west wall, with cushions and legs.
    this.box(-2.65, 0.35, 6.1, 1.15, 0.45, 2.1, m.fabric);
    this.box(-3.08, 0.72, 6.1, 0.3, 0.65, 2.1, m.fabric);
    for (const z of [5.18, 7.02]) this.box(-2.62, 0.58, z, 1.05, 0.45, 0.24, m.fabric);
    for (const z of [5.55, 6.2, 6.85]) this.box(-2.63, 0.62, z, 0.42, 0.35, 0.55, m.fabric);
    this.obstacle(-2.65, 6.1, 1.15, 2.1);
    // Low coffee table and a book.
    this.box(-0.8, 0.45, 6.1, 0.9, 0.08, 1.15, m.wood);
    for (const x of [-1.15, -0.45]) for (const z of [5.65, 6.55]) this.box(x, 0.22, z, 0.06, 0.44, 0.06, m.wood);
    this.box(-0.8, 0.51, 6.15, 0.25, 0.035, 0.32, m.white);
    const cover = new THREE.Group();
    cover.position.set(-0.925, 0.53, 6.15);
    this.box(0.125, 0, 0, 0.25, 0.012, 0.33, m.dark, cover);
    this.scene.add(cover);
    let bookOpen = false;
    this.interaction(-0.8, 6.15, 1.45, () => bookOpen ? 'Cerrar el libro' : 'Abrir y leer el libro', () => {
      bookOpen = !bookOpen;
      this.tween(cover.rotation, 'z', bookOpen ? 2.9 : 0, 0.9);
      window.RetroAudio.playClickSound();
      if (bookOpen) this.notify('Diario de casa: «La ciudad sigue despierta. Mañana regaré las plantas.»');
    });
    this.obstacle(-0.8, 6.1, 0.9, 1.15);
    // TV cabinet and multi-channel screen facing the sofa.
    this.box(2.9, 0.35, 6.2, 0.7, 0.7, 1.8, m.wood);
    this.obstacle(2.9, 6.2, 0.7, 1.8);
    this.box(2.96, 1.2, 6.2, 0.12, 0.9, 1.45, m.dark);
    this.tvCanvas = null;
    this.tvTexture = null;
    if (typeof document !== 'undefined' && document.createElement) {
      this.tvCanvas = document.createElement('canvas');
      this.tvCanvas.width = 320; this.tvCanvas.height = 200;
      if (THREE.CanvasTexture) {
        this.tvTexture = new THREE.CanvasTexture(this.tvCanvas);
      }
    }
    this.screenMat = new THREE.MeshBasicMaterial({ color: 0x151c20 });
    if (this.tvTexture) this.screenMat.map = this.tvTexture;
    this.box(2.89, 1.2, 6.2, 0.015, 0.76, 1.3, this.screenMat);
    this.interaction(2.8, 6.2, 1.55, () => this.sim.tv.on ? 'Apagar televisor' : 'Encender televisor', () => {
      this.sim.tv.on = !this.sim.tv.on;
      if (this.sim.tv.on) { this.drawChannel(this.sim.tv.channel); this.notify(`TV encendida: ${this.channels[this.sim.tv.channel].name}`); }
      this.screenMat.color.setHex(this.sim.tv.on ? 0xffffff : 0x151c20);
      window.RetroAudio.playClickSound();
    });
    this.interactions.push({
      position: new THREE.Vector3(2.8, 1, 5.4), range: 1.55, multiState: true,
      label: () => this.sim.tv.on ? `Cambiar canal (${this.channels[this.sim.tv.channel].name})` : 'Encender televisor para ver programas',
      action: () => {
        if (!this.sim.tv.on) { this.notify('Enciende primero el televisor'); return; }
        this.sim.tv.channel = (this.sim.tv.channel + 1) % this.channels.length;
        this.drawChannel(this.sim.tv.channel);
        this.notify(`Canal: ${this.channels[this.sim.tv.channel].name}`);
        window.RetroAudio.playClickSound();
      }
    });
    // Rug and a potted plant.
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.7), new THREE.MeshStandardMaterial({ map: TextureGenerator.createRugTexture(), roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-0.7, 0.01, 6.1);
    this.scene.add(rug);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.35, 12), m.wood);
    pot.position.set(2.85, 0.18, 4.1);
    this.scene.add(pot);
    const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), new THREE.MeshStandardMaterial({ color: 0x466345, roughness: 1 }));
    foliage.position.set(2.85, 0.7, 4.1);
    this.scene.add(foliage);
    this.obstacle(2.85, 4.1, 0.4, 0.4);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.015, 12),
      new THREE.MeshStandardMaterial({ color: 0x795238, roughness: 1 }));
    soil.position.set(2.85, 0.35, 4.1);
    this.scene.add(soil);
    const can = new THREE.Group();
    can.position.set(2.8, 0.18, 4.65);
    this.box(0, 0, 0, 0.22, 0.25, 0.18, m.metal, can);
    this.box(0, 0.05, -0.19, 0.05, 0.05, 0.28, m.metal, can);
    this.scene.add(can);
    const stream = this.box(2.85, 0.57, 4.1, 0.016, 0.4, 0.016,
      new THREE.MeshBasicMaterial({ color: 0x9acddd, transparent: true, opacity: 0.65 }));
    stream.visible = false;
    this.interactions.push({
      position: new THREE.Vector3(2.85, 1, 4.1), range: 1.45, multiState: true,
      label: () => this.sim.plantWatered ? 'La tierra sigue húmeda' : 'Regar la planta con la regadera',
      action: () => {
        if (this.sim.plantWatered) { this.notify('La planta ya tiene suficiente agua'); return; }
        this.runActivity('Regando la planta', 3, 'pour', () => {
          this.sim.plantWatered = true;
          soil.material.color.setHex(0x35281f);
          this.notify('Planta regada: la tierra está húmeda');
        }, t => {
          const lift = Math.sin(Math.PI * t);
          can.position.y = 0.18 + lift * 0.7;
          can.rotation.x = -lift * 0.55;
          stream.visible = t > 0.25 && t < 0.75;
        });
      }
    });
  }

  buildKitchen() {
    const m = this.materials;
    // Counter and cupboards on the back wall, leaving a clear path to the bathroom.
    this.box(-0.8, 0.45, 12.35, 3.2, 0.9, 0.75, m.wood);
    this.box(-0.8, 0.93, 12.35, 3.25, 0.06, 0.8, m.white);
    this.obstacle(-0.8, 12.35, 3.2, 0.75);
    for (const x of [-2, -1.2, -0.4, 0.4]) {
      this.box(x, 0.56, 11.96, 0.7, 0.5, 0.025, m.wood);
      this.box(x, 0.72, 11.94, 0.22, 0.025, 0.03, m.metal);
      this.box(x, 2.15, 12.53, 0.7, 0.65, 0.35, m.wood);
    }
    // Sink and running-water toggle.
    this.box(-1.2, 0.965, 12.27, 0.75, 0.025, 0.48, m.metal);
    this.box(-1.2, 1.12, 12.55, 0.04, 0.32, 0.04, m.metal);
    this.box(-1.2, 1.27, 12.44, 0.04, 0.04, 0.24, m.metal);
    const water = this.box(-1.2, 1.11, 12.35, 0.025, 0.28, 0.025, new THREE.MeshBasicMaterial({ color: 0x86cde3, transparent: true, opacity: 0.7 }));
    water.visible = false;
    this.sinkWater = water;
    this.interaction(-1.2, 12.2, 1.55, () => water.visible ? 'Cerrar grifo' : 'Abrir grifo', () => { water.visible = !water.visible; window.RetroAudio.playClickSound(); });
    const addSinkAction = (x, label, action) => this.interactions.push({
      position: new THREE.Vector3(x, 1, 11.95), range: 1.55, multiState: true, label, action
    });
    this.box(-1.65, 1.02, 12.15, 0.09, 0.13, 0.09, m.white); // soap dispenser
    addSinkAction(-1.65, () => 'Lavarse las manos', () => {
      if (!water.visible) { this.notify('Abre primero el grifo'); return; }
      if (this.sim.carrying || this.sim.plate.held) { this.notify('Deja lo que llevas para lavarte las manos'); return; }
      this.runActivity('Lavándote las manos', 3, 'wash', () => {
        this.sim.handsClean = true;
        this.notify('Manos limpias');
      });
    });
    addSinkAction(-0.8, () => 'Lavar el plato usado', () => {
      if (!water.visible) { this.notify('Abre primero el grifo'); return; }
      if (!this.sim.plate.held || !this.sim.plate.dirty || this.sim.plate.content || this.sim.carrying) {
        this.notify('Trae el plato vacío y sucio en las manos, sin otra comida'); return;
      }
      this.runActivity('Lavando el plato', 3.2, 'wash', () => {
        this.sim.plate.dirty = false;
        this.notify('Plato limpio, listo para otra comida');
      });
    });
    // Stove with four burners.
    this.box(0.1, 0.97, 12.3, 0.7, 0.035, 0.55, m.dark);
    for (const x of [-0.08, 0.28]) for (const z of [12.16, 12.43]) {
      const burner = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 20), m.metal);
      burner.rotation.x = Math.PI / 2;
      burner.position.set(x, 0.995, z);
      this.scene.add(burner);
    }
    // Fridge with a hinged door that opens without blocking the player,
    // and real food inside that can be taken out and carried.
    this.box(-2.95, 0.9, 12.23, 0.75, 1.8, 0.08, m.white);
    for (const x of [-3.29, -2.61]) this.box(x, 0.9, 11.85, 0.07, 1.8, 0.85, m.white);
    for (const y of [0.05, 0.62, 1.18, 1.75]) this.box(-2.95, y, 11.85, 0.68, 0.06, 0.8, m.white);
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0x7d9b77, roughness: 0.35 });
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.28, 12), bottleMat);
    bottle.position.set(-2.95, 0.79, 11.84);
    this.scene.add(bottle);
    const foodMat = { pollo: 0xd8b48f, huevo: 0xf2e3c2, leche: 0xf4f4ee, tomate: 0xc0392b };
    const foodShapes = {
      pollo: () => new THREE.SphereGeometry(0.09, 10, 8),
      huevo: () => new THREE.SphereGeometry(0.045, 8, 8),
      leche: () => new THREE.BoxGeometry(0.09, 0.18, 0.09),
      tomate: () => new THREE.SphereGeometry(0.055, 10, 8)
    };
    const foodSpots = { pollo: [-2.6, 0.42, 11.5], huevo: [-2.8, 1.02, 11.5], leche: [-3.05, 1.02, 11.5], tomate: [-3.2, 1.58, 11.5] };
    this.fridgeOpen = false;
    for (const name of ['pollo', 'huevo', 'leche', 'tomate']) {
      const mesh = new THREE.Mesh(foodShapes[name](), new THREE.MeshStandardMaterial({ color: foodMat[name], roughness: 0.5 }));
      mesh.position.set(...foodSpots[name]);
      this.scene.add(mesh);
      this.interactions.push({
        position: new THREE.Vector3(foodSpots[name][0], 1, foodSpots[name][2]), range: 1.7,
        label: () => (this.sim.carrying && this.sim.carrying.name === name)
          ? `Devolver ${name} a la nevera`
          : `Coger ${name} de la nevera`,
        action: () => {
          if (!this.fridgeOpen || this.fridgeDoor.rotation.y < 1.3) { this.notify('Abre la nevera y espera a que se abra la puerta'); return; }
          if (this.sim.carrying && this.sim.carrying.name !== name) { this.notify('Primero deja lo que llevas'); return; }
          if (this.sim.carrying && this.sim.carrying.name === name) {
            this.sim.carrying = null;
            this.notify(`${name} devuelto a la nevera`);
          } else {
            this.sim.carrying = { name, cooked: false };
            this.notify(`Llevas: ${name}`);
          }
          window.RetroAudio.playDingSound();
        }
      });
    }
    this.obstacle(-2.95, 11.85, 0.75, 0.85);
    const door = new THREE.Group();
    door.position.set(-3.32, 0, 11.4);
    this.box(0.37, 0.9, 0, 0.74, 1.76, 0.06, m.trim, door);
    this.box(0.65, 1.05, -0.05, 0.04, 0.35, 0.05, m.metal, door);
    this.scene.add(door);
    this.fridgeDoor = door;
    this.interaction(-2.95, 11.4, 1.5, () => this.fridgeOpen ? 'Cerrar nevera' : 'Abrir nevera', () => {
      this.fridgeOpen = !this.fridgeOpen;
      this.tween(door.rotation, 'y', this.fridgeOpen ? Math.PI / 2 : 0);
      window.RetroAudio.playClickSound();
    });

    // Frying pan on the stove: put raw food in, wait for it to cook, take it out.
    const panMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, metalness: 0.5, roughness: 0.35 });
    this.panMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.06, 18), panMat);
    this.panMesh.position.set(0.1, 1.05, 12.3);
    this.scene.add(this.panMesh);
    const panHandle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.04), m.dark);
    panHandle.position.set(0.34, 1.05, 12.3);
    this.scene.add(panHandle);
    this.panFood = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd8b48f, roughness: 0.6 }));
    this.panFood.position.set(0.1, 1.11, 12.3);
    this.panFood.visible = false;
    this.scene.add(this.panFood);
    this.interactions.push({
      position: new THREE.Vector3(0.1, 1, 11.9), range: 1.5, multiState: true,
      label: () => {
        const pan = this.sim.pan;
        if (pan.content) return pan.cooking ? `${pan.content} cocinándose (${Math.round(pan.elapsed * 100 / 6)}%)` : `Sacar ${pan.content} de la sartén`;
        if (this.sim.carrying && !this.sim.carrying.cooked) return `Poner ${this.sim.carrying.name} a cocinar`;
        if (this.sim.carrying) return `${this.sim.carrying.name} ya está cocinado`;
        return 'Sartén vacía';
      },
      action: () => {
        const pan = this.sim.pan;
        if (pan.content) {
          if (this.sim.carrying) { this.notify('Deja lo que llevas antes de vaciar la sartén'); return; }
          const cooked = pan.content;
          this.sim.carrying = { name: cooked, cooked: !pan.cooking };
          pan.content = null; pan.cooking = false; pan.elapsed = 0;
          this.panFood.visible = false;
          this.notify(`Llevas: ${this.sim.carrying.name}${this.sim.carrying.cooked ? ' (cocinado)' : ''}`);
        } else if (this.sim.carrying && !this.sim.carrying.cooked) {
          pan.content = this.sim.carrying.name;
          pan.cooking = true; pan.elapsed = 0;
          this.sim.carrying = null;
          this.panFood.visible = true;
          window.RetroAudio.playSizzleSound();
          this.notify(`${pan.content} cocinándose en la sartén...`);
        } else {
          this.notify(this.sim.carrying ? 'Eso ya está cocinado' : 'Coge algo crudo de la nevera primero');
        }
        window.RetroAudio.playClickSound();
      }
    });

    // A plate on the counter: pick it up, serve cooked food, eat at the table.
    this.plateMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.025, 20), m.white);
    this.plateMesh.position.set(-0.2, 0.98, 12.2);
    this.scene.add(this.plateMesh);
    this.plateFood = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd8b48f, roughness: 0.6 }));
    this.plateFood.position.set(-0.2, 1.01, 12.2);
    this.plateFood.visible = false;
    this.scene.add(this.plateFood);
    // One plate interaction: pick it up, serve carried cooked food, put it down.
    this.interactions.push({
      position: new THREE.Vector3(-0.2, 1, 12.0), range: 1.5, multiState: true,
      label: () => {
        const plate = this.sim.plate, carrying = this.sim.carrying;
        if (plate.held && !plate.content && carrying && carrying.cooked) return `Servir ${carrying.name} en el plato`;
        if (plate.held) return plate.content ? `Dejar el plato (con ${plate.content})` : 'Dejar el plato';
        if (plate.content) return `Coger el plato (con ${plate.content})`;
        if (carrying && carrying.cooked) return 'Servir comida en un plato y cogerlo';
        return plate.dirty ? 'Coger el plato sucio' : 'Coger un plato limpio';
      },
      action: () => {
        const plate = this.sim.plate, carrying = this.sim.carrying;
        if (carrying && (plate.dirty || plate.content)) { this.notify('Necesitas un plato limpio y vacío'); return; }
        if (plate.held) {
          if (!plate.content && carrying && carrying.cooked) {
            plate.content = `${carrying.name} cocinado`;
            this.plateFood.visible = true;
            this.plateFood.material.color.setHex(0x9c6b3c);
            this.sim.carrying = null;
            this.notify(`Servido: ${plate.content}`);
          } else {
            plate.held = false;
            this.plateMesh.visible = true;
            this.notify(plate.content ? `Plato con ${plate.content} servido` : 'Plato dejado');
          }
        } else {
          if (carrying && !carrying.cooked && !plate.content) { this.notify('Primero cocina lo que llevas'); return; }
          if (carrying && carrying.cooked) {
            plate.held = true; plate.content = `${carrying.name} cocinado`;
            this.plateFood.visible = true;
            this.plateFood.material.color.setHex(0x9c6b3c);
            this.sim.carrying = null;
            this.notify(`Servido: ${plate.content}`);
          } else {
            plate.held = true;
            this.plateMesh.visible = false;
            this.notify(plate.content ? `Llevas un plato con ${plate.content}` : 'Llevas un plato limpio');
          }
        }
        window.RetroAudio.playClickSound();
      }
    });
    // Small dining table with stools, placed away from the route.
    this.box(1.9, 0.76, 10.9, 1.1, 0.07, 1.0, m.wood);
    for (const x of [1.45, 2.35]) for (const z of [10.5, 11.3]) this.box(x, 0.37, z, 0.06, 0.74, 0.06, m.wood);
    this.obstacle(1.9, 10.9, 1.1, 1.0);
    this.box(1.9, 0.83, 10.9, 0.22, 0.08, 0.22, m.white);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: 0xb9d9df, transparent: true, opacity: 0.5, roughness: 0.15 }));
    glass.position.set(1.65, 0.88, 10.55);
    this.scene.add(glass);
    this.interactions.push({
      position: new THREE.Vector3(1.65, 1, 10.45), range: 1.4, multiState: true,
      label: () => 'Beber un vaso de agua',
      action: () => {
        if (this.sim.carrying || this.sim.plate.held) { this.notify('Deja lo que llevas antes de beber'); return; }
        this.runActivity('Bebiendo agua', 2.6, 'drink', () => this.notify('Un vaso de agua fresca'),
          t => { glass.visible = t < 0.12 || t > 0.88; });
      }
    });
    // Eat whatever the plate holds at the table.
    this.interactions.push({
      position: new THREE.Vector3(1.9, 1, 10.9), range: 1.5, multiState: true,
      label: () => (this.sim.plate.held && this.sim.plate.content) ? `Comer ${this.sim.plate.content}` : 'Trae un plato con comida para comer aquí',
      action: () => {
        if (!this.sim.plate.held || !this.sim.plate.content) { this.notify('Necesitas un plato con comida en las manos'); return; }
        this.runActivity('Comiendo en la mesa', 3.4, 'eat', () => {
          this.notify(`Qué rico: ${this.sim.plate.content}. Ahora toca lavar el plato.`);
          this.sim.plate.content = null;
          this.sim.plate.dirty = true;
          window.RetroAudio.playDingSound();
        });
      }
    });
  }

  buildBathroom() {
    const m = this.materials;
    // Tiled wainscot, mirror, washbasin and toilet.
    this.box(6.7, 0.75, 10.5, 0.04, 1.5, 4.3, m.white);
    this.box(5.1, 0.75, 12.72, 3.3, 1.5, 0.04, m.white);
    this.box(6.38, 0.42, 9.35, 0.7, 0.84, 1.0, m.wood);
    this.box(6.36, 0.87, 9.35, 0.75, 0.07, 1.05, m.white);
    this.box(6.66, 1.55, 9.35, 0.025, 0.8, 0.8, new THREE.MeshStandardMaterial({ color: 0x99b4bb, metalness: 0.65, roughness: 0.18 }));
    this.obstacle(6.38, 9.35, 0.7, 1.0);
    this.box(5.85, 0.25, 12.1, 0.55, 0.5, 0.75, m.white);
    this.box(5.85, 0.67, 12.5, 0.58, 0.65, 0.22, m.white);
    this.obstacle(5.85, 12.1, 0.6, 0.85);

    // Toilet with working lid, use, flush and a dirt state you must clean.
    this.box(5.85, 0.2, 11.1, 0.5, 0.4, 0.7, m.white);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.15, 0.16, 16), m.white);
    bowl.position.set(5.85, 0.48, 11.0);
    this.scene.add(bowl);
    this.obstacle(5.85, 11.1, 0.55, 0.75);
    const lid = new THREE.Group();
    lid.position.set(5.85, 0.56, 11.32);
    const seat = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 8, 18), m.white);
    seat.rotation.x = Math.PI / 2;
    seat.position.z = -0.16;
    lid.add(seat);
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 18), m.white);
    cover.position.z = -0.16;
    lid.add(cover);
    this.scene.add(lid);
    this.toiletLid = lid;
    lid.rotation.x = 0; // horizontal cover is closed
    this.interactions.push({
      position: new THREE.Vector3(5.85, 1, 11.5), range: 1.35,
      label: () => this.sim.toilet.lidOpen ? 'Cerrar la tapa del retrete' : 'Levantar la tapa del retrete',
      action: () => {
        this.sim.toilet.lidOpen = !this.sim.toilet.lidOpen;
        this.tween(lid.rotation, 'x', this.sim.toilet.lidOpen ? Math.PI / 2 : 0, 0.65);
        window.RetroAudio.playClickSound();
      }
    });
    const stain = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), new THREE.MeshStandardMaterial({ color: 0x6b4a26, roughness: 0.9 }));
    stain.rotation.x = -Math.PI / 2;
    stain.position.set(5.85, 0.56, 10.98);
    stain.visible = false;
    this.scene.add(stain);
    this.interactions.push({
      position: new THREE.Vector3(6.1, 1, 10.8), range: 1.3, multiState: true,
      label: () => this.sim.toilet.lidOpen ? 'Usar el retrete' : 'Levanta la tapa para usar el retrete',
      action: () => {
        if (!this.sim.toilet.lidOpen) { this.notify('Primero levanta la tapa'); return; }
        if (Math.random() < 0.65) {
          this.sim.toilet.dirty = true;
          stain.visible = true;
          stain.scale.set(1, 1, 1);
          this.sim.handsClean = false;
          this.notify('Has usado el retrete... y ha quedado sucio 😬');
        } else {
          this.notify('Has usado el retrete');
        }
        window.RetroAudio.playClickSound();
      }
    });
    this.interactions.push({
      position: new THREE.Vector3(5.6, 1, 10.8), range: 1.4, multiState: true,
      label: () => 'Tirar de la cadena',
      action: () => {
        window.RetroAudio.playFlushSound();
        this.notify('¡Cisterna vaciada!');
      }
    });
    const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x8b9a46 }));
    brush.position.set(6.5, 0.2, 10.4);
    this.scene.add(brush);
    this.interactions.push({
      position: new THREE.Vector3(6.5, 1, 10.4), range: 1.3, multiState: true,
      label: () => this.sim.toilet.dirty ? 'Limpiar el retrete con el cepillo' : 'El retrete está limpio',
      action: () => {
        if (!this.sim.toilet.dirty) { this.notify('El retrete ya está limpio'); return; }
        if (!this.sim.toilet.lidOpen) { this.notify('Levanta la tapa antes de limpiar'); return; }
        this.runActivity('Limpiando con el cepillo', 3, 'scrub', () => {
          this.sim.toilet.dirty = false;
          stain.visible = false;
          this.sim.handsClean = false;
          this.notify('Retrete limpio. Lávate las manos en la cocina.');
        }, t => {
          const lift = Math.sin(Math.PI * t);
          brush.position.set(6.5 - 0.65 * lift, 0.2 + 0.48 * lift + Math.sin(t * Math.PI * 12) * 0.04 * lift, 10.4 + 0.58 * lift);
          brush.rotation.z = lift * 0.25;
          stain.scale.set(1 - t * 0.9, 1 - t * 0.9, 1);
        });
      }
    });

    // Shower tray and translucent screen.
    this.box(4.1, 0.06, 12.0, 1.1, 0.12, 1.3, m.white);
    const screen = new THREE.MeshStandardMaterial({ color: 0xb6cbd0, transparent: true, opacity: 0.3, roughness: 0.25 });
    this.box(4.7, 1.05, 12.0, 0.03, 2, 1.3, screen);
    this.box(3.9, 1.9, 12.64, 0.3, 0.05, 0.1, m.metal);
    const spray = new THREE.Group();
    const waterMat = new THREE.MeshBasicMaterial({ color: 0xa3dceb, transparent: true, opacity: 0.5 });
    for (let i = 0; i < 7; i++) {
      this.box(3.78 + i * 0.04, 1.16, 12.57 - (i % 2) * 0.04, 0.008, 1.35, 0.008, waterMat, spray);
    }
    spray.visible = false;
    this.scene.add(spray);
    this.spray = spray;
    this.interaction(3.9, 12.3, 1.5, () => spray.visible ? 'Cerrar ducha' : 'Abrir ducha', () => {
      spray.visible = !spray.visible;
      if (!spray.visible) this.sim.showering = false;
      window.RetroAudio.setShowerSound(spray.visible);
      window.RetroAudio.playClickSound();
    });
    // Step in to actually shower; step out when done.
    this.interactions.push({
      position: new THREE.Vector3(4.1, 1, 12.0), range: 1.2, multiState: true,
      label: () => this.sim.showering ? 'Salir de la ducha' : (spray.visible ? 'Ducharse' : 'Abre la ducha para ducharte'),
      action: () => {
        if (!spray.visible) { this.notify('Abre primero la ducha'); return; }
        this.sim.showering = !this.sim.showering;
        window.RetroAudio.setShowerSound(spray.visible);
        this.notify(this.sim.showering ? '💧 Duchándote... qué a gusto' : 'Sales de la ducha, toalla por favor');
      }
    });
  }

  // ------------------------------------------------------------ TV picture
  drawChannel(index) {
    if (!this.tvCanvas || !this.tvTexture) return;
    const ctx = this.tvCanvas.getContext('2d');
    const channel = this.channels[index];
    const w = this.tvCanvas.width, h = this.tvCanvas.height;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, channel.sky);
    grad.addColorStop(1, '#05080d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Channel logo badge.
    ctx.fillStyle = channel.accent;
    ctx.fillRect(10, 10, 74, 22);
    ctx.fillStyle = '#0a0a0a';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`CANAL ${index + 1}`, 16, 26);
    // Program art per genre.
    ctx.fillStyle = channel.accent;
    if (channel.name.includes('Telenoticias')) {
      ctx.fillRect(0, h - 44, w, 34);
      ctx.fillStyle = '#0d1520';
      ctx.font = 'bold 15px monospace';
      ctx.fillText('ÚLTIMA HORA', 14, h - 20);
      for (let i = 0; i < 3; i++) ctx.fillRect(60 + i * 70, 70, 50, 34);
    } else if (channel.name.includes('Deportes')) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 - 6, 40, 0, Math.PI * 2);
      ctx.strokeStyle = channel.accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillText('⚽ EN DIRECTO', w / 2 - 55, h - 16);
    } else if (channel.name.includes('Cine')) {
      ctx.fillStyle = '#000';
      for (let i = 0; i < 6; i++) ctx.fillRect(0, i * 34, w, 12);
      ctx.fillStyle = channel.accent;
      ctx.font = '16px monospace';
      ctx.fillText('★ AHORA: "NOCHE DE ESTRENO"', 30, h / 2);
    } else if (channel.name.includes('Océanos')) {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(40 + i * 45, 60 + (i % 3) * 30, 12 + (i % 2) * 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = '14px monospace';
      ctx.fillText('PLANETA AZUL', 20, h - 16);
    } else {
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(30 + i * 40, h / 2 - 10 - (i % 2) * 24, 8, 20 + (i % 2) * 24);
      }
      ctx.font = '14px monospace';
      ctx.fillText('♪ TOP 40 RETRO ♪', 30, h - 16);
    }
    // CRT scanlines.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
    this.tvTexture.needsUpdate = true;
  }

  // ---------------------------------------------------------- frame update
  update(delta) {
    for (const tween of this.tweens) {
      tween.elapsed += delta;
      const t = Math.min(1, tween.elapsed / tween.duration);
      const ease = t * t * t * (t * (t * 6 - 15) + 10);
      tween.object[tween.axis] = THREE.MathUtils.lerp(tween.start, tween.end, ease);
    }
    this.tweens = this.tweens.filter(t => t.elapsed < t.duration);
    if (this.activity) {
      const activity = this.activity;
      activity.elapsed += delta;
      const t = Math.min(1, activity.elapsed / activity.duration);
      activity.animate(t);
      if (t === 1) {
        this.activity = null;
        activity.complete();
      }
    }
    if (this.plateMesh) {
      this.plateMesh.visible = !this.sim.plate.held;
      this.plateFood.visible = !this.sim.plate.held && Boolean(this.sim.plate.content);
    }
    const pan = this.sim.pan;
    if (pan.cooking && pan.content) {
      pan.elapsed += delta;
      if (this.panFood) {
        // The food darkens as it cooks.
        const t = Math.min(1, pan.elapsed / 6);
        this.panFood.material.color.setHex(t > 0.9 ? 0x8a5a2b : 0xd8b48f);
        this.panFood.position.y = 1.11 + Math.abs(Math.sin(pan.elapsed * 8)) * 0.012;
      }
      if (pan.elapsed >= 6) {
        pan.cooking = false;
        window.RetroAudio.playDingSound();
        this.notify(`${pan.content} está listo 🍳`);
      }
    }
    if (this.spray && this.spray.visible) {
      this.spray.children.forEach((drop, i) => {
        drop.position.y = 1.16 - ((performance.now() / 1000 * 1.4 + i * 0.19) % 1.3);
      });
    }
  }
}

window.HouseBuilder = HouseBuilder;
