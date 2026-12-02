import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Footprints, BookOpen, Brain, Code2, FlaskConical, HelpCircle, ListOrdered, PenLine, Rocket, Sigma, Sparkles, Trophy } from 'lucide-react';
import type { Lesson, Step } from '../data/types';
import { BRANCHES, stepKey } from '../data/types';
import { CURRICULUM } from '../data/curriculum';
import type { Api } from '../lib/useProgress';
import { Btn } from './canvas';
import { StepView } from './steps';
import { Stars } from '../sims/SimShell';
import { FormulaHelp } from './Rich';
import { HELP } from '../data/symbols';

const ICON: Record<Step['kind'], typeof BookOpen> = {
  hook: Sparkles,
  explain: BookOpen,
  predict: Brain,
  sim: FlaskConical,
  quiz: HelpCircle,
  numeric: Sigma,
  order: ListOrdered,
  rpo: Rocket,
  kata: Code2,
  reflect: PenLine,
  worked: Footprints,
};

export function LessonPlayer({
  lesson,
  api,
  onExit,
  onOpen,
  onPractice,
}: {
  lesson: Lesson;
  api: Api;
  onExit: () => void;
  onOpen: (id: string) => void;
  onPractice: (id: string) => void;
}) {
  const lp = api.lesson(lesson.id);
  const keys = lesson.steps.map((s) => stepKey(lesson.id, s));
  const initialDone = new Set(keys.map((k, i) => (lp.done || lp.doneSteps?.includes(k) ? i : -1)).filter((i) => i >= 0));
  const firstPending = keys.findIndex((_, i) => !initialDone.has(i));
  const [idx, setIdx] = useState(lp.done || firstPending < 0 ? 0 : firstPending);
  const [doneSet, setDoneSet] = useState<Set<number>>(initialDone);
  const [finished, setFinished] = useState(false);
  const step = lesson.steps[idx];
  const b = BRANCHES[lesson.branch];

  const doneRef = useRef(doneSet);
  const markDone = (i: number) => (xp = 0) => {
    if (doneRef.current.has(i)) return;
    const n = new Set(doneRef.current);
    n.add(i);
    doneRef.current = n;
    setDoneSet(n);
    api.markStep(lesson.id, keys[i]);
    if (xp) api.addXp(xp);
  };

  const next = () => {
    if (idx < lesson.steps.length - 1) {
      setIdx(idx + 1);
      api.setStep(lesson.id, idx + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      api.completeLesson(lesson.id);
      setFinished(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (finished) {
    const nextLessons = CURRICULUM.filter((l) => !api.isDone(l.id) && l.id !== lesson.id && l.prereqs.every((p) => api.isDone(p) || p === lesson.id)).slice(0, 3);
    const lpNow = api.lesson(lesson.id);
    return (
      <div className="max-w-3xl mx-auto pop">
        <div className="card p-8 text-center space-y-5">
          <Trophy className="w-14 h-14 mx-auto text-amber-400" />
          <h2 className="text-3xl font-bold text-white">¡Lección completada!</h2>
          <p className="text-slate-300">{lesson.title}</p>
          <div className="flex justify-center gap-6 text-sm">
            <div>
              <div className="text-slate-500">Reto</div>
              <Stars n={lpNow.stars} size={20} />
            </div>
            <div>
              <div className="text-slate-500">Preguntas a la primera</div>
              <div className="text-xl font-mono">
                {lpNow.quizRight}/{lpNow.quizTotal}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Tarjetas nuevas</div>
              <div className="text-xl font-mono">+{lesson.cards.length}</div>
            </div>
          </div>
          <p className="text-sm text-slate-400">Sus tarjetas ya están en tu mazo de repaso: vuelve mañana para fijarlas (repaso espaciado).</p>
          {nextLessons.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="text-xs uppercase tracking-widest text-slate-500">Siguiente</div>
              <div className="flex flex-wrap justify-center gap-2">
                {nextLessons.map((l) => (
                  <Btn key={l.id} variant="primary" onClick={() => onOpen(l.id)}>
                    {l.title} <ArrowRight className="w-4 h-4" />
                  </Btn>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-center gap-2">
            <Btn onClick={() => onPractice(lesson.id)}>Practicar con más ejercicios</Btn>
            <Btn variant="ghost" onClick={onExit}>
              Volver al mapa
            </Btn>
          </div>
        </div>
      </div>
    );
  }

  const isDone = doneSet.has(idx);
  return (
    <FormulaHelp.Provider value={HELP[lesson.id]?.symbols ?? null}>
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <Btn variant="ghost" onClick={onExit}>
          <ArrowLeft className="w-4 h-4" /> Mapa
        </Btn>
        <div className="flex-1 min-w-[200px]">
          <div className={`text-xs uppercase tracking-widest ${b.text}`}>{b.name}</div>
          <div className="text-lg font-semibold text-white">{lesson.title}</div>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {lesson.steps.map((s, i) => {
            const Icon = ICON[s.kind];
            const reachable = i <= Math.max(...Array.from(doneSet), -1) + 1 || i <= idx;
            return (
              <button
                key={i}
                title={s.kind}
                disabled={!reachable}
                onClick={() => setIdx(i)}
                className={`w-8 h-8 rounded-lg grid place-items-center border transition ${
                  i === idx ? 'border-sky-400 bg-sky-400/20 text-sky-200' : doneSet.has(i) ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-slate-700 text-slate-500'
                } disabled:opacity-30`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-sky-400 to-amber-400 transition-all" style={{ width: `${((idx + (isDone ? 1 : 0)) / lesson.steps.length) * 100}%` }} />
      </div>

      <div key={idx} className={`card p-6 md:p-8 rise ${step.kind === 'sim' ? '' : 'max-w-3xl mx-auto'}`}>
        <StepView
          step={step}
          ctx={{
            lessonId: lesson.id,
            stepIndex: idx,
            done: markDone(idx),
            completed: isDone,
            recordQuiz: (r) => api.recordQuiz(lesson.id, r),
            recordMission: (k, s, d) => api.recordMission(k, s, d, lesson.id),
            addNote: (prompt, text) => api.addNote(lesson.id, prompt, text),
            existingNote: api.p.notes.find((n) => n.lessonId === lesson.id)?.text,
            markKata: api.markKata,
            kataDone: !!api.p.katas[keys[idx]],
            stepKey: keys[idx],
            mistake: (kind, prompt, given) => api.recordMistake({ lessonId: lesson.id, stepKey: keys[idx], kind, prompt, given }),
            fixMistake: () => api.fixMistake(keys[idx]),
            reviewIdea: (() => {
              const k = lesson.steps.findIndex((s) => s.kind === 'explain');
              return k >= 0 && k < idx ? () => setIdx(k) : undefined;
            })(),
            journal: api.p.journal[keys[idx]],
            setJournal: (d, n) => api.setJournal(keys[idx], d, n),
          }}
        />
      </div>

      <div className={`flex justify-between items-center ${step.kind === 'sim' ? '' : 'max-w-3xl mx-auto'}`}>
        <Btn variant="ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
          <ArrowLeft className="w-4 h-4" /> Anterior
        </Btn>
        <div className="flex gap-2">
          {!isDone && (
            <Btn variant="ghost" onClick={next}>
              Continuar sin completar
            </Btn>
          )}
          <Btn variant={isDone ? 'primary' : 'default'} disabled={!isDone} onClick={next}>
            {idx === lesson.steps.length - 1 ? 'Terminar lección' : 'Continuar'} <ArrowRight className="w-4 h-4" />
          </Btn>
        </div>
      </div>
    </div>
    </FormulaHelp.Provider>
  );
}
