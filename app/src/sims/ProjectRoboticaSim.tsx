// Proyecto de robótica: planificar (A*), navegar (pure pursuit + EKF) y coger un objeto con el brazo (IK).
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { astar, GW, GH } from './PlannerSim';
import { M, mAdd, mInv, mMul, mT, rng, wrapPi } from '../lib/math';

const CELL = 0.25; // m
const B = 0.3;
const RW = 0.05;
const RROBOT = 0.15;
const LA1 = 0.5;
const LA2 = 0.4;
const START: [number, number] = [3, 3];
const GOAL: [number, number] = [35, 18];
const OBJ: [number, number] = [9.45, 4.95];
const LANDMARKS: [number, number][] = [
  [0.4, 5.6],
  [5, 0.4],
  [5.2, 5.6],
  [9.6, 0.4],
  [9.6, 3],
];

// obstáculos en celdas: [x0, x1, y0, y1] inclusive
const RECTS: [number, number, number, number][] = [
  [9, 11, 0, 14],
  [19, 21, 9, 23],
  [28, 31, 0, 12],
  [14, 16, 0, 2],
  [24, 25, 16, 19],
];
export const OBST: boolean[] = (() => {
  const g = new Array(GW * GH).fill(false);
  for (const [x0, x1, y0, y1] of RECTS) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) g[y * GW + x] = true;
  return g;
})();
/** Espacio de configuraciones: obstáculos engordados con el radio del robot (1 celda). */
export const INFLATED: boolean[] = (() => {
  const g = new Array(GW * GH).fill(false);
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++)
      if (OBST[y * GW + x])
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const X = x + dx;
            const Y = y + dy;
            if (X >= 0 && Y >= 0 && X < GW && Y < GH) g[Y * GW + X] = true;
          }
  return g;
})();
const center = (c: [number, number]): [number, number] => [(c[0] + 0.5) * CELL, (c[1] + 0.5) * CELL];
const inObstacle = (x: number, y: number) => {
  for (const [x0, x1, y0, y1] of RECTS) {
    const cx = Math.max(x0 * CELL, Math.min((x1 + 1) * CELL, x));
    const cy = Math.max(y0 * CELL, Math.min((y1 + 1) * CELL, y));
    if (Math.hypot(x - cx, y - cy) < RROBOT) return true;
  }
  return false;
};

// Obstáculo del brazo: colocado sobre el codo de la solución "θ₂ > 0" desde la pose nominal de llegada.
const goalW = center(GOAL);
function ik2(x: number, y: number, s: number) {
  const c2 = (x * x + y * y - LA1 * LA1 - LA2 * LA2) / (2 * LA1 * LA2);
  if (Math.abs(c2) > 1) return null;
  const t2 = s * Math.acos(c2);
  const t1 = Math.atan2(y, x) - Math.atan2(LA2 * Math.sin(t2), LA1 + LA2 * Math.cos(t2));
  return [t1, t2];
}
const ARM_OBS = (() => {
  const s = ik2(OBJ[0] - goalW[0], OBJ[1] - goalW[1], 1)!;
  return { x: goalW[0] + LA1 * Math.cos(s[0]), y: goalW[1] + LA1 * Math.sin(s[0]), r: 0.08 };
})();

export interface RobotParams {
  w: number; // peso de la heurística de A*
  look: number; // distancia de anticipación del pure pursuit [m]
  ekf: boolean;
  elbow: 1 | -1;
}

