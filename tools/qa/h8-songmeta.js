// Prueba H8: con las tablas user_setlists / user_song_notes creadas, ¿se conserva la transposición por canción
// (songMeta) de las setlists al sincronizar? Simula Supabase (PostgREST + Auth) en memoria y un usuario con sesión.
// Uso: node tools/qa/h8-songmeta.js <ruta a index.html>
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const SUPA = fs.readFileSync(require.resolve('@supabase/supabase-js/dist/umd/supabase.js'));
const HTML = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '../../index.html'));
const UID = '11111111-1111-1111-1111-111111111111';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600;
const TOKEN = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, role: 'authenticated', exp, aud: 'authenticated' })}.firma`;
const USER = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'ana@example.test', user_metadata: { artist_name: 'Ana' }, app_metadata: {} };
const SESSION = { access_token: TOKEN, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: USER };

async function run({ localSetlists, cloudSetlists }) {
  const db = { user_setlists: new Map((cloudSetlists || []).map((r) => [r.id, r])) };
  const posted = [];
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(([session, local]) => {
    localStorage.setItem('sb-wgnavlpkhyquxiihfbmp-auth-token', JSON.stringify(session));
    localStorage.setItem('trasteo_intro_seen', '1');
    if (local) localStorage.setItem('trasteo_setlists_v1', JSON.stringify(local));
  }, [SESSION, localSetlists]);
  await page.route('**/*', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    if (u.hostname === 'app.local') return route.fulfill({ body: HTML, contentType: 'text/html' });
    if (u.pathname.includes('supabase-js')) return route.fulfill({ body: SUPA, contentType: 'text/javascript' });
    if (u.hostname === 'cdn.tailwindcss.com') return route.fulfill({ body: 'window.tailwind={config:{}}', contentType: 'text/javascript' });
    if (!u.hostname.endsWith('supabase.co')) return route.fulfill({ status: 503, body: '' });
    if (u.pathname.startsWith('/auth/v1/user')) return route.fulfill({ body: JSON.stringify(USER), contentType: 'application/json' });
    if (u.pathname === '/rest/v1/user_setlists') {
      if (req.method() === 'POST') {
        // Como PostgREST con resolution=merge-duplicates: en conflicto solo se actualizan las columnas enviadas.
        const body = JSON.parse(req.postData() || '[]'); const rows = Array.isArray(body) ? body : [body];
        rows.forEach((r) => { posted.push(r); const prev = db.user_setlists.get(r.id); db.user_setlists.set(r.id, prev ? { ...prev, ...r } : { song_meta: {}, ...r }); });
        return route.fulfill({ status: 201, body: '' });
      }
      if (req.method() === 'GET') {
        const cols = (u.searchParams.get('select') || '*').split(',').map((c) => c.trim());
        const rows = [...db.user_setlists.values()].map((r) => Object.fromEntries(cols.map((c) => [c, r[c]])));
        return route.fulfill({ body: JSON.stringify(rows), contentType: 'application/json' });
      }
      return route.fulfill({ status: 204, body: '' });
    }
    if (req.method() === 'GET') return route.fulfill({ body: u.pathname === '/rest/v1/songs' ? JSON.stringify([{ id: 1, slug: 's', artist: 'X', title: 'Uno', url: 'u1', raw_content: '[Am]la [G]la' }]) : '[]', contentType: 'application/json' });
    return route.fulfill({ status: 200, body: 'null', contentType: 'application/json' });
  });
  await page.goto('http://app.local/');
  await page.waitForTimeout(6000);
  const result = await page.evaluate(() => JSON.parse(localStorage.getItem('trasteo_setlists_v1') || '[]'));
  await browser.close();
  return { result, posted, cloud: [...db.user_setlists.values()], errors };
}

(async () => {
  const meta = { 1: { transpose: -2 } };
  const a = await run({ localSetlists: [{ id: 'sl-1', name: 'Bolo', songIds: [1], songMeta: meta }] });
  console.log('A · mismo dispositivo · songMeta local tras sincronizar:', JSON.stringify(a.result[0]?.songMeta ?? null),
    '| enviado a la nube:', JSON.stringify(a.posted[0]?.song_meta ?? '(no se envía)'), '| errores JS:', a.errors.length);
  const b = await run({ localSetlists: null, cloudSetlists: [{ id: 'sl-1', user_id: 'x', name: 'Bolo', song_ids: [1], song_meta: meta }] });
  console.log('B · dispositivo nuevo · songMeta recuperado de la nube:', JSON.stringify(b.result[0]?.songMeta ?? null), '| errores JS:', b.errors.length);
})();
