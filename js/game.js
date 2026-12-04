/**
 * Main Game Controller.
 * Manages 3D Scene, WebGL loop, UI HUD, Sitting/Standing flow,
 * and embedding the interactive NostalgiaXML OS HTML program.
 */
class RetroGame {
  constructor() {
    this.container = document.getElementById('game-container');
    this.canvas = document.getElementById('game-canvas');
    this.hudCrosshair = document.getElementById('hud-crosshair');
    this.sitPrompt = document.getElementById('sit-prompt');
    this.pcOverlay = document.getElementById('pc-screen-overlay');
    this.pcIframe = document.getElementById('pc-iframe');
    this.standUpBtn = document.getElementById('stand-up-btn');
    this.startScreen = document.getElementById('start-screen');
    this.startBtn = document.getElementById('start-btn');
    this.muteBtn = document.getElementById('mute-btn');
    this.roomName = document.getElementById('room-name');
    this.worldClock = document.getElementById('world-clock');
    this.carryBadge = document.getElementById('carry-badge');
    this.toast = document.getElementById('hud-toast');
    this.companionPanel = document.getElementById('companion-panel');
    this.affectionBadge = document.getElementById('affection-badge');
    this.companionFade = document.getElementById('companion-fade');
    this.activityStatus = document.getElementById('activity-status');
    this.activityLabel = document.getElementById('activity-label');
    this.activityProgress = document.getElementById('activity-progress');
    this.windowConfirm = document.getElementById('window-confirm');
    this.endingFade = document.getElementById('ending-fade');
    this.gameOver = document.getElementById('game-over');
    this.skipEnding = document.getElementById('skip-ending');
    this.toastTimer = null;
    this.companionFadeTimers = [];

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.room = null;
    this.player = null;

    this.isStarted = false;
    this.isMuted = false;

    if (typeof THREE === 'undefined') {
      console.warn("Three.js not loaded. Check internet connection.");
      const startCard = document.querySelector('.start-card');
      if (startCard) {
        startCard.innerHTML = `
          <h2 style="color: #ff6b6b; font-family: 'Silkscreen', monospace; font-size: 20px;">Three.js no detectado</h2>
          <p style="color: #cbd5e1; line-height: 1.6; font-size: 14px;">
            El videojuego en 3D requiere la biblioteca Three.js (cargada automáticamente por CDN).
            Por favor, abre la página con conexión a Internet o coloca three.min.js en el proyecto.
          </p>
          <button onclick="location.reload()" style="background: #38d9a9; color: #111; padding: 12px 24px; font-weight: bold; border-radius: 6px; cursor: pointer; border: none; font-family: 'Silkscreen', monospace;">REINTENTAR</button>
        `;
      }
      return;
    }

    this.clock = new THREE.Clock();
    this.init();
  }

  init() {
    // 1. Three.js Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0e1520);
    this.scene.fog = new THREE.FogExp2(0x0e1520, 0.04);

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.05, 50);

    // 2. WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    // 3. Build Room & Environment
    const roomBuilder = new RoomBuilder(this.scene);
    this.room = roomBuilder.build();

    // 4. Setup First Person Player
    this.player = new FPSPlayer(this.camera, this.canvas, this.room.colliders, this.room.chair, this.room.bed, this.room.interactions);
    this.scene.add(this.camera);

    // Luna: compañera inflable adulta y siempre vestida. Sus gestos son
    // cariñosos y aptos para todos los públicos, nunca sexuales.
    const companion = this.room.companion;
    if (companion) {
      companion.onNotify = (message) => this.showToast(message);
      companion.onMenuChange = (open) => this.handleCompanionMenu(open);
      companion.onRequestGesture = (gesture) => this.beginCompanionGesture(gesture);
    }

    // 5. Connect Sitting/Standing Callbacks
    this.player.onSitDown = () => this.handleSitDown();
    this.player.onStandUp = () => this.handleStandUp();
    this.player.onCompanionGesture = (gesture) => this.handleCompanionGesture(gesture);
    this.player.onCompanionEnd = () => this.endCompanionMoment();

