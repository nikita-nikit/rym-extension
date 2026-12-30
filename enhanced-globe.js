/**
 * Enhanced RYM Music Globe Implementation
 * Circle-based data visualization
 */

function themeGlobeRgb(scale) {
  const value = getComputedStyle(document.body).getPropertyValue('--rym-bg-primary').trim();
  let rgb = [10, 10, 15];
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  } else {
    const parts = value.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (parts) rgb = parts.slice(1).map(Number);
  }
  return rgb.map((channel) => Math.round(channel * scale));
}

console.log("🌍 Circle-based Globe script loading...");
console.log("THREE.js available:", typeof THREE !== 'undefined');

class EnhancedRYMGlobe {
  constructor(container) {
    this.container = container;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.globe = null;
    this.animationId = null;
    this.locationMarkers = [];
    this.isDestroyed = false;
    
    // Simplified mouse controls
    this.mouse = new THREE.Vector2();
    this.isDragging = false;
    this.previousMouse = { x: 0, y: 0 };
    
    this.init();
  }
  
  init() {
    try {
      console.log('Initializing Circle-based RYM Globe...');
      this.createScene();
      this.createGlobe();
      this.createLighting();
      this.createCelestialBodies();
      this.addLocationMarkers();
      this.setupControls();
      this.animate();
      console.log('Circle-based globe initialized successfully');
    } catch (error) {
      console.error('Failed to initialize globe:', error);
      this.createFallback();
    }
  }
  
  createScene() {
    const width = this.container.offsetWidth || 800;
    const height = this.container.offsetHeight || 400;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x01040c);

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    this.camera.position.set(0, 0, 3);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    if ('outputColorSpace' in this.renderer && THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if ('outputEncoding' in this.renderer && THREE.sRGBEncoding) {
      this.renderer.outputEncoding = THREE.sRGBEncoding;
    }

    this.container.appendChild(this.renderer.domElement);

    this.createCosmos();
    this.applyTimeOfDayTheme();
  }

  /** 0 = deep night, 1 = full day — based on the viewer's local clock */
  getDayNightFactor(date = new Date()) {
    const hours = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
    // Peaks near mid-afternoon (~14:00), darkest near ~02:00
    return (Math.cos((hours - 14) * Math.PI / 12) + 1) / 2;
  }

  createCosmos() {
    // Near-black cosmic navy
    this.scene.background = new THREE.Color(0x01040c);
    this.addStarfield();
  }

  /** Lunar age / phase from a known new moon (UTC). phase: 0 new → 0.5 full → 1 new */
  getMoonPhaseInfo(date = new Date()) {
    const synodic = 29.530588853;
    const refNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
    const days = (date.getTime() - refNewMoon) / 86400000;
    const age = ((days % synodic) + synodic) % synodic;
    const phase = age / synodic;
    const illumination = (1 - Math.cos(phase * Math.PI * 2)) / 2;
    return { age, phase, illumination };
  }

  /** Cache full equirectangular moon map pixels for spherical sampling */
  ensureMoonAlbedoData() {
    if (this._moonAlbedoData && this._moonAlbedoW) return true;
    if (!this.moonAlbedoImage) return false;

    try {
      const img = this.moonAlbedoImage;
      const w = img.width;
      const h = img.height;
      const ac = document.createElement('canvas');
      ac.width = w;
      ac.height = h;
      const actx = ac.getContext('2d', { willReadFrequently: true });
      if (!actx) return false;
      actx.drawImage(img, 0, 0);
      this._moonAlbedoData = actx.getImageData(0, 0, w, h).data;
      this._moonAlbedoW = w;
      this._moonAlbedoH = h;
      return true;
    } catch (err) {
      console.warn('🌙 Moon albedo cache failed', err);
      return false;
    }
  }

  sampleMoonAlbedo(x, y, z) {
    if (!this._moonAlbedoData) return [195, 195, 190];

    // Near-side facing camera: spherical → equirectangular UV
    const lon = Math.atan2(x, z); // -π/2..π/2 on front hemisphere
    const lat = Math.asin(Math.max(-1, Math.min(1, y)));
    let u = 0.5 + lon / (Math.PI * 2);
    let v = 0.5 - lat / Math.PI;
    u = ((u % 1) + 1) % 1;
    v = Math.max(0, Math.min(1, v));

    const w = this._moonAlbedoW;
    const h = this._moonAlbedoH;
    const px = Math.min(w - 1, Math.floor(u * w));
    const py = Math.min(h - 1, Math.floor(v * h));
    const i = (py * w + px) * 4;
    const d = this._moonAlbedoData;
    return [d[i], d[i + 1], d[i + 2]];
  }

  loadMoonAlbedo() {
    if (this._moonAlbedoLoading || this.moonAlbedoImage) return;
    if (typeof THREE.TextureLoader !== 'function') return;
    this._moonAlbedoLoading = true;

    const loader = new THREE.TextureLoader();
    loader.load(
      this.getAssetUrl('assets/earth/moon.jpg'),
      (texture) => {
        if (this.isDestroyed) return;
        this.moonAlbedoImage = texture.image;
        this._moonAlbedoData = null;
        this._moonAlbedoW = 0;
        this._moonAlbedoLoading = false;
        const phase = this._celestialMoon?.phase ?? this.getMoonPhaseInfo().phase;
        if (this.moonTexture) {
          this.moonTexture.image = this.buildMoonPhaseTexture(phase);
          this.moonTexture.needsUpdate = true;
        }
        console.log('🌙 Cratered moon albedo applied');
      },
      undefined,
      (err) => {
        this._moonAlbedoLoading = false;
        console.warn('🌙 Moon albedo failed to load', err);
      }
    );
  }

  buildMoonPhaseTexture(phase) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const img = ctx.createImageData(size, size);
    const data = img.data;
    const hasAlbedo = this.ensureMoonAlbedoData();

