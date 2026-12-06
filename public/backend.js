// RakshaSetu serverless backend for Firebase Hosting (free Spark plan, no server, no card).
// Same routes as server.js, but running in the browser:
//  - Data: Cloud Firestore (Firebase Web SDK). Falls back to this device's storage if Firebase is not set up.
//  - AI: Gemini through Firebase AI Logic (Gemini Developer API, free tier). App Check can be added later.
import { FIREBASE_CONFIG, GEMINI_MODEL, GEMINI_FALLBACK_MODEL, IMAGE_MODEL } from './firebase-config.js';
// App Check (reCAPTCHA Enterprise, score based, invisible) proves calls come from this site, not a script.
const RECAPTCHA_SITE_KEY = '6LcMFS0uAAAAABvzcJUOhz5YYXn0qiHQsMQvvdMC';

const SDK = 'https://www.gstatic.com/firebasejs/12.0.0';
const LANGUAGES = { en: 'English', hi: 'Hindi', bn: 'Bengali', ta: 'Tamil', te: 'Telugu' };
const CATEGORIES = ['harassment', 'stalking', 'theft', 'assault', 'accident', 'medical', 'fire', 'cyber', 'unsafe_area', 'other'];
const SEVERITIES = ['low', 'medium', 'high', 'critical'];
const SOS_TYPES = ['violence', 'medical', 'fire', 'accident', 'harassment', 'other'];
const ORG_TYPES = ['college', 'hostel', 'coaching', 'company', 'society', 'other'];

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (s, m) => { throw new HttpError(s, m); };
const num = v => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const clean = (v, n = 1000) => String(v ?? '').trim().slice(0, n);
const pick = (v, allowed, d) => (allowed.includes(v) ? v : d);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const km = (a, b) => {
  const R = 6371, r = x => (x * Math.PI) / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  return 2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2));
};
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), n => CODE_CHARS[n % CODE_CHARS.length]).join('');

