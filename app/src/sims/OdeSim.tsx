// Bases: ecuaciones diferenciales. Campo de pendientes, retrato de fase y pasos de un integrador.
import { useMemo, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';

type Sys = 'decay' | 'osc';
type Method = 'euler' | 'semi' | 'rk4';

export function simulateOde(sys: Sys, p: { k: number; c: number; dt: number; method: Method }, x0: [number, number], T = 12) {
  const f = (s: number[]) => (sys === 'decay' ? [-p.k * s[0], 0] : [s[1], -4 * s[0] - p.c * s[1]]);
  let s = [...x0];
  const out: [number, number, number][] = [[0, s[0], s[1]]];
  for (let t = 0; t < T; t += p.dt) {
    if (p.method === 'euler') {
      const d = f(s);
      s = [s[0] + p.dt * d[0], s[1] + p.dt * d[1]];
    } else if (p.method === 'semi') {
      const d = f(s);
      const v = s[1] + p.dt * d[1];
      s = sys === 'decay' ? [s[0] + p.dt * d[0], 0] : [s[0] + p.dt * v, v];
    } else {
      const k1 = f(s);
      const k2 = f(s.map((v, i) => v + (p.dt / 2) * k1[i]));
      const k3 = f(s.map((v, i) => v + (p.dt / 2) * k2[i]));
      const k4 = f(s.map((v, i) => v + p.dt * k3[i]));
      s = s.map((v, i) => v + (p.dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    }
    out.push([t + p.dt, s[0], s[1]]);
    if (Math.abs(s[0]) > 1e3) break;
  }
  return out;
}

export default function OdeSim({ onResult }: SimProps) {
  const [sys, setSys] = useState<Sys>('decay');
  const [k, setK] = useState(1);
  const [c, setC] = useState(0);
  const [dt, setDt] = useState(0.1);
  const [method, setMethod] = useState<Method>('euler');
  const [x0, setX0] = useState<[number, number]>([2, 0]);
  const [done, setDone] = useState<boolean[]>([false, false, false]);
  const { report, badge } = useResult(onResult);
  const traj = useMemo(() => simulateOde(sys, { k, c, dt, method }, sys === 'decay' ? [x0[0], 0] : x0), [sys, k, c, dt, method, x0]);
  const halfLife = Math.log(2) / k;
  const last = traj[traj.length - 1];
  const energy0 = 0.5 * x0[1] ** 2 + 2 * x0[0] ** 2;
  const energyEnd = 0.5 * last[2] ** 2 + 2 * last[1] ** 2;
  const tasks = [
    { txt: 'Decaimiento: elige k para que x se reduzca a la mitad cada 2 s (vida media).', ok: sys === 'decay' && Math.abs(halfLife - 2) < 0.06 },
    { txt: 'Oscilador: elige el amortiguamiento c que llega antes al reposo sin oscilar (crítico).', ok: sys === 'osc' && Math.abs(c - 4) < 0.2 },
    { txt: 'Oscilador sin amortiguar (c = 0) y dt = 0,1: elige un integrador que no gane energía (error < 15 % en 12 s).', ok: sys === 'osc' && c === 0 && Math.abs(dt - 0.1) < 1e-9 && Math.abs(energyEnd - energy0) / energy0 < 0.15 },
  ];
  const fix = (i: number) => {
    const n = done.map((v, kk) => v || kk === i);
    setDone(n);
    const s = n.filter(Boolean).length;
    report({ stars: s, detail: `${s}/3 retos` });
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const half = w * 0.5;
    if (sys === 'decay') {
      // campo de pendientes en (t, x)
      const X = (t: number) => 20 + (t / 12) * (w - 40);
      const Y = (x: number) => h / 2 - (x / 3) * (h / 2 - 20);
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      for (let t = 0; t <= 12; t += 0.6)
        for (let x = -2.8; x <= 2.8; x += 0.4) {
          const s = -k * x;
          const len = 0.25;
          const dx = len / Math.sqrt(1 + s * s);
          ctx.beginPath();
          ctx.moveTo(X(t - dx), Y(x - s * dx));
          ctx.lineTo(X(t + dx), Y(x + s * dx));
          ctx.stroke();
        }
      ctx.strokeStyle = COLORS.axis;
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0));
      ctx.lineTo(X(12), Y(0));
      ctx.stroke();
      ctx.strokeStyle = COLORS.white;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let t = 0; t <= 12; t += 0.05) (t ? ctx.lineTo : ctx.moveTo).call(ctx, X(t), Y(x0[0] * Math.exp(-k * t)));
      ctx.stroke();
      ctx.fillStyle = COLORS.sky;
      ctx.strokeStyle = COLORS.sky;
      ctx.beginPath();
      traj.forEach(([t, x], i) => (i ? ctx.lineTo(X(t), Y(x)) : ctx.moveTo(X(t), Y(x))));
      ctx.stroke();
      traj.forEach(([t, x]) => ctx.fillRect(X(t) - 2, Y(x) - 2, 4, 4));
      label(ctx, 'rayitas = pendiente dx/dt = −k·x en cada punto · blanco = solución exacta · azul = pasos del integrador', 10, 16, COLORS.text, 11);
      label(ctx, 'pulsa en el lienzo para cambiar x₀', 10, h - 8, COLORS.dim, 11);
    } else {
      // retrato de fase (x, v)
      const S = Math.min(half, h) / 2 / 3.2;
      const cx = half / 2 + 10;
      const cy = h / 2;
      const P = (x: number, v: number): [number, number] => [cx + x * S, cy - (v / 2) * S];
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      for (let x = -3; x <= 3; x += 0.5)
        for (let v = -6; v <= 6; v += 1) {
          const d = [v, -4 * x - c * v];
          const n = Math.hypot(d[0], d[1] / 2) || 1;
          const [a1, b1] = P(x, v);
          ctx.beginPath();
          ctx.moveTo(a1, b1);
          ctx.lineTo(a1 + (d[0] / n) * 10, b1 - (d[1] / 2 / n) * 10);
          ctx.stroke();
        }
      ctx.strokeStyle = COLORS.sky;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      traj.forEach(([, x, v], i) => (i ? ctx.lineTo(...P(x, v)) : ctx.moveTo(...P(x, v))));
      ctx.stroke();
      ctx.lineWidth = 1;
      label(ctx, 'retrato de fase: x → , v ↑', 10, 16, COLORS.text, 11);
      // x(t)
      const X = (t: number) => half + 20 + (t / 12) * (half - 30);
      const Y = (x: number) => h / 2 - (x / 3.2) * (h / 2 - 20);
      ctx.strokeStyle = COLORS.axis;
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0));
      ctx.lineTo(X(12), Y(0));
      ctx.stroke();
      ctx.strokeStyle = COLORS.amber;
      ctx.beginPath();
      traj.forEach(([t, x], i) => (i ? ctx.lineTo(X(t), Y(x)) : ctx.moveTo(X(t), Y(x))));
      ctx.stroke();
      label(ctx, 'x(t)', half + 24, 16, COLORS.amber, 11);
      label(ctx, 'pulsa en el retrato de fase para elegir el estado inicial', 10, h - 8, COLORS.dim, 11);
    }
  };
  const onPointer = (e: { x: number; y: number; w: number; h: number; type: string }) => {
    if (e.type !== 'down') return;
    if (sys === 'decay') setX0([Math.max(-2.8, Math.min(2.8, ((e.h / 2 - e.y) / (e.h / 2 - 20)) * 3)), 0]);
    else {
      const half = e.w * 0.5;
      const S = Math.min(half, e.h) / 2 / 3.2;
      if (e.x > half) return;
      setX0([(e.x - (half / 2 + 10)) / S, (-(e.y - e.h / 2) / S) * 2]);
    }
  };
  return (
    <SimShell goal={<>Una ecuación diferencial dice cómo cambia el estado en cada punto; integrarla es seguir esas flechas. Retos: {tasks.map((t, i) => `${i + 1}) ${t.txt}`).join(' ')}</>} status={badge} side={
      <>
        <div className="flex gap-2">
          <Btn variant={sys === 'decay' ? 'primary' : 'default'} onClick={() => { setSys('decay'); setX0([2, 0]); }}>ẋ = −k·x</Btn>
          <Btn variant={sys === 'osc' ? 'primary' : 'default'} onClick={() => { setSys('osc'); setX0([2, 0]); }}>ẍ = −4x − c·ẋ</Btn>
        </div>
        {sys === 'decay' ? <Slider label="k (rapidez del decaimiento)" value={k} min={0.05} max={2} step={0.005} digits={3} onChange={setK} /> : <Slider label="c (amortiguamiento)" value={c} min={0} max={8} step={0.05} onChange={setC} />}
        <Slider label="Paso dt" value={dt} min={0.02} max={0.6} step={0.02} unit="s" onChange={setDt} />
        <div className="flex gap-1">
          {(['euler', 'semi', 'rk4'] as Method[]).map((m) => (
            <Btn key={m} variant={method === m ? 'primary' : 'default'} onClick={() => setMethod(m)}>{{ euler: 'Euler', semi: 'Semi-implícito', rk4: 'RK4' }[m]}</Btn>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {sys === 'decay' ? <Stat k="vida media ln2/k" v={`${halfLife.toFixed(2)} s`} good={Math.abs(halfLife - 2) < 0.06} /> : <Stat k="energía final/inicial" v={(energyEnd / energy0).toFixed(3)} good={Math.abs(energyEnd / energy0 - 1) < 0.15} />}
          {sys === 'osc' && <Stat k="ζ = c / (2·√4)" v={(c / 4).toFixed(2)} good={Math.abs(c - 4) < 0.2} />}
        </div>
        <div className="space-y-1">
          {tasks.map((t, i) => (
            <Btn key={i} variant={done[i] ? 'success' : 'default'} disabled={!t.ok || done[i]} onClick={() => fix(i)} className="w-full justify-start text-left">
              {done[i] ? '✓' : `${i + 1}.`} {t.ok && !done[i] ? 'Validar' : t.txt.slice(0, 40) + '…'}
            </Btn>
          ))}
        </div>
      </>
    }>
      <SimCanvas draw={draw} height={440} onPointer={onPointer} />
    </SimShell>
  );
}
