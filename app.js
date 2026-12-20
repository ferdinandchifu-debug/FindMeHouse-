const FMH_API_URL = 'https://script.google.com/macros/s/AKfycby4zsA04kKRbN7UbVZ_6sIFcsoWRVaRdN9vMFjBp8vlpfqcaP9YUn4gk6GuxZlgH5nGTg/exec';
const FMH_DEFAULT_IMG = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80';

const FMH = {
  async get(params) {
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${FMH_API_URL}?${qs}`);
    return res.json();
  },

  async post(payload) {
    const res = await fetch(FMH_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  getUser() {
    try {
      return JSON.parse(localStorage.getItem('fmh_user') || 'null');
    } catch (e) {
      return null;
    }
  },

  setUser(user) {
    if (user) localStorage.setItem('fmh_user', JSON.stringify(user));
    else localStorage.removeItem('fmh_user');
  },

  getSavedIds() {
    try {
      return JSON.parse(localStorage.getItem('fmh_saved_ids') || '[]');
    } catch (e) {
      return [];
    }
  },

  setSavedIds(ids) {
    localStorage.setItem('fmh_saved_ids', JSON.stringify(ids || []));
  },

  formatPrice(num) {
    return '₦' + Number(num || 0).toLocaleString('en-NG');
  },

  escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, s => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[s]));
  },

  syncThemeSwitch() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const sw = document.getElementById('themeSwitch');
    const lbl = document.getElementById('themeSwitchLabel');
    const icon = document.getElementById('themeSwitchIcon');
    if (sw) sw.setAttribute('aria-checked', String(isDark));
    if (lbl) lbl.textContent = isDark ? 'Dark Mode' : 'Light Mode';
    if (icon) icon.textContent = isDark ? '🌙' : '☀️';
  },

  toggleTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('fmh_theme', 'light');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('fmh_theme', 'dark');
    }
    this.syncThemeSwitch();
  },

  showBanner(msg, isError = false) {
    const el = document.getElementById('globalBanner');
    if (!el) return;
    el.textContent = msg;
    el.className = `banner show ${isError ? 'banner-err' : 'banner-ok'}`;
    setTimeout(() => { el.className = 'banner'; }, 4500);
  },

  initHeaderAndNav(activeTab) {
    document.querySelectorAll('.nav-link').forEach(a => {
      a.classList.toggle('active', a.dataset.tab === activeTab);
    });

    this.syncThemeSwitch();

    const user = this.getUser();
    const authBtn = document.getElementById('headerAuthBtn');
    if (authBtn) {
      authBtn.textContent = user && user.fullName ? String(user.fullName).split(' ')[0] : 'Account';
    }

    const savedBadge = document.getElementById('savedCountBadge');
    if (savedBadge) {
      savedBadge.textContent = this.getSavedIds().length;
    }

    if (user) {
      this.get({ action: 'getNotifications', userId: user.userId }).then(res => {
        const dot = document.getElementById('notifDot');
        if (dot && res && res.status === 'success') {
          dot.classList.toggle('show', (res.unreadCount || 0) > 0);
        }
      }).catch(() => {});
    }
  }
};
(function () {
  const THEME_KEY = 'fmh_theme';

  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);
    try {
      localStorage.setItem(THEME_KEY, resolved);
    } catch (e) {}

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const isDark = resolved === 'dark';
      btn.textContent = isDark ? '☀️' : '🌙';
      btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('title', isDark ? 'Light mode' : 'Dark mode');
      btn.setAttribute('aria-pressed', String(isDark));
    });
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || getPreferredTheme();
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  // Apply as early as possible when app.js loads
  applyTheme(getPreferredTheme());

  window.FMH = window.FMH || {};
  window.FMH.applyTheme = applyTheme;
  window.FMH.toggleTheme = toggleTheme;

  const originalInit = window.FMH.initHeaderAndNav;
  window.FMH.initHeaderAndNav = function (activeTab) {
    if (typeof originalInit === 'function') {
      originalInit.call(window.FMH, activeTab);
    }

    const topActions = document.querySelector('.topbar .top-actions');
    if (topActions && !topActions.querySelector('[data-theme-toggle]')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-toggle-btn';
      btn.setAttribute('data-theme-toggle', 'true');
      btn.addEventListener('click', toggleTheme);
      topActions.prepend(btn);
    }

    applyTheme(getPreferredTheme());
  };
})();