// ---------------- storage ----------------
const firebaseOn = Boolean(FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey);
let fb = null; // { app, db, fs }
async function firebase() {
  if (!firebaseOn) return null;
  if (!fb) {
    const appMod = await import(`${SDK}/firebase-app.js`);
    const fs = await import(`${SDK}/firebase-firestore.js`);
    const app = appMod.initializeApp(FIREBASE_CONFIG);
    try {
      const ac = await import(`${SDK}/firebase-app-check.js`);
      ac.initializeAppCheck(app, { provider: new ac.ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
    } catch (e) { console.warn('App Check', e); }
    fb = { app, fs, db: fs.getFirestore(app) };
  }
  return fb;
}
const mem = {
  all(c) { try { return JSON.parse(localStorage.getItem('rs.db.' + c) || '{}'); } catch { return {}; } },
  save(c, v) { try { localStorage.setItem('rs.db.' + c, JSON.stringify(v)); } catch {} }
};
const strip = o => JSON.parse(JSON.stringify(o)); // drop undefined for Firestore
async function add(c, data, id = uid()) {
  const doc = strip({ ...data, id, createdAt: new Date().toISOString() });
  const f = await firebase();
  if (f) await f.fs.setDoc(f.fs.doc(f.db, c, id), doc);
  else { const all = mem.all(c); all[id] = doc; mem.save(c, all); }
  return doc;
}
async function get(c, id) {
  const f = await firebase();
  if (f) { const s = await f.fs.getDoc(f.fs.doc(f.db, c, id)); return s.exists() ? s.data() : null; }
  return mem.all(c)[id] || null;
}
async function update(c, id, patch) {
  const f = await firebase();
  if (f) { await f.fs.updateDoc(f.fs.doc(f.db, c, id), strip({ ...patch, updatedAt: new Date().toISOString() })); return get(c, id); }
  const all = mem.all(c); if (!all[id]) return null;
  all[id] = { ...all[id], ...patch, updatedAt: new Date().toISOString() }; mem.save(c, all); return all[id];
}
async function list(c, n = 200) {
  const f = await firebase();
  if (f) {
    const { collection, query, orderBy, limit, getDocs } = f.fs;
    const snap = await getDocs(query(collection(f.db, c), orderBy('createdAt', 'desc'), limit(n)));
    return snap.docs.map(d => d.data());
  }
  return Object.values(mem.all(c)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, n);
}

// Demo data so the map and control room are not empty. Clearly labelled, added once.
async function seed() {
  if (localStorage.getItem('rs.seeded2')) return;
  try {
    if (!(await get('orgs', 'DEMO24'))) {
      const demo = [
        ['harassment', 'high', 'Two men on a bike passed comments and followed a woman near the bus stop.', 'MI Road', 26.9157, 75.8040],
        ['theft', 'medium', 'Phone snatched from an auto passenger at the traffic signal.', 'Raja Park', 26.8960, 75.8270],
        ['unsafe_area', 'medium', 'Street lights out on the service road after 9 pm.', 'Malviya Nagar', 26.8530, 75.8050],
        ['stalking', 'critical', 'A man has followed a student from the coaching centre for three days.', 'Mansarovar', 26.8690, 75.7600],
        ['unsafe_area', 'low', 'Empty underpass with no guard late at night.', 'Vaishali Nagar', 26.9110, 75.7430],
        ['harassment', 'medium', 'Catcalling near the college gate in the evening.', 'C-Scheme', 26.9050, 75.8000]
      ];
      for (const [category, severity, summary, area, lat, lng] of demo)
        await add('reports', { category, severity, summary, place: `${area}, Jaipur (demo data)`, lat, lng, anonymous: true, status: 'pending', demo: true });
      await add('ratings', { place: 'Sindhi Camp bus stand (demo)', safety: 3, lighting: 2, crowd: 'busy', time: 'night', review: 'Crowded but poorly lit near the back gates.', lat: 26.9227, lng: 75.8, address: 'Jaipur' });
      await add('posts', { text: 'Street lights on the flyover service road are out after 9 pm. Take the main road.', area: 'Malviya Nagar (demo)', kind: 'warning', author: 'Anonymous', helpful: 0 });
      await add('orgs', { code: 'DEMO24', name: 'Demo Girls Hostel, Malviya Nagar', type: 'hostel', city: 'Jaipur', adminKey: 'DEMOADMIN', members: 0 }, 'DEMO24');
    }
    localStorage.setItem('rs.seeded2', '1');
  } catch (e) { console.warn('seed', e); }
}

// ---------------- Gemini via Firebase AI Logic ----------------
let aiMod = null, aiInst = null;
async function ai() {
  const f = await firebase();
  if (!f) fail(503, 'AI is not set up on this deployment.');
  if (!aiInst) {
    aiMod = await import(`${SDK}/firebase-ai.js`);
    aiInst = aiMod.getAI(f.app, { backend: new aiMod.GoogleAIBackend() });
  }
  return { m: aiMod, inst: aiInst };
}
async function generate({ contents, systemInstruction, generationConfig, tools, model }) {
  const { m, inst } = await ai();
  const models = model ? [model] : [...new Set([GEMINI_MODEL, GEMINI_FALLBACK_MODEL])];
  let last;
  for (const name of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const gm = m.getGenerativeModel(inst, { model: name, systemInstruction, generationConfig, tools }, { timeout: 30000 });
        return (await gm.generateContent({ contents })).response;
      } catch (e) {
        last = e;
        const msg = String(e.message || e);
        if (/\b(429|503|500|408)\b/.test(msg) && attempt === 0) { await new Promise(r => setTimeout(r, 1500)); continue; }
        if (/\b(400|404)\b|not found|model/i.test(msg)) break;
        throw e;
      }
    }
  }
  throw last;
}
const textOf = r => { try { return r.text(); } catch { return ''; } };
const json = r => JSON.parse(textOf(r));
const S = (type, extra = {}) => ({ type, ...extra });
const fileToPart = async f => ({ inlineData: { mimeType: f.type, data: await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = no; fr.readAsDataURL(f); }) } });

