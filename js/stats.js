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
  function card(label, value, unit, sub, colorName) {
    const c = el('div', 'card');
    c.appendChild(el('div', 'card-label', label));
    const num = el('div', 'big-num' + (colorName ? ' ' + colorName : ''), value);
    if (unit) num.appendChild(el('small', '', unit));
    c.appendChild(num);
    if (sub) c.appendChild(el('div', 'card-sub', sub));
    return c;
  }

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
    const cur = S.currentStreak(byDate, today);
    streaks.appendChild(card('Current streak', String(cur), cur === 1 ? 'day' : 'days', 'Days at 100%+', cur > 0 ? 'standout' : ''));
    const best = S.longestStreak(byDate, today);
    streaks.appendChild(card('Longest streak', String(best), best === 1 ? 'day' : 'days', 'All time'));
    body.appendChild(streaks);

    // --- Records ---
    const records = el('div', 'stat-grid');
    const bDay = S.bestDay(byDate);
    records.appendChild(card('Best day', bDay ? S.display(bDay.score) + '%' : '–', '', bDay ? short(bDay.date) : '', bDay ? S.colorFor(bDay.score) : ''));
    const bWeek = S.bestWeek(byDate, today);
    records.appendChild(card('Best week', bWeek ? S.display(bWeek.score) + '%' : '–', '',
      bWeek ? short(bWeek.monday) + ' – ' + short(bWeek.sunday) : 'After your first full week', bWeek ? S.colorFor(bWeek.score) : ''));
    body.appendChild(records);

    // --- This week vs last week ---
    const thisMonday = D.mondayOf(today);
    const thisWeek = S.weekSummary(byDate, thisMonday, today);
    const lastWeek = S.weekSummary(byDate, D.addDays(thisMonday, -7), today);
    const vsCard = el('div', 'card');
    vsCard.appendChild(el('div', 'card-label', 'This week vs last week'));
    const vs = el('div', 'vs');
    const a = el('div', 'big-num' + (thisWeek ? ' ' + S.colorFor(thisWeek.score) : ''), thisWeek ? S.display(thisWeek.score) + '%' : '–');
    a.appendChild(el('small', '', 'live'));
    const b = el('div', 'big-num', lastWeek ? S.display(lastWeek.score) + '%' : '–');
    b.style.opacity = '0.55';
    b.appendChild(el('small', '', 'last'));
    vs.append(a, b);
    if (thisWeek && lastWeek) {
      const diff = S.display(thisWeek.score) - S.display(lastWeek.score);
      vs.appendChild(el('div', 'delta ' + (diff >= 0 ? 'up' : 'down'), (diff >= 0 ? '▲ ' : '▼ ') + Math.abs(diff)));
    }
    vsCard.appendChild(vs);
    body.appendChild(vsCard);

    // --- Totals table ---
    const monthStart = today.slice(0, 8) + '01';
    const totals = el('div', 'card');
    totals.appendChild(el('div', 'card-label', 'Totals'));
    const table = el('table', 'totals');
    table.innerHTML = '<thead><tr><th></th><th>Week</th><th>Month</th><th>All time</th></tr></thead>';
    const tbody = el('tbody');
    // One row per category that's tracked in hours (Work, Reading, ... from config.js)
    GRIND_CONFIG.categories
      .filter(cat => GRIND_CONFIG.activities.some(act => act.category === cat.id && act.unit === 'time'))
      .forEach(cat => addRow(tbody, cat.label + ' hours', [
        S.totalHours(entries, cat.id, thisMonday, today),
        S.totalHours(entries, cat.id, monthStart, today),
        S.totalHours(entries, cat.id),
      ], 'h'));
    addRow(tbody, 'Miles run', [S.totalMiles(entries, thisMonday, today), S.totalMiles(entries, monthStart, today), S.totalMiles(entries)], 'mi');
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
