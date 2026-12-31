/* «المنصة بدون إنترنت»: a button on the home page and a window with three steps:
   1 leave the Telegram browser, 2 download the platform, 3 add it to the home screen. The saved copy is served by sw.js. */
(function (g) {
  const QDU = g.QDU, doc = document, nav = navigator, $ = (s) => doc.querySelector(s), App = () => QDU.App;
  const UA = nav.userAgent, android = /Android/i.test(UA), ios = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && nav.maxTouchPoints > 1);
  const BASE = new URL('./', location.href.split(/[?#]/)[0]), CACHE = 'qdu-offline::' + BASE.pathname, MARK = BASE.href + '__ready', LINK = BASE.href + '?offline=1';
  const able = 'serviceWorker' in nav && 'caches' in g;
  const standalone = !!nav.standalone || !!(g.matchMedia && g.matchMedia('(display-mode: standalone)').matches);
  // Telegram and the other apps open links in a browser of their own, which does not keep the platform
  const telegram = !!(g.TelegramWebview || g.TelegramWebviewProxy || g.TelegramWebviewProxyProto) || /Telegram/i.test(UA);
  const inApp = !standalone && (telegram || /Instagram|FBAN|FBAV|Snapchat|TikTok|musical_ly/i.test(UA) || (android && /; wv\)/.test(UA)) || (ios && !/Safari\//.test(UA)) || !able);
  const flag = (k, v) => { try { if (v) localStorage.setItem(k + BASE.pathname, v); return localStorage.getItem(k + BASE.pathname); } catch (e) { return null; } };
  const st = { ready: false, added: standalone || flag('qdu-added::') === '1', busy: false, pct: 0, err: '', help: false };
  let ask = null, box = null, back = null; // ask: the browser's own install window
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = { down: I('<path d="M12 4v11M7.500 11l4.500 4.500L16.500 11M5 20h14"/>'), ok: I('<path d="M5 12.500l4.500 4.500L19 7.500"/>'), x: I('<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>'),
    share: I('<path d="M12 15V3.500M8 7l4-3.500L16 7M8 10.500H6V20h12v-9.500h-2"/>'), dots: I('<path d="M12 5.500v.01M12 12v.01M12 18.500v.01" stroke-width="3.400"/>') };

  /* ---------- download ---------- */
  const isReady = async () => { if (!able) return false; try { return !!(await (await caches.open(CACHE)).match(MARK)) && !!(await nav.serviceWorker.getRegistration(BASE.href)); } catch (e) { return false; } };
  const get = async (url) => { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(url + ' ' + r.status); return r; };
  async function fontFiles(cache) { // Arabic and Latin only
    const l = $('link[href*="fonts.googleapis.com"]'); if (!l) return [];
    try {
      const r = await get(l.href), css = await r.clone().text(); await cache.put(l.href, r);
      const parts = css.split('/*').filter((p) => /^\s*(arabic|latin)\s*\*\//.test(p)).join('');
      return [...new Set([...parts.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]))];
    } catch (e) { return []; }
  }
  async function download(onStep) {
    const cache = await caches.open(CACHE), data = App().site.dataPath.replace(/\/?$/, '/');
    const subject = await (await get(data + 'subject.json')).json(), extra = subject.enrichmentFiles && subject.enrichmentFiles.length ? subject.enrichmentFiles : ['enrichment.json'];
    const own = [...doc.querySelectorAll('script[src], link[rel="stylesheet"], link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')].map((x) => new URL(x.getAttribute('src') || x.getAttribute('href'), BASE)).filter((u) => u.origin === BASE.origin).map((u) => u.href);
    const files = [...new Set([BASE.href, 'site.config.json', ...['subject.json', 'lectures.json', 'questions.json', ...extra].map((f) => data + f), ...own].map((f) => new URL(f, BASE).href))];
    const fonts = await fontFiles(cache), jobs = [...files.map((u) => [u, true]), ...fonts.map((u) => [u, false])]; let done = 0;
    await Promise.all(Array.from({ length: 5 }, async () => {
      while (jobs.length) {
        const [u, must] = jobs.shift();
        try { await cache.put(must ? u.split('?')[0] : u, await get(u)); } catch (e) { if (must) { jobs.length = 0; throw e; } } // a missing font never stops it
        onStep(++done / (files.length + fonts.length));
      }
    }));
    await nav.serviceWorker.register('sw.js', { scope: './' });
    await Promise.race([nav.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 15000))]);
    if (nav.storage && nav.storage.persist) nav.storage.persist().catch(() => {});
    await cache.put(MARK, new Response(String(Date.now())));
  }
  async function start(quiet) {
    if (st.busy || !able) return; Object.assign(st, { busy: true, pct: 0, err: '' }); draw();
    try {
      await download((p) => { st.pct = Math.round(p * 100); const b = box && box.querySelector('.off-bar i'); if (b) { b.style.width = st.pct + '%'; box.querySelector('.off-pct').textContent = st.pct + '%'; } });
      st.ready = true; flag('qdu-saved::', '1');
      if (quiet) App().toast('المنصة صارت جاهزة بدون إنترنت', 'good', 4000);
    } catch (e) { console.warn('[QDU] offline download:', e); st.err = 'ما كمل التنزيل. تأكد من الإنترنت وحاول مرة ثانية.'; }
    st.busy = false; draw();
  }

  /* ---------- window ---------- */
  const btn = (act, label, cls) => `<button type="button" class="dlg-btn ${cls || 'primary'}" data-off="${act}"><span>${label}</span></button>`;
  const browser = ios ? 'سفاري' : android ? 'كروم' : 'المتصفح';
  function leave() {
    const url = android ? `intent://${BASE.host}${BASE.pathname}?offline=1#Intent;scheme=https;package=com.android.chrome;end` : ios ? 'x-safari-' + LINK : LINK;
    return `<p>${telegram || !inApp ? 'متصفح التليگرام' : 'هذا المتصفح'} ما يحفظ المنصة بجهازك، فلازم تفتحها بـ${browser} أول.</p>
      ${android || ios ? `<a class="dlg-btn primary" href="${url}"><span>افتحها بـ${browser}</span></a>` : ''}${btn('copy', 'انسخ الرابط', 'soft')}
      <p class="off-note">إذا ما انفتحت، ${ios ? 'انسخ الرابط والصقه بسفاري.' : android ? 'اضغط النقاط الثلاث فوق واختار «فتح في Chrome»، أو انسخ الرابط والصقه بكروم.' : 'انسخ الرابط والصقه بكروم.'}</p>`;
  }
  function add() {
    if (ask) return `<p>حتى تفتحها من أيقونة مثل أي تطبيق.</p>${btn('install', 'أضفها للشاشة الرئيسية')}`;
    const how = ios ? [`اضغط زر المشاركة <b class="off-key">${IC.share}</b>`, 'اختار «إضافة إلى الشاشة الرئيسية» <bdi>Add to Home Screen</bdi>', 'اضغط «إضافة»']
      : android ? [`اضغط النقاط الثلاث <b class="off-key">${IC.dots}</b> فوق`, 'اختار «إضافة إلى الشاشة الرئيسية»', 'اضغط «تثبيت» أو «إضافة»'] : ['افتح قائمة المتصفح', 'اختار تثبيت الصفحة كتطبيق'];
    return `<ol>${how.map((h) => `<li>${h}</li>`).join('')}</ol>${ios ? '<p class="off-note"><b>مهم:</b> بعد ما تضيفها، افتحها من الأيقونة مرة وحدة والإنترنت شغال، وانتظر رسالة «جاهزة». التقدم بالأيقونة يبدي من جديد.</p>' : ''}${btn('added', 'ضفتها')}`;
  }
  function draw() {
    const b = $('#offlineBtn'); if (b) { b.classList.toggle('ready', st.ready); b.innerHTML = (st.ready ? IC.ok : IC.down) + '<span>بدون إنترنت</span>'; }
    if (!box) return;
    const cur = inApp || st.help ? 1 : !st.ready ? 2 : !st.added ? 3 : 4;
    const step = (n, title, done, body) => `<li class="off-step ${cur === n ? 'on' : n < cur ? 'ok' : ''}"${cur === n ? ' aria-current="step"' : ''}><span class="off-n">${n < cur ? IC.ok : n}</span><div><h4>${n < cur ? done : title}</h4>${cur === n ? body : ''}</div></li>`;
    box.innerHTML = `<button type="button" class="dlg-x" data-off="close" aria-label="إغلاق">${IC.x}</button><span class="dlg-ico">${cur === 4 ? IC.ok : IC.down}</span>
      <h3 id="offTitle">${cur === 4 ? 'المنصة جاهزة بدون إنترنت' : 'المنصة بدون إنترنت'}</h3><p>${cur === 4 ? 'افتحها من الأيقونة واختبر بأي وقت. والأسئلة الجديدة توصلك من يكون عندك إنترنت.' : 'ثلاث خطوات مرة وحدة، وبعدها تختبر حتى لو ما عندك إنترنت.'}</p>
      <ol class="off-steps">${step(1, 'افتحها بـ' + browser, 'مفتوحة بالمتصفح', leave())}
      ${step(2, 'نزّل المنصة بجهازك', 'نزلت بجهازك', st.busy ? `<div class="off-load"><span>جاي تنزل، لا تطلع من الصفحة</span><b class="off-pct">${st.pct}%</b></div><div class="dlg-bar off-bar"><i style="width:${st.pct}%"></i></div>` : `<p>الأسئلة والشرح والترجمة كلها تنحفظ عندك.</p>${st.err ? `<p class="off-err" role="alert">${st.err}</p>` : ''}${btn('get', st.err ? 'حاول مرة ثانية' : 'نزّل المنصة')}${android || ios ? btn('tg', 'فاتحها من داخل التليگرام؟', 'plain') : ''}`)}
      ${step(3, 'أضفها للشاشة الرئيسية', 'مضافة للشاشة الرئيسية', add())}</ol>${cur === 4 ? btn('close', 'تمام') : ''}${st.help && !inApp ? btn('back', 'لا، آني بـ' + browser, 'plain') : ''}`;
    const f = box.querySelector('.off-step.on .dlg-btn, :scope > .dlg-btn'); if (f) f.focus({ preventScroll: true });
  }
  async function copy() {
    try { await nav.clipboard.writeText(LINK); } catch (e) {
      const t = doc.createElement('textarea'); t.value = LINK; t.style.cssText = 'position:fixed;opacity:0'; box.append(t); t.select();
      let ok = false; try { ok = doc.execCommand('copy'); } catch (x) {} t.remove(); if (!ok) return App().toast('ما انسخ الرابط، انسخه من التليگرام', 'bad', 4000);
    }
    App().toast(`انسخ الرابط، الصقه بـ${browser}`, 'good', 4000);
  }
  const added = () => { st.added = true; flag('qdu-added::', '1'); draw(); };
  const acts = { close, copy, added, get: () => start(false), tg: () => { st.help = true; draw(); }, back: () => { st.help = false; draw(); },
    install: async () => { const a = ask; ask = null; if (!a) return draw(); a.prompt(); const r = await a.userChoice; if (r && r.outcome === 'accepted') added(); else draw(); } };
  function close() { if (!box) return; $('#modalRoot').innerHTML = ''; box = null; st.help = false; doc.removeEventListener('keydown', onKey, true); if (back && back.isConnected) back.focus({ preventScroll: true }); }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); return close(); }
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('button, a[href]')], i = f.indexOf(doc.activeElement), n = f.length; e.preventDefault(); f[(i + (e.shiftKey ? n - 1 : 1) + n) % n].focus();
  }
  function open() {
    if (box || App().modalOpen()) return; back = doc.activeElement;
    $('#modalRoot').innerHTML = `<div class="modal-back dlg-back ${$('#app').classList.contains('dark-mode') ? 'dark' : ''}" role="dialog" aria-modal="true" aria-labelledby="offTitle"><div class="modal dlg off"></div></div>`;
    const wrap = $('#modalRoot').firstChild; box = wrap.firstChild;
    wrap.addEventListener('click', (e) => { const b = e.target.closest('[data-off]'); if (b) acts[b.dataset.off](); else if (e.target === wrap) close(); });
    doc.addEventListener('keydown', onKey, true); draw();
  }

  g.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; draw(); });
  g.addEventListener('appinstalled', added);
  const b = doc.createElement('button'); b.type = 'button'; b.id = 'offlineBtn'; b.className = 'offline-btn'; b.title = 'المنصة بدون إنترنت'; b.addEventListener('click', open);
  $('.top-controls').append(b); draw();
  const wait = new MutationObserver(async () => { // the first drawn page: the content is here
    if (!App().content) return; wait.disconnect(); st.ready = await isReady(); draw();
    if (/[?&]offline=1/.test(location.search)) { history.replaceState(null, '', BASE.href + location.hash); open(); }
    else if (!st.ready && !inApp && nav.onLine !== false && (standalone || flag('qdu-saved::') === '1')) start(true); // the icon has its own storage on iPhone
  });
  wait.observe($('#view'), { childList: true });
})(window);
