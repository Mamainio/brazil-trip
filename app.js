import * as L from './logic.js';
import * as T from './talk.js';
import { DESTS, PIX, EMERGENCY, nameOf } from './destinations.js';

const KEY = 'brazil-trip', KEY_EXPORT = 'brazil-trip:exported';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);

const WEEK = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const WEEK_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const STATUS = { booked: 'הוזמן', paid: 'שולם' };
const KIND = { lodging: 'לינה', flight: 'טיסה', ferry: 'מעבורת', bus: 'אוטובוס', other: 'אחר' };
const CATS = { food: 'אוכל', coffee: 'קפה', train: 'אימונים', ride: 'Uber ונסיעות', fun: 'בילוי', other: 'אחר' };
const TYPES = { train: 'אימון', double: 'שני אימונים', chill: 'צ\'יל' };
const FATIGUE = ['', 'מלא אנרגיה', 'טוב', 'ככה ככה', 'עייף', 'גמור'];

const dm = iso => `${Number(iso.slice(8))}.${Number(iso.slice(5, 7))}`;
const ptDate = iso => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const money = n => Math.round(n).toLocaleString('he-IL');
const ils = n => `<bdi>${money(n)} ₪</bdi>`;
const nights = n => (n === 1 ? 'לילה אחד' : `${n} לילות`);
const cls = key => `d-${key || 'empty'}`;

/* ---------- state ---------- */
let data = null;
const ui = { view: 'today', day: null, dest: null, msg: 'host', from: null, to: null, talk: '', slow: false, clips: null, rec: null, ear: null, earNote: '' };
const today = () => L.localToday();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    data = raw ? L.validate(JSON.parse(raw)) : null;
  } catch (e) {
    data = null;
    toast('הנתונים השמורים לא נקראו. אפשר לטעון קובץ גיבוי.');
    console.error(e);
  }
}
function save() {
  data.updatedAt = new Date().toISOString();
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch (e) { toast('השמירה נכשלה. ייצא גיבוי עכשיו כדי לא לאבד נתונים.'); console.error(e); }
}
function change(fn) { fn(data); save(); render(); }
// Destructive steps keep a snapshot and offer undo instead of asking first.
function changeWithUndo(message, fn) {
  const before = data && JSON.stringify(data);
  fn(); data ? save() : localStorage.removeItem(KEY);
  render();
  toast(message, before && (() => { data = JSON.parse(before); save(); render(); toast('שוחזר'); }));
}
const getPath = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);
function setPath(o, p, v) { const ks = p.split('.'), last = ks.pop(); ks.reduce((x, k) => (x[k] ??= {}), o)[last] = v; }

