# MailBlast — Vercel Edition

Bulk SMTP email sender built for **Vercel serverless** hosting.  
Real emails sent via `/api/send` — a serverless function that calls your SMTP server.

---

## Project Structure

```
mailblast-vercel/
├── api/
│   ├── send.js           ← POST /api/send        — bulk send via SMTP
│   ├── test-smtp.js      ← POST /api/test-smtp   — verify credentials
│   └── unsubscribe.js    ← GET  /api/unsubscribe — handle opt-outs
├── public/
│   ├── index.html        ← Single-page app (UI)
│   ├── favicon.svg
│   ├── css/
│   │   └── mailblast.css
│   └── js/
│       └── app.js        ← Frontend logic
├── .env.example          ← Environment variable template
├── .gitignore
├── package.json
└── vercel.json           ← Vercel routing + function config
```

---

## Deploy to Vercel in 3 Steps

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/youruser/mailblast.git
git push -u origin main
```

### 2. Import on Vercel
1. Go to [vercel.com](https://vercel.com) → **New Project**
2. Import your GitHub repo
3. Framework Preset: **Other**
4. Click **Deploy**

### 3. Add Environment Variables
In **Vercel Dashboard → Project → Settings → Environment Variables**, add:

| Variable         | Value                          |
|------------------|--------------------------------|
| `SMTP_HOST`      | smtp.sendgrid.net              |
| `SMTP_PORT`      | 587                            |
| `SMTP_USER`      | apikey                         |
| `SMTP_PASS`      | SG.your_api_key_here           |
| `SMTP_FROM_NAME` | Your Company                   |
| `SMTP_FROM_EMAIL`| noreply@yourdomain.com         |
| `APP_URL`        | https://your-project.vercel.app|

Then **redeploy** once after adding variables.

---

## Why The Old Code Crashed on Vercel

The previous version used `express` as a persistent HTTP server (`app.listen(3000)`).  
Vercel **does not run persistent servers** — it only runs short-lived serverless functions.

This version fixes that by:
- Removing Express entirely
- Each API route is its own file in `/api/` that exports a single `async function handler(req, res)`
- `nodemailer` is the only runtime dependency
- `vercel.json` routes all `/api/*` calls to the correct function

---

## API Reference

### POST /api/test-smtp
Tests SMTP credentials (calls `transporter.verify()`).
```json
{ "host": "smtp.sendgrid.net", "port": "587", "enc": "STARTTLS", "user": "apikey", "pass": "SG.xxx" }
```

### POST /api/send
Sends the bulk campaign. Returns sent/failed counts.
```json
{
  "smtp":       { "host": "...", "port": "587", "user": "...", "pass": "...", "fromName": "...", "fromEmail": "..." },
  "template":   { "subject": "Hello {{name}}", "html": "<h1>Hi {{name}}</h1>", "text": "Hi {{name}}" },
  "recipients": [{ "email": "alice@example.com", "name": "Alice", "company": "Acme" }],
  "campaignName": "Q1 Newsletter"
}
```

### GET /api/unsubscribe?email=user@example.com
Renders a confirmation page. Hook this up to your database to persist opt-outs.

---

## Vercel Limits (Free Hobby Plan)

| Resource          | Limit              |
|-------------------|--------------------|
| Function duration | 10s (Hobby) / 300s (Pro) |
| Invocations/month | 100,000            |
| Payload size      | 4.5 MB             |

For large batches (1,000+ emails), upgrade to **Vercel Pro** for 300s max duration,  
or split sends into batches of 100 and call `/api/send` multiple times from the frontend.

---

## Local Development

```bash
npm install
cp .env.example .env    # fill in real SMTP credentials
npx vercel dev          # runs serverless functions locally on :3000
```
