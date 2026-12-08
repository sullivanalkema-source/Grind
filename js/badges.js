/* =====================================================================
   BADGES SCREEN — every milestone in config.js, grouped by category.
   Each category has its own color. Earned = a shiny medal in that
   color with the date. Locked = dark medal with a ring around it that
   fills as you get closer.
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

  // "42 / 100 mi", "2 / 7 days", "100 / 150%"
  function progressText(b) {
    const n = v => (Math.round(v * 10) / 10).toLocaleString();
    switch (b.kind) {
      case 'dayScore':
      case 'weekScore':
      case 'winsMax': return n(b.progress) + ' / ' + b.goal + '%';
      case 'streak':
      case 'logs': return n(b.progress) + ' / ' + b.goal + ' days';
      case 'weeksAt': return n(b.progress) + ' / ' + b.goal + ' weeks';
      case 'hours':
      case 'session': return n(b.progress) + ' / ' + b.goal + ' hrs';
      case 'checks':
      case 'timer': return n(b.progress) + ' / ' + b.goal;
      case 'total': {
        const a = S.getActivity(b.activity);
        const unit = !a ? '' : a.unit === 'distance' ? 'mi' : (a.word || '') + 's';
        return n(b.progress) + ' / ' + n(b.goal) + ' ' + unit;
      }
      default: return '';
    }
  }

  const groupOf = id => GRIND_CONFIG.badgeGroups.find(g => g.id === id) || { id, label: id, color: '#888' };

  // One medal tile. Locked ones get a progress ring in the category color.
  function tile(b) {
    const t = el('button', 'badge-tile' + (b.earned ? ' earned' : ' locked'));
    t.type = 'button';
    t.style.setProperty('--medal', groupOf(b.group).color);
    t.style.setProperty('--p', b.earned ? 1 : (b.goal ? Math.min(1, b.progress / b.goal) : 0));
    const medal = el('div', 'medal');
    medal.innerHTML = GrindIcons.named(b.icon);
    const ring = el('div', 'medal-ring');
    ring.appendChild(medal);
    t.append(ring, el('div', 'badge-name', b.name),
      el('div', 'badge-sub', b.earned ? short(b.date) : progressText(b)));
    t.addEventListener('click', () => GrindApp.toast(b.name + ': ' + b.desc + (b.earned ? ' ✓' : ' (' + progressText(b) + ')')));
    return t;
  }

  function render() {
    const body = $('badges-body');
    body.innerHTML = '';
    const list = S.badges(GrindStorage.entries(), D.todayKey());
    const earnedCount = list.filter(b => b.earned).length;
    $('badges-sub').textContent = earnedCount + ' of ' + list.length + ' earned';

    // Header: total + one colored chip per category
    const head = el('div', 'card badges-head');
    const big = el('div', 'big-num', String(earnedCount));
    big.appendChild(el('small', '', ' / ' + list.length + ' earned'));
    const bar = el('div', 'badge-bar wide');
    const fill = el('span');
    fill.style.width = Math.round(earnedCount / list.length * 100) + '%';
    bar.appendChild(fill);
    const chips = el('div', 'group-chips');
    GRIND_CONFIG.badgeGroups.forEach(g => {
      const inGroup = list.filter(b => b.group === g.id);
      if (!inGroup.length) return;
      const c = el('span', 'group-chip', g.label + ' ' + inGroup.filter(b => b.earned).length + '/' + inGroup.length);
      c.style.setProperty('--medal', g.color);
      chips.appendChild(c);
    });
    head.append(big, bar, chips);
    body.appendChild(head);

    // Up next: the 3 locked badges you're closest to
    const next = list.filter(b => !b.earned && b.progress > 0)
      .sort((a, b) => b.progress / b.goal - a.progress / a.goal).slice(0, 3);
    if (next.length) {
      body.appendChild(el('h2', 'list-title', 'Up next'));
      const box = el('div', 'card next-list');
      next.forEach(b => {
        const row = el('div', 'next-row');
        row.style.setProperty('--medal', groupOf(b.group).color);
        const m = el('div', 'medal small');
        m.innerHTML = GrindIcons.named(b.icon);
        const info = el('div', 'next-info');
        const top = el('div', 'next-top');
        top.append(el('span', 'badge-name', b.name), el('span', 'badge-sub', progressText(b)));
        const nb = el('div', 'badge-bar');
        const nf = el('span');
        nf.style.width = Math.round(b.progress / b.goal * 100) + '%';
        nb.appendChild(nf);
        info.append(top, el('div', 'badge-sub', b.desc), nb);
        row.append(m, info);
        box.appendChild(row);
      });
      body.appendChild(box);
    }

    // One section per category, easiest to hardest
    GRIND_CONFIG.badgeGroups.forEach(g => {
      const inGroup = list.filter(b => b.group === g.id);
      if (!inGroup.length) return;
      const title = el('h2', 'list-title group-title');
      title.style.setProperty('--medal', g.color);
      title.append(el('i'), g.label, el('span', 'muted', ' ' + inGroup.filter(b => b.earned).length + ' / ' + inGroup.length));
      body.appendChild(title);
      const grid = el('div', 'badge-grid');
      inGroup.forEach(b => grid.appendChild(tile(b)));
      body.appendChild(grid);
    });
  }

  GrindApp.registerScreen('badges', render);
})();
