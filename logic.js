// Pure trip logic: no DOM, no storage. Tested by test/logic.test.js.
// Flow mode: only the first and last day are fixed (Rio). Everything between is free text per day.

const DAY = 86400000;
const utc = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };

export const addDays = (iso, n) => new Date(utc(iso) + n * DAY).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / DAY);
export const weekday = iso => new Date(utc(iso)).getUTCDay();
export const clampDate = (iso, lo, hi) => (iso < lo ? lo : iso > hi ? hi : iso);
export const localToday = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

export const ANCHOR = 'ריו';
const ALIASES = {
  rio: ['ריו', 'לבלון', 'איפנמה', 'קופקבנה', 'rio', 'leblon', 'ipanema', 'copacabana', 'posto'],
  goiania: ['גויאניה', 'גויאנייה', 'goiania'],
  maceio: ['מסאיו', 'מסיו', 'maceio', 'ponta verde', 'pajucara'],
  morro: ['מורו', 'morro'],
};
// Free text is only used to pick a color and a budget limit. Unknown places are fine.
export function placeKey(text) {
  const t = (text || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!t) return null;
  return Object.keys(ALIASES).find(k => ALIASES[k].some(a => t.includes(a))) || 'other';
}

export const lodgingOn = (data, date) => data.bookings.find(b => b.kind === 'lodging' && b.from <= date && date < b.to) || null;

export function tripDays(data, today) {
  const { start, end } = data.trip, total = diffDays(start, end);
  let last = '';
  return Array.from({ length: total + 1 }, (_, i) => {
    const date = addDays(start, i), entry = data.days[date] || {}, bed = lodgingOn(data, date);
    const anchor = i === 0 || i === total;
    const own = entry.place || bed?.place || (anchor ? ANCHOR : '');
    if (own) last = own;
    // Past days without a place keep the last one. Future days stay open.
    const place = own || (date <= today ? last : '');
    return { date, n: i + 1, anchor, flight: i === total, place, key: placeKey(place), inherited: !own && !!place, bed, entry,
      moves: data.bookings.filter(b => b.kind !== 'lodging' && b.from === date) };
  });
}

// Consecutive days with the same color, for the trip band.
export function stretches(days) {
  const out = [];
  for (const d of days) {
    const p = out.at(-1);
    if (p && p.key === d.key && (d.key !== 'other' || p.place === d.place)) p.days++;
    else out.push({ key: d.key, place: d.place, from: d.date, days: 1 });
  }
  return out;
}

// Gregorian Easter (anonymous algorithm). Carnival is counted back from it.
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4;
  const g = Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${y}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`;
}

export function holidays(data) {
  const years = new Set([data.trip.start.slice(0, 4), data.trip.end.slice(0, 4)]);
  return [...years].flatMap(y => {
    const e = easter(Number(y));
    return [
      { id: 'carnival', name: 'קרנבל', from: addDays(e, -51), to: addDays(e, -46) },
      { id: 'easter', name: 'פסחא', from: addDays(e, -3), to: e },
    ];
  }).filter(h => h.from <= data.trip.end && h.to >= data.trip.start);
}

/* ---------- money ---------- */
export const toIls = (amount, cur, rate) => (cur === 'BRL' ? amount * rate : amount);
export const costIls = b => (b.amount == null ? 0 : toIls(b.amount, b.cur, b.rate));
const sum = (xs, f) => xs.reduce((t, x) => t + f(x), 0);
const span = b => diffDays(b.from, b.to);

/* Only real bookings count. Rio nights may reach `cap`, other places aim for `base`.
   Money saved on one booking raises what another Rio booking may cost. */
export function lodging(data) {
  const { base, cap } = data.budget;
  const beds = data.bookings.filter(b => b.kind === 'lodging');
  const priced = beds.filter(b => b.amount != null);
  const limit = b => (placeKey(b.place) === 'rio' ? cap : base);
  const savedBy = xs => sum(xs, b => limit(b) * span(b) - costIls(b));
  const total = diffDays(data.trip.start, data.trip.end);
  const covered = Array.from({ length: total }, (_, i) => addDays(data.trip.start, i)).filter(d => lodgingOn(data, d)).length;
  const nights = sum(priced, span), spent = sum(priced, costIls);
  return {
    total, covered, open: total - covered, nights, spent,
    average: nights ? spent / nights : null,
    allowance: sum(priced, b => limit(b) * span(b)),
    saved: savedBy(priced),
    capFor: b => limit(b) + (limit(b) === cap ? Math.floor(Math.max(0, savedBy(priced.filter(x => x.id !== b.id))) / span(b)) : 0),
  };
}

export function transport(data) {
  const booked = sum(data.bookings.filter(b => b.kind !== 'lodging' && !b.intl), costIls);
  const rides = sum(data.expenses.filter(e => e.cat === 'ride'), e => e.ils);
  return { spent: booked + rides, booked, rides, min: data.budget.transMin, max: data.budget.transMax };
}

export function dailySpend(data) {
  const xs = data.expenses.filter(e => e.cat !== 'ride');
  return { ils: sum(xs, e => e.ils), brl: sum(xs, e => (e.cur === 'BRL' ? e.amount : e.ils / data.budget.rate)) };
}

/* ---------- rest ---------- */
const trained = e => e?.type === 'train' || e?.type === 'double';

// Gentle hint only: returns null when there is nothing worth saying.
export function restHint(log, today) {
  const last = log[today]?.type || log[today]?.fatigue ? today : addDays(today, -1);
  if (log[last]?.type === 'chill') return null;
  if ((log[last]?.fatigue || 0) >= 4) return { why: 'fatigue', text: 'דיווחת על עייפות גבוהה. יום ים וקפה יעשה טוב.' };
  let run = 0;
  for (let d = last; trained(log[d]); d = addDays(d, -1)) run++;
  if (run >= 3) return { why: 'run', run, text: `${run} ימי אימון ברצף. שווה לשקול יום צ'יל.` };
  if (log[last]?.type === 'double' && log[addDays(last, -1)]?.type === 'double')
    return { why: 'double', text: 'יומיים רצופים עם שני אימונים. אפשר להוריד הילוך.' };
  return null;
}

