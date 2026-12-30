// ========================================
// Listening Component Redesign
// ========================================

/** Own profile has a set-listening control; other profiles only have view history. */
function isOwnListeningIsland(island) {
  return !!island?.querySelector(".profile_set_listening_btn a");
}

function findPlayHistoryLink(root = document) {
  return (
    root.querySelector(".profile_view_play_history_btn a[href*='play-history']") ||
    root.querySelector(".profile_view_play_history_btn a[href*='play_history']") ||
    root.querySelector("a.btn[href*='play-history']") ||
    root.querySelector("a.btn[href*='play_history']")
  );
}

function ensureIslandPlayHistoryButton(island) {
  if (!island) return;

  let container = island.querySelector(":scope > .play_history_btn_container");
  const source = findPlayHistoryLink(island) || findPlayHistoryLink(document);
  if (!source) {
    container?.remove();
    return;
  }

  if (!container) {
    container = document.createElement("div");
    container.className = "play_history_btn_container";
    const wave = island.querySelector(":scope > .rym-ext-island-wave");
    if (wave) wave.before(container);
    else island.appendChild(container);
  }

  let btn = container.querySelector(".play_history_btn");
  if (!btn) {
    btn = document.createElement("a");
    btn.className = "play_history_btn";
    container.appendChild(btn);
  }

  const countMatch = (source.textContent || "").match(/\((\d+)\)/);
  btn.href = source.href || source.getAttribute("href") || "#";
  btn.setAttribute("aria-label", countMatch ? `Play history (${countMatch[1]})` : "Play history");
  btn.title = countMatch ? `Play history (${countMatch[1]})` : "Play history";
  // Visible label lives in ::after for the compact circle; keep text for a11y
  btn.textContent = countMatch ? `Play history (${countMatch[1]})` : "Play history";
}

function enhanceDynamicIslandChrome(listeningContainer) {
  const island = listeningContainer || document.querySelector(".profile_listening_container");
  if (!island || island.dataset.rymIslandLock === "1") return;

  island.dataset.rymIslandLock = "1";
  try {
    // Home the island in the profile info bar instead of the global nav
    const infoBar = document.querySelector(".bubble_header.profile_header");
    if (infoBar && island.parentElement !== infoBar) {
      infoBar.insertBefore(island, infoBar.firstChild);
    }
    if (infoBar) island.classList.add("rym-ext-island-in-bar");

    if (!island.classList.contains("dynamic_island")) {
      island.classList.add("dynamic_island");
    }
    if (!island.classList.contains("rym-ext-island")) {
      island.classList.add("rym-ext-island");
    }

    const isOwn = isOwnListeningIsland(island);
    island.classList.toggle("rym-ext-island-own", isOwn);
    island.classList.toggle("rym-ext-island-other", !isOwn);

    const hasTrack = !!(
      island.querySelector(".play_history_item_art") ||
      island.querySelector("#profile_play_history_container .play_history_item img") ||
      island.querySelector("#profile_play_history_container .play_history_content") ||
      island.querySelector("#profile_play_history_container .play_history_comment") ||
      island.querySelector("#profile_play_history_container .play_history_infobox") ||
      island.querySelector("#profile_play_history_container .play_history_item_song")
    );

    const wantPlaying = hasTrack ? "1" : "0";
    if (island.dataset.rymIslandPlaying !== wantPlaying) {
      island.dataset.rymIslandPlaying = wantPlaying;
      island.classList.toggle("rym-ext-island-playing", hasTrack);
      island.classList.toggle("rym-ext-island-idle", !hasTrack);
    }

    // Apple Music–style equalizer bars on the trailing edge
    if (!island.querySelector(".rym-ext-island-wave")) {
      const wave = document.createElement("div");
      wave.className = "rym-ext-island-wave";
      wave.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 4; i++) {
        const bar = document.createElement("span");
        bar.className = "rym-ext-island-wave-bar";
        wave.appendChild(bar);
      }
      island.appendChild(wave);
    }

    // Leading idle glyph when nothing is playing
    let glyph = island.querySelector(".rym-ext-island-glyph");
    if (!hasTrack) {
      if (!glyph) {
        glyph = document.createElement("div");
        glyph.className = "rym-ext-island-glyph";
        glyph.setAttribute("aria-hidden", "true");
        glyph.innerHTML =
          '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 3v10.55A3.5 3.5 0 1 0 14 17V7h4V3h-6z"/></svg>';
        island.insertBefore(glyph, island.firstChild);
      }
    } else if (glyph) {
      glyph.remove();
    }

    syncIslandTrackMeta(island);
    if (hasTrack) ensureIslandVinylArt(island);

    if (isOwn) {
      wireIslandListeningEditor(island);
      ensureIslandEditTrigger(island);
      // Own profile still gets a compact history control when idle / useful
      ensureIslandPlayHistoryButton(island);
    } else {
      island.querySelector(":scope > .rym-ext-island-edit-trigger")?.remove();
      island.classList.remove("rym-ext-island-editing");
      ensureIslandPlayHistoryButton(island);
    }
  } finally {
    // Release on next tick so our own DOM writes don't re-enter the observer
    setTimeout(() => {
      delete island.dataset.rymIslandLock;
    }, 0);
  }
}

