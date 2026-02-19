/**
 * SmartBus Pass - Bus Pass Online Management System
 * Vanilla JS - No frameworks
 */

// === STORAGE KEYS ===
const KEYS = {
  users: 'smartbus_users',
  applications: 'smartbus_applications',
  payments: 'smartbus_payments',
  renewals: 'smartbus_renewals',
  session: 'smartbus_session',
};

// === PRICING (₹) ===
const PRICE_MONTHLY = 500;
const PRICE_QUARTERLY = 1200;

// === INIT ===
(function init() {
  ensureDefaults();
  bindEvents();
  updateExpiryPreview();
  checkSession();
})();

function ensureDefaults() {
  if (!localStorage.getItem(KEYS.users)) {
    localStorage.setItem(KEYS.users, JSON.stringify([
      { username: 'student', password: 'pass123', fullName: 'Demo Student' }
    ]));
  }
  if (!localStorage.getItem(KEYS.applications)) localStorage.setItem(KEYS.applications, JSON.stringify([]));
  if (!localStorage.getItem(KEYS.payments)) localStorage.setItem(KEYS.payments, JSON.stringify([]));
  if (!localStorage.getItem(KEYS.renewals)) localStorage.setItem(KEYS.renewals, JSON.stringify([]));
}

// === NAVIGATION ===
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById('screen-' + id);
  if (el) el.classList.add('active');
}

function navigateTo(screenId) {
  showScreen(screenId);
  if (screenId === 'dashboard') {
    checkExpiryAlert();
  }
  if (screenId === 'payment-history') {
    renderPaymentHistory();
  }
  if (screenId === 'digital-pass') {
    renderDigitalPass();
  }
}

// === AUTH ===
function checkSession() {
  const sess = localStorage.getItem(KEYS.session);
  if (sess) {
    try {
      const data = JSON.parse(sess);
      if (data.username) {
        navigateTo('dashboard');
        return;
      }
    } catch (_) {}
  }
  showScreen('login');
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(KEYS.session) || '{}');
  } catch {
    return {};
  }
}

function logout() {
  localStorage.removeItem(KEYS.session);
  showScreen('login');
}

// === HELPERS ===
function addMonths(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

function formatDate(d) {
  if (!d) return '--';
  const x = new Date(d);
  return x.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function daysUntil(date) {
  const d = new Date(date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.ceil((d - today) / (24 * 60 * 60 * 1000));
}

function qrUrl(data) {
  return 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=' + encodeURIComponent(data);
}

function generatePassId() {
  return 'SB' + Date.now().toString(36).toUpperCase();
}

// === BIND EVENTS ===
function bindEvents() {
  // Login
  document.getElementById('login-form').addEventListener('submit', onLogin);
  document.getElementById('forgot-password').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('modal-forgot').classList.remove('hidden');
  });

  document.getElementById('btn-forgot-submit').addEventListener('click', () => {
    const un = document.getElementById('forgot-username').value.trim();
    const users = JSON.parse(localStorage.getItem(KEYS.users) || '[]');
    const u = users.find(x => x.username === un);
    const msg = document.getElementById('forgot-message');
    if (u) {
      msg.textContent = 'Password reset sent to registered email. (Demo: use "pass123")';
      msg.style.color = 'var(--success)';
    } else {
      msg.textContent = 'Username not found.';
      msg.style.color = 'var(--error)';
    }
  });

  document.getElementById('btn-forgot-close').addEventListener('click', () => {
    document.getElementById('modal-forgot').classList.add('hidden');
  });

  // Logout
  document.getElementById('btn-logout').addEventListener('click', logout);

  // Dashboard cards
  document.querySelectorAll('[data-screen]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const screen = el.getAttribute('data-screen');
      if (screen) navigateTo(screen);
    });
  });

  // Back buttons
  document.querySelectorAll('.btn-back[data-back]').forEach(el => {
    el.addEventListener('click', () => {
      const back = el.getAttribute('data-back');
      if (back) navigateTo(back);
    });
  });

  // Application form
  document.getElementById('application-form').addEventListener('submit', onApplicationSubmit);
  document.getElementById('app-duration').addEventListener('change', updateExpiryPreview);
  document.getElementById('app-photo').addEventListener('change', onPhotoChange);

  // Payment form
  document.getElementById('payment-form').addEventListener('submit', onPaymentSubmit);

  // Renewal
  document.getElementById('btn-lookup-pass').addEventListener('click', onLookupPass);
  document.getElementById('renewal-form').addEventListener('submit', onRenewalSubmit);
  document.getElementById('renewal-type').addEventListener('change', updateRenewalPreview);

  document.getElementById('renewal-payment-form').addEventListener('submit', onRenewalPaymentSubmit);

  // Payment history filter
  document.getElementById('history-filter').addEventListener('change', renderPaymentHistory);

  // Digital pass
  document.getElementById('btn-download-pass').addEventListener('click', onDownloadPass);
  document.getElementById('btn-share-pass').addEventListener('click', onSharePass);
}

