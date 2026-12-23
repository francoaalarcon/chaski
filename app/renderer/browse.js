// Secciones «Chats» y «Archivos»: consultan el archivo local. Todo texto entra con textContent (son datos, nunca HTML).
(() => {
  const when = (fmtDate, at) => fmtDate(Math.floor(new Date(at).getTime() / 1000));
  const debounce = (fn, ms = 250) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; };
  const searchBox = (el, label, onInput) => { const i = el('input', 'search'); i.type = 'search'; i.placeholder = label; i.setAttribute('aria-label', label); i.addEventListener('input', debounce(() => onInput(i.value.trim()))); return i; };
  const kindName = (t, k) => { const s = t(`kind.${k}`); return s === `kind.${k}` ? t('kind.other') : s; };

  function chats({ t, el, api, fmtDate }) {
    const root = el('div', 'browse'); const left = el('section', 'card list'); const right = el('section', 'card detail');
    const ul = el('ul', 'feed'); const out = el('div', 'msgs');
    const bubble = (m, showChat) => {
      const b = el('div', `bubble${m.from_me ? ' mine' : ''}`);
      b.append(el('div', 'who', `${showChat ? m.chat + ' · ' : ''}${m.from_me ? t('msg.me') : m.from} · ${when(fmtDate, m.at)}`));
      const body = el('div', '', `${m.kind === 'text' ? '' : `[${kindName(t, m.kind)}] ${m.filename || ''} `}${m.text}`); body.dir = 'auto'; b.append(body);
      if (m.file) { const s = el('button', 'btn', t('files.show')); s.type = 'button'; s.addEventListener('click', () => api.showFile(m.id)); b.append(s); }
      return b;
    };
    const hint = () => out.replaceChildren(el('div', 'empty', t('chats.pick')));
    async function open(c) {
      const r = await api.chat(c.id);
      out.replaceChildren(el('h2', '', c.name || c.id), ...(r.messages || []).map((m) => bubble(m, false)));
      out.scrollTop = out.scrollHeight;
    }
    async function load(q) {
      const list = await api.chats(q);
      ul.replaceChildren(...list.map((c) => {
        const li = el('li', 'row'); const b = el('button', 'rowbtn'); b.type = 'button';
        b.append(el('div', 'av', (c.name || '?').charAt(0).toUpperCase()));
        const mid = el('div'); mid.append(el('div', 't', c.name || c.id), el('div', 's', `${t('chats.count', { n: c.messages })} · ${when(fmtDate, c.lastAt)}`)); b.append(mid);
        b.addEventListener('click', () => open(c)); li.append(b); return li;
      }));
      if (!list.length) ul.append(el('li', 'empty', t('search.none')));
      if (q.length < 2) return hint();
      const hits = await api.search(q);
      out.replaceChildren(el('h2', '', t('search.results', { n: hits.total })), ...hits.messages.slice().reverse().map((m) => bubble(m, true)));
      out.scrollTop = 0;
    }
    left.append(searchBox(el, t('chats.search'), load), ul); right.append(out); root.append(left, right); load(''); return root;
  }

  function files({ t, el, api, fmtBytes, fmtDate }) {
    const root = el('section', 'card filesview'); const bar = el('div', 'filters'); const ul = el('ul', 'files'); const count = el('p', 'note');
    let query = ''; let kind = '';
    async function load() {
      const r = await api.files({ query, kind });
      count.textContent = t('search.results', { n: r.total });
      ul.replaceChildren(...r.items.map((f) => {
        const li = el('li', 'row'); li.append(el('div', 'av', kindName(t, f.kind).charAt(0)));
        const mid = el('div'); mid.append(el('div', 't', f.name), el('div', 's', `${f.chat} · ${when(fmtDate, f.at)} · ${fmtBytes(f.size)}`));
        const b = el('button', 'btn', t('files.show')); b.type = 'button'; b.addEventListener('click', () => api.showFile(f.id));
        li.append(mid, b); return li;
      }));
      if (!r.items.length) ul.append(el('li', 'empty', t('search.none')));
    }
    const sel = el('select'); sel.setAttribute('aria-label', t('files.type'));
    for (const k of ['', 'image', 'video', 'audio', 'document']) { const o = el('option', '', k ? kindName(t, k) : t('files.all')); o.value = k; sel.append(o); }
    sel.addEventListener('change', () => { kind = sel.value; load(); });
    bar.append(searchBox(el, t('files.search'), (q) => { query = q; load(); }), sel);
    root.append(bar, count, ul); load(); return root;
  }

  window.Browse = { chats, files };
})();
