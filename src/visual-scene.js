// Instanced cover planes, one mesh per atlas. A morph eases aFrom -> aTo on
// the GPU. The cursor lifts a neighborhood in the same shader. The camera
// coasts after a flick, and a click flies in to the cover under it.

const VISUAL_COVER_VERTEX = `
attribute vec2 aUvOffset;
attribute vec3 aFrom;
attribute vec3 aTo;
attribute float aDelay;
attribute float aScale;
attribute float aSeed;

uniform float uProgress;
uniform float uMaxDelay;
uniform vec2 uTileSpan;
uniform vec3 uRayOrigin;
uniform vec3 uRayDir;
uniform float uPointerAmt;
uniform float uLensRadius;
uniform float uBillboard;
uniform float uArc;
uniform float uTime;
uniform float uIdle;

varying vec2 vUv;

float easeInOutCubic(float t) {
  return t < 0.5
    ? 4.0 * t * t * t
    : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
}

void main() {
  float span = max(1.0 - uMaxDelay, 0.0001);
  float t = clamp((uProgress - aDelay) / span, 0.0, 1.0);
  float eased = easeInOutCubic(t);
  vec3 center = mix(aFrom, aTo, eased);
  center.z += sin(3.14159265 * eased) * (0.35 + aSeed) * uArc;
  float breathe = sin(uTime * 0.7 + aSeed * 6.2831853);
  center.y += breathe * uIdle;

  vec3 toCenter = center - uRayOrigin;
  float along = dot(toCenter, uRayDir);
  vec3 closest = uRayOrigin + uRayDir * along;
  float dist = length(center - closest);
  float influence = (1.0 - smoothstep(uLensRadius * 0.22, uLensRadius, dist)) * uPointerAmt;
  float scl = aScale * (1.0 + influence * 0.46);
  center.z += influence * 1.25;

  vec3 local = position * scl;
  vec3 side = center - closest;
  float sideLen = length(side);
  if (sideLen > 0.0001) {
    local.z += dot(local.xy, side.xy / sideLen) * influence * 0.5;
  }

  vec4 mvPosition;
  if (uBillboard > 0.5) {
    mvPosition = modelViewMatrix * vec4(center, 1.0);
    mvPosition.xy += local.xy;
    mvPosition.z += local.z;
  } else {
    vec3 turned = (instanceMatrix * vec4(local, 1.0)).xyz;
    mvPosition = modelViewMatrix * vec4(center + turned, 1.0);
  }
  gl_Position = projectionMatrix * mvPosition;
  vUv = aUvOffset + uv * uTileSpan;
}
`;

const VISUAL_COVER_FRAGMENT = `
uniform sampler2D uMap;
varying vec2 vUv;

void main() {
  gl_FragColor = vec4(texture2D(uMap, vUv).rgb, 1.0);
}
`;

const VISUAL_MORPH_MS = 1400;

function visualEaseInOutCubic(t) {
  if (t < 0.5) return 4 * t * t * t;
  return 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function visualShortAngle(delta) {
  const tau = Math.PI * 2;
  return ((delta + Math.PI) % tau + tau) % tau - Math.PI;
}

function visualLayoutById(id) {
  const list = (typeof window !== 'undefined' && window.VISUAL_LAYOUTS) || [];
  if (!list.length) return null;
  return list.find((layout) => layout.id === id) || list[0];
}

function visualLayoutBounds(positions, scales) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let index = 0; index < positions.length; index += 3) {
    const half = scales ? scales[index / 3] * 0.5 : 0.5;
    const x = positions[index];
    const y = positions[index + 1];
    const z = positions[index + 2];
    if (x - half < minX) minX = x - half;
    if (x + half > maxX) maxX = x + half;
    if (y - half < minY) minY = y - half;
    if (y + half > maxY) maxY = y + half;
    if (z - half < minZ) minZ = z - half;
    if (z + half > maxZ) maxZ = z + half;
  }
  if (!Number.isFinite(minX)) {
    return { minX: -1, maxX: 1, minY: -1, maxY: 1, minZ: -1, maxZ: 1, cx: 0, cy: 0, cz: 0 };
  }
  return {
    minX, maxX, minY, maxY, minZ, maxZ,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    cz: (minZ + maxZ) / 2
  };
}

function visualCoverCaption(item) {
  if (!item) return '';
  if (item.artist && item.title) return `${item.artist} — ${item.title}`;
  return item.title || item.artist || 'Untitled';
}