/** Wrap island cover art as a spinning vinyl disc with a circular label */
function ensureIslandVinylArt(island) {
  if (!island) return;
  const img =
    island.querySelector(".play_history_artbox img.play_history_item_art") ||
    island.querySelector(".play_history_artbox img") ||
    island.querySelector(".play_history_item img.play_history_item_art") ||
    island.querySelector(".play_history_item img");
  if (!img) return;

  let link = img.closest("a");
  if (!link) {
    link = document.createElement("a");
    img.parentNode?.insertBefore(link, img);
    link.appendChild(img);
  }

  link.classList.add("rym-ext-island-vinyl");
  img.classList.add("play_history_item_art", "rym-ext-island-vinyl-label");

  if (!link.querySelector(":scope > .rym-ext-island-vinyl-grooves")) {
    const grooves = document.createElement("span");
    grooves.className = "rym-ext-island-vinyl-grooves";
    grooves.setAttribute("aria-hidden", "true");
    link.insertBefore(grooves, img);
  }
}

/**
 * Build a clean Now Playing text block for the island pill.
 * RYM's .play_history_infobox markup is hidden — we don't fight it with CSS.
 */
function syncIslandTrackMeta(island) {
  const item = island.querySelector("#profile_play_history_container .play_history_item");
  if (!item) {
    island.querySelector(".rym-ext-island-now")?.remove();
    return;
  }

  const textOf = (sel) =>
    (item.querySelector(sel)?.textContent || "").replace(/\s+/g, " ").trim();

  let title =
    textOf(".play_history_song_label .rendered_text") ||
    textOf(".play_history_song_label") ||
    textOf(".play_history_comment .rendered_text") ||
    textOf(".play_history_comment");

  const artist =
    textOf(".play_history_item_artist a") || textOf(".play_history_item_artist");

  let album = textOf("a.album.play_history_item_release");

  if (!title && album) {
    title = album;
    album = "";
  } else if (title && album && title.toLowerCase() === album.toLowerCase()) {
    album = "";
  }

  const meta = [artist, album].filter(Boolean).join(" · ");
  if (!title && !meta) return;

  item.querySelector(".play_history_infobox")?.classList.add("rym-ext-island-infobox-src");

  let now = item.querySelector(":scope > .rym-ext-island-now");
  if (!now) {
    now = document.createElement("div");
    now.className = "rym-ext-island-now";
    now.innerHTML =
      '<div class="rym-ext-island-now-title"></div>' +
      '<div class="rym-ext-island-now-meta"></div>';
    const art = item.querySelector(".play_history_artbox");
    if (art) art.after(now);
    else item.prepend(now);
  }

  const titleEl = now.querySelector(".rym-ext-island-now-title");
  const metaEl = now.querySelector(".rym-ext-island-now-meta");
  if (titleEl) {
    titleEl.textContent = title || meta;
    titleEl.title = titleEl.textContent;
  }
  if (metaEl) {
    const line = title ? meta : "";
    metaEl.textContent = line;
    metaEl.title = line;
    metaEl.hidden = !line;
  }
}

/** Open RYM's set-listening editor from the island */
function openIslandListeningEditor(island) {
  if (!island) return;
  island.classList.add("rym-ext-island-editing", "expanded");
  const setLink = island.querySelector(".profile_set_listening_btn a");
  // Prefer native RYM handler so the edit box is shown correctly
  if (setLink) {
    setLink.click();
  } else {
    const editBox = island.querySelector("#play_history_edit_box");
    const history = island.querySelector("#profile_play_history_container");
    if (history) history.style.display = "none";
    if (editBox) editBox.style.display = "block";
  }
  setTimeout(() => {
    island.querySelector("#play_history_edit")?.focus();
  }, 30);
}

