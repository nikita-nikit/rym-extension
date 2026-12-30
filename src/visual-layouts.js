// Layouts are pure: cover items in, positions out. The scene applies them.
// Add a layout by pushing another entry onto VISUAL_LAYOUTS. The switcher
// is generated from that array (wired when more than the grid is available).
//
// compute(items, ctx) -> {
//   positions: Float32Array,  // length items.length * 3, xyz
//   scales?: Float32Array,    // length items.length, plane size
//   delays?: Float32Array,    // 0..uMaxDelay, staggered per layout
//   camera?: { projection, fov, theta, phi }
// }

const VISUAL_LAYOUT_TILE = 1;
const VISUAL_LAYOUT_GAP = 0.14;

function layoutVisualGrid(items, ctx) {
  const count = items.length;
  const tile = ctx && ctx.tile != null ? ctx.tile : VISUAL_LAYOUT_TILE;
  const gap = ctx && ctx.gap != null ? ctx.gap : VISUAL_LAYOUT_GAP;
  const cell = tile + gap;
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.max(1, Math.ceil(count / columns));
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const delays = new Float32Array(count);
  const width = columns * cell - gap;
  const height = rows * cell - gap;
  // Centers of the corner tiles, so the grid's bounding box sits on the origin.
  const originX = -width / 2 + tile / 2;
  const originY = height / 2 - tile / 2;

  for (let index = 0; index < count; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    positions[index * 3] = originX + column * cell;
    positions[index * 3 + 1] = originY - row * cell;
    positions[index * 3 + 2] = 0;
    scales[index] = tile;
    delays[index] = 0;
  }

  return {
    positions,
    scales,
    delays,
    camera: {
      projection: 'perspective',
      // Long lens so a flat grid reads almost orthographic. 3D layouts can ask for more fov.
      fov: 18,
      theta: 0,
      phi: 0
    }
  };
}

function coverHsl(item) {
  const color = item && item.color ? item.color : null;
  const r = color ? color.r : 0;
  const g = color ? color.g : 0;
  const b = color ? color.b : 0;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  let hue = 0;
  let sat = 0;
  const delta = max - min;
  if (delta > 1e-5) {
    sat = light > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue /= 6;
    if (hue < 0) hue += 1;
  }
  return {
    h: hue,
    s: sat,
    l: item && item.luminance != null ? item.luminance : light
  };
}

// Hue runs across columns. Inside a column, darker covers sit lower.
// Near-grayscale covers get their own band underneath, sorted by brightness.
function layoutVisualSpectrum(items, ctx) {
  const tile = ctx && ctx.tile != null ? ctx.tile : VISUAL_LAYOUT_TILE;
  const gap = ctx && ctx.gap != null ? ctx.gap : VISUAL_LAYOUT_GAP;
  const cell = tile + gap;
  const positions = new Float32Array(items.length * 3);
  const scales = new Float32Array(items.length);
  const color = [];
  const gray = [];

  items.forEach((item, index) => {
    const hsl = coverHsl(item);
    const entry = { index, h: hsl.h, l: hsl.l };
    if (hsl.s < 0.12) gray.push(entry);
    else color.push(entry);
    scales[index] = tile;
  });

  color.sort((a, b) => a.h - b.h || a.l - b.l);
  gray.sort((a, b) => a.l - b.l);

  const columns = Math.max(1, Math.ceil(Math.sqrt(Math.max(color.length, gray.length, 1))));
  const buckets = Array.from({ length: columns }, () => []);
  color.forEach((entry, index) => {
    const column = color.length ? Math.min(columns - 1, Math.floor(index * columns / color.length)) : 0;
    buckets[column].push(entry);
  });
  buckets.forEach((bucket) => bucket.sort((a, b) => b.l - a.l));

  const maxRows = buckets.reduce((highest, bucket) => Math.max(highest, bucket.length), 0);
  const width = columns * cell - gap;
  const originX = -width / 2 + tile / 2;
  let colorBottom = tile / 2;

  buckets.forEach((bucket, column) => {
    bucket.forEach((entry, row) => {
      positions[entry.index * 3] = originX + column * cell;
      positions[entry.index * 3 + 1] = (maxRows - 1) * cell / 2 - row * cell;
      positions[entry.index * 3 + 2] = 0;
    });
  });
  if (maxRows > 0) colorBottom = -((maxRows - 1) * cell) / 2 - tile / 2;

  const grayColumns = Math.max(1, Math.min(columns, gray.length));
  const grayOriginX = -((grayColumns * cell) - gap) / 2 + tile / 2;
  const grayTop = colorBottom - cell * 1.6;
  gray.forEach((entry, index) => {
    const column = index % grayColumns;
    const row = Math.floor(index / grayColumns);
    positions[entry.index * 3] = grayOriginX + column * cell;
    positions[entry.index * 3 + 1] = grayTop - tile / 2 - row * cell;
    positions[entry.index * 3 + 2] = 0;
  });

  return {
    positions,
    scales,
    camera: flatCamera()
  };
}

