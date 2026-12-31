// The offline button and its window.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { JSDOM } = require('jsdom');
const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"?]+)[^"]*"/g)].map((m) => m[1]);
const stripped = html.replace(/<script[^>]*src[^>]*><\/script>/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
const openWindows = new Set();
const t = async (n, f) => {
  try { await f(); pass++; console.log('  ✓', n); }
  catch (e) { console.error('  ✗', n, '\n   ', e.stack.split('\n').slice(0, 3).join('\n    ')); process.exitCode = 1; }
  finally { for (const w of openWindows) w.close(); openWindows.clear(); }
};

async function open(query, store, voices, contentMode = 'fixture', env = {}) {
  const dom = new JSDOM(stripped, { url: 'http://localhost/repoX/' + (query || ''), runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window; w.__errors = [];
  openWindows.add(w);
  w.HTMLCanvasElement.prototype.getContext = () => null;
  w.addEventListener('error', (e) => w.__errors.push(e.message));
  if (store) for (const [k, v] of Object.entries(store)) w.localStorage.setItem(k, v);
  w.fetch = async (u) => {
    let file = u.split('?')[0];
    if (file.startsWith('data/')) {
      if (contentMode === 'empty') return { status: 404, ok: false };
      if (contentMode === 'fixture') file = 'tools/fixtures/quiz/' + file.slice(5);
    }
    const p = path.join(ROOT, file);
    return fs.existsSync(p) ? { status: 200, ok: true, json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) } : { status: 404, ok: false };
  };
  const st = w.document.createElement('style'); st.textContent = fs.readFileSync(path.join(ROOT, 'css/theme.css'), 'utf8') + fs.readFileSync(path.join(ROOT, 'css/app.css'), 'utf8'); w.document.head.appendChild(st);
  if (env.ua) Object.defineProperty(w.navigator, 'userAgent', { value: env.ua });
  if (env.sw) env.sw(w);
  w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
  w.__spoken = [];
  if (voices !== null) {
    class U { constructor(t) { this.text = t; } }
    w.SpeechSynthesisUtterance = U;
    w.speechSynthesis = { getVoices: () => voices || [{ name: 'Male Guy', lang: 'en-GB', voiceURI: 'guy' }, { name: 'Microsoft Zira', lang: 'en-US', voiceURI: 'zira' }, { name: 'Google UK English Female', lang: 'en-GB', voiceURI: 'Google UK English Female' }], speak: (u) => { w.__spoken.push(u); setTimeout(() => u.onend && u.onend(), 5); }, cancel() {}, addEventListener() {} };
  }
  await new Promise((r) => (w.document.readyState === 'complete' ? r() : w.addEventListener('load', r)));
  for (const s of scripts) { try { w.eval(fs.readFileSync(path.join(ROOT, s), 'utf8')); } catch (e) { throw new Error(s + ': ' + e.message); } }
  await w.QDU.boot(); if (!w.__retry) w.QDU.App.site.retryWrong = false; await sleep(20);
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const key = (k, o) => { const e = new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o)); w.document.dispatchEvent(e); return e; };
  const keyup = (k) => w.document.dispatchEvent(new w.KeyboardEvent('keyup', { key: k, bubbles: true }));
  const click = (el) => { assert.ok(el, 'element to click not found'); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); };
  const act = (name, sel) => click($(`[data-act="${name}"]${sel || ''}`));
  const counter = () => ($('.quiz-meta span') || {}).textContent;
  const storeDump = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); if (k === 'qdu-insta' && !w.__keepInsta) continue; o[k] = w.localStorage.getItem(k); } return o; };
  const state = () => w.QDU.App.state;
  return { w, $, $$, key, keyup, click, act, counter, storeDump, state, sleep };
}