// === LOGIN ===
function onLogin(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const err = document.getElementById('login-error');

  if (!username || !password) {
    err.textContent = 'Please enter username and password.';
    return;
  }

  const users = JSON.parse(localStorage.getItem(KEYS.users) || '[]');
  const user = users.find(u => u.username === username && u.password === password);

  if (!user) {
    err.textContent = 'Invalid username or password.';
    return;
  }

  localStorage.setItem(KEYS.session, JSON.stringify({
    username: user.username,
    fullName: user.fullName || username
  }));
  err.textContent = '';
  navigateTo('dashboard');
}

// === APPLICATION ===
let pendingApplication = null;

function updateExpiryPreview() {
  const months = parseInt(document.getElementById('app-duration').value, 10);
  const expiry = addMonths(new Date(), months);
  document.getElementById('app-expiry-preview').textContent = formatDate(expiry);
}

function onPhotoChange(e) {
  const file = e.target.files[0];
  const preview = document.getElementById('photo-preview');
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    preview.classList.add('has-image');
    preview.innerHTML = '<img src="' + reader.result + '" alt="Preview">';
  };
  reader.readAsDataURL(file);
}

function onApplicationSubmit(e) {
  e.preventDefault();
  const fullName = document.getElementById('app-fullname').value.trim();
  const phone = document.getElementById('app-phone').value.trim();
  const routeFrom = document.getElementById('app-route-from').value.trim();
  const routeTo = document.getElementById('app-route-to').value.trim();
  const college = document.getElementById('app-college').value.trim();
  const department = document.getElementById('app-department').value.trim();
  const duration = parseInt(document.getElementById('app-duration').value, 10);
  const photoInput = document.getElementById('app-photo');

  if (!/^[0-9]{10}$/.test(phone)) {
    alert('Please enter a valid 10-digit phone number.');
    return;
  }

  let photoData = '';
  if (photoInput.files[0]) {
    const reader = new FileReader();
    reader.onload = () => {
      photoData = reader.result;
      finishApplication({ fullName, phone, routeFrom, routeTo, college, department, duration, photoData });
    };
    reader.readAsDataURL(photoInput.files[0]);
  } else {
    finishApplication({ fullName, phone, routeFrom, routeTo, college, department, duration, photoData: '' });
  }
}

function finishApplication(data) {
  const duration = data.duration;
  const expiry = addMonths(new Date(), duration);
  const amount = duration === 1 ? PRICE_MONTHLY : PRICE_QUARTERLY;
  const passId = generatePassId();

  pendingApplication = {
    ...data,
    passId,
    expiry: expiry.toISOString(),
    amount,
    status: 'pending'
  };

  document.getElementById('payment-amount').textContent = '₹' + amount;
  document.getElementById('payment-error').textContent = '';
  document.getElementById('card-number').value = '';
  document.getElementById('card-expiry').value = '';
  document.getElementById('card-cvv').value = '';
  navigateTo('payment');
}

// === PAYMENT ===
function formatCardNumber(val) {
  return val.replace(/\s/g, '').replace(/(\d{4})/g, '$1 ').trim();
}

document.getElementById('card-number').addEventListener('input', function () {
  this.value = formatCardNumber(this.value.replace(/\D/g, ''));
});

document.getElementById('card-expiry').addEventListener('input', function () {
  let v = this.value.replace(/\D/g, '');
  if (v.length >= 2) {
    v = v.slice(0, 2) + '/' + v.slice(2);
  }
  this.value = v;
});

document.getElementById('renewal-card-number').addEventListener('input', function () {
  this.value = formatCardNumber(this.value.replace(/\D/g, ''));
});

