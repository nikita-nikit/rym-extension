// Collection visual pages: read every cover, cache the set in IndexedDB,
// and hand it to the fullscreen overlay. Thumbnails live in the same database.
//
// If RateYourMusic changes the grid, edit the selectors below and nowhere else.

const VISUAL_COLLECTION = {
  // One request a second. RYM sits behind a verification check that gets
  // stricter when pages are opened in a burst.
  requestIntervalMs: 1000,
  // The visual view only uses the first pages. A full history is slow, and
  // a long burst of image requests is what gets RateYourMusic to start failing them.
  coverLimit: 2000,
  dbName: 'rym-ext-visual-collection',
  dbVersion: 2,
  storeName: 'collections',
  // 128px JPEGs, keyed by image URL. Packed into atlases when the view opens.
  thumbStoreName: 'thumbnails',
  // Cover images are protocol-relative URLs on this host. The thumbnail
  // step needs a host permission for it; page HTML does not.
  imageHost: 'cdn.sonemic.net',
  selectors: {
    grid: 'table.viz',
    // Each cell is a release or film link wrapping the cover. Alt/title is the
    // name only — the artist or director is not in the grid text.
    coverLink: 'table.viz a[href*="/release/"], table.viz a[href*="/film/"]',
    coverImage: 'img',
    // The pager repeats at the top and bottom (span.navspan). Numbered links
    // skip ahead (1 2 3 .. 37); the highest number is the last page.
    pageNumberLink: 'span.navspan a.navlinknum',
    currentPage: 'span.navspan span.navlinkcurrent',
    nextPage: 'span.navspan a.navlinknext',
    prevPage: 'span.navspan a.navlinkprev'
  }
};

const VISUAL_COLLECTION_LOG = '[RYM visual]';

let visualCollectionDb = null;
let visualCollectionLastRequestAt = 0;
let visualCollectionQueue = Promise.resolve();

function visualLog(...args) {
  console.log(VISUAL_COLLECTION_LOG, ...args);
}

