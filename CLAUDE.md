# Grind Score — notes for Claude

A personal productivity tracker (like Whoop's strain score, but for productivity). Single user, iPhone home-screen web app. No accounts, no backend.

## Working rules (from Sully)
- Sully is a complete beginner. Explain what you're doing and why in plain language; define any technical term in one sentence.
- Show a plan before writing code and wait for a go-ahead.
- Build in stages; after each stage, explain exactly how to open and test it, commit to git with a clear message, and wait for confirmation before moving on.
- If something is unclear or there's a better approach, say so BEFORE building.
- Keep code clean and heavily commented so Sully can learn from reading it.
- Ask before pushing, opening PRs, or touching anything outside this folder.

## Stages
1. Config, scoring logic, passing tests
2. Today screen: logging, score ring, edit/delete
3. Calendar screen with weekly scores
4. Stats screen + backup export/import
5. PWA: manifest, service worker, icons, offline
6. GitHub Pages + add to iPhone home screen (Sully has no GitHub account yet)

## Tech choices
- Plain HTML/CSS/JS, no framework, no build step. Hosted on GitHub Pages.
- Classic `<script>` tags (NOT ES modules) so files open by double-click. Each file exposes one global (`GRIND_CONFIG`, `GrindDates`, `GrindScoring`, ...) and also `module.exports` so Node can run the tests.
- Data in localStorage. Entries: `{ id, date: 'YYYY-MM-DD', type, amount, note }`. `amount` = minutes (time), miles (distance), 1 (session).
- Dates are local-time "date keys" (`YYYY-MM-DD` strings). Never use UTC or 24-hour math for days; use `GrindDates.addDays`.
- Scores are always recomputed from entries (never stored), so config changes re-score history.
- Fonts: Barlow Condensed (display: numbers, titles, buttons) + Barlow (body), bundled in fonts/ (Sully's pick).
- Activity icons in js/icons.js, chosen per activity in config (`icon`). Today ring has ticks, glowing tip dot, colored glow.
- Dark theme, one strong accent color, mobile-first, big thumb-sized tap targets, iPhone safe areas.

## Scoring rules (source of truth is js/config.js — never hard-code numbers elsewhere)
- Work (Study, Homework, ACT Prep): 20 pts/hour, by the minute. Gym: 20/session. Run: 10/mile (decimals OK). Reading: logged in PAGES, 3 pts per 5 pages (0.6/page), own category. Gym word is "lift". Hockey was removed 2026-12-07 at Sully's request. Sully says all point values are work in progress and will be tuned in config.js.
- Daily: raw = sum of points. If raw <= 100, score = raw; else score = 100 + (raw - 100) * 0.5. Nothing capped.
- Store/calculate exact values; round only for display.
- Weekly (Mon–Sun), finished week: average of best 6 daily scores; empty days = 0. Live (current) week: plain average of only the days with something logged so far, nothing dropped (Sully's change 2026-12-07; config `liveWeekOnlyLoggedDays`). Labeled "live".
- Calendar colors by ROUNDED score: 0 empty gray, 1–39 red, 40–69 orange, 70–99 green, 100+ accent with glow.

## Decisions made with Sully (2026-12-07)
- School days (settings schoolDays, default Mon–Fri; schoolTarget default 70): dayScore scales raw points by dailyThreshold/targetFor(date), so 70 pts = 100% on school days. offSchool = dates tapped "no school" on Today. Re-scores history like other settings.
- Streak = days in a row at 80%+ (config streakThreshold). Super streak = days at 100%+ (superStreakThreshold); streak badges use the super streak.
- Today never breaks a streak while in progress (counts from yesterday; today adds once it hits the threshold).
- Streak days and colors use the rounded score (79.6 counts as 80).
- Best week ever = finished weeks only.
- Weeks entirely before the first-ever log show "–", not 0%.
- Ring stays full past 200%; the number keeps climbing.
- Today screen does NOT show the weekly score (Sully removed it); weekly lives on Calendar and Stats. Main button reads "Log an activity".
- Log form date defaults to the day being viewed.
- Extras: "Last backup N days ago" in Settings (red after 7 days); warn that iOS home-screen app storage is separate from Safari's.

## Extra features (added before Stage 6, Sully's picks)
- Tabs (5, the iPhone max), left to right: Timer, Calendar, Today (center, default), Stats, Badges.
- Study timer: its own Timer tab (js/timer.js; one ring lap = 1 hour); Today shows a banner while it runs. Stop logs and jumps to Today. Saved saved as { type, startedAt } in localStorage key grindscore.timer; logs minutes on the start date. Timer offers every visible 'time' activity.
- Badges: 47 in 7 color groups (config badgeGroups: Big days, Streaks, Week averages, Consistency, Grind totals, Focus, Habits). Defined in config `badges` (kinds: dayScore, streak, weekScore, hours, total, logs); computed by scoring.badges() with earned dates. Shown on the Badges tab (js/badges.js) with progress bars; toast on unlock.
- Monday recap card on Today (Mon–Wed, dismissible per week).
- 100% celebration (ring pulse + sparks + banner) when today crosses 100 after a save.
- Streak flame pill under the ring on Today.

## Planned after Stage 6
- Difficulty (Settings): Easy x1.5 / Normal / Hard x0.75 / Beast x0.5 / Custom (typed per activity). Each entry saves `rate` at log time, so changes never rewrite past days; entries without rate use config points.
- Small wins on by default: Make bed, Clean room, Up before 7 AM. Others have defaultOff (settings.shown turns them on). Small wins: unit 'check', category 'life', one tap on Today, all capped at smallWinsCap (10%, editable). Not scaled by difficulty. Small wins count toward the score but are left OUT of the Stats "Points by activity" donut (Sully 2026-12-09). On Today, the Small wins tile sits directly below Today's log.
- Add your own (Settings): saved in data.settings.customActivities (id c_xxx); removing archives it so history keeps points. Hidden activities leave the log form/Timer but still score.
- Log form: activity buttons 3 across (two rows of 3); 4 quick times (30m, 1h, 1h30, 2h), a big Custom button that opens alarm-clock wheels (hours 0–12, minutes 0–59); note is a small "+ Add a note" link. Sully declined rest day, focus mode, plan tomorrow (2026-12-07).
- Projects (Sully 2026-12-11): optional label on a log. The project box (chips + "+ New") appears inline under the activity buttons ONLY when the Projects activity is tapped (config `projects: true`); other activities never get a project. Saved in settings.projects [{id p_xxx, name, archived}]; entry.project = id. Never changes scoring. Stats "Projects" card under the pie: one segmented bar by share of project points, follows the pie's range, hidden when none, top 4 + Other past 5. Settings > Projects: rename / archive (archived hides from picker, keeps history). Timer doesn't pick projects (yet).
- Built-in 6 (Sully 2026-12-11): Study, Homework, Gym, Run, Reading, Projects. ACT Prep, Job shift, Practice are defaultOff extras (switch on in Settings > Activities; history keeps points). Stats Totals hides a category whose activities are all off unless it has logged hours.
- Settings gear sits top-right on every tab (#settings-btn, .corner-gear in #app); headers leave 56px for it.
- Friends tab (add by username, see friends' daily score): needs accounts + a free backend (e.g. Supabase). Sully chose this as version 2. Tab bar is full, so Friends needs a slot (e.g. fold Badges into Stats or Timer into Today).

## Offline / PWA (Stage 5)
- sw.js caches every app file (stale-while-revalidate). **Bump `VERSION` in sw.js whenever any app file changes**, and add new files to its FILES list.
- Icons are generated from icons/icon.svg (PNG sizes 180/192/512 + maskable 512 + favicon 32).
- iPhone Safari (not installed) shows an install tip; home-screen app storage is separate from Safari's.

## Tests
- `node tests/scoring.test.js`, or open `tests/index.html` in a browser.
- Run them after any change to config.js, dates.js or scoring.js.