    // α = 0 new (lit from behind), π full (lit toward viewer)
    const alpha = phase * Math.PI * 2;
    const lx = Math.sin(alpha);
    const lz = -Math.cos(alpha);

    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const x = ((px + 0.5) / size) * 2 - 1;
        const y = ((py + 0.5) / size) * 2 - 1;
        const r2 = x * x + y * y;
        const i = (py * size + px) * 4;
        if (r2 > 1) {
          data[i + 3] = 0;
          continue;
        }

        const z = Math.sqrt(Math.max(0, 1 - r2));
        const ndotl = x * lx + z * lz;
        const lit = Math.max(0, ndotl);
        const shade = 0.06 + lit * 0.94;

        const [ar, ag, ab] = hasAlbedo
          ? this.sampleMoonAlbedo(x, y, z)
          : [200, 200, 195];

        // Limb darkening for a spherical read
        const limb = 0.70 + 0.30 * z;
        data[i] = Math.round(ar * shade * limb);
        data[i + 1] = Math.round(ag * shade * limb);
        data[i + 2] = Math.round(ab * shade * limb * 0.97);
        const edge = r2 > 0.9 ? Math.max(0, (1 - r2) / 0.1) : 1;
        data[i + 3] = Math.round(255 * edge);
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  buildSunTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const cx = size / 2;
    const cy = size / 2;

