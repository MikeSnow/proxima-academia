// Estado global del progreso con persistencia y operaciones de alto nivel.
import { useCallback, useEffect, useState } from 'react';
import { ALL_CARDS, CURRICULUM, LESSON_BY_ID } from '../data/curriculum';
import { stepKey } from '../data/types';
import { Grade, LessonProgress, Mistake, Progress, addDays, dailyIndex, gradeCard, loadProgress, saveProgress, todayIso } from './storage';
import { MISSIONS, missionKey } from '../sims';

export type Api = ReturnType<typeof useProgress>;

/** Convierte datos antiguos (pasos por índice) a claves estables. */
function migrate(p: Progress): Progress {
  const katas: Record<string, boolean> = {};
  for (const k of Object.keys(p.katas)) {
    const m = k.match(/^(.+):(\d+)$/);
    const l = m && LESSON_BY_ID[m[1]];
    const s = l && l.steps[Number(m![2])];
    katas[s ? stepKey(l!.id, s) : k] = true;
  }
  p.katas = katas;
  for (const l of CURRICULUM) {
    const lp = p.lessons[l.id];
    if (lp && !lp.doneSteps) lp.doneSteps = l.steps.slice(0, lp.done ? l.steps.length : lp.step).map((s) => stepKey(l.id, s));
  }
  return p;
}

const emptyLesson = (): LessonProgress => ({ step: 0, done: false, quizRight: 0, quizTotal: 0, stars: 0 });

