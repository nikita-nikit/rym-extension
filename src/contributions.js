/** Pages linked from a profile's contributions section. */

const RYM_EXT_CONTRIB_STATUS = {
  a: ['Approved', 'good'],
  t: ['Approved', 'good'],
  d: ['Denied', 'bad'],
  f: ['Denied', 'bad'],
  w: ['Pending', 'wait'],
  c: ['Cancelled', 'idle'],
};

const RYM_EXT_CONTRIB_VOTE = {
  y: ['Yes', 'good'],
  n: ['No', 'bad'],
  a: ['Abstain', 'idle'],
};

function contribPageKind(path) {
  if (/^\/contributed\/[^/]+\/?$/.test(path)) return 'contributed';
  if (/\/profile_history\/?$/.test(path)) return 'history';
  if (/\/profile_details\/?$/.test(path)) return 'details';
  if (/^\/votes\/?$/.test(path)) return 'votes';
  if (/\/vote_history\/?$/.test(path)) return 'vote-history';
  if (/^\/admin\/(imaq|corq)\/?$/.test(path)) return 'queue';
  if (/^\/account\/comment_history\/?$/.test(path)) return 'comments';
  return '';
}

function contribEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function contribTitle(kind, content) {
  const path = location.pathname;
  const heading = content.querySelector(':scope > h1, :scope > h2, :scope > h3');
  const crumb = [...content.querySelectorAll('.ui_breadcrumb_item')].pop();
  if (kind === 'contributed') {
    const what = path.split('/')[2].replace(/_/g, ' ');
    const names = { artist: 'Artists added', release: 'Releases added', media_link: 'Media links', film: 'Films added' };
    return names[path.split('/')[2]] || `Contributed ${what}s`;
  }
  if (kind === 'votes') return 'Votes and comments';
  if (kind === 'vote-history') {
    if (path.includes('descriptor')) return 'Descriptor votes';
    if (path.includes('genre')) return 'Genre votes';
    return 'Vote history';
  }
  if (kind === 'queue') {
    if (path.includes('imaq')) return 'Images';
    return 'Corrections';
  }
  if (kind === 'comments') return 'Comment history';
  if (heading) return heading.textContent.trim();
  if (crumb) return crumb.textContent.trim();
  return document.title.replace(/\s*-\s*Rate Your Music\s*$/, '');
}

function contribUser(content) {
  const params = new URLSearchParams(location.search);
  const named = params.get('user') || params.get('user_req') || params.get('username');
  if (named) return named;
  const direct = content.querySelector(':scope > a.user');
  return direct ? direct.textContent.trim() : '';
}

function buildContribHead(kind, content) {
  const head = contribEl('div', 'rym-ext-ct-head');
  const titles = contribEl('div', 'rym-ext-ct-titles');
  titles.append(contribEl('h1', '', contribTitle(kind, content)));
  const user = contribUser(content);
  if (user) {
    const by = contribEl('p');
    const link = contribEl('a', '', user);
    link.href = `/~${encodeURIComponent(user)}`;
    by.append(link);
    titles.append(by);
  }
  head.append(titles);

  const heading = content.querySelector(':scope > h1, :scope > h2, :scope > h3');
  if (heading) heading.remove();
  const crumbWrap = content.querySelector('.ui_breadcrumb_frame')?.parentElement;
  if (crumbWrap && crumbWrap.parentElement === content) {
    const back = crumbWrap.querySelector('a.ui_breadcrumb_link');
    if (back) {
      const crumb = contribEl('a', 'rym-ext-ct-crumb', back.textContent.trim());
      crumb.href = back.getAttribute('href');
      titles.prepend(crumb);
    }
    crumbWrap.remove();
  }
  const direct = content.querySelector(':scope > a.user');
  if (direct) {
    const before = direct.previousSibling;
    if (before && before.nodeType === Node.TEXT_NODE) before.textContent = before.textContent.replace(/Submitted by\s*$/, '');
    direct.remove();
  }

  const anchor = content.querySelector(':scope > #content_total_cover') || content.firstElementChild;
  if (anchor) anchor.after(head);
  else content.prepend(head);

  const pager = content.querySelector('.navspan');
  if (pager) {
    let holder = pager;
    while (holder.parentElement && holder.parentElement !== content && holder.parentElement.textContent.trim() === pager.textContent.trim()) {
      holder = holder.parentElement;
    }
    head.append(pager);
    if (holder !== pager) holder.remove();
  }
  return head;
}