// Horizontal hue bands. Each row is a slice of the spectrum, bright on the
// left and dark on the right. Near-grayscale covers sit in rows underneath.
function layoutVisualRibbons(items, ctx) {
  const tile = ctx && ctx.tile != null ? ctx.tile : VISUAL_LAYOUT_TILE;
  const gap = ctx && ctx.gap != null ? ctx.gap : VISUAL_LAYOUT_GAP;
  const cell = tile + gap;
  const positions = new Float32Array(items.length * 3);
  const scales = new Float32Array(items.length);
  const color = [];
  const gray = [];

  items.forEach((item, index) => {
    const hsl = coverHsl(item);
    const entry = { index, h: hsl.h, l: hsl.l };
    if (hsl.s < 0.12) gray.push(entry);
    else color.push(entry);
    scales[index] = tile;
  });

  color.sort((a, b) => a.h - b.h || b.l - a.l);
  gray.sort((a, b) => b.l - a.l);

  const bands = Math.max(6, Math.min(18, Math.round(Math.sqrt(Math.max(color.length, 1)) / 2.2)));
  const rows = Array.from({ length: bands }, () => []);
  color.forEach((entry, index) => {
    const row = color.length ? Math.min(bands - 1, Math.floor(index * bands / color.length)) : 0;
    rows[row].push(entry);
  });
  rows.forEach((row) => row.sort((a, b) => b.l - a.l));

  const widest = rows.reduce((highest, row) => Math.max(highest, row.length), 1);
  const grayColumns = Math.max(widest, 1);
  let cursorY = ((bands - 1) * cell) / 2;

  rows.forEach((row) => {
    const originX = -((row.length * cell) - gap) / 2 + tile / 2;
    row.forEach((entry, column) => {
      positions[entry.index * 3] = originX + column * cell;
      positions[entry.index * 3 + 1] = cursorY;
      positions[entry.index * 3 + 2] = 0;
    });
    cursorY -= cell;
  });

  const grayTop = cursorY - cell * 0.8;
  const grayOriginX = -((Math.min(grayColumns, Math.max(gray.length, 1)) * cell) - gap) / 2 + tile / 2;
  const grayWidth = Math.min(grayColumns, Math.max(gray.length, 1));
  gray.forEach((entry, index) => {
    const column = index % grayWidth;
    const row = Math.floor(index / grayWidth);
    positions[entry.index * 3] = grayOriginX + column * cell;
    positions[entry.index * 3 + 1] = grayTop - row * cell;
    positions[entry.index * 3 + 2] = 0;
  });

  return {
    positions,
    scales,
    camera: flatCamera()
  };
}

// One brightness ramp, dark at the top-left and light at the bottom-right.
function layoutVisualBrightness(items, ctx) {
  const tile = ctx && ctx.tile != null ? ctx.tile : VISUAL_LAYOUT_TILE;
  const gap = ctx && ctx.gap != null ? ctx.gap : VISUAL_LAYOUT_GAP;
  const cell = tile + gap;
  const count = items.length;
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const order = items.map((item, index) => ({ index, l: coverHsl(item).l }));
  order.sort((a, b) => a.l - b.l);

  const columns = Math.max(1, Math.ceil(Math.sqrt(count * 1.7)));
  const rows = Math.ceil(count / columns);
  const width = columns * cell - gap;
  const height = rows * cell - gap;
  const originX = -width / 2 + tile / 2;
  const originY = height / 2 - tile / 2;

  order.forEach((entry, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    positions[entry.index * 3] = originX + column * cell;
    positions[entry.index * 3 + 1] = originY - row * cell;
    positions[entry.index * 3 + 2] = 0;
    scales[entry.index] = tile;
  });

  return {
    positions,
    scales,
    camera: flatCamera()
  };
}

