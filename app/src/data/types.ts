import type { SimId } from '../sims';

export type Branch = 'bases' | 'tronco' | 'robotica' | 'espacio' | 'rpo';

export type Step =
  /** Gancho: una situación o misión que despierta la pregunta. */
  | { kind: 'hook'; title: string; body: string }
  /** Idea clave: explicación breve con fórmulas (ejemplo resuelto). */
  | { kind: 'explain'; title: string; body: string }
  /** Predecir-Observar-Explicar: se responde antes de experimentar, sin penalización. */
  | { kind: 'predict'; prompt: string; options: string[]; answer: number; reveal: string }
  /** Experimento interactivo con objetivo. */
  | { kind: 'sim'; sim: SimId; mode?: string; intro?: string }
  /** Pregunta con retroalimentación elaborada por opción. */
  | { kind: 'quiz'; prompt: string; options: string[]; answer: number; feedback: string[] }
  /** Problema numérico con pistas graduadas y solución. tol relativo. */
  | { kind: 'numeric'; prompt: string; answer: number; tol: number; unit?: string; hints: string[]; solution: string }
  /** Ordenar los pasos de un algoritmo (problema de Parsons). items en el orden correcto. */
  | { kind: 'order'; prompt: string; items: string[]; explain: string }
  /** Conexión con el simulador RPO del trabajo. */
  | { kind: 'rpo'; body: string }
  /** Kata de código para hacer en el repo (Python). */
  | { kind: 'kata'; title: string; body: string; starter?: string; solution?: string; hints?: string[]; check?: { prompt: string; answer: number; tol: number; unit?: string } }
  /** Técnica Feynman: explícalo con tus palabras. */
  | { kind: 'reflect'; prompt: string }
  /** Ejemplo resuelto con desvanecimiento: los primeros pasos se muestran, los últimos los calcula el alumno. */
  | {
      kind: 'worked';
      title: string;
      intro: string;
      parts: { text: string; ask?: { prompt: string; answer: number; tol: number; unit?: string } }[];
      outro?: string;
    };

/** Clave estable de un paso (no depende de su posición): tipo + texto principal. */
export function stepKey(lessonId: string, s: Step): string {
  const base =
    s.kind === 'sim'
      ? `${s.sim}-${s.mode ?? ''}`
      : 'title' in s
        ? s.title
        : 'prompt' in s
          ? s.prompt
          : s.body;
  const slug = base
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40);
  return `${lessonId}/${s.kind}:${slug}`;
}

export interface Lesson {
  id: string;
  branch: Branch;
  title: string;
  subtitle: string;
  minutes: number;
  prereqs: string[];
  steps: Step[];
  cards: { q: string; a: string }[];
}

export const BRANCHES: Record<Branch, { name: string; color: string; ring: string; text: string; desc: string }> = {
  bases: {
    name: 'Nivel 0 · Bases',
    color: 'bg-slate-400',
    ring: 'ring-slate-300',
    text: 'text-slate-300',
    desc: 'Las matemáticas mínimas, jugando: vectores y matrices, derivadas e integrales, ecuaciones diferenciales.',
  },
  tronco: {
    name: 'Tronco común',
    color: 'bg-sky-500',
    ring: 'ring-sky-400',
    text: 'text-sky-300',
    desc: 'Lo que comparten robots y naves: estado, integración, marcos, actitud, control y estimación.',
  },
  robotica: {
    name: 'Robótica',
    color: 'bg-emerald-500',
    ring: 'ring-emerald-400',
    text: 'text-emerald-300',
    desc: 'Brazos (FK, IK, jacobiano), bases móviles, navegación y drones.',
  },
  espacio: {
    name: 'Espacio',
    color: 'bg-violet-500',
    ring: 'ring-violet-400',
    text: 'text-violet-300',
    desc: 'Astrodinámica, elementos, maniobras, determinación de órbita, actitud y cohetes.',
  },
  rpo: {
    name: 'RPO',
    color: 'bg-amber-500',
    ring: 'ring-amber-400',
    text: 'text-amber-300',
    desc: 'Donde todo converge: movimiento relativo, guiado, aproximación y navegación relativa.',
  },
};
