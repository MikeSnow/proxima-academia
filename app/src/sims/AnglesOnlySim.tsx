// Navegación solo con ángulos (cámara): la distancia no es observable hasta que maniobras.
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, plot, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { M, mAdd, mMul, mT, rng } from '../lib/math';
import { cwPhiPlane, cwPropagate } from '../lib/orbital';
import { N_LEO, P_LEO } from './CwSim';

const SIG_B = 0.2 * (Math.PI / 180);
const DT_MEAS = 10;

function phi4(dt: number): M {
  const { Prr, Prv, Pvr, Pvv } = cwPhiPlane(N_LEO, dt);
  return [
    [...Prr[0], ...Prv[0]],
    [...Prr[1], ...Prv[1]],
    [...Pvr[0], ...Pvv[0]],
    [...Pvr[1], ...Pvv[1]],
  ];
}

export interface AoState {
  s: number[]; // verdad [x,y,vx,vy]
  e: number[]; // estimación
  P: M;
  t: number;
  dv: number;
  rnd: ReturnType<typeof rng>;
  hist: [number, number, number, number][]; // t, rango real, rango estimado, 2σ rango
}

export function aoInit(seed = 4): AoState {
  return {
    s: [0, -500, 0, 0],
    e: [0, -300, 0, 0],
    P: [
      [100, 0, 0, 0],
      [0, 200 * 200, 0, 0],
      [0, 0, 1e-6, 0],
      [0, 0, 0, 1e-6],
    ],
    t: 0,
    dv: 0,
    rnd: rng(seed),
    hist: [],
  };
}

/** Avanza la simulación dt segundos (múltiplos de DT_MEAS) con una medida de ángulo cada DT_MEAS. */
export function aoStep(st: AoState) {
  const F = phi4(DT_MEAS);
  const prop = (v: number[]) => {
    const c = cwPropagate({ x: v[0], y: v[1], z: 0, vx: v[2], vy: v[3], vz: 0 }, N_LEO, DT_MEAS);
    return [c.x, c.y, c.vx, c.vy];
  };
  st.s = prop(st.s);
  st.e = prop(st.e);
  const q = 1e-10;
  st.P = mAdd(mMul(mMul(F, st.P), mT(F)), [
    [q, 0, 0, 0],
    [0, q, 0, 0],
    [0, 0, q, 0],
    [0, 0, 0, q],
  ]);
  st.t += DT_MEAS;
  // medida: ángulo de la línea de visión al objetivo respecto a +V
  const z = Math.atan2(-st.s[0], -st.s[1]) + SIG_B * st.rnd.gauss();
  const [x, y] = st.e;
  const r2 = x * x + y * y;
  const h = Math.atan2(-x, -y);
  const H = [y / r2, -x / r2, 0, 0];
  const PH = st.P.map((row) => row.reduce((s, v, j) => s + v * H[j], 0));
  const S = H.reduce((s, v, i) => s + v * PH[i], 0) + SIG_B * SIG_B;
  const K = PH.map((v) => v / S);
  let inn = z - h;
  inn = Math.atan2(Math.sin(inn), Math.cos(inn));
  st.e = st.e.map((v, i) => v + K[i] * inn);
  st.P = st.P.map((row, i) => row.map((v, j) => v - K[i] * PH[j]));
  const rr = Math.hypot(st.s[0], st.s[1]);
  const re = Math.hypot(st.e[0], st.e[1]);
  // varianza del rango estimado (proyección de P sobre la dirección radial)
  const u = [st.e[0] / re, st.e[1] / re];
  const varR = u[0] * u[0] * st.P[0][0] + 2 * u[0] * u[1] * st.P[0][1] + u[1] * u[1] * st.P[1][1];
  st.hist.push([st.t / P_LEO, rr, re, 2 * Math.sqrt(Math.max(0, varR))]);
}

export function aoManeuver(st: AoState, dvx: number, dvy: number) {
  st.s[2] += dvx * 0.98; // ejecución real 2 % corta
  st.s[3] += dvy * 0.98;
  st.e[2] += dvx;
  st.e[3] += dvy;
  st.P[2][2] += (0.02 * Math.abs(dvx)) ** 2;
  st.P[3][3] += (0.02 * Math.abs(dvy)) ** 2;
  st.dv += Math.hypot(dvx, dvy);
}

