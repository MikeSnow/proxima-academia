// Laboratorio libre del tronco común: sistema + integrador + controlador + estimador + ruido, todo a la vez.
import { useMemo, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label } from '../components/canvas';
import { SimProps, SimShell } from './SimShell';
import { rng } from '../lib/math';
import { lqrDoubleIntegrator } from '../lib/control';

type Plant = 'masa' | 'pendulo' | 'satelite';
type Ctrl = 'ninguno' | 'pid' | 'lqr';
type Integ = 'euler' | 'semi' | 'rk4';

export interface Cfg {
  plant: Plant;
  k: number;
  c: number;
  integ: Integ;
  dt: number;
  ctrl: Ctrl;
  kp: number;
  ki: number;
  kd: number;
  q1: number;
  r: number;
  kf: boolean;
  noise: number;
  dist: number;
  umax: number;
}

export const DEF: Cfg = { plant: 'masa', k: 1, c: 0.2, integ: 'rk4', dt: 0.02, ctrl: 'pid', kp: 8, ki: 2, kd: 4, q1: 10, r: 1, kf: false, noise: 0, dist: 0, umax: 20 };

/** Raíces de un polinomio (coeficientes de mayor a menor grado) por Durand-Kerner. */
function roots(coef: number[]): [number, number][] {
  const n = coef.length - 1;
  const a = coef.map((c) => c / coef[0]);
  let z: [number, number][] = Array.from({ length: n }, (_, i) => [Math.cos((2 * Math.PI * i) / n + 0.4) * 0.9, Math.sin((2 * Math.PI * i) / n + 0.4) * 0.9]);
  const mul = (p: [number, number], q: [number, number]): [number, number] => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
  const div = (p: [number, number], q: [number, number]): [number, number] => {
    const d = q[0] * q[0] + q[1] * q[1] || 1e-12;
    return [(p[0] * q[0] + p[1] * q[1]) / d, (p[1] * q[0] - p[0] * q[1]) / d];
  };
  for (let it = 0; it < 200; it++) {
    z = z.map((zi, i) => {
      let num: [number, number] = [1, 0];
      for (let k = 1; k <= n; k++) num = [num[0] * zi[0] - num[1] * zi[1] + a[k], num[0] * zi[1] + num[1] * zi[0]];
      let den: [number, number] = [1, 0];
      z.forEach((zj, j) => {
        if (j !== i) den = mul(den, [zi[0] - zj[0], zi[1] - zj[1]]);
      });
      const d = div(num, den);
      return [zi[0] - d[0], zi[1] - d[1]];
    });
  }
  return z;
}

