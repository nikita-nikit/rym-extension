// ========================================
// Profile Page Enhancements
// ========================================

// Function to move platform logos to the left of the username
function repositionPlatformLogos() {
  console.log("Repositioning platform logos...");
  
  // Find the profile name span
  const profileNameSpan = document.querySelector('#profilename');
  
  if (!profileNameSpan) {
    console.log("Profile name span not found");
    return;
  }
  
  // Get the parent container of the profile name
  const profileHeader = profileNameSpan.closest('.bubble_header.profile_header');
  
  if (!profileHeader) {
    console.log("Profile header not found");
    return;
  }
  
  // Find all platform logo links (Sonemic, Glitchwave, etc.)
  const platformLinks = [];
  
  // Find Sonemic logo
  const sonemicLink = document.querySelector('a[href*="~"][title*="View music profile"][href*="sonemic"]') ||
                      document.querySelector('a[href*="~"]:has(img[src*="sonemic"])') ||
                      document.querySelector('a[title*="View music profile"]:has(img[src*="sonemic"])');
  
  // Find Glitchwave logo
  const glitchwaveLink = document.querySelector('a:has(img[src*="glitchwave"])') ||
                         document.querySelector('img[src*="glitchwave"]')?.closest('a');
  
  // Find any other platform logos
  const otherPlatformLinks = document.querySelectorAll('a:has(img[src*="-64.png"]), a:has(img[style*="1.7em"])');
  
  if (sonemicLink) platformLinks.push(sonemicLink);
  if (glitchwaveLink) platformLinks.push(glitchwaveLink);
  
  // Add other platform links if they're not already included
  otherPlatformLinks.forEach(link => {
    if (!platformLinks.includes(link)) {
      platformLinks.push(link);
    }
  });
  
  if (platformLinks.length === 0) {
    console.log("No platform logos found");
    return;
  }
  
  // Check if we already have a username container
  let usernameContainer = profileNameSpan.parentNode;
  if (usernameContainer.tagName !== 'DIV' || !usernameContainer.style.display) {
    // Create a container for the username and logos
    usernameContainer = document.createElement('div');
    usernameContainer.style.display = 'flex';
    usernameContainer.style.alignItems = 'center';
    usernameContainer.style.justifyContent = 'flex-end';
    usernameContainer.style.marginBottom = '0px';
    usernameContainer.style.gap = '0px';
    usernameContainer.style.paddingRight = '5px';
    
    // Remove the profile name from its current location
    const originalParent = profileNameSpan.parentNode;
    originalParent.removeChild(profileNameSpan);
    
    // Add the username to the new container
    usernameContainer.appendChild(profileNameSpan);
    
    // Insert the container where the profile name was
    originalParent.appendChild(usernameContainer);
  }
  
  // Clone and add each platform logo to the left of the username
  platformLinks.forEach(link => {
    if (!link) return;
    
    // Clone the link to avoid breaking any existing functionality
    const clonedLink = link.cloneNode(true);
    
    // Add some styling to position it properly
    clonedLink.style.marginRight = '6px';
    clonedLink.style.display = 'inline-block';
    clonedLink.style.verticalAlign = 'middle';
    clonedLink.style.order = '-1'; // Place before username
    
    // Ensure the image inside has proper styling
    const img = clonedLink.querySelector('img');
    if (img) {
      img.style.width = '1.7em';
      img.style.height = '1.7em';
      img.style.marginLeft = '0';
      img.style.marginRight = '0';
    }
    
    // Insert the logo before the username
    usernameContainer.insertBefore(clonedLink, profileNameSpan);
    
    // Hide the original link if it's still visible
    if (link.parentNode) {
      link.style.display = 'none';
    }
  });
  
  console.log(`${platformLinks.length} platform logo(s) repositioned successfully!`);
}

/** Park member-since / username / logos on the left of the profile info bar */
function ensureProfileIdentityLeft() {
  const bar = document.querySelector(".bubble_header.profile_header");
  if (!bar || bar.querySelector(".rym-ext-profile-identity")) return;

  const identity = document.createElement("div");
  identity.className = "rym-ext-profile-identity";
  const keep = (n) =>
    n.nodeType === 1 &&
    (n.classList.contains("profile_listening_container") ||
      n.classList.contains("rym-ext-profile-identity"));

  [...bar.childNodes].forEach((n) => {
    if (keep(n)) return;
    if (n.nodeType === 3 && !String(n.textContent || "").trim()) return;
    identity.appendChild(n);
  });

  if (!identity.childNodes.length) return;
  bar.insertBefore(identity, bar.firstChild);
  parkSupporterBesideName();
}

/** Supporter ribbon sits on the name line instead of stacking above it. */
function parkSupporterBesideName() {
  const identity = document.querySelector('.rym-ext-profile-identity');
  const ribbon = identity?.querySelector('.ribbon_frame');
  const name = identity?.querySelector('#profilename');
  const row = name?.parentElement;
  if (!ribbon || !row || row === identity || row.contains(ribbon)) return;
  row.classList.add('rym-ext-profile-name-row');
  row.appendChild(ribbon);
}

// Function to add unique identifiers to profile elements for CSS styling
function addUniqueProfileIdentifiers() {
  console.log("Adding unique identifiers to profile elements...");
  
  // Find all elements with class "profilehii"
  const profileElements = document.querySelectorAll('.profilehii');
  
  profileElements.forEach((element, index) => {
    // Add unique identifier to the main profile div
    const uniqueId = `rym-ext-profile-${index + 1}`;
    element.classList.add('rym-ext-profile-container');
    element.setAttribute('data-rym-profile-id', uniqueId);
    element.id = uniqueId;
    
    // Add unique classes to child elements for granular styling
    const table = element.querySelector('table.mbgen');
    if (table) {
      table.classList.add('rym-ext-profile-table');
      
      // Add classes to table rows for specific styling
      const rows = table.querySelectorAll('tr');
      rows.forEach((row, rowIndex) => {
        switch(rowIndex) {
          case 0: // Username row
            row.classList.add('rym-ext-profile-username-row');
            break;
          case 1: // Age/Gender row
            row.classList.add('rym-ext-profile-demographics-row');
            break;
          case 2: // Location row
            row.classList.add('rym-ext-profile-location-row');
            break;
          case 3: // Links row
            row.classList.add('rym-ext-profile-links-row');
            break;
          default:
            row.classList.add(`rym-ext-profile-row-${rowIndex}`);
        }
        
        // Add classes to cells within each row
        const cells = row.querySelectorAll('td');
        cells.forEach((cell, cellIndex) => {
          cell.classList.add(`rym-ext-profile-cell-${cellIndex}`);
        });
      });
    }
    
    // Add classes to any links within the profile
    const links = element.querySelectorAll('a');
    links.forEach((link, linkIndex) => {
      link.classList.add('rym-ext-profile-link');
      link.classList.add(`rym-ext-profile-link-${linkIndex}`);
    });
    
    // Add class to rendered text spans
    const renderedTexts = element.querySelectorAll('.rendered_text');
    renderedTexts.forEach((span, spanIndex) => {
      span.classList.add('rym-ext-rendered-text');
      span.classList.add(`rym-ext-rendered-text-${spanIndex}`);
    });
    
    console.log(`Profile element ${index + 1} enhanced with unique identifiers:`, element);
  });
  
  // Find and enhance button rows (social action buttons)
  const buttonRows = document.querySelectorAll('tr:has(td#follow_user), tr:has(td[id*="block"]), tr:has(.btn.tool_btn)');
  buttonRows.forEach((row, index) => {
    // CRITICAL FIX: Skip rows containing profile_image - they are NOT button rows!
    const hasProfileImage = row.querySelector('#profile_image');
    if (hasProfileImage) {
      console.log(`⚠️ Skipping row ${index + 1} - contains profile_image, not a button row`);
      return;
    }
    
    row.classList.add('rym-ext-button-row');
    row.classList.add(`rym-ext-button-row-${index + 1}`);
    
    // Add classes to button cells
    const buttonCells = row.querySelectorAll('td');
    buttonCells.forEach((cell, cellIndex) => {
      cell.classList.add('rym-ext-button-cell');
      cell.classList.add(`rym-ext-button-cell-${cellIndex + 1}`);
      
      // Add classes to buttons within cells
      const buttons = cell.querySelectorAll('.btn, .tool_btn, a[title]');
      buttons.forEach((button, buttonIndex) => {
        button.classList.add('rym-ext-action-button');
        
        // Add specific classes based on button type
        if (cell.id === 'follow_user' || button.textContent.trim() === '+') {
          button.classList.add('rym-ext-follow-button');
        } else if (cell.id && cell.id.includes('block')) {
          button.classList.add('rym-ext-block-button');
        } else if (button.textContent.trim() === 'c') {
          button.classList.add('rym-ext-comment-button');
        } else if (button.textContent.trim() === 'pm') {
          button.classList.add('rym-ext-message-button');
        } else if (button.textContent.trim() === '♪') {
          button.classList.add('rym-ext-music-button');
        }
      });
    });
    
    console.log(`Button row ${index + 1} enhanced with unique identifiers:`, row);
  });
  
  console.log(`${profileElements.length} profile element(s) enhanced with unique identifiers!`);
  
  // Remove specific button cell elements
  removeUnwantedButtonCells();
}

// Function to remove unwanted button cell elements
function removeUnwantedButtonCells() {
  console.log("Checking for unwanted button cell elements...");
  
  let removedCount = 0;
  
  // Remove any elements with or_q_ownership class (Wishlist, etc.)
  const ownershipElements = document.querySelectorAll('.or_q_ownership, [class*="or_q_ownership"]');
  ownershipElements.forEach((element) => {
    console.log(`Removing or_q_ownership element:`, element);
    element.remove();
    removedCount++;
  });
  
  // Remove empty or near-empty button cells that only contain whitespace
  const buttonCells = document.querySelectorAll('.rym-ext-button-cell');
  
  console.log(`🔍 Checking button rows for empty cells... Found ${buttonCells.length} button cells to check`);
  
  buttonCells.forEach((cell) => {
    // CRITICAL FIX: Protect cells with profile_image ID
    if (cell.id === 'profile_image') {
      console.log('✅ Protecting button cell - contains profile_image');
      return;
    }
    
    // CRITICAL FIX: Protect cells with background images
    const styleAttr = (cell.getAttribute('style') || '').toLowerCase();
    if (styleAttr.includes('background-image')) {
      console.log('✅ Protecting button cell - has background-image');
      return;
    }
    
    // Check if cell is empty or only contains whitespace
    const textContent = cell.textContent.trim();
    const hasButtons = cell.querySelectorAll('.btn, .tool_btn, a[title], button').length > 0;
    const hasImages = cell.querySelectorAll('img').length > 0;
    const hasLinks = cell.querySelectorAll('a[href]').length > 0;
    
    // If cell has no text, no buttons, no images, and no meaningful links, remove it
    if (textContent.length === 0 && !hasButtons && !hasImages && !hasLinks) {
      console.log(`Removing empty button cell:`, cell);
      cell.remove();
      removedCount++;
    }
  });
  
  // Also remove empty table rows that might be left behind
  // CRITICAL FIX: Only select truly empty rows (tr:empty), not rows with styled TDs
  const emptyRows = document.querySelectorAll('tr:empty');
  
  console.log(`🔍 Checking for empty rows to remove... Found ${emptyRows.length} potentially empty rows (tr:empty)`);
  
  emptyRows.forEach((row, index) => {
    // CRITICAL FIX: Double-check for profile_image before removing
    const hasProfileImage = row.querySelector('#profile_image');
    if (hasProfileImage) {
      console.log(`⚠️ Skipping empty row ${index + 1} - contains profile_image`);
      return;
    }
    
    // CRITICAL FIX: Check for background images in cells
    const cells = row.querySelectorAll('td');
    const hasBackgroundImage = Array.from(cells).some(cell => {
      const styleAttr = (cell.getAttribute('style') || '').toLowerCase();
      return styleAttr.includes('background-image');
    });
    
    if (hasBackgroundImage) {
      console.log(`⚠️ Skipping row ${index + 1} - has background image`);
      return;
    }
    
    console.log(`Removing empty row ${index + 1}:`, row);
    row.remove();
  });
  
  console.log(`Removed ${removedCount} unwanted elements, ${ownershipElements.length} ownership elements, and ${emptyRows.length} empty rows`);
}

// Premium profile card: flatten nested boxes into identity + stats + soft footer
function enhancePremiumProfileCard() {
  const profileElements = document.querySelectorAll('.profilehii.rym-ext-profile-container');
  if (!profileElements.length) return;

  profileElements.forEach((element) => {
    if (element.dataset.rymPremiumEnhanced === '1') return;
    element.dataset.rymPremiumEnhanced = '1';
    element.classList.add('rym-ext-profile-premium');

    // Soft location pill: wrapper owns the chrome so old link styles can't clip the left radius
    const locationLink = element.querySelector(
      '.rym-ext-location-pill a, a.rym-ext-profile-link-0, .rym-ext-profile-location-row a[href*="/location/"]'
    );
    if (locationLink) {
      let pill = locationLink.closest('.rym-ext-location-pill');
      if (!pill) {
        pill = document.createElement('span');
        pill.className = 'rym-ext-location-pill';
        locationLink.parentNode.insertBefore(pill, locationLink);
        pill.appendChild(locationLink);
      }
      locationLink.className = 'rym-ext-location-pill-link';
      locationLink.removeAttribute('style');
    }

    // Drop RYM inline table width caps that clip the location pill
    const identityTable = element.querySelector('table.rym-ext-profile-table');
    if (identityTable) {
      identityTable.style.maxWidth = 'none';
      identityTable.style.minWidth = '0';
      identityTable.style.margin = '0';
    }

    const globe = element.querySelector('.icon_globe');
    if (globe) globe.remove();

    // Clean stray whitespace nodes in location cell
    const locCell = element.querySelector('.rym-ext-profile-location-row td');
    if (locCell) {
      [...locCell.childNodes].forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) {
          node.remove();
        }
      });
    }

    // Stats row removed: counts live on the music tab toolbar

    // Rebuild footer: text nav + inbox pill with count badge
    if (!element.querySelector('.rym-ext-premium-footer')) {
      const tables = element.querySelectorAll('table.mbgen');
      const actionsTable = tables.length > 1 ? tables[1] : null;
      if (!actionsTable) return;

      const inbox = actionsTable.querySelector('a[href*="/messages/inbox"]');
      const account = actionsTable.querySelector('a[href*="/account/account_edit"]');
      const photos = actionsTable.querySelector('a[href*="/images/all"]');
      const friends = actionsTable.querySelector('a[href*="/account/friends"]');
      const msgText = actionsTable.querySelector('.small')?.textContent || '';
      const countMatch = msgText.match(/(\d+)\s+messages/i);
      const count = countMatch ? countMatch[1] : null;

      const footer = document.createElement('div');
      footer.className = 'rym-ext-premium-footer';

      const nav = document.createElement('div');
      nav.className = 'rym-ext-premium-nav';
      [account, photos, friends].forEach((link) => {
        if (!link) return;
        link.classList.add('rym-ext-premium-nav-link');
        nav.appendChild(link);
      });
      footer.appendChild(nav);

      if (inbox) {
        inbox.classList.add('rym-ext-premium-inbox');
        if (count !== null && !inbox.querySelector('.rym-ext-inbox-badge')) {
          const badge = document.createElement('span');
          badge.className = 'rym-ext-inbox-badge';
          badge.textContent = count;
          inbox.appendChild(badge);
        }
        footer.appendChild(inbox);
      }

      // Hide leftover br/clear spacers before replacing actions table
      element.querySelectorAll(':scope > br, :scope > .clear').forEach((node) => node.remove());
      actionsTable.replaceWith(footer);
    }
  });
}

function collectPremiumProfileStats() {
  const defs = [
    { label: 'Ratings', hrefIncludes: '#musicrating' },
    { label: 'Track Ratings', hrefIncludes: '#musictrackratings' },
    { label: 'Reviews', hrefIncludes: '#musicreview' },
    { label: 'Wishlist', hrefIncludes: '#musicwanted' },
    { label: 'Collection', hrefIncludes: '#musicownership' },
  ];

  return defs
    .map((def) => {
      const anchor = document.querySelector(`a[href*="${def.hrefIncludes}"]`);
      if (!anchor) return null;
      const match = anchor.textContent.replace(/\s+/g, ' ').match(/(\d[\d,]*)/);
      if (!match) return null;
      return {
        label: def.label,
        value: match[1].replace(/,/g, ''),
        href: anchor.getAttribute('href') || def.hrefIncludes,
      };
    })
    .filter(Boolean);
}

// Avatar + profile info share one band; globe stays in the aside
function enhancePremiumProfileBand() {
  const profileImage = document.getElementById('profile_image');
  const profileCard = document.querySelector('.profilehii.rym-ext-profile-premium');
  if (!profileImage || !profileCard) return;

  const row = profileImage.closest('tr');
  if (!row || !row.contains(profileCard)) return;
  if (row.dataset.rymProfileBand === '1') return;
  row.dataset.rymProfileBand = '1';

  const table = row.closest('table');
  const bubble = table?.closest('.bubble_content');
  const cells = [...row.children];

  table?.classList.add('rym-ext-profile-band');
  row.classList.add('rym-ext-profile-band-row');
  bubble?.classList.add('rym-ext-profile-band-wrap');
  profileImage.classList.add('rym-ext-profile-band-avatar-cell');

  // Lift the photo into an inner media node so the TD can hold the band background
  if (!profileImage.querySelector('.rym-ext-profile-band-avatar-media')) {
    const media = document.createElement('div');
    media.className = 'rym-ext-profile-band-avatar-media rym-ext-profile-picture rym-ext-profile-band-avatar';

    const bgImage = profileImage.style.backgroundImage || getComputedStyle(profileImage).backgroundImage;
    if (bgImage && bgImage !== 'none') {
      media.style.backgroundImage = bgImage;
    }
    media.style.backgroundSize = 'cover';
    media.style.backgroundPosition = 'center';
    media.style.backgroundRepeat = 'no-repeat';
    media.title = profileImage.title || '';
    if (profileImage.getAttribute('onclick')) {
      media.setAttribute('onclick', profileImage.getAttribute('onclick'));
      media.style.cursor = 'pointer';
    }

    while (profileImage.firstChild) {
      media.appendChild(profileImage.firstChild);
    }
    profileImage.appendChild(media);
    profileImage.style.setProperty('background-image', 'none', 'important');
  }

  // Don't clamp avatar size — keep whatever dimensions RYM set inline
  profileImage.style.removeProperty('max-width');
  profileImage.style.removeProperty('max-height');
  profileImage.style.removeProperty('min-width');
  profileImage.style.removeProperty('min-height');

  if (cells[1]) cells[1].classList.add('rym-ext-profile-band-info-cell');
  // Side column keeps the globe; notifications are hoisted into the profile card
  if (cells[2]) {
    cells[2].classList.remove('rym-ext-profile-band-side-cell');
    cells[2].classList.add('rym-ext-profile-aside');
    // RYM sets inline margin-top on this TD — clear so globe top-aligns with avatar
    cells[2].style.marginTop = '0';
    cells[2].style.paddingTop = '0';
    const globe = cells[2].querySelector('.rym-music-globe-container');
    if (globe) {
      globe.style.marginTop = '0';
    }
  }
  promoteProfileAboutImage();
}

/** When the about blurb is a user image, paint it behind the info card. */
function promoteProfileAboutImage() {
  const img = document.querySelector('.profilehii .rendered_text img.wiki-image');
  if (!img || img.dataset.rymAboutBg === '1') return;
  const cell = img.closest('.rym-ext-profile-band-info-cell');
  const src = img.currentSrc || img.src;
  if (!cell || !src) return;
  cell.classList.add('rym-ext-profile-has-about-image');
  cell.style.setProperty(
    'background-image',
    `linear-gradient(100deg, rgba(8, 6, 10, 0.9) 0%, rgba(8, 6, 10, 0.55) 26%, rgba(8, 6, 10, 0.08) 58%), url("${src}")`,
    'important'
  );
  const frame = img.closest('div[style*="padding-bottom"]') || img.parentElement;
  frame?.classList.add('rym-ext-about-image-source');
  const row = img.closest('tr');
  if (row && !row.innerText.replace(/\s+/g, '')) {
    row.classList.add('rym-ext-about-image-source');
  }
  img.dataset.rymAboutBg = '1';
}

/** Ensure the profile card has a right-side actions cluster for hover pills */
function ensurePremiumFooterActions() {
  const card = document.querySelector('.profilehii.rym-ext-profile-premium');
  let footer = card?.querySelector('.rym-ext-premium-footer');
  if (!card) return null;

  if (!footer) {
    footer = document.createElement('div');
    footer.className = 'rym-ext-premium-footer';
    const nav = document.createElement('div');
    nav.className = 'rym-ext-premium-nav';
    footer.appendChild(nav);
    card.appendChild(footer);
  }

  let actions = footer.querySelector('.rym-ext-premium-footer-actions');
  if (!actions) {
    actions = document.createElement('div');
    actions.className = 'rym-ext-premium-footer-actions';
    const inbox = footer.querySelector('.rym-ext-premium-inbox');
    footer.appendChild(actions);
    if (inbox) actions.appendChild(inbox);
  }
  return actions;
}

