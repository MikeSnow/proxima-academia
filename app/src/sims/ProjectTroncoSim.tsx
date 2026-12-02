// Proyecto del tronco común: apuntado de un satélite en un eje con bucle digital, filtro de Kalman y control con saturación.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { rng } from '../lib/math';

const J = 10; // kg·m²
const TMAX = 0.05; // N·m
const TARGET = 60; // grados
const SIG_ST = 0.3; // ruido del star tracker [°]
const T_END = 120;
const D = Math.PI / 180;

export interface TroncoParams {
  dt: number; // periodo del bucle de control [s]
  qLog: number; // log10 del ruido de proceso supuesto (rad²/s⁴)
  rSig: number; // σ supuesto del sensor [°]
  kp: number;
  kd: number;
}

export function runTronco(p: TroncoParams, seed = 3) {
  const R = rng(seed);
  // verdad (integrada fino con RK4 entre ciclos de control: el mando se mantiene constante, ZOH)
  let th = 0;
  let w = 0;
  // estimación del filtro [θ, ω] y covarianza
  let xe = [0, 0];
  let P = [
    [(2 * D) ** 2, 0],
    [0, (0.5 * D) ** 2],
  ];
  const q = 10 ** p.qLog;
  const r = (p.rSig * D) ** 2;
  const rows: { t: number; th: number; est: number; u: number }[] = [];
  let u = 0;
  let sqErr = 0;
  let nErr = 0;
  let lastOut = 0;
  let unstable = false;
  for (let t = 0; t < T_END; t += p.dt) {
    // --- software de vuelo: medir, estimar, controlar ---
    const z = th + SIG_ST * D * R.gauss();
    // predicción con el mando aplicado en el ciclo anterior
    const a = u / J;
    xe = [xe[0] + xe[1] * p.dt + 0.5 * a * p.dt * p.dt, xe[1] + a * p.dt];
    const dt2 = p.dt * p.dt;
    P = [
      [P[0][0] + 2 * p.dt * P[0][1] + dt2 * P[1][1] + (q * dt2 * dt2) / 4, P[0][1] + p.dt * P[1][1] + (q * dt2 * p.dt) / 2],
      [P[0][1] + p.dt * P[1][1] + (q * dt2 * p.dt) / 2, P[1][1] + q * dt2],
    ];
    const S = P[0][0] + r;
    const K = [P[0][0] / S, P[1][0] / S];
    const y = z - xe[0];
    xe = [xe[0] + K[0] * y, xe[1] + K[1] * y];
    P = [
      [(1 - K[0]) * P[0][0], (1 - K[0]) * P[0][1]],
      [P[1][0] - K[1] * P[0][0], P[1][1] - K[1] * P[0][1]],
    ];
    u = Math.max(-TMAX, Math.min(TMAX, p.kp * (TARGET * D - xe[0]) - p.kd * xe[1]));
    // --- mundo real durante el periodo dt ---
    const sub = Math.max(1, Math.ceil(p.dt / 0.01));
    const h = p.dt / sub;
    for (let k = 0; k < sub; k++) {
      // doble integrador con par constante: exacto
      th += w * h + (0.5 * u * h * h) / J;
      w += (u / J) * h;
    }
    const err = (th / D - TARGET);
    if (Math.abs(err) > 1) lastOut = t;
    if (t > T_END - 30) {
      sqErr += err * err;
      nErr++;
    }
    if (Math.abs(th / D) > 1000) {
      unstable = true;
      break;
    }
    rows.push({ t, th: th / D, est: xe[0] / D, u });
  }
  return { rows, rms: unstable ? Infinity : Math.sqrt(sqErr / Math.max(1, nErr)), settle: unstable ? Infinity : lastOut, unstable };
}

export function troncoStars(r: ReturnType<typeof runTronco>) {
  if (r.unstable || r.rms > 0.1 || r.settle > 45) return 0;
  if (r.rms < 0.04 && r.settle < 38) return 3;
  if (r.rms < 0.06) return 2;
  return 1;
}

