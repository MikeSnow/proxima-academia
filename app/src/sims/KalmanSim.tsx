// Filtro de Kalman 1D (modelo de velocidad constante) siguiendo un objetivo con medidas ruidosas de posición.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { rng } from '../lib/math';

export const KF = { T: 30, dt: 0.1, sigA: 0.5, sigZ: 2 };

export function runKalman(seed: number, qLog: number, rSig: number, dropout: boolean) {
  const { T, dt, sigA, sigZ } = KF;
  const R = rng(seed);
  let x = 0;
  let v = 1;
  const q = 10 ** qLog; // varianza de aceleración supuesta por el filtro
  const r = rSig * rSig;
  let xe = 0;
  let ve = 0;
  let P = [
    [25, 0],
    [0, 4],
  ];
  const rows: { t: number; x: number; z: number | null; xe: number; s: number }[] = [];
  let seM = 0;
  let seE = 0;
  let nM = 0;
  let inside = 0;
  for (let k = 0; k * dt <= T; k++) {
    const t = k * dt;
    // verdad
    const a = sigA * R.gauss();
    x += v * dt + 0.5 * a * dt * dt;
    v += a * dt;
    // predicción
    xe += ve * dt;
    const [p11, p12, p22] = [P[0][0], P[0][1], P[1][1]];
    const dt2 = dt * dt;
    P = [
      [p11 + 2 * dt * p12 + dt2 * p22 + (q * dt2 * dt2) / 4, p12 + dt * p22 + (q * dt2 * dt) / 2],
      [p12 + dt * p22 + (q * dt2 * dt) / 2, p22 + q * dt2],
    ];
    const lost = dropout && t > 12 && t < 18;
    let z: number | null = null;
    if (!lost) {
      z = x + sigZ * R.gauss();
      const S = P[0][0] + r;
      const K0 = P[0][0] / S;
      const K1 = P[1][0] / S;
      const y = z - xe;
      xe += K0 * y;
      ve += K1 * y;
      P = [
        [(1 - K0) * P[0][0], (1 - K0) * P[0][1]],
        [P[1][0] - K1 * P[0][0], P[1][1] - K1 * P[0][1]],
      ];
      seM += (z - x) ** 2;
      nM++;
    }
    const s = Math.sqrt(Math.max(0, P[0][0]));
    if (t > 3) {
      seE += (xe - x) ** 2;
      if (Math.abs(xe - x) <= 2 * s) inside++;
    }
    rows.push({ t, x, z, xe, s });
  }
  const nE = rows.filter((r) => r.t > 3).length;
  return { rows, rmsMeas: Math.sqrt(seM / nM), rmsEst: Math.sqrt(seE / nE), coverage: (inside / nE) * 100 };
}

export function kalmanStars(ratio: number, coverage: number) {
  const consistent = coverage >= 85 && coverage <= 99.5;
  if (ratio < 0.45 && consistent) return 3;
  if (ratio < 0.55 && consistent) return 2;
  if (ratio < 0.65 && coverage >= 70) return 1;
  return 0;
}

export default function KalmanSim({ onResult }: SimProps) {
  const [qLog, setQLog] = useState(1.5);
  const [rSig, setRSig] = useState(0.5);
  const [seed, setSeed] = useState(7);
  const [dropout, setDropout] = useState(false);
  const { report, badge } = useResult(onResult);
  const reveal = useRef(0);

  const res = useMemo(() => {
    reveal.current = 0;
    return runKalman(seed, qLog, rSig, dropout);
  }, [seed, qLog, rSig, dropout]);
  const ratio = res.rmsEst / res.rmsMeas;
  const stars = kalmanStars(ratio, res.coverage);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    reveal.current = Math.min(1, reveal.current + dt / 3);
    const n = Math.max(2, Math.floor(res.rows.length * reveal.current));
    const rows = res.rows.slice(0, n);
    // detrending: mostramos el error respecto a la verdad para ver bien la banda
    const ph = h * 0.5 - 10;
    plot(
      ctx,
      10,
      8,
      w - 20,
      ph,
      [
        { data: rows.filter((r) => r.z !== null).map((r) => [r.t, r.z as number]), color: 'rgba(251,113,133,0.55)', width: 1, label: 'medida z' },
        { data: rows.map((r) => [r.t, r.x]), color: COLORS.white, label: 'verdad' },
        { data: rows.map((r) => [r.t, r.xe]), color: COLORS.sky, width: 2.2, label: 'estimación' },
      ],
      { xMin: 0, xMax: KF.T, title: 'posición [m]' },
    );
    // Error y banda ±2σ
    const y0 = ph + 22;
    const ph2 = h - y0 - 8;
    const band = rows.map((r) => [r.t, 2 * r.s] as [number, number]);
    plot(
      ctx,
      10,
      y0,
      w - 20,
      ph2,
      [
        { data: band, color: 'rgba(56,189,248,0.4)', dash: [4, 3], label: '±2σ del filtro' },
        { data: band.map(([t, v]) => [t, -v]), color: 'rgba(56,189,248,0.4)', dash: [4, 3] },
        { data: rows.filter((r) => r.z !== null).map((r) => [r.t, (r.z as number) - r.x]), color: 'rgba(251,113,133,0.35)', width: 1, label: 'error medida' },
        { data: rows.map((r) => [r.t, r.xe - r.x]), color: COLORS.sky, width: 2, label: 'error estimación' },
      ],
      { xMin: 0, xMax: KF.T, yMin: -7, yMax: 7, title: 'errores [m] y covarianza', xLabel: 't [s]' },
    );
    if (dropout) {
      const X = (t: number) => 10 + (t / KF.T) * (w - 20);
      ctx.fillStyle = 'rgba(251,113,133,0.08)';
      ctx.fillRect(X(12), 8, X(18) - X(12), h - 16);
    }
  };

  return (
    <SimShell
      goal={
        <>
          El sensor mide la posición con σ = 2 m. Ajusta lo que el filtro <b>cree</b> sobre el mundo (ruido de proceso q y de medida r) para que la
          estimación tenga un error RMS &lt; 55 % del de la medida <b>y</b> sea consistente: la verdad dentro de ±2σ el 85–99 % del tiempo.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="log₁₀ q (aceleración que el filtro espera)" value={qLog} min={-4} max={3} step={0.1} digits={1} onChange={setQLog} />
          <Slider label="σ_r supuesto de la medida" value={rSig} min={0.1} max={10} step={0.1} digits={1} unit="m" onChange={setRSig} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={dropout} onChange={(e) => setDropout(e.target.checked)} /> Apagón del sensor (12–18 s)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="RMS medida" v={`${res.rmsMeas.toFixed(2)} m`} />
            <Stat k="RMS estimación" v={`${res.rmsEst.toFixed(2)} m`} good={ratio < 0.55} />
            <Stat k="Cociente" v={`${(ratio * 100).toFixed(0)} %`} good={ratio < 0.55} />
            <Stat k="Dentro de ±2σ" v={`${res.coverage.toFixed(0)} %`} good={res.coverage >= 85 && res.coverage <= 99.5} />
          </div>
          <p className="text-xs text-slate-400">Pista: la verdad acelera con σ_a = 0,5 m/s² (q real = 0,25) y el sensor tiene σ = 2 m.</p>
          <div className="flex gap-2">
            <Btn onClick={() => setSeed((s) => s + 1)}>Otra realización</Btn>
            <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `RMS ${(ratio * 100).toFixed(0)} %, cobertura ${res.coverage.toFixed(0)} %` })}>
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
