// Fuego de racha para los juegos (Héroe del Mástil y Dos manos): crece con la racha y celebra cada 10 aciertos seguidos.
//  · Nivel 1 desde 10 aciertos seguidos, 2 desde 20 y 3 desde 30 (data-fire en la pista; el dibujo lo hace el CSS .streak-fire).
//  · Cada múltiplo de 10 salta un aviso «🔥 ×10» en el centro de la pista.
export const fireLevel = (combo: number): number => (combo >= 30 ? 3 : combo >= 20 ? 2 : combo >= 10 ? 1 : 0);

export function applyStreakFire(stage: HTMLElement | null, combo: number, prevCombo: number, label: (n: number) => string): void {
  if (!stage) return;
  const lv = String(fireLevel(combo));
  if (stage.dataset.fire !== lv) stage.dataset.fire = lv;
  if (combo >= 10 && combo % 10 === 0 && combo > prevCombo) {
    const pop = document.createElement('div');
    pop.className = 'streak-fire-pop';
    pop.textContent = label(combo);
    stage.appendChild(pop);
    setTimeout(() => pop.remove(), 1200);
  }
}