export default function AnglesOnlySim({ onResult }: SimProps) {
  const [mag, setMag] = useState(0.05);
  const [warp, setWarp] = useState(80);
  const { report, badge } = useResult(onResult);
  useTicker(200);
  const st = useRef(aoInit());
  const acc = useRef(0);
  const done = useRef(false);
  useEffect(() => {
    st.current = aoInit();
  }, []);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current;
    acc.current += dt * warp;
    while (acc.current >= DT_MEAS && s.t < 3 * P_LEO) {
      acc.current -= DT_MEAS;
      aoStep(s);
    }
    const last = s.hist[s.hist.length - 1];
    if (last && !done.current && s.dv > 0) {
      const errPct = Math.abs(last[2] - last[1]) / last[1];
      const sigPct = last[3] / last[2];
      if (errPct < 0.05 && sigPct < 0.1) {
        done.current = true;
        report({ stars: s.dv <= 0.05 ? 3 : s.dv <= 0.15 ? 2 : 1, detail: `rango ±${(sigPct * 100).toFixed(1)} % con Δv ${s.dv.toFixed(3)}` });
      }
    }
    const half = w * 0.45;
    // vista R-V con la línea de visión
    const S = half / 1400;
    const P = (y: number, x: number): [number, number] => [half - 30 + y * S, h / 2 - x * S];
    const o = P(0, 0);
    ctx.fillStyle = COLORS.amber;
    ctx.fillRect(o[0] - 4, o[1] - 4, 8, 8);
    const c = P(s.s[1], s.s[0]);
    const ce = P(s.e[1], s.e[0]);
    ctx.strokeStyle = 'rgba(245,158,11,0.4)';
    ctx.beginPath();
    ctx.moveTo(c[0], c[1]);
    const L = 1600;
    const ang = Math.atan2(-s.s[0], -s.s[1]);
    ctx.lineTo(c[0] + Math.cos(ang) * L * S, c[1] - Math.sin(ang) * L * S);
    ctx.stroke();
    ctx.fillStyle = COLORS.white;
    ctx.beginPath();
    ctx.arc(c[0], c[1], 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.sky;
    ctx.beginPath();
    ctx.arc(ce[0], ce[1], 6, 0, Math.PI * 2);
    ctx.stroke();
    label(ctx, 'blanco = real · azul = estimado · línea = lo que ve la cámara', 10, 18, COLORS.text, 11);
    label(ctx, `t = ${(s.t / P_LEO).toFixed(2)} órbitas`, 10, h - 10, COLORS.dim, 11);
    plot(
      ctx,
      half + 10,
      10,
      w - half - 20,
      h - 20,
      [
        { data: s.hist.map((r) => [r[0], r[1]]), color: COLORS.white, label: 'rango real' },
        { data: s.hist.map((r) => [r[0], r[2]]), color: COLORS.sky, label: 'rango estimado' },
        { data: s.hist.map((r) => [r[0], r[2] + r[3]]), color: 'rgba(56,189,248,0.4)', dash: [4, 3], label: '±2σ' },
        { data: s.hist.map((r) => [r[0], Math.max(0, r[2] - r[3])]), color: 'rgba(56,189,248,0.4)', dash: [4, 3] },
      ],
      { xMin: 0, xMax: Math.max(0.5, s.t / P_LEO), yMin: 0, yMax: 1100, title: 'distancia al objetivo [m]', xLabel: 'órbitas' },
    );
  };

  const s = st.current;
  const last = s.hist[s.hist.length - 1];
  return (
    <SimShell
      goal={
        <>
          Esperas en la V-bar sin saber a qué distancia estás (el filtro cree 300 m ± 200 m). Solo tienes una <b>cámara</b>: ángulos, sin distancia. Consigue
          que el filtro conozca el rango con error &lt; 5 % y 2σ &lt; 10 %. ★★★ gastando ≤ 0,05 m/s.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Tamaño de la maniobra" value={mag} min={0.01} max={0.2} step={0.01} unit="m/s" onChange={setMag} />
          <div className="grid grid-cols-2 gap-1">
            <Btn onClick={() => aoManeuver(st.current, mag, 0)}>+R</Btn>
            <Btn onClick={() => aoManeuver(st.current, -mag, 0)}>−R</Btn>
            <Btn onClick={() => aoManeuver(st.current, 0, mag)}>+V</Btn>
            <Btn onClick={() => aoManeuver(st.current, 0, -mag)}>−V</Btn>
          </div>
          <Slider label="Aceleración del tiempo" value={warp} min={10} max={400} step={10} digits={0} unit="x" onChange={setWarp} />
          <Btn
            onClick={() => {
              st.current = aoInit(Math.floor(Math.random() * 1000));
              done.current = false;
            }}
          >
            Reiniciar
          </Btn>
          {last && (
            <div className="grid grid-cols-2 gap-2">
              <Stat k="Rango real" v={`${last[1].toFixed(0)} m`} />
              <Stat k="Rango estimado" v={`${last[2].toFixed(0)} m`} good={Math.abs(last[2] - last[1]) / last[1] < 0.05} />
              <Stat k="2σ rango" v={`${((last[3] / last[2]) * 100).toFixed(1)} %`} good={last[3] / last[2] < 0.1} />
              <Stat k="Δv" v={`${s.dv.toFixed(3)} m/s`} />
            </div>
          )}
          <p className="text-[11px] text-slate-500">Observa la banda ±2σ: sin maniobra no se estrecha por mucho que mires. ¿Qué tipo de maniobra informa más?</p>
        </>
      }
    >
      <SimCanvas draw={draw} height={430} />
    </SimShell>
  );
}
