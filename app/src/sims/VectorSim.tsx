// Bases: vectores (suma, producto escalar y vectorial) y matrices como transformaciones del plano.
import { useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, arrow, label, drawGrid } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';

export default function VectorSim({ onResult }: SimProps) {
  const [mode, setMode] = useState<'vec' | 'mat'>('vec');
  const [a, setA] = useState<[number, number]>([3, 1]);
  const [b, setB] = useState<[number, number]>([1, 2]);
  const [M, setM] = useState([1, 0.5, 0, 1]); // [m11, m12, m21, m22]
  const [done, setDone] = useState<boolean[]>([false, false, false]);
  const drag = useRef<'a' | 'b' | null>(null);
  const { report, badge } = useResult(onResult);

  const dot = a[0] * b[0] + a[1] * b[1];
  const cross = a[0] * b[1] - a[1] * b[0];
  const na = Math.hypot(...a);
  const nb = Math.hypot(...b);
  const ang = (Math.acos(Math.max(-1, Math.min(1, dot / (na * nb || 1)))) * 180) / Math.PI;
  const det = M[0] * M[3] - M[1] * M[2];
  const tasks = [
    { txt: 'Haz que a y b sean perpendiculares (a·b = 0).', ok: Math.abs(dot) < 0.15 && na > 0.5 && nb > 0.5 },
    { txt: 'Haz que el paralelogramo de a y b tenga área 6 (|a×b| = 6).', ok: Math.abs(Math.abs(cross) - 6) < 0.15 },
    { txt: 'En «Matriz», consigue una matriz que aplaste el plano en una recta (det = 0) sin ser toda ceros.', ok: mode === 'mat' && Math.abs(det) < 0.03 && M.some((x) => Math.abs(x) > 0.2) },
  ];
  const fix = (i: number) => {
    const n = done.map((v, k) => v || k === i);
    setDone(n);
    const c = n.filter(Boolean).length;
    report({ stars: c, detail: `${c}/3 retos` });
  };

  const SC = 40;
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const ox = w / 2;
    const oy = h / 2;
    const P = (x: number, y: number): [number, number] => [ox + x * SC, oy - y * SC];
    if (mode === 'vec') {
      drawGrid(ctx, w, h, SC, ox, oy);
      ctx.strokeStyle = COLORS.axis;
      ctx.beginPath();
      ctx.moveTo(0, oy);
      ctx.lineTo(w, oy);
      ctx.moveTo(ox, 0);
      ctx.lineTo(ox, h);
      ctx.stroke();
      // paralelogramo (área = |a×b|)
      ctx.fillStyle = 'rgba(167,139,250,0.15)';
      ctx.beginPath();
      ctx.moveTo(...P(0, 0));
      ctx.lineTo(...P(a[0], a[1]));
      ctx.lineTo(...P(a[0] + b[0], a[1] + b[1]));
      ctx.lineTo(...P(b[0], b[1]));
      ctx.fill();
      // proyección de b sobre a (producto escalar)
      const k = dot / (na * na || 1);
      ctx.strokeStyle = 'rgba(163,230,53,0.6)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(...P(b[0], b[1]));
      ctx.lineTo(...P(k * a[0], k * a[1]));
      ctx.stroke();
      ctx.setLineDash([]);
      arrow(ctx, ...P(0, 0), ...P(k * a[0], k * a[1]), COLORS.lime, 4);
      arrow(ctx, ...P(0, 0), ...P(a[0] + b[0], a[1] + b[1]), 'rgba(248,250,252,0.5)', 2);
      arrow(ctx, ...P(0, 0), ...P(a[0], a[1]), COLORS.sky, 3);
      arrow(ctx, ...P(0, 0), ...P(b[0], b[1]), COLORS.amber, 3);
      label(ctx, 'a', ...P(a[0] + 0.15, a[1] + 0.15), COLORS.sky, 14);
      label(ctx, 'b', ...P(b[0] + 0.15, b[1] + 0.15), COLORS.amber, 14);
      label(ctx, 'a+b', ...P(a[0] + b[0] + 0.1, a[1] + b[1] + 0.1), COLORS.white, 12);
      label(ctx, 'arrastra las puntas de a (azul) y b (naranja) · verde = proyección de b sobre a · violeta = área |a×b|', 10, h - 10, COLORS.dim, 11);
    } else {
      // la matriz transforma la rejilla: el cuadrado unidad pasa a ser un paralelogramo de área det
      const T = (x: number, y: number): [number, number] => P(M[0] * x + M[1] * y, M[2] * x + M[3] * y);
      ctx.strokeStyle = COLORS.grid;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(...T(i, -8));
        ctx.lineTo(...T(i, 8));
        ctx.moveTo(...T(-8, i));
        ctx.lineTo(...T(8, i));
        ctx.stroke();
      }
      ctx.fillStyle = det < 0 ? 'rgba(251,113,133,0.25)' : 'rgba(56,189,248,0.25)';
      ctx.beginPath();
      ctx.moveTo(...T(0, 0));
      ctx.lineTo(...T(1, 0));
      ctx.lineTo(...T(1, 1));
      ctx.lineTo(...T(0, 1));
      ctx.fill();
      arrow(ctx, ...T(0, 0), ...T(1, 0), COLORS.sky, 3);
      arrow(ctx, ...T(0, 0), ...T(0, 1), COLORS.amber, 3);
      label(ctx, 'M·(1,0) = primera columna', ...T(1.1, 0), COLORS.sky, 11);
      label(ctx, 'M·(0,1) = segunda columna', ...T(0, 1.15), COLORS.amber, 11);
      // autovectores reales
      const tr = M[0] + M[3];
      const disc = tr * tr - 4 * det;
      if (disc >= 0) {
        for (const lam of [(tr + Math.sqrt(disc)) / 2, (tr - Math.sqrt(disc)) / 2]) {
          let v: [number, number] = Math.abs(M[1]) > 1e-6 ? [M[1], lam - M[0]] : Math.abs(M[2]) > 1e-6 ? [lam - M[3], M[2]] : lam === M[0] ? [1, 0] : [0, 1];
          const n = Math.hypot(...v) || 1;
          v = [v[0] / n, v[1] / n];
          ctx.strokeStyle = 'rgba(163,230,53,0.5)';
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(...P(-v[0] * 8, -v[1] * 8));
          ctx.lineTo(...P(v[0] * 8, v[1] * 8));
          ctx.stroke();
          ctx.setLineDash([]);
          label(ctx, `λ = ${lam.toFixed(2)}`, ...P(v[0] * 3, v[1] * 3), COLORS.lime, 11);
        }
      }
      label(ctx, 'la rejilla muestra cómo M deforma el plano · verde discontinuo = autovectores (direcciones que no giran)', 10, h - 10, COLORS.dim, 11);
    }
  };

  const onPointer = (e: { x: number; y: number; w: number; h: number; type: string }) => {
    if (mode !== 'vec') return;
    const p: [number, number] = [Math.round(((e.x - e.w / 2) / SC) * 4) / 4, Math.round(((e.h / 2 - e.y) / SC) * 4) / 4];
    if (e.type === 'down') drag.current = Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.6 ? 'a' : Math.hypot(p[0] - b[0], p[1] - b[1]) < 0.6 ? 'b' : null;
    else if (e.type === 'move' && drag.current) (drag.current === 'a' ? setA : setB)(p);
    else if (e.type === 'up') drag.current = null;
  };

  return (
    <SimShell goal={<>Juega con vectores y matrices. Retos: {tasks.map((t, i) => `${i + 1}) ${t.txt}`).join(' ')}</>} status={badge} side={
      <>
        <div className="flex gap-2">
          <Btn variant={mode === 'vec' ? 'primary' : 'default'} onClick={() => setMode('vec')}>Vectores</Btn>
          <Btn variant={mode === 'mat' ? 'primary' : 'default'} onClick={() => setMode('mat')}>Matriz</Btn>
        </div>
        {mode === 'vec' ? (
          <div className="grid grid-cols-2 gap-2">
            <Stat k="a" v={`(${a[0]}, ${a[1]})`} />
            <Stat k="b" v={`(${b[0]}, ${b[1]})`} />
            <Stat k="|a|, |b|" v={`${na.toFixed(2)}, ${nb.toFixed(2)}`} />
            <Stat k="ángulo" v={`${ang.toFixed(1)}°`} />
            <Stat k="a·b = |a||b|cos θ" v={dot.toFixed(2)} good={Math.abs(dot) < 0.15} />
            <Stat k="a×b (área con signo)" v={cross.toFixed(2)} />
          </div>
        ) : (
          <>
            {(['m₁₁', 'm₁₂', 'm₂₁', 'm₂₂'] as const).map((n, i) => (
              <Slider key={n} label={n} value={M[i]} min={-2} max={2} step={0.05} onChange={(v) => setM(M.map((x, k) => (k === i ? v : x)))} />
            ))}
            <Stat k="det M = área del cuadrado transformado" v={det.toFixed(3)} good={Math.abs(det) < 0.03} />
            <Btn onClick={() => setM([1, 0, 0, 1])}>Identidad</Btn>
          </>
        )}
        <div className="space-y-1">
          {tasks.map((t, i) => (
            <Btn key={i} variant={done[i] ? 'success' : 'default'} disabled={!t.ok || done[i]} onClick={() => fix(i)} className="w-full justify-start text-left">
              {done[i] ? '✓' : `${i + 1}.`} {t.ok && !done[i] ? 'Validar' : t.txt.slice(0, 38) + '…'}
            </Btn>
          ))}
        </div>
      </>
    }>
      <SimCanvas draw={draw} height={430} onPointer={onPointer} />
    </SimShell>
  );
}
