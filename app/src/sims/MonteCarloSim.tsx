// Monte Carlo del guiado de dos impulsos: errores de ejecución y de navegación, con y sin corrección intermedia.
import { useMemo, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { CWState, cwPropagate, cwTwoImpulse } from '../lib/orbital';
import { rng } from '../lib/math';
import { N_LEO, P_LEO } from './CwSim';

export interface McParams {
  magErr: number; // σ relativo del módulo del impulso
  angErr: number; // σ de apuntado (grados)
  navPos: number; // σ de posición del navegador (m)
  navVel: number; // σ de velocidad del navegador (m/s)
  correction: boolean;
  corrAt: number; // fracción de T
  cases: number;
}

const R0: [number, number] = [0, -2000];
const RF: [number, number] = [0, -100];
const T = 0.5 * P_LEO;
const TOL = 15;

export function runMC(p: McParams, seed = 1) {
  const R = rng(seed);
  const exec = (dv: [number, number]): [number, number] => {
    const k = 1 + p.magErr * R.gauss();
    const a = ((p.angErr * Math.PI) / 180) * R.gauss();
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [k * (c * dv[0] - s * dv[1]), k * (s * dv[0] + c * dv[1])];
  };
  const est = (s: CWState): [number, number, number, number] => [
    s.x + p.navPos * R.gauss(),
    s.y + p.navPos * R.gauss(),
    s.vx + p.navVel * R.gauss(),
    s.vy + p.navVel * R.gauss(),
  ];
  const arrivals: [number, number][] = [];
  let ok = 0;
  let dvSum = 0;
  for (let i = 0; i < p.cases; i++) {
    let s: CWState = { x: R0[0], y: R0[1], z: 0, vx: 0, vy: 0, vz: 0 };
    let dv = 0;
    let e = est(s);
    const plan = cwTwoImpulse([e[0], e[1]], [e[2], e[3]], RF, T, N_LEO)!;
    let d = exec(plan.dv1);
    s = { ...s, vx: s.vx + d[0], vy: s.vy + d[1] };
    dv += Math.hypot(...plan.dv1);
    let tNow = 0;
    if (p.correction) {
      const tc = p.corrAt * T;
      s = cwPropagate(s, N_LEO, tc);
      tNow = tc;
      e = est(s);
      const re = cwTwoImpulse([e[0], e[1]], [e[2], e[3]], RF, T - tc, N_LEO);
      if (re) {
        d = exec(re.dv1);
        s = { ...s, vx: s.vx + d[0], vy: s.vy + d[1] };
        dv += Math.hypot(...re.dv1);
      }
    }
    s = cwPropagate(s, N_LEO, T - tNow);
    e = est(s);
    d = exec([-e[2], -e[3]]);
    s = { ...s, vx: s.vx + d[0], vy: s.vy + d[1] };
    dv += Math.hypot(e[2], e[3]);
    const miss = Math.hypot(s.x - RF[0], s.y - RF[1]);
    if (miss < TOL) ok++;
    dvSum += dv;
    arrivals.push([s.y - RF[1], s.x - RF[0]]);
  }
  return { arrivals, success: ok / p.cases, meanDv: dvSum / p.cases };
}

export function mcStars(r: { success: number; meanDv: number }) {
  if (r.success >= 0.97 && r.meanDv <= 1.3) return 3;
  if (r.success >= 0.9) return 2;
  if (r.success >= 0.75) return 1;
  return 0;
}

export default function MonteCarloSim({ onResult }: SimProps) {
  const [p, setP] = useState<McParams>({ magErr: 0.03, angErr: 1, navPos: 2, navVel: 0.001, correction: false, corrAt: 0.5, cases: 300 });
  const [seed, setSeed] = useState(1);
  const { report, badge } = useResult(onResult);
  const res = useMemo(() => runMC(p, seed), [p, seed]);
  const stars = mcStars(res);
  const set = (k: keyof McParams) => (v: number | boolean) => setP((q) => ({ ...q, [k]: v }));

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const maxR = Math.max(30, ...res.arrivals.map(([a, b]) => Math.hypot(a, b))) * 1.1;
    const S = Math.min(w, h) / 2 / Math.min(maxR, 400);
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();
    ctx.strokeStyle = COLORS.lime;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, TOL * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [y, x] of res.arrivals) {
      const ok = Math.hypot(x, y) < TOL;
      ctx.fillStyle = ok ? 'rgba(163,230,53,0.7)' : 'rgba(251,113,133,0.7)';
      ctx.beginPath();
      ctx.arc(cx + y * S, cy - x * S, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    label(ctx, `llegadas alrededor del punto de espera (−100 m) · círculo = ±${TOL} m · ancho ${(w / S).toFixed(0)} m`, 10, 18, COLORS.text, 11);
    label(ctx, 'V-bar →   +R ↑', 10, h - 10, COLORS.dim, 11);
  };

  return (
    <SimShell
      goal={
        <>
          Mismo guiado de dos impulsos (−2 km → −100 m en media órbita), ahora con <b>errores reales</b>: ejecución del impulso, apuntado y navegación. Lanza
          {` ${p.cases}`} casos. ★ ≥ 75 % dentro de ±15 m · ★★ ≥ 90 % · ★★★ ≥ 97 % con Δv medio ≤ 1,3 m/s.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="σ módulo del impulso" value={p.magErr * 100} min={0} max={10} step={0.5} digits={1} unit="%" onChange={(v) => set('magErr')(v / 100)} />
          <Slider label="σ apuntado" value={p.angErr} min={0} max={5} step={0.1} digits={1} unit="°" onChange={set('angErr')} />
          <Slider label="σ navegación (posición)" value={p.navPos} min={0} max={20} step={0.5} digits={1} unit="m" onChange={set('navPos')} />
          <Slider label="σ navegación (velocidad)" value={p.navVel * 1000} min={0} max={10} step={0.5} digits={1} unit="mm/s" onChange={(v) => set('navVel')(v / 1000)} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={p.correction} onChange={(e) => set('correction')(e.target.checked)} /> Corrección intermedia (re-guiado)
          </label>
          {p.correction && <Slider label="Corregir en (fracción de T)" value={p.corrAt} min={0.1} max={0.95} step={0.05} onChange={set('corrAt')} />}
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Éxito (±15 m)" v={`${(res.success * 100).toFixed(1)} %`} good={res.success >= 0.95} />
            <Stat k="Δv medio" v={`${res.meanDv.toFixed(3)} m/s`} />
          </div>
          <p className="text-[11px] text-slate-400">
            Los errores de los sensores (σ navegación) son los del enunciado: no los puedes "bajar" para aprobar. Las estrellas cuentan con los valores
            por defecto: 3 %, 1°, 2 m y 1 mm/s.
          </p>
          <div className="flex gap-2">
            <Btn onClick={() => setSeed((s) => s + 1)}>Otra tanda</Btn>
            <Btn
              variant="primary"
              disabled={stars === 0 || p.magErr < 0.03 || p.angErr < 1 || p.navPos < 2 || p.navVel < 0.001}
              onClick={() => report({ stars, detail: `${(res.success * 100).toFixed(1)} % éxito, Δv ${res.meanDv.toFixed(2)}` })}
            >
              Comprobar
            </Btn>
          </div>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}
