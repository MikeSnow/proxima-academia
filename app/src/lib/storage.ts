import { saveText } from './platform';
// Progreso del alumno en localStorage, repaso espaciado (Leitner) y gamificación.
export interface CardState {
  box: number; // 0..5 (0 = nueva)
  due: string; // ISO fecha AAAA-MM-DD
  reps: number;
  lapses: number;
}

export interface LessonProgress {
  step: number; // último paso alcanzado
  done: boolean;
  quizRight: number;
  quizTotal: number;
  stars: number; // estrellas del reto de simulación de la lección
  doneSteps?: string[]; // claves estables (stepKey) de los pasos superados
  completedAt?: string;
}

export interface Note {
  lessonId: string;
  prompt: string;
  text: string;
  date: string;
}

/** Respuesta fallada: se guarda para repasarla (cuaderno de errores). */
export interface Mistake {
  lessonId: string;
  stepKey: string;
  kind: 'quiz' | 'numeric' | 'predict' | 'worked';
  prompt: string;
  given: string;
  date: string;
  fixed?: boolean;
}

export interface Progress {
  version: 1;
  name: string;
  xp: number;
  lessons: Record<string, LessonProgress>;
  cards: Record<string, CardState>;
  missions: Record<string, { stars: number; best?: string; box?: number; due?: string }>;
  notes: Note[];
  katas: Record<string, boolean>;
  activity: Record<string, number>; // fecha → xp ganada ese día
  exams: Record<string, number>; // bloque → mejor nota (%)
  daily: Record<string, string>; // fecha → misión del reto diario completada
  mistakes: Mistake[];
  journal: Record<string, { done: boolean; note: string; date: string }>; // paso «en tu simulador» → hecho en el trabajo
  weekGoal: number; // días de estudio por semana
  simProjects?: Record<string, string>; // proyecto guiado de Dársena → fecha en que se hizo
  createdAt: string;
}

const KEY = 'proxima-progress-v1';

export const todayIso = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
export const addDays = (iso: string, days: number) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return todayIso(d);
};

export function emptyProgress(): Progress {
  return {
    version: 1,
    name: '',
    xp: 0,
    lessons: {},
    cards: {},
    missions: {},
    notes: [],
    katas: {},
    activity: {},
    exams: {},
    daily: {},
    mistakes: [],
    journal: {},
    weekGoal: 4,
    createdAt: todayIso(),
  };
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw) as Progress;
    return { ...emptyProgress(), ...p };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: Progress) {
  localStorage.setItem(KEY, JSON.stringify(p));
}

// ---------- Niveles ----------
export const RANKS = [
  { xp: 0, name: 'Cadete' },
  { xp: 250, name: 'Operador de consola' },
  { xp: 700, name: 'Analista de trayectorias' },
  { xp: 1400, name: 'Ingeniero de dinámica' },
  { xp: 2400, name: 'Ingeniero GNC' },
  { xp: 3800, name: 'Especialista RPO' },
  { xp: 5600, name: 'Director de vuelo' },
];

export function rankOf(xp: number) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1];
  const frac = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { index: i, name: cur.name, next: next?.name, toNext: next ? next.xp - xp : 0, frac };
}

export function streak(activity: Record<string, number>) {
  let n = 0;
  let d = todayIso();
  if (!activity[d]) d = addDays(d, -1); // si hoy aún no has hecho nada, la racha sigue viva
  while (activity[d]) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

// ---------- Repaso espaciado (Leitner con 5 cajas) ----------
export const BOX_DAYS = [0, 1, 3, 7, 16, 35];

export type Grade = 'again' | 'hard' | 'good' | 'easy';

export function gradeCard(c: CardState | undefined, g: Grade): CardState {
  const cur: CardState = c ?? { box: 0, due: todayIso(), reps: 0, lapses: 0 };
  let box = cur.box;
  if (g === 'again') box = 1;
  else if (g === 'hard') box = Math.max(1, box);
  else if (g === 'good') box = Math.min(5, box + 1);
  else box = Math.min(5, box + 2);
  const days = g === 'again' ? 0 : g === 'hard' ? Math.max(1, Math.floor(BOX_DAYS[box] / 2)) : BOX_DAYS[box];
  return {
    box,
    due: addDays(todayIso(), days),
    reps: cur.reps + 1,
    lapses: cur.lapses + (g === 'again' ? 1 : 0),
  };
}

/** Misión del reto diario: determinista por fecha (todos los días una distinta). */
export function dailyIndex(n: number, iso = todayIso()) {
  let h = 2166136261;
  for (const ch of iso) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % n;
}

export function exportProgress(p: Progress) {
  saveText(`proxima-progreso-${todayIso()}.json`, 'application/json', JSON.stringify(p, null, 2));
}
