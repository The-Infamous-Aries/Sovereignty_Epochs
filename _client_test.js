const fs = require('fs');
const crypto = require('crypto');
const { JSDOM, CookieJar, VirtualConsole } = require('jsdom');

const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const token = 'clienttesttoken';
const accountId = 'account_1795296503517_2sghgv';

const tmp = '/tmp/kilo/world-client.json';
const wj = JSON.parse(fs.readFileSync('./saves/world.json', 'utf8'));
wj.sessions = wj.sessions || {};
wj.sessions[hash(token)] = { id: accountId, expires: Date.now() + 30 * 86400000 };
fs.writeFileSync(tmp, JSON.stringify(wj));

const { World } = require('./server/world.js');
const world = new World({ file: tmp });
const { createServer } = require('./server.js');
const app = createServer({ world });
app.server.on('request', (req, res) => {
  res.on('finish', () => {
    if (req.url && req.url.startsWith('/api/')) console.log('HTTP', req.method, req.url, res.statusCode);
  });
});

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push('jsdomError: ' + ((e.detail && (e.detail.stack || e.detail.message)) || e.message)));
vc.on('error', (...args) => errors.push('console.error: ' + args.map((a) => (a && a.stack) ? a.stack : String(a)).join(' ')));

app.server.listen(3998, async () => {
  const jar = new CookieJar();
  jar.setCookieSync('session=' + token, 'http://127.0.0.1:3998/');
  let dom;
  try {
    const pageRes = await fetch('http://127.0.0.1:3998/', { headers: { Cookie: 'session=' + token } });
    const html = await pageRes.text();
    dom = new JSDOM(html, {
      url: 'http://127.0.0.1:3998/',
      resources: 'usable',
      runScripts: 'dangerously',
      pretendToBeVisual: true,
      cookieJar: jar,
      virtualConsole: vc,
      beforeParse(window) {
        window.EventSource = class { constructor() {} close() {} addEventListener() {} };
        window.fetch = (u, o) => fetch(u.startsWith('http') ? u : 'http://127.0.0.1:3998' + u, { ...o, headers: { ...(o && o.headers), Cookie: 'session=' + token } });
        window.Audio = class { play() { return Promise.resolve(); } pause() {} addEventListener() {} };
        window.HTMLCanvasElement.prototype.getContext = () => null;
        window.addEventListener('error', (e) => errors.push('window.onerror: ' + e.message));
        window.addEventListener('unhandledrejection', (e) => errors.push('unhandledrejection: ' + (e.reason && e.reason.message)));
      },
    });
  } catch (e) {
    console.log('JSDOM LOAD FAILED:', e.message);
    process.exit(1);
  }

  await new Promise((r) => setTimeout(r, 8000));
  const d = dom.window.document;
  const txt = (id) => { const el = d.getElementById(id); return el ? JSON.stringify(el.textContent) : '(missing)'; };
  console.log('ub-nation-name:', txt('ub-nation-name'));
  console.log('ub-ruler-name:', txt('ub-ruler-name'));
  console.log('ub-pop-val:', txt('ub-pop-val'));
  console.log('ub-money-val:', txt('ub-money-val'));
  console.log('ub-food-val:', txt('ub-food-val'));
  console.log('unavailable screen present:', d.body.textContent.includes('World connection unavailable'));
  console.log('panel lengths:', ['ruler','nation','news','world','wars'].map(t => t + '=' + ((d.getElementById('panel-' + t) || {}).innerHTML || '').length).join(' '));
  console.log('app display:', d.getElementById('app')?.style.display);
  console.log('user-bar hidden:', d.getElementById('user-bar')?.hasAttribute('hidden'));
  console.log('body text head:', JSON.stringify(d.body.textContent.replace(/\s+/g, ' ').slice(0, 300)));
  console.log('typeof PopulationSystem:', typeof dom.window.PopulationSystem);
  try { new dom.window.PopulationSystem(); console.log('PopulationSystem ctor: OK'); }
  catch (e) { console.log('PopulationSystem ctor THROWS:', e.stack.split('\n').slice(0, 3).join(' | ')); }
  try {
    const r = await fetch('http://127.0.0.1:3998/api/catalog', { headers: { Cookie: 'session=' + token } });
    const j = await r.json();
    console.log('direct catalog:', r.status, 'colors?', !!(j && j.colors), 'keys:', Object.keys(j || {}).slice(0, 8).join(','));
  } catch (e) { console.log('direct catalog THROWS:', e.message); }
  console.log('ERRORS:', JSON.stringify(errors.slice(0, 12), null, 1));
  dom.window.close();
  await app.close();
  process.exit(0);
});
