// Voice tools for the conversation screen. Recordings stay in IndexedDB on this device.
// No API keys and no uploads: sharing a clip is always a manual step.

/* ---------- clips ---------- */
const openDb = () => new Promise((ok, no) => {
  const r = indexedDB.open('brazil-talk', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('clips', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function store(mode, fn) {
  const db = await openDb();
  try {
    return await new Promise((ok, no) => {
      const tx = db.transaction('clips', mode), r = fn(tx.objectStore('clips'));
      tx.oncomplete = () => ok(r.result); tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { db.close(); }
}
// Audio is stored as raw bytes: older iPad versions are unreliable with stored Blobs.
export const listClips = async () => (await store('readonly', s => s.getAll())).sort((a, b) => b.at - a.at).map(c => ({ ...c, blob: new Blob([c.bytes], { type: c.type }) }));
export const saveClip = async ({ blob, ...c }) => store('readwrite', s => s.put(c)).then(() => ({ ...c, blob }));
export const deleteClip = id => store('readwrite', s => s.delete(id));

/* ---------- recorder ---------- */
export const MAX_SECONDS = 60;
const TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export const clipFile = c => new File([c.blob], `conversa-${new Date(c.at).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${/mp4/.test(c.type) ? 'm4a' : /ogg/.test(c.type) ? 'ogg' : 'webm'}`, { type: c.type.split(';')[0] });

export async function record(onTick) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const free = () => stream.getTracks().forEach(t => t.stop());
  let rec;
  try { const type = TYPES.find(t => MediaRecorder.isTypeSupported(t)); rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined); }
  catch (e) { free(); throw e; }
  const chunks = [], t0 = Date.now();
  const done = new Promise((ok, no) => {
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onerror = e => no(e.error || new Error('recorder'));
    rec.onstop = async () => {
      const blob = new Blob(chunks, { type: rec.mimeType || chunks[0]?.type || 'audio/mp4' });
      if (!blob.size) return no(new Error('empty'));
      ok({ id: String(t0), at: t0, seconds: Math.max(1, Math.round((Date.now() - t0) / 1000)), type: blob.type, bytes: await blob.arrayBuffer(), blob });
    };
  });
  const stop = () => { if (rec.state !== 'inactive') rec.stop(); };
  const timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); onTick(s); if (s >= MAX_SECONDS) stop(); }, 250);
  done.finally(() => { clearInterval(timer); free(); }).catch(() => {});
  rec.start();
  return { stop, done };
}
export const micError = e => ({
  NotAllowedError: 'אין הרשאה למיקרופון. מאשרים אותה בהגדרות האתר בדפדפן ומנסים שוב.',
  NotFoundError: 'לא נמצא מיקרופון במכשיר.',
  NotReadableError: 'המיקרופון תפוס באפליקציה אחרת.',
}[e?.name] || 'ההקלטה לא הצליחה. אפשר לנסות שוב.');

/* ---------- speech recognition ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = () => !!SR;
// Some iPads expose the API but never start it, mostly in home-screen apps. So we also use a timer.
export function listen({ onText, onEnd }) {
  const r = new SR();
  Object.assign(r, { lang: 'pt-BR', interimResults: true, continuous: false, maxAlternatives: 1 });
  let heard = false, over = false, started = false;
  const finish = problem => { if (over) return; over = true; clearTimeout(guard); try { r.abort(); } catch {} onEnd(problem); };
  const guard = setTimeout(() => { if (!started) finish('unsupported'); }, 6000);
  r.onstart = r.onaudiostart = () => { started = true; };
  r.onresult = e => { started = heard = true; onText([...e.results].map(x => x[0].transcript).join(' ').trim()); };
  r.onerror = e => finish({ 'not-allowed': 'denied', 'service-not-allowed': 'unsupported', 'language-not-supported': 'unsupported', network: 'network', 'no-speech': 'silent', 'audio-capture': 'denied' }[e.error] || 'unsupported');
  r.onend = () => finish(heard ? null : 'silent');
  try { r.start(); } catch { finish('unsupported'); }
  return { stop: () => { try { r.stop(); } catch {} } };
}

/* ---------- reading aloud ---------- */
export const canSpeak = () => 'speechSynthesis' in window;
const voices = () => (canSpeak() ? speechSynthesis.getVoices() : []);
const ptVoice = () => {
  const v = voices().map(x => [x, x.lang.replace('_', '-').toLowerCase()]);
  return (v.find(x => x[1] === 'pt-br') || v.find(x => x[1].startsWith('pt')) || [])[0];
};
export function speak(text, slow, onProblem) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text), v = ptVoice();
  u.lang = 'pt-BR'; if (v) u.voice = v; u.rate = slow ? 0.65 : 0.95;
  u.onerror = e => { if (!['canceled', 'interrupted'].includes(e.error)) onProblem(); };
  speechSynthesis.speak(u);
  return !!v || !voices().length; // false: voices are loaded and none is Portuguese
}
export const hush = () => canSpeak() && speechSynthesis.cancel();