function flatCamera() {
  return {
    projection: 'perspective',
    fov: 18,
    theta: 0,
    phi: 0,
    billboard: false,
    spin: false
  };
}

// Hue around the circle, brightness out from the middle. Grayscale covers
// sit in the hole at the center.
function layoutVisualWheel(items, ctx) {
  const tile = ctx && ctx.tile != null ? ctx.tile : VISUAL_LAYOUT_TILE;
  const gap = ctx && ctx.gap != null ? ctx.gap : VISUAL_LAYOUT_GAP;
  const cell = tile + gap;
  const positions = new Float32Array(items.length * 3);
  const scales = new Float32Array(items.length);
  const color = [];
  const gray = [];

  items.forEach((item, index) => {
    const hsl = coverHsl(item);
    scales[index] = tile * 0.9;
    const entry = { index, h: hsl.h, l: hsl.l };
    if (hsl.s < 0.12) gray.push(entry);
    else color.push(entry);
  });

  const slices = 48;
  const buckets = Array.from({ length: slices }, () => []);
  color.forEach((entry) => {
    const slice = Math.min(slices - 1, Math.floor(entry.h * slices));
    buckets[slice].push(entry);
  });
  buckets.forEach((bucket) => bucket.sort((a, b) => a.l - b.l));

  const grayColumns = Math.max(1, Math.ceil(Math.sqrt(Math.max(gray.length, 1))));
  const grayRows = Math.max(1, Math.ceil(gray.length / grayColumns));
  const core = gray.length ? 0.5 * Math.hypot(grayColumns * cell, grayRows * cell) + cell : cell * 2;

  buckets.forEach((bucket, slice) => {
    const angle = ((slice + 0.5) / slices) * Math.PI * 2 - Math.PI / 2;
    bucket.forEach((entry, depth) => {
      const radius = core + depth * cell;
      positions[entry.index * 3] = Math.cos(angle) * radius;
      positions[entry.index * 3 + 1] = Math.sin(angle) * radius;
      positions[entry.index * 3 + 2] = 0;
    });
  });

  gray.sort((a, b) => a.l - b.l);
  const originX = -((grayColumns * cell) - gap) / 2 + tile * 0.45;
  const originY = ((grayRows * cell) - gap) / 2 - tile * 0.45;
  gray.forEach((entry, index) => {
    const column = index % grayColumns;
    const row = Math.floor(index / grayColumns);
    positions[entry.index * 3] = originX + column * cell;
    positions[entry.index * 3 + 1] = originY - row * cell;
    positions[entry.index * 3 + 2] = 0;
  });

  return {
    positions,
    scales,
    camera: flatCamera()
  };
}

// Fibonacci sphere. Dragging spins the whole assembly instead of panning.
function layoutVisualSphere(items) {
  const count = items.length;
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const radius = Math.max(4, Math.sqrt(Math.max(count, 1)) * 0.46);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const scale = Math.min(0.96, radius * 2.4 / Math.sqrt(Math.max(count, 1)));

  for (let index = 0; index < count; index += 1) {
    const y = count === 1 ? 0 : 1 - (index / (count - 1)) * 2;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = golden * index;
    positions[index * 3] = Math.cos(angle) * ring * radius;
    positions[index * 3 + 1] = y * radius;
    positions[index * 3 + 2] = Math.sin(angle) * ring * radius;
    scales[index] = scale;
  }

  return {
    positions,
    scales,
    camera: {
      projection: 'perspective',
      fov: 35,
      theta: 0,
      phi: 0,
      billboard: true,
      spin: true
    }
  };
}

const VISUAL_LAYOUTS = [
  { id: 'grid', name: 'Grid', compute: layoutVisualGrid },
  { id: 'spectrum', name: 'Spectrum', compute: layoutVisualSpectrum },
  { id: 'wheel', name: 'Wheel', compute: layoutVisualWheel },
  { id: 'ribbons', name: 'Ribbons', compute: layoutVisualRibbons },
  { id: 'brightness', name: 'Brightness', compute: layoutVisualBrightness },
  { id: 'sphere', name: 'Sphere', compute: layoutVisualSphere }
];

if (typeof window !== 'undefined') window.VISUAL_LAYOUTS = VISUAL_LAYOUTS;
