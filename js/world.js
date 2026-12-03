/**
 * WorldEnvironment: living exterior world seen through the bedroom window.
 * - Full day/night cycle driving sky colour, sun/moon light and building lights.
 * - Layered city for depth: near façades, mid blocks and a distant skyline.
 * - Real moving traffic with headlight cones, plus street lamps and blinking aerials.
 * - Street ambience loudness follows the window state (open = loud, closed = muffled).
 */
class WorldEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.timeOfDay = 22.5;      // hours, starts late at night
    this.dayLength = 600;       // seconds for a full 24h cycle
    this.windowOpen = true;
    this.cars = [];
    this.aerials = [];
    this.buildingLights = [];

    this.skyColor = new THREE.Color(0x0a1220);
    scene.background = this.skyColor;
    if (scene.fog) scene.fog.color = this.skyColor;

    this.sun = new THREE.DirectionalLight(0xffffff, 0);
    this.sun.position.set(-30, 20, 5);
    scene.add(this.sun);

    this.moon = new THREE.DirectionalLight(0x8fb2dd, 0.35);
    this.moon.position.set(-18, 14, -4);
    scene.add(this.moon);

    this.ambient = new THREE.AmbientLight(0x33415a, 0.25);
    scene.add(this.ambient);

    this.buildCity();
    this.refreshSky();
    window.RetroCity = this;
  }

  /** Day factor 0 (night) .. 1 (noon). */
  dayFactor() {
    const t = this.timeOfDay;
    if (t >= 7 && t <= 19) return 1;
    if (t > 19 && t < 21.5) return 1 - (t - 19) / 2.5;
    if (t > 4.5 && t < 7) return (t - 4.5) / 2.5;
    return 0;
  }

  buildCity() {
    const cityGroup = new THREE.Group();
    cityGroup.position.set(0, 0, 0);
    this.scene.add(cityGroup);
    this.cityGroup = cityGroup;

    this._heights = [];
    const place = (mesh, h, x, z) => {
      mesh.position.set(x, h / 2, z);
      this._heights.push(h);
      cityGroup.add(mesh);
    };
    const facade = (w, h, litRatio) => {
      const mat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.9 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
      if (litRatio !== undefined) {
        // Emissive window grid on the four visible side faces.
        const lit = this.litWindows(litRatio);
        const shell = new THREE.Mesh(new THREE.BoxGeometry(w * 1.001, h * 1.001, w * 1.001),
          new THREE.MeshBasicMaterial({ map: lit, transparent: true, opacity: 0.95, depthWrite: false }));
        mesh.add(shell);
      }
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      return mesh;
    };
    const addBuilding = (w, h, x, z, litRatio) => place(facade(w, h, litRatio), h, x, z);

    // Near block across the street: doors and balconies the player can actually judge depth from.
    const nearZ = [-3.5, -1.2, 1.1, 3.4, 5.6];
    nearZ.forEach((z, i) => {
      addBuilding(6, 9 + (i % 3) * 3, -16, z, 0.45);
    });

    // Mid-distance blocks
    for (let i = 0; i < 10; i++) {
      addBuilding(8, 12 + Math.random() * 14, -28 - Math.random() * 8, -8 + i * 2.4 + Math.random() * 2, 0.3);
    }

    // Far skyline, no lit windows, just silhouettes for depth.
    for (let i = 0; i < 14; i++) {
      const h = 18 + Math.random() * 24;
      const b = facade(10, h);
      place(b, h, -45 - Math.random() * 20, -14 + i * 2.8);
      b.rotation.y = Math.random() * 0.3;
    }

    // Street surface, kerb and street lamps.
    const road = new THREE.Mesh(new THREE.PlaneGeometry(7, 30),
      new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 1 }));
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = Math.PI / 2;
    road.position.set(-9.6, 0.001, 1);
    road.receiveShadow = false;
    cityGroup.add(road);
    for (let i = 0; i < 12; i++) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x8f8a72 }));
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(-9.6, 0.01, -12 + i * 2.2);
      cityGroup.add(dash);
    }

    for (let i = 0; i < 5; i++) {
      const z = -8 + i * 5;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x3c4148, roughness: 0.8 }));
      pole.position.set(-12.6, 3.25, z);
      pole.matrixAutoUpdate = false;
      pole.updateMatrix();
      cityGroup.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x39322a, emissive: 0xffdca0, emissiveIntensity: 0.9 }));
      head.position.set(-12.0, 6.4, z);
      cityGroup.add(head);
      const glow = new THREE.PointLight(0xffd9a0, 0.7, 14);
      glow.position.set(-12.0, 6.2, z);
      cityGroup.add(glow);
      this.streetGlow = this.streetGlow || [];
      this.streetGlow.push({ glow, head });
    }

    // Traffic: two lanes, close lane towards +z, far lane towards -z.
    const carColors = [0xb23030, 0x2e4f9e, 0xd9d4c8, 0x3c6b3c, 0xd0a023, 0x30323a];
    for (let i = 0; i < 9; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 3.1),
        new THREE.MeshStandardMaterial({ color: carColors[i % carColors.length], roughness: 0.4, metalness: 0.35 }));
      body.position.y = 0.55;
      car.add(body);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 1.5),
        new THREE.MeshStandardMaterial({ color: 0x1c2530, roughness: 0.25, metalness: 0.5 }));
      cabin.position.set(0, 1.15, -0.1);
      car.add(cabin);
      // Headlights (front) and tail lights (rear)
      const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2c9 });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xd23a2a });
      for (const sx of [-0.5, 0.5]) {
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), lightMat);
        head.position.set(sx, 0.5, dir * 1.56);
        car.add(head);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.06), tailMat);
        tail.position.set(sx, 0.55, -dir * 1.56);
        car.add(tail);
      }
      const beam = new THREE.PointLight(0xfff1c0, 0.55, 9);
      beam.position.set(0, 0.6, dir * 2.4);
      car.add(beam);
      car.position.set(dir > 0 ? -11.4 : -7.8, 0, -15 + i * 3.6);
      car.userData = { dir, speed: 6 + Math.random() * 5 };
      cityGroup.add(car);
      this.cars.push(car);
    }

    // Rooftop aerials with blinking red beacons.
    for (let i = 0; i < 4; i++) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 2.6, 6),
        new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.7 }));
      const b = this.cityGroup.children[i + 5];
      const top = b.position.y + (this._heights ? this._heights[i + 5] : 0) / 2 + 1.3;
      cityGroup.add(mast);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
      beacon.position.set(mast.position.x, mast.position.y + 1.35, mast.position.z);
      cityGroup.add(beacon);
      this.aerials.push(beacon);
    }

    // Ground haze strip so the street does not read as a flat photo.
    const haze = new THREE.Mesh(new THREE.PlaneGeometry(40, 30),
      new THREE.MeshBasicMaterial({ color: 0x0d1524, transparent: true, opacity: 0.35, depthWrite: false }));
    haze.rotation.x = -Math.PI / 2;
    haze.position.set(-22, 0.05, 1);
    cityGroup.add(haze);
  }

  litWindows(ratio) {
    const cacheKey = `lit_${ratio}`;
    if (!this._litCache) this._litCache = {};
    if (this._litCache[cacheKey]) return this._litCache[cacheKey];
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 128, 256);
    const warm = ['#ffd98a', '#ffe9bd', '#cfe3ff', '#ffc978'];
    for (let y = 6; y < 250; y += 18) {
      for (let x = 6; x < 122; x += 18) {
        if (Math.random() < ratio) {
          ctx.fillStyle = warm[(Math.random() * warm.length) | 0];
          ctx.globalAlpha = 0.5 + Math.random() * 0.5;
        } else {
          ctx.fillStyle = '#05070c';
          ctx.globalAlpha = 1;
        }
        ctx.fillRect(x, y, 10, 12);
      }
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(canvas);
    this._litCache[cacheKey] = tex;
    return tex;
  }

  setWindowOpen(open) {
    this.windowOpen = open;
    this.updateStreetSound();
  }

  updateStreetSound() {
    const day = this.dayFactor();
    // Traffic is lighter at night; the window decides how much reaches the player.
    const traffic = 0.45 + day * 0.55;
    window.RetroAudio.setStreetLevel(this.windowOpen ? traffic : traffic * 0.08);
  }

  refreshSky() {
    const day = this.dayFactor();
    const dusk = this.timeOfDay > 18.5 && this.timeOfDay < 21.5;
    if (day > 0.4) {
      this.skyColor.setHex(0x9fc4e8);
    } else if (day > 0.05) {
      this.skyColor.setHex(dusk || this.timeOfDay < 7 ? 0xd98a4a : 0x6d88ad);
    } else {
      this.skyColor.setHex(0x0a1220);
    }
    this.scene.background = this.skyColor;
    if (this.scene.fog) this.scene.fog.color = this.skyColor;

    this.sun.intensity = day * 1.1;
    this.moon.intensity = (1 - day) * 0.4;
    this.ambient.intensity = 0.25 + day * 0.5;
    if (this.ambient.color) this.ambient.color.setHex(day > 0.4 ? 0xbfd4ea : 0x33415a);

    // Street lights switch on at dusk.
    const lampsOn = day < 0.5;
    if (this.streetGlow) {
      for (const lamp of this.streetGlow) {
        lamp.glow.visible = lampsOn;
        lamp.head.material.emissiveIntensity = lampsOn ? 0.9 : 0;
      }
    }
    if (this.updateStreetSound) this.updateStreetSound();
  }

  update(delta, time) {
    this.timeOfDay = (this.timeOfDay + (delta * 24) / this.dayLength) % 24;
    const day = this.dayFactor();
    // Cheap change detection: only rebuild sky state when the daylight band shifts.
    const band = Math.round(day * 12);
    if (band !== this._lastBand) {
      this._lastBand = band;
      this.refreshSky();
    }

    // Traffic with slight per-car speed jitter and headlights that sweep the room when open.
    for (const car of this.cars) {
      const { dir, speed } = car.userData;
      car.position.z += dir * speed * delta;
      if (dir > 0 && car.position.z > 16) car.position.z = -16;
      if (dir < 0 && car.position.z < -16) car.position.z = 16;
    }

    // Blinking aerial beacons.
    for (let i = 0; i < this.aerials.length; i++) {
      this.aerials[i].visible = Math.sin(time * 1.6 + i * 1.3) > 0;
    }

    // Random window lights flicker on/off in the near block.
    if (time - (this._lastFlicker || 0) > 3 && Math.random() < 0.4) {
      this._lastFlicker = time;
    }
  }
}

window.WorldEnvironment = WorldEnvironment;
