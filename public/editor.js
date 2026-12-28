(async () => {
  const nodes = root => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), a = []; while (w.nextNode()) if (w.currentNode.textContent.trim()) a.push(w.currentNode); return a; };
  const parse = html => { const d = document.createElement('div'); d.innerHTML = html; d.querySelectorAll('script,iframe,object,style').forEach(x => x.remove()); d.querySelectorAll('*').forEach(x => [...x.attributes].forEach(a => { if (/^on|^style$/i.test(a.name) || /^\s*javascript:/i.test(a.value)) x.removeAttribute(a.name); })); return d; };
  const enOf = m => ENDOC[m.slug] || ENDOC[m.slug.replace(/\/(übersicht|alle-[a-zäöü]+)$/, '')] || '';
  try {
    for (const r of await (await fetch('/api/pages')).json()) { const p = all.find(x => x.slug === r.slug); if (p) { p.html = parse(r.de).innerHTML; ENDOC[r.slug] = parse(r.en).innerHTML; } }
    view();
  } catch { console.warn('Gespeicherte Änderungen nicht geladen'); }

  let pw = '';
  const api = async (path, data) => {
    const r = await fetch('/api/' + path, { method: 'POST', headers: { Authorization: 'Bearer ' + encodeURIComponent(pw), 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || r.status);
    return j;
  };
  const start = async () => {
    if (location.hash !== '#bearbeiten') return;
    pw = prompt('Admin-Passwort') || '';
    try { await api('check', {}); } catch (e) { alert(e.message); pw = ''; }
    history.replaceState(null, '', '#startseite'); view(); button();
  };
  const bar = document.createElement('div');
  bar.id = 'ed'; document.body.append(bar);
  const btn = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onmousedown = e => e.preventDefault(); b.onclick = fn; bar.append(b); return b; };
  function button() { bar.textContent = ''; if (pw) btn('✎ Seite bearbeiten', edit); }
  function edit() {
    const m = cur(), art = document.querySelector('#main .art'), old = m.html;
    if (!art) return;
    art.innerHTML = old; art.lang = 'de'; art.contentEditable = 'true'; art.focus();
    art.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); };
    const cmd = (c, v) => () => document.execCommand(c, false, v);
    bar.textContent = '';
    btn('Überschrift', cmd('formatBlock', 'h3')); btn('Unterüberschrift', cmd('formatBlock', 'h4')); btn('Text', cmd('formatBlock', 'p')); btn('Aufzählung', cmd('insertUnorderedList'));
    btn('Abbrechen', () => { view(); button(); });
    const save = btn('Speichern', async () => {
      save.disabled = true; save.textContent = 'Übersetze …';
      try {
        // keep the existing English for unchanged text, translate only what is new or changed
        const a = nodes(parse(old)), b = nodes(parse(enOf(m))), known = new Map();
        if (a.length === b.length) a.forEach((n, i) => known.set(n.textContent.trim(), b[i].textContent.trim()));
        const de = parse(art.innerHTML), en = parse(art.innerHTML), list = nodes(en);
        const todo = [...new Set(list.map(n => n.textContent.trim()).filter(t => !known.has(t)))];
        for (let i = 0; i < todo.length; i += 20) {
          const part = todo.slice(i, i + 20), { texts } = await api('translate', { texts: part });
          part.forEach((t, j) => known.set(t, texts[j]));
        }
        list.forEach(n => { const s = n.textContent; n.textContent = s.match(/^\s*/)[0] + known.get(s.trim()) + s.match(/\s*$/)[0]; });
        await api('save', { slug: m.slug, de: de.innerHTML, en: en.innerHTML });
        m.html = de.innerHTML; ENDOC[m.slug] = en.innerHTML; view(); button();
      } catch (e) { alert('Nicht gespeichert: ' + e.message); save.disabled = false; save.textContent = 'Speichern'; }
    });
  }
  addEventListener('hashchange', () => { if (location.hash === '#bearbeiten') start(); else button(); });
  start();
})();
