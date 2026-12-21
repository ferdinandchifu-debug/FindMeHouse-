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
        const topActions = document.querySelector('.topbar .top-actions');
    if (topActions && !document.getElementById('themeSwitch')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'themeSwitch';
      btn.className = 'mode-pill-switch mode-pill-mini';
      btn.setAttribute('role', 'switch');
      btn.setAttribute('aria-checked', 'false');
      btn.setAttribute('aria-label', 'Toggle dark mode');
      btn.setAttribute('title', 'Toggle dark mode');
      btn.innerHTML = '<span id="themeSwitchIcon" class="mode-pill-thumb">☀️</span>';
      btn.addEventListener('click', () => this.toggleTheme());

      const notifLink = topActions.querySelector('a[href="messages.html"]');
      if (notifLink) topActions.insertBefore(btn, notifLink);
      else topActions.prepend(btn);
    }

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
try {
  if (localStorage.getItem('fmh_theme') === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
} catch (e) {}