function createCoverMaterial(texture, span, shared) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uProgress: shared.progress,
      uMaxDelay: shared.maxDelay,
      uTileSpan: { value: new THREE.Vector2(span, span) },
      uRayOrigin: shared.rayOrigin,
      uRayDir: shared.rayDir,
      uPointerAmt: shared.pointerAmt,
      uLensRadius: shared.lensRadius,
      uBillboard: shared.billboard,
      uArc: shared.arc,
      uTime: shared.time,
      uIdle: shared.idle
    },
    vertexShader: VISUAL_COVER_VERTEX,
    fragmentShader: VISUAL_COVER_FRAGMENT,
    toneMapped: false,
    depthTest: true,
    depthWrite: true
  });
}

function createCoverTexture(canvas, renderer) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = true;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
  texture.anisotropy = Math.max(1, Math.min(8, maxAniso || 1));
  texture.needsUpdate = true;
  return texture;
}

function mountVisualCoverView(host, packed) {
  if (typeof THREE === 'undefined') throw new Error('three.js did not load');
  if (!packed || !packed.items || !packed.items.length) throw new Error('No covers to draw');
  let library = packed;

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'rym-vc-canvas';
  host.append(canvas);

  const caption = document.createElement('p');
  caption.className = 'rym-vc-caption';
  caption.hidden = true;
  host.append(caption);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      depth: true,
      stencil: false
    });
  } catch (error) {
    canvas.remove();
    caption.remove();
    throw new Error('WebGL is not available');
  }

  renderer.setClearColor(0x10141a, 1);
  const scene = new THREE.Scene();
  const backdropMaterial = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uAspect: { value: 1 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = position.xy * 0.5 + 0.5;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uAspect;
      varying vec2 vUv;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        float drift = uTime * 0.05;
        vec2 glowA = p - vec2(-0.18 + sin(drift) * 0.08, 0.22 + cos(drift * 0.8) * 0.05);
        vec2 glowB = p - vec2(0.42, -0.35 + sin(drift * 0.6) * 0.06);
        float wash = exp(-dot(glowA, glowA) * 2.4) * 0.22 + exp(-dot(glowB, glowB) * 3.1) * 0.08;
        float vignette = smoothstep(1.15, 0.25, length(p));
        vec3 base = vec3(0.055, 0.067, 0.082);
        vec3 ice = vec3(0.25, 0.55, 0.72);
        vec3 color = mix(base * 0.72, base + ice * wash, vignette);
        float grain = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 13.0) - 0.5;
        color += grain * 0.018;
        gl_FragColor = vec4(color, 1.0);
      }
    `
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMaterial);
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1;
  scene.add(backdrop);
  const assembly = new THREE.Group();
  scene.add(assembly);
  const camera = new THREE.PerspectiveCamera(18, 1, 0.05, 800);
  const shared = {
    progress: { value: 1 },
    maxDelay: { value: 0 },
    rayOrigin: { value: new THREE.Vector3(0, 0, 8) },
    rayDir: { value: new THREE.Vector3(0, 0, -1) },
    pointerAmt: { value: 0 },
    lensRadius: { value: 3.4 },
    billboard: { value: 0 },
    arc: { value: reduced ? 0 : 0.9 },
    time: { value: 0 },
    idle: { value: reduced ? 0 : 0.045 }
  };
  const meshes = [];
  const disposables = [];

  function mountLibraryMeshes() {
    library.atlases.forEach((atlas) => {
      const count = atlas.items.length;
      if (!count) return;
      const geometry = new THREE.PlaneGeometry(1, 1);
      const texture = createCoverTexture(atlas.canvas, renderer);
      const material = createCoverMaterial(texture, library.tileSpan, shared);
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.frustumCulled = false;
      mesh.geometry.setAttribute('aUvOffset', new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2));
      mesh.geometry.setAttribute('aFrom', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
      mesh.geometry.setAttribute('aTo', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
      mesh.geometry.setAttribute('aDelay', new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage));
      mesh.geometry.setAttribute('aScale', new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage));
      const seeds = new Float32Array(count);
      const uv = mesh.geometry.getAttribute('aUvOffset');
      atlas.items.forEach((item, local) => {
        uv.setXY(local, item.uv[0], item.uv[1]);
        seeds[local] = item.seed || 0;
      });
      mesh.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
      uv.needsUpdate = true;
      assembly.add(mesh);
      meshes.push({ mesh, items: atlas.items });
    });
  }

  function clearMeshes() {
    meshes.forEach((entry) => {
      assembly.remove(entry.mesh);
      entry.mesh.geometry.dispose();
      const map = entry.mesh.material.uniforms && entry.mesh.material.uniforms.uMap
        ? entry.mesh.material.uniforms.uMap.value
        : null;
      if (map && !sharpTextures.has(map)) map.dispose();
      entry.mesh.material.dispose();
    });
    meshes.length = 0;
  }

  mountLibraryMeshes();

  const focusMaterial = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uMap, vUv).rgb, 1.0); }',
    toneMapped: false,
    depthTest: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const focusCard = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), focusMaterial);
  focusCard.visible = false;
  focusCard.frustumCulled = false;
  focusCard.renderOrder = 2;
  assembly.add(focusCard);
  const sharpTextures = new Map();
  let sharpToken = 0;

  const view = {
    target: new THREE.Vector3(),
    radius: 10,
    theta: 0,
    phi: 0,
    fit: 10,
    extent: 1
  };
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const inverseMatrix = new THREE.Matrix4();
  const live = new THREE.Vector3();
  const worldPoint = new THREE.Vector3();
  const coast = { panX: 0, panY: 0, orbitX: 0, orbitY: 0, spinX: 0, spinY: 0, zoom: 0 };
  let disposed = false;
  let frame = 0;
  let interacted = false;
  let drag = null;
  let pointerTarget = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerInside = false;
  let currentLayout = null;
  let currentId = '';
  let home = null;
  let lastTapAt = 0;
  let morph = null;
  let dive = null;

  const events = new AbortController();
  const listen = (target, type, handler, options) => {
    target.addEventListener(type, handler, Object.assign({ signal: events.signal }, options));
  };

  function updateCamera() {
    const cp = Math.cos(view.phi);
    camera.position.set(
      view.target.x + view.radius * Math.sin(view.theta) * cp,
      view.target.y + view.radius * Math.sin(view.phi),
      view.target.z + view.radius * Math.cos(view.theta) * cp
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(view.target);
    camera.near = 0.05;
    camera.far = Math.max(200, view.radius + view.extent + 80);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  function snapshotCamera() {
    return {
      target: view.target.clone(),
      radius: view.radius,
      theta: view.theta,
      phi: view.phi,
      fov: camera.fov,
      spinX: assembly.rotation.x,
      spinY: assembly.rotation.y
    };
  }

  function fitFor(result) {
    const bounds = visualLayoutBounds(result.positions, result.scales);
    const preset = result.camera || {};
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    const aspect = width / Math.max(height, 1);
    const halfW = Math.max(0.5, (bounds.maxX - bounds.minX) / 2);
    const halfH = Math.max(0.5, (bounds.maxY - bounds.minY) / 2);
    const fovDeg = preset.fov || 18;
    const fov = fovDeg * Math.PI / 180;
    const distH = halfH / Math.tan(fov / 2);
    const distW = halfW / (Math.tan(fov / 2) * aspect);
    const full = Math.max(distH, distW) * 1.06;
    return {
      target: new THREE.Vector3(bounds.cx, bounds.cy, bounds.cz),
      // Distance that puts the layout's left and right edges on the canvas edges.
      radius: distW * 1.01,
      fit: full,
      theta: preset.theta || 0,
      phi: preset.phi || 0,
      fov: fovDeg,
      extent: Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, bounds.maxZ - bounds.minZ),
      billboard: preset.billboard ? 1 : 0,
      spin: Boolean(preset.spin)
    };
  }

  function applyFit(fit) {
    view.target.copy(fit.target);
    view.radius = fit.radius;
    view.fit = fit.fit || fit.radius;
    view.extent = fit.extent;
    view.theta = fit.theta;
    view.phi = fit.phi;
    camera.fov = fit.fov;
    camera.aspect = (host.clientWidth || 1) / Math.max(host.clientHeight || 1, 1);
    backdropMaterial.uniforms.uAspect.value = camera.aspect;
    updateCamera();
  }

  function livePosition(fromAttr, toAttr, delayAttr, seedAttr, local) {
    const span = Math.max(1 - shared.maxDelay.value, 0.0001);
    let t = (shared.progress.value - delayAttr.getX(local)) / span;
    t = Math.min(1, Math.max(0, t));
    const eased = visualEaseInOutCubic(t);
    live.set(
      fromAttr.getX(local) + (toAttr.getX(local) - fromAttr.getX(local)) * eased,
      fromAttr.getY(local) + (toAttr.getY(local) - fromAttr.getY(local)) * eased,
      fromAttr.getZ(local) + (toAttr.getZ(local) - fromAttr.getZ(local)) * eased
    );
    const seed = seedAttr ? seedAttr.getX(local) : 0;
    live.z += Math.sin(Math.PI * eased) * (0.35 + seed) * shared.arc.value;
    return live;
  }

  function delayOrigin(positions) {
    if (pointerInside && shared.pointerAmt.value > 0.2) {
      return { x: shared.rayOrigin.value.x, y: shared.rayOrigin.value.y, z: shared.rayOrigin.value.z };
    }
    const bounds = visualLayoutBounds(positions, null);
    return { x: bounds.cx, y: bounds.cy, z: bounds.cz };
  }

  function hideCaption() {
    caption.hidden = true;
    caption.textContent = '';
  }

  function cancelDive() {
    dive = null;
    hideCaption();
    hideFocus();
  }

  function showCaption(item, arrived) {
    const name = visualCoverCaption(item);
    caption.textContent = name;
    caption.hidden = false;
  }

  function openCover(item) {
    if (!item || !item.href) return;
    window.open(item.href, '_blank', 'noopener');
  }

  function updateRay(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    assembly.updateMatrixWorld(true);
    shared.rayOrigin.value.copy(raycaster.ray.origin);
    assembly.worldToLocal(shared.rayOrigin.value);
    inverseMatrix.copy(assembly.matrixWorld).invert();
    shared.rayDir.value.copy(raycaster.ray.direction).transformDirection(inverseMatrix).normalize();
  }

  function hideFocus() {
    focusCard.visible = false;
    sharpToken += 1;
  }

  function coverPoint(from, to, delay, seedAttr, local) {
    livePosition(from, to, delay, seedAttr, local);
    const seedValue = seedAttr ? seedAttr.getX(local) : 0;
    live.y += Math.sin(shared.time.value * 0.7 + seedValue * Math.PI * 2) * shared.idle.value;
    return live;
  }

  function placeFocusCard() {
    if (!dive) return;
    const from = entryForItem(dive.item);
    if (!from) return;
    coverPoint(from.from, from.to, from.delay, from.seed, from.local);
    const scale = from.scale ? from.scale.getX(from.local) : 1;
    focusCard.position.copy(live);
    focusCard.scale.set(scale, scale, 1);
    const cameraLocal = camera.position.clone();
    assembly.worldToLocal(cameraLocal);
    const toward = cameraLocal.sub(focusCard.position);
    if (toward.lengthSq() > 1e-6) {
      focusCard.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), toward.normalize());
    } else {
      focusCard.quaternion.identity();
    }
    focusCard.visible = true;
  }

  async function loadSharpCover(item, token) {
    if (!item || !item.href) return;
    try {
      let texture = sharpTextures.get(item.href);
      if (!texture) {
        const page = await fetch(item.href, { credentials: 'include' });
        if (!page.ok) return;
        const html = await page.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        let bestSrc = '';
        let bestSize = 0;
        doc.querySelectorAll('img').forEach((image) => {
          const src = image.getAttribute('src') || '';
          const match = src.match(/\/i\/(\d+)\//);
          const size = match ? Number(match[1]) : 0;
          if (size > bestSize && src.indexOf('cdn.sonemic.net') !== -1) {
            bestSize = size;
            bestSrc = src;
          }
        });
        if (!bestSrc || bestSize < 300) return;
        if (bestSrc.startsWith('//')) bestSrc = `https:${bestSrc}`;
        const imageResponse = await fetch(bestSrc, { credentials: 'omit' });
        if (!imageResponse.ok) return;
        const bitmap = await createImageBitmap(await imageResponse.blob());
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        bitmap.close();
        texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.NoColorSpace;
        texture.flipY = true;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.anisotropy = 8;
        texture.needsUpdate = true;
        sharpTextures.set(item.href, texture);
        disposables.push(texture);
      }
      if (token !== sharpToken || !dive || dive.item !== item) return;
      focusMaterial.uniforms.uMap.value = texture;
      placeFocusCard();
      kick();
    } catch (error) {
      console.warn('[RYM visual]', 'sharp cover failed', error);
    }
  }

  function pickCover() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    assembly.updateMatrixWorld(true);
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const center = new THREE.Vector3();
    const edge = new THREE.Vector3();
    let best = null;
    let bestDepth = Infinity;
    let bestScreen = Infinity;
    meshes.forEach((entry) => {
      const from = entry.mesh.geometry.getAttribute('aFrom');
      const to = entry.mesh.geometry.getAttribute('aTo');
      const delay = entry.mesh.geometry.getAttribute('aDelay');
      const scaleAttr = entry.mesh.geometry.getAttribute('aScale');
      const seed = entry.mesh.geometry.getAttribute('aSeed');
      entry.items.forEach((item, local) => {
        coverPoint(from, to, delay, seed, local);
        const scale = scaleAttr ? scaleAttr.getX(local) : 1;
        center.copy(live);
        assembly.localToWorld(center);
        edge.copy(center).addScaledVector(right, scale * 0.5);
        const projected = center.clone().project(camera);
        const projectedEdge = edge.project(camera);
        if (projected.z < -1 || projected.z > 1) return;
        const sx = (projected.x * 0.5 + 0.5) * rect.width + rect.left;
        const sy = (-projected.y * 0.5 + 0.5) * rect.height + rect.top;
        const half = Math.hypot(
          (projectedEdge.x - projected.x) * rect.width * 0.5,
          (projectedEdge.y - projected.y) * rect.height * 0.5
        ) * (1 + shared.pointerAmt.value * 0.46);
        const dx = pointerX - sx;
        const dy = pointerY - sy;
        const screenDist = dx * dx + dy * dy;
        if (screenDist <= half * half && (projected.z < bestDepth - 0.0005 || (Math.abs(projected.z - bestDepth) < 0.0005 && screenDist < bestScreen))) {
          bestDepth = projected.z;
          bestScreen = screenDist;
          best = item;
        }
      });
    });
    return best;
  }

  function startDive(item) {
    const from = entryForItem(item);
    if (!from) return;
    hideFocus();
    shared.pointerAmt.value = 0;
    pointerTarget = 0;
    assembly.updateMatrixWorld(true);
    coverPoint(from.from, from.to, from.delay, from.seed, from.local);
    worldPoint.copy(live);
    assembly.localToWorld(worldPoint);
    const half = (from.scale ? from.scale.getX(from.local) : 1) * 0.5;
    const vHalf = (camera.fov * Math.PI / 180) / 2;
    const hHalf = Math.atan(Math.tan(vHalf) * (camera.aspect || 1));
    const dist = Math.max(half / Math.tan(vHalf), half / Math.tan(hHalf)) * 1.2;
    dive = {
      item,
      arrived: false,
      started: performance.now(),
      duration: reduced ? 0 : 720,
      from: snapshotCamera(),
      to: {
        target: worldPoint.clone(),
        radius: Math.max(1.2, dist),
        theta: view.theta,
        phi: view.phi
      }
    };
    morph = morph ? Object.assign(morph, { camera: false }) : morph;
    showCaption(item, false);
    const token = sharpToken;
    loadSharpCover(item, token);
    kick();
  }

  function entryForItem(item) {
    for (let index = 0; index < meshes.length; index += 1) {
      const entry = meshes[index];
      const local = entry.items.indexOf(item);
      if (local < 0) continue;
      return {
        from: entry.mesh.geometry.getAttribute('aFrom'),
        to: entry.mesh.geometry.getAttribute('aTo'),
        delay: entry.mesh.geometry.getAttribute('aDelay'),
        scale: entry.mesh.geometry.getAttribute('aScale'),
        seed: entry.mesh.geometry.getAttribute('aSeed'),
        local
      };
    }
    return null;
  }

  function applyLayout(id, animate) {
    const layout = visualLayoutById(id);
    if (!layout) throw new Error('No layouts are registered');
    const result = layout.compute(library.items, {
      gap: 0.14,
      tile: 1,
      width: host.clientWidth,
      height: host.clientHeight
    });
    if (!result.positions || result.positions.length !== library.items.length * 3) {
      throw new Error(`Layout ${layout.id} returned the wrong number of positions.`);
    }
    const fit = fitFor(result);
    const origin = delayOrigin(result.positions);
    let furthest = 0;
    const distances = new Float32Array(library.items.length);
    for (let index = 0; index < library.items.length; index += 1) {
      const dx = result.positions[index * 3] - origin.x;
      const dy = result.positions[index * 3 + 1] - origin.y;
      const dz = (result.positions[index * 3 + 2] - origin.z) * 0.35;
      distances[index] = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (distances[index] > furthest) furthest = distances[index];
    }
    const maxDelay = animate && !reduced ? 0.62 : 0;
    meshes.forEach((entry) => {
      const from = entry.mesh.geometry.getAttribute('aFrom');
      const to = entry.mesh.geometry.getAttribute('aTo');
      const delay = entry.mesh.geometry.getAttribute('aDelay');
      const scale = entry.mesh.geometry.getAttribute('aScale');
      const seed = entry.mesh.geometry.getAttribute('aSeed');
      entry.items.forEach((item, local) => {
        const offset = item.index * 3;
        if (animate && currentLayout) {
          livePosition(from, to, delay, seed, local);
          from.setXYZ(local, live.x, live.y, live.z);
        } else {
          from.setXYZ(local, result.positions[offset], result.positions[offset + 1], result.positions[offset + 2]);
        }
        to.setXYZ(local, result.positions[offset], result.positions[offset + 1], result.positions[offset + 2]);
        delay.setX(local, furthest > 0 ? (distances[item.index] / furthest) * maxDelay : 0);
        scale.setX(local, result.scales ? result.scales[item.index] : 1);
      });
      from.needsUpdate = true;
      to.needsUpdate = true;
      delay.needsUpdate = true;
      scale.needsUpdate = true;
    });
    currentLayout = {
      id: layout.id,
      name: layout.name,
      positions: result.positions,
      scales: result.scales,
      camera: result.camera,
      spin: fit.spin,
      billboard: fit.billboard
    };
    currentId = layout.id;
    home = {
      target: fit.target.clone(),
      radius: fit.radius,
      theta: fit.theta,
      phi: fit.phi,
      fov: fit.fov,
      fit: fit.fit,
      extent: fit.extent,
      spinX: 0,
      spinY: 0
    };
    shared.maxDelay.value = maxDelay;
    cancelDive();
    coast.panX = coast.panY = coast.orbitX = coast.orbitY = coast.spinX = coast.spinY = coast.zoom = 0;
    if (animate && !reduced) {
      morph = {
        started: performance.now(),
        duration: VISUAL_MORPH_MS,
        camera: true,
        layout: true,
        from: snapshotCamera(),
        to: fit
      };
      shared.progress.value = 0;
      shared.billboard.value = 1;
    } else {
      morph = null;
      shared.progress.value = 1;
      shared.billboard.value = fit.billboard;
      assembly.rotation.set(0, 0, 0);
      applyFit(fit);
    }
    if (typeof api.onLayout === 'function') api.onLayout(currentLayout);
  }

  function pan(dx, dy) {
    updateCamera();
    const height = canvas.clientHeight || 1;
    const worldPerPixel = (2 * Math.tan((camera.fov * Math.PI / 180) / 2) * view.radius) / height;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    view.target.addScaledVector(right, -dx * worldPerPixel);
    view.target.addScaledVector(up, dy * worldPerPixel);
  }

  function returnHome() {
    if (!home) return;
    cancelDive();
    coast.panX = coast.panY = coast.spinX = coast.spinY = coast.zoom = 0;
    morph = {
      started: performance.now(),
      duration: reduced ? 0 : 560,
      camera: true,
      layout: false,
      from: snapshotCamera(),
      to: home
    };
    kick();
  }

  function exportImage() {
    const saved = snapshotCamera();
    const savedPointer = shared.pointerAmt.value;
    const savedTarget = pointerTarget;
    const focusWasVisible = focusCard.visible;
    shared.pointerAmt.value = 0;
    pointerTarget = 0;
    focusCard.visible = false;
    if (home) {
      view.target.copy(home.target);
      view.radius = (home.fit || home.radius) * 1.14;
      view.theta = home.theta;
      view.phi = home.phi;
      camera.fov = home.fov;
    }
    updateCamera();
    renderer.render(scene, camera);
    const name = (currentLayout && currentLayout.id) || 'collection';
    const picture = renderer.domElement.toDataURL('image/png');
    view.target.copy(saved.target);
    view.radius = saved.radius;
    view.theta = saved.theta;
    view.phi = saved.phi;
    camera.fov = saved.fov;
    shared.pointerAmt.value = savedPointer;
    pointerTarget = savedTarget;
    focusCard.visible = focusWasVisible;
    updateCamera();
    renderer.render(scene, camera);
    const link = document.createElement('a');
    link.href = picture;
    link.download = `rym-${name}.png`;
    link.click();
  }

  function clampRadius() {
    const minRadius = Math.max(0.85, view.fit * 0.035);
    const maxRadius = view.fit * 1.2;
    view.radius = Math.max(minRadius, Math.min(maxRadius, view.radius));
  }

  function userTookCamera() {
    interacted = true;
    if (morph) morph.camera = false;
    cancelDive();
  }

  function step(now) {
    let alive = false;
    if (dive) pointerTarget = 0;
    if (!dive) shared.time.value = now * 0.001;
    backdropMaterial.uniforms.uTime.value = now * 0.001;
    shared.idle.value = reduced ? 0 : 0.045;
    if (!reduced) alive = true;
    shared.pointerAmt.value += (pointerTarget - shared.pointerAmt.value) * (reduced ? 1 : 0.22);
    if (Math.abs(pointerTarget - shared.pointerAmt.value) < 0.012) shared.pointerAmt.value = pointerTarget;
    else alive = true;

    if (morph) {
      const t = morph.duration <= 0 ? 1 : Math.min(1, (now - morph.started) / morph.duration);
      if (morph.layout) shared.progress.value = t;
      if (morph.camera) {
        const eased = visualEaseInOutCubic(t);
        view.target.lerpVectors(morph.from.target, morph.to.target, eased);
        view.radius = morph.from.radius + (morph.to.radius - morph.from.radius) * eased;
        view.theta = morph.from.theta + visualShortAngle(morph.to.theta - morph.from.theta) * eased;
        view.phi = morph.from.phi + (morph.to.phi - morph.from.phi) * eased;
        camera.fov = morph.from.fov + (morph.to.fov - morph.from.fov) * eased;
        assembly.rotation.x = morph.from.spinX * (1 - eased);
        assembly.rotation.y = morph.from.spinY * (1 - eased);
        view.fit = morph.to.fit || morph.to.radius;
        view.extent = morph.to.extent;
      }
      shared.billboard.value = t >= 1 ? currentLayout.billboard : 1;
      if (t >= 1) {
        shared.progress.value = 1;
        morph = null;
      } else alive = true;
    }

    if (dive) {
      const t = dive.duration <= 0 ? 1 : Math.min(1, (now - dive.started) / dive.duration);
      const eased = visualEaseInOutCubic(t);
      view.target.lerpVectors(dive.from.target, dive.to.target, eased);
      view.radius = dive.from.radius + (dive.to.radius - dive.from.radius) * eased;
      view.theta = dive.from.theta + visualShortAngle(dive.to.theta - dive.from.theta) * eased;
      view.phi = dive.from.phi + (dive.to.phi - dive.from.phi) * eased;
      if (t >= 1 && !dive.arrived) {
        dive.arrived = true;
        showCaption(dive.item, true);
      }
      if (focusCard.visible) placeFocusCard();
      if (t < 1) alive = true;
    }

    if (!drag) {
      const spinning = currentLayout && currentLayout.spin;
      if (spinning && !dive && Math.abs(coast.spinX) < 0.00005 && Math.abs(coast.spinY) < 0.00005) {
        assembly.rotation.y += 0.000735;
        alive = true;
      }
      if (spinning && (Math.abs(coast.spinX) > 0.00005 || Math.abs(coast.spinY) > 0.00005)) {
        assembly.rotation.y += coast.spinY;
        assembly.rotation.x = Math.max(-1.1, Math.min(1.1, assembly.rotation.x + coast.spinX));
        coast.spinX *= 0.92;
        coast.spinY *= 0.92;
        alive = true;
      }
      if (!spinning && (Math.abs(coast.panX) > 0.04 || Math.abs(coast.panY) > 0.04)) {
        pan(coast.panX, coast.panY);
        coast.panX *= 0.9;
        coast.panY *= 0.9;
        alive = true;
      }
      if (Math.abs(coast.zoom) > 0.0006) {
        view.radius *= Math.exp(coast.zoom);
        clampRadius();
        coast.zoom *= 0.75;
        alive = true;
      }
    }

    if (pointerInside) updateRay(pointerX, pointerY);
    return alive || Boolean(drag);
  }

  function kick() {
    if (disposed || frame) return;
    frame = requestAnimationFrame((now) => {
      frame = 0;
      if (disposed) return;
      updateCamera();
      const alive = step(now);
      renderer.render(scene, camera);
      if (alive) kick();
    });
  }

  function resize() {
    if (disposed) return;
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (width < 2 || height < 2) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    backdropMaterial.uniforms.uAspect.value = camera.aspect;
    if (!interacted && !morph && !dive && currentLayout) {
      applyFit(fitFor(currentLayout));
    } else updateCamera();
    kick();
  }

  listen(canvas, 'pointerdown', (event) => {
    if (event.button !== 0) return;
    drag = {
      mode: 'pan',
      x: event.clientX,
      y: event.clientY,
      moved: 0,
      id: event.pointerId
    };
    coast.panX = coast.panY = coast.orbitX = coast.orbitY = coast.spinX = coast.spinY = 0;
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('is-dragging');
    kick();
  });

  listen(canvas, 'pointermove', (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerInside = true;
    pointerTarget = 1;
    if (drag && event.pointerId === drag.id) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 4) userTookCamera();
      if (currentLayout && currentLayout.spin) {
        assembly.rotation.y += dx * 0.00245;
        assembly.rotation.x = Math.max(-1.1, Math.min(1.1, assembly.rotation.x + dy * 0.00245));
        coast.spinY = dx * 0.00245;
        coast.spinX = dy * 0.00245;
      } else {
        pan(dx, dy);
        coast.panX = dx;
        coast.panY = dy;
      }
    }
    kick();
  });

  const endDrag = (event) => {
    if (!drag) return;
    if (event && event.pointerId != null && event.pointerId !== drag.id) return;
    const click = drag.moved < 5;
    drag = null;
    canvas.classList.remove('is-dragging');
    if (click && event) {
      const now = performance.now();
      const double = now - lastTapAt < 340;
      lastTapAt = double ? 0 : now;
      pointerX = event.clientX;
      pointerY = event.clientY;
      coast.panX = coast.panY = coast.spinX = coast.spinY = coast.zoom = 0;
      if (double) {
        returnHome();
      } else {
        updateCamera();
        updateRay(pointerX, pointerY);
        const hit = pickCover();
        if (hit) startDive(hit);
        else cancelDive();
      }
    }
    kick();
  };
  listen(canvas, 'pointerup', endDrag);
  listen(canvas, 'pointercancel', endDrag);
  listen(canvas, 'pointerleave', () => {
    pointerInside = false;
    pointerTarget = 0;
    kick();
  });

  listen(canvas, 'wheel', (event) => {
    event.preventDefault();
    userTookCamera();
    coast.zoom = coast.zoom * 0.45 + event.deltaY * 0.00012;
    view.radius *= Math.exp(event.deltaY * 0.00016);
    clampRadius();
    kick();
  }, { passive: false });

  listen(canvas, 'contextmenu', (event) => {
    event.preventDefault();
  });

  const observer = new ResizeObserver(() => resize());
  observer.observe(host);

  const api = {
    onLayout: null,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      events.abort();
      observer.disconnect();
      disposables.forEach((resource) => {
        if (resource && typeof resource.dispose === 'function') resource.dispose();
      });
      clearMeshes();
      backdrop.geometry.dispose();
      backdropMaterial.dispose();
      focusCard.geometry.dispose();
      focusMaterial.dispose();
      try {
        renderer.forceContextLoss();
      } catch (error) {
        // The context may already be gone. Closing the overlay still has to finish.
      }
      renderer.dispose();
      canvas.remove();
      caption.remove();
      if (window.RYMVisualView === api) window.RYMVisualView = null;
    },
    resize,
    setLayout(id, force) {
      if (!force && id === currentId && shared.progress.value >= 1 && !morph) return currentLayout;
      applyLayout(id, id !== currentId || force);
      kick();
      return currentLayout;
    },
    refreshTextures() {
      if (disposed) return;
      meshes.forEach((entry) => {
        const map = entry.mesh.material.uniforms.uMap.value;
        if (map) map.needsUpdate = true;
      });
      kick();
    },
    getLayoutId() {
      return currentId;
    },
    exportImage,
    present(next) {
      if (disposed || !next || !next.items || !next.items.length) return;
      library = next;
      hideFocus();
      dive = null;
      hideCaption();
      clearMeshes();
      mountLibraryMeshes();
      applyLayout(currentId || 'grid', false);
      kick();
    }
  };

  try {
    applyLayout('grid', false);
    resize();
    kick();
  } catch (error) {
    api.dispose();
    throw error;
  }

  console.log('[RYM visual]', 'scene', {
    covers: library.items.length,
    atlases: meshes.length,
    layout: 'grid'
  });

  window.RYMVisualView = api;
  return api;
}
