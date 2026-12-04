/**
 * Luna: una compañera inflable adulta, completamente vestida y de trato cariñoso.
 * Todas las interacciones son aptas para todos los públicos: saludos, abrazos,
 * cumplidos y un beso en la mejilla con corazones y fundido. Sin desnudez,
 * sin contenido sexual y sin animaciones explícitas.
 */
class InflatableCompanion {
  constructor(scene, position = { x: -2.65, y: 0, z: 1.35 }) {
    this.scene = scene;
    this.homePosition = { x: position.x, y: position.y, z: position.z };
    this.state = 'idle';
    this.stateTime = 0;
    this.affection = 0;
    this.greeted = false;
    this.lastGesture = null;
    this.menuOpen = false;
    this.hearts = [];
    this.onNotify = null;
    this.onGesture = null;
    this.buildModel();
  }

  buildModel() {
    const group = new THREE.Group();
    group.position.set(this.homePosition.x, this.homePosition.y, this.homePosition.z);
    // Mira hacia el interior del dormitorio (este), con una leve inclinación.
    group.rotation.y = -Math.PI / 2 + 0.18;
    this.group = group;
    this.baseY = group.position.y;
    this.baseRotationY = group.rotation.y;

    const vinyl = new THREE.MeshStandardMaterial({ color: 0xe8b8a2, roughness: 0.38, metalness: 0.02 });
    const vinylLight = new THREE.MeshStandardMaterial({ color: 0xf2c7b5, roughness: 0.42 });
    const outfit = new THREE.MeshStandardMaterial({ color: 0x7c4d8c, roughness: 0.72 });
    const outfitTrim = new THREE.MeshStandardMaterial({ color: 0xe8a0bf, roughness: 0.65 });
    const leggings = new THREE.MeshStandardMaterial({ color: 0x293449, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x38251f, roughness: 0.88 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x22222a, roughness: 0.5 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2a2020 });
    const smileMat = new THREE.MeshBasicMaterial({ color: 0x9c4052 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Piernas con mallas y zapatillas: silueta claramente vestida.
    this.leftLeg = this.limb(-0.13, 0.43, 0, 0.085, 0.72, leggings);
    this.rightLeg = this.limb(0.13, 0.43, 0, 0.085, 0.72, leggings);
    for (const x of [-0.13, 0.13]) {
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), shoeMat);
      shoe.position.set(x, 0.075, -0.045);
      shoe.scale.set(0.9, 0.55, 1.3);
      group.add(shoe);
    }

    // Torso con jersey de cuello alto y falda, sin anatomía sexualizada.
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.26, 0.62, 16), outfit);
    torso.position.set(0, 0.98, 0);
    torso.scale.set(1, 1, 0.72);
    group.add(torso);
    this.torso = torso;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.28, 16), outfit);
    skirt.position.set(0, 0.66, 0);
    skirt.scale.set(1, 1, 0.76);
    group.add(skirt);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.035, 8, 18), outfitTrim);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.30, 0);
    group.add(collar);

    // Corazón bordado en el jersey.
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), outfitTrim);
    badge.position.set(0, 1.06, -0.185);
    badge.rotation.y = Math.PI;
    group.add(badge);

    // Brazos articulados por el hombro, con mangas largas.
    this.leftArm = this.makeArm(-1, vinyl, outfit);
    this.rightArm = this.makeArm(1, vinyl, outfit);
    group.add(this.leftArm, this.rightArm);

    // Cuello y cabeza redondeada de vinilo, con rostro amable.
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.13, 12), vinyl);
    neck.position.set(0, 1.38, 0);
    group.add(neck);
    const head = new THREE.Group();
    head.position.set(0, 1.62, 0);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16), vinylLight);
    face.scale.set(0.92, 1.06, 0.9);
    head.add(face);
    // Pelo recogido, sin transparencias ni rasgos explícitos.
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.225, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hair.position.set(0, 0.055, 0.018);
    head.add(hair);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), hairMat);
    bun.position.set(0, 0.18, 0.12);
    head.add(bun);
    for (const x of [-0.073, 0.073]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeMat);
      eye.position.set(x, 0.025, -0.194);
      head.add(eye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), whiteMat);
      glint.position.set(x - 0.005, 0.032, -0.21);
      head.add(glint);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 6, 16, Math.PI), smileMat);
    smile.position.set(0, -0.065, -0.19);
    smile.rotation.z = Math.PI;
    head.add(smile);
    // Mejillas sonrosadas: también marcan el punto del beso en la mejilla.
    for (const x of [-0.12, 0.12]) {
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), new THREE.MeshBasicMaterial({ color: 0xe98b96, transparent: true, opacity: 0.45 }));
      blush.position.set(x, -0.04, -0.177);
      blush.scale.set(1.2, 0.6, 0.4);
      head.add(blush);
    }
    this.head = head;
    group.add(head);

    // Pequeña etiqueta de nombre y base discreta.
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.035, 20), new THREE.MeshStandardMaterial({ color: 0x5d4960, roughness: 0.6 }));
    base.position.set(0, 0.018, 0);
    group.add(base);
    this.scene.add(group);
  }

  limb(x, y, z, radius, length, material) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.9, length, 10), material);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    return mesh;
  }

  makeArm(side, vinyl, sleeve) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.24, 1.22, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.48, 10), sleeve);
    arm.position.y = -0.21;
    pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), vinyl);
    hand.position.y = -0.47;
    pivot.add(hand);
    pivot.rotation.z = side * -0.12;
    return pivot;
  }

  register(interactions) {
    interactions.push({
      position: new THREE.Vector3(this.homePosition.x, 1, this.homePosition.z),
      range: 1.65,
      multiState: true,
      label: () => this.greeted ? 'Hablar con Luna' : 'Saludar a Luna',
      action: () => this.openMenu()
    });
  }

  openMenu() {
    this.menuOpen = true;
    this.greeted = true;
    if (typeof document !== 'undefined' && document.getElementById) {
      const panel = document.getElementById('companion-panel');
      if (panel) panel.classList.remove('hidden');
    }
    if (this.onMenuChange) this.onMenuChange(true);
  }

  closeMenu() {
    this.menuOpen = false;
    if (typeof document !== 'undefined' && document.getElementById) {
      const panel = document.getElementById('companion-panel');
      if (panel) panel.classList.add('hidden');
    }
    if (this.onMenuChange) this.onMenuChange(false);
  }

  choose(gesture) {
    if (!['saludar', 'abrazo', 'beso', 'cumplido'].includes(gesture)) return false;
    this.closeMenu();
    this.pendingGesture = gesture;
    // El juego acerca la cámara primero y activa el gesto al llegar;
    // si se usa sin controlador, la animación comienza de inmediato.
    if (this.onRequestGesture) {
      this.onRequestGesture(gesture);
    } else {
      this.activateGesture();
    }
    return true;
  }

  activateGesture(gesture = this.pendingGesture) {
    if (!['saludar', 'abrazo', 'beso', 'cumplido'].includes(gesture)) return false;
    this.pendingGesture = null;
    this.state = gesture;
    this.stateTime = 0;
    this.lastGesture = gesture;
    this.affection += gesture === 'cumplido' ? 1 : 2;
    this.greeted = true;
    const messages = {
      saludar: 'Luna te devuelve el saludo con la mano 👋',
      abrazo: 'Un abrazo amistoso y suave. Luna sonríe 🤗',
      beso: 'Le das un beso cariñoso en la mejilla. Luna se sonroja 💗',
      cumplido: 'Le dices algo bonito; Luna baja la mirada, tímida 🌷'
    };
    if (this.onNotify) this.onNotify(messages[gesture]);
    if (this.onGesture) this.onGesture(gesture);
    if (gesture === 'beso') this.spawnHearts(7);
    else if (gesture === 'abrazo') this.spawnHearts(3);
    else this.spawnHearts(1);
    return true;
  }

  spawnHearts(count) {
    for (let i = 0; i < count; i++) {
      const heart = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff8fab : 0xffc2d1, transparent: true, opacity: 0.95 });
      const left = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), mat);
      left.position.x = -0.022;
      const right = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), mat);
      right.position.x = 0.022;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.047, 0.07, 4), mat);
      tip.position.y = -0.035;
      tip.rotation.set(0, Math.PI / 4, Math.PI);
      heart.add(left, right, tip);
      heart.position.set(
        this.homePosition.x + 0.18 + (Math.random() - 0.5) * 0.25,
        1.6 + Math.random() * 0.35,
        this.homePosition.z - 0.18 + (Math.random() - 0.5) * 0.2
      );
      this.scene.add(heart);
      this.hearts.push({ mesh: heart, age: 0, life: 1.5 + Math.random() * 0.8, drift: (Math.random() - 0.5) * 0.22 });
    }
  }

  update(delta) {
    this.stateTime += delta;
    const t = this.stateTime;
    const idle = Math.sin(t * 1.7) * 0.006;
    this.group.position.y = this.baseY + idle;
    this.group.rotation.y = this.baseRotationY + Math.sin(t * 0.7) * 0.025;

    // Respiración muy leve del vinilo.
    const breathe = 1 + Math.sin(t * 2.1) * 0.012;
    this.torso.scale.set(1, breathe, 0.72);

    let leftZ = 0.12, rightZ = -0.12, leftX = 0, rightX = 0, headZ = 0, headY = 0;
    if (this.state === 'saludar') {
      const wave = Math.max(0, Math.sin(t * 9)) * (t < 2.2 ? 1 : Math.max(0, 1 - (t - 2.2)));
      rightZ = 2.35 + wave * 0.28;
      rightX = 0.25;
      headZ = -0.08;
    } else if (this.state === 'abrazo') {
      const reach = Math.min(1, t * 2.4) * (t < 2.1 ? 1 : Math.max(0, 1 - (t - 2.1) * 1.4));
      leftX = rightX = 1.05 * reach;
      leftZ = -0.5 * reach;
      rightZ = 0.5 * reach;
      headZ = 0.1 * reach;
    } else if (this.state === 'beso') {
      const tilt = Math.min(1, t * 2.8) * (t < 1.8 ? 1 : Math.max(0, 1 - (t - 1.8) * 1.8));
      headZ = 0.24 * tilt;
      headY = -0.12 * tilt;
      rightX = 0.55 * tilt;
      rightZ = 0.35 * tilt;
    } else if (this.state === 'cumplido') {
      headZ = 0.12;
      headY = 0.18;
      leftZ = 0.22;
      rightZ = -0.22;
    }
    this.leftArm.rotation.x = leftX;
    this.rightArm.rotation.x = rightX;
    this.leftArm.rotation.z = leftZ;
    this.rightArm.rotation.z = rightZ;
    this.head.rotation.z = headZ;
    this.head.rotation.y = headY;

    if (this.state !== 'idle' && t > 2.8) {
      this.state = 'idle';
      this.stateTime = 0;
    }

    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const heart = this.hearts[i];
      heart.age += delta;
      heart.mesh.position.y += delta * 0.42;
      heart.mesh.position.x += delta * heart.drift;
      heart.mesh.rotation.y += delta * 1.8;
      const remain = Math.max(0, 1 - heart.age / heart.life);
      heart.mesh.scale.set(remain, remain, remain);
      heart.mesh.children.forEach(part => { if (part.material) part.material.opacity = remain; });
      if (heart.age >= heart.life) {
        this.scene.remove(heart.mesh);
        this.hearts.splice(i, 1);
      }
    }
  }
}

window.InflatableCompanion = InflatableCompanion;