function contribDate(text) {
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!m) return '';
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function contribBadge(cell, entry) {
  const raw = cell.textContent.trim();
  cell.textContent = '';
  const badge = contribEl('span', `rym-ext-ct-badge rym-ext-ct-${entry[1]}`, entry[0]);
  badge.title = raw;
  cell.append(badge);
}

function contribHeaders(table, labels) {
  if (table.querySelector('th')) return;
  const row = document.createElement('tr');
  labels.forEach((label) => row.append(contribEl('th', '', label)));
  table.tBodies[0].prepend(row);
}

function hideEmptyContribColumns(table) {
  const rows = [...table.rows];
  const body = rows.filter((r) => !r.querySelector('th'));
  if (!body.length) return;
  const width = body[0].cells.length;
  if (body.some((r) => r.cells.length !== width)) return;
  for (let i = 0; i < width; i++) {
    const empty = body.every((r) => !r.cells[i].textContent.trim() && !r.cells[i].querySelector('img, input, a'));
    if (!empty) continue;
    rows.forEach((r) => { if (r.cells.length === width) r.cells[i].classList.add('rym-ext-ct-gone'); });
  }
  rows.forEach((r) => {
    [...r.cells].find((cell) => !cell.classList.contains('rym-ext-ct-gone'))?.classList.add('rym-ext-ct-lead');
  });
}

function polishContribTable(kind, table) {
  table.classList.add('rym-ext-ct-table');
  const rows = [...table.rows].filter((r) => !r.querySelector('th'));
  const width = rows[0]?.cells.length || 0;

  if (kind === 'history' && width === 10) {
    contribHeaders(table, ['', '', 'ID', 'Type', 'Scope', 'Submitter', 'Name', 'Votes', 'Status', 'Date']);
  } else if (kind === 'history' && width === 7) {
    contribHeaders(table, ['ID', 'Submitter', 'Name', 'Reference', 'Votes', 'Status', 'Date']);
  } else if (kind === 'votes' && width === 6) {
    contribHeaders(table, ['ID', 'Vote', 'Submitter', 'Status', 'Name', 'Date']);
  }
  [...table.querySelectorAll('th')].forEach((th, i) => {
    if (!th.textContent.trim() && kind === 'history') {
      const sample = rows.find((r) => r.cells[i]?.textContent.trim())?.cells[i].textContent.trim() || '';
      if (/^\d{4}-\d{2}-\d{2}/.test(sample)) th.textContent = 'Date';
      else if (/^\[/.test(sample)) th.textContent = 'Reference';
    }
    if (location.pathname.includes('descriptor') && th.textContent.trim() === 'Genre') th.textContent = 'Descriptor';
  });

  rows.forEach((row) => {
    row.style.removeProperty('background');
    [...row.cells].forEach((cell, i) => {
      const text = cell.textContent.trim();
      if (kind === 'votes' && width === 6 && i === 1 && RYM_EXT_CONTRIB_VOTE[text]) return contribBadge(cell, RYM_EXT_CONTRIB_VOTE[text]);
      if (kind === 'votes' && width === 6 && i === 3 && RYM_EXT_CONTRIB_STATUS[text]) return contribBadge(cell, RYM_EXT_CONTRIB_STATUS[text]);
      if (kind === 'history' && i === row.cells.length - 2 && RYM_EXT_CONTRIB_STATUS[text]) return contribBadge(cell, RYM_EXT_CONTRIB_STATUS[text]);
      if (kind === 'vote-history' && (i === 1 || i === 2)) {
        cell.style.removeProperty('background');
        const mark = text === '+' ? ['+', 'good'] : text === '-' ? ['−', 'bad'] : ['·', 'idle'];
        cell.textContent = '';
        cell.classList.add('rym-ext-ct-mark-cell');
        cell.append(contribEl('span', `rym-ext-ct-mark rym-ext-ct-${mark[1]}`, mark[0]));
        return;
      }
      if (cell.children.length) {
        const link = cell.querySelector(':scope > a');
        if (link && /^\d+$/.test(text)) cell.classList.add('rym-ext-ct-id');
        if (link && /\/set\?/.test(link.getAttribute('href') || '')) cell.classList.add('rym-ext-ct-action');
        return;
      }
      const date = contribDate(text);
      if (date) {
        cell.title = text;
        cell.textContent = date;
        cell.classList.add('rym-ext-ct-date');
      } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(text)) {
        cell.classList.add('rym-ext-ct-date');
      } else if (/^\[[A-Za-z]+\d+\]$/.test(text)) {
        cell.classList.add('rym-ext-ct-ref');
      } else if (/^\(.*\)$/.test(text)) {
        cell.textContent = text.slice(1, -1);
        cell.classList.add('rym-ext-ct-quiet');
      }
    });
    row.querySelectorAll('td').forEach((cell) => {
      if (/\d+% \|/.test(cell.textContent) || /^\d+ \| \d+/.test(cell.textContent.trim())) cell.classList.add('rym-ext-ct-tally');
    });
  });
  hideEmptyContribColumns(table);
  if (!rows.length) {
    table.after(contribEl('p', 'rym-ext-ct-empty', 'Nothing here yet.'));
  }
}

