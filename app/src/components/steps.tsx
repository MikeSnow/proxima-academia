// Componentes de cada tipo de paso pedagógico.
import React, { Suspense, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Code2, Lightbulb, Play, Rocket, X } from 'lucide-react';
import { Rich } from './Rich';
import { GuideCard, IdeaBox, SymbolTable } from './Guide';
import { Btn } from './canvas';
import type { Step } from '../data/types';
import { SIMS, missionKey } from '../sims';
import type { SimResult } from '../sims/SimShell';
import { PyResult, checkOutput, onPythonStatus, preloadPython, pythonStatus, runPython } from '../lib/python';

export interface StepCtx {
  lessonId: string;
  /** Marca el paso como superado (habilita Continuar) y suma XP. */
  done: (xp?: number) => void;
  completed: boolean;
  recordQuiz: (right: boolean) => void;
  recordMission: (key: string, stars: number, detail: string) => number;
  addNote: (prompt: string, text: string) => void;
  existingNote?: string;
  markKata: (key: string) => void;
  kataDone: boolean;
  stepIndex: number;
  stepKey: string;
  /** Guarda una respuesta fallada en el cuaderno de errores. */
  mistake?: (kind: 'quiz' | 'numeric' | 'predict' | 'worked', prompt: string, given: string) => void;
  /** Acertado a la primera: si estaba en el cuaderno de errores, queda corregido. */
  fixMistake?: () => void;
  /** Salta a la idea clave de la lección (para repasar tras un fallo). */
  reviewIdea?: () => void;
  journal?: { done: boolean; note: string };
  setJournal?: (done: boolean, note: string) => void;
}

/** Tras un fallo: enlace para volver a la idea clave. */
function ReviewIdea({ ctx }: { ctx: StepCtx }) {
  if (!ctx.reviewIdea) return null;
  return (
    <button onClick={ctx.reviewIdea} className="text-xs text-sky-300 hover:text-sky-200 underline underline-offset-2 mt-2">
      Repasar la idea clave de la lección
    </button>
  );
}

