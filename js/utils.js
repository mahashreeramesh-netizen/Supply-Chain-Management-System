/* ==========================================================
   SupplyChainPro - utils.js
   Small helpers used by every page: DOM shortcuts, escaping,
   dates, money, ids, toasts, the modal, CSV export and
   password hashing.
   ========================================================== */

// every page registers itself here: Pages['suppliers'] = { title, render }
const Pages = {};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// escape anything a user typed before it goes into innerHTML
function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ---------- storage ----------
   localStorage can throw in private mode or inside some iframes,
   so it is wrapped with an in-memory fallback. */
function memoryStorage() {
  const data = {};
  return {
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: k => { delete data[k]; }
  };
}
function safeStorage(name) {
  try {
    const s = window[name];
    s.setItem('__scp_test', '1');
    s.removeItem('__scp_test');
    return s;
  } catch (e) {
    return memoryStorage();
  }
}
const LS = safeStorage('localStorage');

/* ---------- ids ----------
   Records get readable codes like PO-1043 or SO-2087.
   nextCode() looks at the highest number already used. */
function nextCode(list, prefix, start = 1000) {
  let max = start;
  list.forEach(x => {
    const n = parseInt(String(x.id).split('-').pop(), 10);
    if (!isNaN(n) && n > max) max = n;
  });
  return `${prefix}-${max + 1}`;
}
function newId(prefix) {
  return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* ---------- dates ----------
   Dates are stored as 'YYYY-MM-DD'. new Date('2026-12-11') is read
   as UTC and shifts the day in India, so they are parsed by hand. */
function parseDate(str) {
  if (!str) return null;
  const [y, m, d] = String(str).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function todayStr() { return toDateStr(new Date()); }
function addDays(str, n) {
  const d = parseDate(str);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}
function daysBetween(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDate(str) {
  const d = parseDate(str);
  if (!d) return '-';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function fmtShort(str) {
  const d = parseDate(str);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : '-';
}
function monthKey(str) { return String(str).slice(0, 7); }
function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}
// the last n month keys ending with this month, oldest first
function lastMonths(n) {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(toDateStr(x).slice(0, 7));
  }
  return out;
}
function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 45) return 'just now';
  if (diff < 3600) return Math.round(diff / 60) + ' min ago';
  if (diff < 86400) return Math.round(diff / 3600) + ' hr ago';
  if (diff < 86400 * 7) return Math.round(diff / 86400) + ' d ago';
  return fmtDate(iso.slice(0, 10));
}