function throwIfAborted(signal) {
  if (signal && signal.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

// Gap between request starts, so a fast fetch still stays near 1/s.
async function paceVisualRequest(signal) {
  const wait = visualCollectionLastRequestAt + VISUAL_COLLECTION.requestIntervalMs - Date.now();
  if (visualCollectionLastRequestAt && wait > 0) await sleep(wait, signal);
  throwIfAborted(signal);
  visualCollectionLastRequestAt = Date.now();
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch (error) {
    return value;
  }
}

function absoluteUrl(value) {
  if (!value) return '';
  if (value.startsWith('//')) return `https:${value}`;
  try {
    return new URL(value, location.origin).href;
  } catch (error) {
    return value;
  }
}

function releasePath(href) {
  try {
    const url = new URL(href, location.origin);
    return url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
  } catch (error) {
    return href || '';
  }
}

// /release/{kind}/{artist}/{album}/ — artist is a slug, hyphens become spaces.
// Film posters are /film/{title}/ and the director is not in that path.
function artistFromPath(path) {
  const parts = String(path || '').split('/').filter(Boolean);
  if (parts[0] !== 'release' || parts.length < 3) return '';
  return safeDecode(parts[2]).replace(/-/g, ' ');
}

function coverLabel(cover) {
  if (!cover) return '';
  if (cover.artist && cover.title) return `${cover.artist} — ${cover.title}`;
  return cover.title || cover.artist || cover.path || '';
}

function pageNumberFromHref(href) {
  if (!href) return 0;
  const match = String(href).match(/\/(\d+)\/?$/);
  return match ? Number(match[1]) : 0;
}

function discoverPageCount(root, fallbackPage) {
  const selectors = VISUAL_COLLECTION.selectors;
  const numbers = [];
  const takeText = (node) => {
    const value = Number((node.textContent || '').trim());
    if (Number.isInteger(value) && value > 0) numbers.push(value);
  };
  const takeHref = (node) => {
    const value = pageNumberFromHref(node.getAttribute('href'));
    if (value > 0) numbers.push(value);
  };

  root.querySelectorAll(selectors.pageNumberLink).forEach((node) => {
    takeText(node);
    takeHref(node);
  });
  root.querySelectorAll(selectors.currentPage).forEach(takeText);
  root.querySelectorAll(selectors.nextPage).forEach(takeHref);
  root.querySelectorAll(selectors.prevPage).forEach(takeHref);

  const fallback = fallbackPage || 1;
  if (!numbers.length) return fallback;
  return Math.max(fallback, ...numbers);
}

// Pathname shapes:
//   /collection/<user>/visual/
//   /collection/<user>/visual/2
//   /film_collection/<user>/visual/
//   /film_collection/<user>/visual,n100/4
function readVisualContext(pageUrl) {
  const parsed = new URL(pageUrl || location.href, location.origin);
  const match = parsed.pathname.match(/^\/(film_collection|collection)\/([^/]+)\/(.+)$/);
  if (!match) return null;

  const root = match[1];
  const rawUser = match[2];
  let rest = match[3].replace(/\/+$/, '');
  const bits = rest.split('/');
  let pageNumber = 1;
  if (bits.length > 1 && /^\d+$/.test(bits[bits.length - 1])) {
    pageNumber = Number(bits.pop());
    rest = bits.join('/');
  }
  if (!rest.split(',').includes('visual')) return null;

  const viewPath = `/${root}/${rawUser}/${rest}`;
  const username = safeDecode(rawUser);
  return {
    username,
    rawUser,
    viewPath,
    pageNumber,
    cacheKey: `${username.toLowerCase()}|${viewPath}`,
    pageCount: discoverPageCount(document, pageNumber)
  };
}

function pageUrlFor(viewPath, pageNumber) {
  const path = pageNumber > 1 ? `${viewPath}/${pageNumber}` : `${viewPath}/`;
  return `${location.origin}${path}`;
}

function parseCovers(root, pageNumber) {
  const covers = [];
  root.querySelectorAll(VISUAL_COLLECTION.selectors.coverLink).forEach((link) => {
    const image = link.querySelector(VISUAL_COLLECTION.selectors.coverImage);
    if (!image) return;
    const rawSrc = image.getAttribute('src') || image.getAttribute('data-src') || '';
    if (!rawSrc) return;

    const href = absoluteUrl(link.getAttribute('href') || '');
    const path = releasePath(href);
    const title = (image.getAttribute('alt') || image.getAttribute('title') || '').trim();
    covers.push({
      href,
      path,
      src: absoluteUrl(rawSrc),
      title,
      artist: artistFromPath(path),
      page: pageNumber,
      order: covers.length
    });
  });
  return covers;
}

// 'ready' is a collection document. 'blocked' is RYM's verification wall.
// 'pending' is a frame that hasn't landed yet.
function collectionDocumentState(doc) {
  if (!doc || !doc.documentElement) return 'pending';
  const title = doc.title || '';
  const snippet = doc.body ? doc.body.innerText.slice(0, 400) : '';
  if (/verification/i.test(`${title}\n${snippet}`)) return 'blocked';
  if (doc.querySelector(VISUAL_COLLECTION.selectors.coverLink)) return 'ready';
  if (doc.querySelector(VISUAL_COLLECTION.selectors.grid)) return 'ready';
  return 'pending';
}

function snapshotDocument(doc, pageNumber, via) {
  return {
    covers: parseCovers(doc, pageNumber),
    pageCount: discoverPageCount(doc, pageNumber),
    via
  };
}

// Content-script fetch is cross-origin (the Origin is the extension), so RYM
// HTML is loaded in the service worker, which is allowed to read it. A frame
// is the fallback when that response is the verification wall.
function requestHtml(url, signal) {
  return new Promise((resolve, reject) => {
    const fail = (error) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      reject(error);
    };
    const onAbort = () => fail(new DOMException('Aborted', 'AbortError'));
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const succeed = (value) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve(value);
    };

    const runtime = typeof chrome !== 'undefined' ? chrome.runtime : null;
    if (!runtime || !runtime.sendMessage) {
      succeed(null);
      return;
    }

    try {
      runtime.sendMessage({ type: 'rym-visual-fetch-html', url }, (response) => {
        if (runtime.lastError) {
          console.warn(VISUAL_COLLECTION_LOG, 'background fetch failed', runtime.lastError.message);
          succeed(null);
          return;
        }
        if (!response || !response.ok) {
          console.warn(VISUAL_COLLECTION_LOG, 'background fetch failed', response && response.error);
          succeed(null);
          return;
        }
        succeed(response);
      });
    } catch (error) {
      console.warn(VISUAL_COLLECTION_LOG, 'background fetch failed', error);
      succeed(null);
    }
  });
}

