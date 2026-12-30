// ========================================
// Release palette theming
// Re-themes pages from an album cover palette: a live preview on release pages,
// or a saved album palette used as the site theme.
// Runs at document_start so the page never paints in the base theme first.
// ========================================

(() => {
  const STORAGE_KEY = 'releasePalette';
  const CACHE_KEY = 'rym_ext_release_palette';
  const ALBUM_KEY = 'rym_ext_album_theme';
  const ALBUM_STORE = 'albumTheme';
  const THEME_KEY = 'rym_extension_theme';
  const PREV_THEME_KEY = 'rym_ext_album_theme_prev';
  const BAR_TABLE = '.section_main_info table.color_bar:has(td)';
  const ALT_BARS = ':is(#column_container_left, .release_left_column, .film_left_column, #content_wrapper > div) > table.color_bar:has(td)';
  const CHROMATIC = 0.035;
  const GOLD = { L: 0.87, C: 0.11, h: 86 };

  let enabled = localStorage.getItem(CACHE_KEY) !== '0';
  let appliedVars = [];
  let appliedKey = '';
  let observer = null;
  let htmlBackground = '';

  // ---- OKLab / OKLCH ----

  const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const fromLinear = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

  function rgbToOklch([r, g, b]) {
    const [lr, lg, lb] = [r, g, b].map((v) => toLinear(v / 255));
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { L, C: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
  }

  function oklchToLinear({ L, C, h }) {
    const rad = (h * Math.PI) / 180;
    const a = C * Math.cos(rad);
    const b = C * Math.sin(rad);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  }

  const inGamut = (lin) => lin.every((v) => v >= -0.0001 && v <= 1.0001);

  // Reduce chroma (keeping lightness and hue) until the color fits sRGB
  function toRgb(color) {
    let lo = 0;
    let hi = color.C;
    let lin = oklchToLinear(color);
    if (!inGamut(lin)) {
      for (let i = 0; i < 20; i++) {
        const mid = (lo + hi) / 2;
        if (inGamut(oklchToLinear({ ...color, C: mid }))) lo = mid;
        else hi = mid;
      }
      lin = oklchToLinear({ ...color, C: lo });
    }
    return lin.map((v) => Math.round(Math.min(1, Math.max(0, fromLinear(v))) * 255));
  }

  const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
  const rgba = (rgb, a) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function parseColor(value) {
    if (!value) return null;
    const rgb = value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) return rgb.slice(1, 4).map(Number);
    const h = value.match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/i);
    if (!h) return null;
    const full = h[1].length === 3 ? h[1].replace(/./g, (c) => c + c) : h[1];
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function barRgb(table) {
    return [...table.querySelectorAll('td')]
      .map((td) => parseColor(td.style.backgroundColor || td.getAttribute('style') || td.getAttribute('bgcolor')))
      .filter(Boolean);
  }

  function peakChroma(colors) {
    return colors.reduce((peak, rgb) => Math.max(peak, rgbToOklch(rgb).C), 0);
  }

  // A one-swatch cover still needs a second tone for the page gradient and saved themes
  function withDepth(colors) {
    if (colors.length !== 1) return colors;
    const color = rgbToOklch(colors[0]);
    return [
      colors[0],
      toRgb({ ...color, L: clamp(color.L + 0.22, 0, 1) }),
      toRgb({ ...color, L: clamp(color.L - 0.12, 0, 1) }),
    ];
  }

  // RYM puts a grey placeholder under the title when a cover yields a single swatch,
  // while the bar below the cover keeps the real colour. Prefer whichever bar has colour.
  function liveRgb() {
    const table = document.querySelector(BAR_TABLE);
    if (!table) return [];
    // While parsing, a table without a following sibling may still be missing swatches
    if (document.readyState === 'loading' && !table.nextElementSibling) return [];
    const main = barRgb(table);
    if (peakChroma(main) >= CHROMATIC) return withDepth(main);

    let best = null;
    let bestChroma = CHROMATIC;
    let ready = false;
    document.querySelectorAll(ALT_BARS).forEach((alt) => {
      if (alt === table) return;
      if (document.readyState === 'loading' && !alt.nextElementSibling) return;
      ready = true;
      const colors = barRgb(alt);
      const chroma = peakChroma(colors);
      if (chroma >= bestChroma && (!best || chroma > bestChroma)) {
        best = colors;
        bestChroma = chroma;
      }
    });
    if (best) return withDepth(best);
    if (document.readyState === 'loading' && !ready) return [];
    return main;
  }

  function readPalette() {
    return liveRgb().map(rgbToOklch);
  }

  // ---- Palette → theme ----

  // Keep each color-bar hue, with chroma pulled back so the page wash stays
  // readable. Lightness follows the swatch inside a darker band.
  // A grey swatch would otherwise paint panels as leftover grey, so it borrows
  // the album's main hue and just enough chroma to sit with the rest of the theme.
  function pageTone(color, minL, maxL, anchor) {
    const L = clamp(minL + clamp(color.L, 0, 1) * (maxL - minL), minL, maxL);
    if (anchor && anchor.C >= 0.035 && color.C < 0.04) {
      return toRgb({ L, C: clamp(anchor.C * 0.42, 0.03, 0.065), h: anchor.h });
    }
    return toRgb({ L, C: color.C * 0.78, h: color.h });
  }

  function mixRgb(a, b, t) {
    const A = rgbToOklch(a);
    const B = rgbToOklch(b);
    let dh = B.h - A.h;
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
    return toRgb({
      L: A.L + (B.L - A.L) * t,
      C: A.C + (B.C - A.C) * t,
      h: (A.h + dh * t + 360) % 360,
    });
  }

  // Pull neighboring swatches into each tone so a stop is already a mix,
  // then sample eased blends between those mixes.
  function mixedStops(tones, alpha, shift = 0) {
    const soft = tones.map((tone, i) => {
      const prev = tones[Math.max(0, i - 1)];
      const next = tones[Math.min(tones.length - 1, i + 1)];
      return mixRgb(mixRgb(prev, tone, 0.58), next, 0.26);
    });
    const stops = [];
    soft.forEach((rgb, i) => {
      const start = soft.length === 1 ? 0 : (i / (soft.length - 1)) * 100;
      const end = soft.length === 1 ? 0 : ((i + 1) / (soft.length - 1)) * 100;
      const paint = (color, at) => {
        const placed = clamp(at + shift, 0, 100);
        stops.push(`${alpha == null ? hex(color) : rgba(color, alpha)} ${placed.toFixed(1)}%`);
      };
      paint(rgb, start);
      if (i < soft.length - 1) {
        [0.28, 0.5, 0.72].forEach((t) => {
          const eased = t * t * (3 - 2 * t);
          paint(mixRgb(rgb, soft[i + 1], eased), start + (end - start) * t);
        });
      }
    });
    return stops.join(', ');
  }

  function bloomTone(rgb) {
    const color = rgbToOklch(rgb);
    return toRgb({ L: clamp(color.L + 0.2, 0.4, 0.52), C: Math.min(color.C * 1.55, 0.16), h: color.h });
  }

  function meshGradient(tones) {
    const spots = [];
    tones.forEach((tone, i) => {
      const prev = tones[Math.max(0, i - 1)];
      const next = tones[Math.min(tones.length - 1, i + 1)];
      const rgb = bloomTone(mixRgb(mixRgb(prev, tone, 0.78), next, 0.12));
      const at = tones.length === 1 ? 220 : Math.round(90 + i * 640);
      const x = i % 2 === 0 ? 26 : 74;
      spots.push(`radial-gradient(ellipse ${640 + (i % 3) * 70}px ${460 + (i % 2) * 60}px at ${x}% ${at}px, ${rgba(rgb, 0.9)} 0%, ${rgba(rgb, 0.32)} 48%, ${rgba(rgb, 0)} 74%)`);
      const rgb2 = bloomTone(mixRgb(tone, next, 0.42));
      spots.push(`radial-gradient(ellipse 520px 360px at ${i % 2 === 0 ? 72 : 28}% ${at + 280}px, ${rgba(rgb2, 0.7)} 0%, ${rgba(rgb2, 0)} 72%)`);
    });
    const base = tones.map((rgb, i) => {
      const at = tones.length === 1 ? 0 : (i / (tones.length - 1)) * 100;
      return `${hex(rgb)} ${at.toFixed(1)}%`;
    }).join(', ');
    return [...spots, `linear-gradient(180deg, ${base})`].join(', ');
  }

  function buildTheme(colors) {
    const chromatic = colors.filter((c) => c.C >= 0.035);
    const base = chromatic[0] || colors[0] || { L: 0.5, C: 0, h: GOLD.h };

    // Accent: the most vivid swatch, favouring mid lightness over near-black/near-white
    const vivid = chromatic.length
      ? chromatic.reduce((best, c) => (c.C * (1 - Math.abs(c.L - 0.62)) > best.C * (1 - Math.abs(best.L - 0.62)) ? c : best))
      : null;

    const accentSource = vivid || GOLD;
    const accent = toRgb({ L: clamp(accentSource.L, 0.74, 0.84), C: Math.min(accentSource.C, 0.16), h: accentSource.h });
    const accentLight = toRgb({ L: 0.9, C: Math.min(accentSource.C, 0.1), h: accentSource.h });
    const accentDark = toRgb({ L: 0.64, C: Math.min(accentSource.C, 0.15), h: accentSource.h });

    const tones = colors.map((color) => pageTone(color, 0.17, 0.34, base));
    const bgPrimary = tones[0];
    const bgSecondary = tones[1] || tones[0];
    const bgTertiary = tones[2] || tones[0];
    const headerStart = pageTone(colors[0], 0.18, 0.32, base);
    const headerEnd = pageTone(colors[colors.length - 1], 0.22, 0.38, base);
    const text = toRgb({ L: 0.97, C: Math.min(base.C * 0.35, 0.03), h: base.h });

    return {
      '--rym-ext-accent-rgb': accent.join(' '),
      '--rym-primary': hex(accent),
      '--rym-primary-light': hex(accentLight),
      '--rym-primary-dark': hex(accentDark),
      '--rym-primary-alpha': rgba(accent, 0.16),

      '--rym-bg-primary': hex(bgPrimary),
      '--rym-bg-secondary': hex(bgSecondary),
      '--rym-bg-tertiary': hex(bgTertiary),
      '--rym-bg-modal': rgba(bgPrimary, 0.95),
      '--rym-bg-gradient': meshGradient(tones),
      '--rym-bg-gradient-subtle': `linear-gradient(in oklab 180deg, ${mixedStops(tones, 0.9)})`,
      '--rym-header-bg': `linear-gradient(90deg, ${hex(headerStart)} 0%, ${hex(headerEnd)} 100%)`,
      '--rym-header-text': rgba(text, 0.9),
      '--rym-profile-bg': `linear-gradient(145deg, ${hex(bgPrimary)} 0%, ${hex(bgSecondary)} 100%)`,
      '--rym-profile-bg-hover': `linear-gradient(145deg, ${hex(bgSecondary)} 0%, ${hex(bgTertiary)} 100%)`,
      '--rym-profile-border': rgba(accent, 0.28),
      '--rym-profile-accent': `linear-gradient(90deg, ${rgba(accent, 0.8)} 0%, ${rgba(accentLight, 0.8)} 50%, ${rgba(accentDark, 0.8)} 100%)`,
      '--rym-music-title-bg': `linear-gradient(135deg, ${hex(bgPrimary)} 0%, ${hex(bgSecondary)} 100%)`,
      '--rym-music-title-border': rgba(accent, 0.32),
      '--rym-music-title-text': hex(text),

      '--rym-text-primary': hex(text),
      '--rym-text-secondary': rgba(text, 0.85),
      '--rym-text-muted': rgba(text, 0.62),
      '--rym-text-inverse': hex(bgPrimary),

      '--rym-border': 'rgba(255, 255, 255, 0.12)',
      '--rym-border-light': 'rgba(255, 255, 255, 0.06)',
      '--rym-shadow': 'rgba(0, 0, 0, 0.3)',
      '--rym-shadow-strong': 'rgba(0, 0, 0, 0.5)',
      '--rym-hover-bg': rgba(accent, 0.16),
      '--rym-active-bg': rgba(accent, 0.26),

      '--rym-chart-accent': hex(accent),
      '--rym-chart-accent-soft': rgba(accent, 0.28),
      '--rym-chart-accent-highlight': hex(accentLight),
      '--rym-chart-text': hex(text),
      '--rym-chart-muted': rgba(text, 0.62),
      '--rym-chart-grid': 'rgba(255, 255, 255, 0.08)',
      '--rym-chart-card-bg': `linear-gradient(135deg, ${rgba(accent, 0.18)} 0%, ${rgba(bgPrimary, 0.88)} 100%)`,
      '--rym-chart-header-bg': `linear-gradient(135deg, ${rgba(accent, 0.24)} 0%, ${rgba(bgPrimary, 0.88)} 100%)`,
      '--rym-chart-card-border': 'rgba(255, 255, 255, 0.1)',
      '--rym-chart-header-border': 'rgba(255, 255, 255, 0.1)',
      '--rym-chart-tooltip-bg': rgba(bgPrimary, 0.94),
      '--rym-chart-tooltip-border': 'rgba(255, 255, 255, 0.12)',
    };
  }

  // ---- Saved album theme ----

  function readSaved() {
    try {
      const saved = JSON.parse(localStorage.getItem(ALBUM_KEY) || 'null');
      if (!saved || !Array.isArray(saved.colors) || saved.colors.length < 2) return null;
      const colors = saved.colors
        .map((rgb) => (Array.isArray(rgb) && rgb.length === 3 ? rgb.map(Number) : null))
        .filter((rgb) => rgb && rgb.every((v) => Number.isFinite(v)));
      if (colors.length < 2) return null;
      return {
        title: String(saved.title || 'Album').trim() || 'Album',
        path: String(saved.path || ''),
        colors,
      };
    } catch (error) {
      return null;
    }
  }

  function albumThemeActive() {
    return localStorage.getItem(THEME_KEY) === 'album' && !!readSaved();
  }

  function pageIdentity() {
    const titleNode = document.querySelector('.album_title');
    const title = titleNode
      ? titleNode.childNodes[0] && titleNode.childNodes[0].textContent.trim()
      : '';
    return {
      title: title || document.title.split(' by ')[0].trim() || 'Album',
      path: location.pathname,
    };
  }

  function sameAlbum(saved) {
    return !!(saved && saved.path && saved.path === location.pathname);
  }

  // ---- Apply / clear ----

  function clear() {
    const body = document.body;
    if (body) {
      appliedVars.forEach((name) => body.style.removeProperty(name));
      body.classList.remove('rym-ext-release-palette', 'rym-ext-album-theme');
    }
    appliedVars = [];
    appliedKey = '';
    if (htmlBackground) {
      document.documentElement.style.removeProperty('background-color');
      htmlBackground = '';
    }
  }

  function paintHtml(color) {
    document.documentElement.style.setProperty('background-color', color, 'important');
    htmlBackground = color;
  }

  // Inline !important is the only way past the theme classes' own !important vars
  function apply() {
    const body = document.body;
    if (!body) return false;

    const live = enabled ? readPalette() : [];
    const saved = readSaved();
    let colors = null;
    let source = '';
    if (live.length >= 2) {
      colors = live;
      source = 'preview';
    } else if (albumThemeActive() && saved) {
      colors = saved.colors.map(rgbToOklch);
      source = 'album';
    }

    if (!colors) {
      if (appliedVars.length) clear();
      syncUseButton();
      return false;
    }

    const key = source + ':' + colors.map((c) => `${c.L.toFixed(3)},${c.C.toFixed(3)},${c.h.toFixed(1)}`).join('|');
    if (appliedVars.length && key === appliedKey) {
      body.classList.toggle('rym-ext-album-theme', source === 'album' || (source === 'preview' && albumThemeActive() && sameAlbum(saved)));
      syncUseButton();
      return true;
    }
    if (appliedVars.length) clear();

    const vars = buildTheme(colors);
    Object.entries(vars).forEach(([name, value]) => body.style.setProperty(name, value, 'important'));
    appliedVars = Object.keys(vars);
    appliedKey = key;
    body.classList.add('rym-ext-release-palette');
    body.classList.toggle('rym-ext-album-theme', source === 'album' || (source === 'preview' && albumThemeActive() && sameAlbum(saved)));
    paintHtml(vars['--rym-bg-primary']);
    syncUseButton();
    return true;
  }

  function watchForPalette() {
    apply();
    ensureUseButton();
    if (observer) return;
    observer = new MutationObserver((mutations) => {
      const ours = mutations.every((mutation) => {
        const node = mutation.target;
        return node && node.classList && node.classList.contains('rym-ext-use-palette');
      });
      if (ours) return;
      apply();
      ensureUseButton();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => {
      apply();
      ensureUseButton();
      if (!document.querySelector(BAR_TABLE) || document.querySelector('.rym-ext-use-palette')) stopWatching();
    }, { once: true });
  }

  function stopWatching() {
    if (!observer) return;
    observer.disconnect();
    observer = null;
  }

  function setEnabled(next) {
    enabled = next;
    localStorage.setItem(CACHE_KEY, next ? '1' : '0');
    apply();
  }

  function syncUseButton() {
    const button = document.querySelector('.rym-ext-use-palette');
    if (!button) return;
    const on = albumThemeActive() && sameAlbum(readSaved());
    const label = on ? 'Theme in use' : 'Use as theme';
    button.classList.toggle('is-on', on);
    if (button.textContent !== label) button.textContent = label;
    if (button.getAttribute('aria-pressed') !== String(on)) button.setAttribute('aria-pressed', String(on));
  }

  function ensureUseButton() {
    const bar = document.querySelector(BAR_TABLE);
    if (!bar || liveRgb().length < 2) return;
    if (bar.parentElement.querySelector('.rym-ext-use-palette')) {
      syncUseButton();
      return;
    }
    const button = document.createElement('div');
    button.className = 'rym-ext-use-palette';
    button.setAttribute('role', 'button');
    button.tabIndex = 0;
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleAlbumTheme();
      }
    });
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleAlbumTheme();
    });
    bar.insertAdjacentElement('beforebegin', button);
    syncUseButton();
  }

  function writeSaved(saved) {
    if (saved) localStorage.setItem(ALBUM_KEY, JSON.stringify(saved));
    else localStorage.removeItem(ALBUM_KEY);
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.sync.set({ [ALBUM_STORE]: saved || null });
    }
  }

  function toggleAlbumTheme() {
    const saved = readSaved();
    if (albumThemeActive() && sameAlbum(saved)) {
      const previous = localStorage.getItem(PREV_THEME_KEY) || 'auto';
      localStorage.setItem(THEME_KEY, previous === 'album' ? 'auto' : previous);
      if (window.rymThemeController) window.rymThemeController.switchTheme(localStorage.getItem(THEME_KEY));
      else apply();
      window.dispatchEvent(new CustomEvent('rymAlbumThemeChanged'));
      return;
    }

    const colors = liveRgb();
    if (colors.length < 2) return;
    const identity = pageIdentity();
    const current = localStorage.getItem(THEME_KEY) || 'auto';
    if (current !== 'album') localStorage.setItem(PREV_THEME_KEY, current);
    writeSaved({ title: identity.title, path: identity.path, colors });
    localStorage.setItem(THEME_KEY, 'album');
    if (window.rymThemeController) window.rymThemeController.switchTheme('album');
    else apply();
    window.dispatchEvent(new CustomEvent('rymAlbumThemeChanged'));
  }

  window.addEventListener('rymThemeChanged', () => apply());
  window.addEventListener('storage', (event) => {
    if (event.key === ALBUM_KEY || event.key === THEME_KEY) apply();
  });

  watchForPalette();

  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.sync.get({ [STORAGE_KEY]: true, [ALBUM_STORE]: null }, (stored) => {
      if (stored[STORAGE_KEY] !== enabled) setEnabled(stored[STORAGE_KEY]);
      if (stored[ALBUM_STORE] && !readSaved()) {
        localStorage.setItem(ALBUM_KEY, JSON.stringify(stored[ALBUM_STORE]));
        apply();
      }
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      if (STORAGE_KEY in changes) setEnabled(changes[STORAGE_KEY].newValue !== false);
      if (ALBUM_STORE in changes) {
        const next = changes[ALBUM_STORE].newValue;
        if (next) localStorage.setItem(ALBUM_KEY, JSON.stringify(next));
        else localStorage.removeItem(ALBUM_KEY);
        apply();
        ensureUseButton();
      }
    });
  }

  window.rymAlbumTheme = {
    read: readSaved,
    clear() {
      writeSaved(null);
      if (localStorage.getItem(THEME_KEY) === 'album') localStorage.setItem(THEME_KEY, 'auto');
      apply();
    },
  };
})();
