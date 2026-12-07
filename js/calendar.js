/* =====================================================================
   CALENDAR SCREEN — a month of colored days, with each week's score
   at the end of its row. Tap a day to see what you did.
   ===================================================================== */

(function () {
  const S = GrindScoring;
  const D = GrindDates;
  const $ = id => document.getElementById(id);

  // Which month is showing: the date key of its 1st day, e.g. '2026-12-01'.
  let monthKey = firstOfMonth(D.todayKey());

  function firstOfMonth(key) {
    return key.slice(0, 8) + '01';
  }
  // Moves to the 1st of the next (+1) or previous (-1) month.
  function shiftMonth(key, n) {
    const d = D.fromKey(key);
    return D.toKey(new Date(d.getFullYear(), d.getMonth() + n, 1));
  }

  /* ---------------- Header row (Mon … Sun, Wk) ---------------- */
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Week'].forEach(name => {
    const div = document.createElement('div');
    div.textContent = name;
    $('cal-head').appendChild(div);
  });

  /* ---------------- Color legend, built from config.js ---------------- */
  // colorScale is listed high to low, so each bucket's top is the next one's min minus 1.
  GRIND_CONFIG.colorScale.forEach((bucket, i, all) => {
    const top = i === 0 ? null : all[i - 1].min - 1;
    const text = top === null ? bucket.min + '%+' : bucket.min === top ? bucket.min + '%' : bucket.min + '–' + top + '%';
    const span = document.createElement('span');
    span.innerHTML = '<i style="background: var(--c-' + bucket.name + ')"></i>';
    span.append(text);
    $('cal-legend').appendChild(span);
  });

  /* ================= RENDER ================= */

  function render() {
    const today = D.todayKey();
    const byDate = S.groupByDate(GrindStorage.entries());
    const first = S.firstLogDate(byDate);

    const month = D.fromKey(monthKey);
    $('month-label').textContent = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    $('next-month').disabled = monthKey >= firstOfMonth(today); // nothing to see in future months

    const grid = $('cal-grid');
    grid.innerHTML = '';

    // Start on the Monday on/before the 1st; keep adding whole weeks
    // until we've passed the end of the month.
    const nextMonth = shiftMonth(monthKey, 1);
    for (let monday = D.mondayOf(monthKey); monday < nextMonth; monday = D.addDays(monday, 7)) {
      for (const key of D.weekDays(monday)) grid.appendChild(dayCell(key, byDate, today, first));
      grid.appendChild(weekCell(byDate, monday, today));
    }
  }

  // One day square.
  function dayCell(key, byDate, today, first) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cal-day';
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = Number(key.slice(8)); // '07' -> 7
    cell.appendChild(num);

    if (key.slice(0, 7) !== monthKey.slice(0, 7)) cell.classList.add('outside');
    if (key === today) cell.classList.add('today');

    if (key > today) {
      // Future: empty and can't be tapped.
      cell.classList.add('future');
      cell.disabled = true;
      return cell;
    }

    // Before your very first log: just the date, no ring.
    if (!first || key < first) {
      cell.classList.add('before');
      cell.disabled = true;
      return cell;
    }

    const score = S.scoreOn(byDate, key);
    cell.classList.add(S.colorFor(score));
    cell.appendChild(miniRing(score));
    cell.setAttribute('aria-label', D.label(key) + ': ' + S.display(score) + '%');
    cell.addEventListener('click', () => openDay(key));
    return cell;
  }

  // A small ring like the big one on Today: the filled part is the
  // score (out of 100), the rest is a darker shade of the same color.
  // Past 100%, a bright second lap starts over the first.
  const R = 15, C = 2 * Math.PI * R;
  function miniRing(score) {
    const t = GRIND_CONFIG.dailyThreshold;
    const shown = S.display(score);
    const lap1 = Math.min(Math.max(shown / t, 0), 1);
    const lap2 = Math.min(Math.max((shown - t) / t, 0), 1);
    const wrap = document.createElement('div');
    wrap.className = 'mini-ring';
    wrap.innerHTML =
      '<svg viewBox="0 0 36 36">' +
        '<circle class="track" cx="18" cy="18" r="' + R + '"/>' +
        (lap1 > 0 ? '<circle class="fill" cx="18" cy="18" r="' + R + '" stroke-dasharray="' + C + '" stroke-dashoffset="' + C * (1 - lap1) + '"/>' : '') +
        (lap2 > 0 ? '<circle class="fill2" cx="18" cy="18" r="' + R + '" stroke-dasharray="' + C + '" stroke-dashoffset="' + C * (1 - lap2) + '"/>' : '') +
      '</svg>';
    const num = document.createElement('span');
    num.className = 'score';
    num.textContent = shown > 0 ? shown : ''; // 0% days: just an empty gray ring
    wrap.appendChild(num);
    return wrap;
  }

  // The week's score at the end of the row.
  function weekCell(byDate, monday, today) {
    // Looks like a day square (black, ring, white number) but shows the
    // week's best-6 average. The little label on top says "live" while
    // the week is still going.
    const div = document.createElement('div');
    div.className = 'cal-day cal-week';
    const label = document.createElement('span');
    label.className = 'num';
    div.appendChild(label);

    const week = S.weekSummary(byDate, monday, today);
    if (!week) {
      // Future week, or before you started: no ring.
      div.classList.add(monday > today ? 'future' : 'before');
      label.textContent = '–';
      return div;
    }
    label.textContent = week.inProgress ? 'live' : 'wk';
    if (week.inProgress) {
      div.classList.add('in-progress');
      div.title = 'Week in progress';
    }
    div.classList.add(S.colorFor(week.score));
    div.appendChild(miniRing(week.score));
    return div;
  }

  /* ================= DAY DETAIL SHEET ================= */

  let openKey = null;

  function openDay(key) {
    openKey = key;
    const entries = (S.groupByDate(GrindStorage.entries())[key] || [])
      .slice().sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    const score = S.dayScore(entries);

    $('ds-title').textContent = D.fromKey(key).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    $('ds-score').textContent = S.display(score) + '%';
    $('ds-score').classList.toggle('over', S.display(score) > GRIND_CONFIG.dailyThreshold);
    const parts = S.breakdown(entries).map(c => c.label + ' ' + GrindApp.formatPoints(c.points));
    $('ds-breakdown').textContent = entries.length
      ? GrindApp.formatPoints(S.rawPoints(entries)) + ' raw' + (parts.length ? ' · ' + parts.join(' · ') : '')
      : '';

    const list = $('ds-list');
    list.innerHTML = '';
    for (const entry of entries) {
      const activity = S.getActivity(entry.type);
      const li = document.createElement('li');
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'entry';
      const main = document.createElement('div');
      main.className = 'entry-main';
      const t = document.createElement('div');
      t.className = 'entry-type';
      t.textContent = activity ? activity.label : entry.type;
      const m = document.createElement('div');
      m.className = 'entry-meta';
      m.textContent = [GrindApp.formatAmount(entry), entry.note].filter(Boolean).join(' · ');
      main.append(t, m);
      const p = document.createElement('div');
      p.className = 'entry-points';
      p.textContent = '+' + GrindApp.formatPoints(S.entryPoints(entry));
      row.append(GrindIcons.badge(activity), main, p);
      // Tapping an activity jumps straight to editing it.
      row.addEventListener('click', () => {
        closeDay();
        GrindToday.openDay(key);
        GrindToday.openEntry(entry);
      });
      li.appendChild(row);
      list.appendChild(li);
    }
    $('ds-empty').hidden = entries.length > 0;
    $('ds-edit').textContent = entries.length ? 'Edit this day' : 'Log something for this day';

    $('day-sheet').hidden = false;
    $('day-backdrop').hidden = false;
  }

  function closeDay() {
    $('day-sheet').hidden = true;
    $('day-backdrop').hidden = true;
  }

  // "Edit this day" opens the day on the Today tab, where everything can be changed.
  $('ds-edit').addEventListener('click', () => {
    closeDay();
    GrindToday.openDay(openKey);
  });
  $('ds-close').addEventListener('click', closeDay);
  $('day-backdrop').addEventListener('click', closeDay);

  /* ================= MONTH NAVIGATION ================= */

  function goMonth(n) {
    const next = shiftMonth(monthKey, n);
    if (next > firstOfMonth(D.todayKey())) return;
    monthKey = next;
    render();
  }
  $('prev-month').addEventListener('click', () => goMonth(-1));
  $('next-month').addEventListener('click', () => goMonth(1));

  // Swipe sideways to change months, same as days on the Today tab.
  let touchStart = null;
  const view = $('view-calendar');
  view.addEventListener('touchstart', e => { touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
  view.addEventListener('touchend', e => {
    if (!touchStart) return;
    const dx = e.changedTouches[0].clientX - touchStart.x, dy = e.changedTouches[0].clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6) goMonth(dx > 0 ? -1 : 1);
  }, { passive: true });

  GrindApp.registerScreen('calendar', render);
})();
