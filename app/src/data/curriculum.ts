import { TRONCO } from './tronco';
import { ROBOTICA } from './robotica';
import { ESPACIO } from './espacio';
import { RPO } from './rpo';
import { C1B_VALIDEZ, C2B_3D, C3B_MONTECARLO, C5B_ANGULOS, E7_PERTURBACIONES, R7_BRAZO_ORBITAL, T7_MPC } from './extra';
import { C10_MISION, C6_BUGS, C7_ACOPLADO, C8_TUMBLING, C9_CAM, E8_ARRASTRE, R8_PLANIFICACION, R9_IMPEDANCIA, T8_SENSORES } from './extra2';
import { EP_PROYECTO, RP_PROYECTO, TP_PROYECTO } from './extra3';
import { B1_VECTORES, B2_CALCULO, B3_EDO, DERIVATION_CARDS, R10_BRAZO3D, T9_FRECUENCIA, WORKED_EXTRAS } from './extra4';
import { KATA_EXTRAS } from './katas';
import { KATA_SOLUTIONS } from './solutions';
import { KATA_HINTS } from './kataHints';
import type { Lesson } from './types';

/** Inserta lecciones nuevas justo después de la indicada, para conservar el orden del mapa. */
function after(list: Lesson[], id: string, ...extra: Lesson[]) {
  const i = list.findIndex((l) => l.id === id);
  return [...list.slice(0, i + 1), ...extra, ...list.slice(i + 1)];
}

let rpo = after(RPO, 'c1-cw', C1B_VALIDEZ);
rpo = after(rpo, 'c2-nmc', C2B_3D);
rpo = after(rpo, 'c3-guiado', C3B_MONTECARLO);
rpo = [...rpo, C5B_ANGULOS, C6_BUGS, C7_ACOPLADO, C8_TUMBLING, C9_CAM, C10_MISION];

/** Inserta el ejemplo resuelto tras la primera idea clave y añade las tarjetas de deducción. */
function withExtras(l: Lesson): Lesson {
  const w = WORKED_EXTRAS[l.id];
  let steps = l.steps;
  if (w) {
    const i = steps.findIndex((s) => s.kind === 'explain');
    steps = [...steps.slice(0, i + 1), w, ...steps.slice(i + 1)];
  }
  return { ...l, steps, cards: [...l.cards, ...(DERIVATION_CARDS[l.id] ?? [])] };
}

/** Añade a las katas existentes su código inicial y su comprobación automática. */
function withKatas(l: Lesson): Lesson {
  return {
    ...l,
    steps: l.steps.map((s) => {
      if (s.kind !== 'kata') return s;
      const ex = KATA_EXTRAS[s.title];
      return {
        ...s,
        starter: s.starter ?? ex?.starter,
        check: s.check ?? ex?.check,
        solution: s.solution ?? KATA_SOLUTIONS[s.title],
        hints: s.hints ?? KATA_HINTS[s.title],
      };
    }),
  };
}

export const CURRICULUM: Lesson[] = [
  B1_VECTORES,
  B2_CALCULO,
  B3_EDO,
  ...TRONCO,
  T7_MPC,
  T8_SENSORES,
  T9_FRECUENCIA,
  TP_PROYECTO,
  ...ROBOTICA,
  R7_BRAZO_ORBITAL,
  R8_PLANIFICACION,
  R9_IMPEDANCIA,
  R10_BRAZO3D,
  RP_PROYECTO,
  ...ESPACIO,
  E7_PERTURBACIONES,
  E8_ARRASTRE,
  EP_PROYECTO,
  ...rpo,
].map(withExtras).map(withKatas);
export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(CURRICULUM.map((l) => [l.id, l]));

/** Todas las tarjetas de repaso con id estable: leccion#indice */
export const ALL_CARDS = CURRICULUM.flatMap((l) => l.cards.map((c, i) => ({ id: `${l.id}#${i}`, lessonId: l.id, ...c })));

export function isUnlocked(lessonId: string, done: (id: string) => boolean) {
  return LESSON_BY_ID[lessonId].prereqs.every(done);
}
