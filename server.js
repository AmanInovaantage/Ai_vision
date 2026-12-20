// Render injects environment variables directly. Only load a file on local installs.
if (!process.env.RENDER && require('node:fs').existsSync('.env')) {
  if (process.loadEnvFile) process.loadEnvFile('.env');
  else require('dotenv').config(); // Older local Node installations
}
const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { timingSafeEqual, createHash } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { analyze, provider, local } = require('./services/vision');

const app = express();
const production = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);
const host = production ? '0.0.0.0' : '127.0.0.1';
const password = process.env.APP_PASSWORD || '';
if (production && password.trim().length < 20) throw Error('Set APP_PASSWORD (at least 20 characters)');
if (production && provider !== 'gemini') throw Error('Production requires LLM_PROVIDER=gemini');

app.use(helmet({
  strictTransportSecurity: production,
  contentSecurityPolicy: { directives: {
    'upgrade-insecure-requests': production ? [] : null,
    'img-src': ["'self'", 'data:', 'blob:'],
    'frame-ancestors': ["'none'"]
  } }
}));
app.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  if (req.get('Sec-Fetch-Site') === 'cross-site' && req.method !== 'GET') return res.sendStatus(403);
  next();
});
app.get('/health', async (req, res) => {
  let aiAvailable = true; // Cloud configuration is checked at startup, without a billable probe.
  if (provider === 'local') {
    try {
      aiAvailable = (await fetch(local + '/health', { signal: AbortSignal.timeout(1500) })).ok;
    } catch { aiAvailable = false; }
  }
  res.json({ status: 'ok', provider, aiAvailable });
});

if (password) {
  const digest = value => createHash('sha256').update(value).digest();
  const expected = digest('Basic ' + Buffer.from('admin:' + password).toString('base64'));
  const failures = rateLimit({ windowMs: 60000, limit: 10 });
  app.use((req, res, next) => {
    if (timingSafeEqual(digest(req.get('Authorization') || ''), expected)) return next();
    failures(req, res, () => res.set('WWW-Authenticate', 'Basic realm="AI Vision"').sendStatus(401));
  });
}

for (const file of ['index.html', 'script.js', 'style.css']) {
  app.get(file === 'index.html' ? '/' : '/' + file, (req, res) => res.sendFile(path.join(__dirname, file)));
}
const quota = rateLimit({
  windowMs: 60000, limit: 20,
  message: { success: false, description: 'Too many images. Wait a minute and retry.' }
});
app.post(['/analyze', '/captures-api'], quota, express.raw({
  type: ['image/*', 'application/octet-stream', 'multipart/form-data'], limit: '5mb'
}));
app.use(express.json({ limit: '5mb' }));
app.post('/analyze', analyze, (req, res) => res.json(req.analysis));

const db = require('./services/db').init();
if (db.memory) {
  if (production && process.env.RENDER !== 'true') throw Error('Production requires SQLite');
  console.warn('Temporary gallery enabled. Capture history resets on restart.');
}
fs.mkdirSync(path.join(__dirname, 'captures'), { recursive: true });
require('./routes/captures')(app, db);
app.use((err, req, res, next) => {
  const code = [400, 413, 415].includes(err.status) ? err.status : 500;
  res.status(code).json({ success: false, description: code === 413 ? 'Image too large' : 'Request failed' });
});

let child;
const server = app.listen(port, host, () => {
  console.log('AI Vision listening on', host, port, 'using', provider);
  if (provider === 'local') {
    child = spawn(process.env.PYTHON_EXECUTABLE || path.join(__dirname, '.venv/bin/python'),
      [path.join(__dirname, 'ai_server.py')], { stdio: 'inherit' });
    child.on('error', () => console.error('Run npm run setup:ai to install local AI.'));
  }
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(() => {
      child?.kill();
      db.close?.();
    });
  });
}
