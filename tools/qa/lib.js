// Utilidades compartidas por las pruebas de navegador de la v3: sirve /Trasteo/ (raíz del repo) y
// /Trasteo/v3/ (app/dist) en http://app.local, con Supabase simulado y sin salir a Internet.
const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const SUPA = fs.readFileSync(require.resolve('@supabase/supabase-js/dist/umd/supabase.js'));
const FA = path.dirname(require.resolve('@fortawesome/fontawesome-free/package.json'));
const type = (f) => f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream';
// supa(route, url): opcional; si devuelve una promesa, atiende esa petición a Supabase (ver supa-mock.js).
async function routes(page, SONGS, supa) {
  // Sin el aviso «El cancionero está creciendo», que taparía la pantalla en las pruebas.
  await page.addInitScript(() => { try { localStorage.setItem('trasteo_song_invite_until', '9999999999999'); } catch { /* */ } });
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'app.local') {
      let f;
      if (u.pathname.startsWith('/Trasteo/v3/')) { const rel = u.pathname.slice('/Trasteo/v3/'.length) || 'index.html'; f = path.join(ROOT, 'app/dist', rel); }
      else if (u.pathname.startsWith('/Trasteo/')) { const rel = u.pathname.slice('/Trasteo/'.length) || 'index.html'; f = path.join(ROOT, rel); }
      if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ body: fs.readFileSync(f), contentType: type(f) });
      return route.fulfill({ status: 404, body: '' });
    }
    if (u.hostname === 'cdnjs.cloudflare.com' && u.pathname.includes('font-awesome')) {
      const rel = u.pathname.split('/6.4.0/')[1]; const f = path.join(FA, rel);
      if (fs.existsSync(f)) return route.fulfill({ body: fs.readFileSync(f), contentType: type(f) });
    }
    if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('supabase-js')) return route.fulfill({ body: SUPA, contentType: 'text/javascript' });
    if (u.hostname === 'cdn.tailwindcss.com') return route.fulfill({ contentType: 'text/javascript', body: 'window.tailwind={config:{}};' });
    if (u.hostname.endsWith('supabase.co')) {
      if (supa) { const handled = supa(route, u); if (handled) return handled; }
      if (u.pathname === '/rest/v1/songs') return route.fulfill({ body: JSON.stringify(SONGS), contentType: 'application/json' });
      if (u.pathname.startsWith('/rest/v1/')) return route.fulfill({ body: '[]', contentType: 'application/json' });
      return route.fulfill({ status: 401, body: '{}', contentType: 'application/json' });
    }
    return route.fulfill({ status: 503, body: '' });
  });
}


// Ejecuta extractSong en la página: texto de la canción por líneas (S:/C:/L:).
function extractSong() {
  const el = document.getElementById('song-content'); const kids = [...el.children].slice(0, -1);
  return kids.map((c) => {
    const parts = c.matches('.chord-line,.lyric-line') ? [c] : [...c.querySelectorAll(':scope > .chord-line, :scope > .lyric-line, .seg > .chord-line, .seg > .lyric-line')];
    if (!parts.length) return 'S:' + c.textContent.trim();
    return parts.map((p) => (p.classList.contains('chord-line') ? 'C:' : 'L:') + p.textContent.replace(/\u00a0/g, ' ')).join('|');
  }).join('\n');
}
module.exports = { routes, extractSong, ROOT };
