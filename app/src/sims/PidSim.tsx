// Control de posición de un carro (m·x'' = u - b·x' + d): PID o LQR, con saturación y perturbación.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label, useTicker } from '../components/canvas';
import { LiveEquation } from '../components/LiveEquation';
import { SimProps, SimShell, useResult } from './SimShell';
import { PID, closedLoopPoles, lqrDoubleIntegrator } from '../lib/control';

export const CART = { m: 1, b: 0.5, uMax: 10, dist: -2, T: 8, dt: 0.002, tStep: 0.5 };

export interface StepRun {
  t: number[];
  x: number[];
  u: number[];
  overshoot: number; // %
  settling: number; // s desde el escalón (banda 2 %)
  ess: number; // error final
  uPeak: number;
  saturated: boolean;
}

export function simulateCart(ctrl: (err: number, v: number, dt: number) => number, disturbance: boolean): StepRun {
  const { m, b, uMax, dist, T, dt, tStep } = CART;
  let x = 0;
  let v = 0;
  const out: StepRun = { t: [], x: [], u: [], overshoot: 0, settling: Infinity, ess: 0, uPeak: 0, saturated: false };
  for (let t = 0; t <= T; t += dt) {
    const ref = t >= tStep ? 1 : 0;
    let u = ctrl(ref - x, v, dt);
    if (Math.abs(u) > uMax) out.saturated = true;
    u = Math.max(-uMax, Math.min(uMax, u));
    const a = (u - b * v + (disturbance ? dist : 0)) / m;
    v += a * dt; // Euler semi-implícito, dt pequeño
    x += v * dt;
    if (Math.round(t / dt) % 10 === 0) {
      out.t.push(t);
      out.x.push(x);
      out.u.push(u);
    }
    out.uPeak = Math.max(out.uPeak, Math.abs(u));
  }
  const after = out.x.filter((_, i) => out.t[i] >= tStep);
  out.overshoot = Math.max(0, (Math.max(...after) - 1) * 100);
  let lastOut = -1;
  out.t.forEach((t, i) => {
    if (t >= tStep && Math.abs(out.x[i] - 1) > 0.02) lastOut = t;
  });
  out.settling = lastOut < 0 ? 0 : lastOut >= T - 0.05 ? Infinity : lastOut - tStep;
  const tail = out.x.slice(-50);
  out.ess = 1 - tail.reduce((s, v) => s + v, 0) / tail.length;
  return out;
}

export function pidStars(r: StepRun) {
  const base = r.overshoot < 10 && r.settling < 3 && Math.abs(r.ess) < 0.02;
  if (!base) return 0;
  if (r.overshoot < 5 && r.settling < 1.5) return 3;
  if (r.settling < 2) return 2;
  return 1;
}
export function lqrStars(r: StepRun) {
  const base = r.overshoot < 2 && !r.saturated && Math.abs(r.ess) < 0.02;
  if (!base) return 0;
  if (r.settling < 1.75) return 3;
  if (r.settling < 2.0) return 2;
  if (r.settling < 2.5) return 1;
  return 0;
}

const logSlider = (v: number) => Math.log10(v);

