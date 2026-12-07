# Grind Score

A personal productivity score, Whoop-style. Log work, gym, runs and hockey games; get a daily %, a weekly %, and a calendar of your history.

## Changing the scoring
Everything lives in `js/config.js`. Each number has a plain-English comment next to it.

## Running the tests
- **Easiest:** open `tests/index.html` in any browser. Green = all good.
- **Terminal:** `node tests/scoring.test.js`

## Files
| File | What it does |
|---|---|
| `js/config.js` | Every scoring number, activity type and color threshold |
| `js/dates.js` | Local-time date helpers (weeks start Monday) |
| `js/scoring.js` | All the math: daily, weekly, streaks, records, input checks |
| `tests/` | Automated tests for the math |
| `CLAUDE.md` | Project rules for future Claude sessions |
