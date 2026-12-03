// Pestaña «Simulador»: Dársena dentro de Próxima, con proyectos guiados que juntan lo aprendido.
import { useEffect, useState } from 'react';
import { Bot, ExternalLink, Terminal } from 'lucide-react';
import { DARSENA_LOCAL, DARSENA_WEB, PROYECTOS_SIM, ProyectoSim } from '../data/simulador';
import { LESSON_BY_ID } from '../data/curriculum';
import type { Api } from '../lib/useProgress';
import { Btn } from './canvas';

export function SimulatorView({ api, onOpen }: { api: Api; onOpen: (id: string) => void }) {
  const [base, setBase] = useState<string | null>(null);
  const [proyecto, setProyecto] = useState<ProyectoSim>(PROYECTOS_SIM[0]);
  const hechos = api.p.simProjects ?? {};

  // ¿Viene Dársena empaquetada (submódulo compilado)? Si no, la web publicada.
  useEffect(() => {
    fetch(DARSENA_LOCAL, { method: 'HEAD' })
      .then((r) => setBase(r.ok ? DARSENA_LOCAL : DARSENA_WEB))
      .catch(() => setBase(DARSENA_WEB));
  }, []);

  const src = base ? `${base}?escena=${proyecto.escena}` : '';
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 flex-wrap">
        <div className="flex-1 min-w-[260px]">
          <h2 className="text-2xl font-semibold text-white flex items-center gap-2">
            <Bot className="w-6 h-6 text-sky-300" /> Simulador
          </h2>
          <p className="text-slate-400 max-w-3xl text-sm">
            Dársena: física de verdad (MuJoCo), sensores con ruido, sesgo y retardo, y conexión opcional con ROS 2. Es el paso siguiente a los
            laboratorios: proyectos completos con robots móviles, un brazo con pinza y el laboratorio RPO (mesa de aire y órbita de Hill).
          </p>
        </div>
        {base && (
          <a href={`${base === DARSENA_LOCAL ? DARSENA_LOCAL : DARSENA_WEB}?escena=${proyecto.escena}`} target="_blank" rel="noreferrer">
            <Btn variant="ghost">
              <ExternalLink className="w-4 h-4" /> Abrir a pantalla completa
            </Btn>
          </a>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-2">
          {PROYECTOS_SIM.map((p) => (
            <button
              key={p.id}
              onClick={() => setProyecto(p)}
              className={`w-full text-left card p-3 transition ${proyecto.id === p.id ? 'border-sky-400/70' : 'hover:border-slate-500'}`}
            >
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-white text-sm">{p.titulo}</span>
                {hechos[p.id] && <span className="text-emerald-300 text-xs">✓</span>}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">escena «{p.escena}»</div>
            </button>
          ))}
        </div>

        <div className="space-y-3 min-w-0">
          <div className="card p-4 space-y-3">
            <div className="font-semibold text-white">{proyecto.titulo}</div>
            <p className="text-sm text-slate-300">{proyecto.objetivo}</p>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="text-slate-500">Se apoya en:</span>
              {proyecto.lecciones.map((id) =>
                LESSON_BY_ID[id] ? (
                  <button key={id} className="text-sky-300 hover:underline" onClick={() => onOpen(id)}>
                    {LESSON_BY_ID[id].title}
                  </button>
                ) : null,
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2 text-sm">
              <div>
                <div className="text-xs uppercase tracking-widest text-amber-300 mb-1">En el navegador o el móvil</div>
                <ol className="list-decimal pl-5 space-y-1 text-slate-300">
                  {proyecto.sinRos.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
              <div>
                <div className="text-xs uppercase tracking-widest text-violet-300 mb-1 flex items-center gap-1">
                  <Terminal className="w-3.5 h-3.5" /> Con ROS 2 (opcional)
                </div>
                <ul className="list-disc pl-5 space-y-1 text-slate-300">
                  {proyecto.conRos.map((s) => (
                    <li key={s} className="font-mono text-[12px]">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Btn
              variant={hechos[proyecto.id] ? 'success' : 'default'}
              onClick={() => {
                if (hechos[proyecto.id]) return;
                api.update((d) => void ((d.simProjects ??= {})[proyecto.id] = new Date().toISOString().slice(0, 10)));
                api.addXp(40);
              }}
            >
              {hechos[proyecto.id] ? `✓ Hecho el ${hechos[proyecto.id]}` : 'Marcar como hecho (+40 XP)'}
            </Btn>
          </div>
          <div className="card overflow-hidden">
            {src ? (
              <iframe key={src} title="Dársena" src={src} className="w-full border-0 bg-slate-950" style={{ height: 'min(720px, calc(100vh - 180px))', minHeight: 420 }} allow="fullscreen" />
            ) : (
              <div className="h-96 grid place-items-center text-slate-500">Cargando el simulador…</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
