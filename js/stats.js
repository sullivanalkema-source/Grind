/* =====================================================================
   STATS SCREEN — records, streaks, totals, a 14-day chart, and the
   Settings sheet (backups and reset).
   ===================================================================== */

(function () {
  const S = GrindScoring;
  const D = GrindDates;
  const $ = id => document.getElementById(id);

  // Short date like "Dec 4".
  const short = key => D.fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  // Builds an element in one line: el('div', 'card', 'Hello')
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // A stat card: label, big number (with optional small unit), sub-line.
  function card(label, value, unit, sub, colorName, icon) {
    const c = el('div', 'card');
    if (icon) {
      const bg = el('span', 'card-icon');
      bg.innerHTML = GrindIcons.named(icon);
      c.appendChild(bg);
    }
    c.appendChild(el('div', 'card-label', label));
    const num = el('div', 'big-num' + (colorName ? ' ' + colorName : ''), value);
    if (unit) num.appendChild(el('small', '', unit));
    c.appendChild(num);
    if (sub) c.appendChild(el('div', 'card-sub', sub));
    return c;
  }

  // Which pie range is picked (index into config pieRanges). Remembered
  // while the app is open so switching tabs doesn't reset it.
  let pieRange = GRIND_CONFIG.pieRanges.length - 1; // default: All time

  /* ================= RENDER ================= */

  function render() {
    const body = $('stats-body');
    body.innerHTML = '';
    const entries = GrindStorage.entries();
    const byDate = S.groupByDate(entries);
    const today = D.todayKey();

    if (!entries.length) {
      body.appendChild(el('p', 'empty-note muted', 'Log your first activity and your stats will show up here.'));
      return;
    }

    // --- Streaks ---
    const streaks = el('div', 'stat-grid');
    const days = n => n === 1 ? 'day' : 'days';
    const superMin = S.superThreshold();
    const cur = S.currentStreak(byDate, today);
    const best = S.longestStreak(byDate, today);
    streaks.appendChild(card('Streak', String(cur), days(cur), 'At ' + GRIND_CONFIG.streakThreshold + '%+ · Longest ' + best, cur > 0 ? 'standout' : '', 'flame'));
    const sup = S.currentStreak(byDate, today, superMin);
    const supBest = S.longestStreak(byDate, today, superMin);
    streaks.appendChild(card('Super streak', String(sup), days(sup), 'At ' + superMin + '%+ · Longest ' + supBest, sup > 0 ? 'standout' : '', 'bolt'));
    body.appendChild(streaks);

    // --- Records ---
    const records = el('div', 'stat-grid');
    const bDay = S.bestDay(byDate);
    records.appendChild(card('Best day', bDay ? String(S.display(bDay.score)) : '–', bDay ? short(bDay.date) : '', bDay ? '' : 'Log a day to set one', bDay ? S.colorFor(bDay.score) : ''));
    const bWeek = S.bestWeek(byDate, today);
    records.appendChild(card('Best week', bWeek ? String(S.display(bWeek.score)) : '–', bWeek ? short(bWeek.monday) : '',
      bWeek ? '' : 'After your first full week', bWeek ? S.colorFor(bWeek.score) : ''));
    body.appendChild(records);

    // --- This week vs last week ---
    const thisMonday = D.mondayOf(today);
    const thisWeek = S.weekSummary(byDate, thisMonday, today);
    const lastWeek = S.weekSummary(byDate, D.addDays(thisMonday, -7), today);
    const vsCard = el('div', 'card');
    vsCard.appendChild(el('div', 'card-label', 'This week vs last week'));
    const vs = el('div', 'vs');
    const a = el('div', 'big-num vs-now' + (thisWeek ? ' ' + S.colorFor(thisWeek.score) : ''), thisWeek ? String(S.display(thisWeek.score)) : '–');
    const b = el('div', 'big-num vs-last', lastWeek ? String(S.display(lastWeek.score)) : '–');
    vs.append(a, b);
    if (thisWeek && lastWeek) {
      const diff = S.display(thisWeek.score) - S.display(lastWeek.score);
      vs.appendChild(el('div', 'delta ' + (diff >= 0 ? 'up' : 'down'), (diff >= 0 ? '▲ ' : '▼ ') + Math.abs(diff)));
    }
    vsCard.appendChild(vs);
    const dayName = D.fromKey(today).toLocaleDateString(undefined, { weekday: 'long' });
    vsCard.appendChild(el('div', 'card-sub vs-note', thisMonday === today
      ? 'Only ' + dayName + ' so far. Week score counts your best 6 days once it ends.'
      : 'Through ' + dayName + '. Week score counts your best 6 days once it ends.'));
    body.appendChild(vsCard);

    // --- Where your points come from (donut) ---
    // --- Projects bar (small, right under the pie; follows its range) ---
    const projects = projectCard();
    body.appendChild(pieCard(entries, today, projects));
    body.appendChild(projects.el);


    // --- Totals table ---
    const monthStart = today.slice(0, 8) + '01';
    const totals = el('div', 'card');
    totals.appendChild(el('div', 'card-label', 'Totals'));
    const table = el('table', 'totals');
    table.innerHTML = '<thead><tr><th></th><th>Week</th><th>Month</th><th>All time</th></tr></thead>';
    const tbody = el('tbody');
    // One row per category that's tracked in hours (Work, Reading, ... from config.js)
    GRIND_CONFIG.categories
      // Skip a category whose activities are all switched off (like Job,
      // an extra) unless you've logged hours in it before.
      .filter(cat => GRIND_CONFIG.activities.some(act => act.category === cat.id && act.unit === 'time'))
      .filter(cat => GRIND_CONFIG.activities.some(act => act.category === cat.id && act.unit === 'time' && S.isOn(act)) || S.totalHours(entries, cat.id) > 0)
      .forEach(cat => addRow(tbody, cat.label + ' hours', [
        S.totalHours(entries, cat.id, thisMonday, today),
        S.totalHours(entries, cat.id, monthStart, today),
        S.totalHours(entries, cat.id),
      ], 'h'));
    addRow(tbody, 'Miles run', [S.totalMiles(entries, thisMonday, today), S.totalMiles(entries, monthStart, today), S.totalMiles(entries)], 'mi');
    // One row per count activity, e.g. "Pages read"
    GRIND_CONFIG.activities.filter(a => a.unit === 'count').forEach(a => addRow(tbody,
      a.id === 'reading' ? 'Pages read' : a.label + ' (' + (a.word || '') + 's)',
      [S.totalAmount(entries, a.id, thisMonday, today), S.totalAmount(entries, a.id, monthStart, today), S.totalAmount(entries, a.id)], ''));
    table.appendChild(tbody);
    totals.appendChild(table);
    body.appendChild(totals);

    // --- 14-day chart ---
    body.appendChild(chart(byDate, today));
  }

  // One row of the totals table. A null value shows as "–".
  function addRow(tbody, label, values, unit) {
    const tr = el('tr');
    tr.appendChild(el('td', '', label));
    values.forEach(v => {
      const td = el('td', '', v === null ? '–' : (Math.round(v * 10) / 10).toString());
      if (v !== null) td.appendChild(el('span', '', unit));
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  }

  /* ---------------- Pie chart ----------------
     A donut drawn with SVG circles. Trick: the circle's outline is
     exactly 100 units long (radius 15.9155), so a slice that's 40% of
     the points is a dash 40 units long. Each slice starts where the
     last one ended. Changing the range just changes the dash lengths,
     and CSS animates the change.                                       */
  const PIE_R = 15.9155;

  function pieCard(entries, today, projects) {
    const c = el('div', 'card');
    const head = el('div', 'pie-head');
    head.appendChild(el('div', 'card-label', 'Points by activity'));

    // A small switch: 7d / 30d / 90d / All.
    const seg = el('div', 'range-seg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', 'Time range');
    const segBtns = GRIND_CONFIG.pieRanges.map((r, i) => {
      const b = el('button', '', r.short || r.label);
      b.type = 'button';
      b.setAttribute('aria-label', r.label);
      b.addEventListener('click', () => { pieRange = i; update(); });
      seg.appendChild(b);
      return b;
    });
    head.appendChild(seg);
    c.appendChild(head);

    const donut = el('div', 'donut');
    const wrap = el('div', 'pie-wrap');
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 42 42');
    svg.classList.add('pie');
    const track = document.createElementNS(svgNS, 'circle');
    track.setAttribute('class', 'pie-track');
    svg.appendChild(track);
    track.setAttribute('cx', 21); track.setAttribute('cy', 21); track.setAttribute('r', PIE_R);
    // One slice (circle) per activity, made the first time that activity
    // has points. This covers BOTH the built-in activities in config.js
    // AND the ones you added yourself in Settings. (Bug fix 2026-12-09:
    // slices used to be made only for config.js activities, so logging a
    // custom activity crashed this chart and left the key empty.)
    const slices = {};
    function sliceFor(id) {
      if (!slices[id]) {
        const s = document.createElementNS(svgNS, 'circle');
        s.setAttribute('class', 'pie-slice');
        s.setAttribute('cx', 21); s.setAttribute('cy', 21); s.setAttribute('r', PIE_R);
        s.style.stroke = 'var(--accent)';
        s.style.strokeDasharray = '0 100';
        slices[id] = s;
        svg.appendChild(s);
      }
      return slices[id];
    }
    const center = el('div', 'pie-center');
    wrap.append(svg, center);
    const legend = el('ul', 'pie-legend');
    donut.append(wrap, legend);
    c.appendChild(donut);

    function update() {
      const range = GRIND_CONFIG.pieRanges[pieRange];
      const from = range.days ? D.addDays(today, -(range.days - 1)) : undefined;
      const rows = S.pointsByActivity(entries, from, today);
      const total = rows.reduce((sum, r) => sum + r.points, 0);
      const pcts = wholePercents(rows.map(r => r.share));
      segBtns.forEach((b, i) => b.classList.toggle('on', i === pieRange));
      // Shades of one color, biggest slice darkest.
      const shade = i => 'color-mix(in srgb, var(--accent) ' + Math.max(100 - i * 17, 22) + '%, var(--surface-2))';

      // Slices: each starts where the previous ended. A tiny gap
      // between slices keeps the colors crisp.
      const gap = rows.length > 1 ? 0.6 : 0;
      let start = 0;
      Object.values(slices).forEach(s => { s.dataset.on = ''; });
      rows.forEach(r => {
        const len = r.share * 100;
        const s = sliceFor(r.id);
        s.style.strokeDasharray = Math.max(len - gap, 0) + ' ' + (100 - Math.max(len - gap, 0));
        s.style.strokeDashoffset = -start;
        s.dataset.on = '1';
        s.style.stroke = shade(rows.indexOf(r));
        start += len;
      });
      Object.values(slices).forEach(s => {
        if (!s.dataset.on) {
          s.style.strokeDasharray = '0 100';
          s.style.strokeDashoffset = -start; // collapse at the end
        }
      });

      if (projects) projects.update(entries, from, today, range.label);

      center.innerHTML = '';
      center.appendChild(el('div', 'pie-total', total ? GrindApp.formatPoints(total) : '0'));
      center.appendChild(el('div', 'pie-total-label', 'points'));

      legend.innerHTML = '';
      if (!rows.length) {
        legend.appendChild(el('li', 'muted', 'Nothing logged in this range.'));
      }
      rows.forEach((r, i) => {
        const li = el('li');
        const dot = el('i');
        dot.style.background = shade(i);
        // Under the name: the real amount (hours, miles, lifts, pages).
        const amountText = GrindApp.formatTotal(S.getActivity(r.id), r.amount);
        const name = el('span', 'pie-name', r.label);
        name.appendChild(el('small', '', amountText));
        li.append(dot, name, el('b', '', pcts[i] + '%'));
        legend.appendChild(li);
      });
    }

    // Draw after the card is on screen so the slices animate in.
    requestAnimationFrame(() => requestAnimationFrame(update));
    return c;
  }

  /* ---------------- Projects bar ----------------
     One thin bar split into sections, one per project, each as wide as
     its share of project points. A tiny key underneath: dot, name, %.
     Uses the same range as the pie (the pie calls update()). Hides
     itself when no projects were logged in that range, so Stats stays
     clean if you never use projects.
     More than 5 projects? The smallest ones are lumped into "Other".  */
  const MAX_PROJECT_ROWS = 5;

  function projectCard() {
    const c = el('div', 'card proj-card');
    c.hidden = true;
    const head = el('div', 'pie-head');
    const title = el('div', 'card-label', 'Projects');
    const rangeText = el('div', 'proj-range muted');
    head.append(title, rangeText);
    const bar = el('div', 'proj-bar');
    bar.setAttribute('role', 'img');
    const key = el('ul', 'proj-key');
    c.append(head, bar, key);

    // Shades of the accent color, like the pie, but with bigger steps:
    // a thin bar needs more contrast to tell the sections apart.
    const MIX = [100, 66, 44, 30, 20];
    const shade = i => 'color-mix(in srgb, var(--accent) ' + MIX[Math.min(i, MIX.length - 1)] + '%, var(--surface-2))';

    function update(entries, from, to, label) {
      let rows = S.pointsByProject(entries, from, to);
      c.hidden = !rows.length;
      if (!rows.length) return;
      if (rows.length > MAX_PROJECT_ROWS) {
        const rest = rows.slice(MAX_PROJECT_ROWS - 1);
        rows = rows.slice(0, MAX_PROJECT_ROWS - 1).concat([{
          id: 'other', name: 'Other (' + rest.length + ')',
          points: rest.reduce((sum, r) => sum + r.points, 0),
          share: rest.reduce((sum, r) => sum + r.share, 0),
        }]);
      }
      const pcts = wholePercents(rows.map(r => r.share));
      rangeText.textContent = label;

      bar.innerHTML = '';
      key.innerHTML = '';
      rows.forEach((r, i) => {
        const seg = el('span');
        seg.style.background = shade(i);
        seg.style.width = '0%'; // grows to its share (animated by CSS)
        bar.appendChild(seg);
        requestAnimationFrame(() => requestAnimationFrame(() => { seg.style.width = (r.share * 100) + '%'; }));

        const li = el('li');
        const dot = el('i');
        dot.style.background = shade(i);
        li.append(dot, el('span', 'proj-name', r.name), el('b', '', pcts[i] + '%'));
        key.appendChild(li);
      });
      bar.setAttribute('aria-label', rows.map((r, i) => r.name + ' ' + pcts[i] + '%').join(', '));
    }

    return { el: c, update };
  }

  // Turns shares (0.4167, 0.25, ...) into whole percents that still add
  // up to exactly 100, by giving the leftover points to the slices that
  // were rounded down the most.
  function wholePercents(shares) {
    const raw = shares.map(s => s * 100);
    const floors = raw.map(Math.floor);
    let left = 100 - floors.reduce((a, b) => a + b, 0);
    raw.map((v, i) => ({ i, rem: v - floors[i] }))
      .sort((a, b) => b.rem - a.rem)
      .forEach(({ i }) => { if (left > 0 && shares.length) { floors[i]++; left--; } });
    return floors;
  }

  // Bar chart of the last 14 days, with a dashed line at 100%.
  function chart(byDate, today) {
    const c = el('div', 'card');
    c.appendChild(el('div', 'card-label', 'Last 14 days'));
    const box = el('div', 'chart');

    const days = [];
    for (let i = 13; i >= 0; i--) days.push(D.addDays(today, -i));
    const scores = days.map(key => S.scoreOn(byDate, key));
    // The top of the chart: at least 120%, or a bit above your best day.
    const top = Math.max(GRIND_CONFIG.dailyThreshold * 1.2, ...scores) * 1.05;

    days.forEach((key, i) => {
      const col = el('div', 'col' + (key === today ? ' today' : ''));
      const bar = el('div', 'bar ' + S.colorFor(scores[i]));
      bar.style.height = (scores[i] / top * 100) + '%';
      bar.title = short(key) + ': ' + S.display(scores[i]) + '%';
      col.appendChild(bar);
      col.appendChild(el('div', 'day', D.fromKey(key).toLocaleDateString(undefined, { weekday: 'narrow' })));
      box.appendChild(col);
    });

    // The 100% line. The bars sit 20px above the bottom (room for labels).
    const line = el('div', 'line100');
    line.style.bottom = 'calc(20px + (100% - 20px) * ' + (GRIND_CONFIG.dailyThreshold / top) + ')';
    line.appendChild(el('span', '', '100%'));
    box.appendChild(line);

    c.appendChild(box);
    return c;
  }

  /* ================= SETTINGS ================= */

  function openSettings() {
    updateBackupAge();
    $('settings-sheet').hidden = false;
    $('settings-backdrop').hidden = false;
  }
  function closeSettings() {
    $('settings-sheet').hidden = true;
    $('settings-backdrop').hidden = true;
  }

  // "Last backup: 9 days ago", red after 7 days (or never).
  function updateBackupAge() {
    const last = GrindStorage.load().lastBackup;
    const ageEl = $('backup-age');
    if (!last) {
      ageEl.textContent = 'Never. Export one now.';
      ageEl.classList.add('overdue');
      return;
    }
    const days = Math.floor((Date.now() - new Date(last).getTime()) / 86400000);
    ageEl.textContent = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days + ' days ago';
    ageEl.classList.toggle('overdue', days >= 7);
  }

  // EXPORT: on iPhone this opens the Share sheet (pick "Save to Files").
  // On a laptop it downloads the file.
  $('export-btn').addEventListener('click', async () => {
    const fileName = 'grind-score-backup-' + D.todayKey() + '.json';
    const text = GrindStorage.exportText();
    const file = new File([text], fileName, { type: 'application/json' });

    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Grind Score backup' });
      } else {
        // Download: make a temporary link to the file and "click" it.
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      GrindStorage.markBackedUp();
      updateBackupAge();
      GrindApp.toast('Backup saved');
    } catch (err) {
      // Closing the share sheet without saving lands here. Nothing to do.
    }
  });

  // IMPORT: pick a file -> check it -> confirm -> replace everything.
  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = ''; // so picking the same file again still works
    if (!file) return;

    const { data, error } = GrindStorage.parseBackup(await file.text());
    if (error) {
      await GrindApp.confirmBox({ title: 'Can\'t import', body: error, okText: 'OK' });
      return;
    }
    const current = GrindStorage.entries().length;
    const sure = await GrindApp.confirmBox({
      title: 'Replace your data?',
      body: 'This replaces all ' + current + ' current entries with the ' + data.entries.length +
            ' entries in the backup. Anything not in the backup will be lost.',
      okText: 'Replace',
      danger: true,
    });
    if (!sure) return;
    GrindStorage.replaceAll(data);
    closeSettings();
    GrindApp.refresh();
    GrindApp.toast('Backup restored: ' + data.entries.length + ' entries');
  });

  // RESET: two separate confirmations.
  $('reset-btn').addEventListener('click', async () => {
    const count = GrindStorage.entries().length;
    const first = await GrindApp.confirmBox({
      title: 'Reset all data?',
      body: 'This deletes all ' + count + ' entries on this phone. Export a backup first if you might want them back.',
      okText: 'Continue',
      danger: true,
    });
    if (!first) return;
    const second = await GrindApp.confirmBox({
      title: 'Are you completely sure?',
      body: 'Every score, streak and record will be gone. This can\'t be undone.',
      okText: 'Delete everything',
      danger: true,
    });
    if (!second) return;
    GrindStorage.resetAll();
    closeSettings();
    GrindApp.refresh();
    GrindApp.toast('All data deleted');
  });

  $('settings-btn').addEventListener('click', openSettings);
  $('settings-close').addEventListener('click', closeSettings);
  $('settings-backdrop').addEventListener('click', closeSettings);

  GrindApp.registerScreen('stats', render);
})();
