// Arrastre diferencial: controlar la separación entre dos satélites solo cambiando su resistencia atmosférica.
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { rk4, rng } from '../lib/math';
import { MU_EARTH, R_EARTH } from '../lib/orbital';

const A = (R_EARTH + 450) * 1000;
const N = Math.sqrt((MU_EARTH * 1e9) / A ** 3);
const V = N * A;
const RHO0 = 2.0e-12; // kg/m³ a 450 km con actividad solar media
const B_T = 0.01; // m²/kg del objetivo (Cd·A/m)
export const B_LOW = 0.005;
export const B_HIGH = 0.02;
export const GOAL = { y: 50000, tol: 5000, rate: 1000 }; // m, m, m/día

export interface DragState {
  s: number[]; // [x, y, vx, vy] en m
  t: number; // s
  high: boolean;
  dens: number; // factor de densidad actual
  hist: [number, number, number][]; // día, y km, x m
  done: boolean;
  rnd: ReturnType<typeof rng>;
}

export function dragInit(seed = 2): DragState {
  return { s: [0, 0, 0, 0], t: 0, high: true, dens: 1, hist: [[0, 0, 0]], done: false, rnd: rng(seed) };
}

export function diffAccel(high: boolean, dens: number) {
  const q = 0.5 * RHO0 * dens * V * V;
  return -q * ((high ? B_HIGH : B_LOW) - B_T);
}

/** Avanza 0,1 días (pasos de 60 s). La densidad cambia cada día por la actividad solar. */
export function dragDay(st: DragState, activity: number) {
  if (Math.round(st.t / 8640) % 10 === 0) st.dens = activity * Math.max(0.4, 1 + 0.25 * st.rnd.gauss());
  const a = diffAccel(st.high, st.dens);
  const f = (_t: number, v: number[]) => [v[2], v[3], 3 * N * N * v[0] + 2 * N * v[3], -2 * N * v[2] + a];
  for (let k = 0; k < 144; k++) {
    st.s = rk4(f, st.t, st.s, 60);
    st.t += 60;
  }
  st.hist.push([st.t / 86400, st.s[1] / 1000, st.s[0]]);
}

/** Deriva media a lo largo de la V-bar en m/día (sin la oscilación orbital). */
export function driftRate(s: number[]) {
  return -(6 * N * s[0] + 3 * s[3]) * 86400;
}

export function dragOk(st: DragState) {
  return Math.abs(st.s[1] - GOAL.y) < GOAL.tol && Math.abs(driftRate(st.s)) < GOAL.rate;
}

export default function DragSim({ onResult }: SimProps) {
  const [activity, setActivity] = useState(1);
  const [running, setRunning] = useState(false);
  const { report, badge } = useResult(onResult);
  useTicker(150);
  const st = useRef(dragInit());
  const acc = useRef(0);
  useEffect(() => {
    st.current = dragInit();
  }, []);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current;
    if (running && !s.done && s.t < 20 * 86400) {
      acc.current += dt;
      while (acc.current > 0.06) {
        acc.current -= 0.06;
        dragDay(s, activity);
        if (dragOk(s)) {
          s.done = true;
          setRunning(false);
          const days = s.t / 86400;
          report({ stars: days <= 7 ? 3 : days <= 10 ? 2 : 1, detail: `formación a ${(s.s[1] / 1000).toFixed(1)} km en ${days.toFixed(0)} días` });
        }
      }
    }
    const ph = (h - 30) / 2;
    plot(
      ctx,
      10,
      10,
      w - 20,
      ph,
      [{ data: s.hist.map((r) => [r[0], r[1]]), color: COLORS.sky, label: 'separación V-bar [km]' }],
      {
        xMin: 0,
        xMax: Math.max(12, s.t / 86400),
        yMin: -10,
        yMax: 80,
        title: 'separación a lo largo de la órbita [km]',
        hLines: [
          { y: (GOAL.y + GOAL.tol) / 1000, color: 'rgba(163,230,53,0.6)' },
          { y: (GOAL.y - GOAL.tol) / 1000, color: 'rgba(163,230,53,0.6)' },
        ],
      },
    );
    plot(ctx, 10, 20 + ph, w - 20, ph, [{ data: s.hist.map((r) => [r[0], r[2]]), color: COLORS.violet, label: 'diferencia de altura [m]' }], {
      xMin: 0,
      xMax: Math.max(12, s.t / 86400),
      title: 'diferencia de altura R [m]',
      xLabel: 'días',
    });
    label(ctx, s.high ? 'modo: ALTA resistencia (panel de frente)' : 'modo: BAJA resistencia (panel de canto)', w - 290, 28, s.high ? COLORS.amber : COLORS.teal, 12);
  };

  const s = st.current;
  return (
    <SimShell
      goal={
        <>
          Dos satélites a 450 km empiezan juntos. Sin motores: solo puedes poner los paneles de frente (<b>más resistencia</b> que el otro) o de canto (
          <b>menos</b>). Lleva la separación a <b>50 ± 5 km por delante</b> y párala (deriva &lt; 1 km/día). La densidad cambia cada día con la actividad
          solar. ★★★ en ≤ 7 días.
        </>
      }
      status={badge}
      side={
        <>
          <div className="flex gap-2">
            <Btn variant={s.high ? 'primary' : 'default'} onClick={() => (st.current.high = true)}>
              Alta resistencia
            </Btn>
            <Btn variant={!s.high ? 'primary' : 'default'} onClick={() => (st.current.high = false)}>
              Baja resistencia
            </Btn>
          </div>
          <Slider label="Actividad solar (densidad)" value={activity} min={0.3} max={3} step={0.1} digits={1} unit="×" onChange={setActivity} />
          <div className="flex gap-2">
            <Btn variant="primary" onClick={() => setRunning(!running)} disabled={s.done}>
              {running ? '⏸ Pausa' : '▶ Avanzar días'}
            </Btn>
            <Btn
              onClick={() => {
                st.current = dragInit(Math.floor(Math.random() * 1000));
                setRunning(false);
              }}
            >
              Reiniciar
            </Btn>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Día" v={(s.t / 86400).toFixed(1)} />
            <Stat k="Separación" v={`${(s.s[1] / 1000).toFixed(1)} km`} good={Math.abs(s.s[1] - GOAL.y) < GOAL.tol} />
            <Stat k="Deriva" v={`${(driftRate(s.s) / 1000).toFixed(2)} km/día`} good={Math.abs(driftRate(s.s)) < GOAL.rate} />
            <Stat k="Δa diferencial" v={`${(diffAccel(s.high, s.dens) * 1e6).toFixed(2)} µm/s²`} />
          </div>
          <p className="text-[11px] text-slate-500">
            Paradoja: más resistencia ⇒ pierdes energía ⇒ bajas ⇒ vas más rápido ⇒ adelantas. Constelaciones como la de Planet se mantienen así, sin
            combustible.
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={430} />
    </SimShell>
  );
}
