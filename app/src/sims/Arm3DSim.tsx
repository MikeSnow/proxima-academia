// Brazo 3D con tabla Denavit-Hartenberg editable: FK, IK numérica (DLS), trayectorias, par estático y manipulabilidad.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { M, V3 } from '../lib/math';

export interface DH {
  a: number; // longitud del eslabón (a lo largo de x_i)
  alpha: number; // torsión (grados)
  d: number; // desplazamiento a lo largo de z_{i-1}
  off: number; // desfase del ángulo (grados)
}

export const PRESETS: Record<string, { name: string; dh: DH[]; q: number[] }> = {
  r2: { name: '2R plano', dh: [{ a: 1, alpha: 0, d: 0, off: 0 }, { a: 0.7, alpha: 0, d: 0, off: 0 }], q: [30, 45] },
  r3: {
    name: '3R antropomórfico',
    dh: [
      { a: 0, alpha: 90, d: 0.6, off: 0 },
      { a: 0.8, alpha: 0, d: 0, off: 0 },
      { a: 0.6, alpha: 0, d: 0, off: 0 },
    ],
    q: [30, 40, -60],
  },
  r6: {
    name: '6R con muñeca esférica',
    dh: [
      { a: 0, alpha: 90, d: 0.6, off: 0 },
      { a: 0.8, alpha: 0, d: 0, off: 0 },
      { a: 0, alpha: 90, d: 0, off: 90 },
      { a: 0, alpha: -90, d: 0.6, off: 0 },
      { a: 0, alpha: 90, d: 0, off: 0 },
      { a: 0, alpha: 0, d: 0.15, off: 0 },
    ],
    q: [20, 30, 0, 0, 30, 0],
  },
};

const D2R = Math.PI / 180;

/** Matriz homogénea de un eslabón DH: Rz(θ)·Tz(d)·Tx(a)·Rx(α). */
function dhMat(p: DH, qDeg: number): M {
  const th = (qDeg + p.off) * D2R;
  const al = p.alpha * D2R;
  const [ct, st, ca, sa] = [Math.cos(th), Math.sin(th), Math.cos(al), Math.sin(al)];
  return [
    [ct, -st * ca, st * sa, p.a * ct],
    [st, ct * ca, -ct * sa, p.a * st],
    [0, sa, ca, p.d],
    [0, 0, 0, 1],
  ];
}
const mm = (A: M, B: M): M => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));

/** Cinemática directa: posiciones de todas las articulaciones y la matriz de la pinza. */
export function fk3(dh: DH[], q: number[]) {
  let T: M = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
  const pts: V3[] = [[0, 0, 0]];
  const frames: M[] = [T];
  dh.forEach((p, i) => {
    T = mm(T, dhMat(p, q[i]));
    pts.push([T[0][3], T[1][3], T[2][3]]);
    frames.push(T);
  });
  return { pts, T, frames };
}

/** Jacobiano de posición (3×n) por diferencias finitas, en metros por radián. */
export function jac3(dh: DH[], q: number[]) {
  const p0 = fk3(dh, q).pts[dh.length];
  const h = 1e-4;
  const cols = q.map((_, i) => {
    const qq = [...q];
    qq[i] += h / D2R;
    const p = fk3(dh, qq).pts[dh.length];
    return [(p[0] - p0[0]) / h, (p[1] - p0[1]) / h, (p[2] - p0[2]) / h];
  });
  return [0, 1, 2].map((r) => cols.map((c) => c[r]));
}

function solve3(A: number[][], b: number[]) {
  const a = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < 3; c++) {
    let p = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    const d = a[c][c] || 1e-12;
    for (let j = c; j < 4; j++) a[c][j] /= d;
    for (let r = 0; r < 3; r++) if (r !== c) for (let j = 3; j >= c; j--) a[r][j] -= a[r][c] * a[c][j];
  }
  return a.map((r) => r[3]);
}

