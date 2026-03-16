/* ============================================================
   MAILBLAST — app.js (Vercel edition)
   Calls real /api/* serverless functions
   ============================================================ */

'use strict';

const state = {
  smtp:       {},
  template:   {},
  recipients: [],
  stats:      { sent: 0, ok: 0, fail: 0 },
  running:    false,
};

/* ── Boot ─────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  bindNav();
  bindSmtp();
  bindCompose();
  bindRecipients();
  bindCampaign();
  bindLogs();
  addLog('info', 'MailBlast ready. Configure SMTP → Compose → Recipients → Launch.');
});

/* ── Navigation ───────────────────────────────────────────── */
function bindNav() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const id = item.dataset.panel;
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      document.getElementById('panel-' + id).classList.add('active');
      item.classList.add('active');
      if (id === 'campaign') refreshPreflight();
    });
  });
}

/* ── SMTP ─────────────────────────────────────────────────── */
function bindSmtp() {
  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [host, port, enc] = btn.dataset.preset.split('|');
      set('cfg-host', host); set('cfg-port', port); set('cfg-enc', enc);
      addLog('info', 'Preset: ' + host + ':' + port);
    });
  });
  on('btn-test-smtp',  testSMTP);
  on('btn-save-smtp',  saveSMTP);
}

async function testSMTP() {
  const host = val('cfg-host'), port = val('cfg-port'), user = val('cfg-user');
  const el   = document.getElementById('smtp-test-result');

  if (!host || !port || !user) {
    el.innerHTML = alert_html('warn', 'Fill in host, port, and username first.');
    return;
  }

  el.innerHTML = alert_html('warn', 'Testing connection to ' + host + ':' + port + '…');
  addLog('info', 'Testing SMTP: ' + host + ':' + port);

  try {
    const res  = await fetch('/api/test-smtp', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        host, port,
        enc:  val('cfg-enc'),
        user,
        pass: val('cfg-pass'),
      }),
    });
    const data = await res.json();

    if (data.ok) {
      el.innerHTML = alert_html('success', '✓ ' + data.message);
      setSmtpBadge(true);
      addLog('ok', 'SMTP connected: ' + host + ':' + port);
    } else {
      el.innerHTML = alert_html('error', '✗ ' + data.error);
      addLog('err', 'SMTP failed: ' + data.error);
    }
  } catch (err) {
    el.innerHTML = alert_html('error', 'Request failed: ' + err.message);
    addLog('err', err.message);
  }
}

function saveSMTP() {
  state.smtp = {
    host:      val('cfg-host'),
    port:      val('cfg-port'),
    enc:       val('cfg-enc'),
    user:      val('cfg-user'),
    pass:      val('cfg-pass'),
    fromName:  val('cfg-fromname'),
    fromEmail: val('cfg-fromemail'),
    replyTo:   val('cfg-replyto'),
    tls:       document.getElementById('cfg-tls').checked,
    eps:       parseInt(val('cfg-eps'),  10) || 5,
    conn:      parseInt(val('cfg-conn'), 10) || 5,
    retry:     parseInt(val('cfg-retry'),10) || 3,
  };
  text('d-host', state.smtp.host || '—');
  text('d-port', state.smtp.port || '—');
  text('d-user', state.smtp.user || '—');
  text('d-enc',  state.smtp.enc  || '—');
  addLog('ok', 'SMTP configuration saved.');
}

function setSmtpBadge(connected) {
  const badge = document.getElementById('smtp-badge');
  const dot   = document.getElementById('status-dot');
  const lbl   = document.getElementById('status-text');
  if (connected) {
    badge.textContent = 'SMTP READY';
    badge.className   = 'badge badge-green';
    dot.style.background = 'var(--green)';
    lbl.textContent   = 'connected';
  } else {
    badge.textContent = 'SMTP DISCONNECTED';
    badge.className   = 'badge badge-red';
    dot.style.background = 'var(--text3)';
    lbl.textContent   = 'idle';
  }
}

