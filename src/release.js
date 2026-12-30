// ========================================
// Release Page DOM Manipulation Functions
// ========================================

// Move tracklist total duration to the release page header
function moveTracklistTotalToHeader() {
  try {
    if (typeof window.relocateTracklistTotalsToHeaders === 'function') {
      window.relocateTracklistTotalsToHeaders();
      return;
    }

    // Fallback logic in case the cleanup helper fails to load
    const tracklistTotal = document.querySelector('.tracklist_total');
    const releasePageHeader = document.querySelector('.section_tracklisting .release_page_header');

    if (tracklistTotal && releasePageHeader && !releasePageHeader.contains(tracklistTotal)) {
      releasePageHeader.appendChild(tracklistTotal);
      console.log('✅ Moved tracklist_total to release_page_header (fallback)');
    }
  } catch (error) {
    console.error('Error moving tracklist_total to header:', error);
  }
}

// Setup observer to handle dynamically loaded content
function setupReleasePageObserver() {
  try {
    const targetNode = document.body || document.documentElement;
    if (!targetNode) {
      console.error('Release page observer: no target node');
      return;
    }
    
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      setTimeout(() => {
        moveTracklistTotalToHeader();
        enhanceColorBarGlow();
        removeReleaseTouchCatalogGuidance();
        moveAddIssueToHeader();
        // Modernize Google Charts (rating distribution / trends) if present.
        if (typeof window.enhanceRatingCharts === 'function') {
          window.enhanceRatingCharts();
        }
        collapseReleaseIssues();
        scheduled = false;
      }, 100);
    });
    
    observer.observe(targetNode, { childList: true, subtree: true });
    
    // Run once on setup in case the table is already present
    enhanceColorBarGlow();
    removeReleaseTouchCatalogGuidance();
    if (typeof window.enhanceRatingCharts === 'function') {
      window.enhanceRatingCharts();
    }
    collapseReleaseIssues();
    console.log('Release page observer set up');
  } catch (error) {
    console.error('Error setting up release page observer:', error);
  }
}

// Issues stay closed until the header is opened.
function collapseReleaseIssues() {
  document.querySelectorAll('.section_issues').forEach((section) => {
    if (section.dataset.rymIssues === '1') return;
    const list = section.querySelector('.issues');
    const header = section.querySelector('.release_page_header');
    if (!list || !header) return;
    section.dataset.rymIssues = '1';
    list.classList.add('rym-ext-issues-collapsed');
    header.classList.add('rym-ext-issues-toggle');
    header.setAttribute('role', 'button');
    header.setAttribute('aria-expanded', 'false');
    header.addEventListener('click', (event) => {
      if (event.target.closest('a')) return;
      const open = list.classList.toggle('rym-ext-issues-collapsed') === false;
      header.classList.toggle('is-open', open);
      header.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
}
function removeReleaseTouchCatalogGuidance() {
  try {
    const el = document.getElementById('release_touch_catalog_guidance');
    if (el) el.remove();
  } catch (error) {
    console.error('Error removing release_touch_catalog_guidance:', error);
  }
}

// Move "Add issue" link to Issues section header
function moveAddIssueToHeader() {
  try {
    document.querySelectorAll('.section_issues.section_outer').forEach((section) => {
      const addIssueLink = section.querySelector('a[href*="/releases/ac?parent_id="]');
      const issuesHeader = section.querySelector('.release_page_header');
      if (!addIssueLink || !issuesHeader || issuesHeader.contains(addIssueLink)) return;
      const wrapper = addIssueLink.parentElement;
      wrapper.classList.add('rym-ext-add-issue');
      wrapper.removeAttribute('style');
      addIssueLink.removeAttribute('style');
      issuesHeader.appendChild(wrapper);
    });
  } catch (error) {
    console.error('Error moving Add issue link:', error);
  }
}

// Tag RYM's cover palette bars so CSS can draw them from a per-swatch variable.
// Inline swatch colors can't be used directly: body * forces color with !important.
function enhanceColorBarGlow() {
  try {
    document.querySelectorAll('table.color_bar').forEach((table) => {
      if (table.classList.contains('rym-ext-palette')) return;
      const cells = table.querySelectorAll('td');
      if (!cells.length) return;

      table.classList.add('rym-ext-palette');
      const stops = [];
      cells.forEach((cell, i) => {
        const hex = toHex(cell.style.backgroundColor || cell.getAttribute('bgcolor'));
        if (!hex) return;
        cell.style.setProperty('--swatch', hex);
        cell.dataset.hex = hex;
        // Each swatch holds solid over the middle 20% of its slot; the rest blends
        const at = (offset) => `${(((i + offset) / cells.length) * 100).toFixed(2)}%`;
        stops.push(`${hex} ${at(0.4)} ${at(0.6)}`);
      });
      if (stops.length) {
        table.style.setProperty('--palette-gradient', `linear-gradient(in oklab 90deg, ${stops.join(', ')})`);
      }
    });
  } catch (error) {
    console.error('Error enhancing color bar glow:', error);
  }
}

function toHex(color) {
  if (!color) return '';
  const rgb = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) {
    return '#' + rgb.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('');
  }
  const hex = color.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!hex) return '';
  const value = hex[1].length === 3 ? hex[1].replace(/./g, (c) => c + c) : hex[1];
  return '#' + value.toLowerCase();
}

