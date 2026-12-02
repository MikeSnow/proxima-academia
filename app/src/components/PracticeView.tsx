// Gimnasio de práctica: ejercicios con números aleatorios de cualquier lección, sin fin.
import { useMemo, useState } from 'react';
import { Dumbbell, Lightbulb, RefreshCw } from 'lucide-react';
import { EXERCISES, Exercise } from '../data/exercises';
import { CURRICULUM, LESSON_BY_ID } from '../data/curriculum';
import { BRANCHES, Branch } from '../data/types';
import { HELP } from '../data/symbols';
import type { Api } from '../lib/useProgress';
import { Btn } from './canvas';
import { FormulaHelp, Rich } from './Rich';

type Source = 'hechas' | 'todo' | string; // o id de lección

function draw(source: Source, isDone: (id: string) => boolean) {
  let ids = Object.keys(EXERCISES);
  if (source === 'hechas') {
    const done = ids.filter(isDone);
    ids = done.length ? done : ids;
  } else if (source !== 'todo') ids = [source];
  const lessonId = ids[Math.floor(Math.random() * ids.length)];
  const list = EXERCISES[lessonId];
  const item = list[Math.floor(Math.random() * list.length)];
  return { lessonId, title: item.title, ex: item.gen() };
}

export function PracticeView({ api, initial }: { api: Api; initial?: string | null }) {
  const [source, setSource] = useState<Source>(initial ?? (CURRICULUM.some((l) => api.isDone(l.id)) ? 'hechas' : 'todo'));
  const [cur, setCur] = useState(() => draw(initial ?? 'todo', api.isDone));
  const [val, setVal] = useState('');
  const [state, setState] = useState<'idle' | 'ok' | 'bad' | 'shown'>('idle');
  const [hint, setHint] = useState(false);
  const [tries, setTries] = useState(0);
  const [session, setSession] = useState({ ok: 0, total: 0, streak: 0 });

  const next = (src = source) => {
    setCur(draw(src, api.isDone));
    setVal('');
    setState('idle');
    setHint(false);
    setTries(0);
  };
  const check = (ex: Exercise) => {
    const x = parseFloat(val.replace(',', '.'));
    if (!Number.isFinite(x)) return;
    // tolerancia relativa; si la respuesta es (casi) cero, se acepta un valor cercano a cero
    const ok = Math.abs(x - ex.answer) <= Math.max(Math.abs(ex.answer) * ex.tol, Math.abs(ex.answer) < 1e-6 ? 0.01 : 1e-9);
    setTries((t) => t + 1);
    if (ok) {
      setState('ok');
      setSession((s) => ({ ok: s.ok + 1, total: s.total + (tries === 0 ? 1 : 0), streak: s.streak + 1 }));
      api.addXp(hint || tries > 0 ? 2 : 5);
    } else {
      setState('bad');
      if (tries === 0) setSession((s) => ({ ...s, total: s.total + 1, streak: 0 }));
    }
  };

  const grouped = useMemo(
    () => (Object.keys(BRANCHES) as Branch[]).map((b) => ({ b, lessons: CURRICULUM.filter((l) => l.branch === b && EXERCISES[l.id]) })),
    [],
  );
  const ex = cur.ex;
  const lesson = LESSON_BY_ID[cur.lessonId];
  return (
    <FormulaHelp.Provider value={HELP[cur.lessonId]?.symbols ?? null}>
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Dumbbell className="w-6 h-6 text-sky-300" />
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-white">Práctica</h2>
            <p className="text-sm text-slate-400">Ejercicios con números nuevos cada vez, para hacer en ratos libres. No cuentan como examen.</p>
          </div>
          <select
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              next(e.target.value);
            }}
            className="rounded-lg bg-slate-900 border border-slate-600 px-3 py-2 text-sm"
          >
            <option value="hechas">Mezcla de lo que he completado</option>
            <option value="todo">Mezcla de todo el curso</option>
            {grouped.map(({ b, lessons }) => (
              <optgroup key={b} label={BRANCHES[b].name}>
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="flex gap-4 text-sm text-slate-400">
          <span>
            Aciertos a la primera: <b className="text-white">{session.ok}</b> / {session.total}
          </span>
          <span>
            Racha: <b className="text-amber-300">{session.streak}</b>
          </span>
        </div>

        <div className="card p-6 space-y-4 rise" key={ex.prompt}>
          <div className={`text-xs uppercase tracking-widest ${BRANCHES[lesson.branch].text}`}>
            {lesson.title} · {cur.title}
          </div>
          <Rich text={ex.prompt} className="text-lg text-white" />
          <div className="flex items-center gap-2 flex-wrap">
            <input
              value={val}
              onChange={(e) => setVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (state === 'ok' || state === 'shown' ? next() : check(ex))}
              placeholder="tu resultado"
              className="w-48 rounded-lg bg-slate-900 border border-slate-600 px-3 py-2 font-mono focus:outline-none focus:border-sky-400"
              autoFocus
            />
            {ex.unit && <span className="text-slate-400">{ex.unit}</span>}
            <Btn variant="primary" onClick={() => check(ex)} disabled={state === 'ok' || state === 'shown'}>
              Comprobar
            </Btn>
            {!hint && state !== 'ok' && (
              <Btn variant="ghost" onClick={() => setHint(true)}>
                <Lightbulb className="w-4 h-4" /> Pista
              </Btn>
            )}
            {tries >= 1 && state === 'bad' && (
              <Btn variant="ghost" onClick={() => setState('shown')}>
                Ver solución
              </Btn>
            )}
          </div>
          {hint && (
            <div className="rise flex gap-2 text-sm bg-amber-400/5 border border-amber-400/20 rounded-lg p-3">
              <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <Rich text={ex.hint} className="text-amber-50" />
            </div>
          )}
          {state === 'bad' && <p className="text-rose-300 text-sm">No es eso (tolerancia {(ex.tol * 100).toFixed(0)} %). Revisa unidades y vuelve a probar.</p>}
          {(state === 'ok' || state === 'shown') && (
            <div className={`rise rounded-xl border p-4 ${state === 'ok' ? 'border-emerald-400/50 bg-emerald-400/5' : 'border-slate-600 bg-slate-800/60'}`}>
              <div className="font-semibold text-white mb-1">{state === 'ok' ? '¡Correcto!' : 'Solución'}</div>
              <Rich text={ex.solution} className="text-slate-200" />
            </div>
          )}
          <div className="flex justify-end">
            <Btn variant={state === 'ok' || state === 'shown' ? 'primary' : 'ghost'} onClick={() => next()}>
              <RefreshCw className="w-4 h-4" /> {state === 'ok' || state === 'shown' ? 'Siguiente' : 'Saltar'}
            </Btn>
          </div>
        </div>
      </div>
    </FormulaHelp.Provider>
  );
}