const CHROME = 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', WV = CHROME.replace('K)', 'K; wv)');
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', TGIOS = SAFARI.replace(/ Version.*/, ' Mobile/15E148');
const support = (o = {}) => (w) => { // a working Cache and service worker; o.fail = part of a file name that does not download
  const m = (w.__cache = new Map()); w.Response = class { constructor(b) { this.b = b; } };
  w.caches = { open: async () => ({ match: async (k) => m.get(k), put: async (k, r) => { m.set(k, r); } }) };
  const reg = {}; Object.defineProperty(w.navigator, 'serviceWorker', { value: { register: async () => (w.__reg = reg), ready: Promise.resolve(reg), getRegistration: async () => w.__reg } });
  const f = w.fetch; w.fetch = async (u) => { if (o.fail && u.includes(o.fail)) throw new Error('offline'); if (/^https:/.test(u)) throw new Error('no fonts here'); const r = await f(u.replace('http://localhost/repoX/', '') || 'index.html'); return r.ok ? r : { status: 404, ok: false }; };
};
const step = (p) => p.$('.off-step.on .off-n').textContent, press = (p, a) => p.click(p.$(`[data-off="${a}"]`));
(async () => {
  await t('inside Telegram: the first step sends to the browser, nothing is downloaded', async () => {
    for (const [ua, href] of [[WV, 'intent://localhost/repoX/?offline=1#Intent;scheme=https;package=com.android.chrome;end'], [TGIOS, 'x-safari-http://localhost/repoX/?offline=1']]) {
      const p = await open('', null, null, 'production', { ua, sw: support() }); p.click(p.$('#offlineBtn')); assert.strictEqual(step(p), '1'); assert.strictEqual(p.$('.off a').getAttribute('href'), href); assert.ok(!p.$('[data-off="get"]')); assert.strictEqual(p.w.__cache.size, 0); press(p, 'close'); assert.ok(!p.$('.off')); assert.deepStrictEqual(p.w.__errors, []);
    }
  });
  await t('the link from Telegram opens the window by itself; download, install, ready; saved after a refresh', async () => {
    const p = await open('?offline=1', null, null, 'production', { ua: CHROME, sw: support() }); await sleep(20); assert.strictEqual(step(p), '2'); assert.strictEqual(p.w.location.search, '');
    press(p, 'tg'); assert.strictEqual(step(p), '1'); press(p, 'back'); assert.strictEqual(step(p), '2');
    press(p, 'get'); await sleep(200); assert.strictEqual(step(p), '3'); const k = [...p.w.__cache.keys()].map((x) => x.replace('http://localhost/repoX/', ''));
    for (const f of ['', 'site.config.json', 'manifest.webmanifest', 'data/questions.json', 'data/enrichment.json', '__ready', 'css/theme.css', 'css/offline.css']) assert.ok(k.includes(f), f); assert.ok(k.every((x) => !x.includes('?')));
    const e = new p.w.Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => {}; e.userChoice = Promise.resolve({ outcome: 'accepted' }); p.w.dispatchEvent(e); assert.ok(e.defaultPrevented); press(p, 'install'); await sleep(20);
    assert.ok(!p.$('.off-step.on')); assert.strictEqual(p.$$('.off-step.ok').length, 3); assert.ok(p.$('#offlineBtn.ready')); assert.deepStrictEqual(p.w.__errors, []);
  });
  await t('iPhone: its own instructions; a failed download says so and can be repeated', async () => {
    const o = { fail: 'questions.json' }, p = await open('', null, null, 'production', { ua: SAFARI, sw: support(o) }); p.click(p.$('#offlineBtn')); press(p, 'get'); await sleep(200); assert.strictEqual(step(p), '2'); assert.ok(p.$('.off-err')); assert.ok(!p.w.__cache.has('http://localhost/repoX/__ready'));
    o.fail = ''; press(p, 'get'); await sleep(200); assert.strictEqual(step(p), '3'); assert.strictEqual(p.$$('.off-step ol li').length, 3); press(p, 'added'); assert.ok(!p.$('.off-step.on')); assert.deepStrictEqual(p.w.__errors, []);
  });
  await t('opened from its icon: downloads by itself', async () => {
    const p = await open('', null, null, 'production', { ua: SAFARI, sw: (w) => { support()(w); Object.defineProperty(w.navigator, 'standalone', { value: true }); } }); await sleep(250); assert.ok(p.$('#offlineBtn.ready')); assert.ok(p.$('#toasts').textContent.includes('جاهزة')); assert.ok(!p.$('.off'));
  });
  console.log(pass + ' passed');
})();
