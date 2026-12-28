const json = (d, s = 200) => Response.json(d, { status: s, headers: { 'Cache-Control': 'no-store' } });
const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
async function isAdmin(req, env) {
  const secret = env.ADMIN_PASSWORD || '';
  if (secret.length < 12) return false;
  const [a, b] = await Promise.all([hash(req.headers.get('Authorization') || ''), hash('Bearer ' + encodeURIComponent(secret))]);
  return a.every((v, i) => v === b[i]);
}
async function translate(env, text) {
  const parts = text.length > 400 ? text.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/) : [text];
  const out = [];
  for (const p of parts) out.push((await env.AI.run('@cf/meta/m2m100-1.2b', { text: p, source_lang: 'de', target_lang: 'en' })).translated_text);
  return out.join(' ');
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      await env.DB.prepare('CREATE TABLE IF NOT EXISTS pages (slug TEXT PRIMARY KEY, de TEXT NOT NULL, en TEXT NOT NULL, updated TEXT NOT NULL)').run();
      if (path === '/api/pages' && req.method === 'GET') return json((await env.DB.prepare('SELECT slug, de, en FROM pages').all()).results);
      if (!await isAdmin(req, env)) return json({ error: 'Passwort falsch' }, 401);
      const body = await req.json();
      if (path === '/api/check') return json({ ok: true });
      if (path === '/api/translate') {
        const t = body.texts;
        if (!Array.isArray(t) || t.length > 40 || t.some(x => typeof x !== 'string' || x.length > 5000)) return json({ error: 'Ungültig' }, 400);
        const texts = [];
        for (const x of t) texts.push(await translate(env, x));
        return json({ texts });
      }
      if (path === '/api/save') {
        const { slug, de, en } = body;
        if ([slug, de, en].some(x => typeof x !== 'string') || de.length + en.length > 400000) return json({ error: 'Ungültig' }, 400);
        await env.DB.prepare('INSERT INTO pages VALUES (?1,?2,?3,?4) ON CONFLICT(slug) DO UPDATE SET de=?2, en=?3, updated=?4').bind(slug, de, en, new Date().toISOString()).run();
        return json({ ok: true });
      }
      return json({ error: 'Nicht gefunden' }, 404);
    } catch (e) { console.error(e); return json({ error: 'Serverfehler' }, 500); }
  }
};