function Choice({
  options,
  onPick,
  picked,
  answer,
  revealAll,
}: {
  options: string[];
  onPick: (i: number) => void;
  picked: number | null;
  answer: number;
  revealAll: boolean;
}) {
  return (
    <div className="grid gap-2">
      {options.map((o, i) => {
        const isAns = i === answer;
        const isPick = i === picked;
        const show = revealAll || picked !== null;
        const cls = !show
          ? 'border-slate-600 hover:border-sky-400 hover:bg-sky-400/5'
          : isAns
            ? 'border-emerald-400 bg-emerald-400/10'
            : isPick
              ? 'border-rose-400 bg-rose-400/10'
              : 'border-slate-700 opacity-60';
        return (
          <button
            key={i}
            onClick={() => onPick(i)}
            className={`text-left rounded-xl border px-4 py-3 transition flex gap-3 items-start ${cls}`}
          >
            <span className="font-mono text-xs mt-1 text-slate-400">{String.fromCharCode(65 + i)}</span>
            <span className="flex-1">
              <Rich text={o} />
            </span>
            {show && isAns && <Check className="w-5 h-5 text-emerald-400 shrink-0" />}
            {show && isPick && !isAns && <X className="w-5 h-5 text-rose-400 shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}

export function StepView({ step, ctx }: { step: Step; ctx: StepCtx }) {
  switch (step.kind) {
    case 'hook':
    case 'explain':
      return <Reading step={step} ctx={ctx} />;
    case 'rpo':
      return <RpoBox step={step} ctx={ctx} />;
    case 'predict':
      return <Predict step={step} ctx={ctx} />;
    case 'quiz':
      return <Quiz step={step} ctx={ctx} />;
    case 'numeric':
      return <Numeric step={step} ctx={ctx} />;
    case 'order':
      return <Order step={step} ctx={ctx} />;
    case 'sim':
      return <SimStep step={step} ctx={ctx} />;
    case 'kata':
      return <Kata step={step} ctx={ctx} />;
    case 'reflect':
      return <Reflect step={step} ctx={ctx} />;
    case 'worked':
      return <Worked step={step} ctx={ctx} />;
  }
}

function Reading({ step, ctx }: { step: Extract<Step, { kind: 'hook' | 'explain' }>; ctx: StepCtx }) {
  React.useEffect(() => ctx.done(2), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-4">
      <div className={`text-xs uppercase tracking-[0.2em] ${step.kind === 'hook' ? 'text-amber-300' : 'text-sky-300'}`}>
        {step.kind === 'hook' ? 'Misión' : 'Idea clave'}
      </div>
      <h2 className="text-2xl font-semibold text-white">{step.title}</h2>
      {step.kind === 'explain' && <IdeaBox lessonId={ctx.lessonId} />}
      <Rich text={step.body} className="text-slate-200 text-[1.02rem]" />
      {step.kind === 'explain' && <SymbolTable lessonId={ctx.lessonId} />}
    </div>
  );
}

function RpoBox({ step, ctx }: { step: Extract<Step, { kind: 'rpo' }>; ctx: StepCtx }) {
  React.useEffect(() => ctx.done(2), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-amber-300">
        <Rocket className="w-4 h-4" /> En tu simulador RPO
      </div>
      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/5 p-5">
        <Rich text={step.body} className="text-slate-200" />
      </div>
      {ctx.setJournal && <Journal ctx={ctx} />}
    </div>
  );
}

/** Diario «mi simulador»: marcar que lo has buscado en el simulador del trabajo y apuntar qué encontraste. */
function Journal({ ctx }: { ctx: StepCtx }) {
  const [note, setNote] = useState(ctx.journal?.note ?? '');
  const [done, setDone] = useState(ctx.journal?.done ?? false);
  const [saved, setSaved] = useState(false);
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4 space-y-2">
      <label className="flex items-center gap-2 text-sm text-slate-200">
        <input
          type="checkbox"
          checked={done}
          onChange={(e) => {
            setDone(e.target.checked);
            ctx.setJournal!(e.target.checked, note);
          }}
        />
        Lo he buscado en mi simulador del trabajo
      </label>
      <textarea
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          setSaved(false);
        }}
        rows={2}
        placeholder="¿Dónde está en el código? ¿Qué modelo usa? ¿Qué te sorprendió? (se guarda en Cuaderno → Mi simulador)"
        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
      />
      <div className="flex items-center gap-2">
        <Btn
          onClick={() => {
            ctx.setJournal!(done, note);
            setSaved(true);
          }}
        >
          Guardar en el diario
        </Btn>
        {saved && <span className="text-xs text-emerald-300">Guardado</span>}
      </div>
    </div>
  );
}

function Predict({ step, ctx }: { step: Extract<Step, { kind: 'predict' }>; ctx: StepCtx }) {
  const [picked, setPicked] = useState<number | null>(ctx.completed ? step.answer : null);
  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-[0.2em] text-violet-300">Predice antes de experimentar</div>
      <Rich text={step.prompt} className="text-lg text-white" />
      <p className="text-sm text-slate-400">No cuenta para nota: equivocarse aquí ayuda a aprender (efecto de la predicción).</p>
      <Choice
        options={step.options}
        picked={picked}
        answer={step.answer}
        revealAll={false}
        onPick={(i) => {
          if (picked !== null) return;
          setPicked(i);
          if (i === step.answer) ctx.fixMistake?.();
          else ctx.mistake?.('predict', step.prompt, step.options[i]);
          ctx.done(5);
        }}
      />
      {picked !== null && (
        <div className="rise rounded-xl bg-slate-800/70 border border-slate-600 p-4">
          <div className="font-semibold mb-1 text-white">{picked === step.answer ? '¡Buena intuición!' : 'Es contraintuitivo, ¿verdad?'}</div>
          <Rich text={step.reveal} className="text-slate-200" />
        </div>
      )}
    </div>
  );
}

function Quiz({ step, ctx }: { step: Extract<Step, { kind: 'quiz' }>; ctx: StepCtx }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  const [solved, setSolved] = useState(ctx.completed);
  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-[0.2em] text-sky-300">Comprueba</div>
      <Rich text={step.prompt} className="text-lg text-white" />
      <Choice
        options={step.options}
        picked={picked}
        answer={step.answer}
        revealAll={solved}
        onPick={(i) => {
          if (solved) return;
          setPicked(i);
          const right = i === step.answer;
          if (tries === 0) ctx.recordQuiz(right);
          if (tries === 0 && right) ctx.fixMistake?.();
          if (tries === 0 && !right) ctx.mistake?.('quiz', step.prompt, step.options[i]);
          setTries((t) => t + 1);
          if (right) {
            setSolved(true);
            ctx.done(tries === 0 ? 10 : 4);
          }
        }}
      />
      {picked !== null && (
        <div className={`rise rounded-xl border p-4 ${picked === step.answer ? 'border-emerald-400/50 bg-emerald-400/5' : 'border-rose-400/50 bg-rose-400/5'}`}>
          <Rich text={step.feedback[picked]} className="text-slate-200" />
          {picked !== step.answer && (
            <>
              <p className="text-sm text-slate-400 mt-2">Prueba otra opción.</p>
              <ReviewIdea ctx={ctx} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Numeric({ step, ctx }: { step: Extract<Step, { kind: 'numeric' }>; ctx: StepCtx }) {
  const [val, setVal] = useState('');
  const [hints, setHints] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [state, setState] = useState<'idle' | 'ok' | 'bad' | 'shown'>(ctx.completed ? 'ok' : 'idle');
  const check = () => {
    const x = parseFloat(val.replace(',', '.'));
    if (!Number.isFinite(x)) return;
    const ok = Math.abs(x - step.answer) <= Math.abs(step.answer) * step.tol + 1e-9;
    setAttempts((a) => a + 1);
    if (ok && attempts === 0 && hints === 0) ctx.fixMistake?.();
    if (!ok && attempts === 0) ctx.mistake?.('numeric', step.prompt, `${val}${step.unit ? ' ' + step.unit : ''}`);
    if (ok) {
      setState('ok');
      ctx.done(Math.max(5, 15 - hints * 4));
    } else setState('bad');
  };
  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-[0.2em] text-emerald-300">Calcula</div>
      <Rich text={step.prompt} className="text-lg text-white" />
      <div className="flex items-center gap-2 flex-wrap">
        <input
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && check()}
          placeholder="tu resultado"
          className="w-48 rounded-lg bg-slate-900 border border-slate-600 px-3 py-2 font-mono focus:outline-none focus:border-sky-400"
        />
        {step.unit && <span className="text-slate-400">{step.unit}</span>}
        <Btn variant="primary" onClick={check} disabled={state === 'ok'}>
          Comprobar
        </Btn>
        {hints < step.hints.length && state !== 'ok' && (
          <Btn variant="ghost" onClick={() => setHints((h) => h + 1)}>
            <Lightbulb className="w-4 h-4" /> Pista {hints + 1}
          </Btn>
        )}
        {attempts >= 2 && state !== 'ok' && state !== 'shown' && (
          <Btn
            variant="ghost"
            onClick={() => {
              setState('shown');
              ctx.done(3);
            }}
          >
            Ver solución
          </Btn>
        )}
      </div>
      {state === 'bad' && (
        <div>
          <p className="text-rose-300 text-sm">No es eso (tolerancia {(step.tol * 100).toFixed(0)} %). Revisa unidades y prueba otra vez.</p>
          <ReviewIdea ctx={ctx} />
        </div>
      )}
      {step.hints.slice(0, hints).map((h, i) => (
        <div key={i} className="rise flex gap-2 text-sm text-amber-100 bg-amber-400/5 border border-amber-400/20 rounded-lg p-3">
          <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <Rich text={h} />
        </div>
      ))}
      {(state === 'ok' || state === 'shown') && (
        <div className={`rise rounded-xl border p-4 ${state === 'ok' ? 'border-emerald-400/50 bg-emerald-400/5' : 'border-slate-600 bg-slate-800/60'}`}>
          <div className="font-semibold text-white mb-1">{state === 'ok' ? '¡Correcto!' : 'Solución'}</div>
          <Rich text={step.solution} className="text-slate-200" />
        </div>
      )}
    </div>
  );
}

function shuffle<T>(a: T[], seed: number) {
  const r = [...a];
  let s = seed;
  for (let i = r.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  // garantiza que no salga ya ordenado
  if (r.every((x, i) => x === a[i])) r.reverse();
  return r;
}

function Order({ step, ctx }: { step: Extract<Step, { kind: 'order' }>; ctx: StepCtx }) {
  const initial = useMemo(() => (ctx.completed ? step.items : shuffle(step.items, step.items.join('').length)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [items, setItems] = useState(initial);
  const [checked, setChecked] = useState(ctx.completed);
  const [fails, setFails] = useState(0);
  const correct = items.every((x, i) => x === step.items[i]);
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    setItems(n);
    setChecked(false);
  };
  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-[0.2em] text-teal-300">Ordena el algoritmo</div>
      <Rich text={step.prompt} className="text-lg text-white" />
      <div className="space-y-2">
        {items.map((it, i) => {
          const ok = checked && it === step.items[i];
          return (
            <div
              key={it}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${checked ? (ok ? 'border-emerald-400/60 bg-emerald-400/5' : 'border-rose-400/60 bg-rose-400/5') : 'border-slate-600 bg-slate-900/50'}`}
            >
              <span className="font-mono text-xs text-slate-500 w-5">{i + 1}</span>
              <span className="flex-1 font-mono text-sm">{it}</span>
              <button className="p-1 rounded hover:bg-slate-700" onClick={() => move(i, -1)}>
                <ArrowUp className="w-4 h-4" />
              </button>
              <button className="p-1 rounded hover:bg-slate-700" onClick={() => move(i, 1)}>
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
      <Btn
        variant="primary"
        disabled={checked && correct}
        onClick={() => {
          setChecked(true);
          if (correct) ctx.done(fails === 0 ? 10 : 5);
          else setFails((f) => f + 1);
        }}
      >
        Comprobar orden
      </Btn>
      {checked && correct && (
        <div className="rise rounded-xl border border-emerald-400/50 bg-emerald-400/5 p-4">
          <Rich text={step.explain} className="text-slate-200" />
        </div>
      )}
      {checked && !correct && <p className="text-sm text-rose-300">Las filas en rojo no están en su sitio.</p>}
    </div>
  );
}

function SimStep({ step, ctx }: { step: Extract<Step, { kind: 'sim' }>; ctx: StepCtx }) {
  const Sim = SIMS[step.sim];
  const [res, setRes] = useState<SimResult | null>(null);
  return (
    <div className="space-y-3">
      <div className="text-xs uppercase tracking-[0.2em] text-amber-300">Experimenta</div>
      {step.intro && <p className="text-slate-300">{step.intro}</p>}
      <GuideCard guideKey={missionKey(step.sim, step.mode)} />
      <Suspense fallback={<div className="h-96 grid place-items-center text-slate-500">Cargando simulación…</div>}>
        <Sim
          mode={step.mode}
          onResult={(r) => {
            setRes(r);
            ctx.recordMission(missionKey(step.sim, step.mode), r.stars, r.detail);
            ctx.done(5);
          }}
        />
      </Suspense>
      {!res && !ctx.completed && (
        <p className="text-xs text-slate-500">
          Cumple el objetivo para continuar, o pulsa «Continuar sin completar» si quieres volver más tarde (lo tendrás en el Hangar).
        </p>
      )}
    </div>
  );
}

function Kata({ step, ctx }: { step: Extract<Step, { kind: 'kata' }>; ctx: StepCtx }) {
  const key = ctx.stepKey;
  const [hintsShown, setHintsShown] = useState(0);
  React.useEffect(() => {
    ctx.done(0);
    preloadPython();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-lime-300">
        <Code2 className="w-4 h-4" /> Kata de código
      </div>
      <h2 className="text-xl font-semibold text-white">{step.title}</h2>
      <Rich text={step.body} className="text-slate-200" />
      {step.check && (
        <div className="text-sm rounded-lg bg-lime-400/5 border border-lime-400/20 p-3 text-lime-100">
          <b>Objetivo comprobable:</b> <Rich text={step.check.prompt} className="inline" />. Imprime ese valor al final de tu código: la app lo compara sola con la
          referencia.
        </div>
      )}
      {step.hints && step.hints.length > 0 && (
        <div className="space-y-2">
          {step.hints.slice(0, hintsShown).map((h, i) => (
            <div key={i} className="rise rounded-lg border border-amber-400/25 bg-amber-400/5 p-3 text-sm">
              <div className="text-[11px] uppercase tracking-wider text-amber-300 mb-1">
                Pista {i + 1} · {['la idea', 'la fórmula', 'casi el código'][i] ?? 'más ayuda'}
              </div>
              <Rich text={h} className="text-slate-100" />
            </div>
          ))}
          {hintsShown < step.hints.length && (
            <Btn variant="ghost" onClick={() => setHintsShown(hintsShown + 1)}>
              <Lightbulb className="w-4 h-4" /> {hintsShown === 0 ? '¿Atascado? Ver pista 1' : `Ver pista ${hintsShown + 1}`} de {step.hints.length}
            </Btn>
          )}
        </div>
      )}
      <KataRunner starter={step.starter} solution={step.solution} check={step.check} onPass={() => ctx.markKata(key)} />
      <div className="flex gap-2 items-center">
        <Btn variant={ctx.kataDone ? 'success' : 'default'} onClick={() => ctx.markKata(key)} disabled={ctx.kataDone}>
          {ctx.kataDone ? '✓ Kata hecha' : 'Marcar como hecha (+25 XP)'}
        </Btn>
        <span className="text-xs text-slate-500">Puedes seguir y hacerla más tarde: queda en tu Cuaderno.</span>
      </div>
    </div>
  );
}

/** Editor con Python integrado (Pyodide en el navegador, con numpy). */
function KataRunner({
  starter,
  solution,
  check,
  onPass,
}: {
  starter?: string;
  solution?: string;
  check?: { answer: number; tol: number };
  onPass: () => void;
}) {
  const [code, setCode] = useState(starter ?? '# Escribe tu código aquí y pulsa Ejecutar (Python con numpy)\nimport numpy as np\n\nprint("hola, órbita")\n');
  const [out, setOut] = useState<PyResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [status, setStatus] = useState(pythonStatus());
  const [showSol, setShowSol] = useState(false);
  React.useEffect(() => {
    const off = onPythonStatus(setStatus);
    return () => {
      off();
    };
  }, []);
  const run = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await runPython(code);
      setOut(r);
      if (check) {
        const { ok, last } = checkOutput(r.stdout, check);
        if (ok) {
          setMsg(`✓ Correcto: el último número impreso (${last}) coincide con la referencia.`);
          onPass();
        } else setMsg(`El último número impreso (${Number.isFinite(last) ? last : 'ninguno'}) no coincide con la referencia. Revisa signos y unidades, o mira la solución.`);
      }
    } catch (e) {
      setMsg(`No se pudo cargar Python: ${(e as Error).message}. La primera vez necesita conexión a internet.`);
    }
    setBusy(false);
  };
  const statusTxt = { idle: 'Python sin cargar', loading: 'Cargando Python (solo la primera vez tarda unos segundos)…', ready: 'Python listo (con numpy)', error: 'Python no disponible' }[status];
  return (
    <div className="rounded-xl border border-lime-400/30 bg-slate-950/60 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs uppercase tracking-wider text-lime-300">
          Python en vivo · <span className={status === 'ready' ? 'text-emerald-300' : status === 'error' ? 'text-rose-300' : 'text-slate-400'}>{statusTxt}</span>
        </span>
        <div className="flex gap-2">
          {solution && (
            <Btn variant="ghost" onClick={() => setShowSol(!showSol)}>
              {showSol ? 'Ocultar solución' : 'Ver solución'}
            </Btn>
          )}
          <Btn variant="primary" onClick={run} disabled={busy}>
            <Play className="w-4 h-4" /> {busy ? 'Ejecutando…' : 'Ejecutar'}
          </Btn>
        </div>
      </div>
      <textarea
        value={code}
        onChange={(e) => setCode(e.target.value)}
        spellCheck={false}
        rows={Math.min(22, Math.max(8, code.split('\n').length + 1))}
        onKeyDown={(e) => {
          if (e.key === 'Tab') {
            e.preventDefault();
            const t = e.currentTarget;
            const p = t.selectionStart;
            setCode(code.slice(0, p) + '    ' + code.slice(t.selectionEnd));
            requestAnimationFrame(() => (t.selectionStart = t.selectionEnd = p + 4));
          }
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run();
        }}
        className="w-full font-mono text-[13px] rounded-lg bg-slate-950 border border-slate-700 p-3 text-slate-100 focus:outline-none focus:border-lime-400"
      />
      {out && (
        <pre className="text-[12px] font-mono whitespace-pre-wrap max-h-60 overflow-auto rounded-lg bg-black/60 p-2">
          <span className="text-slate-200">{out.stdout}</span>
          <span className="text-rose-300">{out.stderr}</span>
          <span className="text-slate-500">{`\n[${out.ms} ms]`}</span>
        </pre>
      )}
      {msg && <p className={`text-sm ${msg.startsWith('✓') ? 'text-emerald-300' : 'text-amber-200'}`}>{msg}</p>}
      {showSol && solution && (
        <div className="space-y-1">
          <div className="text-xs text-slate-400">Una solución posible (intenta entenderla línea a línea; puedes copiarla al editor):</div>
          <pre className="text-[12px] font-mono whitespace-pre-wrap rounded-lg bg-slate-900 border border-slate-700 p-3 text-sky-100">{solution}</pre>
          <Btn variant="ghost" onClick={() => setCode(solution)}>
            Copiar al editor
          </Btn>
        </div>
      )}
      <p className="text-[11px] text-slate-500">Ctrl+Enter ejecuta. Python se ejecuta en tu navegador: no hace falta instalar nada ni arrancar ningún servidor.</p>
    </div>
  );
}

function Reflect({ step, ctx }: { step: Extract<Step, { kind: 'reflect' }>; ctx: StepCtx }) {
  const [text, setText] = useState(ctx.existingNote ?? '');
  const [saved, setSaved] = useState(!!ctx.existingNote);
  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-[0.2em] text-pink-300">Técnica Feynman</div>
      <Rich text={step.prompt} className="text-lg text-white" />
      <p className="text-sm text-slate-400">Escribir la explicación con tus palabras fija lo aprendido y destapa lagunas. Se guarda en tu Cuaderno.</p>
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSaved(false);
        }}
        rows={5}
        className="w-full rounded-xl bg-slate-900 border border-slate-600 p-3 focus:outline-none focus:border-sky-400"
        placeholder="Explícalo como si se lo contaras a un compañero nuevo…"
      />
      <div className="flex gap-3 items-center">
        <Btn
          variant="primary"
          disabled={text.trim().length < 30}
          onClick={() => {
            ctx.addNote(step.prompt, text.trim());
            setSaved(true);
            ctx.done(10);
          }}
        >
          Guardar en el cuaderno
        </Btn>
        {saved && <span className="text-emerald-300 text-sm">Guardado ✓</span>}
        {text.trim().length < 30 && <span className="text-xs text-slate-500">mínimo 30 caracteres</span>}
      </div>
    </div>
  );
}

/** Ejemplo resuelto con desvanecimiento: los pasos se revelan de uno en uno y algunos los calculas tú. */
function Worked({ step, ctx }: { step: Extract<Step, { kind: 'worked' }>; ctx: StepCtx }) {
  const [shown, setShown] = useState(ctx.completed ? step.parts.length : 1);
  const [vals, setVals] = useState<string[]>(step.parts.map(() => ''));
  const [state, setState] = useState<('idle' | 'ok' | 'bad' | 'given')[]>(step.parts.map(() => (ctx.completed ? 'ok' : 'idle')));
  const [fails, setFails] = useState<number[]>(step.parts.map(() => 0));
  const allDone = shown >= step.parts.length && step.parts.every((p, i) => !p.ask || state[i] === 'ok' || state[i] === 'given');
  React.useEffect(() => {
    if (allDone && !ctx.completed) {
      const clean = fails.every((f) => f === 0) && !state.includes('given');
      if (clean) ctx.fixMistake?.();
      ctx.done(clean ? 15 : 6);
    }
  }, [allDone]); // eslint-disable-line react-hooks/exhaustive-deps
  const check = (i: number) => {
    const a = step.parts[i].ask!;
    const x = parseFloat(vals[i].replace(',', '.'));
    if (!Number.isFinite(x)) return;
    const ok = Math.abs(x - a.answer) <= Math.abs(a.answer) * a.tol + 1e-9;
    setState(state.map((s, k) => (k === i ? (ok ? 'ok' : 'bad') : s)));
    if (!ok) {
      if (fails[i] === 0) ctx.mistake?.('worked', `${step.title}: ${a.prompt}`, vals[i]);
      setFails(fails.map((f, k) => (k === i ? f + 1 : f)));
    }
  };
  const lastPending = (i: number) => !!step.parts[i].ask && state[i] !== 'ok' && state[i] !== 'given';
  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-[0.2em] text-sky-300">Ejemplo resuelto · los últimos pasos los haces tú</div>
      <h2 className="text-2xl font-semibold text-white">{step.title}</h2>
      <Rich text={step.intro} className="text-slate-200" />
      <ol className="space-y-3">
        {step.parts.slice(0, shown).map((p, i) => {
          const pending = lastPending(i);
          return (
            <li key={i} className="rise rounded-xl border border-slate-700 bg-slate-900/50 p-4 space-y-2">
              <div className="text-xs font-mono text-slate-500">
                Paso {i + 1}
                {p.ask ? ' · te toca' : ''}
              </div>
              {p.ask ? (
                <>
                  <Rich text={p.ask.prompt} className="text-white" />
                  {pending ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        value={vals[i]}
                        onChange={(e) => setVals(vals.map((v, k) => (k === i ? e.target.value : v)))}
                        onKeyDown={(e) => e.key === 'Enter' && check(i)}
                        placeholder="tu resultado"
                        className="w-40 rounded-lg bg-slate-950 border border-slate-600 px-3 py-1.5 font-mono"
                      />
                      {p.ask.unit && <span className="text-slate-400 text-sm">{p.ask.unit}</span>}
                      <Btn variant="primary" onClick={() => check(i)}>
                        Comprobar
                      </Btn>
                      {fails[i] >= 2 && (
                        <Btn variant="ghost" onClick={() => setState(state.map((s, k) => (k === i ? 'given' : s)))}>
                          Ver este paso
                        </Btn>
                      )}
                      {state[i] === 'bad' && <span className="text-rose-300 text-sm">Aún no. Mira el paso anterior: es el mismo razonamiento.</span>}
                    </div>
                  ) : (
                    <div className={`rounded-lg p-3 ${state[i] === 'ok' ? 'bg-emerald-400/5 border border-emerald-400/40' : 'bg-slate-800/60 border border-slate-600'}`}>
                      <Rich text={p.text} className="text-slate-200" />
                    </div>
                  )}
                </>
              ) : (
                <Rich text={p.text} className="text-slate-200" />
              )}
            </li>
          );
        })}
      </ol>
      {shown < step.parts.length && !lastPending(shown - 1) && <Btn onClick={() => setShown(shown + 1)}>Siguiente paso</Btn>}
      {allDone && step.outro && (
        <div className="rise rounded-xl border border-emerald-400/50 bg-emerald-400/5 p-4">
          <Rich text={step.outro} className="text-slate-200" />
        </div>
      )}
    </div>
  );
}
