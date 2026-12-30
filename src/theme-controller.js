// ========================================
// RYM Theme Controller System
// ========================================

// Theme controller for managing RYM extension themes
class RYMThemeController {
  constructor() {
    this.availableThemes = {
      'auto': 'Auto',
      'light': 'Light',
      'night': 'Night',
      'loveless': 'Loveless',
      'album': 'Album'
    };
    
    // RYM's original theme cycling order (without our custom themes)
    this.originalThemes = ['light', 'loveless', 'night'];
    
    this.currentTheme = this.getCurrentTheme();
    this.init();
  }
  
  init() {
    console.log('🎨 RYM Theme Controller initialized');
    
    // Apply saved theme on load
    this.applyTheme(this.currentTheme);
    
    // Override RYM's original theme cycling if it exists
    this.overrideOriginalThemeCycling();
    
    // Set up theme button if it exists
    this.setupThemeButton();
    
    // Export global functions for console access
    this.exportGlobalFunctions();
  }
  
  getCurrentTheme() {
    // Check localStorage first (our extension's preference)
    let theme = localStorage.getItem('rym_extension_theme');
    
    // If no extension theme, check RYM's original theme
    if (!theme) {
      theme = localStorage.getItem('theme') || 'auto';
    }
    
    // Retired album-named themes fall back to Night
    if (theme === 'stereolab' || theme === 'lasvegas') theme = 'night';

    // Validate theme exists in our available themes
    if (!this.availableThemes[theme]) {
      theme = 'auto';
    }

    if (theme === 'album' && !this.savedAlbumTheme()) theme = 'auto';
    
    return theme;
  }

  savedAlbumTheme() {
    try {
      const saved = JSON.parse(localStorage.getItem('rym_ext_album_theme') || 'null');
      if (!saved || !Array.isArray(saved.colors) || saved.colors.length < 2) return null;
      return saved;
    } catch (error) {
      return null;
    }
  }

  cycleThemes() {
    const themes = ['auto', 'light', 'loveless', 'night'];
    if (this.savedAlbumTheme()) themes.push('album');
    return themes;
  }

  themeLabel(themeName) {
    if (themeName === 'album') {
      const saved = this.savedAlbumTheme();
      return (saved && saved.title) || 'Album';
    }
    return this.availableThemes[themeName] || themeName;
  }
  
  applyTheme(themeName) {
    const body = document.body || document.querySelector('#page_body');
    if (!body) return;
    
    // Handle auto theme (cycles through original RYM themes based on time or preference)
    const requested = themeName;
    if (themeName === 'auto') {
      themeName = this.getAutoTheme();
    }

    // Album palettes are dark; Night is the base class RYM and the redesign already style
    const painted = themeName === 'album' ? 'night' : themeName;
    
    // Remove all existing theme classes
    Object.keys(this.availableThemes).forEach(theme => {
      if (theme !== 'auto' && theme !== 'album') {
        body.classList.remove(`theme_${theme}`);
      }
    });
    body.classList.remove('theme_stereolab', 'theme_lasvegas', 'rym-ext-album-theme');
    
    // Apply new theme class
    body.classList.add(`theme_${painted}`);
    if (requested === 'album') body.classList.add('rym-ext-album-theme');
    
    // Store in both our extension storage and RYM's original storage
    localStorage.setItem('rym_extension_theme', this.currentTheme);
    localStorage.setItem('theme', painted);
    
    console.log(`🎨 Applied theme: ${themeName} (original: ${this.currentTheme})`);
    
    // Update theme button display if it exists
    this.updateThemeButtonDisplay();
    
    // Dispatch custom event for other parts of the extension
    window.dispatchEvent(new CustomEvent('rymThemeChanged', { 
      detail: { theme: requested === 'album' ? 'album' : themeName, originalTheme: this.currentTheme }
    }));
  }
  
  getAutoTheme() {
    // Check if user prefers dark mode
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'night';
    }
    