export function simulate(c: Cfg) {
  const R = rng(5);
  const T = 15;
  // dinámica: x'' = f(x, v, u)
  const acc = (x: number, v: number, u: number) => {
    const d = c.dist;
    if (c.plant === 'masa') return u - c.k * x - c.c * v + d;
    if (c.plant === 'pendulo') return -9.81 * Math.sin(x) - c.c * v + u + d; // L = 1, m = 1
    return u + d; // eje de satélite: J = 1
  };
  const ref = (t: number) => (t > 1 ? 1 : 0);
  let s = [0, 0];
  let integ = 0;
  let prev = 0;
  let xe = [0, 0];
  let P = [
    [1, 0],
    [0, 1],
  ];
  const lq = lqrDoubleIntegrator(c.q1, 0.1, c.r);
  const rows: { t: number; x: number; v: number; xm: number; xe: number; u: number }[] = [];
  let u = 0;
  for (let t = 0; t < T; t += c.dt) {
    // medida y estimación
    const xm = s[0] + c.noise * R.gauss();
    let xh = xm;
    let vh = s[1];
    if (c.kf) {
      const a0 = acc(xe[0], xe[1], u) - c.dist;
      xe = [xe[0] + xe[1] * c.dt, xe[1] + a0 * c.dt];
      const q = 0.05;
      P = [
        [P[0][0] + 2 * c.dt * P[0][1] + c.dt * c.dt * P[1][1] + q * c.dt ** 4, P[0][1] + c.dt * P[1][1] + q * c.dt ** 3],
        [P[0][1] + c.dt * P[1][1] + q * c.dt ** 3, P[1][1] + q * c.dt * c.dt],
      ];
      const S = P[0][0] + Math.max(1e-6, c.noise * c.noise);
      const K = [P[0][0] / S, P[1][0] / S];
      const y = xm - xe[0];
      xe = [xe[0] + K[0] * y, xe[1] + K[1] * y];
      P = [
        [(1 - K[0]) * P[0][0], (1 - K[0]) * P[0][1]],
        [P[1][0] - K[1] * P[0][0], P[1][1] - K[1] * P[0][1]],
      ];
      xh = xe[0];
      vh = xe[1];
    } else if (c.noise > 0) vh = (xm - prev) / c.dt;
    // control
    const e = ref(t) - xh;
    if (c.ctrl === 'pid') {
      integ += e * c.dt;
      u = c.kp * e + c.ki * integ - c.kd * vh;
    } else if (c.ctrl === 'lqr') u = lq.k1 * e - lq.k2 * vh + (c.plant === 'masa' ? c.k * ref(t) : 0);
    else u = 0;
    u = Math.max(-c.umax, Math.min(c.umax, u));
    prev = xm;
    // mundo
    if (c.integ === 'euler') {
      s = [s[0] + c.dt * s[1], s[1] + c.dt * acc(s[0], s[1], u)];
    } else if (c.integ === 'semi') {
      const v = s[1] + c.dt * acc(s[0], s[1], u);
      s = [s[0] + c.dt * v, v];
    } else {
      const f = (y: number[]) => [y[1], acc(y[0], y[1], u)];
      const k1 = f(s);
      const k2 = f(s.map((v, i) => v + (c.dt / 2) * k1[i]));
      const k3 = f(s.map((v, i) => v + (c.dt / 2) * k2[i]));
      const k4 = f(s.map((v, i) => v + c.dt * k3[i]));
      s = s.map((v, i) => v + (c.dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    }
    if (!Number.isFinite(s[0]) || Math.abs(s[0]) > 1e4) break;
    rows.push({ t, x: s[0], v: s[1], xm, xe: xh, u });
  }
  // polos del lazo cerrado del modelo linealizado (sin ruido ni saturación)
  const kLin = c.plant === 'masa' ? c.k : c.plant === 'pendulo' ? 9.81 : 0;
  const cLin = c.plant === 'satelite' ? 0 : c.c;
  let poly: number[];
  if (c.ctrl === 'pid') poly = [1, cLin + c.kd, kLin + c.kp, c.ki];
  else if (c.ctrl === 'lqr') poly = [1, cLin + lq.k2, kLin + lq.k1];
  else poly = [1, cLin, kLin];
  if (poly[poly.length - 1] === 0 && poly.length === 4) poly = poly.slice(0, 3);
  const poles = poly[poly.length - 1] === 0 ? [...roots(poly.slice(0, -1)), [0, 0] as [number, number]] : roots(poly);
  return { rows, poles, lq };
}

export default function SystemsLab(_: SimProps) {
  const [c, setC] = useState<Cfg>(DEF);
  const set = <K extends keyof Cfg>(k: K) => (v: Cfg[K]) => setC((p) => ({ ...p, [k]: v }));
  const res = useMemo(() => simulate(c), [c]);
  const stable = res.poles.every((p) => p[0] < 1e-6);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const rows = res.rows;
    const lw = w * 0.62;
    const ph = (h - 24) / 2;
    plot(
      ctx, 10, 6, lw - 14, ph,
      [
        { data: rows.map((r) => [r.t, r.t > 1 ? 1 : 0]), color: COLORS.lime, dash: [4, 4], label: 'consigna' },
        ...(c.noise > 0 ? [{ data: rows.map((r) => [r.t, r.xm] as [number, number]), color: 'rgba(251,113,133,0.35)', width: 1, label: 'medida' }] : []),
        { data: rows.map((r) => [r.t, r.x]), color: COLORS.white, label: 'real' },
        ...(c.kf ? [{ data: rows.map((r) => [r.t, r.xe] as [number, number]), color: COLORS.sky, label: 'estimada' }] : []),
      ],
      { xMin: 0, xMax: 15, title: 'posición / ángulo' },
    );
    plot(ctx, 10, 18 + ph, lw - 14, ph, [{ data: rows.map((r) => [r.t, r.u]), color: COLORS.amber, label: 'mando u' }], { xMin: 0, xMax: 15, title: `mando (satura en ±${c.umax})`, xLabel: 't [s]' });
    // retrato de fase
    const rx = lw + 6;
    const rw = w - rx - 8;
    plot(ctx, rx, 6, rw, ph, [{ data: rows.map((r) => [r.x, r.v]), color: COLORS.violet, label: 'trayectoria' }], { title: 'retrato de fase (x, v)' });
    // plano s
    const sy = 18 + ph;
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fillRect(rx, sy, rw, ph);
    const maxR = Math.max(2, ...res.poles.map((p) => Math.hypot(p[0], p[1]))) * 1.2;
    const S = Math.min(rw, ph) / 2 / maxR;
    const ox = rx + rw / 2;
    const oy = sy + ph / 2;
    ctx.fillStyle = 'rgba(251,113,133,0.08)';
    ctx.fillRect(ox, sy, rw / 2, ph);
    ctx.strokeStyle = COLORS.axis;
    ctx.beginPath();
    ctx.moveTo(rx, oy);
    ctx.lineTo(rx + rw, oy);
    ctx.moveTo(ox, sy);
    ctx.lineTo(ox, sy + ph);
    ctx.stroke();
    for (const [re, im] of res.poles) {
      const px = ox + re * S;
      const py = oy - im * S;
      ctx.strokeStyle = re < 0 ? COLORS.amber : COLORS.rose;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px - 5, py - 5);
      ctx.lineTo(px + 5, py + 5);
      ctx.moveTo(px + 5, py - 5);
      ctx.lineTo(px - 5, py + 5);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    label(ctx, 'polos del lazo cerrado (modelo lineal)', rx + 4, sy + 12, COLORS.text, 10);
  };

  return (
    <SimShell
      goal={
        <>
          <b>Laboratorio de sistemas.</b> Monta tu propio lazo: elige qué controlas, cómo se simula, cómo se controla y cómo se mide. Todo se recalcula al
          instante: mira a la vez la respuesta, el mando, el retrato de fase y dónde caen los polos.
        </>
      }
      side={
        <>
          <div className="text-xs uppercase tracking-wider text-slate-400">Sistema</div>
          <div className="flex gap-1 flex-wrap">
            {(['masa', 'pendulo', 'satelite'] as Plant[]).map((p) => (
              <Btn key={p} variant={c.plant === p ? 'primary' : 'default'} onClick={() => set('plant')(p)}>
                {{ masa: 'Masa-muelle', pendulo: 'Péndulo', satelite: 'Eje de satélite' }[p]}
              </Btn>
            ))}
          </div>
          {c.plant === 'masa' && <Slider label="Muelle k" value={c.k} min={0} max={10} step={0.1} onChange={set('k')} />}
          {c.plant !== 'satelite' && <Slider label="Rozamiento c" value={c.c} min={0} max={5} step={0.05} onChange={set('c')} />}
          <Slider label="Perturbación constante" value={c.dist} min={-3} max={3} step={0.1} onChange={set('dist')} />
          <div className="text-xs uppercase tracking-wider text-slate-400">Simulación</div>
          <div className="flex gap-1">
            {(['euler', 'semi', 'rk4'] as Integ[]).map((m) => (
              <Btn key={m} variant={c.integ === m ? 'primary' : 'default'} onClick={() => set('integ')(m)}>
                {{ euler: 'Euler', semi: 'Semi-impl.', rk4: 'RK4' }[m]}
              </Btn>
            ))}
          </div>
          <Slider label="Paso dt" value={c.dt} min={0.005} max={0.3} step={0.005} digits={3} unit="s" onChange={set('dt')} />
          <div className="text-xs uppercase tracking-wider text-slate-400">Control</div>
          <div className="flex gap-1">
            {(['ninguno', 'pid', 'lqr'] as Ctrl[]).map((m) => (
              <Btn key={m} variant={c.ctrl === m ? 'primary' : 'default'} onClick={() => set('ctrl')(m)}>
                {{ ninguno: 'Ninguno', pid: 'PID', lqr: 'LQR' }[m]}
              </Btn>
            ))}
          </div>
          {c.ctrl === 'pid' && (
            <>
              <Slider label="Kp" value={c.kp} min={0} max={50} step={0.5} digits={1} onChange={set('kp')} />
              <Slider label="Ki" value={c.ki} min={0} max={30} step={0.5} digits={1} onChange={set('ki')} />
              <Slider label="Kd" value={c.kd} min={0} max={20} step={0.1} digits={1} onChange={set('kd')} />
            </>
          )}
          {c.ctrl === 'lqr' && (
            <>
              <Slider label="q₁ (importancia del error)" value={c.q1} min={0.1} max={200} step={0.1} digits={1} onChange={set('q1')} />
              <Slider label="r (coste del mando)" value={c.r} min={0.01} max={10} step={0.01} onChange={set('r')} />
              <Stat k="Ganancias LQR" v={`k₁=${res.lq.k1.toFixed(2)} k₂=${res.lq.k2.toFixed(2)}`} />
            </>
          )}
          <Slider label="Saturación del actuador" value={c.umax} min={1} max={50} step={1} digits={0} onChange={set('umax')} />
          <div className="text-xs uppercase tracking-wider text-slate-400">Medida</div>
          <Slider label="Ruido del sensor σ" value={c.noise} min={0} max={0.3} step={0.005} digits={3} onChange={set('noise')} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={c.kf} onChange={(e) => set('kf')(e.target.checked)} /> Filtro de Kalman (estima posición y velocidad)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Lazo lineal" v={stable ? 'estable' : 'INESTABLE'} good={stable} />
            <Stat k="Polos" v={res.poles.map((p) => `${p[0].toFixed(2)}${Math.abs(p[1]) > 1e-3 ? (p[1] > 0 ? '+' : '−') + Math.abs(p[1]).toFixed(2) + 'j' : ''}`).join(', ')} />
          </div>
          <Btn variant="ghost" onClick={() => setC(DEF)}>
            Restablecer
          </Btn>
          <p className="text-[11px] text-slate-500">
            Ideas: pon Euler con dt grande en el satélite sin rozamiento; quita Kd y mira los polos; sube el ruido sin filtro y luego actívalo; pon la
            perturbación sin Ki.
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={480} />
    </SimShell>
  );
}