/** Un paso de IK DLS hacia el objetivo (solo posición). */
export function ikStep(dh: DH[], q: number[], target: V3, lambda = 0.05, gain = 0.6) {
  const p = fk3(dh, q).pts[dh.length];
  const e = [target[0] - p[0], target[1] - p[1], target[2] - p[2]];
  const J = jac3(dh, q);
  const JJt = [0, 1, 2].map((i) => [0, 1, 2].map((j) => J[i].reduce((s, v, k) => s + v * J[j][k], 0) + (i === j ? lambda * lambda : 0)));
  const y = solve3(JJt, e);
  const dq = q.map((_, k) => gain * (J[0][k] * y[0] + J[1][k] * y[1] + J[2][k] * y[2]));
  const cap = 0.2;
  const nrm = Math.hypot(...dq);
  const s = nrm > cap ? cap / nrm : 1;
  return { q: q.map((v, k) => v + (dq[k] * s) / D2R), err: Math.hypot(...e) };
}

/** Manipulabilidad √det(J Jᵀ) con la parte "útil" del jacobiano (2×n si el brazo es plano). */
export function manipulability(dh: DH[], q: number[]) {
  const J = jac3(dh, q);
  const planar = dh.every((p) => p.alpha === 0 && p.d === 0);
  const rows = planar ? [J[0], J[1]] : J;
  const n = rows.length;
  const A = rows.map((ri) => rows.map((rj) => ri.reduce((s, v, k) => s + v * rj[k], 0)));
  const det = n === 2 ? A[0][0] * A[1][1] - A[0][1] * A[1][0] : A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
  return Math.sqrt(Math.max(0, det));
}

/** Par estático en cada articulación para sostener una carga m: τ = Jᵀ·F, con F = (0, 0, +m g) la fuerza que la pinza hace hacia arriba. */
export function staticTorque(dh: DH[], q: number[], m: number) {
  const J = jac3(dh, q);
  const F = [0, 0, m * 9.81];
  const planar = dh.every((p) => p.alpha === 0 && p.d === 0);
  // en el brazo plano la "gravedad" va en −y (el plano es vertical)
  const Fp = planar ? [0, m * 9.81, 0] : F;
  return q.map((_, k) => J[0][k] * Fp[0] + J[1][k] * Fp[1] + J[2][k] * Fp[2]);
}

