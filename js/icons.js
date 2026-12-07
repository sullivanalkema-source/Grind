/* =====================================================================
   ICONS — small line drawings for each activity type.
   ---------------------------------------------------------------------
   Each icon is an SVG drawing (shapes described with numbers on a
   24×24 grid). In config.js, each activity picks one with `icon: 'name'`.
   To add one, draw it on a 24×24 grid (or copy one from a free icon set
   like Lucide) and paste its shapes here.
   ===================================================================== */

const GrindIcons = (function () {
  const shapes = {
    // Study: a lightbulb (ideas)
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2V16h5v-.2c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3z"/>',
    // Homework: a pencil
    pencil: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/><path d="M14.5 5.5l3 3"/>',
    // ACT Prep: a target (aiming for a score)
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    // Gym: a dumbbell
    dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    // Run: a running shoe
    shoe: '<path d="M3 16.5V12l3-1 2.5-4 3 1.5-1 2.5 4 2 6 1.5a2 2 0 0 1 1.5 2v1H3z"/><path d="M3 19.5h18.5"/><path d="M11 13l1-1.5M13.5 14l1-1.5"/>',
    // Reading: an open book
    book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/>',
    // Projects: code brackets
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15"/>',
    // Job shift: a briefcase
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M3 12.5h18"/>',
    // Practice: a whistle
    whistle: '<circle cx="9" cy="14" r="5.5"/><path d="M12.5 9.8L21 6.5V11l-6 2.2"/><circle cx="9" cy="14" r="1.5"/>',
    // --- Small wins ---
    bed: '<path d="M3 18V6M3 14h18v4M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5"/><circle cx="7" cy="11" r="1.8"/>',
    broom: '<path d="M19 3l-7.5 7.5"/><path d="M11.5 10.5c-2 0-4 1-5.5 2.5L3 21l8-3c1.5-1.5 2.5-3.5 2.5-5.5z"/><path d="M7 17l2-2"/>',
    walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M11 21l2-6-2.5-2.5 1-5 3.5 3 3 1M10.5 7.5L7 10v3.5M13 15l3 6"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19c3-4 6-7 10-9"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    drop: '<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    apple: '<path d="M12 7.5c-2-1.5-6.5-1-6.5 4.5 0 4 2.5 8.5 4.5 8.5 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 4.5-4.5 4.5-8.5 0-5.5-4.5-6-6.5-4.5z"/><path d="M12 7.5c0-2 1-3.5 3-4"/>',
    pill: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
    // --- Extra choices for your own activities ---
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    heart: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/>',
    brush: '<path d="M20 4L11 13"/><path d="M11 13c-3 0-4.5 2-4.5 4S5 20 3 20c5 1.5 10-.5 10-4.5z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',

    // --- Badges, streak and timer ---
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><path d="M5 19h14"/>',
    flame: '<path d="M12 22c4 0 7-2.8 7-7 0-3.5-2.5-6-4-8.5-.5 2-1.5 3-3 3.5C12.5 7 11 4 8.5 2 8.8 5.5 5 8.5 5 15c0 4.2 3 7 7 7z"/><path d="M12 22c-1.7 0-3-1.3-3-3.2 0-1.8 1.4-2.8 3-4.8 1.6 2 3 3 3 4.8 0 1.9-1.3 3.2-3 3.2z"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M9 15l2 2 4-4"/>',
    stopwatch: '<circle cx="12" cy="14" r="7.5"/><path d="M12 14V10.5M10 2.5h4M18.5 6.5l1.5-1.5"/>',
    rocket: '<path d="M12 2.5c3.5 2 5 5.5 5 9.5l-2 3H9l-2-3c0-4 1.5-7.5 5-9.5z"/><circle cx="12" cy="9.5" r="1.8"/><path d="M9 15l-2.5 3.5L9 18M15 15l2.5 3.5L15 18M10.5 18.5L12 21.5l1.5-3"/>',
    gem: '<path d="M6 3.5h12l3.5 5L12 21 2.5 8.5z"/><path d="M2.5 8.5h19M9 3.5l-1.5 5L12 21l4.5-12.5L15 3.5"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3 3 0 0 0 7 10.5M17 6h3v1.5a3 3 0 0 1-3 3M12 14v4M8 21h8M9.5 18h5"/>',
    shield: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    mountain: '<path d="M2.5 20l7-12 4 6.5 2.5-3.5 5.5 9z"/><path d="M8 10.5l1.5 1.5 1.5-1.5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',

    // Fallback for activities without an icon
    dot: '<circle cx="12" cy="12" r="4"/>',
  };

  // Returns the SVG markup for an activity's icon.
  function forActivity(activity) {
    const name = activity && activity.icon && shapes[activity.icon] ? activity.icon : 'dot';
    return '<svg class="act-icon" viewBox="0 0 24 24" aria-hidden="true">' + shapes[name] + '</svg>';
  }

  // A round colored badge with the icon inside, using the activity's color.
  function badge(activity) {
    const span = document.createElement('span');
    span.className = 'act-badge';
    span.style.setProperty('--act', (activity && activity.color) || '#888');
    span.innerHTML = forActivity(activity);
    return span;
  }

  // Any icon by name (used for badges, the streak flame and the timer).
  function named(name, className = 'act-icon') {
    return '<svg class="' + className + '" viewBox="0 0 24 24" aria-hidden="true">' + (shapes[name] || shapes.dot) + '</svg>';
  }

  return { forActivity, badge, named };
})();