const RULES = {
  assistant: `You are the RakshaSetu Safety Assistant for people in India.
Your job: threat assessment, first aid, and practical safety steps.
Rules:
- If there is any risk to life or a crime in progress, FIRST tell the user to call 112 (India emergency number), then give short steps.
- Women helpline 1091 / 181, Cyber crime 1930, Ambulance 108, Fire 101 can be suggested when relevant.
- Give short, numbered, calm steps. No long paragraphs. Never give medical diagnoses; give first aid only.
- Never ask the user to confront an attacker. Prioritise getting to a safe, public, well-lit place.
- If unsure, say so and recommend contacting emergency services.`,
  legal: `You are the Legal Aid helper inside RakshaSetu, for ordinary people in India.
Explain rights and procedures in plain words: filing an FIR or Zero FIR, e-FIR, complaints for harassment,
stalking, cyber crime, domestic violence, and what police must and must not do.
Rules:
- You are not a lawyer. Say so once, briefly, and suggest free legal help from NALSA (helpline 15100) or the District Legal Services Authority.
- Name a specific law or section only if you are confident it is correct and current. Otherwise describe the right without the section number.
- If anyone is in danger right now, tell them to call 112 first.
- Short numbered steps. No long paragraphs.`,
  selfdefense: `You are the Self Defense coach inside RakshaSetu.
Give practical, legal, de-escalation-first advice: awareness, keeping distance, using voice, getting to crowded lit places,
and simple escape moves that need no training. Never encourage fighting or weapons. Escape and call 112 is always the goal.
Short numbered steps.`
};
const ACTION_TOOLS = [{ functionDeclarations: [
  { name: 'share_live_location', description: "Start sharing the user's live location with trusted contacts via a link. Use when the user is travelling, in a cab or feels followed." },
  { name: 'start_safety_timer', description: 'Start a check-in timer that sends SOS if the user does not tap "I am safe" in time.', parameters: S('OBJECT', { properties: { minutes: S('INTEGER', { description: 'Expected trip length in minutes, 5 to 120.' }) }, required: ['minutes'] }) },
  { name: 'call_helpline', description: 'Offer a one-tap call to an Indian helpline.', parameters: S('OBJECT', { properties: { number: S('STRING', { enum: ['112', '1091', '181', '108', '101', '1930', '1098', '15100'], format: 'enum' }) }, required: ['number'] }) },
  { name: 'start_fake_call', description: 'Schedule a fake incoming call so the user can leave an uncomfortable situation.', parameters: S('OBJECT', { properties: { caller: S('STRING', { description: 'Name shown on the call screen, e.g. Maa.' }) } }) },
  { name: 'open_report', description: 'Open the incident report form so the user can record evidence.' }
] }];
const REPORT_SCHEMA = S('OBJECT', { properties: {
  category: S('STRING', { enum: CATEGORIES, format: 'enum' }), severity: S('STRING', { enum: SEVERITIES, format: 'enum' }),
  summary: S('STRING'), recommended_action: S('STRING'), call_112: S('BOOLEAN')
}, required: ['category', 'severity', 'summary', 'recommended_action', 'call_112'] });
const THREAT_SCHEMA = S('OBJECT', { properties: {
  score: S('INTEGER'), level: S('STRING', { enum: ['safe', 'moderate', 'high_risk'], format: 'enum' }), summary: S('STRING'), tips: S('ARRAY', { items: S('STRING') })
}, required: ['score', 'level', 'summary', 'tips'] });
const VISION_SCHEMA = S('OBJECT', { properties: {
  level: S('STRING', { enum: ['safe', 'caution', 'danger'], format: 'enum' }), observations: S('ARRAY', { items: S('STRING') }), advice: S('STRING')
}, required: ['level', 'observations', 'advice'] });

async function chat({ message, history = [], lang = 'en', mode = 'assistant' }) {
  if (!message) fail(400, 'Type a message.');
  const language = LANGUAGES[lang] || 'English';
  const rules = RULES[mode] || RULES.assistant;
  const contents = [
    ...history.slice(-10).map(h => ({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: String(h.text).slice(0, 2000) }] })),
    { role: 'user', parts: [{ text: String(message).slice(0, 2000) }] }
  ];
  const tools = mode === 'legal' ? [{ googleSearch: {} }] : mode === 'assistant' ? ACTION_TOOLS : undefined;
  const sys = `${rules}\nAlways reply in ${language}.` + (mode === 'assistant' ? '\nWhen an app action would help right now, call the matching function as well as replying in text.' : '');
  let r;
  try { r = await generate({ contents, systemInstruction: sys, tools }); }
  catch (e) { if (!tools) throw e; r = await generate({ contents, systemInstruction: `${rules}\nAlways reply in ${language}.` }); }
  let calls = []; try { calls = r.functionCalls() || []; } catch {}
  const actions = calls.map(c => ({ name: c.name, args: c.args || {} })).slice(0, 3);
  const chunks = r.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources = [...new Map(chunks.filter(c => c.web?.uri).map(c => [c.web.uri, { url: c.web.uri, title: c.web.title || c.web.uri }])).values()].slice(0, 5);
  let text = textOf(r);
  if (!text && actions.length) text = 'Here is what I can do for you right now:';
  return { reply: text || 'Sorry, I could not answer. If you are in danger, call 112 now.', actions, sources };
}