export default function PidSim({ mode = 'pid', onResult }: SimProps) {
  const isLqr = mode === 'lqr';
  const [kp, setKp] = useState(4);
  const [ki, setKi] = useState(0);
  const [kd, setKd] = useState(1);
  const [lq1, setLq1] = useState(1); // log10
  const [lq2, setLq2] = useState(0);
  const [lr, setLr] = useState(0);
  const [disturb, setDisturb] = useState(!isLqr);
  const { report, badge } = useResult(onResult);
  const play = useRef(0);

  const gains = useMemo(() => lqrDoubleIntegrator(10 ** lq1, 10 ** lq2, 10 ** lr, CART.m), [lq1, lq2, lr]);
  const run = useMemo(() => {
    play.current = 0;
    if (isLqr) {
      const terms: [number, number, number][] = [];
      let k = 0;
      const r = simulateCart((e, v) => {
        if (k++ % 10 === 0) terms.push([gains.k1 * e, -gains.k2 * v, 0]);
        return gains.k1 * e - gains.k2 * v;
      }, disturb);
      return { ...r, terms };
    }
    const pid = new PID(kp, ki, kd, CART.uMax);
    const terms: [number, number, number][] = [];
    let k = 0;
    const r = simulateCart((e, _v, dt) => {
      const u = pid.step(e, dt);
      if (k++ % 10 === 0) terms.push(pid.lastTerms);
      return u;
    }, disturb);
    return { ...r, terms };
  }, [isLqr, kp, ki, kd, gains, disturb]);

  const stars = isLqr ? lqrStars(run) : pidStars(run);
  useTicker(120);
  const pi = Math.max(0, Math.min(run.terms.length - 1, Math.floor((play.current / CART.T) * run.t.length)));
  const tm = run.terms[pi] ?? [0, 0, 0];
  const poles = isLqr ? closedLoopPoles(gains.k1, gains.k2 + CART.b, CART.m) : null;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    play.current = Math.min(CART.T, play.current + dt * 1.5);
    const i = Math.min(run.t.length - 1, Math.floor((play.current / CART.T) * run.t.length));
    // Raíl y carro
    const railY = 70;
    const X = (x: number) => 60 + ((x + 0.2) / 1.6) * (w - 120);
    ctx.strokeStyle = COLORS.axis;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(30, railY + 18);
    ctx.lineTo(w - 30, railY + 18);
    ctx.stroke();
    ctx.strokeStyle = COLORS.lime;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(X(1), railY - 30);
    ctx.lineTo(X(1), railY + 26);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, 'consigna 1 m', X(1) + 4, railY - 22, COLORS.lime, 11);
    const cx = X(run.x[i]);
    ctx.fillStyle = COLORS.sky;
    ctx.fillRect(cx - 22, railY - 12, 44, 26);
    ctx.fillStyle = COLORS.bg;
    ctx.beginPath();
    ctx.arc(cx - 12, railY + 16, 5, 0, 7);
    ctx.arc(cx + 12, railY + 16, 5, 0, 7);
    ctx.fill();
    // Flecha de fuerza
    const u = run.u[i];
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, railY);
    ctx.lineTo(cx + u * 6, railY);
    ctx.stroke();
    if (disturb) label(ctx, '← perturbación 2 N (pendiente, viento...)', 30, 24, COLORS.rose, 11);
    label(ctx, `t = ${run.t[i].toFixed(2)} s`, w - 110, 24, COLORS.dim, 11);
    const ph = (h - 120) / 2 - 6;
    plot(
      ctx,
      10,
      110,
      w - 20,
      ph,
      [
        { data: run.t.map((t) => [t, t >= CART.tStep ? 1 : 0]), color: COLORS.lime, dash: [4, 4], label: 'consigna' },
        { data: run.t.slice(0, i + 1).map((t, k) => [t, run.x[k]]), color: COLORS.sky, label: 'posición' },
      ],
      { xMin: 0, xMax: CART.T, yMin: -0.1, yMax: 1.5, title: 'posición [m]', hLines: [{ y: 1.02, color: 'rgba(163,230,53,0.3)' }, { y: 0.98, color: 'rgba(163,230,53,0.3)' }] },
    );
    plot(ctx, 10, 116 + ph, w - 20, ph, [{ data: run.t.slice(0, i + 1).map((t, k) => [t, run.u[k]]), color: COLORS.amber, label: 'u [N]' }], {
      xMin: 0,
      xMax: CART.T,
      yMin: -11,
      yMax: 11,
      title: 'mando u [N] (satura en ±10)',
      hLines: [{ y: 10, color: 'rgba(251,113,133,0.5)' }, { y: -10, color: 'rgba(251,113,133,0.5)' }],
      xLabel: 't [s]',
    });
  };

  const fmtTs = (s: number) => (s === Infinity ? 'no asienta' : `${s.toFixed(2)} s`);

  return (
    <SimShell
      goal={
        isLqr ? (
          <>
            Elige los pesos <b>Q</b> y <b>R</b> para que el carro llegue a 1 m con sobrepico &lt; 2 %, <b>sin saturar</b> el motor (|u| ≤ 10 N) y lo más
            rápido posible. ★ ts &lt; 2,5 s · ★★ &lt; 2,0 s · ★★★ &lt; 1,75 s.
          </>
        ) : (
          <>
            Ajusta Kp, Ki, Kd con la <b>perturbación activada</b>: sobrepico &lt; 10 %, asentamiento &lt; 3 s y error final &lt; 2 %. ★★ ts &lt; 2 s · ★★★
            sobrepico &lt; 5 % y ts &lt; 1,5 s.
          </>
        )
      }
      status={badge}
      side={
        <>
          {isLqr ? (
            <>
              <Slider label="log₁₀ q₁ (peso posición)" value={lq1} min={-2} max={4} step={0.05} onChange={setLq1} />
              <Slider label="log₁₀ q₂ (peso velocidad)" value={lq2} min={-2} max={3} step={0.05} onChange={setLq2} />
              <Slider label="log₁₀ r (coste del mando)" value={lr} min={-3} max={2} step={0.05} onChange={setLr} />
              <Stat k="Ganancias K = R⁻¹BᵀP" v={`k₁=${gains.k1.toFixed(2)}  k₂=${gains.k2.toFixed(2)}`} />
              {poles && (
                <Stat
                  k="Polos lazo cerrado"
                  v={poles.im[0] === 0 ? `${poles.re[0].toFixed(2)}, ${poles.re[1].toFixed(2)}` : `${poles.re[0].toFixed(2)} ± ${poles.im[0].toFixed(2)}j`}
                />
              )}
            </>
          ) : (
            <>
              <Slider label="Kp" value={kp} min={0} max={60} step={0.5} digits={1} onChange={setKp} />
              <Slider label="Ki" value={ki} min={0} max={60} step={0.5} digits={1} onChange={setKi} />
              <Slider label="Kd" value={kd} min={0} max={15} step={0.1} digits={1} onChange={setKd} />
            </>
          )}
          <LiveEquation
            title={`Mando en t = ${(run.t[pi] ?? 0).toFixed(1)} s [N]`}
            rows={[
              isLqr
                ? { lhs: 'u', terms: [{ tex: 'k₁·e', v: tm[0] }, { tex: '−k₂·v', v: tm[1] }] }
                : { lhs: 'u', terms: [{ tex: 'Kp·e', v: tm[0] }, { tex: 'Ki·∫e', v: tm[1] }, { tex: 'Kd·ė', v: tm[2] }] },
            ]}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={disturb} onChange={(e) => setDisturb(e.target.checked)} /> Perturbación constante −2 N
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Sobrepico" v={`${run.overshoot.toFixed(1)} %`} good={run.overshoot < (isLqr ? 2 : 10)} />
            <Stat k="Asentamiento 2 %" v={fmtTs(run.settling)} good={run.settling < (isLqr ? 2.5 : 3)} />
            <Stat k="Error final" v={`${(run.ess * 100).toFixed(1)} %`} good={Math.abs(run.ess) < 0.02} />
            <Stat k="|u| pico" v={`${run.uPeak.toFixed(1)} N${run.saturated ? ' (satura)' : ''}`} good={!run.saturated} />
          </div>
          {isLqr && disturb && (
            <p className="text-xs text-amber-200">Con perturbación, un LQR puro deja error permanente: le falta acción integral (LQI). ¡Compáralo!</p>
          )}
          <Btn
            variant="primary"
            disabled={stars === 0 || (isLqr && disturb) || (!isLqr && !disturb)}
            onClick={() => report({ stars, detail: `${run.overshoot.toFixed(1)} % · ts ${fmtTs(run.settling)}` })}
          >
            Comprobar
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}

export { logSlider };