    this.room.house.onActivityStart = (duration, pose) => {
      if (!this.player.startActivity(duration, pose)) return false;
      if (['wash', 'pour', 'scrub'].includes(pose)) window.RetroAudio.playWaterFillSound();
      return true;
    };
    this.room.window.onRequestEnding = () => this.requestWindowEnding();
    this.player.onEndingFrame = opacity => { this.endingFade.style.opacity = opacity; };
    this.player.onGameOver = () => this.showGameOver();

    // 6. UI Handlers
    this.initUI();

    // House simulation notifications (cooking, toilet, shower...).
    window.retroNotify = (message) => this.showToast(message);

    // 7. Window Resize
    window.addEventListener('resize', () => this.onResize());

    // 8. Start Render Loop
    this.animate();
  }

  initUI() {
    document.getElementById('window-cancel').addEventListener('click', () => this.cancelWindowEnding());
    this.windowConfirm.addEventListener('cancel', e => { e.preventDefault(); this.cancelWindowEnding(); });
    document.getElementById('window-confirm-btn').addEventListener('click', () => this.confirmWindowEnding());
    this.skipEnding.addEventListener('click', () => this.player.finishWindowEnding());
    this.gameOver.addEventListener('cancel', e => e.preventDefault());
    document.getElementById('restart-btn').addEventListener('click', () => window.location.reload());
    document.getElementById('ending-reduced-motion').checked = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    // Start Button
    this.startBtn.addEventListener('click', () => {
      this.startScreen.classList.add('hidden');
      this.isStarted = true;
      this.player.enabled = true;
      window.RetroAudio.init();
      this.canvas.requestPointerLock();
    });

    // Stand Up Button
    this.standUpBtn.addEventListener('click', () => {
      window.RetroAudio.playClickSound();
      this.player.startStanding();
    });

    // Mute Audio Toggle
    this.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const enabled = window.RetroAudio.toggleMute();
      this.muteBtn.innerHTML = enabled ? '🔊' : '🔇';
    });

    // Pre-hook iframe key listeners when loaded
    const attachIframeKeyListeners = () => {
      try {
        const iframeWin = this.pcIframe.contentWindow;
        if (iframeWin && !iframeWin._retroKeyHooked) {
          iframeWin._retroKeyHooked = true;
          iframeWin.addEventListener('keydown', (e) => {
            const editing = e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
            if (e.code === 'Escape' || (e.code === 'KeyQ' && !editing)) {
              this.player.startStanding();
            }
          });
        }
      } catch (e) {
        // Cross-origin fallback
      }
    };

    this.pcIframe.addEventListener('load', attachIframeKeyListeners);
    attachIframeKeyListeners();

    // Menú de gestos de Luna.
    if (this.companionPanel) {
      this.companionPanel.querySelectorAll('[data-gesture]').forEach(button => {
        button.addEventListener('click', (e) => {
          e.stopPropagation();
          window.RetroAudio.init();
          const companion = this.room && this.room.companion;
          if (companion) companion.choose(button.dataset.gesture);
        });
      });
      const closeButton = document.getElementById('companion-close');
      if (closeButton) {
        closeButton.addEventListener('click', (e) => {
          e.stopPropagation();
          this.closeCompanionMenu();
        });
      }
      document.addEventListener('keydown', (e) => {
        if (e.code === 'Escape' && this.room && this.room.companion && this.room.companion.menuOpen) {
          e.stopPropagation();
          this.closeCompanionMenu();
        }
      }, true);
    }
  }

  requestWindowEnding() {
    if (!this.isStarted || this.player.state !== 'STANDING' || this.player.inputLocked || !this.room.window.canExit()) return;
    if (Math.hypot(this.player.position.x + 3.25, this.player.position.z - 0.2) > 1.6) return;
    this.player.clearMovement();
    this.player.inputLocked = true;
    if (document.exitPointerLock) document.exitPointerLock();
    this.windowConfirm.showModal();
    document.getElementById('window-cancel').focus();
  }

  cancelWindowEnding() {
    if (!this.windowConfirm.open) return;
    this.windowConfirm.close();
    this.player.inputLocked = false;
    this.player.clearMovement();
    this.canvas.focus();
    this.showToast('Sigues en casa. Haz clic en el juego para volver a mirar.');
  }

  confirmWindowEnding() {
    if (!this.windowConfirm.open) return;
    const reduced = document.getElementById('ending-reduced-motion').checked;
    this.windowConfirm.close();
    if (!this.player.startWindowEnding(this.room.window, reduced)) {
      this.player.inputLocked = false;
      this.showToast('Acércate al centro de la ventana abierta, sin muebles delante.');
      this.canvas.focus();
      return;
    }
    this.hudCrosshair.classList.add('hidden');
    this.sitPrompt.classList.add('hidden');
    document.getElementById('resume-look-hint').classList.add('hidden');
    this.skipEnding.classList.remove('hidden');
    this.skipEnding.focus();
  }

  showGameOver() {
    this.skipEnding.classList.add('hidden');
    this.endingFade.style.opacity = 1;
    if (document.exitPointerLock) document.exitPointerLock();
    const audio = window.RetroAudio;
    if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend();
    this.gameOver.showModal();
    document.getElementById('restart-btn').focus();
  }

  // ------------------------------------------------------- Luna / compañera
  handleCompanionMenu(open) {
    if (!this.player) return;
    if (open) {
      if (document.exitPointerLock) document.exitPointerLock();
      this.player.inputLocked = true;
      this.player.clearMovement();
      if (this.sitPrompt) this.sitPrompt.classList.add('hidden');
      if (this.hudCrosshair) this.hudCrosshair.classList.add('hidden');
    } else {
      this.player.inputLocked = false;
      if (this.hudCrosshair) this.hudCrosshair.classList.remove('hidden');
    }
  }

  closeCompanionMenu() {
    if (this.room && this.room.companion) this.room.companion.closeMenu();
    if (this.isStarted && this.canvas.requestPointerLock) this.canvas.requestPointerLock();
  }

  beginCompanionGesture(gesture) {
    if (!this.player || this.player.state !== 'STANDING') return;
    this.player.inputLocked = true;
    if (this.sitPrompt) this.sitPrompt.classList.add('hidden');
    if (this.hudCrosshair) this.hudCrosshair.classList.add('hidden');
    this.player.startCompanionGesture(this.room.companion, gesture);
  }

  handleCompanionGesture(gesture) {
    const companion = this.room && this.room.companion;
    if (!companion) return;
    companion.activateGesture(gesture);
    if (gesture === 'beso') {
      window.RetroAudio.playKissSound();
      // Fundido rosa breve: el beso es en la mejilla y no hay nada explícito.
      this.companionFadeTimers.forEach(clearTimeout);
      this.companionFadeTimers = [
        setTimeout(() => {
          if (this.companionFade) this.companionFade.classList.add('active');
        }, 550),
        setTimeout(() => {
          if (this.companionFade) this.companionFade.classList.remove('active');
        }, 2050)
      ];
    } else {
      window.RetroAudio.playWarmGestureSound();
    }
  }

  endCompanionMoment() {
    this.player.inputLocked = false;
    if (this.hudCrosshair) this.hudCrosshair.classList.remove('hidden');
    const companion = this.room && this.room.companion;
    if (companion && this.affectionBadge) {
      this.affectionBadge.textContent = `💗 Cariño: ${companion.affection}`;
      this.affectionBadge.classList.remove('hidden');
    }
    const resumeHint = document.getElementById('resume-look-hint');
    if (resumeHint) {
      resumeHint.textContent = 'Haz clic en la pantalla para seguir caminando';
      resumeHint.classList.remove('hidden');
      const hideHint = () => {
        resumeHint.classList.add('hidden');
        document.removeEventListener('pointerlockchange', hideHint);
      };
      document.addEventListener('pointerlockchange', hideHint);
    }
  }

  handleSitDown() {
    // Exit pointer lock so user can interact with the PC screen
    if (document.exitPointerLock) {
      document.exitPointerLock();
    }

    // Hide walking prompt
    this.sitPrompt.classList.add('hidden');
    this.hudCrosshair.classList.add('hidden');

    // Trigger CRT power-on zoom overlay
    this.pcOverlay.classList.remove('hidden');
    this.pcOverlay.classList.add('active');

    // Trigger CRT power-on scanline flash
    const crtFlash = document.getElementById('crt-turn-on-flash');
    if (crtFlash) {
      crtFlash.classList.add('flash-anim');
      setTimeout(() => crtFlash.classList.remove('flash-anim'), 600);
    }
  }

  handleStandUp() {
    // Hide PC Overlay
    this.pcOverlay.classList.remove('active');
    this.canvas.focus();
    setTimeout(() => {
      this.pcOverlay.classList.add('hidden');
    }, 350);

    // Show HUD
    this.hudCrosshair.classList.remove('hidden');

    // Give instructions to click to resume walking
    const resumeHint = document.getElementById('resume-look-hint');
    if (resumeHint) {
      resumeHint.classList.remove('hidden');
      const hideHint = () => {
        resumeHint.classList.add('hidden');
        document.removeEventListener('pointerlockchange', hideHint);
      };
      document.addEventListener('pointerlockchange', hideHint);
    }
  }

  showToast(message) {
    if (!message || !this.toast) return;
    this.toast.textContent = message;
    this.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.classList.add('hidden'), 3400);
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const delta = Math.min(this.clock.getDelta(), 0.1);
    const time = this.clock.getElapsedTime();
    // A terminal state: no simulation, audio automation or world rendering behind the ending.
    if (this.player && this.player.state === 'GAME_OVER') return;

    // Update Player & Room
    if (this.player) {
      this.player.update(delta);
      if (this.player.state === 'GAME_OVER') return;
      const { x, z } = this.player.position;
      const area = z < 2.8 ? 'Dormitorio' : z < 4.6 ? 'Recibidor' : z < 8.2 ? 'Salón' : x > 3.4 ? 'Baño' : 'Cocina';
      if (this.roomName.textContent !== area) this.roomName.textContent = area;

      // Show the action the player is looking at, or the bed exit controls.
      const target = this.player.state === 'STANDING' && !this.player.inputLocked && this.player.target;
      const lying = this.player.state === 'LYING';
      if (this.isStarted && !this.player.inputLocked && (target || lying)) {
        this.sitPrompt.querySelector('.prompt-text').textContent = lying ? 'Levantarse de la cama' : target.label();
        const secondary = target && target.secondaryLabel ? target.secondaryLabel() : '';
        this.sitPrompt.querySelector('.prompt-sub').textContent = lying ? 'Pulsa E, Q o ESC para levantarte' : secondary || 'Pulsa E o haz clic para interactuar';
        this.sitPrompt.classList.remove('hidden');
      } else {
        this.sitPrompt.classList.add('hidden');
      }
      this.hudCrosshair.classList.toggle('active-target', Boolean(target));
    }

    if (this.room) {
      this.room.update(time, delta, this.player.position);
      // Day/night clock and carrying badge.
      const world = this.room.world;
      if (world && this.worldClock) {
        const label = `${world.clockString()} · ${world.phaseName()}`;
        if (this.worldClock.textContent !== label) this.worldClock.textContent = label;
      }
      if (this.room.house && this.carryBadge) {
        const carrying = this.room.house.sim.carrying;
        const plate = this.room.house.sim.plate;
        let text = '';
        if (carrying) text = `Manos: ${carrying.name}${carrying.cooked ? ' (cocinado)' : ''}`;
        if (plate.held) text = `${text ? text + ' · ' : ''}Plato${plate.content ? ` con ${plate.content}` : plate.dirty ? ' sucio' : ' limpio'}`;
        this.carryBadge.textContent = text;
        this.carryBadge.classList.toggle('hidden', !text);
        const active = this.room.house.activity;
        this.activityStatus.classList.toggle('hidden', !active);
        if (active) {
          if (this.activityLabel.textContent !== active.label) this.activityLabel.textContent = active.label;
          this.activityProgress.value = Math.min(1, active.elapsed / active.duration);
        }
        const handsVisible = ['STANDING', 'ACTIVITY'].includes(this.player.state);
        this.player.heldPlate.visible = handsVisible && plate.held;
        this.player.heldFood.visible = Boolean(plate.content);
        this.player.heldPlate.material.color.setHex(plate.dirty ? 0xb7aa86 : 0xe9e5da);
        const action = this.player.activity;
        this.player.spoon.visible = Boolean(action && action.pose === 'eat');
        this.player.drinkingGlass.visible = Boolean(action && action.pose === 'drink' && action.elapsed / action.duration > 0.12 && action.elapsed / action.duration < 0.88);
      }
    }

    // Render 3D Scene
    this.renderer.render(this.scene, this.camera);
  }
}

// Boot game when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
  window.retroGame = new RetroGame();
});
