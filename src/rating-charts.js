// ========================================
// Rating Charts Enhancement (Google Charts -> ECharts)
// ========================================
//
// RYM uses inline Google Charts on some pages (e.g. release catalog stats).
// These look dated and are minimally interactive.
//
// This module:
// - Finds Google Charts blocks (script tags referencing google.visualization)
// - Parses inline data.addRows([...]) (for numeric + date/time series)
// - Hides the original Google chart container
// - Renders a modern ECharts replacement with tooltip/crosshair/zoom
//
// Runs as a content script (isolated world) with `vendor/echarts.min.js` loaded first.

(function () {
  const INSTANCE_MAP = new WeakMap();
  let MODAL_ID_SEQ = 0;
  let DIST_SEQ = 0;

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  // Themes and the cover palette set their variables on <body>; <html> only has the light theme
  function getCssVar(name, fallback) {
    const v = getComputedStyle(document.body || document.documentElement).getPropertyValue(name)?.trim();
    return v || fallback;
  }

  // ECharts paints to canvas, so colors need real alpha values rather than color-mix()
  function withAlpha(color, alpha) {
    const rgb = String(color).match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
    if (rgb) return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${alpha})`;
    const hex = String(color).match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/i);
    if (!hex) return color;
    const full = hex[1].length === 3 ? hex[1].replace(/./g, (c) => c + c) : hex[1];
    const n = parseInt(full, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  function formatCompact(n) {
    if (Math.abs(n) >= 1000) return `${Number((n / 1000).toFixed(1))}k`;
    return String(n);
  }

  const QUIET_TOOLTIP_CSS = 'border-radius:6px;box-shadow:0 8px 24px rgba(0,0,0,0.35);padding:6px 9px;';

  function formatInt(n) {
    try {
      return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(n);
    } catch {
      return String(n);
    }
  }

  function formatPct(p) {
    const v = Math.round(p * 10) / 10;
    return `${v}%`;
  }

  function parseNumericPairsFromGoogleScript(scriptText) {
    // Matches: [0.5, 42]
    const pairs = [];
    const re = /\[\s*([0-9]+(?:\.[0-9]+)?)\s*,\s*([0-9]+)\s*\]/g;
    let m;
    while ((m = re.exec(scriptText))) {
      pairs.push([parseFloat(m[1]), parseInt(m[2], 10)]);
    }
    return pairs;
  }

  function parseDateNumberPairsFromGoogleScript(scriptText) {
    // Common Google Charts pattern: [new Date(2023, 0, 1), 3.45]
    // Note: month is 0-based in JS Date().
    const pts = [];
    const reDateCtor = /\[\s*new Date\(\s*(\d{4})\s*,\s*(\d{1,2})\s*,\s*(\d{1,2})\s*\)\s*,\s*([0-9]+(?:\.[0-9]+)?)\s*\]/g;
    let m;
    while ((m = reDateCtor.exec(scriptText))) {
      const y = parseInt(m[1], 10);
      const mo0 = parseInt(m[2], 10);
      const d = parseInt(m[3], 10);
      const v = parseFloat(m[4]);
      const ts = new Date(y, mo0, d).getTime();
      if (!Number.isNaN(ts) && Number.isFinite(v)) pts.push([ts, v]);
    }

    // Fallback: ["2023-01-01", 3.45] or ['2023-01-01', 3.45]
    if (pts.length === 0) {
      const reIso = /\[\s*["'](\d{4}-\d{2}-\d{2})["']\s*,\s*([0-9]+(?:\.[0-9]+)?)\s*\]/g;
      while ((m = reIso.exec(scriptText))) {
        const ts = new Date(m[1]).getTime();
        const v = parseFloat(m[2]);
        if (!Number.isNaN(ts) && Number.isFinite(v)) pts.push([ts, v]);
      }
    }

    return pts;
  }

  function extractGoogleColumnTypes(scriptText) {
    // Matches: data.addColumn('number', 'Rating');
    const types = [];
    const re = /addColumn\(\s*['"]([^'"]+)['"]\s*,/gi;
    let m;
    while ((m = re.exec(scriptText))) {
      types.push(String(m[1]).toLowerCase());
    }
    return types;
  }

  function parseCategoryNumberPairsFromGoogleScript(scriptText) {
    // Matches:
    // - ['2024', 0.63]
    // - ["Year 2024", -0.12]
    // - [2024, 0.63]
    // Keeps only first two columns.
    const pts = [];
    const re = /\[\s*(?:(["'])([^"']+)\1|([-+]?\d+(?:\.\d+)?))\s*,\s*([-+]?\d+(?:\.\d+)?)\s*\]/g;
    let m;
    while ((m = re.exec(scriptText))) {
      const label = (m[2] ?? m[3] ?? '').trim();
      const v = parseFloat(m[4]);
      if (!label) continue;
      if (!Number.isFinite(v)) continue;
      pts.push([label, v]);
    }
    return pts;
  }

  function extractGoogleChartTargetId(scriptText) {
    // Common Google Charts patterns:
    // - document.getElementById('chart_div2')
    // - document.getElementById("chart_div")
    // - getElementById('chart_div')
    const m = scriptText.match(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/i);
    return m ? m[1] : null;
  }

  function getGoogleTargetDiv(container, scriptText) {
    const id = extractGoogleChartTargetId(scriptText);
    if (id) {
      const el = document.getElementById(id);
      if (el) return el;
    }
    // Fallback: pick common ids within the container.
    return (
      container.querySelector('#chart_div') ||
      container.querySelector('div[id^="chart_div"]') ||
      container.querySelector('div[style*="height"]')
    );
  }

  function findGoogleChartsBlocks() {
    // We’re intentionally conservative: only touch scripts that clearly build Google visualization DataTables.
    const scripts = Array.from(document.querySelectorAll('script')).filter(s =>
      /google\.visualization/i.test(s.textContent || '') && /DataTable\s*\(/i.test(s.textContent || '')
    );

    // Map them to likely “cards” (container blocks).
    // Example (from your selected element): .catalog_stats contains #chart_div and the script.
    return scripts
      .map(script => {
        const container =
          script.closest('.catalog_stats') ||
          script.closest('.catalog_stats_block') ||
          script.parentElement;

        return { script, container };
      })
      .filter(x => x.container);
  }

  // Header reads like Track listing: title · quiet stats · expand
  function decorateChartHeader(headerEl, { stats, onExpand } = {}) {
    if (!headerEl) return;

    let meta = headerEl.querySelector('.rym-ext-chart-head-meta');
    if (!meta) {
      meta = document.createElement('span');
      meta.className = 'rym-ext-chart-head-meta';
      headerEl.appendChild(meta);
    }
    if (stats != null) meta.textContent = stats;

    let btn = headerEl.querySelector('.rym-ext-chart-expand');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rym-ext-chart-expand';
      btn.textContent = 'Expand';
      headerEl.appendChild(btn);
    }
    if (onExpand) {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        onExpand();
      };
    }
  }

  function ensureExpandButton(headerEl, onClick) {
    decorateChartHeader(headerEl, { onExpand: onClick });
  }

  function findHeaderForChart(container, chartDiv) {
    // Most common layout:
    //   <div class="header">...</div>
    //   <div id="chart_div2">...</div>
    if (chartDiv) {
      const prev = chartDiv.previousElementSibling;
      if (prev && prev.classList?.contains('header')) return prev;

      const card =
        chartDiv.closest('.catalog_stats') ||
        chartDiv.closest('.catalog_stats_block') ||
        chartDiv.parentElement;
      const inCard = card?.querySelector?.('.header');
      if (inCard) return inCard;
    }

    return container?.querySelector?.('.header') || null;
  }

  function ensureChartOverlay() {
    let overlay = document.querySelector('.rym-ext-chart-overlay');
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'rym-ext-chart-overlay';
    overlay.innerHTML = `
      <div class="rym-ext-chart-modal" role="dialog" aria-modal="true">
        <div class="rym-ext-chart-modal-header">
          <div class="rym-ext-chart-modal-titles">
            <div class="rym-ext-chart-modal-title"></div>
            <div class="rym-ext-chart-modal-meta" hidden></div>
            <div class="rym-ext-chart-modal-note" hidden></div>
          </div>
          <button type="button" class="rym-ext-chart-modal-close">Close</button>
        </div>
        <div class="rym-ext-chart-modal-body">
          <div class="rym-ext-chart-modal-host"></div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.remove('is-open');
    });
    overlay.querySelector('.rym-ext-chart-modal-close')?.addEventListener('click', () => {
      overlay.classList.remove('is-open');
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') overlay.classList.remove('is-open');
    });
    return overlay;
  }

  function openChartModal(title, { stats, note, chart, render } = {}) {
    const overlay = ensureChartOverlay();
    const modal = overlay.querySelector('.rym-ext-chart-modal');
    if (chart) modal.dataset.chart = chart;
    else delete modal.dataset.chart;
    overlay.querySelector('.rym-ext-chart-modal-title').textContent = title || 'Chart';
    const metaEl = overlay.querySelector('.rym-ext-chart-modal-meta');
    const noteEl = overlay.querySelector('.rym-ext-chart-modal-note');
    if (metaEl) {
      metaEl.textContent = stats || '';
      metaEl.hidden = !stats;
    }
    if (noteEl) {
      noteEl.textContent = note || '';
      noteEl.hidden = !note;
    }
    overlay.classList.add('is-open');

    const host = overlay.querySelector('.rym-ext-chart-modal-host');
    const prev = INSTANCE_MAP.get(host);
    if (prev && !prev.isDisposed?.()) {
      try { prev.dispose(); } catch { /* ignore */ }
    }
    INSTANCE_MAP.delete(host);
    host.innerHTML = '';
    const paint = (tries) => {
      if ((host.clientWidth < 40 || host.clientHeight < 40) && tries < 4) {
        requestAnimationFrame(() => paint(tries + 1));
        return;
      }
      render(host, noteEl);
    };
    requestAnimationFrame(() => paint(0));
  }

  function openModalWithChart(title, buildOption, dataHashKey) {
    openChartModal(title, {
      render(host) {
        host.setAttribute('data-rym-chart', dataHashKey || '');
        const chart = echarts.init(host, null, { renderer: 'canvas' });
        INSTANCE_MAP.set(host, chart);
        chart.setOption(buildOption(), { notMerge: true, lazyUpdate: false });
        new ResizeObserver(() => chart.resize()).observe(host);
      }
    });
  }

  function normalizeSvgForScaling(svg) {
    try {
      const w = parseFloat(svg.getAttribute('width') || '');
      const h = parseFloat(svg.getAttribute('height') || '');
      if (!svg.getAttribute('viewBox') && Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      }
      svg.setAttribute('preserveAspectRatio', svg.getAttribute('preserveAspectRatio') || 'xMidYMid meet');
      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
    } catch {
      // ignore
    }
  }

  function namespaceSvgIds(svg, ns) {
    // Prevent ID collisions (Google Charts uses generic ids like _ABSTRACT_RENDERER_ID_1).
    const idMap = new Map();
    const withId = svg.querySelectorAll('[id]');
    withId.forEach(el => {
      const oldId = el.getAttribute('id');
      if (!oldId) return;
      const newId = `${ns}${oldId}`;
      idMap.set(oldId, newId);
      el.setAttribute('id', newId);
    });

    if (idMap.size === 0) return;

    const all = svg.querySelectorAll('*');
    all.forEach(el => {
      for (const attr of Array.from(el.attributes || [])) {
        const v = attr.value;
        if (!v || v.indexOf('url(#') === -1) continue;
        let next = v;
        idMap.forEach((newId, oldId) => {
          next = next.replaceAll(`url(#${oldId})`, `url(#${newId})`);
        });
        if (next !== v) el.setAttribute(attr.name, next);
      }
    });
  }

  function openModalWithSvg(title, svgEl) {
    let overlay = document.querySelector('.rym-ext-chart-overlay');
    if (!overlay) {
      // If chart modal hasn't been created yet, create it via openModalWithChart's path.
      openModalWithChart(title, () => ({ series: [] }), 'noop');
      overlay = document.querySelector('.rym-ext-chart-overlay');
    }

    overlay.querySelector('.rym-ext-chart-modal-title').textContent = title || 'Chart';
    const metaEl = overlay.querySelector('.rym-ext-chart-modal-meta');
    const noteEl = overlay.querySelector('.rym-ext-chart-modal-note');
    if (metaEl) { metaEl.textContent = ''; metaEl.hidden = true; }
    if (noteEl) { noteEl.textContent = ''; noteEl.hidden = true; }
    delete overlay.querySelector('.rym-ext-chart-modal')?.dataset?.chart;
    overlay.classList.add('is-open');

    const host = overlay.querySelector('.rym-ext-chart-modal-host');
    host.innerHTML = '';

    // Dispose any ECharts instance bound to this host.
    const prev = INSTANCE_MAP.get(host);
    if (prev && !prev.isDisposed?.()) {
      try { prev.dispose(); } catch { /* ignore */ }
    }

    const clone = svgEl.cloneNode(true);
    const ns = `rymext_${Date.now()}_${++MODAL_ID_SEQ}_`;
    namespaceSvgIds(clone, ns);
    normalizeSvgForScaling(clone);
    host.appendChild(clone);
  }

  function wrapRenderedGoogleSvg(container, titleFallback, explicitChartDiv) {
    // If parsing fails, still apply the "modern card + expand" treatment to the rendered SVG.
    const searchRoot = explicitChartDiv || container;
    const svg =
      searchRoot.querySelector?.('svg[aria-label="A chart."]') ||
      searchRoot.querySelector?.('svg[aria-label*="chart"]') ||
      searchRoot.querySelector?.('svg');
    if (!svg) return false;

    const wrapper =
      svg.closest('.rym-ext-rating-chart') ||
      svg.closest('#chart_div') ||
      svg.closest('div[id^="chart_div"]') ||
      svg.parentElement;

    if (!wrapper) return false;
    if (wrapper.getAttribute('data-rym-svg-enhanced') === '1') return true;

    // Apply the same styling hooks we use for ECharts containers.
    wrapper.classList.add('rym-ext-rating-chart', 'rym-ext-rating-chart--google-svg');
    wrapper.setAttribute('data-rym-svg-enhanced', '1');

    // Ensure it fills the wrapper cleanly.
    normalizeSvgForScaling(svg);

    const headerEl = findHeaderForChart(container, explicitChartDiv || wrapper);
    const title = headerEl?.textContent?.trim() || titleFallback || 'Chart';

    ensureExpandButton(headerEl, () => openModalWithSvg(title, svg));
    return true;
  }

  function readUserRating() {
    const el = document.querySelector('.release_my_catalog .rating_num, .my_catalog_rating .rating_num');
    const v = parseFloat(el?.textContent || '');
    return v >= 0.5 && v <= 5 ? v : null;
  }

  // Monotone cubic (the same tangent rule as D3's curveMonotoneX). A plain
  // smooth curve can rise above the peak bin; this one never does.
  function monotonePath(pts) {
    const n = pts.length;
    if (n === 0) return '';
    const f = (v) => Math.round(v * 100) / 100;
    if (n === 1) return `M${f(pts[0].x)} ${f(pts[0].y)}`;
    const sign = (x) => (x < 0 ? -1 : 1);
    const slope3 = (x0, y0, x1, y1, x2, y2) => {
      const h0 = x1 - x0;
      const h1 = x2 - x1;
      const s0 = (y1 - y0) / (h0 || 1);
      const s1 = (y2 - y1) / (h1 || 1);
      const p = (s0 * h1 + s1 * h0) / ((h0 + h1) || 1);
      return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
    };
    const slope2 = (x0, y0, x1, y1, t) => {
      const h = x1 - x0;
      return h ? (3 * (y1 - y0) / h - t) / 2 : t;
    };
    const m = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      m[i] = slope3(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    }
    m[0] = slope2(pts[0].x, pts[0].y, pts[1].x, pts[1].y, m[1]);
    m[n - 1] = slope2(pts[n - 2].x, pts[n - 2].y, pts[n - 1].x, pts[n - 1].y, m[n - 2]);
    let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
    for (let i = 0; i < n - 1; i++) {
      const dx = (pts[i + 1].x - pts[i].x) / 3;
      d += `C${f(pts[i].x + dx)} ${f(pts[i].y + dx * m[i])} ${f(pts[i + 1].x - dx)} ${f(pts[i + 1].y - dx * m[i + 1])} ${f(pts[i + 1].x)} ${f(pts[i + 1].y)}`;
    }
    return d;
  }

  function formatSigned(v, digits = 2) {
    const n = Number(v);
    if (n === 0) return '±0';
    return `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(digits)}`;
  }

  function enhanceRatingDistribution(block) {
    const container = block.container;
    const scriptText = block.script.textContent || '';
    const googleDiv = getGoogleTargetDiv(container, scriptText);

    if (!googleDiv) return false;
    if (googleDiv.getAttribute('data-rym-chart-enhanced') === '1') return true;

    const pairs = parseNumericPairsFromGoogleScript(scriptText);
    if (pairs.length < 5) return false;

    googleDiv.setAttribute('data-rym-chart-enhanced', '1');
    googleDiv.style.display = 'none';

    const host = document.createElement('div');
    host.className = 'rym-ext-rating-chart rym-ext-rating-chart--distribution';
    googleDiv.insertAdjacentElement('afterend', host);

    const headerEl = findHeaderForChart(container, googleDiv);
    const values = pairs.map(p => p[0]);
    const ratings = values.map(v => v.toFixed(1));
    const counts = pairs.map(p => p[1]);
    const total = counts.reduce((a, b) => a + b, 0) || 1;
    const mean = values.reduce((sum, v, i) => sum + v * counts[i], 0) / total;
    const userRating = readUserRating();
    const userIndex = userRating ? values.findIndex(v => Math.abs(v - userRating) < 0.01) : -1;
    const primary = getCssVar('--rym-chart-accent', getCssVar('--rym-primary', '#64b5f6'));
    const distStats = `${mean.toFixed(2)} · ${formatCompact(total)}`;

    // Same curve in the column and in Expand. Only the box size changes.
    const createDistributionGraph = (width, height, compact) => {
      const W = compact ? 200 : Math.max(200, Math.round(width));
      const H = compact ? 86 : Math.max(86, Math.round(height));
      const pad = compact ? 8 : 20;
      const top = compact ? 16 : 28;
      const base = compact ? 64 : H - 26;
      const labelY = compact ? 80 : H - 8;
      const fontSize = compact ? 10 : 12;
      const peak = Math.max(...counts) || 1;
      const points = counts.map((count, i) => ({
        x: pad + (i / (counts.length - 1)) * (W - pad * 2),
        y: top + (1 - count / peak) * (base - top)
      }));
      const curve = monotonePath(points);
      const area = `${curve}L${points[points.length - 1].x} ${base}L${points[0].x} ${base}Z`;
      const gid = `rym-ext-dist-fill-${++DIST_SEQ}`;
      const ns = 'http://www.w3.org/2000/svg';
      const svgEl = (name, attrs) => {
        const node = document.createElementNS(ns, name);
        Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
        return node;
      };
      const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
      const defs = svgEl('defs', {});
      const grad = svgEl('linearGradient', { id: gid, x1: '0', y1: '0', x2: '0', y2: '1' });
      grad.append(
        svgEl('stop', { offset: '0', 'stop-color': primary, 'stop-opacity': '0.5' }),
        svgEl('stop', { offset: '0.7', 'stop-color': primary, 'stop-opacity': '0.1' }),
        svgEl('stop', { offset: '1', 'stop-color': primary, 'stop-opacity': '0' })
      );
      defs.appendChild(grad);
      svg.append(
        defs,
        svgEl('line', { x1: pad, x2: W - pad, y1: base, y2: base, stroke: 'rgba(255,255,255,0.1)', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' }),
        svgEl('path', { d: area, fill: `url(#${gid})` }),
        svgEl('path', { d: curve, fill: 'none', stroke: primary, 'stroke-width': '1.25', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' })
      );
      const rule = svgEl('line', {
        x1: 0, x2: 0, y1: top - 4, y2: base,
        stroke: 'rgba(255,255,255,0.35)', 'stroke-width': '1',
        'vector-effect': 'non-scaling-stroke', opacity: '0'
      });
      svg.appendChild(rule);
      if (userIndex >= 0) {
        const p = points[userIndex];
        svg.append(
          svgEl('line', { x1: p.x, x2: p.x, y1: p.y, y2: base, stroke: 'rgba(255,255,255,0.45)', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' }),
          svgEl('circle', { cx: p.x, cy: p.y, r: compact ? 2.4 : 3, fill: primary })
        );
      }
      values.forEach((v, i) => {
        if (Math.abs(v - Math.round(v)) > 0.01) return;
        const label = svgEl('text', {
          x: points[i].x, y: labelY, 'text-anchor': 'middle',
          fill: 'rgba(255,255,255,0.32)', 'font-size': String(fontSize),
          'font-family': '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        });
        label.textContent = String(Math.round(v));
        svg.appendChild(label);
      });
      const wrap = document.createElement('div');
      wrap.className = 'rym-ext-dist';
      const tip = document.createElement('div');
      tip.className = 'rym-ext-dist-tip';
      tip.hidden = true;
      points.forEach((p, i) => {
        const left = i === 0 ? 0 : (points[i - 1].x + p.x) / 2;
        const right = i === points.length - 1 ? W : (p.x + points[i + 1].x) / 2;
        const hit = svgEl('rect', { x: left, y: 0, width: right - left, height: H, fill: 'transparent' });
        hit.addEventListener('pointerenter', () => {
          rule.setAttribute('x1', p.x);
          rule.setAttribute('x2', p.x);
          rule.setAttribute('opacity', '1');
          const box = wrap.clientWidth || W;
          tip.style.left = `${clamp((p.x / W) * box, 36, box - 36)}px`;
          tip.hidden = false;
          tip.textContent = `${ratings[i]} · ${formatPct((counts[i] / total) * 100)}`;
        });
        svg.appendChild(hit);
      });
      wrap.append(svg, tip);
      wrap.addEventListener('pointerleave', () => {
        rule.setAttribute('opacity', '0');
        tip.hidden = true;
      });
      return wrap;
    };

    host.appendChild(createDistributionGraph(200, 86, true));

    decorateChartHeader(headerEl, {
      stats: distStats,
      onExpand: () => openChartModal('Rating distribution', {
        chart: 'distribution',
        stats: distStats,
        render: (modalHost) => modalHost.appendChild(createDistributionGraph(modalHost.clientWidth, modalHost.clientHeight, false))
      })
    });

    return true;
  }

  function enhanceRatingTrend(block) {
    const container = block.container;
    const scriptText = block.script.textContent || '';
    const colTypes = extractGoogleColumnTypes(scriptText);
    const isDateLike = colTypes.includes('date') || /new Date\(/i.test(scriptText);

    const pts = isDateLike
      ? parseDateNumberPairsFromGoogleScript(scriptText)
      : parseCategoryNumberPairsFromGoogleScript(scriptText);

    if (pts.length < 3) return false;

    const googleDiv = getGoogleTargetDiv(container, scriptText);
    if (!googleDiv) return false;
    if (googleDiv.getAttribute('data-rym-chart-enhanced') === '1') return true;

    googleDiv.setAttribute('data-rym-chart-enhanced', '1');
    googleDiv.style.display = 'none';

    const host = document.createElement('div');
    host.className = 'rym-ext-rating-chart rym-ext-rating-chart--trend';
    googleDiv.insertAdjacentElement('afterend', host);

    const headerEl = findHeaderForChart(container, googleDiv);
    const primary = getCssVar('--rym-chart-accent', getCssVar('--rym-primary', '#64b5f6'));

    const sorted = isDateLike
      ? pts.slice().sort((a, b) => a[0] - b[0])
      : pts.slice();

    const yVals = sorted.map(p => p[1]);
    const rawMin = Math.min(...yVals);
    const rawMax = Math.max(...yVals);
    const looksLikeRatingScale = rawMin >= 0 && rawMax <= 5.1 && !/Differential/i.test(scriptText);
    const isDifferential = !looksLikeRatingScale;
    // Fit the years on screen. Pulling the scale down to zero flattens a line that stays above average.
    const dataSpan = Math.max(rawMax - rawMin, 0.04);
    const pad = dataSpan * 0.45;
    const yMin = rawMin - pad;
    const yMax = rawMax + pad;

    const fmt = (v) => (isDifferential ? formatSigned(v) : Number(v).toFixed(2));
    const labelOf = (p) => (isDateLike
      ? new Date(p[0]).toLocaleDateString(undefined, { year: 'numeric', month: 'short' })
      : String(p[0]));
    // Zero on this chart is the average of every release that year, not this release's own average.
    const placeOf = (v) => {
      if (Math.abs(v) < 0.005) return 'at the average';
      return `${Math.abs(v).toFixed(2)} ${v > 0 ? 'above' : 'below'} avg`;
    };

    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const change = last[1] - first[1];
    const sinceYear = isDateLike ? new Date(first[0]).getFullYear() : first[0];
    const move = Math.abs(change) < 0.005
      ? 'flat'
      : `${change > 0 ? 'up' : 'down'} ${Math.abs(change).toFixed(2)}`;
    const resting = isDifferential
      ? 'vs the average release that year'
      : 'average rating by year';
    let note = headerEl?.querySelector('.rym-ext-trend-note');
    if (headerEl && !note) {
      note = document.createElement('span');
      note.className = 'rym-ext-trend-note';
      headerEl.appendChild(note);
    }
    if (note) note.textContent = resting;

    const setNote = (noteEl, idx) => {
      if (!noteEl) return;
      if (idx == null) {
        noteEl.textContent = resting;
        return;
      }
      const point = sorted[idx];
      const place = isDifferential ? placeOf(point[1]) : fmt(point[1]);
      noteEl.textContent = `${labelOf(point)} · ${place}`;
    };

    // Same instrument as the distribution: one hairline, fill down to the average.
    const createTrendGraph = (width, height, compact, onHover) => {
      const W = compact ? 200 : Math.max(200, Math.round(width));
      const H = compact ? 112 : Math.max(112, Math.round(height));
      const padX = compact ? 2 : 12;
      const top = compact ? 8 : 20;
      const base = compact ? 90 : H - 22;
      const labelY = compact ? 106 : H - 6;
      const fontSize = compact ? 10 : 12;
      const spanY = (yMax - yMin) || 1;
      const yOf = (v) => top + (1 - (v - yMin) / spanY) * (base - top);
      const xAt = (i) => {
        if (!isDateLike) return padX + (i / (sorted.length - 1)) * (W - padX * 2);
        const spanT = sorted[sorted.length - 1][0] - sorted[0][0] || 1;
        return padX + ((sorted[i][0] - sorted[0][0]) / spanT) * (W - padX * 2);
      };
      const points = sorted.map((p, i) => ({ x: xAt(i), y: yOf(p[1]) }));
      const curve = monotonePath(points);
      const zeroY = yOf(0);
      const showAvg = isDifferential && zeroY >= top && zeroY <= base;
      const ground = showAvg ? zeroY : base;
      const area = `${curve}L${points[points.length - 1].x} ${ground}L${points[0].x} ${ground}Z`;
      const gid = `rym-ext-trend-fill-${++DIST_SEQ}`;
      const ns = 'http://www.w3.org/2000/svg';
      const svgEl = (name, attrs) => {
        const node = document.createElementNS(ns, name);
        Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
        return node;
      };
      const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
      const defs = svgEl('defs', {});
      const grad = svgEl('linearGradient', { id: gid, x1: '0', y1: '0', x2: '0', y2: '1' });
      grad.append(
        svgEl('stop', { offset: '0', 'stop-color': primary, 'stop-opacity': '0.45' }),
        svgEl('stop', { offset: '1', 'stop-color': primary, 'stop-opacity': '0' })
      );
      defs.appendChild(grad);
      svg.append(
        defs,
        svgEl('line', { x1: padX, x2: W - padX, y1: ground, y2: ground, stroke: 'rgba(255,255,255,0.1)', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' }),
        svgEl('path', { d: area, fill: `url(#${gid})` }),
        svgEl('path', { d: curve, fill: 'none', stroke: primary, 'stroke-width': '1.25', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' })
      );
      if (showAvg) {
        const avg = svgEl('text', {
          x: W - padX, y: ground > top + 16 ? ground - 6 : ground + 12,
          'text-anchor': 'end', fill: 'rgba(255,255,255,0.32)', 'font-size': String(fontSize),
          'font-family': '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        });
        avg.textContent = 'avg';
        svg.appendChild(avg);
      }
      const rule = svgEl('line', {
        x1: 0, x2: 0, y1: top - 4, y2: base,
        stroke: 'rgba(255,255,255,0.35)', 'stroke-width': '1',
        'vector-effect': 'non-scaling-stroke', opacity: '0'
      });
      const dot = svgEl('circle', { cx: 0, cy: 0, r: compact ? 2.4 : 3, fill: primary, opacity: '0' });
      svg.append(rule, dot);
      [0, sorted.length - 1].forEach((i) => {
        const label = svgEl('text', {
          x: points[i].x,
          y: labelY,
          'text-anchor': i === 0 ? 'start' : 'end',
          fill: 'rgba(255,255,255,0.32)',
          'font-size': String(fontSize),
          'font-family': '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        });
        label.textContent = isDateLike ? String(new Date(sorted[i][0]).getFullYear()) : String(sorted[i][0]);
        svg.appendChild(label);
      });
      points.forEach((p, i) => {
        const left = i === 0 ? 0 : (points[i - 1].x + p.x) / 2;
        const right = i === points.length - 1 ? W : (p.x + points[i + 1].x) / 2;
        const hit = svgEl('rect', { x: left, y: 0, width: Math.max(right - left, 1), height: H, fill: 'transparent' });
        hit.addEventListener('pointerenter', () => {
          rule.setAttribute('x1', p.x);
          rule.setAttribute('x2', p.x);
          rule.setAttribute('opacity', '1');
          dot.setAttribute('cx', p.x);
          dot.setAttribute('cy', p.y);
          dot.setAttribute('opacity', '1');
          onHover(i);
        });
        svg.appendChild(hit);
      });
      const wrap = document.createElement('div');
      wrap.className = 'rym-ext-trend';
      wrap.appendChild(svg);
      wrap.addEventListener('pointerleave', () => {
        rule.setAttribute('opacity', '0');
        dot.setAttribute('opacity', '0');
        onHover(null);
      });
      return wrap;
    };

    host.appendChild(createTrendGraph(200, 86, true, (idx) => setNote(note, idx)));

    const trendStats = isDifferential ? `${placeOf(last[1])} · ${move}` : `${fmt(last[1])} · ${move} since ${sinceYear}`;
    decorateChartHeader(headerEl, {
      stats: trendStats,
      onExpand: () => openChartModal('Rating trend', {
        chart: 'trend',
        stats: trendStats,
        note: resting,
        render: (modalHost, noteEl) => {
          if (noteEl) noteEl.hidden = false;
          modalHost.appendChild(createTrendGraph(modalHost.clientWidth, modalHost.clientHeight, false, (idx) => setNote(noteEl, idx)));
        }
      })
    });

    return true;
  }

  function enhanceRatingChartsOnce() {
    if (typeof echarts === 'undefined') return;

    const blocks = findGoogleChartsBlocks();
    // Even if we can't parse any scripts, we can still apply the same card + expand treatment
    // to rendered Google Charts SVG outputs.
    if (!blocks.length) {
      // Broader sweep: wrap any rendered Google Charts SVG on the page.
      document.querySelectorAll('svg[aria-label="A chart."], svg[aria-label*="chart"]').forEach(svg => {
        try {
          const chartDiv = svg.closest('#chart_div, div[id^="chart_div"], div[id*="chart"]') || svg.parentElement;
          const container = svg.closest('.catalog_stats') || svg.closest('.catalog_stats_block') || document.body;
          wrapRenderedGoogleSvg(container, 'Chart', chartDiv);
        } catch { /* ignore */ }
      });
      return;
    }

    blocks.forEach(block => {
      try {
        const scriptText = block.script.textContent || '';
        const targetId = extractGoogleChartTargetId(scriptText);
        const targetDiv = targetId ? document.getElementById(targetId) : null;

        // Prefer distribution heuristic first; trend second.
        if (enhanceRatingDistribution(block)) return;
        if (enhanceRatingTrend(block)) return;
        // Fallback: style + expand the rendered SVG even if we couldn't parse data.
        wrapRenderedGoogleSvg(block.container, 'Chart', targetDiv);
      } catch (e) {
        // Never break the page if parsing fails.
        console.debug('RYM chart enhance: failed to enhance a block', e);
      }
    });
  }

  // Expose for debugging + for observers to call.
  window.enhanceRatingCharts = function enhanceRatingCharts() {
    // Debounced microtask-ish to avoid thrashing during mutations.
    if (window.__rymChartsScheduled) return;
    window.__rymChartsScheduled = true;
    setTimeout(() => {
      window.__rymChartsScheduled = false;
      enhanceRatingChartsOnce();
    }, 50);
  };

  // Run once soon after load, then let page observers re-trigger it.
  setTimeout(() => window.enhanceRatingCharts(), 600);
})();