/* ---------- small pieces ---------- */
const icon = {
  today: '<circle cx="12" cy="10" r="4"/><path d="M12 2v1M4 10H3M21 10h-1M6 4l1 1M18 4l-1 1M2 18c3 0 3-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v5M16 2v5"/>',
  talk: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 10.500h.01M12 10.500h.01M16 10.500h.01"/>',
  money: '<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.500" r="3"/>',
  places: '<path d="M12 21c5-6 7-9 7-12a7 7 0 1 0-14 0c0 3 2 6 7 12z"/><circle cx="12" cy="9" r="2.500"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${icon[n]}</svg>`;
const opts = (map, sel) => Object.entries(map).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${v}</option>`).join('');
const bindNum = (path, val, label, extra = '') => `<label class="field"><span>${label}</span><input type="text" inputmode="decimal" dir="ltr" data-bind="${path}" data-type="num" value="${val ?? ''}" ${extra}></label>`;
const bindText = (path, val, label) => `<label class="field"><span>${label}</span><input type="text" data-bind="${path}" value="${esc(val)}"></label>`;
const bindStatus = (path, val) => `<label class="field"><span>סטטוס</span><select data-bind="${path}">${opts(STATUS, val)}</select></label>`;

const mark = e => !e?.type ? '' : e.type === 'chill'
  ? '<svg class="mark" viewBox="0 0 24 12" aria-hidden="true"><path d="M1 8c4 0 4-5 8-5s4 5 8 5 3-5 6-5" fill="none" stroke="currentColor" stroke-width="2.500"/></svg>'
  : `<svg class="mark" viewBox="0 0 24 12" aria-hidden="true"><circle cx="${e.type === 'double' ? 6 : 12}" cy="6" r="4.500" fill="currentColor"/>${e.type === 'double' ? '<circle cx="18" cy="6" r="4.500" fill="currentColor"/>' : ''}</svg>`;

function tile(d, hs) {
  const h = hs.find(x => d.date >= x.from && d.date <= x.to), t = today();
  const label = d.flight ? 'טיסה' : d.place && !d.inherited ? d.place : h ? h.name : '';
  const say = [`יום ${WEEK[L.weekday(d.date)]} ${dm(d.date)}`, d.place || 'מיקום פתוח', d.flight && 'טיסה חזרה', d.bed && `לינה: ${STATUS[d.bed.status]}`, ...d.moves.map(m => `${KIND[m.kind]}: ${STATUS[m.status]}`), h?.name, TYPES[d.entry.type]].filter(Boolean).join(', ');
  return `<button class="tile ${cls(d.key)}${h ? ' holiday' : ''}${d.bed ? ' bed' : ''}${d.date === t ? ' now' : ''}" data-act="day" data-day="${d.date}" aria-pressed="${d.date === ui.day}" aria-label="${esc(say)}">
    <b>${d.date.endsWith('-01') || d.n === 1 ? dm(d.date) : Number(d.date.slice(8))}</b><small>${esc(label)}</small><span class="marks">${mark(d.entry)}${d.moves.length ? '<svg class="move" viewBox="0 0 12 12" aria-hidden="true"><path d="M11 1L5 11 4 7 1 5z" fill="currentColor"/></svg>' : ''}</span></button>`;
}

function band(days) {
  const total = days.length, at = days.findIndex(d => d.date === today()), start = data.trip.start, st = L.stretches(days);
  const pos = iso => (L.diffDays(start, iso) / total) * 100;
  const hs = L.holidays(data);
  return `<div class="band" role="img" aria-label="${esc([...st.filter(s => s.key).map(s => `${s.place} מ-${dm(s.from)}, ${s.days} ימים`), ...hs.map(h => `${h.name} מ-${dm(h.from)}`)].join('; '))}">
    <div class="road">${st.map(s => `<i class="${cls(s.key)}" style="flex-grow:${s.days}"></i>`).join('')}${at >= 0 ? `<em style="inset-inline-start:${((at + .5) / total) * 100}%"></em>` : ''}</div>
    <div class="marksrow">${hs.map(h => { const to = L.clampDate(h.to, start, data.trip.end); return `<span class="${pos(h.from) > 70 ? 'end' : ''}" style="inset-inline-start:${pos(h.from)}%;inline-size:${((L.diffDays(h.from, to) + 1) / total) * 100}%"><small>${h.name} ${dm(h.from)}</small></span>`; }).join('')}</div>
    <div class="ends"><span><b>${esc(days[0].place)}</b> ${dm(start)}</span><span><b>${esc(days.at(-1).place)}</b> ${dm(data.trip.end)}</span></div></div>`;
}

const PLACES = Object.keys(DESTS).map(nameOf);
function dayEditor(d) {
  const day = d.date, e = d.entry, future = day > today();
  const items = [...(d.bed ? [d.bed] : []), ...d.moves, ...data.bookings.filter(b => b.kind === 'lodging' && b.to === day && b !== d.bed)];
  return `<div class="daylog" data-key="${day}">
    <div><label class="field"><span>מיקום (חופשי)</span><input type="text" data-bind="days.${day}.place" value="${esc(e.place)}" placeholder="${esc(d.place || 'איפה אתה?')}" autocomplete="off"></label>
      <div class="chips quick">${PLACES.map(p => `<button data-act="place" data-day="${day}" data-v="${p}" aria-pressed="${e.place === p}">${p}</button>`).join('')}</div></div>
    <div class="seg3" role="group" aria-label="סוג היום">${Object.entries(TYPES).map(([k, v]) => `<button data-act="type" data-day="${day}" data-v="${k}" aria-pressed="${e.type === k}">${mark({ type: k })}${v}</button>`).join('')}</div>
    ${future ? '<p class="hint">יום עתידי: נשמר כרעיון, ותמיד אפשר לשנות. עייפות מסמנים ביום עצמו.</p>' : `
    <div class="fatigue" role="group" aria-label="עייפות"><span>כמה עייף?</span>${[1, 2, 3, 4, 5].map(n => `<button data-act="fatigue" data-day="${day}" data-v="${n}" aria-pressed="${e.fatigue === n}" aria-label="${n}, ${FATIGUE[n]}">${n}</button>`).join('')}<output>${FATIGUE[e.fatigue || 0]}</output></div>`}
    <label class="field"><span>הערה קצרה</span><input type="text" data-bind="days.${day}.note" value="${esc(e.note)}" placeholder="איך היה?"></label>
    ${items.length ? `<div class="bookings">${items.map(b => bookingRow(b, day)).join('')}</div>` : ''}
    ${d.flight ? '' : bookingForm(d)}</div>`;
}

function bookingRow(b, day) {
  const p = `bookings.${data.bookings.indexOf(b)}`, bed = b.kind === 'lodging', n = bed ? L.diffDays(b.from, b.to) : 0;
  const cap = bed ? L.lodging(data).capFor(b) : 0, cost = L.costIls(b), over = bed && b.amount != null && cost / n > cap;
  return `<details data-key="${esc(b.id)}"><summary><strong>${esc(b.title || KIND[b.kind])}</strong><span class="chip">${STATUS[b.status]}</span>
      <small>${bed ? `${dm(b.from)} עד ${dm(b.to)}, ${nights(n)}` : KIND[b.kind]}${b.amount != null ? `, ${ils(cost)}${bed ? ` (${ils(cost / n)} ללילה)` : ''}` : ''}</small></summary>
    <div class="fields">${bindText(`${p}.title`, b.title, 'שם')}${bindStatus(`${p}.status`, b.status)}${bindNum(`${p}.amount`, b.amount, `מחיר כולל, ${b.cur === 'BRL' ? 'ריאל' : 'שקל'}`)}
      ${bed ? `${bindText(`${p}.place`, b.place, 'עיר או שכונה')}<label class="field"><span>עזיבה</span><input type="date" data-bind="${p}.to" data-type="checkout" value="${b.to}"></label>` : ''}</div>
    <button class="quiet danger" data-act="del-booking" data-id="${esc(b.id)}">מחק הזמנה</button></details>${over ? `<p class="hint over">מעל התקרה של ${ils(cap)} ללילה.</p>` : ''}`;
}

const bookingForm = d => `<details class="add" data-key="add-${d.date}"><summary>יש הזמנה? הוסף אותה</summary><form data-form="booking" data-day="${d.date}">
    <div class="chips">${Object.entries(KIND).map(([k, v], i) => `<label><input type="radio" name="kind" value="${k}" ${i ? '' : 'checked'}><span>${v}</span></label>`).join('')}</div>
    <div class="fields"><label class="field"><span>שם או מסלול</span><input type="text" name="title" required></label>
      <label class="field lodging-only"><span>עיר או שכונה</span><input type="text" name="place" value="${esc(d.place)}"></label>
      <label class="field lodging-only"><span>עזיבה</span><input type="date" name="to" value="${L.addDays(d.date, 1)}" min="${L.addDays(d.date, 1)}"></label>
      <label class="field"><span>סטטוס</span><select name="status">${opts(STATUS, 'booked')}</select></label>
      <label class="field"><span>מחיר כולל</span><input type="text" name="amount" inputmode="decimal" dir="ltr"></label>
      <label class="field"><span>מטבע</span><select name="cur"><option value="ILS">שקל</option><option value="BRL">ריאל</option></select></label></div>
    <label class="check flight-only"><input type="checkbox" name="intl"><span>טיסה בינלאומית, לא לספור בתנועה הפנימית</span></label>
    <button>שמור הזמנה</button></form></details>`;

/* ---------- views ---------- */
const views = {};

views.today = () => {
  const t = today(), { start, end } = data.trip, days = L.tripDays(data, t);
  const cur = days.find(d => d.date === t);
  let title, sub;
  if (t < start) {
    const n = L.diffDays(t, start);
    title = n === 1 ? `מחר ב${days[0].place}` : `עוד ${n} ימים ל${days[0].place}`;
    sub = `מתחילים ב${days[0].place} ב-${dm(start)}, מסיימים ב${days.at(-1).place} ב-${dm(end)}. כל מה שבאמצע פתוח.`;
  } else if (t > end) { title = 'הטיול הסתיים'; sub = 'היומן וההוצאות נשארים כאן. כדאי לייצא גיבוי אחרון.'; }
  else {
    const left = L.diffDays(t, end);
    title = cur.flight ? 'היום טסים הביתה' : `יום ${cur.n}, ${cur.place}`;
    sub = cur.flight ? 'לצאת לשדה עם מרווח.' : left === 1 ? 'מחר הטיסה מריו.' : `עוד ${left} ימים עד הטיסה מריו.`;
  }
  const al = L.alerts(data, t), hint = L.restHint(data.days, t);
  const exported = localStorage.getItem(KEY_EXPORT);
  const stale = cur && (!exported || L.diffDays(exported, t) >= 7);
  return `<header class="hero"><h1>${esc(title)}</h1><p>${esc(sub)}</p>${band(days)}</header>
  <div class="cols">
    ${cur ? `<section class="panel"><h2>היום</h2>${hint ? `<p class="rest">${esc(hint.text)}</p>` : ''}${dayEditor(cur)}</section>` : ''}
    <section><h2>כדאי לשים לב</h2>${al.length || stale ? `<ul class="alerts">${al.map(a => `<li class="${a.level}" data-key="${a.id}"><div><strong>${esc(a.title)}</strong><p>${esc(a.text)}</p></div><button class="quiet" data-act="open-day" data-day="${a.day}">פתח בלוח</button></li>`).join('')}
      ${stale ? '<li class="soon" data-key="backup"><div><strong>הגיע הזמן לגבות</strong><p>הנתונים שמורים רק במכשיר הזה.</p></div><button class="quiet" data-act="export">ייצא גיבוי</button></li>' : ''}</ul>` : '<p>הכול סגור. אפשר ללכת לים.</p>'}
    ${cur ? `<h2>תזכורות</h2>${reminders()}` : ''}</section>
    ${cur ? '' : `<section><h2>תזכורות</h2>${reminders()}</section>`}
  </div>`;
};

const reminders = () => `<ul class="checks">${data.reminders.map((r, i) => `<li data-key="${esc(r.id)}"><label><input type="checkbox" data-bind="reminders.${i}.done" data-type="bool" ${r.done ? 'checked' : ''}><span>${esc(r.text)}</span></label><button class="x" data-act="del-reminder" data-id="${esc(r.id)}" aria-label="מחק תזכורת">×</button></li>`).join('')}</ul>
  <form class="inline" data-form="reminder"><input type="text" name="text" required aria-label="תזכורת חדשה" placeholder="תזכורת חדשה"><button>הוסף</button></form>`;

views.calendar = () => {
  const t = today(), days = L.tripDays(data, t), hs = L.holidays(data);
  ui.day = L.clampDate(ui.day ?? t, data.trip.start, data.trip.end);
  const sel = days.find(d => d.date === ui.day), h = hs.find(x => sel.date >= x.from && sel.date <= x.to);
  const hint = L.restHint(data.days, t), sum = L.logTotals(data.days, t);
  const diary = days.filter(d => d.date <= t && (d.entry.place || d.entry.note || d.entry.type)).reverse();
  return `<h1>הלוח</h1>
  <div class="cols wide"><section>
    <div class="dow" aria-hidden="true">${WEEK_SHORT.map(d => `<span>${d}</span>`).join('')}</div>
    <div class="tiles">${'<i></i>'.repeat(L.weekday(data.trip.start))}${days.map(d => tile(d, hs)).join('')}</div>
    <p class="legend"><span><i></i>לינה מוזמנת</span><span><i class="lg-hol"></i>חג</span><span><svg class="move" viewBox="0 0 12 12" aria-hidden="true"><path d="M11 1L5 11 4 7 1 5z" fill="currentColor"/></svg>תנועה מוזמנת</span></p>
  </section>
  <section class="panel" id="day" tabindex="-1"><h2>יום ${WEEK[L.weekday(sel.date)]}, ${dm(sel.date)}</h2>
    ${sel.flight ? '<p class="rest">יום הטיסה חזרה מריו.</p>' : h ? `<p class="rest">${h.id === 'carnival' ? 'ימי קרנבל: מחירים גבוהים, ובריו גם רחובות חסומים.' : 'סוף שבוע של פסחא: להזמין מוקדם.'}</p>` : ''}
    ${dayEditor(sel)}</section></div>
  <section><h2>היומן</h2>${hint ? `<p class="rest">${esc(hint.text)}</p>` : ''}
    ${diary.length ? `<p class="hint">${sum.train} ימי אימון, ${sum.double} ימים עם שני אימונים, ${sum.chill} ימי צ'יל.</p><ul class="diary">${diary.map(d => `<li data-key="${d.date}"><button data-act="open-day" data-day="${d.date}"><i class="${cls(d.key)}"></i><small>${dm(d.date)}</small><strong>${esc(d.place)}</strong><span>${[TYPES[d.entry.type], d.entry.fatigue && FATIGUE[d.entry.fatigue], d.entry.note].filter(Boolean).map(esc).join(', ')}</span></button></li>`).join('')}</ul>` : '<p>כאן יצטברו הימים שכתבת עליהם. לוחצים על יום בלוח ורושמים איפה היית ומה עשית.</p>'}</section>`;
};

const meter = (val, max, tick) => `<div class="meter ${val > max ? 'over' : ''}"><i style="inline-size:${Math.min(100, (val / (max || 1)) * 100)}%"></i>${tick ? `<b style="inset-inline-start:${(tick / max) * 100}%"></b>` : ''}</div>`;

views.money = () => {
  const l = L.lodging(data), tr = L.transport(data), d = L.dailySpend(data), b = data.budget;
  const xs = [...data.expenses].sort((a, c) => c.date.localeCompare(a.date));
  return `<h1>כסף</h1><div class="cols"><section>
    <h2>לינה</h2><p class="sum">${ils(l.spent)} <span>${l.nights ? `מתוך ${ils(l.allowance)} עבור ${nights(l.nights)} שהוזמנו` : 'עוד אין הזמנות עם מחיר'}</span></p>${meter(l.spent, l.allowance)}
    <dl><div><dt>ממוצע ללילה עד עכשיו</dt><dd>${l.average == null ? 'אין עדיין' : ils(l.average)}</dd></div><div><dt>בסיס</dt><dd>${ils(b.base)} ללילה</dd></div><div><dt>תקרה בריו</dt><dd>${ils(b.cap)} ללילה</dd></div>
      <div><dt>${l.saved < 0 ? 'חריגה מצטברת' : 'נחסך, ואפשר להוסיף לריו'}</dt><dd class="${l.saved < 0 ? 'over' : ''}">${ils(Math.abs(l.saved))}</dd></div></dl>
    <p class="hint">${l.open ? `נשארו ${nights(l.open)} בלי הזמנה. לפי הבסיס זה עוד ${ils(l.open * b.base)}.` : 'כל הלילות מוזמנים.'}</p>
    <h2>תנועה פנימית</h2><p class="sum">${ils(tr.spent)} <span>מתוך ${ils(tr.min)} עד ${ils(tr.max)}</span></p>${meter(tr.spent, tr.max, tr.min)}
    <p class="hint">טיסות פנים, מעבורות ו-Uber. הטיסות הבינלאומיות לא נספרות כאן.</p>
    <h2>יום־יום</h2><p class="sum">${ils(d.ils)} <span>שהם בערך <bdi>R$ ${money(d.brl)}</bdi></span></p></section>
  <section><h2>הוצאה חדשה</h2><form class="expense" data-form="expense">
      <div class="amount"><input name="amount" type="text" inputmode="decimal" dir="ltr" required aria-label="סכום" placeholder="0"><div class="toggle"><label><input type="radio" name="cur" value="BRL" checked><span><bdi>R$</bdi></span></label><label><input type="radio" name="cur" value="ILS"><span>₪</span></label></div></div>
      <div class="chips">${Object.entries(CATS).map(([k, v], i) => `<label><input type="radio" name="cat" value="${k}" ${i ? '' : 'checked'}><span>${v}</span></label>`).join('')}</div>
      <div class="fields"><label class="field"><span>הערה</span><input type="text" name="note"></label><label class="field"><span>תאריך</span><input type="date" name="date" value="${today()}" required></label></div>
      <button class="main">הוסף הוצאה</button></form>
    <div class="fields rate">${bindNum('budget.rate', b.rate, 'שער: ריאל אחד בשקלים')}</div><p class="hint">השער עודכן ב-${dm(b.rateDate || today())}. הוצאות והזמנות קיימות שומרות את השער שבו נרשמו.</p>
    <h2>הוצאות</h2>${xs.length ? `<ul class="expenses">${xs.map(e => `<li data-key="${esc(e.id)}"><small>${dm(e.date)}</small><span>${esc(CATS[e.cat] || CATS.other)}${e.note ? `<em>${esc(e.note)}</em>` : ''}</span><strong>${ils(e.ils)}${e.cur === 'BRL' ? `<em><bdi>R$ ${e.amount.toLocaleString('he-IL')}</bdi></em>` : ''}</strong><button class="x" data-act="del-expense" data-id="${esc(e.id)}" aria-label="מחק הוצאה">×</button></li>`).join('')}</ul>` : '<p>אין עדיין הוצאות. לינה וטיסות מוסיפים ביום שלהן בלוח, את השאר כאן.</p>'}</section></div>`;
};

function messageFor(dest, kind) {
  const custom = data.messages[`${dest}_${kind}`];
  if (custom != null) return custom;
  const v = { name: data.profile.name || '___', place: DESTS[dest].place, from: ptDate(ui.from), to: ptDate(ui.to) };
  return DESTS[dest].messages[kind][1].replace(/\{(\w+)\}/g, (_, k) => v[k]);
}

views.places = () => {
  const cur = L.tripDays(data, today()).find(d => d.date === today())?.key;
  ui.dest ??= DESTS[cur] ? cur : 'rio';
  ui.from ??= L.clampDate(today(), data.trip.start, L.addDays(data.trip.end, -1));
  ui.to ??= L.clampDate(L.addDays(ui.from, 7), ui.from, data.trip.end);
  const id = ui.dest, p = DESTS[id], m = p.messages[ui.msg];
  return `<h1>יעדים</h1><div class="tabs" role="group" aria-label="יעד">${Object.keys(DESTS).map(k => `<button class="d-${k}" data-act="dest" data-v="${k}" aria-pressed="${k === id}"><span>${nameOf(k)}</span></button>`).join('')}</div>
  <div class="cols"><section><h2>איפה לישון</h2><dl class="areas">${p.areas.map(([n, t]) => `<div><dt><bdi>${n}</bdi></dt><dd>${t}</dd></div>`).join('')}</dl><p class="rest">${p.avoid}</p>
    <h2>בטיחות</h2><ul class="plain">${p.safety.map(x => `<li>${x}</li>`).join('')}</ul>
    <p class="emergency">${EMERGENCY.map(([n, t]) => `<a href="tel:${n}"><b>${n}</b> ${t}</a>`).join('')}</p></section>
  <section><h2>הודעה בפורטוגזית</h2><div class="seg3 two">${Object.entries(p.messages).map(([k, x]) => `<button data-act="msg" data-v="${k}" aria-pressed="${k === ui.msg}">${x[0]}</button>`).join('')}</div>
    ${data.messages[`${id}_${ui.msg}`] == null ? `<div class="fields msgdates"><label class="field"><span>מתאריך</span><input type="date" data-ui="from" value="${ui.from}"></label><label class="field"><span>עד תאריך</span><input type="date" data-ui="to" value="${ui.to}"></label></div>` : ''}
    <textarea lang="pt-BR" dir="ltr" rows="7" data-bind="messages.${id}_${ui.msg}" aria-label="הודעה בפורטוגזית">${esc(messageFor(id, ui.msg))}</textarea>
    <p class="hint">${esc(m[2].replace('{name}', data.profile.name || 'שמך'))}</p>
    <div class="row"><button class="main" data-act="copy">העתק הודעה</button>${T.canSpeak() ? '<button data-act="say-msg">הקרא</button>' : ''}${data.messages[`${id}_${ui.msg}`] != null ? '<button class="quiet" data-act="reset-msg">החזר לנוסח המקורי</button>' : ''}</div>
    <h2>תשלום</h2><p>${p.pay}</p><p class="rest">${PIX}</p>
    <h2>פוצ'יוולי</h2>${p.play.length ? `<ul class="plain">${p.play.map(x => `<li><bdi>${x}</bdi></li>`).join('')}</ul>` : ''}<p class="hint">${p.playNote}</p>
    <h2>הגעה</h2><p>${p.travel}</p></section></div><p class="hint">המידע נאסף בחיפוש ברשת בדצמבר 2026. מחירים ושעות כדאי לאמת לפני שסוגרים.</p>`;
};

const EAR_NOTE = {
  unsupported: 'זיהוי דיבור לא עובד כאן. זה קורה באייפד, בעיקר כשהאפליקציה פתוחה ממסך הבית.',
  denied: 'אין הרשאה למיקרופון או לזיהוי דיבור. אפשר לאשר בהגדרות האתר בדפדפן.',
  network: 'זיהוי דיבור דורש אינטרנט, והחיבור נכשל.',
  silent: 'לא נקלט דיבור. לנסות שוב קרוב יותר למכשיר.',
  voice: 'אין במכשיר קול בפורטוגזית. באייפד מוסיפים אותו בהגדרות, נגישות, תוכן מוקרא, קולות.',
};
const FALLBACK = `<ol class="steps"><li>ללחוץ בתוך תיבת הטקסט, לעבור למקלדת פורטוגזית ולהקיש על המיקרופון שבה.</li><li>או להקליט קטע במסך הזה ולשתף אותו לאפליקציית תרגום שמקבלת קובצי קול.</li></ol>`;

views.talk = () => {
  const ear = !T.canListen() ? 'unsupported' : ui.earNote;
  return `<h1>שפה</h1><div class="cols"><section>
    <h2>שיחה</h2>
    <button class="listen ${ui.ear ? 'on' : ''}" data-act="listen" ${T.canListen() ? '' : 'disabled'} aria-pressed="${!!ui.ear}">${ui.ear ? 'מקשיב, לחץ לסיום' : 'הקשב לפורטוגזית'}</button>
    <p class="hint">הטקסט שנקלט נכנס לתיבה. הזיהוי נעשה בשירות של הדפדפן, והקול עשוי להישלח לאפל או לגוגל.</p>
    ${ear ? `<div class="rest"><p><strong>${EAR_NOTE[ear]}</strong></p>${['unsupported', 'denied', 'network'].includes(ear) ? FALLBACK : ''}</div>` : ''}
    <label class="field talkbox"><span>טקסט להקראה או לתרגום</span><textarea id="talk" rows="5" dir="auto" data-ui="talk" placeholder="מדביקים כאן פורטוגזית להקראה, או כותבים בעברית לתרגום">${esc(ui.talk)}</textarea></label>
    <div class="row"><button class="main" data-act="speak" ${T.canSpeak() ? '' : 'disabled'}>הקרא בפורטוגזית</button><button data-act="paste">הדבק</button><button class="quiet" data-act="copy-talk">העתק</button><button class="quiet" data-act="clear-talk">נקה</button></div>
    <label class="check"><input type="checkbox" data-ui="slow" ${ui.slow ? 'checked' : ''}><span>הקראה איטית</span></label>
    ${T.canSpeak() ? '' : '<p class="hint">הדפדפן הזה לא יודע להקריא טקסט.</p>'}
    <h3>תרגום ב-Google Translate</h3>
    <div class="row"><button data-act="translate" data-from="iw" data-to="pt">מעברית לפורטוגזית</button><button data-act="translate" data-from="pt" data-to="iw">מפורטוגזית לעברית</button></div>
    <p class="hint">נפתח בחלון נפרד עם הטקסט שבתיבה, כלומר הטקסט נשלח לגוגל. אחרי התרגום: להעתיק שם, לחזור, ללחוץ הדבק ואז הקרא.</p></section>
  <section><h2>הקלטה</h2>
    <button class="listen rec ${ui.rec ? 'on' : ''}" data-act="record" ${T.canRecord() ? '' : 'disabled'} aria-pressed="${!!ui.rec}">${ui.rec ? `עצור הקלטה <output id="clock">0:00</output>` : 'הקלט קטע קצר'}</button>
    <p class="hint">${T.canRecord() ? 'עד דקה. ההקלטה נשמרת במכשיר הזה בלבד ולא נכנסת לקובץ הגיבוי. כדאי לבקש רשות לפני שמקליטים מישהו.' : 'הדפדפן הזה לא מאפשר הקלטה. צריך Safari או Chrome בכתובת מאובטחת (https).'}</p>
    ${ui.clips?.length ? `<ul class="clips">${ui.clips.map(c => `<li data-key="${esc(c.id)}"><small>${clipTime(c)}</small><audio controls preload="metadata" src="${c.url}"></audio><button data-act="share-clip" data-id="${esc(c.id)}">שתף</button><button class="x" data-act="del-clip" data-id="${esc(c.id)}" aria-label="מחק הקלטה">×</button></li>`).join('')}</ul><p class="hint">שתף פותח את תפריט השיתוף של המכשיר. אם הוא לא זמין, הקובץ יורד ואפשר להעלות אותו ידנית. לא כל אפליקציית תרגום מקבלת קובצי קול.</p>` : '<p>עוד אין הקלטות.</p>'}</section></div>`;
};
const clipTime = c => { const d = new Date(c.at); return `${d.getDate()}.${d.getMonth() + 1}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}, ${c.seconds} שנ׳`; };
async function loadClips() {
  try { ui.clips = (await T.listClips()).map(c => ({ ...c, url: URL.createObjectURL(c.blob) })); }
  catch (e) { ui.clips = []; console.error(e); }
  if (ui.view === 'talk') render();
}

views.settings = () => {
  const b = data.budget, ex = localStorage.getItem(KEY_EXPORT);
  return `<h1>גיבוי והגדרות</h1><div class="cols"><section><h2>גיבוי</h2>
    <p>הנתונים שמורים במכשיר הזה בלבד. כדי להעביר אותם לאייפד, מייצאים כאן קובץ וטוענים אותו שם.</p>
    <div class="row"><button class="main" data-act="export">ייצא גיבוי</button><button data-act="import">טען גיבוי</button></div>
    <p class="hint">${ex ? `גיבוי אחרון: ${dm(ex)}.` : 'עוד לא יוצא גיבוי מהמכשיר הזה.'} טעינת גיבוי מחליפה את כל מה שנמצא כאן.</p>
    <h2>מחיקה</h2><p><button class="quiet danger" data-act="wipe">מחק את הטיול מהמכשיר</button></p></section>
  <section><h2>טיול</h2><div class="fields">${bindText('profile.name', data.profile.name, 'שם (להודעות)')}
      <label class="field"><span>נחיתה</span><input type="date" data-bind="trip.start" data-type="date" value="${data.trip.start}"></label><label class="field"><span>טיסה חזרה</span><input type="date" data-bind="trip.end" data-type="date" value="${data.trip.end}"></label></div>
    <h2>תקציב</h2><div class="fields">${bindNum('budget.base', b.base, 'בסיס ללילה ₪')}${bindNum('budget.cap', b.cap, 'תקרה לריו ₪')}${bindNum('budget.transMin', b.transMin, 'תנועה, מינימום ₪')}${bindNum('budget.transMax', b.transMax, 'תנועה, מקסימום ₪')}</div></section></div>`;
};

const welcome = () => `<div class="welcome"><h1>בוא נטען את הטיול</h1><p>התאריכים וההוצאות שלך לא נמצאים באתר. הם מגיעים מקובץ שיש רק לך, ונשמרים במכשיר הזה.</p>
  <button class="main" data-act="import">טען קובץ טיול</button>
  <form data-form="new"><h2>אין קובץ? מתחילים מאפס</h2><div class="fields"><label class="field"><span>נחיתה</span><input type="date" name="start" required></label><label class="field"><span>טיסה חזרה</span><input type="date" name="end" required></label></div><button>צור טיול</button></form></div>`;

/* ---------- rendering ---------- */
// Patch the live DOM in place, so focus, half-typed forms and open sections survive a re-render.
function morph(a, b) {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(a.nodeName === 'DETAILS' && name === 'open')) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  const A = [...a.childNodes], B = [...b.childNodes];
  B.forEach((n, i) => {
    const o = A[i];
    if (!o) a.append(n);
    else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || o.dataset?.key !== n.dataset?.key || o.dataset?.bind !== n.dataset?.bind || o.dataset?.ui !== n.dataset?.ui) o.replaceWith(n);
    else if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; }
    else morph(o, n);
  });
  A.slice(B.length).forEach(n => n.remove());
  if ((a.dataset?.bind || ['from', 'to'].includes(a.dataset?.ui)) && a !== document.activeElement) {
    if (a.type === 'checkbox') a.checked = b.hasAttribute('checked');
    else if (a.nodeName === 'SELECT') a.value = b.querySelector('[selected]')?.value ?? a.value;
    else if (a.nodeName === 'TEXTAREA') a.value = a.textContent;
    else a.value = b.getAttribute('value') ?? '';
  }
}
const NAV = { today: 'היום', calendar: 'לוח', money: 'כסף', places: 'יעדים', talk: 'שפה', settings: 'גיבוי' };
function render() {
  const nav = document.createElement('nav'), main = document.createElement('main');
  for (const [el, live] of [[nav, $('#nav')], [main, $('#view')]]) for (const { name, value } of live.attributes) el.setAttribute(name, value);
  nav.innerHTML = data ? Object.entries(NAV).map(([k, v]) => `<button data-act="nav" data-v="${k}" ${k === ui.view ? 'aria-current="page"' : ''}>${svg(k)}<span>${v}</span></button>`).join('') : '';
  main.innerHTML = data ? views[ui.view]() : welcome();
  main.dataset.view = data ? ui.view : 'welcome';
  if ($('#view').dataset.view !== main.dataset.view) { $('#view').innerHTML = main.innerHTML; $('#view').dataset.view = main.dataset.view; }
  else morph($('#view'), main);
  morph($('#nav'), nav);
}
function go(view) {
  if (!views[view]) view = 'today';
  ui.view = view;
  if (location.hash.slice(1) !== view) history[location.hash ? 'pushState' : 'replaceState'](null, '', `#${view}`);
  if (view !== 'talk') { ui.rec?.stop(); ui.ear?.stop(); T.hush(); }
  if (view === 'talk' && !ui.clips) loadClips();
  render(); scrollTo(0, 0);
}

