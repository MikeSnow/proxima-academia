// Determinación de órbita como mínimos cuadrados: ajustar (a, e, ω) a medidas ruidosas de distancia.
import { useMemo, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, plot } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { DEG, mInv, mMul, mT, mVec, rng } from '../lib/math';
import { R_EARTH } from '../lib/orbital';

export const TRUE = { a: 12000, e: 0.35, w: 60 };
export const SIGMA = 120; // km

export function makeObs(shortArc: boolean, seed = 5) {
  const R = rng(seed);
  const phis: number[] = [];
  if (shortArc) for (let p = 80; p <= 140; p += 6) phis.push(p);
  else for (let p = 0; p < 360; p += 22) phis.push(p);
  return phis.map((p) => {
    const r = radius(TRUE.a, TRUE.e, TRUE.w, p);
    return { phi: p, r: r + SIGMA * R.gauss() };
  });
}

export function radius(a: number, e: number, w: number, phiDeg: number) {
  return (a * (1 - e * e)) / (1 + e * Math.cos((phiDeg - w) * DEG));
}

export function residuals(p: number[], obs: { phi: number; r: number }[]) {
  return obs.map((o) => o.r - radius(p[0], p[1], p[2], o.phi));
}

export function rms(v: number[]) {
  return Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length);
}

/** Una iteración de Gauss-Newton con jacobiano numérico. Devuelve nuevos parámetros y covarianza. */
export function gaussNewton(p: number[], obs: { phi: number; r: number }[], lambda = 0.05) {
  const r0 = residuals(p, obs);
  const steps = [1, 1e-4, 1e-3];
  const J = obs.map((o) =>
    p.map((_, j) => {
      const q = [...p];
      q[j] += steps[j];
      return (radius(q[0], q[1], q[2], o.phi) - radius(p[0], p[1], p[2], o.phi)) / steps[j];
    }),
  );
  const JtJ = mMul(mT(J), J);
  // Levenberg-Marquardt suave: amortiguamos la diagonal para que los primeros pasos (lejos del óptimo) no diverjan
  const damped = JtJ.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lambda) : v)));
  const dp = mVec(mInv(damped), mVec(mT(J), r0));
  const np = [p[0] + dp[0], Math.max(0.001, Math.min(0.9, p[1] + dp[1])), (((p[2] + dp[2]) % 360) + 360) % 360];
  let sig = [NaN, NaN, NaN];
  try {
    const cov = mInv(JtJ).map((row) => row.map((v) => v * SIGMA * SIGMA));
    sig = [Math.sqrt(cov[0][0]), Math.sqrt(cov[1][1]), Math.sqrt(cov[2][2])];
  } catch {
    /* no observable */
  }
  return { p: np, sig };
}

