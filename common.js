/* ============================================================
   SC PWA — общие утилиты, хранилище, сканер, чат
   ============================================================ */

const KEYS = {
  BOXES: 'sc_boxes',
  QUICK_REPLIES: 'sc_quick_replies',
  CHAT: 'sc_chat',
  ORDERS: 'sc_orders',
  ROLE: 'sc_role',
};

const DEFAULTS = {
  boxes: [
    { boxId: 'BOX-001', label: 'Коробка №1', qrPayload: 'BOX-001', scanCount: 0, status: 'idle' },
    { boxId: 'BOX-002', label: 'Коробка №2', qrPayload: 'BOX-002', scanCount: 0, status: 'idle' },
  ],
  quickReplies: [
    { id: 'qr1', label: 'Получено', text: 'Здравствуйте! Обращение получено, проверяем информацию.' },
    { id: 'qr2', label: 'Нужны данные', text: 'Пожалуйста, пришлите номер заказа или код коробки.' },
    { id: 'qr3', label: 'Готово', text: 'Вопрос обработан. Проверьте, пожалуйста, результат.' },
  ],
  orders: [
    { orderId: 'ORD-001', boxId: 'BOX-001', client: 'Иван', status: 'created' },
    { orderId: 'ORD-002', boxId: 'BOX-002', client: 'Мария', status: 'in_transit' },
  ],
};

/* ---------- JSON helpers ---------- */
function loadJSON(k, fb) {
  try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; }
}
function saveJSON(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
function uid(p = 'id') { return p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

/* ---------- Cross-tab sync ---------- */
const channel = ('BroadcastChannel' in window) ? new BroadcastChannel('sc-pwa') : null;
function broadcast(type, data) { if (channel) channel.postMessage({ type, data }); }
function subscribe(fn) { if (channel) channel.addEventListener('message', e => fn(e.data)); }

/* ---------- Toast ---------- */
function toast(msg, type = 'info') {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    document.body.appendChild(t);
  }
  t.className = 'toast show toast-' + type;
  t.textContent = msg;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2500);
}

/* ---------- Network status ---------- */
function renderNetStatus() {
  const el = document.getElementById('net-status');
  if (!el) return;
  const update = () => {
    el.textContent = navigator.onLine ? '● online' : '● offline';
    el.className = 'net ' + (navigator.onLine ? 'online' : 'offline');
  };
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
}

/* ---------- QR Scanner ---------- */
class QRScanner {
  constructor(elId, opts = {}) {
    this.elId = elId;
    this.cooldown = opts.cooldown || 1500;
    this.scanning = false;
    this.lastScan = { code: '', time: 0 };
    this.instance = null;
    this.cb = null;
  }
  start(cb) {
    if (this.scanning) return Promise.resolve();
    if (typeof Html5Qrcode === 'undefined') {
      toast('Библиотека сканера не загружена', 'error');
      return Promise.reject(new Error('no lib'));
    }
    this.cb = cb;
    this.instance = new Html5Qrcode(this.elId);
    return this.instance.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      (text) => this._decoded(text),
      () => {}
    ).then(() => { this.scanning = true; });
  }
  stop() {
    if (!this.scanning || !this.instance) return Promise.resolve();
    return this.instance.stop().then(() => {
      this.instance.clear();
      this.instance = null;
      this.scanning = false;
    }).catch(() => {});
  }
  _decoded(text) {
    const now = Date.now();
    if (text === this.lastScan.code && now - this.lastScan.time < this.cooldown) return;
    this.lastScan = { code: text, time: now };
    if (this.cb) this.cb(text);
  }
}

/* ---------- Boxes ---------- */
function getBoxes() { return loadJSON(KEYS.BOXES, DEFAULTS.boxes); }
function saveBoxes(list) { saveJSON(KEYS.BOXES, list); broadcast('boxes', list); }

function findBox(payload) {
  const boxes = getBoxes();
  let boxId = payload;
  try {
    const u = new URL(payload);
    boxId = u.searchParams.get('box') || payload;
  } catch {}
  return boxes.find(b => b.boxId === boxId || b.qrPayload === payload || b.boxId === payload);
}

function incrementBoxScan(payload) {
  const boxes = getBoxes();
  let boxId = payload;
  try { const u = new URL(payload); boxId = u.searchParams.get('box') || payload; } catch {}
  const idx = boxes.findIndex(b => b.boxId === boxId || b.qrPayload === payload || b.boxId === payload);
  if (idx === -1) return null;
  boxes[idx].scanCount = (boxes[idx].scanCount || 0) + 1;
  boxes[idx].lastScanAt = new Date().toISOString();
  saveBoxes(boxes);
  return boxes[idx];
}

/* ---------- Quick replies ---------- */
function getQuickReplies() { return loadJSON(KEYS.QUICK_REPLIES, DEFAULTS.quickReplies); }
function saveQuickReplies(list) { saveJSON(KEYS.QUICK_REPLIES, list); broadcast('quickReplies', list); }

/* ---------- Chat ---------- */
function getChat() { return loadJSON(KEYS.CHAT, []); }
function saveChat(list) { saveJSON(KEYS.CHAT, list); broadcast('chat', list); }
function addChatMessage(msg) {
  const chat = getChat();
  chat.push({ id: uid('msg'), ts: Date.now(), ...msg });
  saveChat(chat);
  return chat;
}

/* ---------- Orders ---------- */
function getOrders() { return loadJSON(KEYS.ORDERS, DEFAULTS.orders); }
function saveOrders(list) { saveJSON(KEYS.ORDERS, list); broadcast('orders', list); }

/* ---------- Roles ---------- */
function setRole(role) {
  localStorage.setItem(KEYS.ROLE, role);
  document.body.dataset.role = role;
  const badge = document.getElementById('role-badge');
  const names = {
    client: 'Клиент', pvz: 'ПВЗ', seller: 'Продавец',
    podderzka: 'Поддержка', sc: 'Сотрудник СЦ', curier: 'Курьер',
  };
  if (badge) badge.textContent = names[role] || role;
}

/* ---------- Init ---------- */
document.addEventListener('DOMContentLoaded', () => {
  renderNetStatus();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  }
});
