// Fullscreen shell for the collection visual. After the covers are cached,
// thumbnails are packed into atlases and drawn as a grid in .rym-vc-view.

const VISUAL_OVERLAY_LOG = '[RYM visual]';

function mountVisualCollectionOverlay() {
  if (typeof readVisualContext !== 'function') return;
  const context = readVisualContext(location.href);
  if (!context) return;
  if (document.querySelector('.rym-vc-launch')) return;

  const launch = document.createElement('button');
  launch.type = 'button';
  launch.className = 'rym-vc-launch';
  launch.textContent = '3D view';
  launch.addEventListener('click', () => openVisualCollectionOverlay(launch));
  const row = document.createElement('div');
  row.className = 'rym-vc-launch-row';
  row.append(launch);
  const pager = document.querySelector(VISUAL_COLLECTION.selectors.currentPage)
    || document.querySelector(VISUAL_COLLECTION.selectors.pageNumberLink);
  const nav = pager && pager.closest('span.navspan');
  const anchor = nav || document.querySelector(VISUAL_COLLECTION.selectors.grid);
  if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(row, anchor);
  else document.body.append(row);
  console.log(VISUAL_OVERLAY_LOG, 'button ready', context.cacheKey);
}

function openVisualCollectionOverlay(launch) {
  if (document.querySelector('.rym-vc-overlay')) return;

  const context = readVisualContext(location.href);
  const overlay = document.createElement('div');
  overlay.className = 'rym-vc-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'rym-vc-title');

  const bar = document.createElement('div');
  bar.className = 'rym-vc-bar';

  const heading = document.createElement('div');
  heading.className = 'rym-vc-heading';
  const title = document.createElement('h2');
  title.id = 'rym-vc-title';
  title.className = 'rym-vc-title';
  title.textContent = context ? context.username : 'Collection';
  heading.append(title);

  const actions = document.createElement('div');
  actions.className = 'rym-vc-actions';
  const refresh = document.createElement('button');
  refresh.type = 'button';
  refresh.className = 'rym-vc-refresh';
  refresh.textContent = 'Refresh';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'rym-vc-close';
  close.textContent = 'Close';
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'rym-vc-export';
  save.textContent = 'Export';
  save.addEventListener('click', () => {
    if (view) view.exportImage();
  });
  actions.append(save, refresh, close);

  const meta = document.createElement('div');
  meta.className = 'rym-vc-meta';
  const status = document.createElement('p');
  status.className = 'rym-vc-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Reading this page…';
  const count = document.createElement('p');
  count.className = 'rym-vc-count';
  meta.append(status, count);
  bar.append(heading, meta, actions);

  const meter = document.createElement('div');
  meter.className = 'rym-vc-meter';
  meter.setAttribute('aria-hidden', 'true');
  const meterFill = document.createElement('span');
  meter.append(meterFill);

  const layouts = document.createElement('div');
  layouts.className = 'rym-vc-layouts';
  layouts.hidden = true;
  const layoutButtons = new Map();
  (window.VISUAL_LAYOUTS || []).forEach((layout, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rym-vc-layout';
    button.dataset.layout = layout.id;
    button.textContent = layout.name;
    button.title = `Layout ${index + 1}`;
    if (index === 0) button.classList.add('is-active');
    button.addEventListener('click', () => {
      if (view) view.setLayout(layout.id);
    });
    layoutButtons.set(layout.id, button);
    layouts.append(button);
  });
  heading.append(layouts);

  const challenge = document.createElement('div');
  challenge.className = 'rym-vc-challenge';
  challenge.hidden = true;

  const stage = document.createElement('div');
  stage.className = 'rym-vc-stage';
  const note = document.createElement('p');
  note.className = 'rym-vc-note';
  note.textContent = 'Collecting covers.';
  const viewHost = document.createElement('div');
  viewHost.className = 'rym-vc-view';
  viewHost.hidden = true;
  stage.append(note, viewHost);

  overlay.append(bar, meter, challenge, stage);
  document.body.append(overlay);
  document.documentElement.classList.add('rym-vc-open');
  close.focus();

  let controller = null;
  let token = 0;
  let view = null;

  const setBusy = (busy) => {
    refresh.disabled = busy;
    overlay.classList.toggle('is-busy', busy);
  };

  const markLayout = (id) => {
    layoutButtons.forEach((button, layoutId) => {
      button.classList.toggle('is-active', layoutId === id);
    });
  };

  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      shutdown();
      return;
    }
    if (!view || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key < '1' || event.key > '9') return;
    const layout = (window.VISUAL_LAYOUTS || [])[Number(event.key) - 1];
    if (!layout) return;
    event.preventDefault();
    view.setLayout(layout.id);
  };

  const shutdown = () => {
    token += 1;
    if (controller) controller.abort();
    if (view) {
      view.dispose();
      view = null;
    }
    document.removeEventListener('keydown', onKey);
    document.documentElement.classList.remove('rym-vc-open');
    overlay.remove();
    if (launch && launch.isConnected) launch.focus();
  };

  const start = (refreshCache) => {
    const myToken = ++token;
    if (controller) controller.abort();
    controller = new AbortController();
    setBusy(true);
    status.classList.remove('is-error');
    count.textContent = '';
    note.hidden = false;
    note.textContent = 'Collecting covers.';
    viewHost.hidden = true;
    layouts.hidden = true;
    stage.classList.remove('is-view');
    if (view) {
      view.dispose();
      view = null;
    }
    challenge.hidden = true;

    collectVisualCollection({
      refresh: refreshCache,
      signal: controller.signal,
      challengeHost: challenge,
      onProgress: (update) => {
        if (myToken !== token) return;
        if (update.message) status.textContent = update.message;
        if (update.phase === 'done') {
          meterFill.style.setProperty('--rym-vc-progress', '1');
          return;
        }
        if (update.page && update.pageCount) {
          const ratio = Math.min(1, update.page / update.pageCount);
          meterFill.style.setProperty('--rym-vc-progress', String(ratio));
        }
      }
    }).then(async (result) => {
      if (myToken !== token) return;
      const cached = result.fetched === 0 ? 'cached' : `${result.fetched} fetched`;
      count.textContent = `${result.covers.length} covers · ${result.pageCount} pages · ${cached}`;
      note.textContent = 'Preparing cover images. The first pass downloads them; the next open uses the cache.';
      meterFill.style.setProperty('--rym-vc-progress', '0');
      status.textContent = 'Preparing thumbnails…';

      let shown = false;
      const showView = (pack) => {
        if (myToken !== token || shown) return;
        shown = true;
        note.hidden = true;
        viewHost.hidden = false;
        layouts.hidden = false;
        stage.classList.add('is-view');
        view = mountVisualCoverView(viewHost, pack);
        view.onLayout = (layout) => {
          markLayout(layout.id);
          if (status.classList.contains('is-error')) return;
        status.textContent = layout.spin
          ? 'Drag to turn the sphere. Tap a cover to zoom in. Double-tap to zoom back out.'
          : 'Drag to pan. Tap a cover to zoom in. Double-tap to zoom back out.';
        };
        markLayout(view.getLayoutId());
      };

      const packed = await prepareVisualAtlases(result.covers, {
        signal: controller.signal,
        onReady: (partial) => {
          if (myToken !== token) return;
          showView(partial);
        },
        onUpdate: () => {
          if (myToken !== token || !view) return;
          view.refreshTextures();
        },
        onReplace: (next) => {
          if (myToken !== token || !view) return;
          view.present(next);
        },
        onProgress: (update) => {
          if (myToken !== token) return;
          if (update.message) status.textContent = update.message;
          if (update.total) {
            meterFill.style.setProperty('--rym-vc-progress', String(Math.min(1, update.done / update.total)));
          }
        }
      });
      if (myToken !== token) return;
      if (!shown) showView(packed);
      else if (view && view.getLayoutId() === 'spectrum') view.setLayout('spectrum', true);
      view.refreshTextures();
      const shownCount = packed.items.length;
      const totalNote = result.limited && result.totalCovers > shownCount
        ? ` of ${result.totalCovers}`
        : '';
      const dropped = result.covers.length > shownCount ? ` · ${result.covers.length - shownCount} skipped` : '';
      const duplicateNote = result.duplicates ? ` · ${result.duplicates} duplicates hidden` : '';
      count.textContent = `${shownCount}${totalNote} covers · ${packed.atlases.length} ${packed.atlases.length === 1 ? 'atlas' : 'atlases'}${dropped}${duplicateNote}`;
      if (!shownCount || packed.failed === result.covers.length) {
        status.textContent = packed.error
          ? `Could not download covers. ${packed.error}`
          : 'Could not download covers. Reload the extension and allow cdn.sonemic.net.';
        status.classList.add('is-error');
      } else {
        status.textContent = 'Drag to pan. Tap a cover to zoom in. Double-tap to zoom back out.';
      }
      meterFill.style.setProperty('--rym-vc-progress', '1');
      setBusy(false);
    }).catch((error) => {
      if (myToken !== token || (error && error.name === 'AbortError')) return;
      console.error(VISUAL_OVERLAY_LOG, error);
      status.textContent = error && error.message ? error.message : 'Could not collect covers.';
      status.classList.add('is-error');
      setBusy(false);
    });
  };

  close.addEventListener('click', shutdown);
  refresh.addEventListener('click', () => start(true));
  document.addEventListener('keydown', onKey);
  start(false);
}
