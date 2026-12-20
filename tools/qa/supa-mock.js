// Supabase simulado en memoria para las pruebas de cuenta: Auth (GoTrue) con correo y contraseña y
// un PostgREST mínimo (select con filtros eq, upsert con on_conflict, delete y rpc). Solo para pruebas.
function createSupaMock({ users = [], tables = {}, missing = [] } = {}) {
  const db = JSON.parse(JSON.stringify(tables));
  let nextId = 1000;
  const log = [];
  const tokens = new Map();
  const userJson = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, user_metadata: { artist_name: u.name }, app_metadata: { provider: 'email' }, created_at: '2026-01-01T00:00:00Z' });
  const json = (route, status, body) => route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
  const filtersOf = (u) => [...u.searchParams].filter(([k, v]) => !['select', 'on_conflict', 'columns', 'order', 'limit', 'offset'].includes(k) && v.startsWith('eq.')).map(([k, v]) => [k, v.slice(3)]);
  const match = (row, f) => f.every(([k, v]) => String(row[k]) === v);

  function handler(route, u) {
    const req = route.request(); const method = req.method();
    const body = () => { try { return JSON.parse(req.postData() || 'null'); } catch { return null; } };
    if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
      const b = body(); const usr = users.find((x) => x.email === b.email && x.password === b.password);
      log.push(`login:${b.email}:${usr ? 'ok' : 'bad'}`);
      if (!usr) return json(route, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials', code: 'invalid_credentials', msg: 'Invalid login credentials' });
      const tok = 'tok-' + usr.id + '-' + Math.random().toString(36).slice(2); tokens.set(tok, usr);
      return json(route, 200, { access_token: tok, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r-' + tok, user: userJson(usr) });
    }
    if (u.pathname === '/auth/v1/user') {
      const tok = (req.headers().authorization || '').replace(/^Bearer /, ''); const usr = tokens.get(tok);
      return usr ? json(route, 200, userJson(usr)) : json(route, 401, { msg: 'invalid' });
    }
    if (u.pathname === '/auth/v1/logout') { log.push('logout'); return route.fulfill({ status: 204, body: '' }); }
    if (u.pathname.startsWith('/rest/v1/rpc/')) {
      const fn = u.pathname.slice('/rest/v1/rpc/'.length); log.push('rpc:' + fn);
      if (fn === 'delete_user_account') return route.fulfill({ status: 204, body: '' });
      if (fn === 'complete_weekly_task') return json(route, 200, { ok: true });
      if (fn === 'claim_daily_checkin') return json(route, 200, [{ earned: 7, daily_streak: 3, best_daily_streak: 4, daily_points: 20 }]);
      return json(route, 200, []);
    }
    const t = u.pathname.startsWith('/rest/v1/') ? u.pathname.slice('/rest/v1/'.length) : null;
    if (!t || !(t in db || missing.includes(t))) return undefined; // lo demás: comportamiento por defecto
    if (missing.includes(t)) return json(route, 404, { code: 'PGRST205', message: `Could not find the table 'public.${t}' in the schema cache` });
    const rows = db[t]; const f = filtersOf(u);
    if (method === 'GET' || method === 'HEAD') {
      const out = rows.filter((r) => match(r, f));
      if ((req.headers().accept || '').includes('vnd.pgrst.object')) return out.length === 1 ? json(route, 200, out[0]) : json(route, 406, { code: 'PGRST116', message: 'no rows' });
      return json(route, 200, out);
    }
    if (method === 'POST') {
      const b = body(); const list = Array.isArray(b) ? b : [b];
      const upsert = /resolution=merge-duplicates/.test(req.headers().prefer || '') || u.searchParams.has('on_conflict');
      const keys = (u.searchParams.get('on_conflict') || 'id').split(',');
      const out = [];
      for (const row of list) {
        const i = upsert ? rows.findIndex((r) => keys.every((k) => String(r[k]) === String(row[k]))) : -1;
        if (i >= 0) { rows[i] = { ...rows[i], ...row }; out.push(rows[i]); }
        else { const r = { ...(row.id === undefined && !upsert ? { id: nextId++ } : {}), ...row }; rows.push(r); out.push(r); }
      }
      log.push(`${upsert ? 'upsert' : 'insert'}:${t}:${list.length}`);
      if (/return=representation/.test(req.headers().prefer || '')) {
        if ((req.headers().accept || '').includes('vnd.pgrst.object')) return json(route, 201, out[0]);
        return json(route, 201, out);
      }
      return route.fulfill({ status: 201, body: '' });
    }
    if (method === 'DELETE') {
      const before = rows.length; db[t] = rows.filter((r) => !match(r, f)); log.push(`delete:${t}:${before - db[t].length}`);
      return route.fulfill({ status: 204, body: '' });
    }
    return json(route, 405, { message: 'no soportado en la simulación' });
  }
  return { handler, db, log };
}
module.exports = { createSupaMock };