export function useProgress() {
  const [p, setP] = useState<Progress>(() => migrate(loadProgress()));
  const [xpToast, setXpToast] = useState<{ id: number; n: number } | null>(null);

  useEffect(() => saveProgress(p), [p]);

  const update = useCallback((fn: (d: Progress) => void) => {
    setP((prev) => {
      const d: Progress = structuredClone(prev);
      fn(d);
      return d;
    });
  }, []);

  const addXp = useCallback(
    (n: number) => {
      if (n <= 0) return;
      update((d) => {
        d.xp += n;
        const t = todayIso();
        d.activity[t] = (d.activity[t] ?? 0) + n;
      });
      setXpToast({ id: Date.now(), n });
    },
    [update],
  );

  const lesson = (id: string) => p.lessons[id] ?? emptyLesson();
  const isDone = (id: string) => !!p.lessons[id]?.done;

  const setStep = (id: string, step: number) =>
    update((d) => {
      const l = d.lessons[id] ?? emptyLesson();
      l.step = Math.max(l.step, step);
      d.lessons[id] = l;
    });

  const markStep = (id: string, key: string) =>
    update((d) => {
      const l = d.lessons[id] ?? emptyLesson();
      l.doneSteps = Array.from(new Set([...(l.doneSteps ?? []), key]));
      d.lessons[id] = l;
    });

  const recordQuiz = (id: string, right: boolean) =>
    update((d) => {
      const l = d.lessons[id] ?? emptyLesson();
      l.quizTotal++;
      if (right) l.quizRight++;
      d.lessons[id] = l;
    });

  const completeLesson = (id: string) => {
    const already = isDone(id);
    update((d) => {
      const l = d.lessons[id] ?? emptyLesson();
      l.done = true;
      l.completedAt = l.completedAt ?? todayIso();
      d.lessons[id] = l;
      // las tarjetas de la lección entran en el mazo de repaso
      LESSON_BY_ID[id].cards.forEach((_, i) => {
        const cid = `${id}#${i}`;
        if (!d.cards[cid]) d.cards[cid] = { box: 0, due: todayIso(), reps: 0, lapses: 0 };
      });
    });
    if (!already) addXp(30);
  };

  /** Registra estrellas de una simulación (lección o hangar). Devuelve las estrellas nuevas ganadas. */
  const recordMission = (key: string, stars: number, detail: string, lessonId?: string) => {
    const prev = p.missions[key]?.stars ?? 0;
    const gained = Math.max(0, stars - prev);
    update((d) => {
      const m = d.missions[key] ?? { stars: 0 };
      if (stars > m.stars) Object.assign(m, { stars, best: detail });
      // cada vez que superas una misión, vuelve más tarde (1, 3, 7, 16, 35 días)
      const box = Math.min(5, (m.box ?? 0) + 1);
      m.box = box;
      m.due = addDays(todayIso(), [0, 1, 3, 7, 16, 35][box]);
      d.missions[key] = m;
      if (lessonId) {
        const l = d.lessons[lessonId] ?? emptyLesson();
        l.stars = Math.max(l.stars, stars);
        d.lessons[lessonId] = l;
      }
    });
    if (gained) addXp(gained * 15);
    // reto diario: +50 XP una vez al día por completar la misión del día (con cualquier nota)
    const today = todayIso();
    const dm = MISSIONS[dailyIndex(MISSIONS.length, today)];
    if (stars > 0 && key === missionKey(dm.sim, dm.mode) && !p.daily[today]) {
      update((d) => {
        d.daily[today] = key;
      });
      addXp(50);
    }
    return gained;
  };

  const gradeReview = (cardId: string, g: Grade) => {
    update((d) => {
      d.cards[cardId] = gradeCard(d.cards[cardId], g);
    });
    addXp(g === 'again' ? 1 : 3);
  };

  const addNote = (lessonId: string, prompt: string, text: string) =>
    update((d) => {
      const i = d.notes.findIndex((n) => n.lessonId === lessonId && n.prompt === prompt);
      const note = { lessonId, prompt, text, date: todayIso() };
      if (i >= 0) d.notes[i] = note;
      else d.notes.unshift(note);
    });

  const deleteNote = (idx: number) =>
    update((d) => {
      d.notes.splice(idx, 1);
    });

  const markKata = (key: string) => {
    if (p.katas[key]) return;
    update((d) => {
      d.katas[key] = true;
    });
    addXp(25);
  };

  const recordExam = (branch: string, score: number) => {
    const prev = p.exams[branch] ?? -1;
    update((d) => {
      d.exams[branch] = Math.max(d.exams[branch] ?? 0, score);
    });
    if (score >= 80 && prev < 80) addXp(100);
    else addXp(Math.round(score / 10));
  };

  /** Guarda un fallo (uno por paso: el último). */
  const recordMistake = (m: Omit<Mistake, 'date'>) =>
    update((d) => {
      d.mistakes = d.mistakes.filter((x) => x.stepKey !== m.stepKey);
      d.mistakes.unshift({ ...m, date: todayIso() });
      d.mistakes = d.mistakes.slice(0, 200);
    });

  /** Marca un fallo como corregido al acertarlo después. */
  const fixMistake = (key: string) => {
    if (!p.mistakes.some((x) => x.stepKey === key && !x.fixed)) return;
    update((d) => {
      d.mistakes.forEach((x) => {
        if (x.stepKey === key) x.fixed = true;
      });
    });
    addXp(5);
  };

  const setJournal = (key: string, done: boolean, note: string) =>
    update((d) => {
      d.journal[key] = { done, note, date: todayIso() };
    });

  const dueMissions = MISSIONS.filter((m) => {
    const s = p.missions[missionKey(m.sim, m.mode)];
    return s && s.due && s.due <= todayIso();
  });

  const dueCards = ALL_CARDS.filter((c) => p.cards[c.id] && p.cards[c.id].due <= todayIso());

  return {
    p,
    setP,
    update,
    addXp,
    lesson,
    isDone,
    setStep,
    markStep,
    recordQuiz,
    completeLesson,
    recordMission,
    gradeReview,
    addNote,
    deleteNote,
    markKata,
    recordExam,
    recordMistake,
    fixMistake,
    setJournal,
    dueCards,
    dueMissions,
    xpToast,
  };
}
