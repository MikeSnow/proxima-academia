// Actitud 3D: ángulos de Euler ZYX, matriz de cosenos directores, cuaternión, bloqueo de cardán y SLERP.
import { useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { DEG, M, Quat, V3, dcmFromQuat, quatAngleBetween, quatConj, quatFromEuler, quatMul, quatNormalize } from '../lib/math';

const TARGETS: [number, number, number][] = [
  [60, 20, -30],
  [-120, 45, 90],
  [150, -60, 170],
];

// Geometría del satélite en ejes cuerpo: cubo + paneles en ±Y + antena en +X
const box: V3[] = [];
for (const x of [-0.5, 0.5]) for (const y of [-0.35, 0.35]) for (const z of [-0.35, 0.35]) box.push([x, y, z]);
const boxEdges = [
  [0, 1], [0, 2], [1, 3], [2, 3], [4, 5], [4, 6], [5, 7], [6, 7], [0, 4], [1, 5], [2, 6], [3, 7],
];
const panel = (sgn: number): V3[] => [
  [-0.3, sgn * 0.4, 0],
  [0.3, sgn * 0.4, 0],
  [0.3, sgn * 1.5, 0],
  [-0.3, sgn * 1.5, 0],
];

function slerp(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let bb = b;
  if (d < 0) {
    d = -d;
    bb = [-b[0], -b[1], -b[2], -b[3]];
  }
  if (d > 0.9995) return quatNormalize(a.map((v, i) => v + t * (bb[i] - v)) as Quat);
  const th = Math.acos(d);
  const s1 = Math.sin((1 - t) * th) / Math.sin(th);
  const s2 = Math.sin(t * th) / Math.sin(th);
  return a.map((v, i) => s1 * v + s2 * bb[i]) as Quat;
}

const apply = (R: M, p: V3): V3 => [
  R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2],
  R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2],
  R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2],
];

