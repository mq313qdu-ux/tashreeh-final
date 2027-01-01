/* Home page with two big cards (theory and practical, or the main and the additional questions). Each opens its own page of lectures: #/s/1, #/s/2.
   Used by app.js when a subject has more than one section. */
(function (g) {
  const QDU = g.QDU, esc = QDU.util.esc, App = () => QDU.App;
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const BOOK = I('<path d="M12 6.500C10 5 7 4.500 3.500 4.500V18c3.500 0 6.500.500 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zM12 6.500V20"/>');
  const PROBE = I('<path d="M9 2.500h6v4.500l2 2.500v2.500H7V9.500L9 7z"/><path d="M8.500 15.200c2 1.300 5 1.300 7 0M6.500 17.900c3.200 2.200 7.800 2.200 11 0M4.500 20.500c4.400 2.900 10.600 2.900 15 0"/>');
  const MORE = I('<path d="M12 3l9 4.800-9 4.800-9-4.800z"/><path d="M3 12.300l9 4.800 2.200-1.200M3 16.500l9 4.800 1.500-.8M18.500 14v6M15.500 17h6"/>');
  const GO = I('<path stroke-width="2.4" d="M19 12H5M11 6l-6 6 6 6"/>'), BACK = I('<path stroke-width="2.4" d="M5 12h14M13 6l6 6-6 6"/>');
  const look = (name, i) => (/عملي/.test(name) ? { cls: 'lab', ico: PROBE } : { cls: i % 2 ? 'lab' : '', ico: /إضافي/.test(name) ? MORE : BOOK });
  let from = null; // the lecture whose quiz or result was on screen last: leaving it returns to its section
  const Sections = (QDU.Sections = {
    seen: (lectureId) => { from = lectureId || null; },
    page(strip, groups) { // groups: [{name, ids, cards}]
      const back = from; from = null;
      let n = Number((/^#\/s\/(\d+)$/.exec(location.hash) || [])[1]) || 0;
      if (!n && back) { n = groups.findIndex((x) => x.ids.includes(back)) + 1; if (n) history.replaceState(null, '', '#/s/' + n); }
      const s = groups[n - 1];
      if (s) {
        const k = look(s.name, n - 1);
        return `<div class="sec-bar ${k.cls}"><span class="sec-ico">${k.ico}</span><h2>${esc(s.name)}</h2><a class="sec-btn" href="#/">${BACK}<span>ارجع للأقسام</span></a></div><div class="lecture-grid sec-in">${s.cards.join('')}</div>`;
      }
      const st = App().state, c = App().content;
      return `${strip}<div class="section-head"><h2>📚 أقسام المادة</h2></div><div class="sec-grid">${groups.map((x, i) => {
        const k = look(x.name, i), qs = x.ids.flatMap((id) => c.byLecture.get(id) || []), done = qs.filter((q) => st.latest[q.id]).length, pct = qs.length ? Math.round((done / qs.length) * 100) : 0;
        return `<a class="sec-card ${k.cls}" href="#/s/${i + 1}"><span class="sec-ico">${k.ico}</span><h3>${esc(x.name)}</h3><p>${qs.length} سؤال</p>
          <span class="sec-prog"><span>حليت ${done} من ${qs.length}</span><b>${pct}%</b></span><span class="sec-track"><i style="width:${pct}%"></i></span>
          <span class="sec-btn"><span>افتح المحاضرات</span>${GO}</span></a>`;
      }).join('')}</div>`;
    }
  });
})(window);
