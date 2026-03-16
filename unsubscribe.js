// api/unsubscribe.js
// Vercel Serverless Function — GET /api/unsubscribe?email=...
// Handles unsubscribe link clicks from emails.

module.exports = async function handler(req, res) {
  const email = (req.query && req.query.email) ? decodeURIComponent(req.query.email) : '';

  // TODO: Persist unsubscribe to your database (e.g. Vercel KV, PlanetScale, Supabase)
  console.log(`[MailBlast] Unsubscribe request: ${email}`);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Unsubscribed — MailBlast</title>
  <style>
    *  { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', system-ui, sans-serif;
      background: #0f1117;
      color: #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 24px;
    }
    .card {
      background: #161b27;
      border: 1px solid #2a3347;
      border-radius: 12px;
      padding: 40px 48px;
      text-align: center;
      max-width: 420px;
      width: 100%;
    }
    .icon  { font-size: 40px; margin-bottom: 16px; }
    h1     { font-size: 22px; font-weight: 600; margin-bottom: 10px; }
    p      { color: #94a3b8; font-size: 14px; line-height: 1.6; }
    .email { color: #f59e0b; font-family: monospace; font-size: 13px; margin-top: 8px; display: block; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">✓</div>
    <h1>You've been unsubscribed</h1>
    <p>You will no longer receive emails from this sender.</p>
    ${email ? `<span class="email">${escHtml(email)}</span>` : ''}
  </div>
</body>
</html>`);
};

function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