document.getElementById('renewal-card-expiry').addEventListener('input', function () {
  let v = this.value.replace(/\D/g, '');
  if (v.length >= 2) {
    v = v.slice(0, 2) + '/' + v.slice(2);
  }
  this.value = v;
});

function onPaymentSubmit(e) {
  e.preventDefault();
  if (!pendingApplication) {
    navigateTo('application');
    return;
  }

  const cardNum = document.getElementById('card-number').value.replace(/\s/g, '');
  const expiry = document.getElementById('card-expiry').value;
  const cvv = document.getElementById('card-cvv').value;
  const err = document.getElementById('payment-error');

  if (cardNum.length < 16) {
    err.textContent = 'Enter a valid card number.';
    return;
  }
  if (!/^\d{2}\/\d{2}$/.test(expiry)) {
    err.textContent = 'Enter expiry as MM/YY.';
    return;
  }
  if (!/^\d{3,4}$/.test(cvv)) {
    err.textContent = 'Enter valid CVV.';
    return;
  }

  err.textContent = '';

  const paymentId = 'PAY' + Date.now();
  const apps = JSON.parse(localStorage.getItem(KEYS.applications) || '[]');
  const payments = JSON.parse(localStorage.getItem(KEYS.payments) || '[]');

  const appRecord = {
    ...pendingApplication,
    status: 'approved',
    paymentId,
    appliedAt: new Date().toISOString(),
    userId: getCurrentUser().username
  };

  apps.push(appRecord);

  payments.push({
    id: paymentId,
    date: new Date().toISOString(),
    amount: pendingApplication.amount,
    type: 'new',
    status: 'approved',
    passId: pendingApplication.passId,
    applicationId: appRecord.passId
  });

  localStorage.setItem(KEYS.applications, JSON.stringify(apps));
  localStorage.setItem(KEYS.payments, JSON.stringify(payments));

  pendingApplication = null;
  navigateTo('digital-pass');
}

// === RENEWAL ===
let pendingRenewal = null;

function onLookupPass() {
  const passId = document.getElementById('renewal-pass-id').value.trim().toUpperCase();
  const details = document.getElementById('renewal-details');

  if (!passId) {
    alert('Please enter Pass ID.');
    return;
  }

  const apps = JSON.parse(localStorage.getItem(KEYS.applications) || '[]');
  const pass = apps.find(a => (a.passId || '').toUpperCase() === passId && a.status === 'approved');

  if (!pass) {
    alert('Pass ID not found or not approved.');
    return;
  }

  pendingRenewal = { ...pass };
  document.getElementById('renewal-current-expiry').textContent = formatDate(pass.expiry);
  updateRenewalPreview();
  details.classList.remove('hidden');
}

function updateRenewalPreview() {
  if (!pendingRenewal) return;
  const months = parseInt(document.getElementById('renewal-type').value, 10);
  const baseDate = new Date(pendingRenewal.expiry);
  const newExpiry = addMonths(baseDate, months);
  const amount = months === 1 ? PRICE_MONTHLY : PRICE_QUARTERLY;
  document.getElementById('renewal-new-expiry').textContent = formatDate(newExpiry);
  document.getElementById('renewal-amount').textContent = '₹' + amount;
  pendingRenewal.newExpiry = newExpiry.toISOString();
  pendingRenewal.amount = amount;
  pendingRenewal.months = months;
}

function onRenewalSubmit(e) {
  e.preventDefault();
  if (!pendingRenewal) {
    alert('Please lookup your pass first.');
    return;
  }

  document.getElementById('renewal-payment-amount').textContent = '₹' + pendingRenewal.amount;
  document.getElementById('renewal-payment-error').textContent = '';
  document.getElementById('renewal-card-number').value = '';
  document.getElementById('renewal-card-expiry').value = '';
  document.getElementById('renewal-card-cvv').value = '';
  navigateTo('renewal-payment');
}