    // Outer corona — soft, cool-edged so it sits in blue space
    const corona = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.48);
    corona.addColorStop(0, 'rgba(255,220,140,0.0)');
    corona.addColorStop(0.35, 'rgba(255,190,90,0.22)');
    corona.addColorStop(0.7, 'rgba(255,160,60,0.08)');
    corona.addColorStop(1, 'rgba(120,160,255,0)');
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, size, size);

    // A few restrained rays (not a starburst explosion)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.18;
      ctx.rotate(a);
      const ray = ctx.createLinearGradient(0, 0, size * 0.42, 0);
      ray.addColorStop(0, 'rgba(255,230,160,0.35)');
      ray.addColorStop(0.35, 'rgba(255,200,100,0.12)');
      ray.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(0, -1.2);
      ctx.lineTo(size * 0.42, 0);
      ctx.lineTo(0, 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(-a);
    }
    ctx.restore();

    // Photosphere disc
    const disc = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.16);
    disc.addColorStop(0, 'rgba(255,252,245,1)');
    disc.addColorStop(0.45, 'rgba(255,236,180,1)');
    disc.addColorStop(0.82, 'rgba(255,196,90,0.95)');
    disc.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Hot core pinpoint
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.06);
    core.addColorStop(0, 'rgba(255,255,255,1)');
    core.addColorStop(0.6, 'rgba(255,248,220,0.9)');
    core.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.06, 0, Math.PI * 2);
    ctx.fill();

    return canvas;
  }

  createCelestialBodies() {
    this.sunTexture = new THREE.CanvasTexture(this.buildSunTexture());
    if ('colorSpace' in this.sunTexture && THREE.SRGBColorSpace) {
      this.sunTexture.colorSpace = THREE.SRGBColorSpace;
    }
    this.sunMaterial = new THREE.SpriteMaterial({
      map: this.sunTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      opacity: 1,
      blending: THREE.AdditiveBlending
    });
    this.sunSprite = new THREE.Sprite(this.sunMaterial);
    this.sunSprite.scale.set(1.25, 1.25, 1);
    this.sunSprite.renderOrder = 5;
    this.scene.add(this.sunSprite);
    this.sunGroup = this.sunSprite;
    this.sunCore = this.sunSprite;
    this.sunHalo = this.sunSprite;

    const moonCanvas = this.buildMoonPhaseTexture(0.5);
    this.moonTexture = new THREE.CanvasTexture(moonCanvas);
    if ('colorSpace' in this.moonTexture && THREE.SRGBColorSpace) {
      this.moonTexture.colorSpace = THREE.SRGBColorSpace;
    }
    this.moonMaterial = new THREE.SpriteMaterial({
      map: this.moonTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      opacity: 1
    });
    this.moonSprite = new THREE.Sprite(this.moonMaterial);
    this.moonSprite.scale.set(0.42, 0.42, 1);
    this.moonSprite.renderOrder = 5;
    this.scene.add(this.moonSprite);

    this.loadMoonAlbedo();
    this.updateCelestialBodies();
  }

  updateCelestialBodies(date = new Date()) {
    if (!this.sunSprite || !this.moonSprite) return;

    const hours = date.getHours() + date.getMinutes() / 60;
    const day = this.getDayNightFactor(date);
    const night = 1 - day;
    const moon = this.getMoonPhaseInfo(date);

    // Keep both in the visible upper band around the globe (camera at z≈3).
    // Sun sweeps left→right with the day; moon sits opposite.
    const sunX = Math.sin(((hours - 12) / 12) * Math.PI) * 1.35;
    const sunY = 1.15 - Math.min(Math.abs(hours - 12), 12) / 12 * 0.25;
    const sunZ = 0.55;
    this.sunSprite.position.set(sunX, sunY, sunZ);

    if (this.sunLight) {
      this.sunLight.position.set(sunX * 2, Math.max(0.4, sunY), 2.5);
    }

    // Moon opposite the sun, nudged by lunar phase so it drifts through the month
    const phaseOffset = (moon.phase - 0.5) * 0.35;
    this.moonSprite.position.set(
      -sunX + phaseOffset,
      1.05 + (1 - Math.abs(sunX) / 1.35) * 0.15,
      0.45
    );

    const phaseBucket = Math.round(moon.phase * 28);
    if (this._lastMoonPhaseBucket !== phaseBucket) {
      this._lastMoonPhaseBucket = phaseBucket;
      this.moonTexture.image = this.buildMoonPhaseTexture(moon.phase);
      this.moonTexture.needsUpdate = true;
    }

    // Only one celestial body at a time (day → sun, night → moon)
    const showSun = day >= 0.45;
    if (this.sunSprite) {
      this.sunSprite.visible = showSun;
      if (this.sunMaterial) {
        this.sunMaterial.opacity = showSun ? 0.9 + day * 0.1 : 0;
        this.sunSprite.scale.setScalar(1.2 + day * 0.15);
      }
    }
    if (this.moonSprite) {
      this.moonSprite.visible = !showSun;
      if (this.moonMaterial) {
        this.moonMaterial.opacity = showSun ? 0 : 0.9 + night * 0.1;
        this.moonSprite.scale.setScalar(0.42);
      }
    }

    this._celestialMoon = moon;
  }

  applyTimeOfDayTheme(date = new Date()) {
    const day = this.getDayNightFactor(date);
    const night = 1 - day;

    const backdrop = themeGlobeRgb(0.28 + day * 0.12);
    if (this.scene) {
      this.scene.background = new THREE.Color().setRGB(backdrop[0] / 255, backdrop[1] / 255, backdrop[2] / 255);
    }

    if (this.starsMaterial) {
      this.starsMaterial.opacity = 0.40 + night * 0.45;
      this.starsMaterial.size = 0.34 + night * 0.16;
      this.starsMaterial.needsUpdate = true;
    }

    if (this.ambientLight) {
      this.ambientLight.intensity = 0.36 + day * 0.18;
      this.ambientLight.color.setRGB(0.45, 0.55, 0.75);
    }

    if (this.sunLight) {
      this.sunLight.intensity = 0.90 + day * 0.35;
      this.sunLight.color.setRGB(0.96, 0.94, 0.90);
    }

    if (this.fillLight) {
      this.fillLight.intensity = 0.18 + day * 0.12;
      this.fillLight.color.setRGB(0.35, 0.50, 0.75);
    }

    if (this.atmosphereMaterial) {
      this.atmosphereMaterial.opacity = 0.06 + day * 0.04;
      this.atmosphereMaterial.color.setRGB(0.25, 0.50, 0.85);
    }

    if (this.container) {
      const inner = themeGlobeRgb(0.38 + day * 0.1);
      const outer = themeGlobeRgb(0.24 + day * 0.08);
      this.container.style.setProperty(
        'background',
        `radial-gradient(ellipse at 50% 42%, rgb(${inner.join(',')}) 0%, rgb(${outer.join(',')}) 75%)`,
        'important'
      );
    }

    this.updateCelestialBodies(date);
    this._lastThemeHour = date.getHours();
  }

  addStarfield() {
    const geometry = new THREE.BufferGeometry();
    const starCount = 1000;
    const positions = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 48;
      const i3 = i * 3;
      positions[i3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i3 + 2] = r * Math.cos(phi);
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this.starsMaterial = new THREE.PointsMaterial({
      color: 0xc8d8ff,
      size: 0.38,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      sizeAttenuation: true
    });

    this.stars = new THREE.Points(geometry, this.starsMaterial);
    this.scene.add(this.stars);
  }

  /** Darken blue/ocean pixels in the earth day map; leave land mostly alone */
  darkenOceansInTexture(texture) {
    const img = texture?.image;
    if (!img || !img.width) return texture;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return texture;

      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;

      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;

        // Ocean: blue-dominant, not ice/cloud bright, not green land
        const blueLead = b > r + 12 && b > g + 4;
        const notLandGreen = g < r + 40 || b > g;
        const notBrightIce = luma < 185;
        if (!(blueLead && notLandGreen && notBrightIce && b > 55)) continue;

        // Pull toward a deep navy without crushing to pure black
        d[i] = Math.round(r * 0.28 + 4);
        d[i + 1] = Math.round(g * 0.32 + 8);
        d[i + 2] = Math.round(b * 0.48 + 18);
      }

      ctx.putImageData(imageData, 0, 0);
      texture.image = canvas;
      texture.needsUpdate = true;
    } catch (err) {
      console.warn('🌍 Ocean darken pass failed', err);
    }

    return texture;
  }
  
  getAssetUrl(relativePath) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
        return chrome.runtime.getURL(relativePath);
      }
    } catch (_) {
      /* extension context unavailable */
    }
    return relativePath;
  }

  configureTexture(texture, { sRGB = false } = {}) {
    if (!texture) return texture;
    // three r152+ uses colorSpace; older builds used encoding
    if (sRGB) {
      if ('colorSpace' in texture && THREE.SRGBColorSpace) {
        texture.colorSpace = THREE.SRGBColorSpace;
      } else if ('encoding' in texture && THREE.sRGBEncoding) {
        texture.encoding = THREE.sRGBEncoding;
      }
    }
    texture.anisotropy = this.renderer?.capabilities?.getMaxAnisotropy?.() || 1;
    texture.needsUpdate = true;
    return texture;
  }

  loadEarthTextures(material) {
    if (!material || typeof THREE.TextureLoader !== 'function') return;

    const loader = new THREE.TextureLoader();
    const dayUrl = this.getAssetUrl('assets/earth/earth-day.jpg');
    const bumpUrl = this.getAssetUrl('assets/earth/earth-bump.jpg');

    loader.load(
      dayUrl,
      (texture) => {
        if (this.isDestroyed || !this.globe) return;
        this.darkenOceansInTexture(texture);
        this.configureTexture(texture, { sRGB: true });
        material.map = texture;
        // Keep land colors from the texture (don't tint the whole globe)
        material.color.setHex(0xffffff);
        material.needsUpdate = true;
        console.log('🌍 Earth day texture applied (oceans darkened)');
      },
      undefined,
      (err) => {
        console.warn('🌍 Earth day texture failed to load — keeping solid fallback', err);
      }
    );

    loader.load(
      bumpUrl,
      (texture) => {
        if (this.isDestroyed || !this.globe) return;
        this.configureTexture(texture, { sRGB: false });
        material.bumpMap = texture;
        material.bumpScale = 0.04;
        material.needsUpdate = true;
        console.log('🌍 Earth bump texture applied');
      },
      undefined,
      (err) => {
        console.warn('🌍 Earth bump texture failed to load', err);
      }
    );
  }

  /** Natural Earth country borders and coastlines, stored as degrees * 50. */
  loadGlobeLines() {
    fetch(this.getAssetUrl('assets/earth/globe-lines.json'))
      .then((res) => res.json())
      .then((data) => {
        if (this.isDestroyed || !this.globe) return;
        const build = (lines, color, opacity) => {
          const positions = [];
          for (const line of lines) {
            for (let i = 2; i < line.length; i += 2) {
              const a = [line[i - 2] / 50, line[i - 1] / 50];
              const b = [line[i] / 50, line[i + 1] / 50];
              if (Math.abs(a[0] - b[0]) > 180) continue;
              const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
              let prev = this.latLngToVector3(a[1], a[0], 1.0015);
              for (let s = 1; s <= steps; s++) {
                const t = s / steps;
                const next = this.latLngToVector3(a[1] + (b[1] - a[1]) * t, a[0] + (b[0] - a[0]) * t, 1.0015);
                positions.push(prev.x, prev.y, prev.z, next.x, next.y, next.z);
                prev = next;
              }
            }
          }
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
          const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
          this.globe.add(new THREE.LineSegments(geometry, material));
        };
        build(data.coast || [], 0x9fc4e8, 0.28);
        build(data.borders || [], 0xffffff, 0.5);
      })
      .catch((err) => console.warn('🌍 Globe borders failed to load', err));
  }

  createGlobe() {
    const geometry = new THREE.SphereGeometry(1, 96, 64);
    // Deep ocean fallback until textures arrive; then color becomes white + map
    const material = new THREE.MeshPhongMaterial({
      color: 0x0a1a2e,
      shininess: 28,
      specular: new THREE.Color(0x1a2a3a),
      transparent: false
    });

    this.globe = new THREE.Mesh(geometry, material);
    this.scene.add(this.globe);
    this.loadEarthTextures(material);
    this.loadGlobeLines();

    // Soft atmosphere rim (opacity/color driven by time-of-day theme)
    const atmosphereGeometry = new THREE.SphereGeometry(1.05, 48, 32);
    this.atmosphereMaterial = new THREE.MeshBasicMaterial({
      color: 0x3a6a9a,
      transparent: true,
      opacity: 0.1,
      side: THREE.BackSide
    });

    const atmosphere = new THREE.Mesh(atmosphereGeometry, this.atmosphereMaterial);
    this.scene.add(atmosphere);
  }

  createLighting() {
    this.ambientLight = new THREE.AmbientLight(0xb0c4de, 0.55);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e6, 1.15);
    this.sunLight.position.set(5, 3, 5);
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x88aacc, 0.35);
    this.fillLight.position.set(-4, -1, -3);
    this.scene.add(this.fillLight);

    // Re-apply after lights exist (createScene ran theme before lights)
    this.applyTimeOfDayTheme();
  }
  
  // Prefer real lat/lng from RYM mapLocations; SVG circles are a rough fallback only
  extractRYMLocationData() {
    console.log('🔍 === LOCATION DATA EXTRACTION ===');

    let locations = this.extractMapLocationsData();
    if (locations.length > 0) {
      console.log(`✅ Using mapLocations (${locations.length} points)`);
    } else {
      console.log('⚠️ mapLocations unavailable — falling back to SVG circles');
      locations = this.extractCircleData();
    }

    if (locations.length === 0) {
      console.log('🎭 No location data found, using fallback locations');
      locations = this.getFallbackLocations();
    }

    console.log(`📊 Final location count: ${locations.length}`);
    return locations;
  }

  /**
   * Read RYM's mapLocations ({ me, artists, following } → { la, lo, count, artists[] }).
   * Content scripts can't always see page-world `window.mapLocations`, so also parse
   * the inline <script> that defines it.
   */
  readRawMapLocations() {
    try {
      if (typeof window.mapLocations === 'object' && window.mapLocations) {
        return window.mapLocations;
      }
    } catch (_) {
      /* isolated world / blocked */
    }

    for (const script of document.querySelectorAll('script:not([src])')) {
      const text = script.textContent || '';
      const keyIdx = text.indexOf('mapLocations');
      if (keyIdx === -1) continue;
      const eq = text.indexOf('=', keyIdx);
      if (eq === -1) continue;

      let i = eq + 1;
      while (i < text.length && /\s/.test(text[i])) i++;
      if (text[i] !== '{') continue;

      let depth = 0;
      const start = i;
      for (; i < text.length; i++) {
        const ch = text[i];
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(text.slice(start, i + 1));
            } catch (err) {
              console.warn('Failed to parse mapLocations JSON', err);
              return null;
            }
          }
        }
      }
    }

    // Bridge into page world when CSP allows inline script injection
    try {
      const flag = 'data-rym-map-locations';
      const bridge = document.createElement('script');
      bridge.textContent =
        `try{document.documentElement.setAttribute('${flag}',window.mapLocations?JSON.stringify(window.mapLocations):'');}catch(e){}`;
      (document.documentElement || document.head).appendChild(bridge);
      bridge.remove();
      const raw = document.documentElement.getAttribute(flag);
      document.documentElement.removeAttribute(flag);
      if (raw) return JSON.parse(raw);
    } catch (err) {
      console.warn('mapLocations page bridge failed', err);
    }

    return null;
  }

  extractMapLocationsData() {
    const ml = this.readRawMapLocations();
    if (!ml || typeof ml !== 'object') return [];

    const locations = [];
    const bucketOrder = ['artists', 'me', 'following'];

    for (const bucket of bucketOrder) {
      const group = ml[bucket];
      if (!group || typeof group !== 'object') continue;

      for (const [id, entry] of Object.entries(group)) {
        if (!entry) continue;
        const lat = parseFloat(entry.la);
        const lng = parseFloat(entry.lo);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) continue;

        const artistCount = Array.isArray(entry.artists)
          ? entry.artists.length
          : (parseInt(entry.count, 10) || 1);

        locations.push({
          name: entry.name || id,
          lat,
          lng,
          artists: Math.max(1, artistCount),
          source: `map-${bucket}`,
          id,
          bucket
        });
      }
    }

    return locations;
  }

  // Circle data extraction (fallback when mapLocations is missing)
  extractCircleData() {
    console.log('Extracting circle data...');
    const locations = [];

    const mapElement = this.findBestMapSource();
    if (!mapElement) {
      return locations;
    }

    const circles = mapElement.querySelectorAll('circle');
    console.log(`Found ${circles.length} circle elements`);

    circles.forEach((circle, index) => {
      const location = this.parseCircleSimple(circle, index);
      if (location) {
        locations.push(location);
      }
    });

    return locations;
  }
  
  findBestMapSource() {
    // IMPORTANT:
    // Rating distribution widgets and other charts on RYM often use SVG circles.
    // We must only use circle data from the actual user map containers.
    const allowedRoots = [
      document.querySelector('#usermap'),
      document.querySelector('#music_map'),
      document.querySelector('.leaflet-container'),
      document.querySelector('.leaflet-map-pane')
    ].filter(Boolean);

    for (const root of allowedRoots) {
      // Prefer SVG sources inside known map roots only
      const svgs = root.querySelectorAll('svg');
      for (const svg of svgs) {
        const circles = svg.querySelectorAll('circle');
        if (circles.length >= 2) return svg;
      }

      // As a fallback, allow the root itself if it contains circles
      const rootCircles = root.querySelectorAll('circle');
      if (rootCircles.length >= 2) return root;
    }

    return null;
  }
  
  parseCircleSimple(circle, index) {
    const cx = parseFloat(circle.getAttribute('cx'));
    const cy = parseFloat(circle.getAttribute('cy'));
    const radius = parseFloat(circle.getAttribute('r')) || 3;

    if (isNaN(cx) || isNaN(cy)) {
      return null;
    }

    let lat;
    let lng;

    // RYM musicmap SVGs often store geographic lon in cx; cy is approx -lat
    // (plate-carrée-ish). Prefer that when values look geographic.
    if (Math.abs(cx) <= 180 && Math.abs(cy) <= 90) {
      lng = cx;
      lat = -cy;
    } else {
      // Generic projected fallback
      const mapBounds = { minX: -400, maxX: 400, minY: -200, maxY: 200 };
      const normalizedX = (cx - mapBounds.minX) / (mapBounds.maxX - mapBounds.minX);
      const normalizedY = (cy - mapBounds.minY) / (mapBounds.maxY - mapBounds.minY);
      lng = (normalizedX * 360) - 180;
      lat = 85 - (normalizedY * 170);
    }

    if (lng < -180 || lng > 180 || lat < -85 || lat > 85) {
      return null;
    }

    return {
      name: this.getLocationName(circle, cx, cy),
      lat,
      lng,
      artists: Math.max(1, Math.round(radius * radius * 2)),
      source: 'svg-circle',
      svgCoords: { x: cx, y: cy, r: radius }
    };
  }
  

  
  getLocationName(circle, cx, cy) {
    const name = circle.getAttribute('data-name') || 
                 circle.getAttribute('title') ||
                 circle.getAttribute('data-location');
    
    if (name && name.trim()) {
      return name.trim();
    }
    
    return `Location ${Math.round(cx)},${Math.round(cy)}`;
  }
  
  getFallbackLocations() {
    return [
      { name: 'New York', lat: 40.7128, lng: -74.0060, artists: 125, source: 'fallback' },
      { name: 'London', lat: 51.5074, lng: -0.1278, artists: 98, source: 'fallback' },
      { name: 'Tokyo', lat: 35.6762, lng: 139.6503, artists: 87, source: 'fallback' },
      { name: 'Los Angeles', lat: 34.0522, lng: -118.2437, artists: 76, source: 'fallback' },
      { name: 'Berlin', lat: 52.5200, lng: 13.4050, artists: 65, source: 'fallback' },
      { name: 'Toronto', lat: 43.6532, lng: -79.3832, artists: 54, source: 'fallback' },
      { name: 'Sydney', lat: -33.8688, lng: 151.2093, artists: 43, source: 'fallback' },
      { name: 'Stockholm', lat: 59.3293, lng: 18.0686, artists: 32, source: 'fallback' }
    ];
  }
  
  addLocationMarkers() {
    console.log('🌍 Starting addLocationMarkers with circle data...');
    const locations = this.extractRYMLocationData();
    
    if (locations.length === 0) {
      console.warn('❌ No location data found for markers');
      console.log('🔍 Debug info:', {
        mapLocationsExists: !!window.mapLocations,
        mapLocationsData: window.mapLocations,
        currentURL: window.location.href
      });
      return;
    }
    
    console.log(`✅ Creating markers for ${locations.length} locations:`, locations);
    this.createMarkersFromData(locations);
  }
  
  createMarkersFromData(locations) {
    this.locationMarkers = [];
    
    locations.forEach(location => {
      const coords = this.latLngToVector3(location.lat, location.lng, 1.02);
      const size = Math.max(0.01, Math.min(0.03, location.artists / 2000));
      
      // Create marker with color based on data source
      const color = this.getMarkerColor(location.source);
      
      const markerGeometry = new THREE.SphereGeometry(size, 16, 16);
      const markerMaterial = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.9
      });
      
      const marker = new THREE.Mesh(markerGeometry, markerMaterial);
      marker.position.copy(coords);
      marker.userData = location;
      
      this.globe.add(marker);
      this.locationMarkers.push(marker);
      
      // Debug log
      console.log(`Marker: ${location.name} | Source: ${location.source} | Lat: ${location.lat.toFixed(2)} | Lng: ${location.lng.toFixed(2)} | Artists: ${location.artists}`);
    });
  }
  
  getMarkerColor(source) {
    switch (source) {
      case 'map-artists': return 0xff4444;
      case 'map-me': return 0xffcc33;
      case 'map-following': return 0x66ccff;
      case 'svg-circle': return 0xff4444;
      case 'fallback': return 0x888888;
      default: return 0x00ff88;
    }
  }

  // Equirectangular ↔ Three SphereGeometry (matches standard earth day maps)
  latLngToVector3(lat, lng, radius = 1) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lng + 180) * (Math.PI / 180);

    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }
  
  setupControls() {
    // Raycaster for click detection
    this.raycaster = new THREE.Raycaster();
    this.clickDetectionEnabled = true;
    let clickStartTime = 0;
    
    // Simplified mouse controls
    this.container.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.clickDetectionEnabled = true;
      clickStartTime = Date.now();
      this.previousMouse = { x: e.clientX, y: e.clientY };
    });
    
    this.container.addEventListener('mousemove', (e) => {
      if (this.isDragging && this.globe) {
        const deltaX = e.clientX - this.previousMouse.x;
        const deltaY = e.clientY - this.previousMouse.y;
        
        // If mouse moved significantly, disable click detection
        if (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5) {
          this.clickDetectionEnabled = false;
        }
        
        this.globe.rotation.y += deltaX * 0.005;
        this.globe.rotation.x += deltaY * 0.005;
        
        this.previousMouse = { x: e.clientX, y: e.clientY };
      }
    });
    
    this.container.addEventListener('mouseup', (e) => {
      const clickDuration = Date.now() - clickStartTime;
      
      // Only process click if it was a short click and mouse didn't move much
      if (this.clickDetectionEnabled && clickDuration < 200) {
        this.handleClick(e);
      }
      
      this.isDragging = false;
      this.clickDetectionEnabled = true;
    });
    
    this.container.addEventListener('mouseleave', () => {
      this.isDragging = false;
    });
    
    // Zoom with mouse wheel
    this.container.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.camera) {
        this.camera.position.z += e.deltaY * 0.001;
        this.camera.position.z = Math.max(1.5, Math.min(5, this.camera.position.z));
      }
    });
  }
  
  handleClick(event) {
    if (!this.camera || !this.locationMarkers.length) return;
    
    const rect = this.container.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.locationMarkers);
    
    if (intersects.length > 0) {
      const marker = intersects[0].object;
      this.onMarkerClick(marker);
    } else {
      // Click on globe itself - navigate to current user's musicmap
      this.onGlobeClick();
    }
  }
  
  

  
  onGlobeClick() {
    console.log('Globe clicked - navigating to user music map');
    
    // Try to get username from multiple sources
    let username = this.getCurrentUsername();
    
    if (username) {
      console.log(`Navigating to musicmap for user: ${username}`);
      window.location.href = `https://rateyourmusic.com/musicmap/${username}`;
    }
  }

  getCurrentUsername() {
    // Method 1: Try to get username from profile name element
    const profileNameElement = document.querySelector('#profilename');
    if (profileNameElement && profileNameElement.textContent.trim()) {
      return profileNameElement.textContent.trim();
    }
    
    // Method 2: Try to extract from URL (profile pages typically have /~username format)
    const urlMatch = window.location.pathname.match(/\/~([^\/]+)/);
    if (urlMatch && urlMatch[1]) {
      return urlMatch[1];
    }
    
    // Method 3: Try to get from header profile username
    const headerUsername = document.querySelector('#header_profile_username');
    if (headerUsername && headerUsername.textContent.trim()) {
      return headerUsername.textContent.trim();
    }
    
    // Method 4: Try to extract from any profile-related links
    const profileLink = document.querySelector('a[href*="/~"]');
    if (profileLink) {
      const linkMatch = profileLink.href.match(/\/~([^\/]+)/);
      if (linkMatch && linkMatch[1]) {
        return linkMatch[1];
      }
    }
    
    console.warn('Could not determine username from any source');
    return null;
  }
  

  
  createClickFeedback(marker) {
    // Create a temporary ring effect around clicked marker
    const ringGeometry = new THREE.RingGeometry(0.02, 0.04, 16);
    const ringMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xffffff, 
      transparent: true, 
      opacity: 0.8,
      side: THREE.DoubleSide
    });
    
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.position.copy(marker.position);
    ring.lookAt(this.camera.position);
    
    this.scene.add(ring);
    
    // Animate and remove the ring
    let scale = 1;
    let opacity = 0.8;
    
    const animateRing = () => {
      scale += 0.1;
      opacity -= 0.05;
      
      ring.scale.set(scale, scale, scale);
      ring.material.opacity = opacity;
      
      if (opacity > 0) {
        requestAnimationFrame(animateRing);
      } else {
        this.scene.remove(ring);
        ring.geometry.dispose();
        ring.material.dispose();
      }
    };
    
    animateRing();
  }
  
  animate() {
    if (this.isDestroyed) return;

    this.animationId = requestAnimationFrame(() => this.animate());

    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();

    // Refresh cosmos when the local hour rolls over
    if (this._lastThemeHour !== hour) {
      this.applyTimeOfDayTheme(now);
    } else if (this._lastCelestialMinute !== minute) {
      // Nudge sun/moon along their arcs each minute
      this._lastCelestialMinute = minute;
      this.updateCelestialBodies(now);
    }

    // No continuous auto-rotate — keep the globe still unless the user drags it
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /**
   * Match the drawing buffer to the container.
   * Framing stays locked to the width, so a taller panel shows more sky
   * instead of cropping or shrinking the earth.
   */
  resize() {
    if (this.isDestroyed || !this.renderer || !this.camera || !this.container) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;

    const baseFov = 60;
    const baseAspect = 256 / 300;
    const distance = 3;
    const baseVisibleWidth = 2 * Math.tan((baseFov * Math.PI) / 360) * distance * baseAspect;
    const aspect = width / height;
    const tanHalf = baseVisibleWidth / (2 * distance * aspect);

    this.camera.aspect = aspect;
    this.camera.fov = (Math.atan(tanHalf) * 2 * 180) / Math.PI;
    this.camera.position.z = distance;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
}

// ENHANCED GLOBE MANAGER
class EnhancedGlobeManager {
  constructor() {
    this.currentGlobe = null;
    this.isInitializing = false;
    this.lastError = null;
    this.initAttempts = 0;
    this.maxAttempts = 3;
  }
  
  createGlobe(container) {
    if (this.isInitializing) {
      console.log('Enhanced globe initialization already in progress');
      return null;
    }
    
    // Check for existing enhanced globe canvas elements to prevent duplicates
    const existingCanvases = document.querySelectorAll('canvas');
    const enhancedGlobeCanvases = Array.from(existingCanvases).filter(canvas => 
      canvas.parentElement?.className?.includes('rym-music-globe-container') &&
      !canvas.parentElement?.className?.includes('rym-custom-three-container')
    );
    
    if (enhancedGlobeCanvases.length > 0) {
      console.log('Found existing enhanced globe canvas, preventing duplicate creation');
      return null;
    }
    
    if (this.currentGlobe) {
      console.log('Destroying existing enhanced globe before creating new one');
      this.destroyGlobe();
    }
    
    this.isInitializing = true;
    this.initAttempts++;
    
    try {
      console.log(`Creating enhanced globe... (attempt ${this.initAttempts}/${this.maxAttempts})`);
      
      // Validate container
      if (!container || !container.offsetWidth || !container.offsetHeight) {
        throw new Error('Invalid container provided - no dimensions');
      }
      
      // Check WebGL support
      if (!this.checkWebGLSupport()) {
        throw new Error('WebGL not supported');
      }
      
      // Check THREE.js
      if (typeof THREE === 'undefined') {
        throw new Error('THREE.js not loaded');
      }
      
      this.currentGlobe = new EnhancedRYMGlobe(container);
      this.lastError = null;
      this.initAttempts = 0; // Reset on success
      
      console.log('Enhanced globe created successfully');
      return this.currentGlobe;
      
    } catch (error) {
      console.error(`Failed to create enhanced globe (attempt ${this.initAttempts}):`, error);
      this.lastError = error;
      
      // Try fallback or retry
      if (this.initAttempts < this.maxAttempts) {
        console.log('Will retry globe creation...');
        setTimeout(() => {
          this.isInitializing = false;
          this.createGlobe(container);
        }, 1000 * this.initAttempts); // Increasing delay
      } else {
        console.log('Max attempts reached, creating fallback...');
        this.createFallbackGlobe(container);
      }
      
      return null;
    } finally {
      if (this.initAttempts >= this.maxAttempts || this.currentGlobe) {
        this.isInitializing = false;
      }
    }
  }
  
  checkWebGLSupport() {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      return !!gl;
    } catch (e) {
      return false;
    }
  }
  
  createFallbackGlobe(container) {
    console.log('Creating fallback globe display...');
    
    const fallback = document.createElement('div');
    fallback.className = 'rym-globe-manager-fallback';
    fallback.style.cssText = `
      width: 100%; height: 100%;
      background: radial-gradient(ellipse at 50% 42%, rgb(${themeGlobeRgb(0.42).join(',')}) 0%, rgb(${themeGlobeRgb(0.26).join(',')}) 75%);
      border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      color: #ffffff; font-family: Arial, sans-serif; text-align: center;
      cursor: pointer;
      transition: all 0.3s ease;
      border: 2px solid rgba(255, 82, 82, 0.3);
    `;
    
    fallback.innerHTML = `
      <div>
        <div style="font-size: 18px; margin-bottom: 8px;">🌍 Music Globe</div>
        <div style="font-size: 14px; opacity: 0.7; margin-bottom: 8px;">Unable to initialize 3D view</div>
        <div style="font-size: 12px; opacity: 0.5;">Error: ${this.lastError?.message || 'Unknown error'}</div>
        <div style="font-size: 11px; opacity: 0.4; margin-top: 8px;">Click to navigate to musicmap</div>
      </div>
    `;
    
    // Add click handler
    fallback.addEventListener('click', () => {
      let username = this.getCurrentUsername();
      if (username) {
        window.location.href = `/musicmap/${username}`;
      } else {
        window.location.href = '/musicmap/';
      }
    });
    
    // Add hover effect
    fallback.addEventListener('mouseenter', () => {
      fallback.style.borderColor = 'rgba(255, 82, 82, 0.6)';
      fallback.style.transform = 'scale(1.02)';
    });
    
    fallback.addEventListener('mouseleave', () => {
      fallback.style.borderColor = 'rgba(255, 82, 82, 0.3)';
      fallback.style.transform = 'scale(1)';
    });
    
    container.appendChild(fallback);
  }
  
  destroyGlobe() {
    if (this.currentGlobe) {
      this.currentGlobe.destroy();
      this.currentGlobe = null;
    }
  }
  
  hasGlobe() {
    return this.currentGlobe !== null;
  }
  
  getStatus() {
    return {
      hasGlobe: this.hasGlobe(),
      isInitializing: this.isInitializing,
      attempts: this.initAttempts,
      lastError: this.lastError?.message
    };
  }
  
  forceReinitialize(container) {
    console.log('Forcing globe reinitialization...');
    this.initAttempts = 0;
    this.lastError = null;
    this.destroyGlobe();
    return this.createGlobe(container);
  }
}