let toastTimer;
function toast(text, undo) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>בטל</button>' : ''}`;
  el.classList.add('on');
  if (undo) el.querySelector('button').onclick = undo;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), undo ? 9000 : 4000);
}

/* ---------- backup ---------- */
// Home-screen apps on iPad handle the share sheet better than a download link.
async function handOver(file) {
  if (matchMedia('(any-pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  download(file); return true;
}
async function exportFile() {
  if (!await handOver(new File([JSON.stringify(data, null, 2)], `brazil-trip-${today()}.json`, { type: 'application/json' }))) return;
  localStorage.setItem(KEY_EXPORT, today());
  render(); toast('הגיבוי יוצא');
}
function download(file) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function importFile(file) {
  try {
    let parsed;
    try { parsed = JSON.parse(await file.text()); } catch { throw new Error('הקובץ לא נקרא. צריך קובץ JSON שיוצא מהאפליקציה.'); }
    const next = L.validate(parsed);
    Object.assign(ui, { view: 'today', day: null, dest: null });
    changeWithUndo('הטיול נטען', () => { data = next; });
  } catch (e) { toast(e.message); }
}

/* ---------- actions ---------- */
const editDay = (b, fn) => change(d => { const e = (d.days[b.dataset.day] ??= {}); fn(e, b.dataset.v); });
const acts = {
  nav: b => go(b.dataset.v),
  day: b => { ui.day = b.dataset.day; render(); if (innerWidth < 740) $('#day').scrollIntoView({ block: 'start' }); },
  'open-day': b => { ui.day = b.dataset.day; if (ui.view !== 'calendar') go('calendar'); else render(); $('#day').scrollIntoView({ block: 'nearest' }); $('#day').focus({ preventScroll: true }); },
  place: b => editDay(b, (e, v) => { e.place = e.place === v ? '' : v; }),
  type: b => editDay(b, (e, v) => { e.type = e.type === v ? undefined : v; }),
  fatigue: b => editDay(b, (e, v) => { e.fatigue = e.fatigue === Number(v) ? undefined : Number(v); }),
  'del-booking': b => changeWithUndo('ההזמנה נמחקה', () => { data.bookings = data.bookings.filter(x => x.id !== b.dataset.id); }),
  'del-expense': b => changeWithUndo('ההוצאה נמחקה', () => { data.expenses = data.expenses.filter(e => e.id !== b.dataset.id); }),
  'del-reminder': b => changeWithUndo('התזכורת נמחקה', () => { data.reminders = data.reminders.filter(r => r.id !== b.dataset.id); }),
  dest: b => { ui.dest = b.dataset.v; render(); },
  msg: b => { ui.msg = b.dataset.v; render(); },
  copy: () => copy($('#view textarea'), 'ההודעה הועתקה'),
  'copy-talk': () => copy($('#talk'), 'הטקסט הועתק'),
  'say-msg': () => say($('#view textarea').value),
  speak: () => say(ui.talk),
  'clear-talk': () => { ui.talk = $('#talk').value = ''; T.hush(); },
  paste: async () => {
    try { const t = await navigator.clipboard.readText(); if (t) ui.talk = $('#talk').value = t; else toast('הלוח ריק. קודם מעתיקים טקסט.'); }
    catch { $('#talk').focus(); toast('להדביק ידנית: לחיצה ארוכה בתיבה ואז הדבקה.'); }
  },
  translate: b => {
    const t = ui.talk.trim(); if (!t) { toast('קודם כותבים או מדביקים טקסט בתיבה.'); return; }
    window.open(`https://translate.google.com/?sl=${b.dataset.from}&tl=${b.dataset.to}&op=translate&text=${encodeURIComponent(t.slice(0, 4000))}`, '_blank', 'noopener,noreferrer');
  },
  listen: () => {
    if (ui.ear) { ui.ear.stop(); return; }
    ui.rec?.stop(); T.hush(); ui.earNote = '';
    let live = true;
    const ear = T.listen({
      onText: t => { ui.talk = t; if ($('#talk')) $('#talk').value = t; },
      onEnd: problem => { live = false; ui.ear = null; ui.earNote = problem || ''; render(); },
    });
    if (live) ui.ear = ear;
    render();
  },
  record: async () => {
    if (ui.rec) { ui.rec.stop(); return; }
    if (ui.starting) return;
    ui.starting = true; ui.ear?.stop(); T.hush();
    try {
      ui.rec = await T.record(s => { const c = $('#clock'); if (c) c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; });
      ui.starting = false; render();
      const clip = await ui.rec.done;
      ui.rec = null; await T.saveClip(clip); await loadClips(); toast('ההקלטה נשמרה במכשיר');
    } catch (e) { ui.rec = null; toast(T.micError(e)); console.error(e); }
    ui.starting = false; render();
  },
  'share-clip': b => handOver(T.clipFile(ui.clips.find(c => c.id === b.dataset.id))),
  'del-clip': async b => {
    const c = ui.clips.find(x => x.id === b.dataset.id);
    await T.deleteClip(c.id); await loadClips();
    toast('ההקלטה נמחקה', async () => { await T.saveClip(c); await loadClips(); toast('שוחזר'); });
  },
  'reset-msg': () => change(d => { delete d.messages[`${ui.dest}_${ui.msg}`]; }),
  export: exportFile,
  import: () => $('#file').click(),
  wipe: () => changeWithUndo('הטיול נמחק מהמכשיר', () => { data = null; }),
};
async function copy(box, done) {
  try { await navigator.clipboard.writeText(box.value); toast(done); }
  catch { box.focus(); box.select(); toast('הטקסט סומן. עכשיו להעתיק ידנית.'); }
}
function say(text) {
  if (!text.trim()) { toast('אין טקסט להקראה. קודם כותבים או מדביקים.'); return; }
  if (!T.speak(text, ui.slow, () => toast('ההקראה נכשלה. לבדוק שהמכשיר לא מושתק.'))) toast(EAR_NOTE.voice);
}
const parseNum = s => { const n = Number(String(s).trim().replace(',', '.')); return String(s).trim() && Number.isFinite(n) && n >= 0 ? n : null; };

const forms = {
  reminder: f => change(d => d.reminders.push({ id: uid(), text: f.get('text').trim(), done: false })),
  booking: (f, el) => {
    const raw = f.get('amount').trim(), amount = parseNum(raw), kind = f.get('kind'), from = el.dataset.day, to = f.get('to');
    if (raw && amount === null) { toast('המחיר צריך להיות מספר, או ריק.'); return false; }
    if (kind === 'lodging') {
      if (!to || to <= from) { toast('תאריך העזיבה צריך להיות אחרי ההגעה.'); return false; }
      if (data.bookings.some(b => b.kind === 'lodging' && b.from < to && from < b.to)) { toast('כבר יש לינה באחד מהלילות האלה. לקצר או למחוק אותה קודם.'); return false; }
    }
    change(d => d.bookings.push({ id: uid(), kind, title: f.get('title').trim(), from, status: f.get('status'), amount, cur: f.get('cur'), rate: d.budget.rate, ...(kind === 'lodging' ? { to, place: f.get('place').trim() } : {}), ...(kind === 'flight' && f.get('intl') ? { intl: true } : {}) }));
    toast('ההזמנה נשמרה'); el.closest('details').open = false;
  },
  expense: f => {
    const amount = parseNum(f.get('amount'));
    if (!amount) { toast('צריך סכום גדול מאפס, למשל 25.50'); return false; }
    const cur = f.get('cur'), rate = data.budget.rate;
    change(d => d.expenses.push({ id: uid(), date: f.get('date'), cat: f.get('cat'), note: f.get('note').trim(), amount, cur, rate, ils: Math.round(L.toIls(amount, cur, rate) * 100) / 100 }));
    toast('ההוצאה נוספה');
  },
  new: f => {
    const start = f.get('start'), end = f.get('end');
    if (end <= start) { toast('הטיסה חזרה צריכה להיות אחרי הנחיתה.'); return false; }
    data = L.newTrip(start, end, today());
    save(); render();
  },
};

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) acts[b.dataset.act](b); });
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  if (forms[f.dataset.form](new FormData(f), f) !== false) f.reset();
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'file') { if (el.files[0]) importFile(el.files[0]); el.value = ''; return; }
  if (el.dataset.ui === 'slow') { ui.slow = el.checked; return; }
  if (['from', 'to'].includes(el.dataset.ui)) {
    if (el.value) ui[el.dataset.ui] = el.value;
    if (ui.to <= ui.from) ui.to = L.addDays(ui.from, 1);
    render(); return;
  }
  const p = el.dataset.bind; if (!p) return;
  const old = getPath(data, p);
  let v = el.value;
  if (el.dataset.type === 'bool') v = el.checked;
  if (el.dataset.type === 'num') {
    v = parseNum(el.value);
    const needed = p.startsWith('budget.');
    if ((v === null && (needed || el.value.trim())) || (p === 'budget.rate' && !v)) { el.value = old ?? ''; toast('צריך מספר, למשל 90 או 0.57'); return; }
  }
  if (el.dataset.type === 'date') {
    const next = { ...data.trip, [p.split('.')[1]]: v };
    if (!v || next.end <= next.start || L.diffDays(next.start, next.end) > 366) { el.value = old; toast('הטיסה חזרה צריכה להיות אחרי הנחיתה, ועד שנה ממנה.'); return; }
    ui.day = null;
  }
  if (el.dataset.type === 'checkout') {
    const b = getPath(data, p.slice(0, -3));
    if (!v || v <= b.from || data.bookings.some(x => x !== b && x.kind === 'lodging' && x.from < v && b.from < x.to)) { el.value = old; toast('תאריך העזיבה צריך להיות אחרי ההגעה, ובלי חפיפה ללינה אחרת.'); return; }
  }
  if (p.startsWith('days.')) v = v.trim();
  change(d => { setPath(d, p, v); if (p === 'budget.rate') d.budget.rateDate = today(); });
});
document.addEventListener('input', e => { if (e.target.dataset.ui === 'talk') ui.talk = e.target.value; });
addEventListener('popstate', () => go(location.hash.slice(1)));
addEventListener('storage', e => { if (e.key === KEY) { load(); render(); } });
// The app can stay open overnight on an iPad, so refresh "today" when it comes back.
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

load();
go(location.hash.slice(1));
navigator.storage?.persist?.();
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && (!local || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js');
