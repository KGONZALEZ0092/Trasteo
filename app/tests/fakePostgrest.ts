// Servidor PostgREST mínimo en memoria para probar la capa de datos con el cliente real de supabase-js.
// Entiende: select de columnas, filtros eq / not.is.true, order, offset/limit, upsert (on_conflict) y delete.
export type Table = Record<string, unknown>[];

export interface FakeOptions {
  tables: Record<string, Table>;
  /** Columnas que «no existen» en una tabla (simula una base de datos antigua). */
  missingColumns?: Record<string, string[]>;
  /** Tablas con permiso denegado (42501). */
  denied?: string[];
}

export interface FakeServer {
  fetch: typeof fetch;
  requests: { method: string; table: string; params: URLSearchParams; body?: unknown }[];
  tables: Record<string, Table>;
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

function applyFilters(rows: Table, params: URLSearchParams): Table {
  let out = rows;
  for (const [k, v] of params) {
    if (['select', 'order', 'offset', 'limit', 'on_conflict', 'columns'].includes(k)) continue;
    if (v.startsWith('eq.')) out = out.filter((r) => String(r[k]) === v.slice(3));
    else if (v === 'not.is.true') out = out.filter((r) => r[k] !== true);
    else throw new Error('Filtro no soportado en el servidor falso: ' + k + '=' + v);
  }
  return out;
}

export function createFakePostgrest(opts: FakeOptions): FakeServer {
  const requests: FakeServer['requests'] = [];
  const tables = opts.tables;
  const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input.toString() : input.url);
    const method = (init?.method ?? 'GET').toUpperCase();
    const table = url.pathname.replace('/rest/v1/', '');
    const params = url.searchParams;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ method, table, params, body });
    if (!(table in tables)) return json(404, { code: 'PGRST205', message: `Could not find the table 'public.${table}' in the schema cache` });
    if (opts.denied?.includes(table)) return json(401, { code: '42501', message: `permission denied for table ${table}` });
    const missing = opts.missingColumns?.[table] ?? [];
    const rows = tables[table]!;
    if (method === 'GET') {
      const cols = (params.get('select') ?? '*').split(',').map((c) => c.trim());
      const bad = cols.find((c) => missing.includes(c)) ?? [...params.keys()].find((k) => missing.includes(k));
      if (bad) return json(400, { code: '42703', message: `column ${table}.${bad} does not exist` });
      let out = applyFilters(rows, params);
      const order = params.get('order');
      if (order) {
        const keys = order.split(',').map((o) => o.split('.') as [string, string]);
        out = [...out].sort((a, b) => {
          for (const [k, dir] of keys) {
            const x = a[k] as string | number, y = b[k] as string | number;
            if (x === y) continue;
            const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
            return dir === 'desc' ? -c : c;
          }
          return 0;
        });
      }
      const offset = Number(params.get('offset') ?? 0);
      const limit = params.get('limit') ? Number(params.get('limit')) : Infinity;
      out = out.slice(offset, offset + limit);
      return json(200, out.map((r) => (cols[0] === '*' ? r : Object.fromEntries(cols.map((c) => [c, r[c]])))));
    }
    if (method === 'POST') {
      const conflict = (params.get('on_conflict') ?? '').split(',').filter(Boolean);
      for (const r of Array.isArray(body) ? body : [body]) {
        const i = conflict.length ? rows.findIndex((x) => conflict.every((k) => String(x[k]) === String(r[k]))) : -1;
        if (i >= 0) rows[i] = { ...rows[i], ...r }; else rows.push({ ...r });
      }
      return json(201, undefined);
    }
    if (method === 'DELETE') {
      const keep = new Set(applyFilters(rows, params));
      tables[table] = rows.filter((r) => !keep.has(r));
      return json(204, undefined);
    }
    return json(405, { message: 'método no soportado' });
  };
  return { fetch: fakeFetch as typeof fetch, requests, get tables() { return tables; } };
}
