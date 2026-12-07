/* =====================================================================
   TIMER SCREEN — pick Study / Homework / ACT Prep, tap Start, and a big
   clock counts up. Stop logs the minutes for you.
   ---------------------------------------------------------------------
   The running timer is just { type, startedAt } saved in storage. The
   clock is always "now minus startedAt", so it stays right even if you
   close the app for hours. Only one timer runs at a time.
   ===================================================================== */

const GrindTimer = (function () {
  const S = GrindScoring;
  const D = GrindDates;
  const $ = id => document.getElementById(id);

  const LAP_MINUTES = 60;                 // one full trip around the ring = 1 hour
  const CIRC = 2 * Math.PI * 86;          // ring circumference (r = 86)
  // Every activity tracked by time that you haven't hidden.
  const timeable = () => S.visibleActivities().filter(a => a.unit === 'time');
  let picked = 'study';
  let tickHandle = null;

  // "1:05:09" or "4:09"
  function clock(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    const two = n => String(n).padStart(2, '0');
    return h ? h + ':' + two(m) + ':' + two(s) : m + ':' + two(s);
  }

  const elapsed = timer => Date.now() - new Date(timer.startedAt).getTime();

  /* ---------------- Activity picker ---------------- */

  // Rebuilt on every render so hidden / new activities show up.
  function buildPicker(lockedId) {
    const box = $('timer-types');
    box.innerHTML = '';
    timeable().forEach(a => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'type-btn' + (a.id === (lockedId || picked) ? ' selected' : '');
      b.style.setProperty('--act', a.color || 'currentColor');
      b.innerHTML = GrindIcons.forActivity(a);
      b.append(a.label);
      b.disabled = !!lockedId && a.id !== lockedId;
      b.addEventListener('click', () => { picked = a.id; render(); });
      box.appendChild(b);
    });
  }

  /* ---------------- Draw the screen ---------------- */

  function render() {
    const timer = GrindStorage.getTimer();
    if (!timer && !timeable().some(a => a.id === picked) && timeable().length) picked = timeable()[0].id;
    const id = timer ? timer.type : picked;
    const a = S.getActivity(id);
    const color = (a && a.color) || 'var(--accent)';

    // Picker: highlight the choice; locked while a timer runs.
    buildPicker(timer ? timer.type : null);

    $('tring-wrap').style.setProperty('--act', color);
    $('tring-wrap').classList.toggle('running', !!timer);
    $('timer-start').hidden = !!timer;
    $('timer-actions').hidden = !timer;
    $('timer-start').textContent = 'Start ' + (a ? a.label : 'timer');
    $('timer-status').innerHTML = '';
    if (timer) {
      $('timer-status').innerHTML = '<span class="live-dot"></span>';
      $('timer-status').append((a ? a.label : 'Timer') + ' · started ' +
        new Date(timer.startedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }));
    } else {
      $('timer-status').textContent = 'One lap around the ring = 1 hour = ' + GrindApp.formatPoints(S.rateFor(a)) + ' points';
    }
    tick();
  }

  // Updates the numbers once a second (Timer tab and the Today banner).
  function tick() {
    const timer = GrindStorage.getTimer();
    const ms = timer ? elapsed(timer) : 0;
    const minutes = ms / 60000;

    $('tring-time').textContent = clock(ms);
    const a = S.getActivity(timer ? timer.type : picked);
    const pts = timer && a ? Math.floor(minutes / 60 * S.rateFor(a)) : 0;
    $('tring-caption').textContent = timer ? '+' + pts + ' points so far' : 'Ready';
    // Fill the ring for the current hour; past an hour it starts a new lap.
    const lapFrac = timer ? (minutes % LAP_MINUTES) / LAP_MINUTES : 0;
    const fill = $('tring-fill');
    fill.style.strokeDasharray = CIRC;
    fill.style.strokeDashoffset = CIRC * (1 - lapFrac);
    $('tring-wrap').dataset.laps = timer ? Math.floor(minutes / LAP_MINUTES) : 0;

    const banner = $('timer-banner');
    if (timer && !banner.hidden) banner.querySelector('.tb-time').textContent = clock(ms);
  }

  function startTicking() {
    clearInterval(tickHandle);
    if (GrindStorage.getTimer()) tickHandle = setInterval(tick, 1000);
  }

  /* ---------------- Today banner ----------------
     A slim bar on Today while a timer runs; tap it to come here.    */
  function renderBanner() {
    const timer = GrindStorage.getTimer();
    const banner = $('timer-banner');
    banner.hidden = !timer;
    if (!timer) return;
    const a = S.getActivity(timer.type);
    banner.style.setProperty('--act', (a && a.color) || 'var(--accent)');
    banner.innerHTML = '';
    banner.appendChild(GrindIcons.badge(a));
    const label = document.createElement('span');
    label.className = 'tb-label';
    label.innerHTML = '<span class="live-dot"></span>';
    label.append((a ? a.label : 'Timer') + ' timer running');
    const time = document.createElement('span');
    time.className = 'tb-time';
    time.textContent = clock(elapsed(timer));
    banner.append(label, time);
    startTicking();
  }
  $('timer-banner').addEventListener('click', () => GrindApp.showView('timer'));

  /* ---------------- Buttons ---------------- */

  $('timer-start').addEventListener('click', () => {
    GrindStorage.setTimer({ type: picked, startedAt: new Date().toISOString() });
    render();
    startTicking();
  });

  // Stop: log the minutes on the day the timer started, then show Today.
  $('timer-stop').addEventListener('click', async () => {
    const timer = GrindStorage.getTimer();
    if (!timer) return render();
    const minutes = Math.round(elapsed(timer) / 60000);
    if (minutes < 1) {
      GrindStorage.setTimer(null);
      render();
      GrindApp.toast('Under a minute, so nothing was logged');
      return;
    }
    const check = S.validateAmount(timer.type, minutes);
    if (check.warning) {
      const sure = await GrindApp.confirmBox({ title: 'Long timer', body: check.warning + ' (Did you forget to stop it?)', okText: 'Log it' });
      if (!sure) return;
    }
    const before = GrindToday.snapshot();
    const date = D.toKey(new Date(timer.startedAt));
    GrindStorage.addEntry({ date, type: timer.type, amount: minutes, note: 'Timer' });
    GrindStorage.setTimer(null);
    clearInterval(tickHandle);
    picked = timer.type;
    GrindToday.openDay(date); // jump to Today to watch the ring fill
    GrindApp.toast('Logged ' + GrindApp.formatMinutes(minutes) + ' of ' + S.getActivity(timer.type).label);
    GrindToday.cheer(before);
  });

  $('timer-discard').addEventListener('click', async () => {
    const sure = await GrindApp.confirmBox({ title: 'Discard this timer?', body: 'The time won\'t be logged.', okText: 'Discard', danger: true });
    if (!sure) return;
    GrindStorage.setTimer(null);
    clearInterval(tickHandle);
    render();
  });

  /* ---------------- Start ---------------- */

  GrindApp.registerScreen('timer', render);
  renderBanner();   // Today drew before this file loaded
  startTicking();

  return { renderBanner };
})();
