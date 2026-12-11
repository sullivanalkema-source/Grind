/* =====================================================================
   GRIND SCORE — CONFIG FILE
   ---------------------------------------------------------------------
   Every scoring number in the app lives in this one file.
   Change a number here and the whole app (today's score, weekly scores,
   calendar colors, stats) updates to match. No other file hard-codes
   these numbers.

   Note: each entry remembers the points rate it was logged at (so
   changing difficulty in Settings never rewrites past days). Entries
   from before that feature use the `points` values below.
   ===================================================================== */

const GRIND_CONFIG = {

  /* ---------------- Daily score ---------------- */

  // Points that equal a "full" day. 100 points = 100%.
  dailyThreshold: 100,

  // School days: on these weekdays (0 = Sunday ... 6 = Saturday) a full
  // day needs fewer points. You can change both in Settings, and mark
  // any single day "no school" on Today.
  defaultSchoolDays: [1, 2, 3, 4, 5],
  defaultSchoolTarget: 70,

  // Above the threshold, each extra point only counts this much.
  // 0.5 means every point past 100 is worth half a point.
  // Formula: score = 100 + (raw - 100) * 0.5
  diminishingFactor: 0.5,


  /* ---------------- Weekly score ---------------- */

  // How many of your best days count toward the weekly score.
  // 6 means your single worst day of the week is dropped.
  weeklyDaysCounted: 6,

  // While a week is still going ("live"), the score is a plain average of
  // only the days you've logged something so far. Empty days and the
  // best-6 rule only kick in once the week is over.
  // Set to false to count empty days as 0 during the week too.
  liveWeekOnlyLoggedDays: true,


  /* ---------------- Streaks ---------------- */

  // A day must reach at least this score (after rounding) to keep a streak alive.
  streakThreshold: 80,
  // Super streak: days in a row at this score or more. Streak badges use it.
  superStreakThreshold: 100,


  /* ---------------- Categories ----------------
     Categories group activity types together for the breakdown line
     under the ring, e.g. "Work 60 · Gym 20 · Run 20".
     Study, Homework and ACT Prep all roll up into "Work".            */
  categories: [
    { id: 'work',   label: 'Work' },
    { id: 'gym',    label: 'Gym' },
    { id: 'run',    label: 'Run' },
    { id: 'reading', label: 'Reading' },
    { id: 'job',    label: 'Job' },
    { id: 'sport',  label: 'Practice' },
    { id: 'life',   label: 'Small wins' }, // capped: see smallWinsCap
  ],


  /* ---------------- Activity types ----------------
     Each activity you can log. To add a new one, copy a line and edit it.

     unit tells the app how you enter the amount:
       'time'     -> you enter hours/minutes; `points` = points per HOUR
                     (calculated by the minute, so 90 min = 1.5 hours)
       'distance' -> you enter miles (decimals OK); `points` = points per MILE
       'session'  -> one tap, no amount; `points` = points per session
       'count'    -> you enter a whole number (like pages); `points` = points per ONE
       'check'    -> a "small win": one tap on Today, once a day; `points` = % it adds.
                     All small wins together count up to `smallWinsCap` a day.

     word = what one of it is called ("lift", "page"). The app adds an
     "s" for more than one: "5 lifts", "120 pages".

     color is that activity's color (pie chart slice, icon badge).
     icon is its little drawing, by name from js/icons.js.

     Example of adding Piano at 15 points per hour, counted as Work:
       { id: 'piano', label: 'Piano', category: 'work', unit: 'time', points: 15 },
     (To give it its own breakdown group instead, add a category above,
      like { id: 'piano', label: 'Piano' }, and use category: 'piano'.)
     Removing an activity: entries you already logged with it stay in
     your history but earn 0 points.                                  */
  activities: [
    // The built-in 6 (Sully 2026-12-11): Study, Homework, Gym, Run, Reading,
    // Projects. Extras marked defaultOff start switched off; turn them on in
    // Settings > Activities. Days already logged with them keep their points.
    { id: 'study',    label: 'Study',       category: 'work',   unit: 'time',     points: 20, color: '#1fb6ff', icon: 'bulb' }, // 20 points per hour
    { id: 'homework', label: 'Homework',    category: 'work',   unit: 'time',     points: 20, color: '#8b5cf6', icon: 'pencil' }, // 20 points per hour
    { id: 'act',      label: 'ACT Prep',    category: 'work',   unit: 'time',     points: 20, color: '#f472b6', icon: 'target', defaultOff: true }, // 20 points per hour
    { id: 'gym',      label: 'Gym',         category: 'gym',    unit: 'session',  points: 20, word: 'lift', color: '#ff7a45', icon: 'dumbbell' },    // 20 points per gym session
    { id: 'run',      label: 'Run',         category: 'run',    unit: 'distance', points: 10, color: '#3ee08a', icon: 'shoe' }, // 10 points per mile
    { id: 'reading',  label: 'Reading',     category: 'reading', unit: 'count',   points: 3 / 5, word: 'page', color: '#ffd23f', icon: 'book', quick: [10, 20, 30, 50] }, // 3 points per 5 pages (0.6 per page)
    { id: 'coding',   label: 'Projects',    category: 'work',   unit: 'time',     points: 20, color: '#22d3ee', icon: 'code', projects: true },     // coding, building, creative projects. projects: true = tapping it opens the project picker
    { id: 'job',      label: 'Job shift',   category: 'job',    unit: 'time',     points: 10, color: '#94a3b8', icon: 'briefcase', defaultOff: true },
    { id: 'practice', label: 'Practice',    category: 'sport',  unit: 'time',     points: 20, color: '#e11d48', icon: 'whistle', defaultOff: true },  // team / sport practice

    // Small wins: one tap each on Today, worth a few %, capped together.
    { id: 'bed',      label: 'Make bed',    category: 'life',   unit: 'check',    points: 2, color: '#a78bfa', icon: 'bed' },
    { id: 'clean',    label: 'Clean room',  category: 'life',   unit: 'check',    points: 2, color: '#2dd4bf', icon: 'broom' },
    { id: 'early',    label: 'Up before 7 AM', category: 'life', unit: 'check',   points: 2, color: '#fbbf24', icon: 'sun' },
    // defaultOff: starts turned off; switch it on in Settings > Activities.
    { id: 'screen',   label: 'Screen time under 3 hrs', category: 'life', unit: 'check', points: 2, color: '#60a5fa', icon: 'phone', defaultOff: true },
    { id: 'nojunk',   label: 'No junk food', category: 'life',  unit: 'check',    points: 1, color: '#4ade80', icon: 'apple', defaultOff: true },
    { id: 'supps',    label: 'Take supplements', category: 'life', unit: 'check', points: 1, color: '#f472b6', icon: 'pill', defaultOff: true },
    { id: 'walk',     label: 'Quick walk',  category: 'life',   unit: 'check',    points: 3, color: '#84cc16', icon: 'walk', defaultOff: true },
    { id: 'meditate', label: 'Meditate',    category: 'life',   unit: 'check',    points: 2, color: '#34d399', icon: 'leaf', defaultOff: true },
    { id: 'nophone',  label: 'No phone in bed', category: 'life', unit: 'check',  points: 2, color: '#818cf8', icon: 'moon', defaultOff: true },
    { id: 'water',    label: 'Drink water', category: 'life',   unit: 'check',    points: 1, color: '#38bdf8', icon: 'drop', defaultOff: true },
  ],

  /* ---------------- Small wins cap ----------------
     All small wins in one day add up to at most this many points (%),
     so habits help your score without replacing real work.
     You can change it in Settings.                                     */
  smallWinsCap: 10,


  /* ---------------- Difficulty ----------------
     Picked in Settings. Multiplies every activity's points (except
     small wins). "Custom" (also in Settings) lets you type each value.
     Changes only apply to things you log from then on.               */
  difficulties: [
    { id: 'easy',   label: 'Easy',   multiplier: 1.5 },  // an hour of study = 30
    { id: 'normal', label: 'Normal', multiplier: 1 },    // an hour of study = 20
    { id: 'hard',   label: 'Hard',   multiplier: 0.75 }, // an hour of study = 15
    { id: 'beast',  label: 'Beast',  multiplier: 0.5 },  // an hour of study = 10
  ],
  defaultDifficulty: 'normal',

  /* Choices offered when you add your own activity in Settings. */
  customIcons: ['star', 'music', 'heart', 'code', 'brush', 'book', 'leaf', 'bolt', 'target', 'walk', 'briefcase', 'drop'],
  customColors: ['#1fb6ff', '#8b5cf6', '#f472b6', '#ff7a45', '#3ee08a', '#ffd23f', '#22d3ee', '#e11d48'],


  /* ---------------- Calendar colors ----------------
     Which color a day gets, based on its ROUNDED score.
     Checked top to bottom; the first one whose `min` the score reaches wins.
     The actual colors are set in css/styles.css under the matching name.  */
  colorScale: [
    { min: 100, name: 'standout' }, // 100%+  : bright accent with a glow
    { min: 70,  name: 'green' },    // 70–99% : green
    { min: 40,  name: 'orange' },   // 40–69% : orange/yellow
    { min: 1,   name: 'red' },      // 1–39%  : red
    { min: 0,   name: 'empty' },    // 0%     : dark gray, empty
  ],


  /* ---------------- Input safety ----------------
     Entries this big still save, but the app asks "are you sure?" first. */
  warnAboveHours: 20,  // a single work entry of 20+ hours
  warnAboveMiles: 50,  // a single run of 50+ miles
  warnAboveCount: 500, // a single entry of 500+ (e.g. pages)


  /* ---------------- Log form quick buttons ----------------
     The time shortcuts on the log form, in minutes. */
  quickTimes: [30, 60, 90, 120],
  // Quick buttons for miles and for counts (pages, etc.). An activity can
  // set its own with `quick: [...]`, like Reading does below.
  quickMiles: [1, 2, 3, 5],
  quickCounts: [1, 2, 5, 10],

  // Color themes (picked in Settings). The colors themselves live in
  // css/styles.css under [data-theme="..."]. `bg` is used for the
  // phone's status bar; `swatch` shows the theme in Settings.
  themes: [
    { id: 'arctic', label: 'Arctic',        bg: '#eef2f5', swatch: ['#ffffff', '#f4a640', '#19a87a', '#3b5bfd'] },
    { id: 'volt',   label: 'Graphite Volt', bg: '#121314', swatch: ['#1b1c1e', '#ffc233', '#d4ff3a', '#ffffff'] },
    { id: 'forest', label: 'Forest Copper', bg: '#0e1a14', swatch: ['#16251d', '#d9893f', '#9fcf7a', '#f5e7b8'] },
    { id: 'bubblegum', label: 'Bubblegum', bg: '#ffe4ee', swatch: ['#fff5f9','#f47aab','#ec4b91','#c4006d'] },
  ],
  defaultTheme: 'arctic',


  /* ---------------- Stats pie chart time ranges ----------------
     The choices in the dropdown above the pie chart.
     days = how many days back, counting today. null = all time. */
  pieRanges: [
    { label: 'Last week',     short: '7d',  days: 7 },
    { label: 'Last month',    short: '30d', days: 30 },
    { label: 'Last 3 months', short: '90d', days: 90 },
    { label: 'All time',      short: 'All', days: null },
  ],


  /* ---------------- Badges ----------------
     Milestones you unlock once, forever. Each has a `kind`:
       'dayScore'    -> any single day reaching `min`%
       'streak'      -> a super streak of `days` days at 100%+
       'weekScore'   -> any FINISHED week reaching `min`%
       'weeksAt'     -> `count` finished weeks, each at `min`%+
       'hours'       -> total hours in a category (e.g. work) reaching `hours`
       'total'       -> total amount of one activity reaching `amount`
                        (miles for run, lifts for gym, pages for reading)
       'logs'        -> number of days you've logged anything reaching `days`
       'checks'      -> small wins checked off, all time, reaching `count`
       'winsMax'     -> a day where small wins reach the daily cap
       'session'     -> one single work entry of at least `minutes`
       'timer'       -> `count` entries logged with the Timer
     `group` puts it in a category (badgeGroups below), which sets its color.
     `icon` is a picture name from js/icons.js.                         */
  badgeGroups: [
    { id: 'day',    label: 'Big days',     color: '#1fb6ff' },
    { id: 'streak', label: 'Streaks',      color: '#ff7a45' },
    { id: 'week',   label: 'Week averages', color: '#a78bfa' },
    { id: 'logs',   label: 'Consistency',  color: '#3ee08a' },
    { id: 'grind',  label: 'Grind totals', color: '#ffd23f' },
    { id: 'focus',  label: 'Focus',        color: '#22d3ee' },
    { id: 'habits', label: 'Habits',       color: '#f472b6' },
  ],
  badges: [
    // Big days: one day's score
    { id: 'day-70',      group: 'day', name: 'Warmed Up',      desc: 'Hit 70% in a day',            kind: 'dayScore',  min: 70,  icon: 'sun' },
    { id: 'day-90',      group: 'day', name: 'Locked In',      desc: 'Hit 90% in a day',            kind: 'dayScore',  min: 90,  icon: 'target' },
    { id: 'full-send',   group: 'day', name: 'Full Send',      desc: 'Hit 100% in a day',           kind: 'dayScore',  min: 100, icon: 'bolt' },
    { id: 'over-top',    group: 'day', name: 'Over the Top',   desc: 'Hit 125% in a day',           kind: 'dayScore',  min: 125, icon: 'rocket' },
    { id: 'beast-mode',  group: 'day', name: 'Beast Mode',     desc: 'Hit 150% in a day',           kind: 'dayScore',  min: 150, icon: 'crown' },
    { id: 'day-200',     group: 'day', name: 'Off the Charts', desc: 'Hit 200% in a day',           kind: 'dayScore',  min: 200, icon: 'gem' },

    // Streaks: super streaks, days in a row at 100%+
    { id: 'streak-3',    group: 'streak', name: 'Heating Up',   desc: '3-day super streak (100%+)',      kind: 'streak', days: 3,   icon: 'flame' },
    { id: 'streak-7',    group: 'streak', name: 'On Fire',      desc: '7-day super streak (100%+)',      kind: 'streak', days: 7,   icon: 'flame' },
    { id: 'streak-14',   group: 'streak', name: 'Two Weeks Strong', desc: '14-day super streak (100%+)', kind: 'streak', days: 14,  icon: 'flame' },
    { id: 'streak-30',   group: 'streak', name: 'Unstoppable',  desc: '30-day super streak (100%+)',     kind: 'streak', days: 30,  icon: 'bolt' },
    { id: 'streak-60',   group: 'streak', name: 'Relentless',   desc: '60-day super streak (100%+)',     kind: 'streak', days: 60,  icon: 'crown' },
    { id: 'streak-100',  group: 'streak', name: 'Legend',       desc: '100-day super streak (100%+)',    kind: 'streak', days: 100, icon: 'gem' },

    // Week averages: finished weeks only
    { id: 'week-75',     group: 'week', name: 'Solid Week',    desc: 'Finish a week at 75%+',       kind: 'weekScore', min: 75,  icon: 'calendar' },
    { id: 'strong-week', group: 'week', name: 'Strong Week',   desc: 'Finish a week at 90%+',       kind: 'weekScore', min: 90,  icon: 'calendar' },
    { id: 'perfect-week',group: 'week', name: 'Perfect Week',  desc: 'Finish a week at 100%+',      kind: 'weekScore', min: 100, icon: 'crown' },
    { id: 'week-110',    group: 'week', name: 'Elite Week',    desc: 'Finish a week at 110%+',      kind: 'weekScore', min: 110, icon: 'rocket' },
    { id: 'week-125',    group: 'week', name: 'Monster Week',  desc: 'Finish a week at 125%+',      kind: 'weekScore', min: 125, icon: 'gem' },
    { id: 'weeks75-4',   group: 'week', name: 'Solid Month',   desc: '4 weeks at 75%+',             kind: 'weeksAt',   min: 75,  count: 4,  icon: 'shield' },
    { id: 'weeks90-10',  group: 'week', name: 'Ten Strong',    desc: '10 weeks at 90%+',            kind: 'weeksAt',   min: 90,  count: 10, icon: 'trophy' },

    // Consistency: days you logged anything
    { id: 'day-one',     group: 'logs', name: 'Day One',       desc: 'Log your first activity',     kind: 'logs', days: 1,   icon: 'flag' },
    { id: 'logs-7',      group: 'logs', name: 'First Week',    desc: 'Log on 7 different days',     kind: 'logs', days: 7,   icon: 'calendar' },
    { id: 'regular',     group: 'logs', name: 'Regular',       desc: 'Log on 30 different days',    kind: 'logs', days: 30,  icon: 'check' },
    { id: 'logs-60',     group: 'logs', name: 'Habit Formed',  desc: 'Log on 60 different days',    kind: 'logs', days: 60,  icon: 'leaf' },
    { id: 'logs-100',    group: 'logs', name: 'Triple Digits', desc: 'Log on 100 different days',   kind: 'logs', days: 100, icon: 'shield' },
    { id: 'logs-200',    group: 'logs', name: 'Lifer',         desc: 'Log on 200 different days',   kind: 'logs', days: 200, icon: 'mountain' },
    { id: 'logs-365',    group: 'logs', name: 'Full Year',     desc: 'Log on 365 different days',   kind: 'logs', days: 365, icon: 'trophy' },

    // Grind totals: each kind of productivity
    { id: 'hours-25',    group: 'grind', name: 'Clocked In',   desc: '25 hours of work',            kind: 'hours', category: 'work', hours: 25,  icon: 'bulb' },
    { id: 'grinder-100', group: 'grind', name: 'Century',      desc: '100 hours of work',           kind: 'hours', category: 'work', hours: 100, icon: 'bulb' },
    { id: 'hours-250',   group: 'grind', name: 'Scholar',      desc: '250 hours of work',           kind: 'hours', category: 'work', hours: 250, icon: 'pencil' },
    { id: 'hours-500',   group: 'grind', name: 'Mastermind',   desc: '500 hours of work',           kind: 'hours', category: 'work', hours: 500, icon: 'crown' },
    { id: 'gym-10',      group: 'grind', name: 'Gym Rat',      desc: '10 gym lifts',                kind: 'total', activity: 'gym', amount: 10,  icon: 'dumbbell' },
    { id: 'iron-50',     group: 'grind', name: 'Iron 50',      desc: '50 gym lifts',                kind: 'total', activity: 'gym', amount: 50,  icon: 'dumbbell' },
    { id: 'iron-100',    group: 'grind', name: 'Iron 100',     desc: '100 gym lifts',               kind: 'total', activity: 'gym', amount: 100, icon: 'dumbbell' },
    { id: 'iron-200',    group: 'grind', name: 'Iron 200',     desc: '200 gym lifts',               kind: 'total', activity: 'gym', amount: 200, icon: 'shield' },
    { id: 'miles-25',    group: 'grind', name: 'First 25',     desc: 'Run 25 miles total',          kind: 'total', activity: 'run', amount: 25,  icon: 'shoe' },
    { id: 'miles-100',   group: 'grind', name: '100 Miles',    desc: 'Run 100 miles total',         kind: 'total', activity: 'run', amount: 100, icon: 'shoe' },
    { id: 'miles-250',   group: 'grind', name: 'Road Warrior', desc: 'Run 250 miles total',         kind: 'total', activity: 'run', amount: 250, icon: 'mountain' },
    { id: 'pages-250',   group: 'grind', name: 'Page Turner',  desc: 'Read 250 pages',              kind: 'total', activity: 'reading', amount: 250,  icon: 'book' },
    { id: 'bookworm',    group: 'grind', name: 'Bookworm',     desc: 'Read 1,000 pages',            kind: 'total', activity: 'reading', amount: 1000, icon: 'book' },
    { id: 'pages-5000',  group: 'grind', name: 'Library',      desc: 'Read 5,000 pages',            kind: 'total', activity: 'reading', amount: 5000, icon: 'trophy' },

    // Focus: long single sessions and the Timer
    { id: 'deep-work',   group: 'focus', name: 'Deep Work',    desc: 'One work session of 2+ hours', kind: 'session', minutes: 120, icon: 'target' },
    { id: 'marathon',    group: 'focus', name: 'Marathon',     desc: 'One work session of 4+ hours', kind: 'session', minutes: 240, icon: 'mountain' },
    { id: 'timer-10',    group: 'focus', name: 'Stopwatch',    desc: 'Log 10 sessions with the Timer', kind: 'timer', count: 10, icon: 'stopwatch' },

    // Habits: small wins
    { id: 'checks-10',   group: 'habits', name: 'Little Things', desc: 'Check off 10 small wins',   kind: 'checks', count: 10,  icon: 'check' },
    { id: 'checks-100',  group: 'habits', name: 'Routine',       desc: 'Check off 100 small wins',  kind: 'checks', count: 100, icon: 'leaf' },
    { id: 'checks-365',  group: 'habits', name: 'Disciplined',   desc: 'Check off 365 small wins',  kind: 'checks', count: 365, icon: 'shield' },
    { id: 'wins-max',    group: 'habits', name: 'Maxed Out',     desc: 'Hit the small-wins limit in a day', kind: 'winsMax', icon: 'star' },
  ],

  // The Timer tab offers every activity you track by time (that isn't hidden).
};

// Lets the automated tests (which run outside a browser) read this file.
if (typeof module !== 'undefined') module.exports = GRIND_CONFIG;
