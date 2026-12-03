/**
 * HouseLife: full living-in-the-house simulation on top of the static rooms.
 * - Kitchen: fridge stocked with food, pan on the stove, cooking with real fire,
 *   plates to carry, eating at the table and washing up at the sink.
 * - Bathroom: toilet with a lid, using it, flushing, random stains and brush cleaning,
 *   plus a shower that restores hygiene.
 * - Needs HUD: hunger, hygiene and bladder drift over time like a real day.
 */
class HouseLife {
  constructor(scene, interactions, colliders) {
    this.scene = scene;
    this.interactions = interactions;
    this.colliders = colliders;

    // Needs (0 bad .. 100 good)
    this.hunger = 78;
    this.hygiene = 84;
    this.bladder = 70;

    // Kitchen state
    this.carrying = null;          // 'huevo' | 'plato' | 'plato con tortilla' | 'plato sucio' ...
    this.fridgeItems = ['huevo', 'huevo', 'leche', 'tomate', 'queso', 'zumo'];
    this.fireOn = false;
    this.panContent = null;        // 'huevo crudo' | 'huevo cocido'
    this.cooking = 0;              // seconds of cooking accumulated
    this.plateFood = null;

    // Bathroom state
    this.toiletLidUp = false;
    this.toiletDirty = false;
    this.showerOn = false;
    this.showering = false;

    this._buildKitchen();
    this._buildBathroom();
  }

  box(x, y, z, w, h, d, material, parent = this.scene) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  interact(x, z, range, label, action) {
    this.interactions.push({ position: new THREE.Vector3(x, 1, z), range, label, action });
  }