function onRenewalPaymentSubmit(e) {
  e.preventDefault();
  if (!pendingRenewal) {
    navigateTo('renewal');
    return;
  }

  const cardNum = document.getElementById('renewal-card-number').value.replace(/\s/g, '');
  const expiry = document.getElementById('renewal-card-expiry').value;
  const cvv = document.getElementById('renewal-card-cvv').value;
  const err = document.getElementById('renewal-payment-error');

  if (cardNum.length < 16 || !/^\d{2}\/\d{2}$/.test(expiry) || !/^\d{3,4}$/.test(cvv)) {
    err.textContent = 'Please fill all card details correctly.';
    return;
  }

  err.textContent = '';

  const paymentId = 'PAY' + Date.now();
  const apps = JSON.parse(localStorage.getItem(KEYS.applications) || '[]');
  const payments = JSON.parse(localStorage.getItem(KEYS.payments) || '[]');
  const renewals = JSON.parse(localStorage.getItem(KEYS.renewals) || '[]');

  const idx = apps.findIndex(a => (a.passId || '').toUpperCase() === (pendingRenewal.passId || '').toUpperCase());
  if (idx >= 0) {
    apps[idx].expiry = pendingRenewal.newExpiry;
  }

  payments.push({
    id: paymentId,
    date: new Date().toISOString(),
    amount: pendingRenewal.amount,
    type: 'renewal',
    status: 'approved',
    passId: pendingRenewal.passId
  });

  renewals.push({
    passId: pendingRenewal.passId,
    date: new Date().toISOString(),
    previousExpiry: pendingRenewal.expiry,
    newExpiry: pendingRenewal.newExpiry,
    amount: pendingRenewal.amount,
    months: pendingRenewal.months
  });

  localStorage.setItem(KEYS.applications, JSON.stringify(apps));
  localStorage.setItem(KEYS.payments, JSON.stringify(payments));
  localStorage.setItem(KEYS.renewals, JSON.stringify(renewals));

  pendingRenewal = null;
  navigateTo('digital-pass');
}

// === EXPIRY ALERT ===
function checkExpiryAlert() {
  const apps = JSON.parse(localStorage.getItem(KEYS.applications) || '[]');
  const approved = apps.filter(a => a.status === 'approved');
  let minDays = 999;

  approved.forEach(a => {
    const d = daysUntil(a.expiry);
    if (d >= 0 && d < minDays) minDays = d;
  });

  const alertEl = document.getElementById('expiry-alert');
  if (minDays <= 5 && minDays >= 0) {
    alertEl.classList.remove('hidden');
    document.getElementById('expiry-days').textContent = minDays;
  } else {
    alertEl.classList.add('hidden');
  }
}

