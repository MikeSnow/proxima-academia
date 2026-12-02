// Sensores realistas: distancia por cámara (ruido ∝ ρ²), reflejos atípicos, rechazo por innovación (gating) y retardo.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { rng } from '../lib/math';

const F_PX = 1000; // focal en píxeles
const L_T = 3; // tamaño del objetivo [m]
const DT = 0.5;

export interface SensorParams {
  sigPx: number; // ruido de medida del tamaño aparente [px]
  outliers: boolean;
  latency: number; // s
  gate: number; // umbral de rechazo (NIS, χ² 1 gdl); 0 = sin gating
  compensate: boolean; // propagar la medida retrasada
}

/** Verdad: aproximación de 200 m a 5 m con perfil de planeo. */
function truthAt(t: number) {
  // ρ' = −(0.01 + 0.004 ρ): solución exacta de una aproximación de planeo
  const k = 0.004;
  const c = 0.01 / k;
  const rho = (200 + c) * Math.exp(-k * t) - c;
  return { rho, v: -(0.01 + k * rho) };
}

export function runSensor(p: SensorParams, seed = 9) {
  const R = rng(seed);
  let x = [150, 0]; // estimación [ρ, ρ̇] (empieza mal)
  let P = [
    [2500, 0],
    [0, 0.25],
  ];
  const rows: { t: number; rho: number; z: number | null; est: number; outlier: boolean; rejected: boolean }[] = [];
  let se = 0;
  let n = 0;
  let rejGood = 0;
  let good = 0;
  let accOut = 0;
  let outs = 0;
  const T = 900;
  for (let t = 0; t <= T; t += DT) {
    const tr = truthAt(t);
    if (tr.rho < 5) break;
    // predicción (velocidad constante)
    x = [x[0] + x[1] * DT, x[1]];
    const q = 1e-4;
    P = [
      [P[0][0] + 2 * DT * P[0][1] + DT * DT * P[1][1] + (q * DT ** 4) / 4, P[0][1] + DT * P[1][1] + (q * DT ** 3) / 2],
      [P[0][1] + DT * P[1][1] + (q * DT ** 3) / 2, P[1][1] + q * DT * DT],
    ];
    // medida tomada hace "latency" segundos
    const old = truthAt(Math.max(0, t - p.latency));
    const sizePx = (F_PX * L_T) / old.rho + p.sigPx * R.gauss();
    let z = (F_PX * L_T) / Math.max(1, sizePx);
    const isOut = p.outliers && R.next() < 0.08;
    if (isOut) z *= 0.3 + 0.5 * R.next(); // un reflejo se confunde con el objetivo: parece más cerca
    if (p.compensate) z += x[1] * p.latency;
    const sigR = (z * z * p.sigPx) / (F_PX * L_T);
    const Rm = sigR * sigR + 0.01;
    const S = P[0][0] + Rm;
    const inn = z - x[0];
    const nis = (inn * inn) / S;
    const rejected = p.gate > 0 && nis > p.gate;
    if (!isOut) {
      good++;
      if (rejected) rejGood++;
    } else {
      outs++;
      if (!rejected) accOut++;
    }
    if (!rejected) {
      const K = [P[0][0] / S, P[1][0] / S];
      x = [x[0] + K[0] * inn, x[1] + K[1] * inn];
      P = [
        [(1 - K[0]) * P[0][0], (1 - K[0]) * P[0][1]],
        [P[1][0] - K[1] * P[0][0], P[1][1] - K[1] * P[0][1]],
      ];
    }
    if (t > 60) {
      se += ((x[0] - tr.rho) / tr.rho) ** 2;
      n++;
    }
    rows.push({ t, rho: tr.rho, z, est: x[0], outlier: isOut, rejected });
  }
  return { rows, rmsRel: Math.sqrt(se / Math.max(1, n)), rejGood: rejGood / Math.max(1, good), accOut: outs ? accOut / outs : 0 };
}

export function sensorStars(r: { rmsRel: number }, p: SensorParams) {
  if (!p.outliers || p.latency < 1 || p.sigPx < 0.5) return 0;
  if (r.rmsRel < 0.01) return 3;
  if (r.rmsRel < 0.02) return 2;
  if (r.rmsRel < 0.04) return 1;
  return 0;
}

