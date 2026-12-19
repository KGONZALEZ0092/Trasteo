const { chromium, devices } = require('playwright');
const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const SUPA = fs.readFileSync(require.resolve('@supabase/supabase-js/dist/umd/supabase.js'));
const handlers = fs.readFileSync(path.join(__dirname,'handlers.txt'),'utf8').trim().split('\n');
const SONGS = [
 { id: 1, slug: 'prueba-uno', artist: 'Prueba', title: 'Canción Uno', url: 'https://www.trasteo.com/prueba/uno', fetched_at: null, updated_at: null, raw_content: '[Am]Hola que [F]tal\n[C]esto es una [G]prueba\n\nEstribillo:\n[Dm]La la [E7]la', submitted_by: 'x', submitted_by_id: null, hidden: false },
 { id: 2, slug: 'prueba-dos', artist: 'Otra', title: 'Canción Dos', url: 'https://www.trasteo.com/otra/dos', fetched_at: null, updated_at: null, raw_content: 'Bm        G\nTexto con acordes encima\nF#m  D/F#\nsegunda línea', submitted_by: null, submitted_by_id: null, hidden: false },
 { id: 3, slug: 'oculta', artist: 'X', title: 'Oculta <img src=x onerror=alert(1)>', url: 'u3', raw_content: '[C]<b>xss</b>', hidden: true },
];
(async () => {
  const browser = await chromium.launch();
  for (const [label, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await browser.newContext({ ...opts });
    const page = await ctx.newPage();
    const errors = []; const dialogs = [];
    page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
    page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE ' + m.text().slice(0, 200)); });
    await page.route('**/*', async route => {
      const u = new URL(route.request().url());
      if (u.hostname === 'app.local') {
        const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname);
        if (fs.existsSync(f)) return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : 'image/png' });
        return route.fulfill({ status: 404, body: '' });
      }
      if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('supabase-js')) return route.fulfill({ body: SUPA, contentType: 'text/javascript' });
      if (u.hostname === 'cdn.tailwindcss.com') return route.fulfill({ body: 'window.tailwind={config:{}};', contentType: 'text/javascript' });
      if (u.hostname.endsWith('supabase.co')) {
        if (u.pathname === '/rest/v1/songs') return route.fulfill({ body: JSON.stringify(SONGS), contentType: 'application/json' });
        if (u.pathname.startsWith('/rest/v1/')) return route.fulfill({ body: '[]', contentType: 'application/json' });
        return route.fulfill({ status: 401, body: '{}', contentType: 'application/json' });
      }
      return route.fulfill({ status: 503, body: '' });
    });
    await page.goto('http://app.local/', { waitUntil: 'load' });
    await page.waitForTimeout(5000);
    const missing = await page.evaluate(hs => hs.filter(h => typeof window[h] !== 'function'), handlers);
    console.log(label, 'undefined onclick handlers:', missing.length ? missing.join(', ') : 'none');
    const st = await page.evaluate(() => ({ status: document.getElementById('catalog-status')?.textContent?.trim().slice(0,120), songs: songs.length, titles: songs.map(s=>s.title), listItems: document.querySelectorAll('#song-list > *').length }));
    console.log(label, JSON.stringify(st));
    const r = await page.evaluate(async () => {
      const out = {}; const s = songs.find(x => x.title === 'Canción Dos') || songs[0];
      const run = async (k, fn) => { try { await fn(); out[k] = 'ok'; } catch (e) { out[k] = 'ERR ' + e.message; } };
      await run('openSong', () => openSong(s.id));
      out.songContent = (document.getElementById('song-content')?.innerText || '').slice(0, 120);
      await run('transposeUp', () => transpose(1));
      out.chordsAfterT = (document.getElementById('song-content')?.innerText || '').slice(0, 60);
      await run('capo', () => changeCapo(1));
      await run('easy', () => toggleEasyMode());
      await run('scroll', () => { toggleScroll(); toggleScroll(); });
      await run('metronome', () => { toggleMetronome(); toggleMetronome(); });
      await run('band', async () => { await toggleSongBackingTrack(); await new Promise(r=>setTimeout(r,800)); toggleSongBackingTrack(); });
      await run('fullscreen', () => { toggleFullscreenMode(); toggleFullscreenMode(); });
      await run('chordModal', () => { openChordModal('F#m'); closeChordModal(); });
      await run('navBack', () => navBack());
      await run('tuner', () => openTuner()); await run('scales', () => openScales());
      await run('game', () => openGuitarHeroGame()); await run('rc', () => switchToRhythmCubeFromGuitarHero());
      await run('closeRC', () => closeRhythmCubeGame());
      await run('lessons', () => openLessons());
      for (const t of ['path','theory','rhythms','changes','ear','arpeggios']) await run('learn:'+t, () => setLearnTab(t));
      await run('closeLessons', () => closeLessons());
      await run('explorer', () => { openChordExplorerModal(); closeChordExplorerModal(); });
      await run('composer', () => { openComposer(); closeComposer(); });
      await run('playable', () => { openPlayable(); closePlayable(); });
      await run('requests', () => { openRequests(); closeRequests(); });
      await run('profile', () => openProfile());
      await run('createSong', () => { openCreateSongModal(); closeCreateSongModal(); });
      await run('setlist', () => createSetlist && true);
      await run('settings', () => { openSettingsModal(); closeSettingsModal(); });
      await run('export', () => exportBackupData());
      out.hiddenRendered = !!document.querySelector('img[src="x"]');
      return out;
    });
    console.log(label, JSON.stringify(r, null, 0));
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(__dirname, `shot-${label}.png`) });
    console.log(label, 'dialogs:', dialogs.length, 'errors:', errors.length); errors.slice(0, 20).forEach(e => console.log('  ', e));
    await ctx.close();
  }
  await browser.close();
})();
