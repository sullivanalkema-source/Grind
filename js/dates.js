/* =====================================================================
   DATES — helpers for working with days in YOUR local time zone.
   ---------------------------------------------------------------------
   Every day in the app is stored as a "date key": a short text label
   like "2026-12-07" (year-month-day). Using plain text instead of full
   timestamps means a day always runs midnight to midnight wherever
   your phone thinks you are, and two dates can be compared just by
   comparing the text ("2026-12-06" < "2026-12-07").
   ===================================================================== */

const GrindDates = (function () {

  // Pads a number to 2 digits: 7 -> "07".
  function pad(n) {
    return String(n).padStart(2, '0');
  }

  // Turns a JavaScript Date into a date key, using local time.
  function toKey(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  // Turns a date key back into a Date (midnight, local time).
  function fromKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  // Today's date key, right now, in local time.
  function todayKey() {
    return toKey(new Date());
  }

  // Moves a date key forward (or backward, with a negative n) by n days.
  // Uses the calendar date, not "n × 24 hours", so daylight-saving
  // changes can never skip or repeat a day.
  function addDays(key, n) {
    const date = fromKey(key);
    date.setDate(date.getDate() + n);
    return toKey(date);
  }

  // The Monday that starts the week containing this day.
  // JavaScript numbers days Sunday=0 ... Saturday=6, so we shift it
  // to Monday=0 ... Sunday=6 first.
  function mondayOf(key) {
    const dayIndex = (fromKey(key).getDay() + 6) % 7;
    return addDays(key, -dayIndex);
  }

  // The 7 date keys of a week, Monday through Sunday.
  function weekDays(mondayKey) {
    const days = [];
    for (let i = 0; i < 7; i++) days.push(addDays(mondayKey, i));
    return days;
  }

  // A short readable label: "Mon, Dec 7".
  function label(key) {
    return fromKey(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }

  return { toKey, fromKey, todayKey, addDays, mondayOf, weekDays, label };
})();

// Lets the automated tests read this file.
if (typeof module !== 'undefined') module.exports = GrindDates;
