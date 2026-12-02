// Maniobra de evasión de colisión (CAM): probabilidad de colisión con covarianza y elección del impulso.
import { useMemo, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { CWState, cwPhiPlane, cwPropagate } from '../lib/orbital';
import { M, mMul, mT } from '../lib/math';
import { N_LEO, P_LEO } from './CwSim';

export const HBR = 10; // radio combinado de los cuerpos [m]
const T_TCA = 0.8 * P_LEO;
const TCA_STATE: CWState = { x: -6, y: 0, z: 0, vx: 0.02, vy: 0.05, vz: 0 };
export const START = cwPropagate(TCA_STATE, N_LEO, -T_TCA);
const P0: M = [
  [9, 0, 0, 0],
  [0, 100, 0, 0],
  [0, 0, 0.5e-6, 0],
  [0, 0, 0, 1e-6],
];

function phi4(t: number): M {
  const { Prr, Prv, Pvr, Pvv } = cwPhiPlane(N_LEO, t);
  return [
    [...Prr[0], ...Prv[0]],
    [...Prr[1], ...Prv[1]],
    [...Pvr[0], ...Pvv[0]],
    [...Pvr[1], ...Pvv[1]],
  ];
}

/** Pc 2D: integral de la gaussiana (media = fallo, cov C) sobre el disco de radio HBR centrado en el objetivo. */
export function pc2d(miss: [number, number], C: number[][]) {
  const det = C[0][0] * C[1][1] - C[0][1] * C[1][0];
  const inv = [
    [C[1][1] / det, -C[0][1] / det],
    [-C[1][0] / det, C[0][0] / det],
  ];
  const N = 60;
  const h = (2 * HBR) / N;
  let s = 0;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const x = -HBR + (i + 0.5) * h;
      const y = -HBR + (j + 0.5) * h;
      if (x * x + y * y > HBR * HBR) continue;
      const dx = x - miss[0];
      const dy = y - miss[1];
      const q = dx * (inv[0][0] * dx + inv[0][1] * dy) + dy * (inv[1][0] * dx + inv[1][1] * dy);
      s += Math.exp(-0.5 * q);
    }
  return (s * h * h) / (2 * Math.PI * Math.sqrt(det));
}

export interface CamPlan {
  dir: 'R+' | 'R-' | 'V+' | 'V-';
  dv: number; // m/s
  lead: number; // fracción de órbita antes del TCA nominal
}

/** Evalúa un plan: trayectoria, mínimo acercamiento, covarianza en ese instante y Pc. */
export function evalCam(plan: CamPlan | null) {
  const tBurn = plan ? T_TCA - plan.lead * P_LEO : Infinity;
  const traj: [number, number][] = [];
  let best = { d: Infinity, t: 0, s: START };
  const dt = 10;
  let s = { ...START };
  let burned = false;
  for (let t = 0; t <= T_TCA + 0.3 * P_LEO; t += dt) {
    if (plan && !burned && t >= tBurn) {
      burned = true;
      const d = { 'R+': [1, 0], 'R-': [-1, 0], 'V+': [0, 1], 'V-': [0, -1] }[plan.dir];
      s = { ...s, vx: s.vx + d[0] * plan.dv, vy: s.vy + d[1] * plan.dv };
    }
    traj.push([s.y, s.x]);
    const dd = Math.hypot(s.x, s.y);
    if (dd < best.d && t > 0.5 * P_LEO) best = { d: dd, t, s };
    s = cwPropagate(s, N_LEO, dt);
  }
  // covarianza propagada hasta el TCA (más el error de ejecución del impulso: 3 % y 1°)
  const F = phi4(best.t);
  let C = mMul(mMul(F, P0), mT(F));
  if (plan && best.t > tBurn) {
    const Fb = phi4(best.t - tBurn);
    const sig = (0.03 * plan.dv) ** 2 + (plan.dv * (Math.PI / 180)) ** 2;
    const Q: M = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, sig, 0],
      [0, 0, 0, sig],
    ];
    C = C.map((r, i) => r.map((v, j) => v + mMul(mMul(Fb, Q), mT(Fb))[i][j]));
  }
  const C2 = [
    [C[0][0], C[0][1]],
    [C[1][0], C[1][1]],
  ];
  const pc = pc2d([best.s.x, best.s.y], C2);
  return { traj, miss: best.d, tca: best.t, pos: [best.s.x, best.s.y] as [number, number], C2, pc };
}

export function camStars(pc: number, dv: number) {
  if (pc >= 1e-4) return 0;
  if (dv <= 0.05) return 3;
  if (dv <= 0.12) return 2;
  return 1;
}

