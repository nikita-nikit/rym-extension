// Fullscreen shell for the collection visual. This step shows gather progress.
// The three.js canvas replaces .rym-vc-stage's catalog note later.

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
  document.body.append(launch);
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
  const kicker = document.createElement('p');
  kicker.className = 'rym-vc-kicker';
  kicker.textContent = '3D view';
  const title = document.createElement('h2');
  title.id = 'rym-vc-title';
  title.className = 'rym-vc-title';
  title.textContent = context ? context.username : 'Collection';
  heading.append(kicker, title);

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
  actions.append(refresh, close);
  bar.append(heading, actions);

  const status = document.createElement('p');
  status.className = 'rym-vc-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Reading this page…';

  const meter = document.createElement('div');
  meter.className = 'rym-vc-meter';
  meter.setAttribute('aria-hidden', 'true');
  const meterFill = document.createElement('span');
  meter.append(meterFill);

  const challenge = document.createElement('div');
  challenge.className = 'rym-vc-challenge';
  challenge.hidden = true;

  const stage = document.createElement('div');
  stage.className = 'rym-vc-stage';
  const count = document.createElement('p');
  count.className = 'rym-vc-count';
  const note = document.createElement('p');
  note.className = 'rym-vc-note';
  note.textContent = 'Collecting covers. The 3D layout is the next step.';
  const sample = document.createElement('ol');
  sample.className = 'rym-vc-sample';
  stage.append(count, note, sample);

  overlay.append(bar, status, meter, challenge, stage);
  document.body.append(overlay);
  document.documentElement.classList.add('rym-vc-open');
  close.focus();

  let controller = null;
  let token = 0;

  const setBusy = (busy) => {
    refresh.disabled = busy;
    overlay.classList.toggle('is-busy', busy);
  };

  const renderSample = (covers) => {
    sample.replaceChildren();
    const shown = covers.slice(0, 8);
    shown.forEach((cover) => {
      const item = document.createElement('li');
      const label = cover.artist && cover.title
        ? `${cover.artist} — ${cover.title}`
        : (cover.title || cover.artist || cover.path);
      item.textContent = label;
      sample.append(item);
    });
    if (covers.length > shown.length) {
      const item = document.createElement('li');
      item.textContent = `… ${covers.length - shown.length} more`;
      sample.append(item);
    }
  };

  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    shutdown();
  };

  const shutdown = () => {
    token += 1;
    if (controller) controller.abort();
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
    sample.replaceChildren();
    note.hidden = false;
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
    }).then((result) => {
      if (myToken !== token) return;
      const cached = result.fetched === 0 ? 'cached' : `${result.fetched} fetched`;
      count.textContent = `${result.covers.length} covers · ${result.pageCount} pages · ${cached}`;
      note.textContent = 'Covers are ready. The 3D layout is the next step.';
      renderSample(result.covers);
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
