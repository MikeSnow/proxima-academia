// Hilos comunes: los conceptos que reaparecen en robótica, espacio y RPO, con enlaces a cada lección.
import { Network } from 'lucide-react';
import { LESSON_BY_ID } from '../data/curriculum';
import { BRANCHES, Branch } from '../data/types';
import type { Api } from '../lib/useProgress';

interface Thread {
  name: string;
  idea: string;
  where: Partial<Record<Branch, { id: string; as: string }[]>>;
}

export const THREADS: Thread[] = [
  {
    name: 'Integrar un estado',
    idea: 'Todo simulador guarda un estado y lo avanza con una regla de cambio. Lo que cambia es qué hay en el estado.',
    where: {
      bases: [{ id: 'b3-edo', as: 'ẋ = f(x) y Euler a mano' }],
      tronco: [{ id: 't1-estado', as: 'Euler, semi-implícito y RK4' }],
      robotica: [{ id: 'r4-diferencial', as: 'pose (x, y, θ) del robot' }],
      espacio: [{ id: 'e1-dos-cuerpos', as: 'posición y velocidad orbital' }],
      rpo: [{ id: 'c1-cw', as: 'estado relativo de 6 números' }],
    },
  },
  {
    name: 'Marcos de referencia y rotaciones',
    idea: 'La misma flecha tiene números distintos según desde dónde la mires. Las matrices de rotación y los cuaterniones traducen.',
    where: {
      bases: [{ id: 'b1-vectores', as: 'matrices como transformaciones' }],
      tronco: [{ id: 't2-marcos', as: 'mundo, cuerpo y sensor' }, { id: 't3-actitud', as: 'cuaterniones' }],
      robotica: [{ id: 'r1-fk', as: 'cadena de eslabones' }, { id: 'r10-brazo-3d', as: 'matrices DH' }],
      espacio: [{ id: 'e2-elementos', as: 'perifocal → inercial' }],
      rpo: [{ id: 'c1-cw', as: 'inercial → Hill (LVLH)' }],
    },
  },
  {
    name: 'Marcos que giran: Coriolis',
    idea: 'Si tu marco gira, aparecen aceleraciones «ficticias». Son las que hacen que en Hill frenar te adelante.',
    where: {
      tronco: [{ id: 't2-marcos', as: 'derivada en un marco móvil' }],
      robotica: [{ id: 'r6-dron', as: 'velocidad angular del cuerpo' }],
      rpo: [{ id: 'c1-cw', as: '−2ω×v en las ecuaciones de Hill' }, { id: 'c2-nmc', as: 'órbitas relativas naturales' }],
    },
  },
  {
    name: 'Jacobiano y linealización',
    idea: 'Cerca de un punto, cualquier función se parece a una matriz. Esa matriz (el jacobiano) sirve para controlar, estimar y resolver inversas.',
    where: {
      tronco: [{ id: 't6-kalman', as: 'EKF: linealizar la medida' }],
      robotica: [{ id: 'r3-jacobiano', as: 'velocidades de la pinza' }, { id: 'r10-brazo-3d', as: 'τ = JᵀF' }],
      espacio: [{ id: 'e4-od', as: 'sensibilidad de las medidas' }],
      rpo: [{ id: 'c1-cw', as: 'Hill es la linealización de dos cuerpos' }, { id: 'c1b-validez', as: 'hasta dónde vale' }],
    },
  },
  {
    name: 'Realimentación PD',
    idea: 'Corregir con la posición y frenar con la velocidad: el mismo patrón para un motor, un dron, un satélite o un acoplamiento.',
    where: {
      tronco: [{ id: 't4-pid', as: 'PID' }, { id: 't9-frecuencia', as: 'polos y retardos' }],
      robotica: [{ id: 'r6-dron', as: 'lazos en cascada' }, { id: 'r9-impedancia', as: 'muelle virtual' }],
      espacio: [{ id: 'e5-actitud-sat', as: 'rueda de reacción' }],
      rpo: [{ id: 'c4-aproximacion', as: 'control de la aproximación final' }],
    },
  },
  {
    name: 'Estimación con ruido (Kalman)',
    idea: 'Predecir con un modelo y corregir con medidas, pesando cada cosa por su incertidumbre.',
    where: {
      tronco: [{ id: 't6-kalman', as: 'KF lineal' }, { id: 't8-sensores', as: 'sensores reales' }],
      robotica: [{ id: 'r5-odometria', as: 'EKF con balizas' }],
      espacio: [{ id: 'e4-od', as: 'determinación de órbita' }],
      rpo: [{ id: 'c5-nav-relativa', as: 'navegación relativa' }, { id: 'c5b-angulos', as: 'solo ángulos' }],
    },
  },
  {
    name: 'Optimización',
    idea: 'Plantear «lo mejor» como un coste y buscar su mínimo: ganancias, trayectorias, órbitas o ángulos de un brazo.',
    where: {
      tronco: [{ id: 't5-lqr', as: 'LQR' }, { id: 't7-mpc', as: 'MPC' }],
      robotica: [{ id: 'r3-jacobiano', as: 'IK por mínimos cuadrados (DLS)' }, { id: 'r8-planificacion', as: 'A* (camino más corto)' }],
      espacio: [{ id: 'e4-od', as: 'mínimos cuadrados (Gauss-Newton)' }, { id: 'e3-maniobras', as: 'Hohmann (mínimo Δv)' }],
      rpo: [{ id: 'c3-guiado', as: 'guiado de 2 impulsos' }],
    },
  },
  {
    name: 'Restricciones y seguridad',
    idea: 'No basta con llegar: hay zonas prohibidas, límites de actuador y planes que deben ser seguros si algo falla.',
    where: {
      tronco: [{ id: 't7-mpc', as: 'restricciones en el MPC' }],
      robotica: [{ id: 'r8-planificacion', as: 'obstáculos' }],
      espacio: [{ id: 'e6-cohetes', as: 'combustible limitado' }],
      rpo: [{ id: 'c4-aproximacion', as: 'corredor y KOZ' }, { id: 'c9-cam', as: 'evitar colisiones' }],
    },
  },
  {
    name: 'Incertidumbre y Monte Carlo',
    idea: 'Un solo vuelo simulado no prueba nada: hay que lanzar cientos con dispersiones y mirar la estadística.',
    where: {
      tronco: [{ id: 't8-sensores', as: 'ruido realista' }],
      espacio: [{ id: 'e8-arrastre', as: 'densidad atmosférica incierta' }],
      rpo: [{ id: 'c3b-montecarlo', as: 'dispersiones del guiado' }, { id: 'c9-cam', as: 'probabilidad de colisión' }],
    },
  },
];

