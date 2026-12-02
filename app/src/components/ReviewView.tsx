// Repaso: tarjetas con repetición espaciada y quiz intercalado de lecciones completadas.
import { useMemo, useState } from 'react';
import { AlertTriangle, GraduationCap, Layers, Rocket, Shuffle } from 'lucide-react';
import { StepView } from './steps';
import { stepKey } from '../data/types';
import { ExamView } from './ExamView';
import type { Mission } from '../sims';
import { missionKey } from '../sims';
import { Stars } from '../sims/SimShell';
import { ALL_CARDS, CURRICULUM, LESSON_BY_ID } from '../data/curriculum';
import type { Step } from '../data/types';
import type { Api } from '../lib/useProgress';
import { BOX_DAYS, Grade } from '../lib/storage';
import { Btn } from './canvas';
import { Rich } from './Rich';

type QuizStep = Extract<Step, { kind: 'quiz' | 'predict' }>;

export function ReviewView({ api, onMission }: { api: Api; onMission: (m: Mission) => void }) {
  const [mode, setMode] = useState<'cards' | 'mix' | 'exam' | 'skills' | 'errors'>(api.dueCards.length === 0 && api.dueMissions.length > 0 ? 'skills' : 'cards');
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex gap-2 flex-wrap">
        <Btn variant={mode === 'cards' ? 'primary' : 'default'} onClick={() => setMode('cards')}>
          <Layers className="w-4 h-4" /> Tarjetas ({api.dueCards.length})
        </Btn>
        <Btn variant={mode === 'mix' ? 'primary' : 'default'} onClick={() => setMode('mix')}>
          <Shuffle className="w-4 h-4" /> Quiz mezclado
        </Btn>
        <Btn variant={mode === 'skills' ? 'primary' : 'default'} onClick={() => setMode('skills')}>
          <Rocket className="w-4 h-4" /> Retos ({api.dueMissions.length})
        </Btn>
        <Btn variant={mode === 'exam' ? 'primary' : 'default'} onClick={() => setMode('exam')}>
          <GraduationCap className="w-4 h-4" /> Examen
        </Btn>
        <Btn variant={mode === 'errors' ? 'primary' : 'default'} onClick={() => setMode('errors')}>
          <AlertTriangle className="w-4 h-4" /> Errores ({api.p.mistakes.filter((m) => !m.fixed).length})
        </Btn>
      </div>
      {mode === 'errors' ? (
        <Mistakes api={api} />
      ) : mode === 'cards' ? (
        <Cards api={api} />
      ) : mode === 'mix' ? (
        <Mixed api={api} />
      ) : mode === 'skills' ? (
        <div className="space-y-3">
          <p className="text-slate-300 text-sm">
            Las habilidades también se olvidan. Los retos que ya superaste vuelven a los 1, 3, 7, 16 y 35 días: vuelve a ganarlos para fijarlos.
          </p>
          {api.dueMissions.length === 0 ? (
            <div className="card p-6 text-center text-slate-400">Ningún reto pendiente hoy.</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {api.dueMissions.map((m) => (
                <button key={missionKey(m.sim, m.mode)} onClick={() => onMission(m)} className="card p-4 text-left hover:border-sky-400/60">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">{m.title}</span>
                    <Stars n={api.p.missions[missionKey(m.sim, m.mode)]?.stars ?? 0} size={14} />
                  </div>
                  <div className="text-sm text-slate-400">{m.blurb}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <ExamView api={api} />
      )}
    </div>
  );
}

function Cards({ api }: { api: Api }) {
  const [queue] = useState(() => api.dueCards.map((c) => c.id));
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const total = Object.keys(api.p.cards).length;
  const boxes = [0, 1, 2, 3, 4, 5].map((b) => Object.values(api.p.cards).filter((c) => c.box === b).length);

  if (queue.length === 0 || i >= queue.length)
    return (
      <div className="card p-8 text-center space-y-3">
        <div className="text-2xl text-white">{queue.length === 0 ? 'Nada pendiente hoy' : '¡Repaso de hoy terminado!'}</div>
        <p className="text-slate-400">
          {total === 0 ? 'Completa lecciones para llenar tu mazo.' : 'Vuelve mañana: las tarjetas reaparecen justo cuando estás a punto de olvidarlas.'}
        </p>
        <BoxBar boxes={boxes} />
      </div>
    );

  const card = ALL_CARDS.find((c) => c.id === queue[i])!;
  const grade = (g: Grade) => {
    api.gradeReview(card.id, g);
    setFlip(false);
    setI(i + 1);
  };
  return (
    <div className="space-y-4">
      <div className="text-sm text-slate-400">
        Tarjeta {i + 1} de {queue.length} · {LESSON_BY_ID[card.lessonId].title}
      </div>
      <div className="card p-8 min-h-[260px] flex flex-col justify-center gap-6 pop" key={card.id}>
        <Rich text={card.q} className="text-xl text-white text-center" />
        {flip ? (
          <div className="border-t border-slate-700 pt-5">
            <Rich text={card.a} className="text-lg text-sky-200 text-center" />
          </div>
        ) : (
          <div className="text-center">
            <Btn variant="primary" onClick={() => setFlip(true)}>
              Mostrar respuesta
            </Btn>
            <p className="text-xs text-slate-500 mt-2">Intenta responder de memoria antes (en voz alta o en papel).</p>
          </div>
        )}
      </div>
      {flip && (
        <div className="grid grid-cols-4 gap-2">
          <Btn variant="danger" onClick={() => grade('again')}>
            Otra vez
          </Btn>
          <Btn onClick={() => grade('hard')}>Difícil</Btn>
          <Btn variant="primary" onClick={() => grade('good')}>
            Bien
          </Btn>
          <Btn variant="success" onClick={() => grade('easy')}>
            Fácil
          </Btn>
        </div>
      )}
      <BoxBar boxes={boxes} />
    </div>
  );
}

function BoxBar({ boxes }: { boxes: number[] }) {
  return (
    <div className="flex gap-2 justify-center text-xs">
      {boxes.map((n, b) => (
        <div key={b} className="text-center">
          <div className="w-14 h-10 rounded-lg bg-slate-800 border border-slate-700 grid place-items-center font-mono text-white">{n}</div>
          <div className="text-slate-500 mt-1">{b === 0 ? 'nuevas' : `caja ${b} · ${BOX_DAYS[b]}d`}</div>
        </div>
      ))}
    </div>
  );
}

function Mixed({ api }: { api: Api }) {
  const pool = useMemo(() => {
    const done = CURRICULUM.filter((l) => api.isDone(l.id));
    const src = done.length ? done : [];
    const qs: { lessonId: string; s: QuizStep }[] = [];
    src.forEach((l) => l.steps.forEach((s) => (s.kind === 'quiz' || s.kind === 'predict') && qs.push({ lessonId: l.id, s })));
    for (let k = qs.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [qs[k], qs[j]] = [qs[j], qs[k]];
    }
    return qs.slice(0, 8);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  if (pool.length === 0) return <div className="card p-8 text-center text-slate-300">El quiz mezclado usa preguntas de lecciones completadas. ¡Completa alguna primero!</div>;
  if (i >= pool.length)
    return (
      <div className="card p-8 text-center space-y-2">
        <div className="text-2xl text-white">
          {score}/{pool.length} correctas
        </div>
        <p className="text-slate-400">Intercalar temas cuesta más que repasar en bloque, pero se recuerda mucho mejor.</p>
      </div>
    );
  const { lessonId, s } = pool[i];
  const fb = s.kind === 'quiz' ? (picked !== null ? s.feedback[picked] : '') : s.reveal;
  return (
    <div className="card p-6 space-y-4 rise" key={i}>
      <div className="text-xs text-slate-500">
        {i + 1}/{pool.length} · {LESSON_BY_ID[lessonId].title}
      </div>
      <Rich text={s.prompt} className="text-lg text-white" />
      <div className="grid gap-2">
        {s.options.map((o, k) => (
          <button
            key={k}
            disabled={picked !== null}
            onClick={() => {
              setPicked(k);
              if (k === s.answer) {
                setScore(score + 1);
                api.addXp(4);
              }
            }}
            className={`text-left rounded-xl border px-4 py-2.5 ${
              picked === null ? 'border-slate-600 hover:border-sky-400' : k === s.answer ? 'border-emerald-400 bg-emerald-400/10' : k === picked ? 'border-rose-400 bg-rose-400/10' : 'border-slate-700 opacity-60'
            }`}
          >
            <Rich text={o} />
          </button>
        ))}
      </div>
      {picked !== null && (
        <>
          <div className="rounded-xl bg-slate-800/60 border border-slate-600 p-4">
            <Rich text={fb} className="text-slate-200" />
          </div>
          <Btn
            variant="primary"
            onClick={() => {
              setPicked(null);
              setI(i + 1);
            }}
          >
            Siguiente
          </Btn>
        </>
      )}
    </div>
  );
}

/** Cuaderno de errores: las preguntas falladas vuelven hasta que las aciertas a la primera. */
function Mistakes({ api }: { api: Api }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [showFixed, setShowFixed] = useState(false);
  const list = api.p.mistakes.filter((m) => showFixed || !m.fixed);
  const find = (key: string) => {
    for (const l of CURRICULUM) for (const s of l.steps) if (stepKey(l.id, s) === key) return { l, s };
    return null;
  };
  if (openKey) {
    const f = find(openKey);
    const m = api.p.mistakes.find((x) => x.stepKey === openKey);
    return (
      <div className="space-y-3">
        <Btn variant="ghost" onClick={() => setOpenKey(null)}>
          ← Volver a la lista
        </Btn>
        {!f ? (
          <div className="card p-6 text-slate-400">Esta pregunta ya no existe en el curso.</div>
        ) : (
          <div className="card p-6">
            {m && <div className="text-xs text-rose-300 mb-3">La otra vez respondiste: {m.given || '(vacío)'}</div>}
            <StepView
              key={openKey}
              step={f.s}
              ctx={{
                lessonId: f.l.id,
                stepIndex: 0,
                stepKey: openKey,
                done: () => undefined,
                completed: false,
                recordQuiz: () => undefined,
                recordMission: () => 0,
                addNote: () => undefined,
                markKata: () => undefined,
                kataDone: false,
                fixMistake: () => api.fixMistake(openKey),
              }}
            />
            {api.p.mistakes.find((x) => x.stepKey === openKey)?.fixed && <div className="mt-4 text-emerald-300 text-sm">✓ Corregido: sale de tu lista de errores (+5 XP).</div>}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-slate-300 text-sm">
        Cada pregunta que fallas a la primera queda aquí. Vuelve a intentarla otro día: si la aciertas a la primera (sin pistas), sale de la lista. Los
        errores son la parte más valiosa de lo que has estudiado.
      </p>
      <label className="flex items-center gap-2 text-sm text-slate-400">
        <input type="checkbox" checked={showFixed} onChange={(e) => setShowFixed(e.target.checked)} /> Mostrar también los corregidos
      </label>
      {list.length === 0 ? (
        <div className="card p-6 text-center text-slate-400">Sin errores pendientes. Cuando falles una pregunta aparecerá aquí.</div>
      ) : (
        list.map((m) => (
          <button key={m.stepKey} onClick={() => setOpenKey(m.stepKey)} className={`card p-4 w-full text-left hover:border-sky-400/60 ${m.fixed ? 'opacity-60' : ''}`}>
            <div className="flex justify-between text-xs text-slate-500">
              <span>
                {LESSON_BY_ID[m.lessonId]?.title ?? m.lessonId} · {m.kind}
              </span>
              <span>{m.fixed ? '✓ corregido' : m.date}</span>
            </div>
            <div className="text-slate-100 mt-1 line-clamp-2">
              <Rich text={m.prompt} />
            </div>
          </button>
        ))
      )}
    </div>
  );
}