function polishContributedList(content) {
  const first = content.querySelector(':scope > a:not(.user)');
  if (!first) return;
  const list = contribEl('div', 'rym-ext-ct-list');
  first.before(list);
  let node = first;
  let row = null;
  const close = () => {
    if (!row) return;
    const ref = row.querySelector(':scope > .smallgray');
    const body = contribEl('span', 'rym-ext-ct-entry');
    [...row.childNodes].forEach((child) => { if (child !== ref) body.append(child); });
    row.prepend(body);
    if (ref) {
      ref.classList.add('rym-ext-ct-ref');
      ref.textContent = ref.textContent.trim().replace(/^\[|\]$/g, '');
    }
    row = null;
  };
  while (node) {
    const next = node.nextSibling;
    if (node.nodeType === Node.ELEMENT_NODE && (node.classList.contains('navspan') || node.classList.contains('clearfix') || node.tagName === 'DIV' || node.tagName === 'SCRIPT')) break;
    if (node.nodeName === 'BR') {
      close();
      node.remove();
    } else if (row || node.nodeType === Node.ELEMENT_NODE || node.textContent.trim()) {
      if (!row) {
        row = contribEl('div', 'rym-ext-ct-row');
        list.append(row);
      }
      row.append(node);
    }
    node = next;
  }
  close();
}

function polishContribNotes(content) {
  content.querySelectorAll('.minidoc').forEach((doc) => {
    if (!doc.textContent.trim()) return;
    const details = contribEl('details', 'rym-ext-ct-notes');
    details.append(contribEl('summary', '', 'Queue guidelines'));
    doc.before(details);
    details.append(doc);
    const holder = details.closest('table');
    if (holder) holder.classList.add('rym-ext-ct-layout');
  });
}

function polishContribTabs(container) {
  container.classList.add('rym-ext-ct-tabs');
  [...container.childNodes].forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE && /^[\s|/]*$/.test(n.textContent)) n.remove();
  });
}

function polishVoteHistorySummary(content, head) {
  const node = [...content.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && /Agree:/.test(n.textContent));
  if (!node) return;
  const summary = contribEl('div', 'rym-ext-ct-summary');
  [...node.textContent.matchAll(/(Agree|Disagree|Neutral):\s*([\d,]+)/g)].forEach(([, label, count]) => {
    const tone = label === 'Agree' ? 'good' : label === 'Disagree' ? 'bad' : 'idle';
    const item = contribEl('span', `rym-ext-ct-stat rym-ext-ct-${tone}`);
    item.append(contribEl('b', '', count), ` ${label.toLowerCase()}`);
    summary.append(item);
  });
  node.remove();
  head.querySelector('.rym-ext-ct-titles').append(summary);
}

function polishQueueRegion(region) {
  if (region.dataset.rymContrib === '1') return;
  region.dataset.rymContrib = '1';
  region.classList.add('rym-ext-ct-region');
  const status = region.querySelector('[id^="statusText"]');
  if (status) {
    const text = status.textContent;
    const tone = /approved/i.test(text) ? 'good' : /denied|rejected/i.test(text) ? 'bad' : /cancel/i.test(text) ? 'idle' : 'wait';
    region.classList.add(`rym-ext-ct-is-${tone}`);
  }
  const body = region.querySelector(':scope > .bubble_content');
  if (!body) return;
  const layout = body.querySelector(':scope > table.mbgen');
  if (!layout) return;
  layout.classList.add('rym-ext-ct-split');
  const [side, main] = layout.rows[0]?.cells || [];
  if (side) {
    side.classList.add('rym-ext-ct-side');
    let prev = null;
    [...side.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) return;
      if (node.nodeName === 'BR' && (!prev || prev.nodeName === 'BR' || prev.nodeName === 'DIV')) {
        node.remove();
        return;
      }
      if (node.nodeName === 'DIV' && prev?.nodeName === 'BR') prev.remove();
      prev = node;
    });
    if (prev?.nodeName === 'BR') prev.remove();
    const stats = [...side.querySelectorAll(':scope > div')].filter((d) => d.querySelector('a[href*="status="]'));
    if (stats.length) {
      const group = contribEl('div', 'rym-ext-ct-side-stats');
      stats[0].before(group);
      stats.forEach((s) => group.append(s));
    }
  }
  if (main) {
    main.classList.add('rym-ext-ct-main');
    const diff = main.querySelector('table.mbgen');
    if (diff) {
      diff.classList.add('rym-ext-ct-diff');
      diff.rows[0]?.classList.add('rym-ext-ct-diff-head');
      [...diff.rows].slice(1).forEach((row) => {
        const cells = [...row.cells];
        if (cells.length === 3) {
          const same = cells[1].textContent.trim() === cells[2].textContent.trim();
          row.classList.toggle('rym-ext-ct-changed', !same);
        } else if (cells.length === 2 && !cells[1].textContent.trim() && !cells[1].querySelector('img')) {
          row.classList.add('rym-ext-ct-gone');
        }
      });
    }
  }
}