export function logTotals(log, upTo) {
  const v = Object.entries(log).filter(([d]) => d <= upTo).map(([, e]) => e);
  return { train: v.filter(e => e.type === 'train').length, double: v.filter(e => e.type === 'double').length, chill: v.filter(e => e.type === 'chill').length };
}

/* ---------- alerts ---------- */
const dm = iso => `${Number(iso.slice(8))}.${Number(iso.slice(5, 7))}`;
const inDays = n => (n <= 0 ? 'היום' : n === 1 ? 'מחר' : `בעוד ${n} ימים`);

// level: 'urgent' | 'soon' | 'info'. `day` is the calendar day the alert points at.
export function alerts(data, today) {
  const { start, end } = data.trip, out = [];
  if (today > end) return out;
  const days = tripDays(data, today), at = iso => days.find(d => d.date === iso);

  if (today <= start && !lodgingOn(data, start)) {
    const n = diffDays(today, start);
    out.push({ id: 'first', day: start, level: n <= 14 ? 'urgent' : n <= 45 ? 'soon' : 'info', title: 'הלילה הראשון בריו עוד פתוח', text: `נחיתה ב-${dm(start)}, ${inDays(n)}. כדאי לסגור לפחות כמה לילות להתחלה.` });
  }
  for (const h of holidays(data)) {
    if (h.to < today) continue;
    const here = days.filter(d => d.date >= h.from && d.date <= h.to && !d.flight);
    const open = here.filter(d => !d.bed).length, n = diffDays(today, h.from), range = `${dm(h.from)} עד ${dm(h.to)}`;
    const day = clampDate(h.from, start, end);
    if (h.id === 'carnival') {
      const rio = here.some(d => d.key === 'rio');
      if (!open) out.push({ id: h.id, day, level: 'info', title: `קרנבל, ${range}`, text: 'הלינה סגורה לכל התאריכים. טיסות ונסיעות סביבם מתייקרות.' });
      else out.push({ id: h.id, day, level: rio || n <= 21 ? 'urgent' : 'soon', title: `קרנבל, ${range}`, text: rio ? 'סימנת שאתה בריו, והלינה עוד לא סגורה. המחירים קופצים, אז כדאי להזמין עכשיו.' : 'כדאי להחליט מראש: בריו חגיגה ומחירים גבוהים, בגויאניה רגוע יותר ויש חברים.' });
    } else out.push({ id: h.id, day, level: open ? (n <= 45 ? 'urgent' : 'soon') : 'info', title: `סוף שבוע של פסחא, ${range}`, text: open ? 'סוף שבוע מבוקש בכל ברזיל, והלינה עוד פתוחה. כדאי להזמין מוקדם.' : 'הלינה סגורה. חנויות ומסעדות עשויות לעבוד בשעות מקוצרות.' });
  }
  // Getting back to the closing anchor can take a ferry and a flight, so warn a week ahead.
  const left = diffDays(today, end), now = at(today);
  if (now && left <= 7 && left > 0 && now.key !== 'rio') out.push({ id: 'return', day: end, level: left <= 3 ? 'urgent' : 'soon', title: `הטיסה מריו ${inDays(left)}`, text: `לפי היומן אתה ב${now.place}. כדאי לחזור לריו לפחות לילה לפני.` });
  if (now && !now.flight) {
    const bed = now.bed || lodgingOn(data, addDays(today, -1));
    if (bed && bed.to <= addDays(today, 1) && bed.to < end && !lodgingOn(data, bed.to)) out.push({ id: 'checkout', day: bed.to, level: 'soon', title: bed.to === today ? 'הלינה נגמרת היום' : 'הלינה נגמרת מחר', text: `${bed.title || bed.place}. עוד אין הזמנה ללילה הבא.` });
  }
  const rank = { urgent: 0, soon: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

/* ---------- import ---------- */
const isIso = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s)) && addDays(s, 0) === s;
const num = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const text = v => v == null || typeof v === 'string';
const obj = v => v && typeof v === 'object' && !Array.isArray(v);
export const KINDS = ['lodging', 'flight', 'ferry', 'bus', 'other'];
const CURS = ['BRL', 'ILS'];