export default function OdFitSim({ onResult }: SimProps) {
  const [a, setA] = useState(10000);
  const [e, setE] = useState(0.1);
  const [w, setW] = useState(150);
  const [shortArc, setShortArc] = useState(false);
  const [iters, setIters] = useState(0);
  const [sig, setSig] = useState<number[] | null>(null);
  const { report, badge } = useResult(onResult);
  const obs = useMemo(() => makeObs(shortArc), [shortArc]);
  const res = residuals([a, e, w], obs);
  const R = rms(res);
  const stars = R < 1.1 * SIGMA ? 3 : R < 1.3 * SIGMA ? 2 : R < 2 * SIGMA ? 1 : 0;

  const draw = (ctx: CanvasRenderingContext2D, wd: number, h: number) => {
    const ph = 110;
    const viewR = 18000;
    const S = Math.min(wd, h - ph - 10) / 2 / viewR;
    const cx = wd / 2;
    const cy = (h - ph) / 2;
    const P = (r: number, phi: number): [number, number] => [cx + r * Math.cos(phi * DEG) * S, cy - r * Math.sin(phi * DEG) * S];
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(cx, cy, R_EARTH * S, 0, Math.PI * 2);
    ctx.fill();
    // modelo
    ctx.strokeStyle = COLORS.sky;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k <= 360; k += 2) {
      const [x, y] = P(radius(a, e, w, k), k);
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    // observaciones y residuos
    obs.forEach((o, i) => {
      const [x, y] = P(o.r, o.phi);
      const [mx, my] = P(radius(a, e, w, o.phi), o.phi);
      ctx.strokeStyle = Math.abs(res[i]) > 2 * SIGMA ? COLORS.rose : COLORS.amber;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(mx, my);
      ctx.stroke();
      ctx.fillStyle = COLORS.white;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
    label(ctx, 'puntos = medidas · azul = tu órbita · segmentos = residuos', 10, 18, COLORS.dim, 11);
    plot(
      ctx,
      10,
      h - ph,
      wd - 20,
      ph - 6,
      [{ data: obs.flatMap((o, i) => [[o.phi - 3, 0], [o.phi - 3, res[i]], [o.phi + 3, res[i]], [o.phi + 3, 0]] as [number, number][]), color: COLORS.amber }],
      {
        xMin: -10,
        xMax: 360,
        yMin: -800,
        yMax: 800,
        title: 'residuos [km] por medida (±σ en verde)',
        hLines: [{ y: SIGMA, color: 'rgba(163,230,53,0.5)' }, { y: -SIGMA, color: 'rgba(163,230,53,0.5)' }],
        xLabel: 'ángulo de la medida [°]',
      },
    );
  };

  const runGN = () => {
    try {
      const r = gaussNewton([a, e, w], obs);
      setA(r.p[0]);
      setE(r.p[1]);
      setW(r.p[2]);
      setSig(r.sig);
      setIters((x) => x + 1);
    } catch {
      setSig(null);
    }
  };

  return (
    <SimShell
      goal={
        <>
          Tienes {obs.length} medidas de distancia (σ = {SIGMA} km) de un satélite desconocido. Ajusta a, e y ω hasta que los residuos sean ruido: RMS &lt;
          1,3σ (★★); ★★★ si llegas al óptimo (RMS &lt; 1,1σ). Prueba también Gauss-Newton y el <b>arco corto</b>.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="a semieje mayor" value={a} min={7000} max={20000} step={10} digits={0} unit="km" onChange={setA} />
          <Slider label="e excentricidad" value={e} min={0} max={0.8} step={0.002} digits={3} onChange={setE} />
          <Slider label="ω argumento del periapsis" value={w} min={0} max={360} step={0.5} digits={1} unit="°" onChange={setW} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="RMS residuos" v={`${R.toFixed(0)} km`} good={R < 1.3 * SIGMA} />
            <Stat k="RMS / σ" v={(R / SIGMA).toFixed(2)} good={R < 1.3 * SIGMA} />
          </div>
          <div className="flex gap-2 flex-wrap">
            <Btn onClick={runGN}>Gauss-Newton (LM) ×1</Btn>
            <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `RMS ${(R / SIGMA).toFixed(2)}σ` })}>
              Comprobar
            </Btn>
          </div>
          {iters > 0 && <p className="text-xs text-slate-400">Iteraciones GN: {iters}</p>}
          {sig && (
            <div className="grid grid-cols-3 gap-1">
              <Stat k="σ_a" v={`${sig[0].toFixed(0)} km`} />
              <Stat k="σ_e" v={sig[1].toFixed(4)} />
              <Stat k="σ_ω" v={`${sig[2].toFixed(1)}°`} />
            </div>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={shortArc}
              onChange={(ev) => {
                setShortArc(ev.target.checked);
                setSig(null);
              }}
            />{' '}
            Arco corto (solo 60° observados)
          </label>
          <p className="text-xs text-slate-500">Con arco corto, compara las σ de los parámetros tras GN: eso es la observabilidad.</p>
        </>
      }
    >
      <SimCanvas draw={draw} height={470} />
    </SimShell>
  );
}
