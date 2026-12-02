/* ==========================================================================
   LA HABITACIÓN — pequeño motor 3D en primera persona (WebGL, sin librerías)

   El mapa completo es una habitación. Puedes recorrerla, pero la única
   interacción disponible es sentarte en la silla: al hacerlo se abre la
   pantalla del PC con el programa NostalgiaXML OS.
   ========================================================================== */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('game-canvas');
  const gl = canvas.getContext('webgl', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  }) || canvas.getContext('experimental-webgl');

  function showFatalFallback() {
    $('webgl-error').style.display = 'grid';
    $('start-button').disabled = true;
    $('direct-pc-button').disabled = true;
  }

  if (!gl) {
    showFatalFallback();
    return;
  }

  // --------------------------------------------------------------------------
  // Utilidades matemáticas (matrices column-major, igual que WebGL)
  // --------------------------------------------------------------------------
  const Mat4 = {
    identity() {
      return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    },

    multiply(a, b) {
      const out = new Float32Array(16);
      for (let col = 0; col < 4; col++) {
        for (let row = 0; row < 4; row++) {
          out[col * 4 + row] =
            a[row] * b[col * 4] +
            a[4 + row] * b[col * 4 + 1] +
            a[8 + row] * b[col * 4 + 2] +
            a[12 + row] * b[col * 4 + 3];
        }
      }
      return out;
    },

    perspective(fovY, aspect, near, far) {
      const f = 1 / Math.tan(fovY / 2);
      const nf = 1 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
      ]);
    },

    translation(x, y, z) {
      const out = Mat4.identity();
      out[12] = x; out[13] = y; out[14] = z;
      return out;
    },

    scaling(x, y, z) {
      return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
    },

    rotationX(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
    },

    rotationY(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
    },

    rotationZ(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    },

    // Cámara mirando desde `eye` hacia `center`, con el eje Y hacia arriba.
    lookAt(eye, center, up) {
      let zx = eye[0] - center[0];
      let zy = eye[1] - center[1];
      let zz = eye[2] - center[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;

      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      return new Float32Array([
        xx, yx, zx, 0,
        xy, yy, zy, 0,
        xz, yz, zz, 0,
        -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
        -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
        -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
        1
      ]);
    },

    // Matriz de normales a partir de una transformación afín 4x4.
    normalMatrix(m) {
      const a00 = m[0], a01 = m[1], a02 = m[2];
      const a10 = m[4], a11 = m[5], a12 = m[6];
      const a20 = m[8], a21 = m[9], a22 = m[10];
      const b01 = a22 * a11 - a12 * a21;
      const b11 = -a22 * a10 + a12 * a20;
      const b21 = a21 * a10 - a11 * a20;
      let det = a00 * b01 + a01 * b11 + a02 * b21;
      if (!det) return new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      det = 1 / det;
      return new Float32Array([
        b01 * det,
        (-a22 * a01 + a02 * a21) * det,
        (a12 * a01 - a02 * a11) * det,
        b11 * det,
        (a22 * a00 - a02 * a20) * det,
        (-a12 * a00 + a02 * a10) * det,
        b21 * det,
        (-a21 * a00 + a01 * a20) * det,
        (a11 * a00 - a01 * a10) * det
      ]);
    }
  };

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(t) { return t * t * (3 - 2 * t); }

  // --------------------------------------------------------------------------
  // Shaders
  // --------------------------------------------------------------------------
  const VERTEX_SHADER = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec2 aUV;

    uniform mat4 uModel;
    uniform mat4 uViewProjection;
    uniform mat3 uNormalMatrix;

    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vUV;

    void main() {
      vec4 world = uModel * vec4(aPosition, 1.0);
      vWorldPos = world.xyz;
      vNormal = normalize(uNormalMatrix * aNormal);
      vUV = aUV;
      gl_Position = uViewProjection * world;
    }
  `;

  const FRAGMENT_SHADER = `
    precision mediump float;

    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vUV;

    uniform vec3 uColor;
    uniform vec3 uCameraPos;
    uniform sampler2D uTexture;
    uniform float uUseTexture;
    uniform float uEmissive;
    uniform float uGloss;
    uniform float uAlpha;

    void main() {
      vec3 base = uColor;
      if (uUseTexture > 0.5) {
        base *= texture2D(uTexture, vUV).rgb;
      }

      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCameraPos - vWorldPos);

      // Luz cálida de la ventana + relleno frío suave.
      vec3 sunDir = normalize(vec3(-0.55, 0.82, 0.34));
      vec3 sunColor = vec3(1.0, 0.78, 0.49);
      float sunDiff = max(dot(N, sunDir), 0.0);
      vec3 H = normalize(sunDir + V);
      float sunSpec = pow(max(dot(N, H), 0.0), mix(8.0, 72.0, uGloss)) * uGloss;

      // Bombilla cálida del techo y pequeña lámpara del escritorio.
      vec3 toBulb = vec3(0.1, 2.62, 0.3) - vWorldPos;
      float bulbDist = length(toBulb);
      vec3 bulbDir = toBulb / max(bulbDist, 0.001);
      float bulbDiff = max(dot(N, bulbDir), 0.0) * (2.7 / (1.0 + bulbDist * bulbDist * 0.34));

      vec3 toLamp = vec3(-0.86, 1.25, -2.12) - vWorldPos;
      float lampDist = length(toLamp);
      vec3 lampDir = toLamp / max(lampDist, 0.001);
      float lampDiff = max(dot(N, lampDir), 0.0) * (1.2 / (1.0 + lampDist * lampDist * 0.7));

      vec3 ambient = vec3(0.25, 0.225, 0.19);
      vec3 lighting = ambient
        + sunColor * (sunDiff * 0.74 + sunSpec * 0.5)
        + vec3(1.0, 0.67, 0.34) * bulbDiff * 0.36
        + vec3(1.0, 0.55, 0.24) * lampDiff * 0.48;

      // Atenuación muy ligera por distancia para dar profundidad.
      float viewDist = length(uCameraPos - vWorldPos);
      lighting *= 1.0 - clamp((viewDist - 6.0) * 0.025, 0.0, 0.13);

      vec3 color = base * lighting + base * uEmissive;
      // Gamma suave y viñeta de ambiente.
      color = pow(max(color, vec3(0.0)), vec3(0.92));
      gl_FragColor = vec4(color, uAlpha);
    }
  `;

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error('Error de shader: ' + gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compileShader(gl.VERTEX_SHADER, VERTEX_SHADER));
    gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error('Error enlazando programa: ' + gl.getProgramInfoLog(program));
    }
  } catch (error) {
    console.error(error);
    showFatalFallback();
    return;
  }

  gl.useProgram(program);

  const attribs = {
    position: gl.getAttribLocation(program, 'aPosition'),
    normal: gl.getAttribLocation(program, 'aNormal'),
    uv: gl.getAttribLocation(program, 'aUV')
  };

  const uniforms = {};
  [
    'uModel', 'uViewProjection', 'uNormalMatrix', 'uColor', 'uCameraPos',
    'uTexture', 'uUseTexture', 'uEmissive', 'uGloss', 'uAlpha'
  ].forEach((name) => { uniforms[name] = gl.getUniformLocation(program, name); });

  // --------------------------------------------------------------------------
  // Geometría procedural
  // --------------------------------------------------------------------------
  function createMesh(positions, normals, uvs, indices) {
    const mesh = {
      position: gl.createBuffer(),
      normal: gl.createBuffer(),
      uv: gl.createBuffer(),
      index: gl.createBuffer(),
      count: indices.length
    };

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.position);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normal);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    return mesh;
  }

  function bindMesh(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.position);
    gl.enableVertexAttribArray(attribs.position);
    gl.vertexAttribPointer(attribs.position, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normal);
    gl.enableVertexAttribArray(attribs.normal);
    gl.vertexAttribPointer(attribs.normal, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
    gl.enableVertexAttribArray(attribs.uv);
    gl.vertexAttribPointer(attribs.uv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
  }

  function buildCube() {
    const positions = [], normals = [], uvs = [], indices = [];
    const faces = [
      { n: [0, 0, 1],  c: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
      { n: [0, 0, -1], c: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
      { n: [1, 0, 0],  c: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
      { n: [-1, 0, 0], c: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
      { n: [0, 1, 0],  c: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
      { n: [0, -1, 0], c: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] }
    ];
    faces.forEach((face, i) => {
      face.c.forEach((p) => {
        positions.push(p[0] * 0.5, p[1] * 0.5, p[2] * 0.5);
        normals.push(face.n[0], face.n[1], face.n[2]);
      });
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      const o = i * 4;
      indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    return createMesh(positions, normals, uvs, indices);
  }

  function buildPlane() {
    return createMesh(
      [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5],
      [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      [0, 0, 1, 0, 1, 1, 0, 1],
      [0, 1, 2, 0, 2, 3]
    );
  }

  // Plano vertical (XY) con el lado visible hacia +Z y UVs sin voltear.
  function buildVerticalPlane() {
    return createMesh(
      [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
      [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
      [0, 0, 1, 0, 1, 1, 0, 1],
      [0, 1, 2, 0, 2, 3]
    );
  }

  function buildCylinder(segments) {
    const positions = [], normals = [], uvs = [], indices = [];
    const sides = segments || 20;

    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const x = Math.cos(a), z = Math.sin(a);
      positions.push(x * 0.5, -0.5, z * 0.5, x * 0.5, 0.5, z * 0.5);
      normals.push(x, 0, z, x, 0, z);
      uvs.push(i / sides, 0, i / sides, 1);
      if (i < sides) {
        const o = i * 2;
        indices.push(o, o + 1, o + 3, o, o + 3, o + 2);
      }
    }

    // Tapas
    for (const sign of [-1, 1]) {
      const centerIndex = positions.length / 3;
      positions.push(0, sign * 0.5, 0);
      normals.push(0, sign, 0);
      uvs.push(0.5, 0.5);
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        positions.push(Math.cos(a) * 0.5, sign * 0.5, Math.sin(a) * 0.5);
        normals.push(0, sign, 0);
        uvs.push(Math.cos(a) * 0.5 + 0.5, Math.sin(a) * 0.5 + 0.5);
        if (i < sides) {
          const a0 = centerIndex + 1 + i;
          const a1 = a0 + 1;
          if (sign > 0) indices.push(centerIndex, a1, a0);
          else indices.push(centerIndex, a0, a1);
        }
      }
    }
    return createMesh(positions, normals, uvs, indices);
  }

  function buildSphere(segments, rings) {
    const positions = [], normals = [], uvs = [], indices = [];
    const cols = segments || 20, rows = rings || 12;
    for (let y = 0; y <= rows; y++) {
      const v = y / rows;
      const phi = v * Math.PI;
      for (let x = 0; x <= cols; x++) {
        const u = x / cols;
        const theta = u * Math.PI * 2;
        const nx = Math.sin(phi) * Math.cos(theta);
        const ny = Math.cos(phi);
        const nz = Math.sin(phi) * Math.sin(theta);
        positions.push(nx * 0.5, ny * 0.5, nz * 0.5);
        normals.push(nx, ny, nz);
        uvs.push(u, 1 - v);
      }
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const a = y * (cols + 1) + x;
        const b = a + cols + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return createMesh(positions, normals, uvs, indices);
  }

  const meshes = {
    cube: buildCube(),
    plane: buildPlane(),
    verticalPlane: buildVerticalPlane(),
    cylinder: buildCylinder(24),
    cylinder12: buildCylinder(12),
    sphere: buildSphere(20, 12)
  };

  // --------------------------------------------------------------------------
  // Texturas procedurales (canvas → WebGL)
  // --------------------------------------------------------------------------
  function makeTexture(width, height, painter, repeat) {
    const c = document.createElement('canvas');
    c.width = width; c.height = height;
    const ctx = c.getContext('2d');
    painter(ctx, width, height);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (repeat) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    return texture;
  }

  function noise(ctx, w, h, amount, alpha) {
    const image = ctx.getImageData(0, 0, w, h);
    const data = image.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (Math.random() - 0.5) * amount;
      data[i] = clamp(data[i] + n, 0, 255);
      data[i + 1] = clamp(data[i + 1] + n, 0, 255);
      data[i + 2] = clamp(data[i + 2] + n, 0, 255);
      data[i + 3] = alpha === undefined ? data[i + 3] : alpha;
    }
    ctx.putImageData(image, 0, 0);
  }

  const textures = {};

  textures.floor = makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#765035'; ctx.fillRect(0, 0, w, h);
    const rows = 8, rh = h / rows;
    for (let y = 0; y < rows; y++) {
      const offset = (y % 2) * 90;
      for (let x = -1; x < 5; x++) {
        const px = x * 150 + offset;
        const shade = 91 + Math.floor(Math.random() * 24);
        ctx.fillStyle = `rgb(${shade + 25},${shade + 2},${shade - 18})`;
        ctx.fillRect(px + 2, y * rh + 2, 146, rh - 4);
        ctx.strokeStyle = 'rgba(42,20,8,0.42)';
        ctx.lineWidth = 1.3;
        for (let g = 0; g < 5; g++) {
          ctx.beginPath();
          const gy = y * rh + 8 + g * (rh / 6);
          ctx.moveTo(px + 4, gy);
          ctx.bezierCurveTo(px + 40, gy + Math.random() * 7 - 3, px + 100, gy + Math.random() * 7 - 3, px + 145, gy);
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(34,18,8,0.7)';
      ctx.fillRect(0, y * rh, w, 2);
    }
    noise(ctx, w, h, 22);
  }, true);

  textures.wall = makeTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#a8957b'; ctx.fillRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(62,44,27,0.16)');
    grad.addColorStop(0.6, 'rgba(255,239,210,0.05)');
    grad.addColorStop(1, 'rgba(39,25,15,0.22)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 15);
  }, true);

  textures.ceiling = makeTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b7aa95'; ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 12);
  }, true);

  textures.wood = makeTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6a4228'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      const y = Math.random() * h;
      ctx.strokeStyle = `rgba(38,18,6,${0.08 + Math.random() * 0.16})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath(); ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + Math.random() * 8, w * 0.7, y - Math.random() * 8, w, y);
      ctx.stroke();
    }
    noise(ctx, w, h, 14);
  }, true);

  textures.rug = makeTexture(512, 340, (ctx, w, h) => {
    ctx.fillStyle = '#5d2925'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c39a56'; ctx.lineWidth = 10; ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.strokeStyle = '#2e1b1a'; ctx.lineWidth = 5; ctx.strokeRect(35, 35, w - 70, h - 70);
    ctx.strokeStyle = '#a87a3f'; ctx.lineWidth = 3; ctx.strokeRect(49, 49, w - 98, h - 98);
    for (let y = 70; y < h - 55; y += 48) {
      for (let x = 70; x < w - 55; x += 58) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = ((x + y) / 10 | 0) % 2 ? '#8a4936' : '#b37a45';
        ctx.fillRect(-12, -12, 24, 24);
        ctx.fillStyle = '#321d1b'; ctx.fillRect(-5, -5, 10, 10);
        ctx.restore();
      }
    }
    noise(ctx, w, h, 30);
  }, false);

  textures.poster = makeTexture(384, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d8c8a6'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#20252b'; ctx.fillRect(21, 21, w - 42, h - 42);
    ctx.fillStyle = '#e6b84f'; ctx.font = 'bold 39px monospace'; ctx.fillText('LA VIDA', 47, 91);
    ctx.fillStyle = '#ece0c5'; ctx.font = 'bold 32px monospace'; ctx.fillText('ES SUEÑO', 47, 132);
    ctx.fillStyle = '#75a6a0'; ctx.fillRect(46, 163, w - 92, 4);
    ctx.fillStyle = '#c4b79c'; ctx.font = '18px monospace';
    ['Una habitación.', 'Una silla.', 'Un ordenador.', '', 'Nada más.', '', 'Y sin embargo…'].forEach((line, i) => {
      ctx.fillText(line, 48, 211 + i * 31);
    });
    ctx.fillStyle = '#e6b84f'; ctx.font = '14px monospace';
    ctx.fillText('CALDERÓN / 1635', 49, h - 52);
  }, false);

  textures.screen = makeTexture(512, 384, (ctx, w, h) => {
    ctx.fillStyle = '#07121b'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#102b39'; ctx.fillRect(0, 0, w, 35);
    ctx.fillStyle = '#f5a623'; ctx.font = 'bold 18px monospace'; ctx.fillText('NostalgiaXML OS', 16, 24);
    ctx.fillStyle = '#38d9a9'; ctx.font = '15px monospace';
    const lines = [
      'C:\\> iniciar xml-workbench',
      '',
      'Cargando HIMEM.SYS ............ OK',
      'Montando INCIDENCIAS.XML ...... OK',
      'Motor DOM ..................... OK',
      '',
      '┌──────────────────────────────┐',
      '│  XML INCIDENCIAS  v2.6       │',
      '│  Sistema listo.              │',
      '└──────────────────────────────┘',
      '',
      'C:\\> _'
    ];
    lines.forEach((line, i) => ctx.fillText(line, 20, 65 + i * 23));
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);
  }, false);

  textures.keyboard = makeTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b9b0a0'; ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 14; col++) {
        const x = 7 + col * 17.6, y = 8 + row * 23;
        ctx.fillStyle = '#d8d0c0'; ctx.fillRect(x, y, 15, 18);
        ctx.fillStyle = '#766e61'; ctx.fillRect(x + 2, y + 3, 3, 3);
        ctx.strokeStyle = '#8b8274'; ctx.strokeRect(x + 0.5, y + 0.5, 15, 18);
      }
    }
    ctx.fillStyle = '#3e3a34';
    for (let i = 0; i < 150; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
  }, false);

  const whiteTexture = makeTexture(2, 2, (ctx) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 2, 2);
  }, false);

  // --------------------------------------------------------------------------
  // Escena
  // --------------------------------------------------------------------------
  const objects = [];
  const staticColliders = [];

  function addObject(options) {
    const object = Object.assign({
      mesh: meshes.cube,
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: [0.7, 0.7, 0.7],
      texture: null,
      emissive: 0,
      gloss: 0.05,
      alpha: 1
    }, options);
    objects.push(object);
    return object;
  }

  function buildModel(object) {
    let model = Mat4.translation(object.position[0], object.position[1], object.position[2]);
    if (object.rotation[1]) model = Mat4.multiply(model, Mat4.rotationY(object.rotation[1]));
    if (object.rotation[0]) model = Mat4.multiply(model, Mat4.rotationX(object.rotation[0]));
    if (object.rotation[2]) model = Mat4.multiply(model, Mat4.rotationZ(object.rotation[2]));
    model = Mat4.multiply(model, Mat4.scaling(object.scale[0], object.scale[1], object.scale[2]));
    return model;
  }

  function box(x, y, z, sx, sy, sz, color, options) {
    return addObject(Object.assign({
      mesh: meshes.cube,
      position: [x, y, z],
      scale: [sx, sy, sz],
      color: color
    }, options));
  }

  function cylinder(x, y, z, sx, sy, sz, color, options) {
    return addObject(Object.assign({
      mesh: meshes.cylinder,
      position: [x, y, z],
      scale: [sx, sy, sz],
      color: color
    }, options));
  }

  function addCollider(minX, maxX, minZ, maxZ) {
    staticColliders.push({ minX, maxX, minZ, maxZ });
  }

  function buildRoom() {
    // Suelo de madera, techo y cuatro paredes (el mapa entero).
    addObject({
      mesh: meshes.plane, position: [0, 0, 0], scale: [6, 1, 5],
      color: [0.79, 0.66, 0.51], texture: textures.floor
    });
    addObject({
      mesh: meshes.plane, position: [0, 2.85, 0], rotation: [Math.PI, 0, 0], scale: [6, 1, 5],
      color: [0.86, 0.82, 0.74], texture: textures.ceiling
    });

    box(0, 1.425, -2.5, 6, 2.85, 0.14, [0.66, 0.59, 0.49], { texture: textures.wall });
    box(-3, 1.425, 0, 0.14, 2.85, 5, [0.62, 0.55, 0.46], { texture: textures.wall });
    box(3, 1.425, 0, 0.14, 2.85, 5, [0.62, 0.55, 0.46], { texture: textures.wall });
    box(0, 1.425, 2.5, 6, 2.85, 0.14, [0.62, 0.55, 0.46], { texture: textures.wall });

    // Zócalos.
    const trim = [0.29, 0.22, 0.16];
    box(0, 0.09, -2.41, 5.85, 0.18, 0.05, trim);
    box(-2.91, 0.09, 0, 0.05, 0.18, 4.85, trim);
    box(2.91, 0.09, 0, 0.05, 0.18, 4.85, trim);
    box(0, 0.09, 2.41, 5.85, 0.18, 0.05, trim);

    // Alfombra bajo la zona de trabajo.
    addObject({
      mesh: meshes.plane, position: [0, 0.012, -0.8], scale: [3.25, 1, 2.3],
      color: [0.86, 0.72, 0.59], texture: textures.rug
    });

    // Ventana en la pared derecha: marco, cristal y luz de tarde.
    box(2.91, 1.63, 0.35, 0.06, 1.42, 1.78, [0.25, 0.2, 0.15]);
    box(2.875, 1.63, 0.35, 0.025, 1.24, 1.6, [0.46, 0.62, 0.68], {
      emissive: 0.5, gloss: 0.5
    });
    // Persianas venecianas.
    for (let i = 0; i < 8; i++) {
      box(2.83, 1.1 + i * 0.155, 0.35, 0.04, 0.035, 1.66, [0.72, 0.65, 0.51], {
        rotation: [0.18, 0, 0]
      });
    }
    box(2.875, 1.63, 0.35, 0.05, 1.42, 0.055, [0.29, 0.23, 0.17]);
    box(2.86, 0.91, 0.35, 0.16, 0.07, 1.92, [0.36, 0.27, 0.18]);

    // Póster en la pared del fondo.
    box(1.63, 1.65, -2.405, 0.92, 1.25, 0.035, [0.17, 0.12, 0.08]);
    addObject({
      mesh: meshes.verticalPlane, position: [1.63, 1.65, -2.382],
      scale: [0.84, 1.16, 1], color: [1, 0.96, 0.86], texture: textures.poster, emissive: 0.03
    });

    // Bombilla del techo y casquillo.
    cylinder(0.1, 2.78, 0.3, 0.09, 0.12, 0.09, [0.18, 0.16, 0.13]);
    addObject({
      mesh: meshes.sphere, position: [0.1, 2.61, 0.3], scale: [0.18, 0.22, 0.18],
      color: [1, 0.84, 0.54], emissive: 0.7, gloss: 0.3
    });

    buildDeskAndComputer();
    buildChair();
    buildProps();

    // Límites del mapa y obstáculos (colisión circular contra AABBs).
    addCollider(-3.1, -2.94, -2.5, 2.5);
    addCollider(2.94, 3.1, -2.5, 2.5);
    addCollider(-2.94, 2.94, -2.6, -2.44);
    addCollider(-2.94, 2.94, 2.44, 2.6);
    addCollider(-2.72, -0.24, -2.46, -1.59); // escritorio
    addCollider(-1.98, -1.24, -1.52, -0.83); // silla
    addCollider(1.53, 2.47, -2.3, -1.9);     // estantería
    addCollider(-2.82, -1.54, 1.24, 2.34);   // cama / bulto
  }

  function buildDeskAndComputer() {
    const darkWood = [0.32, 0.2, 0.11];
    const wood = [0.46, 0.29, 0.15];
    const beige = [0.72, 0.67, 0.56];

    // Escritorio contra la pared del fondo.
    box(-1.48, 0.78, -2.03, 2.45, 0.12, 0.84, wood, { texture: textures.wood, gloss: 0.16 });
    box(-2.32, 0.39, -2.03, 0.1, 0.78, 0.72, darkWood, { texture: textures.wood });
    box(-0.64, 0.39, -2.03, 0.1, 0.78, 0.72, darkWood, { texture: textures.wood });
    box(-1.48, 0.44, -2.34, 2.25, 0.64, 0.08, [0.29, 0.18, 0.1]);
    // Cajonera.
    box(-0.9, 0.59, -1.99, 0.53, 0.48, 0.69, [0.38, 0.25, 0.14], { texture: textures.wood });
    for (let i = 0; i < 2; i++) {
      box(-0.9, 0.48 + i * 0.23, -1.625, 0.45, 0.18, 0.025, [0.3, 0.2, 0.12]);
      box(-0.9, 0.48 + i * 0.23, -1.604, 0.11, 0.025, 0.025, [0.67, 0.55, 0.31], { gloss: 0.55 });
    }

    // Monitor CRT beige sobre la mesa.
    box(-1.62, 1.13, -2.06, 0.78, 0.64, 0.59, beige, { gloss: 0.18 });
    box(-1.62, 1.15, -1.752, 0.65, 0.48, 0.025, [0.12, 0.14, 0.13], { gloss: 0.42 });
    addObject({
      mesh: meshes.verticalPlane, position: [-1.62, 1.16, -1.734],
      scale: [0.57, 0.39, 1], color: [0.86, 1, 0.93], texture: textures.screen, emissive: 0.82
    });
    box(-1.62, 0.785, -2.02, 0.32, 0.08, 0.3, beige);
    box(-1.62, 0.735, -1.99, 0.49, 0.035, 0.37, [0.55, 0.5, 0.41]);
    // LED y botón de encendido.
    box(-1.35, 0.875, -1.746, 0.035, 0.022, 0.015, [0.2, 1, 0.44], { emissive: 1.4 });
    box(-1.28, 0.865, -1.735, 0.065, 0.055, 0.03, [0.4, 0.36, 0.3]);

    // Teclado delante del monitor.
    box(-1.61, 0.865, -1.51, 0.86, 0.065, 0.29, [0.65, 0.6, 0.51], { gloss: 0.12 });
    addObject({
      mesh: meshes.plane, position: [-1.61, 0.901, -1.51], scale: [0.82, 1, 0.25],
      color: [0.95, 0.91, 0.83], texture: textures.keyboard
    });

    // Ratón y su cable.
    addObject({
      mesh: meshes.sphere, position: [-0.97, 0.86, -1.49], scale: [0.13, 0.07, 0.18],
      color: [0.69, 0.64, 0.54], gloss: 0.2
    });
    cylinder(-0.97, 0.9, -1.59, 0.012, 0.1, 0.012, [0.13, 0.12, 0.1], { rotation: [Math.PI / 2.4, 0, 0] });

    // Torre del PC.
    box(-2.18, 1.12, -2.03, 0.37, 0.68, 0.48, beige, { gloss: 0.12 });
    box(-2.18, 1.28, -1.782, 0.26, 0.09, 0.015, [0.2, 0.19, 0.16]);
    box(-2.18, 1.13, -1.782, 0.26, 0.025, 0.015, [0.16, 0.15, 0.13]);
    box(-2.18, 1.03, -1.782, 0.26, 0.025, 0.015, [0.16, 0.15, 0.13]);
    box(-2.12, 0.92, -1.77, 0.035, 0.022, 0.015, [0.2, 1, 0.44], { emissive: 1.4 });
    box(-2.02, 0.92, -1.77, 0.035, 0.022, 0.015, [1, 0.55, 0.12], { emissive: 0.9 });
    for (let i = 0; i < 4; i++) {
      box(-2.18, 0.88, -2.04 + i * 0.095, 0.3, 0.018, 0.04, [0.26, 0.23, 0.19]);
    }

    // Lámpara de escritorio encendida.
    cylinder(-0.86, 0.85, -2.17, 0.2, 0.06, 0.2, [0.16, 0.19, 0.17], { mesh: meshes.cylinder12 });
    cylinder(-0.86, 1.06, -2.17, 0.035, 0.42, 0.035, [0.19, 0.22, 0.2], { mesh: meshes.cylinder12 });
    addObject({
      mesh: meshes.sphere, position: [-0.86, 1.31, -2.12], scale: [0.25, 0.17, 0.25],
      color: [0.27, 0.33, 0.25], emissive: 0.06
    });
    addObject({
      mesh: meshes.sphere, position: [-0.86, 1.25, -2.12], scale: [0.11, 0.09, 0.11],
      color: [1, 0.78, 0.36], emissive: 1.2
    });

    // Taza de café.
    cylinder(-2.16, 0.92, -1.53, 0.115, 0.18, 0.115, [0.72, 0.7, 0.62], { mesh: meshes.cylinder12 });
    cylinder(-2.16, 1.012, -1.53, 0.092, 0.005, 0.092, [0.13, 0.07, 0.035], { mesh: meshes.cylinder12 });
    addObject({
      mesh: meshes.sphere, position: [-2.16, 1.09, -1.53], scale: [0.07, 0.12, 0.07],
      color: [0.85, 0.84, 0.78], alpha: 0.13
    });

    // Papeles junto al teclado.
    box(-1.09, 0.852, -2.15, 0.4, 0.008, 0.29, [0.88, 0.85, 0.75], { rotation: [0, 0.14, 0], gloss: 0 });
    for (let i = 0; i < 6; i++) {
      box(-1.09, 0.858, -2.22 + i * 0.027, 0.28 - (i % 2) * 0.05, 0.002, 0.005, [0.3, 0.32, 0.32]);
    }
  }

  function buildChair() {
    const fabric = [0.19, 0.25, 0.24];
    const metal = [0.16, 0.16, 0.15];

    // Silla situada mirando al monitor (hacia -Z).
    box(-1.61, 0.55, -1.18, 0.64, 0.12, 0.61, fabric, { gloss: 0.02 });
    box(-1.61, 0.96, -0.91, 0.64, 0.74, 0.11, fabric, { rotation: [-0.1, 0, 0], gloss: 0.02 });
    box(-1.61, 1.29, -0.867, 0.43, 0.13, 0.12, [0.15, 0.19, 0.18], { rotation: [-0.1, 0, 0] });
    // Brazos.
    box(-1.96, 0.79, -1.17, 0.07, 0.08, 0.51, metal);
    box(-1.26, 0.79, -1.17, 0.07, 0.08, 0.51, metal);
    box(-1.96, 0.66, -1.02, 0.055, 0.3, 0.055, metal);
    box(-1.26, 0.66, -1.02, 0.055, 0.3, 0.055, metal);
    // Columna y base de cinco patas.
    cylinder(-1.61, 0.31, -1.18, 0.09, 0.47, 0.09, metal, { mesh: meshes.cylinder12 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const x = -1.61 + Math.sin(a) * 0.33;
      const z = -1.18 + Math.cos(a) * 0.33;
      box(-1.61 + Math.sin(a) * 0.18, 0.12, -1.18 + Math.cos(a) * 0.18, 0.06, 0.055, 0.39, metal, {
        rotation: [0, a, 0]
      });
      addObject({
        mesh: meshes.sphere, position: [x, 0.065, z], scale: [0.09, 0.07, 0.09],
        color: [0.06, 0.055, 0.05]
      });
    }
  }

  function buildProps() {
    // Cama / banco junto a la pared izquierda.
    box(-2.18, 0.29, 1.79, 1.23, 0.38, 1.05, [0.29, 0.19, 0.12], { texture: textures.wood });
    box(-2.18, 0.53, 1.79, 1.16, 0.18, 0.98, [0.42, 0.45, 0.39], { gloss: 0.01 });
    box(-2.18, 0.67, 2.02, 1.12, 0.17, 0.5, [0.35, 0.38, 0.33], { rotation: [0.06, 0, 0] });
    box(-2.18, 0.69, 1.48, 0.49, 0.16, 0.34, [0.7, 0.65, 0.53], { rotation: [0.03, 0.12, 0] });
    box(-2.18, 0.76, 1.76, 1.08, 0.055, 0.88, [0.47, 0.25, 0.18], { rotation: [0, 0.05, 0] });

    // Estantería con libros.
    box(2.0, 0.96, -2.12, 0.9, 1.75, 0.3, [0.31, 0.2, 0.12], { texture: textures.wood });
    for (let shelf = 0; shelf < 4; shelf++) {
      box(2.0, 0.28 + shelf * 0.43, -1.94, 0.83, 0.055, 0.38, [0.39, 0.26, 0.15], { texture: textures.wood });
      if (shelf < 3) {
        let bx = 1.67;
        while (bx < 2.34) {
          const bh = 0.22 + Math.random() * 0.11;
          const bw = 0.045 + Math.random() * 0.05;
          const palette = [[0.4, 0.15, 0.12], [0.12, 0.28, 0.27], [0.48, 0.34, 0.13], [0.2, 0.2, 0.31]];
          box(bx, 0.31 + shelf * 0.43 + bh / 2, -2.04, bw, bh, 0.22, palette[(Math.random() * 4) | 0], {
            rotation: [0, 0, (Math.random() - 0.5) * 0.06]
          });
          bx += bw + 0.012;
        }
      }
    }
    // Radio vieja sobre la estantería.
    box(2.01, 1.86, -2.09, 0.49, 0.27, 0.23, [0.22, 0.17, 0.12], { gloss: 0.18 });
    cylinder(1.87, 1.87, -1.96, 0.15, 0.02, 0.15, [0.1, 0.09, 0.07], {
      mesh: meshes.cylinder12, rotation: [Math.PI / 2, 0, 0]
    });
    box(2.17, 1.88, -1.963, 0.11, 0.09, 0.02, [0.58, 0.44, 0.21], { gloss: 0.3 });
    cylinder(2.17, 1.88, -1.94, 0.045, 0.02, 0.045, [0.11, 0.1, 0.08], {
      mesh: meshes.cylinder12, rotation: [Math.PI / 2, 0, 0]
    });
    cylinder(2.23, 2.12, -2.12, 0.012, 0.54, 0.012, [0.12, 0.12, 0.11], {
      mesh: meshes.cylinder12, rotation: [0, 0, -0.28]
    });

    // Zapatillas junto a la cama.
    box(-2.38, 0.07, 0.96, 0.24, 0.12, 0.4, [0.25, 0.25, 0.23], { rotation: [0, 0.25, 0] });
    box(-2.07, 0.07, 0.91, 0.24, 0.12, 0.4, [0.25, 0.25, 0.23], { rotation: [0, -0.12, 0] });

    // Pequeña papelera bajo la mesa.
    cylinder(-0.66, 0.21, -2.05, 0.22, 0.42, 0.22, [0.24, 0.25, 0.23], { mesh: meshes.cylinder12 });
    cylinder(-0.66, 0.425, -2.05, 0.18, 0.005, 0.18, [0.045, 0.04, 0.035], { mesh: meshes.cylinder12 });
    addObject({
      mesh: meshes.sphere, position: [-0.69, 0.17, -2.03], scale: [0.12, 0.1, 0.1],
      color: [0.8, 0.77, 0.66]
    });

    // Techo: viga sutil y una telaraña sugerida con líneas no es necesaria.
  }

  buildRoom();

  // --------------------------------------------------------------------------
  // Jugador, cámara y colisiones
  // --------------------------------------------------------------------------
  const player = {
    position: [0.1, 0, 1.45],
    yaw: 0.08,
    pitch: -0.05,
    height: 1.68,
    radius: 0.24,
    bob: 0,
    moving: false
  };

  const keys = Object.create(null);
  let gameState = 'menu'; // menu | playing | transition | pc | paused
  let nearChair = false;
  let transitionAction = null;
  let sitting = false;
  let directPCSession = false;
  let hasHeldPointerLock = false;

  // Cámara sentada: posición y orientación frente al monitor.
  const sittingView = {
    // Ojos de una persona sentada: algo por delante del respaldo y a 1,18 m.
    position: [-1.61, 1.18, -1.15],
    yaw: 0,
    pitch: -0.11
  };

  const standPosition = [-1.61, 0, -0.38];

  function forwardVector() {
    const cp = Math.cos(player.pitch);
    return [
      Math.sin(player.yaw) * cp,
      Math.sin(player.pitch),
      -Math.cos(player.yaw) * cp
    ];
  }

  function cameraPosition() {
    return [
      player.position[0],
      player.height + player.position[1] + Math.sin(player.bob) * 0.018,
      player.position[2]
    ];
  }

  function getViewMatrix() {
    const eye = cameraPosition();
    const f = forwardVector();
    return Mat4.lookAt(eye, [eye[0] + f[0], eye[1] + f[1], eye[2] + f[2]], [0, 1, 0]);
  }

  function collides(x, z) {
    for (const c of staticColliders) {
      const nx = clamp(x, c.minX, c.maxX);
      const nz = clamp(z, c.minZ, c.maxZ);
      const dx = x - nx, dz = z - nz;
      if (dx * dx + dz * dz < player.radius * player.radius) return true;
    }
    return false;
  }

  function updatePlayer(dt) {
    if (gameState !== 'playing') return;

    let forward = 0, strafe = 0;
    if (keys.KeyW || keys.ArrowUp) forward += 1;
    if (keys.KeyS || keys.ArrowDown) forward -= 1;
    if (keys.KeyD || keys.ArrowRight) strafe += 1;
    if (keys.KeyA || keys.ArrowLeft) strafe -= 1;

    const magnitude = Math.hypot(forward, strafe);
    player.moving = magnitude > 0;
    if (magnitude > 0) {
      forward /= magnitude; strafe /= magnitude;
      const running = keys.ShiftLeft || keys.ShiftRight;
      const speed = running ? 2.65 : 1.62;
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      // W mira hacia -Z cuando yaw = 0.
      const dx = (sin * forward + cos * strafe) * speed * dt;
      const dz = (-cos * forward + sin * strafe) * speed * dt;
      const nx = player.position[0] + dx;
      const nz = player.position[2] + dz;
      if (!collides(nx, player.position[2])) player.position[0] = nx;
      if (!collides(player.position[0], nz)) player.position[2] = nz;
      player.bob += dt * speed * 5.6;
    } else {
      player.bob += dt * 1.6;
    }

    // La silla y su zona de interacción.
    const dx = player.position[0] - (-1.61);
    const dz = player.position[2] - (-1.18);
    const distance = Math.hypot(dx, dz);
    nearChair = distance < 1.35 && player.position[2] > -1.75;
    $('crosshair').classList.toggle('is-near', nearChair);
    $('interaction-prompt').classList.toggle('hidden', !nearChair);
  }

  // --------------------------------------------------------------------------
  // Entrada de usuario
  // --------------------------------------------------------------------------
  function requestPointerLock() {
    try {
      const result = canvas.requestPointerLock();
      if (result && result.catch) result.catch(() => {});
    } catch (e) { /* algunos navegadores exigen otro gesto */ }
  }

  function startPlaying() {
    $('start-screen').classList.add('hidden');
    $('pause-screen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    gameState = 'playing';
    requestPointerLock();
    canvas.focus();
  }

  function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    $('pause-screen').classList.remove('hidden');
    $('interaction-prompt').classList.add('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function resumeGame() {
    $('pause-screen').classList.add('hidden');
    gameState = 'playing';
    requestPointerLock();
    canvas.focus();
  }

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      hasHeldPointerLock = true;
      return;
    }
    // Sólo se pausa si realmente se perdió una captura que ya teníamos;
    // así, un navegador que rechace el pointer lock no bloquea la partida.
    if (hasHeldPointerLock && gameState === 'playing') {
      hasHeldPointerLock = false;
      pauseGame();
    } else {
      hasHeldPointerLock = false;
    }
  });

  document.addEventListener('mousemove', (event) => {
    if (gameState !== 'playing' || document.pointerLockElement !== canvas) return;
    player.yaw += event.movementX * 0.00215;
    player.pitch -= event.movementY * 0.00205;
    player.pitch = clamp(player.pitch, -1.35, 1.35);
  });

  document.addEventListener('keydown', (event) => {
    keys[event.code] = true;

    if ((event.code === 'KeyE' || event.code === 'Enter') && gameState === 'playing' && nearChair) {
      event.preventDefault();
      sitDown();
    } else if (event.code === 'KeyF' && gameState === 'pc') {
      event.preventDefault();
      standUp();
    } else if (event.code === 'Escape' && gameState === 'playing') {
      event.preventDefault();
      pauseGame();
    } else if (event.code === 'Escape' && gameState === 'paused') {
      event.preventDefault();
      resumeGame();
    } else if (event.code === 'Escape' && gameState === 'pc') {
      // Dentro del iframe ESC pertenece al programa; F es la tecla para salir.
      event.stopPropagation();
    }

    if ([ 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space' ].includes(event.code)) {
      event.preventDefault();
    }
  });

  document.addEventListener('keyup', (event) => { keys[event.code] = false; });

  window.addEventListener('blur', () => {
    Object.keys(keys).forEach((key) => { keys[key] = false; });
  });

  canvas.addEventListener('click', () => {
    if (gameState === 'playing' && document.pointerLockElement !== canvas) requestPointerLock();
  });

  $('start-button').addEventListener('click', startPlaying);
  $('resume-button').addEventListener('click', resumeGame);
  $('stand-button').addEventListener('click', standUp);
  $('direct-pc-button').addEventListener('click', () => {
    // Accesibilidad: permite usar el programa sin WebGL ni captura de ratón.
    directPCSession = true;
    openComputer();
  });

  // --------------------------------------------------------------------------
  // Sentarse / levantarse: transición entre el mundo 3D y el programa
  // --------------------------------------------------------------------------
  function fadeTo(callback) {
    const fade = $('fade');
    fade.style.pointerEvents = 'auto';
    fade.style.opacity = '1';
    setTimeout(() => {
      callback();
      setTimeout(() => {
        fade.style.opacity = '0';
        fade.style.pointerEvents = 'none';
      }, 90);
    }, 370);
  }

  function sitDown() {
    if (gameState !== 'playing') return;
    gameState = 'transition';
    nearChair = false;
    $('interaction-prompt').classList.add('hidden');
    $('crosshair').classList.remove('is-near');
    playSeatSound();

    // Pequeño movimiento de cámara hacia la silla antes de abrir el PC.
    const start = { x: player.position[0], z: player.position[2], yaw: player.yaw, pitch: player.pitch };
    const target = {
      x: sittingView.position[0],
      z: sittingView.position[2],
      yaw: sittingView.yaw,
      pitch: sittingView.pitch
    };
    let yawDelta = target.yaw - start.yaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    const startedAt = performance.now();

    transitionAction = (now) => {
      const t = clamp((now - startedAt) / 650, 0, 1);
      const e = smoothstep(t);
      player.position[0] = lerp(start.x, target.x, e);
      player.position[2] = lerp(start.z, target.z, e);
      player.position[1] = -(player.height - sittingView.position[1]) * e;
      player.yaw = start.yaw + yawDelta * e;
      player.pitch = lerp(start.pitch, target.pitch, e);
      if (t >= 1) {
        transitionAction = null;
        sitting = true;
        fadeTo(openComputer);
      }
    };
  }

  function openComputer() {
    gameState = 'pc';
    sitting = true;
    $('hud').classList.add('hidden');
    if (document.pointerLockElement) document.exitPointerLock();

    const overlay = $('pc-overlay');
    const frame = $('pc-frame');
    if (!frame.getAttribute('src')) {
      frame.setAttribute('src', 'nostalgiaxml_os_analizador_de_incidencias(1).html');
    }
    overlay.classList.remove('hidden');
    $('stand-button').focus();
  }

  function standUp() {
    if (gameState !== 'pc') return;
    gameState = 'transition';
    // Se pide dentro del gesto del usuario; si el navegador lo rechaza,
    // basta con hacer clic en la escena para recuperar el ratón.
    if (!directPCSession) requestPointerLock();
    fadeTo(() => {
      $('pc-overlay').classList.add('hidden');
      sitting = false;
      if (directPCSession) {
        directPCSession = false;
        gameState = 'menu';
        $('hud').classList.add('hidden');
        $('start-screen').classList.remove('hidden');
        return;
      }
      $('hud').classList.remove('hidden');
      player.position = [standPosition[0], 0, standPosition[2]];
      player.yaw = 0;
      player.pitch = -0.05;
      gameState = 'playing';
      canvas.focus();
    });
  }

  function handlePCKeydown(event) {
    const target = event.target;
    const tag = target && target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) {
      return; // no interrumpir si el usuario está escribiendo en el programa
    }
    if (event.code === 'KeyF') {
      event.preventDefault();
      standUp();
    }
  }

  // El iframe es del mismo origen: F también funciona después de hacer
  // clic dentro del programa, cuando el teclado ya no llega al documento padre.
  $('pc-frame').addEventListener('load', () => {
    try {
      $('pc-frame').contentDocument.addEventListener('keydown', handlePCKeydown);
    } catch (e) { /* el botón LEVANTARSE sigue disponible */ }
  });

  function playSeatSound() {
    // Pequeño efecto sintetizado; se crea sólo tras un gesto del usuario.
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      playSeatSound.ctx = playSeatSound.ctx || new AudioContext();
      const ctx = playSeatSound.ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(62, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.055, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.19);
    } catch (e) { /* el juego funciona sin audio */ }
  }

  // --------------------------------------------------------------------------
  // Render
  // --------------------------------------------------------------------------
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.floor(canvas.clientWidth * dpr);
    const height = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width; canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  }

  gl.enable(gl.DEPTH_TEST);
  // Sin culling: las paredes se ven desde dentro y los planos texturizados
  // (póster, pantalla, alfombra) no dependen del sentido de sus triángulos.
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  gl.clearColor(0.055, 0.043, 0.032, 1);

  function drawObject(object, viewProjection, camera) {
    if (object.alpha < 1) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
    }

    const model = buildModel(object);
    gl.uniformMatrix4fv(uniforms.uModel, false, model);
    gl.uniformMatrix3fv(uniforms.uNormalMatrix, false, Mat4.normalMatrix(model));
    gl.uniform3fv(uniforms.uColor, new Float32Array(object.color));
    gl.uniform1f(uniforms.uEmissive, object.emissive);
    gl.uniform1f(uniforms.uGloss, object.gloss);
    gl.uniform1f(uniforms.uAlpha, object.alpha);

    if (object.texture) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, object.texture);
      gl.uniform1i(uniforms.uTexture, 0);
      gl.uniform1f(uniforms.uUseTexture, 1);
    } else {
      gl.uniform1f(uniforms.uUseTexture, 0);
    }

    bindMesh(object.mesh);
    gl.drawElements(gl.TRIANGLES, object.mesh.count, gl.UNSIGNED_SHORT, 0);

    if (object.alpha < 1) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }
  }

  function render(now) {
    resize();
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const aspect = canvas.width / Math.max(1, canvas.height);
    const projection = Mat4.perspective(72 * Math.PI / 180, aspect, 0.045, 30);
    const view = getViewMatrix();
    const viewProjection = Mat4.multiply(projection, view);
    const camera = cameraPosition();

    gl.useProgram(program);
    gl.uniformMatrix4fv(uniforms.uViewProjection, false, viewProjection);
    gl.uniform3fv(uniforms.uCameraPos, new Float32Array(camera));

    for (const object of objects) {
      drawObject(object, viewProjection, camera);
    }
  }

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (transitionAction) transitionAction(now);
    updatePlayer(dt);
    if (gameState !== 'pc') render(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Pequeña ayuda para probar el juego desde la consola del navegador.
  window.habitacion = {
    get estado() { return gameState; },
    get posicion() { return player.position.slice(); },
    get cercaDeLaSilla() { return nearChair; },
    sentarse: sitDown,
    levantarse: standUp,
    abrirPC: openComputer
  };
})();