/** Compact edit affordance while something is playing (collapsed + expanded) */
function ensureIslandEditTrigger(island) {
  if (!island) return;

  let btn = island.querySelector(":scope > .rym-ext-island-edit-trigger");
  const playing = island.classList.contains("rym-ext-island-playing");
  const isOwn = isOwnListeningIsland(island);

  if (!playing || !isOwn) {
    btn?.remove();
    return;
  }

  if (!btn) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rym-ext-island-edit-trigger";
    btn.setAttribute("aria-label", "Change what you are listening to");
    btn.title = "Change listening";
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>';
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openIslandListeningEditor(island);
    });
    const wave = island.querySelector(":scope > .rym-ext-island-wave");
    if (wave) wave.before(btn);
    else island.appendChild(btn);
  }
}

/** Style + wire the Set / edit-listening controls inside the island */
function wireIslandListeningEditor(island) {
  if (!island || island.dataset.rymSetWired === "1") return;
  island.dataset.rymSetWired = "1";

  const setLink = island.querySelector(".profile_set_listening_btn a");
  if (setLink) {
    setLink.classList.add("rym-ext-island-set-btn");
    setLink.setAttribute("aria-label", "Set what you are listening to");
    if (!setLink.querySelector(".rym-ext-island-set-label")) {
      setLink.textContent = "";
      const icon = document.createElement("span");
      icon.className = "rym-ext-island-set-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M12 3v10.55A3.5 3.5 0 1 0 14 17V7h4V3h-6z"/></svg>';
      const label = document.createElement("span");
      label.className = "rym-ext-island-set-label";
      label.textContent = "Set listening";
      setLink.appendChild(icon);
      setLink.appendChild(label);
    }
    setLink.addEventListener("click", () => {
      island.classList.add("rym-ext-island-editing", "expanded");
      setTimeout(() => {
        island.querySelector("#play_history_edit")?.focus();
      }, 30);
    });
  }

  const editBox = island.querySelector("#play_history_edit_box");
  if (editBox) {
    editBox.classList.add("rym-ext-island-editor");

    const input = editBox.querySelector("#play_history_edit");
    if (input) {
      input.classList.add("rym-ext-island-edit-input");
      input.placeholder = "Album, track, or short note…";
    }

    // Relabel Save / Cancel for the island chrome
    editBox.querySelectorAll("a.btn").forEach((btn) => {
      const text = (btn.textContent || "").trim().toLowerCase();
      if (text === "save") {
        btn.classList.add("rym-ext-island-edit-save");
        btn.textContent = "Save";
      } else if (text === "cancel") {
        btn.classList.add("rym-ext-island-edit-cancel");
        btn.textContent = "Cancel";
      }
      btn.addEventListener("click", () => {
        // RYM toggles display via jQuery; sync island state after it runs
        setTimeout(() => {
          const open = editBox.style.display !== "none";
          island.classList.toggle("rym-ext-island-editing", open);
          if (!open) island.classList.remove("expanded");
        }, 0);
      });
    });

    // Hide the long help note inside the island
    const note = editBox.querySelector(".profile_listening_note");
    if (note) note.classList.add("rym-ext-island-edit-note");
  }
}

