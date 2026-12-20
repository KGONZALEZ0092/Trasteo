import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cloudPreferences, deleteAccount, isProSubscription } from '../src/data/account';
import { authErrorMessage } from '../src/state/auth';
import { prefsFromCloud } from '../src/state/library';

/** Cliente falso que apunta cada operación y responde con el error configurado por tabla. */
function fakeClient(errors: Record<string, { code?: string; message?: string } | null>, rpcError: { message: string } | null = null) {
  const calls: string[] = [];
  const sb = {
    from(table: string) {
      return { delete: () => ({ eq: async (col: string, val: string) => { calls.push(`${table}.${col}=${val}`); return { error: errors[table] ?? null }; } }) };
    },
    async rpc(name: string) { calls.push(`rpc:${name}`); return { error: rpcError }; },
  };
  return { sb: sb as unknown as SupabaseClient, calls };
}

describe('cuenta', () => {
  it('cloudPreferences sube solo los campos de la app actual y las etiquetas propias', () => {
    const out = cloudPreferences({ instrument: 'ukulele', darkMode: true, otraCosa: 1 }, { 5: { tags: ['rock'] } });
    expect(out).toEqual({ instrument: 'ukulele', darkMode: true, baseSongMeta: { 5: { tags: ['rock'] } } });
  });

  it('prefsFromCloud acepta solo valores válidos y no trae la velocidad de scroll', () => {
    expect(prefsFromCloud({ instrument: 'piano', darkMode: true, scrollSpeedMultiplier: 2, accentTheme: 'inventado', uiLanguage: '' }))
      .toEqual({ instrument: 'piano', darkMode: true });
  });

  it('isProSubscription: estados activos y 3 días de gracia', () => {
    const now = Date.parse('2026-12-20T00:00:00Z');
    expect(isProSubscription(null, now)).toBe(false);
    expect(isProSubscription({ status: 'active', current_period_end: '2026-12-30T00:00:00Z' }, now)).toBe(true);
    expect(isProSubscription({ status: 'past_due', current_period_end: '2026-12-18T00:00:00Z' }, now)).toBe(true);
    expect(isProSubscription({ status: 'active', current_period_end: '2026-12-10T00:00:00Z' }, now)).toBe(false);
    expect(isProSubscription({ status: 'canceled', current_period_end: null }, now)).toBe(false);
  });

  it('deleteAccount borra los datos del usuario y espera a la función del servidor (B1)', async () => {
    const { sb, calls } = fakeClient({ user_setlists: { code: 'PGRST205' } });
    const r = await deleteAccount(sb, 'u1');
    expect(r).toEqual({ dataErrors: [], accountDeleted: true, rpcError: null });
    expect(calls).toEqual(['user_favorites.user_id=u1', 'user_song_notes.user_id=u1', 'user_setlists.user_id=u1', 'custom_songs.user_id=u1', 'profiles.id=u1', 'rpc:delete_user_account']);
  });

  it('deleteAccount informa de los fallos en lugar de dar la cuenta por borrada', async () => {
    const { sb } = fakeClient({ custom_songs: { code: '42501' } }, { message: 'permission denied' });
    const r = await deleteAccount(sb, 'u1');
    expect(r).toEqual({ dataErrors: ['custom_songs'], accountDeleted: false, rpcError: 'permission denied' });
  });

  it('authErrorMessage traduce los errores habituales de Supabase Auth', () => {
    expect(authErrorMessage('Invalid login credentials')).toBe('Correo o contraseña incorrectos');
    expect(authErrorMessage('User already registered')).toBe('Ya existe una cuenta con ese correo. Inicia sesión.');
    expect(authErrorMessage('Password should be at least 6 characters.')).toBe('La contraseña debe tener al menos 6 caracteres');
    expect(authErrorMessage('Email not confirmed')).toBe('Confirma tu correo: te enviamos un enlace al registrarte');
    expect(authErrorMessage('otro')).toBe('otro');
  });
});