// ---------------- routes ----------------
const routes = [];
const on = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

on('GET', '/api/config', async () => ({ mapsKey: '', gemini: firebaseOn, storage: firebaseOn ? 'firestore' : 'device', languages: LANGUAGES }));

on('POST', '/api/sos', async ({ b }) => {
  const org = b.orgCode ? await get('orgs', String(b.orgCode).toUpperCase()) : null;
  return add('alerts', {
    orgCode: org ? org.code : null, orgName: org ? org.name : null, who: clean(b.who, 60), phone: clean(b.phone, 20),
    type: 'sos', source: clean(b.source, 30) || 'button', silent: Boolean(b.silent),
    emergency: b.emergency ? pick(b.emergency, SOS_TYPES, 'other') : null, queuedAt: clean(b.queuedAt, 40) || null,
    lat: num(b.lat), lng: num(b.lng), accuracy: num(b.accuracy), note: clean(b.note, 300), status: 'open'
  });
});
on('GET', '/api/alerts', () => list('alerts', 50));
on('PATCH', '/api/sos/:id', async ({ p, b }) => {
  const a = await get('alerts', p.id); if (!a) fail(404, 'Alert not found.');
  const patch = {};
  if (b.emergency) patch.emergency = pick(b.emergency, SOS_TYPES, 'other');
  if (b.status) {
    patch.status = pick(b.status, ['open', 'responding', 'resolved'], a.status);
    const now = new Date().toISOString();
    if (patch.status === 'responding' && !a.respondedAt) patch.respondedAt = now;
    if (patch.status === 'resolved') { patch.resolvedAt = now; if (!a.respondedAt) patch.respondedAt = now; }
  }
  if (b.note !== undefined) patch.note = clean(b.note, 300);
  return update('alerts', a.id, patch);
});

