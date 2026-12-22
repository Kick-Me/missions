/* Missions Wall - touchscreen kiosk app. No build step, no internet required. */
(function () {
  'use strict';

  var D = window.MISSIONS_DATA, M = window.WORLD_MAP;
  var errBox = document.getElementById('error');
  var started = false;
  function fail(msg) { errBox.hidden = false; errBox.textContent = msg; }
  window.addEventListener('error', function (e) {
    // once the wall is up and running, recover by itself instead of sitting on an error screen
    if (started) { setTimeout(function () { location.reload(); }, 20000); }
    fail('Something is wrong with the Missions Wall files.\n\n' + e.message + '\n' + (e.filename || '').split('/').slice(-2).join('/') + ' line ' + e.lineno +
      '\n\nIf you just edited data/missionaries.js, check for a missing comma or quotation mark near that line.');
  });
  if (!D || !M) { fail(D ? 'Couldn\u2019t load data/world-map.js. Make sure the whole Missions Wall folder was copied.' : 'Couldn\u2019t load data/missionaries.js.\n\nIf you just edited it, check for a missing comma or quotation mark.'); return; }

  // A list from the data files. A missing list is empty, blank entries are dropped, and a
  // single line typed without its [ ] still counts, so a small typing slip never breaks a screen.
  function arr(v) { return Array.isArray(v) ? v.filter(function (x) { return x != null; }) : (typeof v === 'string' && v.trim() ? [v] : []); }
  var C = D.church || {};
  // With a touchscreen the wall says "touch"; with a mouse and keyboard it says "click".
  var TOUCH = (navigator.maxTouchPoints || 0) > 0;
  var people = arr(D.missionaries).filter(function (m) { return m && m.id && m.name; });
  var byId = {};
  people.forEach(function (m) {
    m.id = String(m.id); m.name = String(m.name);
    // two missionaries given the same id by mistake would otherwise share one profile
    if (byId[m.id]) { var n = 2; while (byId[m.id + '-' + n]) n++; m.id = m.id + '-' + n; }
    byId[m.id] = m;
  });
  // does the church have a real home spot? (0,0 is what an empty box saves, not a place)
  function homeOk() { return hasPlace({ lat: C.homeLat, lon: C.homeLon }); }
  // does this missionary have a real spot on the map?
  function hasPlace(m) { return m.lat != null && m.lon != null && m.lat !== '' && m.lon !== '' && isFinite(+m.lat) && isFinite(+m.lon) && (+m.lat !== 0 || +m.lon !== 0); }
  // gets a pin: they have a spot, and they are fine with it being shown
  function onMap(m) { return shows(m, 'place') && hasPlace(m); }

  var REGIONS = ['Africa', 'Asia Pacific', 'Eurasia', 'Europe', 'Latin America & Caribbean', 'Northern Asia', 'International Ministries', 'U.S. Missions'];
  // lon/lat boxes [west, south, east, north] used by the map's region buttons
  var BOXES = {
    'Africa': [-20, -36, 53, 38], 'Asia Pacific': [92, -48, 180, 24], 'Eurasia': [25, 5, 95, 56], 'Europe': [-25, 35, 45, 71],
    'Latin America & Caribbean': [-118, -56, -33, 33], 'Northern Asia': [73, 18, 146, 54], 'U.S. Missions': [-128, 23, -65, 51]
  };
  var ALIASES = { 'United States': 'United States of America', 'USA': 'United States of America', 'Czech Republic': 'Czechia', 'DR Congo': 'Dem. Rep. Congo', 'Dominican Republic': 'Dominican Rep.', 'Ivory Coast': "Côte d'Ivoire", 'Bosnia': 'Bosnia and Herz.', 'North Macedonia': 'Macedonia', 'Eswatini': 'eSwatini', 'South Sudan': 'S. Sudan' };

  var ICONS = {
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M2.8 20c.4-3.6 2.9-5.6 6.2-5.6s5.8 2 6.2 5.6"/><circle cx="17" cy="9" r="2.5"/><path d="M17.5 14.4c2.2.4 3.5 2.2 3.8 4.6"/>',
    pray: '<path d="M12 21C6 16.5 3 13.2 3 9.3 3 6.6 5 4.8 7.3 4.8c1.9 0 3.6 1 4.7 2.9 1.1-1.9 2.8-2.9 4.7-2.9C19 4.8 21 6.6 21 9.3c0 3.9-3 7.2-9 11.7z"/>',
    give: '<path d="M4 10h16v10H4zM2.5 6.5h19V10h-19zM12 6.5V20M12 6.5C10 2.5 6 3.5 7.5 6.5M12 6.5c2-4 6-3 4.5 0"/>',
    book: '<path d="M4 5.5C6.5 4 9.5 4 12 5.8c2.5-1.8 5.5-1.8 8-.3V19c-2.5-1.5-5.5-1.5-8 .3-2.5-1.8-5.5-1.8-8-.3zM12 5.8V19.3"/>',
    plane: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
    camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    star: '<path d="M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/>',
    flag: '<path d="M5 21V4M5 4.5c4-2 6 2 10 0 1.5-.7 3-.7 4 0v9c-1-.7-2.5-.7-4 0-4 2-6-2-10 0"/>',
    note: '<path d="M4 6h16v12H4zM4 7l8 6 8-6"/>',
    person: '<circle cx="12" cy="4.5" r="2"/><path d="M4.5 8.5h15M12 8.5v6M8 21l4-6.5L16 21"/>',
    text: '<path d="M3 19L8.5 5l5.5 14M5 14.5h7M15 19l3.5-8.5L22 19M16.2 16.5h4.6"/>',
    down: '<path d="M12 4v15M5.5 12.5L12 19l6.5-6.5"/>',
    calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/>',
    sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'
  };
  function icon(n) { return '<svg viewBox="0 0 24 24">' + ICONS[n] + '</svg>'; }

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  // an id made safe to put inside a [data-x="..."] selector (a quotation mark in an id must not break the welcome screen)
  function cssId(id) { return String(id).replace(/["\\]/g, '\\$&'); }
  // A protected ("sensitive") missionary has everything hidden by default, but THEIR OWN word comes first:
  // whatever they have said is fine to show is listed in "allow" (photo, place, organization, link, video,
  // birthdays, news, visit) and shows, even though the wall's own rule would hide it.
  function shows(m, what) { return !m.sensitive || arr(m.allow).indexOf(what) >= 0; }
  function store(k, v) {
    try { if (v === undefined) return JSON.parse(localStorage.getItem('mw.' + k)); localStorage.setItem('mw.' + k, JSON.stringify(v)); } catch (e) { }
    return null;
  }
  function initials(name) {
    var w = String(name).replace(/&|\b(and|the|family|dr|rev|pastor|mr|mrs|ms)\b\.?/gi, ' ').replace(/[^A-Za-z\u00c0-\u024f\s]/g, '').trim().split(/\s+/).filter(Boolean);
    if (!w.length) return '?';
    return (w.length > 1 ? w[0][0] + w[w.length - 1][0] : w[0][0]).toUpperCase();
  }
  function hue(s) { s = String(s); var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) % 360; return x; }
  // a made-up sample missionary ("sample: true") wears a Sample band wherever their picture shows,
  // so nobody mistakes them for a real family
  function avatar(m) {
    var bg = 'background:hsl(' + hue(m.id) + ' 38% 36%)', tag = m.sample ? '<span class="stag">Sample</span>' : '';
    // a protected worker shows a shield instead of a photo, unless they said their photo is fine ("allow")
    if (m.sensitive && !(shows(m, 'photo') && m.photo)) return '<div class="avatar" style="' + bg + '">' + icon('shield') + tag + '</div>';
    var img = m.photo ? '<img src="' + esc(m.photo) + '" alt="" onerror="this.remove()">' : '';
    return '<div class="avatar" style="' + bg + '">' + esc(initials(m.name)) + img + tag + '</div>';
  }
  function where(m) {
    if (!shows(m, 'place')) return 'Sensitive region' + (m.region ? ' · ' + m.region : '');
    return [m.city, m.type === 'us' && m.city ? '' : m.country].filter(Boolean).join(', ') || m.region || '';
  }
  // the church logo, the line under it, and the number of countries: the same on every screen that shows them
  function logoHtml(alt) { return C.logo ? '<div class="logo' + (C.logoPlaque ? ' plaque' : '') + '"><img src="' + esc(C.logo) + '" alt="' + esc(alt || '') + '" onerror="this.parentNode.remove()"></div>' : ''; }
  // the wall's name with the church's in front ("Your Church · Missions Wall"), unless the wall's name
  // already says it ("Grace Missions Wall" for Grace Church)
  function fullName() {
    var t = C.tagline || 'Missions Wall', base = String(C.name || '').replace(/\s+church$/i, '').trim();
    return !base || t.toLowerCase().indexOf(base.toLowerCase()) >= 0 ? t : C.name + ' \u00b7 ' + t;
  }
  function brandLine() { return esc(C.logo ? (C.tagline || 'Missions') : fullName()); }
  function countryCount() { var c = {}; people.forEach(function (m) { if (shows(m, 'place') && m.country) c[m.country] = 1; }); return Object.keys(c).length; }
  // ---------- visiting soon ----------
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var visitCache = {}, visitDay = '';
  function visitInfo(m) { // a visit today or later; the notice comes off by itself the day after
    var now0 = new Date(), today = now0.getFullYear() + '-' + now0.getMonth() + '-' + now0.getDate(), ck = m.id + '|' + m.visitDate + '|' + !!m.sensitive;
    if (visitDay !== today) { visitCache = {}; visitDay = today; }
    if (!(ck in visitCache)) visitCache[ck] = visitCalc(m);
    return visitCache[ck];
  }
  function visitCalc(m) {
    var p = shows(m, 'visit') && /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(String(m.visitDate || ''));
    if (!p) return null;
    var d = new Date(+p[1], +p[2] - 1, +p[3]), now = new Date(), days = Math.round((d - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    if (isNaN(d.getTime()) || d.getMonth() !== +p[2] - 1 || days < 0) return null;
    return { days: days, when: days === 0 ? 'today' : days === 1 ? 'tomorrow' : DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate(), note: String(m.visitNote || '') };
  }
  function upcomingVisits() {
    return people.filter(visitInfo).sort(function (a, b) { return visitInfo(a).days - visitInfo(b).days; });
  }
  // "Visiting us today", "Visiting us tomorrow", "Visiting us on Sunday, December 6"
  function visitLine(v) { return 'Visiting us ' + (v.days > 1 ? 'on ' : '') + v.when; }
  // the missionary the pastor has chosen to feature, if any
  function featured() { var m = C.featured && byId[String(C.featured)]; return m || null; }

  function card(m) {
    var v = visitInfo(m);
    return '<button class="card" data-m="' + esc(m.id) + '">' + avatar(m) + '<div><h3>' + esc(m.name) + '</h3><div class="where">' + esc(where(m)) +
      '</div>' + (m.ministry ? '<div class="what">' + esc(m.ministry) + '</div>' : '') + (v ? '<div class="tag">' + esc(visitLine(v)) + '</div>' : '') + '</div></button>';
  }
  // the home version (C.web) is already on a phone or computer, so it gives a button to the page instead of a QR code
  function webBtn(url, label, sameSite) { return '<a class="btn gold" href="' + esc(url) + '" target="' + (sameSite ? '_top' : '_blank') + '" rel="noopener">' + esc(label) + '</a>'; }
  function qr(url) {
    try { var q = window.qrcode(0, 'M'); q.addData(url); q.make(); return '<div class="qr">' + q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) + '</div>'; }
    catch (e) { return ''; }
  }
  function prettyUrl(u) { return String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function prettyDate(mmdd) { var p = String(mmdd).split('-'); return MONTHS[+p[0] - 1] ? MONTHS[+p[0] - 1] + ' ' + (+p[1]) : mmdd; }
  function weekIndex() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 6048e5); }

  // ---------- verses: the next one on the list each time ----------
  function verseList() {
    var v = arr(D.verses).filter(function (x) { return x && x.text; });
    return v.length ? v : (C.verse ? [{ text: C.verse, ref: C.verseRef || '' }] : []);
  }
  // the wall puts a verse in quotation marks, so any inside it become single ones
  function verseText(v) { return '\u201c' + esc(String(v.text).replace(/\u201c/g, '\u2018').replace(/\u201d/g, '\u2019')) + '\u201d'; }
  var verseAt = Math.max(0, Math.floor(+store('verseAt') || 0));
  function nextVerse() {
    var v = verseList(); if (!v.length) return null;
    var x = v[verseAt % v.length]; verseAt = (verseAt + 1) % v.length; store('verseAt', verseAt);
    return x;
  }

  // ---------- newsletter updates (data/updates.js, written by the newsletter task) ----------
  var updatesBy = {}, allUpdates = [];
  arr((window.MISSIONS_UPDATES || {}).updates).forEach(function (u) {
    var m = u && byId[u.missionary];
    if (!m || !shows(m, 'news') || !u.title || !/^\d{4}-\d{2}-\d{2}$/.test(u.date || '')) return;
    (updatesBy[m.id] = updatesBy[m.id] || []).push(u); allUpdates.push(u);
  });
  function newest(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }
  allUpdates.sort(newest);
  for (var uk in updatesBy) updatesBy[uk].sort(newest);
  function longDate(d) { var p = d.split('-'); return MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; }
  function daysOld(d) { return (Date.now() - new Date(d + 'T12:00:00').getTime()) / 864e5; }
  // AG World Missions' prayer email, summarized (Pastor Chriss's ask, December 16, 2026). Kept up by the daily email
  // check in data/updates.js; it stops showing once it's two months old so the wall never shows a stale one.
  function agwm() {
    var a = (window.MISSIONS_UPDATES || {}).agwmPrayer;
    return a && a.title && a.date && daysOld(a.date) <= 60 && arr(a.prayer).length ? a : null;
  }
  function latest(m) { return (updatesBy[m.id] || [])[0]; }
  // prayer requests: the newest newsletter's, if it had any; otherwise the ones in missionaries.js
  function prayerFor(m) { var u = latest(m); return u && arr(u.prayer).length ? arr(u.prayer) : arr(m.prayer); }
  // when a missionary has no prayer requests yet, the Pray screen and prayer card still have something to pray
  var GENERAL_PRAYER = ['Strength, health, and rest for their whole family', 'Open hearts as they share the good news of Jesus', 'Wisdom and provision for the work God has given them'];
  function prayPoints(m) { var p = prayerFor(m); return p.length ? p : GENERAL_PRAYER; }
  function hasLetter(u) { return u && u.id && arr(u.letter).length > 0; }
  // photos the newsletter task saved with an update (only its own files in photos/updates/)
  function upPhotos(u) {
    return arr(u && u.photos).filter(function (p) { return /^photos\/updates\/[\w.-]+\.(jpe?g|png|webp)$/i.test(String(p.src || '')); }).slice(0, 4);
  }
  function photoStrip(u, cls, n) {
    var ph = upPhotos(u).slice(0, n || 4);
    return ph.length ? '<div class="' + cls + '">' + ph.map(function (p) { return '<figure><img src="' + esc(p.src) + '" alt="" onerror="this.parentNode.remove()">' + (p.caption ? '<figcaption>' + esc(p.caption) + '</figcaption>' : '') + '</figure>'; }).join('') + '</div>' : '';
  }
  function paras(u) { return arr(u.body).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join(''); }

  // ---------- birthdays ----------
  function bdayParts(b) { // {name, month, day} or null
    var p = b && /^\s*(\d{1,2})\s*[-\/]\s*(\d{1,2})\s*$/.exec(String(b.date || ''));
    if (!p || +p[1] < 1 || +p[1] > 12 || +p[2] < 1 || +p[2] > 31) return null;
    return { name: String(b.name || ''), month: +p[1], day: +p[2], date: pad2(+p[1]) + '-' + pad2(+p[2]) };
  }
  function birthdaysThisMonth() {
    var mm = new Date().getMonth() + 1, out = [];
    people.forEach(function (m) {
      if (!shows(m, 'birthdays')) return;
      arr(m.birthdays).forEach(function (b) { var p = bdayParts(b); if (p && p.month === mm) out.push({ m: m, name: p.name, date: p.date }); });
    });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function birthdaySoon(m) { // a birthday in the next 7 days, including across New Year
    if (!shows(m, 'birthdays')) return null;
    var now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), hit = null;
    arr(m.birthdays).forEach(function (b) {
      var p = bdayParts(b);
      if (!p) return;
      [now.getFullYear(), now.getFullYear() + 1].forEach(function (y) {
        var diff = Math.round((new Date(y, p.month - 1, p.day) - today) / 864e5);
        if (diff >= 0 && diff <= 7 && !hit) hit = p;
      });
    });
    return hit;
  }

  // prayer tally (kept on this screen's browser only)
  function plainObject(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  var prayed = plainObject(store('prayed'));
  function prayedTotal() { var t = 0; for (var k in prayed) t += +prayed[k] || 0; return t; }

  // ---------- router ----------
  var view = $('#view'), stack = [], current = null, cleanup = null;
  var TITLES = { home: '', map: 'Our Missionaries', people: 'Our Missionaries', pray: 'Pray', give: 'Give', programs: 'Missions Partners', involve: 'Get Involved' };

  function go(name, param, isBack) {
    if (cleanup) { cleanup(); cleanup = null; }
    var top = stack[stack.length - 1], fresh = !current;
    if (name === 'home') stack = [];
    // going to the page just behind this one ("Back to the Smiths" on their letter) counts as going back,
    // so moving between two pages never piles up Back steps
    else if (!isBack && top && top.name === name && top.param === param) { if (C.web) return back(); stack.pop(); }
    else if (!isBack && current) stack.push(current);
    current = { name: name, param: param };
    document.body.classList.toggle('is-home', name === 'home');
    document.body.classList.toggle('is-kids', name === 'kids');
    $('#bar-title').textContent = name === 'profile' ? '' : (TITLES[name] || '');
    $('#bar-church').textContent = name === 'home' ? '' : (C.name || '');
    view.innerHTML = screens[name](param);
    if (mounts[name]) cleanup = mounts[name](param) || null;
    if (name === 'home') fitVerse();
    remember(isBack || fresh);
  }
  // The home version (C.web) is on phones and computers that have a Back button (or swipe) of their own.
  // Each page is remembered in the browser's history, so Back goes to the page before instead of leaving.
  function remember(same) {
    if (!C.web) return;
    try { history[same ? 'replaceState' : 'pushState']({ mw: { at: current, stack: stack } }, ''); } catch (e) { }
  }
  function recall(st) { // show a remembered page again; false if there isn't one
    var w = st && st.mw, at = w && w.at;
    if (!at || !screens[at.name] || at.name === 'staff' || at.name === 'check') return false;
    stack = Array.isArray(w.stack) ? w.stack.slice() : [];
    go(at.name, at.param, true);
    return true;
  }
  if (C.web) window.addEventListener('popstate', function (e) { if (!recall(e.state)) go('home', undefined, true); });
  // a long verse gets a little smaller so the home screen still fits on one page
  function fitVerse() {
    var v = $('.home .verse'), h = $('.home'), hero = $('.hero');
    if (!v || !h) return;
    var tiles = [].slice.call(document.querySelectorAll('.home .tile'));
    var over = function () { // how many pixels too tall, all told
      var n = Math.max(0, h.scrollHeight - h.clientHeight - 1) + Math.max(0, hero.scrollHeight - hero.clientHeight - 1);
      tiles.forEach(function (t) { n += Math.max(0, t.scrollHeight - t.clientHeight - 1); });
      return n;
    };
    v.style.fontSize = '';
    if (a11y.big || !over()) return; // never shrink words for someone who asked for big text
    for (var k = 19; k >= 12 && over(); k--) v.style.fontSize = (1.3 * k / 20).toFixed(3) + 'rem'; // 95% down to 60%
    if (over()) v.style.fontSize = ''; // a smaller verse alone can't make it fit, so keep it easy to read
  }
  function refitVerse() { if (current && current.name === 'home') fitVerse(); }
  window.addEventListener('resize', refitVerse);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refitVerse); // text measures differently once the fonts load
  view.addEventListener('load', refitVerse, true); // the logo or a photo finishing loading
  // is the page just behind this one the kids' game? (a child who left it to meet a missionary gets a big
  // "Back to the game" button on that page)
  function fromGame() { var p = stack[stack.length - 1]; return !!p && p.name === 'kids' && !!current && current.name !== 'kids'; }
  function back() {
    if (C.web && stack.length && history.state && history.state.mw) { history.back(); return; } // the page before is the one behind it in the browser's history
    var p = stack.pop(); if (p) go(p.name, p.param, true); else go('home');
  }

  var screens = {}, mounts = {};

  // "More below" hint: shown whenever the current page has more content than fits
  var more = document.createElement('div');
  more.id = 'more'; more.textContent = '\u25be  More below. ' + (TOUCH ? 'Slide up.' : 'Scroll down.');
  function checkMore() {
    var sc = view.querySelector('.screen');
    more.classList.toggle('on', !!sc && sc.scrollHeight - sc.clientHeight - sc.scrollTop > 40);
    if (more.parentNode !== view) view.appendChild(more);
  }
  view.addEventListener('scroll', checkMore, true);
  window.addEventListener('resize', checkMore);
  new MutationObserver(function (list) {
    if (list.some(function (r) { return r.target !== more; })) setTimeout(checkMore, 50);
  }).observe(view, { childList: true, subtree: true });

  // The card under the numbers on the home screen. In order: anyone visiting in the next
  // three weeks, the missionary the pastor chose to feature, the newest newsletter, and
  // otherwise a missionary who changes each week.
  // "the Okafors" for "Daniel & Grace Okafor"; anyone else by their whole name
  function familyName(m) {
    var n = String(m.name || '').trim(), w = n.split(/\s+/), last = w[w.length - 1];
    if (!/&| and /i.test(n) || w.length < 4 || /^(de|del|la|le|van|von|da|di|du|dos|das)$/i.test(w[w.length - 2])) return n;
    return 'the ' + last + (/(s|x|z|ch|sh)$/i.test(last) ? 'es' : 's');
  }
  function homeCard(news, w) {
    var f = featured(), v = upcomingVisits()[0], vi = v && visitInfo(v), m, eyebrow, title, sub, cta = 'Meet them', isNew = false;
    if (vi && vi.days <= 21) { m = v; eyebrow = visitLine(vi); title = v.name; sub = vi.note || where(v); }
    else if (f) { m = f; eyebrow = C.featuredLabel || 'Featured missionary'; title = f.name; sub = where(f); }
    else if (news) {
      m = byId[news.missionary];
      var place = shows(m, 'place') ? shortPlace(m) : ''; // never name where a protected worker serves
      eyebrow = 'Letter from ' + familyName(m) + (place ? ' in ' + place : '');
      title = news.title; sub = arr(news.body)[0] || ''; cta = 'Read their story'; isNew = daysOld(news.date) <= 7;
    }
    else if (w) { m = w; eyebrow = 'Missionary of the week'; title = w.name; sub = where(w); }
    else return '';
    return '<button class="panel week" data-m="' + esc(m.id) + '">' + avatar(m) + '<div class="wk">' +
      '<div class="eyebrow">' + (isNew ? '<span class="newpill">New</span>' : '') + esc(eyebrow) + '</div><h3>' + esc(title) + '</h3>' +
      (sub ? '<div class="muted teaser">' + esc(sub) + '</div>' : '') + '<span class="cta">' + cta + ' \u203a</span></div></button>';
  }

  // ---------- home ----------
  screens.home = function () {
    if (!C.name) {
      return '<div class="screen"><div class="sent"><h2>Welcome to Missions Wall</h2><p class="big">This wall hasn\u2019t been set up for a church yet. Plug in a keyboard, open the editor, and enter your church\u2019s name, logo, colors, and missionaries. The starting staff PIN is 0000.</p>' +
        '<div class="row" style="justify-content:center"><button class="btn gold" data-act="staffedit">Open the editor</button></div></div></div>';
    }
    var w = people.length ? people[weekIndex() % people.length] : null;
    var news = allUpdates[0] && daysOld(allUpdates[0].date) <= 60 ? allUpdates[0] : null;
    var tiles = [
      ['map', 'globe', 'Our Missionaries', 'Meet the families we support. Find them on the map or browse the list.', 'big wide'],
      ['pray', 'pray', 'Pray', 'Pray for a missionary right now', ''],
      ['give', 'give', 'Give', 'How your giving reaches the nations', ''],
      ['programs', 'book', 'Missions Partners', 'For kids, students, and adults', ''],
      ['story', 'flag', 'Our Story', 'What God is doing through ' + esc(C.name || 'our church'), ''],
      ['involve', 'plane', 'Get Involved', 'Pray. Give. Go. Host.', ''],
      ['kids', 'star', 'Kids Corner', 'Play the missions game', 'kid']
    ];
    var vs = nextVerse();
    return '<div class="screen home"><section class="hero">' +
      logoHtml(C.name) + '<div class="eyebrow">' + brandLine() + '</div>' +
      '<h2>So that <em>all</em> may hear.</h2>' +
      (vs ? '<p class="verse">' + verseText(vs) + '<cite>' + esc(vs.ref || '') + '</cite></p>' : '') +
      '<div class="stats"><div class="stat"><b>' + people.length + '</b><span>Missionaries</span></div>' +
      '<div class="stat"><b>' + countryCount() + '</b><span>Countries</span></div>' +
      (C.web ? '' : '<div class="stat"><b id="tally">' + prayedTotal() + '</b><span>Prayers offered here</span></div>') + '</div>' +   // at home the count would only be this one browser's
      (C.showSampleNotice ? '<div class="sample">Some missionaries here are made-up samples until everyone\u2019s details are in.</div>' : '') +
      homeCard(news, w) +
      '</section><section class="tiles">' + tiles.map(function (t) {
        var mascot = t[0] === 'kids' && (D.kids || {}).mascot;
        return '<button class="tile ' + t[4] + (mascot ? ' has-mascot' : '') + '" data-go="' + t[0] + '">' + (mascot ? '<img class="mascot" src="' + esc(mascot) + '" alt="" onerror="this.remove()">' : '<span class="ico">' + icon(t[1]) + '</span>') + '<h3>' + t[2] + '</h3><p>' + t[3] + '</p></button>';
      }).join('') + '</section></div>';
  };

  // ---------- missionaries: one section, two views ----------
  // the place buttons name places, so the U.S. group reads "United States" beside Africa, Europe and the rest
  function placeLabel(r) { return r === 'U.S. Missions' ? 'United States' : r; }
  function viewSwitch(on) {
    return '<span class="seg"><button data-view="map" class="' + (on === 'map' ? 'on' : '') + '">Map</button><button data-view="people" class="' + (on === 'people' ? 'on' : '') + '">List</button></span>';
  }

  var listFilter = 'All';
  screens.people = function () {
    var used = REGIONS.filter(function (r) { return people.some(function (m) { return m.region === r; }); });
    var shown = people.filter(function (m) { return listFilter === 'All' || m.region === listFilter; });
    var bd = birthdaysThisMonth();
    return '<div class="screen">' + (bd.length ? '<div class="bdays"><span class="eyebrow">\ud83c\udf82 Birthdays in ' + MONTHS[new Date().getMonth()] + '</span>' + bd.map(function (b) {
      return '<button class="chip" data-m="' + esc(b.m.id) + '">' + esc(b.name) + ' \u00b7 ' + esc(prettyDate(b.date)) + '</button>';
    }).join('') + '</div>' : '') + '<div class="chips">' + viewSwitch('people') + ['All'].concat(used).map(function (r) {
      return '<button class="chip' + (r === listFilter ? ' on' : '') + '" data-filter="' + esc(r) + '">' + esc(placeLabel(r)) + '</button>';
    }).join('') + '</div><div class="grid">' + shown.map(card).join('') + '</div></div>';
  };

  // ---------- profile ----------
  screens.profile = function (id) {
    var m = byId[id];
    if (!m) return '<div class="screen"><p>Not found.</p></div>';
    var ups = updatesBy[m.id] || [], pr = prayPoints(m), place = shows(m, 'place');
    // "World Missions" or "U.S. Missions" for everyone, whoever sends them; the sending
    // organization (YWAM, for example) is shown as well when one is set
    var kind = m.type === 'us' ? 'U.S. Missions' : 'World Missions';
    var facts = [m.sample ? 'A made-up sample missionary' : '', m.region, kind === m.region ? '' : kind, shows(m, 'organization') ? m.organization : ''].filter(Boolean);
    if (m.since) facts.push('Serving since ' + m.since);
    var lt = place && localTime(m.timezone), mi = place && milesFromHome(m), linkQr = shows(m, 'link') && m.link ? qr(m.link) : '', visit = visitInfo(m);
    if (lt) facts.push('\ud83d\udd52 ' + lt + ' there right now');
    if (mi) facts.push(mi.toLocaleString() + ' miles from ' + homeTown());
    if (shows(m, 'birthdays')) arr(m.birthdays).forEach(function (b) { var p = bdayParts(b); if (p) facts.push('🎂 ' + (p.name ? p.name + ' · ' : '') + prettyDate(p.date)); });
    return '<div class="screen">' + (visit ? '<div class="visitbanner">' + icon('calendar') + '<div><div class="vlead">Come meet them</div><div class="vwhen">' + esc(visitLine(visit)) + '</div>' + (visit.note ? '<p>' + esc(visit.note) + '</p>' : '') + '</div></div>' : '') +
      '<div class="profile"><div class="side">' + (fromGame() ? '<button class="btn gold kback" data-act="back">\u2039 Back to the game</button>' : '') + avatar(m) +
      (onMap(m) ? '<button class="btn" data-go="map" data-param="' + esc(m.id) + '">' + 'Show on map</button>' : '') +
      (C.web ? '' : '<button class="btn" data-go="note" data-param="' + esc(m.id) + '">Send them a note</button>') +   // the home version (web) has no notes
      '<button class="btn" data-go="give">Give through ' + esc(C.name || 'our church') + '</button>' +
      (linkQr && C.web ? webBtn(m.link, 'Get their newsletter') : linkQr ? '<div class="sideqr">' + linkQr + '<div><p><b>Stay connected.</b><br>Scan with your phone camera to get their newsletter.</p>' + (prettyUrl(m.link).length <= 48 ? '<p class="url muted">' + esc(prettyUrl(m.link)) + '</p>' : '') + '</div></div>' : '') +
      '</div><div>' + (m.ministry ? '<div class="eyebrow">' + esc(m.ministry) + '</div>' : '') + '<h2>' + esc(m.name) + '</h2><div class="where">' + esc(where(m)) + '</div>' +
      '<div class="facts">' + facts.map(function (f) { return '<span class="fact">' + esc(f) + '</span>'; }).join('') + '</div>' +
      '<p class="bio">' + esc(m.bio) + '</p>' +
      (ups.length ? '<div class="panel update"><div class="eyebrow">Latest update \u00b7 ' + esc(longDate(ups[0].date)) + '</div><h3>' + esc(ups[0].title) + '</h3>' + photoStrip(ups[0], 'uphotos', 3) + paras(ups[0]) +
        ups.slice(1, 3).map(function (u) { return '<details><summary>' + esc(longDate(u.date)) + ' \u00b7 ' + esc(u.title) + '</summary>' + paras(u) + (hasLetter(u) ? '<button class="btn" style="margin-bottom:1rem" data-go="letter" data-param="' + esc(u.id) + '">Read the whole letter</button>' : '') + '</details>'; }).join('') +
        '<div class="row" style="margin-top:1rem">' + (hasLetter(ups[0]) ? '<button class="btn" data-go="letter" data-param="' + esc(ups[0].id) + '">Read the whole letter</button>' : '') + '<span class="src">Summarized from their newsletter.</span></div></div>' : '') +
      ('<div class="panel"><div class="eyebrow">How to pray</div><ul class="prayer-list">' +
        pr.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
        '<div class="row">' + prayBtn(m) + '<button class="btn" data-go="card" data-param="' + esc(m.id) + '">Prayer card to take home</button><span class="tally" id="ptally">' + tallyText(m) + '</span></div></div>') +
      // a video plays by itself with no sound, over and over; a touch anywhere on it starts it again from the top with sound
      (shows(m, 'video') && m.video ? '<div class="vidbox" data-act="vidsound"><video src="' + esc(m.video) + '" onerror="this.parentNode.remove()" muted autoplay loop playsinline preload="auto" controlslist="nodownload nofullscreen noremoteplayback" disablepictureinpicture></video>' +
        '<button class="btn gold vidsound">' + icon('sound').replace('<svg', '<svg width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"') + ' ' + (TOUCH ? 'Touch' : 'Click') + ' for sound</button></div>' : '') +
      '</div></div></div>';
  };
  function prayBtn(m) { return '<button class="btn gold" data-pray="' + esc(m.id) + '">' + icon('pray').replace('<svg', '<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"') + ' I prayed</button>'; }
  function tallyText(m) { var n = +prayed[m.id] || 0; if (C.web) return n ? 'Thank you for praying for them.' : ''; return n ? 'Prayed for <b>' + n + '</b> time' + (n === 1 ? '' : 's') + ' at this wall' : 'Be the first to pray for them here.'; }

  // ---------- the whole newsletter ----------
  TITLES.letter = 'Their Letter';
  screens.letter = function (id) {
    var u = allUpdates.filter(function (x) { return x.id === id; })[0], m = u && byId[u.missionary];
    if (!hasLetter(u) || !m) return '<div class="screen"><p>Not found.</p></div>';
    return '<div class="screen"><article class="letter"><div class="lhead">' + avatar(m) + '<div><div class="eyebrow">' + esc(longDate(u.date)) + ' \u00b7 ' + esc(where(m)) + '</div><h2>' + esc(u.title) + '</h2><div class="muted">A letter from ' + esc(m.name) + '</div></div></div>' + photoStrip(u, 'gallery') +
      arr(u.letter).map(function (t) { t = String(t); return /^#\s/.test(t) ? '<h3>' + esc(t.replace(/^#\s+/, '')) + '</h3>' : '<p>' + esc(t) + '</p>'; }).join('') +
      '<div class="row"><button class="btn gold" data-m="' + esc(m.id) + '">Back to ' + esc(m.name) + '</button>' + '<button class="btn" data-go="card" data-param="' + esc(m.id) + '">Prayer card to take home</button></div></article></div>';
  };

  // ---------- pray ----------
  var prayOrder = [], prayPos = 0;
  screens.pray = function () {
    if (!people.length) return '<div class="screen"><p>No missionaries yet.</p></div>';
    if (!prayOrder.length) { prayOrder = shuffle(people.map(function (m) { return m.id; })); prayPos = 0; }
    var m = byId[prayOrder[prayPos % prayOrder.length]];
    return '<div class="screen"><div class="pray"><div class="who">' + avatar(m) + '<h2>' + esc(m.name) + '</h2><div class="where eyebrow">' + esc(where(m)) + '</div>' +
      '<button class="btn" data-m="' + esc(m.id) + '">Read their story</button></div>' +
      '<div><p class="lead">Take a moment, right here, and pray for this family.</p>' +
      '<div class="panel" style="margin-top:1.4rem"><div class="eyebrow">Pray for</div><ul class="prayer-list">' +
      prayPoints(m).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="row">' + prayBtn(m) + '<button class="btn" data-act="nextpray">Pray for someone else ›</button></div>' +
      '<p class="tally" id="ptally" style="margin-top:1.2rem">' + tallyText(m) + '</p>' +
      (agwm() ? '<button class="panel agwm-link" data-go="agwm"><div class="eyebrow">Pray with AG World Missions</div><h3>' + esc(agwm().title) + '</h3><span class="cta">Pray for the nations \u203a</span></button>' : '') +
      '</div></div></div>';
  };

  // ---------- pray with AG World Missions ----------
  TITLES.agwm = 'Pray with AGWM';
  screens.agwm = function () {
    var a = agwm();
    if (!a) return '<div class="screen"><p>Nothing here right now.</p></div>';
    var link = String(a.link || '').trim();
    return '<div class="screen"><div class="cols agwm"><div><div class="eyebrow">Pray with AG World Missions \u00b7 ' + esc(longDate(a.date)) + '</div><h2>' + esc(a.title) + '</h2>' +
      arr(a.summary).map(function (t, i) { return '<p class="big' + (i ? ' muted' : '') + '">' + esc(t) + '</p>'; }).join('') +
      '<div class="panel"><div class="eyebrow">Pray for</div><ul class="prayer-list">' + arr(a.prayer).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>' +
      '</div><div class="panel give-qr">' + (link ? '<div class="eyebrow">Read more</div>' + (C.web ? webBtn(link, 'Read more at AGWM') : qr(link) + '<p>Point your phone camera at the code to read more and get AGWM\u2019s prayer email.</p><p class="muted">' + esc(prettyUrl(link)) + '</p>') : '') +
      '<button class="btn" data-go="pray">Pray for our missionaries \u203a</button><p class="src">Summarized from AG World Missions\u2019 prayer email.</p></div>' +
      '</div></div>';
  };

  // ---------- give ----------
  screens.give = function () {
    var G = D.give || {};
    return '<div class="screen"><div class="cols"><div><div class="eyebrow">' + esc(G.eyebrow || 'Giving') + '</div><h2>' + esc(G.heading || 'Your giving sends them.') + '</h2>' +
      arr(G.paragraphs).map(function (t, i) { return '<p class="big' + (i ? ' muted' : '') + '">' + esc(t) + '</p>'; }).join('') +
      (arr(G.steps).length ? '<ol class="steps">' + arr(G.steps).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' : '') + '</div>' +
      '<div class="panel give-qr">' + (C.givingUrl && C.web ? '<div class="eyebrow">Give online</div>' + webBtn(C.givingUrl, 'Give online', true) + '<p class="muted">Choose Missions from the drop-down menu.</p>' : C.givingUrl ? '<div class="eyebrow">Give online</div>' + qr(C.givingUrl) +
        '<p>Point your phone camera at the code.</p><p class="muted">' + esc(prettyUrl(C.givingUrl)) + '</p>' : '<p>See the church office to give.</p>') +
      '</div></div></div>';
  };

  // ---------- programs ----------
  screens.programs = function (id) {
    var list = arr(D.programs).filter(function (x) { return typeof x === 'object'; });
    var p = id && list.filter(function (x) { return x.id === id; })[0];
    if (p) {
      // missionaries whose organization is this program (YWAM, TWR), shown on its page
      var keys = [p.id, p.name, p.fullName].filter(Boolean).map(function (k) { return String(k).toLowerCase().trim(); });
      // never a protected worker unless they allowed it: naming who sends them could put them at risk
      // "UM Chi Alpha" counts for Chi Alpha: the program's name only has to appear as whole words
      // A program with "members" ("world" or "us"), like World Missions and U.S. Missions, also lists
      // every Assemblies of God missionary of that kind: the ones with no other organization typed in.
      var ours = people.filter(function (m) {
        var org = ' ' + String(m.organization || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
        if (!shows(m, 'organization')) return false;
        if (p.members && !org.trim() && (m.type === 'us' ? 'us' : 'world') === p.members) return true;
        return org.trim() && keys.some(function (k) { k = k.replace(/[^a-z0-9]+/g, ' ').trim(); return k.length > 1 && org.indexOf(' ' + k + ' ') >= 0; });
      });
      var howTo = p.howTo || (ours.length === 1 ? 'Pray for ' + familyName(ours[0]) + ', who serve' + (/&| and /i.test(ours[0].name) ? '' : 's') + ' with ' + (p.name || p.fullName) + '.' :
        ours.length ? 'Pray for our missionaries who serve with ' + (p.name || p.fullName) + '.' : '');
      return '<div class="screen"><div class="cols"><div>' + (p.logo ? '<div class="plogo-box big"><img class="plogo" src="' + esc(p.logo) + '" alt="" onerror="this.parentNode.remove()"></div>' : '') +
        '<div class="eyebrow">' + esc(p.audience) + '</div><h2>' + esc(p.fullName || p.name) + '</h2><p class="big">' + esc(p.body) + '</p>' +
        (howTo ? '<div class="panel"><div class="eyebrow">Take part</div><p class="big" style="margin:.6rem 0 0">' + esc(howTo) + '</p></div>' : '') +
        '</div>' +
        // the missionaries come first on the right, then the QR code underneath
        '<div class="pside' + (ours.length ? ' withlist' : '') + '">' + (ours.length ? '<div class="pmiss' + (ours.length > 4 ? ' many' : '') + '"><div class="eyebrow">Our missionaries with ' + esc(p.name || p.fullName) + '</div><div class="cards">' + ours.map(card).join('') + '</div></div>' : '') +
        (p.image ? '<img class="pimage" src="' + esc(p.image) + '" alt="" onerror="this.remove()">' : '') +
        (p.link || p.contact ? '<div class="panel give-qr"><div class="eyebrow">' + (p.link ? 'Learn more' : 'Visit or call') + '</div>' + (p.link ? (C.web ? webBtn(p.link, 'Visit ' + prettyUrl(p.link)) : qr(p.link) + '<p class="muted">' + esc(prettyUrl(p.link)) + '</p>') : '') +
          (p.contact ? '<p class="pcontact">' + esc(p.contact) + '</p>' : '') + '</div>' : '') +
        '</div></div></div>';
    }
    // Assemblies of God programs first, then the ministries we partner with, then the ones here
    // in our own community, each group A to Z
    var abc = function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }); };
    var groups = [['Assemblies of God', list.filter(function (x) { return x.ag && !x.local; })],
      ['Ministries we partner with', list.filter(function (x) { return !x.ag && !x.local; })],
      ['In our community', list.filter(function (x) { return x.local; })]].filter(function (g) { return g[1].length; });
    groups.forEach(function (g) { g[1].sort(abc); });
    var grouped = groups.length > 1;
    // Every tile is the same size: a white plaque with the logo, then the audience and the name.
    var pcard = function (x) {
      var logo = x.logo ? '<img class="plogo" src="' + esc(x.logo) + '" alt="" onerror="this.parentNode.innerHTML=this.parentNode.getAttribute(\'data-ph\')">' : icon('people');
      return '<button class="panel pcard" data-go="programs" data-param="' + esc(x.id) + '"><div class="plogo-box" data-ph="' + esc(icon('people')) + '">' + logo + '</div><div class="ptext">' +
        (x.audience ? '<div class="eyebrow">' + esc(x.audience) + '</div>' : '') + '<h3>' + esc(x.name) + '<span class="chev">\u203a</span></h3></div></button>';
    };
    // as many columns as the biggest group has cards (up to five; three on a tall screen, in the style sheet)
    var cols = Math.min(5, Math.max.apply(null, [4].concat(groups.map(function (g) { return g[1].length; }))));
    if (!grouped) groups = [['', list.slice().sort(abc)]];
    return '<div class="screen pgroups" style="--pcols:' + cols + '">' + groups.map(function (g) {
      return (g[0] ? '<h2 class="pgroup">' + esc(g[0]) + '</h2>' : '') + '<div class="ptiles">' + g[1].map(pcard).join('') + '</div>';
    }).join('') + '</div>';
  };

  // ---------- get involved ----------
  screens.involve = function () {
    return '<div class="screen"><div class="cards4">' + arr(D.involve).map(function (x) {
      return '<div class="panel icard"><h3>' + esc(x.title) + '</h3><p>' + esc(x.text) + '</p></div>';
    }).join('') + '</div><div class="panel contact"><div><div class="eyebrow">Next step</div><p>Talk with ' + esc(C.contactName || 'the church office') + '. ' + esc(C.contactDetail || '') +
      '</p></div><div class="row" style="margin:0"><button class="btn gold" data-go="pray">Pray now</button><button class="btn" data-go="give">Give</button></div></div></div>';
  };

  // ---------- map ----------
  var RAD = Math.PI / 180;
  function project(lon, lat) {
    var l = lon * RAD, p = Math.max(-58, Math.min(84, lat)) * RAD, p2 = p * p, p4 = p2 * p2;
    var x = l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)));
    var y = p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
    return [(x + M.xMax) * M.k, (M.yTop - y) * M.k];
  }
  // the countries where our missionaries serve, by their name in the map data (the flat map and the globe)
  var LIT = {};
  people.forEach(function (m) { if (shows(m, 'place') && m.country) LIT[ALIASES[m.country] || m.country] = 1; });
  var landCache = null;
  function land() {
    return landCache || (landCache = M.countries.map(function (c) { return '<path class="c' + (LIT[c.n] ? ' on' : '') + '" d="' + c.d + '"/>'; }).join(''));
  }

  screens.map = function () {
    var used = REGIONS.filter(function (r) { return BOXES[r] && people.some(function (m) { return m.region === r && shows(m, 'place'); }); });
    // the key under the map names only the kinds of pin that are on it
    var legend = (LOCATED.some(function (m) { return m.type !== 'us'; }) ? '<span><i style="background:var(--gold)"></i>World Missions</span>' : '') +
      (LOCATED.some(function (m) { return m.type === 'us'; }) ? '<span><i style="background:var(--us-pin)"></i>U.S. Missions</span>' : '') +
      (homeOk() ? '<span>\u2605 ' + esc(C.homeLabel || 'Home') + '</span>' : '') +
      (LOCATED.length < people.length ? '<span><i class="hid"></i>Not on the map</span>' : '');
    return '<div class="mapwrap"><svg id="map" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"><g>' + land() + '</g><g id="arcs">' + arcsHtml('marc') + '</g><g id="pins"></g></svg>' +
      '<div class="map-chips chips">' + viewSwitch('map') + '<button class="chip on" data-region="World">Whole world</button>' + used.map(function (r) {
        return '<button class="chip" data-region="' + esc(r) + '">' + esc(placeLabel(r)) + '</button>';
      }).join('') + '</div>' +
      '<div class="zoom"><button data-zoom="0.6" aria-label="Zoom in">+</button><button data-zoom="1.6667" aria-label="Zoom out">−</button></div>' +
      (legend ? '<div class="legend">' + legend + '</div>' : '') +
      '<div class="map-panel" id="map-panel"></div></div>';
  };

  mounts.map = function (focusId) {
    var svg = $('#map'), pinsG = $('#pins'), panel = $('#map-panel');
    var vb = { x: 0, y: 0, w: M.w, h: M.h }, anim = 0;

    // group missionaries that share a location into one pin
    var groups = {}, hidden = [];
    people.forEach(function (m) {
      if (!onMap(m)) { hidden.push(m); return; } // listed beside the map and under the circle in the ocean instead
      var k = (+m.lat).toFixed(1) + ',' + (+m.lon).toFixed(1);
      (groups[k] = groups[k] || { key: k, list: [], xy: project(+m.lon, +m.lat) }).list.push(m);
    });
    var keys = Object.keys(groups);
    // missionaries with no pin (most serve where it isn't safe to show where) get one circle of their own
    // out in the open Atlantic; touching it lists them
    var HID = 'hidden', hp0 = project(-40, 20);
    var html = hidden.length ? '<g class="pin hiddenpin" data-pin="' + HID + '" tabindex="0" role="button" aria-label="Not shown on the map: ' + esc(hidden.map(function (m) { return m.name; }).join(', ')) +
      '" data-x="' + hp0[0] + '" data-y="' + hp0[1] + '"><circle class="dot" r="11"/><text>' + hidden.length + '</text><text class="hidlabel" y="26">Not on the map</text><circle class="hit" r="30"/></g>' : '';
    if (homeOk()) {
      var hp = project(+C.homeLon, +C.homeLat);
      html += '<g class="homepin" data-x="' + hp[0] + '" data-y="' + hp[1] + '"><path d="M0-11l3.2 6.9 7.5.9-5.5 5.2 1.4 7.5L0 5.8l-6.6 3.7 1.4-7.5-5.5-5.2 7.5-.9z"/><text x="-15" y="5" text-anchor="end">' + esc(C.homeLabel || '') + '</text></g>';
    }
    keys.forEach(function (k) {
      var g = groups[k], us = g.list.every(function (m) { return m.type === 'us'; });
      html += '<g class="pin' + (us ? ' us' : '') + '" data-pin="' + k + '" tabindex="0" role="button" aria-label="' + esc(g.list.map(function (m) { return m.name; }).join(', ')) + '" data-x="' + g.xy[0] + '" data-y="' + g.xy[1] + '"><circle class="halo" r="15"/><circle class="dot" r="13"/>' +
        (g.list.length > 1 ? '<text>' + g.list.length + '</text>' : '') + '<circle class="hit" r="30"/></g>';
    });
    pinsG.innerHTML = html;
    var marks = [].slice.call(pinsG.children);

    function size() { var r = svg.getBoundingClientRect(); return { w: r.width || 1, h: r.height || 1, l: r.left, t: r.top }; }
    function clampVB(v) {
      var s = size(), aspect = s.w / s.h;
      var maxW = Math.max(M.w, M.h * aspect), minW = M.w / 14;
      v.w = Math.max(minW, Math.min(maxW, v.w)); v.h = v.w / aspect;
      v.x = v.w >= M.w ? (M.w - v.w) / 2 : Math.max(0, Math.min(M.w - v.w, v.x));
      v.y = v.h >= M.h ? (M.h - v.h) / 2 : Math.max(0, Math.min(M.h - v.h, v.y));
      return v;
    }
    function apply() {
      svg.setAttribute('viewBox', vb.x + ' ' + vb.y + ' ' + vb.w + ' ' + vb.h);
      var u = vb.w / size().w; // map units per screen pixel
      // keep pins a constant size on screen, a little bigger on larger displays
      var phone = Math.min(size().w, size().h) < 500; // pins are a little smaller on a phone, where the whole map is small
      var s = u * (phone ? 0.8 : Math.max(1, Math.min(size().w, size().h) / 900));
      var at = spread(s);
      // the home label sits left of the star; near the left edge there's no room, so it goes above instead (on a phone, above the pins crowded round it)
      var star = pinsG.querySelector('.homepin'), lab = star && star.querySelector('text');
      if (lab) {
        var tight = (+star.getAttribute('data-x') - vb.x) / s < 25 + lab.getComputedTextLength();
        lab.setAttribute('x', tight ? 0 : -15); lab.setAttribute('y', tight ? (phone ? -48 : -20) : 5); lab.setAttribute('text-anchor', tight ? 'middle' : 'end');
      }
      marks.forEach(function (el, i) { el.setAttribute('transform', 'translate(' + at[i][0] + ' ' + at[i][1] + ') scale(' + s + ')'); });
    }
    // Pins close together (or on the home star) would sit on top of each other until someone zooms in, so one
    // couldn't be touched. Nudge them apart just enough to touch each one; zoomed in far enough, every pin is
    // back on its own spot. s = map units per pin unit at this zoom.
    function spread(s) {
      var at = marks.map(function (el) { return [+el.getAttribute('data-x'), +el.getAttribute('data-y')]; });
      var movable = marks.map(function (el) { return el.classList.contains('pin') && !el.classList.contains('hiddenpin'); });
      var PIN = 32 * s, STAR = 28 * s; // pin to pin, and pin to star, centre to centre
      for (var round = 0; round < 40; round++) {
        var moved = false;
        for (var i = 0; i < at.length; i++) for (var j = i + 1; j < at.length; j++) {
          if (!movable[i] && !movable[j]) continue;
          var star = marks[i].classList.contains('homepin') || marks[j].classList.contains('homepin');
          var need = star ? STAR : PIN, dx = at[j][0] - at[i][0], dy = at[j][1] - at[i][1], d = Math.hypot(dx, dy);
          if (d >= need) continue;
          if (d < 1e-6) { dx = Math.cos(i + j); dy = Math.sin(i + j); d = 1; } // the same spot: pick a direction
          var push = (need - d) / d, wi = movable[i] ? (movable[j] ? 0.5 : 1) : 0, wj = 1 - wi;
          at[i][0] -= dx * push * wi; at[i][1] -= dy * push * wi;
          at[j][0] += dx * push * wj; at[j][1] += dy * push * wj;
          moved = true;
        }
        if (!moved) break;
      }
      return at;
    }
    function set(v) { vb = clampVB(v); apply(); }
    function flyTo(target, ms) {
      cancelAnimationFrame(anim);
      var from = { x: vb.x, y: vb.y, w: vb.w }, to = clampVB({ x: target.x, y: target.y, w: target.w, h: 0 }), t0 = performance.now();
      (function step(now) {
        var t = Math.min(1, (now - t0) / (ms || 600)), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        set({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: 0 });
        if (t < 1) anim = requestAnimationFrame(step);
      })(t0);
    }
    function boxView(b) {
      var a = project(b[0], b[3]), c = project(b[2], b[1]), s = size(), aspect = s.w / s.h;
      var x0 = Math.min(a[0], c[0]), x1 = Math.max(a[0], c[0]), y0 = a[1], y1 = c[1];
      var w = Math.max((x1 - x0) * 1.12, (y1 - y0) * 1.25 * aspect);
      return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - (w / aspect) / 2, w: w };
    }
    function zoomAt(f, cx, cy) { // cx, cy in map units
      var w = vb.w * f; set({ x: cx - (cx - vb.x) * (w / vb.w), y: cy - (cy - vb.y) * (w / vb.w), w: w, h: 0 });
    }

    function showPanel(k) {
      marks.forEach(function (el) { el.classList.toggle('sel', el.getAttribute('data-pin') === k); });
      var ids = k && groups[k] ? groups[k].list.map(function (m) { return m.id; }) : [];
      [].forEach.call(svg.querySelectorAll('.marc'), function (el) { el.classList.toggle('sel', ids.indexOf(el.getAttribute('data-arc')) >= 0); });
      if (k === HID && hidden.length) { panel.innerHTML = hiddenHtml(true); panel.scrollTop = 0; return; }
      if (k && groups[k]) { panel.innerHTML = (groups[k].list.length > 1 ? '<h3>' + groups[k].list.length + ' missionaries here</h3>' : '') + groups[k].list.map(card).join(''); panel.scrollTop = 0; return; }
      panel.innerHTML = '<p class="hint">' + (TOUCH ? 'Touch a pin to meet a missionary.<br>Drag to move \u00b7 pinch to zoom.' : 'Click a pin to meet a missionary.<br>Drag to move \u00b7 scroll wheel to zoom \u00b7 arrow keys work too.') + '</p>' +
        hiddenHtml(false);
    }
    function hiddenHtml(why) {
      if (!hidden.length) return '';
      return '<h3>Not shown on the map</h3>' + (why && hidden.some(function (m) { return m.sensitive; }) ? '<p class="muted">Some of our missionaries serve where it isn\u2019t safe to show where they are.</p>' : '') + hidden.map(card).join('');
    }
    function selectRegionChip(name) {
      [].forEach.call(document.querySelectorAll('.map-chips .chip'), function (c) { c.classList.toggle('on', c.getAttribute('data-region') === name); });
    }

    // --- touch: one finger pans, two fingers pinch ---
    var pts = {}, moved = 0, last = null;
    function ids() { return Object.keys(pts); }
    function down(e) {
      cancelAnimationFrame(anim);
      if (e.isPrimary) pts = {}; // forget any touch that ended without telling us
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (ids().length === 1) moved = 0;
      last = null;
    }
    function move(e) {
      if (!pts[e.pointerId]) return;
      var p = pts[e.pointerId], dx = e.clientX - p.x, dy = e.clientY - p.y, s = size(), u = vb.w / s.w, k = ids();
      moved += Math.abs(dx) + Math.abs(dy);
      p.x = e.clientX; p.y = e.clientY;
      if (k.length === 1) {
        if (moved > 8) { try { svg.setPointerCapture(e.pointerId); } catch (err) { } set({ x: vb.x - dx * u, y: vb.y - dy * u, w: vb.w, h: 0 }); selectRegionChip(''); }
      } else if (k.length >= 2) {
        var a = pts[k[0]], b = pts[k[1]], dist = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (last && dist > 0) {
          var cx = vb.x + (mx - s.l) * u, cy = vb.y + (my - s.t) * u;
          zoomAt(last.dist / dist, cx, cy);
          var u2 = vb.w / s.w;
          set({ x: vb.x - (mx - last.mx) * u2, y: vb.y - (my - last.my) * u2, w: vb.w, h: 0 });
          selectRegionChip('');
        }
        last = { dist: dist, mx: mx, my: my };
        moved = 99;
      }
    }
    function up(e) { delete pts[e.pointerId]; last = null; }
    function wheel(e) { e.preventDefault(); var s = size(), u = vb.w / s.w; zoomAt(e.deltaY > 0 ? 1.15 : 0.87, vb.x + (e.clientX - s.l) * u, vb.y + (e.clientY - s.t) * u); }
    function click(e) {
      if (moved > 8) return;
      var pin = e.target.closest && e.target.closest('[data-pin]');
      showPanel(pin ? pin.getAttribute('data-pin') : null);
    }
    function uiClick(e) {
      var r = e.target.closest('[data-region]'), z = e.target.closest('[data-zoom]');
      if (r) { var n = r.getAttribute('data-region'); selectRegionChip(n); showPanel(null); flyTo(n === 'World' ? { x: 0, y: 0, w: 1e9 } : boxView(BOXES[n])); }
      if (z) zoomAt(+z.getAttribute('data-zoom'), vb.x + vb.w / 2, vb.y + vb.h / 2);
    }
    function resize() { set(vb); }

    svg.addEventListener('pointerdown', down); svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up); svg.addEventListener('pointerleave', up);
    svg.addEventListener('wheel', wheel, { passive: false }); svg.addEventListener('click', click);
    svg.parentNode.addEventListener('click', uiClick);
    window.addEventListener('resize', resize);
    function mapKey(e) { // keyboard: arrows move, + and - zoom, Enter opens the pin that has focus
      var step = vb.w * 0.12, pin = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-pin');
      if (e.key === 'ArrowLeft') set({ x: vb.x - step, y: vb.y, w: vb.w, h: 0 });
      else if (e.key === 'ArrowRight') set({ x: vb.x + step, y: vb.y, w: vb.w, h: 0 });
      else if (e.key === 'ArrowUp') set({ x: vb.x, y: vb.y - step, w: vb.w, h: 0 });
      else if (e.key === 'ArrowDown') set({ x: vb.x, y: vb.y + step, w: vb.w, h: 0 });
      else if (e.key === '+' || e.key === '=') zoomAt(0.7, vb.x + vb.w / 2, vb.y + vb.h / 2);
      else if (e.key === '-' || e.key === '_') zoomAt(1.43, vb.x + vb.w / 2, vb.y + vb.h / 2);
      else if ((e.key === 'Enter' || e.key === ' ') && pin) showPanel(pin);
      else return;
      e.preventDefault();
    }
    document.addEventListener('keydown', mapKey);

    set({ x: 0, y: 0, w: 1e9, h: 0 });
    var f = focusId && byId[focusId], fk = f && onMap(f) && (+f.lat).toFixed(1) + ',' + (+f.lon).toFixed(1);
    if (fk && groups[fk]) {
      showPanel(fk); selectRegionChip('');
      var w = M.w / 3.2, s0 = size();
      flyTo({ x: groups[fk].xy[0] - w / 2, y: groups[fk].xy[1] - (w * s0.h / s0.w) / 2, w: w }, 900);
    } else showPanel(null);

    return function () { cancelAnimationFrame(anim); window.removeEventListener('resize', resize); document.removeEventListener('keydown', mapKey); };
  };

  // ---------- local time and distance ----------
  function localTime(tz) {
    if (!tz) return '';
    try { return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(new Date()); } catch (e) { return ''; }
  }
  function milesFromHome(m) {
    if (!homeOk() || !hasPlace(m) || m.wide) return 0;   // "wide": the pin only marks the middle of a whole area
    var a = C.homeLat * RAD, b = m.lat * RAD, dLat = b - a, dLon = (m.lon - C.homeLon) * RAD;
    var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(a) * Math.cos(b) * Math.pow(Math.sin(dLon / 2), 2);
    var mi = 3958.8 * 2 * Math.asin(Math.sqrt(h));
    return mi < 1000 ? Math.round(mi / 10) * 10 : Math.round(mi / 100) * 100;
  }
  function homeTown() { return String(C.homeLabel || 'home').split(',')[0]; }

  // ---------- prayer card (made to be photographed) ----------
  TITLES.card = 'Prayer Card';
  screens.card = function (id) {
    var m = byId[id];
    if (!m) return '<div class="screen"><p>Not found.</p></div>';
    return '<div class="screen cardwrap"><div class="pcardbig">' +
      (C.logoOnLight || C.logo ? '<img class="pc-logo" src="' + esc(C.logoOnLight || C.logo) + '" alt="" onerror="this.remove()">' : '') +
      '<div class="pc-head">' + avatar(m) + '<div><div class="pc-eyebrow">Pray this week for</div><h2>' + esc(m.name) + '</h2><div class="pc-where">' + esc(where(m)) + '</div>' + (m.ministry ? '<div class="pc-what">' + esc(m.ministry) + '</div>' : '') + '</div></div>' +
      '<ul>' + prayPoints(m).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>' +
      '<p class="cardhint">' + icon('camera') + 'Take a picture of this card with your phone, and pray for them this week.</p></div>';
  };

  // ---------- kids corner ----------
  // A round is ten questions: some ask where a missionary serves, the rest are missions
  // questions from the "kidsQuestions" list in data/missionaries.js. One star for each
  // question answered right on the first try. The best five rounds go on the high score board.
  TITLES.kids = 'Kids Corner';
  var ROUND = 10, TOP = 5, NAME_MAX = 10;
  var kid = null;
  function byScore(a, b) { return b.score - a.score || a.ts - b.ts; } // best first; ties go to whoever got there first
  var scores = arr(store('scores')).filter(function (x) { return typeof x.name === 'string' && x.name && isFinite(+x.score); }).map(function (x) { return { name: x.name.replace(/[^A-Za-z]/g, '').slice(0, NAME_MAX) || 'Friend', score: +x.score, ts: +x.ts || 0 }; }).sort(byScore).slice(0, TOP);
  var FILLER = ['Brazil', 'Egypt', 'Australia', 'Germany', 'Mexico', 'India', 'Canada', 'Philippines', 'France', 'South Africa'];
  // names are letters only; these are refused so the board stays fit for a church foyer
  // Words that are only rude on their own are refused as the whole name, so Michelle, Cassidy and Hassan
  // are fine; the worst words are refused anywhere in the name.
  var BLOCKED = ['ass', 'butt', 'crap', 'damn', 'hell', 'poop', 'fart', 'sex', 'dick', 'piss', 'cock', 'butthead', 'poopy', 'farty', 'sexy', 'damnit', 'crappy', 'asshat', 'dumbass', 'jackass'];
  var BLOCKED_ANYWHERE = ['shit', 'fuck', 'bitch', 'slut', 'porn', 'cunt', 'whore', 'penis', 'vagina', 'asshole'];
  function shortPlace(m) { return m.type === 'us' ? m.city : m.country; } // their city in the U.S., their country anywhere else
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // "Where do they serve?" questions are only about real missionaries: never sensitive ones, and
  // never the made-up samples (sample: true)
  // the state (or country) a place is in: "Lakeside, Montana" and "Across Montana" are both in Montana
  function stateOf(m) { return String(m.type === 'us' ? String(m.city || '').split(',').pop().replace(/^\s*across\s+/i, '') : m.country || '').trim().toLowerCase(); }
  // does one of these two serve all over an area the other's town is in? ("Across Montana" and Lakeside, or
  // "Across rural America" and any U.S. town) Then neither is a wrong answer for the other.
  function overlaps(a, b) {
    if (!a.wide && !b.wide) return false;
    if (stateOf(a) === stateOf(b)) return true;
    var all = function (m) { return m.wide && m.type === 'us' && /\b(america|u\.?s\.?a?\.?|united states|nation(wide)?|country)(?=\W|$)/i.test(String(m.city || '')); };
    return a.type === 'us' && b.type === 'us' && (all(a) || all(b));
  }
  function kidPool() { return people.filter(function (m) { return onMap(m) && !m.sample && shortPlace(m); }); }
  // the wrong answers, without blanks, repeats, or a copy of the right answer
  function kidWrong(q) {
    var right = String(q.answer).trim().toLowerCase(), seen = {};
    return arr(q.wrong).map(function (w) { return String(w).trim(); }).filter(function (w) {
      var k = w.toLowerCase(); if (!w || k === right || seen[k]) return false; seen[k] = 1; return true;
    });
  }
  // The questions take turns. By its place in the list, each question belongs to one of nine groups,
  // and three groups are in play at a time: each month one group goes out and the next comes in, so
  // about a third of the questions are new every month, and each comes back nine months after it last
  // started. A short list (under 18) is all used every month, so a round always has enough.
  var TURNS = 9, IN_PLAY = 3;
  function kidQuiz(when) {
    var all = arr(D.kidsQuestions).filter(function (q) { return q && q.q && q.answer && kidWrong(q).length >= 2; });
    if (all.length < TURNS * 2) return all;
    var d = when || new Date(), month = d.getFullYear() * 12 + d.getMonth();
    return all.filter(function (q, i) { return ((month - i % TURNS) % TURNS + TURNS) % TURNS < IN_PLAY; });
  }
  function kidStart() {
    var pool = shuffle(kidPool().slice()), quiz = shuffle(kidQuiz().slice()), qs = [];
    var nWhere = Math.min(pool.length, Math.max(ROUND / 2, ROUND - quiz.length));
    pool.slice(0, nWhere).forEach(function (m) {
      var right = shortPlace(m), others = {};
      pool.forEach(function (x) { if (shortPlace(x) !== right && !overlaps(m, x)) others[shortPlace(x)] = 1; });
      FILLER.forEach(function (f) { if (f !== right) others[f] = 1; });
      qs.push({ type: 'where', m: m, right: right, choices: shuffle([right].concat(shuffle(Object.keys(others)).slice(0, 2))) });
    });
    quiz.slice(0, ROUND - qs.length).forEach(function (q) {
      var right = String(q.answer).trim();
      qs.push({ type: 'quiz', q: q, right: right, choices: shuffle([right].concat(shuffle(kidWrong(q)).slice(0, 2))) });
    });
    kid = { qs: shuffle(qs), pos: 0, stars: 0, wrong: {}, done: false, phase: 'start', name: '', saved: false, msg: '' };
  }
  function miniMap(m) {
    var p = project(+m.lon, +m.lat), w = M.w / 3.2, h = w * 0.5;
    var x = Math.max(0, Math.min(M.w - w, p[0] - w / 2)), y = Math.max(0, Math.min(M.h - h, p[1] - h / 2));
    return '<svg class="minimap" viewBox="' + x + ' ' + y + ' ' + w + ' ' + h + '"><g>' + land() + '</g><circle class="mm-halo' + (m.type === 'us' ? ' us' : '') + '" cx="' + p[0] + '" cy="' + p[1] + '" r="26"/><circle class="mm-dot' + (m.type === 'us' ? ' us' : '') + '" cx="' + p[0] + '" cy="' + p[1] + '" r="11"/></svg>';
  }
  function thermometer() {
    var K = D.kids || {}, goal = +K.bgmcGoal || 0, given = +K.bgmcGiven || 0;
    if (!goal) return '';
    var pct = Math.max(0, Math.min(100, Math.round(given / goal * 100)));
    return '<div class="panel thermo"><div><div class="eyebrow">Our BGMC goal</div><b>$' + given.toLocaleString() + '</b> of $' + goal.toLocaleString() + '</div><div class="bar"><i style="width:' + pct + '%"></i></div><b>' + pct + '%</b></div>';
  }
  function kidMascot(cls) { var src = (D.kids || {}).mascot; return src ? '<img class="kmascot' + (cls ? ' ' + cls : '') + '" src="' + esc(src) + '" alt="" onerror="this.remove()">' : ''; }
  function niceName(n) { n = String(n || ''); return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase(); }
  function kidQualifies() { return kid && kid.phase === 'end' && !kid.saved && !kid.skipped && kid.stars > 0 && (scores.length < TOP || kid.stars > scores[scores.length - 1].score); }
  function boardHtml() {
    return '<div class="panel board"><div class="eyebrow">High scores</div>' + (scores.length ? '<ol>' + scores.map(function (s, i) {
      return '<li class="' + (kid && kid.savedTs === s.ts ? 'me' : '') + '"><span>' + (i + 1) + '</span><b>' + esc(niceName(s.name)) + '</b><i>' + s.score + ' ★</i></li>';
    }).join('') + '</ol>' : '<p>No scores yet. Yours could be the first!</p>') + '</div>';
  }
  screens.kids = function () {
    if (!kid) kidStart();
    if (!kid.qs.length) return '<div class="screen"><p class="big">The game will appear here once missionaries are added.</p></div>';
    var n = kid.qs.length;
    if (kid.phase === 'start') { // the start page: how to play, and the scores to beat
      return '<div class="screen">' + thermometer() + '<div class="kids"><div class="kq">' + kidMascot('big') + '<h2>Welcome to Kids Corner!</h2>' +
        '<ol class="ksteps"><li>Answer ' + n + ' questions about missions and our missionaries.</li><li>Earn a star each time you get one right on your first try.</li><li>Get a high score and put your name on the board.</li></ol>' +
        '<button class="btn gold kstart" data-act="kidgo">Start the game \u203a</button></div><div>' + boardHtml() + '</div></div></div>';
    }
    if (kid.phase === 'end') {
      var can = kidQualifies();
      return '<div class="screen"><div class="kids"><div class="kq">' + (can ? '' : kidMascot('big')) + '<div class="yes">' + (kid.stars === n ? 'A perfect score!' : kid.stars >= n / 2 ? 'Great job!' : 'Thanks for playing!') + '</div>' +
        '<h2>You earned ' + kid.stars + ' star' + (kid.stars === 1 ? '' : 's') + ' out of ' + n + '.</h2>' +
        (can ? '<p class="big">That’s a high score! Type your first name.</p><div class="kname" id="kname">' + (kid.name ? esc(niceName(kid.name)) : '<span class="ph">Your first name</span>') + '<i class="caret"></i></div>' +
          (kid.msg ? '<p class="kmsg">' + esc(kid.msg) + '</p>' : '') +
          '<div class="klet">' + ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map(function (row, ri) { return '<div>' + row.split('').map(function (c) { return '<button data-kl="' + c + '">' + c + '</button>'; }).join('') + (ri === 2 ? '<button data-kl="back" class="wide">\u232b</button>' : '') + '</div>'; }).join('') + '</div>' : (kid.saved ? '<p class="big">Your score is on the board, ' + esc(niceName(kid.name)) + '!</p>' : '')) + '</div>' +
        '<div>' + (can ? kidMascot() : '') + boardHtml() + '<div class="row">' + (can ? '<button class="btn gold" data-act="kidsave">Save my score</button><button class="btn" data-act="kidskip">Skip</button>' : '<button class="btn gold" data-act="kidagain">Play again</button><button class="btn" data-go="home">Home</button>') + '</div></div></div></div>';
    }
    var q = kid.qs[kid.pos], last = kid.pos === n - 1;
    // progress and Start over share one line, so the screen stays the same height
    var prog = '<div class="krow"><span class="kprog">Question ' + (kid.pos + 1) + ' of ' + n + '</span>' +
      '<button class="kover" data-act="kidover">\u21ba Start over</button></div>' + // for the next child, if someone walked away mid-game
      '<div class="stars">' + (kid.stars ? new Array(kid.stars + 1).join('\u2605') : 'Get it right on the first try to earn a star!') + '</div>';
    var next = '<button class="btn gold" data-act="kidnext">' + (last ? 'See my score ›' : 'Next one ›') + '</button>';
    if (kid.done) {
      if (q.type === 'where') {
        return '<div class="screen">' + thermometer() + '<div class="kids"><div class="kq">' + avatar(q.m) + '<div class="yes">You found them!</div><h2>' + esc(q.m.name) + '</h2><p class="big">' + esc(q.right) + '</p>' + prog + '</div>' +
          '<div>' + miniMap(q.m) + '<div class="panel kpray">' + (q.m.ministry ? '<div class="eyebrow">What they do</div><p>' + esc(q.m.ministry) + '</p>' : '') + '<div class="eyebrow" style="margin-top:1rem">Let’s pray</div><p>“Dear Jesus, please be with ' + esc(q.m.name) + '. Keep them safe and help people hear about You. Amen.”</p></div>' +
          '<div class="row">' + next + '<button class="btn" data-m="' + esc(q.m.id) + '">Meet them</button></div></div></div></div>';
      }
      return '<div class="screen">' + thermometer() + '<div class="kids"><div class="kq">' + kidMascot('big') + '<div class="yes">That’s right!</div><h2>' + esc(q.q.q) + '</h2>' + prog + '</div>' +
        '<div><div class="panel kpray"><div class="eyebrow">The answer</div><p class="kanswer">' + esc(q.right) + '</p>' + (q.q.fact ? '<div class="eyebrow" style="margin-top:1rem">Did you know?</div><p>' + esc(q.q.fact) + '</p>' : '') + '</div><div class="row">' + next + '</div></div></div></div>';
    }
    return '<div class="screen">' + thermometer() + '<div class="kids"><div class="kq">' +
      (q.type === 'where' ? avatar(q.m) + '<h2>' + esc(q.m.name) + '</h2><p class="big">Where in the world do they serve?</p>' + prog + kidMascot() : kidMascot('big') + '<h2>' + esc(q.q.q) + '</h2>' + prog) + '</div>' +
      '<div class="kchoices">' + q.choices.map(function (c, i) {
        return '<button class="kchoice' + (kid.wrong[i] ? ' no' : '') + '" data-kid="' + i + '"' + (kid.wrong[i] ? ' disabled' : '') + '>' + esc(c) + (kid.wrong[i] ? '<small>Not quite, try again!</small>' : '') + '</button>';
      }).join('') + '</div></div></div>';
  };
  function kidAnswer(i) {
    if (!kid || kid.phase !== 'play' || kid.done) return;
    var q = kid.qs[kid.pos];
    if (q.choices[i] === q.right) { if (!Object.keys(kid.wrong).length) kid.stars++; kid.done = true; track('kids'); } else kid.wrong[i] = 1;
    view.innerHTML = screens.kids();
  }
  function kidNext() {
    if (!kid || !kid.done) return;
    if (kid.pos >= kid.qs.length - 1) kid.phase = 'end'; else { kid.pos++; kid.wrong = {}; kid.done = false; }
    view.innerHTML = screens.kids();
  }
  function kidLetter(c) {
    if (!kidQualifies()) return;
    if (c === 'back') kid.name = kid.name.slice(0, -1);
    else if (/^[A-Za-z]$/.test(c) && kid.name.length < NAME_MAX) kid.name += c.toUpperCase();
    kid.msg = '';
    view.innerHTML = screens.kids();
  }
  function kidSave() {
    if (!kidQualifies()) return;
    var low = kid.name.toLowerCase();
    if (kid.name.length < 2) kid.msg = 'Type your first name, then press Save my score.';
    else if (BLOCKED.indexOf(low) >= 0 || BLOCKED_ANYWHERE.some(function (w) { return low.indexOf(w) >= 0; })) { kid.msg = 'Please use your first name.'; kid.name = ''; }
    else {
      var ts = Date.now();
      scores.push({ name: kid.name, score: kid.stars, ts: ts });
      scores.sort(byScore);
      scores = scores.slice(0, TOP); store('scores', scores);
      kid.saved = true; kid.savedTs = ts; kid.msg = '';
    }
    view.innerHTML = screens.kids();
  }

  // ---------- our missions story ----------
  TITLES.story = 'Our Missions Story';
  // The people who came out of our church (the "sentOut" list in the data file), in two lists: those
  // serving now (no label over them, Pastor Chriss's wish), and former missionaries (marked "past: true" when off the field, or "passedOn: true"
  // when they have gone home to the Lord, which adds a quiet line). Anyone on the wall (their "missionary" id) shows as their card with their
  // picture and opens their page; everyone else shows as a plain card with where they serve. A sensitive
  // worker is never linked and shows no place or years.
  function sentOutHtml() {
    var list = arr(D.sentOut).filter(function (e) { return e && typeof e === 'object' && e.name; });
    if (!list.length) return '';
    var linked = function (e) { var m = byId[String(e.missionary || '')]; return m || null; };
    var plain = function (e) {
      var m = linked(e), hide = m && m.sensitive, where = hide ? '' : String(e.where || ''), years = hide ? '' : String(e.years || '');
      return '<div class="panel sentcard"><h3>' + esc(e.name) + '</h3>' + (where ? '<div class="where">' + esc(where) + '</div>' : '') + (years ? '<div class="muted">' + esc(years) + '</div>' : '') +
        (e.passedOn ? '<div class="muted passed">Went home to be with the Lord</div>' : '') +
        (e.sample ? '<div class="tag">Sample</div>' : '') + '</div>';
    };
    var now = list.filter(function (e) { return linked(e) || !(e.past || e.passedOn); }), past = list.filter(function (e) { return now.indexOf(e) < 0; });
    var opens = now.some(function (e) { var m = linked(e); return m && !m.sensitive; });
    return '<h3 class="senthead">Sent out from ' + esc(C.name || 'our church') + '</h3><p class="muted big">Our own people who answered the call.' + (opens ? ' ' + (TOUCH ? 'Touch' : 'Click') + ' a card with a picture to meet them.' : '') + '</p>' +
      (now.length ? '<div class="sentgrid">' + now.map(function (e) {
        var m = linked(e);
        if (!m || m.sensitive) return plain(e);
        // when only one person in a family came out of the church, the card says who
        return '<div class="sentitem">' + card(m) + (String(e.name).trim() !== m.name ? '<div class="sentnote">' + esc(e.name) + ' came out of ' + esc(C.name || 'our church') + '</div>' : '') + '</div>';
      }).join('') + '</div>' : '') +
      (past.length ? '<div class="sentlabel">Former missionaries</div><div class="sentgrid">' + past.map(plain).join('') + '</div>' : '');
  }
  screens.story = function () {
    var S = D.story || {}, regions = {};
    people.forEach(function (m) { if (m.region) regions[m.region] = 1; });
    var stats = [[people.length, 'Missionaries we support'], [countryCount(), 'Countries'], [Object.keys(regions).length, 'Regions of the world']];
    arr(S.stats).forEach(function (s) { if (s && s.value) stats.push([s.value, s.label]); });
    var photos = arr(S.photos).filter(function (p) { return p && p.src; });
    return '<div class="screen"><div class="story"><div class="eyebrow">' + esc(C.name || '') + '</div><h2>' + esc(S.heading || 'Our Missions Story') + '</h2>' +
      arr(S.paragraphs).map(function (t) { return '<p class="big">' + esc(t) + '</p>'; }).join('') +
      '<div class="bigstats">' + stats.map(function (s) { return '<div class="panel"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>'; }).join('') + '</div>' +
      sentOutHtml() +
      (photos.length ? '<div class="eyebrow" style="margin-top:2rem">From our own trips</div><div class="gallery">' + photos.map(function (p) {
        return '<figure><img src="' + esc(p.src) + '" alt="" onerror="this.parentNode.remove()"><figcaption>' + esc(p.caption || '') + '</figcaption></figure>';
      }).join('') + '</div>' : '') +
      '<div class="row"><button class="btn gold" data-go="people">Meet our missionaries</button><button class="btn" data-go="map">See the map</button></div></div></div>';
  };

  // ---------- notes of encouragement ----------
  var notes = arr(store('notes')).filter(function (n) { return typeof n === 'object' && n.text; }); // only real notes
  function saveNotes() { store('notes', notes); }
  var NOTE_MAX = 400, draft = null;
  var KEYS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm,.!?'];
  TITLES.note = 'Send a Note';
  function fieldHtml(f) {
    var v = draft[f];
    return (v ? esc(v) : '<span class="ph">' + (f === 'from' ? 'Your name (optional)' : 'Write your note here…') + '</span>') + (draft.field === f ? '<i class="caret"></i>' : '');
  }
  screens.note = function (id) {
    var m = byId[id];
    if (!m) return '<div class="screen"><p>Not found.</p></div>';
    if (!draft || draft.to !== id) draft = { to: id, from: '', text: '', field: 'from', shift: true };
    return '<div class="screen notescreen"><div class="notehead">' + avatar(m) + '<div><div class="eyebrow">A note of encouragement for</div><h2>' + esc(m.name) + '</h2></div>' +
      '<button class="btn gold" data-act="notesend" id="notesend">Send note</button></div>' +
      '<div class="field one" data-field="from" id="f-from">' + fieldHtml('from') + '</div>' +
      '<div class="field" data-field="text" id="f-text">' + fieldHtml('text') + '</div>' +
      '<div class="count" id="notecount">' + draft.text.length + ' / ' + NOTE_MAX + '</div>' +
      '<div class="kb' + (draft.field === 'from' ? ' onname' : '') + (draft.shift ? ' shift' : '') + '" id="kb">' + KEYS.map(function (row) {
        return '<div>' + row.split('').map(function (k) { return '<button data-key="' + esc(k) + '">' + esc(k) + '</button>'; }).join('') + '</div>';
      }).join('') + '<div><button data-key="shift" class="wide">Shift</button><button data-key="\'">\'</button><button data-key=" " class="space">space</button><button data-key="-">-</button><button data-key="back" class="wide">⌫</button><button data-key="next" class="wide next">Next \u203a</button></div></div></div>';
  };
  function noteKey(k) {
    if (!draft) return;
    var f = draft.field, max = f === 'from' ? 40 : NOTE_MAX;
    if (k === 'next') { draft.field = 'text'; draft.shift = !draft.text.length; noteRefresh(); return; }
    if (k === 'shift') draft.shift = !draft.shift;
    else if (k === 'back') draft[f] = draft[f].slice(0, -1);
    else if (draft[f].length < max) { draft[f] += draft.shift && /[a-z]/.test(k) ? k.toUpperCase() : k; draft.shift = false; }
    if (!draft[f].length || /[.!?]\s$/.test(draft[f]) || (f === 'from' && /\s$/.test(draft[f]))) draft.shift = true;
    noteRefresh();
  }
  function noteRefresh() {
    var a = $('#f-from'), b = $('#f-text'), kb = $('#kb');
    if (!a || !b || !draft) return;
    a.innerHTML = fieldHtml('from'); b.innerHTML = fieldHtml('text');
    a.classList.toggle('on', draft.field === 'from'); b.classList.toggle('on', draft.field === 'text');
    $('#notecount').textContent = draft.text.length + ' / ' + NOTE_MAX;
    if (kb) { kb.classList.toggle('shift', !!draft.shift); kb.classList.toggle('onname', draft.field === 'from'); }
  }
  mounts.note = function () {
    noteRefresh();
    function onKey(e) { // a real keyboard works too
      if (e.key === 'Escape' || (!draft && e.key === 'Backspace')) { e.preventDefault(); return back(); } // Backspace goes back from the thank-you screen, like everywhere else
      if (!draft) return;
      // Enter never re-presses whichever on-screen key was touched last
      if (e.key === 'Enter') { if (draft.field === 'from') { draft.field = 'text'; draft.shift = !draft.text.length; noteRefresh(); } e.preventDefault(); return; }
      if (e.key === 'Backspace') { noteKey('back'); e.preventDefault(); }
      else if (e.key === 'Tab') { draft.field = draft.field === 'text' ? 'from' : 'text'; draft.shift = !draft[draft.field].length; noteRefresh(); e.preventDefault(); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { draft.shift = false; noteKey(e.key); e.preventDefault(); }
    }
    document.addEventListener('keydown', onKey);
    return function () { document.removeEventListener('keydown', onKey); };
  };
  function noteSend() {
    if (!draft) return;
    var text = draft.text.trim(), m = byId[draft.to], box = $('#f-text');
    if (text.length < 3 || !m) { // nothing written yet: nudge the note box instead of doing nothing
      if (box) { draft.field = 'text'; noteRefresh(); box.classList.remove('nudge'); void box.offsetWidth; box.classList.add('nudge'); }
      return;
    }
    var n = { id: Date.now().toString(36), to: m.id, toName: m.name, from: draft.from.trim(), text: text, ts: new Date().toISOString(), delivered: false, emailed: false };
    notes.push(n); saveNotes(); track('note');
    draft = null; // so the next note to this missionary starts fresh
    view.innerHTML = '<div class="screen"><div class="sent">' + avatar(m) + '<h2>Thank you!</h2><p class="big">Your note for ' + esc(m.name) + ' is saved. Our missions team will pass it along.</p>' +
      '<div class="row" style="justify-content:center"><button class="btn gold" data-m="' + esc(m.id) + '">Back to ' + esc(m.name) + '</button><button class="btn" data-go="home">Home</button></div></div></div>';
    flushNotes();
  }
  // Optional: also email each note to the church through a form-to-email service (see README).
  var sending = {};
  function flushNotes() {
    var N = D.notes || {};
    if (!N.endpoint || !window.fetch) return;
    notes.filter(function (n) { return !n.emailed && !sending[n.id]; }).forEach(function (n) {
      sending[n.id] = 1; // never send the same note twice at once
      var body = { subject: 'Missions Wall note for ' + n.toName, from_name: n.from || 'Someone at the Missions Wall', message: n.text, missionary: n.toName, written: n.ts };
      if (N.accessKey) body.access_key = N.accessKey;
      fetch(N.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { delete sending[n.id]; if (r.ok) { n.emailed = true; saveNotes(); } }).catch(function () { delete sending[n.id]; });
    });
  }
  setInterval(flushNotes, 10 * 60 * 1000);

  // ---------- staff area (hold the logo for two seconds) ----------
  TITLES.staff = 'Staff';
  // only the digits count, so a stray space typed into the PIN can't lock everyone out
  var staff = { open: false, pin: '' }, PIN = String(C.staffPin || '').replace(/\D/g, '') || '0000';
  function fmtWhen(ts) { var d = new Date(ts); return isNaN(d.getTime()) ? 'an unknown day' : MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); }
  screens.staff = function () {
    if (!staff.open) {
      return '<div class="screen"><div class="pinpad"><h2>Staff PIN</h2><div class="dots">' + PIN.split('').map(function (c, i) { return '<i class="' + (i < staff.pin.length ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="digits">' + '123456789'.split('').map(function (d) { return '<button data-pin-digit="' + d + '">' + d + '</button>'; }).join('') +
        '<span></span><button data-pin-digit="0">0</button><button data-pin-digit="x">⌫</button></div></div></div>';
    }
    var list = notes.slice().reverse();
    return '<div class="screen"><div class="staff"><div class="row" style="margin-top:0"><button class="btn" data-act="staffedit">Edit wall content</button><button class="btn" data-act="staffreload">Reload the wall</button><button class="btn" data-act="staffcheck">Install-day check</button><button class="btn" data-act="stafflock">Lock</button></div>' +
      reportHtml() + backupHtml() + '<h2>Notes for missionaries (' + list.filter(function (n) { return !n.delivered; }).length + ' new)</h2>' +
      (list.length ? list.map(function (n) {
        return '<div class="panel noteitem' + (n.delivered ? ' old' : '') + '"><div><div class="eyebrow">For ' + esc(n.toName) + ' · ' + esc(fmtWhen(n.ts)) + (n.emailed ? ' · emailed' : '') + '</div><p>' + esc(n.text) + '</p><p class="muted">From ' + esc(n.from || 'someone who didn\u2019t leave a name') + '</p></div>' +
          '<div class="acts">' + (n.delivered ? '' : '<button class="btn" data-note-done="' + esc(n.id) + '">Passed along</button>') + '<button class="btn" data-note-del="' + esc(n.id) + '">Delete</button></div></div>';
      }).join('') : '<p class="big muted">No notes yet.</p>') +
      '<h2>Kids Corner high scores</h2>' + (scores.length ? scores.map(function (sc, i) {
        return '<div class="panel noteitem"><div><p><b>' + esc(niceName(sc.name)) + '</b> \u00b7 ' + sc.score + ' stars' + (sc.ts ? ' \u00b7 ' + esc(fmtWhen(sc.ts)) : '') + '</p></div><div class="acts"><button class="btn" data-score-del="' + i + '">Remove</button></div></div>';
      }).join('') + '<div class="row"><button class="btn" data-act="scoresclear">Clear all scores</button></div>' : '<p class="big muted">No scores yet.</p>') + '</div></div>';
  };
  function staffDigit(d) {
    if (d === 'x') staff.pin = staff.pin.slice(0, -1); else staff.pin += d;
    if (staff.pin.length >= PIN.length) { staff.open = staff.pin === PIN; staff.pin = ''; }
    view.innerHTML = screens.staff();
  }
  // The logo is what staff hold. The line under it (the church's name when there's no logo) works too,
  // so the staff area can still be reached if there is no logo or its file goes missing.
  var holdTimer = 0, HOLD = '.home .logo, .home .hero > .eyebrow';
  document.addEventListener('pointerdown', function (e) {
    if (C.web) return; // the home version on the church website has no staff area
    if (e.target.closest && e.target.closest(HOLD)) { clearTimeout(holdTimer); holdTimer = setTimeout(function () { go('staff'); }, 2000); }
  });
  // Lifting the finger stops the hold. So does sliding off the logo, but not moving between the logo's
  // own picture and its edge (pointerleave fires for each of those).
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { if (ev !== 'pointerleave' || (e.target.matches && e.target.matches(HOLD))) clearTimeout(holdTimer); }, true);
  });

  // every photo, logo and picture file the wall uses, each once
  function videoList() {
    var vs = people.filter(function (m) { return shows(m, 'video') && m.video; }).map(function (m) { return String(m.video); });
    return vs.filter(function (v, i) { return vs.indexOf(v) === i; });
  }
  function pictureList() {
    var srcs = [C.logo, C.logoOnLight, (D.kids || {}).mascot];
    people.forEach(function (m) { if (shows(m, 'photo')) srcs.push(m.photo); });
    arr(D.programs).forEach(function (p) { if (p) srcs.push(p.logo, p.image); });
    allUpdates.forEach(function (u) { upPhotos(u).forEach(function (ph) { srcs.push(ph.src); }); });
    arr((D.story || {}).photos).forEach(function (ph) { if (ph) srcs.push(ph.src); });
    return srcs.filter(function (s, i) { return s && typeof s === 'string' && srcs.indexOf(s) === i; });
  }

  // ---------- install-day check (from the staff area) ----------
  // Things that can only be tried on the real PC and TV: touch in every corner, sound, the
  // picture files, the time and night rest, and saving. Each line says plainly what it found.
  TITLES.check = 'Install-Day Check';
  var CORNERS = [['5%', '8%'], ['95%', '8%'], ['50%', '50%'], ['5%', '92%'], ['95%', '92%']];
  function checkLine(id, label, html) { return '<div class="panel ckline" id="ck-' + id + '"><b>' + label + '</b><div class="ckres">' + html + '</div></div>'; }
  screens.check = function () {
    if (!staff.open) return screens.staff();
    var savesOk = false;
    try { localStorage.setItem('mw.test', '1'); savesOk = localStorage.getItem('mw.test') === '1'; localStorage.removeItem('mw.test'); } catch (e) { }
    var sleepSet = mins(C.sleepFrom) != null && mins(C.sleepUntil) != null && mins(C.sleepFrom) !== mins(C.sleepUntil);
    var gen = (window.MISSIONS_UPDATES || {}).generated;
    return '<div class="screen"><div class="staff"><p class="big">Try each line on the real TV. A line marked <span class="ckok">Good</span> is ready; anything marked <span class="ckno">Check</span> needs a look.</p>' +
      checkLine('touch', 'Touch in every corner', '<span class="ckno">Not tried yet</span> <button class="btn gold" data-act="cktouch">Start the touch test</button>') +
      checkLine('sound', 'Sound', '<button class="btn" data-act="cksound">Play a test sound</button> <span class="muted">You should hear a short tone. Missionary videos use the same speakers.</span>') +
      checkLine('screen', 'Screen', (TOUCH ? '<span class="ckok">Good</span> Touchscreen found. ' : '<span class="ckno">Check</span> No touchscreen found: the wall says “click” instead of “touch.” Is the TV’s USB touch cable plugged into the PC? ') +
        '<span class="muted">' + screen.width + ' × ' + screen.height + (window.innerHeight < screen.height - 40 ? '. Not full screen yet: start the wall with start-kiosk.bat.' : ', full screen.') + '</span>') +
      checkLine('pics', 'Photos and logos', '<span class="muted">Checking ' + pictureList().length + ' files…</span>') +
      (videoList().length ? checkLine('vids', 'Videos', '<span class="muted">Checking ' + videoList().length + ' videos…</span>') : '') +
      checkLine('time', 'Clock and night rest', '<span class="muted">The PC says it’s ' + clock12(new Date().getHours() + ':' + pad2(new Date().getMinutes())) + ' on ' + fmtWhen(Date.now()) + '. </span>' +
        (sleepSet ? '<span class="ckok">Good</span> The screen rests from ' + clock12(C.sleepFrom) + ' to ' + clock12(C.sleepUntil) + '.' : '<span class="ckno">Check</span> Night rest is off. Set it in the editor (Church details) so the TV gets a rest overnight.')) +
      checkLine('save', 'Saving prayer counts, notes and scores', savesOk ? '<span class="ckok">Good</span> This computer keeps them.' : '<span class="ckno">Check</span> This browser won’t save them. Start the wall with start-kiosk.bat, not in a private window.') +
      checkLine('news', 'Newsletter updates', gen ? '<span class="muted">The newsletter file was last written on ' + esc(longDate(String(gen))) + '. After the hourly update runs, this date should keep up.</span>' : '<span class="muted">No newsletter file yet.</span>') +
      (C.givingUrl ? checkLine('qr', 'QR code', '<div class="row" style="margin-top:0">' + qr(C.givingUrl) + '<span class="muted">Point a phone camera at this code. It should open ' + esc(prettyUrl(C.givingUrl)) + '.</span></div>') : '') +
      '</div></div>';
  };
  mounts.check = function () {
    if (!staff.open) return null;
    var list = pictureList(), left = list.length, bad = [];
    function done() {
      var el = $('#ck-pics .ckres'); if (!el) return;
      el.innerHTML = bad.length ? '<span class="ckno">Check</span> ' + bad.length + ' missing: ' + bad.map(esc).join(', ') + '. Copy them into the wall’s folder, or fix the file names in the editor.' :
        '<span class="ckok">Good</span> All ' + list.length + ' files load.';
    }
    var imgs = list.map(function (src) {
      var im = new Image();
      im.onload = function () { if (!--left) done(); };
      im.onerror = function () { bad.push(src); if (!--left) done(); };
      im.src = src; return im;
    });
    if (!list.length) done();
    // each video must load and have a picture (an iPhone video can load and still not play on Windows)
    var vlist = videoList(), vleft = vlist.length, vbad = [];
    function vdone() {
      var el = $('#ck-vids .ckres'); if (!el) return;
      el.innerHTML = vbad.length ? '<span class="ckno">Check</span> ' + vbad.length + ' won\u2019t play: ' + vbad.map(esc).join(', ') + '. The file may be missing or need to be saved as an MP4.' :
        '<span class="ckok">Good</span> All ' + vlist.length + ' videos play.';
    }
    vlist.forEach(function (src) {
      var v = document.createElement('video'), settled = false;
      function fin(good) { if (settled) return; settled = true; if (!good) vbad.push(src); v.removeAttribute('src'); v.load(); if (!--vleft) vdone(); }
      v.muted = true; v.preload = 'metadata';
      v.onloadeddata = function () { fin(v.videoWidth > 0); };
      v.onerror = function () { fin(false); };
      setTimeout(function () { fin(false); }, 20000);
      v.src = src; v.load();
    });
    var layer = null;
    function closeLayer() { if (layer) { layer.remove(); layer = null; } }
    check.touch = function () {
      closeLayer(); var hit = 0;
      layer = document.createElement('div'); layer.id = 'cklayer';
      layer.innerHTML = '<p>Touch each circle. Then the test closes by itself.</p>' + CORNERS.map(function (c, i) {
        return '<button class="ckdot" data-ckdot="' + i + '" style="left:clamp(4rem,' + c[0] + ',calc(100% - 4rem));top:clamp(4rem,' + c[1] + ',calc(100% - 4rem))">' + (i + 1) + '</button>';
      }).join('') + '<button class="btn" id="ckstop">Stop the test</button>';
      layer.addEventListener('click', function (e) {
        var d = e.target.closest('[data-ckdot]'), res = $('#ck-touch .ckres');
        if (d && !d.classList.contains('on')) { d.classList.add('on'); hit++; }
        if (hit === CORNERS.length || e.target.id === 'ckstop') {
          closeLayer();
          if (res) res.innerHTML = (hit === CORNERS.length ? '<span class="ckok">Good</span> Touch works in every corner and the middle.' :
            '<span class="ckno">Check</span> Only ' + hit + ' of ' + CORNERS.length + ' circles answered. The TV may need its touch set up again (see its manual).') + ' <button class="btn" data-act="cktouch">Try again</button>';
        }
      });
      document.body.appendChild(layer);
    };
    return function () { closeLayer(); imgs.forEach(function (im) { im.onload = im.onerror = null; }); check.touch = null; };
  };
  var check = { touch: null };
  function testSound() {
    try {
      var A = window.AudioContext || window.webkitAudioContext, ac = new A(), o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 660; g.gain.setValueAtTime(0.25, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.8);
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.8); setTimeout(function () { ac.close(); }, 1200);
    } catch (e) { var r = $('#ck-sound .ckres'); if (r) r.innerHTML = '<span class="ckno">Check</span> This browser couldn’t play a sound.'; }
  }

  // ---------- backup (notes, prayer counts, high scores and usage numbers) ----------
  // These live only in this computer's browser. A backup file lets them be kept somewhere
  // else and put back on a new computer.
  var restoreData = null, backupMsg = '';
  function backupHtml() {
    var at = store('backupAt'), days = at ? Math.floor((Date.now() - at) / 864e5) : null;
    return '<h2>Backup</h2><div class="panel"><p>Notes, prayer counts, high scores, and these usage numbers are kept only on this computer. ' +
      (AUTO ? 'The wall saves a backup file by itself once a week, in its Downloads folder. On a wall that updates from GitHub, the hourly update keeps a copy in the wall-backups folder and on GitHub.' : 'Save a backup file now and then, and keep it on a USB stick or another computer.') + '</p>' +
      '<p class="muted" style="margin-top:.5rem">' + (at ? 'Last backup: ' + (days === 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago') + '.' : 'No backup has been saved yet.') + '</p>' +
      (mailOn() ? '<p class="muted" style="margin-top:.3rem">' + (AUTO ? 'Once a month the wall also emails a backup to the church\u2019s notes inbox by itself. ' : '') +
        (store('mailedAt') ? 'Last emailed backup: ' + esc(fmtWhen(store('mailedAt'))) + '.' : 'No backup has been emailed yet.') + '</p>' : '') +
      (backupMsg ? '<p class="kmsg" style="margin-top:.6rem">' + esc(backupMsg) + '</p>' : '') +
      (restoreData ? '<div class="row"><b>Replace everything on this wall with ' + (restoreData.saved ? 'the backup from ' + esc(fmtWhen(restoreData.saved)) : 'this backup') + '?</b><button class="btn gold" data-act="restoreyes">Yes, replace it</button><button class="btn" data-act="restoreno">Cancel</button></div>' :
        '<div class="row"><button class="btn gold" data-act="backupsave">Save a backup file</button>' + (mailOn() ? '<button class="btn" data-act="backupmail">Send a backup by email now</button>' : '') + '<button class="btn" data-act="backuppick">Restore from a backup file</button></div>') +
      '<input type="file" id="backupfile" accept=".json,application/json" hidden></div>';
  }
  // saves everything kept on this computer as a file in its Downloads folder; gives the file's name
  var savedThisLoad = false;
  function backupData() { return { app: 'missions-wall', version: 1, saved: new Date().toISOString(), church: C.name || '', prayed: prayed, notes: notes, scores: scores, stats: stats }; }
  function backupFile() {
    var data = backupData();
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = 'missions-wall-backup-' + dayKey(new Date()) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    store('backupAt', Date.now()); savedThisLoad = true;
    return a.download;
  }
  function backupSave() {
    backupMsg = 'Backup saved as ' + backupFile() + '. Look in this computer\u2019s Downloads folder.';
    view.innerHTML = screens.staff();
  }
  // Once a week, while nobody is using the wall, it saves a backup by itself. On the wall PC the hourly
  // update (update-wall.bat) moves it into the wall-backups folder and sends it up to GitHub.
  // Only on the wall itself (opened from its folder), never on a preview in someone's web browser, and
  // never twice in one page load (Chrome asks before a page downloads a second file).
  var AUTO = location.protocol === 'file:';
  function autoBackup() {
    if (!AUTO || savedThisLoad || attract.hidden) return;
    if (Date.now() - (+store('backupAt') || 0) < 7 * 864e5) return;
    backupFile();
  }
  setInterval(autoBackup, 60 * 60 * 1000);
  // Once a month the wall also emails a backup through the same form-to-email service the notes use
  // (Web3Forms), so it reaches only the church's own inbox. It's off when there's no key (the copy for
  // other churches). It never shows anything to visitors: if the internet is down it tries again later.
  function mailOn() { var N = D.notes || {}; return !!(N.endpoint && N.accessKey && window.fetch); }
  function monthKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
  var mailing = false, mailTried = 0;
  function mailBackup(done) {
    if (!mailOn() || mailing) return false;
    mailing = true; mailTried = Date.now();
    var now = new Date(), N = D.notes, month = MONTHS[now.getMonth()] + ' ' + now.getFullYear();
    var body = { access_key: N.accessKey, subject: 'Missions Wall monthly backup: ' + month, from_name: 'Missions Wall',
      message: 'This is the Missions Wall\u2019s backup for ' + month + ' (prayer counts, notes, Kids Corner scores and usage numbers).\n' +
        'It holds people\u2019s notes, so please keep it private.\n\n' +
        'To put it back on a wall: copy everything between the two lines into Notepad, save it as backup.json, then in the staff area choose Restore from a backup file.\n\n' +
        '----- copy from the next line -----\n' + JSON.stringify(backupData(), null, 1) + '\n----- copy up to the line above -----' };
    fetch(N.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { mailing = false; if (r.ok) { store('mailedAt', Date.now()); store('mailedMonth', monthKey(now)); } if (done) done(r.ok); })
      .catch(function () { mailing = false; if (done) done(false); });
    return true;
  }
  // the first time the wall is resting each month (on the wall itself, never on a preview); a failed
  // try waits half an hour before the next one
  function autoMail() {
    if (!AUTO || !mailOn() || attract.hidden) return;
    if (store('mailedMonth') === monthKey(new Date()) || Date.now() - mailTried < 30 * 60 * 1000) return;
    mailBackup();
  }
  setInterval(autoMail, 60 * 60 * 1000);
  function mailNow() {
    var sent = mailBackup(function (ok) {
      backupMsg = ok ? 'Backup emailed to the church\u2019s notes inbox.' : 'The backup couldn\u2019t be emailed. Check the internet connection; the wall will try again by itself.';
      if (staff.open && view.querySelector('.staff')) view.innerHTML = screens.staff();
    });
    backupMsg = sent === false ? 'A backup is already on its way. Give it a moment.' : 'Sending the backup\u2026';
    view.innerHTML = screens.staff();
  }
  function backupRead(file) {
    var r = new FileReader();
    r.onload = function () {
      var d = null;
      try { d = JSON.parse(r.result); } catch (e) { }
      if (!d || d.app !== 'missions-wall' || !Array.isArray(d.notes) || !Array.isArray(d.scores) || !d.prayed || typeof d.prayed !== 'object' || !d.stats || typeof d.stats !== 'object') { restoreData = null; backupMsg = 'That file isn\u2019t a Missions Wall backup.'; }
      else {
        // keep only real notes, and only show the date if the file has one
        d.notes = d.notes.filter(function (n) { return n && typeof n === 'object' && n.text; });
        d.notes.forEach(function (n, i) { if (!n.id) n.id = 'r' + Date.now().toString(36) + i; }); // so each can be marked or deleted
        var pr = {}; for (var k in plainObject(d.prayed)) if (+d.prayed[k] > 0) pr[k] = Math.floor(+d.prayed[k]); d.prayed = pr; // counts are numbers
        if (isNaN(new Date(d.saved).getTime())) d.saved = '';
        restoreData = d; backupMsg = '';
      }
      view.innerHTML = screens.staff();
    };
    r.onerror = function () { backupMsg = 'That file couldn\u2019t be read.'; view.innerHTML = screens.staff(); };
    r.readAsText(file);
  }
  function backupRestore() {
    if (!restoreData) return;
    store('prayed', plainObject(restoreData.prayed)); store('notes', restoreData.notes); store('scores', restoreData.scores); store('stats', plainObject(restoreData.stats));
    location.reload(); // start again from the restored numbers
  }
  view.addEventListener('change', function (e) { if (e.target.id === 'backupfile' && e.target.files && e.target.files[0]) backupRead(e.target.files[0]); });

  // ---------- usage report (kept on this wall's computer only) ----------
  var stats = plainObject(store('stats'));
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function track(kind, id) {
    var k = dayKey(new Date()), day = stats[k] = plainObject(stats[k]);
    day[kind] = (+day[kind] || 0) + 1;
    if (id) { var v = day.v = plainObject(day.v); v[id] = (+v[id] || 0) + 1; }
    var keys = Object.keys(stats).sort();
    while (keys.length > 800) delete stats[keys.shift()];
    store('stats', stats);
  }
  function sumStats(prefix) {
    var t = { session: 0, view: 0, prayed: 0, note: 0, kids: 0, v: {} };
    Object.keys(stats).forEach(function (k) {
      if (prefix && k.indexOf(prefix) !== 0) return;
      var d = plainObject(stats[k]);
      ['session', 'view', 'prayed', 'note', 'kids'].forEach(function (x) { t[x] += +d[x] || 0; });
      for (var id in plainObject(d.v)) t.v[id] = (t.v[id] || 0) + (+d.v[id] || 0);
    });
    return t;
  }
  function reportHtml() {
    var now = new Date(), prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    var cols = [[MONTHS[now.getMonth()], sumStats(dayKey(now).slice(0, 7))], [MONTHS[prev.getMonth()], sumStats(dayKey(prev).slice(0, 7))], ['All time', sumStats('')]];
    var rows = [['session', 'Times someone used the wall'], ['view', 'Missionary profiles opened'], ['prayed', 'Prayers offered'], ['note', 'Notes written'], ['kids', 'Kids’ game answers']];
    var top = Object.keys(cols[2][1].v).filter(function (id) { return byId[id]; }).sort(function (a, b) { return cols[2][1].v[b] - cols[2][1].v[a]; }).slice(0, 5);
    return '<h2>How the wall is being used</h2><div class="panel"><table class="report"><tr><th></th>' + cols.map(function (c) { return '<th>' + esc(c[0]) + '</th>'; }).join('') + '</tr>' +
      rows.map(function (r) { return '<tr><td>' + r[1] + '</td>' + cols.map(function (c) { return '<td><b>' + c[1][r[0]].toLocaleString() + '</b></td>'; }).join('') + '</tr>'; }).join('') + '</table>' +
      (top.length ? '<p class="muted" style="margin-top:1rem">Most viewed: ' + top.map(function (id) { return esc(byId[id].name) + ' (' + cols[2][1].v[id] + ')'; }).join(' · ') + '</p>' : '') +
      '<p class="muted" style="margin-top:.4rem">Counted on this screen only. Take a photo of this table for your missions report.</p></div>';
  }

  // ---------- church colors (only when set in the church details) ----------
  function rgb(hex) { var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim()); return m ? [0, 2, 4].map(function (i) { return parseInt(m[1].substr(i, 2), 16); }) : null; }
  function hex(c) { return '#' + c.map(function (x) { return pad2hex(Math.max(0, Math.min(255, Math.round(x)))); }).join(''); }
  function pad2hex(n) { return (n < 16 ? '0' : '') + n.toString(16); }
  function mix(a, b, t) { return a.map(function (x, i) { return x + (b[i] - x) * t; }); }
  function lum(c) { var f = c.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  (function applyTheme() {
    var base = rgb(C.colorBackground), acc = rgb(C.colorAccent), st = document.documentElement.style, W = [255, 255, 255], K = [0, 0, 0];
    if (base) {
      if (lum(base) > 0.12) base = mix(base, K, 0.6); // the wall is designed dark; pull light colors down
      var p2 = mix(base, W, 0.14);
      st.setProperty('--bg', hex(mix(base, K, 0.38))); st.setProperty('--bg2', hex(base));
      st.setProperty('--panel', hex(mix(base, W, 0.07))); st.setProperty('--panel2', hex(p2));
      st.setProperty('--land', hex(mix(base, W, 0.1))); st.setProperty('--land-on', hex(mix(base, W, 0.42)));
      st.setProperty('--gold-ink', hex(mix(base, K, 0.5)));
    }
    if (acc) {
      var bg = rgb(getComputedStyle(document.documentElement).getPropertyValue('--panel2').trim()) || [18, 86, 115], text = acc, n = 0;
      while (contrast(text, bg) < 4.6 && n++ < 20) text = mix(text, W, 0.12);
      st.setProperty('--gold', hex(acc)); st.setProperty('--gold-text', hex(text));
      if (contrast(acc, rgb(getComputedStyle(document.documentElement).getPropertyValue('--gold-ink').trim()) || K) < 4.5) st.setProperty('--gold-ink', lum(acc) > 0.3 ? '#000000' : '#ffffff');
    }
  })();

  // ---------- larger text / lower controls ----------
  var a11y = { big: false, low: false };
  function applyA11y() {
    document.documentElement.classList.toggle('big', a11y.big);
    document.documentElement.classList.toggle('low', a11y.low);
    var p = $('#a11y-panel');
    if (p) {
      p.querySelector('[data-a11y="big"]').classList.toggle('on', a11y.big);
      p.querySelector('[data-a11y="low"]').classList.toggle('on', a11y.low);
    }
    window.dispatchEvent(new Event('resize'));
  }
  (function () {
    var box = document.createElement('div');
    box.innerHTML = '<button id="a11y" aria-label="Accessibility options">' + icon('person') + '</button>' +
      '<div id="a11y-panel" hidden><button data-a11y="big">' + icon('text') + '<span>Larger text</span></button><button data-a11y="low">' + icon('down') + '<span>Move everything lower</span></button></div>' +
      '<div id="lowtop">' + (C.logo ? logoHtml('') : '<h2>' + esc(C.name || '') + '</h2>') + '<p>' + esc(C.tagline || 'Missions') + '</p></div>';
    while (box.firstChild) document.body.appendChild(box.firstChild);
    $('#a11y').addEventListener('click', function () { var p = $('#a11y-panel'); p.hidden = !p.hidden; });
    // a touch anywhere else closes the options again
    document.addEventListener('pointerdown', function (e) {
      if (!$('#a11y-panel').hidden && !e.target.closest('#a11y, #a11y-panel')) $('#a11y-panel').hidden = true;
    }, true);
    $('#a11y-panel').addEventListener('click', function (e) {
      var b = e.target.closest('[data-a11y]');
      if (!b) return;
      a11y[b.getAttribute('data-a11y')] = !a11y[b.getAttribute('data-a11y')];
      applyA11y(); $('#a11y-panel').hidden = true;
    });
  })();

  // ---------- lines from home to each missionary ----------
  var LOCATED = people.filter(onMap); // worked out once: the globe asks 60 times a second
  function arcD(m) {
    var a = project(+C.homeLon, +C.homeLat), b = project(+m.lon, +m.lat), d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ' Q' + ((a[0] + b[0]) / 2).toFixed(1) + ' ' + ((a[1] + b[1]) / 2 - d * 0.25).toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
  }
  function arcsHtml(cls) {
    if (!homeOk()) return '';
    return LOCATED.map(function (m, i) { return '<path class="' + cls + '" data-arc="' + esc(m.id) + '" pathLength="1" style="animation-delay:' + (i * 0.12).toFixed(2) + 's" d="' + arcD(m) + '"/>'; }).join('');
  }

  // ---------- the turning globe behind the welcome screen ----------
  var globe = (function () {
    var G = window.GLOBE || [], cv = null, ctx = null, raf = 0, last = 0;
    var lam = -95, phi = 14, lamTarget = null, phiTarget = 14, focusM = null, arcT = 0, col = null;
    var SPEED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 2.2; // degrees a second
    function proj(lon, lat) {
      var l = (lon - lam) * RAD, p = lat * RAD, p0 = phi * RAD, cp = Math.cos(p), sp = Math.sin(p), c0 = Math.cos(p0), s0 = Math.sin(p0), cl = Math.cos(l);
      return [cp * Math.sin(l), c0 * sp - s0 * cp * cl, s0 * sp + c0 * cp * cl];
    }
    function unit(lon, lat) { var l = lon * RAD, p = lat * RAD; return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]; }
    function colors() {
      var cs = getComputedStyle(document.documentElement), g = function (n) { return cs.getPropertyValue(n).trim(); };
      col = { land: g('--land'), on: g('--land-on'), bg: g('--bg'), sea: g('--bg'), sea2: g('--bg2'), gold: g('--gold'), us: g('--us-pin') || g('--gold'), line: g('--bg') };
    }
    function draw(now) {
      raf = requestAnimationFrame(draw);
      if (!cv || !cv.isConnected) return;
      var dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
      // turn; when a missionary is on screen, swing round so their part of the world faces us
      if (lamTarget != null) {
        var d = ((lamTarget - lam + 540) % 360) - 180;
        lam += d * Math.min(1, dt * 0.55); // a slow, gentle swing
        if (Math.abs(d) < 0.6) lamTarget = null;
      } else lam -= SPEED * dt;
      phi += (phiTarget - phi) * Math.min(1, dt * 0.5);
      arcT = Math.min(1, arcT + dt / 4);

      var dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      var R = Math.min(w, h) * 0.47, cx = w / 2, cy = h / 2, i, j, k;

      var sea = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      sea.addColorStop(0, col.sea2); sea.addColorStop(1, col.sea);
      ctx.fillStyle = sea; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();

      ctx.lineWidth = 1; ctx.strokeStyle = col.line; ctx.lineJoin = 'round';
      for (i = 0; i < G.length; i++) {
        var rings = G[i].r, drawn = false;
        ctx.beginPath();
        for (j = 0; j < rings.length; j++) {
          var r = rings[j], pts = [], vis = false;
          for (k = 0; k < r.length; k += 2) { var p = proj(r[k], r[k + 1]); if (p[2] > 0) vis = true; pts.push(p); }
          if (!vis) continue;
          drawn = true;
          for (k = 0; k < pts.length; k++) {
            var x = pts[k][0], y = pts[k][1];
            if (pts[k][2] < 0) { var n = Math.hypot(x, y) || 1; x /= n; y /= n; } // points round the back are held at the edge
            if (k) ctx.lineTo(cx + x * R, cy - y * R); else ctx.moveTo(cx + x * R, cy - y * R);
          }
          ctx.closePath();
        }
        if (drawn) { ctx.fillStyle = LIT[G[i].n] ? col.on : col.land; ctx.fill(); ctx.stroke(); }
      }

      // the line from home to the missionary on screen
      if (focusM && homeOk()) {
        var a = unit(+C.homeLon, +C.homeLat), b = unit(+focusM.lon, +focusM.lat), dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), om = Math.acos(dot), steps = 72, pen = false;
        ctx.strokeStyle = col.gold; ctx.lineWidth = Math.max(2.5, R / 190); ctx.lineCap = 'round'; ctx.beginPath();
        for (i = 0; i <= steps * arcT; i++) {
          var f = i / steps, s1 = Math.sin((1 - f) * om) / Math.sin(om || 1), s2 = Math.sin(f * om) / Math.sin(om || 1);
          var v = [a[0] * s1 + b[0] * s2, a[1] * s1 + b[1] * s2, a[2] * s1 + b[2] * s2];
          var q = proj(Math.atan2(v[1], v[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD), lift = 1 + 0.1 * Math.sin(Math.PI * f);
          if (q[2] < -0.05) { pen = false; continue; }
          if (pen) ctx.lineTo(cx + q[0] * R * lift, cy - q[1] * R * lift); else { ctx.moveTo(cx + q[0] * R * lift, cy - q[1] * R * lift); pen = true; }
        }
        ctx.stroke();
      }

      // every missionary's location, and home
      var base = Math.max(4, R / 85);
      LOCATED.forEach(function (m) {
        var q = proj(+m.lon, +m.lat);
        if (q[2] <= 0.02) return;
        var hot = focusM && m.id === focusM.id, rr = base * (hot ? 2.1 : 1), dotCol = m.type === 'us' ? col.us : col.gold;
        ctx.globalAlpha = hot ? 1 : 0.35 + 0.5 * q[2];
        if (hot) { ctx.fillStyle = dotCol; ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.arc(cx + q[0] * R, cy - q[1] * R, rr * (1.6 + 0.5 * Math.sin(now / 350)), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
        ctx.fillStyle = dotCol; ctx.beginPath(); ctx.arc(cx + q[0] * R, cy - q[1] * R, rr, 0, 7); ctx.fill();
        if (hot) { ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, base / 2.5); ctx.stroke(); }
      });
      ctx.globalAlpha = 1;
      if (homeOk()) {
        var hq = proj(+C.homeLon, +C.homeLat);
        if (hq[2] > 0.02) { // home is a star, like on the map, so it can't be mistaken for a U.S. pin
          var sx = cx + hq[0] * R, sy = cy - hq[1] * R, so = base * 2.1, si = so * 0.42;
          ctx.fillStyle = '#fff'; ctx.strokeStyle = col.bg; ctx.lineWidth = Math.max(1, base / 4); ctx.beginPath();
          for (var st = 0; st < 10; st++) { var ang = -Math.PI / 2 + st * Math.PI / 5, rad = st % 2 ? si : so; ctx[st ? 'lineTo' : 'moveTo'](sx + Math.cos(ang) * rad, sy + Math.sin(ang) * rad); }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
      // a soft edge
      ctx.strokeStyle = col.on; ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(2, R / 160); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
    return {
      ok: G.length > 0 && !!document.createElement('canvas').getContext,
      start: function (canvas) { cv = canvas; ctx = cv.getContext('2d'); colors(); last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); },
      stop: function () { cancelAnimationFrame(raf); raf = 0; },
      focus: function (m) {
        focusM = m && onMap(m) ? m : null; arcT = 0;
        if (focusM) {
          // face a point between home and the missionary, so the line between them can be seen
          var home = homeOk() ? +C.homeLon : +focusM.lon, d = ((+focusM.lon - home + 540) % 360) - 180;
          lamTarget = +focusM.lon - d * 0.38 + 12;
          phiTarget = Math.max(-18, Math.min(38, (+focusM.lat + (homeOk() ? +C.homeLat : 0)) * 0.35 + 6));
        } else { lamTarget = null; phiTarget = 14; }
      }
    };
  })();

  // ---------- attract / idle ----------
  var attract = $('#attract'), idleTimer = 0, spotTimer = 0, reloadTimer = 0, spotIdx = 0, slides = null;
  function buildAttract() {
    if (globe.ok) attract.innerHTML = '<canvas class="abg globe"></canvas><div class="acontent" id="acontent"></div>';
    else { // no globe data: fall back to the flat map
      var dots = LOCATED.map(function (m) { var p = project(+m.lon, +m.lat); return '<circle class="adot" data-dot="' + esc(m.id) + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="7"/>'; }).join('');
      var hp = homeOk() ? project(+C.homeLon, +C.homeLat) : null;
      attract.innerHTML = '<svg class="abg" viewBox="0 0 ' + M.w + ' ' + M.h + '" preserveAspectRatio="xMidYMid slice"><g>' + land() + '</g><g>' + arcsHtml('arc') + '</g><g>' + dots +
        (hp ? '<circle class="ahome" cx="' + hp[0].toFixed(1) + '" cy="' + hp[1].toFixed(1) + '" r="9"/>' : '') + '</g></svg><div class="acontent" id="acontent"></div>';
    }
    // The welcome screen rotates through different kinds of slides, each in a different
    // spot on the screen, so no bright shape sits in one place long enough to mark the TV.
    var photos = arr((D.story || {}).photos).filter(function (p) { return p && p.src; });
    // Each change shows a different missionary: everyone is introduced once, in a fresh
    // random order, before anyone comes round again with their news or prayer requests.
    var order = shuffle(people.slice()), main = [], extras = [];
    if (featured()) { order.splice(order.indexOf(featured()), 1); order.unshift(featured()); }
    upcomingVisits().forEach(function (m) { extras.push({ kind: 'visit', m: m }); });
    order.forEach(function (m) { main.push({ kind: 'person', m: m }); });
    order.forEach(function (m) {
      if (latest(m) && daysOld(latest(m).date) <= 60) main.push({ kind: 'news', m: m });
      else if (prayerFor(m).length) main.push({ kind: 'pray', m: m });
    });
    order.forEach(function (m) { if (latest(m) && daysOld(latest(m).date) <= 60 && prayerFor(m).length) main.push({ kind: 'pray', m: m }); });
    extras.push({ kind: 'stats' });
    if (verseList().length) extras.push({ kind: 'verse' });
    if (birthdaysThisMonth().length) extras.push({ kind: 'bdays' });
    if (agwm()) extras.push({ kind: 'agwm' });
    photos.forEach(function (p) { extras.push({ kind: 'photo', photo: p }); });
    slides = [];
    main.forEach(function (sl, i) {
      // never the same missionary twice in a row
      var prev = slides[slides.length - 1];
      if (prev && prev.m && sl.m && prev.m.id === sl.m.id && extras.length) slides.push(extras[(i / 4 | 0) % extras.length]);
      slides.push(sl);
      if (i % 4 === 3 && extras.length) slides.push(extras[(i / 4 | 0) % extras.length]);
    });
    if (!slides.length) slides = extras.slice();
  }
  var LAYOUTS = 6;
  // shrink the words a little if a long slide would not fit beside the globe
  function fitAttract() {
    var ac = $('#acontent');
    if (!ac || attract.hidden || !attract.clientHeight) return;
    var cs = getComputedStyle(attract), room = attract.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (window.matchMedia('(orientation: portrait)').matches) room = room * 0.54;
    ac.style.zoom = 1;
    if (ac.scrollHeight > room) ac.style.zoom = Math.max(0.6, room / ac.scrollHeight).toFixed(3);
  }
  window.addEventListener('resize', fitAttract);
  attract.addEventListener('load', fitAttract, true); // the logo or a photo finishing loading
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAttract);
  function drawAttract() {
    if (!slides) buildAttract();
    if (sleepEl && !sleepEl.hidden) return; // resting for the night
    var n = spotIdx++, s = slides[n % slides.length], m = s.m, body = '';
    [].forEach.call(attract.querySelectorAll('.live'), function (el) { el.classList.remove('live'); });
    if (m) [].forEach.call(attract.querySelectorAll('[data-arc="' + cssId(m.id) + '"],[data-dot="' + cssId(m.id) + '"]'), function (el) { void el.getBoundingClientRect(); el.classList.add('live'); });
    if (globe.ok) { globe.focus(m || null); if (attract.querySelector('canvas.globe')) globe.start(attract.querySelector('canvas.globe')); }
    var bd = m && birthdaySoon(m), vi = m && visitInfo(m);
    // touching the missionary shown opens their page; touching anywhere else opens the home screen
    var spot = m ? '<div class="spot" data-spot="' + esc(m.id) + '">' + avatar(m) + '<div><h3>' + esc(m.name) + '</h3><p>' + esc(where(m)) + '</p><div class="muted">' + esc(bd ? '\ud83c\udf82 ' + bd.name + '\u2019s birthday is ' + prettyDate(bd.date) : m.ministry) + '</div></div><span class="spot-go" aria-hidden="true">\u203a</span></div>' : '';
    if (s.kind === 'person') body = (featured() === m ? '<div class="church">' + esc(C.featuredLabel || 'Featured missionary') + '</div>' : '') + '<h2>Meet our missionaries.</h2>' + spot;
    else if (s.kind === 'news') {
      var np = upPhotos(latest(m))[0];
      body = (np ? '<figure class="aphoto anews"><img src="' + esc(np.src) + '" alt="" onerror="this.parentNode.remove()"></figure>' : '') +
        '<div class="church">News from the field \u00b7 ' + esc(longDate(latest(m).date)) + '</div><h2>' + esc(latest(m).title) + '</h2>' + spot;
    }
    else if (s.kind === 'pray') body = '<div class="apray" data-spot="' + esc(m.id) + '">' + avatar(m) + '</div><h2>Pray today for <span class="spot-name" data-spot="' + esc(m.id) + '">' + esc(m.name) + '</span>.</h2><ul class="aprayer">' + prayerFor(m).slice(0, 2).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
    else if (s.kind === 'agwm' && agwm()) body = '<div class="church">Pray with AG World Missions</div><h2>' + esc(agwm().title) + '</h2><ul class="aprayer">' + arr(agwm().prayer).slice(0, 2).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
    else if (s.kind === 'photo') body = '<figure class="aphoto"><img src="' + esc(s.photo.src) + '" alt="" onerror="this.parentNode.remove()"><figcaption>' + esc(s.photo.caption || '') + '</figcaption></figure>';
    else if (s.kind === 'visit' && vi) body = '<div class="church">Come meet them</div><h2>' + esc(visitLine(vi)) + '</h2>' + spot + (vi.note ? '<p class="anote">' + esc(vi.note) + '</p>' : '');
    else if (s.kind === 'visit') body = '<h2>Meet our missionaries.</h2>' + spot;
    else if (s.kind === 'bdays') body = '<h2>Birthdays in ' + MONTHS[new Date().getMonth()] + '</h2><div class="abdays">' + birthdaysThisMonth().slice(0, 8).map(function (b) { return '<span>' + (b.m.photo && (!b.m.sensitive || shows(b.m, 'photo')) ? avatar(b.m) : '\ud83c\udf82') + ' ' + esc(b.name) + ' \u00b7 ' + esc(prettyDate(b.date)) + '</span>'; }).join('') + '</div>';
    else if (s.kind === 'stats') {
      body = '<h2>From ' + esc(homeTown()) + ' to the world.</h2><div class="astats"><div><b>' + people.length + '</b><span>Missionaries</span></div><div><b>' + countryCount() + '</b><span>Countries</span></div><div><b>' + prayedTotal() + '</b><span>Prayers offered here</span></div></div>';
    } else { var av = nextVerse() || { text: '', ref: '' }; body = '<p class="averse">' + verseText(av) + '</p><div class="church">' + esc(av.ref || '') + '</div>'; }
    $('#acontent').innerHTML = logoHtml(C.name) +
      (s.kind === 'news' || s.kind === 'verse' || (s.kind === 'visit' && vi) ? '' : '<div class="church">' + brandLine() + '</div>') +
      body + '<div class="touch"><span class="ring"></span>' + (TOUCH ? 'Touch anywhere to begin' : 'Click anywhere or press any key to begin') + '</div>';
    // move everything to a different part of the screen each time, and drift the map behind it
    attract.className = 'lay' + (n % LAYOUTS) + (n % 2 ? ' gr' : ' gl'); // gl: globe on the left, gr: on the right
    fitAttract();
    var bg = attract.querySelector('.abg');
    if (bg) bg.style.transform = globe.ok ? 'translate(' + ((n * 37) % 5 - 2) + '%,' + ((n * 53) % 5 - 2) + '%)' : 'scale(' + (1.06 + (n % 3) * 0.07).toFixed(2) + ') translate(' + ((n * 37) % 9 - 4) + '%,' + ((n * 53) % 7 - 3) + '%)';
  }
  function showAttract() {
    if (!attract.hidden) return;
    [].forEach.call(document.querySelectorAll('video'), function (v) { v.pause(); });
    listFilter = 'All'; prayOrder = []; draft = null; staff.open = false; staff.pin = ''; restoreData = null; backupMsg = ''; kid = null;
    a11y.big = false; a11y.low = false; applyA11y(); $('#a11y-panel').hidden = true;
    go('home');
    drawAttract(); attract.hidden = false; fitAttract();
    if (!started) checkSleep(); else setTimeout(checkSleep, 8000); // at night: dark at once after a reload, or shortly after someone walks away
    spotTimer = setInterval(drawAttract, 30000);
    // while nobody is using the wall, reload now and then so new content appears by itself
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(function () { if (!attract.hidden) location.reload(); }, 30 * 60 * 1000);
    setTimeout(autoBackup, 60 * 1000); // a minute after someone walks away (or after a reload)
    setTimeout(autoMail, 2 * 60 * 1000); // and the monthly email a minute after that
  }
  // ---------- night rest: a dark screen during the hours set in the church details ----------
  var sleepEl = document.createElement('div');
  sleepEl.id = 'sleep'; sleepEl.hidden = true; sleepEl.innerHTML = '<div><h2>Resting for the night</h2><p>' + (TOUCH ? 'Touch anywhere to wake the screen.' : 'Click anywhere or press any key to wake the screen.') + '</p><p class="until"></p></div>';
  function clock12(t) { var m = mins(t); if (m == null) return ''; var h = Math.floor(m / 60), mm = m % 60; return (h % 12 || 12) + ':' + pad2(mm) + (h < 12 ? ' am' : ' pm'); }
  document.body.appendChild(sleepEl);
  function mins(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? +m[1] * 60 + +m[2] : null; }
  function inSleep() {
    var a = mins(C.sleepFrom), b = mins(C.sleepUntil), d = new Date(), n = d.getHours() * 60 + d.getMinutes();
    if (a == null || b == null || a === b) return false;
    return a < b ? (n >= a && n < b) : (n >= a || n < b);
  }
  var SPOTS = [['center', 'center'], ['flex-start', 'flex-end'], ['flex-end', 'flex-start'], ['flex-start', 'flex-start'], ['flex-end', 'flex-end'], ['center', 'flex-end']], sleepN = 0;
  function checkSleep() {
    var was = sleepEl.hidden;
    sleepEl.hidden = !(inSleep() && !attract.hidden);
    if (sleepEl.hidden) { if (!was && !attract.hidden) drawAttract(); return; } // morning: bring the welcome screen back
    globe.stop();
    // the message moves to a new spot each time, so it can't mark the screen
    var sp = SPOTS[sleepN++ % SPOTS.length];
    sleepEl.style.alignItems = sp[0]; sleepEl.style.justifyContent = sp[1];
    sleepEl.querySelector('.until').textContent = 'The wall comes back on at ' + clock12(C.sleepUntil) + '.';
  }
  setInterval(checkSleep, 30000);
  sleepEl.addEventListener('click', function (e) { e.stopPropagation(); sleepEl.hidden = true; hideAttract(); });

  function hideAttract() { attract.hidden = true; clearInterval(spotTimer); clearTimeout(reloadTimer); globe.stop(); track('session'); }
  function poke() {
    clearTimeout(idleTimer);
    if (C.web) return; // at home, no going back to the welcome screen
    idleTimer = setTimeout(function tick() {
      // don't interrupt someone watching a missionary's video (one playing silently by itself doesn't count)
      var playing = [].some.call(document.querySelectorAll('video'), function (v) { return !v.paused && !v.ended && !v.muted; });
      if (playing) idleTimer = setTimeout(tick, 15000); else showAttract();
    }, Math.max(15, +C.idleSeconds || 90) * 1000);
  }

  // ---------- keyboard ----------
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!sleepEl.hidden) { sleepEl.hidden = true; hideAttract(); e.preventDefault(); return; }
    if (!attract.hidden) { if (e.key !== 'Tab' && e.key !== 'Shift') { hideAttract(); e.preventDefault(); } return; }
    var name = current && current.name, sc = view.querySelector('.screen');
    if (name === 'note') return; // typing a note has its own keys
    if (name === 'kids' && kidQualifies()) { // typing a name for the high score board
      if (e.key === 'Backspace') kidLetter('back'); else if (e.key === 'Enter') kidSave(); else if (/^[A-Za-z]$/.test(e.key)) kidLetter(e.key); else if (e.key === 'Escape') back(); else if (e.key !== ' ') return;
      e.preventDefault(); return;
    }
    if (name === 'staff' && !staff.open && e.key === 'Backspace') { staffDigit('x'); e.preventDefault(); } // take back a digit
    else if (e.key === 'Escape' || e.key === 'Backspace') { if (name !== 'home') back(); e.preventDefault(); }
    else if (e.key === 'Home') { go('home'); e.preventDefault(); }
    else if (name === 'staff' && !staff.open && /^[0-9]$/.test(e.key)) staffDigit(e.key);
    else if (sc && name !== 'map' && (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'ArrowUp' || e.key === 'PageUp')) {
      sc.scrollBy({ top: (e.key === 'ArrowDown' ? 0.25 : e.key === 'PageDown' ? 0.8 : e.key === 'ArrowUp' ? -0.25 : -0.8) * sc.clientHeight, behavior: 'smooth' });
      e.preventDefault();
    }
  });

  // ---------- global events ----------
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, poke, { passive: true, capture: true }); });
  attract.addEventListener('click', function (e) {
    e.stopPropagation();
    var s = e.target.closest && e.target.closest('[data-spot]'), id = s && s.getAttribute('data-spot');
    hideAttract();
    if (id && byId[id]) { track('view', id); go('profile', id); }
  });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('dragstart', function (e) { e.preventDefault(); });
  if (!C.web) document.addEventListener('gesturestart', function (e) { e.preventDefault(); }); // at home, people may pinch to zoom

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-view],[data-go],[data-m],[data-act],[data-kl],[data-score-del],[data-filter],[data-pray],[data-kid],[data-key],[data-field],[data-pin-digit],[data-note-done],[data-note-del]');
    if (!t) return;
    if (t.hasAttribute('data-view')) { if (current.name !== t.getAttribute('data-view')) go(t.getAttribute('data-view'), undefined, true); return; } // switch views without adding a Back step
    if (t.getAttribute('data-go') === 'kids' && kid && kid.phase === 'end') kid = null; // a finished round is not shown again
    if (t.hasAttribute('data-go')) return go(t.getAttribute('data-go'), t.getAttribute('data-param') || undefined);
    if (t.hasAttribute('data-m')) { track('view', t.getAttribute('data-m')); return go('profile', t.getAttribute('data-m')); }
    if (t.hasAttribute('data-kid')) return kidAnswer(+t.getAttribute('data-kid'));
    if (t.hasAttribute('data-kl')) return kidLetter(t.getAttribute('data-kl'));
    if (t.hasAttribute('data-score-del')) { scores.splice(+t.getAttribute('data-score-del'), 1); store('scores', scores); view.innerHTML = screens.staff(); return; }
    if (t.hasAttribute('data-key')) return noteKey(t.getAttribute('data-key'));
    if (t.hasAttribute('data-field')) { if (draft && draft[t.getAttribute('data-field')] != null) { draft.field = t.getAttribute('data-field'); draft.shift = !draft[draft.field].length; noteRefresh(); } return; }
    if (t.hasAttribute('data-pin-digit')) return staffDigit(t.getAttribute('data-pin-digit'));
    if (t.hasAttribute('data-note-done') || t.hasAttribute('data-note-del')) {
      var nid = t.getAttribute('data-note-done') || t.getAttribute('data-note-del'), del = t.hasAttribute('data-note-del');
      notes = notes.filter(function (n) { if (n.id !== nid) return true; if (del) return false; n.delivered = true; return true; });
      saveNotes(); view.innerHTML = screens.staff(); return;
    }
    if (t.hasAttribute('data-filter')) { listFilter = t.getAttribute('data-filter'); view.innerHTML = screens.people(); return; }
    if (t.hasAttribute('data-pray')) {
      if (t.classList.contains('done')) return;
      var id = t.getAttribute('data-pray');
      prayed[id] = (+prayed[id] || 0) + 1; store('prayed', prayed); track('prayed');
      t.classList.remove('gold'); t.classList.add('done'); t.lastChild.textContent = ' Thank you for praying';
      var pt = $('#ptally'); if (pt && byId[id]) pt.innerHTML = tallyText(byId[id]);
      return;
    }
    var act = t.getAttribute('data-act');
    if (act === 'back') back();
    if (act === 'nextpray') { prayPos++; view.innerHTML = screens.pray(); }
    if (act === 'kidnext') kidNext();
    if (act === 'kidsave') kidSave();
    if (act === 'kidskip' && kid) { kid.skipped = true; view.innerHTML = screens.kids(); }
    if (act === 'kidover') { kid = null; view.innerHTML = screens.kids(); } // back to the start page with a fresh round
    if (act === 'kidgo' && kid && kid.phase === 'start') { kid.phase = 'play'; view.innerHTML = screens.kids(); }
    if (act === 'kidagain') { kidStart(); kid.phase = 'play'; view.innerHTML = screens.kids(); } // they've seen the start page already
    if (act === 'scoresclear') { scores = []; store('scores', scores); view.innerHTML = screens.staff(); }
    if (act === 'notesend') noteSend();
    if (act === 'stafflock') { staff.open = false; restoreData = null; backupMsg = ''; go('home'); }
    if (act === 'backupsave') backupSave();
    if (act === 'backupmail') mailNow();
    if (act === 'backuppick') { var bf = $('#backupfile'); if (bf) { bf.value = ''; bf.click(); } }
    if (act === 'restoreyes') backupRestore();
    if (act === 'restoreno') { restoreData = null; view.innerHTML = screens.staff(); }
    if (act === 'staffreload') location.reload();
    if (act === 'staffcheck') go('check');
    if (act === 'cktouch' && check.touch) check.touch();
    if (act === 'cksound') testSound();
    if (act === 'vidsound') {
      var vid = t.querySelector('video'), vs = t.querySelector('.vidsound');
      t.removeAttribute('data-act'); if (vs) vs.remove();   // from here on, touches go to the video's own buttons
      if (vid) { vid.loop = false; vid.muted = false; vid.controls = true; vid.currentTime = 0; var pp = vid.play(); if (pp && pp.catch) pp.catch(function () {}); }
    }
    if (act === 'staffedit') location.href = 'editor.html';
  });

  // ---------- start ----------
  document.title = (C.web ? 'Our Missionaries | ' : '') + fullName();
  // showAttract draws the home screen underneath, so it's only drawn here when there is no welcome screen
  // the home version (C.web, on the church website) opens straight to the home screen and never goes back to the welcome screen by itself
  if (C.web) {
    document.documentElement.classList.add('web');   // the website's light colors (css: html.web)
    // a strip across the top that takes people back to the church's own website (Pastor Chriss's ask)
    var site = String(C.websiteUrl || '').trim() || (function () { try { return new URL(C.givingUrl).origin + '/'; } catch (e) { return ''; } })();
    // inside the church's phone app (the app's link adds ?app=1) the app has its own back button, so no strip
    if (site && !/[?&]app=1/.test(location.search)) {
      var strip = document.createElement('a');
      strip.id = 'site-back'; strip.href = site; strip.target = '_top';
      strip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Back to the ' + esc(C.name || 'church') + ' website</span>';
      document.getElementById('app').insertBefore(strip, document.getElementById('app').firstChild);
    }
    if (!recall(history.state)) go('home'); // a refresh stays on the same page
  }
  else if (!C.name || /[?&]attract=0/.test(location.search)) { go('home'); poke(); } else { showAttract(); poke(); }
  started = true;

  // Load every photo and logo once, a moment after start-up, and keep them, so a screen shows its
  // pictures straight away instead of the initials first. (Kept in a list so the browser holds on to them.)
  var preloaded = [];
  setTimeout(function () {
    pictureList().forEach(function (s) { var im = new Image(); im.decoding = 'async'; im.src = s; preloaded.push(im); });
  }, 500);
})();