async function requestCollectionDocument(url, signal) {
  throwIfAborted(signal);
  const response = await requestHtml(url, signal);
  throwIfAborted(signal);
  if (!response || !response.html) return null;
  const doc = new DOMParser().parseFromString(response.html, 'text/html');
  if (collectionDocumentState(doc) === 'ready') return doc;
  visualLog('fetch skipped', { status: response.status, title: doc.title, url });
  return null;
}

function fallbackChallengeHost() {
  let host = document.querySelector('.rym-vc-challenge-fallback');
  if (host) return host;
  host = document.createElement('div');
  host.className = 'rym-vc-challenge-fallback';
  const note = document.createElement('p');
  note.textContent = 'RateYourMusic asked for a quick check. Finish it below and collection will continue.';
  host.append(note);
  document.body.append(host);
  return host;
}

function hideChallengeHost(host) {
  if (!host || host.querySelector('iframe')) return;
  if (host.classList.contains('rym-vc-challenge-fallback')) {
    host.remove();
    return;
  }
  host.hidden = true;
}

// Fetch is smaller and faster, but RYM answers it with a verification page
// until a real document navigation has cleared the check. The frame is that
// navigation: same origin, so we can read it, then throw it away.
function loadFrameDocument(url, pageNumber, options) {
  const iframe = document.createElement('iframe');
  iframe.className = 'rym-vc-frame';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('title', 'RateYourMusic page');
  // A 0×0 frame stays on the verification page. This box is in the viewport
  // but invisible, and it ignores clicks until we have to show it.
  iframe.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:600px;opacity:0;border:0;pointer-events:none;z-index:2147483000';
  document.body.appendChild(iframe);

  let revealed = false;
  const started = Date.now();
  let timer = 0;
  let onAbort = null;

  const reveal = () => {
    if (revealed) return;
    revealed = true;
    iframe.style.cssText = '';
    iframe.classList.add('is-visible');
    iframe.removeAttribute('aria-hidden');
    const host = options.challengeHost || fallbackChallengeHost();
    host.hidden = false;
    host.appendChild(iframe);
    reportVisualProgress(options, {
      phase: 'challenge',
      message: 'RateYourMusic asked for a quick check. Finish it in the frame and collection will continue.'
    });
    visualLog('verification challenge', url);
  };

  const finish = () => {
    if (timer) clearInterval(timer);
    if (onAbort && options.signal) options.signal.removeEventListener('abort', onAbort);
    iframe.remove();
    hideChallengeHost(options.challengeHost);
    hideChallengeHost(document.querySelector('.rym-vc-challenge-fallback'));
  };

  return new Promise((resolve, reject) => {
    const fail = (error) => {
      finish();
      reject(error);
    };
    const succeed = (doc) => {
      // Copy the covers out before the frame is removed.
      const snapshot = snapshotDocument(doc, pageNumber, 'frame');
      finish();
      resolve(snapshot);
    };

    timer = setInterval(() => {
      if (options.signal && options.signal.aborted) {
        fail(new DOMException('Aborted', 'AbortError'));
        return;
      }
      let frameDoc = null;
      try {
        frameDoc = iframe.contentDocument;
      } catch (error) {
        frameDoc = null;
      }
      const state = collectionDocumentState(frameDoc);
      if (state === 'ready') {
        succeed(frameDoc);
        return;
      }
      const elapsed = Date.now() - started;
      if (state === 'blocked' && elapsed > 2500) reveal();
      const limit = revealed ? 120000 : 15000;
      if (elapsed > limit) fail(new Error(`Timed out opening ${url}`));
    }, 200);

    if (options.signal) {
      onAbort = () => fail(new DOMException('Aborted', 'AbortError'));
      if (options.signal.aborted) {
        onAbort();
        return;
      }
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    iframe.src = url;
  });
}

async function loadCollectionPage(context, pageNumber, options) {
  await paceVisualRequest(options.signal);
  const url = pageUrlFor(context.viewPath, pageNumber);
  visualLog('request', { page: pageNumber, url });

  const fetched = await requestCollectionDocument(url, options.signal);
  const snapshot = fetched
    ? snapshotDocument(fetched, pageNumber, 'fetch')
    : await loadFrameDocument(url, pageNumber, options || {});

  if (!snapshot.covers.length) {
    throw new Error(`No covers found on page ${pageNumber}. Update VISUAL_COLLECTION.selectors if the markup changed.`);
  }

  visualLog('parsed', {
    page: pageNumber,
    via: snapshot.via,
    covers: snapshot.covers.length,
    pageCount: snapshot.pageCount,
    first: coverLabel(snapshot.covers[0])
  });
  return snapshot;
}

function reportVisualProgress(options, update) {
  if (options && typeof options.onProgress === 'function') options.onProgress(update);
}

function openVisualDatabase() {
  if (visualCollectionDb) return visualCollectionDb;
  visualCollectionDb = new Promise((resolve, reject) => {
    const request = indexedDB.open(VISUAL_COLLECTION.dbName, VISUAL_COLLECTION.dbVersion);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(VISUAL_COLLECTION.storeName)) {
        db.createObjectStore(VISUAL_COLLECTION.storeName, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(VISUAL_COLLECTION.thumbStoreName)) {
        db.createObjectStore(VISUAL_COLLECTION.thumbStoreName, { keyPath: 'src' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      visualCollectionDb = null;
      reject(request.error);
    };
    request.onblocked = () => {
      console.warn(VISUAL_COLLECTION_LOG, 'IndexedDB upgrade is blocked by another tab');
    };
  });
  return visualCollectionDb;
}

function visualStore(db, mode) {
  return db.transaction(VISUAL_COLLECTION.storeName, mode).objectStore(VISUAL_COLLECTION.storeName);
}

async function readRecord(key) {
  try {
    const db = await openVisualDatabase();
    return await new Promise((resolve, reject) => {
      const request = visualStore(db, 'readonly').get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.warn(VISUAL_COLLECTION_LOG, 'IndexedDB read failed', error);
    return null;
  }
}

async function writeRecord(record) {
  const db = await openVisualDatabase();
  const copy = JSON.parse(JSON.stringify(record));
  await new Promise((resolve, reject) => {
    const request = visualStore(db, 'readwrite').put(copy);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function deleteRecord(key) {
  const db = await openVisualDatabase();
  await new Promise((resolve, reject) => {
    const request = visualStore(db, 'readwrite').delete(key);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function persistRecord(record) {
  markRecordComplete(record);
  record.updatedAt = Date.now();
  try {
    await writeRecord(record);
    return true;
  } catch (error) {
    console.warn(VISUAL_COLLECTION_LOG, 'IndexedDB write failed', error);
    return false;
  }
}

function blankRecord(context) {
  return {
    key: context.cacheKey,
    username: context.username,
    viewPath: context.viewPath,
    pageSize: null,
    pageCount: context.pageCount,
    pages: {},
    complete: false,
    updatedAt: 0
  };
}

function pageList(record, pageNumber) {
  if (!record || !record.pages) return null;
  const list = record.pages[pageNumber] || record.pages[String(pageNumber)];
  return list && list.length ? list : null;
}

function storedPageNumbers(record) {
  if (!record || !record.pages) return [];
  return Object.keys(record.pages)
    .map((key) => Number(key))
    .filter((page) => Number.isInteger(page) && page > 0 && pageList(record, page));
}

function samePaths(stored, fresh) {
  if (!stored || stored.length !== fresh.length) return false;
  for (let index = 0; index < fresh.length; index += 1) {
    if (stored[index].path !== fresh[index].path) return false;
  }
  return true;
}

function flattenPages(pages, pageCount) {
  const covers = [];
  for (let page = 1; page <= pageCount; page += 1) {
    const list = (pages && (pages[page] || pages[String(page)])) || [];
    list.forEach((cover) => {
      covers.push({
        href: cover.href,
        path: cover.path,
        src: cover.src,
        title: cover.title || '',
        artist: cover.artist || '',
        page,
        order: covers.length
      });
    });
  }
  return covers;
}

function markRecordComplete(record) {
  for (let page = 1; page <= record.pageCount; page += 1) {
    if (!pageList(record, page)) {
      record.complete = false;
      return;
    }
  }
  record.complete = record.pageCount > 0;
}

// Keep the first time a release or an image file appears. Later copies are
// the same album listed twice, or a reissue using the exact same artwork.
function uniqueCovers(covers) {
  const seenPaths = new Set();
  const seenSrcs = new Set();
  const unique = [];
  let repeatedReleases = 0;
  let repeatedArt = 0;
  covers.forEach((cover) => {
    const path = cover.path || cover.href || '';
    const src = cover.src || '';
    if (path && seenPaths.has(path)) {
      repeatedReleases += 1;
      return;
    }
    if (src && seenSrcs.has(src)) {
      repeatedArt += 1;
      return;
    }
    if (path) seenPaths.add(path);
    if (src) seenSrcs.add(src);
    unique.push({
      href: cover.href,
      path: cover.path,
      src: cover.src,
      title: cover.title || '',
      artist: cover.artist || '',
      page: cover.page,
      order: unique.length
    });
  });
  return { covers: unique, repeatedReleases, repeatedArt };
}

// New ratings are prepended, so page 1 grows and everything else shifts.
// If the old first cover still sits on the new page 1 with the same followers,
// the rest of the cached order is still valid and we don't refetch it.
function detectPrepend(oldCovers, pageCovers) {
  if (!oldCovers.length || !pageCovers.length) return null;
  const resume = pageCovers.findIndex((cover) => cover.path === oldCovers[0].path);
  if (resume <= 0) return null;
  for (let index = resume; index < pageCovers.length; index += 1) {
    const oldCover = oldCovers[index - resume];
    if (!oldCover || pageCovers[index].path !== oldCover.path) return null;
  }
  return pageCovers.slice(0, resume);
}

function tryPrepend(record, pageCovers, context) {
  if (context.pageNumber !== 1 || !record.pageSize || !record.complete) return null;
  const oldCovers = flattenPages(record.pages, record.pageCount);
  const added = detectPrepend(oldCovers, pageCovers);
  if (!added) return null;

  const combined = added.concat(oldCovers);
  const expected = Math.ceil(combined.length / record.pageSize);
  if (expected !== context.pageCount) {
    visualLog('prepend rejected; page count does not match', {
      expected,
      discovered: context.pageCount
    });
    return null;
  }

  const pages = {};
  combined.forEach((cover, index) => {
    const page = Math.floor(index / record.pageSize) + 1;
    if (!pages[page]) pages[page] = [];
    pages[page].push({
      href: cover.href,
      path: cover.path,
      src: cover.src,
      title: cover.title || '',
      artist: cover.artist || '',
      page,
      order: index
    });
  });
  return { pages, added: added.length, count: combined.length };
}

function measurePageSize(pageCount, pageNumber, coverCount, previous) {
  if (previous) return previous;
  // The last page is short. Only a page before it tells us the real size.
  if (pageCount > 1 && pageNumber < pageCount && coverCount > 0) return coverCount;
  return null;
}

function cacheSummary(record, covers) {
  const list = covers || flattenPages(record.pages || {}, record.pageCount || 0);
  return {
    key: record.key,
    username: record.username,
    viewPath: record.viewPath,
    pageCount: record.pageCount,
    pageSize: record.pageSize,
    complete: Boolean(record.complete),
    updatedAt: record.updatedAt || 0,
    coverCount: list.length,
    storedPages: storedPageNumbers(record),
    first: list[0] ? coverLabel(list[0]) : '',
    last: list.length ? coverLabel(list[list.length - 1]) : ''
  };
}

async function collectVisualCollectionNow(options) {
  const signal = options.signal;
  const context = readVisualContext(location.href);
  if (!context) throw new Error('Open a collection visual page first.');
  throwIfAborted(signal);

  reportVisualProgress(options, {
    phase: 'start',
    message: 'Reading this page…',
    page: context.pageNumber,
    pageCount: context.pageCount
  });

  const domCovers = parseCovers(document, context.pageNumber);
  if (!domCovers.length) {
    throw new Error('No covers found on this page. Update VISUAL_COLLECTION.selectors if the markup changed.');
  }

  visualLog('dom', {
    user: context.username,
    page: `${context.pageNumber}/${context.pageCount}`,
    covers: domCovers.length,
    first: coverLabel(domCovers[0]),
    cacheKey: context.cacheKey
  });

  let backup = null;
  let record = await readRecord(context.cacheKey);
  const hadStoredPages = storedPageNumbers(record).length > 0;

  if (options.refresh) {
    backup = record;
    try {
      await deleteRecord(context.cacheKey);
      visualLog('cache cleared', context.cacheKey);
    } catch (error) {
      console.warn(VISUAL_COLLECTION_LOG, 'IndexedDB delete failed', error);
    }
    record = null;
  }

  if (!record || record.viewPath !== context.viewPath || !record.pages) {
    record = blankRecord(context);
  }

  record.username = context.username;
  record.viewPath = context.viewPath;
  record.key = context.cacheKey;
  // The open page's pager is the live length. A fetched page may still reveal
  // a higher last number; a stale cache must not keep pages that no longer exist.
  record.pageCount = context.pageCount;
  Object.keys(record.pages).forEach((key) => {
    if (Number(key) > record.pageCount) delete record.pages[key];
  });

  let prepended = false;
  let reloaded = false;
  const storedHere = pageList(record, context.pageNumber);

  // A matching page is reused. A different page means the collection moved
  // (or this one page changed). Prepend is the one shift we can apply without
  // downloading the rest; anything else is refetched. A later page that still
  // matches does not prove earlier pages are unchanged.
  if (storedHere && !samePaths(storedHere, domCovers)) {
    const rebuilt = tryPrepend(record, domCovers, context);
    if (rebuilt) {
      record.pages = rebuilt.pages;
      record.pageCount = context.pageCount;
      record.complete = true;
      prepended = true;
      visualLog('prepend', { added: rebuilt.added, covers: rebuilt.count });
    } else {
      visualLog('collection changed; reloading pages', { page: context.pageNumber });
      record.pages = {};
      record.complete = false;
      reloaded = true;
    }
  }

  record.pageSize = measurePageSize(
    record.pageCount,
    context.pageNumber,
    domCovers.length,
    record.pageSize
  );
  record.pages[context.pageNumber] = domCovers;

  const missing = [];
  for (let page = 1; page <= record.pageCount; page += 1) {
    if (!pageList(record, page)) missing.push(page);
  }
  visualLog('plan', {
    pageCount: record.pageCount,
    missing,
    prepended,
    reloaded,
    refresh: Boolean(options.refresh),
    cacheKey: record.key
  });

  let fetched = 0;
  let persisted = false;
  try {
    // Save the page already on screen before any network read, so closing the
    // overlay during the first request can resume instead of starting over.
    // Refresh does not write until every page is in, and puts the old cache
    // back if that run is aborted.
    if (!options.refresh) {
      const wroteStart = await persistRecord(record);
      if (wroteStart) persisted = true;
    }

    let page = 1;
    const coverLimit = VISUAL_COLLECTION.coverLimit;
    while (page <= record.pageCount) {
      const size = record.pageSize || domCovers.length || 1;
      const gathered = uniqueCovers(flattenPages(record.pages, record.pageCount)).covers.length;
      if (gathered >= coverLimit) break;
      throwIfAborted(signal);
      if (!pageList(record, page)) {
        const pagesNeeded = Math.min(record.pageCount, Math.ceil(coverLimit / size));
        reportVisualProgress(options, {
          phase: 'page',
          message: `Fetching page ${page} of ${pagesNeeded}…`,
          page,
          pageCount: pagesNeeded,
          fetched
        });
        const loaded = await loadCollectionPage(context, page, options);
        record.pages[page] = loaded.covers;
        if (loaded.pageCount > record.pageCount) {
          visualLog('pager grew', { from: record.pageCount, to: loaded.pageCount });
          record.pageCount = loaded.pageCount;
        }
        if (!record.pageSize && page < record.pageCount) {
          record.pageSize = loaded.covers.length;
        }
        fetched += 1;
        if (!options.refresh) {
          const wrotePage = await persistRecord(record);
          if (wrotePage) persisted = true;
        }
      }
      page += 1;
    }

    const wrote = await persistRecord(record);
    if (wrote) persisted = true;
    if (!wrote && options.refresh) {
      throw new Error('Could not save the refreshed collection.');
    }
    if (!wrote) visualLog('showing covers without a saved cache');

    const deduped = uniqueCovers(flattenPages(record.pages, record.pageCount));
    const available = deduped.covers;
    const covers = available.slice(0, VISUAL_COLLECTION.coverLimit);
    let mode = 'fetch';
    if (options.refresh) mode = 'refresh';
    else if (prepended) mode = 'prepend';
    else if (reloaded) mode = 'reload';
    else if (fetched === 0) mode = 'cache';
    else if (hadStoredPages) mode = 'resume';

    const result = {
      username: context.username,
      viewPath: context.viewPath,
      cacheKey: context.cacheKey,
      pageCount: record.pageCount,
      pageSize: record.pageSize,
      covers,
      totalCovers: available.length,
      limited: available.length > covers.length,
      fetched,
      fromCache: fetched === 0,
      mode,
      complete: record.complete,
      duplicates: deduped.repeatedReleases + deduped.repeatedArt,
      repeatedReleases: deduped.repeatedReleases,
      repeatedArt: deduped.repeatedArt
    };

    visualLog('ready', {
      mode,
      covers: covers.length,
      pages: record.pageCount,
      pageSize: record.pageSize,
      fetched,
      complete: record.complete,
      duplicates: result.duplicates,
      first: covers[0] ? coverLabel(covers[0]) : '',
      last: covers.length ? coverLabel(covers[covers.length - 1]) : '',
      cacheKey: context.cacheKey
    });
    if (window.RYMVisualCollection) window.RYMVisualCollection.last = result;

    reportVisualProgress(options, {
      phase: 'done',
      message: fetched === 0
        ? `${covers.length} covers loaded from cache`
        : `${covers.length} covers saved`,
      pageCount: record.pageCount,
      fetched,
      covers: covers.length
    });
    return result;
  } catch (error) {
    if (options.refresh && backup && !persisted) {
      try {
        await writeRecord(backup);
        visualLog('restored cache after a failed refresh');
      } catch (restoreError) {
        console.warn(VISUAL_COLLECTION_LOG, 'could not restore cache', restoreError);
      }
    }
    throw error;
  }
}

function collectVisualCollection(options) {
  const settings = options || {};
  const run = visualCollectionQueue.then(() => {
    throwIfAborted(settings.signal);
    return collectVisualCollectionNow(settings);
  });
  visualCollectionQueue = run.then(() => {}, () => {});
  return run;
}

function inspectVisualCollection() {
  const context = readVisualContext(location.href);
  if (!context) {
    visualLog('not a visual collection page', location.pathname);
    return null;
  }
  const covers = parseCovers(document, context.pageNumber);
  const summary = {
    username: context.username,
    viewPath: context.viewPath,
    pageNumber: context.pageNumber,
    pageCount: context.pageCount,
    cacheKey: context.cacheKey,
    domCovers: covers.length,
    sample: covers.slice(0, 5).map(coverLabel),
    firstSrc: covers[0] ? covers[0].src : ''
  };
  visualLog('inspect', summary);
  return summary;
}

async function fetchVisualCollectionPage(pageNumber) {
  const context = readVisualContext(location.href);
  if (!context) throw new Error('Open a collection visual page first.');
  const page = Number(pageNumber) || 1;
  return loadCollectionPage(context, page, {});
}

async function readVisualCollectionCache() {
  const context = readVisualContext(location.href);
  if (!context) return null;
  const record = await readRecord(context.cacheKey);
  if (!record) {
    visualLog('cache empty', context.cacheKey);
    return null;
  }
  const covers = flattenPages(record.pages || {}, record.pageCount || 0);
  const summary = cacheSummary(record, covers);
  visualLog('cache', summary);
  return { ...summary, covers };
}

async function clearVisualCollectionCache() {
  const context = readVisualContext(location.href);
  if (!context) return false;
  try {
    await deleteRecord(context.cacheKey);
  } catch (error) {
    console.warn(VISUAL_COLLECTION_LOG, 'IndexedDB delete failed', error);
    return false;
  }
  visualLog('cache cleared', context.cacheKey);
  return true;
}

window.RYMVisualCollection = {
  selectors: VISUAL_COLLECTION.selectors,
  config: VISUAL_COLLECTION,
  inspect: inspectVisualCollection,
  collect: collectVisualCollection,
  fetchPage: fetchVisualCollectionPage,
  readCache: readVisualCollectionCache,
  clearCache: clearVisualCollectionCache,
  last: null
};
