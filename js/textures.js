/**
 * Procedural Canvas Textures Generator for Three.js.
 * Guarantees zero missing external image files and offline compatibility.
 */
class TextureGenerator {
  static createTileTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d9d5c9';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#e8e5dc' : '#f0ede4';
        ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 3);
    return texture;
  }

  static createWoodFloorTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    // Base warm wood tone
    ctx.fillStyle = '#654327';
    ctx.fillRect(0, 0, 1024, 1024);

    const plankHeight = 64;
    const numPlanks = 1024 / plankHeight;

    for (let i = 0; i < numPlanks; i++) {
      const y = i * plankHeight;
      // Slight plank shade variation
      const shade = (Math.sin(i * 99) * 0.15);
      const r = Math.floor(101 * (1 + shade));
      const g = Math.floor(67 * (1 + shade));
      const b = Math.floor(39 * (1 + shade));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, y, 1024, plankHeight);

      // Plank wood grain lines
      ctx.strokeStyle = 'rgba(40, 20, 10, 0.12)';
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 14; g++) {
        ctx.beginPath();
        const startY = y + 4 + g * 4 + (Math.sin(g) * 2);
        ctx.moveTo(0, startY);
        for (let x = 0; x < 1024; x += 32) {
          ctx.lineTo(x, startY + (Math.sin((x + i * 50) * 0.02) * 2.5));
        }
        ctx.stroke();
      }

      // Staggered vertical plank joints
      const jointOffset = (i % 2) * 256 + ((i * 128) % 384);
      for (let x = jointOffset; x < 1024; x += 512) {
        ctx.fillStyle = '#221105';
        ctx.fillRect(x, y, 3, plankHeight);
        // Small nail dots near joint
        ctx.fillStyle = '#110803';
        ctx.beginPath();
        ctx.arc(x - 8, y + 16, 2, 0, Math.PI * 2);
        ctx.arc(x - 8, y + plankHeight - 16, 2, 0, Math.PI * 2);
        ctx.arc(x + 11, y + 16, 2, 0, Math.PI * 2);
        ctx.arc(x + 11, y + plankHeight - 16, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Horizontal groove separating planks
      ctx.fillStyle = '#1c0e06';
      ctx.fillRect(0, y, 1024, 2.5);
      ctx.fillStyle = 'rgba(255, 230, 190, 0.08)';
      ctx.fillRect(0, y + 2.5, 1024, 1.5);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
  }

  static createWallTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Warm vintage retro wallpaper tone (soft muted cream/olive-beige)
    ctx.fillStyle = '#c5baaa';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle vertical wallpaper stripes
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = 'rgba(168, 154, 137, 0.28)';
      ctx.fillRect(x, 0, 16, 512);
    }

    // Subtle vintage floral/damask micro-emboss dots
    ctx.fillStyle = 'rgba(145, 130, 115, 0.18)';
    for (let y = 16; y < 512; y += 32) {
      for (let x = 8; x < 512; x += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stucco noise
    const imgData = ctx.getImageData(0, 0, 512, 512);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 14;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    ctx.putImageData(imgData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 2.5);
    return texture;
  }

  static createRugTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Persian/vintage rug design
    ctx.fillStyle = '#6e1d24'; // deep burgundy
    ctx.fillRect(0, 0, 512, 512);

    // Outer border (navy blue)
    ctx.lineWidth = 24;
    ctx.strokeStyle = '#18243b';
    ctx.strokeRect(12, 12, 488, 488);

    // Inner gold border
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#d4a34b';
    ctx.strokeRect(32, 32, 448, 448);

    // Secondary decorative frame
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#2b3a55';
    ctx.strokeRect(48, 48, 416, 416);

    // Center medallion
    ctx.fillStyle = '#18243b';
    ctx.beginPath();
    ctx.ellipse(256, 256, 120, 80, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#d4a34b';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#d4a34b';
    ctx.beginPath();
    ctx.ellipse(256, 256, 60, 40, 0, 0, Math.PI * 2);
    ctx.fill();

    // Corner ornaments
    const corners = [
      [70, 70], [442, 70], [70, 442], [442, 442]
    ];
    corners.forEach(([cx, cy]) => {
      ctx.fillStyle = '#d4a34b';
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18243b';
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
    });

    // Fringe on top and bottom
    ctx.fillStyle = '#eae2d0';
    for (let x = 0; x < 512; x += 6) {
      ctx.fillRect(x, 0, 3, 10);
      ctx.fillRect(x, 502, 3, 10);
    }

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  // Facade of a distant building: dark walls with randomly lit windows.
  static createFacadeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#22262e';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 12; y < 248; y += 22) {
      for (let x = 12; x < 244; x += 20) {
        if (Math.random() > 0.42) {
          ctx.fillStyle = Math.random() > 0.35 ? '#f0cf7a' : '#9fd3e8';
          ctx.globalAlpha = 0.35 + Math.random() * 0.55;
          ctx.fillRect(x, y, 10, 13);
        }
      }
    }
    ctx.globalAlpha = 1;
    return new THREE.CanvasTexture(canvas);
  }

  static createWindowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Night sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#040714');
    grad.addColorStop(0.65, '#0b162c');
    grad.addColorStop(1, '#182b47');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Stars
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i++) {
      const sx = Math.random() * 512;
      const sy = Math.random() * 320;
      const sr = Math.random() * 1.5 + 0.5;
      ctx.globalAlpha = Math.random() * 0.7 + 0.3;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // Glowing Moon
    ctx.fillStyle = 'rgba(255, 250, 220, 0.15)';
    ctx.beginPath();
    ctx.arc(380, 90, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbe0';
    ctx.beginPath();
    ctx.arc(380, 90, 32, 0, Math.PI * 2);
    ctx.fill();

    // City skyline silhouettes
    const buildings = [
      { x: 0, w: 70, h: 220 },
      { x: 60, w: 80, h: 270 },
      { x: 130, w: 65, h: 190 },
      { x: 185, w: 90, h: 320 },
      { x: 265, w: 75, h: 240 },
      { x: 330, w: 85, h: 290 },
      { x: 405, w: 60, h: 210 },
      { x: 455, w: 60, h: 250 }
    ];

    buildings.forEach(b => {
      const topY = 512 - b.h;
      ctx.fillStyle = '#070d18';
      ctx.fillRect(b.x, topY, b.w, b.h);

      // Lit windows
      for (let wy = topY + 16; wy < 490; wy += 20) {
        for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 14) {
          if (Math.random() > 0.45) {
            ctx.fillStyle = Math.random() > 0.3 ? '#ffe28a' : '#99d9ea';
            ctx.globalAlpha = Math.random() * 0.6 + 0.4;
            ctx.fillRect(wx, wy, 7, 10);
          }
        }
      }
    });
    ctx.globalAlpha = 1.0;

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  static createPosterCyberTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');

    // Deep purple / black background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 720);
    bgGrad.addColorStop(0, '#100520');
    bgGrad.addColorStop(0.55, '#380e46');
    bgGrad.addColorStop(1, '#05020c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 720);

    // Glowing retro sun
    const sunGrad = ctx.createLinearGradient(0, 160, 0, 420);
    sunGrad.addColorStop(0, '#ffee55');
    sunGrad.addColorStop(0.5, '#ff2a75');
    sunGrad.addColorStop(1, '#7a00ff');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(256, 320, 140, 0, Math.PI * 2);
    ctx.fill();

    // Sun horizontal blind stripes
    ctx.fillStyle = '#220b33';
    for (let y = 300; y < 450; y += 14) {
      const h = (y - 280) * 0.08 + 2;
      ctx.fillRect(100, y, 312, h);
    }

    // Perspective wireframe grid
    ctx.strokeStyle = '#00f7ff';
    ctx.lineWidth = 2.5;
    const horizonY = 440;
    for (let x = -200; x <= 712; x += 45) {
      ctx.beginPath();
      ctx.moveTo(256, horizonY);
      ctx.lineTo(x, 720);
      ctx.stroke();
    }
    for (let y = horizonY; y <= 720; y += Math.pow((y - horizonY) * 0.16, 1.4) + 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Typography
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#00f7ff';
    ctx.shadowBlur = 18;
    ctx.fillText('CYBERSPACE', 256, 110);

    ctx.fillStyle = '#ff3388';
    ctx.font = 'bold 22px monospace';
    ctx.shadowColor = '#ff3388';
    ctx.shadowBlur = 12;
    ctx.fillText('NOSTALGIA PROTOCOL • 1995', 256, 150);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  static createPosterHardwareTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');

    // Dark blueprint navy background
    ctx.fillStyle = '#0b1d3a';
    ctx.fillRect(0, 0, 512, 720);

    // Blueprint grid
    ctx.strokeStyle = '#15315f';
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 720); ctx.stroke();
    }
    for (let y = 0; y < 720; y += 20) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }

    // Schematic microchip outline
    ctx.strokeStyle = '#4da3ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(136, 220, 240, 240);

    // Chip pins
    ctx.lineWidth = 2;
    for (let p = 156; p <= 356; p += 20) {
      // Top pins
      ctx.beginPath(); ctx.moveTo(p, 220); ctx.lineTo(p, 190); ctx.stroke();
      // Bottom pins
      ctx.beginPath(); ctx.moveTo(p, 460); ctx.lineTo(p, 490); ctx.stroke();
      // Left pins
      ctx.beginPath(); ctx.moveTo(136, p + 40); ctx.lineTo(106, p + 40); ctx.stroke();
      // Right pins
      ctx.beginPath(); ctx.moveTo(376, p + 40); ctx.lineTo(406, p + 40); ctx.stroke();
    }

    // Inner silicon die
    ctx.fillStyle = '#11294d';
    ctx.fillRect(176, 260, 160, 160);
    ctx.strokeRect(176, 260, 160, 160);

    // Titles
    ctx.fillStyle = '#8bc34a';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CPU ARCHITECTURE', 256, 90);

    ctx.fillStyle = '#a8c7ed';
    ctx.font = '16px monospace';
    ctx.fillText('32-BIT CISC PROCESSOR SCHEMATICS', 256, 125);
    ctx.fillText('C:\\SYSTEM\\HARDWARE_SPEC.DOC', 256, 640);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  static createCorkboardTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');

    // Cork background
    ctx.fillStyle = '#b58855';
    ctx.fillRect(0, 0, 512, 360);
    // Cork grain
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(90, 55, 25, 0.15)' : 'rgba(235, 195, 145, 0.15)';
      ctx.fillRect(Math.random() * 512, Math.random() * 360, Math.random() * 3 + 1, Math.random() * 3 + 1);
    }

    // Sticky Note 1 (Yellow)
    ctx.save();
    ctx.translate(60, 50);
    ctx.rotate(-0.06);
    ctx.fillStyle = '#fff475';
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 8;
    ctx.fillRect(0, 0, 110, 110);
    ctx.fillStyle = '#cc0000'; // pin
    ctx.beginPath(); ctx.arc(55, 8, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#333';
    ctx.font = '13px sans-serif';
    ctx.fillText('TODO:', 12, 35);
    ctx.fillText('• Check XML logs', 12, 55);
    ctx.fillText('• Backup drives', 12, 75);
    ctx.fillText('• Fix incidencias', 12, 95);
    ctx.restore();

    // Sticky Note 2 (Pink)
    ctx.save();
    ctx.translate(220, 70);
    ctx.rotate(0.08);
    ctx.fillStyle = '#ffafcc';
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 8;
    ctx.fillRect(0, 0, 115, 115);
    ctx.fillStyle = '#0055ff'; // pin
    ctx.beginPath(); ctx.arc(57, 8, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.font = '12px monospace';
    ctx.fillText('PASSWORDS:', 10, 32);
    ctx.fillText('ROOT: ****', 10, 52);
    ctx.fillText('PORT: 8080', 10, 72);
    ctx.fillText('NOSTALGIA-OS', 10, 92);
    ctx.restore();

    // Polaroid Photo
    ctx.save();
    ctx.translate(370, 110);
    ctx.rotate(-0.04);
    ctx.fillStyle = '#f8f8f8';
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 8;
    ctx.fillRect(0, 0, 110, 130);
    ctx.fillStyle = '#3a6073'; // photo inner
    ctx.fillRect(10, 10, 90, 85);
    ctx.fillStyle = '#888';
    ctx.font = '11px sans-serif';
    ctx.fillText('Server Room 95', 14, 115);
    ctx.fillStyle = '#e63946'; // pin
    ctx.beginPath(); ctx.arc(55, 6, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  static createAlarmClockTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#151515';
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = '#333';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 116);

    // Glowing red 7-segment digital time
    ctx.fillStyle = '#ff2222';
    ctx.font = 'bold 54px monospace';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff0000';
    ctx.shadowBlur = 15;
    ctx.fillText('23:42', 128, 80);

    ctx.font = '14px monospace';
    ctx.fillText('PM • RETRO-CLOCK', 128, 108);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  static createDynamicScreen() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);

    let frame = 0;
    const update = (time) => {
      frame++;
      // Phosphor dark green CRT background
      ctx.fillStyle = '#061309';
      ctx.fillRect(0, 0, 512, 384);

      // CRT Scanlines
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      for (let y = 0; y < 384; y += 4) {
        ctx.fillRect(0, y, 512, 2);
      }

      // Glowing phosphor text
      ctx.fillStyle = '#38d9a9';
      ctx.shadowColor = '#38d9a9';
      ctx.shadowBlur = 8;
      ctx.font = '16px monospace';
      ctx.textAlign = 'left';

      ctx.fillText('╔══════════════════════════════════════════════╗', 20, 36);
      ctx.fillText('║         NOSTALGIAXML OS — TERMINAL CRT       ║', 20, 58);
      ctx.fillText('╚══════════════════════════════════════════════╝', 20, 80);

      ctx.fillStyle = '#51cf66';
      ctx.fillText('BIOS VERSION 4.05 • MEMORY: 640 KB OK', 25, 120);
      ctx.fillText('INCIDENT DATABASE MOUNTED AT C:\\INCIDENCIAS', 25, 145);
      ctx.fillText('SUBSYSTEM: XML VALIDATOR & RULE ENGINE', 25, 170);

      // Status indicator
      const pulse = Math.sin(time * 4) > 0;
      ctx.fillStyle = '#f5a623';
      ctx.fillText(`ESTADO: ESPERANDO USUARIO ${pulse ? '●' : '○'}`, 25, 215);

      // Action prompt
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('► SIÉNTATE EN EL PC PARA INICIAR', 25, 270);
      ctx.fillStyle = '#38d9a9';
      ctx.font = '15px monospace';
      ctx.fillText('[ Presiona E o Clic cerca de la silla ]', 25, 305);

      // Blinking cursor
      if (Math.floor(time * 2) % 2 === 0) {
        ctx.fillStyle = '#51cf66';
        ctx.fillRect(400, 255, 14, 20);
      }

      // Vignette shadow around CRT borders
      const vigGrad = ctx.createRadialGradient(256, 192, 120, 256, 192, 260);
      vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vigGrad.addColorStop(1, 'rgba(0,0,0,0.65)');
      ctx.fillStyle = vigGrad;
      ctx.fillRect(0, 0, 512, 384);

      texture.needsUpdate = true;
    };

    return { canvas, ctx, texture, update };
  }
}

window.TextureGenerator = TextureGenerator;