// Initialize globe manager
window.enhancedGlobeManager = window.enhancedGlobeManager || new EnhancedGlobeManager();

// Initialization function with global guard
function initEnhancedRYMGlobe() {
  // Check if we're specifically on a musicmap URL - be more precise
  const url = window.location.href.toLowerCase();
  const pathname = window.location.pathname.toLowerCase();
  
  // Only skip if we're specifically on a musicmap page (not just any profile page)
  const isMusicmapURL = pathname.includes('/musicmap/') || 
                       pathname.endsWith('/musicmap') ||
                       (pathname.includes('/~') && pathname.includes('musicmap')) ||
                       url.includes('rateyourmusic.com/musicmap');
  
  if (isMusicmapURL) {
    console.log('🚫 Enhanced globe initialization skipped - musicmap URL detected:', window.location.href);
    console.log('💡 Musicmap pages should use their own usermap element with unique classes');
    return;
  }
  
  // Prevent multiple initializations
  if (window.RYM_ENHANCED_GLOBE_INITIALIZING) {
    console.log('Enhanced globe initialization already in progress, skipping...');
    return;
  }
  
  if (window.enhancedGlobeManager?.hasGlobe()) {
    console.log('Enhanced globe already exists, skipping initialization...');
    return;
  }
  
  window.RYM_ENHANCED_GLOBE_INITIALIZING = true;
  
  try {
    console.log('Initializing Circle-based RYM Globe...');
    const result = initStandardGlobe();
    
    // Reset the flag after a delay to allow for retries if needed
    setTimeout(() => {
      window.RYM_ENHANCED_GLOBE_INITIALIZING = false;
    }, 5000);
    
    return result;
  } catch (error) {
    console.error('Error during enhanced globe initialization:', error);
    window.RYM_ENHANCED_GLOBE_INITIALIZING = false;
    throw error;
  }
}