/* ── Compose ──────────────────────────────────────────────── */
function bindCompose() {
  document.querySelectorAll('.etab').forEach(t => {
    t.addEventListener('click', () => switchTab(t.dataset.tab));
  });
  on('btn-save-compose', saveCompose);
  on('btn-load-sample',  loadSample);
}

function switchTab(tab) {
  ['html','text','preview'].forEach(t => {
    document.getElementById('editor-' + t).classList.add('hidden');
  });
  document.querySelectorAll('.etab').forEach(t => t.classList.remove('active'));
  document.querySelector('[data-tab="' + tab + '"]').classList.add('active');
  document.getElementById('editor-' + tab).classList.remove('hidden');
  if (tab === 'preview') {
    document.getElementById('preview-content').innerHTML =
      val('cmp-html') || '<p style="color:#888">No HTML content yet.</p>';
  }
}

function saveCompose() {
  state.template = {
    subject:   val('cmp-subject'),
    preheader: val('cmp-preheader'),
    html:      val('cmp-html'),
    text:      val('cmp-text'),
  };
  const el = document.getElementById('compose-save-msg');
  el.innerHTML = alert_html('success', 'Template saved.');
  setTimeout(() => { el.innerHTML = ''; }, 2500);
  addLog('ok', 'Template saved.');
}

function loadSample() {
  set('cmp-subject',   'Hello {{name}}, big news inside!');
  set('cmp-preheader', 'Your exclusive update is ready…');
  set('cmp-html', [
    '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">',
    '  <h2 style="color:#f59e0b">Hello {{name}},</h2>',
    '  <p>Thank you for being part of our community at <strong>{{company}}</strong>.</p>',
    '  <p>We have an exciting update just for you.</p>',
    '  <a href="#" style="display:inline-block;padding:12px 24px;background:#f59e0b;color:#000;',
    '     text-decoration:none;border-radius:6px;margin:16px 0">View Update →</a>',
    '  <p style="color:#888;font-size:12px;margin-top:32px">',
    '    <a href="{{unsubscribe_link}}" style="color:#888">Unsubscribe</a>',
    '  </p>',
    '</div>',
  ].join('\n'));
  set('cmp-text', 'Hello {{name}},\n\nThank you for being part of our community.\n\nUnsubscribe: {{unsubscribe_link}}');
  addLog('info', 'Sample template loaded.');
}

/* ── Recipients ───────────────────────────────────────────── */
function bindRecipients() {
  on('btn-add-recipient',    addRecipient);
  on('btn-bulk-add',         bulkAdd);
  on('btn-demo',             loadDemo);
  on('btn-clear-recipients', clearAll);
}

function addRecipient() {
  const email = val('r-email').trim();
  if (!email || !email.includes('@')) { alert('Valid email required.'); return; }
  state.recipients.push({
    email,
    name:    val('r-name').trim()    || email.split('@')[0],
    company: val('r-company').trim() || '',
    status:  'pending',
  });
  set('r-email',''); set('r-name',''); set('r-company','');
  renderRecipients();
  addLog('info', 'Added: ' + email);
}

function bulkAdd() {
  const lines = val('r-bulk').trim().split('\n');
  let n = 0;
  lines.forEach(line => {
    const p = line.split(',').map(s => s.trim());
    if (p[0] && p[0].includes('@')) {
      state.recipients.push({ email: p[0], name: p[1] || p[0].split('@')[0], company: p[2] || '', status: 'pending' });
      n++;
    }
  });
  set('r-bulk', '');
  renderRecipients();
  addLog('info', 'Bulk import: ' + n + ' recipients.');
}