/** Move notifications chip from under the globe into the profile card footer */
function hoistNotificationsIntoProfileCard() {
  const host = document.querySelector('.rym-ext-notifications-host');
  const actions = ensurePremiumFooterActions();
  if (!host || !actions) return;
  if (actions.contains(host)) {
    host.classList.add('rym-ext-notifications-in-card');
    return;
  }

  // Order: Inbox, then Notifications (Favorite artists is inserted ahead separately)
  const inbox = actions.querySelector('.rym-ext-premium-inbox');
  const fav = actions.querySelector('.rym-ext-fav-artists-host');
  if (inbox) {
    inbox.after(host);
  } else if (fav) {
    fav.after(host);
  } else {
    actions.appendChild(host);
  }
  host.classList.add('rym-ext-notifications-in-card');
}

function findFavoriteArtistsBubble() {
  const header = [...document.querySelectorAll('.bubble_header')].find((h) =>
    /^favorite artists$/i.test((h.textContent || '').replace(/\s+/g, ' ').trim())
  );
  if (!header) return null;
  const content = header.nextElementSibling;
  if (!content || !content.classList.contains('bubble_content')) return null;
  return { header, content };
}

/** Walk RYM favorite-artists markup into labeled groups of artist links */
function parseFavoriteArtistGroups(root) {
  const groups = [{ label: null, items: [] }];
  let group = groups[0];
  let breakRun = 0;

  const flushNote = (text) => {
    const note = (text || '').replace(/^[\s,|/]+|[\s,|/]+$/g, '').trim();
    if (!note) return;
    const last = group.items[group.items.length - 1];
    if (last) {
      last.note = `${last.note || ''}${last.note ? ' ' : ''}${note}`.trim();
    }
  };

  const startGroup = (label) => {
    const clean = (label || '').replace(/:\s*$/, '').trim();
    if (group.items.length === 0 && !group.label) {
      group.label = clean || null;
      return;
    }
    group = { label: clean || null, items: [] };
    groups.push(group);
  };

  const walk = (node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const raw = child.textContent || '';
        const trimmed = raw.trim();
        if (!trimmed) return;
        if (breakRun >= 1 && /^.+:\s*$/.test(trimmed)) {
          startGroup(trimmed);
          breakRun = 0;
          return;
        }
        flushNote(raw);
        breakRun = 0;
        return;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return;

      if (child.tagName === 'BR') {
        breakRun += 1;
        return;
      }

      if (child.tagName === 'A' && (child.classList.contains('artist') || /\/artist\//.test(child.getAttribute('href') || ''))) {
        group.items.push({
          name: (child.textContent || '').trim(),
          href: child.getAttribute('href') || '#',
          title: child.getAttribute('title') || '',
          note: '',
        });
        breakRun = 0;
        return;
      }

      if (child.tagName === 'B' || child.tagName === 'STRONG') {
        const label = (child.textContent || '').trim();
        if (label) startGroup(label);
        breakRun = 0;
        return;
      }

      walk(child);
    });
  };

  walk(root);
  return groups.filter((g) => g.items.length > 0 || g.label);
}

/** Collapse the favorite-artists bubble into a profile-card hover pill */
function hoistFavoriteArtistsIntoProfileCard() {
  if (document.querySelector('.rym-ext-fav-artists-host')) return;

  const bubble = findFavoriteArtistsBubble();
  if (!bubble) return;

  const rendered =
    bubble.content.querySelector('.rendered_text') || bubble.content;
  const groups = parseFavoriteArtistGroups(rendered);
  const count = groups.reduce((n, g) => n + g.items.length, 0);
  if (!count) return;

  const actions = ensurePremiumFooterActions();
  if (!actions) return;

  const host = document.createElement('div');
  host.className = 'rym-ext-fav-artists-host';
  host.dataset.rymFavArtists = '1';

  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'rym-ext-fav-artists-pill';
  pill.setAttribute('aria-expanded', 'false');
  pill.setAttribute('aria-haspopup', 'true');
  pill.innerHTML =
    '<span class="rym-ext-fav-artists-pill-label">Favorite artists</span>' +
    `<span class="rym-ext-fav-artists-count">${count}</span>`;

  const panel = document.createElement('div');
  panel.className = 'rym-ext-fav-artists-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Favorite artists');

  const panelHead = document.createElement('div');
  panelHead.className = 'rym-ext-fav-artists-panel-head';
  panelHead.innerHTML =
    '<span class="rym-ext-fav-artists-panel-title">Favorite artists</span>' +
    `<span class="rym-ext-fav-artists-count">${count}</span>`;
  panel.appendChild(panelHead);

  const list = document.createElement('div');
  list.className = 'rym-ext-fav-artists-list';

  groups.forEach((g) => {
    if (g.label) {
      const label = document.createElement('div');
      label.className = 'rym-ext-fav-artists-group';
      label.textContent = g.label;
      list.appendChild(label);
    }
    g.items.forEach((item) => {
      const row = document.createElement('a');
      row.className = 'rym-ext-fav-artists-item';
      row.href = item.href;
      if (item.title) row.title = item.title;
      row.textContent = item.name;
      if (item.note) {
        const note = document.createElement('span');
        note.className = 'rym-ext-fav-artists-note';
        note.textContent = ` ${item.note}`;
        row.appendChild(note);
      }
      list.appendChild(row);
    });
  });

  panel.appendChild(list);
  host.appendChild(pill);
  host.appendChild(panel);

  let closeTimer = 0;
  const setOpen = (open) => {
    if (open) {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = 0;
      }
      host.classList.add('is-open');
      pill.setAttribute('aria-expanded', 'true');
      return;
    }
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      closeTimer = 0;
      if (host.matches(':hover') || host.contains(document.activeElement)) return;
      host.classList.remove('is-open');
      pill.setAttribute('aria-expanded', 'false');
    }, 140);
  };
  host.addEventListener('mouseenter', () => setOpen(true));
  host.addEventListener('mouseleave', () => setOpen(false));
  host.addEventListener('focusin', () => setOpen(true));
  host.addEventListener('focusout', (event) => {
    if (!host.contains(event.relatedTarget)) setOpen(false);
  });

  // Prefer leading the actions cluster: Favorite artists → Inbox → Notifications
  actions.insertBefore(host, actions.firstChild);

  bubble.header.classList.add('rym-ext-fav-artists-src-hidden');
  bubble.content.classList.add('rym-ext-fav-artists-src-hidden');
}

// Modernize the profile notifications panel (#allNotifications)
function enhanceNotificationsPanel() {
  const panel = document.getElementById('allNotifications');
  if (!panel || panel.dataset.rymNotificationsEnhanced === '1') return;
  panel.dataset.rymNotificationsEnhanced = '1';
  panel.classList.add('rym-ext-notifications');

  // Drop RYM inline height so CSS can collapse/expand on hover
  panel.style.removeProperty('height');
  panel.style.removeProperty('overflow');
  panel.style.removeProperty('border');

  // Host keeps layout space while the panel pops out on hover
  if (!panel.parentElement?.classList.contains('rym-ext-notifications-host')) {
    const host = document.createElement('div');
    host.className = 'rym-ext-notifications-host';
    panel.parentNode.insertBefore(host, panel);
    host.appendChild(panel);
  }

  const host = panel.parentElement;
  let closeTimer = 0;
  const setExpanded = (expanded) => {
    if (expanded) {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = 0;
      }
      host.classList.add('is-open');
      panel.classList.add('is-open');
      return;
    }
    if (closeTimer) clearTimeout(closeTimer);
    // Small delay so moving into the overflowing dropdown doesn't collapse it
    closeTimer = window.setTimeout(() => {
      closeTimer = 0;
      if (host.matches(':hover') || host.contains(document.activeElement)) return;
      host.classList.remove('is-open');
      panel.classList.remove('is-open');
    }, 160);
  };
  if (!host.dataset.rymNotifyHoverBound) {
    host.dataset.rymNotifyHoverBound = '1';
    host.addEventListener('mouseenter', () => setExpanded(true));
    host.addEventListener('mouseleave', () => setExpanded(false));
    panel.addEventListener('focusin', () => setExpanded(true));
    panel.addEventListener('focusout', (event) => {
      if (!host.contains(event.relatedTarget)) setExpanded(false);
    });
  }

  const table = panel.querySelector('table.mbgen');
  if (table) table.classList.add('rym-ext-notifications-table');

  // Header row → clean title + count + clear action
  const headerCell = panel.querySelector('tr:first-child td');
  if (headerCell && !headerCell.classList.contains('rym-ext-notifications-header')) {
    const clearLink = headerCell.querySelector('a[href*="dismissAll"]');
    const count = panel.querySelectorAll('tr.notification').length;
    headerCell.classList.add('rym-ext-notifications-header');
    headerCell.innerHTML = '';

    const titleWrap = document.createElement('span');
    titleWrap.className = 'rym-ext-notifications-title-wrap';

    const title = document.createElement('span');
    title.className = 'rym-ext-notifications-title';
    title.textContent = 'Notifications';
    title.setAttribute('aria-label', 'Notifications');
    // Title casing matches Inbox pill; CSS uppercases only when expanded
    titleWrap.appendChild(title);

    if (count > 0) {
      const badge = document.createElement('span');
      badge.className = 'rym-ext-notifications-count';
      badge.textContent = String(count);
      titleWrap.appendChild(badge);
    }
    headerCell.appendChild(titleWrap);

    if (clearLink) {
      clearLink.classList.add('rym-ext-notifications-clear');
      clearLink.textContent = 'Clear all';
      headerCell.appendChild(clearLink);
    }
  }

  // Each notification → body + meta (time + dismiss)
  panel.querySelectorAll('tr.notification').forEach((row) => {
    if (row.dataset.rymNotificationEnhanced === '1') return;
    row.dataset.rymNotificationEnhanced = '1';
    row.classList.add('rym-ext-notification');

    const cell = row.querySelector('td');
    if (!cell) return;

    const dismiss = cell.querySelector('a[href*="dismissNotification"]');
    const timeEl = cell.querySelector('.smallgray');
    let timeText = (timeEl?.textContent || '').replace(/[|]/g, '').trim();
    // Shorten "07/17/2026 15:15 GMT" → "Jul 17"
    const m = timeText.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) {
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const month = months[Math.max(0, parseInt(m[1], 10) - 1)] || m[1];
      timeText = `${month} ${parseInt(m[2], 10)}`;
    }

    // Remove dismiss + timestamp nodes, then strip leading breaks
    dismiss?.remove();
    timeEl?.remove();
    while (cell.firstChild && (
      (cell.firstChild.nodeType === Node.ELEMENT_NODE && cell.firstChild.tagName === 'BR') ||
      (cell.firstChild.nodeType === Node.TEXT_NODE && !cell.firstChild.textContent.trim())
    )) {
      cell.removeChild(cell.firstChild);
    }

    const body = document.createElement('div');
    body.className = 'rym-ext-notification-body';
    while (cell.firstChild) body.appendChild(cell.firstChild);

    // Mute connective copy between user / target links
    body.childNodes.forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      const text = node.textContent || '';
      if (!/[a-z]/i.test(text)) return;
      const cleaned = text.replace(/^\s*\.\s*$/, '').replace(/\s+/g, ' ');
      if (!/[a-z]/i.test(cleaned)) {
        node.textContent = '';
        return;
      }
      const action = document.createElement('span');
      action.className = 'rym-ext-notification-action';
      action.textContent = cleaned.trim();
      node.replaceWith(document.createTextNode(' '), action, document.createTextNode(' '));
    });
    // Drop trailing lone periods after album links
    body.querySelectorAll('a').forEach((link) => {
      const next = link.nextSibling;
      if (next?.nodeType === Node.TEXT_NODE) {
        next.textContent = (next.textContent || '').replace(/^\s*\.\s*$/, '');
      }
    });

    const meta = document.createElement('div');
    meta.className = 'rym-ext-notification-meta';

    const time = document.createElement('span');
    time.className = 'rym-ext-notification-time';
    time.textContent = timeText;
    meta.appendChild(time);

    cell.appendChild(body);
    cell.appendChild(meta);

    if (dismiss) {
      dismiss.classList.add('rym-ext-notification-dismiss');
      dismiss.textContent = '\u00d7';
      dismiss.setAttribute('aria-label', 'Dismiss notification');
      cell.appendChild(dismiss);
    }
  });

  hoistNotificationsIntoProfileCard();
}

// ── Taste snapshot + last-rated ticker (replaces the duplicate toolbar tabs) ──

function parseRatingDistribution() {
  const pane = document.getElementById('musicrating');
  if (!pane) return null;
  const buckets = [];
  pane.querySelectorAll('tr').forEach((tr) => {
    const link = tr.querySelector('a[href*="/collection/"]');
    const m = (link?.getAttribute('href') || '').match(/\/r(\d(?:\.\d)?)$/);
    if (!m) return;
    const value = parseFloat(m[1]);
    if (!value) return; // skip "Unrated" (r0.0)
    const count = parseInt((tr.querySelector('b')?.textContent || '0').replace(/,/g, ''), 10) || 0;
    buckets.push({ value, count, href: link.getAttribute('href') });
  });
  if (!buckets.length) return null;
  buckets.sort((a, b) => a.value - b.value);
  const total = buckets.reduce((n, b) => n + b.count, 0);
  if (!total) return null;
  const avg = buckets.reduce((n, b) => n + b.value * b.count, 0) / total;
  return { buckets, total, avg };
}

function formatStars(value) {
  const full = Math.floor(value);
  return '★'.repeat(full) + (value - full >= 0.5 ? '½' : '');
}

function relativeDay(dateText) {
  const d = new Date(dateText);
  if (Number.isNaN(d.getTime())) return dateText;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((today.getTime() - d.getTime()) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  if (days < 365) return `${Math.round(days / 30)} mo ago`;
  return `${Math.round(days / 365)} yr ago`;
}

/** Drop the raw rating id and set the score between the date and the title. */
function polishRecentRatings() {
  ['musicrecent', 'filmrecent'].forEach(polishRecentPane);
}

function polishRecentPane(id) {
  const pane = document.getElementById(id);
  if (!pane) return;

  pane.querySelectorAll('tr').forEach((row) => {
    if (row.dataset.rymRecentPolish === '2') return;
    if (!row.querySelector('.or_q_thumb_album, .or_q_rating_date_d')) return;
    const artist = row.querySelector('.or_q_albumartist');
    const idCell = row.querySelector('.or_q_rating_date_s');
    if (!artist) {
      row.dataset.rymRecentPolish = '2';
      return;
    }

    let mark = row.querySelector('.rym-ext-recent-stars');
    if (!mark && idCell) {
      const star = idCell.querySelector('img[alt*="star"]');
      const value = parseFloat(star?.getAttribute('alt') || '');
      if (value) {
        mark = document.createElement('span');
        mark.className = 'rym-ext-recent-stars';
        mark.style.setProperty('--rym-stars', String(value));
        mark.setAttribute('aria-label', star.getAttribute('alt') || '');
      }
    }
    if (idCell) idCell.remove();

    if (mark) {
      let copy = artist.querySelector(':scope > .rym-ext-recent-copy');
      if (!copy) {
        copy = document.createElement('div');
        copy.className = 'rym-ext-recent-copy';
        while (artist.firstChild) copy.appendChild(artist.firstChild);
        artist.appendChild(copy);
      }
      artist.insertBefore(mark, copy);
    }
    row.dataset.rymRecentPolish = '2';
  });

  pane.classList.add('rym-ext-recent-polished');
  if (pane.dataset.rymRecentWatch === '1') return;
  pane.dataset.rymRecentWatch = '1';
  const observer = new MutationObserver(() => polishRecentPane(id));
  observer.observe(pane, { childList: true, subtree: true });
}

/** Replace the sprite stars in the rating distribution with the gold marks. */
function polishRatingDistribution() {
  ['musicrating', 'filmrating'].forEach((id) => {
    const pane = document.getElementById(id);
    if (!pane) return;
    pane.querySelectorAll('tr:first-child > td[colspan]').forEach((cell) => {
      cell.colSpan = 4;
    });
    pane.querySelectorAll('tr > td:last-child img[alt*="stars"]').forEach((img) => {
      const value = parseFloat(img.getAttribute('alt') || '');
      if (!value) return;
      const mark = document.createElement('span');
      mark.className = 'rym-ext-dist-stars';
      mark.style.setProperty('--rym-stars', String(value));
      mark.setAttribute('aria-label', img.getAttribute('alt') || '');
      img.replaceWith(mark);
    });
    snugRatingCounts(pane);
    fillRatingCoverStrips(pane);
    if (pane.dataset.rymDistWatch === '1') return;
    pane.dataset.rymDistWatch = '1';
    const observer = new MutationObserver(() => polishRatingDistribution());
    observer.observe(pane, { childList: true, subtree: true });
  });
  bindRatingCoverTabs();
}

const ratingCoverCache = new Map();
const ratingCoverQueue = [];
let ratingCoverActive = 0;

function bindRatingCoverTabs() {
  if (window.__rymRatingCoversBound) return;
  window.__rymRatingCoversBound = true;
  [
    ['btnmusicrating', 'musicrating'],
    ['btnfilmrating', 'filmrating'],
  ].forEach(([buttonId, paneId]) => {
    document.getElementById(buttonId)?.addEventListener('click', () => {
      ratingCoverStrikes = 0;
      setTimeout(() => {
        const pane = document.getElementById(paneId);
        snugRatingCounts(pane);
        fillRatingCoverStrips(pane);
      }, 80);
    });
  });
  bindRatingCoverResize();
}

/** Swap the long Unrated label for a dash that fits the score column. */
function markUnratedScores(pane) {
  pane.querySelectorAll('a.medium[href$="/r0.0"]').forEach((link) => {
    if (link.dataset.rymUnrated === '1') return;
    link.dataset.rymUnrated = '1';
    link.classList.add('rym-ext-unrated-mark');
    link.textContent = '\u2013';
    link.setAttribute('aria-label', 'Unrated');
    link.title = 'Unrated';
  });
}

/** Drop the raw colons in the ownership summary so the labels can sit quietly. */
function polishOwnership() {
  ['musicownership', 'filmownership'].forEach((id) => {
    const pane = document.getElementById(id);
    if (!pane || pane.dataset.rymOwn === '1') return;
    pane.querySelectorAll('br').forEach((br) => br.remove());
    pane.querySelectorAll('td, .ookii').forEach((el) => {
      [...el.childNodes].forEach((node) => {
        if (node.nodeType !== 3) return;
        const text = node.textContent.replace(/:/g, '').replace(/\s+/g, ' ').trim();
        if (!text) node.remove();
        else node.textContent = text;
      });
    });
    pane.dataset.rymOwn = '1';
  });
}

/** Wishlist is one count. Drop the colon and the word "items" so it can match collection. */
function polishWishlist() {
  ['musicwanted', 'filmwanted'].forEach((id) => {
    const pane = document.getElementById(id);
    if (!pane || pane.dataset.rymWish === '1') return;
    const ookii = pane.querySelector('.ookii');
    const link = ookii?.querySelector('a');
    if (!ookii || !link) return;
    const count = (link.textContent.match(/(\d[\d,]*)/) || [])[1];
    [...ookii.childNodes].forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      const text = node.textContent.replace(/:/g, '').replace(/\s+/g, ' ').trim();
      if (!text) node.remove();
      else node.textContent = text;
    });
    if (count) link.textContent = count.replace(/,/g, '');
    pane.dataset.rymWish = '1';
  });
}

/** Turn the loose tag cloud into a short row of chips. */
function polishTags() {
  ['musictag', 'filmtag'].forEach((id) => {
    const pane = document.getElementById(id);
    if (!pane || pane.dataset.rymTags === '1') return;
    const links = [...pane.querySelectorAll('a[class^="tag"]')];
    if (!links.length) {
      if (pane.textContent.trim()) return;
      const empty = document.createElement('p');
      empty.className = 'rym-ext-tag-empty';
      empty.textContent = 'No tags yet';
      pane.appendChild(empty);
      pane.dataset.rymTags = '1';
      return;
    }
    const row = document.createElement('div');
    row.className = 'rym-ext-tag-row';
    links.forEach((link) => {
      const count = link.nextElementSibling?.classList?.contains('tagcount')
        ? link.nextElementSibling
        : null;
      const chip = document.createElement('a');
      chip.className = 'rym-ext-tag';
      chip.href = link.getAttribute('href') || '#';
      const name = document.createElement('span');
      name.textContent = link.textContent.trim();
      chip.appendChild(name);
      if (count) {
        const n = document.createElement('span');
        n.className = 'rym-ext-tag-count';
        n.textContent = count.textContent.replace(/[()\s]/g, '');
        chip.appendChild(n);
        count.remove();
      }
      row.appendChild(chip);
      link.remove();
    });
    [...pane.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) node.remove();
    });
    pane.appendChild(row);
    pane.dataset.rymTags = '1';
  });
}

