/* =====================================================================
   SCORING — all the math. No screens, no buttons, just numbers in and
   numbers out. That separation is what lets the automated tests check
   every rule without opening the app.
   ---------------------------------------------------------------------
   Every number comes from config.js. Nothing is hard-coded here.

   An "entry" is one thing you logged. It looks like:
     { id: 'abc123', date: '2026-12-07', type: 'study', amount: 90, note: '' }
   `amount` means minutes for time activities, miles for runs, a count
   (like pages) for count activities, and
   is always 1 for one-tap activities like Gym.

   Scores are stored and calculated as exact decimals (e.g. 41.6667).
   Rounding only happens when a number is shown on screen.
   ===================================================================== */

const GrindScoring = (function () {

  // In the browser these come from the other script files. In the
  // automated tests they are loaded with `require`.
  const config = typeof GRIND_CONFIG !== 'undefined' ? GRIND_CONFIG : require('./config.js');
  const Dates  = typeof GrindDates   !== 'undefined' ? GrindDates   : require('./dates.js');


  /* ---------------- Your settings (the "profile") ----------------
     Difficulty, custom point values, your own activities and hidden
     ones. Storage hands these over with setProfile() when it loads.
     The tests start with the defaults below.                        */
  function defaultProfile() {
    // schoolDays starts empty here so the tests score every day out of 100.
    // The app's saved settings start with Mon–Fri (see storage.js).
    return { difficulty: config.defaultDifficulty, customPoints: {}, customActivities: [], hidden: [], shown: [], smallWinsCap: null,
             schoolDays: [], schoolTarget: config.defaultSchoolTarget || 70, offSchool: [], projects: [] };
  }
  let profile = defaultProfile();
  function setProfile(p) { profile = Object.assign(defaultProfile(), p || {}); }
  function getProfile() { return profile; }


  /* ---------------- Activity lookups ---------------- */

  // Built-in activities plus the ones you added yourself.
  function allActivities() {
    return config.activities.concat(profile.customActivities || []);
  }

  // Whether an activity is switched on. Most start on (turn off = `hidden`);
  // ones marked defaultOff start off (turn on = `shown`).
  function isOn(a) {
    if (a.archived) return false;
    return a.defaultOff ? (profile.shown || []).includes(a.id) : !(profile.hidden || []).includes(a.id);
  }

  // The ones that are on (what the log form, Timer and Today offer).
  function visibleActivities() {
    return allActivities().filter(isOn);
  }

  // Categories for the breakdown line: config's plus one per custom
  // activity that has its own group.
  function allCategories() {
    const extra = (profile.customActivities || []).filter(a => a.category === a.id).map(a => ({ id: a.id, label: a.label }));
    return config.categories.concat(extra);
  }

  // Finds an activity type's settings by its id (e.g. 'study').
  function getActivity(typeId) {
    return allActivities().find(a => a.id === typeId) || null;
  }

  // The difficulty multiplier you picked (1 for Normal or Custom).
  function multiplier() {
    const d = config.difficulties.find(x => x.id === profile.difficulty);
    return d ? d.multiplier : 1;
  }

  // What an activity is worth RIGHT NOW (per hour / mile / lift / page,
  // or % for a small win), with your difficulty applied.
  // New entries save this number, so later changes never touch them.
  function rateFor(activityOrId) {
    const a = typeof activityOrId === 'string' ? getActivity(activityOrId) : activityOrId;
    if (!a) return 0;
    const custom = profile.customPoints || {};
    if (profile.difficulty === 'custom' && typeof custom[a.id] === 'number') return custom[a.id];
    if (a.unit === 'check') return a.points; // small wins don't scale with difficulty
    if (profile.difficulty === 'custom') return a.points;
    return a.points * multiplier();
  }


  /* ---------------- One entry ---------------- */

  // Points earned by a single logged entry. Uses the rate saved on the
  // entry; entries from before difficulty existed use the config value.
  function entryPoints(entry) {
    const activity = getActivity(entry.type);
    if (!activity) return 0; // unknown type (e.g. deleted from config): worth nothing

    const rate = typeof entry.rate === 'number' && Number.isFinite(entry.rate) ? entry.rate : activity.points;
    const amount = Number(entry.amount) || 0;
    if (activity.unit === 'time')     return (amount * rate) / 60; // minutes -> hours
    if (activity.unit === 'distance') return amount * rate;        // miles
    if (activity.unit === 'session')  return amount * rate;        // sessions (usually 1)
    if (activity.unit === 'count')    return amount * rate;        // pages, etc.
    if (activity.unit === 'check')    return rate;                 // small win: done = its %
    return 0;
  }

  const isSmallWin = entry => { const a = getActivity(entry.type); return !!a && a.unit === 'check'; };
  function smallWinsCap() {
    return typeof profile.smallWinsCap === 'number' ? profile.smallWinsCap : config.smallWinsCap;
  }

  // Each entry's points AFTER the small-wins cap (for one day's entries).
  // If small wins add up past the cap, each is shrunk by the same share.
  function cappedPoints(entries) {
    const winsTotal = entries.filter(isSmallWin).reduce((sum, e) => sum + entryPoints(e), 0);
    const scale = winsTotal > smallWinsCap() ? smallWinsCap() / winsTotal : 1;
    return entries.map(e => ({ entry: e, points: entryPoints(e) * (isSmallWin(e) ? scale : 1) }));
  }


  /* ---------------- One day ---------------- */

  // Adds up all the raw points from one day's entries (small wins capped).
  function rawPoints(entries) {
    return cappedPoints(entries).reduce((sum, x) => sum + x.points, 0);
  }

  // Applies diminishing returns to a raw total.
  // Up to the threshold, points count fully. Past it, each point counts
  // at the diminishing factor (half, by default).
  function applyDiminishing(raw) {
    const t = config.dailyThreshold;
    if (raw <= t) return raw;
    return t + (raw - t) * config.diminishingFactor;
  }

  // Is this date a school day? (A school weekday you didn't mark "no school".)
  function isSchoolDay(dateKey) {
    if (!dateKey) return false;
    return (profile.schoolDays || []).includes(Dates.fromKey(dateKey).getDay()) &&
      !(profile.offSchool || []).includes(dateKey);
  }
  function isSchoolWeekday(dateKey) {
    return !!dateKey && (profile.schoolDays || []).includes(Dates.fromKey(dateKey).getDay());
  }

  // Points needed for a full day (100%) on this date: fewer on school days.
  function targetFor(dateKey) {
    return isSchoolDay(dateKey) ? profile.schoolTarget : config.dailyThreshold;
  }

  // The daily score (as an exact number, 100 = 100%) for a day's entries.
  // Points are scaled to the day's target first, so on a 70-point school
  // day, 70 points = 100%. The date comes from the entries if not given.
  function dayScore(entries, dateKey) {
    const key = dateKey || (entries[0] && entries[0].date);
    return applyDiminishing(rawPoints(entries) * config.dailyThreshold / targetFor(key));
  }

  // Raw points split by category, in config order, skipping empty ones.
  // Returns e.g. [{ id:'work', label:'Work', points:60 }, { id:'gym', ... }]
  function breakdown(entries) {
    const capped = cappedPoints(entries);
    return allCategories()
      .map(cat => ({
        id: cat.id,
        label: cat.label,
        points: capped
          .filter(x => { const a = getActivity(x.entry.type); return a && a.category === cat.id; })
          .reduce((sum, x) => sum + x.points, 0),
      }))
      .filter(c => c.points > 0);
  }

  // How a score is shown on screen: rounded to a whole number.
  function display(score) {
    return Math.round(score);
  }


  /* ---------------- Grouping entries by day ---------------- */

  // Turns a flat list of entries into { '2026-12-07': [entries...], ... }
  // so looking up one day is instant.
  function groupByDate(entries) {
    const byDate = {};
    for (const e of entries) {
      (byDate[e.date] = byDate[e.date] || []).push(e);
    }
    return byDate;
  }

  // The earliest date that has anything logged, or null if nothing ever was.
  function firstLogDate(byDate) {
    const keys = Object.keys(byDate).filter(k => byDate[k].length > 0).sort();
    return keys.length ? keys[0] : null;
  }

  // Score for one date, looked up from the grouped entries.
  function scoreOn(byDate, key) {
    return dayScore(byDate[key] || [], key);
  }


  /* ---------------- Weekly score ---------------- */

  // The core weekly rule: average your best N daily scores.
  // `scores` is the list of days that count (days that haven't happened
  // yet should NOT be in the list). Empty-but-past days are 0.
  function weekScoreFromDays(scores) {
    if (scores.length === 0) return 0;
    const best = [...scores].sort((a, b) => b - a).slice(0, config.weeklyDaysCounted);
    return best.reduce((sum, s) => sum + s, 0) / best.length;
  }

  // Full weekly summary for the week starting on `mondayKey`.
  // Returns null when there's nothing to show:
  //   - the whole week is in the future, or
  //   - the whole week is before you ever logged anything (shown as "–").
  // Otherwise returns { score, inProgress, days: [{date, score}] }.
  function weekSummary(byDate, mondayKey, todayKey) {
    const days = Dates.weekDays(mondayKey);
    const first = firstLogDate(byDate);

    if (days[0] > todayKey) return null;          // future week
    if (!first || days[6] < first) return null;   // before you started

    // The week is still "in progress" (live) until Sunday is fully over.
    const inProgress = days[6] >= todayKey;

    // Only days up to and including today count. Future days are skipped,
    // not treated as zeros.
    let counted = days.filter(d => d <= todayKey).map(d => ({ date: d, score: scoreOn(byDate, d) }));

    if (inProgress && config.liveWeekOnlyLoggedDays) {
      // LIVE week: plain average of the days you've logged so far.
      counted = counted.filter(d => (byDate[d.date] || []).length > 0);
      const sum = counted.reduce((total, d) => total + d.score, 0);
      return { score: counted.length ? sum / counted.length : 0, inProgress, days: counted };
    }

    // FINISHED week: best-N average, empty days count as 0.
    return { score: weekScoreFromDays(counted.map(d => d.score)), inProgress, days: counted };
  }


  /* ---------------- Calendar colors ---------------- */

  // Which color bucket a score falls in (uses the ROUNDED score,
  // so the color always matches the number you see).
  function colorFor(score) {
    const shown = display(score);
    const bucket = config.colorScale.find(b => shown >= b.min);
    return bucket ? bucket.name : config.colorScale[config.colorScale.length - 1].name;
  }


  /* ---------------- Records & streaks ---------------- */

  // Does this day keep a streak alive? (Rounded, to match what you see.)
  // Pass a threshold for the super streak (100); default is the streak (80).
  function isStreakDay(score, threshold = config.streakThreshold) {
    return display(score) >= threshold;
  }
  const superThreshold = () => config.superStreakThreshold || 100;

  // Current streak: consecutive days at the threshold or more, ending today.
  // Today only adds to the streak once it reaches it. If it hasn't yet,
  // it doesn't break the streak either; counting starts from yesterday.
  function currentStreak(byDate, todayKey, threshold = config.streakThreshold) {
    let count = 0;
    let day = todayKey;
    if (isStreakDay(scoreOn(byDate, day), threshold)) count++;
    day = Dates.addDays(day, -1);
    while (isStreakDay(scoreOn(byDate, day), threshold)) {
      count++;
      day = Dates.addDays(day, -1);
    }
    return count;
  }

  // Longest streak ever, from your first log through today.
  function longestStreak(byDate, todayKey, threshold = config.streakThreshold) {
    const first = firstLogDate(byDate);
    if (!first) return 0;
    let best = 0, run = 0;
    for (let day = first; day <= todayKey; day = Dates.addDays(day, 1)) {
      run = isStreakDay(scoreOn(byDate, day), threshold) ? run + 1 : 0;
      if (run > best) best = run;
    }
    return best;
  }

  // Best single day ever: { date, score }, or null if nothing logged.
  // On a tie, the earlier day keeps the record.
  function bestDay(byDate) {
    let best = null;
    for (const date of Object.keys(byDate).sort()) {
      const score = scoreOn(byDate, date);
      if (!best || score > best.score) best = { date, score };
    }
    return best;
  }

  // Best FINISHED week ever: { monday, sunday, score }, or null.
  // The current week isn't eligible until it ends, so one huge Monday
  // can't set a fake record.
  function bestWeek(byDate, todayKey) {
    const first = firstLogDate(byDate);
    if (!first) return null;
    let best = null;
    for (let monday = Dates.mondayOf(first); monday <= todayKey; monday = Dates.addDays(monday, 7)) {
      const week = weekSummary(byDate, monday, todayKey);
      if (week && !week.inProgress && (!best || week.score > best.score)) {
        best = { monday, sunday: Dates.addDays(monday, 6), score: week.score };
      }
    }
    return best;
  }


  /* ---------------- Totals (for Stats) ---------------- */

  // Hours logged for one category (e.g. 'work') between two dates,
  // inclusive. Leave the dates out for all time.
  function totalHours(entries, categoryId, fromKey = '0000-00-00', toKey = '9999-99-99') {
    const minutes = entries
      .filter(e => e.date >= fromKey && e.date <= toKey)
      .filter(e => { const a = getActivity(e.type); return a && a.unit === 'time' && a.category === categoryId; })
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    return minutes / 60;
  }

  // Miles from every distance activity between two dates (inclusive).
  function totalMiles(entries, fromKey = '0000-00-00', toKey = '9999-99-99') {
    return entries
      .filter(e => e.date >= fromKey && e.date <= toKey)
      .filter(e => { const a = getActivity(e.type); return a && a.unit === 'distance'; })
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }


  // Total amount of ONE activity type between two dates (inclusive), in
  // its own unit: minutes, miles, sessions or pages.
  function totalAmount(entries, typeId, fromKey = '0000-00-00', toKey = '9999-99-99') {
    return entries
      .filter(e => e.type === typeId && e.date >= fromKey && e.date <= toKey)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }

  // Points earned per activity type between two dates (inclusive),
  // with each one's share of the total. Shares always add to 100%.
  // Returns [{ id, label, color, points, amount, share }] biggest first,
  // skipping activities with 0 points.
  // Small wins are left out (Sully, 2026-12-09): they still count toward
  // your score, but they're tiny and would clutter the chart, so the
  // chart only shows the main activities.
  function pointsByActivity(entries, fromKey = '0000-00-00', toKey = '9999-99-99') {
    const inRange = entries.filter(e => e.date >= fromKey && e.date <= toKey);
    // Points per entry with each day's small-wins cap applied.
    const pts = new Map();
    Object.values(groupByDate(inRange)).forEach(day => cappedPoints(day).forEach(x => pts.set(x.entry, x.points)));
    const rows = allActivities().filter(a => a.unit !== 'check').map(a => ({
      id: a.id,
      label: a.label,
      color: a.color || '#888',
      points: inRange.filter(e => e.type === a.id).reduce((sum, e) => sum + pts.get(e), 0),
      amount: inRange.filter(e => e.type === a.id).reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    })).filter(r => r.points > 0);
    const total = rows.reduce((sum, r) => sum + r.points, 0);
    rows.forEach(r => { r.share = r.points / total; });
    return rows.sort((a, b) => b.points - a.points);
  }

  /* ---------------- Points by project ----------------
     For the "Projects" bar on Stats. A project is just a label you can
     put on a log (entry.project = a project id, e.g. 'p_k3x9'). It never
     changes your score: the same points still count toward the activity
     in the pie chart. This only answers "of the points I put into
     projects, what share went to each one?"
     - Points are measured exactly like the pie (same small-wins cap,
       same difficulty rate), so the two always agree.
     - Logs with no project are left out, so the shares add up to 100%
       across your projects only.
     - Archived projects still count: their history stays true.
     Returns [{ id, name, points, share }], biggest first.              */
  function pointsByProject(entries, fromKey = '0000-00-00', toKey = '9999-99-99') {
    const names = new Map((profile.projects || []).map(p => [p.id, p.name]));
    const inRange = entries.filter(e => e.date >= fromKey && e.date <= toKey);
    const totals = new Map(); // project id -> points
    Object.values(groupByDate(inRange)).forEach(day => cappedPoints(day).forEach(({ entry, points }) => {
      const activity = getActivity(entry.type);
      if (!entry.project || !names.has(entry.project)) return; // no project (or a deleted one)
      if (activity && activity.unit === 'check') return;       // small wins stay out, like the pie
      totals.set(entry.project, (totals.get(entry.project) || 0) + points);
    }));
    const rows = [...totals].filter(([, pts]) => pts > 0).map(([id, points]) => ({ id, name: names.get(id), points }));
    const total = rows.reduce((sum, r) => sum + r.points, 0);
    rows.forEach(r => { r.share = r.points / total; });
    return rows.sort((a, b) => b.points - a.points);
  }


  /* ---------------- Badges ---------------- */

  // Walks through every day from your first log to today, keeping
  // running totals, and records the FIRST day each badge's goal was met.
  // Returns every badge from config with { earned, date, progress, goal }:
  // progress is how far you've gotten (best day, longest streak, miles so
  // far...), goal is the target, so the Badges tab can draw a bar.
  // (Rounded scores are used, to match what you see on screen.)
  function badges(entries, todayKey) {
    const byDate = groupByDate(entries);
    const first = firstLogDate(byDate);
    const earned = {}; // badge id -> date earned
    const earn = (b, date) => { if (!earned[b.id]) earned[b.id] = date; };
    const totals = {};      // activity id -> total amount
    const catMinutes = {};  // category id -> total minutes
    let streak = 0, loggedDays = 0, bestStreak = 0, bestDayScore = 0, bestWeekScore = 0;
    const weeksAt = {};     // badge id -> finished weeks at its min so far
    let checks = 0, timerLogs = 0, longestSession = 0, bestWinsDay = 0;

    if (first) {

      for (let day = first; day <= todayKey; day = Dates.addDays(day, 1)) {
        const dayEntries = byDate[day] || [];
        for (const e of dayEntries) {
          totals[e.type] = (totals[e.type] || 0) + (Number(e.amount) || 0);
          const a = getActivity(e.type);
          if (a && a.unit === 'time') catMinutes[a.category] = (catMinutes[a.category] || 0) + (Number(e.amount) || 0);
          if (a && a.unit === 'check') checks++;
          if (a && a.unit === 'time' && a.category === 'work') longestSession = Math.max(longestSession, Number(e.amount) || 0);
          if (e.note === 'Timer') timerLogs++;
        }
        const wins = breakdown(dayEntries).find(c => c.id === 'life');
        bestWinsDay = Math.max(bestWinsDay, wins ? wins.points : 0);
        if (dayEntries.length) loggedDays++;
        const score = display(dayScore(dayEntries, day));
        streak = isStreakDay(score, superThreshold()) ? streak + 1 : 0; // streak badges = super streak
        bestStreak = Math.max(bestStreak, streak);
        bestDayScore = Math.max(bestDayScore, score);

        // A week counts once it's finished: check on each Sunday that's over.
        const isSunday = Dates.mondayOf(day) === Dates.addDays(day, -6);
        const week = isSunday && day < todayKey ? weekSummary(byDate, Dates.mondayOf(day), todayKey) : null;
        if (week) bestWeekScore = Math.max(bestWeekScore, display(week.score));

        for (const b of config.badges) {
          if (b.kind === 'dayScore'  && score >= b.min) earn(b, day);
          if (b.kind === 'streak'    && streak >= b.days) earn(b, day);
          if (b.kind === 'logs'      && loggedDays >= b.days) earn(b, day);
          if (b.kind === 'total'     && (totals[b.activity] || 0) >= b.amount) earn(b, day);
          if (b.kind === 'hours'     && (catMinutes[b.category] || 0) / 60 >= b.hours) earn(b, day);
          if (b.kind === 'weekScore' && week && display(week.score) >= b.min) earn(b, day);
          if (b.kind === 'checks'    && checks >= b.count) earn(b, day);
          if (b.kind === 'timer'     && timerLogs >= b.count) earn(b, day);
          if (b.kind === 'session'   && longestSession >= b.minutes) earn(b, day);
          if (b.kind === 'winsMax'   && bestWinsDay >= smallWinsCap() - 1e-9) earn(b, day);
          if (b.kind === 'weeksAt'   && week && display(week.score) >= b.min) {
            weeksAt[b.id] = (weeksAt[b.id] || 0) + 1;
            if (weeksAt[b.id] >= b.count) earn(b, day);
          }
        }
      }
    }
    // How far along each badge is.
    function progressOf(b) {
      if (b.kind === 'dayScore')  return [bestDayScore, b.min];
      if (b.kind === 'streak')    return [bestStreak, b.days];
      if (b.kind === 'logs')      return [loggedDays, b.days];
      if (b.kind === 'weekScore') return [bestWeekScore, b.min];
      if (b.kind === 'weeksAt')   return [weeksAt[b.id] || 0, b.count];
      if (b.kind === 'checks')    return [checks, b.count];
      if (b.kind === 'timer')     return [timerLogs, b.count];
      if (b.kind === 'session')   return [longestSession / 60, b.minutes / 60];
      if (b.kind === 'winsMax')   return [bestWinsDay, smallWinsCap()];
      if (b.kind === 'total')     return [totals[b.activity] || 0, b.amount];
      if (b.kind === 'hours')     return [(catMinutes[b.category] || 0) / 60, b.hours];
      return [0, 1];
    }
    return config.badges.map(b => {
      const [progress, goal] = progressOf(b);
      return Object.assign({}, b, { earned: !!earned[b.id], date: earned[b.id] || null, progress: Math.min(progress, goal), goal });
    });
  }


  /* ---------------- Input checking ---------------- */

  // Checks an amount before it's saved.
  // Returns { ok, error, warning }:
  //   ok=false + error   -> can't save (blank, zero, negative, not a number)
  //   ok=true  + warning -> can save, but ask "are you sure?" first
  function validateAmount(typeId, amount) {
    const activity = getActivity(typeId);
    if (!activity) return { ok: false, error: 'Pick an activity type.' };
    if (activity.unit === 'session' || activity.unit === 'check') return { ok: true };

    if (amount === '' || amount === null || amount === undefined) {
      return { ok: false, error: 'Enter an amount.' };
    }
    const n = Number(amount);
    if (!Number.isFinite(n)) return { ok: false, error: 'That isn\'t a number.' };
    if (n < 0)  return { ok: false, error: 'Amount can\'t be negative.' };
    if (n === 0) return { ok: false, error: 'Amount must be more than zero.' };
    if (activity.unit === 'count' && !Number.isInteger(n)) return { ok: false, error: 'Use a whole number.' };

    if (activity.unit === 'time' && n / 60 >= config.warnAboveHours) {
      return { ok: true, warning: 'That\'s ' + (n / 60).toFixed(1) + ' hours. Are you sure?' };
    }
    if (activity.unit === 'distance' && n >= config.warnAboveMiles) {
      return { ok: true, warning: 'That\'s ' + n + ' miles. Are you sure?' };
    }
    if (activity.unit === 'count' && n >= config.warnAboveCount) {
      return { ok: true, warning: 'That\'s ' + n + ' ' + (activity.word || '') + 's. Are you sure?' };
    }
    return { ok: true };
  }


  return {
    setProfile, getProfile, allActivities, visibleActivities, isOn, allCategories, rateFor, smallWinsCap,
    getActivity, entryPoints, rawPoints, applyDiminishing, dayScore, breakdown, display,
    groupByDate, firstLogDate, scoreOn, isSchoolDay, isSchoolWeekday, targetFor,
    weekScoreFromDays, weekSummary,
    colorFor,
    isStreakDay, superThreshold, currentStreak, longestStreak, bestDay, bestWeek,
    totalHours, totalMiles, totalAmount, pointsByActivity, pointsByProject, badges,
    validateAmount,
  };
})();

// Lets the automated tests read this file.
if (typeof module !== 'undefined') module.exports = GrindScoring;
