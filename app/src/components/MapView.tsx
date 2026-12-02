// Mapa de habilidades: cinco columnas (bases, tronco, robótica, espacio, RPO) con líneas de prerrequisitos.
import { CheckCircle2, Clock, Lock, Play, Repeat, ArrowRight, CalendarCheck } from 'lucide-react';
import { MISSIONS, Mission } from '../sims';
import { dailyIndex, todayIso } from '../lib/storage';
import { CURRICULUM, LESSON_BY_ID } from '../data/curriculum';
import { BRANCHES, Branch } from '../data/types';
import type { Api } from '../lib/useProgress';
import { Stars } from '../sims/SimShell';
import { Btn } from './canvas';

const COLS: Branch[] = ['bases', 'tronco', 'robotica', 'espacio', 'rpo'];
const NC = COLS.length;
const ROW_H = 124;
const STROKE: Record<Branch, string> = { bases: '#cbd5e1', tronco: '#38bdf8', robotica: '#34d399', espacio: '#a78bfa', rpo: '#f59e0b' };

export function MapView({ api, onOpen, goReview, onMission }: { api: Api; onOpen: (id: string) => void; goReview: () => void; onMission: (m: Mission) => void }) {
  const daily = MISSIONS[dailyIndex(MISSIONS.length)];
  const dailyDone = !!api.p.daily[todayIso()];
  const pos: Record<string, { col: number; row: number }> = {};
  COLS.forEach((b, col) => CURRICULUM.filter((l) => l.branch === b).forEach((l, row) => (pos[l.id] = { col, row })));
  const rows = Math.max(...Object.values(pos).map((p) => p.row)) + 1;
  const H = rows * ROW_H;
  const cx = (col: number) => ((col + 0.5) / NC) * 1000;
  const cy = (row: number) => row * ROW_H + ROW_H / 2;

  const inProgress = CURRICULUM.find((l) => !api.isDone(l.id) && api.lesson(l.id).step > 0);
  const nextUp = inProgress ?? CURRICULUM.find((l) => !api.isDone(l.id) && l.prereqs.every(api.isDone));
  const doneCount = CURRICULUM.filter((l) => api.isDone(l.id)).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        {nextUp ? (
          <div className="card p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-amber-300">{inProgress ? 'Continúa donde lo dejaste' : 'Tu siguiente misión'}</div>
              <div className="text-2xl font-semibold text-white mt-1">{nextUp.title}</div>
              <div className="text-slate-400">{nextUp.subtitle}</div>
            </div>
            <div className="flex items-center gap-3">
              <Btn variant="primary" onClick={() => onOpen(nextUp.id)}>
                <Play className="w-4 h-4" /> {inProgress ? 'Continuar' : 'Empezar'}
              </Btn>
              <span className="text-sm text-slate-500 flex items-center gap-1">
                <Clock className="w-4 h-4" /> ~{nextUp.minutes} min · {nextUp.steps.length} pasos
              </span>
            </div>
          </div>
        ) : (
          <div className="card p-6 text-xl text-amber-200">¡Has completado todo el curso! Repasa en el Hangar y con tus tarjetas.</div>
        )}
        <div className="card p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-violet-300">Repaso espaciado</div>
              <div className="text-3xl font-mono text-white">{api.dueCards.length}</div>
              <div className="text-sm text-slate-400">tarjetas pendientes hoy</div>
            </div>
            <Repeat className="w-10 h-10 text-violet-400/60" />
          </div>
          <Btn onClick={goReview} disabled={api.dueCards.length === 0}>
            Repasar ahora <ArrowRight className="w-4 h-4" />
          </Btn>
          <div className="text-xs text-slate-500">
            {doneCount}/{CURRICULUM.length} lecciones completadas
          </div>
        </div>
      </div>

      <div className={`card p-4 flex items-center gap-4 flex-wrap ${dailyDone ? 'border-emerald-500/40' : 'border-amber-400/40'}`}>
        <CalendarCheck className={`w-8 h-8 ${dailyDone ? 'text-emerald-400' : 'text-amber-300'}`} />
        <div className="flex-1 min-w-[200px]">
          <div className="text-xs uppercase tracking-[0.2em] text-amber-300">Reto del día</div>
          <div className="text-white font-semibold">
            {daily.title} <span className="text-slate-400 font-normal">· {daily.blurb}</span>
          </div>
        </div>
        {dailyDone ? (
          <span className="text-emerald-300 text-sm">✓ Completado hoy (+50 XP)</span>
        ) : (
          <Btn variant="primary" onClick={() => onMission(daily)}>
            Jugar (+50 XP)
          </Btn>
        )}
      </div>

      <div className="card p-4 overflow-x-auto">
        <div className="grid grid-cols-5 min-w-[1100px] mb-2">
          {COLS.map((b) => (
            <div key={b} className="px-3">
              <div className={`font-semibold ${BRANCHES[b].text}`}>{BRANCHES[b].name}</div>
              <div className="text-xs text-slate-500 leading-snug">{BRANCHES[b].desc}</div>
            </div>
          ))}
        </div>
        <div className="relative min-w-[1100px]" style={{ height: H }}>
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none">
            {CURRICULUM.flatMap((l) =>
              l.prereqs.map((pid) => {
                const a = pos[pid];
                const b = pos[l.id];
                const x1 = cx(a.col);
                const y1 = cy(a.row);
                const x2 = cx(b.col);
                const y2 = cy(b.row);
                const done = api.isDone(pid);
                const d =
                  a.col === b.col
                    ? `M ${x1} ${y1} L ${x2} ${y2}`
                    : `M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;
                return (
                  <path
                    key={`${pid}-${l.id}`}
                    d={d}
                    fill="none"
                    stroke={STROKE[LESSON_BY_ID[pid].branch]}
                    strokeOpacity={done ? 0.55 : 0.16}
                    strokeWidth={done ? 2.5 : 1.5}
                    strokeDasharray={done ? '' : '6 6'}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              }),
            )}
          </svg>
          {CURRICULUM.map((l) => {
            const p = pos[l.id];
            const lp = api.lesson(l.id);
            const done = lp.done;
            const unlocked = l.prereqs.every(api.isDone);
            const missing = l.prereqs.filter((x) => !api.isDone(x)).map((x) => LESSON_BY_ID[x].title);
            const br = BRANCHES[l.branch];
            return (
              <button
                key={l.id}
                onClick={() => onOpen(l.id)}
                title={missing.length ? `Recomendado antes: ${missing.join(', ')}` : l.subtitle}
                className={`absolute text-left rounded-xl border px-3 py-2.5 transition hover:-translate-y-0.5 hover:shadow-lg ${
                  done
                    ? 'bg-slate-900 border-emerald-500/50'
                    : unlocked
                      ? `bg-slate-900 border-slate-600 ring-1 ${br.ring} ring-opacity-40`
                      : 'bg-slate-950 border-slate-800 opacity-70'
                }`}
                style={{ left: `calc(${(p.col / NC) * 100}% + 8px)`, width: `calc(${100 / NC}% - 16px)`, top: p.row * ROW_H + 12, height: ROW_H - 24 }}
              >
                <div className="flex items-start gap-2 h-full">
                  <div className={`w-1.5 self-stretch rounded-full ${br.color} ${done || unlocked ? '' : 'opacity-30'}`} />
                  <div className="flex-1 min-w-0 flex flex-col h-full">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-white text-sm truncate">{l.title}</span>
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : !unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      ) : null}
                    </div>
                    <div className="text-xs text-slate-400 line-clamp-2 leading-snug">{l.subtitle}</div>
                    <div className="mt-auto flex items-center justify-between text-[11px] text-slate-500">
                      <span>{lp.step > 0 && !done ? `paso ${lp.step + 1}/${l.steps.length}` : `~${l.minutes} min`}</span>
                      <Stars n={lp.stars} size={12} />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <details className="card p-5 text-sm text-slate-300">
        <summary className="cursor-pointer font-semibold text-white">Cómo está diseñado este curso (y por qué)</summary>
        <ul className="list-disc pl-6 mt-3 space-y-1.5">
          <li>
            <b>Predecir → experimentar → explicar</b>: antes de cada simulación apuestas qué pasará. Equivocarte en algo contraintuitivo (como CW) es lo que
            más fija el aprendizaje.
          </li>
          <li>
            <b>Retos con objetivo y estrellas</b> en simulaciones de física real (las mismas ecuaciones que tu simulador), no animaciones de adorno.
          </li>
          <li>
            <b>Práctica de recuperación</b>: preguntas con retroalimentación por cada opción, problemas numéricos con pistas graduadas y "ordena el algoritmo".
          </li>
          <li>
            <b>Repaso espaciado</b> (Leitner): las tarjetas de cada lección vuelven a 1, 3, 7, 16 y 35 días. Y un <b>quiz mezclado</b> que intercala temas.
          </li>
          <li>
            <b>Técnica Feynman</b>: explicar con tus palabras; queda en tu Cuaderno. <b>Katas</b>: llevar cada idea a código en tu repo.
          </li>
          <li>
            <b>Puente al trabajo</b>: cada lección termina conectando con lo que debes buscar en tu simulador RPO. El mapa es una guía: puedes abrir cualquier
            lección aunque no hayas hecho las anteriores.
          </li>
        </ul>
      </details>
    </div>
  );
}
