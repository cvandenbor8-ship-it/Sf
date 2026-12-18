import * as THREE from 'three';

/**
 * Generates a subtle procedural concrete/grit bump map so the 2004 Shanghai
 * texture atlas picks up realistic micro-relief under modern directional light.
 */
export function createDetailBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = Math.sin(x * 0.21) * Math.cos(y * 0.19) * 0.5 + 0.5;
      const n2 = Math.sin((x + y) * 0.43) * 0.5 + 0.5;
      const grain = Math.random();
      const val = Math.floor((n1 * 0.28 + n2 * 0.22 + grain * 0.5) * 255);
      const i = (y * size + x) * 4;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Radial bright muzzle flash sprite texture.
 */
export function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Star spikes
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i * Math.PI) / 3 + 0.15);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.46);
    grad.addColorStop(0, 'rgba(255,255,230,1)');
    grad.addColorStop(0.28, 'rgba(255,195,95,0.85)');
    grad.addColorStop(1, 'rgba(255,110,20,0)');
    ctx.fillStyle = grad;
    ctx.scale(1, 0.26);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hot white core
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.24);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.5, 'rgba(255,220,140,0.7)');
  core.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.24, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Bullet impact decal texture for concrete/steel containers.
 */
export function createBulletHoleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const outer = ctx.createRadialGradient(cx, cy, 4, cx, cy, 26);
  outer.addColorStop(0, 'rgba(18,18,16,0.92)');
  outer.addColorStop(0.35, 'rgba(42,38,34,0.72)');
  outer.addColorStop(0.7, 'rgba(72,68,62,0.22)');
  outer.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(8,8,8,0.95)';
  ctx.beginPath();
  ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Cracks
  ctx.strokeStyle = 'rgba(25,22,18,0.65)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
    ctx.lineTo(cx + Math.cos(a) * (15 + Math.random() * 10), cy + Math.sin(a) * (15 + Math.random() * 10));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an atmospheric Shanghai golden-hour harbor sky dome shader material.
 */
export function createSkyDome(mode: 'remastered' | 'classic'): THREE.Mesh {
  const geo = new THREE.SphereGeometry(420, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(mode === 'remastered' ? 0x3b5875 : 0x7a96b2) },
      midColor: { value: new THREE.Color(mode === 'remastered' ? 0x8ea0ab : 0xb2c0cb) },
      horizonColor: { value: new THREE.Color(mode === 'remastered' ? 0xd9b98c : 0xcdd6dc) },
      sunDir: { value: new THREE.Vector3(0.55, 0.36, -0.75).normalize() },
      sunColor: { value: new THREE.Color(mode === 'remastered' ? 0xffe2ad : 0xffffff) },
      sunGlow: { value: mode === 'remastered' ? 0.55 : 0.12 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float sunGlow;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
        col = mix(col, topColor, smoothstep(0.22, 0.78, h));
        float sunAmt = max(dot(dir, normalize(sunDir)), 0.0);
        col += sunColor * pow(sunAmt, 14.0) * 0.28 * sunGlow;
        col += sunColor * pow(sunAmt, 140.0) * 0.9 * sunGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * Generates an animated dark-teal Shanghai harbor water plane so the dockyard
 * sits naturally on a port waterfront instead of floating in a void.
 */
export function createHarborWater(): { mesh: THREE.Mesh; uniforms: { uTime: { value: number } } } {
  const geo = new THREE.PlaneGeometry(780, 780, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz * 0.08;
        float w1 = sin(p.x * 1.9 + uTime * 1.1) * cos(p.y * 1.4 - uTime * 0.8);
        float w2 = sin(p.x * 3.7 - p.y * 2.2 + uTime * 1.6);
        float ripple = (w1 * 0.6 + w2 * 0.4) * 0.5 + 0.5;
        vec3 deep = vec3(0.09, 0.14, 0.17);
        vec3 sheen = vec3(0.24, 0.30, 0.33);
        vec3 col = mix(deep, sheen, ripple * 0.45);
        float dist = length(vWorld.xz);
        float fogF = smoothstep(85.0, 290.0, dist);
        col = mix(col, vec3(0.76, 0.67, 0.54), fogF * 0.78);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.35;
  return { mesh, uniforms };
}