export function runRobotProject(p: RobotParams, seed = 7) {
  const R = rng(seed);
  const dij = astar(INFLATED, START, GOAL, 0);
  const plan = astar(INFLATED, START, GOAL, p.w);
  const path = plan.path.map(center);
  const out = {
    plan,
    dij,
    path,
    trail: [] as [number, number][],
    etrail: [] as [number, number][],
    result: 'ok' as 'ok' | 'choque' | 'sin camino' | 'tiempo' | 'brazo choca' | 'no alcanza',
    time: 0,
    navErr: 0,
    armErr: Infinity,
    arm: null as null | { base: [number, number]; th: number; q: number[] },
  };
  if (!path.length) {
    out.result = 'sin camino';
    return out;
  }
  let tp = { x: path[0][0], y: path[0][1], th: Math.atan2(path[1][1] - path[0][1], path[1][0] - path[0][0]) };
  let ep = { ...tp };
  let P: M = [
    [1e-4, 0, 0],
    [0, 1e-4, 0],
    [0, 0, 1e-4],
  ];
  const dt = 0.05;
  let t = 0;
  let lastMeas = 0;
  let idx = 0;
  const end = path[path.length - 1];
  while (t < 240) {
    // pure pursuit con la pose ESTIMADA
    while (idx < path.length - 1 && Math.hypot(path[idx][0] - ep.x, path[idx][1] - ep.y) < p.look) idx++;
    const [gx, gy] = path[idx];
    const dEnd = Math.hypot(end[0] - ep.x, end[1] - ep.y);
    if (dEnd < 0.03) break;
    const alpha = wrapPi(Math.atan2(gy - ep.y, gx - ep.x) - ep.th);
    const Ld = Math.max(0.05, Math.hypot(gx - ep.x, gy - ep.y));
    let v = Math.min(0.4, 0.6 * dEnd + 0.02);
    if (Math.abs(alpha) > 1.2) v = 0.02;
    const om = Math.max(-2.5, Math.min(2.5, (2 * v * Math.sin(alpha)) / Ld + (Math.abs(alpha) > 1.2 ? 1.5 * Math.sign(alpha) : 0)));
    const wR = (v + (om * B) / 2) / RW;
    const wL = (v - (om * B) / 2) / RW;
    // mundo real: rueda derecha un 1 % mayor y deslizamiento
    const vR = wR * RW * 1.01 * (1 + 0.02 * R.gauss());
    const vL = wL * RW * (1 + 0.02 * R.gauss());
    const tv = (vR + vL) / 2;
    const tw = (vR - vL) / B;
    tp = { x: tp.x + tv * Math.cos(tp.th + (tw * dt) / 2) * dt, y: tp.y + tv * Math.sin(tp.th + (tw * dt) / 2) * dt, th: wrapPi(tp.th + tw * dt) };
    // odometría nominal
    const ds = v * dt;
    const dth = om * dt;
    const F = [
      [1, 0, -ds * Math.sin(ep.th + dth / 2)],
      [0, 1, ds * Math.cos(ep.th + dth / 2)],
      [0, 0, 1],
    ];
    ep = { x: ep.x + ds * Math.cos(ep.th + dth / 2), y: ep.y + ds * Math.sin(ep.th + dth / 2), th: wrapPi(ep.th + dth) };
    const qd = Math.abs(ds) * 0.0004 + 1e-7;
    P = mAdd(mMul(mMul(F, P), mT(F)), [
      [qd, 0, 0],
      [0, qd, 0],
      [0, 0, qd],
    ]);
    if (p.ekf && t - lastMeas >= 0.5) {
      lastMeas = t;
      for (const [lx, ly] of LANDMARKS) {
        const tr = Math.hypot(lx - tp.x, ly - tp.y);
        if (tr > 5) continue;
        const zr = tr + 0.03 * R.gauss();
        const zb = wrapPi(Math.atan2(ly - tp.y, lx - tp.x) - tp.th + 0.02 * R.gauss());
        const dx = lx - ep.x;
        const dy = ly - ep.y;
        const q2 = dx * dx + dy * dy;
        const sq = Math.sqrt(q2);
        const H = [
          [-dx / sq, -dy / sq, 0],
          [dy / q2, -dx / q2, -1],
        ];
        const S = mAdd(mMul(mMul(H, P), mT(H)), [
          [0.0009, 0],
          [0, 0.0004],
        ]);
        const K = mMul(mMul(P, mT(H)), mInv(S));
        const inn = [zr - sq, wrapPi(zb - (Math.atan2(dy, dx) - ep.th))];
        ep = {
          x: ep.x + K[0][0] * inn[0] + K[0][1] * inn[1],
          y: ep.y + K[1][0] * inn[0] + K[1][1] * inn[1],
          th: wrapPi(ep.th + K[2][0] * inn[0] + K[2][1] * inn[1]),
        };
        const KH = mMul(K, H);
        P = mMul(
          KH.map((r, i) => r.map((val, j) => (i === j ? 1 : 0) - val)),
          P,
        );
      }
    }
    t += dt;
    if (Math.round(t / dt) % 4 === 0) {
      out.trail.push([tp.x, tp.y]);
      out.etrail.push([ep.x, ep.y]);
    }
    if (inObstacle(tp.x, tp.y)) {
      out.result = 'choque';
      out.time = t;
      return out;
    }
  }
  out.time = t;
  if (t >= 240) {
    out.result = 'tiempo';
    return out;
  }
  out.navErr = Math.hypot(tp.x - ep.x, tp.y - ep.y);
  // brazo: IK calculada con la pose estimada, ejecutada desde la pose real
  const rel = [OBJ[0] - ep.x, OBJ[1] - ep.y];
  const c = Math.cos(ep.th);
  const s = Math.sin(ep.th);
  const local = [c * rel[0] + s * rel[1], -s * rel[0] + c * rel[1]];
  const q = ik2(local[0], local[1], p.elbow);
  if (!q) {
    out.result = 'no alcanza';
    return out;
  }
  const a1 = tp.th + q[0];
  const el = [tp.x + LA1 * Math.cos(a1), tp.y + LA1 * Math.sin(a1)];
  const tip = [el[0] + LA2 * Math.cos(a1 + q[1]), el[1] + LA2 * Math.sin(a1 + q[1])];
  out.arm = { base: [tp.x, tp.y], th: tp.th, q };
  out.armErr = Math.hypot(tip[0] - OBJ[0], tip[1] - OBJ[1]);
  const segD = (ax: number, ay: number, bx: number, by: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const u = Math.max(0, Math.min(1, ((ARM_OBS.x - ax) * dx + (ARM_OBS.y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(ARM_OBS.x - ax - u * dx, ARM_OBS.y - ay - u * dy);
  };
  if (segD(tp.x, tp.y, el[0], el[1]) < ARM_OBS.r + 0.03 || segD(el[0], el[1], tip[0], tip[1]) < ARM_OBS.r + 0.03) out.result = 'brazo choca';
  else if (out.armErr > 0.03) out.result = 'no alcanza';
  return out;
}

export function roboticaStars(r: ReturnType<typeof runRobotProject>) {
  if (r.result !== 'ok') return 0;
  const efficient = r.plan.expanded <= r.dij.expanded * 0.6 && r.plan.cost <= r.dij.cost * 1.05;
  if (efficient && r.armErr < 0.01) return 3;
  if (efficient || r.armErr < 0.015) return 2;
  return 1;
}

export default function ProjectRoboticaSim({ onResult }: SimProps) {
  const [p, setP] = useState<RobotParams>({ w: 0, look: 0.2, ekf: false, elbow: 1 });
  const { report, badge } = useResult(onResult);
  const r = useMemo(() => runRobotProject(p), [p]);
  const stars = roboticaStars(r);
  const play = useRef(0);
  const set = <K extends keyof RobotParams>(k: K) => (v: RobotParams[K]) => {
    play.current = 0;
    setP((q) => ({ ...q, [k]: v }));
  };
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    play.current = Math.min(r.trail.length, play.current + dt * 60);
    const k = Math.floor(play.current);
    const S = Math.min(w / (GW * CELL), h / (GH * CELL));
    const ox = (w - GW * CELL * S) / 2;
    const oy = (h + GH * CELL * S) / 2;
    const P = (x: number, y: number): [number, number] => [ox + x * S, oy - y * S];
    for (let i = 0; i < GW * GH; i++) {
      const cx = i % GW;
      const cy = Math.floor(i / GW);
      if (INFLATED[i] && !OBST[i]) {
        ctx.fillStyle = 'rgba(148,163,184,0.12)';
        const [x, y] = P(cx * CELL, (cy + 1) * CELL);
        ctx.fillRect(x, y, CELL * S, CELL * S);
      }
      if (OBST[i]) {
        ctx.fillStyle = '#475569';
        const [x, y] = P(cx * CELL, (cy + 1) * CELL);
        ctx.fillRect(x, y, CELL * S - 1, CELL * S - 1);
      }
    }
    // nodos explorados
    ctx.fillStyle = 'rgba(56,189,248,0.10)';
    for (const c of r.plan.order) {
      const [x, y] = P((c % GW) * CELL, (Math.floor(c / GW) + 1) * CELL);
      ctx.fillRect(x, y, CELL * S, CELL * S);
    }
    ctx.strokeStyle = 'rgba(245,158,11,0.7)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    r.path.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [lx, ly] of LANDMARKS) {
      const [x, y] = P(lx, ly);
      ctx.fillStyle = p.ekf ? COLORS.amber : '#64748b';
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + 6, y + 5);
      ctx.lineTo(x - 6, y + 5);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(56,189,248,0.8)';
    ctx.beginPath();
    r.etrail.slice(0, k).forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
    ctx.stroke();
    ctx.strokeStyle = COLORS.white;
    ctx.beginPath();
    r.trail.slice(0, k).forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
    ctx.stroke();
    // objeto y obstáculo del brazo
    const [ox2, oy2] = P(...OBJ);
    ctx.fillStyle = COLORS.lime;
    ctx.fillRect(ox2 - 5, oy2 - 5, 10, 10);
    const [ax, ay] = P(ARM_OBS.x, ARM_OBS.y);
    ctx.fillStyle = 'rgba(251,113,133,0.5)';
    ctx.beginPath();
    ctx.arc(ax, ay, ARM_OBS.r * S, 0, Math.PI * 2);
    ctx.fill();
    const pos = r.trail[Math.max(0, k - 1)];
    if (pos) {
      const [x, y] = P(pos[0], pos[1]);
      ctx.fillStyle = COLORS.sky;
      ctx.beginPath();
      ctx.arc(x, y, RROBOT * S, 0, Math.PI * 2);
      ctx.fill();
    }
    if (k >= r.trail.length && r.arm) {
      const { base, th, q } = r.arm;
      const a1 = th + q[0];
      const el = [base[0] + LA1 * Math.cos(a1), base[1] + LA1 * Math.sin(a1)];
      const tip = [el[0] + LA2 * Math.cos(a1 + q[1]), el[1] + LA2 * Math.sin(a1 + q[1])];
      ctx.strokeStyle = COLORS.teal;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(...P(base[0], base[1]));
      ctx.lineTo(...P(el[0], el[1]));
      ctx.lineTo(...P(tip[0], tip[1]));
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    label(ctx, 'blanco = robot real · azul = lo que cree · naranja = camino planificado · verde = objeto · rojo = estante', 10, 16, COLORS.text, 11);
    if (k >= r.trail.length) {
      const msg = { ok: '¡Objeto cogido!', choque: '💥 El robot ha chocado', 'sin camino': 'No hay camino', tiempo: 'Se acabó el tiempo', 'brazo choca': '💥 El brazo choca con el estante', 'no alcanza': 'La pinza no llega al objeto' }[r.result];
      label(ctx, msg, w / 2, 40, r.result === 'ok' ? COLORS.lime : COLORS.rose, 18, 'center');
    }
  };
  return (
    <SimShell
      goal={
        <>
          <b>Proyecto de robótica.</b> El robot debe ir de la esquina al objeto verde y cogerlo con su brazo. Tres módulos: <b>planificar</b> (A* sobre el espacio
          de configuraciones), <b>navegar</b> (pure pursuit con su pose estimada: una rueda es un 1 % mayor) y <b>coger</b> (IK con la pose estimada). ★★★: A*
          eficiente (≤ 60 % de los nodos de Dijkstra, camino casi óptimo) y pinza a &lt; 1 cm.
        </>
      }
      status={badge}
      side={
        <>
          <div className="text-xs uppercase tracking-wider text-slate-400">1 · Planificación</div>
          <Slider label="Peso de la heurística w (0 = Dijkstra)" value={p.w} min={0} max={3} step={0.1} onChange={set('w')} />
          <div className="text-xs uppercase tracking-wider text-slate-400">2 · Navegación</div>
          <Slider label="Anticipación del pure pursuit" value={p.look} min={0.1} max={1.2} step={0.05} unit="m" onChange={set('look')} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={p.ekf} onChange={(e) => set('ekf')(e.target.checked)} /> EKF con balizas
          </label>
          <div className="text-xs uppercase tracking-wider text-slate-400">3 · Brazo</div>
          <div className="flex gap-2">
            <Btn variant={p.elbow === 1 ? 'primary' : 'default'} onClick={() => set('elbow')(1)}>
              Codo θ₂ &gt; 0
            </Btn>
            <Btn variant={p.elbow === -1 ? 'primary' : 'default'} onClick={() => set('elbow')(-1)}>
              Codo θ₂ &lt; 0
            </Btn>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Nodos A* / Dijkstra" v={`${r.plan.expanded} / ${r.dij.expanded}`} good={r.plan.expanded <= r.dij.expanded * 0.6} />
            <Stat k="Coste / óptimo" v={`${r.plan.cost.toFixed(1)} / ${r.dij.cost.toFixed(1)}`} good={r.plan.cost <= r.dij.cost * 1.05} />
            <Stat k="Error de navegación" v={`${(r.navErr * 100).toFixed(1)} cm`} />
            <Stat k="Pinza al objeto" v={Number.isFinite(r.armErr) ? `${(r.armErr * 100).toFixed(1)} cm` : '—'} good={r.armErr < 0.03} />
            <Stat k="Resultado" v={r.result} good={r.result === 'ok'} />
            <Stat k="Tiempo" v={`${r.time.toFixed(0)} s`} />
          </div>
          <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `pinza a ${(r.armErr * 100).toFixed(1)} cm, ${r.plan.expanded} nodos` })}>
            Entregar proyecto
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}
