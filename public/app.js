// RakshaSetu web app. Plain ES modules, no build step.
// Screens are hash routes (#/report, #/timer ...). Shared tracking links use /track/CODE.

// ================= helpers =================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const local = {
  get(k, d) { try { const v = localStorage.getItem('rs.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('rs.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('rs.' + k); } catch {} }
};
// On Firebase Hosting there is no server: the same /api routes run in backend.js (Firestore + Gemini via Firebase AI Logic).
const STATIC = !!window.RS_STATIC;
let backend = null;
async function api(url, opts = {}) {
  if (opts.json) { opts.body = JSON.stringify(opts.json); opts.headers = { ...(opts.headers || {}), 'Content-Type': 'application/json' }; opts.method ||= 'POST'; delete opts.json; }
  if (STATIC) { backend ||= await import('./backend.js'); return backend.call(url, opts); }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
let toastTimer;
function toast(msg, ms = 3200) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ms);
}
const ago = iso => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 6e4);
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
};
const label = s => { const t = String(s || '').replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
const kmBetween = (a, b) => {
  const R = 6371, r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  return 2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2));
};
async function sha256(blob) {
  const buf = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// ================= icons (stroke set, drawn for this app) =================
const P = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
  plus: '<path d="M12 6v12M6 12h12"/>',
  chat: '<path d="M4 5h16v11H9l-5 4V5z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 006 6L16 13l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  live: '<circle cx="12" cy="12" r="3"/><path d="M6.3 6.3a8 8 0 000 11.4M17.7 6.3a8 8 0 010 11.4"/>',
  buddy: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c.8-3.5 3.2-5 6-5s5.2 1.5 6 5M14.5 15.2c.8-.3 1.6-.4 2.5-.4 2.4 0 4.2 1.3 5 4.2"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 000-7H9a3.5 3.5 0 010-7h7"/>',
  ring: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 006 6L16 13l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/><path d="M15 3a6 6 0 016 6M15 7a2 2 0 012 2"/>',
  report: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/>',
  scan: '<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3"/><circle cx="12" cy="12" r="3.5"/>',
  gauge: '<path d="M4 18a8 8 0 1116 0"/><path d="M12 18l4-6"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  forum: '<path d="M3 5h12v9H8l-5 3.5V5z"/><path d="M15 9h6v10.5L17.5 17H10v-3"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  scale: '<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 6a3 3 0 006 0zM19 7l-3 6a3 3 0 006 0z"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 013 0V11M11 10V4.5a1.5 1.5 0 013 0V11M14 10.5V6a1.5 1.5 0 013 0v7c0 4.5-2.5 8-6.5 8-3 0-4.6-1.6-6-4l-1.8-3.2a1.5 1.5 0 012.6-1.5L8 14"/>',
  hospital: '<rect x="4" y="4" width="16" height="17" rx="1"/><path d="M12 8v6M9 11h6M10 21v-3h4v3"/>',
  zone: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><path d="M12 16s-3-2.7-3-5a3 3 0 016 0c0 2.3-3 5-3 5z"/>',
  contacts: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="2.8"/><path d="M7.5 17.5c.8-2 2.4-3 4.5-3s3.7 1 4.5 3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  text: '<path d="M5 6h14M5 11h14M5 16h9"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/><path d="M7 12h2.5l1.5-2.5 2 4 1.5-1.5H17"/>'
};
const icon = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
const hydrateIcons = (root = document) => $$('[data-icon]', root).forEach(el => { if (!el.firstChild) el.innerHTML = icon(el.dataset.icon); });

// ================= app state =================
const S = {
  config: { mapsKey: '', gemini: false, languages: { en: 'English' } },
  loc: local.get('lastLoc', null),
  lang: local.get('lang', 'en'),
  name: local.get('name', ''),
  phone: local.get('phone', '')
};
const contacts = () => local.get('contacts', []);

// ================= location =================
let locWaiters = null;
function getLocation(fresh = false) {
  if (!fresh && S.loc && Date.now() - S.loc.at < 60e3) return Promise.resolve(S.loc);
  if (locWaiters) return locWaiters;
  locWaiters = new Promise(resolve => {
    if (!navigator.geolocation) return resolve(S.loc);
    navigator.geolocation.getCurrentPosition(p => {
      S.loc = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), accuracy: Math.round(p.coords.accuracy), at: Date.now() };
      local.set('lastLoc', S.loc); showWhere(); resolve(S.loc);
    }, () => { showWhere(true); resolve(S.loc); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  }).finally(() => (locWaiters = null));
  return locWaiters;
}
function showWhere(failed) {
  const w = $('#where');
  if (S.loc) w.textContent = `Your location: ${S.loc.lat.toFixed(4)}, ${S.loc.lng.toFixed(4)} (±${S.loc.accuracy} m)`;
  else w.textContent = failed ? 'Location is off. Tap to try again.' : 'Finding your location…';
}
const mapsLink = l => (l ? `https://maps.google.com/?q=${l.lat},${l.lng}` : '');

// ================= SOS =================
// Offline SOS queue: if the network is down, the alert is kept on the phone and sent the moment it is back.
const sosQueue = {
  all: () => local.get('sosQueue', []),
  push(a) { local.set('sosQueue', [...this.all(), a]); },
  async flush() {
    const q = this.all(); if (!q.length || !navigator.onLine) return;
    const left = [];
    for (const a of q) { try { await api('/api/sos', { json: a }); } catch { left.push(a); } }
    local.set('sosQueue', left);
    if (q.length > left.length) toast(`${q.length - left.length} saved SOS alert${q.length - left.length > 1 ? 's' : ''} sent now that you are online.`);
  }
};
window.addEventListener('online', () => sosQueue.flush());

let lastAlertId = null;
async function triggerSOS(source = 'button', opts = {}) {
  const silent = opts.silent ?? local.get('silentSOS', false);
  if (navigator.vibrate && !silent) navigator.vibrate([250, 120, 250]);
  $('#sosSheet').classList.toggle('silent', silent);
  $('#sosTitle').textContent = silent ? 'Alert sent quietly' : 'SOS sent';
  $('#sosText').textContent = 'Getting your location…';
  $$('#sosType .chip').forEach(c => c.classList.remove('on'));
  $('#sosSheet').hidden = false;
  const loc = await getLocation(true);
  // Every SOS also opens a live tracking session so contacts can follow you.
  let trackUrl = '';
  try {
    const active = local.get('liveTrack', null);
    const code = active?.code || (await api('/api/track', { json: { mode: 'live', name: S.name || 'RakshaSetu user' } })).code;
    if (!active) { local.set('liveTrack', { code, startedAt: Date.now() }); startLiveSharing(); }
    trackUrl = `${location.origin}/track/${code}`;
  } catch {}
  const org = local.get('org', null);
  const payload = { ...(loc || {}), source, silent, note: opts.note || '', orgCode: org?.code || null, who: S.name || '', phone: S.phone || '' };
  let offline = false;
  try { lastAlertId = (await api('/api/sos', { json: payload })).id; }
  catch { offline = true; lastAlertId = null; sosQueue.push({ ...payload, queuedAt: new Date().toISOString() }); }
  const msg = [`SOS from ${S.name || 'me'} via RakshaSetu. I need help.`, opts.note || '',
    loc ? `Location: ${mapsLink(loc)}` : 'Location not available.', trackUrl ? `Follow me live: ${trackUrl}` : ''].filter(Boolean).join('\n');
  const nums = contacts().map(c => c.phone).join(',');
  $('#sosWa').href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  $('#sosSms').href = `sms:${nums}${/iPhone|iPad/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(msg)}`;
  $('#sosText').textContent = offline
    ? 'No internet. Your alert is saved on this phone and will be sent automatically when you are back online. Call 112 now, calls work without data.'
    : loc ? 'Alert saved with your location. Call 112, then message your contacts.' : 'Alert saved, but your location is off. Call 112 now.';
  $('#sosTrack').textContent = trackUrl ? `Live tracking is on: ${trackUrl}` : '';
  if (org && !offline) $('#sosText').textContent = `${org.name} security has your alert and location on their control room. Call 112 too.`;
  if (!contacts().length) $('#sosTrack').textContent += ' Add trusted contacts in Me so SMS goes to them directly.';
}
$$('#sosType .chip').forEach(c => c.onclick = async () => {
  $$('#sosType .chip').forEach(x => x.classList.toggle('on', x === c));
  if (lastAlertId) { try { await api(`/api/sos/${lastAlertId}`, { method: 'PATCH', json: { emergency: c.dataset.t } }); toast('Responders will see: ' + c.textContent); } catch {} }
});
// Countdown used by shake detection and the safety timer, so a false alarm can be cancelled.
let countTimer = null;
function countdownSOS(seconds, why, source, note = '') {
  if (countTimer) return;
  let n = seconds;
  $('#countNum').textContent = n; $('#countWhy').textContent = why; $('#countSheet').hidden = false;
  if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
  countTimer = setInterval(() => {
    n--; $('#countNum').textContent = n;
    if (n <= 0) { clearInterval(countTimer); countTimer = null; $('#countSheet').hidden = true; triggerSOS(source, { note }); }
  }, 1000);
}
$('#countCancel').onclick = () => {
  clearInterval(countTimer); countTimer = null; $('#countSheet').hidden = true;
  if (local.get('timer', null)) { local.del('timer'); }
  toast('Cancelled. Glad you are safe.');
};

// ================= live location sharing (used by SOS, Live Track, Buddy) =================
let watchId = null, lastSent = 0;
function startLiveSharing() {
  const t = local.get('liveTrack', null) || local.get('buddy', null);
  if (!t || watchId !== null || !navigator.geolocation) return;
  watchId = navigator.geolocation.watchPosition(async p => {
    S.loc = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), accuracy: Math.round(p.coords.accuracy), at: Date.now() };
    local.set('lastLoc', S.loc); showWhere();
    if (Date.now() - lastSent < 12000) return;
    lastSent = Date.now();
    for (const key of ['liveTrack', 'buddy']) {
      const s = local.get(key, null);
      if (!s) continue;
      try { await api(`/api/track/${s.code}/location`, { json: { ...S.loc, who: S.name || 'Me' } }); }
      catch (e) { if (/ended/.test(e.message)) local.del(key); }
    }
  }, () => {}, { enableHighAccuracy: true, maximumAge: 10000 });
}
function stopLiveSharingIfIdle() {
  if (!local.get('liveTrack', null) && !local.get('buddy', null) && watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
}

// ================= safety timer (global tick) =================
setInterval(() => {
  const t = local.get('timer', null);
  if (t && Date.now() >= t.endsAt && !countTimer) { local.del('timer'); countdownSOS(30, 'Your safety timer ran out. Tap below if you are safe.', 'timer', t.dest ? `I was going to ${t.dest}.` : ''); }
  const el = $('#timerLeft');
  if (el && t) { const s = Math.max(0, Math.round((t.endsAt - Date.now()) / 1000)); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; const bar = $('#timerBar'); if (bar) bar.style.width = `${100 * s / (t.minutes * 60)}%`; }
}, 1000);

// ================= shake to SOS =================
let lastShake = 0, shakeHits = 0;
function onMotion(e) {
  const a = e.accelerationIncludingGravity; if (!a) return;
  const g = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
  if (g > 25) {
    const now = Date.now();
    shakeHits = now - lastShake < 800 ? shakeHits + 1 : 1; lastShake = now;
    if (shakeHits >= 4) { shakeHits = 0; countdownSOS(10, 'Shake detected. SOS will be sent unless you cancel.', 'shake'); }
  }
}
async function setShake(on) {
  if (on && typeof DeviceMotionEvent?.requestPermission === 'function') {
    try { if (await DeviceMotionEvent.requestPermission() !== 'granted') { toast('Motion access was not allowed.'); on = false; } } catch { on = false; }
  }
  local.set('shake', on);
  window.removeEventListener('devicemotion', onMotion);
  if (on) window.addEventListener('devicemotion', onMotion);
}

// ================= safe zones (geofencing while the app is open) =================
let zoneWatch = null;
function startZoneWatch() {
  if (zoneWatch !== null || !local.get('zonesOn', false) || !navigator.geolocation) return;
  zoneWatch = navigator.geolocation.watchPosition(p => {
    const here = { lat: p.coords.latitude, lng: p.coords.longitude };
    const state = local.get('zoneState', {});
    for (const z of local.get('zones', [])) {
      const inside = kmBetween(here, z) * 1000 <= z.radius;
      if (state[z.id] !== undefined && state[z.id] !== inside) {
        const text = `${inside ? 'Reached' : 'Left'} ${z.name}`;
        toast(text, 6000);
        try { if (Notification?.permission === 'granted') new Notification('RakshaSetu', { body: text }); } catch {}
      }
      state[z.id] = inside;
    }
    local.set('zoneState', state);
  }, () => {}, { enableHighAccuracy: false, maximumAge: 30000 });
}

// ================= fake call =================
let ringCtx = null, ringLoop = null, callTick = null;
function ring() {
  try {
    ringCtx = new (window.AudioContext || window.webkitAudioContext)();
    const beep = () => {
      const o = ringCtx.createOscillator(), g = ringCtx.createGain();
      o.frequency.value = 480; o.connect(g); g.connect(ringCtx.destination);
      g.gain.setValueAtTime(0.0001, ringCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.25, ringCtx.currentTime + 0.05);
      g.gain.setValueAtTime(0.25, ringCtx.currentTime + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, ringCtx.currentTime + 1);
      o.start(); o.stop(ringCtx.currentTime + 1.05);
      if (navigator.vibrate) navigator.vibrate([800]);
    };
    beep(); ringLoop = setInterval(beep, 2500);
  } catch {}
}
function stopRing() { clearInterval(ringLoop); ringLoop = null; try { ringCtx?.close(); } catch {} ringCtx = null; }
function showFakeCall(name) {
  $('#fcName').textContent = name; $('#fcLabel').textContent = 'Incoming call'; $('#fcSub').textContent = 'mobile';
  $('#fcRinging').hidden = false; $('#fcInCall').hidden = true; $('#fakeCall').hidden = false; ring();
}
$('#fcDecline').onclick = $('#fcEnd').onclick = () => { stopRing(); clearInterval(callTick); $('#fakeCall').hidden = true; };
$('#fcAccept').onclick = () => {
  stopRing(); $('#fcRinging').hidden = true; $('#fcInCall').hidden = false;
  let s = 0; $('#fcLabel').textContent = 'On call';
  callTick = setInterval(() => { s++; $('#fcSub').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 1000);
};

// ================= evidence locker (IndexedDB on this phone) =================
const vault = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('rakshasetu', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('evidence', { keyPath: 'id' });
      r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error);
    });
  },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('evidence', mode); const out = fn(t.objectStore('evidence')); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); }); },
  add(item) { return this.tx('readwrite', s => s.put(item)); },
  all() { return this.tx('readonly', s => s.getAll()); },
  del(id) { return this.tx('readwrite', s => s.delete(id)); }
};
let pendingEvidence = null; // a Blob handed from the locker to the report form

