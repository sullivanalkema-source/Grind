/* =====================================================================
   GRIND SCORE — CONFIG FILE
   ---------------------------------------------------------------------
   Every scoring number in the app lives in this one file.
   Change a number here and the whole app (today's score, weekly scores,
   calendar colors, stats) updates to match. No other file hard-codes
   these numbers.

   Note: scores are re-calculated from what you logged every time the
   app opens. So if you change a value here, your PAST days get
   re-scored with the new value too.
   ===================================================================== */

const GRIND_CONFIG = {

  /* ---------------- Daily score ---------------- */

  // Points that equal a "full" day. 100 points = 100%.
  dailyThreshold: 100,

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
  streakThreshold: 100,


  /* ---------------- Categories ----------------
     Categories group activity types together for the breakdown line
     under the ring, e.g. "Work 60 · Gym 20 · Run 20".
     Study, Homework and ACT Prep all roll up into "Work".            */
  categories: [
    { id: 'work',   label: 'Work' },
    { id: 'gym',    label: 'Gym' },
    { id: 'run',    label: 'Run' },
    { id: 'reading', label: 'Reading' },
  ],


  /* ---------------- Activity types ----------------
     Each activity you can log. To add a new one, copy a line and edit it.

     unit tells the app how you enter the amount:
       'time'     -> you enter hours/minutes; `points` = points per HOUR
                     (calculated by the minute, so 90 min = 1.5 hours)
       'distance' -> you enter miles (decimals OK); `points` = points per MILE
       'session'  -> one tap, no amount; `points` = points per session
       'count'    -> you enter a whole number (like pages); `points` = points per ONE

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
    { id: 'study',    label: 'Study',       category: 'work',   unit: 'time',     points: 20, color: '#1fb6ff', icon: 'bulb' }, // 20 points per hour
    { id: 'homework', label: 'Homework',    category: 'work',   unit: 'time',     points: 20, color: '#8b5cf6', icon: 'pencil' }, // 20 points per hour
    { id: 'act',      label: 'ACT Prep',    category: 'work',   unit: 'time',     points: 20, color: '#f472b6', icon: 'target' }, // 20 points per hour
    { id: 'gym',      label: 'Gym',         category: 'gym',    unit: 'session',  points: 20, word: 'lift', color: '#ff7a45', icon: 'dumbbell' },    // 20 points per gym session
    { id: 'run',      label: 'Run',         category: 'run',    unit: 'distance', points: 10, color: '#3ee08a', icon: 'shoe' }, // 10 points per mile
    { id: 'reading',  label: 'Reading',     category: 'reading', unit: 'count',   points: 3 / 5, word: 'page', color: '#ffd23f', icon: 'book' }, // 3 points per 5 pages (0.6 per page)
  ],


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
  quickTimes: [30, 60, 90, 120, 180],


  /* ---------------- Stats pie chart time ranges ----------------
     The choices in the dropdown above the pie chart.
     days = how many days back, counting today. null = all time. */
  pieRanges: [
    { label: 'Last week',     days: 7 },
    { label: 'Last month',    days: 30 },
    { label: 'Last 3 months', days: 90 },
    { label: 'All time',      days: null },
  ],
};

// Lets the automated tests (which run outside a browser) read this file.
if (typeof module !== 'undefined') module.exports = GRIND_CONFIG;
