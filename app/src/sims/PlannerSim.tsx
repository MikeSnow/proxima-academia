// Planificación de caminos: Dijkstra, A* (con peso) y RRT sobre una rejilla con obstáculos.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { rng } from '../lib/math';

export const GW = 40;
export const GH = 24;

function mapFrom(rows: string[]) {
  const g: boolean[] = new Array(GW * GH).fill(false);
  rows.forEach((r, y) => [...r].forEach((ch, x) => (g[y * GW + x] = ch === '#')));
  return g;
}

const MAPS: { name: string; grid: boolean[]; start: [number, number]; goal: [number, number] }[] = [
  {
    name: 'Muro con hueco',
    grid: mapFrom(
      Array.from({ length: GH }, (_, y) => Array.from({ length: GW }, (_, x) => (x === 20 && y !== 3 ? '#' : '.')).join('')),
    ),
    start: [3, 20],
    goal: [36, 20],
  },
  {
    name: 'Trampa en U',
    grid: mapFrom(
      Array.from({ length: GH }, (_, y) =>
        Array.from({ length: GW }, (_, x) => ((x === 26 && y >= 4 && y <= 19) || ((y === 4 || y === 19) && x >= 14 && x <= 26) ? '#' : '.')).join(''),
      ),
    ),
    start: [18, 12],
    goal: [36, 12],
  },
  {
    name: 'Bosque',
    grid: (() => {
      const R = rng(5);
      const g = new Array(GW * GH).fill(false);
      for (let i = 0; i < 70; i++) {
        const cx = 3 + Math.floor(R.next() * (GW - 6));
        const cy = Math.floor(R.next() * GH);
        g[cy * GW + cx] = true;
        if (R.next() < 0.6 && cx + 1 < GW) g[cy * GW + cx + 1] = true;
        if (R.next() < 0.6 && cy + 1 < GH) g[(cy + 1) * GW + cx] = true;
      }
      g[12 * GW + 1] = false;
      g[12 * GW + 38] = false;
      return g;
    })(),
    start: [1, 12],
    goal: [38, 12],
  },
];

export interface PlanResult {
  path: [number, number][];
  cost: number;
  expanded: number;
  order: number[];
}

/** A* con heurística octil ponderada (w = 0 ⇒ Dijkstra). 8-conectado. */
export function astar(grid: boolean[], s: [number, number], g: [number, number], w: number): PlanResult {
  const N = GW * GH;
  const dist = new Float64Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const h = (i: number) => {
    const dx = Math.abs((i % GW) - g[0]);
    const dy = Math.abs(Math.floor(i / GW) - g[1]);
    return w * (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy));
  };
  const si = s[1] * GW + s[0];
  const gi = g[1] * GW + g[0];
  dist[si] = 0;
  const open: [number, number][] = [[h(si), si]];
  const order: number[] = [];
  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
    const [, u] = open.splice(bi, 1)[0];
    if (closed[u]) continue;
    closed[u] = 1;
    order.push(u);
    if (u === gi) break;
    const ux = u % GW;
    const uy = Math.floor(u / GW);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const vx = ux + dx;
        const vy = uy + dy;
        if (vx < 0 || vy < 0 || vx >= GW || vy >= GH) continue;
        const v = vy * GW + vx;
        if (grid[v] || closed[v]) continue;
        if (dx && dy && (grid[uy * GW + vx] || grid[vy * GW + ux])) continue; // no cortar esquinas
        const nd = dist[u] + (dx && dy ? Math.SQRT2 : 1);
        if (nd < dist[v]) {
          dist[v] = nd;
          prev[v] = u;
          open.push([nd + h(v), v]);
        }
      }
  }
  const path: [number, number][] = [];
  if (dist[gi] < Infinity) for (let c = gi; c !== -1; c = prev[c]) path.unshift([c % GW, Math.floor(c / GW)]);
  return { path, cost: dist[gi], expanded: order.length, order };
}