function loadDemo() {
  [
    ['alice@acme.com',    'Alice Smith',   'Acme Inc.'   ],
    ['bob@techcorp.io',   'Bob Jones',     'TechCorp'    ],
    ['carol@startup.co',  'Carol White',   'Startup Co.' ],
    ['david@bigco.com',   'David Brown',   'BigCo'       ],
    ['eve@design.io',     'Eve Taylor',    'Design.io'   ],
    ['frank@media.net',   'Frank Miller',  'Media Net'   ],
    ['grace@labs.org',    'Grace Wilson',  'Labs Org'    ],
    ['henry@builds.com',  'Henry Moore',   'Builds Ltd.' ],
    ['iris@cloud.dev',    'Iris Anderson', 'Cloud Dev'   ],
    ['jack@ventures.vc',  'Jack Thomas',   'Ventures VC' ],
  ].forEach(([email, name, company]) => {
    state.recipients.push({ email, name, company, status: 'pending' });
  });
  renderRecipients();
  addLog('info', 'Loaded 10 demo recipients.');
}

function clearAll() {
  if (confirm('Clear all recipients?')) { state.recipients = []; renderRecipients(); }
}

window.removeRecipient = function(i) {
  state.recipients.splice(i, 1);
  renderRecipients();
};

function renderRecipients() {
  const tbody = document.getElementById('recipient-tbody');
  const empty = document.getElementById('r-empty');
  text('r-count', state.recipients.length + ' contacts');
  empty.style.display = state.recipients.length ? 'none' : 'block';
  tbody.innerHTML = state.recipients.map((r, i) =>
    '<tr>' +
    '<td class="text-dim text-mono">' + (i+1) + '</td>' +
    '<td class="text-amber text-mono">' + esc(r.email) + '</td>' +
    '<td>' + esc(r.name) + '</td>' +
    '<td class="text-muted">' + esc(r.company || '—') + '</td>' +
    '<td><span class="badge ' + bc(r.status) + '">' + r.status + '</span></td>' +
    '<td><button class="btn btn-danger" style="padding:2px 8px;font-size:11px" onclick="removeRecipient(' + i + ')">✕</button></td>' +
    '</tr>'
  ).join('');
  text('r-summary', state.recipients.length + ' total');
  updateStats();
}

function bc(s) { return s==='sent'?'badge-green':s==='failed'?'badge-red':'badge-gray'; }

/* ── Campaign ─────────────────────────────────────────────── */
function bindCampaign() {
  on('btn-launch',           launchCampaign);
  on('btn-refresh-preflight',refreshPreflight);
}

function refreshPreflight() {
  const hasSMTP = !!val('cfg-host').trim();
  const hasTmpl = !!val('cmp-subject').trim();
  const hasRecs = state.recipients.length > 0;
  setPF('pf-smtp-badge', hasSMTP, hasSMTP ? 'CONFIGURED' : 'NOT SET');
  setPF('pf-comp-badge', hasTmpl, hasTmpl ? 'READY'      : 'NOT SET');
  setPF('pf-recs-badge', hasRecs, state.recipients.length + ' recipients');
}

function setPF(id, ok, txt) {
  const el = document.getElementById(id);
  el.textContent = txt;
  el.className   = 'badge ' + (ok ? 'badge-green' : 'badge-red');
}

