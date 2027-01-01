// The two section cards on the home page.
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

async function open(query, store, voices, contentMode = 'fixture') {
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

const cards = (p) => p.$$('.lecture-card').map((x) => x.dataset.id), to = async (p, h) => { p.w.location.hash = h; await sleep(30); };
const load = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')), L = load('lectures.json'), Q = load('questions.json');
const names = [...new Set(L.map((l) => l.section))], ids = names.map((n) => L.filter((l) => l.section === n).map((l) => l.id)), count = (a) => Q.filter((q) => a.includes(q.lectureId)).length;
(async () => {
  await t('home shows one card per section and no lectures; each opens its own lectures; back returns', async () => {
    const p = await open('', null, null, 'production'); assert.strictEqual(names.length, 2); assert.deepStrictEqual(p.$$('.sec-card h3').map((x) => x.textContent), names); assert.deepStrictEqual(cards(p), []);
    assert.deepStrictEqual(p.$$('.sec-card p').map((x) => x.textContent), ids.map((a) => count(a) + ' سؤال'));
    for (let i = 0; i < 2; i++) {
      assert.strictEqual(p.$$('.sec-card')[i].getAttribute('href'), '#/s/' + (i + 1)); await to(p, '#/s/' + (i + 1)); assert.deepStrictEqual(cards(p), ids[i]); assert.strictEqual(p.$('.sec-bar h2').textContent, names[i]); assert.ok(!p.$('.sec-card'));
      assert.deepStrictEqual(p.$$('.lecture-meta').map((x) => x.textContent), ids[i].map((x) => count([x]) + ' سؤال'));
      assert.strictEqual(p.$('.sec-bar a').getAttribute('href'), '#/'); await to(p, '#/'); assert.strictEqual(p.$$('.sec-card').length, 2);
    }
    await to(p, '#/s/9'); assert.strictEqual(p.$$('.sec-card').length, 2); assert.deepStrictEqual(p.w.__errors, []);
  });
  await t('leaving a quiz returns to its section, then home stays home', async () => {
    const p = await open('#/s/2', null, null, 'production'); p.click(p.$('.lecture-card')); await sleep(30); assert.ok(p.w.location.hash.startsWith('#/quiz/')); p.act('qExit'); await sleep(40);
    assert.strictEqual(p.w.location.hash, '#/s/2'); assert.deepStrictEqual(cards(p), ids[1]); await to(p, '#/'); assert.strictEqual(p.$$('.sec-card').length, 2);
    await to(p, '#/s/1'); p.click(p.$('.lecture-card')); await sleep(30); await to(p, '#/history'); await to(p, '#/'); assert.strictEqual(p.$$('.sec-card').length, 2); assert.deepStrictEqual(p.w.__errors, []);
  });
  await t('finished quiz: the way home from the result is the section; the card shows the progress', async () => {
    const p = await open('#/s/2', null, null, 'production'), n = count([ids[1][0]]); p.click(p.$('.lecture-card')); await sleep(30);
    for (let i = 0; i < n; i++) { p.click(p.$$('.option-btn')[0]); await sleep(750); if (p.w.location.hash.startsWith('#/quiz')) p.act('qNext'); await sleep(20); }
    assert.ok(p.w.location.hash.startsWith('#/results/'), p.w.location.hash); await to(p, '#/'); assert.strictEqual(p.w.location.hash, '#/s/2'); await to(p, '#/');
    assert.ok(p.$$('.sec-prog')[1].textContent.includes(`حليت ${n} من ${count(ids[1])}`)); assert.ok(p.$$('.sec-prog')[0].textContent.includes('حليت 0 من')); assert.deepStrictEqual(p.w.__errors, []);
  });
  await t('the word for the discussion part (a note of the author) appears nowhere', async () => {
    for (const f of ['data/questions.json', 'data/enrichment.json', 'data/lectures.json', 'js/quiz.js']) assert.ok(!fs.readFileSync(path.join(ROOT, f), 'utf8').includes('مناقشة'), f); assert.ok(Q.every((q) => !('tag' in q)));
  });
  console.log(pass + ' passed');
})();
