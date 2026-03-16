// api/test-smtp.js
// Vercel Serverless Function — POST /api/test-smtp
// Tests SMTP credentials without sending an email.

const nodemailer = require('nodemailer');

module.exports = async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin',  '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { host, port, enc, user, pass } = req.body || {};

  if (!host || !port || !user) {
    return res.status(400).json({ ok: false, error: 'host, port, and user are required.' });
  }

  let transporter;
  try {
    transporter = nodemailer.createTransport({
      host,
      port:   parseInt(port, 10),
      secure: enc === 'SSL/TLS',
      auth:   { user, pass: pass || process.env.SMTP_PASS },
      tls:    { rejectUnauthorized: false },
      connectionTimeout: 10000,
      greetingTimeout:   10000,
    });

    await transporter.verify();
    transporter.close();

    return res.status(200).json({
      ok:      true,
      message: `Connected to ${host}:${port}`,
    });
  } catch (err) {
    if (transporter) try { transporter.close(); } catch (_) {}
    return res.status(400).json({ ok: false, error: err.message });
  }
};