    // Time-based theme selection
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 18) {
      return 'light';  // Day: 6 AM - 6 PM
    } else if (hour >= 18 && hour < 22) {
      return 'loveless';    // Evening: 6 PM - 10 PM
    } else {
      return 'night';  // Night: 10 PM - 6 AM
    }
  }
  
  cycleTheme() {
    const themes = this.cycleThemes();
    const currentIndex = themes.indexOf(this.currentTheme);
    const nextIndex = (currentIndex + 1) % themes.length;
    const nextTheme = themes[nextIndex];
    
    this.switchTheme(nextTheme);
    return nextTheme;
  }
  
  switchTheme(themeName) {
    if (themeName === 'stereolab' || themeName === 'lasvegas') themeName = 'night';
    if (themeName === 'album' && !this.savedAlbumTheme()) {
      console.warn('No album palette is saved.');
      return;
    }
    if (!this.availableThemes[themeName]) {
      console.warn(`Theme "${themeName}" not found. Available themes:`, Object.keys(this.availableThemes));
      return;
    }
    
    this.currentTheme = themeName;
    this.applyTheme(themeName);
    
    console.log(`🎨 Switched to theme: ${themeName}`);
  }
  
  overrideOriginalThemeCycling() {
    // Aggressively override RYM's theme cycling function
    const self = this;
    
    // Define our override function
    const overrideThemeCycle = () => {
      Object.defineProperty(window, 'theme_cycle', {
        value: function() {
          console.log('🔄 Intercepted RYM theme cycle, using extended theme cycling');
          self.cycleTheme();
        },
        writable: true,
        configurable: true
      });
    };
    
    // Override immediately
    overrideThemeCycle();
    
    // Re-override periodically in case RYM redefines it
    setInterval(overrideThemeCycle, 500);
    
    console.log('🔗 Aggressively overrode RYM theme cycling');
    
    // Override theme-related click handlers
    this.setupThemeClickHandlers();
    
    // Setup MutationObserver to catch dynamically added theme buttons
    this.setupThemeButtonObserver();
  }
  
  setupThemeClickHandlers() {
    // Find and override theme buttons with multiple selectors
    const themeButtons = document.querySelectorAll('.header_theme_button, [onclick*="theme"], [onclick*="Theme"], .header_theme_buttons button');
    
    themeButtons.forEach(button => {
      // Mark as processed to avoid duplicate handlers
      if (button.dataset.rymExtensionProcessed) return;
      button.dataset.rymExtensionProcessed = 'true';
      
      // Remove original onclick handlers
      button.removeAttribute('onclick');
      
      // Add our custom handler with capture phase to intercept before RYM's handler
      button.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        this.cycleTheme();
      }, true); // Capture phase
      
      // Also add in bubble phase for redundancy
      button.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        this.cycleTheme();
      });
    });
    
    if (themeButtons.length > 0) {
      console.log(`🔗 Setup ${themeButtons.length} theme button handler(s)`);
    }

    this.ensurePaletteToggle();
  }

  // "Cover palette" switch under the Text/Theme buttons; src/release-palette.js reacts to the stored value
  ensurePaletteToggle() {
    const themeButtons = document.querySelector('.header_extended_more_menu .header_theme_buttons');
    if (!themeButtons || themeButtons.parentElement.querySelector('.rym-ext-menu-toggle')) return;
    if (typeof chrome === 'undefined' || !chrome.storage) return;

    const row = document.createElement('div');
    row.className = 'rym-ext-menu-toggle';
    row.setAttribute('role', 'switch');
    row.setAttribute('tabindex', '0');
    row.setAttribute('aria-checked', 'true');
    row.innerHTML = '<span class="rym-ext-menu-toggle-label">Cover palette</span><span class="rym-ext-menu-switch"></span>';
    themeButtons.insertAdjacentElement('afterend', row);

    const render = (on) => {
      row.classList.toggle('is-on', on);
      row.setAttribute('aria-checked', String(on));
    };

    const toggle = (event) => {
      event.preventDefault();
      event.stopPropagation();
      const next = !row.classList.contains('is-on');
      render(next);
      chrome.storage.sync.set({ releasePalette: next });
    };

    // The menu lives inside RYM's bars trigger, which closes it on any click that bubbles up
    row.addEventListener('click', toggle);
    row.addEventListener('keydown', (event) => {
      if (event.key === ' ' || event.key === 'Enter') toggle(event);
    });

    chrome.storage.sync.get({ releasePalette: true }, (stored) => render(stored.releasePalette !== false));
    window.addEventListener('rymAlbumThemeChanged', () => this.updateThemeButtonDisplay());
    if (!this.paletteToggleListening) {
      this.paletteToggleListening = true;
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'sync' || !('releasePalette' in changes)) return;
        const on = changes.releasePalette.newValue !== false;
        document.querySelectorAll('.rym-ext-menu-toggle').forEach((el) => {
          el.classList.toggle('is-on', on);
          el.setAttribute('aria-checked', String(on));
        });
      });
    }
  }
  
  setupThemeButtonObserver() {
    // Watch for dynamically added theme buttons
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.addedNodes.length) {
          // Check if any added nodes are theme buttons or contain theme buttons
          mutation.addedNodes.forEach(node => {
            if (node.nodeType === 1) { // Element node
              if (node.matches && node.matches('.header_theme_button, [onclick*="theme"]')) {
                this.setupThemeClickHandlers();
              } else if (node.querySelector) {
                const buttons = node.querySelectorAll('.header_theme_button, [onclick*="theme"]');
                if (buttons.length > 0) {
                  this.setupThemeClickHandlers();
                }
              }
            }
          });
        }
      }
    });
    
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    
    console.log('🔍 Theme button observer activated');
  }
  
  setupThemeButton() {
    // Call multiple times to ensure we catch the theme button
    setTimeout(() => this.setupThemeClickHandlers(), 100);
    setTimeout(() => this.setupThemeClickHandlers(), 500);
    setTimeout(() => this.setupThemeClickHandlers(), 1000);
    setTimeout(() => this.setupThemeClickHandlers(), 2000);
  }
  
  updateThemeButtonDisplay() {
    // Update any theme button text to show current theme
    const themeButtons = document.querySelectorAll('.header_theme_button_mode');
    themeButtons.forEach(button => {
      button.textContent = this.themeLabel(this.currentTheme);
    });
  }
  
  // Quick switch methods for console use
  switchToAuto() { this.switchTheme('auto'); }
  switchToLight() { this.switchTheme('light'); }
  switchToNight() { this.switchTheme('night'); }
  switchToLoveless() { this.switchTheme('loveless'); }
  switchToAlbum() { this.switchTheme('album'); }
  
  exportGlobalFunctions() {
    // Export functions for console access
    window.rymThemeController = this;
    
    window.listThemes = () => {
      console.log('🎨 Available themes:', this.availableThemes);
      return this.availableThemes;
    };
    
    window.switchTheme = (themeName) => {
      this.switchTheme(themeName);
    };
    
    window.getCurrentTheme = () => {
      console.log(`🎨 Current theme: ${this.currentTheme}`);
      return this.currentTheme;
    };
    
    window.cycleTheme = () => {
      return this.cycleTheme();
    };
    
    window.showThemeSelector = () => {
      this.showThemeSelector();
    };
    
    console.log('🌍 Theme controller functions exported to window object');
  }
  
  showThemeSelector() {
    // Create a simple theme selector UI
    const existingSelector = document.getElementById('rym-theme-selector');
    if (existingSelector) {
      existingSelector.remove();
    }
    
    const selector = document.createElement('div');
    selector.id = 'rym-theme-selector';
    selector.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: var(--rym-bg-modal, rgba(0,0,0,0.9));
      border: 1px solid var(--rym-border, rgba(255,255,255,0.1));
      border-radius: 8px;
      padding: 20px;
      z-index: 10000;
      box-shadow: var(--rym-shadow-strong, 0 8px 32px rgba(0,0,0,0.3));
      backdrop-filter: blur(10px);
      color: var(--rym-text-primary, #fff);
      font-family: Arial, sans-serif;
      min-width: 300px;
    `;
    
    const title = document.createElement('h3');
    title.textContent = 'Select Theme';
    title.style.cssText = `
      margin: 0 0 15px 0;
      color: var(--rym-primary, #42A5F5);
      text-align: center;
    `;
    selector.appendChild(title);
    
    // Create theme buttons
    this.cycleThemes().forEach((themeKey) => {
      const themeName = this.themeLabel(themeKey);
      const button = document.createElement('button');
      button.textContent = themeName;
      button.style.cssText = `
        display: block;
        width: 100%;
        margin: 8px 0;
        padding: 12px;
        background: ${themeKey === this.currentTheme ? 'var(--rym-primary, #42A5F5)' : 'transparent'};
        color: var(--rym-text-primary, #fff);
        border: 1px solid var(--rym-border, rgba(255,255,255,0.1));
        border-radius: 6px;
        cursor: pointer;
        transition: all 0.2s ease;
      `;
      
      button.addEventListener('click', () => {
        this.switchTheme(themeKey);
        selector.remove();
      });
      
      button.addEventListener('mouseenter', () => {
        if (themeKey !== this.currentTheme) {
          button.style.background = 'var(--rym-hover-bg, rgba(255,255,255,0.05))';
        }
      });
      
      button.addEventListener('mouseleave', () => {
        if (themeKey !== this.currentTheme) {
          button.style.background = 'transparent';
        }
      });
      
      selector.appendChild(button);
    });
    
    // Close button
    const closeButton = document.createElement('button');
    closeButton.textContent = '✕';
    closeButton.style.cssText = `
      position: absolute;
      top: 10px;
      right: 15px;
      background: none;
      border: none;
      color: var(--rym-text-muted, rgba(255,255,255,0.6));
      font-size: 18px;
      cursor: pointer;
      padding: 0;
      width: 20px;
      height: 20px;
    `;
    closeButton.addEventListener('click', () => selector.remove());
    selector.appendChild(closeButton);
    
    // Close on outside click
    selector.addEventListener('click', (e) => {
      if (e.target === selector) {
        selector.remove();
      }
    });
    
    document.body.appendChild(selector);
  }
}

// Initialize theme controller when DOM is ready
let rymThemeController;

function initializeThemeController() {
  if (!rymThemeController) {
    rymThemeController = new RYMThemeController();
    console.log('🎨 RYM Theme Controller initialized successfully');
    
    // Verify all themes are properly registered
    console.log('📋 Available themes:', Object.keys(rymThemeController.availableThemes));
    console.log('🔄 Theme cycling order:', rymThemeController.cycleThemes());
    console.log('✨ Current theme:', rymThemeController.currentTheme);
    console.log('💡 Use window.showThemeSelector() to see all themes, or window.cycleTheme() to cycle through them');
  }
  
  return rymThemeController;
}

