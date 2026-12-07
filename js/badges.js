/* =====================================================================
   BADGES SCREEN — every milestone in config.js. Earned ones are gold
   medals with the date; locked ones are gray with a progress bar.
   ===================================================================== */

(function () {
  const S = GrindScoring;
  const D = GrindDates;
  const $ = id => document.getElementById(id);

  const short = key => D.fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // "42 / 100 miles", "2 / 7 days", "100 / 150%"
  function progressText(b) {
    const n = v => (Math.round(v * 10) / 10).toLocaleString();
    switch (b.kind) {
      case 'dayScore':
      case 'weekScore': return n(b.progress) + ' / ' + b.goal + '%';
      case 'streak':
      case 'logs': return n(b.progress) + ' / ' + b.goal + ' days';
      case 'hours': return n(b.progress) + ' / ' + b.goal + ' hrs';
      case 'total': {
        const a = S.getActivity(b.activity);
        const unit = !a ? '' : a.unit === 'distance' ? 'miles' : (a.word || '') + 's';
        return n(b.progress) + ' / ' + n(b.goal) + ' ' + unit;
      }
      default: return '';
    }
  }

  function badgeRow(b) {
    const row = el('button', 'badge-row' + (b.earned ? '' : ' locked'));
    row.type = 'button';
    const medal = el('div', 'medal');
    medal.innerHTML = GrindIcons.named(b.earned ? b.icon : 'lock');
    const info = el('div', 'badge-info');
    info.append(el('div', 'badge-name', b.name), el('div', 'badge-sub', b.desc));
    if (!b.earned) {
      const bar = el('div', 'badge-bar');
      const fill = el('span');
      fill.style.width = Math.round((b.progress / b.goal) * 100) + '%';
      bar.appendChild(fill);
      info.append(bar, el('div', 'badge-prog', progressText(b)));
    }
    row.append(medal, info);
    if (b.earned) row.appendChild(el('div', 'badge-date', short(b.date)));
    row.addEventListener('click', () => GrindApp.toast(b.name + ': ' + b.desc + (b.earned ? ' ✓' : '')));
    return row;
  }

  function render() {
    const body = $('badges-body');
    body.innerHTML = '';
    const list = S.badges(GrindStorage.entries(), D.todayKey());
    const earned = list.filter(b => b.earned).sort((a, b) => b.date.localeCompare(a.date));
    // Locked: closest to done first, so the next one to chase is on top.
    const locked = list.filter(b => !b.earned).sort((a, b) => b.progress / b.goal - a.progress / a.goal);

    // Header: count + overall bar
    const head = el('div', 'card badges-head');
    const big = el('div', 'big-num', String(earned.length));
    big.appendChild(el('small', '', ' / ' + list.length + ' earned'));
    const bar = el('div', 'badge-bar wide');
    const fill = el('span');
    fill.style.width = Math.round(earned.length / list.length * 100) + '%';
    bar.appendChild(fill);
    head.append(big, bar);
    body.appendChild(head);

    if (earned.length) {
      body.appendChild(el('h2', 'list-title', 'Earned'));
      const box = el('div', 'card badge-list');
      earned.forEach(b => box.appendChild(badgeRow(b)));
      body.appendChild(box);
    }
    if (locked.length) {
      body.appendChild(el('h2', 'list-title', earned.length ? 'Up next' : 'Badges to unlock'));
      const box = el('div', 'card badge-list');
      locked.forEach(b => box.appendChild(badgeRow(b)));
      body.appendChild(box);
    }
  }

  GrindApp.registerScreen('badges', render);
})();
