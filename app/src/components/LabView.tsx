// Laboratorio: un patio de juegos libre por bloque, sin estrellas ni objetivos.
import { Suspense, useState } from 'react';
import { ArrowLeft, FlaskConical, Lightbulb } from 'lucide-react';
import { LABS, Lab, SIMS, missionKey } from '../sims';
import { BRANCHES } from '../data/types';
import { Btn } from './canvas';
import { GuideCard } from './Guide';

export function LabView({ onSimulador }: { onSimulador?: () => void }) {
  const [open, setOpen] = useState<Lab | null>(null);
  if (open) {
    const Sim = SIMS[open.sim];
    return (
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <Btn variant="ghost" onClick={() => setOpen(null)}>
            <ArrowLeft className="w-4 h-4" /> Laboratorio
          </Btn>
          <div className="text-xl font-semibold text-white">{open.title}</div>
        </div>
        <GuideCard guideKey={missionKey(open.sim, open.mode)} open={false} />
        <details className="card p-4 text-sm" open>
          <summary className="cursor-pointer font-semibold text-amber-200 flex items-center gap-2">
            <Lightbulb className="w-4 h-4" /> Preguntas para investigar
          </summary>
          <ul className="list-disc pl-6 mt-2 space-y-1 text-slate-300">
            {open.ideas.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </details>
        <div className="card p-5">
          <Suspense fallback={<div className="h-96 grid place-items-center text-slate-500">Cargando…</div>}>
            <Sim mode={open.mode} />
          </Suspense>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold text-white flex items-center gap-2">
          <FlaskConical className="w-6 h-6 text-teal-300" /> Laboratorio
        </h2>
        <p className="text-slate-400 max-w-3xl">
          Un patio de juegos por bloque: sin estrellas ni objetivos. Monta tus propios experimentos, rompe cosas a propósito y comprueba tus hipótesis. Es la
          forma más rápida de pasar de «me lo sé» a «lo entiendo».
        </p>
      </div>
      {onSimulador && (
        <button onClick={onSimulador} className="card p-4 w-full text-left border-sky-400/40 hover:border-sky-300 transition">
          <div className="text-sm font-semibold text-sky-200">¿Quieres ir más allá? Dársena, el simulador completo →</div>
          <div className="text-xs text-slate-400 mt-1">
            Física 3D, sensores con ruido y retardo, robots móviles, un brazo con pinza y el laboratorio RPO, con proyectos guiados y conexión con ROS 2.
          </div>
        </button>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {LABS.map((l) => (
          <button key={l.sim + (l.mode ?? '')} onClick={() => setOpen(l)} className="card p-5 text-left hover:border-teal-400/60 transition hover:-translate-y-0.5 space-y-2">
            <div className={`text-xs uppercase tracking-widest ${BRANCHES[l.branch].text}`}>{BRANCHES[l.branch].name}</div>
            <div className="text-lg font-semibold text-white">{l.title}</div>
            <div className="text-sm text-slate-400">{l.blurb}</div>
            <div className="text-xs text-slate-500 italic">p. ej.: {l.ideas[0]}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
