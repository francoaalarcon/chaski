// Interfaz de Chaski. Todo el texto de chats se inserta con textContent (son datos, nunca HTML).
(() => {
  const I = window.I18N;
  const api = window.chaski;
  const $ = (id) => document.getElementById(id);
  const view = $('view');

  const S = { snap: null, stats: { messages: 0, files: 0, bytes: 0, chats: 0 }, messages: [], files: new Map(), backlog: { active: false, received: 0 }, history: null,
    state: { phase: 'starting' }, qr: null, lang: 'en', theme: 'auto', accepted: localStorage.getItem('risk-ok') === '1', demo: false,
    update: null, page: 'panel', cfg: null, settingsOpen: false, form: null, msg: null };

  // ---------- i18n ----------
  const pickLang = () => {
    const saved = localStorage.getItem('lang'); if (saved && I[saved]) return saved;
    const nav = (navigator.language || 'en'); if (I[nav]) return nav;
    const base = nav.split('-')[0]; return I[base] ? base : (base === 'pt' ? 'pt-BR' : 'en');
  };
  const t = (k, v) => { let s = (I[S.lang] && I[S.lang][k]) || I.en[k] || k; if (v) for (const [a, b] of Object.entries(v)) s = s.replace(`{${a}}`, b); return s; };
  const nf = () => new Intl.NumberFormat(S.lang);
  const fmtBytes = (b) => {
    const u = [['gigabyte', 1e9], ['megabyte', 1e6], ['kilobyte', 1e3]];
    for (const [unit, size] of u) if (b >= size) return new Intl.NumberFormat(S.lang, { style: 'unit', unit, maximumFractionDigits: 1 }).format(b / size);
    return new Intl.NumberFormat(S.lang, { style: 'unit', unit: 'byte' }).format(b);
  };
  const fmtTime = (ts) => new Intl.DateTimeFormat(S.lang, { hour: '2-digit', minute: '2-digit' }).format(new Date(ts * 1000));
  const fmtDate = (ts) => new Intl.DateTimeFormat(S.lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ts * 1000));

  // ---------- helpers DOM ----------
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function ticks(n = 28) { const w = el('div', 'ticks'); w.setAttribute('aria-hidden', 'true'); for (let i = 0; i < n; i++) { const x = el('i'); x.style.setProperty('--i', i); w.append(x); } return w; }
  function card(title, cls = '') { const c = el('section', `card ${cls}`); if (title) c.append(el('h2', '', title)); return c; }

  // ---------- chrome ----------
  function renderChrome() {
    const d = I.meta[S.lang].dir;
    document.documentElement.lang = S.lang; document.documentElement.dir = d;
    if (S.theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = S.theme;
    const ph = S.state.phase;
    $('status').dataset.phase = ph; $('status-text').textContent = t(`state.${ph}`);
    $('lbl-lang').textContent = t('ui.language'); $('lbl-theme').textContent = t('ui.theme'); $('sel-lang').title = t('ui.language'); $('sel-theme').title = t('ui.theme');
    $('btn-folder').textContent = t('btn.folder'); $('btn-settings').textContent = t('btn.settings'); $('btn-settings').hidden = !!(S.cfg && S.cfg.needsSetup); $('foot-privacy').textContent = t('foot.privacy');
    const bd = $('badge-demo'); bd.hidden = !S.demo; bd.textContent = t('badge.demo');
    const bf = $('badge-draft'); bf.hidden = !I.DRAFT.includes(S.lang); bf.textContent = t('badge.draft');
    const up = $('btn-update'); up.hidden = !S.update; if (S.update) up.textContent = t('update.available', { v: S.update });
    const nv = $('nav'); nv.hidden = !!(S.cfg && S.cfg.needsSetup);
    nv.replaceChildren(...['panel', 'chats', 'files'].map((p) => {
      const b = el('button', `btn${S.page === p && !S.settingsOpen ? ' on' : ''}`, t(`nav.${p}`)); b.type = 'button';
      b.addEventListener('click', () => { S.page = p; S.settingsOpen = false; view.replaceChildren(); schedule(); }); return b;
    }));
    const th = $('sel-theme'); th.replaceChildren(...['auto', 'light', 'dark'].map((v) => { const o = el('option', '', t(`theme.${v}`)); o.value = v; o.selected = v === S.theme; return o; }));
  }

  // ---------- pantallas ----------
  function quipu() {
    const ns = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('class', 'quipu'); svg.setAttribute('viewBox', '0 0 320 150'); svg.setAttribute('aria-hidden', 'true');
    const cord = document.createElementNS(ns, 'path'); cord.setAttribute('d', 'M6 14 H314'); svg.append(cord);
    const hs = [110, 70, 128, 90, 118, 60, 100, 124, 80, 112, 96];
    hs.forEach((h, i) => {
      const x = 22 + i * 27; const p = document.createElementNS(ns, 'path'); p.setAttribute('d', `M${x} 14 V${14 + h}`); svg.append(p);
      [0.35, 0.7].forEach((r) => { if (i % 2 === 0 || r > 0.5) { const c = document.createElementNS(ns, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', 14 + h * r); c.setAttribute('r', 4.5); svg.append(c); } });
    });
    return svg;
  }

  function renderLink() {
    const wrap = el('div', 'link');
    const hero = el('section', 'card hero');
    hero.append(el('h1', '', t('link.title')), el('p', '', t('link.lead')));
    const ol = el('ol'); ['link.s1', 'link.s2', 'link.s3'].forEach((k) => ol.append(el('li', '', t(k)))); hero.append(ol, quipu());
    const qrc = el('section', 'card qr-card');
    const risk = el('div', 'risk'); risk.append(el('b', '', t('link.risk.title')), document.createTextNode(t('link.risk')));
    const lab = el('label', 'check'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = S.accepted;
    cb.addEventListener('change', () => { S.accepted = cb.checked; localStorage.setItem('risk-ok', cb.checked ? '1' : '0'); renderMain(); });
    lab.append(cb, el('span', '', t('link.accept')));
    const qr = el('div', 'qr');
    if (!S.accepted) { qr.classList.add('gated'); qr.textContent = t('link.gate'); }
    else if (S.qr) { const img = el('img'); img.src = S.qr; img.alt = t('link.s3'); qr.append(img); }
    else { qr.classList.add('gated'); qr.textContent = t('link.waiting'); }
    qrc.append(risk, lab, qr);
    wrap.append(hero, qrc); return wrap;
  }

  function messageCard(titleKey, bodyKey) { const c = el('section', 'card msgcard'); c.append(el('h1', '', t(titleKey)), el('p', '', t(bodyKey))); return c; }

  function kpis() {
    const w = el('div', 'kpis');
    [['kpi.messages', nf().format(S.stats.messages)], ['kpi.files', nf().format(S.stats.files)], ['kpi.chats', nf().format(S.stats.chats)], ['kpi.size', fmtBytes(S.stats.bytes)]]
      .forEach(([k, v]) => { const c = el('div', 'kpi'); c.append(el('div', 'n', v), el('div', 'l', t(k))); w.append(c); });
    return w;
  }

  function backlogCard() {
    const b = S.backlog; const c = card(t('backlog.title'), 'hero');
    const mode = b.active ? 'active' : (b.received > 0 ? 'done' : 'idle'); c.classList.add(mode);
    c.append(el('div', 'big', mode === 'idle' ? t('backlog.idle') : t('backlog.count', { n: nf().format(b.received) })));
    c.append(el('p', '', mode === 'active' ? t('backlog.active') : (mode === 'done' ? t('backlog.done') : '')));
    c.append(ticks());
    if (S.state.offlineSince) c.append(el('p', 'note', t('backlog.since', { date: fmtDate(S.state.offlineSince) })));
    c.append(el('p', 'note', t('backlog.note')));
    return c;
  }

  function historyCard() {
    const h = S.history; if (!h || h.done || h.progress == null) return null;
    const c = card(t('history.title')); const pct = Math.round(h.progress);
    c.append(el('div', '', t('history.pct', { n: nf().format(pct) })));
    const bar = el('div', 'bar'); const f = el('span'); f.style.inlineSize = `${Math.min(100, pct)}%`; bar.append(f); c.append(bar); return c;
  }

  function feedCard() {
    const c = card(t('feed.title')); const ul = el('ul', 'feed'); ul.id = 'feed';
    if (!S.messages.length) ul.append(el('li', 'empty', t('feed.empty')));
    for (const m of S.messages.slice(0, 60)) {
      const li = el('li', `row${m.backlog ? ' is-backlog' : ''}`);
      li.append(el('div', 'av', (m.chat || '?').trim().charAt(0).toUpperCase()));
      const mid = el('div'); const tt = el('div', 't', m.chat || '');
      tt.append(el('span', 'chip', t(m.isGroup ? 'feed.group' : 'feed.private')));
      if (m.backlog) tt.append(el('span', 'chip clay', t('feed.backlog')));
      const body = m.kind && m.kind !== 'text' ? `[${t(`kind.${I.en[`kind.${m.kind}`] ? m.kind : 'other'}`)}] ${m.text || ''}` : (m.text || '');
      const sub = el('div', 's', `${m.isGroup && m.sender ? m.sender + ': ' : ''}${body}`); sub.dir = 'auto'; // cada mensaje con la dirección de su idioma
      mid.append(tt, sub);
      li.append(mid, el('div', 'm', fmtTime(m.ts)));
      ul.append(li);
    }
    c.append(ul); return c;
  }

  function gauge(done, total) {
    const ns = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('class', 'gauge'); svg.setAttribute('viewBox', '0 0 120 70'); svg.setAttribute('aria-hidden', 'true');
    const d = 'M10 62 A50 50 0 0 1 110 62';
    const bg = document.createElementNS(ns, 'path'); bg.setAttribute('d', d); bg.setAttribute('class', 'g-bg'); bg.setAttribute('pathLength', '100');
    const fg = document.createElementNS(ns, 'path'); fg.setAttribute('d', d); fg.setAttribute('class', 'g-fg'); fg.setAttribute('pathLength', '100');
    const frac = total ? done / total : 0; fg.setAttribute('stroke-dasharray', '3 3'); fg.style.clipPath = `inset(0 ${100 - frac * 100}% 0 0)`;
    const tx = document.createElementNS(ns, 'text'); tx.setAttribute('x', '60'); tx.setAttribute('y', '60'); tx.textContent = nf().format(done);
    svg.append(bg, fg, tx); return svg;
  }

  function filesCard() {
    const c = card(t('files.title')); const list = [...S.files.values()].reverse();
    const done = list.filter((f) => f.status === 'done').length;
    const gw = el('div', 'gauge-wrap'); gw.append(gauge(done, Math.max(list.length, 1)), el('div', 'l', `${nf().format(done)} / ${nf().format(list.length)}`)); c.append(gw);
    const ul = el('ul', 'files');
    if (!list.length) ul.append(el('li', 'empty', t('files.empty')));
    for (const f of list.slice(0, 40)) {
      const li = el('li', 'row'); li.append(el('div', 'av', t(`kind.${I.en[`kind.${f.kind}`] ? f.kind : 'other'}`).charAt(0)));
      const mid = el('div'); mid.append(el('div', 't', f.name || ''), el('div', 's', `${f.chat || ''} · ${fmtBytes(f.size || 0)}`)); li.append(mid, el('div', `m st-${f.status}`, t(`file.${f.status}`)));
      ul.append(li);
    }
    c.append(ul); return c;
  }

  function renderPanel() {
    const w = el('div'); w.append(kpis());
    const g = el('div', 'grid'); const left = el('div', 'col'); left.append(backlogCard()); const h = historyCard(); if (h) left.append(h); left.append(filesCard());
    const right = el('div', 'col'); right.append(feedCard()); g.append(left, right); w.append(g); return w;
  }

  // ---------- ajustes / asistente de primera vez ----------
  function openSettings() {
    S.form = { dataDir: S.snap.dataDir, synced: S.cfg.synced, maxFileMb: S.cfg.maxFileMb, retentionDays: S.cfg.retentionDays, autostart: S.cfg.autostart, agentSkill: S.cfg.agentSkill, checkUpdates: S.cfg.checkUpdates, saving: false };
    S.msg = null; S.settingsOpen = true; schedule();
  }
  async function pickFolder() { const p = await api.pickFolder(); if (p) { S.form.dataDir = p.path; S.form.synced = p.synced; S.msg = null; schedule(); } }
  async function saveForm() {
    const f = S.form; if (f.saving) return; f.saving = true; S.msg = null;
    const r = await api.saveSettings({ dataDir: f.dataDir, autostart: f.autostart, agentSkill: f.agentSkill, checkUpdates: f.checkUpdates, maxFileMb: f.maxFileMb, retentionDays: f.retentionDays });
    f.saving = false;
    if (!r.ok && r.code === 'cancelled') S.msg = null;
    else if (!r.ok) S.msg = { err: true, text: t(`set.err.${I.en[`set.err.${r.code}`] ? r.code : 'failed'}`) };
    else if (r.restart) S.msg = { text: t('set.restart') };
    else { S.cfg.autostart = f.autostart; S.cfg.agentSkill = f.agentSkill; S.cfg.checkUpdates = f.checkUpdates; S.cfg.maxFileMb = f.maxFileMb; S.cfg.retentionDays = f.retentionDays; S.msg = { text: t('set.saved') }; }
    schedule();
  }

  function setCheck(label, hint, key) {
    const row = el('div', 'set-row'); const lab = el('label', 'check'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!S.form[key];
    cb.addEventListener('change', () => { S.form[key] = cb.checked; });
    lab.append(cb, el('span', '', t(label))); row.append(lab, el('p', 'hint', t(hint))); return row;
  }

  function setSelect(label, hint, key, values, text) {
    const row = el('div', 'set-row'); row.append(el('div', 'set-label', t(label)));
    const sel = el('select'); sel.id = `set-${key}`; sel.setAttribute('aria-label', t(label));
    for (const v of values) { const o = el('option', '', text(v)); o.value = v; o.selected = v === S.form[key]; sel.append(o); }
    sel.addEventListener('change', () => { S.form[key] = Number(sel.value); });
    row.append(sel, el('p', 'hint', t(hint))); return row;
  }

  function renderSettings() {
    const setup = !!S.cfg.needsSetup; const f = S.form;
    const c = el('section', 'card settings');
    c.append(el('h1', '', t(setup ? 'set.title.setup' : 'set.title')));
    if (setup) c.append(el('p', '', t('set.lead.setup')));
    const folder = el('div', 'set-row'); folder.append(el('div', 'set-label', t('set.folder')));
    const pr = el('div', 'path'); const code = el('code', '', f.dataDir); const pick = el('button', 'btn', t('set.folder.choose')); pick.type = 'button';
    pick.addEventListener('click', pickFolder); pr.append(code, pick); folder.append(pr);
    const moving = !setup && f.dataDir !== S.snap.dataDir;
    if (moving) folder.append(el('p', 'hint', t('set.folder.move')));
    else if (f.dataDir === S.cfg.defaultDir) folder.append(el('p', 'hint', t('set.folder.default')));
    folder.append(el('p', 'hint', t('set.folder.note')));
    if (f.synced) folder.append(el('div', 'set-msg err', t('set.folder.synced')));
    c.append(folder,
      setSelect('set.maxfile', 'set.maxfile.note', 'maxFileMb', [10, 50, 100, 500, 1000], (v) => fmtBytes(v * 1e6)),
      setSelect('set.keep', 'set.keep.note', 'retentionDays', [0, 30, 90, 180, 365], (v) => (v ? t('set.keep.days', { n: nf().format(v) }) : t('set.keep.forever'))),
      setCheck('set.autostart', 'set.autostart.note', 'autostart'), setCheck('set.agents', 'set.agents.note', 'agentSkill'), setCheck('set.updates', 'set.updates.note', 'checkUpdates'));
    if (S.cfg.moveError) c.append(el('div', 'set-msg err', t('set.err.move', { e: S.cfg.moveError })));
    if (S.msg) c.append(el('div', `set-msg${S.msg.err ? ' err' : ''}`, S.msg.text));
    const act = el('div', 'set-actions');
    if (!setup) { const cancel = el('button', 'btn', t('set.cancel')); cancel.type = 'button'; cancel.addEventListener('click', () => { S.settingsOpen = false; schedule(); }); act.append(cancel); }
    const save = el('button', 'btn btn-clay', t(setup ? 'set.continue' : 'set.save')); save.type = 'button'; save.disabled = f.saving; save.addEventListener('click', saveForm); act.append(save);
    c.append(act);
    if (!setup) {
      const danger = el('div', 'set-row'); const del = el('button', 'btn btn-danger', t('set.delete')); del.type = 'button';
      del.addEventListener('click', () => api.deleteAll());
      danger.append(del, el('p', 'hint', t('set.delete.note'))); c.append(danger);
    }
    return c;
  }

  function renderMain() {
    const ph = S.state.phase; let node;
    if (S.cfg && (S.cfg.needsSetup || S.settingsOpen)) { if (!S.form) openSettings(); node = renderSettings(); view.replaceChildren(node); return; }
    if (S.page !== 'panel') { // no se redibuja con cada mensaje, para no perder lo que se está escribiendo
      const key = `${S.page}:${S.lang}`;
      if (view.firstElementChild?.dataset.key !== key) { node = window.Browse[S.page]({ t, el, api, fmtBytes, fmtDate }); node.dataset.key = key; view.replaceChildren(node); }
      return;
    }
    if (ph === 'needs-login') node = renderLink();
    else if (ph === 'locked') node = messageCard('locked.title', 'locked.body');
    else if (ph === 'logged-out') node = messageCard('out.title', 'out.body');
    else if (ph === 'starting') node = el('div');
    else node = renderPanel();
    const keep = { feed: document.getElementById('feed')?.scrollTop };
    view.replaceChildren(node);
    if (keep.feed) { const f = document.getElementById('feed'); if (f) f.scrollTop = keep.feed; }
  }

  let queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; renderChrome(); renderMain(); }); }

  // ---------- eventos ----------
  function onEvent(e, stats) {
    if (stats) S.stats = stats;
    if (e.type === 'state') { S.state = e; if (e.phase !== 'needs-login') S.qr = null; }
    else if (e.type === 'qr') S.qr = e.dataUrl;
    else if (e.type === 'message') { S.messages.unshift(e); if (S.messages.length > 200) S.messages.length = 200; }
    else if (e.type === 'file') { S.files.set(e.id, e); if (S.files.size > 100) S.files.delete(S.files.keys().next().value); }
    else if (e.type === 'backlog') S.backlog = { active: e.active, received: e.received };
    else if (e.type === 'history') S.history = e;
    else if (e.type === 'update') S.update = e.version;
    schedule();
  }

  function setupControls() {
    const sl = $('sel-lang');
    sl.replaceChildren(...Object.keys(I.meta).map((k) => { const o = el('option', '', I.meta[k].name); o.value = k; o.selected = k === S.lang; return o; }));
    sl.addEventListener('change', () => { S.lang = sl.value; localStorage.setItem('lang', S.lang); api.setLanguage(S.lang); schedule(); });
    $('sel-theme').addEventListener('change', (ev) => { S.theme = ev.target.value; localStorage.setItem('theme', S.theme); schedule(); });
    $('btn-folder').addEventListener('click', () => api.openDataFolder());
    $('btn-settings').addEventListener('click', openSettings);
    $('btn-update').addEventListener('click', () => api.openRelease());
  }

  async function init() {
    S.theme = localStorage.getItem('theme') || 'auto';
    const snap = await api.snapshot();
    S.lang = I[snap.language] ? snap.language : pickLang();
    setupControls();
    S.snap = snap; S.cfg = snap.settings;
    if (S.cfg.needsSetup) S.form = { dataDir: S.cfg.defaultDir, synced: S.cfg.synced, maxFileMb: S.cfg.maxFileMb, retentionDays: S.cfg.retentionDays, autostart: true, agentSkill: true, checkUpdates: true, saving: false };
    S.update = snap.update; S.demo = !!snap.demo; S.state = snap.state; S.qr = snap.qr; S.messages = snap.messages; S.backlog = snap.backlog; S.history = snap.history; S.stats = snap.stats;
    S.files = new Map([...snap.files].reverse().map((f) => [f.id, f]));
    renderChrome(); renderMain();
    api.onEvent(onEvent);
  }
  init();
})();