export default function ProjectTroncoSim({ onResult }: SimProps) {
  const [p, setP] = useState<TroncoParams>({ dt: 1, qLog: -4, rSig: 0.05, kp: 0.5, kd: 0.5 });
  const { report, badge } = useResult(onResult);
  const r = useMemo(() => runTronco(p), [p]);
  const stars = troncoStars(r);
  const reveal = useRef(0);
  const set = <K extends keyof TroncoParams>(k: K) => (v: TroncoParams[K]) => {
    reveal.current = 0;
    setP((q) => ({ ...q, [k]: v }));
  };
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    reveal.current = Math.min(1, reveal.current + dt / 2.5);
    const rows = r.rows.slice(0, Math.max(2, Math.floor(r.rows.length * reveal.current)));
    const ph = (h - 30) / 3;
    plot(
      ctx, 10, 8, w - 20, ph,
      [
        { data: rows.map((x) => [x.t, x.th]), color: COLORS.white, label: 'ángulo real' },
        { data: rows.map((x) => [x.t, x.est]), color: COLORS.sky, label: 'estimado (KF)' },
      ],
      { xMin: 0, xMax: T_END, yMin: -10, yMax: 90, title: 'ángulo [°]', hLines: [{ y: TARGET, color: 'rgba(163,230,53,0.9)', label: 'objetivo 60°' }] },
    );
    plot(
      ctx, 10, 14 + ph, w - 20, ph,
      [{ data: rows.filter((x) => x.t > 20).map((x) => [x.t, x.th - TARGET]), color: COLORS.amber, label: 'error real' }],
      { xMin: 0, xMax: T_END, yMin: -0.5, yMax: 0.5, title: 'error de apuntado [°] (zoom)', hLines: [{ y: 0.1, color: 'rgba(163,230,53,0.7)', label: '±0,1°' }, { y: -0.1, color: 'rgba(163,230,53,0.7)' }] },
    );
    plot(
      ctx, 10, 20 + 2 * ph, w - 20, ph,
      [{ data: rows.map((x) => [x.t, x.u * 1000]), color: COLORS.violet, label: 'par [mN·m]' }],
      { xMin: 0, xMax: T_END, yMin: -55, yMax: 55, title: 'par de la rueda (satura en ±50 mN·m)', xLabel: 't [s]' },
    );
  };
  return (
    <SimShell
      goal={
        <>
          <b>Proyecto del tronco común.</b> El software de vuelo de un satélite debe girar 60° y mantener el apuntado. Cada ciclo: lee un star tracker con ruido
          (σ = 0,3°), estima con un <b>filtro de Kalman</b>, calcula el par con un <b>PD</b> (la rueda satura en 50 mN·m) y lo aplica hasta el siguiente ciclo.
          Requisitos: asentado (±1°) antes de 45 s y error RMS &lt; 0,1° en los últimos 30 s. ★★ &lt; 0,06° · ★★★ &lt; 0,04° y asentado antes de 38 s.
        </>
      }
      status={badge}
      side={
        <>
          <div className="text-xs uppercase tracking-wider text-slate-400">1 · Bucle digital (integración y muestreo)</div>
          <Slider label="Periodo del bucle dt" value={p.dt} min={0.05} max={2} step={0.05} unit="s" onChange={set('dt')} />
          <div className="text-xs uppercase tracking-wider text-slate-400">2 · Estimación (Kalman)</div>
          <Slider label="log₁₀ q (ruido de proceso supuesto)" value={p.qLog} min={-12} max={-2} step={0.25} onChange={set('qLog')} />
          <Slider label="σ del sensor supuesta" value={p.rSig} min={0.01} max={2} step={0.01} unit="°" onChange={set('rSig')} />
          <div className="text-xs uppercase tracking-wider text-slate-400">3 · Control (PD)</div>
          <Slider label="Kp [N·m/rad]" value={p.kp} min={0.005} max={1} step={0.005} digits={3} onChange={set('kp')} />
          <Slider label="Kd [N·m·s/rad]" value={p.kd} min={0} max={3} step={0.05} onChange={set('kd')} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Asentado (±1°)" v={r.settle === Infinity ? 'inestable' : `${r.settle.toFixed(1)} s`} good={r.settle < 45} />
            <Stat k="RMS final" v={r.rms === Infinity ? '—' : `${r.rms.toFixed(3)}°`} good={r.rms < 0.1} />
            <Stat k="ωn = √(Kp/J)" v={`${Math.sqrt(p.kp / J).toFixed(3)} rad/s`} />
            <Stat k="ζ = Kd/(2√(Kp J))" v={(p.kd / (2 * Math.sqrt(p.kp * J))).toFixed(2)} good={p.kd / (2 * Math.sqrt(p.kp * J)) > 0.6} />
          </div>
          <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `RMS ${r.rms.toFixed(3)}°, asentado en ${r.settle.toFixed(0)} s` })}>
            Entregar proyecto
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={470} />
    </SimShell>
  );
}
