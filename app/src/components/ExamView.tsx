// Modo examen por bloque: 10 preguntas mezcladas con tiempo; ≥ 80 % = certificado del bloque.
import { useEffect, useMemo, useState } from 'react';
import { Award, Timer } from 'lucide-react';
import { CURRICULUM } from '../data/curriculum';
import { BRANCHES, Branch, Step } from '../data/types';
import type { Api } from '../lib/useProgress';
import { Btn } from './canvas';
import { Rich } from './Rich';

type Q = Extract<Step, { kind: 'quiz' | 'predict' | 'numeric' }> & { lesson: string };
const DURATION = 12 * 60;
const PASS = 0.8;

function pick(branch: Branch): Q[] {
  const pool: Q[] = [];
  CURRICULUM.filter((l) => l.branch === branch).forEach((l) =>
    l.steps.forEach((s) => {
      if (s.kind === 'quiz' || s.kind === 'predict' || s.kind === 'numeric') pool.push({ ...s, lesson: l.title });
    }),
  );
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 10);
}

function correct(q: Q, a: string | number | undefined) {
  if (a === undefined || a === '') return false;
  if (q.kind === 'numeric') {
    const x = parseFloat(String(a).replace(',', '.'));
    return Number.isFinite(x) && Math.abs(x - q.answer) <= Math.abs(q.answer) * q.tol + 1e-9;
  }
  return a === q.answer;
}

export function ExamView({ api }: { api: Api }) {
  const [branch, setBranch] = useState<Branch | null>(null);
  if (!branch)
    return (
      <div className="space-y-4">
        <p className="text-slate-300">
          10 preguntas al azar del bloque, sin pistas, con 12 minutos. Con ≥ 80 % obtienes el <b>certificado</b> del bloque. Repetirlo con preguntas
          distintas es práctica de recuperación pura.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(BRANCHES) as Branch[]).map((b) => {
            const best = api.p.exams[b];
            return (
              <button key={b} onClick={() => setBranch(b)} className="card p-5 text-left hover:border-sky-400/60">
                <div className={`font-semibold ${BRANCHES[b].text}`}>Examen: {BRANCHES[b].name}</div>
                <div className="text-sm text-slate-400 mt-1">
                  {best === undefined ? 'Sin intentos' : `Mejor nota: ${best.toFixed(0)} %`}
                  {best !== undefined && best >= PASS * 100 && <span className="text-amber-300"> · 🏅 certificado</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  return <Exam key={branch} branch={branch} api={api} onExit={() => setBranch(null)} />;
}

function Exam({ branch, api, onExit }: { branch: Branch; api: Api; onExit: () => void }) {
  const qs = useMemo(() => pick(branch), [branch]);
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<(string | number | undefined)[]>([]);
  const [left, setLeft] = useState(DURATION);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setLeft((t) => t - 1), 1000);
    return () => clearInterval(id);
  }, [done]);

  const finish = () => {
    if (done) return;
    setDone(true);
    const score = (qs.filter((q, k) => correct(q, ans[k])).length / qs.length) * 100;
    api.recordExam(branch, score);
  };
  useEffect(() => {
    if (left <= 0) finish();
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done) {
    const ok = qs.map((q, k) => correct(q, ans[k]));
    const score = (ok.filter(Boolean).length / qs.length) * 100;
    return (
      <div className="space-y-4">
        <div className="card p-6 text-center space-y-2 pop">
          {score >= PASS * 100 && <Award className="w-12 h-12 text-amber-400 mx-auto" />}
          <div className="text-3xl font-bold text-white">{score.toFixed(0)} %</div>
          <div className="text-slate-300">{score >= PASS * 100 ? `¡Certificado de ${BRANCHES[branch].name}!` : 'Aún no: repasa los fallos y vuelve a intentarlo.'}</div>
          <Btn onClick={onExit}>Volver</Btn>
        </div>
        {qs.map((q, k) => (
          <div key={k} className={`card p-4 space-y-2 ${ok[k] ? 'border-emerald-500/40' : 'border-rose-500/40'}`}>
            <div className="text-xs text-slate-500">
              {k + 1}. {q.lesson} · {ok[k] ? '✓' : '✗'}
            </div>
            <Rich text={q.prompt} className="text-white" />
            {q.kind === 'numeric' ? (
              <div className="text-sm text-slate-300">
                Tu respuesta: {ans[k] ?? '—'} · Correcta: {q.answer} {q.unit ?? ''}
                <Rich text={q.solution} className="text-slate-400 mt-1" />
              </div>
            ) : (
              <div className="text-sm text-slate-300 space-y-1">
                <div>
                  Correcta: <Rich text={q.options[q.answer]} className="inline" />
                </div>
                <Rich text={q.kind === 'quiz' ? q.feedback[q.answer] : q.reveal} className="text-slate-400" />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  const q = qs[i];
  const mm = Math.floor(left / 60);
  const ss = (left % 60).toString().padStart(2, '0');
  const setA = (v: string | number) => setAns((a) => Object.assign([...a], { [i]: v }));
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div className={`font-semibold ${BRANCHES[branch].text}`}>
          Examen de {BRANCHES[branch].name} · {i + 1}/{qs.length}
        </div>
        <div className={`flex items-center gap-1 font-mono ${left < 60 ? 'text-rose-300' : 'text-slate-300'}`}>
          <Timer className="w-4 h-4" /> {mm}:{ss}
        </div>
      </div>
      <div className="card p-6 space-y-4 rise" key={i}>
        <Rich text={q.prompt} className="text-lg text-white" />
        {q.kind === 'numeric' ? (
          <div className="flex items-center gap-2">
            <input
              value={(ans[i] as string) ?? ''}
              onChange={(e) => setA(e.target.value)}
              className="w-48 rounded-lg bg-slate-900 border border-slate-600 px-3 py-2 font-mono"
              placeholder="resultado"
            />
            {q.unit && <span className="text-slate-400">{q.unit}</span>}
          </div>
        ) : (
          <div className="grid gap-2">
            {q.options.map((o, k) => (
              <button
                key={k}
                onClick={() => setA(k)}
                className={`text-left rounded-xl border px-4 py-2.5 ${ans[i] === k ? 'border-sky-400 bg-sky-400/10' : 'border-slate-600 hover:border-slate-400'}`}
              >
                <Rich text={o} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex justify-between">
        <Btn variant="ghost" disabled={i === 0} onClick={() => setI(i - 1)}>
          Anterior
        </Btn>
        {i < qs.length - 1 ? (
          <Btn variant="primary" onClick={() => setI(i + 1)}>
            Siguiente
          </Btn>
        ) : (
          <Btn variant="success" onClick={finish}>
            Entregar examen
          </Btn>
        )}
      </div>
    </div>
  );
}
