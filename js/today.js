/* =====================================================================
   TODAY SCREEN — the score ring, the day's activities, and the
   log/edit form.
   ---------------------------------------------------------------------
   Pattern used throughout: when anything changes, we don't patch bits
   of the screen by hand. We save the data, then call render(), which
   redraws the whole screen from the saved data. Simple and hard to
   get out of sync.
   ===================================================================== */

(function () {
  const S = GrindScoring;
  const D = GrindDates;
  const $ = id => document.getElementById(id); // shortcut: $('log-btn') finds the element with that id

  /* ---------------- Screen state ---------------- */

  let viewKey = null;      // the day being shown; null means "today" (stays correct after midnight)
  let shownScore = 0;      // the number currently displayed in the ring (for the count-up animation)
  let ringScore = 0;       // the score the ring is currently drawn at

  function currentDay() {
    return viewKey || D.todayKey();
  }

  /* ================= RENDER THE SCREEN ================= */

  function render() {
    const today = D.todayKey();
    if (viewKey && viewKey >= today) viewKey = null; // never show the future
    const key = currentDay();

    const byDate = S.groupByDate(GrindStorage.entries());
    const dayEntries = (byDate[key] || []).slice().sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));

    // --- Header ---
    $('day-label').textContent = key === today ? 'Today' : key === D.addDays(today, -1) ? 'Yesterday' : D.label(key);
    $('day-sub').textContent = D.fromKey(key).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    $('next-day').disabled = key >= today;

    // --- Ring + numbers ---
    const score = S.dayScore(dayEntries);
    const raw = S.rawPoints(dayEntries);
    setRing(score);
    $('raw-points').textContent = raw > 0 ? GrindApp.formatPoints(raw) + ' raw points' : '';
    $('breakdown').textContent = S.breakdown(dayEntries).map(c => c.label + ' ' + GrindApp.formatPoints(c.points)).join(' · ');

    // --- Streak flame + Monday recap (only when looking at today) ---
    renderStreak(byDate, today, key === today);
    renderRecap(byDate, today, key === today);
    if (typeof GrindTimer !== 'undefined') GrindTimer.renderBanner(); // timer.js loads after this file

    // --- Activity list ---
    $('list-title').textContent = (key === today ? "Today's" : $('day-label').textContent + "'s") + ' activities';
    const list = $('entry-list');
    list.innerHTML = '';
    const logged = dayEntries.filter(e => { const a = S.getActivity(e.type); return !a || a.unit !== 'check'; });
    for (const entry of logged) list.appendChild(entryRow(entry));
    $('entry-empty').hidden = logged.length > 0;
    renderWins(dayEntries, key);
    $('entry-empty').textContent = key === today
      ? 'Nothing logged yet. Tap “Log an activity” to start.'
      : 'Nothing logged this day.';
  }

  // Builds one tappable row: "Study · 1 hr 30 min · note ........ +30"
  // (Built with textContent, never raw HTML, so a note can't break the page.)
  function entryRow(entry) {
    const activity = S.getActivity(entry.type);
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'entry';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Edit entry');

    const main = document.createElement('div');
    main.className = 'entry-main';
    const type = document.createElement('div');
    type.className = 'entry-type';
    type.textContent = activity ? activity.label : entry.type + ' (unknown type)';
    const meta = document.createElement('div');
    meta.className = 'entry-meta';
    meta.textContent = [GrindApp.formatAmount(entry), entry.note].filter(Boolean).join(' · ');
    main.append(type, meta);

    const pts = document.createElement('div');
    pts.className = 'entry-points';
    pts.textContent = '+' + GrindApp.formatPoints(S.entryPoints(entry));

    btn.append(GrindIcons.badge(activity), main, pts);
    btn.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>');
    btn.addEventListener('click', () => openSheet(entry));
    li.appendChild(btn);
    return li;
  }

  /* ================= THE RING ================= */

  const RADIUS = 86;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
  const lap1 = $('ring-lap1');
  const lap2 = $('ring-lap2');

  // Each arc is a dashed outline with one dash as long as the whole
  // circle. Sliding the dash (dashoffset) shows more or less of it.
  [lap1, lap2].forEach(c => {
    c.style.strokeDasharray = CIRCUMFERENCE;
    c.style.strokeDashoffset = CIRCUMFERENCE; // start empty
  });

  // 50 tick marks inside the ring, one every 2%. Every 5th (each 10%)
  // is longer. They're drawn once; setRing() lights up the ones reached.
  const TICKS = 50;
  const ticks = [];
  for (let i = 0; i < TICKS; i++) {
    const angle = (i / TICKS) * 2 * Math.PI;
    const major = i % 5 === 0;
    const r1 = major ? 66 : 70, r2 = 74; // inner and outer end of the tick
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', 100 + r1 * Math.cos(angle));
    line.setAttribute('y1', 100 + r1 * Math.sin(angle));
    line.setAttribute('x2', 100 + r2 * Math.cos(angle));
    line.setAttribute('y2', 100 + r2 * Math.sin(angle));
    if (major) line.classList.add('major');
    $('ring-ticks').appendChild(line);
    ticks.push(line);
  }
  const tip = $('ring-tip');

  function setRing(score) {
    const threshold = GRIND_CONFIG.dailyThreshold;
    // How full each lap is, from 0 to 1. Past 200% lap 2 just stays full.
    const fill1 = s => Math.min(Math.max(s / threshold, 0), 1);
    const fill2 = s => Math.min(Math.max((s - threshold) / threshold, 0), 1);

    // Order matters: going up, lap 1 finishes before lap 2 starts.
    // Going down, lap 2 empties before lap 1 does.
    const goingUp = score >= ringScore;
    const lap1Moves = fill1(score) !== fill1(ringScore);
    const lap2Moves = fill2(score) !== fill2(ringScore);
    lap1.style.transitionDelay = !goingUp && lap2Moves ? '0.6s' : '0s';
    lap2.style.transitionDelay = goingUp && lap1Moves ? '0.6s' : '0s';

    // The tip dot sits at the end of whichever lap is filling. Its angle
    // keeps counting past 360° on lap 2 so it spins forward, not backward.
    const tipTurns = fill1(score) + fill2(score);
    tip.classList.toggle('off', score <= 0);

    // Light up the ticks you've reached (all of them past 100%).
    const lit = Math.round(fill1(score) * TICKS);
    ticks.forEach((t, i) => t.classList.toggle('lit', i < lit && score > 0));

    // A tiny pause lets the browser draw the starting point first, so
    // the very first load animates up from 0 instead of jumping.
    requestAnimationFrame(() => {
      lap1.style.strokeDashoffset = CIRCUMFERENCE * (1 - fill1(score));
      lap2.style.strokeDashoffset = CIRCUMFERENCE * (1 - fill2(score));
      tip.style.transform = 'rotate(' + tipTurns * 360 + 'deg)';
    });
    ringScore = score;

    // Color the ring by how good the day is (red / yellow / green / blue 100%+),
    // using the same color buckets as the calendar.
    const wrap = document.querySelector('.ring-wrap');
    GRIND_CONFIG.colorScale.forEach(b => wrap.classList.remove(b.name));
    wrap.classList.add(S.colorFor(score));
    // The rest of the screen (buttons, points, tab) follows the ring's color.
    if (!document.getElementById('view-today').hidden) document.body.dataset.tone = S.colorFor(score);
    wrap.classList.toggle('over-100', S.display(score) > threshold);
    $('score-caption').textContent = S.display(score) > threshold ? 'Over the top' : 'Grind';
    countTo(S.display(score));
  }

  // Counts the big number up (or down) to its new value.
  let countFrame = null;
  function countTo(target) {
    cancelAnimationFrame(countFrame);
    const start = shownScore, startTime = performance.now(), duration = 900;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function step(now) {
      const t = reduce ? 1 : Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // fast at first, gentle at the end
      shownScore = Math.round(start + (target - start) * eased);
      $('score-num').textContent = shownScore;
      if (t < 1) countFrame = requestAnimationFrame(step);
    }
    countFrame = requestAnimationFrame(step);
  }

  /* ================= MOVING BETWEEN DAYS ================= */

  function goDay(offset) {
    const next = D.addDays(currentDay(), offset);
    if (next > D.todayKey()) return; // no peeking into the future
    viewKey = next === D.todayKey() ? null : next;
    render();
  }
  $('prev-day').addEventListener('click', () => goDay(-1));
  $('next-day').addEventListener('click', () => goDay(1));

  // Swipe: right = previous day, left = next day.
  let touchStart = null;
  const view = $('view-today');
  view.addEventListener('touchstart', e => {
    const t = e.touches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  view.addEventListener('touchend', e => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
    touchStart = null;
    // Only count clearly sideways swipes, so scrolling up/down doesn't change the day.
    if (Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6) goDay(dx > 0 ? -1 : 1);
  }, { passive: true });

  /* ================= LOG / EDIT FORM ================= */

  const form = $('log-sheet');
  let editingId = null;     // id of the entry being edited, or null for a new one
  let selectedType = null;  // e.g. 'study'
  let selectedMinutes = null; // from a quick time button
  let customTime = false;   // true when the hour/minute wheels are showing

  // Build the activity buttons and quick-time buttons from config.js,
  // so adding an activity there makes it appear here automatically.
  // (Rebuilt each time the form opens, so hidden/new activities show up right.)
  function buildTypeGrid(currentType) {
    $('type-grid').innerHTML = '';
    S.visibleActivities()
      .filter(a => a.unit !== 'check' || a.id === currentType) // small wins are tapped on Today instead
      .concat(currentType && !S.visibleActivities().some(a => a.id === currentType) && S.getActivity(currentType) ? [S.getActivity(currentType)] : [])
      .forEach(a => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'type-btn';
        b.dataset.type = a.id;
        b.style.setProperty('--act', a.color || 'currentColor');
        b.innerHTML = GrindIcons.forActivity(a);
        b.append(a.label);
        b.addEventListener('click', () => selectType(a.id));
        $('type-grid').appendChild(b);
      });
  }
  // Quick buttons: "30 min", "1 hr", "1 hr 30", "2 hr"
  const chipLabel = min => { const h = Math.floor(min / 60), m = min % 60; return h ? h + ' hr' + (m ? ' ' + m : '') : m + ' min'; };
  GRIND_CONFIG.quickTimes.forEach(min => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.min = min;
    b.textContent = chipLabel(min);
    b.addEventListener('click', () => {
      customTime = false;
      selectedMinutes = min;
      updateForm();
    });
    $('time-chips').appendChild(b);
  });
  $('custom-btn').addEventListener('click', () => {
    // Start the wheels at whatever was picked (or 45 min), so it's a small nudge.
    const start = selectedMinutes || (customTime ? wheelMinutes() : 45);
    customTime = true;
    updateForm();
    setWheels(start);
  });

  /* ---------------- Custom time wheels ----------------
     Two scrolling columns that snap row by row, like the iPhone alarm
     clock. Whichever row sits in the middle band is the value.      */
  const ROW = 40; // px per row (matches CSS)
  function buildWheel(el, max, label) {
    for (let i = 0; i <= max; i++) {
      const row = document.createElement('div');
      row.className = 'wheel-row';
      row.textContent = label(i);
      row.addEventListener('click', () => el.scrollTo({ top: i * ROW, behavior: 'smooth' }));
      el.appendChild(row);
    }
    let settle = null;
    el.addEventListener('scroll', () => {
      markCenter(el);
      clearTimeout(settle);
      settle = setTimeout(() => { $('form-error').textContent = ''; updatePreview(); }, 90);
    }, { passive: true });
  }
  const wheelIndex = el => Math.max(0, Math.min(el.children.length - 1, Math.round(el.scrollTop / ROW)));
  function markCenter(el) {
    const i = wheelIndex(el);
    [...el.children].forEach((r, j) => r.classList.toggle('on', j === i));
  }
  buildWheel($('wheel-hours'), 12, i => String(i));
  buildWheel($('wheel-mins'), 59, i => String(i).padStart(2, '0'));
  function wheelMinutes() {
    return wheelIndex($('wheel-hours')) * 60 + wheelIndex($('wheel-mins'));
  }
  function setWheels(total) {
    const h = Math.min(12, Math.floor(total / 60)), m = Math.round(total % 60);
    requestAnimationFrame(() => {
      $('wheel-hours').scrollTop = h * ROW;
      $('wheel-mins').scrollTop = m * ROW;
      markCenter($('wheel-hours'));
      markCenter($('wheel-mins'));
      updatePreview();
    });
  }

  // Note stays a small link until you tap it.
  function showNote(show) {
    $('note').hidden = !show;
    $('note-toggle').hidden = show;
  }
  $('note-toggle').addEventListener('click', () => { showNote(true); $('note').focus(); });

  function selectType(id) {
    selectedType = id;
    updateForm();
  }

  // Opens the sheet. With an entry: edit mode. Without: new entry.
  function openSheet(entry) {
    editingId = entry ? entry.id : null;
    selectedType = entry ? entry.type : null;
    buildTypeGrid(selectedType);
    selectedMinutes = null;
    customTime = false;
    let wheelStart = null;
    $('number-input').value = '';
    $('note').value = entry ? entry.note || '' : '';
    showNote(!!(entry && entry.note));
    $('entry-date').value = entry ? entry.date : currentDay();
    $('entry-date').max = D.todayKey();

    const activity = entry && S.getActivity(entry.type);
    if (activity && activity.unit === 'time') {
      if (GRIND_CONFIG.quickTimes.includes(entry.amount)) {
        selectedMinutes = entry.amount;
      } else {
        customTime = true;
        wheelStart = entry.amount;
      }
    }
    if (activity && (activity.unit === 'distance' || activity.unit === 'count')) $('number-input').value = entry.amount;

    $('sheet-title').textContent = entry ? 'Edit activity' : 'Log activity';
    $('save-btn').textContent = entry ? 'Save changes' : 'Save';
    $('delete-btn').hidden = !entry;
    $('form-error').textContent = '';
    form.hidden = false;
    $('sheet-backdrop').hidden = false;
    form.scrollTop = 0;
    updateForm();
    if (wheelStart !== null) setWheels(wheelStart);
  }

  function closeSheet() {
    form.hidden = true;
    $('sheet-backdrop').hidden = true;
  }

  // Reads the amount from whichever input is showing.
  // Returns { amount } or { error }.
  function readAmount() {
    const activity = S.getActivity(selectedType);
    if (!activity) return { error: 'Pick an activity type.' };

    if (activity.unit === 'session' || activity.unit === 'check') return { amount: 1 };

    if (activity.unit === 'distance' || activity.unit === 'count') {
      const text = $('number-input').value.trim().replace(',', '.'); // allow "2,5" too
      return { amount: text === '' ? '' : Number(text) };
    }

    // time
    if (!customTime) return { amount: selectedMinutes === null ? '' : selectedMinutes };
    return { amount: wheelMinutes() };
  }

  // Shows the right inputs for the chosen activity and updates the points preview.
  function updateForm() {
    const activity = S.getActivity(selectedType);
    document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('selected', b.dataset.type === selectedType));
    document.querySelectorAll('#time-chips .chip').forEach(c => c.classList.toggle('selected',
      !customTime && Number(c.dataset.min) === selectedMinutes));
    $('custom-btn').classList.toggle('selected', customTime);

    $('amount-time').hidden = !activity || activity.unit !== 'time';
    // Miles and counts (pages) share one number box; just relabel it.
    const usesNumber = activity && (activity.unit === 'distance' || activity.unit === 'count');
    $('amount-number').hidden = !usesNumber;
    if (usesNumber) {
      const isCount = activity.unit === 'count';
      const unitWord = isCount ? (activity.word || 'item') + 's' : 'miles';
      $('number-label').textContent = isCount ? unitWord[0].toUpperCase() + unitWord.slice(1) : 'Distance';
      $('number-unit').textContent = unitWord;
      $('number-input').inputMode = isCount ? 'numeric' : 'decimal'; // iPhone keypad with or without a "."
      $('number-input').placeholder = isCount ? '0' : '0.0';
    }
    $('amount-session').hidden = !activity || (activity.unit !== 'session' && activity.unit !== 'check');
    $('custom-time').hidden = !customTime;

    updatePreview();
  }

  // "+30 points · Today 50% → 80%"
  function updatePreview() {
    // The Custom button shows the wheel's time once you're using it.
    $('custom-btn').textContent = customTime ? 'Custom · ' + (wheelMinutes() ? GrindApp.formatMinutes(wheelMinutes()) : '0 min') : 'Custom time';
    const preview = $('preview');
    preview.textContent = '';
    if (!selectedType) { preview.textContent = 'Pick an activity to see the points.'; return; }

    const { amount, error } = readAmount();
    const check = error ? { ok: false } : S.validateAmount(selectedType, amount);
    if (!check.ok) { preview.textContent = 'Enter an amount to see the points.'; return; }

    const date = $('entry-date').value || currentDay();
    const others = GrindStorage.entries().filter(e => e.date === date && e.id !== editingId);
    // Editing without changing the type keeps the entry's saved rate; otherwise today's rate.
    const editing = editingId && GrindStorage.entries().find(e => e.id === editingId);
    const rate = editing && editing.type === selectedType && typeof editing.rate === 'number' ? editing.rate
      : editing && editing.type === selectedType ? undefined : S.rateFor(selectedType);
    const draft = { type: selectedType, amount, rate };
    const points = S.entryPoints(draft);
    const before = S.dayScore(others);
    const after = S.dayScore(others.concat([draft]));

    const strong = document.createElement('strong');
    strong.textContent = '+' + GrindApp.formatPoints(points) + ' points';
    const dayName = date === D.todayKey() ? 'Today' : D.label(date);
    preview.append(strong, ' · ' + dayName + ' ' + S.display(before) + '% → ' + S.display(after) + '%');
  }

  // Live preview while typing.
  ['number-input', 'entry-date'].forEach(id => $(id).addEventListener('input', () => {
    $('form-error').textContent = '';
    updatePreview();
  }));

  // Save button
  form.addEventListener('submit', async e => {
    e.preventDefault(); // stop the browser from reloading the page (the old-school form behavior)
    const showError = msg => { $('form-error').textContent = msg; };

    const { amount, error } = readAmount();
    if (error) return showError(error);
    const check = S.validateAmount(selectedType, amount);
    if (!check.ok) return showError(check.error);

    const date = $('entry-date').value;
    if (!date) return showError('Pick a date.');
    if (date > D.todayKey()) return showError('You can\'t log a day that hasn\'t happened yet.');

    if (check.warning) {
      const sure = await GrindApp.confirmBox({ title: 'Big entry', body: check.warning, okText: 'Save it' });
      if (!sure) return;
    }

    const fields = { date, type: selectedType, amount, note: $('note').value.trim() };
    const before = snapshot();
    if (editingId) GrindStorage.updateEntry(editingId, fields);
    else GrindStorage.addEntry(fields);

    closeSheet();
    viewKey = date === D.todayKey() ? null : date; // jump to the day you just logged
    render();
    cheer(before);
  });

  $('delete-btn').addEventListener('click', async () => {
    const entry = GrindStorage.entries().find(e => e.id === editingId);
    if (!entry) return closeSheet();
    const activity = S.getActivity(entry.type);
    const sure = await GrindApp.confirmBox({
      title: 'Delete this entry?',
      body: (activity ? activity.label : entry.type) + ' · ' + GrindApp.formatAmount(entry) + ' · +' + GrindApp.formatPoints(S.entryPoints(entry)) + ' points. This can\'t be undone.',
      okText: 'Delete',
      danger: true,
    });
    if (!sure) return;
    GrindStorage.deleteEntry(editingId);
    closeSheet();
    render();
  });

  $('log-btn').addEventListener('click', () => openSheet(null));
  $('cancel-btn').addEventListener('click', closeSheet);
  $('sheet-backdrop').addEventListener('click', closeSheet);

  /* ================= STREAK FLAME ================= */

  // "🔥 4-day streak". If today hasn't hit 100% yet, it nudges you to
  // keep the streak alive instead.
  function renderStreak(byDate, today, isToday) {
    const pill = $('streak-pill');
    const streak = isToday ? S.currentStreak(byDate, today) : 0;
    pill.hidden = streak === 0;
    if (!streak) return;
    const todayDone = S.isStreakDay(S.scoreOn(byDate, today));
    pill.classList.toggle('hot', todayDone);
    pill.innerHTML = GrindIcons.named('flame');
    pill.append(streak + '-day streak');
    if (!todayDone) {
      const small = document.createElement('small');
      small.textContent = 'hit 100 today to keep it';
      pill.appendChild(small);
    }
  }

  /* ================= MONDAY RECAP ================= */

  // Monday to Wednesday, a card sums up last week until you close it.
  const RECAP_KEY = 'grindscore.recapDismissed';
  function renderRecap(byDate, today, isToday) {
    const card = $('recap-card');
    const lastMonday = D.addDays(D.mondayOf(today), -7);
    const dayOfWeek = (D.fromKey(today).getDay() + 6) % 7; // Mon=0 ... Sun=6
    let dismissed = null;
    try { dismissed = localStorage.getItem(RECAP_KEY); } catch (e) {}
    const week = S.weekSummary(byDate, lastMonday, today);
    if (!isToday || dayOfWeek > 2 || !week || dismissed === lastMonday) { card.hidden = true; return; }

    const prev = S.weekSummary(byDate, D.addDays(lastMonday, -7), today);
    const best = week.days.reduce((a, b) => (b.score > a.score ? b : a), week.days[0]);
    const badgesThatWeek = S.badges(GrindStorage.entries(), today)
      .filter(b => b.earned && b.date >= lastMonday && b.date <= D.addDays(lastMonday, 6));

    card.className = 'recap-card ' + S.colorFor(week.score);
    card.innerHTML = '';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'text-btn recap-close';
    close.setAttribute('aria-label', 'Close recap');
    close.textContent = '✕';
    close.addEventListener('click', () => {
      try { localStorage.setItem(RECAP_KEY, lastMonday); } catch (e) {}
      card.hidden = true;
    });
    const h = document.createElement('h3');
    h.textContent = 'Last week · ' + D.fromKey(lastMonday).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' – ' +
      D.fromKey(D.addDays(lastMonday, 6)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const big = document.createElement('div');
    big.className = 'recap-score';
    big.textContent = S.display(week.score) + '%';
    const lines = document.createElement('div');
    lines.className = 'recap-lines';
    const line = (label, value) => {
      const d = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = value;
      d.append(label + ' ', b);
      lines.appendChild(d);
    };
    if (best && best.score > 0) line('Best day:', D.fromKey(best.date).toLocaleDateString(undefined, { weekday: 'long' }) + ', ' + S.display(best.score) + '%');
    if (prev) {
      const diff = S.display(week.score) - S.display(prev.score);
      line('Vs. the week before:', (diff >= 0 ? '▲ ' : '▼ ') + Math.abs(diff) + ' points');
    }
    if (badgesThatWeek.length) line('Badges earned:', badgesThatWeek.map(b => b.name).join(', '));
    card.append(close, h, big, lines);
    card.hidden = false;
  }

  /* ================= SMALL WINS =================
     One tap = done for the day (tap again to undo). Each adds its %,
     up to the daily cap from Settings.                                */
  function renderWins(dayEntries, key) {
    const wins = S.visibleActivities().filter(a => a.unit === 'check');
    $('wins').hidden = wins.length === 0;
    if (!wins.length) return;
    const doneTypes = new Set(dayEntries.filter(e => { const a = S.getActivity(e.type); return a && a.unit === 'check'; }).map(e => e.type));
    const total = S.breakdown(dayEntries).find(c => c.id === 'life');
    const cap = S.smallWinsCap();
    $('wins-total').textContent = GrindApp.formatPoints(total ? total.points : 0) + ' / ' + cap + '%';
    $('wins-total').classList.toggle('maxed', !!total && total.points >= cap - 1e-9);
    const grid = $('wins-grid');
    grid.innerHTML = '';
    wins.forEach(a => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'win' + (doneTypes.has(a.id) ? ' done' : '');
      b.style.setProperty('--act', a.color || 'var(--accent)');
      b.setAttribute('aria-pressed', doneTypes.has(a.id));
      b.innerHTML = GrindIcons.forActivity(doneTypes.has(a.id) ? { icon: 'check' } : a);
      const label = document.createElement('span');
      label.className = 'win-label';
      label.textContent = a.label;
      const pts = document.createElement('span');
      pts.className = 'win-pts';
      pts.textContent = '+' + GrindApp.formatPoints(S.rateFor(a)) + '%';
      b.append(label, pts);
      b.addEventListener('click', () => toggleWin(a.id, key));
      grid.appendChild(b);
    });
  }

  function toggleWin(typeId, key) {
    const existing = GrindStorage.entries().filter(e => e.date === key && e.type === typeId);
    const before = snapshot();
    if (existing.length) existing.forEach(e => GrindStorage.deleteEntry(e.id));
    else GrindStorage.addEntry({ date: key, type: typeId, amount: 1 });
    if (navigator.vibrate) navigator.vibrate(15);
    render();
    if (!existing.length) cheer(before);
  }

  /* ================= CELEBRATIONS ================= */

  // What things looked like before a save, to compare after.
  function snapshot() {
    const entries = GrindStorage.entries();
    return {
      today: S.display(S.dayScore(entries.filter(e => e.date === D.todayKey()))),
      badges: new Set(S.badges(entries, D.todayKey()).filter(b => b.earned).map(b => b.id)),
    };
  }

  // After a save: burst if today just crossed 100%, and announce new badges.
  function cheer(before) {
    const after = snapshot();
    const threshold = GRIND_CONFIG.dailyThreshold;
    if (before.today < threshold && after.today >= threshold && !viewKey) celebrate('100%. Full send.');
    const fresh = S.badges(GrindStorage.entries(), D.todayKey()).filter(b => b.earned && !before.badges.has(b.id));
    if (fresh.length) {
      setTimeout(() => GrindApp.toast('Badge unlocked: ' + fresh.map(b => b.name).join(', ')), 1200);
    }
  }

  // The burst: the ring pulses and sparks fly out from the center.
  function celebrate(text) {
    const wrap = document.querySelector('.ring-wrap');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { GrindApp.toast(text); return; }
    wrap.classList.remove('celebrate');
    void wrap.offsetWidth; // restart the animation if it's already played
    wrap.classList.add('celebrate');
    const colors = ['#1fb6ff', '#b5f4ff', '#ffffff', '#3ee08a', '#ffd23f'];
    for (let i = 0; i < 36; i++) {
      const spark = document.createElement('span');
      spark.className = 'spark';
      const angle = (i / 36) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 120 + Math.random() * 90;
      spark.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
      spark.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
      spark.style.setProperty('--size', 4 + Math.random() * 7 + 'px');
      spark.style.setProperty('--color', colors[i % colors.length]);
      spark.style.animationDelay = Math.random() * 0.15 + 's';
      wrap.appendChild(spark);
      setTimeout(() => spark.remove(), 1400);
    }
    const banner = document.createElement('div');
    banner.className = 'celebrate-banner';
    banner.textContent = text;
    wrap.appendChild(banner);
    setTimeout(() => { banner.remove(); wrap.classList.remove('celebrate'); }, 2300);
    if (navigator.vibrate) navigator.vibrate([30, 40, 60]); // buzz on phones that allow it
  }

  /* ---------------- Start ---------------- */

  GrindApp.registerScreen('today', render);
  render();

  // Other screens (like Calendar) can open a day here later.
  window.GrindToday = {
    openDay(key) { viewKey = key === D.todayKey() ? null : key; GrindApp.showView('today'); },
    openEntry: openSheet,
    snapshot,  // used by the Timer tab to celebrate after Stop
    cheer,
  };
})();
