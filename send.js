// api/send.js
// Vercel Serverless Function — POST /api/send
// Sends a bulk email campaign via SMTP.
// maxDuration: 300s (set in vercel.json)

const nodemailer = require('nodemailer');

// ── Helpers ────────────────────────────────────────────────────
function createTransport(smtp) {
  return nodemailer.createTransport({
    host:    smtp.host,
    port:    parseInt(smtp.port, 10),
    secure:  smtp.enc === 'SSL/TLS',
    auth: {
      user: smtp.user,
      pass: smtp.pass || process.env.SMTP_PASS,
    },
    pool:           true,
    maxConnections: Math.min(parseInt(smtp.conn, 10) || 5, 10),
    rateDelta:      1000,
    rateLimit:      Math.min(parseInt(smtp.eps,  10) || 5, 50),
    tls:            { rejectUnauthorized: smtp.tls !== false },
    connectionTimeout: 15000,
    greetingTimeout:   15000,
  });
}

function applyMergeTags(str, r) {
  const appUrl = process.env.APP_URL || 'https://yourdomain.com';
  return String(str || '')
    .replace(/\{\{name\}\}/g,       r.name    || '')
    .replace(/\{\{email\}\}/g,      r.email   || '')
    .replace(/\{\{first_name\}\}/g, (r.name   || '').split(' ')[0] || '')
    .replace(/\{\{last_name\}\}/g,  (r.name   || '').split(' ').slice(1).join(' ') || '')
    .replace(/\{\{company\}\}/g,    r.company || '')
    .replace(/\{\{date\}\}/g,       new Date().toLocaleDateString())
    .replace(/\{\{unsubscribe_link\}\}/g,
      `${appUrl}/api/unsubscribe?email=${encodeURIComponent(r.email)}`);
}

// ── Handler ────────────────────────────────────────────────────
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin',  '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { smtp, template, recipients, campaignName } = req.body || {};

  // Validate
  if (!smtp || !smtp.host || !smtp.user) {
    return res.status(400).json({ ok: false, error: 'SMTP configuration is incomplete.' });
  }
  if (!template || !template.subject || !template.html) {
    return res.status(400).json({ ok: false, error: 'Email template (subject + html) is required.' });
  }
  if (!recipients || !recipients.length) {
    return res.status(400).json({ ok: false, error: 'No recipients provided.' });
  }
  if (recipients.length > 1000) {
    return res.status(400).json({ ok: false, error: 'Max 1,000 recipients per request. Split into batches.' });
  }

  const transporter = createTransport(smtp);
  const results = { sent: 0, failed: 0, errors: [] };
  const maxRetry = Math.min(parseInt(smtp.retry, 10) || 3, 5);

  console.log(`[MailBlast] Campaign: "${campaignName}" — ${recipients.length} recipients`);

  for (const r of recipients) {
    if (!r.email || !r.email.includes('@')) {
      results.failed++;
      results.errors.push({ email: r.email, error: 'Invalid email address' });
      continue;
    }

    const mailOptions = {
      from:    `"${smtp.fromName || 'MailBlast'}" <${smtp.fromEmail || smtp.user}>`,
      to:      r.email,
      replyTo: smtp.replyTo || smtp.fromEmail || smtp.user,
      subject: applyMergeTags(template.subject, r),
      html:    applyMergeTags(template.html,    r),
      text:    applyMergeTags(template.text || '', r),
    };

    let lastErr;
    for (let attempt = 1; attempt <= maxRetry; attempt++) {
      try {
        await transporter.sendMail(mailOptions);
        results.sent++;
        console.log(`  [OK]   ${r.email} (${results.sent + results.failed}/${recipients.length})`);
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        if (attempt < maxRetry) await sleep(500 * attempt);
      }
    }

    if (lastErr) {
      results.failed++;
      results.errors.push({ email: r.email, error: lastErr.message });
      console.error(`  [FAIL] ${r.email}: ${lastErr.message}`);
    }
  }

  try { transporter.close(); } catch (_) {}

  console.log(`[MailBlast] Done — sent: ${results.sent}, failed: ${results.failed}`);

  return res.status(200).json({
    ok:      true,
    sent:    results.sent,
    failed:  results.failed,
    errors:  results.errors,
    total:   recipients.length,
  });
};

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
