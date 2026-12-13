// ── Shared helpers for the public forms (new-believer, water-baptism, wallpapers) ──
// Needs config.js (CONFIG.API) and, for the security check, the Turnstile script:
//   <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>

const SiteForms = (() => {
  let siteKeyPromise = null;

  function siteKey() {
    if (!siteKeyPromise) {
      siteKeyPromise = fetch(`${CONFIG.API}/api/config/public`)
        .then(r => r.json()).then(d => d.turnstileSiteKey || null)
        .catch(() => null);
    }
    return siteKeyPromise;
  }

  /**
   * Render a Turnstile widget into #containerId. Returns { get(), reset() }.
   * Fails open (like the give page) if Turnstile isn't configured or can't load,
   * so a cold-starting API never blocks someone from reaching us.
   */
  function turnstile(containerId) {
    const state = { token: null, widget: null };
    const el = document.getElementById(containerId);
    (async () => {
      const key = await siteKey();
      if (!key || !el) { state.token = 'not-configured'; if (el) el.style.display = 'none'; return; }
      const started = Date.now();
      await new Promise(res => {
        const poll = () => (window.turnstile || Date.now() - started > 8000) ? res() : setTimeout(poll, 80);
        poll();
      });
      if (!window.turnstile) { state.token = 'script-error'; el.style.display = 'none'; return; }
      state.widget = window.turnstile.render(el, {
        sitekey: key, theme: 'light', size: 'flexible',
        callback: t => { state.token = t; },
        'expired-callback': () => { state.token = null; },
        'error-callback': () => { state.token = 'widget-error'; el.style.display = 'none'; },
      });
    })();
    return {
      get: () => state.token,
      reset: () => {
        if (state.widget != null && window.turnstile) { state.token = null; window.turnstile.reset(state.widget); }
      },
    };
  }

  async function post(path, body) {
    let res;
    try {
      res = await fetch(`${CONFIG.API}${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
    } catch {
      throw new Error('Could not connect. Please check your internet connection and try again.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }

  async function get(path) {
    const res = await fetch(`${CONFIG.API}${path}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not load.');
    return data;
  }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const spinner = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation:sf-spin 1s linear infinite"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>';
  const st = document.createElement('style');
  st.textContent = '@keyframes sf-spin{to{transform:rotate(360deg)}}';
  document.head.appendChild(st);

  /** Disable a button and show a spinner; returns a function that restores it. */
  function busy(btn, label = 'Sending…') {
    const html = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `${spinner} ${label}`;
    return () => { btn.disabled = false; btn.innerHTML = html; };
  }

  return { turnstile, post, get, esc, busy };
})();
