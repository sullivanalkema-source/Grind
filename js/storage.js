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
       lastBackup: '2026-12-07T...' or null,
       settings: { difficulty, customPoints, customActivities, hidden, shown, smallWinsCap, theme }
     }
   Each entry also saves `rate`: what one hour/mile/lift/page was worth
   when you logged it, so changing difficulty never rewrites the past.
   ===================================================================== */

const GrindStorage = (function () {

  const KEY = 'grindscore.v1';

  // If localStorage is blocked (some private-browsing modes), we fall
  // back to keeping data in memory so the app still works for the visit.
  let memoryCopy = null;
  let available = true;

  function emptyData() {
    return { version: 1, entries: [], lastBackup: null, settings: emptySettings() };
  }

  function emptySettings() {
    return { difficulty: GRIND_CONFIG.defaultDifficulty, customPoints: {}, customActivities: [], hidden: [], shown: [], smallWinsCap: null, theme: GRIND_CONFIG.defaultTheme,
             schoolDays: GRIND_CONFIG.defaultSchoolDays.slice(), schoolTarget: GRIND_CONFIG.defaultSchoolTarget, offSchool: [], projects: [] };
  }

  // Keeps only settings that make sense (a broken backup can't break the app).
  function normalizeSettings(raw) {
    const clean = emptySettings();
    if (!raw || typeof raw !== 'object') return clean;
    const levels = GRIND_CONFIG.difficulties.map(d => d.id).concat(['custom']);
    if (levels.includes(raw.difficulty)) clean.difficulty = raw.difficulty;
    if (raw.customPoints && typeof raw.customPoints === 'object') {
      Object.entries(raw.customPoints).forEach(([k, v]) => { if (typeof v === 'number' && Number.isFinite(v) && v >= 0) clean.customPoints[k] = v; });
    }
    if (Array.isArray(raw.customActivities)) {
      clean.customActivities = raw.customActivities.filter(a =>
        a && typeof a.id === 'string' && typeof a.label === 'string' &&
        ['time', 'session', 'count', 'check'].includes(a.unit) && typeof a.points === 'number');
    }
    if (Array.isArray(raw.hidden)) clean.hidden = raw.hidden.filter(x => typeof x === 'string');
    if (Array.isArray(raw.shown)) clean.shown = raw.shown.filter(x => typeof x === 'string');
    if (typeof raw.smallWinsCap === 'number' && raw.smallWinsCap >= 0) clean.smallWinsCap = raw.smallWinsCap;
    if (GRIND_CONFIG.themes.some(t => t.id === raw.theme)) clean.theme = raw.theme;
    if (Array.isArray(raw.schoolDays)) clean.schoolDays = [...new Set(raw.schoolDays.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))];
    if (typeof raw.schoolTarget === 'number' && raw.schoolTarget >= 10 && raw.schoolTarget <= 200) clean.schoolTarget = raw.schoolTarget;
    if (Array.isArray(raw.offSchool)) clean.offSchool = raw.offSchool.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-400);
    // Projects: [{ id: 'p_xxxx', name: 'Science fair', archived: false }]
    if (Array.isArray(raw.projects)) {
      clean.projects = raw.projects
        .filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim())
        .map(p => ({ id: p.id, name: p.name.trim().slice(0, 30), archived: !!p.archived }));
    }
    return clean;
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
    GrindScoring.setProfile(memoryCopy.settings); // scoring needs your difficulty etc.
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
    clean.settings = normalizeSettings(data && data.settings);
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
    const entry = {
      id: newId(), date: fields.date, type: fields.type, amount: fields.amount, note: fields.note || '',
      project: fields.project || undefined, // optional project id (left off when you skip it)
      rate: GrindScoring.rateFor(fields.type), // locked in at today's difficulty
      createdAt: new Date().toISOString(),
    };
    load().entries.push(entry);
    save();
    return entry;
  }

  function updateEntry(id, fields) {
    const entry = load().entries.find(e => e.id === id);
    if (!entry) return null;
    // Changing the type means a new rate; just fixing the amount keeps the old one.
    if (fields.type !== entry.type) entry.rate = GrindScoring.rateFor(fields.type);
    Object.assign(entry, { date: fields.date, type: fields.type, amount: fields.amount, note: fields.note || '' });
    if (fields.project) entry.project = fields.project;
    else delete entry.project; // you cleared the project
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
      settings: data.settings,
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
    GrindScoring.setProfile(data.settings);
    save();
  }

  // Deletes everything (entries and settings).
  function resetAll() {
    memoryCopy = emptyData();
    GrindScoring.setProfile(memoryCopy.settings);
    save();
  }

  /* ---------------- Settings ---------------- */
  function settings() {
    return load().settings;
  }
  // Changes some settings, e.g. updateSettings({ difficulty: 'hard' }).
  function updateSettings(patch) {
    const data = load();
    data.settings = normalizeSettings(Object.assign({}, data.settings, patch));
    GrindScoring.setProfile(data.settings);
    save();
    return data.settings;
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

  /* ---------------- Projects ----------------
     Optional labels you can put on a log ("Science fair", "ACT book").
     They live in settings.projects; each log stores just the id.     */

  function projects() {
    return settings().projects;
  }

  // Adds a project by name and returns it. If one with the same name
  // already exists (any capitals), that one is returned instead, and
  // brought back if it was archived. So you can't make duplicates.
  function addProject(name) {
    const clean = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!clean) return null;
    const list = projects();
    const same = list.find(p => p.name.toLowerCase() === clean.toLowerCase());
    if (same) {
      if (same.archived) updateSettings({ projects: list.map(p => p.id === same.id ? Object.assign({}, p, { archived: false }) : p) });
      return projects().find(p => p.id === same.id);
    }
    const project = { id: 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: clean, archived: false };
    updateSettings({ projects: list.concat([project]) });
    return project;
  }

  // Changes one project, e.g. updateProject(id, { name: 'New name' }) or { archived: true }.
  function updateProject(id, patch) {
    updateSettings({ projects: projects().map(p => p.id === id ? Object.assign({}, p, patch) : p) });
  }

  // True if data is actually being saved to the device.
  function isAvailable() {
    load();
    return available;
  }

  return {
    load, save, entries, addEntry, updateEntry, deleteEntry, isAvailable, normalize, emptyData, KEY,
    settings, updateSettings, projects, addProject, updateProject,
    exportText, markBackedUp, parseBackup, replaceAll, resetAll, getTimer, setTimer,
  };
})();
