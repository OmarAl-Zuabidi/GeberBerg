// System Usability Scale (Brooke, 1996): scoring, validation and export helpers.
// Items alternate positive (odd) and negative (even) wording. Each answer is 1..5.

/** Returns the SUS score 0..100, or null when any of the ten answers is missing/invalid. */
export function susScore(answers) {
  if (!Array.isArray(answers) || answers.length !== 10) return null;
  if (!answers.every((a) => Number.isInteger(a) && a >= 1 && a <= 5)) return null;
  const sum = answers.reduce((s, a, i) => s + (i % 2 === 0 ? a - 1 : 5 - a), 0);
  return sum * 2.5;
}

/** Adjective rating bands after Bangor, Kortum & Miller (2008). */
export function susBand(score) {
  if (score == null) return null;
  return score >= 85 ? 'excellent' : score >= 72 ? 'good' : score >= 52 ? 'ok' : score >= 39 ? 'poor' : 'awful';
}

export function summarize(entries) {
  const sc = entries.map((e) => susScore(e.sus)).filter((x) => x != null);
  if (!sc.length) return { n: 0, mean: null, sd: null };
  const mean = sc.reduce((a, b) => a + b, 0) / sc.length;
  const sd = sc.length > 1 ? Math.sqrt(sc.reduce((a, b) => a + (b - mean) ** 2, 0) / (sc.length - 1)) : 0;
  return { n: sc.length, mean, sd };
}

const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
export function toCsv(entries) {
  const head = ['id', 'timestamp', 'role', 'level', 'lang', ...Array.from({ length: 10 }, (_, i) => `sus${i + 1}`), 'sus_score', 'tasks_done', 'liked', 'improve'];
  const rows = entries.map((e) => [e.id, e.ts, e.role, e.level, e.lang, ...e.sus, susScore(e.sus), (e.tasks || []).join('|'), e.liked, e.improve].map(esc).join(','));
  return [head.join(','), ...rows].join('\n');
}

// ---- local storage (nothing is ever sent to a server) -------------------------------------
const KEY = 'geberberg.feedback.v1', TKEY = 'geberberg.telemetry.v1', OPT = 'geberberg.telemetry.optin';
let mem = { feedback: [], telemetry: {}, optin: false };
const rd = (k, fb) => { try { const r = globalThis.localStorage?.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } };
const wr = (k, v) => { try { globalThis.localStorage?.setItem(k, JSON.stringify(v)); } catch { /* unavailable */ } };

export const loadFeedback = () => rd(KEY, mem.feedback);
export function addFeedback(entry) { const all = loadFeedback(); all.push(entry); mem.feedback = all; wr(KEY, all); return all; }
export function clearFeedback() { mem.feedback = []; wr(KEY, []); }
export const telemetryEnabled = () => rd(OPT, mem.optin) === true;
export function setTelemetry(on) { mem.optin = on; wr(OPT, on); }
/** Count an event (e.g. "tab:logic/practice") only if the user opted in. Stores counters, never content. */
export function track(event) {
  if (!telemetryEnabled()) return;
  const t = rd(TKEY, mem.telemetry); t[event] = (t[event] || 0) + 1; mem.telemetry = t; wr(TKEY, t);
}
export const loadTelemetry = () => rd(TKEY, mem.telemetry);
export function clearTelemetry() { mem.telemetry = {}; wr(TKEY, {}); }
