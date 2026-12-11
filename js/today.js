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
    const isToday = key === today;

    const byDate = S.groupByDate(GrindStorage.entries());
    const dayEntries = (byDate[key] || []).slice().sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));

    // --- Title + date strip ---
    $('day-label').textContent = isToday ? 'Today' : key === D.addDays(today, -1) ? 'Yesterday'
      : D.fromKey(key).toLocaleDateString(undefined, { weekday: 'long' });
    $('day-sub').textContent = D.fromKey(key).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    renderStrip(byDate, key, today);
    renderSchool(key);

    // --- Dial, points split, streak, week ---
    const score = S.dayScore(dayEntries, key);
    // The whole Today screen takes the day's color (see .tone-* in styles.css).
    const view = $('view-today');
    GRIND_CONFIG.colorScale.forEach(b => view.classList.remove('tone-' + b.name));
    view.classList.add('tone-' + S.colorFor(score));
    setRing(score, isToday, dayEntries.length > 0, S.targetFor(key));
    renderSplit(dayEntries, S.targetFor(key));
    renderStreak(byDate, today);
    renderWeek(byDate, key, today);
    renderRecap(byDate, today, isToday);
    if (typeof GrindTimer !== 'undefined') GrindTimer.renderBanner(); // timer.js loads after this file

    // --- The day's log (small wins are checked in their own tile) ---
    $('list-title').textContent = isToday ? "Today's log" : $('day-label').textContent + "'s log";
    const list = $('entry-list');
    list.innerHTML = '';
    const logged = dayEntries.filter(e => { const a = S.getActivity(e.type); return !a || a.unit !== 'check'; });
    for (const entry of logged) list.appendChild(entryRow(entry, () => openSheet(entry)));
    $('list-count').textContent = logged.length ? logged.length + (logged.length === 1 ? ' log' : ' logs') : '';
    $('entry-empty').hidden = logged.length > 0;
    $('entry-empty').textContent = isToday ? 'Nothing logged yet. Tap “+ Log” to start.' : 'Nothing logged this day.';
    renderWins(dayEntries, key);
  }

  // One row of a log timeline: time on the left, then icon, name, amount and points.
  // "3:40 PM · Study · 2 hr ........ +40". Used here and by the Calendar.
  // (Built with textContent, never raw HTML, so a note can't break the page.)
  function entryRow(entry, onTap) {
    const activity = S.getActivity(entry.type);
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'entry';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Edit entry');

    // When it was logged (the time you tapped Save).
    const when = document.createElement('time');
    const made = entry.createdAt ? new Date(entry.createdAt) : null;
    if (made && !isNaN(made)) {
      const parts = made.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).split(' ');
      when.textContent = parts[0];
      if (parts[1]) { when.appendChild(document.createElement('br')); when.append(parts[1]); }
    }

    const main = document.createElement('div');
    main.className = 'entry-main';
    const type = document.createElement('div');
    type.className = 'entry-type';
    type.textContent = activity ? activity.label : entry.type + ' (unknown type)';
    const meta = document.createElement('div');
    meta.className = 'entry-meta';
    // Amount · project · note, e.g. "1 hr 30 · Science fair · Chem chapter 7"
    const project = entry.project && GrindStorage.projects().find(p => p.id === entry.project);
    meta.textContent = [GrindApp.formatAmount(entry), project && project.name, entry.note].filter(Boolean).join(' · ');
    main.append(type, meta);

    const pts = document.createElement('div');
    pts.className = 'entry-points';
    pts.textContent = '+' + GrindApp.formatPoints(S.entryPoints(entry));

    btn.append(when, GrindIcons.badge(activity), main, pts);
    btn.addEventListener('click', onTap);
    li.appendChild(btn);
    return li;
  }

  /* ================= DATE STRIP =================
     Seven day buttons. Normally the last 7 days; when you look further
     back, the strip slides so the day you're on stays in view.        */
  function renderStrip(byDate, key, today) {
    const strip = $('date-strip');
    strip.innerHTML = '';
    const end = D.addDays(key, 3) < today ? D.addDays(key, 3) : today;
    for (let i = 6; i >= 0; i--) {
      const day = D.addDays(end, -i);
      const date = D.fromKey(day);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'strip-day' + (day === key ? ' selected' : '');
      const has = (byDate[day] || []).length > 0;
      const small = document.createElement('small');
      small.textContent = date.toLocaleDateString(undefined, { weekday: 'short' });
      const num = document.createElement('b');
      num.textContent = date.getDate();
      const dot = document.createElement('i');
      dot.className = has ? S.colorFor(S.scoreOn(byDate, day)) : 'none';
      b.append(small, num, dot);
      b.setAttribute('aria-label', date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }));
      if (day === key) b.setAttribute('aria-current', 'date');
      b.addEventListener('click', () => { viewKey = day === today ? null : day; render(); });
      strip.appendChild(b);
    }
  }

  /* ================= THE DIAL =================
     A half circle from 0 (left) to 100 (right). Past 100, a bright
     second lap fills over it, up to 200.                             */

  const ARC = Math.PI * 120;   // length of the half circle (radius 120)
  const lap1 = $('ring-lap1');
  const lap2 = $('ring-lap2');

  // Each arc is a dashed line with one dash as long as the whole arc.
  // Sliding the dash (dashoffset) shows more or less of it.
  [lap1, lap2].forEach(c => {
    c.style.strokeDasharray = ARC;
    c.style.strokeDashoffset = ARC; // start empty
  });

  // 21 tick marks inside the arc, one every 5%. Every 25% is longer.
  const TICKS = 21;
  const ticks = [];
  for (let i = 0; i < TICKS; i++) {
    const angle = Math.PI - (i / (TICKS - 1)) * Math.PI;
    const major = i % 5 === 0;
    const r1 = major ? 88 : 94, r2 = 100;
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', 150 + r1 * Math.cos(angle));
    line.setAttribute('y1', 150 - r1 * Math.sin(angle));
    line.setAttribute('x2', 150 + r2 * Math.cos(angle));
    line.setAttribute('y2', 150 - r2 * Math.sin(angle));
    if (major) line.classList.add('major');
    $('ring-ticks').appendChild(line);
    ticks.push(line);
  }

  function setRing(score, isToday, hasEntries, target) {
    const threshold = GRIND_CONFIG.dailyThreshold;
    const fill1 = s => Math.min(Math.max(s / threshold, 0), 1);
    const fill2 = s => Math.min(Math.max((s - threshold) / threshold, 0), 1);

    // Going up, lap 1 finishes before lap 2 starts; going down, lap 2 empties first.
    const goingUp = score >= ringScore;
    lap1.style.transitionDelay = !goingUp && fill2(score) !== fill2(ringScore) ? '0.6s' : '0s';
    lap2.style.transitionDelay = goingUp && fill1(score) !== fill1(ringScore) ? '0.6s' : '0s';

    const lit = Math.round(fill1(score) * (TICKS - 1));
    ticks.forEach((t, i) => t.classList.toggle('lit', i <= lit && score > 0));

    // A tiny pause lets the browser draw the starting point first, so
    // the first load animates up from 0 instead of jumping.
    requestAnimationFrame(() => {
      lap1.style.strokeDashoffset = ARC * (1 - fill1(score));
      lap2.style.strokeDashoffset = ARC * (1 - fill2(score));
      // A round line cap draws a dot even when the arc is empty, so hide empty arcs.
      lap1.style.opacity = fill1(score) > 0 ? 1 : 0;
      lap2.style.opacity = fill2(score) > 0 ? 1 : 0;
    });
    ringScore = score;

    // Buttons and highlights follow the day's color while you're on Today.
    if (!$('view-today').hidden) document.body.dataset.tone = S.colorFor(score);
    const shown = S.display(score);
    $('gauge').classList.toggle('over-100', shown > threshold);
    $('score-caption').textContent =
      shown > threshold ? 'Over the top'
      : shown >= threshold ? 'Full day'
      : shown > 0 ? GrindApp.formatPoints(Math.max(1, Math.round((threshold - score) / 100 * target))) + ' pts to a full day'
      : isToday ? 'Log something to start' : hasEntries ? '0 points' : 'Nothing logged';
    countTo(shown);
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

  /* ================= POINTS SPLIT =================
     One bar, cut into a piece per category (Work, Gym, ...), in
     lighter and lighter shades of the day's color.                   */
  const SHADES = [100, 72, 52, 38, 28, 20, 14];
  /* ================= SCHOOL DAY TAG =================
     On a school weekday, a small tag under the date says how many
     points make a full day. Tap it to mark the day "no school".     */
  let schoolKey = null;
  function renderSchool(key) {
    schoolKey = key;
    const pill = $('school-pill');
    pill.hidden = !S.isSchoolWeekday(key);
    if (pill.hidden) return;
    const on = S.isSchoolDay(key);
    pill.classList.toggle('off', !on);
    pill.textContent = on
      ? 'School day · ' + S.targetFor(key) + ' pts = full day'
      : 'No school · ' + S.targetFor(key) + ' pts = full day';
    pill.setAttribute('aria-pressed', on);
    pill.title = on ? 'Tap if you had no school this day' : 'Tap to make this a school day again';
  }
  $('school-pill').addEventListener('click', () => {
    if (!schoolKey) return;
    const off = (GrindStorage.settings().offSchool || []).slice();
    const i = off.indexOf(schoolKey);
    if (i >= 0) off.splice(i, 1); else off.push(schoolKey);
    GrindStorage.updateSettings({ offSchool: off });
    GrindApp.refresh();
  });

  function renderSplit(dayEntries, target = GRIND_CONFIG.dailyThreshold) {
    const parts = S.breakdown(dayEntries);
    const raw = S.rawPoints(dayEntries);
    $('raw-points').textContent = raw > 0 ? GrindApp.formatPoints(raw) + ' pts' : '';
    const bar = $('split-bar');
    const legend = $('breakdown');
    bar.innerHTML = '';
    legend.innerHTML = '';
    const shade = i => 'color-mix(in srgb, var(--ring) ' + SHADES[Math.min(i, SHADES.length - 1)] + '%, var(--surface))';
    const total = parts.reduce((a, c) => a + c.points, 0);
    parts.forEach((c, i) => {
      const seg = document.createElement('i');
      seg.style.flex = String(c.points);
      seg.style.background = shade(i);
      bar.appendChild(seg);
      const item = document.createElement('span');
      const dot = document.createElement('i');
      dot.style.background = shade(i);
      const b = document.createElement('b');
      b.textContent = GrindApp.formatPoints(c.points);
      item.append(dot, c.label + ' ', b);
      legend.appendChild(item);
    });
    // Empty room up to 100, so the bar also shows how far you are.
    if (total < target) {
      const rest = document.createElement('i');
      rest.style.flex = String(target - total);
      rest.className = 'rest';
      bar.appendChild(rest);
    }
    if (!parts.length) legend.textContent = 'No points yet.';
  }

  /* ================= THIS WEEK =================
     The week score (live while the week is going) and a bar per day. */
  function renderWeek(byDate, key, today) {
    const monday = D.mondayOf(key);
    const week = S.weekSummary(byDate, monday, today);
    $('week-num').textContent = week ? S.display(week.score) : '–';
    $('week-unit').textContent = week ? (week.inProgress ? 'live' : 'final') : '';
    const bars = $('week-bars');
    bars.innerHTML = '';
    D.weekDays(monday).forEach(day => {
      const bar = document.createElement('i');
      if (day > today) bar.className = 'future';
      else {
        const s = S.display(S.scoreOn(byDate, day));
        bar.className = S.colorFor(s);
        bar.style.height = Math.max(8, Math.min(100, s / 1.25)) + '%';
      }
      if (day === key) bar.classList.add('selected');
      bars.appendChild(bar);
    });
  }

  /* ================= MOVING BETWEEN DAYS ================= */

  function goDay(offset) {
    const next = D.addDays(currentDay(), offset);
    if (next > D.todayKey()) return; // no peeking into the future
    viewKey = next === D.todayKey() ? null : next;
    render();
  }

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
  let picked = null;        // amount from a quick button (minutes, miles or a count)
  let customMode = false;   // true when the scroll wheels are showing
  let spec = null;          // how the amount is picked for the current activity (see pickerSpec)
  let specKey = null;       // which activity the buttons and wheels were built for
  let wheels = [];          // the wheel columns showing right now

  // Build the activity buttons from config.js, so adding an activity
  // there makes it appear here automatically.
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

  /* ---------------- Picking an amount ----------------
     Time, miles and counts (like pages) all work the same way: a row of
     quick buttons, and a big Custom button that opens scroll wheels.
     pickerSpec() describes the buttons and wheels for one activity.   */
  const pad2 = n => String(n).padStart(2, '0');
  const timeChip = min => { const h = Math.floor(min / 60), m = min % 60; return h ? h + ' hr' + (m ? ' ' + m : '') : m + ' min'; };

  function pickerSpec(activity) {
    if (activity.unit === 'time') return {
      key: 'time', label: 'Time', quick: GRIND_CONFIG.quickTimes, chip: timeChip, customWord: 'time', start: 45,
      cols: [{ size: 13, fmt: String, after: 'hr', name: 'Hours' }, { size: 60, fmt: pad2, after: 'min', name: 'Minutes' }],
      toValue: ([h, m]) => h * 60 + m,
      fromValue: v => [Math.min(12, Math.floor(v / 60)), Math.round(v % 60) % 60],
      show: v => GrindApp.formatMinutes(v),
    };
    if (activity.unit === 'distance') return {
      key: 'distance:' + activity.id, label: 'Distance', quick: activity.quick || GRIND_CONFIG.quickMiles, chip: v => v + ' mi', customWord: 'distance', start: 1,
      // Two wheels: whole miles, then tenths ("3 . 5 mi")
      cols: [{ size: 51, fmt: String, after: '.', name: 'Miles' }, { size: 10, fmt: String, after: 'mi', name: 'Tenths of a mile' }],
      toValue: ([m, t]) => m + t / 10,
      fromValue: v => { const tenths = Math.round(v * 10); return [Math.min(50, Math.floor(tenths / 10)), tenths % 10]; },
      show: v => v + ' mi',
    };
    // Counts: three digit wheels, like a combination lock ("0 2 5 pages")
    const one = activity.word || 'item', many = one + 's';
    return {
      key: 'count:' + activity.id, label: many[0].toUpperCase() + many.slice(1), quick: activity.quick || GRIND_CONFIG.quickCounts,
      chip: v => v + ' ' + (v === 1 ? one : many), customWord: 'amount', start: 25,
      cols: [{ size: 10, fmt: String, after: '', name: 'Hundreds' }, { size: 10, fmt: String, after: '', name: 'Tens' }, { size: 10, fmt: String, after: many, name: 'Ones' }],
      toValue: ([h, t, o]) => h * 100 + t * 10 + o,
      fromValue: v => { v = Math.max(0, Math.min(999, Math.round(v))); return [Math.floor(v / 100), Math.floor(v / 10) % 10, v % 10]; },
      show: v => v + ' ' + (v === 1 ? one : many),
    };
  }

  // Builds the quick buttons and wheels for an activity (only when it changes).
  // Returns true if they were rebuilt.
  function ensurePicker(activity) {
    const next = pickerSpec(activity);
    if (next.key === specKey) { spec = next; return false; }
    spec = next;
    specKey = next.key;
    $('pick-label').textContent = spec.label;

    const chips = $('pick-chips');
    chips.innerHTML = '';
    spec.quick.forEach(v => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.v = v;
      b.textContent = spec.chip(v);
      b.addEventListener('click', () => { customMode = false; picked = v; updateForm(); });
      chips.appendChild(b);
    });

    const box = $('custom-wheels');
    box.querySelectorAll('.wheel-col').forEach(c => c.remove());
    wheels = spec.cols.map(col => {
      const w = makeWheel(col.size, col.fmt, col.name, () => { $('form-error').textContent = ''; updatePreview(); });
      const wrap = document.createElement('div');
      wrap.className = 'wheel-col';
      const after = document.createElement('span');
      after.textContent = col.after;
      if (!col.after) after.className = 'empty';
      wrap.append(w.el, after);
      box.appendChild(wrap);
      return w;
    });
    return true;
  }

  const wheelValue = () => spec.toValue(wheels.map(w => w.get()));
  function setWheels(value) {
    const parts = spec.fromValue(value);
    wheels.forEach((w, i) => w.set(parts[i], false, true));
    updatePreview();
  }

  $('custom-btn').addEventListener('click', () => {
    // Start the wheels at whatever was picked, so it's a small nudge.
    const start = picked !== null ? picked : customMode ? wheelValue() : spec.start;
    customMode = true;
    updateForm();
    setWheels(start);
  });

  /* ---------------- Scroll wheels ----------------
     Columns of numbers that you drag up and down, like the iPhone alarm
     clock. Whichever row sits in the middle band is the value.
     We move them ourselves (instead of letting the browser scroll), so
     a drag on a wheel can never scroll the page or the sheet behind it. */
  const ROW = 40; // px per row (matches CSS)
  function makeWheel(size, fmt, name, onChange) {
    const el = document.createElement('div');
    el.className = 'wheel';
    el.tabIndex = 0;
    el.setAttribute('role', 'spinbutton');
    el.setAttribute('aria-label', name);
    el.setAttribute('aria-valuemin', 0);
    el.setAttribute('aria-valuemax', size - 1);
    const track = document.createElement('div');
    track.className = 'wheel-track';
    for (let i = 0; i < size; i++) {
      const row = document.createElement('div');
      row.className = 'wheel-row';
      row.textContent = fmt(i);
      track.appendChild(row);
    }
    el.appendChild(track);

    const clamp = i => Math.max(0, Math.min(size - 1, i));
    let index = 0, offset = 0;

    function draw(px, animate) {
      track.style.transition = animate ? 'transform 0.3s cubic-bezier(.2, .8, .3, 1)' : 'none';
      track.style.transform = 'translateY(' + (-px) + 'px)';
      const on = clamp(Math.round(px / ROW));
      [...track.children].forEach((r, j) => r.classList.toggle('on', j === on));
    }
    function set(i, animate, silent) {
      const changed = clamp(i) !== index;
      index = clamp(i);
      offset = index * ROW;
      draw(offset, animate);
      el.setAttribute('aria-valuenow', index);
      el.setAttribute('aria-valuetext', fmt(index));
      if (!silent && changed) onChange();
    }

    // Drag with a finger (or mouse). A quick flick keeps spinning a bit.
    let drag = null;
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, start: offset, moved: false, samples: [{ y: e.clientY, t: e.timeStamp }] };
      draw(offset, false);
    });
    el.addEventListener('pointermove', e => {
      if (!drag) return;
      const dy = e.clientY - drag.y;
      if (Math.abs(dy) > 4) drag.moved = true;
      offset = Math.max(-ROW * 0.6, Math.min((size - 1) * ROW + ROW * 0.6, drag.start - dy));
      draw(offset, false);
      drag.samples.push({ y: e.clientY, t: e.timeStamp });
      if (drag.samples.length > 6) drag.samples.shift();
    });
    function release(e) {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (!d.moved) {
        // A tap: jump to the row you tapped.
        const box = el.getBoundingClientRect();
        set(index + Math.round((e.clientY - (box.top + box.height / 2)) / ROW), true);
        return;
      }
      const first = d.samples[0], last = d.samples[d.samples.length - 1];
      const speed = last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0; // px per ms
      const fling = Math.abs(speed) > 0.3 ? -speed * 160 : 0;
      set(Math.round((offset + fling) / ROW), true);
    }
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);

    // Laptop: mouse wheel / trackpad and arrow keys.
    let wheelAcc = 0;
    el.addEventListener('wheel', e => {
      e.preventDefault();
      wheelAcc += e.deltaY;
      if (Math.abs(wheelAcc) >= 30) { set(index + Math.sign(wheelAcc), true); wheelAcc = 0; }
    }, { passive: false });
    el.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp') { e.preventDefault(); set(index - 1, true); }
      if (e.key === 'ArrowDown') { e.preventDefault(); set(index + 1, true); }
    });

    set(0, false, true);
    return { el, get: () => index, set };
  }

  // Note stays a small link until you tap it.
  function showNote(show) {
    $('note').hidden = !show;
    $('note-toggle').hidden = show;
  }
  $('note-toggle').addEventListener('click', () => { showNote(true); $('note').focus(); });

  /* ---------------- Picking a project (optional) ----------------
     "+ Project" opens a small box inside the same sheet: one chip per
     project, plus "+ New" to make one on the spot. Tap a chip to pick
     it, tap it again (or "None") to clear it. The log still counts for
     its activity exactly as before; the project is just a label.     */
  let pickedProject = null; // a project id, or null for "no project"

  // Your projects, most recently used first (then oldest-made first).
  // Archived ones are hidden, unless it's the one this log already has.
  function projectChoices() {
    const lastUsed = {};
    GrindStorage.entries().forEach(e => {
      if (e.project && (!lastUsed[e.project] || e.date > lastUsed[e.project])) lastUsed[e.project] = e.date;
    });
    return GrindStorage.projects()
      .filter(p => !p.archived || p.id === pickedProject)
      .map((p, i) => ({ p, i }))
      .sort((a, b) => (lastUsed[b.p.id] || '').localeCompare(lastUsed[a.p.id] || '') || a.i - b.i)
      .map(x => x.p);
  }

  function renderProjects() {
    const box = $('project-chips');
    box.innerHTML = '';
    projectChoices().forEach(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'project-chip' + (p.id === pickedProject ? ' selected' : '');
      b.textContent = p.name; // textContent, so a project name can't break the page
      b.setAttribute('aria-pressed', p.id === pickedProject);
      b.addEventListener('click', () => {
        pickedProject = pickedProject === p.id ? null : p.id; // tap again to clear
        renderProjects();
      });
      box.appendChild(b);
    });
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'project-chip new';
    add.textContent = '+ New';
    add.addEventListener('click', () => { $('project-new').hidden = false; $('project-name').focus(); });
    box.appendChild(add);
    $('project-close').hidden = !pickedProject;
  }

  function showProjects(show) {
    $('project-box').hidden = !show;
    $('project-toggle').hidden = show;
    if (show) renderProjects();
  }
  $('project-toggle').addEventListener('click', () => {
    showProjects(true);
    // No projects yet? Jump straight to typing the first one.
    if (!projectChoices().length) { $('project-new').hidden = false; $('project-name').focus(); }
  });
  $('project-close').addEventListener('click', () => { pickedProject = null; renderProjects(); });

  // Makes the typed project, picks it, and closes the "new" row.
  function addTypedProject() {
    const project = GrindStorage.addProject($('project-name').value);
    if (!project) { $('project-name').focus(); return; }
    pickedProject = project.id;
    $('project-name').value = '';
    $('project-new').hidden = true;
    renderProjects();
  }
  $('project-add').addEventListener('click', addTypedProject);
  // Return key in the name box adds the project (instead of saving the whole log).
  $('project-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); addTypedProject(); }
  });

  function selectType(id) {
    selectedType = id;
    updateForm();
  }

  const usesPicker = a => a && (a.unit === 'time' || a.unit === 'distance' || a.unit === 'count');

  // Opens the sheet. With an entry: edit mode. Without: new entry.
  function openSheet(entry) {
    editingId = entry ? entry.id : null;
    selectedType = entry ? entry.type : null;
    buildTypeGrid(selectedType);
    picked = null;
    customMode = false;
    let wheelStart = null;
    $('note').value = entry ? entry.note || '' : '';
    showNote(!!(entry && entry.note));
    pickedProject = entry && entry.project ? entry.project : null;
    $('project-name').value = '';
    $('project-new').hidden = true;
    showProjects(!!pickedProject);
    $('entry-date').value = entry ? entry.date : currentDay();
    $('entry-date').max = D.todayKey();

    const activity = entry && S.getActivity(entry.type);
    if (usesPicker(activity)) {
      ensurePicker(activity);
      if (spec.quick.includes(Number(entry.amount))) picked = Number(entry.amount);
      else { customMode = true; wheelStart = Number(entry.amount); }
    }

    $('sheet-title').textContent = entry ? 'Edit activity' : 'Log an activity';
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

  // Reads the amount from the quick buttons or the wheels.
  // Returns { amount } or { error }.
  function readAmount() {
    const activity = S.getActivity(selectedType);
    if (!activity) return { error: 'Pick an activity type.' };
    if (activity.unit === 'session' || activity.unit === 'check') return { amount: 1 };
    if (customMode) return { amount: wheelValue() };
    return { amount: picked === null ? '' : picked };
  }

  // Shows the right inputs for the chosen activity and updates the points preview.
  function updateForm() {
    const activity = S.getActivity(selectedType);
    document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('selected', b.dataset.type === selectedType));

    const picker = usesPicker(activity);
    $('amount-pick').hidden = !picker;
    if (picker && ensurePicker(activity)) {
      // Switched to a different kind of amount (say, from minutes to miles): start fresh.
      picked = null;
      customMode = false;
    }
    if (picker) {
      document.querySelectorAll('#pick-chips .chip').forEach(c => c.classList.toggle('selected', !customMode && Number(c.dataset.v) === picked));
      $('custom-btn').classList.toggle('selected', customMode);
      $('custom-wheels').hidden = !customMode;
    }
    $('amount-session').hidden = !activity || (activity.unit !== 'session' && activity.unit !== 'check');
    // Small wins don't take a project, so hide the project link for them.
    if (activity && activity.unit === 'check') { $('project-box').hidden = true; $('project-toggle').hidden = true; }
    else if ($('project-box').hidden) $('project-toggle').hidden = false;
    updatePreview();
  }

  // "+30 points · Today 50% → 80%"
  function updatePreview() {
    // The Custom button shows the wheels' value once you're using them.
    if (spec) $('custom-btn').textContent = customMode ? 'Custom · ' + spec.show(wheelValue()) : 'Custom ' + spec.customWord;
    const preview = $('preview');
    preview.textContent = '';
    if (!selectedType) { preview.textContent = 'Pick an activity to see the points.'; return; }

    const { amount, error } = readAmount();
    const check = error ? { ok: false } : S.validateAmount(selectedType, amount);
    if (!check.ok) { preview.textContent = customMode ? 'Spin the wheels to set an amount.' : 'Pick an amount to see the points.'; return; }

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
    preview.append(strong, ' · ' + dayName + ' ' + S.display(before) + ' → ' + S.display(after));
  }

  $('entry-date').addEventListener('input', () => {
    $('form-error').textContent = '';
    updatePreview();
  });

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

    // Typed a new project name but didn't tap Add? Count it as picked.
    if (!$('project-box').hidden && !$('project-new').hidden && $('project-name').value.trim()) addTypedProject();
    // Small wins never get a project (they stay off the Stats charts).
    const act = S.getActivity(selectedType);
    const project = act && act.unit !== 'check' ? pickedProject : null;
    const fields = { date, type: selectedType, amount, note: $('note').value.trim(), project };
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

  /* ================= STREAK =================
     Streak: days in a row at 80%+. Super streak: days in a row at 100%+.
     If today hasn't hit 80 yet, a note nudges you to keep it alive.  */
  function renderStreak(byDate, today) {
    const min = GRIND_CONFIG.streakThreshold, superMin = S.superThreshold();
    const streak = S.currentStreak(byDate, today);
    const superStreak = S.currentStreak(byDate, today, superMin);
    const score = S.scoreOn(byDate, today);
    const todayDone = S.isStreakDay(score);
    $('streak-num').textContent = streak;
    $('streak-unit').textContent = streak === 1 ? 'day' : 'days';
    $('streak-tile').classList.toggle('hot', todayDone && streak > 0);
    $('super-text').textContent = 'Super ' + superStreak;
    $('super-pill').classList.toggle('on', superStreak > 0);
    $('super-pill').classList.toggle('hot', superStreak > 0 && S.isStreakDay(score, superMin));
    $('super-pill').title = 'Super streak: days in a row at ' + superMin + '%+';
    $('streak-note').textContent = !streak ? 'Hit ' + min + ' to start one'
      : todayDone ? 'Today counts' : 'Hit ' + min + ' today to keep it';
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
      line('Vs. the week before:', (diff >= 0 ? '▲ ' : '▼ ') + Math.abs(diff) + (Math.abs(diff) === 1 ? ' point' : ' points'));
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
    const grid = $('wins-grid');
    grid.innerHTML = '';
    wins.forEach(a => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'win' + (doneTypes.has(a.id) ? ' done' : '');
      b.style.setProperty('--act', a.color || 'var(--accent)');
      b.setAttribute('aria-pressed', doneTypes.has(a.id));
      b.innerHTML = GrindIcons.forActivity(a);
      const label = document.createElement('span');
      label.className = 'win-label';
      label.textContent = a.label;
      const circle = document.createElement('span');
      circle.className = 'win-circle';
      circle.innerHTML = b.innerHTML;
      b.innerHTML = '';
      b.append(circle, label);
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
    const css = getComputedStyle(document.documentElement);
    const colors = ['--c-standout', '--accent-hot', '--c-green', '--c-orange', '--accent'].map(v => css.getPropertyValue(v).trim() || '#1fb6ff');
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
    entryRow,  // the Calendar's day panel uses the same timeline rows
    snapshot,  // used by the Timer tab to celebrate after Stop
    cheer,
  };
})();