// Imported files replace everything, so reject anything that is not a complete trip.
export function validate(d) {
  const fail = m => { throw new Error(m); };
  if (!obj(d) || d.app !== 'brazil-trip') fail('זה לא קובץ גיבוי של האפליקציה הזו.');
  if (d.version !== 2) fail('הקובץ נוצר בגרסה אחרת של האפליקציה.');
  if (!isIso(d.trip?.start) || !isIso(d.trip?.end) || d.trip.end <= d.trip.start) fail('תאריכי הטיול בקובץ לא תקינים.');
  if (diffDays(d.trip.start, d.trip.end) > 366) fail('הטיול בקובץ ארוך משנה.');
  const b = d.budget || {};
  if (!['base', 'cap', 'transMin', 'transMax', 'rate'].every(k => num(b[k])) || b.rate === 0 || !(b.rateDate == null || isIso(b.rateDate))) fail('נתוני התקציב בקובץ לא תקינים.');
  if (!obj(d.days) || !Object.entries(d.days).every(([k, v]) => isIso(k) && obj(v) && text(v.place) && text(v.note) && [undefined, null, 'train', 'double', 'chill'].includes(v.type) && [undefined, null, 1, 2, 3, 4, 5].includes(v.fatigue))) fail('היומן בקובץ לא תקין.');
  if (!Array.isArray(d.bookings) || !d.bookings.every(x => obj(x) && typeof x.id === 'string' && KINDS.includes(x.kind) && isIso(x.from) && (x.kind !== 'lodging' || (isIso(x.to) && x.to > x.from)) && ['booked', 'paid'].includes(x.status) && text(x.title) && text(x.place) && (x.amount == null || num(x.amount)) && CURS.includes(x.cur) && num(x.rate))) fail('אחת ההזמנות בקובץ לא תקינה.');
  if (!Array.isArray(d.expenses) || !d.expenses.every(e => obj(e) && typeof e.id === 'string' && isIso(e.date) && text(e.note) && num(e.amount) && num(e.ils) && CURS.includes(e.cur))) fail('אחת ההוצאות בקובץ לא תקינה.');
  const out = { messages: {}, reminders: [], profile: {}, ...d };
  if (!obj(out.messages) || !Object.values(out.messages).every(text) || !obj(out.profile) || !Array.isArray(out.reminders) || !out.reminders.every(r => obj(r) && typeof r.id === 'string' && text(r.text))) fail('ההודעות או התזכורות בקובץ לא תקינות.');
  return out;
}

export const newTrip = (start, end, rateDate) => ({
  app: 'brazil-trip', version: 2, profile: {}, trip: { start, end }, days: {}, bookings: [], expenses: [], messages: {}, reminders: [],
  budget: { base: 90, cap: 200, transMin: 2400, transMax: 4200, rate: 0.57, rateDate },
});
