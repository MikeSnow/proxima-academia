// Bases: derivada como pendiente (velocidad) e integral como área acumulada (desplazamiento).
import { useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';

export const xf = (t: number) => 0.5 * t ** 3 - 3 * t * t + 4 * t + 2;
export const vf = (t: number) => 1.5 * t * t - 6 * t + 4;
export const af = (t: number) => 3 * t - 6;

export default function DerivSim({ onResult }: SimProps) {
  const [t0, setT0] = useState(1);
  const [t1, setT1] = useState(0.5);
  const [t2, setT2] = useState(2.5);
  const [done, setDone] = useState<boolean[]>([false, false, false]);
  const { report, badge } = useResult(onResult);
  const disp = xf(t2) - xf(t1);
  const tasks = [
    { txt: 'Pon el cursor (t) en un instante en que el objeto está parado (v = 0).', ok: Math.abs(vf(t0)) < 0.05 },
    { txt: 'Pon el cursor donde la velocidad deja de bajar y empieza a subir (a = 0).', ok: Math.abs(af(t0)) < 0.05 },
    { txt: 'Elige un intervalo [t₁, t₂] de al menos 2 s en el que el desplazamiento neto sea 0 aunque el objeto se haya movido.', ok: Math.abs(disp) < 0.05 && t2 - t1 >= 2 },
  ];
  const fix = (i: number) => {
    const n = done.map((v, k) => v || k === i);
    setDone(n);
    const c = n.filter(Boolean).length;
    report({ stars: c, detail: `${c}/3 retos` });
  };
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const ts = Array.from({ length: 241 }, (_, i) => (i / 240) * 6);
    const ph = (h - 30) / 3;
    // posición con la tangente en t0
    const slope = vf(t0);
    const tan: [number, number][] = [
      [t0 - 1, xf(t0) - slope],
      [t0 + 1, xf(t0) + slope],
    ];
    plot(ctx, 10, 8, w - 20, ph, [{ data: ts.map((t) => [t, xf(t)]), color: COLORS.white, label: 'x(t) posición' }, { data: tan, color: COLORS.amber, label: 'tangente: pendiente = v' }], { xMin: 0, xMax: 6, yMin: -6, yMax: 10, title: 'posición x(t): su PENDIENTE es la velocidad' });
    // velocidad con el área entre t1 y t2
    const X = (t: number) => 10 + (t / 6) * (w - 20);
    const vMin = -3;
    const vMax = 18;
    const Yv = (v: number) => 14 + ph + ph - ((v - vMin) / (vMax - vMin)) * ph;
    ctx.fillStyle = 'rgba(56,189,248,0.25)';
    for (let t = t1; t < t2; t += 0.02) {
      const v = vf(t);
      ctx.fillStyle = v >= 0 ? 'rgba(56,189,248,0.3)' : 'rgba(251,113,133,0.3)';
      ctx.fillRect(X(t), Math.min(Yv(0), Yv(v)), X(t + 0.02) - X(t) + 0.5, Math.abs(Yv(v) - Yv(0)));
    }
    plot(ctx, 10, 14 + ph, w - 20, ph, [{ data: ts.map((t) => [t, vf(t)]), color: COLORS.sky, label: 'v(t) velocidad' }], { xMin: 0, xMax: 6, yMin: vMin, yMax: vMax, title: 'velocidad v(t): su ÁREA es el desplazamiento (azul suma, rojo resta)' });
    plot(ctx, 10, 20 + 2 * ph, w - 20, ph, [{ data: ts.map((t) => [t, af(t)]), color: COLORS.violet, label: 'a(t) aceleración' }], { xMin: 0, xMax: 6, yMin: -7, yMax: 13, title: 'aceleración a(t) = pendiente de v', xLabel: 't [s]' });
    ctx.strokeStyle = COLORS.amber;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(X(t0), 8);
    ctx.lineTo(X(t0), h - 10);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, `t = ${t0.toFixed(2)}`, X(t0) + 4, 24, COLORS.amber, 11);
  };
  return (
    <SimShell goal={<>Un objeto se mueve con x(t) = 0,5t³ − 3t² + 4t + 2. Retos: {tasks.map((t, i) => `${i + 1}) ${t.txt}`).join(' ')}</>} status={badge} side={
      <>
        <Slider label="Cursor t" value={t0} min={0} max={6} step={0.005} digits={3} unit="s" onChange={setT0} />
        <div className="grid grid-cols-3 gap-2">
          <Stat k="x" v={xf(t0).toFixed(2)} />
          <Stat k="v = dx/dt" v={vf(t0).toFixed(3)} good={Math.abs(vf(t0)) < 0.05} />
          <Stat k="a = dv/dt" v={af(t0).toFixed(3)} good={Math.abs(af(t0)) < 0.05} />
        </div>
        <Slider label="t₁ (inicio del área)" value={t1} min={0} max={6} step={0.01} unit="s" onChange={(v) => setT1(Math.min(v, t2))} />
        <Slider label="t₂ (fin del área)" value={t2} min={0} max={6} step={0.01} unit="s" onChange={(v) => setT2(Math.max(v, t1))} />
        <div className="grid grid-cols-2 gap-2">
          <Stat k="∫ v dt (área)" v={disp.toFixed(3)} good={Math.abs(disp) < 0.05} />
          <Stat k="x(t₂) − x(t₁)" v={(xf(t2) - xf(t1)).toFixed(3)} />
        </div>
        <p className="text-[11px] text-slate-500">Fíjate: el área bajo la velocidad SIEMPRE coincide con el cambio de posición. Eso es el teorema fundamental del cálculo.</p>
        <div className="space-y-1">
          {tasks.map((t, i) => (
            <Btn key={i} variant={done[i] ? 'success' : 'default'} disabled={!t.ok || done[i]} onClick={() => fix(i)} className="w-full justify-start text-left">
              {done[i] ? '✓' : `${i + 1}.`} {t.ok && !done[i] ? 'Validar' : t.txt.slice(0, 40) + '…'}
            </Btn>
          ))}
        </div>
      </>
    }>
      <SimCanvas draw={draw} height={470} />
    </SimShell>
  );
}