  // =======================================================================
  // KITCHEN
  // =======================================================================
  _buildKitchen() {
    const m = {
      white: new THREE.MeshStandardMaterial({ color: 0xece7db, roughness: 0.5 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xa7aaa6, metalness: 0.75, roughness: 0.3 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x27292c, roughness: 0.6 }),
      food: new THREE.MeshStandardMaterial({ color: 0xd9b25a, roughness: 0.6 })
    };

    // Pan sitting on the stove (stove top is ~0.99).
    const pan = new THREE.Group();
    this.box(0, 0, 0, 0.36, 0.05, 0.36, m.dark, pan);
    this.box(0.25, 0.02, 0, 0.16, 0.025, 0.04, m.dark, pan); // handle
    pan.position.set(0.1, 1.015, 12.3);
    this.scene.add(pan);
    this.pan = pan;

    // Raw egg inside the pan (hidden until placed).
    const rawEgg = this.box(0.1, 1.035, 12.3, 0.16, 0.012, 0.16,
      new THREE.MeshStandardMaterial({ color: 0xf6e9b0, roughness: 0.35 }));
    rawEgg.visible = false;
    this.rawEgg = rawEgg;

    // Cooked tortilla on the pan.
    const tortilla = this.box(0.1, 1.04, 12.3, 0.24, 0.05, 0.24,
      new THREE.MeshStandardMaterial({ color: 0xe8b23c, roughness: 0.5 }));
    tortilla.visible = false;
    this.tortilla = tortilla;

    // Cooking fire flames (hidden until the burner is on).
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x63a7ff, transparent: true, opacity: 0.55 });
    this.flames = [];
    for (const [fx, fz] of [[-0.08, 12.16], [0.28, 12.16]]) {
      for (let i = 0; i < 5; i++) {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 8), flameMat);
        flame.position.set(fx, 1.05, fz);
        flame.visible = false;
        this.scene.add(flame);
        this.flames.push(flame);
      }
    }

    // Plate stack on the counter, next to the sink.
    this.plateMeshes = [];
    for (let i = 0; i < 4; i++) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.02, 20), m.white);
      plate.position.set(-1.9, 0.99 + i * 0.021, 12.3);
      plate.castShadow = true;
      this.scene.add(plate);
      this.plateMeshes.push(plate);
    }

    // Foods visible inside the fridge (fridge body is at x -2.95, front z 11.85).
    this.fridgeMeshes = [];
    const itemColors = { huevo: 0xf2e3b8, leche: 0xf4f4ef, tomate: 0xc9402e, queso: 0xe6c25c, zumo: 0xd98a2b };
    const itemSizes = { huevo: [0.05, 0.07, 0.05], leche: [0.08, 0.18, 0.08], tomate: [0.09, 0.09, 0.09], queso: [0.14, 0.07, 0.1], zumo: [0.08, 0.15, 0.08] };
    this.fridgeItems.forEach((item, i) => {
      const [w, h, d] = itemSizes[item] || [0.08, 0.1, 0.08];
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: itemColors[item] || 0xcccccc, roughness: 0.5 }));
      mesh.position.set(-2.95, 0.72 + (i % 2) * 0.55, 11.84);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.fridgeMeshes.push(mesh);
    });

    // Plate loaded with food, shown on the table.
    this.tablePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.02, 20), m.white);
    this.tablePlate.position.set(1.9, 0.82, 10.9);
    this.tablePlate.visible = false;
    this.scene.add(this.tablePlate);
    this.tableFood = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.05, 16),
      new THREE.MeshStandardMaterial({ color: 0xe8b23c, roughness: 0.5 }));
    this.tableFood.position.set(1.9, 0.85, 10.9);
    this.tableFood.visible = false;
    this.scene.add(this.tableFood);

    // --- interactions ---
    this.interact(-2.6, 11.75, 1.5, () => {
      if (this.carrying && this.carrying !== 'plato' && this.carrying !== 'plato sucio' && this.carrying !== 'plato con tortilla') {
        return `Guardar ${this.carrying} en la nevera`;
      }
      if (this.carrying) { this.toast = 'Tienes las manos ocupadas'; return 'Tienes las manos ocupadas'; }
      if (this.fridgeItems.includes('huevo')) return 'Coger un huevo de la nevera';
      this.toast = 'La nevera se ha quedado sin comida';
      return 'No queda comida';
    }, () => {
      if (this.carrying && this.carrying !== 'plato' && this.carrying !== 'plato sucio' && this.carrying !== 'plato con tortilla') {
        this.fridgeItems.push(this.carrying);
        const [w, h, d] = itemSizes[this.carrying] || [0.08, 0.1, 0.08];
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
          new THREE.MeshStandardMaterial({ color: itemColors[this.carrying] || 0xcccccc, roughness: 0.5 }));
        mesh.position.set(-2.95, 0.72, 11.84);
        this.scene.add(mesh);
        this.fridgeMeshes.push(mesh);
        this.carrying = null;
        window.RetroAudio.playClickSound();
        return;
      }
      if (this.carrying) return;
      const idx = this.fridgeItems.indexOf('huevo');
      if (idx === -1) return;
      this.fridgeItems.splice(idx, 1);
      const mesh = this.fridgeMeshes[idx];
      if (mesh) mesh.visible = false;
      this.fridgeMeshes.splice(idx, 1);
      this.carrying = 'huevo';
      window.RetroAudio.playClickSound();
    });

    this.interact(0.1, 12.15, 1.45, () => this.fireOn ? 'Apagar el fuego' : 'Encender el fuego', () => {
      this.setFire(!this.fireOn);
    });

    this.interact(0.35, 12.5, 1.5, () => {
      if (this.panContent === null) return this.carrying === 'huevo' ? 'Romper el huevo en la sartén' : 'Necesitas un huevo en las manos';
      if (this.panContent === 'huevo crudo') return this.fireOn ? `Cocinando... ${Math.round((this.cooking / 8) * 100)}%` : 'Enciende el fuego para cocinar';
      return 'Sacar la tortilla de la sartén';
    }, () => {
      if (this.panContent === null && this.carrying === 'huevo') {
        this.carrying = null;
        this.fridgeMeshes.pop().visible = false; // one egg visual removed
        this.panContent = 'huevo crudo';
        this.cooking = 0;
        this.rawEgg.visible = true;
        window.RetroAudio.playClickSound();
      } else if (this.panContent === 'huevo cocido') {
        this.panContent = null;
        this.tortilla.visible = false;
        if (this.carrying && this.carrying.startsWith('plato')) {
          this.carrying = 'plato con tortilla';
          this.plateFood = 'tortilla';
        } else {
          this.carrying = 'tortilla';
        }
        window.RetroAudio.playSizzle();
      } else if (this.panContent === null) {
        this.toast = 'Necesitas un huevo en las manos';
      } else if (!this.fireOn) {
        this.toast = 'Enciende el fuego para cocinar';
      }
    });

    this.interact(-1.9, 12.15, 1.45, () => this.carrying ? `Llevas: ${this.carrying}` : 'Coger un plato', () => {
      if (!this.carrying && !this.plateMeshes.some(p => p.visible)) { this.toast = 'No quedan platos limpios'; return; }
      if (!this.carrying && this.plateMeshes.some(p => p.visible)) {
        this.plateMeshes.find(p => p.visible).visible = false;
        this.carrying = 'plato';
        window.RetroAudio.playClickSound();
      } else if (this.carrying === 'plato sucio') {
        window.RetroAudio.playWater();
        this.carrying = 'plato';
      } else if (this.carrying && this.carrying.startsWith('plato')) {
        this.plateMeshes.find(p => !p.visible).visible = true;
        this.carrying = null;
        window.RetroAudio.playClickSound();
      }
    });

    // Kitchen faucet: on/off plus dish washing, shared with the plate stack.
    this.kitchenWater = this.box(-1.2, 1.11, 12.35, 0.025, 0.28, 0.025,
      new THREE.MeshBasicMaterial({ color: 0x86cde3, transparent: true, opacity: 0.7 }));
    this.kitchenWater.visible = false;
    this.interact(-1.2, 12.1, 1.55, () => {
      if (this.carrying === 'plato sucio') return 'Fregar el plato en el fregadero';
      return this.kitchenWater.visible ? 'Cerrar grifo' : 'Abrir grifo';
    }, () => {
      if (this.carrying === 'plato sucio') {
        this.carrying = 'plato';
        window.RetroAudio.playWater();
        return;
      }
      this.kitchenWater.visible = !this.kitchenWater.visible;
      window.RetroAudio.playWater();
    });

    this.interact(1.9, 10.7, 1.5, () => {
      if (this.carrying && this.carrying.startsWith('plato')) return 'Poner el plato en la mesa';
      if (this.plateFood === 'tortilla') return 'Sentarse a comer la tortilla';
      this.toast = 'La mesa está vacía; trae un plato';
      return 'Mesa del comedor';
    }, () => {
      if (this.carrying && this.carrying.startsWith('plato')) {
        this.tablePlate.visible = true;
        this.tableFood.visible = this.carrying === 'plato con tortilla';
        this.tableFoodState = this.plateFood;
        this.carrying = null;
        if (this.plateFood) this.plateFood = null;
      } else if (this.tableFood.visible) {
        // Eat: restores hunger, plate becomes dirty.
        this.hunger = Math.min(100, this.hunger + 55);
        this.tableFood.visible = false;
        this.tablePlate.visible = false;
        this.carrying = 'plato sucio';
        window.RetroAudio.playEat();
      }
    });
  }

  setFire(on) {
    this.fireOn = on;
    for (const flame of this.flames) flame.visible = on;
    if (on && this.panContent === 'huevo crudo') window.RetroAudio.playSizzle();
    window.RetroAudio.playClickSound();
  }

  // =======================================================================
  // BATHROOM
  // =======================================================================
  _buildBathroom() {
    const m = {
      white: new THREE.MeshStandardMaterial({ color: 0xf0ede4, roughness: 0.4 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x60422e, roughness: 0.6 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xb9bdb9, metalness: 0.8, roughness: 0.25 }),
      stain: new THREE.MeshStandardMaterial({ color: 0x6b5a2e, roughness: 0.9 })
    };

    // Toilet bowl is at (5.85, 12.1); tank behind at z 12.5. Seat + hinged lid on top.
    const seat = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 10, 24), m.white);
    seat.rotation.x = Math.PI / 2;
    seat.position.set(5.85, 0.5, 12.1);
    seat.castShadow = true;
    this.scene.add(seat);
    this.toiletSeat = seat;

    const lid = new THREE.Group();
    const lidDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.025, 24), m.white);
    lidDisc.castShadow = true;
    lid.add(lidDisc);
    lid.position.set(5.85, 0.515, 12.1);
    lid.rotation.x = -Math.PI / 2; // flat, closed over the seat
    this.scene.add(lid);
    this.toiletLid = lid;

    // Stains inside the bowl (visible when dirty and the lid is up).
    this.stains = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stain = new THREE.Mesh(new THREE.CircleGeometry(0.03 + Math.random() * 0.02, 8), m.stain);
      stain.rotation.x = -Math.PI / 2;
      stain.position.set(5.85 + Math.cos(a) * 0.12, 0.36, 12.1 + Math.sin(a) * 0.12);
      stain.visible = false;
      this.scene.add(stain);
      this.stains.push(stain);
    }

    // Toilet brush next to the bowl.
    this.box(6.25, 0.12, 11.55, 0.1, 0.24, 0.1, m.metal);
    const brushStick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), m.white);
    brushStick.position.set(6.25, 0.42, 11.55);
    this.scene.add(brushStick);
    this.brush = brushStick;

    // Handheld shower head mount for the existing shower (tray at 4.1, 12.0).
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 12), m.metal);
    head.position.set(3.95, 1.9, 12.5);
    head.rotation.z = 0.5;
    this.scene.add(head);

    // --- interactions ---
    this.interact(5.85, 11.85, 1.4, () => this.toiletLidUp ? 'Bajar la tapa del inodoro' : 'Levantar la tapa del inodoro', () => {
      this.toiletLidUp = !this.toiletLidUp;
      this.toiletLid.rotation.x = this.toiletLidUp ? -0.12 : -Math.PI / 2;
      this.toiletLid.position.set(5.85, this.toiletLidUp ? 0.78 : 0.515, this.toiletLidUp ? 12.28 : 12.1);
      window.RetroAudio.playClickSound();
    });

    this.interact(5.85, 12.15, 1.4, () => {
      if (!this.toiletLidUp) return 'Levanta la tapa para usar el inodoro';
      return this.bladder < 45 ? 'Usar el inodoro' : 'No necesitas ir aún';
    }, () => {
      if (!this.toiletLidUp) { this.toast = 'Levanta la tapa primero'; return; }
      if (this.bladder >= 45) { this.toast = 'No necesitas ir aún'; return; }
      this.bladder = 100;
      this.setDirty(true); // using the toilet leaves the bowl dirty until flushed
      window.RetroAudio.playWater();
    });

    this.interact(5.85, 12.45, 1.4, () => 'Tirar de la cadena', () => {
      window.RetroAudio.playFlush();
      this.setDirty(false);
      this.toast = 'La cisterna descarga con un rugido';
    });

    this.interact(6.25, 11.6, 1.4, () => this.toiletDirty ? 'Limpiar el retrete con el cepillo' : 'Cepillo limpio', () => {
      if (this.toiletDirty) {
        this.setDirty(false);
        this.hygiene = Math.max(0, this.hygiene - 8); // cleaning is a dirty job
        window.RetroAudio.playWater();
      } else {
        this.toast = 'El retrete ya está limpio';
      }
    });

    this.interact(4.15, 12.1, 1.45, () => this.showering ? 'Salir de la ducha' : 'Ducharse', () => {
      this.showering = !this.showering;
      if (this.showering) {
        this.hygiene = 100;
        window.RetroAudio.startShowerNoise();
      } else {
        window.RetroAudio.stopShowerNoise();
      }
    });
  }

  setDirty(dirty) {
    this.toiletDirty = dirty;
    for (const stain of this.stains) stain.visible = dirty;
  }

  /** Needs drift while the player lives in the house. */
  update(delta, time) {
    this.hunger = Math.max(0, this.hunger - delta * 0.35);
    this.hygiene = Math.max(0, this.hygiene - delta * 0.12);
    this.bladder = Math.max(0, this.bladder - delta * 0.28);

    // Cooking progress needs fire and raw food in the pan.
    if (this.fireOn && this.panContent === 'huevo crudo') {
      this.cooking += delta;
      // Sizzling bubble wobble on the flames.
      for (let i = 0; i < this.flames.length; i++) {
        this.flames[i].scale.y = 0.8 + Math.sin(time * 12 + i * 2) * 0.25;
      }
      if (this.cooking > 8) {
        this.panContent = 'huevo cocido';
        this.rawEgg.visible = false;
        this.tortilla.visible = true;
        window.RetroAudio.playSizzle();
      }
    } else if (this.panContent === 'huevo crudo' && !this.fireOn) {
      this.cooking = Math.max(0, this.cooking - delta);
    }
  }

  statusText() {
    const bar = (v) => '█'.repeat(Math.round(v / 10)) + '░'.repeat(10 - Math.round(v / 10));
    return `🍖 ${bar(this.hunger)}  🚿 ${bar(this.hygiene)}  🚽 ${bar(this.bladder)}`;
  }

  carryingText() {
    return this.carrying ? `En las manos: ${this.carrying}` : '';
  }
}

window.HouseLife = HouseLife;
