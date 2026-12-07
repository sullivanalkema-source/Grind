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
    if (screens[currentView]) screens[currentView]();
  }

  /* ---------------- Tabs ---------------- */

  function showView(name) {
    currentView = name;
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

  // How an entry's amount reads in a list: "1 hr 30 min", "2.5 mi", "Session"
  function formatAmount(entry) {
    const activity = GrindScoring.getActivity(entry.type);
    if (!activity) return '';
    if (activity.unit === 'time') return formatMinutes(entry.amount);
    if (activity.unit === 'distance') return Number(entry.amount) + ' mi';
    return '1 ' + (activity.word || 'session');
  }

  // Points as shown: always a whole number.
  function formatPoints(p) {
    return String(GrindScoring.display(p));
  }

  return { registerScreen, refresh, showView, confirmBox, toast, formatMinutes, formatAmount, formatPoints };
})();
