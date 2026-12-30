/** Full music map page (rateyourmusic.com/musicmap/<user>) drawn with the profile globe. */

function readMusicmapScriptObject(name) {
  const pattern = new RegExp(`(?:^|[\\s;])${name}\\s*=\\s*\\{`);
  for (const script of document.querySelectorAll('script:not([src])')) {
    const text = script.textContent || '';
    const match = pattern.exec(text);
    if (!match) continue;
    const start = match.index + match[0].length - 1;
    let depth = 0;
    let inString = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (ch === '\\') i++;
        else if (ch === '"') inString = false;
      } else if (ch === '"') inString = true;
      else if (ch === '{') depth++;
      else if (ch === '}' && --depth === 0) {
        try { return JSON.parse(text.slice(start, i + 1)); } catch (_) { return {}; }
      }
    }
  }
  return {};
}

class MusicmapPageGlobe extends EnhancedRYMGlobe {
  init() {
    this.points = [];
    this.layers = {};
    this.view = { x: 0.35, y: 0, z: 3 };
    this.goal = { ...this.view };
    this.velocity = { x: 0, y: 0 };
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    super.init();
    this.resize();
  }

  createFallback() {
    this.failed = true;
  }

  addLocationMarkers() {
    const names = readMusicmapScriptObject('locations');
    const locations = this.extractMapLocationsData();
    const geometry = new THREE.SphereGeometry(1, 10, 8);
    const matrix = new THREE.Matrix4();
    const maxCount = Math.max(1, ...locations.filter((l) => l.bucket === 'artists').map((l) => l.artists));

    ['following', 'artists', 'me'].forEach((bucket) => {
      const group = locations.filter((l) => l.bucket === bucket);
      if (!group.length) return;
      const material = new THREE.MeshBasicMaterial({ color: this.getMarkerColor(`map-${bucket}`), transparent: true, opacity: 0.9 });
      const mesh = new THREE.InstancedMesh(geometry, material, group.length);
      group.forEach((loc, i) => {
        const weight = Math.sqrt(loc.artists / maxCount);
        const size = bucket === 'me' ? 0.009 : bucket === 'following' ? 0.004 : 0.0028 + weight * 0.006;
        const pos = this.latLngToVector3(loc.lat, loc.lng, bucket === 'me' ? 1.012 : 1.004);
        matrix.makeScale(size, size, size).setPosition(pos);
        mesh.setMatrixAt(i, matrix);
        this.points.push({ ...loc, label: names[loc.id] || '', pos, size, bucket });
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      this.globe.add(mesh);
      this.layers[bucket] = mesh;
    });

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.022, 0.028, 40),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.visible = false;
    this.globe.add(ring);
    this.selection = ring;

    const home = this.points.find((p) => p.bucket === 'me') || this.points.slice().sort((a, b) => b.artists - a.artists)[0];
    if (home) {
      const target = this.anglesFor(home.lat, home.lng);
      this.view.x = this.goal.x = target.x;
      this.view.y = this.goal.y = target.y;
    }
  }

  anglesFor(lat, lng) {
    const v = this.latLngToVector3(lat, lng, 1);
    return {
      x: Math.max(-1.2, Math.min(1.2, (lat * Math.PI) / 180)),
      y: -Math.atan2(v.x, v.z),
    };
  }

  flyTo(lat, lng, z) {
    const target = this.anglesFor(lat, lng);
    const turn = Math.PI * 2;
    const delta = ((((target.y - this.view.y) % turn) + turn * 1.5) % turn) - Math.PI;
    this.goal.x = target.x;
    this.goal.y = this.view.y + delta;
    if (z) this.goal.z = z;
    this.velocity.x = this.velocity.y = 0;
  }

  select(point) {
    if (!point) {
      this.selection.visible = false;
      return;
    }
    const normal = point.pos.clone().normalize();
    this.selection.position.copy(normal).multiplyScalar(1.02);
    this.selection.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    this.selection.scale.setScalar(0.4 + point.size * 30);
    this.selection.visible = true;
  }

  setLayer(bucket, on) {
    if (this.layers[bucket]) this.layers[bucket].visible = on;
  }

  pick(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const cam = this.camera.position;
    const world = new THREE.Vector3();
    const toCam = new THREE.Vector3();
    let best = null;
    let bestScore = Infinity;
    for (const p of this.points) {
      if (!this.layers[p.bucket]?.visible) continue;
      world.copy(p.pos).applyMatrix4(this.globe.matrixWorld);
      toCam.subVectors(cam, world).normalize();
      if (world.clone().normalize().dot(toCam) < 0.15) continue;
      world.project(this.camera);
      const sx = (world.x * 0.5 + 0.5) * rect.width;
      const sy = (-world.y * 0.5 + 0.5) * rect.height;
      const dist = Math.hypot(sx - px, sy - py);
      const reach = 8 + p.size * 600;
      if (dist > reach) continue;
      const score = dist - p.size * 300 + (p.bucket === 'artists' ? 0 : 4);
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  setupControls() {
    const el = this.container;
    let drag = null;
    const touches = new Map();
    let pinch = 0;

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button, a')) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
        drag = null;
        return;
      }
      drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
      this.velocity.x = this.velocity.y = 0;
      this.goal.x = this.view.x;
      this.goal.y = this.view.y;
    });

    el.addEventListener('pointermove', (e) => {
      if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoomBy((pinch - d) * 0.006);
        pinch = d;
        return;
      }
      if (!drag) {
        this.onHover?.(e.target.closest('button, a') ? null : this.pick(e.clientX, e.clientY), e);
        return;
      }
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 4) drag.moved = true;
      if (!drag.moved) return;
      this.onHover?.(null, e);
      const k = (0.0042 * (this.view.z - 0.8)) / 1.8;
      this.view.y += dx * k;
      this.view.x = Math.max(-1.35, Math.min(1.35, this.view.x + dy * k));
      this.goal.x = this.view.x;
      this.goal.y = this.view.y;
      const cap = (v) => Math.max(-0.02, Math.min(0.02, v));
      this.velocity.y = cap(dx * k);
      this.velocity.x = cap(dy * k);
      this.movedAt = performance.now();
    });

    const end = (e) => {
      touches.delete(e.pointerId);
      if (touches.size < 2) pinch = 0;
      if (!drag) return;
      if (!drag.moved && e.type === 'pointerup') this.onPick?.(this.pick(e.clientX, e.clientY));
      if (this.reducedMotion || performance.now() - (this.movedAt || 0) > 80) this.velocity.x = this.velocity.y = 0;
      drag = null;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', (e) => this.onHover?.(null, e));
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(Math.sign(e.deltaY) * Math.min(0.25, Math.abs(e.deltaY) * 0.002));
    }, { passive: false });
    this.isHeld = () => Boolean(drag);
  }

  zoomBy(amount) {
    this.goal.z = Math.max(1.35, Math.min(4.2, this.goal.z + amount));
  }

  animate() {
    if (this.isDestroyed) return;
    this.animationId = requestAnimationFrame(() => this.animate());
    const now = new Date();
    if (this._lastThemeHour !== now.getHours()) this.applyTimeOfDayTheme(now);
    else if (this._lastCelestialMinute !== now.getMinutes()) {
      this._lastCelestialMinute = now.getMinutes();
      this.updateCelestialBodies(now);
    }

    const t = performance.now();
    const dt = Math.min(0.05, ((t - (this._t || t)) / 1000) || 0.016);
    this._t = t;
    const ease = this.reducedMotion ? 1 : 1 - Math.exp(-dt * 7);

    if (!this.isHeld?.() && (Math.abs(this.velocity.x) > 1e-5 || Math.abs(this.velocity.y) > 1e-5)) {
      const step = dt * 60;
      this.view.y += this.velocity.y * step;
      this.view.x = Math.max(-1.35, Math.min(1.35, this.view.x + this.velocity.x * step));
      this.goal.x = this.view.x;
      this.goal.y = this.view.y;
      const decay = Math.exp(-dt * 5);
      this.velocity.x *= decay;
      this.velocity.y *= decay;
    } else {
      this.view.x += (this.goal.x - this.view.x) * ease;
      this.view.y += (this.goal.y - this.view.y) * ease;
    }
    this.view.z += (this.goal.z - this.view.z) * ease;

    this.globe.rotation.set(this.view.x, this.view.y, 0);
    this.camera.position.z = this.view.z * (this.fit || 1);
    const sky = Math.max(0, Math.min(1, (this.view.z - 1.9) / 0.5));
    if (this.sunMaterial && this.sunSprite.visible) this.sunMaterial.opacity = sky;
    if (this.moonMaterial && this.moonSprite.visible) this.moonMaterial.opacity = sky;
    this.renderer.render(this.scene, this.camera);
  }

  updateCelestialBodies(date) {
    super.updateCelestialBodies(date);
    if (!this.sunSprite || !this.moonSprite) return;
    const aspect = this.camera?.aspect || 1;
    const spread = Math.max(1.3, Math.min(2.2, aspect * 1.25));
    const side = this.sunSprite.position.x < 0 ? -1 : 1;
    this.sunSprite.position.set(side * spread, 1.05, -0.6);
    this.moonSprite.position.set(-side * spread, 1.0, -0.6);
    this.sunMaterial.depthTest = true;
    this.moonMaterial.depthTest = true;
  }

  resize() {
    if (this.isDestroyed || !this.renderer) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.fov = 50;
    this.fit = width < height ? Math.min(1.8, height / width) : 1;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.updateCelestialBodies();
  }

  destroy() {
    this.isDestroyed = true;
    cancelAnimationFrame(this.animationId);
    this.renderer?.dispose();
  }
}

