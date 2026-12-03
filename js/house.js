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
    this.box(-0.8, 0.51, 6.15, 0.25, 0.035, 0.32, m.dark);
    this.obstacle(-0.8, 6.1, 0.9, 1.15);
    // TV cabinet and switchable screen facing the sofa.
    this.box(2.9, 0.35, 6.2, 0.7, 0.7, 1.8, m.wood);
    this.obstacle(2.9, 6.2, 0.7, 1.8);
    this.box(2.96, 1.2, 6.2, 0.12, 0.9, 1.45, m.dark);
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x151c20 });
    this.box(2.89, 1.2, 6.2, 0.015, 0.76, 1.3, screenMat);
    // Real TV channels: the screen shows a program frame and the schedule is announced.
    const channels = [
      { name: 'Canal 1 — Noticias', bg: '#1d3a5f', text: 'INFORMATIVO 21H', accent: '#e2b23a' },
      { name: 'Canal 2 — Deportes', bg: '#2e6b33', text: 'FÚTBOL EN DIRECTO', accent: '#ffffff' },
      { name: 'Canal 3 — Cine', bg: '#4a2350', text: 'SESIÓN DOBLE', accent: '#e0729a' },
      { name: 'Canal 4 — Documentales', bg: '#22556b', text: 'PLANETA SALVAJE', accent: '#7fd4c1' }
    ];
    let tvOn = false;
    let channel = 0;
    let tvTexture = null;
    if (typeof document !== 'undefined' && document.createElement) {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 192;
      const drawChannel = () => {
        const ctx = cv.getContext('2d');
        const ch = channels[channel];
        ctx.fillStyle = ch.bg;
        ctx.fillRect(0, 0, 256, 192);
        ctx.fillStyle = ch.accent;
        ctx.fillRect(10, 140, 236, 40);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ch.text, 128, 76);
        ctx.fillStyle = '#101418';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(ch.name, 128, 166);
        // Static-ish scan noise for a live feel.
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        for (let y = 0; y < 192; y += 3) ctx.fillRect(0, y, 256, 1);
        if (tvTexture) tvTexture.needsUpdate = true;
      };
      tvTexture = new THREE.CanvasTexture(cv);
      screenMat.map = tvTexture;
      screenMat.color.setHex(0xffffff);
      drawChannel();
      this.tvDrawChannel = drawChannel;
      this.tvChannels = channels;
    }
    this.interaction(2.8, 6.2, 1.55, () => {
      if (!tvOn) return 'Encender televisor';
      return (this.tvChannels ? `Cambiar de canal (${this.tvChannels[channel].name})` : 'Apagar televisor');
    }, () => {
      if (!tvOn) {
        tvOn = true;
        if (this.tvDrawChannel) this.tvDrawChannel();
        screenMat.color.setHex(this.tvDrawChannel ? 0xffffff : 0x416b79);
      } else if (this.tvDrawChannel) {
        channel = (channel + 1) % channels.length;
        this.tvDrawChannel();
      } else {
        tvOn = false;
        screenMat.color.setHex(0x151c20);
      }
      window.RetroAudio.playClickSound();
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
    // The kitchen faucet itself is owned by the life simulation (see js/life.js).
    // Stove with four burners.
    this.box(0.1, 0.97, 12.3, 0.7, 0.035, 0.55, m.dark);
    for (const x of [-0.08, 0.28]) for (const z of [12.16, 12.43]) {
      const burner = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 20), m.metal);
      burner.rotation.x = Math.PI / 2;
      burner.position.set(x, 0.995, z);
      this.scene.add(burner);
    }
    // Fridge with a hinged door that opens without blocking the player.
    this.box(-2.95, 0.9, 12.23, 0.75, 1.8, 0.08, m.white);
    for (const x of [-3.29, -2.61]) this.box(x, 0.9, 11.85, 0.07, 1.8, 0.85, m.white);
    for (const y of [0.05, 0.62, 1.18, 1.75]) this.box(-2.95, y, 11.85, 0.68, 0.06, 0.8, m.white);
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0x7d9b77, roughness: 0.35 });
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.28, 12), bottleMat);
    bottle.position.set(-2.95, 0.79, 11.84);
    this.scene.add(bottle);
    this.obstacle(-2.95, 11.85, 0.75, 0.85);
    const door = new THREE.Group();
    door.position.set(-3.32, 0, 11.4);
    this.box(0.37, 0.9, 0, 0.74, 1.76, 0.06, m.trim, door);
    this.box(0.65, 1.05, -0.05, 0.04, 0.35, 0.05, m.metal, door);
    this.scene.add(door);
    let open = false;
    this.interaction(-2.95, 11.4, 1.5, () => open ? 'Cerrar nevera' : 'Abrir nevera', () => {
      open = !open; door.rotation.y = open ? Math.PI / 2 : 0; window.RetroAudio.playClickSound();
    });
    // Small dining table with stools, placed away from the route.
    this.box(1.9, 0.76, 10.9, 1.1, 0.07, 1.0, m.wood);
    for (const x of [1.45, 2.35]) for (const z of [10.5, 11.3]) this.box(x, 0.37, z, 0.06, 0.74, 0.06, m.wood);
    this.obstacle(1.9, 10.9, 1.1, 1.0);
    this.box(1.9, 0.83, 10.9, 0.22, 0.08, 0.22, m.white);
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
    this.interaction(3.9, 12.3, 1.5, () => spray.visible ? 'Cerrar ducha' : 'Abrir ducha', () => {
      spray.visible = !spray.visible;
      window.RetroAudio.playClickSound();
    });
  }
}

window.HouseBuilder = HouseBuilder;
