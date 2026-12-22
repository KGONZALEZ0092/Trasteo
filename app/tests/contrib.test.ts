import { describe, expect, it } from 'vitest';
import { buildPublicSongPath, validateSongSubmission } from '../src/data/contrib';
import { LocalStore, type KeyValueStore } from '../src/data/localStore';
import { ocrLinesFromData, ocrRebuildLayout } from '../src/features/contrib/ocr';
import { currentWeeklyChallenge, isoWeekKey, weeklyEvent, WEEKLY_CHALLENGES } from '../src/features/progress/weekly';
import { loadLegacy, plain } from './legacy';

type Fn = (...a: unknown[]) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
const L = loadLegacy() as unknown as Record<'validateSongSubmission' | 'buildPublicSongPath' | 'isoWeekKey' | 'currentWeeklyChallenge' | 'ocrLinesFromData' | 'ocrRebuildLayout', Fn>;

const memory = (): KeyValueStore & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
};

const SAMPLES: [string, string, string][] = [
  ['Hola', 'Yo', '[Am]uno dos\n[G]tres cuatro\n[F]cinco seis\n[E]siete ocho'],
  ['H', '', '[Am]x'],
  ['Visita', 'www.spam.com', '[Am]a\n[G]b\n[Am]c\n[G]d'],
  ['Rep', 'A', '[Am]la la la\n[G]la la la\n[Am]la la la\n[G]la la la\n[Am]la la la'],
  ['aaaa', 'A', '[C]aaaaaaaaaaaaaaaaaaaaaaaaa\n[G]x\ny\nz'],
  ['Una', 'B', 'sin acordes\nnada\nnada más\notra'],
  ['Bien', 'C', '[C]Primera línea\n[G]Segunda línea\n[Am]Tercera línea\n[F]Cuarta línea\n[C#m7]Quinta'],
];

describe('subir canciones (igual que la app actual)', () => {
  it('validateSongSubmission da los mismos problemas', () => {
    for (const [t, a, c] of SAMPLES) expect(validateSongSubmission(t, a, c)).toEqual(plain(L.validateSongSubmission(t, a, c)));
  });
  it('buildPublicSongPath da la misma dirección', () => {
    for (const [a, t, suf] of [['Estopa', 'Como Camarón', ''], ['', '', '-2'], ['Ñandú & Co.', '¿Qué?', '-3']] as const) {
      expect(buildPublicSongPath(a, t, suf)).toBe(L.buildPublicSongPath(a, t, suf));
    }
  });
  it('ocrRebuildLayout coloca las palabras igual', () => {
    const w = (text: string, x0: number, y0: number) => ({ text, bbox: { x0, x1: x0 + text.length * 10, y0, y1: y0 + 20 } });
    const data = { blocks: [{ paragraphs: [{ lines: [
      { words: [w('Am', 0, 0), w('G', 120, 0)], bbox: { x0: 0, x1: 130, y0: 0, y1: 20 } },
      { words: [w('Hola', 0, 22), w('mundo', 60, 22), w('bonito', 130, 22)], bbox: { x0: 0, x1: 190, y0: 22, y1: 42 } },
      { words: [w('Otra', 0, 90)], bbox: { x0: 0, x1: 40, y0: 90, y1: 110 } },
    ] }] }] };
    expect(ocrRebuildLayout(ocrLinesFromData(data))).toBe(L.ocrRebuildLayout(L.ocrLinesFromData(data)));
    expect(ocrRebuildLayout([])).toBe('');
  });
});

describe('reto semanal (igual que la app actual)', () => {
  it('mismas semanas ISO y mismo reto', () => {
    for (let i = 0; i < 800; i += 3) {
      const d = new Date(2024, 0, 1 + i);
      expect(isoWeekKey(d)).toBe(L.isoWeekKey(d));
    }
    // currentWeeklyChallenge de la app actual usa la fecha de hoy.
    // Mismo reto y mismas tareas, salvo la del Salto, que en la v3 pasa a Eco rítmico o Dos dedos.
    const noSalto = (c: unknown) => { const x = plain(c) as { tasks: { k: string }[] }; return { ...x, tasks: x.tasks.filter((t) => !/^(salto|eco|dosdedos)/.test(t.k)) }; };
    expect(noSalto(currentWeeklyChallenge())).toEqual(noSalto(L.currentWeeklyChallenge()));
    expect(WEEKLY_CHALLENGES).toHaveLength(12);
  });
  it('weeklyEvent marca la subida una vez y conserva el resto de trasteo_scores_v1', () => {
    // 2026-W01 es «Semana de rumba» o la que toque: se busca una semana cuyo reto incluya «upload».
    let d = new Date(2026, 0, 5);
    while (!currentWeeklyChallenge(d).tasks.some((t) => t.k === 'upload')) d = new Date(d.getTime() + 7 * 86400000);
    const kv = memory(); kv.setItem('trasteo_scores_v1', JSON.stringify({ points: 120, weekly: { week: 'viejo', done: { x: '1' } } }));
    const store = new LocalStore(kv);
    expect(weeklyEvent(store, 'upload', d)).toMatch(/\(1\/3\) \+50$/);
    expect(weeklyEvent(store, 'upload', d)).toBeNull();
    const saved = JSON.parse(kv.data['trasteo_scores_v1']!);
    expect(saved.points).toBe(120);
    expect(saved.weekly).toMatchObject({ week: isoWeekKey(d), done: { upload: expect.any(String) }, routineDays: [], synced: {} });
    expect(weeklyEvent(store, 'mastil:nada', d)).toBeNull();
  });
  it('subidas sin cuenta: cuenta las de hoy y reinicia otro día', () => {
    const kv = memory(); const store = new LocalStore(kv);
    const d = new Date(2026, 4, 3, 10);
    store.bumpGuestUploads(d); store.bumpGuestUploads(d);
    expect(store.readGuestUploadsToday(d)).toBe(2);
    expect(store.readGuestUploadsToday(new Date(2026, 4, 4, 10))).toBe(0);
    expect(JSON.parse(kv.data['trasteo_uploads_v1']!)).toEqual({ day: '2026-05-03', n: 2 });
  });
});