function polishMusicmapPage() {
  const match = location.pathname.match(/^\/musicmap\/([^/]+)/);
  const root = document.getElementById('page_musicmap_container');
  const leaflet = document.getElementById('usermap');
  const frame = document.getElementById('usermap_info_frame');
  if (!match || !root || !leaflet || !frame || root.dataset.rymMusicmap === '1') return;
  if (typeof THREE === 'undefined' || typeof EnhancedRYMGlobe === 'undefined') return;
  if (!window.enhancedGlobeManager?.checkWebGLSupport()) return;
  root.dataset.rymMusicmap = '1';

  const user = decodeURIComponent(match[1]);
  document.documentElement.classList.add('rym-ext-musicmap-page');

  const stage = document.createElement('div');
  stage.className = 'rym-ext-mm-stage';
  root.prepend(stage);
  const globe = new MusicmapPageGlobe(stage);
  if (globe.failed || !globe.renderer) {
    stage.remove();
    document.documentElement.classList.remove('rym-ext-musicmap-page');
    return;
  }
  window.enhancedGlobeManager.currentGlobe = globe;
  new ResizeObserver(() => globe.resize()).observe(stage);
  const header = document.getElementById('page_header');
  const fitTop = () => {
    const bottom = header ? Math.max(0, Math.round(header.getBoundingClientRect().bottom)) : 0;
    root.style.setProperty('--mm-top', `${bottom}px`);
  };
  fitTop();
  if (header) new ResizeObserver(fitTop).observe(header);

  const artists = globe.points.filter((p) => p.bucket === 'artists');
  const byId = new Map(artists.map((p) => [p.id, p]));
  const groups = readMusicmapScriptObject('loc_ids');

  const head = document.createElement('div');
  head.className = 'rym-ext-mm-head';
  const title = document.createElement('h1');
  title.textContent = 'Music map';
  const meta = document.createElement('p');
  const link = document.createElement('a');
  link.href = `/~${encodeURIComponent(user)}`;
  link.textContent = user;
  const total = artists.reduce((sum, p) => sum + p.artists, 0);
  meta.append(link, ` · ${total.toLocaleString()} artists in ${artists.length.toLocaleString()} places`);
  head.append(title, meta);
  stage.append(head);

  const legend = document.createElement('div');
  legend.className = 'rym-ext-mm-legend';
  [['artists', 'Artists'], ['following', 'Following'], ['me', user]].forEach(([bucket, label]) => {
    if (!globe.layers[bucket]) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `rym-ext-mm-layer rym-ext-mm-layer-${bucket}`;
    btn.textContent = label;
    btn.setAttribute('aria-pressed', 'true');
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      globe.setLayer(bucket, on);
    });
    legend.append(btn);
  });
  stage.append(legend);

  const zoom = document.createElement('div');
  zoom.className = 'rym-ext-mm-zoom';
  [['+', 'Zoom in', () => globe.zoomBy(-0.3)], ['−', 'Zoom out', () => globe.zoomBy(0.3)]].forEach(([text, label, run]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    btn.setAttribute('aria-label', label);
    btn.addEventListener('click', run);
    zoom.append(btn);
  });
  stage.append(zoom);

  const tip = document.createElement('div');
  tip.className = 'rym-ext-mm-tip';
  tip.hidden = true;
  stage.append(tip);

  globe.onHover = (p, e) => {
    stage.classList.toggle('rym-ext-mm-over', Boolean(p));
    if (!p) {
      tip.hidden = true;
      return;
    }
    const place = p.label || byId.get(p.id)?.label || '';
    const name = document.createElement('b');
    const detail = document.createElement('span');
    if (p.bucket === 'me') {
      name.textContent = place || user;
      detail.textContent = `${user}'s location`;
    } else if (p.bucket === 'following') {
      name.textContent = place || 'Following';
      detail.textContent = `${p.artists} following`;
    } else {
      name.textContent = place || 'Unknown place';
      detail.textContent = `${p.artists} artist${p.artists === 1 ? '' : 's'}`;
    }
    tip.replaceChildren(name, detail);
    const rect = stage.getBoundingClientRect();
    tip.style.left = `${Math.min(rect.width - 180, e.clientX - rect.left + 14)}px`;
    tip.style.top = `${e.clientY - rect.top + 14}px`;
    tip.hidden = false;
  };

  const list = document.getElementById('usermap_info');
  const markActive = (li) => {
    list.querySelectorAll('.rym-ext-mm-active').forEach((el) => el.classList.remove('rym-ext-mm-active'));
    li?.classList.add('rym-ext-mm-active');
  };

  globe.onPick = (p) => {
    if (!p) return;
    const target = p.bucket === 'artists' ? p : byId.get(p.id);
    globe.select(p);
    globe.flyTo(p.lat, p.lng, Math.min(globe.goal.z, 2.3));
    const city = target && document.getElementById(`city_${target.id}`);
    const anchor = city?.querySelector(':scope > a');
    if (!anchor) return;
    list.querySelectorAll('.expanded').forEach((el) => el.classList.remove('expanded'));
    for (let li = city.parentElement.closest('li'); li; li = li.parentElement.closest('li')) {
      li.classList.add('expanded');
      li.querySelector(':scope > .expandable_list_btn')?.classList.add('expanded');
    }
    anchor.click();
    markActive(city);
    const offset = city.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    list.scrollTo({ top: offset - list.clientHeight / 3, behavior: globe.reducedMotion ? 'auto' : 'smooth' });
  };

  list.addEventListener('click', (e) => {
    const anchor = e.target.closest('li > a');
    if (!anchor) return;
    const li = anchor.parentElement;
    markActive(li);
    const key = (anchor.getAttribute('onclick') || '').match(/'([0-9a-f]+)'/)?.[1];
    const ids = groups[key] || (li.id.startsWith('city_') ? [li.id.slice(9)] : []);
    const pts = ids.map((id) => byId.get(`loc_${id}`)).filter(Boolean);
    if (!pts.length) return;
    if (pts.length === 1) {
      globe.select(pts[0]);
      globe.flyTo(pts[0].lat, pts[0].lng, Math.min(globe.goal.z, 2.2));
      return;
    }
    globe.select(null);
    const sum = new THREE.Vector3();
    pts.forEach((p) => sum.add(p.pos.clone().normalize().multiplyScalar(p.artists)));
    sum.normalize();
    const lat = (Math.asin(sum.y) * 180) / Math.PI;
    const lng = (Math.atan2(sum.z, -sum.x) * 180) / Math.PI - 180;
    const spread = Math.max(...pts.map((p) => p.pos.clone().normalize().angleTo(sum)));
    globe.flyTo(lat, lng < -180 ? lng + 360 : lng, Math.max(1.8, Math.min(3, 1.6 + spread * 1.8)));
    if (!li.classList.contains('expanded')) li.querySelector(':scope > .expandable_list_btn')?.click();
  });

  const details = document.getElementById('usermap_details');
  if (details) {
    const empty = document.createElement('p');
    empty.className = 'rym-ext-mm-empty';
    empty.textContent = 'Pick a place on the globe or in the list to see its artists.';
    details.prepend(empty);
    const inner = document.getElementById('usermap_details_inner');
    const sync = () => {
      const count = inner?.querySelectorAll('a').length || 0;
      frame.classList.toggle('rym-ext-mm-has-details', count > 0);
      const header = details.querySelector('.usermap_details_header');
      if (header) header.dataset.count = count ? `${count.toLocaleString()} artist${count === 1 ? '' : 's'}` : '';
    };
    if (inner) new MutationObserver(sync).observe(inner, { childList: true });
    sync();
  }
}
