/* =====================================================================
   APP — the glue: tab switching, the "Are you sure?" pop-up, and small
   formatting helpers every screen shares.
   ===================================================================== */

const GrindApp = (function () {

  // Each screen registers a render() function here so the app can
  // redraw it after data changes. (today.js, calendar.js, stats.js)
  const screens = {};
  let currentView = 'today';

  function registerScreen(name, render) {
    screens[name] = render;
  }

  // Redraws the screen you're looking at (call after saving data).
  function refresh() {
    applyTheme(); // a backup you import can bring its own theme
    if (screens[currentView]) screens[currentView]();
  }

  // Colors: sets <html data-theme="..."> (styles.css has each theme's colors)
  // and the phone's status bar color.
  function applyTheme() {
    const id = GrindStorage.settings().theme || GRIND_CONFIG.defaultTheme;
    const theme = GRIND_CONFIG.themes.find(t => t.id === id) || GRIND_CONFIG.themes[0];
    document.documentElement.dataset.theme = theme.id;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.bg);
  }
  applyTheme();

  /* ---------------- Tabs ---------------- */

  function showView(name) {
    currentView = name;
    // Only the Today screen takes the ring's color; other tabs reset to blue.
    if (name !== 'today') delete document.body.dataset.tone;
    document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== 'view-' + name; });
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === name));
    window.scrollTo(0, 0);
    refresh();
  }

  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => showView(tab.dataset.view));
  });

  // If the app sat open overnight, redraw when you come back to it so
  // "today" is actually today.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });

  /* ---------------- Confirm pop-up ----------------
     confirmBox({ title, body, okText, danger }) shows our pop-up and
     returns a Promise: a value that arrives later. It becomes true if
     you tap OK and false if you tap Cancel.                           */
  function confirmBox({ title, body = '', okText = 'OK', danger = false }) {
    const modal = document.getElementById('modal');
    const ok = document.getElementById('modal-ok');
    const cancel = document.getElementById('modal-cancel');
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').textContent = body;
    ok.textContent = okText;
    ok.classList.toggle('danger', danger);
    modal.hidden = false;

    return new Promise(resolve => {
      function close(answer) {
        modal.hidden = true;
        ok.onclick = cancel.onclick = modal.onclick = null;
        resolve(answer);
      }
      ok.onclick = () => close(true);
      cancel.onclick = () => close(false);
      modal.onclick = e => { if (e.target === modal) close(false); }; // tap outside = cancel
    });
  }

  /* ---------------- Offline + install ---------------- */

  // Turn on the service worker (sw.js) so the app works offline.
  // Only possible when the app is served from a website (http/https),
  // not when you double-click index.html on a laptop.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
        // Check for a new version every time you come back to the app.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      }).catch(() => { /* offline mode unavailable; the app still works */ });
    });
    // When a new version takes over, reload once so you see it right away.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return; // first install: nothing old to replace
      reloaded = true;
      location.reload();
    });
  }

  // Ask the browser to treat our saved data as important so it's less
  // likely to be cleared when the phone runs low on space.
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }

  // On iPhone Safari (not the installed app), show a tip to add it to
  // the Home Screen. navigator.standalone is true inside the installed app.
  (function installTip() {
    const tip = document.getElementById('install-tip');
    const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const installed = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    let dismissed = false;
    try { dismissed = localStorage.getItem('grindscore.tipDismissed') === '1'; } catch (e) {}
    if (!tip || !isIOS || installed || dismissed) return;
    tip.hidden = false;
    document.getElementById('install-tip-close').addEventListener('click', () => {
      tip.hidden = true;
      try { localStorage.setItem('grindscore.tipDismissed', '1'); } catch (e) {}
    });
  })();

  /* ---------------- Swipe down to close a sheet ----------------
     Every slide-up panel (log form, settings, day details) can be
     dragged down and let go to close it, like iPhone apps. It only
     starts when the panel is scrolled to the top (or you grab the
     little bar), so normal scrolling inside it still works.
     Closing = "tapping" the dark backdrop behind it, which each screen
     already wires up to close its own sheet.                        */
  document.querySelectorAll('.sheet').forEach(sheet => {
    const backdrop = sheet.previousElementSibling;
    let startY = 0, startX = 0, dy = 0, startTime = 0, dragging = false, tracking = false;

    sheet.addEventListener('touchstart', e => {
      // Leave the time wheels and text boxes alone.
      if (e.target.closest('.wheel, input, select, textarea')) { tracking = false; return; }
      const t = e.touches[0];
      startY = t.clientY; startX = t.clientX; dy = 0; startTime = Date.now();
      tracking = sheet.scrollTop <= 0 || !!e.target.closest('.sheet-handle');
      dragging = false;
    }, { passive: true });

    sheet.addEventListener('touchmove', e => {
      if (!tracking) return;
      const t = e.touches[0];
      dy = t.clientY - startY;
      const dx = t.clientX - startX;
      if (!dragging) {
        if (dy > 8 && dy > Math.abs(dx)) {
          dragging = true;
          sheet.style.transition = 'none';
        } else if (dy < -4 || Math.abs(dx) > 10) {
          tracking = false; // scrolling up or sideways: not a close
          return;
        } else return;
      }
      e.preventDefault(); // stop the page from scrolling while dragging
      sheet.style.transform = 'translateY(' + Math.max(0, dy) + 'px)';
      if (backdrop) backdrop.style.opacity = String(Math.max(0.2, 1 - dy / 400));
    }, { passive: false });

    function finish() {
      if (!dragging) { tracking = false; return; }
      dragging = tracking = false;
      const fast = dy / Math.max(1, Date.now() - startTime) > 0.6; // a quick flick
      const close = dy > 120 || (fast && dy > 40);
      sheet.style.transition = 'transform 0.22s ease';
      if (close) {
        sheet.style.transform = 'translateY(100%)';
        setTimeout(() => {
          sheet.style.transition = sheet.style.transform = '';
          if (backdrop) { backdrop.style.opacity = ''; backdrop.click(); }
        }, 200);
      } else {
        sheet.style.transform = '';
        if (backdrop) backdrop.style.opacity = '';
        setTimeout(() => { sheet.style.transition = ''; }, 230);
      }
    }
    sheet.addEventListener('touchend', finish);
    sheet.addEventListener('touchcancel', finish);
  });

  /* ---------------- Toast ----------------
     A small message that pops up at the bottom for 2.5 seconds,
     e.g. "Backup saved".                                            */
  let toastTimer = null;
  function toast(message) {
    let box = document.getElementById('toast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toast';
      box.setAttribute('role', 'status');
      document.body.appendChild(box);
    }
    box.textContent = message;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), 2500);
  }

  /* ---------------- Formatting ---------------- */

  // 90 -> "1 hr 30 min", 45 -> "45 min", 120 -> "2 hr"
  function formatMinutes(min) {
    const total = Math.round(min);
    const h = Math.floor(total / 60), m = total % 60;
    if (h && m) return h + ' hr ' + m + ' min';
    if (h) return h + ' hr';
    return m + ' min';
  }

  // "1 lift", "5 lifts", "1 page", "40 pages"
  function plural(n, word) {
    return n + ' ' + word + (n === 1 ? '' : 's');
  }

  // How one entry's amount reads in a list: "1 hr 30 min", "2.5 mi", "1 lift", "25 pages"
  function formatAmount(entry) {
    const activity = GrindScoring.getActivity(entry.type);
    if (!activity) return '';
    const n = Number(entry.amount);
    if (activity.unit === 'time') return formatMinutes(n);
    if (activity.unit === 'distance') return n + ' mi';
    if (activity.unit === 'check') return 'Done';
    return plural(n, activity.word || 'session');
  }

  // How a TOTAL reads in Stats: "12.5 hrs", "6 miles", "5 lifts", "120 pages"
  function formatTotal(activity, amount) {
    const round1 = x => Math.round(x * 10) / 10; // one decimal place
    if (activity.unit === 'time') { const h = round1(amount / 60); return h + (h === 1 ? ' hr' : ' hrs'); }
    if (activity.unit === 'distance') { const m = round1(amount); return m + (m === 1 ? ' mile' : ' miles'); }
    if (activity.unit === 'check') return plural(Math.round(amount), 'time');
    return plural(Math.round(amount), activity.word || 'session');
  }

  // Points as shown: always a whole number.
  function formatPoints(p) {
    return String(GrindScoring.display(p));
  }

  return { registerScreen, refresh, applyTheme, showView, confirmBox, toast, formatMinutes, formatAmount, formatTotal, formatPoints };
})();
