// ¿Hasta dónde valen las ecuaciones de Hill? CW lineal frente a dos cuerpos no lineal, en coordenadas rectilíneas o curvilíneas.
import { useMemo, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { cwPropagate } from '../lib/orbital';
import { rk4 } from '../lib/math';

const MU = 3.986004418e14;
const A = 6378137 + 400000;
const N = Math.sqrt(MU / A ** 3);
const P = (2 * Math.PI) / N;

export type Scenario = 'along' | 'radial' | 'hop';
export const SCEN: Record<Scenario, { name: string; desc: string }> = {
  along: { name: 'Detrás en la misma órbita', desc: 'y₀ = −d, en reposo relativo (equilibrio CW).' },
  radial: { name: 'Elipse relativa cerrada', desc: 'x₀ = d con ẏ₀ = −2n·d: la "elipse 2:1" sin deriva de CW.' },
  hop: { name: 'Salto radial', desc: 'Desde y₀ = −d, impulso radial para avanzar d/2 en media órbita.' },
};

function init(sc: Scenario, d: number) {
  if (sc === 'along') return { x: 0, y: -d, vx: 0, vy: 0 };
  if (sc === 'radial') return { x: d, y: 0, vx: 0, vy: -2 * N * d };
  return { x: 0, y: -d, vx: (-N * d) / 8, vy: 0 };
}

/** Propaga una órbita con CW y con dos cuerpos exacto; devuelve trayectorias en el marco de Hill y el error. */
export function compareHill(sc: Scenario, d: number, curvilinear: boolean) {
  const s0 = init(sc, d);
  // estado inercial del perseguidor en t=0 (objetivo en (A,0) con velocidad (0, A n))
  let c: number[];
  if (curvilinear) {
    // el estado relativo se interpreta como (Δr, arco): mismo radio ⇒ misma órbita
    const r = A + s0.x;
    const th = s0.y / A;
    const vt = r * (N + s0.vy / A);
    c = [r * Math.cos(th), r * Math.sin(th), s0.vx * Math.cos(th) - vt * Math.sin(th), s0.vx * Math.sin(th) + vt * Math.cos(th)];
  } else c = [A + s0.x, s0.y, s0.vx - N * s0.y, A * N + s0.vy + N * s0.x];
  const f = (_t: number, s: number[]) => {
    const r3 = Math.pow(Math.hypot(s[0], s[1]), 3);
    return [s[2], s[3], (-MU * s[0]) / r3, (-MU * s[1]) / r3];
  };
  const cw: [number, number][] = [];
  const nl: [number, number][] = [];
  const err: [number, number][] = [];
  const dt = 5;
  let maxErr = 0;
  for (let t = 0; t <= P + 1e-6; t += dt) {
    const th = N * t;
    const xh = [Math.cos(th), Math.sin(th)];
    const yh = [-Math.sin(th), Math.cos(th)];
    let x: number;
    let y: number;
    if (curvilinear) {
      const rc = Math.hypot(c[0], c[1]);
      let dth = Math.atan2(c[1], c[0]) - th;
      dth = Math.atan2(Math.sin(dth), Math.cos(dth));
      x = rc - A;
      y = A * dth;
    } else {
      const rx = c[0] - A * xh[0];
      const ry = c[1] - A * xh[1];
      x = rx * xh[0] + ry * xh[1];
      y = rx * yh[0] + ry * yh[1];
    }
    const p = cwPropagate({ x: s0.x, y: s0.y, z: 0, vx: s0.vx, vy: s0.vy, vz: 0 }, N, t);
    const e = Math.hypot(p.x - x, p.y - y);
    maxErr = Math.max(maxErr, e);
    if (Math.round(t / dt) % 6 === 0) {
      cw.push([p.y, p.x]);
      nl.push([y, x]);
      err.push([t / P, e]);
    }
    c = rk4(f, t, c, dt);
  }
  return { cw, nl, err, maxErr };
}

/**
 * Objetivo en órbita excéntrica (periapsis a 400 km): verdad no lineal, Hill/CW con el movimiento medio
 * y el modelo lineal elíptico (ecuaciones de Tschauner-Hempel / Yamanaka-Ankersen, aquí integradas numéricamente).
 */
export function compareEcc(sc: Scenario, d: number, e: number) {
  const s0 = init(sc, d);
  const a = A / (1 - e);
  const n = Math.sqrt(MU / a ** 3);
  const Pt = (2 * Math.PI) / n;
  const vp = Math.sqrt((MU * (1 + e)) / A);
  const thd0 = vp / A;
  // estado conjunto: objetivo (4) + perseguidor (4) + modelo lineal elíptico (4)
  let X = [A, 0, 0, vp, A + s0.x, s0.y, s0.vx - thd0 * s0.y, vp + s0.vy + thd0 * s0.x, s0.x, s0.y, s0.vx, s0.vy];
  const f = (_t: number, s: number[]) => {
    const rt = Math.hypot(s[0], s[1]);
    const rc = Math.hypot(s[4], s[5]);
    const kt = -MU / rt ** 3;
    const kc = -MU / rc ** 3;
    const h = s[0] * s[3] - s[1] * s[2];
    const thd = h / (rt * rt);
    const rdot = (s[0] * s[2] + s[1] * s[3]) / rt;
    const thdd = (-2 * rdot * thd) / rt;
    const [x, y, vx, vy] = [s[8], s[9], s[10], s[11]];
    const m3 = MU / rt ** 3;
    return [
      s[2], s[3], kt * s[0], kt * s[1],
      s[6], s[7], kc * s[4], kc * s[5],
      vx, vy,
      2 * thd * vy + thdd * y + thd * thd * x + 2 * m3 * x,
      -2 * thd * vx - thdd * x + thd * thd * y - m3 * y,
    ];
  };
  const cw: [number, number][] = [];
  const nl: [number, number][] = [];
  const th: [number, number][] = [];
  const err: [number, number][] = [];
  const errTh: [number, number][] = [];
  let maxErr = 0;
  let maxErrTh = 0;
  const dt = 5;
  for (let t = 0; t <= Pt + 1e-6; t += dt) {
    const rt = Math.hypot(X[0], X[1]);
    const xh = [X[0] / rt, X[1] / rt];
    const yh = [-xh[1], xh[0]];
    const rx = X[4] - X[0];
    const ry = X[5] - X[1];
    const x = rx * xh[0] + ry * xh[1];
    const y = rx * yh[0] + ry * yh[1];
    const p = cwPropagate({ x: s0.x, y: s0.y, z: 0, vx: s0.vx, vy: s0.vy, vz: 0 }, n, t);
    const e1 = Math.hypot(p.x - x, p.y - y);
    const e2 = Math.hypot(X[8] - x, X[9] - y);
    maxErr = Math.max(maxErr, e1);
    maxErrTh = Math.max(maxErrTh, e2);
    if (Math.round(t / dt) % 6 === 0) {
      cw.push([p.y, p.x]);
      nl.push([y, x]);
      th.push([X[9], X[8]]);
      err.push([t / Pt, e1]);
      errTh.push([t / Pt, e2]);
    }
    X = rk4(f, t, X, dt);
  }
  return { cw, nl, th, err, errTh, maxErr, maxErrTh };
}

export default function HillCompareSim({ onResult }: SimProps) {
  const [sc, setSc] = useState<Scenario>('along');
  const [logD, setLogD] = useState(2);
  const [curv, setCurv] = useState(false);
  const [ecc, setEcc] = useState(0);
  const [done, setDone] = useState<Record<Scenario, boolean>>({ along: false, radial: false, hop: false });
  const { report, badge } = useResult(onResult);
  const d = 10 ** logD;
  const res0 = useMemo(() => (ecc > 0 ? null : compareHill(sc, d, curv)), [sc, d, curv, ecc]);
  const resE = useMemo(() => (ecc > 0 ? compareEcc(sc, d, ecc) : null), [sc, d, ecc]);
  const res = (resE ?? res0)!;
  const inBand = ecc === 0 && res.maxErr >= 7 && res.maxErr <= 14;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const half = w * 0.55;
    const pts = [...res.cw, ...res.nl, ...(resE ? resE.th : [])];
    let [y0, y1, x0, x1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [y, x] of pts) {
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
    }
    const span = Math.max(y1 - y0, (x1 - x0) * 1.2, d * 0.2) * 1.15;
    const S = Math.min(half, h) / span;
    const cy = (y0 + y1) / 2;
    const cx = (x0 + x1) / 2;
    const Pp = (y: number, x: number): [number, number] => [half / 2 + (y - cy) * S, h / 2 - (x - cx) * S];
    const line = (data: [number, number][], col: string, dash: number[] = []) => {
      ctx.strokeStyle = col;
      ctx.setLineDash(dash);
      ctx.lineWidth = 2;
      ctx.beginPath();
      data.forEach(([y, x], i) => (i ? ctx.lineTo(...Pp(y, x)) : ctx.moveTo(...Pp(y, x))));
      ctx.stroke();
      ctx.setLineDash([]);
    };
    line(res.nl, COLORS.white);
    line(res.cw, COLORS.sky, [6, 4]);
    if (resE) line(resE.th, COLORS.lime, [2, 3]);
    const o = Pp(0, 0);
    ctx.fillStyle = COLORS.amber;
    ctx.fillRect(o[0] - 4, o[1] - 4, 8, 8);
    label(ctx, resE ? 'blanco = exacto · azul = Hill (CW) · verde = lineal elíptico (TH/YA)' : 'blanco = dos cuerpos exacto · azul = Hill (CW)', 10, 18, COLORS.text, 11);
    label(ctx, `V-bar → · escala ${span >= 2000 ? (span / 1000).toFixed(1) + ' km' : span.toFixed(0) + ' m'}`, 10, h - 10, COLORS.dim, 11);
    plot(ctx, half + 10, 10, w - half - 20, h - 20, [{ data: res.err, color: COLORS.rose, label: 'error Hill [m]' }, ...(resE ? [{ data: resE.errTh, color: COLORS.lime, label: 'error TH/YA [m]' }] : [])], {
      xMin: 0,
      xMax: 1,
      yMin: 0,
      title: 'error CW vs no lineal durante 1 órbita',
      hLines: [{ y: 10, color: 'rgba(163,230,53,0.6)' }],
      xLabel: 'órbitas',
    });
  };

  const fix = () => {
    const n = { ...done, [sc]: true };
    setDone(n);
    const c = Object.values(n).filter(Boolean).length;
    report({ stars: c, detail: `${c}/3 escenarios calibrados` });
  };

  return (
    <SimShell
      goal={
        <>
          Para cada escenario, busca la <b>distancia d</b> a la que el error de Hill tras una órbita llega a unos <b>10 m</b> (entre 7 y 14) y fíjala.
          Después activa las <b>coordenadas curvilíneas</b> y compara.
        </>
      }
      status={badge}
      side={
        <>
          <div className="flex flex-col gap-1">
            {(Object.keys(SCEN) as Scenario[]).map((k) => (
              <Btn key={k} variant={sc === k ? 'primary' : 'default'} onClick={() => setSc(k)}>
                {done[k] ? '✓ ' : ''}
                {SCEN[k].name}
              </Btn>
            ))}
          </div>
          <p className="text-xs text-slate-400">{SCEN[sc].desc}</p>
          <Slider label="Distancia d (log₁₀ m)" value={logD} min={1} max={5} step={0.01} onChange={setLogD} />
          <Stat k="d" v={d >= 1000 ? `${(d / 1000).toFixed(2)} km` : `${d.toFixed(0)} m`} />
          <Stat k="Error máx. en 1 órbita" v={`${res.maxErr.toFixed(2)} m`} good={inBand} />
          <Stat k="Error relativo" v={`${((res.maxErr / d) * 100).toFixed(3)} % de d`} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={curv} disabled={ecc > 0} onChange={(e) => setCurv(e.target.checked)} /> Coordenadas curvilíneas (y = arco, x = Δr)
          </label>
          <Slider label="Excentricidad del objetivo" value={ecc} min={0} max={0.2} step={0.005} digits={3} onChange={setEcc} />
          {resE && (
            <div className="grid grid-cols-2 gap-2">
              <Stat k="Error Hill (CW)" v={`${resE.maxErr.toFixed(1)} m`} />
              <Stat k="Error lineal elíptico" v={`${resE.maxErrTh.toFixed(2)} m`} good={resE.maxErrTh < resE.maxErr / 5} />
            </div>
          )}
          {ecc > 0 && <p className="text-xs text-amber-200">Con e &gt; 0 los retos se desactivan: compara Hill con el modelo elíptico. Prueba e = 0,001, 0,01 y 0,1.</p>}
          <Btn variant="success" disabled={!inBand || done[sc]} onClick={fix}>
            Fijar este escenario
          </Btn>
          <p className="text-[11px] text-slate-500">El error crece aprox. con d²/a (a = 6 778 km). En el escenario "misma órbita", ¿de dónde sale el error si ambos están en la misma órbita?</p>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}
