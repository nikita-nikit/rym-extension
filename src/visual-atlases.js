// 128px JPEGs, cached in IndexedDB, packed into 2048² atlases (16×16 tiles).
// The page downloads them: the CDN returns 404 to the extension itself.
// One InstancedMesh per atlas samples its canvas.

const VISUAL_ATLAS_SIZE = 2048;
const VISUAL_TILE_SIZE = 128;
const VISUAL_ATLAS_GRID = VISUAL_ATLAS_SIZE / VISUAL_TILE_SIZE;
const VISUAL_THUMB_CONCURRENCY = 1;
const VISUAL_THUMB_BATCH = 2;
const VISUAL_ATLAS_LOG = '[RYM visual]';

function visualThumbStoreName() {
  const config = window.RYMVisualCollection && window.RYMVisualCollection.config;
  return (config && config.thumbStoreName) || 'thumbnails';
}

function yieldToBrowser() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function visualCoverSeed(index) {
  const n = Math.sin(index * 127.1 + 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

// Half a texel inset so mipmaps don't bleed the neighboring cover.
function visualAtlasTileUv(tile) {
  const column = tile % VISUAL_ATLAS_GRID;
  const row = Math.floor(tile / VISUAL_ATLAS_GRID);
  const inset = 0.5 / VISUAL_ATLAS_SIZE;
  const span = VISUAL_TILE_SIZE / VISUAL_ATLAS_SIZE - inset * 2;
  return {
    u: column * (VISUAL_TILE_SIZE / VISUAL_ATLAS_SIZE) + inset,
    // Canvas row 0 is the top. Texture.flipY puts that row at v = 1.
    v: 1 - (row + 1) * (VISUAL_TILE_SIZE / VISUAL_ATLAS_SIZE) + inset,
    span
  };
}

// Saturation-weighted mean so a white or black field doesn't erase a small
// patch of real color. Luminance stays unweighted for the brightness layout.
function coverColorFromPixels(data) {
  let weightedR = 0;
  let weightedG = 0;
  let weightedB = 0;
  let weightSum = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  const pixels = data.length / 4;

  for (let index = 0; index < data.length; index += 4) {
    const r = data[index] / 255;
    const g = data[index + 1] / 255;
    const b = data[index + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const light = (max + min) * 0.5;
    let sat = 0;
    if (delta > 1e-5) {
      sat = light > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    }
    const weight = 0.04 + sat * sat;
    weightedR += r * weight;
    weightedG += g * weight;
    weightedB += b * weight;
    weightSum += weight;
    sumR += r;
    sumG += g;
    sumB += b;
  }

  const inv = pixels > 0 ? 1 / pixels : 0;
  const meanR = sumR * inv;
  const meanG = sumG * inv;
  const meanB = sumB * inv;
  return {
    r: weightSum > 0 ? weightedR / weightSum : meanR,
    g: weightSum > 0 ? weightedG / weightSum : meanG,
    b: weightSum > 0 ? weightedB / weightSum : meanB,
    luminance: meanR * 0.2126 + meanG * 0.7152 + meanB * 0.0722
  };
}

const VISUAL_MISSING_COLOR = {
  r: 26 / 255,
  g: 29 / 255,
  b: 34 / 255,
  luminance: (26 * 0.2126 + 29 * 0.7152 + 34 * 0.0722) / 255
};

function thumbnailBlobIsImage(blob) {
  return blob && typeof blob.size === 'number' && blob.size >= 200;
}

async function readCachedThumbnails() {
  const db = await openVisualDatabase();
  const storeName = visualThumbStoreName();
  return new Promise((resolve, reject) => {
    const cached = new Map();
    if (!db.objectStoreNames.contains(storeName)) {
      resolve(cached);
      return;
    }
    // The first download stored the text "[object Object]" as if it were a JPEG.
    // Drop those so the real images get fetched again.
    let discarded = 0;
    const request = db.transaction(storeName, 'readwrite').objectStore(storeName).openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        if (discarded) console.log(VISUAL_ATLAS_LOG, 'discarded broken thumbnails', discarded);
        resolve(cached);
        return;
      }
      const blob = cursor.value && cursor.value.blob;
      if (thumbnailBlobIsImage(blob)) cached.set(cursor.key, blob);
      else {
        discarded += 1;
        cursor.delete();
      }
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  });
}

let visualThumbWriteQueue = Promise.resolve();
let visualThumbWriteBatch = [];
let visualThumbWriteTimer = 0;

function queueThumbWrite(src, blob) {
  visualThumbWriteBatch.push({ src, blob });
  if (visualThumbWriteTimer) return;
  visualThumbWriteTimer = setTimeout(() => {
    visualThumbWriteTimer = 0;
    const batch = visualThumbWriteBatch.splice(0, visualThumbWriteBatch.length);
    visualThumbWriteQueue = visualThumbWriteQueue.then(() => writeThumbnailBatch(batch), () => writeThumbnailBatch(batch));
  }, 40);
}

async function writeThumbnailBatch(batch) {
  if (!batch.length) return;
  try {
    const db = await openVisualDatabase();
    const storeName = visualThumbStoreName();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      batch.forEach((row) => store.put(row));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } catch (error) {
    console.warn(VISUAL_ATLAS_LOG, 'could not cache thumbnails', error);
  }
}

function thumbJpegToBlob(jpeg) {
  if (typeof jpeg !== 'string' || !jpeg) return null;
  const base64 = jpeg.includes(',') ? jpeg.slice(jpeg.indexOf(',') + 1) : jpeg;
  let binary;
  try {
    binary = atob(base64);
  } catch (error) {
    return null;
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  // JPEG files start with FF D8. Anything else is a failed transfer, not a cover.
  if (bytes.length < 200 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  return new Blob([bytes], { type: 'image/jpeg' });
}

function requestThumbnailBatch(urls, signal, failure) {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const runtime = typeof chrome !== 'undefined' ? chrome.runtime : null;
    if (!runtime || !runtime.sendMessage) {
      failure.message = failure.message || 'Extension background worker is not available. Reload the extension.';
      resolve(urls.map(() => null));
      return;
    }
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (signal) signal.addEventListener('abort', onAbort, { once: true });

    try {
      runtime.sendMessage({ type: 'rym-visual-fetch-thumbs', urls }, (response) => {
        if (signal) signal.removeEventListener('abort', onAbort);
        if (signal && signal.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        const runtimeError = runtime.lastError && runtime.lastError.message;
        if (runtimeError || !response || !response.ok || !Array.isArray(response.results)) {
          const message = runtimeError || (response && response.error) || 'Cover image failed';
          if (!failure.message) failure.message = message;
          console.warn(VISUAL_ATLAS_LOG, 'thumbnail batch failed', message);
          resolve(urls.map(() => null));
          return;
        }
        resolve(urls.map((url, index) => {
          const item = response.results[index];
          if (!item || !item.ok || !item.jpeg) {
            const message = (item && item.error) || 'Cover image failed';
            if (!failure.message) failure.message = message;
            console.warn(VISUAL_ATLAS_LOG, 'thumbnail failed', url, message);
            return null;
          }
          const blob = thumbJpegToBlob(item.jpeg);
          if (!blob) {
            if (!failure.message) failure.message = 'Thumbnail data did not transfer.';
            return null;
          }
          const color = {
            r: item.r,
            g: item.g,
            b: item.b,
            luminance: item.luminance
          };
          return { blob, color };
        }));
      });
    } catch (error) {
      if (signal) signal.removeEventListener('abort', onAbort);
      if (!failure.message) failure.message = String((error && error.message) || error);
      console.warn(VISUAL_ATLAS_LOG, 'thumbnail batch failed', error);
      resolve(urls.map(() => null));
    }
  });
}

async function ensureVisualThumbnails(covers, options, failure) {
  const settings = options || {};
  const cached = settings.cached || await readCachedThumbnails();
  const missing = [];
  const seen = new Set();
  covers.forEach((cover) => {
    if (!cover.src || seen.has(cover.src) || cached.has(cover.src)) return;
    seen.add(cover.src);
    missing.push(cover.src);
  });

  const cachedCount = covers.filter((cover) => cached.has(cover.src)).length;
  console.log(VISUAL_ATLAS_LOG, 'thumbnails', { cached: cached.size, missing: missing.length });
  if (!missing.length) {
    if (settings.onProgress) {
      settings.onProgress({
        phase: 'thumbs',
        message: `${covers.length} thumbnails loaded from cache`,
        done: covers.length,
        total: covers.length
      });
    }
    return { blobs: cached, fetched: 0, cached: cachedCount };
  }

  let cursor = 0;
  let done = 0;
  const workers = Math.min(VISUAL_THUMB_CONCURRENCY, missing.length);

  const report = () => {
    if (!settings.onProgress) return;
    settings.onProgress({
      phase: 'thumbs',
      message: `Thumbnails ${done} of ${missing.length}…`,
      done,
      total: missing.length
    });
  };
  report();

  const worker = async () => {
    while (cursor < missing.length) {
      if (settings.signal && settings.signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const batch = missing.slice(cursor, cursor + VISUAL_THUMB_BATCH);
      cursor += batch.length;
      await new Promise((resolve) => setTimeout(resolve, 220));
      const fetched = await requestThumbnailBatch(batch, settings.signal, failure);
      for (let index = 0; index < batch.length; index += 1) {
        const result = fetched[index];
        if (result && result.blob) {
          cached.set(batch[index], result.blob);
          if (settings.colors) settings.colors.set(batch[index], result.color);
          queueThumbWrite(batch[index], result.blob);
          if (typeof settings.onThumb === 'function') {
            await settings.onThumb(batch[index], result.blob, result.color);
          }
        }
        done += 1;
      }
      if (done === missing.length || done % 16 === 0) report();
    }
  };

  await Promise.all(Array.from({ length: workers }, () => worker()));
  console.log(VISUAL_ATLAS_LOG, 'thumbnails ready', { fetched: done, stored: cached.size });
  return { blobs: cached, fetched: done, cached: cachedCount };
}

function visualCoverSignature(covers) {
  let hash = 2166136261;
  for (let index = 0; index < covers.length; index += 1) {
    const src = (covers[index] && covers[index].src) || '';
    for (let char = 0; char < src.length; char += 1) {
      hash ^= src.charCodeAt(char);
      hash = Math.imul(hash, 16777619);
    }
    hash ^= 0x2f;
  }
  return `${covers.length}:${hash >>> 0}`;
}

let visualAtlasCacheDb = null;

function openAtlasCache() {
  if (visualAtlasCacheDb) return visualAtlasCacheDb;
  visualAtlasCacheDb = new Promise((resolve, reject) => {
    const request = indexedDB.open('rym-ext-visual-atlases', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('packs')) {
        db.createObjectStore('packs', { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      visualAtlasCacheDb = null;
      reject(request.error);
    };
  });
  return visualAtlasCacheDb;
}

function canvasToJpegBlob(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.86);
  });
}

function indexesBySource(covers) {
  const map = new Map();
  covers.forEach((cover, index) => {
    if (!cover.src) return;
    const list = map.get(cover.src);
    if (list) list.push(index);
    else map.set(cover.src, [index]);
  });
  return map;
}

function makeCoverItem(cover, index, atlasIndex, slot, color, missing) {
  const uv = visualAtlasTileUv(slot);
  return {
    index,
    href: cover.href,
    path: cover.path,
    src: cover.src,
    title: cover.title || '',
    artist: cover.artist || '',
    page: cover.page,
    order: cover.order,
    atlas: atlasIndex,
    slot,
    uv: [uv.u, uv.v],
    seed: visualCoverSeed(index),
    color: { r: color.r, g: color.g, b: color.b },
    luminance: color.luminance,
    missing
  };
}

function skeletonPacked(covers) {
  const capacity = VISUAL_ATLAS_GRID * VISUAL_ATLAS_GRID;
  const atlases = [];
  const items = new Array(covers.length);
  let span = 0;
  covers.forEach((cover, index) => {
    const atlasIndex = Math.floor(index / capacity);
    const slot = index % capacity;
    if (!atlases[atlasIndex]) {
      const canvas = document.createElement('canvas');
      canvas.width = VISUAL_ATLAS_SIZE;
      canvas.height = VISUAL_ATLAS_SIZE;
      const context = canvas.getContext('2d', { alpha: false });
      context.fillStyle = '#1a1d22';
      context.fillRect(0, 0, VISUAL_ATLAS_SIZE, VISUAL_ATLAS_SIZE);
      atlases[atlasIndex] = { canvas, context, items: [] };
    }
    const uv = visualAtlasTileUv(slot);
    span = uv.span;
    const item = makeCoverItem(cover, index, atlasIndex, slot, VISUAL_MISSING_COLOR, true);
    items[index] = item;
    atlases[atlasIndex].items.push(item);
  });
  return {
    atlases,
    items,
    tileSpan: span,
    tileSize: VISUAL_TILE_SIZE,
    atlasSize: VISUAL_ATLAS_SIZE,
    failed: covers.length,
    fetched: 0,
    cached: 0,
    error: ''
  };
}

function recountMissing(packed) {
  let failed = 0;
  packed.items.forEach((item) => {
    if (item.missing) failed += 1;
  });
  packed.failed = failed;
  return failed;
}

let visualColorScratch = null;
let visualColorContext = null;

function colorScratch() {
  if (!visualColorScratch) {
    visualColorScratch = document.createElement('canvas');
    visualColorScratch.width = 16;
    visualColorScratch.height = 16;
    visualColorContext = visualColorScratch.getContext('2d', { willReadFrequently: true });
  }
  return visualColorContext;
}

async function paintBlob(packed, indexes, blob, color) {
  const bitmap = await createImageBitmap(blob);
  let sampled = color && color.luminance != null ? color : null;
  if (!sampled) {
    const context = colorScratch();
    context.drawImage(bitmap, 0, 0, 16, 16);
    sampled = coverColorFromPixels(context.getImageData(0, 0, 16, 16).data);
  }
  indexes.forEach((index) => {
    const item = packed.items[index];
    const atlas = packed.atlases[item.atlas];
    const column = item.slot % VISUAL_ATLAS_GRID;
    const row = Math.floor(item.slot / VISUAL_ATLAS_GRID);
    atlas.context.drawImage(bitmap, column * VISUAL_TILE_SIZE, row * VISUAL_TILE_SIZE, VISUAL_TILE_SIZE, VISUAL_TILE_SIZE);
    item.color = { r: sampled.r, g: sampled.g, b: sampled.b };
    item.luminance = sampled.luminance;
    item.missing = false;
  });
  bitmap.close();
}

async function paintSources(packed, groups, blobs, colors, settings) {
  const jobs = [];
  groups.forEach((indexes, src) => {
    const blob = blobs.get(src);
    if (!blob) return;
    jobs.push({ indexes, blob, color: colors && colors.get(src) });
  });
  let painted = 0;
  for (let index = 0; index < jobs.length; index += 16) {
    if (settings.signal && settings.signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const slice = jobs.slice(index, index + 16);
    await Promise.all(slice.map((job) => paintBlob(packed, job.indexes, job.blob, job.color).catch((error) => {
      console.warn(VISUAL_ATLAS_LOG, 'could not draw thumbnail', error);
    })));
    painted += slice.length;
    const last = index + slice.length >= jobs.length;
    if (last || index % 48 === 0) {
      if (settings.onProgress) {
        settings.onProgress({
          phase: 'pack',
          message: `Drawing covers ${Math.min(painted, jobs.length)} of ${jobs.length}…`,
          done: painted,
          total: jobs.length
        });
      }
      if (typeof settings.onUpdate === 'function') settings.onUpdate();
    }
    await yieldToBrowser();
  }
}

async function readAtlasPack(signature, covers) {
  let db;
  try {
    db = await openAtlasCache();
  } catch (error) {
    console.warn(VISUAL_ATLAS_LOG, 'atlas cache unavailable', error);
    return null;
  }
  const record = await new Promise((resolve, reject) => {
    const request = db.transaction('packs', 'readonly').objectStore('packs').get(signature);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  if (!record || !record.atlasBlobs || !record.colors) return null;
  let packCovers = covers;
  if (record.srcs && record.srcs.length) {
    const bySrc = new Map();
    covers.forEach((cover) => {
      if (cover.src && !bySrc.has(cover.src)) bySrc.set(cover.src, cover);
    });
    packCovers = [];
    for (let index = 0; index < record.srcs.length; index += 1) {
      const cover = bySrc.get(record.srcs[index]);
      if (!cover) return null;
      packCovers.push(cover);
    }
  } else if (record.colors.length !== covers.length) {
    return null;
  }
  const packed = skeletonPacked(packCovers);
  for (let index = 0; index < record.atlasBlobs.length; index += 1) {
    const blob = record.atlasBlobs[index];
    const atlas = packed.atlases[index];
    if (!blob || !atlas) return null;
    const bitmap = await createImageBitmap(blob);
    atlas.context.drawImage(bitmap, 0, 0);
    bitmap.close();
  }
  record.colors.forEach((color, index) => {
    const item = packed.items[index];
    item.color = { r: color[0], g: color[1], b: color[2] };
    item.luminance = color[3];
    item.missing = color[4] === 1;
  });
  recountMissing(packed);
  packed.cached = covers.length - packed.failed;
  console.log(VISUAL_ATLAS_LOG, 'atlas cache hit', { covers: covers.length, failed: packed.failed });
  return packed;
}

async function packedFromSuccesses(covers, blobs, colors) {
  const kept = [];
  covers.forEach((cover) => {
    if (cover.src && blobs.get(cover.src)) kept.push(cover);
  });
  if (!kept.length) return null;
  const packed = skeletonPacked(kept);
  await paintSources(packed, indexesBySource(kept), blobs, colors, {});
  recountMissing(packed);
  packed.srcs = kept.map((cover) => cover.src);
  return packed;
}

async function saveAtlasPack(signature, packed) {
  const atlasBlobs = [];
  for (let index = 0; index < packed.atlases.length; index += 1) {
    const blob = await canvasToJpegBlob(packed.atlases[index].canvas);
    if (!blob) return;
    atlasBlobs.push(blob);
  }
  const colors = packed.items.map((item) => [
    item.color.r,
    item.color.g,
    item.color.b,
    item.luminance,
    item.missing ? 1 : 0
  ]);
  const srcs = packed.srcs || packed.items.map((item) => item.src);
  const db = await openAtlasCache();
  await new Promise((resolve, reject) => {
    const request = db.transaction('packs', 'readwrite').objectStore('packs').put({
      key: signature,
      atlasBlobs,
      colors,
      srcs,
      savedAt: Date.now()
    });
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
  console.log(VISUAL_ATLAS_LOG, 'atlas cache saved', { atlases: atlasBlobs.length });
}

async function prepareVisualAtlases(covers, options) {
  const settings = options || {};
  const signature = visualCoverSignature(covers);
  const cachedPack = await readAtlasPack(signature, covers);
  if (cachedPack) {
    if (settings.onProgress) {
      settings.onProgress({
        phase: 'pack',
        message: `${covers.length} covers opened from saved atlases`,
        done: covers.length,
        total: covers.length
      });
    }
    if (typeof settings.onReady === 'function') settings.onReady(cachedPack);
    return cachedPack;
  }

  const packed = skeletonPacked(covers);
  if (typeof settings.onReady === 'function') settings.onReady(packed);

  const failure = { message: '' };
  const blobs = await readCachedThumbnails();
  const colors = new Map();
  const groups = indexesBySource(covers);
  let updateTimer = 0;
  const scheduleUpdate = () => {
    if (updateTimer || typeof settings.onUpdate !== 'function') return;
    updateTimer = setTimeout(() => {
      updateTimer = 0;
      settings.onUpdate();
    }, 90);
  };
  if (settings.signal && settings.signal.aborted) throw new DOMException('Aborted', 'AbortError');

  await paintSources(packed, groups, blobs, colors, settings);
  recountMissing(packed);
  scheduleUpdate();

  const thumbs = await ensureVisualThumbnails(covers, {
    signal: settings.signal,
    cached: blobs,
    colors,
    onProgress: settings.onProgress,
    onThumb: async (src, blob, color) => {
      const indexes = groups.get(src);
      if (!indexes) return;
      await paintBlob(packed, indexes, blob, color);
      scheduleUpdate();
    }
  }, failure);

  recountMissing(packed);
  packed.fetched = thumbs.fetched;
  packed.cached = thumbs.cached;
  packed.error = packed.failed === covers.length ? failure.message : '';
  let finished = packed;
  if (packed.failed > 0 && packed.failed < covers.length) {
    const compact = await packedFromSuccesses(covers, blobs, colors);
    if (compact && compact.items.length) {
      compact.fetched = thumbs.fetched;
      compact.cached = thumbs.cached;
      compact.error = '';
      finished = compact;
      if (typeof settings.onReplace === 'function') settings.onReplace(compact);
    }
  }
  if (finished.items.length && finished.failed < finished.items.length) {
    saveAtlasPack(signature, finished).catch((error) => {
      console.warn(VISUAL_ATLAS_LOG, 'could not save atlas cache', error);
    });
  }
  console.log(VISUAL_ATLAS_LOG, 'atlases', {
    count: finished.atlases.length,
    covers: finished.items.length,
    dropped: covers.length - finished.items.length,
    failed: finished.failed
  });
  return finished;
}