function initStandardGlobe() {
  console.log('Initializing globe for standard page...');
  
  // Find the best map container (STRICT allowlist).
  // Do NOT use generic "[id*='map']" or "svg with circles" fallbacks here:
  // rating distribution charts can match those and incorrectly trigger the globe.
  const mapSelectors = [
    '#usermap',           // Musicmap page container
    '#music_map',         // Profile map container
    '.leaflet-container', // Leaflet map root
    '.leaflet-map-pane'   // Leaflet inner pane (sometimes the only stable hook)
  ];
  
  let mapElement = null;
  for (const selector of mapSelectors) {
    const elements = document.querySelectorAll(selector);
    if (elements.length > 0) {
      mapElement = elements[0];
      console.log(`Found map element with selector: ${selector}`);
      break;
    }
  }
  
  if (!mapElement) {
    console.warn('No suitable map element found for enhanced globe replacement');
    return;
  }
  
  return createGlobeForElement(mapElement);
}

function createGlobeForElement(mapElement) {
  // HARD BLOCKLIST: never initialize globe for rating distributions / charts.
  // (RYM uses SVG circles in multiple places; these must not be treated as maps.)
  const blockedAncestor = mapElement.closest?.([
    // common naming patterns (best-effort; allowlist above should already prevent this)
    '[id*="rating"]',
    '[class*="rating"]',
    '[id*="distribution"]',
    '[class*="distribution"]',
    '[id*="histogram"]',
    '[class*="histogram"]',
    '[id*="chart"]',
    '[class*="chart"]'
  ].join(','));

  if (blockedAncestor && !mapElement.closest('#usermap, #music_map, .leaflet-container, .leaflet-map-pane')) {
    console.log('🚫 Skipping globe creation: blocked chart/distribution context detected');
    mapElement.dataset.enhancedGlobeProcessed = 'true';
    return;
  }

  // Check if this is a usermap element on a musicmap page - if so, skip globe creation
  const url = window.location.href.toLowerCase();
  const pathname = window.location.pathname.toLowerCase();
  const isMusicmapPage = pathname.includes('/musicmap/') || 
                        pathname.endsWith('/musicmap') ||
                        (pathname.includes('/~') && pathname.includes('musicmap')) ||
                        url.includes('rateyourmusic.com/musicmap');
  
  if (isMusicmapPage && (mapElement.id === 'usermap' || 
      mapElement.classList.contains('rym-ext-usermap-container') ||
      mapElement.getAttribute('data-rym-component') === 'usermap-threejs')) {
    console.log('🚫 Skipping globe creation for usermap element on musicmap page - reserved for separate Three.js component');
    mapElement.dataset.enhancedGlobeProcessed = 'true';
    return;
  }
  
  // Check if already processed
  if (mapElement.dataset.enhancedGlobeProcessed === 'true') {
    console.log('Map already processed with enhanced globe');
    return;
  }
  
  // Check if a globe container already exists on this page
  const existingGlobe = document.querySelector('.rym-music-globe-container');
  if (existingGlobe) {
    console.log('Globe container already exists on page, skipping duplicate creation');
    mapElement.dataset.enhancedGlobeProcessed = 'true';
    return;
  }
  
  // Check if globe manager already has an active globe
  if (window.enhancedGlobeManager?.hasGlobe()) {
    console.log('Globe manager already has active globe, skipping duplicate creation');
    mapElement.dataset.enhancedGlobeProcessed = 'true';
    return;
  }
  
  // Create globe container
  const rect = mapElement.getBoundingClientRect();
  const width = Math.max(rect.width || 800, 300);
  const height = Math.max(rect.height || 400, 200);
  
  const globeContainer = document.createElement('div');
  globeContainer.className = 'rym-music-globe-container enhanced';
  globeContainer.style.cssText = `
    width: ${width}px;
    height: ${height}px;
    position: relative;
    border-radius: 12px;
    overflow: hidden;
    background: radial-gradient(ellipse at 50% 42%, rgb(${themeGlobeRgb(0.42).join(',')}) 0%, rgb(${themeGlobeRgb(0.26).join(',')}) 75%);
    margin: 12px auto;
    box-shadow: 0 8px 32px rgba(0,0,0,0.3);
    cursor: pointer;
  `;
  
  // Replace the map
  console.log('Replacing map with globe');
  mapElement.parentNode.insertBefore(globeContainer, mapElement);
  mapElement.style.display = 'none';
  
  mapElement.dataset.enhancedGlobeProcessed = 'true';
  
  // Create enhanced globe with retry logic
  const globe = window.enhancedGlobeManager.createGlobe(globeContainer);
  
  if (!globe) {
    console.error('Failed to create globe, removing container');
    globeContainer.remove();
  } else {
    console.log('Enhanced globe initialization complete');
  }
  
  return globe;
}


