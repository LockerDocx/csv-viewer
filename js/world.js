/**
 * WorldSimulator: brings the world outside to life.
 * - Day/night cycle driving sky, fog, sun/moon and interior light balance.
 * - Living city outside the bedroom window: 3D buildings with lit windows,
 *   traffic driving by with headlights, drifting stars and a moon.
 * - Street ambience whose level fades with the window closed and distance.
 */
class WorldSimulator {
  constructor(scene, lights, colliders) {
    this.scene = scene;
    this.lights = lights || {};
    this.hours = 23.6;          // start late evening
    this.hoursPerSecond = 1 / 90; // one full day ≈ 36 minutes
    this.windowOpen = true;
    this.playerPos = { x: 0, z: 0 };

    this.skyDay = new THREE.Color(0x9fc4e8);
    this.skyDusk = new THREE.Color(0xe08a4c);
    this.skyNight = new THREE.Color(0x0a1020);
    this._sky = new THREE.Color(0x0a1020);

    if (scene.background && scene.background.isColor !== false) {
      scene.background = this._sky;
      scene.background.setHex(0x0a1020);
    }
    if (scene.fog) scene.fog.color = this._sky;

    this.buildCity();
    this.buildStars();
  }

  // ---------------------------------------------------------------- city
  buildCity() {
    const city = new THREE.Group();
    // Ground/street far below the window (the flat is on an upper floor).
    const road = new THREE.Mesh(new THREE.BoxGeometry(14, 0.1, 60),
      new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.9 }));
    road.position.set(-11, -5.5, 6);
    city.add(road);
    const pavement = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 60),
      new THREE.MeshStandardMaterial({ color: 0x33383d, roughness: 0.9 }));
    pavement.position.set(-5.6, -5.4, 6);
    city.add(pavement);

    // Facade texture with lit windows (procedural when available).
    const facadeMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.85 });
    if (typeof TextureGenerator !== 'undefined' && TextureGenerator.createFacadeTexture) {
      facadeMat.map = TextureGenerator.createFacadeTexture();
      facadeMat.emissiveMap = facadeMat.map;
      facadeMat.emissive = new THREE.Color(0x8a7c48);
      facadeMat.emissiveIntensity = 0.55;
    }
    const buildings = [
      { x: -8.5, z: -4, w: 4.5, h: 9, d: 5 },
      { x: -8.5, z: 3.5, w: 4.2, h: 11, d: 5 },
      { x: -8.5, z: 11, w: 4.8, h: 7.5, d: 5 },
      { x: -14.5, z: -8, w: 5.5, h: 13, d: 6 },
      { x: -14.5, z: 0, w: 5, h: 16, d: 6 },
      { x: -14.5, z: 8, w: 5.5, h: 12, d: 6 },
      { x: -14.5, z: 16, w: 5, h: 10, d: 6 },
      { x: -21, z: -3, w: 6, h: 18, d: 7 },
      { x: -21, z: 6, w: 6.5, h: 21, d: 7 },
      { x: -21, z: 15, w: 6, h: 15, d: 7 }
    ];
    for (const b of buildings) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), facadeMat);
      mesh.position.set(b.x, -5 + b.h / 2, b.z);
      city.add(mesh);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.4, 0.4, b.d * 0.4),
        new THREE.MeshStandardMaterial({ color: 0x14171c }));
      roof.position.set(b.x, -5 + b.h + 0.2, b.z);
      city.add(roof);
    }

    // Traffic: cheap boxes with emissive headlights/taillights.
    this.cars = [];
    const carColors = [0x8a1e1e, 0x1d3f6e, 0xc9c9c9, 0x2c2c2c, 0xc47a1c, 0x3c6e46];
    for (let i = 0; i < 10; i++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.75, 3.6),
        new THREE.MeshStandardMaterial({ color: carColors[i % carColors.length], roughness: 0.4, metalness: 0.3 }));
      body.position.y = 0.55;
      car.add(body);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.9),
        new THREE.MeshStandardMaterial({ color: 0x11161c, roughness: 0.25, metalness: 0.2 }));
      cabin.position.set(0, 1.15, -0.15);
      car.add(cabin);
      const headMat = new THREE.MeshBasicMaterial({ color: 0xffe9b0 });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
      for (const side of [-0.6, 0.6]) {
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), headMat);
        head.position.set(side, 0.55, 1.82);
        car.add(head);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.05), tailMat);
        tail.position.set(side, 0.58, -1.82);
        car.add(tail);
      }
      const forward = i % 2 === 0;
      car.userData = {
        lane: forward ? -9.6 : -12.4,   // two lanes on the avenue
        dir: forward ? 1 : -1,
        speed: 7 + Math.random() * 5,
        z: -30 + Math.random() * 60
      };
      car.rotation.y = forward ? 0 : Math.PI;
      city.add(car);
      this.cars.push(car);
    }

    // Moon high above the skyline.
    const moon = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
    moon.position.set(-26, 14, -10);
    city.add(moon);
    this.moon = moon;

    this.city = city;
    this.scene.add(city);
  }

  buildStars() {
    if (THREE.Points && THREE.BufferGeometry && THREE.Float32BufferAttribute) {
      const positions = [];
      for (let i = 0; i < 220; i++) {
        positions.push(-45 + Math.random() * 45, 6 + Math.random() * 26, -30 + Math.random() * 60);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      this.stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 0.16, sizeAttenuation: true }));
      this.scene.add(this.stars);
    }
  }

  setOpenWindow(open) {
    this.windowOpen = open;
    this.updateStreetNoise();
  }

  // ---------------------------------------------------------------- cycle
  /** 0..1 daylight factor, with smooth dawn/dusk transitions. */
  daylight() {
    const h = this.hours;
    // sunrise 7:00, sunset 20:30, smooth ramps of ±1.5 h.
    const rise = 7, set = 20.5, ramp = 1.5;
    if (h > rise + ramp && h < set - ramp) return 1;
    if (h < rise - ramp || h > set + ramp) return 0;
    const t = h < rise + ramp
      ? (h - (rise - ramp)) / (2 * ramp)
      : 1 - (h - (set - ramp)) / (2 * ramp);
    return Math.max(0, Math.min(1, t));
  }

  phaseName() {
    const d = this.daylight();
    if (d === 0) return 'Noche';
    if (d === 1) return 'Día';
    return this.hours < 12 ? 'Amanecer' : 'Atardecer';
  }

  clockString() {
    const h = Math.floor(this.hours) % 24;
    const m = Math.floor((this.hours % 1) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  updateStreetNoise() {
    if (window.RetroAudio && window.RetroAudio.setStreetLevel) {
      const dist = Math.hypot(this.playerPos.x + 3.3, this.playerPos.z - 0.2);
      const proximity = Math.max(0, 1 - dist / 5);
      const level = this.windowOpen ? 0.06 * (0.45 + 0.55 * proximity) : 0.006 * proximity;
      window.RetroAudio.setStreetLevel(level);
    }
  }

  update(delta, playerPos) {
    if (playerPos) this.playerPos = playerPos;

    // 1. clock
    this.hours = (this.hours + delta * this.hoursPerSecond) % 24;
    const day = this.daylight();

    // 2. sky / fog / lights
    this._sky.copy(this.skyNight).lerp(this.skyDay, day);
    if (day > 0 && day < 1) this._sky.lerp(this.skyDusk, Math.sin(day * Math.PI) * 0.55);
    if (this.scene.background && this.scene.background.copy) this.scene.background.copy(this._sky);
    if (this.scene.fog && this.scene.fog.color && this.scene.fog.color.copy) this.scene.fog.color.copy(this._sky);

    const sun = this.lights.sun;
    if (sun) {
      sun.intensity = 0.15 + day * 1.1;
      const angle = (this.hours - 6) / 12 * Math.PI; // east → west
      sun.position.set(Math.cos(angle) * 12, Math.max(0.6, Math.sin(angle) * 14), 4);
      sun.color.setHex(day < 0.85 ? 0xffb070 : 0xfff3e0);
    }
    if (this.lights.ambient) {
      this.lights.ambient.intensity = 0.28 + day * 0.5;
      this.lights.ambient.color.setHex(day > 0.5 ? 0xbcc8d8 : 0x524840);
    }
    if (this.lights.moon) {
      this.lights.moon.intensity = 0.45 * (1 - day);
    }

    // 3. traffic motion (cheap, one update per frame)
    for (const car of this.cars) {
      const d = car.userData;
      d.z += d.dir * d.speed * delta;
      if (d.z > 34) d.z = -34;
      if (d.z < -34) d.z = 34;
      car.position.set(d.lane, -5.4, d.z);
    }
    if (this.moon) {
      const angle = (this.hours - 18) / 12 * Math.PI;
      this.moon.position.set(-26, 10 + Math.max(-2, Math.sin(angle) * 8), -10);
    }
    if (this.stars && this.stars.material) {
      this.stars.material.opacity = Math.max(0, 1 - day * 1.6);
      this.stars.material.transparent = true;
    }
    if (this.city) {
      // Facades glow only after dusk.
      for (const child of this.city.children) {
        if (child.material && child.material.emissiveIntensity !== undefined && child.geometry && child.geometry.parameters && child.geometry.parameters.height > 4) {
          child.material.emissiveIntensity = 0.6 * (1 - day);
        }
      }
    }

    // 4. street ambience follows window state and listener position.
    this.updateStreetNoise();
  }
}

window.WorldSimulator = WorldSimulator;