function polishContribQueue(content) {
  const filters = content.querySelector('form[name="filters"]');
  if (filters) {
    const bar = filters.parentElement.parentElement;
    bar.classList.add('rym-ext-ct-filterbar');
    [...bar.children].forEach((child) => {
      if (child.querySelector(':scope > a.btn')) polishContribTabs(child);
      else child.classList.add('rym-ext-ct-filters');
    });
  }
  content.querySelectorAll(':scope > [id^="region"]').forEach(polishQueueRegion);
}

function polishContribDetails(content) {
  const nav = content.querySelector(':scope > div[style*="width:500px"]');
  if (nav) nav.classList.add('rym-ext-ct-stepper');
  const top = content.querySelector(':scope > div > h4');
  if (top) {
    const wrap = top.parentElement;
    wrap.classList.add('rym-ext-ct-detail-head');
    const tabs = contribEl('div');
    let node = top.nextSibling;
    while (node) {
      const next = node.nextSibling;
      if (node.nodeName === 'BR') node.remove();
      else tabs.append(node);
      node = next;
    }
    wrap.append(tabs);
    polishContribTabs(tabs);
  }
  content.querySelectorAll('table.mbgen').forEach((table) => {
    table.classList.add(table.querySelector('[class^="commentheader"]') ? 'rym-ext-ct-comment' : 'rym-ext-ct-table');
    table.querySelectorAll('tr[style]').forEach((row) => row.style.removeProperty('background'));
  });
}

function polishContributionsPage() {
  const kind = contribPageKind(location.pathname);
  const content = document.getElementById('content');
  if (!kind || !content) return;
  if (content.querySelector('.g-recaptcha, iframe[src*="recaptcha"], textarea[name="g-recaptcha-response"]') || /Confirm you are human/.test(content.textContent)) return;
  document.documentElement.classList.add('rym-ext-contrib-page', `rym-ext-contrib-${kind}`);
  if (content.dataset.rymContrib === '1') return;
  content.dataset.rymContrib = '1';

  if (kind === 'details') {
    polishContribDetails(content);
    return;
  }

  const head = buildContribHead(kind, content);
  polishContribNotes(content);

  if (kind === 'contributed') polishContributedList(content);
  if (kind === 'votes') {
    const tabs = [...content.querySelectorAll(':scope > div')].find((d) => d.querySelector(':scope > a.btn'));
    if (tabs) {
      polishContribTabs(tabs);
      const view = new URLSearchParams(location.search).get('view') || 'artist';
      tabs.querySelectorAll('a').forEach((a) => {
        if (new URL(a.href).searchParams.get('view') === view) a.classList.add('rym-ext-ct-on');
      });
      head.after(tabs);
    }
  }
  if (kind === 'vote-history') polishVoteHistorySummary(content, head);
  if (kind === 'queue') {
    polishContribQueue(content);
    new MutationObserver(() => {
      content.querySelectorAll(':scope > [id^="region"]').forEach(polishQueueRegion);
    }).observe(content, { childList: true });
  }
  if (kind !== 'queue') {
    content.querySelectorAll(':scope > table:is(.mbgen, .tblstandard)').forEach((table) => polishContribTable(kind, table));
  }
  content.querySelectorAll(':scope > br').forEach((br) => br.remove());
  content.querySelectorAll(':scope > table:not([class])').forEach((t) => {
    if (!t.textContent.trim() && !t.querySelector('input, img, a')) t.remove();
  });
}