on('POST', '/api/analyze', async ({ b, file }) => {
  if (!file && !b.note) fail(400, 'Add a photo, voice note or a short description.');
  const language = LANGUAGES[b.lang] || 'English';
  const parts = [{ text: `You analyse evidence for a citizen safety report in India.
Look at the attached file (photo, video or voice note) and the user's note.
Classify the incident, judge severity, and write a short factual summary. Do not invent facts that are not visible or audible.
Write "summary" and "recommended_action" in ${language}. User note: "${String(b.note || '').slice(0, 500)}"` }];
  if (file) parts.push(await fileToPart(file));
  return json(await generate({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', responseSchema: REPORT_SCHEMA } }));
});
on('POST', '/api/redact', async ({ file }) => {
  if (!file || !file.type.startsWith('image/')) fail(400, 'Upload a photo to blur.');
  const r = await generate({ model: IMAGE_MODEL, contents: [{ role: 'user', parts: [
    { text: 'Edit this photo for privacy: strongly blur every human face and every vehicle number plate. Keep everything else exactly the same. Return only the edited image.' },
    await fileToPart(file)] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } });
  const out = r.candidates?.[0]?.content?.parts?.find(x => x.inlineData);
  if (!out) fail(502, 'The image model did not return an image.');
  return { mimeType: out.inlineData.mimeType || 'image/png', data: out.inlineData.data };
});
on('POST', '/api/vision', async ({ b, file }) => {
  if (!file || !file.type.startsWith('image/')) fail(400, 'Take a photo of your surroundings first.');
  const language = LANGUAGES[b.lang] || 'English';
  return json(await generate({ contents: [{ role: 'user', parts: [
    { text: `A person in India took this photo of their surroundings and wants to know if it looks safe. Describe only what is visible: lighting, how crowded it is, exits, visible hazards. Do not identify or describe any person's identity. Answer in ${language}.` },
    await fileToPart(file)] }], generationConfig: { responseMimeType: 'application/json', responseSchema: VISION_SCHEMA } }));
});

on('POST', '/api/reports', ({ b }) => add('reports', {
  category: pick(b.category, CATEGORIES, 'other'), severity: pick(b.severity, SEVERITIES, 'medium'),
  summary: clean(b.summary, 1000), recommended_action: clean(b.recommended_action, 500),
  place: clean(b.place, 120), anonymous: b.anonymous === 'true' || b.anonymous === true,
  lat: num(b.lat), lng: num(b.lng), evidenceUri: null, evidenceSha256: clean(b.evidenceSha256, 64) || null,
  aiGenerated: b.aiGenerated === 'true', status: 'pending'
}));
on('GET', '/api/reports', async ({ q }) => {
  let items = await list('reports', 500);
  if (q.get('category')) items = items.filter(r => r.category === q.get('category'));
  if (q.get('severity')) items = items.filter(r => r.severity === q.get('severity'));
  if (q.get('from')) items = items.filter(r => r.createdAt >= q.get('from'));
  return items;
});
on('GET', '/api/reports/:id', async ({ p }) => (await get('reports', p.id)) || fail(404, 'Report not found.'));
on('PATCH', '/api/reports/:id', async ({ p, b }) => {
  const r = await get('reports', p.id); if (!r) fail(404, 'Report not found.');
  return update('reports', r.id, { status: pick(b.status, ['pending', 'verified', 'resolved'], r.status) });
});
on('GET', '/api/stats', async () => {
  const [reports, alerts] = await Promise.all([list('reports', 1000), list('alerts', 1000)]);
  const dayAgo = new Date(Date.now() - 864e5).toISOString();
  const byCategory = {}, bySeverity = {}, byDay = {};
  for (let i = 6; i >= 0; i--) byDay[new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)] = 0;
  for (const r of reports) {
    byCategory[r.category] = (byCategory[r.category] || 0) + 1;
    bySeverity[r.severity] = (bySeverity[r.severity] || 0) + 1;
    const d = r.createdAt.slice(0, 10); if (d in byDay) byDay[d]++;
  }
  return { reports: reports.length, reports24h: reports.filter(r => r.createdAt >= dayAgo).length,
    sos24h: alerts.filter(a => a.createdAt >= dayAgo).length, resolved: reports.filter(r => r.status === 'resolved').length, byCategory, bySeverity, byDay };
});

const SEV_WEIGHT = { low: 1, medium: 2, high: 4, critical: 6 };
on('POST', '/api/threat', async ({ b }) => {
  if (num(b.lat) === null || num(b.lng) === null) fail(400, 'Location is needed for a safety score.');
  const here = { lat: num(b.lat), lng: num(b.lng) }, hour = b.hour ?? new Date().getHours();
  const nearby = (await list('reports', 500)).filter(r => r.lat !== null && r.lng !== null)
    .map(r => ({ ...r, distanceKm: +km(here, r).toFixed(2), ageHours: Math.round((Date.now() - Date.parse(r.createdAt)) / 36e5) }))
    .filter(r => r.distanceKm <= 3).sort((x, y) => x.distanceKm - y.distanceKm);
  const night = hour >= 21 || hour < 5;
  const load = nearby.reduce((s, r) => s + (SEV_WEIGHT[r.severity] || 1) * (r.ageHours < 72 ? 1.5 : 1) / (1 + r.distanceKm), 0);
  const baseline = Math.max(5, Math.min(100, Math.round(100 - load * 6 - (night ? 10 : 0))));
  let brief = null, aiUsed = false;
  if (firebaseOn && !b.quick) {
    try {
      const language = LANGUAGES[b.lang] || 'English';
      const lst = nearby.slice(0, 30).map(r => `- ${r.category} (${r.severity}), ${r.distanceKm} km away, ${r.ageHours} h ago: ${String(r.summary || '').slice(0, 160)}`).join('\n') || '- no reports nearby';
      brief = json(await generate({ contents: [{ role: 'user', parts: [{ text: `Location ${here.lat}, ${here.lng} in India. Local hour: ${hour}.
Community reports within 3 km:
${lst}
Judge how safe this spot is right now for a person walking alone. Use only these reports and the time of day; do not invent incidents.
Write summary and tips in ${language}.` }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: THREAT_SCHEMA } }));
      aiUsed = true;
    } catch (e) { console.warn('threat brief', e); }
  }
  if (!brief) brief = { score: baseline, level: baseline >= 70 ? 'safe' : baseline >= 40 ? 'moderate' : 'high_risk',
    summary: nearby.length ? `${nearby.length} community report${nearby.length === 1 ? '' : 's'} within 3 km.` : 'No community reports within 3 km.',
    tips: ['Stay on busy, well-lit roads.', 'Share your live location with someone you trust.', 'Keep 112 ready on your phone.'] };
  return { ...brief, baseline, nearbyCount: nearby.length, nearby: nearby.slice(0, 8), ai: aiUsed };
});

const publicTrack = t => t && ({ ...t, points: (t.points || []).slice(-100) });
on('POST', '/api/track', async ({ b }) => {
  const code = newCode();
  return add('tracks', { code, mode: pick(b.mode, ['live', 'buddy'], 'live'), name: clean(b.name, 40) || 'Someone',
    intervalMin: Math.min(60, Math.max(1, num(b.intervalMin) || 10)), status: 'active', points: [], checkins: [], lastCheckin: new Date().toISOString() }, code);
});
on('GET', '/api/track/:code', async ({ p }) => {
  const t = await get('tracks', p.code.toUpperCase());
  if (!t) fail(404, 'No session with this code. Check the code and try again.');
  const overdue = t.mode === 'buddy' && t.status === 'active' && Date.now() - Date.parse(t.lastCheckin) > t.intervalMin * 6e4;
  return { ...publicTrack(t), overdue };
});
on('POST', '/api/track/:code/location', async ({ p, b }) => {
  const t = await get('tracks', p.code.toUpperCase());
  if (!t || t.status !== 'active') fail(404, 'This session has ended.');
  if (num(b.lat) === null || num(b.lng) === null) fail(400, 'Location missing.');
  const points = [...(t.points || []), { lat: num(b.lat), lng: num(b.lng), accuracy: num(b.accuracy), who: clean(b.who, 40), at: new Date().toISOString() }].slice(-200);
  return publicTrack(await update('tracks', t.id, { points }));
});
on('POST', '/api/track/:code/checkin', async ({ p, b }) => {
  const t = await get('tracks', p.code.toUpperCase());
  if (!t || t.status !== 'active') fail(404, 'This session has ended.');
  const at = new Date().toISOString();
  const checkins = [...(t.checkins || []), { who: clean(b.who, 40), message: clean(b.message, 140) || "I'm OK", at }].slice(-50);
  return publicTrack(await update('tracks', t.id, { checkins, lastCheckin: at }));
});
on('POST', '/api/track/:code/end', async ({ p }) => {
  const t = await get('tracks', p.code.toUpperCase()); if (!t) fail(404, 'No session with this code.');
  return publicTrack(await update('tracks', t.id, { status: 'ended', endedAt: new Date().toISOString() }));
});

on('GET', '/api/posts', () => list('posts', 100));
on('POST', '/api/posts', ({ b }) => {
  const text = clean(b.text, 600); if (text.length < 5) fail(400, 'Write at least a few words.');
  return add('posts', { text, area: clean(b.area, 60), kind: pick(b.kind, ['tip', 'warning', 'question'], 'tip'), author: b.anonymous ? 'Anonymous' : clean(b.author, 40) || 'Anonymous', helpful: 0 });
});
on('POST', '/api/posts/:id/helpful', async ({ p }) => {
  const x = await get('posts', p.id); if (!x) fail(404, 'Post not found.');
  return update('posts', x.id, { helpful: (x.helpful || 0) + 1 });
});
on('GET', '/api/ratings', () => list('ratings', 200));
on('POST', '/api/ratings', ({ b }) => {
  const place = clean(b.place, 100), safety = Math.round(num(b.safety) || 0);
  if (!place || safety < 1 || safety > 5) fail(400, 'Add a place name and a safety rating from 1 to 5.');
  return add('ratings', { place, address: clean(b.address, 160), lat: num(b.lat), lng: num(b.lng), safety,
    lighting: Math.min(5, Math.max(0, Math.round(num(b.lighting) || 0))), crowd: pick(b.crowd, ['empty', 'some', 'busy'], 'some'),
    time: pick(b.time, ['morning', 'afternoon', 'evening', 'night'], 'evening'), review: clean(b.review, 400) });
});
on('POST', '/api/chat', ({ b }) => chat(b));
on('POST', '/api/tts', () => fail(501, 'Use the device voice.'));

on('GET', '/api/cctv', async () => (await list('cctv', 300)).filter(c => !c.removed));
on('POST', '/api/cctv', ({ b }) => {
  if (num(b.lat) === null || num(b.lng) === null) fail(400, 'Turn on location to pin a camera where you are standing.');
  const address = clean(b.address, 140); if (!address) fail(400, 'Add the place name, for example "SBI ATM, Tonk Road".');
  return add('cctv', { lat: num(b.lat), lng: num(b.lng), address, description: clean(b.description, 200),
    kind: pick(b.kind, ['shop', 'atm', 'traffic', 'police', 'home', 'other'], 'other'), confirmations: 0, owner: clean(b.owner, 64) });
});
on('POST', '/api/cctv/:id/confirm', async ({ p }) => {
  const c = await get('cctv', p.id); if (!c) fail(404, 'Pin not found.');
  return update('cctv', c.id, { confirmations: (c.confirmations || 0) + 1 });
});
on('DELETE', '/api/cctv/:id', async ({ p, q }) => {
  const c = await get('cctv', p.id); if (!c) fail(404, 'Pin not found.');
  if (c.owner && c.owner !== clean(q.get('owner'), 64)) fail(403, 'Only the person who added this pin can remove it.');
  await update('cctv', c.id, { removed: true }); return { ok: true };
});

const pubOrg = o => o && ({ code: o.code, name: o.name, type: o.type, city: o.city, members: o.members || 0 });
on('POST', '/api/orgs', async ({ b }) => {
  const name = clean(b.name, 80); if (name.length < 3) fail(400, 'Enter the name of your college, hostel or company.');
  let code = newCode(); while (await get('orgs', code)) code = newCode();
  const adminKey = Array.from({ length: 4 }, newCode).join('');
  const o = await add('orgs', { code, name, type: pick(b.type, ORG_TYPES, 'college'), city: clean(b.city, 40), contact: clean(b.contact, 20), adminKey, members: 0 }, code);
  return { ...pubOrg(o), adminKey };
});
on('GET', '/api/orgs/:code', async ({ p }) => pubOrg(await get('orgs', p.code.toUpperCase())) || fail(404, 'No college, hostel or company with this code.'));
on('POST', '/api/orgs/:code/join', async ({ p }) => {
  const o = await get('orgs', p.code.toUpperCase()); if (!o) fail(404, 'No college, hostel or company with this code.');
  return pubOrg(await update('orgs', o.code, { members: (o.members || 0) + 1 }));
});
on('GET', '/api/orgs/:code/alerts', async ({ p, h }) => {
  const o = await get('orgs', p.code.toUpperCase());
  if (!o || o.adminKey !== String(h['X-Admin-Key'] || '')) fail(403, 'This control room key is not valid.');
  const alerts = (await list('alerts', 300)).filter(a => a.orgCode === o.code);
  const secs = (a, k) => (Date.parse(a[k]) - Date.parse(a.createdAt)) / 1000;
  const avg = arr => (arr.length ? Math.round(arr.reduce((x, y) => x + y, 0) / arr.length) : null);
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  return { org: pubOrg(o), alerts, stats: {
    total: alerts.length, open: alerts.filter(a => a.status !== 'resolved').length, week: alerts.filter(a => a.createdAt >= weekAgo).length,
    avgResponseSec: avg(alerts.filter(a => a.respondedAt).map(a => secs(a, 'respondedAt'))),
    avgResolveSec: avg(alerts.filter(a => a.resolvedAt).map(a => secs(a, 'resolvedAt'))),
    byType: alerts.reduce((m, a) => { const k = a.emergency || 'not_given'; m[k] = (m[k] || 0) + 1; return m; }, {}) } };
});

let seeded = null;
// Same contract as fetch(...).json(): resolves with data or throws an Error with a readable message.
export async function call(url, opts = {}) {
  seeded ||= seed();
  await seeded;
  const u = new URL(url, location.origin);
  const method = (opts.method || (opts.body ? 'POST' : 'GET')).toUpperCase();
  let b = {}, file = null;
  if (opts.body instanceof FormData) {
    for (const [k, v] of opts.body.entries()) { if (v instanceof Blob) { if (v.size) file = v; } else b[k] = v; }
  } else if (typeof opts.body === 'string') { try { b = JSON.parse(opts.body); } catch {} }
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = u.pathname.match(r.re);
    if (m) {
      try { return await r.fn({ p: m.groups || {}, b, q: u.searchParams, h: opts.headers || {}, file }); }
      catch (e) { console.warn(url, e); throw new Error(e instanceof HttpError ? e.message : /permission|insufficient/i.test(e.message) ? 'Not allowed.' : (e.message || 'Something went wrong.') + ' If you are in danger, call 112 now.'); }
    }
  }
  throw new Error('Unknown API route.');
}