export default function AttitudeSim({ onResult }: SimProps) {
  const [ypr, setYpr] = useState<[number, number, number]>([0, 0, 0]);
  const [hit, setHit] = useState(0);
  const view = useRef({ az: 0.7, el: 0.45, drag: false, lx: 0, ly: 0 });
  const anim = useRef<{ from: Quat; to: Quat; t: number } | null>(null);
  const [, force] = useState(0);
  const { report, badge } = useResult(onResult);

  const q = quatFromEuler(ypr[0] * DEG, ypr[1] * DEG, ypr[2] * DEG);
  const tgt = TARGETS[Math.min(hit, 2)];
  const qt = quatFromEuler(tgt[0] * DEG, tgt[1] * DEG, tgt[2] * DEG);
  const errDeg = quatAngleBetween(q, qt) / DEG;
  const ok = errDeg < 5;
  const qErr = quatMul(quatConj(q), qt);
  const axisN = Math.hypot(qErr[1], qErr[2], qErr[3]);
  const gimbal = Math.abs(ypr[1]) > 85;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const a = anim.current;
    let qShow = q;
    if (a) {
      // ida en 2,5 s, pausa y vuelta: enseña el camino pero el ajuste lo haces tú
      a.t = Math.min(2.4, a.t + dt / 2.5);
      const tt = a.t <= 1 ? a.t : a.t <= 1.4 ? 1 : Math.max(0, 2.4 - a.t);
      qShow = slerp(a.from, a.to, tt);
      if (a.t >= 2.4) anim.current = null;
    }
    const { az, el } = view.current;
    const S = Math.min(w, h) * 0.22;
    const proj = (p: V3): [number, number, number] => {
      const u = -Math.sin(az) * p[0] + Math.cos(az) * p[1];
      const d = Math.cos(az) * p[0] + Math.sin(az) * p[1];
      const v = Math.cos(el) * p[2] - Math.sin(el) * d;
      const depth = Math.cos(el) * d + Math.sin(el) * p[2];
      return [w / 2 + u * S, h / 2 - v * S, depth];
    };
    // Ejes inerciales
    const axes: [V3, string, string][] = [
      [[1, 0, 0], COLORS.rose, 'X'],
      [[0, 1, 0], COLORS.lime, 'Y'],
      [[0, 0, 1], COLORS.sky, 'Z'],
    ];
    const o = proj([0, 0, 0]);
    for (const [v, col, n] of axes) {
      const e = proj([v[0] * 2.1, v[1] * 2.1, v[2] * 2.1]);
      ctx.strokeStyle = col + '55';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(o[0], o[1]);
      ctx.lineTo(e[0], e[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      label(ctx, n, e[0] + 4, e[1], col + 'aa', 12);
    }
    const drawSat = (R: M, ghost: boolean) => {
      const pts = box.map((p) => proj(apply(R, p)));
      ctx.lineWidth = ghost ? 1 : 2;
      for (const sgn of [-1, 1]) {
        const pp = panel(sgn).map((p) => proj(apply(R, p)));
        ctx.fillStyle = ghost ? 'rgba(163,230,53,0.06)' : 'rgba(56,189,248,0.22)';
        ctx.strokeStyle = ghost ? COLORS.lime + '88' : COLORS.sky;
        if (ghost) ctx.setLineDash([4, 4]);
        ctx.beginPath();
        pp.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = ghost ? COLORS.lime + '88' : COLORS.white;
      if (ghost) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (const [i, j] of boxEdges) {
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.lineTo(pts[j][0], pts[j][1]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // Instrumento en +X cuerpo
      const b0 = proj(apply(R, [0.5, 0, 0]));
      const b1 = proj(apply(R, [1.1, 0, 0]));
      ctx.strokeStyle = ghost ? COLORS.lime + '88' : COLORS.amber;
      ctx.lineWidth = ghost ? 1.5 : 3;
      ctx.beginPath();
      ctx.moveTo(b0[0], b0[1]);
      ctx.lineTo(b1[0], b1[1]);
      ctx.stroke();
      if (!ghost) label(ctx, '+x cuerpo (cámara)', b1[0] + 6, b1[1], COLORS.amber, 11);
    };
    drawSat(dcmFromQuat(qt), true);
    drawSat(dcmFromQuat(qShow), false);
    label(ctx, 'arrastra para girar la vista', 10, h - 10, COLORS.dim, 11);
    label(ctx, 'verde discontinuo = actitud objetivo', 10, 18, COLORS.lime, 11);
  };

  const onPointer = (e: { x: number; y: number; type: string }) => {
    const v = view.current;
    if (e.type === 'down') {
      v.drag = true;
      v.lx = e.x;
      v.ly = e.y;
    } else if (e.type === 'move' && v.drag) {
      v.az -= (e.x - v.lx) * 0.01;
      v.el = Math.max(-1.4, Math.min(1.4, v.el + (e.y - v.ly) * 0.01));
      v.lx = e.x;
      v.ly = e.y;
    } else if (e.type === 'up') v.drag = false;
  };

  const confirm = () => {
    const n = hit + 1;
    setHit(n);
    report({ stars: Math.min(3, n), detail: `${n}/3 actitudes alcanzadas` });
  };

  const R = dcmFromQuat(q);
  return (
    <SimShell
      goal={
        <>
          Gira el satélite con yaw-pitch-roll (ZYX) hasta que coincida con la actitud objetivo con un error <b>&lt; 5°</b>. Objetivo{' '}
          {Math.min(hit + 1, 3)}/3. Pista: el botón <b>SLERP</b> te enseña el giro más corto (eje-ángulo) y vuelve; el ajuste lo haces tú.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Yaw ψ (Z)" value={ypr[0]} min={-180} max={180} step={1} digits={0} unit="°" onChange={(v) => setYpr([v, ypr[1], ypr[2]])} />
          <Slider label="Pitch θ (Y)" value={ypr[1]} min={-90} max={90} step={1} digits={0} unit="°" onChange={(v) => setYpr([ypr[0], v, ypr[2]])} />
          <Slider label="Roll φ (X)" value={ypr[2]} min={-180} max={180} step={1} digits={0} unit="°" onChange={(v) => setYpr([ypr[0], ypr[1], v])} />
          {gimbal && (
            <div className="text-xs rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-200 p-2">
              ⚠ Bloqueo de cardán: con pitch ≈ ±90° el yaw y el roll giran alrededor del mismo eje. Pruébalo moviendo ambos.
            </div>
          )}
          <Stat k="Error de actitud" v={`${errDeg.toFixed(1)}°`} good={ok} />
          <Stat k="q = [w, x, y, z]" v={q.map((x) => x.toFixed(3)).join(', ')} />
          <Stat
            k="Giro restante (eje-ángulo)"
            v={axisN > 1e-6 ? `${errDeg.toFixed(0)}° en [${[qErr[1], qErr[2], qErr[3]].map((x) => (x / axisN).toFixed(2)).join(', ')}]` : '—'}
          />
          <div className="font-mono text-[11px] text-slate-400 bg-slate-950/60 rounded-lg p-2">
            DCM cuerpo→inercial
            {R.map((row, i) => (
              <div key={i}>[{row.map((x) => x.toFixed(2).padStart(6)).join(' ')}]</div>
            ))}
          </div>
          <div className="flex gap-2 flex-wrap">
            <Btn
              onClick={() => {
                anim.current = { from: q, to: qt, t: 0 };
                force((x) => x + 1);
              }}
            >
              SLERP al objetivo
            </Btn>
            <Btn variant="success" disabled={!ok || hit >= 3} onClick={confirm}>
              {hit >= 3 ? '¡Completado!' : 'Fijar'}
            </Btn>
          </div>
        </>
      }
    >
      <SimCanvas draw={draw} height={430} onPointer={onPointer} />
    </SimShell>
  );
}
