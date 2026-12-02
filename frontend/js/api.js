// Thin client for the GeberBerg backend. Everything that needs exact/symbolic
// computation goes through here; pure-visual tools work without a backend.
import { L } from './dom.js';

export class ApiError extends Error {
  constructor(message, offline = false) { super(message); this.offline = offline; }
}

export async function api(path, body) {
  let res;
  try {
    res = await fetch('/api' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError(L('تعذّر الاتصال بالخادم. شغّل: python -m geberberg', 'Cannot reach the backend. Run: python -m geberberg'), true);
  }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON error page */ }
  if (!res.ok) throw new ApiError(data?.error || `HTTP ${res.status}`);
  return data;
}

export async function health() {
  try { const r = await fetch('/api/health'); return r.ok ? await r.json() : null; } catch { return null; }
}
