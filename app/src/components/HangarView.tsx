// Hangar: todas las misiones jugables sueltas, con su mejor puntuación.
import { Suspense, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { MISSIONS, Mission, SIMS, missionKey } from '../sims';
import { BRANCHES } from '../data/types';
import type { Api } from '../lib/useProgress';
import { Stars } from '../sims/SimShell';
import { Btn } from './canvas';
import { GuideCard } from './Guide';

export function HangarView({ api, initial }: { api: Api; initial?: Mission | null }) {
  const [open, setOpen] = useState<Mission | null>(initial ?? null);
  if (open) {
    const Sim = SIMS[open.sim];
    const key = missionKey(open.sim, open.mode);
    return (
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <Btn variant="ghost" onClick={() => setOpen(null)}>
            <ArrowLeft className="w-4 h-4" /> Hangar
          </Btn>
          <div className="text-xl font-semibold text-white">{open.title}</div>
          <Stars n={api.p.missions[key]?.stars ?? 0} />
        </div>
        <GuideCard guideKey={key} open={!(api.p.missions[key]?.stars)} />
        <div className="card p-5">
          <Suspense fallback={<div className="h-96 grid place-items-center text-slate-500">Cargando…</div>}>
            <Sim mode={open.mode} onResult={(r) => api.recordMission(key, r.stars, r.detail)} />
          </Suspense>
        </div>
      </div>
    );
  }
  const total = MISSIONS.length * 3;
  const got = MISSIONS.reduce((s, m) => s + (api.p.missions[missionKey(m.sim, m.mode)]?.stars ?? 0), 0);
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-2xl font-semibold text-white">Hangar de misiones</h2>
          <p className="text-slate-400">Todas las simulaciones como retos sueltos. Vuelve a por las tres estrellas: es práctica deliberada.</p>
        </div>
        <div className="text-amber-300 font-mono">
          ★ {got} / {total}
        </div>
      </div>
      {(['bases', 'tronco', 'robotica', 'espacio', 'rpo'] as const).map((b) => (
        <div key={b} className="space-y-2">
          <div className={`text-sm font-semibold ${BRANCHES[b].text}`}>{BRANCHES[b].name}</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MISSIONS.filter((m) => m.branch === b).map((m) => {
              const st = api.p.missions[missionKey(m.sim, m.mode)];
              return (
                <button key={missionKey(m.sim, m.mode)} onClick={() => setOpen(m)} className="card p-4 text-left hover:border-sky-400/60 transition hover:-translate-y-0.5">
                  <div className="flex justify-between items-start gap-2">
                    <div className="font-semibold text-white">{m.title}</div>
                    <Stars n={st?.stars ?? 0} size={14} />
                  </div>
                  <div className="text-sm text-slate-400 mt-1">{m.blurb}</div>
                  {st?.best && <div className="text-[11px] text-slate-500 mt-2 font-mono">{st.best}</div>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