// ================= Google Maps loader =================
let mapsPromise = null;
function loadMaps() {
  if (!S.config.mapsKey) return Promise.reject(new Error('no-key'));
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  mapsPromise ||= new Promise((res, rej) => {
    window.__mapsReady = () => res(window.google.maps);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(S.config.mapsKey)}&loading=async&callback=__mapsReady`;
    s.async = true; s.onerror = () => rej(new Error('Google Maps failed to load.'));
    document.head.appendChild(s);
  });
  return mapsPromise;
}
const SEV_COLOR = { low: '#1F7A4D', medium: '#F4A300', high: '#E0662B', critical: '#D7263D' };
const JAIPUR = { lat: 26.9124, lng: 75.7873 };

// ================= router =================
const view = $('#view');
const routes = {};
const TITLES = {};
function screen(name, title, fn, tab) { routes[name] = fn; TITLES[name] = { title, tab }; }

function go(hash) { location.hash = hash; }
async function render() {
  stopPolls();
  let name, arg;
  const trackMatch = location.pathname.match(/^\/track\/([A-Za-z0-9]{4,8})$/);
  if (trackMatch && !location.hash) { name = 'watch'; arg = trackMatch[1].toUpperCase(); }
  else { [name, arg] = location.hash.replace(/^#\/?/, '').split('/'); name ||= 'home'; }
  if (!routes[name]) name = 'home';
  const meta = TITLES[name];
  document.body.dataset.screen = name;
  $('#title').textContent = meta.title || 'RakshaSetu';
  const isRoot = ['home', 'map', 'report', 'assistant', 'me', 'welcome'].includes(name);
  $('#backBtn').hidden = isRoot;
  $$('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === (meta.tab || name)));
  document.title = name === 'home' ? 'RakshaSetu' : `${meta.title} | RakshaSetu`;
  view.innerHTML = '';
  window.scrollTo(0, 0);
  try { await routes[name](view, arg ? decodeURIComponent(arg) : undefined); } catch (e) { view.innerHTML = `<div class="note red">${esc(e.message)} If you are in danger, call 112.</div>`; }
  hydrateIcons(view);
}
$('#backBtn').innerHTML = icon('back');
$('#backBtn').onclick = () => (history.length > 1 ? history.back() : go('#/'));
$('#where').onclick = () => { $('#where').textContent = 'Finding your location…'; getLocation(true); };
window.addEventListener('hashchange', render);

let polls = [];
const poll = (fn, ms) => { fn(); polls.push(setInterval(fn, ms)); };
function stopPolls() { polls.forEach(clearInterval); polls = []; }

const row = (href, ic, title, sub, tone = '') =>
  `<a href="${href}"><span class="glyph ${tone}">${icon(ic)}</span><span class="txt"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${icon('chev', 'i chev')}</a>`;

const feedItem = r => `<article class="stripe-${esc(r.severity)}"${r.demo ? ' title="Demo data"' : ''}>
  <header><h3>${esc(label(r.category))}</h3><span class="tag sev-${esc(r.severity)}">${esc(label(r.severity))}</span></header>
  <p>${esc(r.summary || 'No description')}</p>
  <div class="meta">${esc(r.place || (r.lat ? `${r.lat.toFixed(3)}, ${r.lng.toFixed(3)}` : 'Location not shared'))}, ${ago(r.createdAt)}${r.anonymous ? ', anonymous' : ''}</div>
</article>`;

// ================= HOME =================
screen('home', 'RakshaSetu', async el => {
  const live = local.get('liveTrack', null), timer = local.get('timer', null), buddy = local.get('buddy', null);
  const people = contacts();
  const COLORS = ['#DB2777', '#2563EB', '#059669', '#7C3AED', '#EA580C'];
  const initials = n => n.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const names = people.map(p => p.name.split(' ')[0]);
  const whoText = !people.length ? '' : names.length === 1 ? `${esc(names[0])} gets your alerts` : `${esc(names.slice(0, -1).join(', '))} and ${esc(names.at(-1))} get your alerts`;
  const act = (href, ic, label, cls) => `<a href="${href}"><span class="${cls}">${icon(ic)}</span>${label}</a>`;
  const scen = (href, ic, title, sub, cls, urgent) => `<a class="scen${urgent ? ' urgent' : ''}" href="${href}"><span class="glyph ${cls}">${icon(ic)}</span><span class="txt"><b>${title}</b><small>${sub}</small></span>${icon('chev', 'i chev')}</a>`;
  const tool = (href, ic, name) => `<a class="tool" href="${href}"><span class="ti">${icon(ic)}</span>${name}</a>`;
  const near = q => `https://www.google.com/maps/search/${encodeURIComponent(q)}${S.loc ? `/@${S.loc.lat},${S.loc.lng},14z` : ''}`;
  el.innerHTML = `
  <div class="hm">
    <div class="hm-map" id="hmMap"></div>
    <div class="hm-float">
      <a class="hm-search" href="#/map/route">${icon('route')}Where are you going?</a>
      <div class="hm-chips">
        <a href="#/map"><i style="background:#E5252F"></i>Incidents</a>
        <a href="${near('police station')}" target="_blank" rel="noopener"><i style="background:#2563EB"></i>Police</a>
        <a href="${near('hospital')}" target="_blank" rel="noopener"><i style="background:#0E8A5F"></i>Hospitals</a>
        <a href="#/cctv"><i style="background:#111827"></i>CCTV</a>
      </div>
    </div>
    <section class="hm-sheet">
      <div class="handle"></div>
      ${live || timer || buddy ? `<div class="running">
        ${live ? `<a href="#/track"><i class="dot-live"></i>Sharing your live location <b>${esc(live.code)}</b></a>` : ''}
        ${buddy ? `<a href="#/buddy"><i class="dot-live"></i>Buddy walk is on <b>${esc(buddy.code)}</b></a>` : ''}
        ${timer ? `<a href="#/timer" class="warn"><i class="dot-live"></i>Safety timer running <b id="timerLeft"></b></a>` : ''}
      </div>` : ''}
      <div class="hm-area">
        <div><h2 id="hmArea">Your area</h2><p id="hmSub">Checking reports near you</p></div>
        <a class="hm-score" id="hmScore" href="#/score" aria-label="Safety score, open the AI brief"><b id="hmNum">--</b><small>Safety score</small></a>
      </div>
      <button class="sos" id="sos" aria-label="Hold for two seconds to send SOS">
        <span class="fill"></span><span class="sos-l" id="sosHint">Hold for SOS</span>
        <span class="sos-r">Alerts ${people.length ? people.length + (people.length === 1 ? ' person' : ' people') + ' + ' : ''}${local.get('org', null) ? 'campus + ' : ''}112</span>
      </button>
      <a class="voice-badge" id="voiceBadge" href="#/settings" ${local.get('voiceSOS', false) && voiceSOS.supported() ? '' : 'hidden'}><i class="dot-live"></i>Voice SOS is listening for "help me" or "bachao"</a>
      <div class="acts">
        ${act('#/track', 'live', 'Share trip', 'a-green')}
        ${act('#/timer', 'timer', 'Timer', 'a-amber')}
        ${act('#/fakecall', 'ring', 'Fake call', 'a-indigo')}
        ${act('#/report', 'report', 'Report', 'a-red')}
      </div>
      ${people.length
        ? `<a class="circle" href="#/contacts"><span class="avs">${people.slice(0, 4).map((p, i) => `<b style="background:${COLORS[i % COLORS.length]}">${esc(initials(p.name))}</b>`).join('')}</span>${whoText}</a>`
        : `<a class="circle empty-c" href="#/contacts">${icon('contacts')}Add the people who should get your SOS</a>`}
      ${local.get('org', null)
        ? `<a class="circle campus" href="#/campus"><span class="glyph g-green">${icon('shield')}</span><span><b>${esc(local.get('org').name)}</b><small>Security gets your SOS on their control room</small></span></a>`
        : `<a class="circle empty-c" href="#/campus">${icon('shield')}Join your college, hostel or workplace so their security gets your SOS</a>`}
      <div class="dialstrip" aria-label="Helplines">
        <a href="tel:112"><b>112</b>Emergency</a><a href="tel:1091"><b>1091</b>Women</a><a href="tel:108"><b>108</b>Ambulance</a><a href="tel:101"><b>101</b>Fire</a><a href="tel:1930"><b>1930</b>Cyber</a>
      </div>

      <h2 class="sec">What's happening?</h2>
      <div class="scens">
        ${scen('#/unsafe', 'alert', 'Someone is bothering me', 'Fake call, women helpline, live location', '', true)}
        ${scen('#/track', 'live', 'Taking an auto or cab', 'Send a live link before you get in', 'g-blue')}
        ${scen('#/timer', 'timer', 'Walking home alone', 'Timer that sends SOS if you go quiet', 'g-amber')}
        ${scen('#/report', 'camera', 'I saw something', 'Photo, video or voice. Gemini writes it up', 'g-indigo')}
      </div>

      <h2 class="sec">More tools</h2>
      <div class="tools">
        ${tool('#/buddy', 'buddy', 'Buddy walk')}
        ${tool('#/map/route', 'route', 'Safer route')}
        ${tool('#/zones', 'zone', 'Safe zones')}
        ${tool('#/vision', 'scan', 'Scan area')}
        ${tool('#/evidence', 'lock', 'Evidence')}
        ${tool('#/cctv', 'video', 'CCTV map')}
        ${tool('#/wearable', 'heart', 'Heart rate')}
        ${tool('#/ratings', 'star', 'Ratings')}
        ${tool('#/forum', 'forum', 'Community')}
        ${tool('#/analytics', 'chart', 'Trends')}
        ${tool('#/legal', 'scale', 'Legal aid')}
        ${tool('#/assistant', 'chat', 'Ask Gemini')}
      </div>

      <div class="sec-row"><h2 class="sec">Reported near you</h2><a href="#/reports">See all</a></div>
      <div class="feed" id="recent"><p class="muted">Loading…</p></div>
    </section>
  </div>`;

  // Hold-to-send SOS
  const b = $('#sos'), hint = $('#sosHint');
  let hold = null;
  const reset = () => { b.classList.remove('holding'); hint.textContent = 'Hold for SOS'; };
  const start = e => { e.preventDefault(); b.classList.add('holding'); hint.textContent = 'Keep holding…'; hold = setTimeout(() => { hold = null; reset(); triggerSOS('button'); }, 2000); };
  const cancel = () => { if (!hold) return; clearTimeout(hold); hold = null; reset(); };
  b.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, cancel));
  b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) start(e); });
  b.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') cancel(); });
  b.addEventListener('contextmenu', e => e.preventDefault());

  const reports = await api('/api/reports').catch(() => []);
  const loc = await getLocation();
  const centre = loc || JAIPUR;
  const nearList = reports.filter(r => r.lat != null && r.lng != null).map(r => ({ ...r, d: kmBetween(centre, r) })).sort((x, y) => x.d - y.d);
  const shown = (loc ? nearList : reports).slice(0, 4);
  $('#recent').innerHTML = shown.length ? shown.map(r => feedItem(r).replace('</article>', r.d != null && loc ? `<div class="meta">${r.d < 1 ? Math.round(r.d * 1000) + ' m' : r.d.toFixed(1) + ' km'} away</div></article>` : '</article>')).join('')
    : '<div class="empty"><b>Nothing reported nearby</b>If you see something unsafe, report it.</div>';

  // Map
  (async () => {
    const box = $('#hmMap'); if (!box) return;
    try {
      const { L, m } = await openMap(box, centre, 14);
      m.attributionControl.setPosition('bottomleft'); m.zoomControl.setPosition('bottomright');
      for (const r of nearList.slice(0, 60)) L.marker([r.lat, r.lng], { icon: dotIcon(L, SEV_COLOR[r.severity] || '#888', 14) }).addTo(m).bindPopup(`<b>${esc(label(r.category))}</b><br>${esc(r.summary).slice(0, 120)}`);
      if (loc) L.marker([loc.lat, loc.lng], { icon: L.divIcon({ className: '', html: '<div class="me-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), title: 'You are here' }).addTo(m);
      if (loc) L.circle([loc.lat, loc.lng], { radius: 1000, color: '#2563EB', weight: 1, dashArray: '4 5', fillOpacity: .05 }).addTo(m);
      const small = innerWidth < 960; if (small) m.panBy([0, 60], { animate: false });
    } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  })();

  if (!loc) { $('#hmSub').textContent = 'Turn on location to see your area'; return; }
  areaName(loc).then(n => { if (n && $('#hmArea')) $('#hmArea').textContent = n; });
  const within1 = nearList.filter(r => r.d <= 1).length;
  $('#hmSub').textContent = `${within1} report${within1 === 1 ? '' : 's'} within 1 km`;
  try {
    const r = await api('/api/threat', { json: { lat: loc.lat, lng: loc.lng, hour: new Date().getHours(), quick: true } });
    const sc = $('#hmScore'); if (!sc) return;
    sc.dataset.level = r.level; $('#hmNum').textContent = r.score;
  } catch {}
});

// Neighbourhood name from OpenStreetMap, cached per ~1 km.
async function areaName(l) {
  const key = 'area.' + l.lat.toFixed(2) + ',' + l.lng.toFixed(2);
  const c = local.get(key, null); if (c) return c;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&lat=${l.lat}&lon=${l.lng}`, { headers: { 'Accept-Language': 'en' } }).then(x => x.json());
    const a = r.address || {};
    const n = a.suburb || a.neighbourhood || a.city_district || a.quarter || a.town || a.city || a.village;
    if (n) local.set(key, n);
    return n;
  } catch { return null; }
}

// ================= I FEEL UNSAFE =================
screen('unsafe', 'I feel unsafe', async el => {
  el.innerHTML = `
    <p class="lead">Pick what helps right now. You can do more than one.</p>
    <div class="list">
      <button id="u1"><span class="glyph safe">${icon('live')}</span><span class="txt"><b>Share my live location</b><small>Starts now and gives you a link to send</small></span></button>
      <button id="u2"><span class="glyph warn">${icon('timer')}</span><span class="txt"><b>Start a 15 minute timer</b><small>SOS if you do not tap "I'm safe" in time</small></span></button>
      <button id="u3"><span class="glyph">${icon('ring')}</span><span class="txt"><b>Get a fake call in 10 seconds</b><small>A reason to step away</small></span></button>
      <a href="tel:1091"><span class="glyph">${icon('phone')}</span><span class="txt"><b>Call women helpline 1091</b><small>Free, 24 hours</small></span></a>
    </div>
    <div class="note">If someone is threatening you right now, hold the SOS button or call 112.</div>`;
  $('#u1').onclick = async () => { await startTrack(); go('#/track'); };
  $('#u2').onclick = () => { local.set('timer', { endsAt: Date.now() + 15 * 6e4, minutes: 15 }); go('#/timer'); };
  $('#u3').onclick = () => { toast('Your phone will ring in 10 seconds.'); setTimeout(() => showFakeCall(local.get('fakeName', 'Maa')), 10000); };
});

// ================= LIVE TRACK =================
async function startTrack() {
  if (local.get('liveTrack', null)) return local.get('liveTrack');
  const t = await api('/api/track', { json: { mode: 'live', name: S.name || 'RakshaSetu user' } });
  local.set('liveTrack', { code: t.code, startedAt: Date.now() });
  await getLocation(true);
  if (S.loc) api(`/api/track/${t.code}/location`, { json: { ...S.loc, who: S.name || 'Me' } }).catch(() => {});
  startLiveSharing();
  return local.get('liveTrack');
}
screen('track', 'Share live location', async el => {
  const t = local.get('liveTrack', null);
  if (!t) {
    el.innerHTML = `
      <p class="lead">Anyone with the link can see where you are until you stop. Nothing to install on their side.</p>
      <div class="card"><b>How it works</b>
        <ol class="tips"><li>Start sharing. You get a private link.</li><li>Send it to someone you trust.</li><li>Stop when you reach. Updates end straight away.</li></ol></div>
      <button class="btn btn-ink btn-big" id="start">Start sharing</button>`;
    $('#start').onclick = async e => { e.target.disabled = true; try { await startTrack(); render(); } catch (err) { toast(err.message); e.target.disabled = false; } };
    return;
  }
  const url = `${location.origin}/track/${t.code}`;
  const msg = `Follow my location live on RakshaSetu: ${url}`;
  el.innerHTML = `
    <div class="card" style="text-align:center">
      <p class="muted" style="margin:0">Your code</p>
      <p class="big-code">${esc(t.code)}</p>
      <p class="fine">Sharing since ${new Date(t.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Keep this page or app open for updates.</p>
    </div>
    <div class="row2">
      <a class="btn btn-ink" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Send on WhatsApp</a>
      <button class="btn btn-line" id="copy">Copy link</button>
    </div>
    <a class="btn btn-line btn-big" style="margin-top:8px" href="/track/${esc(t.code)}">See what they see</a>
    <button class="btn btn-red btn-big" style="margin-top:20px" id="stop">Stop sharing</button>`;
  $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Link copied.'); } catch { prompt('Copy this link', url); } };
  $('#stop').onclick = async () => { try { await api(`/api/track/${t.code}/end`, { json: {} }); } catch {} local.del('liveTrack'); stopLiveSharingIfIdle(); toast('Stopped sharing.'); render(); };
  startLiveSharing();
});

// ================= WATCH a shared session (/track/CODE) =================
let watchMap = null, watchMarker = null;
screen('watch', 'Live location', async (el, code) => {
  el.innerHTML = `<div id="wInfo"><p class="muted">Loading…</p></div><div class="map" id="wMap" style="margin-top:12px"></div><div id="wChecks"></div><div id="wBuddy"></div>`;
  watchMap = null; watchMarker = null;
  const mine = local.get('buddy', null)?.code === code || local.get('liveTrack', null)?.code === code;
  poll(async () => {
    let t;
    try { t = await api(`/api/track/${code}`); } catch (e) { $('#wInfo').innerHTML = `<div class="note red">${esc(e.message)}</div>`; return; }
    const pts = t.points || [];
    const last = pts.at(-1);
    $('#wInfo').innerHTML = `
      <h2 style="margin:0">${esc(t.name)}</h2>
      ${t.status === 'ended' ? '<div class="note green">Sharing has ended. They marked themselves safe.</div>' : ''}
      ${t.overdue ? '<div class="note red">Missed check-in. Try calling them. If you cannot reach them, call 112 and share this location.</div>' : ''}
      <p class="muted">${last ? `Last update ${ago(last.at)}${last.who ? ` from ${esc(last.who)}` : ''}.` : 'Waiting for the first location…'}</p>
      ${last ? `<div class="btn-row"><a class="btn btn-ink" target="_blank" rel="noopener" href="${mapsLink(last)}">Open in Google Maps</a><a class="btn btn-line" href="tel:112">Call 112</a></div>` : ''}`;
    const checks = (t.checkins || []).slice(-5).reverse();
    $('#wChecks').innerHTML = checks.length ? `<h2 class="group">Check-ins</h2><div class="list">${checks.map(c => `<div class="li"><span class="glyph safe">${icon('check')}</span><span class="txt"><b>${esc(c.message)}</b><small>${esc(c.who || '')} ${ago(c.at)}</small></span></div>`).join('')}</div>` : '';
    drawWatchMap(pts);
  }, 10000);

  if (!mine) {
    $('#wBuddy').innerHTML = `<p class="fine" style="margin-top:16px">Shared through RakshaSetu. This page refreshes every 10 seconds.</p>`;
  }
});
async function drawWatchMap(pts) {
  const box = $('#wMap'); if (!box) return;
  if (!pts.length) { box.innerHTML = '<div class="empty">No location yet.</div>'; return; }
  const last = pts.at(-1);
  try {
    const maps = await loadMaps();
    if (!watchMap) { box.innerHTML = ''; watchMap = new maps.Map(box, { center: last, zoom: 16, disableDefaultUI: true, zoomControl: true }); }
    new maps.Polyline({ map: watchMap, path: pts.map(p => ({ lat: p.lat, lng: p.lng })), strokeColor: '#1B2A4A', strokeWeight: 4 });
    if (!watchMarker) watchMarker = new maps.Marker({ map: watchMap, position: last }); else watchMarker.setPosition(last);
    watchMap.panTo(last);
  } catch {
    try {
      if (!box._lf) { box._lf = await openMap(box, last, 16); box._line = box._lf.L.polyline([], { color: '#0E1B2C', weight: 4 }).addTo(box._lf.m); box._mk = box._lf.L.marker([last.lat, last.lng], { icon: dotIcon(box._lf.L, '#E11D2E', 18) }).addTo(box._lf.m); }
      box._line.setLatLngs(pts.map(p => [p.lat, p.lng])); box._mk.setLatLng([last.lat, last.lng]); box._lf.m.panTo([last.lat, last.lng]);
      return;
    } catch {}
    box.style.height = 'auto';
    box.innerHTML = `<div class="list">${pts.slice(-5).reverse().map(p => `<a target="_blank" rel="noopener" href="${mapsLink(p)}"><span class="glyph">${icon('pin')}</span><span class="txt"><b>${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</b><small>${ago(p.at)}</small></span></a>`).join('')}</div>`;
  }
}

// ================= BUDDY SYSTEM =================
screen('buddy', 'Walk with a buddy', async el => {
  const b = local.get('buddy', null);
  if (!b) {
    el.innerHTML = `
      <p class="lead">You and a friend share location for the trip and check in every few minutes. If a check-in is missed, your buddy sees a warning.</p>
      <div class="card">
        <b>Start a session</b>
        <label class="f" for="bi">Check in every</label>
        <div class="seg" id="bi">${[5, 10, 15, 30].map((m, i) => `<button data-m="${m}" class="${i === 1 ? 'on' : ''}">${m} min</button>`).join('')}</div>
        <button class="btn btn-ink btn-big" style="margin-top:14px" id="bStart">Start and get a code</button>
      </div>
      <div class="card">
        <b>Join a friend's session</b>
        <label class="f" for="bCode">Their code</label>
        <input type="text" id="bCode" maxlength="8" autocapitalize="characters" placeholder="e.g. K7Q2MX">
        <button class="btn btn-line btn-big" style="margin-top:10px" id="bJoin">Join</button>
      </div>`;
    let mins = 10;
    $$('#bi button').forEach(x => x.onclick = () => { $$('#bi button').forEach(y => y.classList.toggle('on', y === x)); mins = +x.dataset.m; });
    $('#bStart').onclick = async e => {
      e.target.disabled = true;
      try { const t = await api('/api/track', { json: { mode: 'buddy', name: S.name || 'Buddy', intervalMin: mins } }); local.set('buddy', { code: t.code, host: true }); startLiveSharing(); render(); }
      catch (err) { toast(err.message); e.target.disabled = false; }
    };
    $('#bJoin').onclick = async () => {
      const code = $('#bCode').value.trim().toUpperCase();
      try { await api(`/api/track/${code}`); local.set('buddy', { code, host: false }); startLiveSharing(); render(); } catch (err) { toast(err.message); }
    };
    return;
  }
  el.innerHTML = `
    <div class="card" style="text-align:center">
      <p class="muted" style="margin:0">Session code</p><p class="big-code">${esc(b.code)}</p>
      <p class="fine" id="bStatus">Loading…</p>
    </div>
    <button class="btn btn-ink btn-big" id="bOk">${icon('check')} I'm OK</button>
    <div class="row2">
      <a class="btn btn-line" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Join my RakshaSetu buddy walk: ${location.origin}/track/${b.code} (code ${b.code})`)}">Send code</a>
      <a class="btn btn-line" href="/track/${esc(b.code)}">Open map</a>
    </div>
    <div id="bChecks"></div>
    <button class="btn btn-red btn-big" style="margin-top:20px" id="bEnd">End session</button>`;
  $('#bOk').onclick = async () => { try { await api(`/api/track/${b.code}/checkin`, { json: { who: S.name || 'Me' } }); toast('Checked in.'); } catch (e) { toast(e.message); } };
  $('#bEnd').onclick = async () => { if (b.host) { try { await api(`/api/track/${b.code}/end`, { json: {} }); } catch {} } local.del('buddy'); stopLiveSharingIfIdle(); render(); };
  poll(async () => {
    try {
      const t = await api(`/api/track/${b.code}`);
      if (t.status === 'ended') { local.del('buddy'); stopLiveSharingIfIdle(); $('#bStatus').textContent = 'This session has ended.'; return; }
      const due = Math.max(0, Math.round((Date.parse(t.lastCheckin) + t.intervalMin * 6e4 - Date.now()) / 6e4));
      $('#bStatus').innerHTML = t.overdue ? '<span class="lvl-high_risk">Check-in missed. Tap "I\'m OK" or call your buddy.</span>' : `Next check-in due in about ${due} min (every ${t.intervalMin} min).`;
      const cs = (t.checkins || []).slice(-6).reverse();
      $('#bChecks').innerHTML = cs.length ? `<h2 class="group">Check-ins</h2><div class="list">${cs.map(c => `<div class="li"><span class="glyph safe">${icon('check')}</span><span class="txt"><b>${esc(c.who || 'Someone')}: ${esc(c.message)}</b><small>${ago(c.at)}</small></span></div>`).join('')}</div>` : '';
    } catch (e) { $('#bStatus').textContent = e.message; }
  }, 15000);
});

// ================= SAFETY TIMER =================
screen('timer', 'Safety timer', async el => {
  const t = local.get('timer', null);
  if (t) {
    el.innerHTML = `
      <p class="lead">Tap "I'm safe" before the time runs out. If you do not, you get 30 seconds to cancel and then SOS goes out.</p>
      ${t.dest ? `<p class="muted" style="text-align:center;margin:0">Going to ${esc(t.dest)}</p>` : ''}
      <p class="big-time" id="timerLeft">--:--</p>
      <div class="bar-track"><i id="timerBar" style="width:100%"></i></div>
      <button class="btn btn-ink btn-big" style="margin-top:20px" id="tSafe">${icon('check')} I'm safe</button>
      <button class="btn btn-line btn-big" style="margin-top:8px" id="tAdd">Add 10 minutes</button>`;
    $('#tSafe').onclick = () => { local.del('timer'); toast('Timer cleared. Glad you are safe.'); go('#/'); };
    $('#tAdd').onclick = () => { const x = local.get('timer'); x.endsAt += 10 * 6e4; x.minutes += 10; local.set('timer', x); toast('Added 10 minutes.'); };
    return;
  }
  el.innerHTML = `
    <p class="lead">Set how long your trip should take. If you do not check in by then, SOS goes out with your location.</p>
    <div class="chips" id="tm">${[5, 10, 15, 20, 30, 45, 60].map(m => `<button class="chip ${m === 15 ? 'on' : ''}" data-m="${m}">${m} min</button>`).join('')}</div>
    <label class="f" for="tCustom">Or type minutes</label>
    <input type="number" id="tCustom" min="1" max="240" placeholder="e.g. 25">
    <label class="f" for="tDest">Where are you going? <span class="muted">(optional, added to the SOS message)</span></label>
    <input type="text" id="tDest" maxlength="80" placeholder="e.g. Home from Raja Park by auto">
    <button class="btn btn-ink btn-big" style="margin-top:16px" id="tStart">Start timer</button>
    <p class="fine">Keep RakshaSetu open in the background. Browsers pause pages that are fully closed.</p>`;
  let mins = 15;
  $$('#tm .chip').forEach(c => c.onclick = () => { $$('#tm .chip').forEach(x => x.classList.toggle('on', x === c)); mins = +c.dataset.m; $('#tCustom').value = ''; });
  $('#tStart').onclick = () => {
    const m = +$('#tCustom').value || mins;
    if (m < 1 || m > 240) return toast('Pick between 1 and 240 minutes.');
    local.set('timer', { endsAt: Date.now() + m * 6e4, minutes: m, dest: $('#tDest').value.trim() }); render();
  };
});

// ================= FAKE CALL =================
screen('fakecall', 'Fake call', async el => {
  el.innerHTML = `
    <p class="lead">Your phone rings with a normal-looking call screen. Use it to excuse yourself from an uncomfortable situation.</p>
    <label class="f" for="fName">Who is calling</label>
    <input type="text" id="fName" value="${esc(local.get('fakeName', 'Maa'))}" maxlength="30">
    <div class="chips" style="margin-top:8px">${['Maa', 'Papa', 'Bhaiya', 'Office', 'Riya'].map(n => `<button class="chip" data-n="${n}">${n}</button>`).join('')}</div>
    <label class="f">Ring</label>
    <div class="seg" id="fWhen"><button data-s="0">Now</button><button data-s="10" class="on">In 10 s</button><button data-s="30">In 30 s</button><button data-s="60">In 1 min</button></div>
    <button class="btn btn-ink btn-big" style="margin-top:18px" id="fGo">Schedule call</button>`;
  let s = 10;
  $$('[data-n]').forEach(c => c.onclick = () => ($('#fName').value = c.dataset.n));
  $$('#fWhen button').forEach(b => b.onclick = () => { $$('#fWhen button').forEach(x => x.classList.toggle('on', x === b)); s = +b.dataset.s; });
  $('#fGo').onclick = () => {
    const n = $('#fName').value.trim() || 'Maa'; local.set('fakeName', n);
    if (!s) return showFakeCall(n);
    toast(`Your phone will ring in ${s} seconds.`); setTimeout(() => showFakeCall(n), s * 1000);
  };
});

// ================= REPORT =================
let recorder = null, chunks = [];
screen('report', 'Report an incident', async (el, kind = 'photo') => {
  let file = null, aiFilled = false;
  el.innerHTML = `
    <div class="kinds" id="kinds">
      <button data-k="photo">${icon('camera')}Photo</button><button data-k="video">${icon('video')}Video</button>
      <button data-k="voice">${icon('mic')}Voice</button><button data-k="text">${icon('text')}Text</button>
    </div>
    <div class="card" style="margin-top:12px">
      <div id="pick"></div>
      <div class="preview" id="prev"></div>
      <div class="btn-row" id="imgTools" hidden><button class="btn btn-line" id="blur">Blur faces and number plates</button></div>
      <label class="f" for="note">What happened? <span class="muted">(optional with a photo)</span></label>
      <textarea id="note" placeholder="e.g. A man has been following me from the bus stop on JLN Marg"></textarea>
      <button class="btn btn-ink btn-big" style="margin-top:10px" id="ai">Read it with Gemini</button>
      <p class="fine" id="aiMsg"></p>
    </div>
    <form class="card" id="form">
      <div id="call112"></div>
      <label class="f" for="cat">Type</label>
      <select id="cat">${['harassment', 'stalking', 'theft', 'assault', 'accident', 'medical', 'fire', 'cyber', 'unsafe_area', 'other'].map(c => `<option value="${c}">${label(c)}</option>`).join('')}</select>
      <label class="f">How serious</label>
      <div class="seg" id="sev">${['low', 'medium', 'high', 'critical'].map(s => `<button type="button" data-s="${s}" class="${s === 'medium' ? 'on' : ''}">${label(s)}</button>`).join('')}</div>
      <label class="f" for="sum">Description</label>
      <textarea id="sum" required placeholder="What you saw or what happened"></textarea>
      <label class="f" for="act">Suggested next step</label>
      <input type="text" id="act" placeholder="Filled in by Gemini, or leave empty">
      <label class="f" for="place">Place name</label>
      <input type="text" id="place" placeholder="e.g. Raja Park market, Jaipur">
      <label class="check"><input type="checkbox" id="useLoc" checked> Attach my current location</label>
      <label class="check"><input type="checkbox" id="anon"> Report anonymously</label>
      <button class="btn btn-red btn-big" style="margin-top:16px" id="submit">Submit report</button>
    </form>`;

  const setKind = k => {
    kind = k; $$('#kinds button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
    const pick = $('#pick');
    if (k === 'photo') pick.innerHTML = `<label class="btn btn-line btn-big">${icon('camera')} Take or choose a photo<input type="file" accept="image/*" capture="environment" id="file" hidden></label>`;
    else if (k === 'video') pick.innerHTML = `<label class="btn btn-line btn-big">${icon('video')} Record or choose a video<input type="file" accept="video/*" capture="environment" id="file" hidden></label><p class="fine">Up to 15 MB.</p>`;
    else if (k === 'voice') pick.innerHTML = `<button type="button" class="btn btn-line btn-big" id="rec">${icon('mic')} Start recording</button><p class="fine">Say what happened in any language.</p>`;
    else pick.innerHTML = '';
    const f = $('#file'); if (f) f.onchange = () => setFile(f.files[0]);
    const r = $('#rec'); if (r) r.onclick = toggleRec;
  };
  const setFile = f => {
    file = f || null; const prev = $('#prev');
    if (!file) { prev.innerHTML = ''; $('#imgTools').hidden = true; return; }
    const url = URL.createObjectURL(file);
    prev.innerHTML = file.type.startsWith('image/') ? `<img src="${url}" alt="Evidence photo">` : file.type.startsWith('video/') ? `<video src="${url}" controls></video>` : `<audio src="${url}" controls></audio>`;
    $('#imgTools').hidden = !file.type.startsWith('image/');
  };
  async function toggleRec() {
    const btn = $('#rec');
    if (recorder?.state === 'recording') { recorder.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = []; recorder = new MediaRecorder(stream);
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const type = recorder.mimeType || 'audio/webm';
        setFile(new File([new Blob(chunks, { type })], 'voice-note.' + (type.includes('mp4') ? 'm4a' : 'webm'), { type }));
        btn.innerHTML = `${icon('mic')} Record again`;
      };
      recorder.start(); btn.innerHTML = `${icon('mic')} Stop recording`;
    } catch { toast('Microphone access is needed to record.'); }
  }
  $$('#kinds button').forEach(b => b.onclick = () => setKind(b.dataset.k));
  setKind(['photo', 'video', 'voice', 'text'].includes(kind) ? kind : 'photo');
  if (pendingEvidence) {
    const k = pendingEvidence.type.startsWith('video') ? 'video' : pendingEvidence.type.startsWith('audio') ? 'voice' : 'photo';
    setKind(k); setFile(pendingEvidence); pendingEvidence = null;
  }
  let sev = 'medium';
  const setSev = s => { sev = s; $$('#sev button').forEach(b => b.classList.toggle('on', b.dataset.s === s)); };
  $$('#sev button').forEach(b => b.onclick = () => setSev(b.dataset.s));

  $('#blur').onclick = async e => {
    if (!file) return; e.target.disabled = true; e.target.textContent = 'Blurring with Nano Banana…';
    try {
      const fd = new FormData(); fd.append('evidence', file);
      const out = await api('/api/redact', { method: 'POST', body: fd });
      const bin = Uint8Array.from(atob(out.data), c => c.charCodeAt(0));
      setFile(new File([bin], 'evidence-blurred.png', { type: out.mimeType }));
      toast('Faces and number plates blurred.');
    } catch (err) { toast(err.message); }
    e.target.disabled = false; e.target.textContent = 'Blur faces and number plates';
  };

  $('#ai').onclick = async e => {
    const note = $('#note').value.trim();
    if (!file && !note) return toast('Add a photo, video, voice note or a few words first.');
    e.target.disabled = true; $('#aiMsg').textContent = 'Gemini is reading your evidence…';
    try {
      const fd = new FormData(); if (file) fd.append('evidence', file); fd.append('note', note); fd.append('lang', S.lang);
      const r = await api('/api/analyze', { method: 'POST', body: fd });
      $('#cat').value = r.category; setSev(r.severity); $('#sum').value = r.summary; $('#act').value = r.recommended_action;
      $('#call112').innerHTML = r.call_112 ? '<div class="note red"><b>This sounds urgent.</b> Call 112 now. You can submit the report after. <a href="tel:112">Call 112</a></div>' : '';
      aiFilled = true; $('#aiMsg').textContent = 'Filled in by Gemini. Check it and change anything that is wrong.';
      $('#form').scrollIntoView({ behavior: 'smooth' });
    } catch (err) { $('#aiMsg').textContent = `${err.message} You can still fill the form yourself.`; }
    e.target.disabled = false;
  };

  $('#form').onsubmit = async e => {
    e.preventDefault();
    const btn = $('#submit'); btn.disabled = true; btn.textContent = 'Submitting…';
    try {
      const fd = new FormData();
      fd.append('category', $('#cat').value); fd.append('severity', sev);
      fd.append('summary', $('#sum').value.trim() || $('#note').value.trim()); fd.append('recommended_action', $('#act').value.trim());
      fd.append('place', $('#place').value.trim()); fd.append('anonymous', $('#anon').checked); fd.append('aiGenerated', aiFilled);
      if ($('#useLoc').checked) { const l = await getLocation(); if (l) { fd.append('lat', l.lat); fd.append('lng', l.lng); } }
      if (file) { fd.append('evidence', file); fd.append('evidenceSha256', await sha256(file)); }
      const saved = await api('/api/reports', { method: 'POST', body: fd });
      local.set('myReports', [saved.id, ...local.get('myReports', [])].slice(0, 100));
      toast('Report submitted.'); go(`#/doc/${saved.id}`);
    } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = 'Submit report'; }
  };
}, 'report');

// ================= REPORT DOCUMENT (print to PDF) =================
screen('doc', 'Incident report', async (el, id) => {
  const r = await api(`/api/reports/${encodeURIComponent(id)}`);
  el.innerHTML = `
    <div class="no-print btn-row" style="margin-top:0;margin-bottom:12px"><button class="btn btn-ink" id="pdf">Download PDF</button><a class="btn btn-line" href="#/reports">All reports</a></div>
    <article class="doc">
      <h2>RakshaSetu incident report</h2>
      <p class="fine" style="color:#555">Generated ${new Date().toLocaleString()}</p>
      <dl>
        <dt>Report ID</dt><dd class="hash">${esc(r.id)}</dd>
        <dt>Filed</dt><dd>${new Date(r.createdAt).toLocaleString()}</dd>
        <dt>Type</dt><dd style="text-transform:capitalize">${esc(label(r.category))}</dd>
        <dt>Severity</dt><dd style="text-transform:capitalize">${esc(r.severity)}</dd>
        <dt>Place</dt><dd>${esc(r.place || 'Not given')}</dd>
        <dt>Location</dt><dd>${r.lat ? `${r.lat}, ${r.lng}<br><span class="fine">${mapsLink(r)}</span>` : 'Not shared'}</dd>
        <dt>Description</dt><dd>${esc(r.summary)}</dd>
        <dt>Suggested step</dt><dd>${esc(r.recommended_action || '-')}</dd>
        <dt>Evidence</dt><dd>${r.evidenceUri ? 'Stored in Google Cloud Storage' : r.evidenceSha256 ? 'Attached (kept by reporter)' : 'None'}</dd>
        <dt>Evidence SHA-256</dt><dd class="hash">${esc(r.evidenceSha256 || '-')}</dd>
        <dt>Filed by</dt><dd>${r.anonymous ? 'Anonymous' : 'RakshaSetu user'}</dd>
        <dt>AI assisted</dt><dd>${r.aiGenerated ? 'Yes, Gemini drafted the form and the reporter confirmed it' : 'No'}</dd>
      </dl>
      <p class="fine" style="color:#555">The SHA-256 fingerprint lets anyone check that the evidence file has not been changed since this report was filed. To file an FIR, take this report to the nearest police station or use your state's e-FIR portal. Any police station must register a Zero FIR whatever the location of the incident.</p>
    </article>`;
  $('#pdf').onclick = () => window.print();
});

// ================= REPORTS LIST =================
screen('reports', 'All reports', async el => {
  el.innerHTML = `
    <div class="card">
      <div class="row2">
        <div><label class="f" for="fc" style="margin-top:0">Type</label><select id="fc"><option value="">All types</option>${['harassment', 'stalking', 'theft', 'assault', 'accident', 'medical', 'fire', 'cyber', 'unsafe_area', 'other'].map(c => `<option value="${c}">${label(c)}</option>`).join('')}</select></div>
        <div><label class="f" for="fs" style="margin-top:0">Severity</label><select id="fs"><option value="">All</option><option>critical</option><option>high</option><option>medium</option><option>low</option></select></div>
      </div>
      <label class="f" for="fd">Since</label>
      <select id="fd"><option value="">Any time</option><option value="1">Last 24 hours</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select>
      <label class="check"><input type="checkbox" id="fm"> Only my reports</label>
    </div>
    <div class="feed" id="rl"></div>`;
  const load = async () => {
    const q = new URLSearchParams();
    if ($('#fc').value) q.set('category', $('#fc').value);
    if ($('#fs').value) q.set('severity', $('#fs').value);
    if ($('#fd').value) q.set('from', new Date(Date.now() - $('#fd').value * 864e5).toISOString());
    let list = await api('/api/reports?' + q);
    if ($('#fm').checked) { const mine = new Set(local.get('myReports', [])); list = list.filter(r => mine.has(r.id)); }
    $('#rl').innerHTML = list.length ? list.map(r => `<a href="#/doc/${esc(r.id)}" style="text-decoration:none;display:block">${feedItem(r)}</a>`).join('') : '<div class="empty"><b>No reports match</b>Try a wider filter.</div>';
  };
  ['fc', 'fs', 'fd', 'fm'].forEach(id => ($('#' + id).onchange = load));
  await load();
});

// ================= MAP: incidents + safer route =================
screen('map', 'Map', async (el, sub) => {
  el.innerHTML = `
    <div class="seg" id="mtab"><button data-t="inc">Incidents</button><button data-t="route">Safer route</button></div>
    <div id="mbody" style="margin-top:12px"></div>`;
  const show = t => {
    $$('#mtab button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    (t === 'route' ? routeView : incidentView)($('#mbody'));
  };
  $$('#mtab button').forEach(b => b.onclick = () => show(b.dataset.t));
  show(sub === 'route' ? 'route' : 'inc');
}, 'map');

async function incidentView(box) {
  box.innerHTML = `<div class="map" id="imap"></div>
    <div class="legend">${Object.entries(SEV_COLOR).map(([k, c]) => `<span><i style="background:${c}"></i>${k}</span>`).join('')}</div>
    <div class="feed" id="ilist"></div>`;
  const [reports, ratings] = await Promise.all([api('/api/reports'), api('/api/ratings').catch(() => [])]);
  const pts = reports.filter(r => r.lat !== null && r.lat !== undefined);
  $('#ilist').innerHTML = reports.slice(0, 10).map(feedItem).join('');
  try {
    const maps = await loadMaps();
    const loc = S.loc || (pts[0] ? { lat: pts[0].lat, lng: pts[0].lng } : JAIPUR);
    const map = new maps.Map($('#imap'), { center: loc, zoom: 13, disableDefaultUI: true, zoomControl: true, clickableIcons: false });
    const info = new maps.InfoWindow();
    for (const r of pts) {
      const c = new maps.Circle({ map, center: { lat: r.lat, lng: r.lng }, radius: { low: 120, medium: 180, high: 240, critical: 300 }[r.severity] || 150, strokeWeight: 0, fillColor: SEV_COLOR[r.severity] || '#888', fillOpacity: 0.4, clickable: true });
      c.addListener('click', () => { info.setContent(`<b style="text-transform:capitalize">${esc(label(r.category))}</b><br>${esc(r.summary).slice(0, 140)}`); info.setPosition(c.getCenter()); info.open(map); });
    }
    for (const r of ratings.filter(x => x.lat)) new maps.Marker({ map, position: { lat: r.lat, lng: r.lng }, label: { text: String(r.safety), color: '#fff', fontWeight: '700' }, title: r.place });
    if (S.loc) new maps.Marker({ map, position: S.loc, title: 'You are here', icon: { path: maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#1B2A4A', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 } });
  } catch (e) {
    // No Google Maps key: OpenStreetMap so the map still works.
    try {
      const centre = S.loc || (pts[0] ? { lat: pts[0].lat, lng: pts[0].lng } : JAIPUR);
      const { L, m } = await openMap($('#imap'), centre, 12);
      for (const r of pts) L.circle([r.lat, r.lng], { radius: { low: 150, medium: 220, high: 300, critical: 380 }[r.severity] || 200, color: SEV_COLOR[r.severity], fillColor: SEV_COLOR[r.severity], fillOpacity: .35, weight: 1 })
        .addTo(m).bindPopup(`<b>${esc(label(r.category))}</b><br>${esc(r.summary).slice(0, 140)}`);
      for (const r of ratings.filter(x => x.lat)) L.marker([r.lat, r.lng], { icon: dotIcon(L, '#F4A300', 14), title: r.place }).addTo(m).bindPopup(`<b>${esc(r.place)}</b><br>Safety ${r.safety}/5`);
      if (S.loc) L.marker([S.loc.lat, S.loc.lng], { icon: dotIcon(L, '#2563EB', 16), title: 'You are here' }).addTo(m);
    } catch (err) {
      $('#imap').style.height = 'auto';
      $('#imap').innerHTML = `<div class="empty">${esc(err.message)} Reports are listed below.</div>`;
    }
  }
}

async function routeView(box) {
  box.innerHTML = `
    <div class="card">
      <label class="f" for="dest" style="margin-top:0">Where are you going?</label>
      <input type="search" id="dest" placeholder="e.g. Jaipur Junction railway station">
      <label class="f">Travelling by</label>
      <div class="seg" id="mode"><button data-m="WALKING" class="on">Walking</button><button data-m="DRIVING">Car or auto</button><button data-m="TWO_WHEELER">Two-wheeler</button></div>
      <button class="btn btn-ink btn-big" style="margin-top:12px" id="find">Find the safer route</button>
    </div>
    <div class="map" id="rmap" hidden></div>
    <div class="route-pick" id="rpick"></div>`;
  let mode = 'WALKING';
  $$('#mode button').forEach(b => b.onclick = () => { $$('#mode button').forEach(x => x.classList.toggle('on', x === b)); mode = b.dataset.m; });
  $('#find').onclick = async e => {
    const dest = $('#dest').value.trim(); if (!dest) return toast('Type a destination.');
    e.target.disabled = true;
    try {
      const origin = await getLocation(); if (!origin) throw new Error('Turn on location to plan a route.');
      let maps;
      try { maps = await loadMaps(); } catch {
        window.open(`https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${encodeURIComponent(dest)}&travelmode=${mode === 'WALKING' ? 'walking' : 'driving'}`, '_blank');
        throw new Error('Opened Google Maps. Add a Maps key to compare routes here.');
      }
      const reports = (await api('/api/reports')).filter(r => r.lat !== null && r.lat !== undefined);
      const svc = new maps.DirectionsService();
      const res = await svc.route({ origin, destination: dest + (/(india|jaipur)/i.test(dest) ? '' : ', India'), travelMode: maps.TravelMode[mode] || maps.TravelMode.WALKING, provideRouteAlternatives: true, region: 'in' });
      const W = { low: 1, medium: 2, high: 4, critical: 6 };
      const scored = res.routes.map((r, i) => {
        const path = r.overview_path.map(p => ({ lat: p.lat(), lng: p.lng() }));
        let risk = 0, hits = 0;
        for (const rep of reports) { if (path.some(p => kmBetween(p, rep) < 0.25)) { risk += W[rep.severity] || 1; hits++; } }
        return { i, r, risk, hits, dist: r.legs[0].distance.text, dur: r.legs[0].duration.text };
      });
      const best = [...scored].sort((a, b) => a.risk - b.risk || a.r.legs[0].duration.value - b.r.legs[0].duration.value)[0];
      $('#rmap').hidden = false;
      const map = new maps.Map($('#rmap'), { center: origin, zoom: 14, disableDefaultUI: true, zoomControl: true });
      const lines = scored.map(s => new maps.Polyline({ map, path: s.r.overview_path, strokeColor: s === best ? '#1F7A4D' : '#8A94A6', strokeOpacity: s === best ? 1 : 0.6, strokeWeight: s === best ? 6 : 4, zIndex: s === best ? 2 : 1 }));
      for (const rep of reports) new maps.Circle({ map, center: { lat: rep.lat, lng: rep.lng }, radius: 120, strokeWeight: 0, fillColor: SEV_COLOR[rep.severity], fillOpacity: 0.35 });
      const b = new maps.LatLngBounds(); best.r.overview_path.forEach(p => b.extend(p)); map.fitBounds(b);
      const pick = s => { lines.forEach((l, k) => l.setOptions({ strokeColor: k === s.i ? '#1F7A4D' : '#8A94A6', strokeWeight: k === s.i ? 6 : 4, zIndex: k === s.i ? 2 : 1 })); $$('#rpick button').forEach((x, k) => x.classList.toggle('on', k === s.i)); };
      $('#rpick').innerHTML = scored.map(s => `<button><b>${s === best ? 'Safer route' : 'Route ' + (s.i + 1)}</b>: ${esc(s.dur)}, ${esc(s.dist)}<br><small class="muted">${s.hits ? `${s.hits} reported incident${s.hits > 1 ? 's' : ''} along the way` : 'No reported incidents along the way'}</small></button>`).join('')
        + `<a class="btn btn-ink btn-big" target="_blank" rel="noopener" id="nav">Start in Google Maps</a>`;
      $$('#rpick button').forEach((x, k) => x.onclick = () => pick(scored[k]));
      pick(best);
      $('#nav').href = `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${encodeURIComponent(dest)}&travelmode=${mode === 'WALKING' ? 'walking' : mode === 'TWO_WHEELER' ? 'two-wheeler' : 'driving'}`;
    } catch (err) { toast(err.message, 5000); }
    e.target.disabled = false;
  };
}

// ================= SAFETY SCORE + AI THREAT =================
screen('score', 'Safety score', async el => {
  el.innerHTML = `<p class="muted">Getting your location…</p>`;
  const loc = await getLocation();
  if (!loc) { el.innerHTML = '<div class="note">Turn on location to get a safety score for where you are.</div>'; return; }
  el.innerHTML = `<p class="muted">Checking reports near you…</p>`;
  const r = await api('/api/threat', { json: { lat: loc.lat, lng: loc.lng, lang: S.lang, hour: new Date().getHours() } });
  const word = { safe: 'Looks safe', moderate: 'Stay alert', high_risk: 'High risk' }[r.level] || r.level;
  const share = `RakshaSetu safety check near ${mapsLink(loc)}: ${word} (${r.score}/100). ${r.summary}`;
  el.innerHTML = `
    <div class="card">
      <div class="score"><div class="score-num lvl-${esc(r.level)}">${r.score}<small>/100</small></div>
      <div><b class="lvl-${esc(r.level)}" style="font-size:1.3rem">${esc(word)}</b><br><span class="muted">${r.nearbyCount} report${r.nearbyCount === 1 ? '' : 's'} within 3 km</span></div></div>
      <p>${esc(r.summary)}</p>
      <ul class="tips">${(r.tips || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <p class="fine">${r.ai ? 'Written by Gemini from community reports and the time of day.' : 'Based on community reports and the time of day.'}</p>
    </div>
    <div class="btn-row"><a class="btn btn-ink" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(share)}">Warn a friend</a><a class="btn btn-line" href="#/map/route">Find a safer route</a></div>
    ${r.nearby?.length ? `<h2 class="group">Closest reports</h2><div class="feed">${r.nearby.map(x => feedItem(x).replace('</article>', `<div class="meta">${x.distanceKm} km away</div></article>`)).join('')}</div>` : ''}`;
}, 'home');

// ================= VISION SCAN =================
screen('vision', 'Scan my surroundings', async el => {
  el.innerHTML = `
    <p class="lead">Take a photo of where you are. Gemini looks at lighting, crowd, exits and hazards and tells you what to do. Nothing is saved.</p>
    <label class="btn btn-ink btn-big">${icon('camera')} Take a photo<input type="file" accept="image/*" capture="environment" id="vf" hidden></label>
    <div class="preview" id="vp"></div><div id="vr"></div>`;
  $('#vf').onchange = async () => {
    const f = $('#vf').files[0]; if (!f) return;
    $('#vp').innerHTML = `<img src="${URL.createObjectURL(f)}" alt="Your surroundings">`;
    $('#vr').innerHTML = '<p class="muted">Gemini is looking…</p>';
    try {
      const fd = new FormData(); fd.append('photo', f); fd.append('lang', S.lang);
      const r = await api('/api/vision', { method: 'POST', body: fd });
      const word = { safe: 'Looks safe', caution: 'Be careful', danger: 'Get away' }[r.level];
      $('#vr').innerHTML = `<div class="card" style="margin-top:12px"><b class="lvl-${esc(r.level)}" style="font-size:1.4rem">${word}</b>
        <ul class="tips">${r.observations.map(o => `<li>${esc(o)}</li>`).join('')}</ul><p><b>${esc(r.advice)}</b></p></div>
        ${r.level === 'danger' ? '<a class="btn btn-red btn-big" href="tel:112">Call 112</a>' : ''}`;
    } catch (e) { $('#vr').innerHTML = `<div class="note red">${esc(e.message)}</div>`; }
  };
}, 'home');

// ================= EVIDENCE LOCKER =================
screen('evidence', 'Evidence locker', async el => {
  el.innerHTML = `
    <p class="lead">Capture proof quietly. Each file is stamped with time, place and a fingerprint, and stays on this phone until you attach it to a report.</p>
    <div class="row2">
      <label class="btn btn-ink">${icon('camera')} Photo<input type="file" accept="image/*" capture="environment" id="ef1" hidden></label>
      <label class="btn btn-ink">${icon('video')} Video<input type="file" accept="video/*" capture="environment" id="ef2" hidden></label>
    </div>
    <div id="el" style="margin-top:16px"></div>`;
  const draw = async () => {
    const items = (await vault.all()).sort((a, b) => b.at - a.at);
    $('#el').innerHTML = items.length ? `<div class="list">${items.map(x => `<div class="li"><span class="glyph">${icon(x.blob.type.startsWith('video') ? 'video' : x.blob.type.startsWith('audio') ? 'mic' : 'camera')}</span>
      <span class="txt"><b>${new Date(x.at).toLocaleString()}</b><small>${x.loc ? `${x.loc.lat.toFixed(4)}, ${x.loc.lng.toFixed(4)}` : 'No location'}. Fingerprint ${x.hash.slice(0, 12)}…</small>
      <span class="btn-row" style="margin-top:6px"><button class="btn btn-line" data-use="${x.id}">Attach to report</button><button class="btn btn-quiet" data-del="${x.id}">Delete</button></span></span></div>`).join('')}</div>`
      : '<div class="empty"><b>Locker is empty</b>Photos and videos you capture here show up in this list.</div>';
    $$('[data-use]').forEach(b => b.onclick = () => { pendingEvidence = new File([items.find(i => i.id === b.dataset.use).blob], 'evidence', { type: items.find(i => i.id === b.dataset.use).blob.type }); go('#/report'); });
    $$('[data-del]').forEach(b => b.onclick = async () => { await vault.del(b.dataset.del); draw(); });
  };
  const save = async f => {
    if (!f) return;
    const [hash, loc] = await Promise.all([sha256(f), getLocation()]);
    await vault.add({ id: crypto.randomUUID(), at: Date.now(), loc, hash, blob: f });
    toast('Saved to your locker.'); draw();
  };
  $('#ef1').onchange = e => save(e.target.files[0]);
  $('#ef2').onchange = e => save(e.target.files[0]);
  try { await draw(); } catch { $('#el').innerHTML = '<div class="note">This browser does not allow storing files. Use Report instead.</div>'; }
}, 'home');

// ================= RATINGS =================
screen('ratings', 'Place ratings', async el => {
  el.innerHTML = `
    <div id="ravg"></div>
    <form class="card" id="rf">
      <b>Rate a place</b>
      <label class="f" for="rp">Place</label><input type="text" id="rp" required placeholder="e.g. Sindhi Camp bus stand">
      <label class="f" for="ra">Area or address</label><input type="text" id="ra" placeholder="Optional">
      <label class="f">How safe did it feel?</label><div class="stars" id="rs" role="radiogroup">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-v="${n}" aria-label="${n} of 5">★</button>`).join('')}</div>
      <label class="f">Lighting</label><div class="stars" id="rl2">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-v="${n}" aria-label="Lighting ${n} of 5">★</button>`).join('')}</div>
      <label class="f">How crowded</label><div class="seg" id="rc"><button type="button" data-v="empty">Empty</button><button type="button" data-v="some" class="on">Some people</button><button type="button" data-v="busy">Busy</button></div>
      <label class="f">When were you there</label><div class="seg" id="rt"><button type="button" data-v="morning">Morning</button><button type="button" data-v="afternoon">Afternoon</button><button type="button" data-v="evening" class="on">Evening</button><button type="button" data-v="night">Night</button></div>
      <label class="f" for="rr">Review</label><textarea id="rr" placeholder="What made it feel safe or unsafe?"></textarea>
      <label class="check"><input type="checkbox" id="rloc" checked> I am at this place now (adds it to the map)</label>
      <button class="btn btn-ink btn-big" style="margin-top:14px">Post rating</button>
    </form>
    <h2 class="group">Recent ratings</h2><div class="feed" id="rlist"></div>`;
  const v = { safety: 0, lighting: 0, crowd: 'some', time: 'evening' };
  const stars = (id, key) => $$(`#${id} button`).forEach(b => b.onclick = () => { v[key] = +b.dataset.v; $$(`#${id} button`).forEach(x => x.classList.toggle('on', +x.dataset.v <= v[key])); });
  stars('rs', 'safety'); stars('rl2', 'lighting');
  const segs = (id, key) => $$(`#${id} button`).forEach(b => b.onclick = () => { v[key] = b.dataset.v; $$(`#${id} button`).forEach(x => x.classList.toggle('on', x === b)); });
  segs('rc', 'crowd'); segs('rt', 'time');
  const load = async () => {
    const list = await api('/api/ratings');
    const avg = list.length ? (list.reduce((s, r) => s + r.safety, 0) / list.length).toFixed(1) : null;
    $('#ravg').innerHTML = `<div class="stat-row" style="margin-bottom:14px"><div><b>${avg ?? '-'}</b><span>Average safety</span></div><div><b>${list.length}</b><span>Ratings</span></div><div><b>${list.filter(r => r.time === 'night').length}</b><span>At night</span></div></div>`;
    $('#rlist').innerHTML = list.length ? list.slice(0, 30).map(r => `<article><header><h3 style="text-transform:none">${esc(r.place)}</h3><span class="tag ${r.safety >= 4 ? 'sev-low' : r.safety >= 3 ? 'sev-medium' : 'sev-high'}">Safety ${r.safety}/5</span></header>
      ${r.review ? `<p>${esc(r.review)}</p>` : ''}<div class="meta">${esc(r.address || '')} Lighting ${r.lighting || '-'}/5, ${esc(r.crowd)} crowd, ${esc(r.time)}. ${ago(r.createdAt)}</div></article>`).join('')
      : '<div class="empty"><b>No ratings yet</b>Rate a place you know well.</div>';
  };
  $('#rf').onsubmit = async e => {
    e.preventDefault();
    if (!v.safety) return toast('Pick a safety rating.');
    const body = { place: $('#rp').value, address: $('#ra').value, review: $('#rr').value, ...v };
    if ($('#rloc').checked) { const l = await getLocation(); if (l) Object.assign(body, { lat: l.lat, lng: l.lng }); }
    try { await api('/api/ratings', { json: body }); toast('Rating posted.'); e.target.reset(); v.safety = v.lighting = 0; $$('.stars button').forEach(b => b.classList.remove('on')); load(); } catch (err) { toast(err.message); }
  };
  await load();
}, 'home');

// ================= FORUM =================
screen('forum', 'Community', async el => {
  el.innerHTML = `
    <form class="card" id="pf">
      <div class="seg" id="pk"><button type="button" data-v="tip" class="on">Tip</button><button type="button" data-v="warning">Warning</button><button type="button" data-v="question">Question</button></div>
      <label class="f" for="pt">Your post</label><textarea id="pt" maxlength="600" placeholder="e.g. Street lights on the Malviya Nagar flyover service road are out after 9 pm"></textarea>
      <label class="f" for="pa">Area</label><input type="text" id="pa" placeholder="e.g. Malviya Nagar, Jaipur">
      <label class="check"><input type="checkbox" id="pan"> Post anonymously</label>
      <button class="btn btn-ink btn-big" style="margin-top:12px">Post</button>
    </form>
    <div class="feed" id="pl"></div>`;
  let kind = 'tip';
  $$('#pk button').forEach(b => b.onclick = () => { kind = b.dataset.v; $$('#pk button').forEach(x => x.classList.toggle('on', x === b)); });
  const load = async () => {
    const list = await api('/api/posts');
    $('#pl').innerHTML = list.length ? list.map(p => `<article><header><h3 style="text-transform:none">${esc(p.author)}</h3><span class="tag ${p.kind === 'warning' ? 'sev-high' : p.kind === 'question' ? '' : 'sev-low'}">${esc(p.kind)}</span></header>
      <p>${esc(p.text)}</p><div class="meta">${esc(p.area ? p.area + ', ' : '')}${ago(p.createdAt)} <button class="btn btn-quiet" style="padding:2px 6px" data-h="${esc(p.id)}">Helpful (${p.helpful || 0})</button></div></article>`).join('')
      : '<div class="empty"><b>No posts yet</b>Share a safety tip for your area.</div>';
    $$('[data-h]').forEach(b => b.onclick = async () => { await api(`/api/posts/${b.dataset.h}/helpful`, { json: {} }).catch(() => {}); load(); });
  };
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    try { await api('/api/posts', { json: { text: $('#pt').value, area: $('#pa').value, kind, anonymous: $('#pan').checked, author: S.name } }); e.target.reset(); toast('Posted.'); load(); } catch (err) { toast(err.message); }
  };
  await load();
}, 'home');

// ================= ANALYTICS =================
screen('analytics', 'Area trends', async el => {
  const s = await api('/api/stats');
  const cats = Object.entries(s.byCategory).sort((a, b) => b[1] - a[1]);
  const maxC = Math.max(1, ...cats.map(c => c[1]));
  const days = Object.entries(s.byDay); const maxD = Math.max(1, ...days.map(d => d[1]));
  el.innerHTML = `
    <div class="stat-row"><div><b>${s.reports24h}</b><span>Reports, 24 h</span></div><div><b>${s.sos24h}</b><span>SOS, 24 h</span></div><div><b>${s.reports}</b><span>All reports</span></div></div>
    <h2 class="group">Reports per day, last 7 days</h2>
    <div class="card"><div class="days">${days.map(([d, n]) => `<div><b>${n}</b><i style="height:${(n / maxD) * 80}%"></i>${new Date(d).toLocaleDateString([], { weekday: 'short' })}</div>`).join('')}</div></div>
    <h2 class="group">By type</h2>
    <div class="card">${cats.length ? `<div class="bars">${cats.map(([c, n]) => `<div><span class="lbl">${esc(label(c))}</span><i style="width:${(n / maxC) * 100}%"></i><b>${n}</b></div>`).join('')}</div>` : '<p class="muted">No reports yet.</p>'}</div>
    <h2 class="group">By severity</h2>
    <div class="card"><div class="bars">${['critical', 'high', 'medium', 'low'].map(k => `<div><span class="lbl">${k}</span><i style="width:${((s.bySeverity[k] || 0) / Math.max(1, s.reports)) * 100}%;background:${SEV_COLOR[k]}"></i><b>${s.bySeverity[k] || 0}</b></div>`).join('')}</div></div>`;
}, 'home');

// ================= NEARBY =================
screen('nearby', 'Near me', async el => {
  const l = await getLocation();
  const at = l ? `/@${l.lat},${l.lng},15z` : '';
  const q = x => `https://www.google.com/maps/search/${encodeURIComponent(x)}${at}`;
  el.innerHTML = `
    ${l ? '' : '<div class="note">Location is off, so results are not centred on you.</div>'}
    <div class="list">
      ${[['police station', 'shield', 'Police stations'], ['hospital', 'hospital', 'Hospitals'], ['pharmacy', 'plus', 'Pharmacies open now'], ['fire station', 'alert', 'Fire stations'], ['metro station', 'map', 'Metro and bus stations']]
        .map(([s, ic, t]) => `<a target="_blank" rel="noopener" href="${q(s)}"><span class="glyph">${icon(ic)}</span><span class="txt"><b>${t}</b><small>Opens Google Maps</small></span>${icon('chev', 'i chev')}</a>`).join('')}
    </div>
    <h2 class="group">Helplines</h2>
    <div class="list">
      ${[['112', 'Emergency (police, fire, ambulance)'], ['1091', 'Women helpline'], ['181', 'Women helpline (state)'], ['108', 'Ambulance'], ['101', 'Fire'], ['1930', 'Cyber fraud'], ['1098', 'Child helpline'], ['15100', 'Free legal aid (NALSA)']]
        .map(([n, t]) => `<a href="tel:${n}"><span class="glyph">${icon('phone')}</span><span class="txt"><b>${n}</b><small>${t}</small></span></a>`).join('')}
    </div>`;
}, 'home');

// ================= ASSISTANT / LEGAL AID / SELF DEFENSE =================
const MODES = {
  assistant: { name: 'Safety', intro: 'Ask what to do right now: someone following you, an accident, a fraud call. Answers always start with 112 when life is at risk.',
    chips: ['Someone is following me', 'Bleeding that will not stop', 'Got a call asking for my OTP', 'Auto driver took a wrong road'] },
  legal: { name: 'Legal aid', intro: 'Your rights, in plain words: FIR, Zero FIR, harassment, cyber crime. This is general information, not a lawyer.',
    chips: ['Police refused my FIR', 'What is a Zero FIR?', 'How to report online harassment', 'Can I file a complaint online?'] },
  selfdefense: { name: 'Self defense', intro: 'Simple ways to stay out of trouble and break free if grabbed. The goal is always to get away and call 112.',
    chips: ['Someone grabs my wrist', 'Walking alone at night', 'Harassed in a crowded bus', 'Being followed by a bike'] }
};
const chatHist = { assistant: [], legal: [], selfdefense: [] };
let sayAudio = null;
async function say(text, btn) {
  try { sayAudio?.pause(); speechSynthesis?.cancel(); } catch {}
  if (btn) btn.disabled = true;
  try {
    if (STATIC) throw new Error('tts');
    const r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
    if (!r.ok) throw new Error('tts');
    sayAudio = new Audio(URL.createObjectURL(await r.blob())); await sayAudio.play();
  } catch {
    try { const u = new SpeechSynthesisUtterance(text); u.lang = ({ en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN' })[S.lang] || 'en-IN'; speechSynthesis.speak(u); } catch { toast('This browser cannot read aloud.'); }
  }
  if (btn) btn.disabled = false;
}
screen('assistant', 'Ask for help', async (el, mode = 'assistant') => {
  if (!MODES[mode]) mode = 'assistant';
  const m = MODES[mode];
  el.innerHTML = `
    <div class="seg" id="am">${Object.entries(MODES).map(([k, v]) => `<button data-m="${k}" class="${k === mode ? 'on' : ''}">${v.name}</button>`).join('')}</div>
    <p class="lead" style="margin-top:12px">${m.intro}</p>
    <div class="row2" style="grid-template-columns:1fr auto;align-items:center"><span class="fine">Reply language</span>
      <select id="al" style="width:auto">${Object.entries(S.config.languages).map(([k, v]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="chat" id="chat"></div>
    <div class="chips" id="ach">${m.chips.map(c => `<button class="chip">${esc(c)}</button>`).join('')}</div>
    <form class="composer" id="af"><input type="text" id="ai2" placeholder="Type your question" autocomplete="off" aria-label="Your question"><button class="btn btn-ink">Send</button></form>`;
  $$('#am button').forEach(b => b.onclick = () => go('#/assistant/' + b.dataset.m));
  $('#al').onchange = e => { S.lang = e.target.value; local.set('lang', S.lang); };
  const hist = chatHist[mode];
  const ACT = {
    share_live_location: () => ['Share my live location', async () => { await startTrack(); go('#/track'); }],
    start_safety_timer: a => [`Start a ${Math.min(120, Math.max(5, +a.minutes || 15))} minute safety timer`, () => { const m = Math.min(120, Math.max(5, +a.minutes || 15)); local.set('timer', { endsAt: Date.now() + m * 6e4, minutes: m }); go('#/timer'); }],
    call_helpline: a => [`Call ${esc(a.number || '112')}`, () => { location.href = 'tel:' + (a.number || '112'); }],
    start_fake_call: a => [`Fake call from ${esc(a.caller || 'Maa')} in 10 s`, () => { toast('Your phone will ring in 10 seconds.'); setTimeout(() => showFakeCall(a.caller || 'Maa'), 10000); }],
    open_report: () => ['Open the report form', () => go('#/report')]
  };
  const draw = () => {
    const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)([^*\n]+?)\*/g, '$1<i>$2</i>');
    $('#chat').innerHTML = hist.map((h, i) => `<div class="msg ${h.role}"><div class="mt">${md(h.text)}</div>
      ${h.sources?.length ? `<div class="srcs">Sources: ${h.sources.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>`).join('')}</div>` : ''}
      ${h.actions?.length ? `<div class="acts-row">${h.actions.map((a, k) => ACT[a.name] ? `<button class="btn btn-ink" data-act="${i}:${k}">${ACT[a.name](a.args || {})[0]}</button>` : '').join('')}</div>` : ''}
      ${h.role === 'model' ? `<button class="listen" data-say="${i}" aria-label="Read this answer aloud">${icon('mic')} Listen</button>` : ''}</div>`).join('');
    $$('[data-act]').forEach(b => b.onclick = () => { const [i, k] = b.dataset.act.split(':').map(Number); const a = hist[i].actions[k]; ACT[a.name](a.args || {})[1](); });
    $$('[data-say]').forEach(b => b.onclick = () => say(hist[+b.dataset.say].text.replace(/[*#_]/g, ''), b));
  };
  draw();
  const send = async text => {
    if (!text) return;
    $('#ach').hidden = true;
    const before = hist.slice();
    hist.push({ role: 'user', text }); draw();
    $('#chat').insertAdjacentHTML('beforeend', '<div class="msg model muted" id="typing">Thinking…</div>');
    $('#ai2').value = '';
    try { const r = await api('/api/chat', { json: { message: text, history: before.map(h => ({ role: h.role, text: h.text })), lang: S.lang, mode } }); hist.push({ role: 'model', text: r.reply, actions: r.actions || [], sources: r.sources || [] }); }
    catch (e) { hist.push({ role: 'model', text: `${e.message}\nIf you are in danger, call 112 now.` }); }
    draw(); $('#chat').lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  $$('#ach .chip').forEach(c => c.onclick = () => send(c.textContent));
  $('#af').onsubmit = e => { e.preventDefault(); send($('#ai2').value.trim()); };
}, 'assistant');

// ================= ME =================
screen('me', 'Me', async el => {
  const c = contacts();
  el.innerHTML = `
    <div class="card">
      <label class="f" for="mn" style="margin-top:0">Your name</label><input type="text" id="mn" value="${esc(S.name)}" placeholder="Shown in SOS messages">
      <label class="f" for="mp">Your phone</label><input type="tel" id="mp" value="${esc(S.phone)}" placeholder="Optional">
      <p class="fine">Saved only on this phone.</p>
    </div>
    <div class="list">
      ${row('#/contacts', 'contacts', 'Trusted contacts', c.length ? `${c.length} saved${c.find(x => x.primary) ? `, primary: ${esc(c.find(x => x.primary).name)}` : ''}` : 'Add people who get your SOS')}
      ${row('#/campus', 'shield', 'College, hostel or workplace', local.get('org', null) ? esc(local.get('org').name) : 'Join so their security gets your SOS', local.get('org', null) ? 'safe' : '')}
      ${row('#/zones', 'zone', 'Safe zones', 'Home, college, office. Alerts when you arrive or leave')}
      ${row('#/reports', 'report', 'My reports', `${local.get('myReports', []).length} filed from this phone`)}
      ${row('#/evidence', 'lock', 'Evidence locker', 'Files kept on this phone')}
      ${row('#/settings', 'gear', 'Settings', 'Voice SOS, shake, silent SOS, lock, language')}
      ${row('#/control', 'chart', 'Control room', 'What responders see: live SOS and reports')}
      ${row('#/business', 'shield', 'For hostels, colleges and companies', 'Plans and free pilot')}
    </div>
    <p class="fine" style="margin-top:18px">RakshaSetu by Team Sant. Built on Gemini and Google Cloud. In an emergency always call 112.</p>`;
  $('#mn').onchange = e => { S.name = e.target.value.trim(); local.set('name', S.name); toast('Saved.'); };
  $('#mp').onchange = e => { S.phone = e.target.value.trim(); local.set('phone', S.phone); toast('Saved.'); };
}, 'me');

screen('contacts', 'Trusted contacts', async el => {
  const draw = () => {
    const c = contacts();
    el.innerHTML = `
      <p class="lead">These people get your SOS message and live location. Up to 10. Your primary contact is listed first.</p>
      <div class="list">${c.length ? c.map((x, i) => `<div class="li"><span class="glyph ${x.primary ? 'safe' : ''}">${icon('user')}</span>
        <span class="txt"><b>${esc(x.name)}${x.primary ? ' (primary)' : ''}</b><small>${esc(x.phone)}</small></span>
        <a class="btn btn-quiet" href="tel:${esc(x.phone)}" aria-label="Call ${esc(x.name)}">${icon('phone')}</a>
        ${x.primary ? '' : `<button class="btn btn-quiet" data-p="${i}">Make primary</button>`}<button class="btn btn-quiet" data-d="${i}">Remove</button></div>`).join('')
        : '<div class="empty"><b>No contacts yet</b>Add at least one person you trust.</div>'}</div>
      ${c.length < 10 ? `<form class="card" id="cf" style="margin-top:14px"><b>Add a contact</b>
        <label class="f" for="cn">Name</label><input type="text" id="cn" required maxlength="40">
        <label class="f" for="cp">Phone with country code</label><input type="tel" id="cp" required placeholder="+91 98xxxxxxxx" pattern="[+0-9 ]{8,16}">
        <button class="btn btn-ink btn-big" style="margin-top:12px">Add contact</button></form>` : ''}`;
    hydrateIcons(el);
    $$('[data-d]').forEach(b => b.onclick = () => { const x = contacts(); x.splice(+b.dataset.d, 1); if (x.length && !x.some(y => y.primary)) x[0].primary = true; local.set('contacts', x); draw(); });
    $$('[data-p]').forEach(b => b.onclick = () => { const x = contacts().map((y, i) => ({ ...y, primary: i === +b.dataset.p })); x.sort((a, b2) => b2.primary - a.primary); local.set('contacts', x); draw(); });
    const f = $('#cf'); if (f) f.onsubmit = e => { e.preventDefault(); const x = contacts(); x.push({ name: $('#cn').value.trim(), phone: $('#cp').value.replace(/\s/g, ''), primary: !x.length }); local.set('contacts', x); draw(); };
  };
  draw();
}, 'me');

screen('zones', 'Safe zones', async el => {
  const draw = () => {
    const z = local.get('zones', []), on = local.get('zonesOn', false);
    el.innerHTML = `
      <p class="lead">Save places like home or college. While RakshaSetu is open, you get an alert when you arrive or leave.</p>
      <label class="check card" style="margin-top:0"><input type="checkbox" id="zon" ${on ? 'checked' : ''}> Watch my safe zones</label>
      <div class="list">${z.length ? z.map((x, i) => `<div class="li"><span class="glyph safe">${icon('zone')}</span><span class="txt"><b>${esc(x.name)}</b><small>${x.radius} m around ${x.lat.toFixed(4)}, ${x.lng.toFixed(4)}</small></span><button class="btn btn-quiet" data-d="${i}">Remove</button></div>`).join('')
        : '<div class="empty"><b>No safe zones yet</b>Stand at a place and save it below.</div>'}</div>
      <form class="card" id="zf" style="margin-top:14px"><b>Save where I am now</b>
        <label class="f" for="zn">Name</label><input type="text" id="zn" required placeholder="e.g. Home, Hostel, Office">
        <label class="f">Radius</label><div class="seg" id="zr">${[100, 200, 500, 1000].map(r => `<button type="button" data-r="${r}" class="${r === 200 ? 'on' : ''}">${r < 1000 ? r + ' m' : '1 km'}</button>`).join('')}</div>
        <button class="btn btn-ink btn-big" style="margin-top:12px">Save zone</button></form>`;
    hydrateIcons(el);
    let radius = 200;
    $$('#zr button').forEach(b => b.onclick = () => { radius = +b.dataset.r; $$('#zr button').forEach(x => x.classList.toggle('on', x === b)); });
    $('#zon').onchange = async e => {
      local.set('zonesOn', e.target.checked);
      if (e.target.checked) { try { if (window.Notification && Notification.permission === 'default') await Notification.requestPermission(); } catch {} startZoneWatch(); }
      else if (zoneWatch !== null) { navigator.geolocation.clearWatch(zoneWatch); zoneWatch = null; }
    };
    $$('[data-d]').forEach(b => b.onclick = () => { const x = local.get('zones', []); x.splice(+b.dataset.d, 1); local.set('zones', x); draw(); });
    $('#zf').onsubmit = async e => {
      e.preventDefault(); const l = await getLocation(true);
      if (!l) return toast('Turn on location to save a zone.');
      const x = local.get('zones', []); x.push({ id: crypto.randomUUID(), name: $('#zn').value.trim(), lat: l.lat, lng: l.lng, radius }); local.set('zones', x); toast('Zone saved.'); draw();
    };
  };
  draw();
}, 'me');

screen('settings', 'Settings', async el => {
  const fs = local.get('fs', 17);
  const tog = (id, key, title, sub) => `<label class="setrow"><span><b>${title}</b><small>${sub}</small></span><input type="checkbox" class="switch" id="${id}" ${local.get(key, false) ? 'checked' : ''}></label>`;
  el.innerHTML = `
    <h2 class="group">SOS triggers</h2>
    <div class="card setcard">
      ${tog('sv', 'voiceSOS', 'Voice SOS', 'Say "help me", "bachao" or "madad karo" while the app is open. You get 5 seconds to cancel.')}
      ${tog('sh', 'shake', 'Shake to SOS', 'Shake the phone hard. You get 10 seconds to cancel.')}
      ${tog('ss', 'silentSOS', 'Silent SOS', 'No vibration or sound when an alert goes out, so nobody near you notices.')}
    </div>
    <h2 class="group">Security</h2>
    <div class="card setcard">
      ${tog('bl', 'bioLock', 'Fingerprint or face lock', 'Ask for your fingerprint, face or PIN when the app opens. SOS and 112 still work on the lock screen.')}
    </div>
    <h2 class="group">Display and language</h2>
    <div class="card">
      <b>Text size</b>
      <div class="btn-row"><button class="btn btn-line" data-fs="-1" aria-label="Smaller text">A−</button><button class="btn btn-line" data-fs="0">Reset</button><button class="btn btn-line" data-fs="1" aria-label="Larger text">A+</button></div>
      <p class="fine">Current: ${fs}px</p>
      <label class="f" for="sl">Language for AI answers and voice SOS</label>
      <select id="sl">${Object.entries(S.config.languages).map(([k, v]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <label class="f" for="th">Appearance</label>
      <select id="th"><option value="">Match my phone</option><option value="light">Light</option><option value="dark">Dark</option></select>
    </div>
    <div class="card">
      <b>Privacy</b>
      <p class="fine">Contacts, safe zones and your locker never leave this phone. Reports and SOS alerts are stored on the server so responders can see them.</p>
      <button class="btn btn-line" id="wipe">Delete everything on this phone</button>
    </div>`;
  $('#sh').onchange = e => setShake(e.target.checked);
  $('#sv').onchange = e => { local.set('voiceSOS', e.target.checked); voiceSOS.sync(); if (e.target.checked && !voiceSOS.supported()) toast('This browser cannot listen for voice. Use Chrome.'); };
  $('#ss').onchange = e => { local.set('silentSOS', e.target.checked); toast(e.target.checked ? 'Silent SOS on.' : 'Silent SOS off.'); };
  $('#bl').onchange = async e => {
    if (e.target.checked) { const ok = await bioLock.enrol(); e.target.checked = ok; }
    else { local.set('bioLock', false); local.del('bioCred'); toast('Lock turned off.'); }
  };
  $$('[data-fs]').forEach(b => b.onclick = () => { const d = +b.dataset.fs; const v = d === 0 ? 17 : Math.min(22, Math.max(14, local.get('fs', 17) + d)); local.set('fs', v); applyPrefs(); render(); });
  $('#sl').onchange = e => { S.lang = e.target.value; local.set('lang', S.lang); voiceSOS.sync(true); toast('Saved.'); };
  $('#th').value = local.get('theme', ''); $('#th').onchange = e => { local.set('theme', e.target.value); applyPrefs(); };
  $('#wipe').onclick = async () => {
    if (!confirm('Delete contacts, zones, settings and the evidence locker from this phone?')) return;
    Object.keys(localStorage).filter(k => k.startsWith('rs.')).forEach(k => localStorage.removeItem(k));
    try { indexedDB.deleteDatabase('rakshasetu'); } catch {}
    location.href = '/';
  };
}, 'me');

// ================= voice SOS (Web Speech API, Chrome) =================
const VOICE_WORDS = {
  en: ['help me', 'help help', 'save me', 'emergency', 'sos'],
  hi: ['bachao', 'bachaao', 'madad', 'madad karo', 'बचाओ', 'मदद'],
  bn: ['bachao', 'amake bachao', 'বাঁচাও', 'সাহায্য'],
  ta: ['kaappaattungal', 'udavi', 'காப்பாற்று', 'உதவி'],
  te: ['rakshinchandi', 'sahayam', 'కాపాడండి', 'సహాయం']
};
const VOICE_LANG = { en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN' };
const voiceSOS = {
  rec: null, on: false,
  supported: () => Boolean(window.SpeechRecognition || window.webkitSpeechRecognition),
  sync(restart) {
    const want = local.get('voiceSOS', false) && this.supported();
    if (restart && this.rec) this.stop();
    if (want && !this.rec) this.start(); else if (!want && this.rec) this.stop();
    const b = $('#voiceBadge'); if (b) b.hidden = !want;
  },
  start() {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new R(); this.rec = r; this.on = true;
    r.continuous = true; r.interimResults = true; r.lang = VOICE_LANG[S.lang] || 'en-IN';
    const words = [...new Set([...(VOICE_WORDS[S.lang] || []), ...VOICE_WORDS.en, ...VOICE_WORDS.hi])];
    r.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const heard = e.results[i][0].transcript.toLowerCase();
        const hit = words.find(w => heard.includes(w));
        if (hit) { countdownSOS(5, `Heard "${hit}". SOS will be sent unless you cancel.`, 'voice'); break; }
      }
    };
    r.onerror = e => { if (e.error === 'not-allowed') { local.set('voiceSOS', false); toast('Microphone access is needed for voice SOS.'); this.stop(); } };
    r.onend = () => { if (this.on) setTimeout(() => { try { r.start(); } catch {} }, 400); };
    try { r.start(); } catch {}
  },
  stop() { this.on = false; try { this.rec?.stop(); } catch {} this.rec = null; }
};

// ================= fingerprint / face lock (WebAuthn on this device) =================
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bioLock = {
  async available() { try { return Boolean(window.PublicKeyCredential) && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; } },
  async enrol() {
    if (!await this.available()) { toast('This device has no fingerprint, face or Windows Hello sign-in set up.'); return false; }
    try {
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'RakshaSetu' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: S.name || 'RakshaSetu user', displayName: S.name || 'RakshaSetu user' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000
      } });
      local.set('bioCred', b64(cred.rawId)); local.set('bioLock', true); toast('Lock is on. You will be asked when the app opens.'); return true;
    } catch { toast('Lock was not set up.'); return false; }
  },
  async unlock() {
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64(local.get('bioCred', '')) }], userVerification: 'required', timeout: 60000 } });
      return true;
    } catch { return false; }
  },
  async gate() {
    if (!local.get('bioLock', false) || !local.get('bioCred', null)) return;
    const o = document.createElement('div'); o.className = 'lock';
    o.innerHTML = `<div><p class="lock-brand">RakshaSetu</p><p>Locked</p>
      <button class="btn btn-ink btn-big" id="lkU">Unlock</button>
      <a class="btn btn-red btn-big" href="tel:112">Call 112</a>
      <button class="btn btn-line btn-big" id="lkS">Send SOS without unlocking</button></div>`;
    document.body.appendChild(o);
    const tryU = async () => { if (await this.unlock()) o.remove(); };
    o.querySelector('#lkU').onclick = tryU;
    o.querySelector('#lkS').onclick = () => { o.remove(); triggerSOS('lockscreen'); };
    tryU();
  }
};

// ================= map without a Google key (Leaflet + OpenStreetMap) =================
let leafletP = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  leafletP ||= new Promise((res, rej) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/vendor/leaflet/leaflet.css'; document.head.appendChild(css);
    const sc = document.createElement('script'); sc.src = '/vendor/leaflet/leaflet.js';
    sc.onload = () => res(window.L); sc.onerror = () => { leafletP = null; rej(new Error('The map could not load. Check the internet connection.')); };
    document.head.appendChild(sc);
  });
  return leafletP;
}
async function openMap(el, center, zoom = 13) {
  const L = await loadLeaflet();
  el.innerHTML = '';
  const m = L.map(el, { zoomControl: true }).setView([center.lat, center.lng], zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(m);
  setTimeout(() => m.invalidateSize(), 200);
  return { L, m };
}
const dotIcon = (L, color, size = 14) => L.divIcon({ className: '', html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)"></span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });

// ================= CCTV map =================
const deviceId = () => { let id = local.get('deviceId', null); if (!id) { id = crypto.randomUUID(); local.set('deviceId', id); } return id; };
screen('cctv', 'CCTV map', async el => {
  el.innerHTML = `
    <p class="lead">Cameras pinned by people in your area. Walk past streets that are watched, and know where footage may exist if something happens.</p>
    <div class="map" id="cmap"></div>
    <form class="card" id="cf" style="margin-top:12px"><b>Pin a camera where you are standing</b>
      <label class="f" for="ca">Place</label><input type="text" id="ca" required placeholder="e.g. SBI ATM, Tonk Road">
      <label class="f">Type</label>
      <div class="chips" id="ck">${[['shop', 'Shop'], ['atm', 'ATM'], ['traffic', 'Traffic signal'], ['police', 'Police'], ['home', 'House or society'], ['other', 'Other']].map(([v, t], i) => `<button type="button" class="chip ${i === 0 ? 'on' : ''}" data-v="${v}">${t}</button>`).join('')}</div>
      <label class="f" for="cd">Note</label><input type="text" id="cd" placeholder="Optional, e.g. faces the bus stop">
      <button class="btn btn-ink btn-big" style="margin-top:12px">Pin camera here</button>
    </form>
    <div id="cl"></div>`;
  let kind = 'shop';
  $$('#ck .chip').forEach(c => c.onclick = () => { kind = c.dataset.v; $$('#ck .chip').forEach(x => x.classList.toggle('on', x === c)); });
  const draw = async () => {
    const pins = await api('/api/cctv');
    const me = deviceId();
    $('#cl').innerHTML = `<h2 class="group">${pins.length} camera${pins.length === 1 ? '' : 's'} pinned</h2>` + (pins.length ? `<div class="list">${pins.map(c => `<div class="li"><span class="glyph">${icon('video')}</span>
      <span class="txt"><b>${esc(c.address)}</b><small>${esc(label(c.kind))}${c.description ? ', ' + esc(c.description) : ''}. ${c.confirmations || 0} people confirmed. ${ago(c.createdAt)}</small></span>
      <button class="btn btn-quiet" data-ok="${esc(c.id)}">Confirm</button>${c.owner === me ? `<button class="btn btn-quiet" data-rm="${esc(c.id)}">Remove</button>` : ''}</div>`).join('')}</div>`
      : '<div class="empty"><b>No cameras pinned yet</b>Stand near a camera and pin it.</div>');
    hydrateIcons($('#cl'));
    $$('[data-ok]').forEach(b => b.onclick = async () => { await api(`/api/cctv/${b.dataset.ok}/confirm`, { json: {} }).catch(() => {}); toast('Thanks for confirming.'); draw(); });
    $$('[data-rm]').forEach(b => b.onclick = async () => { await api(`/api/cctv/${b.dataset.rm}?owner=${me}`, { method: 'DELETE' }).catch(e => toast(e.message)); draw(); });
    try {
      const centre = S.loc || (pins[0] ? pins[0] : JAIPUR);
      const box = $('#cmap'); if (!box) return;
      const { L, m } = await openMap(box, centre, 14);
      if (S.loc) L.marker([S.loc.lat, S.loc.lng], { icon: dotIcon(L, '#2563EB', 16), title: 'You' }).addTo(m);
      pins.forEach(c => L.marker([c.lat, c.lng], { icon: dotIcon(L, '#0E1B2C', 13) }).addTo(m).bindPopup(`<b>${esc(c.address)}</b><br>${esc(label(c.kind))}`));
    } catch (e) { $('#cmap').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  };
  $('#cf').onsubmit = async e => {
    e.preventDefault();
    const l = await getLocation(true); if (!l) return toast('Turn on location to pin a camera.');
    try { await api('/api/cctv', { json: { lat: l.lat, lng: l.lng, address: $('#ca').value, description: $('#cd').value, kind, owner: deviceId() } }); e.target.reset(); toast('Camera pinned.'); render(); }
    catch (err) { toast(err.message); }
  };
  await draw();
}, 'home');

// ================= Legal aid directory =================
const DIRECTORY = [
  ['112', 'Emergency (police, fire, ambulance)', 'police', 'Single number for any emergency in India, 24 hours.'],
  ['1091', 'Women helpline', 'helpline', 'For women facing harassment or violence.'],
  ['181', 'Women helpline (state)', 'helpline', 'Runs One Stop Centres (Sakhi) for medical, legal and shelter help.'],
  ['1098', 'Childline', 'helpline', 'For any child in danger or need, 24 hours.'],
  ['1930', 'Cyber crime helpline', 'police', 'Report online fraud quickly. Also cybercrime.gov.in'],
  ['15100', 'NALSA free legal aid', 'legal', 'Free lawyer and legal advice through Legal Services Authorities.'],
  ['7827170170', 'National Commission for Women', 'legal', 'WhatsApp helpline for complaints of violence against women.'],
  ['108', 'Ambulance', 'medical', 'Free emergency ambulance in most states.'],
  ['14567', 'Elder line', 'helpline', 'Help for senior citizens.'],
  ['14416', 'Tele-MANAS mental health', 'medical', 'Free counselling, 24 hours, many languages.']
];
screen('legal', 'Legal aid', async el => {
  const cats = { all: 'All', police: 'Police', helpline: 'Helplines', legal: 'Legal', medical: 'Health' };
  el.innerHTML = `
    <a class="ask-card" href="#/assistant/legal"><b>Ask about your rights</b><span>FIR refused? What is a Zero FIR? Ask Gemini in your language.</span></a>
    <input type="search" id="lq" placeholder="Search helplines" aria-label="Search helplines" style="margin-top:14px">
    <div class="chips" id="lc" style="margin-top:8px">${Object.entries(cats).map(([k, v], i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-c="${k}">${v}</button>`).join('')}</div>
    <div class="list" id="ll" style="margin-top:12px"></div>
    <div class="list" style="margin-top:12px">
      <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/police+station${S.loc ? `/@${S.loc.lat},${S.loc.lng},14z` : ''}"><span class="glyph">${icon('shield')}</span><span class="txt"><b>Police stations near me</b><small>Opens Google Maps</small></span>${icon('chev', 'i chev')}</a>
      <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/one+stop+centre+sakhi${S.loc ? `/@${S.loc.lat},${S.loc.lng},12z` : ''}"><span class="glyph">${icon('hospital')}</span><span class="txt"><b>One Stop Centre near me</b><small>Opens Google Maps</small></span>${icon('chev', 'i chev')}</a>
    </div>`;
  let cat = 'all';
  const draw = () => {
    const q = $('#lq').value.trim().toLowerCase();
    const rows = DIRECTORY.filter(d => (cat === 'all' || d[2] === cat) && (!q || (d[0] + d[1] + d[3]).toLowerCase().includes(q)));
    $('#ll').innerHTML = rows.length ? rows.map(([n, t, , d]) => `<a href="tel:${n}"><span class="glyph">${icon('phone')}</span><span class="txt"><b>${t}</b><small>${d}</small></span><span class="num">${n}</span></a>`).join('') : '<div class="empty">No match.</div>';
  };
  $$('#lc .chip').forEach(c => c.onclick = () => { cat = c.dataset.c; $$('#lc .chip').forEach(x => x.classList.toggle('on', x === c)); draw(); });
  $('#lq').oninput = draw; draw();
}, 'home');

// ================= Wearable heart rate (Web Bluetooth) =================
const hr = { dev: null, char: null, bpm: null, high: 0, demo: null };
screen('wearable', 'Heart rate watch', async el => {
  const can = Boolean(navigator.bluetooth);
  const limit = local.get('hrLimit', 150);
  el.innerHTML = `
    <p class="lead">Connect a Bluetooth heart rate band or watch. If your heart rate stays above your limit for 15 seconds, RakshaSetu starts an SOS countdown.</p>
    <div class="card" style="text-align:center">
      <p class="muted" id="hrDev" style="margin:0">${hr.dev ? esc(hr.dev.name || 'Connected') : 'No device connected'}</p>
      <p class="big-time" id="hrBpm">${hr.bpm ?? '--'}</p><p class="muted" style="margin:0">beats per minute</p>
    </div>
    <label class="f" for="hrL">Alert above <b id="hrLv">${limit}</b> bpm</label>
    <input type="range" id="hrL" min="110" max="200" step="5" value="${limit}" style="width:100%">
    ${can ? `<button class="btn btn-ink btn-big" style="margin-top:14px" id="hrC">${hr.dev ? 'Disconnect' : 'Connect a device'}</button>`
      : '<div class="note">This browser cannot use Bluetooth. Open RakshaSetu in Chrome on Android, Windows or Mac.</div>'}
    <button class="btn btn-line btn-big" style="margin-top:8px" id="hrD">${hr.demo ? 'Stop demo readings' : 'Try with demo readings'}</button>
    <p class="fine">Demo readings are simulated so you can see how the alert works without a watch.</p>`;
  $('#hrL').oninput = e => { local.set('hrLimit', +e.target.value); $('#hrLv').textContent = e.target.value; };
  const show = () => { const b = $('#hrBpm'); if (b) b.textContent = hr.bpm ?? '--'; };
  const reading = v => {
    hr.bpm = v; show();
    if (v > local.get('hrLimit', 150)) { hr.high ||= Date.now(); if (Date.now() - hr.high > 15000) { hr.high = 0; countdownSOS(15, `Your heart rate has been ${v} bpm. SOS will be sent unless you cancel.`, 'wearable'); } }
    else hr.high = 0;
  };
  if ($('#hrC')) $('#hrC').onclick = async () => {
    if (hr.dev) { try { hr.dev.gatt.disconnect(); } catch {} hr.dev = null; hr.bpm = null; return render(); }
    try {
      const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] });
      const srv = await (await dev.gatt.connect()).getPrimaryService('heart_rate');
      const ch = await srv.getCharacteristic('heart_rate_measurement');
      ch.addEventListener('characteristicvaluechanged', e => { const d = e.target.value; reading(d.getUint8(0) & 1 ? d.getUint16(1, true) : d.getUint8(1)); });
      await ch.startNotifications(); hr.dev = dev; toast('Connected to ' + (dev.name || 'device')); render();
    } catch (e) { if (e.name !== 'NotFoundError') toast('Could not connect: ' + e.message); }
  };
  $('#hrD').onclick = () => {
    if (hr.demo) { clearInterval(hr.demo); hr.demo = null; hr.bpm = null; return render(); }
    let v = 78; hr.demo = setInterval(() => { v = Math.min(175, v + Math.round(Math.random() * 9)); reading(v); }, 1000); render();
  };
}, 'home');

// ================= Control room (responder view) =================
screen('control', 'Control room', async el => {
  el.innerHTML = `<a class="ask-card" href="#/org" style="margin-bottom:16px"><b>Campus control room</b><span>For a college, hostel or company: see only your people's SOS, live.</span></a>
    <p class="lead">City view: every SOS alert and report, refreshed every 10 seconds.</p><div id="crA"></div><div id="crR"></div>`;
  const typeName = t => ({ violence: 'Violence or threat', harassment: 'Harassment', medical: 'Medical', fire: 'Fire', accident: 'Accident', other: 'Other' }[t] || 'Type not given');
  const load = async () => {
    const [alerts, reports] = await Promise.all([api('/api/alerts'), api('/api/reports')]);
    const open = alerts.filter(a => a.status !== 'resolved');
    $('#crA').innerHTML = `<h2 class="group">SOS alerts (${open.length} open)</h2>` + (alerts.length ? `<div class="feed">${alerts.slice(0, 20).map(a => `<article class="stripe-${a.status === 'resolved' ? 'low' : 'critical'}">
      <header><h3>${esc(typeName(a.emergency))}</h3><span class="tag ${a.status === 'resolved' ? 'sev-low' : a.status === 'responding' ? 'sev-medium' : 'sev-critical'}">${esc(label(a.status))}</span></header>
      <div class="meta">${ago(a.createdAt)}, from ${esc(label(a.source))}${a.silent ? ', silent' : ''}${a.queuedAt ? ', sent after being offline' : ''}</div>
      <div class="btn-row">${a.lat ? `<a class="btn btn-line" target="_blank" rel="noopener" href="${mapsLink(a)}">Location</a>` : ''}
        ${a.status === 'open' ? `<button class="btn btn-ink" data-a="${esc(a.id)}" data-s="responding">Responding</button>` : ''}
        ${a.status !== 'resolved' ? `<button class="btn btn-line" data-a="${esc(a.id)}" data-s="resolved">Resolved</button>` : ''}</div></article>`).join('')}</div>` : '<div class="empty">No SOS alerts.</div>');
    $('#crR').innerHTML = `<h2 class="group">Reports</h2><div class="feed">${reports.slice(0, 20).map(r => feedItem(r).replace('</article>', `<div class="btn-row"><span class="tag">${esc(label(r.status || 'pending'))}</span>
      ${r.status !== 'verified' ? `<button class="btn btn-line" data-r="${esc(r.id)}" data-s="verified">Verify</button>` : ''}${r.status !== 'resolved' ? `<button class="btn btn-line" data-r="${esc(r.id)}" data-s="resolved">Resolve</button>` : ''}</div></article>`)).join('')}</div>`;
    $$('[data-a]').forEach(b => b.onclick = async () => { await api(`/api/sos/${b.dataset.a}`, { method: 'PATCH', json: { status: b.dataset.s } }); load(); });
    $$('[data-r]').forEach(b => b.onclick = async () => { await api(`/api/reports/${b.dataset.r}`, { method: 'PATCH', json: { status: b.dataset.s } }); load(); });
  };
  poll(() => load().catch(() => {}), 10000);
}, 'me');

// ================= Campus Safety Network: member side =================
screen('campus', 'College, hostel or workplace', async (el, prefill) => {
  const org = local.get('org', null);
  if (org) {
    el.innerHTML = `
      <div class="card" style="text-align:center">
        <span class="glyph g-green" style="margin:0 auto 10px;width:52px;height:52px">${icon('shield')}</span>
        <h2 style="margin:0;font-size:1.3rem">${esc(org.name)}</h2>
        <p class="muted" style="margin:4px 0 0">${esc(label(org.type))}${org.city ? ', ' + esc(org.city) : ''}</p>
      </div>
      <div class="note green">When you send an SOS, ${esc(org.name)} security sees it on their control room right away, with your name and live location. Your family and 112 are alerted as usual.</div>
      <button class="btn btn-line btn-big" id="leave">Leave ${esc(org.name)}</button>`;
    $('#leave').onclick = () => { local.del('org'); toast('You left ' + org.name); render(); };
    return;
  }
  el.innerHTML = `
    <p class="lead">Your family may be hundreds of kilometres away. Your hostel warden or campus security is two minutes away. Join with the code your college, hostel or company gave you.</p>
    <form class="card" id="jf">
      <label class="f" for="jc" style="margin-top:0">Join code</label>
      <input type="text" id="jc" maxlength="8" autocapitalize="characters" placeholder="e.g. DEMO24" value="${esc(prefill || '')}" style="text-transform:uppercase;letter-spacing:.12em;font-weight:800">
      <p class="fine" id="jInfo"></p>
      <button class="btn btn-ink btn-big" style="margin-top:6px">Join</button>
    </form>
    <a class="ask-card" href="#/org"><b>Run a college, hostel or company?</b><span>Set up a control room for your people in one minute.</span></a>`;
  const look = async () => {
    const c = $('#jc').value.trim().toUpperCase(); if (c.length < 6) { $('#jInfo').textContent = ''; return; }
    try { const o = await api('/api/orgs/' + c); $('#jInfo').textContent = `${o.name}, ${label(o.type)}${o.city ? ', ' + o.city : ''}. ${o.members} joined.`; }
    catch (e) { $('#jInfo').textContent = e.message; }
  };
  $('#jc').oninput = look; look();
  $('#jf').onsubmit = async e => {
    e.preventDefault();
    try {
      const o = await api(`/api/orgs/${$('#jc').value.trim().toUpperCase()}/join`, { json: { name: S.name } });
      local.set('org', o); toast(`Joined ${o.name}.`);
      if (!S.name) toast('Add your name in Me so security knows who sent the SOS.', 5000);
      render();
    } catch (err) { toast(err.message); }
  };
}, 'me');

// ================= Campus Safety Network: institution control room =================
let orgSeen = new Set();
const fmtDur = s => s == null ? '-' : s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m`;
function beep() {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    [0, .35, .7].forEach(t => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(.3, c.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + t + .3); o.start(c.currentTime + t); o.stop(c.currentTime + t + .3); });
  } catch {}
}
screen('org', 'Campus control room', async el => {
  const admin = local.get('orgAdmin', null);
  if (!admin) {
    el.innerHTML = `
      <p class="lead">For hostel wardens, campus security and HR. Your people join with a code. When one of them sends an SOS, it appears here instantly with their name and live location.</p>
      <form class="card" id="of"><b>Set up your institution</b>
        <label class="f" for="on">Name</label><input type="text" id="on" required placeholder="e.g. Sunrise Girls Hostel, Malviya Nagar">
        <label class="f">Type</label>
        <div class="chips" id="ot">${[['hostel', 'Hostel or PG'], ['college', 'College'], ['coaching', 'Coaching'], ['company', 'Company'], ['society', 'Housing society']].map(([v, t], i) => `<button type="button" class="chip ${i === 0 ? 'on' : ''}" data-v="${v}">${t}</button>`).join('')}</div>
        <label class="f" for="oc">City</label><input type="text" id="oc" value="Jaipur">
        <button class="btn btn-ink btn-big" style="margin-top:14px">Create control room</button>
      </form>
      <form class="card" id="ol"><b>Open an existing control room</b>
        <div class="row2"><input type="text" id="lc" placeholder="Join code" autocapitalize="characters"><input type="text" id="lk" placeholder="Control room key" autocapitalize="characters"></div>
        <button class="btn btn-line btn-big" style="margin-top:10px">Open</button>
        <p class="fine">For the demo hostel use code DEMO24 and key DEMOADMIN.</p>
      </form>`;
    let type = 'hostel';
    $$('#ot .chip').forEach(c => c.onclick = () => { type = c.dataset.v; $$('#ot .chip').forEach(x => x.classList.toggle('on', x === c)); });
    $('#of').onsubmit = async e => {
      e.preventDefault();
      try { const o = await api('/api/orgs', { json: { name: $('#on').value, type, city: $('#oc').value } }); local.set('orgAdmin', { code: o.code, key: o.adminKey }); render(); }
      catch (err) { toast(err.message); }
    };
    $('#ol').onsubmit = async e => {
      e.preventDefault();
      const code = $('#lc').value.trim().toUpperCase(), key = $('#lk').value.trim().toUpperCase();
      try { await api(`/api/orgs/${code}/alerts`, { headers: { 'X-Admin-Key': key } }); local.set('orgAdmin', { code, key }); render(); }
      catch (err) { toast(err.message); }
    };
    return;
  }
  el.innerHTML = `<div id="ohead"></div><div id="onew"></div><h2 class="group">SOS from your people</h2><div class="feed" id="oal"><p class="muted">Loading…</p></div>
    <button class="btn btn-quiet" id="oout" style="margin-top:16px">Close this control room on this device</button>`;
  $('#oout').onclick = () => { local.del('orgAdmin'); render(); };
  orgSeen = new Set();
  let first = true;
  const typeName = t => ({ violence: 'Violence or threat', harassment: 'Harassment', medical: 'Medical', fire: 'Fire', accident: 'Accident', other: 'Other' }[t] || 'Emergency type not chosen yet');
  const load = async () => {
    let d;
    try { d = await api(`/api/orgs/${admin.code}/alerts`, { headers: { 'X-Admin-Key': admin.key } }); }
    catch (e) { $('#oal').innerHTML = `<div class="note red">${esc(e.message)}</div>`; return; }
    const { org, alerts } = d;
    const open = alerts.filter(a => a.status !== 'resolved');
    $('#ohead').innerHTML = `<div class="card">
      <p class="muted" style="margin:0">${esc(label(org.type))}${org.city ? ', ' + esc(org.city) : ''}</p>
      <h2 style="margin:2px 0 10px;font-size:1.35rem">${esc(org.name)}</h2>
      <div class="stat-row"><div><b>${org.members}</b><span>People joined</span></div><div><b style="color:${open.length ? 'var(--red)' : 'inherit'}">${open.length}</b><span>Open SOS</span></div><div><b>${fmtDur(d.stats.avgResponseSec)}</b><span>Avg response</span></div></div>
      <div class="btn-row"><a class="btn btn-line" href="#/orgreport">Monthly safety report</a><a class="btn btn-line" href="#/business">Plans and pricing</a></div>
      <p class="fine" style="margin-bottom:0">Ask your people to open RakshaSetu, go to Me, then College, hostel or workplace, and enter join code <b style="letter-spacing:.1em;color:var(--text)">${esc(org.code)}</b>.</p></div>`;
    const fresh = open.filter(a => !orgSeen.has(a.id));
    if (!first && fresh.length) { beep(); if (navigator.vibrate) navigator.vibrate([300, 100, 300]); }
    alerts.forEach(a => orgSeen.add(a.id)); first = false;
    $('#onew').innerHTML = open.length ? `<div class="note red" style="font-size:1.02rem"><b>${open.length} open SOS.</b> Newest from ${esc(open[0].who || 'a member')}, ${ago(open[0].createdAt)}.</div>` : '';
    $('#oal').innerHTML = alerts.length ? alerts.map(a => `<article class="stripe-${a.status === 'resolved' ? 'low' : 'critical'}">
      <header><h3>${esc(a.who || 'Member')}${a.phone ? ` <a href="tel:${esc(a.phone)}" class="muted" style="font-weight:600;font-size:.9rem">${esc(a.phone)}</a>` : ''}</h3><span class="tag ${a.status === 'resolved' ? 'sev-low' : a.status === 'responding' ? 'sev-medium' : 'sev-critical'}">${esc(label(a.status))}</span></header>
      <p>${esc(typeName(a.emergency))}${a.note ? '. ' + esc(a.note) : ''}</p>
      <div class="meta">${ago(a.createdAt)}${a.silent ? ', silent alert' : ''}${a.queuedAt ? ', sent after being offline' : ''}</div>
      <div class="btn-row">${a.lat ? `<a class="btn btn-ink" target="_blank" rel="noopener" href="${mapsLink(a)}">Open location</a>` : ''}
        ${a.status === 'open' ? `<button class="btn btn-line" data-a="${esc(a.id)}" data-s="responding">On the way</button>` : ''}
        ${a.status !== 'resolved' ? `<button class="btn btn-line" data-a="${esc(a.id)}" data-s="resolved">Resolved</button>` : ''}</div></article>`).join('')
      : '<div class="empty"><b>No SOS yet</b>Alerts from your people will appear here with a sound.</div>';
    $$('[data-a]').forEach(b => b.onclick = async () => { await api(`/api/sos/${b.dataset.a}`, { method: 'PATCH', json: { status: b.dataset.s } }); load(); });
  };
  poll(load, 4000);
}, 'me');

// ================= Institution safety report (print to PDF) =================
screen('orgreport', 'Safety report', async el => {
  const admin = local.get('orgAdmin', null);
  if (!admin) { go('#/org'); return; }
  const d = await api(`/api/orgs/${admin.code}/alerts`, { headers: { 'X-Admin-Key': admin.key } });
  const { org, alerts, stats } = d;
  const typeName = t => ({ violence: 'Violence or threat', harassment: 'Harassment', medical: 'Medical', fire: 'Fire', accident: 'Accident', other: 'Other', not_given: 'Not given' }[t] || t);
  el.innerHTML = `
    <div class="no-print btn-row" style="margin:0 0 12px"><button class="btn btn-ink" id="pp">Download PDF</button><a class="btn btn-line" href="#/org">Back to control room</a></div>
    <article class="doc">
      <h2>${esc(org.name)}: safety report</h2>
      <p style="color:#555;margin:2px 0 14px">${esc(label(org.type))}${org.city ? ', ' + esc(org.city) : ''}. Generated ${new Date().toLocaleString()} by RakshaSetu.</p>
      <dl>
        <dt>People joined</dt><dd>${org.members}</dd>
        <dt>SOS alerts, all time</dt><dd>${stats.total}</dd>
        <dt>SOS alerts, last 7 days</dt><dd>${stats.week}</dd>
        <dt>Open right now</dt><dd>${stats.open}</dd>
        <dt>Average response time</dt><dd>${fmtDur(stats.avgResponseSec)} (from SOS to "On the way")</dd>
        <dt>Average time to resolve</dt><dd>${fmtDur(stats.avgResolveSec)}</dd>
        <dt>By type</dt><dd>${Object.entries(stats.byType).map(([k, v]) => `${typeName(k)}: ${v}`).join(', ') || '-'}</dd>
      </dl>
      <table style="width:100%;border-collapse:collapse;font-size:.85rem">
        <tr style="text-align:left;border-bottom:1px solid #ccc"><th>When</th><th>Who</th><th>Type</th><th>Status</th><th>Response</th></tr>
        ${alerts.map(a => `<tr style="border-bottom:1px solid #eee"><td>${new Date(a.createdAt).toLocaleString()}</td><td>${esc(a.who || 'Member')}</td><td>${esc(typeName(a.emergency || 'not_given'))}</td><td>${esc(label(a.status))}</td><td>${a.respondedAt ? fmtDur(Math.round((Date.parse(a.respondedAt) - Date.parse(a.createdAt)) / 1000)) : '-'}</td></tr>`).join('')}
      </table>
      <p style="color:#555;font-size:.8rem;margin-top:14px">Supports records for UGC student-safety guidelines, the Rajasthan Coaching Centres Act 2025 requirement of a mechanism for immediate help to students in distress, and night-shift safety rules for women employees.</p>
    </article>`;
  $('#pp').onclick = () => window.print();
}, 'me');

// ================= For institutions: plans =================
screen('business', 'For institutions', async el => {
  const plan = (name, price, unit, who, items, cta, hot) => `<div class="card plan${hot ? ' hot' : ''}">
    <p class="muted" style="margin:0;font-weight:700">${who}</p><h2 style="margin:4px 0 2px;font-size:1.3rem">${name}</h2>
    <p style="margin:0 0 10px"><b style="font-size:1.8rem;letter-spacing:-.02em">${price}</b> <span class="muted">${unit}</span></p>
    <ul class="tips">${items.map(i => `<li>${i}</li>`).join('')}</ul>
    <a class="btn ${hot ? 'btn-red' : 'btn-line'} btn-big" style="margin-top:12px" href="${cta[1]}">${cta[0]}</a></div>`;
  el.innerHTML = `
    <p class="lead">Phone SOS reaches family who may be hundreds of kilometres away. RakshaSetu also reaches the warden, campus security or HR who can be there in minutes. Students and employees always use it free. Institutions pay for the control room.</p>
    ${plan('Personal', 'Free', 'forever', 'Students, employees, families', ['SOS, voice SOS, live location, fake call, timer', 'Gemini incident reports and legal aid', 'Join your hostel, college or workplace'], ['Start free', '#/'])}
    ${plan('Hostel and PG', '₹15', 'per resident per month', 'Hostels, PGs, co-living', ['Live control room with sound alerts', 'Name, phone and live location of the resident', 'Response-time tracking and monthly safety report', 'Free 30-day pilot'], ['Start a free pilot', '#/org'], true)}
    ${plan('Campus', '₹10', 'per student per month', 'Colleges and coaching institutes', ['Everything in Hostel and PG', 'Multiple wardens and security desks', 'Incident map around campus', 'Records for UGC and state coaching rules'], ['Talk to us', '#/org'])}
    ${plan('Workplace', '₹30', 'per employee per month', 'Companies with night shifts', ['Trip sharing for cab rides home', 'Missed check-in alerts to the security desk', 'Records for night-shift safety rules'], ['Talk to us', '#/org'])}
    <p class="fine">Pilot pricing for 2026 to 2027. Personal SOS will never be put behind a paywall.</p>`;
}, 'me');

// ================= first-run welcome =================
screen('welcome', 'Welcome', async el => {
  el.innerHTML = `
    <div class="welcome">
      <h2>Raksha<span>Setu</span></h2>
      <p class="lead">Help in one press, wherever you are. Three quick things so it works when you need it.</p>
      <div class="list">
        <button id="w1"><span class="glyph">${icon('pin')}</span><span class="txt"><b>Allow location</b><small>So SOS can send where you are</small></span><span class="wstate" id="w1s">${S.loc ? 'Done' : ''}</span></button>
        <a href="#/contacts"><span class="glyph">${icon('contacts')}</span><span class="txt"><b>Add a trusted contact</b><small>Who should get your SOS</small></span><span class="wstate">${contacts().length ? 'Done' : ''}</span></a>
        <a href="#/settings"><span class="glyph">${icon('mic')}</span><span class="txt"><b>Turn on voice SOS</b><small>Say "bachao" to send an alert</small></span><span class="wstate">${local.get('voiceSOS', false) ? 'Done' : ''}</span></a>
      </div>
      <label class="f" for="wn">Your name</label><input type="text" id="wn" value="${esc(S.name)}" placeholder="Shown in SOS messages">
      <button class="btn btn-red btn-big" style="margin-top:16px" id="wgo">Start using RakshaSetu</button>
    </div>`;
  $('#w1').onclick = async () => { const l = await getLocation(true); $('#w1s').textContent = l ? 'Done' : 'Blocked in browser'; };
  $('#wn').onchange = e => { S.name = e.target.value.trim(); local.set('name', S.name); };
  $('#wgo').onclick = () => { S.name = $('#wn').value.trim(); local.set('name', S.name); local.set('onboarded', true); go('#/'); };
});

// ================= boot =================
function applyPrefs() {
  document.documentElement.style.setProperty('--fs', local.get('fs', 17) + 'px');
  const th = local.get('theme', '');
  if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme;
}
(async function boot() {
  applyPrefs(); hydrateIcons(); showWhere();
  try { S.config = await api('/api/config'); } catch {}
  if (!local.get('onboarded', false) && !location.pathname.startsWith('/track/') && (!location.hash || location.hash === '#/')) location.hash = '#/welcome';
  getLocation();
  if (local.get('shake', false)) setShake(true);
  voiceSOS.sync();
  startLiveSharing(); startZoneWatch();
  render();
  bioLock.gate();
  sosQueue.flush();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