export default function SensorSim({ onResult }: SimProps) {
  const [p, setP] = useState<SensorParams>({ sigPx: 0.5, outliers: true, latency: 1, gate: 0, compensate: false });
  const { report, badge } = useResult(onResult);
  const res = useMemo(() => runSensor(p), [p]);
  const stars = sensorStars(res, p);
  const reveal = useRef(0);
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    reveal.current = Math.min(1, reveal.current + dt / 2);
    const rows = res.rows.slice(0, Math.max(2, Math.floor(res.rows.length * reveal.current)));
    const ph = (h - 30) / 2;
    plot(
      ctx,
      10,
      10,
      w - 20,
      ph,
      [
        { data: rows.filter((r) => !r.rejected).map((r) => [r.t, r.z ?? 0]), color: 'rgba(251,113,133,0.35)', width: 1, label: 'medidas aceptadas' },
        { data: rows.map((r) => [r.t, r.rho]), color: COLORS.white, label: 'verdad' },
        { data: rows.map((r) => [r.t, r.est]), color: COLORS.sky, width: 2, label: 'estimación' },
      ],
      { xMin: 0, yMin: 0, yMax: 220, title: 'distancia [m]' },
    );
    plot(
      ctx,
      10,
      20 + ph,
      w - 20,
      ph,
      [{ data: rows.filter((r) => r.t > 20).map((r) => [r.t, ((r.est - r.rho) / r.rho) * 100]), color: COLORS.sky, label: 'error relativo [%]' }],
      { xMin: 0, yMin: -10, yMax: 10, title: 'error relativo de la estimación [%]', hLines: [{ y: 1, color: 'rgba(163,230,53,0.5)' }, { y: -1, color: 'rgba(163,230,53,0.5)' }], xLabel: 't [s]' },
    );
  };
  const set = <K extends keyof SensorParams>(k: K) => (v: SensorParams[K]) => {
    reveal.current = 0;
    setP((q) => ({ ...q, [k]: v }));
  };
  return (
    <SimShell
      goal={
        <>
          Aproximación de 200 m a 5 m con una <b>cámara</b>: la distancia sale del tamaño aparente (ruido ∝ ρ²), un 8 % de las imágenes confunde un{' '}
          <b>reflejo</b> con el objetivo y la medida llega con <b>1 s de retraso</b>. Ajusta el filtro: error RMS relativo &lt; 2 % (★★) o &lt; 1 % (★★★) con
          reflejos y retardo activos.
        </>
      }
      status={badge}
      side={
        <>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={p.outliers} onChange={(e) => set('outliers')(e.target.checked)} /> Reflejos (8 % de medidas falsas)
          </label>
          <Slider label="Retardo del sensor" value={p.latency} min={0} max={2} step={0.1} digits={1} unit="s" onChange={set('latency')} />
          <Slider label="Umbral de rechazo (NIS), 0 = no rechazar" value={p.gate} min={0} max={30} step={0.5} digits={1} onChange={set('gate')} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={p.compensate} onChange={(e) => set('compensate')(e.target.checked)} /> Compensar el retardo (propagar la medida)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Error RMS relativo" v={`${(res.rmsRel * 100).toFixed(2)} %`} good={res.rmsRel < 0.02} />
            <Stat k="Reflejos aceptados" v={`${(res.accOut * 100).toFixed(0)} %`} good={res.accOut < 0.1} />
            <Stat k="Medidas buenas rechazadas" v={`${(res.rejGood * 100).toFixed(1)} %`} good={res.rejGood < 0.05} />
            <Stat k="σ a 200 m / 10 m" v={`${((200 * 200 * p.sigPx) / 3000).toFixed(1)} / ${((10 * 10 * p.sigPx) / 3000).toFixed(3)} m`} />
          </div>
          <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `RMS ${(res.rmsRel * 100).toFixed(2)} %` })}>
            Comprobar
          </Btn>
          <p className="text-[11px] text-slate-500">
            NIS = y²/S: con medidas buenas sigue una χ² de 1 grado de libertad (99 % por debajo de 6,6). Umbral bajo: rechazas medidas buenas. Alto: se cuelan
            reflejos.
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}