const COLS: Branch[] = ['bases', 'tronco', 'robotica', 'espacio', 'rpo'];

export function ThreadsView({ api, onOpen }: { api: Api; onOpen: (id: string) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold text-white flex items-center gap-2">
          <Network className="w-6 h-6 text-sky-300" /> Hilos comunes
        </h2>
        <p className="text-slate-400 max-w-3xl">
          Las mismas ideas aparecen disfrazadas en cada bloque. Reconocerlas es lo que convierte un montón de temas en una sola caja de herramientas (y lo
          que hace que un simulador RPO te parezca familiar). Pulsa una celda para abrir la lección.
        </p>
      </div>
      <div className="card p-4 overflow-x-auto">
        <table className="w-full min-w-[1000px] text-sm border-separate border-spacing-1">
          <thead>
            <tr>
              <th className="text-left text-slate-400 font-normal w-56">Concepto</th>
              {COLS.map((b) => (
                <th key={b} className={`text-left font-semibold ${BRANCHES[b].text}`}>
                  {BRANCHES[b].name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {THREADS.map((t) => (
              <tr key={t.name} className="align-top">
                <td className="p-2 rounded-lg bg-slate-900/70">
                  <div className="font-semibold text-white">{t.name}</div>
                  <div className="text-xs text-slate-400 mt-1">{t.idea}</div>
                </td>
                {COLS.map((b) => (
                  <td key={b} className="p-1">
                    <div className="space-y-1">
                      {(t.where[b] ?? []).map((w) => {
                        const l = LESSON_BY_ID[w.id];
                        if (!l) return null;
                        const done = api.isDone(w.id);
                        return (
                          <button
                            key={w.id + w.as}
                            onClick={() => onOpen(w.id)}
                            className={`block w-full text-left rounded-lg border px-2 py-1.5 hover:border-sky-400/60 ${done ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-slate-700 bg-slate-900/40'}`}
                          >
                            <div className="text-white text-xs font-semibold">{l.title}</div>
                            <div className="text-[11px] text-slate-400">{w.as}</div>
                          </button>
                        );
                      })}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