// === PAYMENT HISTORY ===
function renderPaymentHistory() {
  const filter = document.getElementById('history-filter').value;
  const payments = JSON.parse(localStorage.getItem(KEYS.payments) || '[]');
  let list = payments;

  if (filter === 'new') list = payments.filter(p => p.type === 'new');
  else if (filter === 'renewal') list = payments.filter(p => p.type === 'renewal');

  list = list.slice().reverse();

  const container = document.getElementById('payment-history-list');

  if (list.length === 0) {
    container.innerHTML = '<div class="empty-history"><p>No payments yet.</p></div>';
    return;
  }

  container.innerHTML = list.map((p, i) => `
    <div class="history-item">
      <div class="left">
        <div class="id">${p.id}</div>
        <div class="date">${formatDate(p.date)}</div>
      </div>
      <div class="right">
        <span class="amount">₹${p.amount}</span>
        <span class="type">${p.type}</span>
        <span class="status">${p.status}</span>
        <button class="btn btn-secondary btn-receipt" data-index="${i}">Receipt</button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('.btn-receipt').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-index'), 10);
      const p = list[idx];
      if (!p) return;
      const text = `SmartBus Pass Receipt\nPayment ID: ${p.id}\nDate: ${formatDate(p.date)}\nAmount: ₹${p.amount}\nType: ${p.type}\nStatus: ${p.status}`;
      const blob = new Blob([text], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'receipt-' + p.id + '.txt';
      a.click();
      URL.revokeObjectURL(a.href);
    });
  });
}

// === DIGITAL PASS ===
function getActivePass() {
  const apps = JSON.parse(localStorage.getItem(KEYS.applications) || '[]');
  const approved = apps.filter(a => a.status === 'approved');
  if (approved.length === 0) return null;
  const sorted = approved.sort((a, b) => new Date(b.expiry) - new Date(a.expiry));
  return sorted[0];
}

function renderDigitalPass() {
  const pass = getActivePass();
  const card = document.getElementById('pass-card');
  const noPass = document.getElementById('no-pass-message');

  if (!pass) {
    card.classList.add('hidden');
    noPass.classList.remove('hidden');
    return;
  }

  card.classList.remove('hidden');
  noPass.classList.add('hidden');

  const expiryDate = new Date(pass.expiry);
  const isActive = expiryDate > new Date();

  document.getElementById('pass-name').textContent = pass.fullName || 'Student';
  document.getElementById('pass-college').textContent = pass.college || '--';
  document.getElementById('pass-department').textContent = pass.department || '--';
  document.getElementById('pass-route-from').textContent = pass.routeFrom || '--';
  document.getElementById('pass-route-to').textContent = pass.routeTo || '--';
  document.getElementById('pass-expiry').textContent = formatDate(pass.expiry);
  document.getElementById('pass-id').textContent = pass.passId || '--';

  const statusEl = document.querySelector('.pass-status');
  statusEl.textContent = isActive ? 'ACTIVE' : 'EXPIRED';
  statusEl.className = 'pass-status ' + (isActive ? 'active' : '');

  const photoImg = document.getElementById('pass-photo-img');
  const photoPlaceholder = document.getElementById('pass-photo-placeholder');
  if (pass.photoData) {
    photoImg.src = pass.photoData;
    photoImg.style.display = 'block';
    photoPlaceholder.style.display = 'none';
  } else {
    photoImg.style.display = 'none';
    photoPlaceholder.style.display = 'flex';
  }

  const qrData = JSON.stringify({
    passId: pass.passId,
    name: pass.fullName,
    expiry: pass.expiry
  });
  document.getElementById('pass-qr-img').src = qrUrl(qrData);
}

function onDownloadPass() {
  const pass = getActivePass();
  if (!pass) return;
  const card = document.getElementById('pass-card');
  const html = `
    <!DOCTYPE html><html><head><meta charset="utf-8"><title>SmartBus Pass</title>
    <style>
      body{font-family:sans-serif;padding:20px;max-width:400px;margin:0 auto}
      .pass{background:#0a3d62;color:#fff;border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,0.2)}
      .pass-header{padding:12px 16px;display:flex;justify-content:space-between}
      .pass-body{display:flex;padding:20px;gap:16px;background:#fff;color:#333}
      .pass-photo{width:90px;height:110px;border-radius:8px;overflow:hidden;background:#f5f5f5}
      .pass-photo img{width:100%;height:100%;object-fit:cover}
      .pass-info{flex:1}
      .pass-qr{text-align:center;padding:16px;background:#f0f9eb}
      .pass-qr img{width:120px;height:120px}
    </style></head><body>
    <div class="pass">
      <div class="pass-header"><span>ACTIVE</span><span>SmartBus Pass</span></div>
      <div class="pass-body">
        <div class="pass-photo">${pass.photoData ? '<img src="' + pass.photoData + '">' : '<div style="font-size:36px;line-height:110px;text-align:center">📷</div>'}</div>
        <div class="pass-info">
          <h2>${pass.fullName || 'Student'}</h2>
          <p>${pass.college || '--'}</p>
          <p>${pass.department || '--'}</p>
          <p>${pass.routeFrom || '--'} → ${pass.routeTo || '--'}</p>
          <p>Expiry: ${formatDate(pass.expiry)}</p>
          <p>Pass ID: ${pass.passId || '--'}</p>
        </div>
      </div>
      <div class="pass-qr"><img src="${qrUrl(JSON.stringify({ passId: pass.passId, name: pass.fullName, expiry: pass.expiry }))}"></div>
    </div>
    </body></html>
  `;
  const blob = new Blob([html], { type: 'text/html' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'SmartBus-Pass-' + (pass.passId || 'pass') + '.html';
  a.click();
  URL.revokeObjectURL(a.href);
}

function onSharePass() {
  const pass = getActivePass();
  if (!pass) return;

  const shareData = {
    title: 'SmartBus Pass',
    text: `${pass.fullName} - Pass ID: ${pass.passId} - Expires: ${formatDate(pass.expiry)}`,
  };

  if (navigator.share) {
    navigator.share(shareData).catch(() => {
      copyToClipboard(shareData.text);
      alert('Pass details copied to clipboard!');
    });
  } else {
    copyToClipboard(shareData.text);
    alert('Pass details copied to clipboard!');
  }
}

function copyToClipboard(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = 0;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
}
