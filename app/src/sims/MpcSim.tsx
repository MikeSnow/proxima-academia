// MPC frente a LQR saturado en una aproximación final 1D con límite de velocidad de cierre (planeo) y sin choque.
import { useMemo, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { lqrDoubleIntegrator } from '../lib/control';

export const MPC = { dt: 1, umax: 0.02, x0: 40, v0: -0.6, steps: 400, vmin: 0.02, k: 0.04 };
const QV = 0.1;
/** Referencia 20 cm más allá del plano de contacto: así el controlador "empuja" hasta tocar. */
const XREF = -0.2;
const vLim = (x: number) => MPC.vmin + MPC.k * Math.max(0, x);

export interface Run {
  x: number[];
  v: number[];
  u: number[];
  maxViol: number; // m/s de exceso sobre el límite de cierre
  contactV: number | null;
  crashed: boolean;
  dv: number;
}

function simulate(ctrl: (x: number, v: number, warm: number[]) => number): Run {
  const { dt, umax, x0, v0, steps } = MPC;
  let x = x0;
  let v = v0;
  const r: Run = { x: [x], v: [v], u: [], maxViol: 0, contactV: null, crashed: false, dv: 0 };
  const warm: number[] = [];
  for (let k = 0; k < steps; k++) {
    const u = Math.max(-umax, Math.min(umax, ctrl(x, v, warm)));
    const xn = x + v * dt + 0.5 * u * dt * dt;
    const vn = v + u * dt;
    r.dv += Math.abs(u) * dt;
    r.maxViol = Math.max(r.maxViol, -vn - vLim(Math.max(0, xn)));
    if (xn <= 0.05) {
      r.contactV = -vn;
      r.crashed = -vn > 0.03;
      r.x.push(0);
      r.v.push(vn);
      r.u.push(u);
      break;
    }
    x = xn;
    v = vn;
    r.x.push(x);
    r.v.push(v);
    r.u.push(u);
  }
  return r;
}

/** Ley LQR saturada: u = −k1·x − k2·v hacia x = 0. */
export function runLqr(qx: number) {
  const g = lqrDoubleIntegrator(qx, QV, 1);
  return simulate((x, v) => -g.k1 * (x - XREF) - g.k2 * v);
}

/** MPC con horizonte N resuelto por gradiente proyectado (Adam) y penalización de las restricciones. */
export function runMpc(N: number, qx: number, constraints: boolean) {
  const { dt, umax } = MPC;
  const r = 1;
  const qv = QV;
  const rho = constraints ? 2e5 : 0;
  return simulate((x0, v0, warm) => {
    const u = Array.from({ length: N }, (_, i) => warm[i + 1] ?? warm[warm.length - 1] ?? 0);
    const m = new Array(N).fill(0);
    const s2 = new Array(N).fill(0);
    const xs = new Array(N + 1).fill(0);
    const vs = new Array(N + 1).fill(0);
    const ITERS = 200;
    for (let it = 1; it <= ITERS; it++) {
      const lr = umax * (0.03 * (1 - it / ITERS) + 0.0005);
      xs[0] = x0;
      vs[0] = v0;
      for (let k = 0; k < N; k++) {
        xs[k + 1] = xs[k] + vs[k] * dt + 0.5 * u[k] * dt * dt;
        vs[k + 1] = vs[k] + u[k] * dt;
      }
      let lx = 0;
      let lv = 0;
      const grad = new Array(N).fill(0);
      for (let k = N; k >= 1; k--) {
        const g1 = Math.max(0, -vs[k] - (MPC.vmin + MPC.k * xs[k]));
        const gx = 2 * qx * (xs[k] - XREF) + 2 * rho * g1 * -MPC.k;
        const gv = 2 * qv * vs[k] + 2 * rho * g1 * -1;
        // λ_k = ∇ℓ_k + Aᵀ λ_{k+1}
        const nlx = gx + lx;
        const nlv = gv + dt * lx + lv;
        lx = nlx;
        lv = nlv;
        grad[k - 1] = 2 * r * u[k - 1] + 0.5 * dt * dt * lx + dt * lv;
      }
      for (let k = 0; k < N; k++) {
        m[k] = 0.9 * m[k] + 0.1 * grad[k];
        s2[k] = 0.999 * s2[k] + 0.001 * grad[k] * grad[k];
        const mh = m[k] / (1 - 0.9 ** it);
        const sh = s2[k] / (1 - 0.999 ** it);
        u[k] = Math.max(-umax, Math.min(umax, u[k] - (lr * mh) / (Math.sqrt(sh) + 1e-12)));
      }
    }
    warm.length = 0;
    warm.push(...u);
    return u[0];
  });
}

export function mpcStars(r: Run, N: number) {
  const ok = !r.crashed && r.contactV !== null && r.maxViol < 0.005;
  if (!ok) return 0;
  if (N <= 20) return 3;
  if (N <= 30) return 2;
  return 1;
}

export default function MpcSim({ onResult }: SimProps) {
  const [N, setN] = useState(30);
  const [lq, setLq] = useState(-1);
  const [cons, setCons] = useState(true);
  const { report, badge } = useResult(onResult);
  const lqr = useMemo(() => runLqr(10 ** lq), [lq]);
  const mpc = useMemo(() => runMpc(N, 10 ** lq, cons), [N, lq, cons]);
  const stars = cons ? mpcStars(mpc, N) : 0;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const ph = h * 0.62;
    // diagrama de fase con región prohibida
    const X = (x: number) => 40 + (x / 42) * (w - 60);
    const Y = (c: number) => ph - 10 - (c / 1.4) * (ph - 30);
    ctx.fillStyle = 'rgba(251,113,133,0.10)';
    ctx.beginPath();
    ctx.moveTo(X(0), Y(vLim(0)));
    for (let x = 0; x <= 42; x += 1) ctx.lineTo(X(x), Y(vLim(x)));
    ctx.lineTo(X(42), Y(1.4));
    ctx.lineTo(X(0), Y(1.4));
    ctx.fill();
    ctx.strokeStyle = COLORS.rose;
    ctx.beginPath();
    for (let x = 0; x <= 42; x += 1) (x ? ctx.lineTo : ctx.moveTo).call(ctx, X(x), Y(vLim(x)));
    ctx.stroke();
    label(ctx, 'zona prohibida: cierre más rápido que el planeo', X(4), Y(1.3), COLORS.rose, 11);
    ctx.strokeStyle = COLORS.axis;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    ctx.lineTo(X(42), Y(0));
    ctx.moveTo(X(0), Y(0));
    ctx.lineTo(X(0), Y(1.4));
    ctx.stroke();
    label(ctx, 'distancia al puerto [m] →', X(30), Y(0) + 14, COLORS.dim, 10);
    label(ctx, 'velocidad de cierre ↑ (1,4 m/s arriba)', X(0) + 4, 14, COLORS.dim, 10);
    const path = (r: Run, col: string, dash: number[] = []) => {
      ctx.strokeStyle = col;
      ctx.setLineDash(dash);
      ctx.lineWidth = 2;
      ctx.beginPath();
      r.x.forEach((x, i) => (i ? ctx.lineTo(X(x), Y(-r.v[i])) : ctx.moveTo(X(x), Y(-r.v[i]))));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    };
    path(lqr, COLORS.amber, [6, 4]);
    path(mpc, COLORS.sky);
    label(ctx, '— MPC', w - 120, 30, COLORS.sky, 12);
    label(ctx, '- - LQR saturado', w - 120, 46, COLORS.amber, 12);
    plot(
      ctx,
      10,
      ph + 6,
      w - 20,
      h - ph - 12,
      [
        { data: lqr.u.map((u, i) => [i, u * 1000]), color: COLORS.amber, dash: [5, 3], label: 'u LQR' },
        { data: mpc.u.map((u, i) => [i, u * 1000]), color: COLORS.sky, label: 'u MPC' },
      ],
      { xMin: 0, xMax: Math.max(lqr.u.length, mpc.u.length), yMin: -22, yMax: 22, title: 'empuje [mm/s²] (satura en ±20)', xLabel: 't [s]' },
    );
  };

  const fmtC = (r: Run) => (r.contactV === null ? 'no llega' : `${(r.contactV * 100).toFixed(1)} cm/s${r.crashed ? ' 💥' : ''}`);
  return (
    <SimShell
      goal={
        <>
          Llegas al puerto a 0,6 m/s desde 40 m. Restricciones: no superar el <b>perfil de planeo</b> (cierre ≤ 2 cm/s + 0,04·x) y tocar a ≤ 3 cm/s. El LQR
          no "ve" las restricciones; el MPC sí. Logra un acoplamiento sin violaciones con el MPC. ★★ N ≤ 30 · ★★★ N ≤ 20 (menos cálculo a bordo). Prueba N pequeño: ¿qué pasa si no "ve" la frenada?
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Horizonte N (pasos de 1 s)" value={N} min={3} max={50} step={1} digits={0} onChange={setN} />
          <Slider label="log₁₀ q_x (prisa por llegar; mismos pesos en ambos)" value={lq} min={-3} max={1} step={0.1} digits={1} onChange={setLq} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={cons} onChange={(e) => setCons(e.target.checked)} /> Restricciones dentro del MPC
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="LQR: violación máx." v={`${(Math.max(0, lqr.maxViol) * 100).toFixed(1)} cm/s`} good={lqr.maxViol < 0.005} />
            <Stat k="MPC: violación máx." v={`${(Math.max(0, mpc.maxViol) * 100).toFixed(1)} cm/s`} good={mpc.maxViol < 0.005} />
            <Stat k="LQR: contacto" v={fmtC(lqr)} good={!!lqr.contactV && !lqr.crashed} />
            <Stat k="MPC: contacto" v={fmtC(mpc)} good={!!mpc.contactV && !mpc.crashed} />
            <Stat k="LQR: Δv" v={`${lqr.dv.toFixed(2)} m/s`} />
            <Stat k="MPC: Δv" v={`${mpc.dv.toFixed(2)} m/s`} />
          </div>
          <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `MPC N=${N}, contacto ${fmtC(mpc)}` })}>
            Comprobar
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={450} />
    </SimShell>
  );
}