function redesignListeningComponent() {
  console.log("Redesigning listening component...");
  
  // Get the listening container element
  const listeningContainer = document.querySelector(".profile_listening_container");
  
  if (!listeningContainer) {
    console.error("Listening container not found!");
    return;
  }
  
  console.log("Found listening container:", listeningContainer);
  enhanceDynamicIslandChrome(listeningContainer);
  
  // Get all necessary elements
  const playHistoryContainer = listeningContainer.querySelector("#profile_play_history_container");
  const playHistoryItem = listeningContainer.querySelector(".play_history_item");
  
  if (!playHistoryContainer) {
    console.error("Required listening component elements not found!");
    return;
  }

  // Play history control (own + other profiles) — lives in the island chrome
  ensureIslandPlayHistoryButton(listeningContainer);
  
  // Format the play history item for better display
  if (playHistoryItem) {
    // Find the date and content
    const dateElement = playHistoryItem.querySelector("span.medium");
    const contentElement = playHistoryItem.querySelector("a");
    
    if (dateElement && contentElement) {
      // Store the original content
      const dateText = dateElement.textContent;
      const contentText = contentElement.textContent;
      const contentHref = contentElement.href;
      
      // Try multiple strategies to find album cover
      let albumCoverSrc = "";
      
      // Strategy 1: Direct img in play_history_item
      let albumCoverElement = playHistoryItem.querySelector("img");
      
      // Strategy 2: Look in surrounding elements
      if (!albumCoverElement) {
        albumCoverElement = document.querySelector(".play_history_item img, .play_history_item_container img");
      }
      
      // Strategy 3: Try to find cover art in background images
      if (!albumCoverElement) {
        const backgroundElements = document.querySelectorAll('.play_history_item *[style*="background-image"]');
        for (const element of backgroundElements) {
          const bgImg = element.style.backgroundImage;
          if (bgImg && bgImg.includes('url(')) {
            // Extract URL from background-image
            const urlMatch = bgImg.match(/url\(['"]?(.*?)['"]?\)/);
            if (urlMatch && urlMatch[1]) {
              albumCoverSrc = urlMatch[1];
              break;
            }
          }
        }
      }
      
      // If we found a direct img element
      if (albumCoverElement && !albumCoverSrc) {
        albumCoverSrc = albumCoverElement.src;
      }
      
      // Strategy 4: Extract from URL
      if (!albumCoverSrc) {
        // Try to extract album ID from URL and construct image URL
        const albumIdMatch = contentHref.match(/\/release\/album\/(\d+)/);
        if (albumIdMatch && albumIdMatch[1]) {
          albumCoverSrc = `https://e.snmc.io/i/300/s/${albumIdMatch[1]}/album.jpg`;
        }
      }
      
      // Strategy 5: Default placeholder
      if (!albumCoverSrc) {
        albumCoverSrc = "https://e.snmc.io/3.0/img/album_image_default.png";
      }
      
      // Create album cover image
      const albumCover = document.createElement("img");
      albumCover.src = albumCoverSrc;
      albumCover.alt = contentText;
      albumCover.className = "play_history_item_art";
      
      // Make album cover clickable
      const albumCoverLink = document.createElement("a");
      albumCoverLink.href = contentHref;
      albumCoverLink.appendChild(albumCover);
      
      // Create text container for better styling
      const textContainer = document.createElement("div");
      textContainer.className = "play_history_text";
      
      // Create containers for date and content
      const dateContainer = document.createElement("div");
      dateContainer.className = "play_history_date";
      dateContainer.textContent = dateText;
      
      const contentContainer = document.createElement("div");
      contentContainer.className = "play_history_content";
      
      const contentLink = document.createElement("a");
      contentLink.href = contentHref;
      contentLink.textContent = contentText;
      contentContainer.appendChild(contentLink);
      
      // Add content and date to text container (swapped order)
      textContainer.appendChild(contentContainer);
      textContainer.appendChild(dateContainer);
      
      // Clear the play history item and add the new elements
      playHistoryItem.innerHTML = "";
      playHistoryItem.appendChild(albumCoverLink);
      playHistoryItem.appendChild(textContainer);
    }
  }
  
  enhanceDynamicIslandChrome(listeningContainer);
  listeningContainer.setAttribute("data-redesigned", "true");
  console.log("Listening component redesigned successfully!");
}

// Add a MutationObserver to detect changes to the listening component
function setupListeningObserver() {
  const targetNode = document.querySelector("body");
  if (!targetNode) {
    console.error("Could not find target node for mutation observer");
    return;
  }

  // childList only — attribute watching + our class toggles caused an infinite loop
  const config = {
    childList: true,
    subtree: true
  };

  let scheduled = false;
  const observer = new MutationObserver(function (mutations) {
    // Ignore mutations we caused while enhancing the island
    const island = document.querySelector(".profile_listening_container");
    if (island?.dataset.rymIslandLock === "1") return;

    // Only care about real listening content changes, not our wave/glyph nodes
    const relevant = mutations.some((m) => {
      const nodes = [...m.addedNodes, ...m.removedNodes];
      return nodes.some((n) => {
        if (n.nodeType !== 1) return false;
        const el = /** @type {Element} */ (n);
        if (
          el.classList?.contains("rym-ext-island-wave") ||
          el.classList?.contains("rym-ext-island-wave-bar") ||
          el.classList?.contains("rym-ext-island-glyph") ||
          el.classList?.contains("play_history_btn_container")
        ) {
          return false;
        }
        return (
          el.id === "profile_play_history_container" ||
          el.classList?.contains("play_history_item") ||
          el.classList?.contains("profile_listening_container") ||
          el.querySelector?.(
            "#profile_play_history_container, .play_history_item, .profile_listening_container"
          )
        );
      });
    });
    if (!relevant) return;

    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      const listeningContainer = document.querySelector(".profile_listening_container");
      if (!listeningContainer) return;

      if (!listeningContainer.hasAttribute("data-redesigned")) {
        console.log("Listening container detected — applying redesign");
        redesignListeningComponent();
        listeningContainer.setAttribute("data-redesigned", "true");
      } else {
        // Track appeared/cleared — refresh playing vs idle chrome only
        enhanceDynamicIslandChrome(listeningContainer);
      }
    });
  });

  observer.observe(targetNode, config);
  console.log("Mutation observer set up for listening component");
}

