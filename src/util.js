/** Shared helpers for Flarelantern. */
export const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

export const uid = (prefix = 'id') => {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return `${prefix}_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
};

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export const round = (n, digits = 1) => {
  if (!Number.isFinite(n)) return 0;
  const p = 10 ** digits;
  return Math.round(n * p) / p;
};

export const todayISO = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const parseISODate = (iso) => {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const addDays = (iso, n) => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return todayISO(d);
};

export const daysBetween = (a, b) => Math.round((parseISODate(b) - parseISODate(a)) / 86400000);

export const formatDay = (iso, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => {
  try {
    return parseISODate(iso).toLocaleDateString('en-US', opts);
  } catch {
    return iso;
  }
};

export const formatNumber = (n, digits = 1) => {
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n);
};

export const sum = (arr, fn = (x) => x) => arr.reduce((acc, item) => acc + (Number(fn(item)) || 0), 0);

export const mean = (arr) => {
  if (!arr.length) return null;
  return sum(arr) / arr.length;
};

export const downloadBlob = (filename, blob) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

export const downloadText = (filename, text, type = 'text/plain') => {
  downloadBlob(filename, new Blob([text], { type }));
};

export const byDateDesc = (a, b) => String(b.date || b.ts).localeCompare(String(a.date || a.ts));

export const unique = (arr) => [...new Set(arr)];
