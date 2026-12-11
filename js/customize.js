/* =====================================================================
   CUSTOMIZE — the Difficulty and Activities parts of Settings.
   ---------------------------------------------------------------------
   Difficulty: Easy / Normal / Hard / Beast multiply every activity's
   points; Custom lets you type each one. Activities: show or hide any
   activity, set the small-wins cap, and add your own.
   Everything is saved with GrindStorage.updateSettings(), which also
   tells the scoring code right away.
   ===================================================================== */

(function () {
  const S = GrindScoring;
  const $ = id => document.getElementById(id);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // "20 pts / hr", "10 pts / mile", "20 pts / lift", "0.6 pts / page", "+2%"
  const round2 = x => Math.round(x * 100) / 100;
  function rateText(a, rate) {
    if (a.unit === 'check') return '+' + round2(rate) + '%';
    const per = a.unit === 'time' ? 'hr' : a.unit === 'distance' ? 'mile' : (a.word || 'time');
    return round2(rate) + ' pts / ' + per;
  }

  /* ================= DIFFICULTY ================= */

  const levels = GRIND_CONFIG.difficulties.concat([{ id: 'custom', label: 'Custom' }]);

  function renderDifficulty() {
    const current = GrindStorage.settings().difficulty;
    const seg = $('diff-seg');
    seg.innerHTML = '';
    levels.forEach(level => {
      const b = el('button', 'seg-btn' + (level.id === current ? ' selected' : ''), level.label);
      b.type = 'button';
      b.addEventListener('click', () => pickLevel(level.id));
      seg.appendChild(b);
    });

    // Example line so the choice means something concrete.
    const study = S.getActivity('study'), run = S.getActivity('run'), gym = S.getActivity('gym');
    $('diff-example').textContent = '1 hr of study = ' + round2(S.rateFor(study)) + ' pts · 1 mile = ' +
      round2(S.rateFor(run)) + ' · gym = ' + round2(S.rateFor(gym));

    // Custom: one number box per activity.
    const box = $('custom-points');
    box.hidden = current !== 'custom';
    box.innerHTML = '';
    if (current !== 'custom') return;
    S.visibleActivities().forEach(a => {
      const row = el('label', 'cp-row');
      row.appendChild(GrindIcons.badge(a));
      row.appendChild(el('span', 'cp-label', a.label));
      const input = el('input', 'cp-input');
      input.type = 'number';
      input.inputMode = 'decimal';
      input.min = '0';
      input.step = 'any';
      input.value = round2(S.rateFor(a));
      input.addEventListener('change', () => {
        const v = Number(input.value);
        if (!Number.isFinite(v) || v < 0) { input.value = round2(S.rateFor(a)); return; }
        const customPoints = Object.assign({}, GrindStorage.settings().customPoints, { [a.id]: v });
        GrindStorage.updateSettings({ customPoints });
        renderDifficulty();
        GrindApp.refresh();
      });
      row.appendChild(input);
      row.appendChild(el('span', 'cp-unit', rateText(a, 0).replace(/^[+\d.]+\s?/, '')));
      box.appendChild(row);
    });
  }

  function pickLevel(id) {
    const patch = { difficulty: id };
    if (id === 'custom') {
      // Start Custom from whatever you had, so nothing jumps.
      const customPoints = Object.assign({}, GrindStorage.settings().customPoints);
      S.allActivities().forEach(a => { if (typeof customPoints[a.id] !== 'number') customPoints[a.id] = round2(S.rateFor(a)); });
      patch.customPoints = customPoints;
    }
    GrindStorage.updateSettings(patch);
    renderAll();
    GrindApp.refresh();
  }

  /* ================= ACTIVITIES ================= */

  function renderActivities() {
    $('wins-cap').value = S.smallWinsCap();
    const list = $('act-list');
    list.innerHTML = '';
    const groups = [
      ['Work & training', a => !a.custom && a.unit !== 'check'],
      ['Small wins', a => !a.custom && a.unit === 'check'],
      ['Yours', a => a.custom],
    ];
    groups.forEach(([title, test]) => {
      // On ones first, then the ones you can switch on.
      const items = S.allActivities().filter(a => !a.archived && test(a)).sort((x, y) => S.isOn(y) - S.isOn(x));
      if (!items.length) return;
      list.appendChild(el('div', 'act-group', title));
      items.forEach(a => {
        const row = el('div', 'act-row');
        row.appendChild(GrindIcons.badge(a));
        const info = el('div', 'act-info');
        info.append(el('div', 'act-name', a.label), el('div', 'act-rate', rateText(a, S.rateFor(a))));
        row.appendChild(info);
        if (a.custom) {
          const remove = el('button', 'text-btn danger act-remove', 'Remove');
          remove.type = 'button';
          remove.addEventListener('click', () => removeCustom(a));
          row.appendChild(remove);
        }
        // On/off switch
        const sw = el('label', 'switch');
        const box = el('input');
        box.type = 'checkbox';
        box.checked = S.isOn(a);
        box.setAttribute('aria-label', 'Show ' + a.label);
        box.addEventListener('change', () => {
          const now = GrindStorage.settings();
          const hidden = now.hidden.filter(x => x !== a.id);
          const shown = now.shown.filter(x => x !== a.id);
          if (a.defaultOff && box.checked) shown.push(a.id);
          if (!a.defaultOff && !box.checked) hidden.push(a.id);
          GrindStorage.updateSettings({ hidden, shown });
          renderDifficulty();
          GrindApp.refresh();
        });
        sw.append(box, el('span', 'slider'));
        row.appendChild(sw);
        list.appendChild(row);
      });
    });
  }

  $('wins-cap').addEventListener('change', () => {
    const v = Number($('wins-cap').value);
    if (!Number.isFinite(v) || v < 0 || v > 100) { $('wins-cap').value = S.smallWinsCap(); return; }
    GrindStorage.updateSettings({ smallWinsCap: v });
    GrindApp.refresh();
  });

  // Removing hides it for good but keeps it in your data, so days you
  // already logged it keep their score.
  async function removeCustom(a) {
    const sure = await GrindApp.confirmBox({
      title: 'Remove ' + a.label + '?',
      body: 'It disappears from your lists. Days you already logged it keep their points.',
      okText: 'Remove', danger: true,
    });
    if (!sure) return;
    const customActivities = GrindStorage.settings().customActivities.map(x => x.id === a.id ? Object.assign({}, x, { archived: true }) : x);
    GrindStorage.updateSettings({ customActivities });
    renderAll();
    GrindApp.refresh();
  }

  /* ---------------- Add your own ---------------- */

  const unitChoices = [
    { id: 'time',    label: 'By time',    points: 'Points per hour',  placeholder: '20' },
    { id: 'session', label: 'Once',       points: 'Points each time', placeholder: '20' },
    { id: 'count',   label: 'By number',  points: 'Points per one',   placeholder: '1' },
    { id: 'check',   label: 'Small win',  points: '% when done (daily tap)', placeholder: '2' },
  ];
  let aaUnit = 'time', aaIcon = GRIND_CONFIG.customIcons[0], aaColor = GRIND_CONFIG.customColors[0];

  function renderAddForm() {
    const seg = $('aa-unit');
    seg.innerHTML = '';
    unitChoices.forEach(u => {
      const b = el('button', 'seg-btn' + (u.id === aaUnit ? ' selected' : ''), u.label);
      b.type = 'button';
      b.addEventListener('click', () => { aaUnit = u.id; renderAddForm(); });
      seg.appendChild(b);
    });
    const u = unitChoices.find(x => x.id === aaUnit);
    $('aa-points-label').textContent = u.points + (aaUnit !== 'check' ? ' (at Normal)' : '');
    $('aa-points').placeholder = u.placeholder;
    $('aa-word-field').hidden = aaUnit !== 'count';

    const icons = $('aa-icons');
    icons.innerHTML = '';
    GRIND_CONFIG.customIcons.forEach(name => {
      const b = el('button', 'pick' + (name === aaIcon ? ' selected' : ''));
      b.type = 'button';
      b.style.setProperty('--act', aaColor);
      b.innerHTML = GrindIcons.named(name);
      b.addEventListener('click', () => { aaIcon = name; renderAddForm(); });
      icons.appendChild(b);
    });
    const colors = $('aa-colors');
    colors.innerHTML = '';
    GRIND_CONFIG.customColors.forEach(c => {
      const b = el('button', 'pick swatch' + (c === aaColor ? ' selected' : ''));
      b.type = 'button';
      b.style.background = c;
      b.setAttribute('aria-label', 'Color ' + c);
      b.addEventListener('click', () => { aaColor = c; renderAddForm(); });
      colors.appendChild(b);
    });
  }

  $('add-act-btn').addEventListener('click', () => {
    $('add-act-form').hidden = false;
    $('add-act-btn').hidden = true;
    $('aa-name').value = '';
    $('aa-points').value = '';
    $('aa-word').value = '';
    $('aa-error').textContent = '';
    aaUnit = 'time';
    aaIcon = GRIND_CONFIG.customIcons[0];
    // A color you aren't already using, if there is one.
    const used = S.allActivities().map(a => a.color);
    aaColor = GRIND_CONFIG.customColors.find(c => !used.includes(c)) || GRIND_CONFIG.customColors[0];
    renderAddForm();
    $('aa-name').focus();
  });
  function closeAddForm() {
    $('add-act-form').hidden = true;
    $('add-act-btn').hidden = false;
  }
  $('aa-cancel').addEventListener('click', closeAddForm);

  $('add-act-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('aa-name').value.trim();
    const points = Number($('aa-points').value);
    const word = $('aa-word').value.trim().toLowerCase().replace(/s$/, '');
    const err = msg => { $('aa-error').textContent = msg; };
    if (!name) return err('Give it a name.');
    if (S.allActivities().some(a => !a.archived && a.label.toLowerCase() === name.toLowerCase())) return err('You already have one called that.');
    if ($('aa-points').value === '' || !Number.isFinite(points) || points <= 0) return err('Points must be more than 0.');
    if (aaUnit === 'check' && points > S.smallWinsCap()) return err('A small win can be at most ' + S.smallWinsCap() + '% (your daily cap).');
    if (aaUnit === 'count' && !word) return err('Say what one of it is called (like "song").');

    const id = 'c_' + Date.now().toString(36);
    const activity = {
      id, label: name, custom: true,
      category: aaUnit === 'check' ? 'life' : id, // own group in the breakdown line
      unit: aaUnit, points, color: aaColor, icon: aaIcon,
    };
    if (aaUnit === 'count') activity.word = word;
    if (aaUnit === 'session') activity.word = 'time';
    const settings = GrindStorage.settings();
    const patch = { customActivities: settings.customActivities.concat([activity]) };
    // On Custom difficulty, its typed value is the one you just entered.
    if (settings.difficulty === 'custom') patch.customPoints = Object.assign({}, settings.customPoints, { [id]: points });
    GrindStorage.updateSettings(patch);
    closeAddForm();
    renderAll();
    GrindApp.refresh();
    GrindApp.toast(name + ' added' + (aaUnit === 'check' ? ' to Small wins on Today' : ''));
  });

  /* ================= COLORS ================= */

  // Three color themes (listed in config.js, colors in styles.css).
  function renderThemes() {
    const current = GrindStorage.settings().theme;
    const box = $('theme-picks');
    box.innerHTML = '';
    GRIND_CONFIG.themes.forEach(t => {
      const b = el('button', 'theme-pick' + (t.id === current ? ' selected' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', t.id === current);
      const sw = el('span', 'theme-swatch');
      sw.style.background = t.bg;
      t.swatch.forEach(c => { const dot = el('i'); dot.style.background = c; sw.appendChild(dot); });
      b.append(sw, el('span', 'theme-name', t.label));
      b.addEventListener('click', () => {
        GrindStorage.updateSettings({ theme: t.id });
        GrindApp.applyTheme();
        renderThemes();
      });
      box.appendChild(b);
    });
  }

  /* ---------------- School days ---------------- */

  function renderSchool() {
    const settings = GrindStorage.settings();
    const box = $('school-days');
    box.innerHTML = '';
    // Monday first, like the calendar.
    [1, 2, 3, 4, 5, 6, 0].forEach(d => {
      const name = new Date(2026, 0, 4 + d).toLocaleDateString(undefined, { weekday: 'short' }); // Jan 4 2026 = Sunday
      const on = settings.schoolDays.includes(d);
      const b = el('button', 'day-pick' + (on ? ' selected' : ''), name);
      b.type = 'button';
      b.setAttribute('aria-pressed', on);
      b.addEventListener('click', () => {
        const days = GrindStorage.settings().schoolDays.slice();
        const i = days.indexOf(d);
        if (i >= 0) days.splice(i, 1); else days.push(d);
        GrindStorage.updateSettings({ schoolDays: days });
        GrindApp.refresh();
        renderSchool();
      });
      box.appendChild(b);
    });
    $('school-target').value = settings.schoolTarget;
  }
  $('school-target').addEventListener('change', () => {
    const v = Math.round(Number($('school-target').value));
    if (!Number.isFinite(v) || v < 10 || v > 200) { $('school-target').value = GrindStorage.settings().schoolTarget; return; }
    GrindStorage.updateSettings({ schoolTarget: v });
    GrindApp.refresh();
  });

  /* ---------------- Start ---------------- */

  /* ---------------- Manage projects ----------------
     Rename a project by editing its name. Archive hides it from the
     log form's picker but keeps it in your history (and the Stats bar),
     so old logs still show where the time went. Restore brings it back. */
  function renderProjects() {
    const list = $('proj-list');
    list.innerHTML = '';
    const all = GrindStorage.projects();
    if (!all.length) {
      list.appendChild(el('p', 'settings-note muted', 'No projects yet. Tap "+ Project" when you log something.'));
      return;
    }
    // Active ones first, archived ones at the bottom.
    all.slice().sort((a, b) => a.archived - b.archived).forEach(p => {
      const row = el('div', 'proj-row' + (p.archived ? ' archived' : ''));
      const name = el('input');
      name.type = 'text';
      name.maxLength = 30;
      name.value = p.name;
      name.setAttribute('aria-label', 'Project name');
      name.addEventListener('change', () => {
        const clean = name.value.trim().replace(/\s+/g, ' ');
        if (!clean) { name.value = p.name; return; } // a blank name isn't allowed
        GrindStorage.updateProject(p.id, { name: clean });
        GrindApp.refresh();
      });
      const btn = el('button', 'text-btn', p.archived ? 'Restore' : 'Archive');
      btn.type = 'button';
      btn.addEventListener('click', () => {
        GrindStorage.updateProject(p.id, { archived: !p.archived });
        renderProjects();
        GrindApp.refresh();
      });
      row.append(name, btn);
      list.appendChild(row);
    });
  }

  function renderAll() {
    renderThemes();
    renderSchool();
    renderDifficulty();
    renderActivities();
    renderProjects();
  }
  // Redraw whenever Settings opens (the gear, top-right on every tab).
  $('settings-btn').addEventListener('click', () => { closeAddForm(); renderAll(); });
})();
