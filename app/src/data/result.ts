// Resultado de una operación con el servidor. A diferencia de la app actual, los errores no se ocultan:
// quien llama decide cómo avisar al usuario (B19).
export type Result<T> = { ok: true; value: T } | { ok: false; error: DataError };

export interface DataError {
  /** Código de PostgREST/Postgres si lo hay (p. ej. PGRST205 = la tabla no existe, 42501 = sin permiso). */
  code: string | null;
  message: string;
  /** Sin conexión (no es un fallo del servidor). */
  offline: boolean;
}

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export function fail(e: unknown): Result<never> {
  const err = (e ?? {}) as { code?: string; message?: string };
  const message = String(err.message ?? e ?? 'Error desconocido');
  return { ok: false, error: { code: err.code ?? null, message, offline: /Failed to fetch|NetworkError|Load failed/i.test(message) } };
}