/** Genre cloud: wider size range, accent on the favourites, and a shuffle. */
function polishGenreCloud() {
  const pane = document.getElementById('musicgenres');
  if (!pane || pane.dataset.rymCloudWatch === '1') return;
  pane.dataset.rymCloudWatch = '1';
  const build = () => {
    if (pane.querySelector('.rym-ext-cloud')) return;
    const items = [...pane.querySelectorAll(':scope > .cloud_item')];
    if (!items.length) return;
    const sizes = items.map((item) => parseFloat(item.style.fontSize) || 13);
    const min = Math.min(...sizes);
    const max = Math.max(...sizes);
    const span = Math.max(1, max - min);

    const bar = document.createElement('div');
    bar.className = 'rym-ext-cloud-bar';
    const label = document.createElement('span');
    label.className = 'rym-ext-cloud-label';
    label.textContent = `${items.length} genres`;
    const actions = document.createElement('div');
    actions.className = 'rym-ext-cloud-actions';
    bar.append(label, actions);

    const cloud = document.createElement('div');
    cloud.className = 'rym-ext-cloud';
    const entries = items.map((item, index) => {
      const weight = (sizes[index] - min) / span;
      item.style.setProperty('--rym-ext-cloud-w', weight.toFixed(3));
      item.style.setProperty('--rym-ext-cloud-size', `${(12 + weight ** 1.25 * 22).toFixed(1)}px`);
      item.style.setProperty('--rym-ext-cloud-tilt', `${((index * 37) % 9 - 4) * 0.8}deg`);
      item.classList.toggle('rym-ext-cloud-top', weight >= 0.6);
      cloud.appendChild(item);
      return { item, size: sizes[index], index };
    });
    [...pane.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE || node.nodeName === 'BR') node.remove();
    });
    pane.prepend(bar, cloud);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reorder = (next) => {
      const before = new Map(entries.map(({ item }) => [item, item.getBoundingClientRect()]));
      next.forEach(({ item }) => cloud.appendChild(item));
      if (reduced.matches) return;
      next.forEach(({ item }, i) => {
        const from = before.get(item);
        const to = item.getBoundingClientRect();
        item.getAnimations().forEach((a) => a.cancel());
        item.animate(
          [
            { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)`, opacity: 0.6 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 520, delay: (i % 12) * 12, easing: 'cubic-bezier(0.22, 1.2, 0.36, 1)', fill: 'backwards' },
        );
      });
    };

    const modes = [
      ['A–Z', () => entries.slice()],
      ['Top genres', () => entries.slice().sort((a, b) => b.size - a.size || a.index - b.index)],
      ['Shuffle', () => {
        const next = entries.slice();
        for (let i = next.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [next[i], next[j]] = [next[j], next[i]];
        }
        return next;
      }],
    ];
    modes.forEach(([name, order], i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rym-ext-cloud-mode';
      button.textContent = name;
      button.setAttribute('aria-pressed', String(i === 0));
      button.addEventListener('click', () => {
        actions.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
        reorder(order());
      });
      actions.appendChild(button);
    });
  };
  build();
  new MutationObserver(build).observe(pane, { childList: true });
}

/** The track-ratings tab is a featured release card. Replace its sprite stars. */
function polishTrackRatings() {
  const pane = document.getElementById('musictrackratings');
  if (!pane) return;
  pane.querySelectorAll('.page_review_feature_rating img[alt*="star"]').forEach((img) => {
    const value = parseFloat(img.getAttribute('alt') || img.getAttribute('title') || '');
    if (!value) return;
    const mark = document.createElement('span');
    mark.className = 'rym-ext-track-stars';
    mark.style.setProperty('--rym-stars', String(value));
    mark.setAttribute('aria-label', img.getAttribute('alt') || '');
    img.replaceWith(mark);
  });
  sizeTrackCover(pane);
  if (pane.dataset.rymTrackWatch === '1') return;
  pane.dataset.rymTrackWatch = '1';
  document.getElementById('btnmusictrackratings')?.addEventListener('click', () => {
    setTimeout(() => sizeTrackCover(pane), 60);
  });
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => sizeTrackCover(pane));
    observer.observe(pane);
  }
  const observer = new MutationObserver(() => polishTrackRatings());
  observer.observe(pane, { childList: true, subtree: true });
}

/** Match the cover to the review text, without letting the two stretch each other. */
function sizeTrackCover(pane) {
  if (!pane || pane.offsetWidth === 0 || pane.dataset.rymCoverSizing === '1') return;
  const art = pane.querySelector('.page_feature_art');
  const main = pane.querySelector('.page_feature_main');
  const blocks = [
    pane.querySelector('.page_feature_main_inner .page_feature_main_info'),
    pane.querySelector('.page_feature_review'),
    pane.querySelector('.page_features_secondary_metadata'),
  ].filter(Boolean);
  if (!art || !main || !blocks.length) return;
  const rowGap = parseFloat(getComputedStyle(main).rowGap) || 0;
  const textH = Math.round(
    blocks.reduce((sum, el) => sum + el.offsetHeight, 0) + rowGap * (blocks.length - 1),
  );
  const cap = Math.min(400, Math.round(main.clientWidth * 0.42));
  const size = Math.max(200, Math.min(textH, cap));
  if (Math.abs(art.offsetWidth - size) < 8) return;
  pane.dataset.rymCoverSizing = '1';
  art.style.setProperty('width', `${size}px`, 'important');
  art.style.setProperty('height', `${size}px`, 'important');
  pane.dataset.rymCoverSizing = '';
}

/** Reviews share the featured-release card, plus a film list with its own markup. */
function polishReviews() {
  ['musicreview', 'filmreview'].forEach((id) => {
    const pane = document.getElementById(id);
    if (!pane) return;
    pane.querySelectorAll('img[alt*="star"]').forEach((img) => {
      const value = parseFloat(img.getAttribute('alt') || img.getAttribute('title') || '');
      if (!value) return;
      const mark = document.createElement('span');
      mark.className = 'rym-ext-track-stars';
      mark.style.setProperty('--rym-stars', String(value));
      mark.setAttribute('aria-label', img.getAttribute('alt') || '');
      img.replaceWith(mark);
    });
    if (id === 'filmreview') pane.querySelectorAll('.rsummaryframe').forEach(polishFilmProfileReview);
    if (pane.querySelector('.page_feature_art')) sizeTrackCover(pane);
    if (pane.dataset.rymReviewWatch === '1') return;
    pane.dataset.rymReviewWatch = '1';
    const button = document.getElementById(id === 'musicreview' ? 'btnmusicreview' : 'btnfilmreview');
    button?.addEventListener('click', () => {
      setTimeout(() => {
        polishReviews();
        sizeTrackCover(pane);
      }, 60);
    });
    if (window.ResizeObserver && pane.querySelector('.page_feature_art')) {
      const resize = new ResizeObserver(() => sizeTrackCover(pane));
      resize.observe(pane);
    }
    const observer = new MutationObserver(() => polishReviews());
    observer.observe(pane, { childList: true, subtree: true });
  });
}

/** Profile film review: poster beside the title, rating and date, with the review text below. */
function polishFilmProfileReview(frame) {
  if (frame.dataset.rymFilmReview === '1') return;
  const row = frame.querySelector('table.mbgen tr');
  if (!row || row.cells.length !== 2) return;
  const [artCell, textCell] = row.cells;
  const title = artCell.querySelector('a.film');
  const body = textCell.querySelector(':scope > .rendered_text');
  if (!title || !body) return;
  frame.dataset.rymFilmReview = '1';

  const card = document.createElement('div');
  card.className = 'rym-ext-film-review';

  const image = artCell.querySelector('img');
  const poster = image && (image.closest('a') || image);
  if (poster) {
    poster.classList.add('rym-ext-film-review-poster');
    card.appendChild(poster);
  } else {
    card.classList.add('is-bare');
  }

  const main = document.createElement('div');
  main.className = 'rym-ext-film-review-main';
  title.classList.add('rym-ext-film-review-title');
  main.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'rym-ext-film-review-meta';
  const stars = textCell.querySelector(':scope > .rym-ext-track-stars, :scope > img[alt*="star"]');
  if (stars) meta.appendChild(stars);
  const byline = frame.querySelector(':scope > b:not(.rtop, .rbottom)');
  const date = byline && [...byline.querySelectorAll('a')].find((a) => !a.classList.contains('user'));
  if (date) {
    date.classList.add('rym-ext-film-review-date');
    date.textContent = date.textContent.trim().replace(/^@/, '');
    meta.appendChild(date);
  }
  if (meta.childElementCount) main.appendChild(meta);

  const text = document.createElement('div');
  text.className = 'rym-ext-film-review-body';
  [...textCell.childNodes].forEach((node) => {
    if (node.nodeName === 'BR') return;
    if (node.nodeType === Node.TEXT_NODE && /^\s*(Rated:)?\s*$/i.test(node.textContent)) return;
    text.appendChild(node);
  });
  main.appendChild(text);
  card.appendChild(main);
  frame.replaceChildren(card);
}

/** Keep every bar on the same line, with the count tucked between the score and the bar. */
function snugRatingCounts(pane) {
  if (!pane) return;
  markUnratedScores(pane);
  if (pane.offsetWidth === 0) return;
  const rows = [...pane.querySelectorAll('table.mbgen tr')].filter((row) => row.querySelector('.rating_pct'));
  let widestScore = 0;
  let widestCount = 0;
  const measured = [];
  rows.forEach((row) => {
    const label = row.querySelector('td:first-child a.medium');
    const count = row.querySelector('td:nth-child(2) b');
    if (!label || !count) return;
    const countW = count.getBoundingClientRect().width;
    widestCount = Math.max(widestCount, countW);
    if (label.dataset.rymUnrated === '1') {
      measured.push({ row, count, unrated: true });
      return;
    }
    const scoreW = label.getBoundingClientRect().width;
    widestScore = Math.max(widestScore, scoreW);
    measured.push({ row, scoreW, count, unrated: false });
  });
  if (!widestScore) return;
  const starMark = pane.querySelector('td:nth-child(4) .rym-ext-dist-stars');
  if (starMark) {
    const starCell = starMark.closest('td');
    const starStyle = getComputedStyle(starCell);
    const starPad = parseFloat(starStyle.paddingLeft) + parseFloat(starStyle.paddingRight);
    pane.style.setProperty('--rym-star-col', `${Math.ceil(starMark.getBoundingClientRect().width + starPad)}px`);
  }
  pane.style.setProperty('--rym-score-w', `${Math.ceil(widestScore)}px`);
  pane.style.setProperty('--rym-count-w', `${Math.ceil(widestCount)}px`);
  measured.forEach(({ row, scoreW, count, unrated }) => {
    const slack = unrated ? 0 : Math.max(0, Math.round(widestScore - scoreW));
    row.querySelector('td:nth-child(2)').style.marginLeft = slack ? `-${slack}px` : '0';
    count.style.position = '';
    count.style.left = '';
  });
}

/** One collection page per score, then repeat those sleeves until the gold is gone. */
function fillRatingCoverStrips(pane) {
  if (!pane || getComputedStyle(pane).display === 'none') return;
  if (ratingCoverStrikes >= RATING_COVER_MAX_STRIKES) return;
  const rows = [...pane.querySelectorAll('tr')].sort((a, b) => {
    const countOf = (row) => parseInt((row.querySelector('b')?.textContent || '0').replace(/,/g, ''), 10) || 0;
    return countOf(b) - countOf(a);
  });
  rows.forEach((row) => {
    const bar = row.querySelector('.rating_pct');
    if (!bar || bar.dataset.rymCovers === '1' || bar.dataset.rymCovers === 'pending') return;
    const count = parseInt((row.querySelector('b')?.textContent || '0').replace(/,/g, ''), 10) || 0;
    const link = row.querySelector('a.medium');
    if (!count || !link) return;
    bar.dataset.rymCovers = 'pending';
    let strip = bar.querySelector('.rym-ext-cover-strip');
    if (!strip) {
      bar.replaceChildren();
      strip = document.createElement('div');
      strip.className = 'rym-ext-cover-strip';
      bar.appendChild(strip);
    }
    const paneId = pane.id;
    enqueueRatingCoverRun(async () => {
      await waitForRatingBarWidth(bar);
      if (!strip.isConnected) return;
      const result = await loadRatingCovers(ratingPagePath(link.href, 1));
      if (!strip.isConnected) return;
      if (result.blocked) {
        delete bar.dataset.rymCovers;
        noteRatingCoverBlock(paneId);
        return;
      }
      ratingCoverStrikes = 0;
      ratingStripSources.set(strip, result.covers);
      topUpRatingStrip(bar, strip);
      watchRatingBar(bar, strip);
      if (result.covers.length || result.confirmedEmpty) bar.dataset.rymCovers = '1';
      else delete bar.dataset.rymCovers;
    });
  });
}

const RATING_COVER_PX = 28;
const ratingStripSources = new WeakMap();

function waitForRatingBarWidth(bar) {
  return new Promise((resolve) => {
    let frames = 0;
    const check = () => {
      frames += 1;
      if (bar.clientWidth >= RATING_COVER_PX || frames > 24) {
        resolve(bar.clientWidth);
        return;
      }
      requestAnimationFrame(check);
    };
    check();
  });
}

function topUpRatingStrip(bar, strip) {
  const unique = ratingStripSources.get(strip);
  if (!unique?.length || strip.dataset.rymTopping === '1') return;
  const target = Math.max(bar.clientWidth, 1);
  strip.dataset.rymTopping = '1';
  let guard = 0;
  if (!strip.children.length) appendRatingCovers(strip, [unique[0]]);
  while (guard < 160 && strip.scrollWidth < target + 4) {
    const before = strip.scrollWidth;
    appendRatingCovers(strip, [unique[strip.children.length % unique.length]]);
    guard += 1;
    if (strip.scrollWidth <= before) break;
  }
  delete strip.dataset.rymTopping;
}

function watchRatingBar(bar, strip) {
  if (bar.dataset.rymWatch === '1' || typeof ResizeObserver === 'undefined') return;
  bar.dataset.rymWatch = '1';
  const observer = new ResizeObserver(() => topUpRatingStrip(bar, strip));
  observer.observe(bar);
}

function bindRatingCoverResize() {
  if (window.__rymRatingCoverResize) return;
  window.__rymRatingCoverResize = true;
  let frame = 0;
  window.addEventListener('resize', () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      document.querySelectorAll('#musicrating .rating_pct, #filmrating .rating_pct').forEach((bar) => {
        const strip = bar.querySelector('.rym-ext-cover-strip');
        if (strip) topUpRatingStrip(bar, strip);
      });
    });
  });
}

function appendRatingCovers(strip, covers) {
  const fragment = document.createDocumentFragment();
  covers.forEach((cover) => {
    const anchor = document.createElement('a');
    anchor.href = cover.href;
    anchor.title = cover.title;
    const img = document.createElement('img');
    img.src = cover.src;
    img.alt = cover.title;
    anchor.appendChild(img);
    fragment.appendChild(anchor);
  });
  strip.appendChild(fragment);
}

function ratingPagePath(href, page) {
  let path = href;
  try {
    path = new URL(href, location.origin).pathname;
  } catch {
    path = href;
  }
  path = path.replace(/\/$/, '');
  return page <= 1 ? path : `${path}/${page}`;
}

function enqueueRatingCoverRun(run) {
  ratingCoverQueue.push(run);
  pumpRatingCoverQueue();
}

function pumpRatingCoverQueue() {
  if (ratingCoverActive || !ratingCoverQueue.length) return;
  const wait = Math.max(0, ratingCoverBlockedUntil - Date.now());
  if (wait > 0) {
    window.setTimeout(pumpRatingCoverQueue, wait + 40);
    return;
  }
  const run = ratingCoverQueue.shift();
  ratingCoverActive += 1;
  Promise.resolve()
    .then(run)
    .finally(() => {
      ratingCoverActive -= 1;
      window.setTimeout(pumpRatingCoverQueue, RATING_COVER_GAP_MS);
    });
}

const RATING_COVER_GAP_MS = 1600;
const RATING_COVER_MAX_STRIKES = 3;
let ratingCoverBlockedUntil = 0;
let ratingCoverStrikes = 0;
let ratingCoverRetryTimer = 0;

function noteRatingCoverBlock(paneId) {
  ratingCoverStrikes += 1;
  ratingCoverQueue.length = 0;
  document.querySelectorAll('.rating_pct[data-rym-covers="pending"]').forEach((bar) => {
    delete bar.dataset.rymCovers;
  });
  if (ratingCoverStrikes >= RATING_COVER_MAX_STRIKES) return;
  ratingCoverBlockedUntil = Date.now() + 15000 * ratingCoverStrikes;
  window.clearTimeout(ratingCoverRetryTimer);
  ratingCoverRetryTimer = window.setTimeout(() => {
    fillRatingCoverStrips(document.getElementById(paneId));
  }, 15000 * ratingCoverStrikes + 80);
}

function loadRatingCovers(href) {
  let key = href;
  try {
    key = new URL(href, location.origin).pathname;
  } catch {
    key = href;
  }
  if (ratingCoverCache.has(key)) return ratingCoverCache.get(key);
  const job = fetch(key, { credentials: 'same-origin', cache: 'no-store' })
    .then(async (res) => {
      const html = await res.text();
      if (!res.ok || ratingPageIsBlocked(html)) return { covers: [], next: '', blocked: true, confirmedEmpty: false };
      const parsed = parseRatingPage(html);
      const confirmedEmpty = parsed.covers.length === 0;
      return { ...parsed, blocked: false, confirmedEmpty };
    })
    .catch(() => ({ covers: [], next: '', blocked: true, confirmedEmpty: false }));
  const settled = job.then((result) => {
    if (result.blocked) ratingCoverCache.delete(key);
    return result;
  });
  ratingCoverCache.set(key, settled);
  return settled;
}

function ratingPageIsBlocked(html) {
  if (!html) return true;
  if (/security check required|g-recaptcha|class="captcha"|just a moment/i.test(html)) return true;
  return html.length < 20000 && !html.includes('or_q_thumb_album') && !html.includes('page_catalog_item');
}

function parseRatingPage(html) {
  if (!html) return { covers: [], next: '' };
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const covers = [];
  doc.querySelectorAll('td.or_q_thumb_album a').forEach((anchor) => {
    const img = anchor.querySelector('img');
    const src = img?.getAttribute('src') || '';
    if (!src || src.includes('/img/images/')) return;
    covers.push({
      href: anchor.getAttribute('href') || '',
      src: src.startsWith('//') ? `https:${src}` : src,
      title: img.getAttribute('alt') || img.getAttribute('title') || '',
    });
  });
  const arrow = [...doc.querySelectorAll('a')].find((anchor) => anchor.textContent.trim() === '>>');
  let next = '';
  const href = arrow?.getAttribute('href') || '';
  if (href && !href.includes('/release/')) {
    try {
      next = new URL(href, location.origin).pathname;
    } catch {
      next = '';
    }
  }
  return { covers, next };
}

function findLastRatedEntry() {
  const rows = [...document.querySelectorAll('#musicrecent tr[id^="page_catalog_item"]')];
  const rated = rows.find((tr) => tr.querySelector('img[alt*="stars"], .rym-ext-recent-stars')) || null;
  const row = rated || rows[0];
  if (!row) return null;
  const albumLink = row.querySelector('.or_q_albumartist i a, a.album');
  if (!albumLink) return null;
  const starsAlt = row.querySelector('img[alt*="stars"]')?.alt
    || row.querySelector('.rym-ext-recent-stars')?.getAttribute('aria-label')
    || '';
  const stars = parseFloat(starsAlt) || 0;
  const dateEl = row.querySelector('.date_element');
  const dateText = dateEl ? dateEl.innerText.replace(/\s+/g, ' ').trim() : '';
  return {
    artist: row.querySelector('a.artist')?.textContent.trim() || '',
    title: albumLink.textContent.trim(),
    href: albumLink.getAttribute('href'),
    stars,
    when: dateText ? relativeDay(dateText) : '',
  };
}

/** Top genres come from RYM's lazy genre cloud; font-size encodes frequency */
function loadTopGenres(strip) {
  const user = (location.pathname.match(/^\/~([^/?#]+)/) || [])[1];
  const genresBtn = document.getElementById('btnmusicgenres');
  const recentBtn = document.getElementById('btnmusicrecent');
  const pane = document.getElementById('musicgenres');
  if (!user || !genresBtn || !recentBtn || !pane) return;

  const renderFromCloud = () => {
    const items = [...pane.querySelectorAll('.cloud_item')]
      .map((el) => ({
        el,
        size: parseFloat(el.style.fontSize) || parseFloat(getComputedStyle(el).fontSize) || 0,
        link: el.querySelector('a.genre'),
      }))
      .filter((i) => i.link);
    if (!items.length) return false;
    items.sort((a, b) => b.size - a.size);
    const wrap = strip.querySelector('.rym-ext-taste-genres');
    if (!wrap) return true;
    wrap.textContent = '';
    items.slice(0, 6).forEach((i) => {
      const chip = document.createElement('a');
      chip.className = 'rym-ext-taste-chip';
      chip.href = i.link.getAttribute('href');
      chip.textContent = i.link.textContent.trim();
      wrap.appendChild(chip);
    });
    return true;
  };

  if (renderFromCloud()) return;

  // Trigger RYM's own loader while keeping the current pane visible
  document.body.classList.add('rym-ext-genre-prefetch');
  genresBtn.click();
  let tries = 0;
  const poll = window.setInterval(() => {
    tries += 1;
    if (renderFromCloud() || tries > 40) {
      window.clearInterval(poll);
      recentBtn.click();
      document.body.classList.remove('rym-ext-genre-prefetch');
    }
  }, 200);
}

function enhanceTasteSnapshot() {
  const card = document.querySelector('.profilehii.rym-ext-profile-premium');
  const anchor = card?.querySelector('table.rym-ext-profile-table');
  if (!card || !anchor || card.dataset.rymTasteStrip === '1') return;
  const dist = parseRatingDistribution();
  if (!dist) return;
  card.dataset.rymTasteStrip = '1';

  const taste = document.createElement('div');
  taste.className = 'rym-ext-card-taste';

  const strip = document.createElement('div');
  strip.className = 'rym-ext-taste-strip';

  const max = Math.max(...dist.buckets.map((b) => b.count), 1);
  const distEl = document.createElement('div');
  distEl.className = 'rym-ext-taste-dist';
  const bars = document.createElement('div');
  bars.className = 'rym-ext-taste-bars';
  dist.buckets.forEach((b) => {
    const bar = document.createElement('a');
    bar.className = 'rym-ext-taste-bar';
    bar.href = b.href;
    bar.title = `${b.value.toFixed(1)}★ · ${b.count.toLocaleString()}`;
    bar.style.setProperty('--h', `${Math.max(b.count ? 12 : 4, Math.round((b.count / max) * 100))}%`);
    bars.appendChild(bar);
  });
  const avg = document.createElement('div');
  avg.className = 'rym-ext-taste-avg';
  avg.innerHTML =
    `<span class="rym-ext-taste-avg-value">${dist.avg.toFixed(2)}</span>` +
    '<span class="rym-ext-taste-avg-label">avg</span>';
  distEl.append(bars, avg);

  const genres = document.createElement('div');
  genres.className = 'rym-ext-taste-genres';

  strip.append(distEl, genres);
  taste.appendChild(strip);

  const last = findLastRatedEntry();
  if (last) {
    const ticker = document.createElement('a');
    ticker.className = 'rym-ext-last-rated';
    ticker.href = last.href;
    ticker.innerHTML =
      '<span class="rym-ext-last-rated-label">Last rated</span>' +
      `<span class="rym-ext-last-rated-title"></span>` +
      (last.stars ? `<span class="rym-ext-last-rated-stars">${formatStars(last.stars)}</span>` : '') +
      (last.when ? `<span class="rym-ext-last-rated-when">· ${last.when}</span>` : '');
    ticker.querySelector('.rym-ext-last-rated-title').textContent =
      `${last.artist ? `${last.artist} – ` : ''}${last.title}`;
    taste.appendChild(ticker);
  }

  anchor.after(taste);
  loadTopGenres(strip);
}

function findOtherCommentsBubble() {
  const header = [...document.querySelectorAll('.bubble_header')].find((node) =>
    /^other comments$/i.test((node.textContent || '').replace(/\s+/g, ' ').trim())
  );
  if (!header) return null;
  const content = header.nextElementSibling;
  if (!content || !content.classList.contains('bubble_content')) return null;
  return { header, content };
}

/** Move the Other comments blurb into the profile card, under its own label. */
function hoistOtherCommentsIntoProfileCard() {
  const card = document.querySelector('.profilehii.rym-ext-profile-premium');
  if (!card || card.querySelector('.rym-ext-other-comments')) return;
  const bubble = findOtherCommentsBubble();
  if (!bubble) return;

  const body = [...bubble.content.children].find((node) => !node.classList.contains('clear'));
  const text = (body?.textContent || '').replace(/\s+/g, ' ').trim();
  if (!body || !text) return;

  const block = document.createElement('div');
  block.className = 'rym-ext-other-comments';
  const label = document.createElement('div');
  label.className = 'rym-ext-other-comments-label';
  label.textContent = 'Other comments';
  body.classList.add('rym-ext-other-comments-body');
  body.style.removeProperty('padding');
  block.append(label, body);

  const footer = card.querySelector('.rym-ext-premium-footer');
  if (footer) footer.before(block);
  else card.append(block);

  bubble.header.classList.add('rym-ext-other-comments-source');
  bubble.content.classList.add('rym-ext-other-comments-source');
  collapseLongOtherComments(block, body);
}

/** Three lines stay open. Anything taller previews, then expands in place. */
function collapseLongOtherComments(block, body) {
  const limit = 66;
  const apply = () => {
    if (block.querySelector('.rym-ext-other-comments-toggle')) return;
    if (body.scrollHeight <= limit) return;

    block.classList.add('is-collapsed');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'rym-ext-other-comments-toggle';
    toggle.textContent = 'Show all';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      const open = block.classList.toggle('is-open');
      block.classList.toggle('is-collapsed', !open);
      toggle.textContent = open ? 'Show less' : 'Show all';
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    block.append(toggle);
  };

  requestAnimationFrame(apply);
  body.querySelectorAll('img').forEach((img) => {
    if (!img.complete) img.addEventListener('load', () => requestAnimationFrame(apply), { once: true });
  });
}

// Park each section's search and tabs in its title bar, the way music already does.
function enhanceMusicControlsShell() {
  enhanceSectionControls('music');
  enhanceSectionControls('film');
}

function sectionHeader(sectionName) {
  const headerClass = `bubble_header_${sectionName}-title-name`;
  const labeled = [...document.querySelectorAll('.bubble_header')].find((el) =>
    el.querySelector('.rym-ext-music-title-label')?.textContent.trim().toLowerCase() === sectionName
  );
  if (labeled) return labeled;
  return [...document.querySelectorAll('.bubble_header')].find((el) => {
    if (el.querySelector('.rym-ext-music-controls')) return false;
    const text = el.textContent.replace(/\s+/g, ' ').trim().toLowerCase();
    return text === sectionName || el.classList.contains(headerClass) && text.startsWith(sectionName);
  });
}

function findSectionParts(sectionName) {
  const header = sectionHeader(sectionName);
  const content = header?.nextElementSibling?.classList?.contains('bubble_content')
    ? header.nextElementSibling
    : null;
  const scopes = [content, header].filter(Boolean);
  const search = scopes.map((scope) => scope.querySelector('.profilesearch')).find(Boolean);
  const toolbar = scopes.map((scope) => scope.querySelector('.musictoolbar, .filmtoolbar')).find(Boolean)
    || document.getElementById(`btn${sectionName}recent`)?.parentElement;
  return { header, search, toolbar };
}

function enhanceSectionControls(sectionName) {
  const { search, toolbar } = findSectionParts(sectionName);
  if (!search || !toolbar) return;

  let shell = search.closest('.rym-ext-music-controls') || toolbar.closest('.rym-ext-music-controls');
  if (!shell) {
    shell = document.createElement('div');
    shell.className = 'rym-ext-music-controls';
    shell.dataset.rymSection = sectionName;
    const parent = search.parentElement;
    if (parent && toolbar.parentElement === parent) {
      parent.insertBefore(shell, search);
      let node = search;
      while (node) {
        const next = node.nextElementSibling;
        shell.appendChild(node);
        if (node === toolbar) break;
        node = next;
      }
    } else {
      search.parentElement?.insertBefore(shell, search);
      shell.appendChild(search);
      shell.appendChild(toolbar);
    }
  }
  shell.dataset.rymSection = sectionName;
  toolbar.classList.add('musictoolbar');

  compactProfileSearch(search, sectionName);
  flattenMusicSection(toolbar, sectionName);
}

/** Turn tab counts into quiet numerals, then park the controls in the section title bar */
function flattenMusicSection(toolbar, sectionName) {
  const shell = toolbar.closest(".rym-ext-music-controls");
  if (shell) {
    shell.classList.add("rym-ext-music-flat");
    if (sectionName) shell.dataset.rymSection = sectionName;
  }

  toolbar.querySelectorAll("a").forEach((link) => {
    link.querySelectorAll("script").forEach((script) => script.remove());
    const count = link.querySelector('span[id^="total"]');
    [...link.childNodes].forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      node.textContent = node.textContent.replace(/\[|\]/g, "").replace(/\s+/g, " ");
    });
    if (count) count.classList.add("rym-ext-tab-count");
  });

  syncMusicTabChrome(toolbar);
  if (!toolbar.dataset.rymTabWatch) {
    toolbar.dataset.rymTabWatch = "1";
    toolbar.addEventListener("click", () => {
      requestAnimationFrame(() => syncMusicTabChrome(toolbar));
    });
  }

  hoistSectionControls(shell, shell?.dataset.rymSection || sectionName || 'music');
}

/** Mark the active tab with a class and drop RYM's inline fill. No style observer, so DevTools can edit freely. */
function syncMusicTabChrome(toolbar) {
  toolbar.querySelectorAll("a").forEach((link) => {
    const raw = link.getAttribute("style") || "";
    const active = /--gen-blue-light\)/.test(raw) && !/--gen-blue-lightest/.test(raw);
    if (/--gen-blue-light/.test(raw)) link.classList.toggle("rym-ext-tab-active", active);
    if (link.style.getPropertyPriority("background") === "important" || /background\s*:/.test(raw)) {
      link.style.removeProperty("background");
      link.style.removeProperty("background-image");
      link.style.removeProperty("background-color");
      link.style.removeProperty("border-radius");
      link.style.removeProperty("box-shadow");
    }
  });
}

/** Move the search + tabs into the section title bar so they share one row */
function hoistMusicControlsIntoTitle() {
  document.querySelectorAll('.rym-ext-music-controls').forEach((shell) => {
    hoistSectionControls(shell, shell.dataset.rymSection || 'music');
  });
}

function hoistSectionControls(shell, sectionName) {
  if (!shell || !sectionName) return;
  const title = sectionHeader(sectionName);
  if (!title || shell.parentElement === title) return;
  title.classList.add(`bubble_header_${sectionName}-title-name`);
  title.classList.remove('rym-ext-music-title-hidden');

  if (!title.querySelector('.rym-ext-music-title-label')) {
    const source = [...title.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
      || [...title.children].find((el) => el.textContent.trim().toLowerCase() === sectionName);
    if (source) {
      const label = document.createElement('span');
      label.className = 'rym-ext-music-title-label';
      label.textContent = source.textContent.trim();
      source.replaceWith(label);
    }
  }

  title.appendChild(shell);
}

/** Lists title bar uses the same gold label as music and film. */
function polishListsHeader() {
  const header = [...document.querySelectorAll('.bubble_header')].find((el) =>
    el.querySelector(':scope > a[href^="/list/"]')
  );
  if (!header || header.dataset.rymListsHeader === '1') return;
  const link = header.querySelector(':scope > a[href^="/list/"]');
  const raw = link.textContent.replace(/\s+/g, ' ').trim();
  const match = raw.match(/^lists\s*\((\d+)\)/i);
  const label = document.createElement('span');
  label.className = 'rym-ext-music-title-label';
  label.textContent = 'lists';
  link.replaceChildren(label);
  if (match) {
    const count = document.createElement('span');
    count.className = 'rym-ext-lists-count';
    count.textContent = match[1];
    link.appendChild(count);
  }
  link.classList.add('rym-ext-lists-header-link');
  header.classList.add('bubble_header_lists-title-name');
  header.style.removeProperty('text-align');
  header.dataset.rymListsHeader = '1';
}

/** Friends title bar matches music, and missing portraits get an initial. */
function polishFriendsHeader() {
  const header = [...document.querySelectorAll('.bubble_header')].find((el) =>
    el.querySelector(':scope > a[href*="/friends/"]')
  );
  if (!header || header.dataset.rymFriendsHeader === '1') return;
  const link = header.querySelector(':scope > a[href*="/friends/"]');
  const countMatch = header.textContent.match(/\((\d+)\)/);
  const label = document.createElement('span');
  label.className = 'rym-ext-music-title-label';
  label.textContent = 'friends';
  link.replaceChildren(label);
  if (countMatch) {
    const count = document.createElement('span');
    count.className = 'rym-ext-lists-count';
    count.textContent = countMatch[1];
    link.appendChild(count);
  }
  link.classList.add('rym-ext-lists-header-link');
  [...header.childNodes].forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) node.remove();
  });
  header.classList.add('bubble_header_friends-title-name');
  header.style.removeProperty('text-align');

  const content = header.nextElementSibling?.classList?.contains('bubble_content')
    ? header.nextElementSibling
    : null;
  const toolbar = content?.querySelector('.musictoolbar');
  if (toolbar) {
    const shell = document.createElement('div');
    shell.className = 'rym-ext-music-controls rym-ext-music-flat';
    shell.dataset.rymSection = 'friends';
    shell.appendChild(toolbar);
    header.appendChild(shell);
    toolbar.querySelectorAll('a').forEach((tab) => {
      const raw = tab.textContent.replace(/\s+/g, ' ').trim();
      const match = raw.match(/^(.*?)\[(\d+)\]\s*$/);
      if (!match || tab.querySelector('.rym-ext-tab-count')) return;
      tab.textContent = match[1].trim();
      const count = document.createElement('span');
      count.className = 'rym-ext-tab-count';
      count.textContent = match[2];
      tab.appendChild(count);
    });
    syncMusicTabChrome(toolbar);
    if (!toolbar.dataset.rymTabWatch) {
      toolbar.dataset.rymTabWatch = '1';
      toolbar.addEventListener('click', () => {
        requestAnimationFrame(() => syncMusicTabChrome(toolbar));
      });
    }
  }

  content?.querySelectorAll('#ftabfriends td, #ftabfavs td, #ftabfavd td').forEach((cell) => {
    if (cell.querySelector('img') || cell.querySelector('.rym-ext-friend-fallback')) return;
    const name = cell.querySelector('a.user')?.textContent.trim() || '?';
    const fallback = document.createElement('span');
    fallback.className = 'rym-ext-friend-fallback';
    fallback.textContent = name.slice(0, 1).toUpperCase();
    cell.insertBefore(fallback, cell.firstChild);
  });

  header.dataset.rymFriendsHeader = '1';
  makeProfileCommentsCollapsible();
}

/** Comment box lives in the title bar. Portraits use the full card, and the notes open underneath. */
function makeProfileCommentsCollapsible() {
  const header = document.querySelector('.bubble_header_friends-title-name');
  const content = header?.nextElementSibling?.classList?.contains('bubble_content')
    ? header.nextElementSibling
    : null;
  const shout = content?.querySelector('#shoutbox_commentarea');
  if (!header || !content || !shout || content.dataset.rymFriendsLayout === '1') return;

  const slot = content.querySelector('td[style*="width:380px"]');
  slot?.classList.add('rym-ext-friends-comment-slot');

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'rym-ext-comments-toggle';
  toggle.textContent = 'Comment box';
  header.appendChild(toggle);

  content.classList.add('rym-ext-comments-collapsed');

  const setOpen = (open) => {
    content.classList.toggle('rym-ext-comments-collapsed', !open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  setOpen(false);
  toggle.addEventListener('click', () => {
    setOpen(content.classList.contains('rym-ext-comments-collapsed'));
  });
  content.dataset.rymFriendsLayout = '1';
}

/** Full friends directory: circular portraits and a quiet top-contacts list. */
function polishFriendsDirectory() {
  if (!/^\/friends\/[^/]+\/?$/.test(location.pathname)) return;
  document.documentElement.classList.add('rym-ext-friends-page');

  const crumb = document.querySelector('.ui_breadcrumb_frame');
  const activity = document.querySelector('a.btn[href="/account/friends"]');
  if (crumb && activity && !crumb.contains(activity)) {
    crumb.classList.add('rym-ext-friends-toolbar');
    crumb.appendChild(activity);
  }

  const headers = [...document.querySelectorAll('.bubble_header')];
  const friendsHeader = headers.find((header) => header.nextElementSibling?.querySelector('.or_card_frame'));
  if (friendsHeader && !friendsHeader.querySelector('.rym-ext-music-title-label')) {
    const count = friendsHeader.nextElementSibling.querySelectorAll('.or_card_frame').length;
    const label = document.createElement('span');
    label.className = 'rym-ext-music-title-label';
    label.textContent = 'friends';
    friendsHeader.replaceChildren(label);
    if (count) {
      const total = document.createElement('span');
      total.className = 'rym-ext-lists-count';
      total.textContent = String(count);
      friendsHeader.appendChild(total);
    }
    friendsHeader.classList.add('bubble_header_friends-directory');
    friendsHeader.style.removeProperty('text-align');
  }

  const contacts = headers.find((header) => /your contacts/i.test(header.textContent));
  if (contacts && !contacts.querySelector('.rym-ext-music-title-label')) {
    const label = document.createElement('span');
    label.className = 'rym-ext-music-title-label';
    label.textContent = 'your contacts top 25';
    contacts.replaceChildren(label);
    contacts.classList.add('bubble_header_contacts-directory');
    contacts.style.removeProperty('text-align');
  }
}

/** Contributions title matches the other section bars. */
function polishContributionsHeader() {
  const header = [...document.querySelectorAll('.bubble_header')].find((el) => {
    if (el.querySelector('.rym-ext-music-title-label')) return false;
    return el.textContent.replace(/\s+/g, ' ').trim().toLowerCase() === 'contributions';
  });
  if (!header || header.dataset.rymContributionsHeader === '1') return;
  const label = document.createElement('span');
  label.className = 'rym-ext-music-title-label';
  label.textContent = 'contributions';
  header.replaceChildren(label);
  header.classList.add('bubble_header_contributions-title-name');
  header.style.removeProperty('text-align');
  header.dataset.rymContributionsHeader = '1';
}

/** Shows title matches the other section bars, and year tables span the card. */
function polishShowsHeader() {
  const header = [...document.querySelectorAll('.bubble_header')].find((el) =>
    el.querySelector(':scope > a[href*="/shows/"]')
  );
  if (!header || header.dataset.rymShowsHeader === '1') return;
  const link = header.querySelector(':scope > a[href*="/shows/"]');
  const match = header.textContent.replace(/\s+/g, ' ').match(/\((\d+)\)/);
  const label = document.createElement('span');
  label.className = 'rym-ext-music-title-label';
  label.textContent = 'shows';
  link.replaceChildren(label);
  if (match) {
    const count = document.createElement('span');
    count.className = 'rym-ext-lists-count';
    count.textContent = match[1];
    link.appendChild(count);
  }
  link.classList.add('rym-ext-lists-header-link');
  [...header.childNodes].forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) node.remove();
  });
  header.classList.add('bubble_header_shows-title-name');
  header.style.removeProperty('text-align');
  const content = header.nextElementSibling?.classList?.contains('bubble_content')
    ? header.nextElementSibling
    : null;
  content?.querySelectorAll('table.mbgen tr:not(.concertbox) > td[colspan]').forEach((cell) => {
    cell.colSpan = 5;
  });
  header.dataset.rymShowsHeader = '1';
}

/** Venue pages: section titles, address, and the same concert rows as shows. */
function polishVenuePage() {
  if (!/^\/venue\//.test(location.pathname)) return;
  document.documentElement.classList.add('rym-ext-venue-page');
  const mark = (header, name, extraClass) => {
    if (!header || header.dataset.rymVenueHeader === '1') return;
    if (!header.querySelector('.rym-ext-music-title-label')) {
      const label = document.createElement('span');
      label.className = 'rym-ext-music-title-label';
      label.textContent = name;
      header.replaceChildren(label);
    }
    header.classList.add('bubble_header_venue-section');
    if (extraClass) header.classList.add(extraClass);
    header.style.removeProperty('text-align');
    header.dataset.rymVenueHeader = '1';
  };
  const headers = [...document.querySelectorAll('.bubble_header')];
  mark(headers.find((header) => /^venue info$/i.test(header.textContent.trim())), 'venue info', 'bubble_header_venue-info');
  mark(headers.find((header) => /^concerts$/i.test(header.textContent.trim())), 'concerts', 'bubble_header_venue-concerts');
  document.querySelectorAll('.bubble_header_venue-concerts + .bubble_content table.mbgen tr:not(.concertbox) > td[colspan]').forEach((cell) => {
    cell.colSpan = 5;
  });
}

/** Location pages: titles, user portraits, artist columns, and the venue list. */
function polishLocationPage() {
  if (!/^\/location\//.test(location.pathname)) return;
  document.documentElement.classList.add('rym-ext-location-page');
  const headers = [...document.querySelectorAll('.bubble_header')];
  const mark = (header, name, extraClass) => {
    if (!header || header.dataset.rymLocationHeader === '1') return;
    const count = header.textContent.replace(/\s+/g, ' ').trim().match(/^([\d,]+)/);
    if (!header.querySelector('.rym-ext-music-title-label')) {
      const label = document.createElement('span');
      label.className = 'rym-ext-music-title-label';
      label.textContent = name;
      header.replaceChildren(label);
      if (count) {
        const total = document.createElement('span');
        total.className = 'rym-ext-lists-count';
        total.textContent = count[1];
        header.appendChild(total);
      }
    }
    header.classList.add('bubble_header_venue-section', extraClass);
    header.style.removeProperty('text-align');
    header.dataset.rymLocationHeader = '1';
  };
  mark(headers.find((header) => /users near/i.test(header.textContent)), 'users', 'bubble_header_location-users');
  mark(headers.find((header) => /artists near/i.test(header.textContent)), 'artists', 'bubble_header_location-artists');
  mark(headers.find((header) => /^venues$/i.test(header.textContent.replace(/\s+/g, ' ').trim())), 'venues', 'bubble_header_location-venues');
}

// Compact search: icon instead of label text, drop filler copy
function compactProfileSearch(searchEl, sectionName) {
  const search = searchEl || document.querySelector('.profilesearch');
  if (!search || search.dataset.rymCompactSearch === '1') return;
  search.dataset.rymCompactSearch = '1';
  search.classList.add('rym-ext-profile-search-compact');

  const form = search.querySelector('form');
  if (!form) return;

  // RYM wraps the form in width:100% — drop that so the cluster stays compact in a row
  const wrap = form.parentElement;
  if (wrap && wrap !== search && wrap.style.width === '100%') {
    wrap.style.width = 'auto';
  }

  const input = form.querySelector('input[type="text"]');
  const label = input?.closest('label') || form.querySelector('label');
  if (label && input) {
    // Strip "Search … music for" text; keep the input
    [...label.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) node.remove();
    });

    if (!label.querySelector('.rym-ext-search-icon')) {
      const icon = document.createElement('span');
      icon.className = 'rym-ext-search-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
      label.insertBefore(icon, input);
    }

    if (!input.getAttribute('placeholder')) {
      input.setAttribute('placeholder', 'Search');
    }
    input.setAttribute('aria-label', input.getAttribute('aria-label') || `Search ${sectionName || 'music'}`);
  }

  // Remove standalone "in" text between label and select
  [...form.childNodes].forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE && /\bin\b/i.test(node.textContent || '')) {
      node.textContent = ' ';
    }
  });

  const submit = form.querySelector('input[type="submit"], button[type="submit"]');
  if (submit && submit.tagName === 'INPUT') {
    submit.value = '›';
    submit.setAttribute('aria-label', 'Search');
    submit.title = 'Search';
  }

  mountSearchTypeMenu(form);
}

/** Custom list for the search-type select. The native control stays in the form. */
function mountSearchTypeMenu(form) {
  const select = form.querySelector('select');
  if (!select || form.querySelector('.rym-ext-search-type')) return;

  select.classList.add('rym-ext-search-type-native');

  const host = document.createElement('div');
  host.className = 'rym-ext-search-type';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'rym-ext-search-type-btn';
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');

  const label = document.createElement('span');
  label.className = 'rym-ext-search-type-label';

  const caret = document.createElement('span');
  caret.className = 'rym-ext-search-type-caret';
  caret.setAttribute('aria-hidden', 'true');
  caret.innerHTML =
    '<svg viewBox="0 0 12 12" width="10" height="10"><path d="M2.2 4.4 L6 8.1 L9.8 4.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const menu = document.createElement('ul');
  menu.className = 'rym-ext-search-type-menu';
  menu.setAttribute('role', 'listbox');
  menu.hidden = true;

  const paint = () => {
    label.textContent = select.options[select.selectedIndex]?.text || '';
    menu.querySelectorAll('[role="option"]').forEach((item) => {
      item.classList.toggle('is-selected', item.dataset.value === select.value);
    });
  };

  [...select.options].forEach((option) => {
    const item = document.createElement('li');
    item.setAttribute('role', 'option');
    item.dataset.value = option.value;
    item.textContent = option.text;
    item.addEventListener('click', () => {
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      paint();
      close();
    });
    menu.appendChild(item);
  });

  const close = () => {
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    host.classList.remove('is-open');
  };
  const open = () => {
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    host.classList.add('is-open');
  };

  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (menu.hidden) open();
    else close();
  });

  document.addEventListener('click', (event) => {
    if (!host.contains(event.target)) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });

  button.append(label, caret);
  host.append(button, menu);
  select.after(host);
  paint();
}

function restyleProfilePicture() {
  const profileImage = document.getElementById('profile_image');
  if (profileImage) {
    profileImage.classList.add('rym-ext-profile-picture');
  }
  // Optionally inject the style if not in your CSS file:
  if (!document.getElementById('rym-ext-profile-picture-style')) {
    const style = document.createElement('style');
    style.id = 'rym-ext-profile-picture-style';
    style.textContent = `
.rym-ext-profile-picture:not(.rym-ext-profile-band-avatar-cell):not(.rym-ext-profile-band-avatar-media) {
  box-shadow: 0 4px 24px var(--rym-primary-alpha, rgba(66, 165, 245, 0.18)), 0 1.5px 8px rgba(0,0,0,0.10) !important;
  border: 2px solid #fff !important;
  background-size: cover !important;
  background-position: center !important;
  width: 340px !important;
  height: 260px !important;
  min-width: 220px !important;
  min-height: 180px !important;
  max-width: 400px !important;
  max-height: 320px !important;
  margin: 0 auto 12px auto !important;
  position: relative !important;
  padding: 0 !important;
  cursor: pointer !important;
  transition: box-shadow 0.2s, border-color 0.2s !important;
}
.rym-ext-profile-picture:not(.rym-ext-profile-band-avatar-cell):not(.rym-ext-profile-band-avatar-media):hover {
  box-shadow: 0 8px 32px var(--rym-primary-alpha, rgba(66, 165, 245, 0.28)), 0 2px 12px rgba(0,0,0,0.15) !important;
  border-color: #fff !important;
}
.rym-ext-profile-band-avatar-media.rym-ext-profile-picture,
#profile_image.rym-ext-profile-band-avatar-cell.rym-ext-profile-picture {
  box-shadow: none !important;
  margin: 0 !important;
  padding: 0 !important;
  max-width: none !important;
  max-height: none !important;
}
.rym-ext-profile-band-avatar-media.rym-ext-profile-picture {
  border: none !important;
  width: 100% !important;
  height: 100% !important;
}
#profile_image.rym-ext-profile-band-avatar-cell.rym-ext-profile-picture {
  border: 1px solid var(--rym-border-light, rgba(255,255,255,0.08)) !important;
  border-radius: 0 !important;
  overflow: hidden !important;
}
.rym-ext-profile-picture .profile_caption {
  position: absolute !important;
  bottom: 0 !important;
  left: 0 !important;
  width: 100% !important;
  background: color-mix(in srgb, var(--rym-bg-primary, #1c202c) 82%, transparent) !important;
  color: var(--rym-text-primary, #e3f2fd) !important;
  font-size: 1em !important;
  text-align: center !important;
  padding: 6px 12px !important;
  border-top: 1px solid var(--rym-border-light, rgba(66, 165, 245, 0.10)) !important;
  border-radius: 0 0 0 0 !important;
}
`;
    document.head.appendChild(style);
  }
}

const RYM_MONTHS = {
  january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2,
  april: 3, apr: 3, may: 4, june: 5, jun: 5, july: 6, jul: 6,
  august: 7, aug: 7, september: 8, sep: 8, sept: 8,
  october: 9, oct: 9, november: 10, nov: 10, december: 11, dec: 11,
};

function parseRymDate(text) {
  const match = String(text || '').trim().match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (!match) return null;
  const month = RYM_MONTHS[match[2].toLowerCase()];
  if (month == null) return null;
  return new Date(Number(match[3]), month, Number(match[1]));
}

function releaseDateKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatReleaseArtists(artists) {
  const names = artists.map((artist) => artist.name).filter(Boolean);
  if (names.length <= 1) return names[0] || '';
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

/** Dates and releases from the Upcoming list. */
function parseUpcomingEntries(table) {
  const scroller = table.querySelector('td > div') || table;
  const entries = [];
  let bucket = null;
  let item = null;

  const flushItem = () => {
    if (!bucket || !item) {
      item = null;
      return;
    }
    if (item.artists.length || item.album) bucket.items.push(item);
    item = null;
  };

  scroller.childNodes.forEach((node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.tagName === 'DIV' && node.querySelector('b')) {
      flushItem();
      const date = parseRymDate(node.querySelector('b').textContent || '');
      bucket = date ? { date, key: releaseDateKey(date), items: [] } : null;
      if (bucket) entries.push(bucket);
      return;
    }
    if (!bucket) return;
    if (node.tagName === 'BR') {
      flushItem();
      return;
    }
    if (node.tagName !== 'A') return;
    if (!item) item = { artists: [], album: null };
    const record = {
      name: (node.textContent || '').trim(),
      href: node.getAttribute('href') || '#',
    };
    if (node.classList.contains('album') || /\/release\//.test(record.href)) item.album = record;
    else item.artists.push(record);
  });
  flushItem();
  return entries;
}

function calendarIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<rect x="2" y="3" width="12" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.2"></rect><path d="M2 6.5h12M5 2.5v2M11 2.5v2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"></path>';
  return svg;
}

function calendarChevron(direction) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', direction === 'prev' ? 'M10 3 L5 8 L10 13' : 'M6 3 L11 8 L6 13');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.4');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

/** Month pill on the right of the profile bar. Days with releases open into that day's list. */
function mountReleaseCalendar() {
  const bar = document.querySelector('.bubble_header.profile_header');
  const table = document.querySelector('table.mbgen.rym-ext-upcoming-in-profile');
  if (!bar || !table || document.querySelector('.rym-ext-release-cal')) return;

  const entries = parseUpcomingEntries(table);
  if (!entries.length) return;
  const byDate = new Map(entries.map((entry) => [entry.key, entry]));

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = entries.find((entry) => entry.date >= today) || entries[0];
  let view = new Date(upcoming.date.getFullYear(), upcoming.date.getMonth(), 1);
  let selected = upcoming.key;

  const host = document.createElement('div');
  host.className = 'rym-ext-release-cal';

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'rym-ext-release-cal-btn';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-haspopup', 'dialog');

  const monthLabel = document.createElement('span');
  monthLabel.className = 'rym-ext-release-cal-month';
  monthLabel.textContent = upcoming.date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const count = document.createElement('span');
  count.className = 'rym-ext-release-cal-count';
  count.textContent = `${entries.length} ${entries.length === 1 ? 'date' : 'dates'}`;

  trigger.append(calendarIcon(), monthLabel, count);

  const pop = document.createElement('div');
  pop.className = 'rym-ext-release-cal-pop';
  pop.hidden = true;
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Release calendar');

  const close = () => {
    pop.hidden = true;
    host.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
  };

  const render = () => {
    pop.replaceChildren();

    const nav = document.createElement('div');
    nav.className = 'rym-ext-cal-nav';
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'rym-ext-cal-shift';
    prev.setAttribute('aria-label', 'Previous month');
    prev.append(calendarChevron('prev'));
    const title = document.createElement('div');
    title.className = 'rym-ext-cal-title';
    title.textContent = view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'rym-ext-cal-shift';
    next.setAttribute('aria-label', 'Next month');
    next.append(calendarChevron('next'));
    prev.addEventListener('click', (event) => {
      event.stopPropagation();
      view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
      render();
    });
    next.addEventListener('click', (event) => {
      event.stopPropagation();
      view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
      render();
    });
    nav.append(prev, title, next);

    const grid = document.createElement('div');
    grid.className = 'rym-ext-cal-grid';
    ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((label) => {
      const dow = document.createElement('div');
      dow.className = 'rym-ext-cal-dow';
      dow.textContent = label;
      grid.append(dow);
    });

    const year = view.getFullYear();
    const month = view.getMonth();
    const lead = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    for (let i = 0; i < lead; i += 1) {
      const pad = document.createElement('span');
      pad.className = 'rym-ext-cal-pad';
      grid.append(pad);
    }
    for (let day = 1; day <= days; day += 1) {
      const date = new Date(year, month, day);
      const key = releaseDateKey(date);
      const entry = byDate.get(key);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rym-ext-cal-day';
      if (entry?.items.length) button.classList.add('has-releases');
      if (key === releaseDateKey(today)) button.classList.add('is-today');
      if (key === selected) button.classList.add('is-selected');
      button.textContent = String(day);
      const releaseCount = entry?.items.length || 0;
      const spoken = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
      button.setAttribute('aria-label', releaseCount ? `${spoken}, ${releaseCount} releases` : spoken);
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        selected = key;
        render();
      });
      grid.append(button);
    }

    const detail = document.createElement('div');
    detail.className = 'rym-ext-cal-detail';
    const entry = byDate.get(selected);
    const heading = document.createElement('div');
    heading.className = 'rym-ext-cal-detail-date';
    if (!entry) {
      heading.textContent = 'Select a date';
      const empty = document.createElement('div');
      empty.className = 'rym-ext-cal-empty';
      empty.textContent = 'Gold dots mark days with releases.';
      detail.append(heading, empty);
    } else {
      heading.textContent = entry.date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
      detail.append(heading);
      if (!entry.items.length) {
        const empty = document.createElement('div');
        empty.className = 'rym-ext-cal-empty';
        empty.textContent = 'Nothing scheduled.';
        detail.append(empty);
      }
      entry.items.forEach((item) => {
        const link = document.createElement('a');
        link.className = 'rym-ext-cal-release';
        link.href = item.album?.href || item.artists[0]?.href || '#';
        const artists = document.createElement('span');
        artists.className = 'rym-ext-cal-artists';
        artists.textContent = formatReleaseArtists(item.artists);
        const album = document.createElement('span');
        album.className = 'rym-ext-cal-album';
        album.textContent = item.album?.name || 'Release';
        link.append(artists, album);
        detail.append(link);
      });
    }

    pop.append(nav, grid, detail);
  };

  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    const willOpen = pop.hidden;
    if (!willOpen) {
      close();
      return;
    }
    view = new Date(upcoming.date.getFullYear(), upcoming.date.getMonth(), 1);
    selected = upcoming.key;
    pop.hidden = false;
    host.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    render();
  });

  if (!window.__rymReleaseCalBound) {
    window.__rymReleaseCalBound = true;
    document.addEventListener('click', (event) => {
      const openHost = document.querySelector('.rym-ext-release-cal.is-open');
      if (!openHost || openHost.contains(event.target)) return;
      openHost.classList.remove('is-open');
      const panel = openHost.querySelector('.rym-ext-release-cal-pop');
      if (panel) panel.hidden = true;
      openHost.querySelector('.rym-ext-release-cal-btn')?.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const openHost = document.querySelector('.rym-ext-release-cal.is-open');
      if (!openHost) return;
      openHost.classList.remove('is-open');
      const panel = openHost.querySelector('.rym-ext-release-cal-pop');
      if (panel) panel.hidden = true;
      openHost.querySelector('.rym-ext-release-cal-btn')?.setAttribute('aria-expanded', 'false');
    });
  }

  host.append(trigger, pop);
  bar.append(host);
}

/** Globe belongs beside recently rated; Upcoming belongs in the profile band. */
function swapGlobeAndUpcoming() {
  const globe = document.querySelector('.rym-music-globe-container');
  const recent = document.getElementById('musicrecent');
  const aside = document.querySelector('.rym-ext-profile-aside');
  if (document.documentElement.dataset.rymGlobeUpcomingSwap === '1') {
    bindGlobeRecentFit();
    mountReleaseCalendar();
    return true;
  }
  if (globe?.classList.contains('rym-ext-globe-beside-music') && document.querySelector('.rym-ext-upcoming-in-profile')) {
    document.documentElement.dataset.rymGlobeUpcomingSwap = '1';
    bindGlobeRecentFit();
    mountReleaseCalendar();
    return true;
  }
  if (!globe || !recent || !aside) return false;

  const musicCell = recent.closest('td');
  const musicRow = musicCell?.parentElement;
  if (!musicRow) return false;

  const upcomingCell = [...musicRow.children].find((cell) => {
    if (cell === musicCell) return false;
    const heading = cell.querySelector('table.mbgen th');
    return heading && /^upcoming\b/i.test((heading.textContent || '').replace(/\s+/g, ' ').trim());
  });
  const upcomingTable = upcomingCell?.querySelector('table.mbgen');
  if (!upcomingCell || !upcomingTable) return false;

  const shell = globe.parentElement;
  upcomingTable.classList.add('rym-ext-upcoming-in-profile');
  aside.classList.add('rym-ext-profile-aside-upcoming');
  aside.appendChild(upcomingTable);

  upcomingCell.classList.add('rym-ext-music-globe-cell');
  globe.classList.add('rym-ext-globe-beside-music');
  upcomingCell.appendChild(globe);

  if (shell && shell !== aside && shell !== upcomingCell && !shell.querySelector('.rym-music-globe-container')) {
    shell.style.display = 'none';
  }

  document.documentElement.dataset.rymGlobeUpcomingSwap = '1';
  bindGlobeRecentFit();
  mountReleaseCalendar();
  return true;
}

/** Visible music pane the globe should share a height with. Recent ratings when that tab is showing. */
function musicPaneBesideGlobe(recent) {
  const cell = recent?.closest('td');
  if (!cell) return recent;
  const visible = [...cell.children].find((el) => {
    if (!el.id || !el.id.startsWith('music')) return false;
    return getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 40;
  });
  return visible || recent;
}

/** Stretch the globe panel so its bottom lines up with the album list. */
function fitGlobeBesideRecent() {
  const globe = document.querySelector('.rym-ext-globe-beside-music');
  const recent = document.getElementById('musicrecent');
  if (!globe || !recent) return;

  const pane = musicPaneBesideGlobe(recent);
  const cell = globe.parentElement;
  const shown = [...(recent.closest('td')?.children || [])].find((el) => (
    el.id?.startsWith('music') && getComputedStyle(el).display !== 'none'
  ));
  if (shown && (shown.id === 'musicreview' || shown.id === 'musictag' || shown.id === 'musicwanted')) {
    cell?.style.setProperty('display', 'none', 'important');
    return;
  }
  cell?.style.removeProperty('display');

  const list = pane.querySelector('table.mbgen') || pane;
  const paneBox = list.getBoundingClientRect();
  const cellTop = cell?.getBoundingClientRect().top ?? paneBox.top;
  const offset = Math.max(0, Math.round(paneBox.top - cellTop));
  const height = Math.round(paneBox.height);
  if (height < 120) return;

  const key = `${offset}x${height}`;
  const changed = globe.dataset.rymFitH !== key;
  if (changed) {
    globe.dataset.rymFitH = key;
    globe.style.setProperty('margin-top', `${offset}px`, 'important');
    globe.style.setProperty('height', `${height}px`, 'important');
  }

  const canvas = globe.querySelector('canvas');
  const canvasH = Math.round(canvas?.getBoundingClientRect().height || 0);
  if (changed || Math.abs(canvasH - height) > 2) {
    window.enhancedGlobeManager?.currentGlobe?.resize?.();
  }
}

function bindGlobeRecentFit() {
  const recent = document.getElementById('musicrecent');
  if (!recent) return;

  const run = () => requestAnimationFrame(fitGlobeBesideRecent);
  run();

  if (window.__rymGlobeFitBound) return;
  window.__rymGlobeFitBound = true;

  recent.closest('.bubble_content')?.querySelector('.musictoolbar')?.addEventListener('click', run);

  if (typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(run);
  observer.observe(recent);
  const cell = recent.closest('td');
  if (cell) observer.observe(cell);
}

function watchGlobeUpcomingSwap(attempt = 0) {
  if (swapGlobeAndUpcoming()) return;
  if (attempt >= 24) return;
  setTimeout(() => watchGlobeUpcomingSwap(attempt + 1), 400);
}

/** Mass-edit collection page: action panels above a selectable table, in the collection page's style. */
function polishMassEditPage() {
  const form = document.getElementById('mass_tag_form');
  const table = form && form.querySelector(':scope > table.mbgen');
  if (!table || table.dataset.rymCatalog === '1') return;
  table.dataset.rymCatalog = '1';
  document.documentElement.classList.add('rym-ext-catalog-page', 'rym-ext-music-collection', 'rym-ext-mass-edit');
  table.classList.add('rym-ext-catalog-table');

  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const stars = (value, label) => {
    const mark = make('span', 'rym-ext-catalog-stars');
    mark.style.setProperty('--rym-stars', String(value));
    mark.setAttribute('aria-label', label);
    return mark;
  };

  const shell = make('div', 'rym-ext-catalog-shell');
  const bar = make('div', 'bubble_header bubble_header_venue-section rym-ext-catalog-bar');
  bar.appendChild(make('span', 'rym-ext-music-title-label', 'Mass edit'));
  const count = make('span', 'rym-ext-mass-count');
  count.setAttribute('aria-live', 'polite');
  bar.appendChild(count);
  const pager = form.querySelector(':scope > .medium');
  if (pager && pager.querySelector('.navspan')) bar.appendChild(pager);
  const back = make('a', 'btn', 'Back to collection');
  back.href = location.pathname.replace(/^\/(film_)?collection_t\//, '/$1collection/');
  const actions = make('div', 'rym-ext-catalog-actions');
  actions.appendChild(back);
  bar.appendChild(actions);
  shell.appendChild(bar);

  const boxes = [...form.querySelectorAll('.mass_tag_box')];
  const layout = boxes[0] && boxes[0].closest('#mass_tag_form > table');
  if (layout) {
    const panels = make('div', 'rym-ext-mass-panels');
    boxes.forEach((box) => {
      const inner = box.querySelector('table');
      if (inner) {
        const list = make('div', 'rym-ext-mass-list');
        let item = null;
        [...inner.rows].forEach((row) => {
          if (row.cells.length === 2) {
            item = make('div', 'rym-ext-mass-item');
            const head = make('div', 'rym-ext-mass-head');
            head.appendChild(make('span', 'rym-ext-mass-label', row.cells[0].textContent.trim().replace(/:$/, '')));
            const controls = make('div', 'rym-ext-mass-controls');
            while (row.cells[1].firstChild) controls.appendChild(row.cells[1].firstChild);
            head.appendChild(controls);
            item.appendChild(head);
            list.appendChild(item);
          } else if (item && row.textContent.trim()) {
            const note = make('div', 'rym-ext-mass-note');
            const src = row.querySelector('.small') || row.cells[0];
            while (src.firstChild) note.appendChild(src.firstChild);
            item.appendChild(note);
          }
        });
        list.querySelectorAll('a.btn').forEach((btn) => {
          btn.textContent = btn.textContent.trim().replace(/\.{2,}$/, '…');
        });
        inner.replaceWith(list);
      }
      panels.appendChild(box);
    });
    const warning = document.querySelector('#content > .error');
    if (warning) panels.appendChild(warning);
    layout.remove();
    shell.appendChild(panels);
  }

  form.prepend(shell);
  shell.appendChild(table);

  const head = table.rows[0];
  const current = (location.pathname.match(/ss\.([a-z])/) || [])[1] || 'a';
  const rows = [...table.rows].slice(1);
  const items = rows.filter((row) => row.querySelector(':scope > td > input[type="checkbox"]'));

  // RYM drops the ownership cell on the default view and parks tags beside the review.
  rows.forEach((row) => {
    const review = row.querySelector(':scope > td.or_q_review_td');
    const item = row.previousElementSibling;
    if (!review || !item || !items.includes(item)) return;
    [...row.cells].filter((cell) => cell !== review).forEach((cell) => item.appendChild(cell));
  });
  items.forEach((row) => {
    const tags = row.querySelector(':scope > td.or_q_tags_td');
    if (tags && head && row.cells.length === head.cells.length - 1 && !row.querySelector('.or_q_ownership')) {
      tags.before(make('td', 'or_q_ownership'));
    }
    row.cells[0].classList.add('rym-ext-mass-check');
  });
  const columns = head ? head.cells.length : 0;
  table.querySelectorAll(':scope > tbody > tr > td.or_q_review_td').forEach((cell) => {
    const gutter = make('td', 'rym-ext-catalog-review-gutter');
    cell.before(gutter);
    if (columns > 1) cell.colSpan = columns - 1;
    cell.parentElement.previousElementSibling.classList.add('rym-ext-catalog-has-review');
  });

  if (head) {
    [...head.cells].forEach((th, i) => {
      const sample = items[0] && items[0].cells[i];
      if (sample && sample.classList[0]) th.classList.add(`rym-ext-mass-col-${sample.classList[0].replace(/^(or_q_|rym-ext-mass-)/, '')}`);
      const link = th.querySelector('a[href*="ss."]');
      if (!link) return;
      link.href = link.getAttribute('href').replace(/^\/(film_)?collection\//, '/$1collection_t/');
      if ((link.getAttribute('href').match(/ss\.([a-z])/) || [])[1] === current) link.classList.add('is-active');
    });
  }

  const paintRating = (cell) => {
    if (cell.querySelector('.rym-ext-catalog-stars')) return;
    const text = cell.textContent.trim();
    const value = parseFloat(text);
    if (!/^\d(\.\d+)?$/.test(text) || !value) return;
    cell.replaceChildren(stars(value, `${text} stars`), make('span', 'rym-ext-mass-score', text));
  };
  const ratingCells = [...table.querySelectorAll('td.or_q_rating')];
  ratingCells.forEach(paintRating);
  const watcher = new MutationObserver((records) => {
    new Set(records.map((r) => (r.target.nodeType === 1 ? r.target : r.target.parentElement)?.closest('td.or_q_rating'))).forEach((cell) => cell && paintRating(cell));
  });
  ratingCells.forEach((cell) => watcher.observe(cell, { childList: true, characterData: true, subtree: true }));

  table.querySelectorAll('img[alt*="star"]').forEach((img) => {
    const value = parseFloat(img.getAttribute('alt') || '');
    if (value) img.replaceWith(stars(value, img.getAttribute('alt') || ''));
  });
  polishMusicCatalogReviews(table);

  const boxesInRows = items.map((row) => row.querySelector('input[type="checkbox"]'));
  const sync = () => {
    const n = boxesInRows.filter((box) => box.checked).length;
    count.textContent = n ? `${n} selected` : 'Select releases to edit';
    form.classList.toggle('rym-ext-mass-active', n > 0);
  };
  form.addEventListener('change', sync);
  form.addEventListener('click', (event) => {
    const cell = event.target.closest && event.target.closest('td.rym-ext-mass-check');
    if (cell && event.target === cell) cell.querySelector('input').click();
    sync();
  });
  sync();

  boxes.forEach((box) => {
    const intro = box.querySelector(':scope > p strong');
    intro?.childNodes.forEach((node) => { if (node.nodeType === Node.TEXT_NODE) node.textContent = node.textContent.trim(); });
  });
  const tagForm = document.querySelector('#tagger1 .tagger_add form');
  tagForm?.childNodes.forEach((node) => { if (node.nodeType === Node.TEXT_NODE) node.textContent = ''; });
  const newTag = document.getElementById('newtag');
  if (newTag) {
    newTag.placeholder = 'New tag';
    newTag.setAttribute('aria-label', 'New tag');
  }
}

/** Collection and wishlist tables: gold section bar, split artist and title, gold stars. */
function polishCatalogPage() {
  const path = location.pathname;
  if (/^\/(film_)?collection_t\/[^/]+/.test(path)) return polishMassEditPage();
  if (!/^\/(film_)?collection\/[^/]+/.test(path)) return;
  if (/\/visual\/?$/.test(path)) return;
  const table = document.querySelector('#content > table.mbgen');
  if (!table || table.dataset.rymCatalog === '1') return;
  const empty = !table.querySelector('.or_q_albumartist');
  if (empty && (!table.querySelector('th.or_q_header') || table.rows.length !== 1)) return;
  table.dataset.rymCatalog = '1';
  document.documentElement.classList.add('rym-ext-catalog-page');
  table.classList.add('rym-ext-catalog-table');

  const kind = /wishlist/.test(path)
    ? 'wishlist'
    : /\/reviews(?:[,/]|$)/.test(path)
      ? 'reviews'
      : path.startsWith('/film_collection/')
        ? 'film collection'
        : 'collection';

  const shell = document.createElement('div');
  shell.className = 'rym-ext-catalog-shell';
  const bar = document.createElement('div');
  bar.className = 'bubble_header bubble_header_venue-section rym-ext-catalog-bar';
  const label = document.createElement('span');
  label.className = 'rym-ext-music-title-label';
  label.textContent = kind;
  bar.appendChild(label);

  const actions = document.createElement('div');
  actions.className = 'rym-ext-catalog-actions';
  document.querySelectorAll('#content a.btn').forEach((btn) => {
    if (table.contains(btn)) return;
    const holder = btn.parentElement;
    actions.appendChild(btn);
    if (holder && !holder.querySelector('a, button, input') && !holder.textContent.trim()) holder.remove();
  });
  if (actions.childElementCount) bar.appendChild(actions);

  const pager = [...document.querySelectorAll('#content > .medium')].find((el) => el.querySelector('.navspan'));
  table.before(shell);
  shell.appendChild(bar);
  if (pager) shell.appendChild(pager);
  shell.appendChild(table);

  table.querySelectorAll('tr').forEach((row) => {
    if (row.querySelector('th')) return;
    const tags = row.querySelector('.or_q_tags_td');
    const artist = row.querySelector('.or_q_albumartist_td');
    if (!tags || !artist || tags.previousElementSibling !== artist) return;
    const own = document.createElement('td');
    own.className = 'or_q_ownership_td';
    tags.before(own);
  });

  const headRow = table.querySelector('tr');
  const bodyRow = [...table.rows].find((row) => row.querySelector('.or_q_albumartist'));
  if (headRow && bodyRow && headRow.cells.length < bodyRow.cells.length) {
    const dateHeader = [...headRow.cells].find((cell) => /date/i.test(cell.textContent) && /rating/i.test(cell.textContent));
    if (dateHeader && dateHeader.colSpan < 2) dateHeader.colSpan = 2;
  }
  const columns = [...(headRow?.cells || [])].reduce((sum, cell) => sum + (cell.colSpan || 1), 0);
  table.querySelectorAll('.or_q_review_td').forEach((cell) => {
    if (columns > cell.colSpan) cell.colSpan = columns;
  });

  table.querySelectorAll('.or_q_albumartist').forEach((block) => {
    [...block.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE && /^\s*[-–—]\s*$/.test(node.textContent)) node.remove();
    });
    const title = block.querySelector(':scope > i');
    const year = block.querySelector(':scope > .smallgray');
    if (title && year) title.appendChild(year);
  });

  table.querySelectorAll('img[alt*="star"]').forEach((img) => {
    const value = parseFloat(img.getAttribute('alt') || '');
    if (!value) return;
    const mark = document.createElement('span');
    mark.className = 'rym-ext-catalog-stars';
    mark.style.setProperty('--rym-stars', String(value));
    mark.setAttribute('aria-label', img.getAttribute('alt') || '');
    img.replaceWith(mark);
  });

  if (path.startsWith('/film_collection/')) {
    document.documentElement.classList.add('rym-ext-music-collection');
    if (pager) bar.insertBefore(pager, actions.parentElement === bar ? actions : null);
    if (empty) {
      table.hidden = true;
      const note = document.createElement('div');
      note.className = 'rym-ext-catalog-empty';
      note.textContent = kind === 'reviews' ? 'No reviews yet.' : 'Nothing here yet.';
      shell.appendChild(note);
      return;
    }
    polishFilmCatalogCredits(table);
    hideEmptyFilmCatalogColumns(table);
    polishMusicCatalogReviews(table);
    if (kind === 'reviews') {
      document.documentElement.classList.add('rym-ext-reviews-page');
      mergeMusicCatalogReviews(table);
    } else if (layoutMusicWishlist(table, { added: kind === 'wishlist' })) {
      document.documentElement.classList.add('rym-ext-wishlist-page');
    } else {
      alignMusicCatalogReviews(table);
    }
  } else {
    document.documentElement.classList.add('rym-ext-music-collection');
    if (pager) bar.insertBefore(pager, actions.parentElement === bar ? actions : null);
    if (empty) {
      table.hidden = true;
      const note = document.createElement('div');
      note.className = 'rym-ext-catalog-empty';
      note.textContent = kind === 'reviews' ? 'No reviews yet.' : kind === 'wishlist' ? 'Nothing on this wishlist yet.' : 'Nothing here yet.';
      shell.appendChild(note);
      return;
    }
    polishMusicCatalogMeta(table);
    hideEmptyFilmCatalogColumns(table);
    polishMusicCatalogReviews(table);
    if (kind === 'reviews') {
      document.documentElement.classList.add('rym-ext-reviews-page');
      mergeMusicCatalogReviews(table);
    } else if (kind === 'wishlist' && layoutMusicWishlist(table, { added: true, defaultSort: 'a' })) {
      document.documentElement.classList.add('rym-ext-wishlist-page');
    } else {
      alignMusicCatalogReviews(table);
    }
  }
}

/** Drop the blank line breaks that sit between a review's title, body, and attribution. */
function polishMusicCatalogReviews(table) {
  table.querySelectorAll('.or_q_review').forEach((review) => {
    review.querySelectorAll(':scope > br').forEach((br) => {
      let next = br.nextSibling;
      while (next && (next.nodeName === 'BR' || (next.nodeType === Node.TEXT_NODE && !next.textContent.trim()))) next = next.nextSibling;
      if (!next || (next.nodeType === Node.ELEMENT_NODE && next.matches('.rendered_text, .track_rating_header, table.trackratings, small'))) br.remove();
    });
    review.querySelectorAll(':scope > .rendered_text').forEach((body) => {
      while (body.lastChild && (body.lastChild.nodeName === 'BR' || (body.lastChild.nodeType === Node.TEXT_NODE && !body.lastChild.textContent.trim()))) {
        body.lastChild.remove();
      }
    });
    review.querySelectorAll('table.trackratings').forEach(polishCatalogTrackRatings);
  });
}

/** Track ratings: a counted toggle over a compact two-column list. Keeps RYM's ids so its toggle still works. */
function polishCatalogTrackRatings(table) {
  const header = table.previousElementSibling;
  const rows = [...table.rows];
  if (!header || !header.classList.contains('track_rating_header') || !rows.length) return;
  if (rows.some((row) => row.cells.length !== 3)) return;
  if (rows.some((row) => row.cells[2].children.length && !row.cells[2].querySelector('.rym-ext-catalog-stars'))) return;

  const list = document.createElement('div');
  list.className = 'rym-ext-tracks';
  list.id = table.id;
  if (table.style.display === 'none') list.style.display = 'none';

  const grid = document.createElement('div');
  grid.className = 'rym-ext-tracks-grid';
  const split = rows.length > 6;
  if (split) {
    grid.classList.add('is-split');
    grid.style.setProperty('--rym-ext-track-rows', String(Math.ceil(rows.length / 2)));
  }
  const numWidth = Math.max(...rows.map((row) => row.cells[0].textContent.trim().length));
  grid.style.setProperty('--rym-ext-track-num', `${Math.max(numWidth, 1)}ch`);

  let rated = 0;
  rows.forEach((row) => {
    const [numCell, titleCell, ratingCell] = row.cells;
    const item = document.createElement('div');
    item.className = 'rym-ext-track';

    const num = document.createElement('span');
    num.className = 'rym-ext-track-num';
    num.textContent = numCell.textContent.trim();

    const title = document.createElement('span');
    title.className = 'rym-ext-track-title';
    title.title = titleCell.textContent.trim();
    while (titleCell.firstChild) title.appendChild(titleCell.firstChild);

    const score = document.createElement('span');
    score.className = 'rym-ext-track-score';
    const stars = ratingCell.querySelector('.rym-ext-catalog-stars');
    const value = stars ? parseFloat(stars.style.getPropertyValue('--rym-stars')) : 0;
    if (value) {
      rated += 1;
      score.appendChild(stars);
    } else {
      item.classList.add('is-unrated');
      score.textContent = '–';
    }

    item.append(num, title, score);
    grid.appendChild(item);
  });
  list.appendChild(grid);
  table.replaceWith(list);

  const count = document.createElement('span');
  count.className = 'rym-ext-tracks-count';
  count.textContent = rated === rows.length ? String(rated) : `${rated}/${rows.length}`;
  const label = header.firstElementChild;
  if (label) label.after(count);
  header.classList.add('rym-ext-tracks-toggle');
  header.setAttribute('role', 'button');
  header.setAttribute('aria-controls', list.id);
  const syncExpanded = () => header.setAttribute('aria-expanded', String(list.style.display !== 'none'));
  syncExpanded();
  header.addEventListener('click', syncExpanded);
  header.tabIndex = 0;
  header.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    header.click();
  });
}

/** On the reviews page the review sits in the release cell, beside a larger cover. */
function mergeMusicCatalogReviews(table) {
  table.querySelectorAll('td.or_q_review_td').forEach((cell) => {
    const row = cell.parentElement;
    const item = row.previousElementSibling;
    const host = item && item.querySelector(':scope > td.or_q_albumartist_td');
    if (!host || row.cells.length !== 1) return;
    while (cell.firstChild) host.appendChild(cell.firstChild);
    item.classList.add('rym-ext-review-item');
    row.remove();
  });

  const head = table.rows[0];
  const sort = document.createElement('div');
  sort.className = 'rym-ext-review-sort';
  const label = document.createElement('span');
  label.className = 'rym-ext-review-sort-label';
  label.textContent = 'Sort';
  sort.appendChild(label);
  head.querySelectorAll('th:not(.rym-ext-film-col-empty) a').forEach((link) => {
    const text = link.textContent.trim().replace(/^\((.*)\)$/, '$1');
    if (/^art$/i.test(text)) return;
    link.textContent = text;
    const key = (link.getAttribute('href') || '').match(/ss\.([a-z])/);
    const current = location.pathname.match(/ss\.([a-z])/);
    if (key && current && key[1] === current[1]) link.classList.add('is-active');
    sort.appendChild(link);
  });
  if (sort.querySelector('a')) table.before(sort);
  head.classList.add('rym-ext-review-head');

  [...table.rows].forEach((item) => {
    const block = item.querySelector(':scope > td.or_q_albumartist_td > .or_q_albumartist');
    if (!block) return;
    const dateCell = item.querySelector(':scope > td.or_q_rating_date_d');
    const starCell = item.querySelector(':scope > td.or_q_rating_date_s');
    const meta = document.createElement('div');
    meta.className = 'rym-ext-review-meta';

    const stars = starCell && starCell.querySelector('.rym-ext-catalog-stars, img[alt*="star"]');
    if (stars) meta.appendChild(stars);

    const date = dateCell && dateCell.querySelector('.date_element');
    if (date) {
      const part = (name) => (date.querySelector(`.date_element_${name}`)?.textContent || '').trim();
      const when = document.createElement('span');
      when.className = 'rym-ext-review-date';
      when.textContent = [part('month'), part('day')].filter(Boolean).join(' ') + (part('year') ? `, ${part('year')}` : '');
      if (when.textContent.replace(/[,\s]/g, '')) meta.appendChild(when);
    } else if (dateCell && dateCell.textContent.trim()) {
      const when = document.createElement('span');
      when.className = 'rym-ext-review-date';
      when.textContent = dateCell.textContent.trim();
      meta.appendChild(when);
    }

    if (meta.childElementCount) {
      const title = block.querySelector(':scope > i');
      if (title) title.after(meta);
      else block.appendChild(meta);
    }
    if (dateCell) dateCell.classList.add('rym-ext-film-col-empty');
    if (starCell) starCell.classList.add('rym-ext-film-col-empty');
  });
}

/** Wishlist: two columns of entries with the date added under each title and remove on the right. */
function layoutMusicWishlist(table, { added = false, defaultSort = '' } = {}) {
  const items = [...table.rows].filter((row) => row.querySelector(':scope > td.or_q_albumartist_td'));
  const known = /^or_q_(album|thumb_album|small_album|rating_date_d|rating_date_s|albumartist_td|ownership_td|tags_td)$/;
  if (!items.length || items.some((row) => [...row.cells].some((cell) => !known.test(cell.classList[0] || '')))) return false;
  if ([...table.rows].some((row, i) => i > 0 && !items.includes(row) && !row.querySelector(':scope > td.or_q_review_td'))) return false;

  mergeMusicCatalogReviews(table);
  if (defaultSort && !/ss\.[a-z]/.test(location.pathname)) {
    table.parentElement.querySelector(`.rym-ext-review-sort a[href*="ss.${defaultSort}"]`)?.classList.add('is-active');
  }

  items.forEach((row) => {
    row.classList.add('rym-ext-wish-item');
    const date = row.querySelector('.rym-ext-review-date');
    if (date && added) date.textContent = `Added ${date.textContent}`;

    const actions = row.querySelector(':scope > td.or_q_album');
    if (actions && !actions.querySelector('a, button, input, img')) actions.classList.add('rym-ext-film-col-empty');
    actions?.querySelectorAll('a.darkred_btn').forEach((btn) => {
      if (btn.textContent.trim().toUpperCase() !== 'X') return;
      btn.classList.add('rym-ext-wish-remove');
      btn.textContent = '×';
      btn.title = 'Remove from wishlist';
      btn.setAttribute('aria-label', 'Remove from wishlist');
      btn.setAttribute('role', 'button');
      btn.tabIndex = 0;
      btn.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        btn.click();
      });
    });
  });
  return true;
}

/** Start each review under the release column instead of running it across the whole table. */
function alignMusicCatalogReviews(table) {
  table.querySelectorAll('td.or_q_review_td').forEach((cell) => {
    const row = cell.parentElement;
    const item = row.previousElementSibling;
    if (!item || row.cells.length !== 1) return;
    const cells = [...item.cells].filter((c) => !c.classList.contains('rym-ext-film-col-empty'));
    const index = cells.findIndex((c) => c.classList.contains('or_q_albumartist_td'));
    if (index < 1) return;
    const span = (list) => list.reduce((sum, c) => sum + (c.colSpan || 1), 0);
    const gutter = document.createElement('td');
    gutter.className = 'rym-ext-catalog-review-gutter';
    gutter.colSpan = span(cells.slice(0, index));
    cell.colSpan = span(cells.slice(index));
    cell.before(gutter);
    item.classList.add('rym-ext-catalog-has-review');
  });
}

/** Music rows: one artist line, then title, then label and genres without the blank line breaks. */
function polishMusicCatalogMeta(table) {
  table.querySelectorAll('.or_q_albumartist').forEach((block) => {
    if (block.dataset.rymMusic === '1') return;
    block.dataset.rymMusic = '1';
    block.querySelectorAll(':scope > br').forEach((br) => br.remove());

    const title = block.querySelector(':scope > i');
    if (title) {
      const artists = document.createElement('div');
      artists.className = 'rym-ext-catalog-artists';
      while (block.firstChild && block.firstChild !== title) artists.appendChild(block.firstChild);
      if (artists.textContent.trim()) block.prepend(artists);
    }

    const meta = block.querySelector(':scope > div.smallgray');
    if (!meta) return;
    const label = document.createElement('span');
    label.className = 'rym-ext-catalog-label';
    const genres = document.createElement('span');
    genres.className = 'rym-ext-catalog-genres';
    let target = label;
    [...meta.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE && target === label && node.textContent.includes('|')) {
        const cut = node.textContent.indexOf('|');
        label.appendChild(document.createTextNode(node.textContent.slice(0, cut)));
        target = genres;
        genres.appendChild(document.createTextNode(node.textContent.slice(cut + 1)));
        return;
      }
      if (target === label && node.nodeType === Node.ELEMENT_NODE && node.matches('a.genre')) target = genres;
      target.appendChild(node);
    });

    label.querySelectorAll('a.label').forEach((link) => {
      if (/^\(No Label\)$/i.test(link.textContent.trim())) link.remove();
    });
    [...label.childNodes].forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      node.textContent = node.textContent.replace(/\(No Label\)/i, '').replace(/\bn\/a\b/i, '');
    });
    const trim = (el) => {
      const first = el.firstChild;
      const last = el.lastChild;
      if (first && first.nodeType === Node.TEXT_NODE) first.textContent = first.textContent.trimStart();
      if (last && last.nodeType === Node.TEXT_NODE) last.textContent = last.textContent.trimEnd();
    };
    trim(label);
    trim(genres);

    meta.className = 'rym-ext-catalog-meta';
    meta.replaceChildren();
    if (label.textContent.trim()) meta.appendChild(label);
    if (genres.textContent.trim()) meta.appendChild(genres);
    if (!meta.childElementCount) meta.remove();
  });
}

/** Film rows put the year, director, cast, and genres in one run of text. Split that into lines. */
function polishFilmCatalogCredits(table) {
  table.querySelectorAll('.or_q_albumartist').forEach((block) => {
    if (block.dataset.rymFilm === '1') return;
    const link = block.querySelector(':scope > a.film');
    if (!link) return;
    block.dataset.rymFilm = '1';

    const grays = [...block.querySelectorAll(':scope > .smallgray')];
    const year = grays.find((el) => /^\([^)]+\)$/.test(el.textContent.trim()));
    const credits = grays.find((el) => el !== year);

    const heading = document.createElement('div');
    heading.className = 'rym-ext-film-heading';
    heading.appendChild(link);
    if (year) heading.appendChild(year);

    const director = document.createElement('div');
    director.className = 'rym-ext-film-director';
    const cast = document.createElement('div');
    cast.className = 'rym-ext-film-cast';
    const genres = document.createElement('div');
    genres.className = 'rym-ext-film-genres';

    if (credits) {
      let mode = '';
      const buckets = { director: [], cast: [], genres: [] };
      [...credits.childNodes].forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = node.textContent;
          if (/Director:/i.test(text)) {
            mode = 'director';
            return;
          }
          if (/Starring:/i.test(text)) {
            mode = 'cast';
            return;
          }
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.matches('a.film_genre')) {
          mode = 'genres';
          buckets.genres.push(node);
          return;
        }
        if (node.tagName === 'B' && (mode === 'director' || mode === 'cast')) buckets[mode].push(node);
      });

      const fill = (el, items) => {
        items.forEach((item, index) => {
          if (index) el.appendChild(document.createTextNode(', '));
          el.appendChild(item);
        });
      };
      fill(director, buckets.director);
      fill(cast, buckets.cast);
      fill(genres, buckets.genres);
    }

    block.replaceChildren(heading);
    if (director.childNodes.length) block.appendChild(director);
    if (cast.childNodes.length) block.appendChild(cast);
    if (genres.childNodes.length) block.appendChild(genres);
  });
}

/** Ownership and tags are often blank on a film collection. Drop those columns when every cell is empty. */
function hideEmptyFilmCatalogColumns(table) {
  const bodyRows = [...table.rows].filter((row) => row.querySelector('.or_q_albumartist'));
  const head = table.querySelector('tr');
  if (!bodyRows.length || !head) return;

  const columns = [
    { cell: '.or_q_ownership_td', header: /^ownership$/i },
    { cell: '.or_q_tags_td', header: /^tags$/i },
  ];
  let hidden = 0;
  columns.forEach(({ cell, header }) => {
    const cells = bodyRows.map((row) => row.querySelector(cell));
    if (cells.some((el) => el && el.textContent.trim())) return;
    cells.forEach((el) => el && el.classList.add('rym-ext-film-col-empty'));
    [...head.cells].forEach((th) => {
      if (header.test(th.textContent.trim())) th.classList.add('rym-ext-film-col-empty');
    });
    hidden += 1;
  });

  if (!hidden) return;
  table.querySelectorAll('.or_q_review_td').forEach((cell) => {
    cell.colSpan = Math.max(1, (cell.colSpan || 1) - hidden);
  });
}

/** Genre index: filter field, keyboard toggles, and a tidier news header. */
function polishGenresIndex() {
  if (location.pathname !== '/genres' && location.pathname !== '/genres/') return;
  document.documentElement.classList.add('rym-ext-genres-page');
  const section = document.getElementById('page_genre_index_section_hierarchy');
  const heading = section?.querySelector(':scope > h2');
  if (!heading || heading.dataset.rymGenres === '1') return;
  heading.dataset.rymGenres = '1';

  document.querySelectorAll('.page_genre_index_news_item_main_header').forEach((head) => {
    [...head.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE && /^[\s|]*$/.test(node.textContent)) node.remove();
    });
  });

  const items = [...section.querySelectorAll('.page_genre_index_hierarchy_item')];
  items.forEach((item) => {
    const toggle = item.querySelector('.page_genre_index_hierarchy_item_expand');
    if (!toggle) return;
    toggle.setAttribute('role', 'button');
    toggle.tabIndex = 0;
    const sync = () => toggle.setAttribute('aria-expanded', String(item.classList.contains('expanded')));
    sync();
    new MutationObserver(sync).observe(item, { attributes: true, attributeFilter: ['class'] });
    toggle.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      toggle.click();
    });
  });

  const bar = document.createElement('div');
  bar.className = 'rym-ext-gi-bar';
  heading.before(bar);
  const input = document.createElement('input');
  input.type = 'search';
  input.className = 'rym-ext-gi-filter';
  input.placeholder = 'Filter genres';
  input.setAttribute('aria-label', 'Filter genres');
  bar.append(heading, input);

  const empty = document.createElement('p');
  empty.className = 'rym-ext-gi-empty';
  empty.textContent = 'No genres match that filter.';
  empty.hidden = true;
  bar.after(empty);

  const text = new Map(items.map((item) => [item, item.querySelector('.page_genre_index_hierarchy_item_main_inner')?.textContent.toLowerCase() || '']));
  const group = section.querySelector('.page_genre_index_hierarchy_uncategorized');
  const groupHeading = group?.previousElementSibling;
  input.addEventListener('input', () => {
    const query = input.value.trim().toLowerCase();
    let shown = 0;
    items.forEach((item) => {
      const match = !query || text.get(item).includes(query);
      item.classList.toggle('rym-ext-gi-hidden', !match);
      if (match) shown++;
    });
    const groupEmpty = group && !group.querySelector('.page_genre_index_hierarchy_item:not(.rym-ext-gi-hidden)');
    group?.classList.toggle('rym-ext-gi-hidden', Boolean(groupEmpty));
    if (groupHeading?.tagName === 'H3') groupHeading.classList.toggle('rym-ext-gi-hidden', Boolean(groupEmpty));
    empty.hidden = shown > 0;
  });
}

/** Lists portal: mark the page so expand bars and the top gap can be restyled. */
function polishListsIndex() {
  if (/^\/list_classifier(\/|$)/.test(location.pathname)) polishListCategories();
  else if (!/^\/lists(\/|$)/.test(location.pathname)) return;
  document.documentElement.classList.add('rym-ext-lists-index-page');
  const missing = (img) => /artwork_missing/.test(img.getAttribute('src') || img.dataset.src || '');
  const keyboard = (el) => {
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      el.click();
    });
  };
  document.querySelectorAll('a.listportal_link_item:not([href])').forEach(keyboard);

  const previews = [];
  document.querySelectorAll('.listportal_itembox').forEach((item) => {
    if (item.dataset.rymListsIndex === '1') return;
    item.dataset.rymListsIndex = '1';

    const meta = item.querySelector('.listportal_item_authorbox');
    const avatar = item.querySelector('.listportal_item_profilepic');
    if (meta && avatar) {
      const link = avatar.closest('a') || avatar;
      if (missing(avatar)) link.remove();
      else {
        link.classList.add('rym-ext-lists-avatar');
        link.tabIndex = -1;
        meta.prepend(link);
      }
    }
    const art = item.querySelector('.listportal_item_art');
    if (art && missing(art)) art.classList.add('rym-ext-lists-noart');

    const desc = item.querySelector('.listportal_item_description');
    const body = desc && desc.querySelector(':scope > div > div:first-child');
    if (!body) return;
    if (!body.textContent.trim() && !body.querySelector('img, iframe, .youtube_container')) {
      desc.remove();
      item.classList.add('rym-ext-lists-brief');
      return;
    }
    const text = body.querySelector(':scope > .rendered_text');
    if (text) {
      let run = [];
      let seen = false;
      const flush = (edge) => {
        run.filter((n) => n.nodeName === 'BR').forEach((br, i) => {
          if (edge || i > 1) br.remove();
          else if (i === 1) {
            const gap = document.createElement('span');
            gap.className = 'rym-ext-lists-gap';
            br.replaceWith(gap);
          }
        });
        run = [];
      };
      [...text.childNodes].forEach((node) => {
        if (node.nodeName === 'BR' || (node.nodeType === Node.TEXT_NODE && !node.textContent.trim())) run.push(node);
        else { flush(!seen); seen = true; }
      });
      flush(true);
    }

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'rym-ext-lists-more';
    const set = (open) => {
      desc.classList.toggle('is-open', open);
      toggle.textContent = open ? 'Show less' : 'Read more';
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', () => {
      const open = !desc.classList.contains('is-open');
      set(open);
      if (!open && item.getBoundingClientRect().top < 0) item.scrollIntoView({ block: 'start' });
    });
    set(false);
    desc.classList.add('rym-ext-lists-desc');
    body.classList.add('rym-ext-lists-body');
    desc.replaceChildren(body, toggle);
    previews.push({ desc, body });
  });

  const measure = () => previews.forEach(({ desc, body }) => {
    if (desc.classList.contains('is-open')) return;
    desc.classList.add('is-clamped');
    desc.classList.toggle('is-clamped', body.scrollHeight > body.clientHeight + 24);
  });
  measure();
  window.addEventListener('load', measure);
  let timer = 0;
  window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(measure, 150); });
}

/** List categories (/list_classifier/): rebuilt in the lists index frame so both share one style. */
function polishListCategories() {
  const content = document.getElementById('content');
  if (!content || content.querySelector('.listportal_page_container')) return;
  const make = (tag, cls, ...kids) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.append(...kids.filter(Boolean));
    return el;
  };
  const link = (href, text, cls) => {
    const a = make('a', cls, text);
    a.setAttribute('href', href);
    return a;
  };
  const isGroup = (el) => el.nodeName === 'DIV' && el.querySelector(':scope > b > a.genre');
  const isDesc = (el) => el.nodeName === 'DIV' && !isGroup(el) && el.querySelector(':scope > .rendered_text');
  const groups = [...content.children].filter(isGroup);
  const table = content.querySelector(':scope > table.mbgen');
  const crumb = content.querySelector(':scope > div:has(.ui_breadcrumb)');
  const index = /^\/list_classifier\/?$/.test(location.pathname);
  if (index ? !groups.length : !table) return;

  const shell = make('div', 'listportal_page_container rym-ext-cats');
  const title = index ? 'Lists' : (crumb?.querySelector('.ui_breadcrumb_item:last-child')?.textContent.trim() || 'Lists');
  const header = make('div', 'listportal_mobile_header', make('div', 'listportal header_text', make('h1', '', title)));
  const tabs = make('div', 'listportal_links',
    link('/lists/featured/', 'Featured lists', 'listportal_link_item'),
    link('/lists/popular/', 'Popular lists', 'listportal_link_item'),
    index ? make('span', 'listportal_link_item nolink', 'By category') : link('/list_classifier/', 'By category', 'listportal_link_item is-parent'),
    link('/lists/recent/', 'Recently updated', 'listportal_link_item'));

  const anchor = crumb || groups[0] || table;
  anchor.before(shell);
  document.documentElement.classList.add('rym-ext-list-cats');

  if (index) {
    crumb?.remove();
    shell.append(header, tabs);
    const tools = make('div', 'rym-ext-cats-tools');
    const filter = make('input', 'rym-ext-cats-filter');
    filter.type = 'search';
    filter.placeholder = 'Filter categories';
    filter.setAttribute('aria-label', 'Filter categories');
    const actions = make('div', 'rym-ext-cats-actions');
    content.querySelectorAll(':scope > a[href*="/admin/"]').forEach((a) => {
      a.textContent = a.textContent.replace(/New List classifier/i, 'New category').replace(/List classifier profile queue/i, 'Edit queue');
      actions.appendChild(a);
    });
    [...content.childNodes].forEach((n) => { if (n.nodeType === Node.TEXT_NODE && /^[\s|]*$/.test(n.textContent)) n.remove(); });
    tools.append(filter, actions);

    const entry = (a, cls) => {
      const name = make('span', 'rym-ext-cat-name', a);
      a.removeAttribute('title');
      return make('div', cls, make('div', 'rym-ext-cat-line', name));
    };
    const addEdit = (item, a) => {
      const line = item.firstElementChild;
      let edits = line.querySelector('.rym-ext-cat-edits');
      if (!edits) line.appendChild((edits = make('span', 'rym-ext-cat-edits')));
      if (/history/i.test(a.textContent)) a.textContent = 'history';
      edits.appendChild(a);
    };
    const addDesc = (item, div) => {
      div.removeAttribute('style');
      div.className = 'rym-ext-cat-desc';
      item.firstElementChild.after(div);
    };
    const fill = (src, host, owner) => {
      let item = owner;
      [...src.children].forEach((el) => {
        if (isGroup(el)) host.appendChild(group(el, false));
        else if (isDesc(el)) { if (item) addDesc(item, el); }
        else if (el.matches('a.genre')) host.appendChild((item = entry(el, 'rym-ext-cat')));
        else if (el.matches('a.smallgray')) { if (item) addEdit(item, el); }
        else if (el.matches('blockquote')) fill(el, host, item);
      });
    };
    const group = (src, top) => {
      const item = entry(src.querySelector(':scope > b > a.genre'), top ? 'rym-ext-cat-group is-top' : 'rym-ext-cat-group');
      const kids = make('div', 'rym-ext-cat-kids');
      [...src.children].forEach((el) => {
        if (el.matches('a.smallgray')) addEdit(item, el);
        else if (isDesc(el)) addDesc(item, el);
        else if (el.matches('blockquote')) fill(el, kids, null);
      });
      const n = kids.querySelectorAll('.rym-ext-cat-name').length;
      if (n) item.querySelector('.rym-ext-cat-name').appendChild(make('span', 'rym-ext-cat-count', String(n)));
      if (n > 12 && [...kids.children].every((k) => k.matches('.rym-ext-cat') && !k.querySelector('.rym-ext-cat-desc') && k.querySelector('.rym-ext-cat-name').textContent.length <= 6)) {
        kids.classList.add('is-compact');
      }
      item.appendChild(kids);
      src.remove();
      return item;
    };
    const tree = make('div', 'rym-ext-cats-tree', ...groups.map((g) => group(g, true)));
    const empty = make('div', 'rym-ext-cats-empty', 'No categories match.');
    empty.hidden = true;

    const apply = (item, term, inherited) => {
      const own = item.querySelector(':scope > .rym-ext-cat-line a').textContent.toLowerCase();
      const hit = inherited || !term || own.includes(term);
      let any = hit;
      item.querySelectorAll(':scope > .rym-ext-cat-kids > *').forEach((kid) => { if (apply(kid, term, hit)) any = true; });
      item.hidden = !any;
      return any;
    };
    filter.addEventListener('input', () => {
      const term = filter.value.trim().toLowerCase();
      let any = false;
      [...tree.children].forEach((g) => { if (apply(g, term, false)) any = true; });
      empty.hidden = any;
    });
    filter.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { filter.value = ''; filter.dispatchEvent(new Event('input')); }
      if (e.key === 'Enter') {
        const term = filter.value.trim().toLowerCase();
        const first = term && [...tree.querySelectorAll('.rym-ext-cat-name a')].find((a) => a.textContent.toLowerCase().includes(term));
        if (first) first.click();
      }
    });
    shell.append(tools, tree, empty);
    return;
  }

  const crumbs = crumb?.querySelector('.ui_breadcrumb');
  if (crumbs) {
    const li = make('li', 'ui_breadcrumb_item', link('/list_classifier/', 'Categories', 'ui_breadcrumb_link'));
    crumbs.lastElementChild?.before(li);
    shell.appendChild(crumbs);
    crumb.remove();
  }
  const code = content.querySelector(':scope > .shortcut');
  if (code) {
    code.removeAttribute('style');
    header.firstElementChild.appendChild(code);
  }
  shell.append(header, tabs);
  [...content.children].filter(isDesc).forEach((div) => {
    div.removeAttribute('style');
    div.className = 'rym-ext-cat-desc is-intro';
    tabs.before(div);
  });

  const pagers = [...content.querySelectorAll(':scope > .medium')].filter((p) => p.querySelector('.navspan'));
  pagers.forEach((p) => {
    p.removeAttribute('style');
    p.className = 'rym-ext-cats-pager';
    p.querySelectorAll('.navlinknext').forEach((a) => { a.textContent = 'Next'; });
    p.querySelectorAll('.navlinkprev').forEach((a) => { a.textContent = 'Previous'; });
    p.querySelectorAll('.navdot').forEach((d) => { d.textContent = '…'; });
  });
  const main = make('div', 'listportal_main_content');
  [...table.rows].forEach((row) => {
    const name = row.querySelector('b > a.list');
    if (!name || row.cells.length !== 2) return;
    const [artCell, cell] = row.cells;
    const href = name.getAttribute('href');
    let img = artCell.querySelector('img');
    if (img) { img.removeAttribute('style'); img.removeAttribute('width'); }
    else { img = make('img'); img.dataset.src = 'artwork_missing'; }
    img.classList.add('listportal_item_art');
    const art = link(href, '', '');
    art.appendChild(img);
    name.className = 'listportal_item_title';

    const meta = make('div', 'listportal_item_authorbox');
    const quote = cell.querySelector(':scope > blockquote');
    const host = quote || cell;
    const author = [...host.querySelectorAll(':scope > a.user')].pop();
    if (author) {
      let tail = '';
      for (let n = author.nextSibling; n; n = n.nextSibling) tail += n.textContent;
      author.className = 'listportal_item_author';
      meta.appendChild(author);
      tail = tail.replace(/^[\s;,]+/, '').trim();
      if (tail) meta.appendChild(make('span', 'listportal_item_numitems', tail));
    }
    const body = make('div');
    if (quote) {
      for (const n of [...quote.childNodes]) {
        if (n.nodeType === Node.TEXT_NODE && /Author:\s*$/.test(n.textContent)) break;
        body.appendChild(n);
      }
      while (body.lastChild && (body.lastChild.nodeName === 'BR' || (body.lastChild.nodeType === 3 && !body.lastChild.textContent.trim()))) body.lastChild.remove();
    }
    const text = make('div', 'listportal_textbox', name, meta, make('div', 'listportal_item_description', make('div', '', body)));
    main.appendChild(make('div', 'listportal_itembox', make('div', 'listportal_item_artbox', art), text));
  });
  if (!main.childElementCount) main.appendChild(make('div', 'rym-ext-cats-empty', 'No lists in this category yet.'));
  table.remove();
  if (pagers[0]) shell.appendChild(pagers[0]);
  shell.appendChild(main);
  if (pagers[1]) shell.appendChild(pagers[1]);
}

/** A member's list directory, which is still the old blue table header. */
function polishUserListsPage() {
  if (!/^\/list\/[^/]+\/?$/.test(location.pathname)) return;
  document.documentElement.classList.add('rym-ext-user-lists-page');
  const table = document.querySelector('#content > table.mbgen');
  if (!table || table.dataset.rymUserLists === '1') return;
  table.dataset.rymUserLists = '1';
  const bar = document.createElement('div');
  bar.className = 'bubble_header bubble_header_venue-section rym-ext-catalog-bar';
  const label = document.createElement('span');
  label.className = 'rym-ext-music-title-label';
  label.textContent = 'lists';
  bar.appendChild(label);
  const actions = document.createElement('div');
  actions.className = 'rym-ext-catalog-actions';
  document.querySelectorAll('#content a.btn').forEach((btn) => {
    if (table.contains(btn)) return;
    const holder = btn.parentElement;
    actions.appendChild(btn);
    if (holder && !holder.querySelector('a, button, input') && !holder.textContent.trim()) holder.remove();
  });
  if (actions.childElementCount) bar.appendChild(actions);
  table.before(bar);

  const rows = [...table.rows].filter((row) => row.querySelector('a.listpage_list'));
  rows.forEach((row) => {
    row.classList.add('rym-ext-list-row');
    const art = row.querySelector('td.list_art');
    if (art && !art.querySelector('img')) {
      art.classList.add('is-empty');
      if (!art.querySelector('.rym-ext-list-art-empty')) {
        const blank = document.createElement('span');
        blank.className = 'rym-ext-list-art-empty';
        art.appendChild(blank);
      }
    }
    const meta = row.querySelector('.smallgray');
    if (!meta || meta.dataset.rymListMeta === '1') return;
    meta.dataset.rymListMeta = '1';
    const parts = meta.textContent.split('|').map((part) => part.trim()).filter(Boolean);
    meta.replaceChildren();
    parts.forEach((part) => {
      const bit = document.createElement('span');
      bit.textContent = part.replace(/^Created:\s*/i, '').replace(/^Updated:\s*/i, 'Updated ');
      meta.appendChild(bit);
    });
  });

  if (!rows.length) {
    table.hidden = true;
    const note = document.createElement('div');
    note.className = 'rym-ext-lists-empty';
    note.textContent = 'No lists yet.';
    table.after(note);
  }
}

/** Turn the host pager arrows into Previous and Next, and mark the current page. */
function polishPagination() {
  document.querySelectorAll('.navspan').forEach((nav) => {
    if (nav.dataset.rymPager === '1') return;
    nav.dataset.rymPager = '1';
    nav.setAttribute('role', 'navigation');
    nav.setAttribute('aria-label', 'Pagination');
    const prev = nav.querySelector('a.navlinkprev');
    const next = nav.querySelector('a.navlinknext');
    if (prev) {
      prev.textContent = 'Previous';
      prev.setAttribute('aria-label', 'Previous page');
    }
    if (next) {
      next.textContent = 'Next';
      next.setAttribute('aria-label', 'Next page');
    }
    nav.querySelector('.navlinkcurrent')?.setAttribute('aria-current', 'page');
  });
}

/** One published list: gold hairline actions and circular comment portraits. */
function polishSingleListPage() {
  if (!/^\/list\/[^/]+\/[^/]+/.test(location.pathname)) return;
  document.documentElement.classList.add('rym-ext-list-page');
  document.querySelectorAll('#user_list tr').forEach((row) => {
    const blank = !row.textContent.trim() && !row.querySelector('img, picture');
    if (!row.cells.length || blank) row.classList.add('rym-ext-list-spacer');
    if (row.cells.length === 1 && /suggested by:/i.test(row.textContent)) row.classList.add('rym-ext-list-credit');
    const art = row.querySelector(':scope > td.list_art');
    const entry = art?.nextElementSibling;
    if (entry?.textContent.trim()) {
      entry.classList.add('rym-ext-list-entry');
      const noted = [...entry.querySelectorAll('.rendered_text')].some((note) => !note.closest('.generic_title') && note.textContent.trim());
      const hasCover = art.querySelector('img') || entry.classList.contains('main_entry');
      row.classList.toggle('rym-ext-list-brief', Boolean(hasCover) && !noted && entry.textContent.trim().length < 160);
    }
  });
  document.querySelectorAll('#user_list .rendered_text').forEach((note) => {
    if (note.dataset.rymListBreaks === '1') return;
    note.dataset.rymListBreaks = '1';
    let run = [];
    const flush = () => {
      const breaks = run.filter((node) => node.nodeName === 'BR');
      breaks.slice(2).forEach((br) => br.remove());
      run = [];
    };
    [...note.childNodes].forEach((node) => {
      if (node.nodeName === 'BR' || (node.nodeType === Node.TEXT_NODE && !node.textContent.trim())) run.push(node);
      else flush();
    });
    flush();
  });
  const meta = document.querySelector('#content > .row .large-8 > p[style*="mono-6"]');
  if (meta && meta.dataset.rymListMeta !== '1') {
    meta.dataset.rymListMeta = '1';
    [...meta.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) node.textContent = node.textContent.replace(/\[List\d+\]\s*\|\s*/, '');
    });
  }
  document.querySelectorAll('.btn, #list_comments_dummybutton').forEach((btn) => {
    if (btn.classList.contains('darkred_btn') || btn.classList.contains('rym-ext-gold-btn')) return;
    const bg = getComputedStyle(btn).backgroundColor;
    if (btn.id === 'list_comments_dummybutton' || btn.classList.contains('blue_btn') || bg === 'rgb(100, 181, 246)' || bg === 'rgb(0, 110, 209)') {
      btn.classList.add('rym-ext-gold-btn');
    }
  });
  document.querySelectorAll('table.commenttbl img').forEach((img) => {
    img.classList.add('rym-ext-comment-avatar');
  });
  document.querySelectorAll('#content img').forEach((img) => {
    if (img.classList.contains('rym-ext-comment-avatar') || img.closest('table.commenttbl')) return;
    if (img.getBoundingClientRect().width >= 48) img.classList.add('rym-ext-list-cover');
  });
  const comments = [...document.querySelectorAll('div, h2, h3, b, strong, span')].find((el) => (
    el.children.length === 0 && el.textContent.trim() === 'Comments'
  ));
  if (comments && !comments.querySelector('.rym-ext-music-title-label') && !comments.classList.contains('rym-ext-music-title-label')) {
    comments.classList.add('rym-ext-music-title-label', 'rym-ext-list-comments-label');
  }
}

/** Chart index: mark the open period and the top three ranks. */
function polishChartsPage() {
  if (!document.documentElement.classList.contains('page_charts')) return;
  markChartChrome();
  if (document.documentElement.dataset.rymChartsWatch === '1') return;
  document.documentElement.dataset.rymChartsWatch = '1';
  watchChartFilterOptions();
  animateMiniCharts();
  const list = document.querySelector('#page_charts_section_charts');
  if (!list || typeof MutationObserver === 'undefined') return;
  let frame = 0;
  new MutationObserver(() => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      markChartChrome();
    });
  }).observe(list, { childList: true, subtree: true });
}

function markChartChrome() {
  const raw = location.pathname.split('/').filter(Boolean);
  const paged = raw[0] === 'charts' && raw.length >= 5 && /^\d+$/.test(raw[raw.length - 1]);
  const period = `/${(paged ? raw.slice(0, -1) : raw).join('/')}`;
  document.querySelectorAll('a.btn_page_charts_common_charts').forEach((link) => {
    const href = (link.getAttribute('href') || '').replace(/\/+$/, '');
    link.classList.toggle('rym-ext-chart-current', href === period);
  });
  document.querySelectorAll('#page_charts_section_charts .page_charts_section_charts_item').forEach((item, index) => {
    item.classList.toggle('rym-ext-chart-podium', !paged && index < 3);
  });
  document.querySelectorAll('#page_charts_section_charts :is(.page_charts_section_charts_item_details_ratings, .page_charts_section_charts_item_details_reviews) .abbr').forEach((count) => {
    count.classList.toggle('rym-ext-chart-single', count.textContent.trim() === '1');
  });
  document.querySelectorAll('#page_sections_charts .ui_pagination_prev_label').forEach((label) => {
    if (label.textContent !== 'Previous') label.textContent = 'Previous';
  });
}

/** RYM marks the chosen filter option only by which radio icon it shows. */
function watchChartFilterOptions() {
  const lists = [...document.querySelectorAll('.chart_ui_filter_list')];
  if (!lists.length) return;
  const sync = () => {
    lists.forEach((list) => {
      if (list.style.display === 'none') return;
      list.querySelectorAll('.page_chart_query_item_option').forEach((option) => {
        const on = option.querySelector('.page_chart_query_item_option_icon i.fa');
        option.classList.toggle('rym-ext-ch-option-on', !!on && getComputedStyle(on).display !== 'none');
      });
    });
  };
  const observer = new MutationObserver(sync);
  lists.forEach((list) => observer.observe(list, { attributes: true, attributeFilter: ['style'] }));
  const query = document.querySelector('#page_chart_query');
  if (query) observer.observe(query, { attributes: true, attributeFilter: ['class'] });
  sync();
}

/** Soundtrack, live and archival sections open and close on a spring simulated each frame. */
function animateMiniCharts() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.page_charts_section_mini_charts_chart').forEach((frame) => {
    const content = frame.querySelector(':scope > .page_section_collapsible_content');
    if (!content || frame.dataset.rymSpring === '1') return;
    frame.dataset.rymSpring = '1';

    let open = frame.classList.contains('shown');
    let progress = open ? 1 : 0;
    let velocity = 0;
    let raf = 0;
    let last = 0;
    let full = 0;
    let rows = [];

    const paint = () => {
      const p = Math.max(0, progress);
      content.style.setProperty('height', `${(full * p).toFixed(2)}px`, 'important');
      content.style.setProperty('opacity', Math.min(1, p * 1.6).toFixed(3), 'important');
      const count = rows.length;
      rows.forEach((row, i) => {
        const start = count > 1 ? (i / (count - 1)) * 0.45 : 0;
        const t = Math.min(1, Math.max(0, (p - start) / 0.55));
        const eased = 1 - (1 - t) ** 3;
        row.style.setProperty('opacity', eased.toFixed(3), 'important');
        row.style.setProperty('transform', `translateY(${((1 - eased) * -10).toFixed(2)}px)`, 'important');
      });
    };

    const settle = () => {
      raf = 0;
      progress = open ? 1 : 0;
      velocity = 0;
      ['display', 'height', 'opacity', 'overflow'].forEach((prop) => content.style.removeProperty(prop));
      rows.forEach((row) => {
        row.style.removeProperty('opacity');
        row.style.removeProperty('transform');
      });
    };

    const step = (now) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      const target = open ? 1 : 0;
      const stiffness = open ? 170 : 260;
      const damping = open ? 22 : 32;
      for (let i = 0; i < 4; i++) {
        const h = dt / 4;
        velocity += ((target - progress) * stiffness - velocity * damping) * h;
        progress += velocity * h;
      }
      if (!open && progress <= 0.002) {
        settle();
        return;
      }
      if (Math.abs(target - progress) < 0.002 && Math.abs(velocity) < 0.02) {
        settle();
        return;
      }
      paint();
      raf = requestAnimationFrame(step);
    };

    new MutationObserver(() => {
      const next = frame.classList.contains('shown');
      if (next === open) return;
      open = next;
      if (reduced.matches) {
        if (raf) cancelAnimationFrame(raf);
        settle();
        return;
      }
      content.style.setProperty('display', 'block', 'important');
      content.style.setProperty('overflow', 'hidden', 'important');
      content.style.setProperty('height', 'auto', 'important');
      full = content.getBoundingClientRect().height;
      rows = [...content.querySelectorAll('.component_discography_item, .page_charts_section_mini_charts_actions')];
      paint();
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(step);
      }
    }).observe(frame, { attributes: true, attributeFilter: ['class'] });
  });
}

/** Play history: a page heading, year groups and shorter dates. */
function polishPlayHistoryPage() {
  const match = location.pathname.match(/^\/play-history\/([^/]+)/);
  const list = document.querySelector('#content > #play_history');
  if (!match || !list || list.dataset.rymPlayHistory === '1') return;
  list.dataset.rymPlayHistory = '1';
  document.documentElement.classList.add('rym-ext-play-history-page');

  const user = decodeURIComponent(match[1]);
  const head = document.createElement('div');
  head.className = 'rym-ext-ph-head';
  const titles = document.createElement('div');
  const title = document.createElement('h1');
  title.textContent = 'Play history';
  const by = document.createElement('p');
  const link = document.createElement('a');
  link.href = `/~${encodeURIComponent(user)}`;
  link.textContent = user;
  by.append(link);
  titles.append(title, by);
  head.append(titles);
  const pager = list.previousElementSibling;
  if (pager && pager.tagName === 'DIV') {
    pager.before(head);
    if (pager.querySelector('.navspan')) head.append(pager);
  } else {
    list.before(head);
  }

  const items = [...list.querySelectorAll(':scope > .play_history_item')];
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'rym-ext-ph-empty';
    empty.textContent = 'Nothing played yet.';
    list.append(empty);
    return;
  }

  let year = '';
  items.forEach((item) => {
    const date = item.querySelector('.play_history_item_date');
    const parts = date && date.textContent.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (parts) {
      const when = new Date(Number(parts[3]), Number(parts[1]) - 1, Number(parts[2]));
      if (parts[3] !== year) {
        year = parts[3];
        const group = document.createElement('h2');
        group.className = 'rym-ext-ph-year';
        group.textContent = year;
        item.before(group);
      }
      date.title = date.textContent.trim();
      date.textContent = when.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    const art = item.querySelector('.play_history_artbox img');
    if (art && /artwork_missing/.test(art.getAttribute('src') || '')) item.classList.add('rym-ext-ph-no-art');
    const remove = item.querySelector('.play_history_item_delete a');
    if (remove) {
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove from play history');
    }
  });
}

/** Inbox and outbox: quieter labels, shorter dates, and a header row for each mailbox. */
function polishMessagesPage() {
  if (/^\/messages\/view\/?$/.test(location.pathname)) {
    polishMessageViewPage();
    return;
  }
  if (/^\/messages\/compose\/?$/.test(location.pathname)) {
    polishMessageComposePage();
    return;
  }
  if (!/^\/messages\/inbox\/?$/.test(location.pathname)) return;
  if (document.documentElement.dataset.rymMessages === '1') return;
  document.documentElement.dataset.rymMessages = '1';
  document.documentElement.classList.add('rym-ext-messages-page');

  document.querySelectorAll('#content h4').forEach((heading) => {
    const search = heading.nextElementSibling;
    if (!search || search.tagName !== 'FORM') return;
    const bar = document.createElement('div');
    bar.className = 'rym-ext-msg-head';
    heading.before(bar);
    bar.append(heading, search);
    const submit = search.querySelector('input[type="submit"]');
    if (submit) submit.value = 'Search';
  });

  document.querySelectorAll('#content form[action="/messages/delete_confirm"]').forEach((form) => {
    const table = form.querySelector('table.mbgen');
    if (!table) return;
    const head = form.previousElementSibling;
    const typeInput = head && head.querySelector('input[name="type"]');
    const outbound = typeInput && typeInput.value === 'o';
    const personHeader = table.querySelector('tr th:nth-child(5)');
    if (outbound && personHeader) personHeader.textContent = 'To';
    const replyHeader = table.querySelector('tr th:nth-child(2)');
    if (replyHeader) replyHeader.textContent = '';

    const bodyRows = [...table.rows].filter((row) => row.querySelector('input[type="checkbox"][name^="delete_"]'));
    bodyRows.forEach((row) => {
      const mark = row.cells[1] && row.cells[1].querySelector('small');
      if (mark && mark.textContent.trim() === '[R]') {
        mark.textContent = 'Replied';
        mark.classList.add('rym-ext-msg-replied');
      }
      const date = row.cells[3] && row.cells[3].querySelector('small');
      if (date) date.textContent = formatMailboxDate(date.textContent);
      const subject = row.cells[5] && row.cells[5].querySelector('a');
      if (subject && /^no subject$/i.test(subject.textContent.trim())) subject.classList.add('rym-ext-msg-empty');
    });

    if (bodyRows.length && bodyRows.every((row) => !(row.cells[1] && row.cells[1].textContent.trim()))) {
      table.classList.add('rym-ext-msg-no-replies');
    }
  });

  [...document.getElementById('content').childNodes].forEach((node) => {
    if (node.nodeType !== Node.TEXT_NODE || !/\[R\]:\s*you replied/i.test(node.textContent)) return;
    const note = document.createElement('p');
    note.className = 'rym-ext-msg-legend';
    note.textContent = 'Replied means you answered that message.';
    node.replaceWith(note);
  });
}

function polishMessageViewPage() {
  if (document.documentElement.dataset.rymMessages === '1') return;
  document.documentElement.dataset.rymMessages = '1';
  document.documentElement.classList.add('rym-ext-messages-page', 'rym-ext-message-view');

  const date = [...document.querySelectorAll('#pminfo p')].find((p) => /\d{4}/.test(p.textContent) && /GMT/i.test(p.textContent));
  if (date) {
    const raw = date.textContent.trim();
    const sent = /^Sent on\s+/i.test(raw);
    const formatted = formatMailboxDate(raw.replace(/^Sent on\s+/i, ''));
    date.textContent = sent ? `Sent ${formatted}` : formatted;
  }

  const subject = document.querySelector('#pmsubject .subject');
  if (subject && !subject.textContent.replace(/Subject:\s*/i, '').trim()) {
    subject.textContent = 'No subject';
    subject.classList.add('rym-ext-msg-empty');
  }

  document.querySelectorAll('#conversation_history .ch_subject_i a, #conversation_history .ch_subject_o a').forEach((link) => {
    if (/^\(no subject\)$/i.test(link.textContent.trim())) link.classList.add('rym-ext-msg-empty');
  });

  document.querySelectorAll('#conversation_history .ch_date').forEach((date) => {
    const match = date.textContent.trim().match(/^([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4})$/);
    if (match) date.textContent = `${Number(match[2])} ${match[1]} ${match[3]}`;
  });
}

/** Compose and reply: the single-message layout with the fields kept inside RYM's form. */
function polishMessageComposePage() {
  const container = document.getElementById('pmcontainer');
  const info = document.getElementById('pminfo');
  const body = document.getElementById('pmbody');
  const message = document.getElementById('body');
  const form = container && container.closest('form');
  const layout = container && container.closest('form > table');
  const send = body && body.querySelector('input[type="submit"]');
  if (!info || !message || !form || !layout || !send || document.documentElement.dataset.rymMessages === '1') return;
  const make = (tag, cls, ...kids) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.append(...kids.filter(Boolean));
    return el;
  };

  const infoTable = info.querySelector(':scope > table');
  if (infoTable) {
    const extras = [];
    [...infoTable.querySelectorAll('td')].forEach((cell) => {
      [...cell.children].forEach((el) => {
        if (el.matches('a, p') && cell.cellIndex === 0) infoTable.before(el);
        else extras.push(el);
      });
      if (cell.cellIndex > 0 && !cell.children.length && cell.textContent.trim()) extras.push(make('p', '', cell.textContent.trim()));
    });
    extras.forEach((el) => infoTable.before(make('p', 'rym-ext-compose-extra', el)));
    infoTable.remove();
  }
  info.querySelectorAll(':scope > p').forEach((p) => {
    p.childNodes.forEach((n) => { if (n.nodeType === Node.TEXT_NODE) n.textContent = n.textContent.replace(/^\s*(To|From):\s*/i, '$1 '); });
  });

  const fields = make('div', 'rym-ext-compose-fields');
  const field = (text, input) => {
    if (!input.id) input.id = `rym-ext-compose-${input.name}`;
    const label = make('label', 'rym-ext-compose-label', text);
    label.htmlFor = input.id;
    fields.appendChild(make('div', 'rym-ext-compose-field', label, input));
  };
  const subject = body.querySelector('input[name="subject"]');
  const preview = body.querySelector('input[onclick*="updatePreview"]');
  const quote = document.getElementById('add_quote');
  const save = body.querySelector('label[for="save_sent"]');
  const hidden = [...body.querySelectorAll('#quoted_message, input[type="hidden"]')];

  if (subject) {
    subject.placeholder = 'Optional';
    field('Subject', subject);
  }
  field('Message', message);
  if (quote) fields.appendChild(make('div', 'rym-ext-compose-quote', quote));
  if (save) {
    const box = save.querySelector('input');
    save.replaceChildren(box, make('span', '', 'Save a copy in Sent'));
    save.classList.add('rym-ext-compose-check');
  }
  send.value = send.value.replace(/\s*»|\s*>>/, '').trim();
  fields.appendChild(make('div', 'rym-ext-compose-actions', save, make('div', 'rym-ext-compose-buttons', preview, send)));
  fields.append(...hidden);
  // Anything unexpected stays in the form so it is still submitted.
  body.querySelectorAll('input, select, textarea').forEach((el) => { if (!fields.contains(el)) fields.appendChild(el); });
  body.replaceChildren(fields);

  const main = make('div', 'rym-ext-compose-main', ...container.parentElement.children);
  const history = document.getElementById('conversation_history');
  const shell = make('div', 'rym-ext-compose', main);
  if (history) {
    shell.appendChild(make('aside', 'rym-ext-compose-side', history));
    history.addEventListener('click', (event) => {
      if (event.target.closest('a') || String(getSelection())) return;
      event.target.closest('td')?.querySelector('a[href*="/messages/view"]')?.click();
    });
  }
  layout.replaceWith(shell);

  const previewBox = document.getElementById('body_preview');
  if (previewBox) {
    const sync = () => previewBox.parentElement.classList.toggle('is-empty', !previewBox.textContent.trim() && !previewBox.querySelector('img'));
    sync();
    new MutationObserver(sync).observe(previewBox, { childList: true, subtree: true, characterData: true });
  }

  polishMessageViewPage();
  document.documentElement.classList.add('rym-ext-message-compose');
}

function formatMailboxDate(text) {
  const match = String(text || '').trim().match(/^([A-Za-z]{3})\s+(\d{1,2})\s+(\d{4}),\s+(\d{1,2}):(\d{2})\s+([AP]M)/i);
  if (!match) return String(text || '').trim();
  return `${Number(match[2])} ${match[1]} ${match[3]}, ${Number(match[4])}:${match[5]} ${match[6].toUpperCase()}`;
}


