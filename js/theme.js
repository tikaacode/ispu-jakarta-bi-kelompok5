(() => {
  'use strict';

  const STORAGE_KEY = 'color-scheme';
  const meta = document.querySelector('meta[name="color-scheme"]');

  function currentScheme() {
    const content = meta ? meta.getAttribute('content') : 'light';
    if (content === 'light' || content === 'dark') return content;
    return 'light';
  }

  function applyScheme(value) {
    if (!meta) return;
    meta.setAttribute('content', value === 'light' || value === 'dark' ? value : 'light');
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      const active = currentScheme();
      btn.setAttribute('aria-pressed', String(active === 'dark'));
      btn.setAttribute('aria-label', active === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap');
    }
    if (window.ISPU && typeof window.ISPU.onThemeChange === 'function') {
      window.ISPU.onThemeChange(currentScheme());
    }
  }

  function toggleTheme() {
    const target = currentScheme() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(STORAGE_KEY, target);
      applyScheme(target);
    } catch {
      applyScheme(target);
    }
  }

  function initTheme() {
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', toggleTheme);
    }
    try {
      applyScheme(localStorage.getItem(STORAGE_KEY) || 'light');
    } catch {
      applyScheme('light');
    }
    window.addEventListener('storage', event => {
      if (event.key === STORAGE_KEY) {
        applyScheme(event.newValue || 'light');
      }
    });
  }

  window.ISPUTheme = { initTheme, currentScheme, toggleTheme };
})();