async function launchCampaign() {
  if (state.running) return;
  refreshPreflight();

  if (!val('cfg-host').trim()) {
    addLog('err', 'SMTP not configured. Go to SMTP Config first.');
    return;
  }
  if (!val('cmp-subject').trim()) {
    addLog('err', 'Email template not set. Go to Compose first.');
    return;
  }

  const total = state.recipients.length;
  if (!total) { addLog('err', 'No recipients added.'); return; }

  const mode  = val('cmp-mode');
  const batch = mode === 'test'
    ? state.recipients.slice(0, 3)
    : state.recipients.slice();

  // Make sure SMTP config is up to date
  if (!state.smtp.host) saveSMTP();
  if (!state.template.subject) saveCompose();

  state.running = true;
  show('campaign-running');
  hide('campaign-done');
  hide('campaign-error');
  document.getElementById('btn-launch').disabled    = true;
  document.getElementById('btn-launch').textContent = '⏳ Sending…';
  document.getElementById('send-live-text').textContent =
    'Calling /api/send with ' + batch.length + ' recipients…';
  document.getElementById('status-dot').style.background = 'var(--amber)';
  document.getElementById('status-text').textContent     = 'sending';
  addLog('info', 'Campaign started — ' + batch.length + ' emails via /api/send');

  try {
    const res = await fetch('/api/send', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        smtp:         state.smtp,
        template:     state.template,
        recipients:   batch,
        campaignName: val('cmp-name') || 'Campaign',
      }),
    });

    const data = await res.json();

    if (data.ok) {
      // Update recipient statuses from errors list
      const failed = new Set((data.errors || []).map(e => e.email));
      batch.forEach(r => {
        r.status = failed.has(r.email) ? 'failed' : 'sent';
      });
      renderRecipients();

      state.stats = { sent: data.sent, ok: data.sent, fail: data.failed };
      updateStats();

      hide('campaign-running');
      show('campaign-done');
      text('camp-done-msg',
        '✓ Campaign complete — ' + data.sent + ' delivered, ' + data.failed + ' failed.');
      document.getElementById('status-dot').style.background = 'var(--green)';
      document.getElementById('status-text').textContent     = 'done';

      // Errors log
      (data.errors || []).forEach(e => addLog('err', 'Failed: ' + e.email + ' — ' + e.error));
      addLog('ok', 'Done — sent: ' + data.sent + ', failed: ' + data.failed);

      // Update dashboard progress
      text('main-progress',        null, null, 'width:100%');
      text('dash-progress-label',  val('cmp-name') || 'Campaign');
      text('prog-left',            '0 remaining');
      text('prog-pct',             '100%');
    } else {
      hide('campaign-running');
      show('campaign-error');
      text('camp-err-msg', '✗ API error: ' + data.error);
      addLog('err', 'Campaign failed: ' + data.error);
      document.getElementById('status-dot').style.background = 'var(--red)';
      document.getElementById('status-text').textContent     = 'error';
    }

  } catch (err) {
    hide('campaign-running');
    show('campaign-error');
    text('camp-err-msg', '✗ Network error: ' + err.message);
    addLog('err', 'Fetch failed: ' + err.message);
    document.getElementById('status-dot').style.background = 'var(--red)';
    document.getElementById('status-text').textContent     = 'error';
  } finally {
    state.running = false;
    document.getElementById('btn-launch').disabled    = false;
    document.getElementById('btn-launch').textContent = '▶ Launch Campaign';
  }
}

function updateStats() {
  text('s-sent',  String(state.stats.sent  || 0));
  text('s-ok',    String(state.stats.ok    || 0));
  text('s-fail',  String(state.stats.fail  || 0));
  text('s-queue', String(Math.max(0, state.recipients.length - (state.stats.sent || 0))));
}

/* ── Logs ─────────────────────────────────────────────────── */
function bindLogs() {
  on('btn-clear-logs', () => {
    document.getElementById('log-entries').innerHTML = '';
    addLog('info', 'Log cleared.');
  });
}

function addLog(type, msg) {
  const time = new Date().toTimeString().slice(0, 8);
  const el   = document.createElement('div');
  el.className = 'log-entry';
  el.innerHTML = '<span class="log-time">' + time + '</span><span class="log-' + type + '">' + esc(msg) + '</span>';
  const box = document.getElementById('log-entries');
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

/* ── Helpers ──────────────────────────────────────────────── */
function on(id, fn) { document.getElementById(id).addEventListener('click', fn); }
function val(id)    { const el = document.getElementById(id); return el ? (el.value || '') : ''; }
function set(id, v) { const el = document.getElementById(id); if (el) el.value = v; }
function text(id, t, h, s) {
  const el = document.getElementById(id); if (!el) return;
  if (t !== null && t !== undefined) el.textContent = t;
  if (h !== null && h !== undefined) el.innerHTML   = h;
  if (s !== null && s !== undefined) el.style.cssText += s;
}
function show(id) { document.getElementById(id).classList.remove('hidden'); }
function hide(id) { document.getElementById(id).classList.add('hidden'); }
function esc(s)   {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function alert_html(type, msg) {
  return '<div class="alert alert-' + type + '">' + esc(msg) + '</div>';
}