/* ---------- numbers ---------- */
function rupees(n) {
  return '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
}
// ₹12.4L / ₹1.2Cr for the KPI tiles
function rupeesShort(n) {
  n = Number(n) || 0;
  if (n >= 1e7) return '₹' + (n / 1e7).toFixed(2) + ' Cr';
  if (n >= 1e5) return '₹' + (n / 1e5).toFixed(1) + ' L';
  if (n >= 1e3) return '₹' + (n / 1e3).toFixed(1) + ' K';
  return '₹' + Math.round(n);
}
function num(n) { return (Number(n) || 0).toLocaleString('en-IN'); }
function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
function sum(list, fn) { return list.reduce((t, x) => t + (Number(fn(x)) || 0), 0); }
function avg(list, fn) { return list.length ? sum(list, fn) / list.length : 0; }
function groupSum(list, keyFn, valFn) {
  const out = {};
  list.forEach(x => { const k = keyFn(x); out[k] = (out[k] || 0) + (Number(valFn(x)) || 0); });
  return out;
}
function groupCount(list, fn) { return groupSum(list, fn, () => 1); }
function initials(name) {
  return String(name || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
}
function stars(rating) {
  const r = Math.round((Number(rating) || 0) * 2) / 2;
  let html = '';
  for (let i = 1; i <= 5; i++) {
    const cls = r >= i ? 'fa-solid fa-star' : r >= i - 0.5 ? 'fa-solid fa-star-half-stroke' : 'fa-regular fa-star';
    html += `<i class="${cls}"></i>`;
  }
  return `<span class="stars" title="${r} / 5">${html}</span>`;
}

/* ---------- status badges ----------
   The five supply chain statuses from the task sheet are used for
   purchase orders, customer orders and shipments. */
const STATUSES = ['Planned', 'In Progress', 'Pending', 'Completed', 'Delayed'];
const STATUS_ICON = {
  'Planned': 'fa-clipboard-list', 'In Progress': 'fa-arrows-spin', 'Pending': 'fa-hourglass-half',
  'Completed': 'fa-circle-check', 'Delayed': 'fa-triangle-exclamation'
};
function statusBadge(s) {
  const cls = String(s).toLowerCase().replace(/\s+/g, '-');
  return `<span class="badge st-${cls}"><i class="fa-solid ${STATUS_ICON[s] || 'fa-circle'}"></i>${esc(s)}</span>`;
}
function pill(text, tone = 'grey') { return `<span class="pill pill-${tone}">${esc(text)}</span>`; }

/* ---------- password hashing ----------
   Not real security (it is a frontend-only project) but at least the
   passwords are not stored as plain text. */
async function hashPassword(pw) {
  const text = 'supplychainpro::' + pw;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return 'x' + (h >>> 0).toString(16);
}

/* ---------- toasts ---------- */
function toast(msg, type = 'ok') {
  const box = $('#toasts');
  if (!box) return;
  const icons = { ok: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-bell', live: 'fa-satellite-dish' };
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  el.innerHTML = `<i class="fa-solid ${icons[type] || icons.ok}"></i><span></span>`;
  el.querySelector('span').textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3600);
  setTimeout(() => el.remove(), 4000);
}

/* ---------- modal ----------
   openModal({ title, body, wide, onOpen }) with body as an html string.
   confirm() is blocked in some embedded pages, so askConfirm()
   returns a promise instead. */
function openModal({ title, body, wide = false, onOpen }) {
  const root = $('#modal');
  root.innerHTML = `
    <div class="modal-card ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-head">
        <h3 id="modal-title"></h3>
        <button class="icon-btn" data-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="modal-body">${body}</div>
    </div>`;
  $('#modal-title', root).textContent = title;
  root.hidden = false;
  document.body.classList.add('no-scroll');
  root.onclick = e => { if (e.target === root || e.target.closest('[data-close]')) closeModal(); };
  if (onOpen) onOpen(root);
  const first = root.querySelector('input:not([type=hidden]), select, textarea');
  if (first) setTimeout(() => first.focus(), 50);
}
function closeModal() {
  const root = $('#modal');
  root.hidden = true;
  root.innerHTML = '';
  document.body.classList.remove('no-scroll');
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

function askConfirm(message, okText = 'Yes, delete', tone = 'danger') {
  return new Promise(resolve => {
    openModal({
      title: 'Please confirm',
      body: `<p class="confirm-text"></p>
        <div class="form-actions">
          <button class="btn ghost" data-close>Cancel</button>
          <button class="btn ${tone}" id="confirm-yes"></button>
        </div>`,
      onOpen(root) {
        $('.confirm-text', root).textContent = message;
        $('#confirm-yes', root).textContent = okText;
        $('#confirm-yes', root).onclick = () => { closeModal(); resolve(true); };
        root.addEventListener('click', e => { if (e.target.closest('[data-close]')) resolve(false); });
      }
    });
  });
}

/* ---------- forms ---------- */
function formData(form) {
  const out = {};
  new FormData(form).forEach((v, k) => { out[k] = typeof v === 'string' ? v.trim() : v; });
  return out;
}
function options(list, selected, labelFn = x => x, valueFn = x => x) {
  return list.map(x => {
    const v = valueFn(x);
    return `<option value="${esc(v)}" ${String(v) === String(selected) ? 'selected' : ''}>${esc(labelFn(x))}</option>`;
  }).join('');
}

/* ---------- CSV + downloads ---------- */
function toCSV(rows, columns) {
  const cell = v => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const head = columns.map(c => cell(c.label)).join(',');
  const body = rows.map(r => columns.map(c => cell(typeof c.value === 'function' ? c.value(r) : r[c.value])).join(','));
  return [head, ...body].join('\n');
}
function downloadFile(filename, content, mime = 'text/csv') {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function exportCSV(name, rows, columns) {
  downloadFile(`${name}-${todayStr()}.csv`, toCSV(rows, columns));
  toast(`Exported ${rows.length} rows to CSV`);
}

/* ---------- small UI pieces ---------- */
function emptyState(icon, title, text = '') {
  return `<div class="empty"><i class="fa-solid ${icon}"></i><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
}
function meter(value, max, tone = '') {
  const p = max ? Math.min(100, Math.round(value / max * 100)) : 0;
  return `<span class="meter ${tone}"><span style="width:${p}%"></span></span>`;
}
function debounce(fn, ms = 200) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
