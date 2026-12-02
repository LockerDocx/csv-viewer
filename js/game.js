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
    this.player = new FPSPlayer(this.camera, this.canvas, this.room.colliders, this.room.chair);
    this.scene.add(this.camera);

    // 5. Connect Sitting/Standing Callbacks
    this.player.onSitDown = () => this.handleSitDown();
    this.player.onStandUp = () => this.handleStandUp();

    // 6. UI Handlers
    this.initUI();

    // 7. Window Resize
    window.addEventListener('resize', () => this.onResize());

    // 8. Start Render Loop
    this.animate();
  }

  initUI() {
    // Start Button
    this.startBtn.addEventListener('click', () => {
      this.startScreen.classList.add('hidden');
      this.isStarted = true;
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
            if (e.code === 'Escape' || e.code === 'KeyQ') {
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

    // Update Player & Room
    if (this.player) {
      this.player.update(delta);

      // Update sitting prompt & crosshair
      if (this.player.state === 'STANDING') {
        if (this.player.canSit) {
          this.sitPrompt.classList.remove('hidden');
          this.hudCrosshair.classList.add('active-target');
        } else {
          this.sitPrompt.classList.add('hidden');
          this.hudCrosshair.classList.remove('active-target');
        }
      }
    }

    if (this.room) {
      this.room.update(time);
    }

    // Render 3D Scene
    this.renderer.render(this.scene, this.camera);
  }
}

// Boot game when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
  window.retroGame = new RetroGame();
});
