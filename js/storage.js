/* =====================================================================
   STORAGE — saving and loading your data on this device.
   ---------------------------------------------------------------------
   Everything is kept in localStorage: a small storage box the browser
   gives each website, which stays on your phone between visits.
   It only holds text, so we turn our data into JSON (a standard text
   format for data) when saving, and back into objects when loading.

   What's saved:
     {
       version: 1,                 // lets future versions upgrade old data
       entries: [ ...every activity you've logged... ],
       lastBackup: '2026-12-07T...' or null
     }
   ===================================================================== */

const GrindStorage = (function () {

  const KEY = 'grindscore.v1';

  // If localStorage is blocked (some private-browsing modes), we fall
  // back to keeping data in memory so the app still works for the visit.
  let memoryCopy = null;
  let available = true;

  function emptyData() {
    return { version: 1, entries: [], lastBackup: null };
  }

  // Reads all data. Never crashes: bad or missing data gives an empty start.
  function load() {
    if (memoryCopy) return memoryCopy;
    try {
      const text = localStorage.getItem(KEY);
      memoryCopy = text ? normalize(JSON.parse(text)) : emptyData();
    } catch (err) {
      available = false;
      memoryCopy = emptyData();
    }
    return memoryCopy;
  }

  // Makes sure loaded data has the right shape, dropping anything broken.
  function normalize(data) {
    const clean = emptyData();
    if (data && Array.isArray(data.entries)) {
      clean.entries = data.entries.filter(e =>
        e && typeof e.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.type === 'string'
      );
    }
    if (data && typeof data.lastBackup === 'string') clean.lastBackup = data.lastBackup;
    return clean;
  }

  // Writes all data back to the device.
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(memoryCopy));
    } catch (err) {
      available = false;
    }
  }

  // A random id so each entry can be found again for edit/delete.
  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function entries() {
    return load().entries;
  }

  function addEntry(fields) {
    const entry = { id: newId(), date: fields.date, type: fields.type, amount: fields.amount, note: fields.note || '', createdAt: new Date().toISOString() };
    load().entries.push(entry);
    save();
    return entry;
  }

  function updateEntry(id, fields) {
    const entry = load().entries.find(e => e.id === id);
    if (!entry) return null;
    Object.assign(entry, { date: fields.date, type: fields.type, amount: fields.amount, note: fields.note || '' });
    save();
    return entry;
  }

  function deleteEntry(id) {
    const data = load();
    data.entries = data.entries.filter(e => e.id !== id);
    save();
  }

  /* ---------------- Backups ---------------- */

  // Everything, as a JSON text file's contents.
  function exportText() {
    const data = load();
    return JSON.stringify({
      app: 'grind-score',
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: data.entries,
    }, null, 2);
  }

  // Remembers when the last backup was made (shown in Settings).
  function markBackedUp() {
    load().lastBackup = new Date().toISOString();
    save();
  }

  // Reads a backup file's text. Returns { data } or { error }.
  // Doesn't change anything yet: call replaceAll(data) to actually restore.
  function parseBackup(text) {
    let parsed;
    try { parsed = JSON.parse(text); }
    catch (err) { return { error: 'That file isn\'t a Grind Score backup (it couldn\'t be read).' }; }
    if (!parsed || parsed.app !== 'grind-score' || !Array.isArray(parsed.entries)) {
      return { error: 'That file isn\'t a Grind Score backup.' };
    }
    const data = normalize(parsed);
    data.lastBackup = load().lastBackup; // keep this device's backup date
    return { data };
  }

  // Swaps ALL current data for new data (used by import).
  function replaceAll(data) {
    memoryCopy = data;
    save();
  }

  // Deletes everything.
  function resetAll() {
    memoryCopy = emptyData();
    save();
  }

  /* ---------------- Study timer ----------------
     A running timer is just { type, startedAt } saved on the phone, so
     it keeps counting even if you close the app.                    */
  const TIMER_KEY = 'grindscore.timer';
  function getTimer() {
    try { return JSON.parse(localStorage.getItem(TIMER_KEY)); } catch (e) { return null; }
  }
  function setTimer(timer) {
    try {
      if (timer) localStorage.setItem(TIMER_KEY, JSON.stringify(timer));
      else localStorage.removeItem(TIMER_KEY);
    } catch (e) {}
  }

  // True if data is actually being saved to the device.
  function isAvailable() {
    load();
    return available;
  }

  return {
    load, save, entries, addEntry, updateEntry, deleteEntry, isAvailable, normalize, emptyData, KEY,
    exportText, markBackedUp, parseBackup, replaceAll, resetAll, getTimer, setTimer,
  };
})();
