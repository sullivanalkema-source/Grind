/* =====================================================================
   SCORING TESTS
   ---------------------------------------------------------------------
   An automated test is a tiny program that feeds known inputs into the
   scoring code and checks the answer is exactly what the rules say.
   If someone (including future-you) breaks the math, a test fails.

   Two ways to run these:
     1. Open tests/index.html in a browser: green = pass, red = fail.
     2. In a terminal: `node tests/scoring.test.js`

   These check the rules exactly as written in the spec (20 pts/hr,
   gym 20, etc). If you change a number in config.js on purpose, some
   of these will fail. That's expected: update the test to match.
   ===================================================================== */

(function () {
  const inNode = typeof window === 'undefined';
  const S      = inNode ? require('../js/scoring.js') : GrindScoring;
  const D      = inNode ? require('../js/dates.js')   : GrindDates;
  const config = inNode ? require('../js/config.js')  : GRIND_CONFIG;

  /* ---------- a tiny test runner ---------- */
  const results = [];
  function test(name, fn) {
    try { fn(); results.push({ name, ok: true }); }
    catch (err) { results.push({ name, ok: false, msg: err.message }); }
  }
  // Exact match (for text and whole numbers).
  function equal(actual, expected) {
    if (actual !== expected) throw new Error('expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }
  // "Close enough" match for decimals, since computers store some
  // decimals with tiny rounding errors (3.7 × 10 = 37.00000000000001).
  function close(actual, expected) {
    if (Math.abs(actual - expected) > 1e-9) throw new Error('expected ' + expected + ', got ' + actual);
  }

  /* ---------- helpers to build fake entries ---------- */
  let nextId = 1;
  const day = '2026-12-07'; // a Monday
  const work   = (min,  date = day) => ({ id: String(nextId++), date, type: 'study',  amount: min });
  const gym    = (date = day)       => ({ id: String(nextId++), date, type: 'gym',    amount: 1 });
  const run    = (mi,   date = day) => ({ id: String(nextId++), date, type: 'run',    amount: mi });
  const read   = (pages, date = day) => ({ id: String(nextId++), date, type: 'reading', amount: pages });
  // A day whose entries add up to exactly `points` raw points (via work minutes).
  const pointsDay = (points, date) => (points > 0 ? [work(points * 3, date)] : []); // 20 pts/hr = 1 pt per 3 min

  /* ================= SPEC EXAMPLES ================= */

  test('Spec: 90 minutes of work = 30 points', () => {
    close(S.entryPoints(work(90)), 30);
  });

  test('Spec: 2.5-mile run = 25 points', () => {
    close(S.entryPoints(run(2.5)), 25);
  });

  test('Spec: 3 hrs work + gym + 2-mile run = 100 raw -> 100%', () => {
    const entries = [work(180), gym(), run(2)];
    close(S.rawPoints(entries), 100);
    close(S.dayScore(entries), 100);
  });

  test('Spec: 6 hrs work = 120 raw -> 110%', () => {
    const entries = [work(360)];
    close(S.rawPoints(entries), 120);
    close(S.dayScore(entries), 110);
  });

  test('4 hrs work + gym + 2-mile run + 50 pages = 150 raw -> 125%', () => {
    const entries = [work(240), gym(), run(2), read(50)];
    close(S.rawPoints(entries), 150);
    close(S.dayScore(entries), 125);
  });

  test('Spec: 1 hr work = 20 raw -> 20%', () => {
    close(S.dayScore([work(60)]), 20);
  });

  test('Spec: week 110, 95, 100, 30, 120, 85, 0 -> drop the 0 -> 90%', () => {
    close(S.weekScoreFromDays([110, 95, 100, 30, 120, 85, 0]), 90);
  });

  test('Spec: breakdown reads "Work 60 · Gym 20 · Run 20"', () => {
    const parts = S.breakdown([work(180), gym(), run(2)]).map(c => c.label + ' ' + S.display(c.points));
    equal(parts.join(' · '), 'Work 60 · Gym 20 · Run 20');
  });

  /* ================= EDGE CASES: DAYS ================= */

  test('Empty day = 0%', () => {
    close(S.dayScore([]), 0);
    equal(S.breakdown([]).length, 0);
  });

  test('Exactly 100 raw = exactly 100% (no diminishing yet)', () => {
    close(S.applyDiminishing(100), 100);
  });

  test('101 raw = 100.5% exact, shown as 101%', () => {
    close(S.applyDiminishing(101), 100.5);
    equal(S.display(100.5), 101);
  });

  test('Decimal miles: 3.7 miles = 37 points', () => {
    close(S.entryPoints(run(3.7)), 37);
    equal(S.display(S.dayScore([run(3.7)])), 37);
  });

  test('Exact values are kept, only the display rounds (125 min = 41.67 pts, shows 42)', () => {
    close(S.dayScore([work(125)]), 125 / 3);
    equal(S.display(S.dayScore([work(125)])), 42);
  });

  test('Reading: 3 points per 5 pages (5 = 3, 25 = 15, 1 = 0.6)', () => {
    close(S.entryPoints(read(5)), 3);
    close(S.entryPoints(read(25)), 15);
    close(S.entryPoints(read(1)), 0.6);
  });

  test('Pages must be a whole number; 500+ pages asks "are you sure?"', () => {
    equal(S.validateAmount('reading', 12.5).ok, false);
    equal(S.validateAmount('reading', 30).ok, true);
    equal(typeof S.validateAmount('reading', 500).warning, 'string');
  });

  test('Reading gets its own breakdown group, separate from Work', () => {
    const parts = S.breakdown([work(60), read(25)]).map(c => c.label + ' ' + S.display(c.points));
    equal(parts.join(' · '), 'Work 20 · Reading 15');
  });

  test('Two gym sessions in one day = 40 points', () => {
    close(S.rawPoints([gym(), gym()]), 40);
  });

  test('Old Hockey entries (activity removed) stay but earn 0', () => {
    close(S.entryPoints({ date: day, type: 'hockey', amount: 1 }), 0);
  });

  test('Study, Homework and ACT Prep all count as Work at 20/hr', () => {
    const entries = [
      { date: day, type: 'study',    amount: 60 },
      { date: day, type: 'homework', amount: 60 },
      { date: day, type: 'act',      amount: 60 },
    ];
    const b = S.breakdown(entries);
    equal(b.length, 1);
    equal(b[0].label, 'Work');
    close(b[0].points, 60);
  });

  test('Unknown activity type earns 0 instead of crashing', () => {
    close(S.entryPoints({ date: day, type: 'underwater-basket-weaving', amount: 60 }), 0);
  });

  test('Nothing is capped: 300 raw -> 200%', () => {
    close(S.applyDiminishing(300), 200);
  });

  /* ================= EDGE CASES: WEEKS ================= */

  test('Empty finished week (nothing logged but you had started using the app) = 0%', () => {
    // First-ever log is the week before, so this week is a real week of zeros.
    const byDate = S.groupByDate([work(60, '2026-11-30')]);
    const week = S.weekSummary(byDate, '2026-12-07', '2026-12-20');
    close(week.score, 0);
    equal(week.inProgress, false);
  });

  test('Week with multiple zero days: 100, 0, 0, 90, 0, 80, 0 -> drop one 0 -> 45%', () => {
    close(S.weekScoreFromDays([100, 0, 0, 90, 0, 80, 0]), 45);
  });

  test('Week with all 7 days logged drops only the lowest', () => {
    close(S.weekScoreFromDays([60, 60, 60, 60, 60, 60, 10]), 60);
  });

  test('Partial week (today is Wednesday): Mon 80, Tue 120, Wed 50 -> average of 3 = 83%, in progress', () => {
    const entries = [...pointsDay(80, '2026-12-07'), ...pointsDay(140, '2026-12-08'), ...pointsDay(50, '2026-12-09')];
    // Tue: 140 raw -> 120%
    const week = S.weekSummary(S.groupByDate(entries), '2026-12-07', '2026-12-09');
    close(week.score, (80 + 120 + 50) / 3);
    equal(S.display(week.score), 83);
    equal(week.inProgress, true);
    equal(week.days.length, 3); // Thu–Sun not counted as zeros
  });

  test('Live week skips days with nothing logged (Mon 90, Tue nothing, today Wed 60 -> 75%)', () => {
    const entries = [...pointsDay(90, '2026-12-07'), ...pointsDay(60, '2026-12-09')];
    const week = S.weekSummary(S.groupByDate(entries), '2026-12-07', '2026-12-09');
    close(week.score, 75);
    equal(week.days.length, 2);
  });

  test('Live week on Sunday averages ALL logged days, nothing dropped yet', () => {
    const scores = [60, 60, 60, 60, 60, 60, 10];
    const entries = scores.flatMap((p, i) => pointsDay(p, D.addDays('2026-12-07', i)));
    const live = S.weekSummary(S.groupByDate(entries), '2026-12-07', '2026-12-13');
    close(live.score, 370 / 7);
    // ...and once Sunday is over, the lowest day is dropped.
    const final = S.weekSummary(S.groupByDate(entries), '2026-12-07', '2026-12-14');
    close(final.score, 60);
  });

  test('Finished week counts empty days as 0 (Mon 90, Wed 60, rest empty -> 25%)', () => {
    const entries = [...pointsDay(90, '2026-12-07'), ...pointsDay(60, '2026-12-09')];
    const week = S.weekSummary(S.groupByDate(entries), '2026-12-07', '2026-12-20');
    close(week.score, 25); // 150 / 6
  });

  test('Live week with nothing logged yet shows 0%', () => {
    const byDate = S.groupByDate(pointsDay(50, '2026-12-01'));
    close(S.weekSummary(byDate, '2026-12-07', '2026-12-08').score, 0);
  });

  test('Sunday is still "in progress" until it ends', () => {
    const byDate = S.groupByDate(pointsDay(50, '2026-12-07'));
    equal(S.weekSummary(byDate, '2026-12-07', '2026-12-13').inProgress, true);
    equal(S.weekSummary(byDate, '2026-12-07', '2026-12-14').inProgress, false);
  });

  test('Weeks before your first-ever log show nothing ("–"), not 0%', () => {
    const byDate = S.groupByDate(pointsDay(50, '2026-12-07'));
    equal(S.weekSummary(byDate, '2026-11-30', '2026-12-07'), null);
  });

  test('Future weeks show nothing', () => {
    const byDate = S.groupByDate(pointsDay(50, '2026-12-07'));
    equal(S.weekSummary(byDate, '2026-12-14', '2026-12-07'), null);
  });

  /* ================= DATES ================= */

  test('Weeks run Monday to Sunday (a Sunday belongs to the week before it)', () => {
    equal(D.mondayOf('2026-12-13'), '2026-12-07'); // Sunday
    equal(D.mondayOf('2026-12-07'), '2026-12-07'); // Monday
    equal(D.mondayOf('2026-12-10'), '2026-12-07'); // Thursday
  });

  test('Daylight-saving weeks still have 7 distinct days (Mar 8 2026 & Nov 1 2026)', () => {
    equal(D.weekDays('2026-03-02').join(','), '2026-03-02,2026-03-03,2026-03-04,2026-03-05,2026-03-06,2026-03-07,2026-03-08');
    equal(D.addDays('2026-03-08', 1), '2026-03-09');
    equal(D.addDays('2026-11-01', 1), '2026-11-02');
  });

  test('Months and years roll over correctly', () => {
    equal(D.addDays('2026-12-31', 1), '2027-01-01');
    equal(D.addDays('2028-02-28', 1), '2028-02-29'); // leap year
  });

  /* ================= COLORS ================= */

  test('Calendar colors follow the spec thresholds', () => {
    equal(S.colorFor(0), 'empty');
    equal(S.colorFor(1), 'red');
    equal(S.colorFor(39), 'red');
    equal(S.colorFor(40), 'orange');
    equal(S.colorFor(69), 'orange');
    equal(S.colorFor(70), 'green');
    equal(S.colorFor(99), 'green');
    equal(S.colorFor(100), 'standout');
    equal(S.colorFor(140), 'standout');
  });

  test('Colors use the rounded score: 69.6 shows "70", so it is green', () => {
    equal(S.colorFor(69.6), 'green');
    equal(S.colorFor(0.4), 'empty');
  });

  /* ================= STREAKS & RECORDS ================= */

  // Dec 1–7: 100, 110, 50, 100, 100, 120, today(Dec 7) 30 so far
  function streakData() {
    const scores = { '2026-12-01': 100, '2026-12-02': 140, '2026-12-03': 50, '2026-12-04': 100, '2026-12-05': 100, '2026-12-06': 140, '2026-12-07': 30 };
    return S.groupByDate(Object.entries(scores).flatMap(([date, pts]) => pointsDay(pts, date)));
  }

  test('Current streak: today below 100 does NOT break it (counts from yesterday) = 3', () => {
    equal(S.currentStreak(streakData(), '2026-12-07'), 3);
  });

  test('Current streak includes today once today hits 100 = 4', () => {
    const byDate = streakData();
    byDate['2026-12-07'] = pointsDay(100, '2026-12-07');
    equal(S.currentStreak(byDate, '2026-12-07'), 4);
  });

  test('Current streak is 0 if yesterday missed and today is under 100', () => {
    equal(S.currentStreak(streakData(), '2026-12-08'), 0);
  });

  test('Longest streak ever = 3', () => {
    equal(S.longestStreak(streakData(), '2026-12-07'), 3);
  });

  test('Streak counts a 79.6% day (shown as 80%)', () => {
    equal(S.isStreakDay(79.6), true);
    equal(S.isStreakDay(79.4), false);
  });

  test('Super streak counts a 99.6% day (shown as 100%) but not 99.4%', () => {
    equal(S.isStreakDay(99.6, 100), true);
    equal(S.isStreakDay(99.4, 100), false);
  });

  test('Streak (80%+) vs super streak (100%+) on the same days', () => {
    // Dec 1-6: 90, 100, 85, 120, 100, 80 -> streak 6, super streak 2 (Dec 4-5 broken by Dec 6 = 80)
    const scores = { '2026-12-01': 90, '2026-12-02': 100, '2026-12-03': 85, '2026-12-04': 120, '2026-12-05': 100, '2026-12-06': 80 };
    const byDate = S.groupByDate(Object.entries(scores).flatMap(([date, pts]) => pointsDay(pts, date)));
    equal(S.currentStreak(byDate, '2026-12-07'), 6);
    equal(S.currentStreak(byDate, '2026-12-07', 100), 0);
    equal(S.longestStreak(byDate, '2026-12-07', 100), 2);
  });

  test('Best day ever = Dec 2 at 120% (earlier day wins a tie)', () => {
    const best = S.bestDay(streakData());
    equal(best.date, '2026-12-02');
    close(best.score, 120);
  });

  test('Best week ever only counts finished weeks', () => {
    // Finished week Nov 30–Dec 6 averages lower than an unfinished huge Monday Dec 7.
    const entries = [...pointsDay(60, '2026-11-30'), ...pointsDay(250, '2026-12-07')];
    const best = S.bestWeek(S.groupByDate(entries), '2026-12-07');
    equal(best.monday, '2026-11-30');
    equal(best.sunday, '2026-12-06');
    close(best.score, 10); // 60 + six zeros, drop one zero -> 60/6
  });

  test('No data at all: no best day, no best week, no streak', () => {
    equal(S.bestDay({}), null);
    equal(S.bestWeek({}, day), null);
    equal(S.currentStreak({}, day), 0);
    equal(S.longestStreak({}, day), 0);
  });

  /* ================= TOTALS (Stats screen) ================= */

  test('Work hours add up Study + Homework + ACT Prep, by date range', () => {
    const entries = [
      { date: '2026-11-30', type: 'study', amount: 90 },
      { date: '2026-12-01', type: 'homework', amount: 60 },
      { date: '2026-12-02', type: 'act', amount: 30 },
      { date: '2026-12-02', type: 'reading', amount: 120 }, // not work
      { date: '2026-12-02', type: 'run', amount: 3 },        // not work
    ];
    close(S.totalHours(entries, 'work'), 3);                              // all time
    close(S.totalHours(entries, 'work', '2026-12-01', '2026-12-31'), 1.5); // December
    close(S.totalHours(entries, 'reading'), 0); // reading is pages now, not hours
  });

  test('Miles add up decimals, by date range', () => {
    const entries = [run(2.5, '2026-11-30'), run(3.1, '2026-12-01'), run(1.4, '2026-12-05'), gym('2026-12-05')];
    close(S.totalMiles(entries), 7);
    close(S.totalMiles(entries, '2026-12-01', '2026-12-31'), 4.5);
  });

  test('Pie chart shares: each activity\'s % of points, adding to 100%', () => {
    const entries = [
      { date: '2026-12-01', type: 'homework', amount: 150 }, // 50 pts
      { date: '2026-12-01', type: 'study',    amount: 60 },  // 20 pts
      { date: '2026-12-02', type: 'run',      amount: 3 },   // 30 pts
      { date: '2026-10-01', type: 'gym',      amount: 1 },   // 20 pts, older
    ];
    const all = S.pointsByActivity(entries);
    equal(all.map(r => r.id).join(','), 'homework,run,study,gym');
    close(all.reduce((s, r) => s + r.share, 0), 1);
    close(all[0].share, 50 / 120);
    close(all[0].amount, 150); // 150 minutes of homework
    close(all.find(r => r.id === 'gym').amount, 1); // 1 lift
    const recent = S.pointsByActivity(entries, '2026-11-01', '2026-12-31');
    equal(recent.length, 3); // gym was too long ago
    close(recent[0].share, 0.5);
    equal(S.pointsByActivity([]).length, 0);
  });

  test('Points by activity: small wins still score, but stay off the chart', () => {
    const entries = [
      { id: 'w1', date: '2026-12-01', type: 'study', amount: 60 },
      { id: 'w2', date: '2026-12-01', type: 'bed', amount: 1 },
    ];
    close(S.rawPoints(entries), 20 + config.activities.find(a => a.id === 'bed').points); // still counts
    const rows = S.pointsByActivity(entries);
    equal(rows.map(r => r.id).join(','), 'study');
    close(rows[0].share, 1);
  });

  /* ================= BADGES ================= */

  test('Badges: nothing logged = nothing earned', () => {
    equal(S.badges([], day).filter(b => b.earned).length, 0);
  });

  test('Badges: first log, 100% day, 125% day, with the date earned', () => {
    const entries = [...pointsDay(50, '2026-12-01'), ...pointsDay(100, '2026-12-02'), ...pointsDay(160, '2026-12-04')];
    const b = Object.fromEntries(S.badges(entries, '2026-12-05').map(x => [x.id, x]));
    equal(b['day-one'].date, '2026-12-01');
    equal(b['full-send'].date, '2026-12-02');
    equal(b['over-top'].date, '2026-12-04');  // 160 raw -> 130%
    equal(b['beast-mode'].earned, false);
  });

  test('Badges: 3-day streak earned on the 3rd day in a row at 100%+', () => {
    const entries = ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06'].flatMap(d => pointsDay(100, d));
    const b = S.badges(entries, '2026-12-07').find(x => x.id === 'streak-3');
    equal(b.date, '2026-12-06');
  });

  test('Badges: totals (100 miles, 50 lifts, 1000 pages, 100 work hours)', () => {
    const entries = [];
    for (let i = 0; i < 50; i++) {
      const d = D.addDays('2026-10-01', i);
      entries.push(run(2, d), gym(d), read(20, d), work(120, d));
    }
    const b = Object.fromEntries(S.badges(entries, '2026-12-31').map(x => [x.id, x]));
    equal(b['miles-100'].date, D.addDays('2026-10-01', 49));
    equal(b['iron-50'].date, D.addDays('2026-10-01', 49));
    equal(b['bookworm'].date, D.addDays('2026-10-01', 49));
    equal(b['grinder-100'].date, D.addDays('2026-10-01', 49));
  });

  test('Badges: locked badges report progress toward the goal', () => {
    const runs = Array.from({ length: 10 }, (_, i) => run(4.2, '2026-11-' + String(i * 2 + 1).padStart(2, '0'))); // 42 mi, never back-to-back
    const entries = [...runs, ...pointsDay(100, '2026-12-02'), ...pointsDay(100, '2026-12-03')];
    const b = Object.fromEntries(S.badges(entries, '2026-12-05').map(x => [x.id, x]));
    close(b['miles-100'].progress, 42);
    equal(b['miles-100'].goal, 100);
    equal(b['streak-7'].progress, 2);     // longest streak so far
    equal(b['beast-mode'].progress, 100); // best day so far (rounded %)
    equal(b['day-one'].progress, 1);      // earned: capped at the goal
  });

  test('Badges: week badges only count finished weeks', () => {
    const entries = D.weekDays('2026-11-30').flatMap(d => pointsDay(100, d)); // Mon–Sun all 100
    equal(S.badges(entries, '2026-12-06').find(x => x.id === 'perfect-week').earned, false); // Sunday not over
    equal(S.badges(entries, '2026-12-07').find(x => x.id === 'perfect-week').date, '2026-12-06');
  });

  test('Badges: 47 badges, every one in a known group', () => {
    const groups = config.badgeGroups.map(g => g.id);
    const all = S.badges([], day);
    equal(all.length, 47);
    equal(all.every(b => groups.includes(b.group)), true);
    equal(new Set(all.map(b => b.id)).size, 47); // no duplicate ids
  });

  test('Badges: 4 weeks at 75%+ earns Solid Month on the 4th finished week', () => {
    const entries = [];
    for (let w = 0; w < 4; w++) D.weekDays(D.addDays('2026-11-02', w * 7)).forEach(d => entries.push(...pointsDay(80, d)));
    const b = S.badges(entries, '2026-12-07').find(x => x.id === 'weeks75-4');
    equal(b.date, '2026-11-29');
  });

  test('Badges: Deep Work, Timer, small wins and Maxed Out', () => {
    const entries = [work(130, '2026-12-01'), Object.assign(work(30, '2026-12-02'), { note: 'Timer' })];
    ['bed', 'clean', 'early', 'screen', 'walk'].forEach(t => entries.push({ date: '2026-12-03', type: t, amount: 1 })); // 11 -> capped 10
    const b = Object.fromEntries(S.badges(entries, '2026-12-05').map(x => [x.id, x]));
    equal(b['deep-work'].date, '2026-12-01');
    equal(b['marathon'].earned, false);
    equal(b['timer-10'].progress, 1);
    equal(b['checks-10'].progress, 5);
    equal(b['wins-max'].date, '2026-12-03');
  });

  /* ================= SCHOOL DAYS ================= */

  test('School day: 70 points = 100% on a school weekday (Mon Dec 7)', () => {
    S.setProfile({ schoolDays: [1, 2, 3, 4, 5], schoolTarget: 70 });
    close(S.scoreOn(S.groupByDate(pointsDay(70, '2026-12-07')), '2026-12-07'), 100);
    close(S.dayScore(pointsDay(35, '2026-12-07')), 50); // date read from the entries
    S.setProfile({});
  });

  test('School day: weekends and days marked "no school" stay out of 100', () => {
    S.setProfile({ schoolDays: [1, 2, 3, 4, 5], schoolTarget: 70, offSchool: ['2026-12-08'] });
    close(S.scoreOn(S.groupByDate(pointsDay(70, '2026-12-05')), '2026-12-05'), 70); // Saturday
    close(S.scoreOn(S.groupByDate(pointsDay(70, '2026-12-08')), '2026-12-08'), 70); // marked no school
    equal(S.isSchoolDay('2026-12-08'), false);
    equal(S.isSchoolWeekday('2026-12-08'), true);
    S.setProfile({});
  });

  test('School day: past 70 points, the diminishing half-credit kicks in', () => {
    S.setProfile({ schoolDays: [1], schoolTarget: 70 });
    close(S.scoreOn(S.groupByDate(pointsDay(140, '2026-12-07')), '2026-12-07'), 150); // 200% raw -> 150%
    S.setProfile({});
  });

  /* ================= DIFFICULTY + SMALL WINS + CUSTOM ACTIVITIES ================= */

  test('Difficulty changes the rate for new entries (Hard: study 15/hr, run 7.5/mi)', () => {
    S.setProfile({ difficulty: 'hard' });
    close(S.rateFor('study'), 15);
    close(S.rateFor('run'), 7.5);
    close(S.rateFor('bed'), 2); // small wins don't scale
    S.setProfile({});
  });

  test('An entry keeps the rate it was logged at, whatever the difficulty is now', () => {
    const e = { date: day, type: 'study', amount: 60, rate: 30 }; // logged on Easy
    S.setProfile({ difficulty: 'beast' });
    close(S.entryPoints(e), 30);
    close(S.entryPoints({ date: day, type: 'study', amount: 60 }), 20); // old entry, no saved rate = config value
    S.setProfile({});
  });

  test('Custom difficulty uses the points you typed', () => {
    S.setProfile({ difficulty: 'custom', customPoints: { study: 40, bed: 5 } });
    close(S.rateFor('study'), 40);
    close(S.rateFor('bed'), 5);
    close(S.rateFor('homework'), 20); // not typed: config value
    S.setProfile({});
  });

  test('Small wins add their % and are capped at 10 a day together', () => {
    const wins = ['bed', 'clean', 'early', 'screen', 'walk', 'meditate', 'nophone'].map(t => ({ date: day, type: t, amount: 1 })); // 15
    close(S.rawPoints(wins), 10);
    close(S.rawPoints(wins.slice(0, 2)), 4);
    close(S.rawPoints(wins.concat([work(60)])), 30);
    close(S.breakdown(wins).find(c => c.id === 'life').points, 10);
  });

  test('Small-wins cap can be changed in settings', () => {
    S.setProfile({ smallWinsCap: 4 });
    close(S.rawPoints(['bed', 'clean'].map(t => ({ date: day, type: t, amount: 1 }))), 4);
    S.setProfile({});
  });

  test('Your own activity scores and gets its own breakdown group', () => {
    S.setProfile({ customActivities: [{ id: 'c_piano', label: 'Piano', category: 'c_piano', unit: 'time', points: 15 }] });
    close(S.entryPoints({ date: day, type: 'c_piano', amount: 120 }), 30);
    equal(S.breakdown([{ date: day, type: 'c_piano', amount: 120 }])[0].label, 'Piano');
    S.setProfile({});
  });

  test('Only Make bed, Clean room and Up before 7 AM start on; the rest can be switched on', () => {
    equal(S.visibleActivities().filter(a => a.unit === 'check').map(a => a.id).join(','), 'bed,clean,early');
    S.setProfile({ shown: ['supps'] });
    equal(S.visibleActivities().some(a => a.id === 'supps'), true);
    S.setProfile({});
  });

  test('Hidden activities drop out of the visible list but keep scoring', () => {
    S.setProfile({ hidden: ['job'] });
    equal(S.visibleActivities().some(a => a.id === 'job'), false);
    close(S.entryPoints({ date: day, type: 'job', amount: 60 }), 10);
    S.setProfile({});
  });

  /* ================= INPUT CHECKING ================= */

  test('Blank, zero, negative and non-number amounts are rejected', () => {
    equal(S.validateAmount('run', '').ok, false);
    equal(S.validateAmount('run', 0).ok, false);
    equal(S.validateAmount('run', -2).ok, false);
    equal(S.validateAmount('study', 'abc').ok, false);
  });

  test('Gym needs no amount', () => {
    equal(S.validateAmount('gym', '').ok, true);
    equal(S.validateAmount('gym', undefined).ok, true);
  });

  /* ================= PROJECTS ================= */

  test('Projects: shares split only the points that have a project', () => {
    S.setProfile({ projects: [{ id: 'p_a', name: 'Science fair' }, { id: 'p_b', name: 'ACT book' }] });
    try {
      const a = Object.assign(work(90), { project: 'p_a' });   // 30 pts
      const b = Object.assign(work(30), { project: 'p_b' });   // 10 pts
      const none = work(60);                                     // 20 pts, no project: left out
      const rows = S.pointsByProject([a, b, none]);
      equal(rows.length, 2);
      equal(rows[0].name, 'Science fair');
      close(rows[0].points, 30);
      close(rows[0].share, 0.75);
      close(rows[1].share, 0.25);
    } finally { S.setProfile(null); }
  });

  test('Projects: no projects logged -> empty list; range is respected; score unchanged', () => {
    S.setProfile({ projects: [{ id: 'p_a', name: 'Essay' }] });
    try {
      equal(S.pointsByProject([work(60), gym()]).length, 0);
      const old = Object.assign(work(60, '2026-11-01'), { project: 'p_a' });
      equal(S.pointsByProject([old], '2026-12-01', '2026-12-31').length, 0);
      equal(S.pointsByProject([old], '2026-11-01', '2026-11-30').length, 1);
      // Tagging a log with a project never changes the day's score.
      close(S.dayScore([Object.assign(work(60), { project: 'p_a' })]), S.dayScore([work(60)]));
    } finally { S.setProfile(null); }
  });

  test('Projects: a log pointing at an unknown project is ignored', () => {
    S.setProfile({ projects: [] });
    try {
      equal(S.pointsByProject([Object.assign(work(60), { project: 'p_gone' })]).length, 0);
    } finally { S.setProfile(null); }
  });

  test('Sanity warnings at 20+ hours and 50+ miles (still allowed)', () => {
    const big = S.validateAmount('study', 20 * 60);
    equal(big.ok, true);
    equal(typeof big.warning, 'string');
    equal(S.validateAmount('study', 19 * 60).warning, undefined);
    equal(typeof S.validateAmount('run', 50).warning, 'string');
    equal(S.validateAmount('run', 26.2).warning, undefined);
  });

  /* ================= CONFIG IS THE ONLY SOURCE ================= */

  test('Adding a new activity ("Piano" at 15 pts/hr) in config works with no other changes', () => {
    config.activities.push({ id: 'piano', label: 'Piano', category: 'work', unit: 'time', points: 15 });
    try {
      close(S.entryPoints({ date: day, type: 'piano', amount: 120 }), 30);
    } finally {
      config.activities.pop(); // put config back the way it was
    }
  });

  test('Changing the threshold/factor in config changes the score', () => {
    const saved = [config.dailyThreshold, config.diminishingFactor];
    config.dailyThreshold = 80; config.diminishingFactor = 0.25;
    try {
      close(S.applyDiminishing(120), 90); // 80 + 40 * 0.25
    } finally {
      [config.dailyThreshold, config.diminishingFactor] = saved;
    }
  });

  /* ---------- report ---------- */
  const passed = results.filter(r => r.ok).length;
  const failed = results.length - passed;

  if (inNode) {
    for (const r of results) console.log((r.ok ? '  ✓ ' : '  ✗ ') + r.name + (r.ok ? '' : '\n      ' + r.msg));
    console.log('\n' + passed + ' passed, ' + failed + ' failed');
    if (failed) process.exitCode = 1;
  } else {
    const list = document.getElementById('results');
    document.getElementById('summary').textContent = passed + ' passed, ' + failed + ' failed';
    document.getElementById('summary').className = failed ? 'fail' : 'pass';
    for (const r of results) {
      const li = document.createElement('li');
      li.className = r.ok ? 'pass' : 'fail';
      li.textContent = (r.ok ? '✓ ' : '✗ ') + r.name + (r.ok ? '' : ' — ' + r.msg);
      list.appendChild(li);
    }
  }
})();