/** RRT básico en continuo sobre la rejilla. */
export function rrt(grid: boolean[], s: [number, number], g: [number, number], seed = 1) {
  const R = rng(seed);
  const nodes: { p: [number, number]; parent: number }[] = [{ p: [s[0] + 0.5, s[1] + 0.5], parent: -1 }];
  const free = (x: number, y: number) => x >= 0 && y >= 0 && x < GW && y < GH && !grid[Math.floor(y) * GW + Math.floor(x)];
  const segFree = (a: [number, number], b: [number, number]) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 4);
    for (let i = 0; i <= n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
    return true;
  };
  const goal: [number, number] = [g[0] + 0.5, g[1] + 0.5];
  for (let it = 0; it < 3000; it++) {
    const q: [number, number] = R.next() < 0.1 ? goal : [R.next() * GW, R.next() * GH];
    let bi = 0;
    let bd = Infinity;
    nodes.forEach((n, i) => {
      const d = Math.hypot(n.p[0] - q[0], n.p[1] - q[1]);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    const step = Math.min(1.5, bd);
    const near = nodes[bi].p;
    const nw: [number, number] = [near[0] + ((q[0] - near[0]) / bd) * step, near[1] + ((q[1] - near[1]) / bd) * step];
    if (!segFree(near, nw)) continue;
    nodes.push({ p: nw, parent: bi });
    if (Math.hypot(nw[0] - goal[0], nw[1] - goal[1]) < 1.5 && segFree(nw, goal)) {
      nodes.push({ p: goal, parent: nodes.length - 1 });
      break;
    }
  }
  const last = nodes[nodes.length - 1];
  const reached = last.p[0] === goal[0] && last.p[1] === goal[1];
  const path: [number, number][] = [];
  if (reached) for (let i = nodes.length - 1; i !== -1; i = nodes[i].parent) path.unshift(nodes[i].p);
  let cost = 0;
  for (let i = 1; i < path.length; i++) cost += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return { nodes, path, cost: reached ? cost : Infinity };
}

export function plannerOk(res: PlanResult, dij: PlanResult) {
  return res.path.length > 0 && res.cost <= dij.cost * 1.05 + 1e-9 && res.expanded <= dij.expanded * 0.5;
}

export default function PlannerSim({ onResult }: SimProps) {
  const [mi, setMi] = useState(0);
  const [algo, setAlgo] = useState<'dij' | 'astar' | 'rrt'>('dij');
  const [w, setW] = useState(1);
  const [seed, setSeed] = useState(1);
  const [solved, setSolved] = useState<boolean[]>([false, false, false]);
  const { report, badge } = useResult(onResult);
  const m = MAPS[mi];
  const dij = useMemo(() => astar(m.grid, m.start, m.goal, 0), [m]);
  const res = useMemo(() => (algo === 'rrt' ? null : astar(m.grid, m.start, m.goal, algo === 'dij' ? 0 : w)), [m, algo, w]);
  const rr = useMemo(() => (algo === 'rrt' ? rrt(m.grid, m.start, m.goal, seed) : null), [m, algo, seed]);
  const anim = useRef({ k: 0, key: '' });
  const key = `${mi}-${algo}-${w}-${seed}`;
  if (anim.current.key !== key) anim.current = { k: 0, key };

  const draw = (ctx: CanvasRenderingContext2D, wd: number, h: number, dt: number) => {
    const S = Math.min(wd / GW, h / GH);
    const ox = (wd - GW * S) / 2;
    const oy = (h - GH * S) / 2;
    const total = res ? res.order.length : rr ? rr.nodes.length : 1;
    anim.current.k = Math.min(total, anim.current.k + dt * Math.max(60, total / 2.5));
    const k = Math.floor(anim.current.k);
    for (let i = 0; i < GW * GH; i++) {
      if (!m.grid[i]) continue;
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox + (i % GW) * S, oy + Math.floor(i / GW) * S, S - 1, S - 1);
    }
    if (res) {
      ctx.fillStyle = 'rgba(56,189,248,0.25)';
      for (let i = 0; i < k; i++) {
        const c = res.order[i];
        ctx.fillRect(ox + (c % GW) * S, oy + Math.floor(c / GW) * S, S - 1, S - 1);
      }
      if (k >= total) {
        ctx.strokeStyle = COLORS.amber;
        ctx.lineWidth = 3;
        ctx.beginPath();
        res.path.forEach(([x, y], i) => (i ? ctx.lineTo(ox + (x + 0.5) * S, oy + (y + 0.5) * S) : ctx.moveTo(ox + (x + 0.5) * S, oy + (y + 0.5) * S)));
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
    if (rr) {
      ctx.strokeStyle = 'rgba(167,139,250,0.6)';
      for (let i = 1; i < k; i++) {
        const n = rr.nodes[i];
        const p = rr.nodes[n.parent].p;
        ctx.beginPath();
        ctx.moveTo(ox + p[0] * S, oy + p[1] * S);
        ctx.lineTo(ox + n.p[0] * S, oy + n.p[1] * S);
        ctx.stroke();
      }
      if (k >= total) {
        ctx.strokeStyle = COLORS.amber;
        ctx.lineWidth = 3;
        ctx.beginPath();
        rr.path.forEach(([x, y], i) => (i ? ctx.lineTo(ox + x * S, oy + y * S) : ctx.moveTo(ox + x * S, oy + y * S)));
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
    for (const [p, col] of [
      [m.start, COLORS.lime],
      [m.goal, COLORS.rose],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ox + (p[0] + 0.5) * S, oy + (p[1] + 0.5) * S, S * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    label(ctx, `${m.name} · azul = nodos expandidos · naranja = camino`, 10, 16, COLORS.text, 11);
  };

  const ok = res ? plannerOk(res, dij) : false;
  return (
    <SimShell
      goal={
        <>
          Encuentra en cada mapa un camino casi óptimo (coste ≤ 1,05 × el de Dijkstra) expandiendo <b>menos de la mitad de nodos</b> que Dijkstra. Mapa{' '}
          {mi + 1}/3. RRT está para comparar: rápido en espacios grandes, pero no óptimo.
        </>
      }
      status={badge}
      side={
        <>
          <div className="flex gap-1">
            {MAPS.map((_, i) => (
              <Btn key={i} variant={mi === i ? 'primary' : 'default'} onClick={() => setMi(i)}>
                {solved[i] ? '✓ ' : ''}
                {i + 1}
              </Btn>
            ))}
          </div>
          <div className="flex gap-1">
            {(
              [
                ['dij', 'Dijkstra'],
                ['astar', 'A*'],
                ['rrt', 'RRT'],
              ] as const
            ).map(([k, n]) => (
              <Btn key={k} variant={algo === k ? 'primary' : 'default'} onClick={() => setAlgo(k)}>
                {n}
              </Btn>
            ))}
          </div>
          {algo === 'astar' && <Slider label="Peso de la heurística w (1 = A* clásico)" value={w} min={0.5} max={5} step={0.1} digits={1} onChange={setW} />}
          {algo === 'rrt' && <Btn onClick={() => setSeed((s) => s + 1)}>Otra semilla</Btn>}
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Coste Dijkstra" v={dij.cost.toFixed(2)} />
            <Stat k="Nodos Dijkstra" v={String(dij.expanded)} />
            <Stat k="Coste actual" v={res ? res.cost.toFixed(2) : rr ? rr.cost.toFixed(2) : '—'} good={res ? res.cost <= dij.cost * 1.05 : null} />
            <Stat k="Nodos actuales" v={res ? String(res.expanded) : rr ? `${rr.nodes.length} (árbol)` : '—'} good={res ? res.expanded <= dij.expanded * 0.5 : null} />
          </div>
          <Btn
            variant="success"
            disabled={!ok || solved[mi]}
            onClick={() => {
              const n = solved.map((v, i) => v || i === mi);
              setSolved(n);
              const c = n.filter(Boolean).length;
              report({ stars: c, detail: `${c}/3 mapas` });
            }}
          >
            Validar mapa
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={420} />
    </SimShell>
  );
}