export default function CamSim({ onResult }: SimProps) {
  const [dir, setDir] = useState<CamPlan['dir']>('R+');
  const [dv, setDv] = useState(0.05);
  const [lead, setLead] = useState(0.1);
  const [applied, setApplied] = useState(false);
  const { report, badge } = useResult(onResult);
  const nominal = useMemo(() => evalCam(null), []);
  const res = useMemo(() => evalCam({ dir, dv, lead }), [dir, dv, lead]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const span = 260;
    const S = Math.min(w / (2 * span), h / span);
    const cx = w / 2;
    const cy = h / 2;
    const P = (y: number, x: number): [number, number] => [cx + y * S, cy - x * S];
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();
    const line = (t: [number, number][], col: string, dash: number[] = []) => {
      ctx.strokeStyle = col;
      ctx.setLineDash(dash);
      ctx.lineWidth = 2;
      ctx.beginPath();
      t.forEach(([y, x], i) => (i ? ctx.lineTo(...P(y, x)) : ctx.moveTo(...P(y, x))));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    };
    line(nominal.traj, 'rgba(251,113,133,0.7)', [6, 4]);
    if (applied) line(res.traj, COLORS.sky);
    const r = applied ? res : nominal;
    // elipse 3σ en el TCA
    const [a, b, c] = [r.C2[1][1], r.C2[0][1], r.C2[0][0]]; // ejes de pantalla (y, x)
    const tr = (a + c) / 2;
    const disc = Math.sqrt(((a - c) / 2) ** 2 + b * b);
    const p = P(r.pos[1], r.pos[0]);
    ctx.strokeStyle = COLORS.violet;
    ctx.beginPath();
    ctx.ellipse(p[0], p[1], 3 * Math.sqrt(tr + disc) * S, 3 * Math.sqrt(Math.max(0, tr - disc)) * S, 0.5 * Math.atan2(2 * b, a - c) * -1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.white;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
    ctx.fill();
    // objetivo con radio combinado
    ctx.fillStyle = 'rgba(245,158,11,0.3)';
    ctx.strokeStyle = COLORS.amber;
    ctx.beginPath();
    ctx.arc(cx, cy, HBR * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    label(ctx, 'rojo = trayectoria actual (colisión) · azul = con CAM · violeta = 3σ en el máximo acercamiento', 10, 18, COLORS.text, 11);
    label(ctx, 'V-bar → · R ↑ · zoom ±260 m', 10, h - 10, COLORS.dim, 11);
  };

  const stars = camStars(res.pc, dv);
  const fmtPc = (x: number) => (x < 1e-8 ? '< 1e-8' : x.toExponential(1));
  return (
    <SimShell
      goal={
        <>
          Una trayectoria que pasa a 6 m del objetivo: probabilidad de colisión altísima. Diseña una <b>maniobra de evasión</b> (dirección, tamaño y antelación)
          que baje la Pc por debajo de <b>10⁻⁴</b> (umbral típico). ★★★ con Δv ≤ 5 cm/s. Pista: la antelación cambia qué dirección es más eficaz.
        </>
      }
      status={badge}
      side={
        <>
          <div className="grid grid-cols-4 gap-1">
            {(['R+', 'R-', 'V+', 'V-'] as const).map((d) => (
              <Btn key={d} variant={dir === d ? 'primary' : 'default'} onClick={() => setDir(d)}>
                {d}
              </Btn>
            ))}
          </div>
          <Slider label="Δv de la CAM" value={dv * 100} min={0.5} max={30} step={0.5} digits={1} unit="cm/s" onChange={(v) => setDv(v / 100)} />
          <Slider label="Antelación antes del TCA" value={lead} min={0.05} max={0.75} step={0.01} unit="órbitas" onChange={setLead} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Pc sin CAM" v={fmtPc(nominal.pc)} good={false} />
            <Stat k="Pc con CAM" v={fmtPc(res.pc)} good={res.pc < 1e-4} />
            <Stat k="Fallo sin CAM" v={`${nominal.miss.toFixed(1)} m`} />
            <Stat k="Fallo con CAM" v={`${res.miss.toFixed(1)} m`} />
            <Stat k="Antelación" v={`${((lead * P_LEO) / 60).toFixed(0)} min`} />
            <Stat k="Δv" v={`${(dv * 100).toFixed(1)} cm/s`} />
          </div>
          <div className="flex gap-2">
            <Btn onClick={() => setApplied(true)}>Ver trayectoria</Btn>
            <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `Pc ${fmtPc(res.pc)} con ${(dv * 100).toFixed(1)} cm/s ${dir}` })}>
              Ejecutar CAM
            </Btn>
          </div>
          <p className="text-[11px] text-slate-500">
            La Pc integra la incertidumbre de posición en el máximo acercamiento (navegación + error de ejecución) sobre un disco de {HBR} m de radio.
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}