export default function Arm3DSim({ mode = 'reto', onResult }: SimProps) {
  const [preset, setPreset] = useState<keyof typeof PRESETS>('r3');
  const [dh, setDh] = useState<DH[]>(PRESETS.r3.dh);
  const [q, setQ] = useState<number[]>(PRESETS.r3.q);
  const [target, setTarget] = useState<V3>([0.6, 0.5, 0.9]);
  const [payload, setPayload] = useState(1);
  const [poseA, setPoseA] = useState<number[] | null>(null);
  const [poseB, setPoseB] = useState<number[] | null>(null);
  const [trail, setTrail] = useState<{ pts: V3[]; kind: string }[]>([]);
  const [done, setDone] = useState<boolean[]>([false, false, false]);
  const [editDh, setEditDh] = useState(false);
  const anim = useRef<{ kind: 'ik' | 'joint' | 'cart'; t: number; from?: number[]; to?: number[]; pts: V3[] } | null>(null);
  const view = useRef({ az: -0.5, el: 0.35, drag: false, lx: 0, ly: 0 });
  const { report, badge } = useResult(onResult);
  const qRef = useRef(q);
  qRef.current = q;

  const { pts, T } = useMemo(() => fk3(dh, q), [dh, q]);
  const tip = pts[pts.length - 1];
  const err = Math.hypot(tip[0] - target[0], tip[1] - target[1], tip[2] - target[2]);
  const w = useMemo(() => manipulability(dh, q), [dh, q]);
  const tau = useMemo(() => staticTorque(dh, q, payload), [dh, q, payload]);
  const isReto = mode !== 'lab';
  const tasks = [
    { txt: 'Lleva la pinza del 3R a la diana verde (< 2 cm): a mano o con «Resolver IK».', ok: preset === 'r3' && err < 0.02 },
    { txt: 'Guarda dos poses (A y B) y recorre A→B en línea recta («Cartesiana»). Compárala con «Articular».', ok: trail.some((t) => t.kind === 'cart') && trail.some((t) => t.kind === 'joint') },
    { txt: 'Lleva el brazo a una postura singular (manipulabilidad < 0,02) y fíjate en qué dirección ya no puede moverse.', ok: w < 0.02 },
  ];
  const fix = (i: number) => {
    const n = done.map((v, k) => v || k === i);
    setDone(n);
    const c = n.filter(Boolean).length;
    report({ stars: c, detail: `${c}/3 retos` });
  };

  const choose = (k: keyof typeof PRESETS) => {
    setPreset(k);
    setDh(PRESETS[k].dh);
    setQ(PRESETS[k].q);
    setPoseA(null);
    setPoseB(null);
    setTrail([]);
    setTarget(k === 'r2' ? [1.1, 0.8, 0] : [0.6, 0.5, 0.9]);
  };

  const draw = (ctx: CanvasRenderingContext2D, wd: number, h: number, dt: number) => {
    // animaciones
    const a = anim.current;
    if (a) {
      if (a.kind === 'ik') {
        let qq = qRef.current;
        let e = 1;
        for (let k = 0; k < 3; k++) {
          const r = ikStep(dh, qq, target);
          qq = r.q;
          e = r.err;
        }
        qRef.current = qq;
        setQ(qq);
        a.t += dt;
        if (e < 0.002 || a.t > 6) anim.current = null;
      } else {
        a.t = Math.min(1, a.t + dt / 3);
        let qq: number[];
        if (a.kind === 'joint') qq = a.from!.map((v, k) => v + (a.to![k] - v) * a.t);
        else {
          // cartesiana: la punta sigue la recta entre las dos poses, con IK en cada instante
          const pa = fk3(dh, a.from!).pts[dh.length];
          const pb = fk3(dh, a.to!).pts[dh.length];
          const goal: V3 = [pa[0] + (pb[0] - pa[0]) * a.t, pa[1] + (pb[1] - pa[1]) * a.t, pa[2] + (pb[2] - pa[2]) * a.t];
          qq = qRef.current;
          for (let k = 0; k < 15; k++) qq = ikStep(dh, qq, goal, 0.02, 1).q;
        }
        qRef.current = qq;
        setQ(qq);
        a.pts.push(fk3(dh, qq).pts[dh.length]);
        if (a.t >= 1) {
          setTrail((tr) => [...tr, { pts: a.pts, kind: a.kind }]);
          anim.current = null;
        }
      }
    }
    const v = view.current;
    const S = Math.min(wd, h) / 3.2;
    const cx = wd / 2;
    const cy = h * 0.68;
    const planarView = preset === 'r2';
    const proj = (p: V3): [number, number] => {
      if (planarView) return [cx + p[0] * S - S * 0.6, cy - p[1] * S + S * 0.3];
      const u = -Math.sin(v.az) * p[0] + Math.cos(v.az) * p[1];
      const d = Math.cos(v.az) * p[0] + Math.sin(v.az) * p[1];
      return [cx + u * S, cy - (Math.cos(v.el) * p[2] - Math.sin(v.el) * d) * S];
    };
    // suelo
    if (!planarView) {
      ctx.strokeStyle = COLORS.grid;
      for (let i = -2; i <= 2; i += 0.5) {
        ctx.beginPath();
        ctx.moveTo(...proj([i, -2, 0]));
        ctx.lineTo(...proj([i, 2, 0]));
        ctx.moveTo(...proj([-2, i, 0]));
        ctx.lineTo(...proj([2, i, 0]));
        ctx.stroke();
      }
      const axes: [V3, string, string][] = [
        [[0.5, 0, 0], COLORS.rose, 'x'],
        [[0, 0.5, 0], COLORS.lime, 'y'],
        [[0, 0, 0.5], COLORS.sky, 'z'],
      ];
      for (const [p, c, n] of axes) {
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(...proj([0, 0, 0]));
        ctx.lineTo(...proj(p));
        ctx.stroke();
        label(ctx, n, ...proj(p), c, 11);
      }
    } else {
      ctx.strokeStyle = COLORS.axis;
      ctx.beginPath();
      ctx.moveTo(...proj([-2, 0, 0]));
      ctx.lineTo(...proj([2.5, 0, 0]));
      ctx.stroke();
      label(ctx, 'plano vertical: la gravedad va hacia abajo', 10, h - 10, COLORS.dim, 11);
    }
    // trayectorias guardadas
    for (const t of trail) {
      ctx.strokeStyle = t.kind === 'cart' ? COLORS.lime : COLORS.amber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      t.pts.forEach((p, i) => (i ? ctx.lineTo(...proj(p)) : ctx.moveTo(...proj(p))));
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    if (anim.current && anim.current.kind !== 'ik') {
      ctx.strokeStyle = COLORS.white;
      ctx.beginPath();
      anim.current.pts.forEach((p, i) => (i ? ctx.lineTo(...proj(p)) : ctx.moveTo(...proj(p))));
      ctx.stroke();
    }
    // diana
    const tp = proj(target);
    ctx.strokeStyle = COLORS.lime;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tp[0], tp[1], 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    // brazo
    const pp = pts.map(proj);
    ctx.lineCap = 'round';
    for (let i = 0; i < pp.length - 1; i++) {
      ctx.strokeStyle = i % 2 ? COLORS.teal : COLORS.sky;
      ctx.lineWidth = 9 - i;
      ctx.beginPath();
      ctx.moveTo(...pp[i]);
      ctx.lineTo(...pp[i + 1]);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.lineWidth = 1;
    pp.forEach((p, i) => {
      ctx.fillStyle = i === pp.length - 1 ? COLORS.amber : COLORS.bg;
      ctx.strokeStyle = COLORS.white;
      ctx.beginPath();
      ctx.arc(p[0], p[1], i === pp.length - 1 ? 6 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    // pares
    const x0 = 10;
    label(ctx, `par estático con ${payload} kg en la pinza (τ = Jᵀ·F):`, x0, 18, COLORS.text, 11);
    const tmax = Math.max(1, ...tau.map(Math.abs));
    tau.forEach((t, i) => {
      const y = 30 + i * 14;
      label(ctx, `q${i + 1}`, x0, y + 9, COLORS.dim, 10);
      ctx.fillStyle = Math.abs(t) > 20 ? COLORS.rose : COLORS.violet;
      ctx.fillRect(x0 + 24, y, (Math.abs(t) / tmax) * 120, 10);
      label(ctx, `${t.toFixed(1)} N·m`, x0 + 150, y + 9, COLORS.text, 10);
    });
    if (!planarView) label(ctx, 'arrastra para girar la vista', wd - 180, h - 10, COLORS.dim, 11);
  };

  const onPointer = (e: { x: number; y: number; type: string }) => {
    const v = view.current;
    if (e.type === 'down') Object.assign(v, { drag: true, lx: e.x, ly: e.y });
    else if (e.type === 'move' && v.drag) {
      v.az -= (e.x - v.lx) * 0.01;
      v.el = Math.max(-1.2, Math.min(1.4, v.el + (e.y - v.ly) * 0.01));
      v.lx = e.x;
      v.ly = e.y;
    } else if (e.type === 'up') v.drag = false;
  };

  const runTraj = (kind: 'joint' | 'cart') => {
    if (!poseA || !poseB) return;
    qRef.current = poseA;
    setQ(poseA);
    anim.current = { kind, t: 0, from: poseA, to: poseB, pts: [fk3(dh, poseA).pts[dh.length]] };
  };

  return (
    <SimShell
      goal={
        isReto ? (
          <>Brazo 3D descrito con parámetros Denavit-Hartenberg. Retos: {tasks.map((t, i) => `${i + 1}) ${t.txt}`).join(' ')}</>
        ) : (
          <>
            <b>Taller del brazo.</b> Elige o edita un brazo con su tabla DH, muévelo, pídele que llegue a un punto, compara trayectorias y mira el par que
            necesita cada motor. Sin retos: experimenta.
          </>
        )
      }
      status={isReto ? badge : undefined}
      side={
        <>
          <div className="flex gap-1 flex-wrap">
            {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((k) => (
              <Btn key={k} variant={preset === k ? 'primary' : 'default'} onClick={() => choose(k)}>
                {PRESETS[k].name}
              </Btn>
            ))}
          </div>
          <div className="max-h-48 overflow-auto space-y-1 pr-1">
            {q.map((v, i) => (
              <Slider key={i} label={`q${i + 1}`} value={v} min={-180} max={180} step={1} digits={0} unit="°" onChange={(x) => setQ(q.map((y, k) => (k === i ? x : y)))} />
            ))}
          </div>
          <Btn variant="ghost" onClick={() => setEditDh(!editDh)}>
            {editDh ? 'Ocultar tabla DH' : 'Ver / editar tabla DH'}
          </Btn>
          {editDh && (
            <table className="w-full text-[11px] font-mono">
              <thead>
                <tr className="text-slate-400">
                  <td>i</td>
                  <td>a</td>
                  <td>α°</td>
                  <td>d</td>
                  <td>θ₀°</td>
                </tr>
              </thead>
              <tbody>
                {dh.map((p, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    {(['a', 'alpha', 'd', 'off'] as (keyof DH)[]).map((k) => (
                      <td key={k}>
                        <input
                          className="w-12 bg-slate-900 border border-slate-700 rounded px-1"
                          value={p[k]}
                          onChange={(ev) => {
                            const x = parseFloat(ev.target.value.replace(',', '.'));
                            if (Number.isFinite(x)) setDh(dh.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="text-xs uppercase tracking-wider text-slate-400">Objetivo (diana verde)</div>
          {(['x', 'y', 'z'] as const).map((n, i) => (
            <Slider key={n} label={n} value={target[i]} min={-1.6} max={1.6} step={0.01} unit="m" onChange={(x) => setTarget(target.map((y, k) => (k === i ? x : y)) as V3)} />
          ))}
          <div className="flex gap-2 flex-wrap">
            <Btn variant="primary" onClick={() => (anim.current = { kind: 'ik', t: 0, pts: [] })}>
              Resolver IK (DLS)
            </Btn>
            <Btn onClick={() => setPoseA([...q])}>Guardar A</Btn>
            <Btn onClick={() => setPoseB([...q])}>Guardar B</Btn>
            <Btn disabled={!poseA || !poseB} onClick={() => runTraj('joint')}>
              A→B articular
            </Btn>
            <Btn disabled={!poseA || !poseB} onClick={() => runTraj('cart')}>
              A→B cartesiana
            </Btn>
            <Btn variant="ghost" onClick={() => setTrail([])}>
              Borrar trazos
            </Btn>
          </div>
          <Slider label="Carga en la pinza" value={payload} min={0} max={5} step={0.1} unit="kg" onChange={setPayload} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Pinza (x, y, z)" v={tip.map((x) => x.toFixed(2)).join(', ')} />
            <Stat k="Error a la diana" v={`${(err * 100).toFixed(1)} cm`} good={err < 0.02} />
            <Stat k="Manipulabilidad √det(JJᵀ)" v={w.toFixed(3)} good={w > 0.05} />
            <Stat k="Trazos" v={`${trail.filter((t) => t.kind === 'joint').length} art. · ${trail.filter((t) => t.kind === 'cart').length} cart.`} />
          </div>
          <div className="font-mono text-[10px] text-slate-400 bg-slate-950/60 rounded p-2">
            T₀ₙ (pinza)
            {T.slice(0, 3).map((r, i) => (
              <div key={i}>[{r.map((x) => x.toFixed(2).padStart(6)).join(' ')}]</div>
            ))}
          </div>
          {isReto && (
            <div className="space-y-1">
              {tasks.map((t, i) => (
                <Btn key={i} variant={done[i] ? 'success' : 'default'} disabled={!t.ok || done[i]} onClick={() => fix(i)} className="w-full justify-start text-left">
                  {done[i] ? '✓' : `${i + 1}.`} {t.ok && !done[i] ? 'Validar' : t.txt.slice(0, 40) + '…'}
                </Btn>
              ))}
            </div>
          )}
        </>
      }
    >
      <SimCanvas draw={draw} height={480} onPointer={onPointer} />
    </SimShell>
  );
}
