// Comparación de integradores numéricos en una órbita circular normalizada (μ = 1, r = 1, periodo 2π).
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { rk4 } from '../lib/math';

type Method = 'euler' | 'symp' | 'rk4';
const f = (_t: number, s: number[]) => {
  const r3 = Math.pow(Math.hypot(s[0], s[1]), 3);
  return [s[2], s[3], -s[0] / r3, -s[1] / r3];
};
const energy = (s: number[]) => (s[2] * s[2] + s[3] * s[3]) / 2 - 1 / Math.hypot(s[0], s[1]);

export function integrate(method: Method, dt: number, orbits = 5) {
  const tEnd = orbits * 2 * Math.PI;
  let s = [1, 0, 0, 1];
  const path: [number, number][] = [[1, 0]];
  const err: [number, number][] = [[0, -16]];
  let t = 0;
  let steps = 0;
  while (t < tEnd - 1e-9) {
    const h = Math.min(dt, tEnd - t);
    if (method === 'euler') {
      const k = f(t, s);
      s = s.map((v, i) => v + h * k[i]);
    } else if (method === 'symp') {
      const k = f(t, s);
      const vx = s[2] + h * k[2];
      const vy = s[3] + h * k[3];
      s = [s[0] + h * vx, s[1] + h * vy, vx, vy];
    } else s = rk4(f, t, s, h);
    t += h;
    steps++;
    const r = Math.hypot(s[0], s[1]);
    if (!Number.isFinite(r) || r < 0.05 || r > 20) break;
    path.push([s[0], s[1]]);
    err.push([t, Math.log10(Math.max(1e-16, Math.abs(energy(s) + 0.5) / 0.5))]);
  }
  const finalErr = Math.abs(energy(s) + 0.5) / 0.5;
  return { path, err, steps, finalErr: Number.isFinite(finalErr) ? finalErr : Infinity, tEnd };
}

/** Estrellas: RK4 con error < 1e-3 tras 5 órbitas usando el mayor paso posible. */
export function integratorStars(dt: number, errRk4: number) {
  if (errRk4 >= 1e-3) return 0;
  if (dt >= 0.22) return 3;
  if (dt >= 0.12) return 2;
  return 1;
}

const META: Record<Method, { name: string; color: string }> = {
  euler: { name: 'Euler explícito', color: COLORS.rose },
  symp: { name: 'Euler semi-implícito', color: COLORS.amber },
  rk4: { name: 'Runge-Kutta 4', color: COLORS.sky },
};

export default function IntegratorSim({ onResult }: SimProps) {
  const [dt, setDt] = useState(0.1);
  const [show, setShow] = useState<Record<Method, boolean>>({ euler: true, symp: true, rk4: true });
  const [runId, setRunId] = useState(0);
  const { report, badge } = useResult(onResult);
  const reveal = useRef(0);

  const runs = useMemo(() => {
    reveal.current = 0;
    return (Object.keys(META) as Method[]).map((m) => ({ m, ...integrate(m, dt) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dt, runId]);

  const rk = runs.find((r) => r.m === 'rk4')!;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, frameDt: number) => {
    reveal.current = Math.min(1, reveal.current + frameDt / 3.5);
    const split = Math.min(w * 0.48, h);
    const cx = split / 2;
    const cy = h / 2;
    const sc = split * 0.32;
    // Órbita exacta
    ctx.strokeStyle = 'rgba(248,250,252,0.25)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, sc, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.sky;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    for (const r of runs) {
      if (!show[r.m]) continue;
      const n = Math.max(2, Math.floor(r.path.length * reveal.current));
      ctx.strokeStyle = META[r.m].color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const [x, y] = r.path[i];
        const px = cx + x * sc;
        const py = cy - y * sc;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
      const [lx, ly] = r.path[n - 1];
      ctx.fillStyle = META[r.m].color;
      ctx.beginPath();
      ctx.arc(cx + lx * sc, cy - ly * sc, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    label(ctx, 'trayectoria (5 órbitas)', 10, 18, COLORS.dim, 11);
    const px = split + 16;
    plot(
      ctx,
      px,
      14,
      w - px - 12,
      h - 28,
      runs
        .filter((r) => show[r.m])
        .map((r) => ({
          data: r.err.slice(0, Math.max(2, Math.floor(r.err.length * reveal.current))),
          color: META[r.m].color,
          label: META[r.m].name,
        })),
      { xMin: 0, xMax: rk.tEnd, yMin: -12, yMax: 1, title: 'log₁₀ |ΔE / E₀|', hLines: [{ y: -3, color: 'rgba(163,230,53,0.9)', label: 'LÍMITE 0,1 % (línea verde)' }], xLabel: 't' },
    );
  };

  const stars = integratorStars(dt, rk.finalErr);

  return (
    <SimShell
      goal={
        <>
          Encuentra el <b>mayor paso dt</b> con el que RK4 conserve la energía con error <b>&lt; 10⁻³</b> tras 5 órbitas (línea verde).
          Menos pasos = simulador más rápido. Fíjate también en qué le pasa a Euler.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Paso dt (fracción del periodo 2π)" value={dt} min={0.01} max={0.6} step={0.01} onChange={setDt} />
          <div className="space-y-1">
            {(Object.keys(META) as Method[]).map((m) => (
              <label key={m} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={show[m]} onChange={(e) => setShow({ ...show, [m]: e.target.checked })} />
                <span style={{ color: META[m].color }}>■</span> {META[m].name}
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2">
            {runs.map((r) => (
              <Stat key={r.m} k={`${META[r.m].name} · ${r.steps} pasos`} v={`error ${r.finalErr === Infinity ? '∞ (divergió)' : r.finalErr.toExponential(1)}`} good={r.finalErr < 1e-3} />
            ))}
          </div>
          <div className="flex gap-2">
            <Btn onClick={() => setRunId((x) => x + 1)}>Repetir animación</Btn>
            <Btn
              variant="primary"
              onClick={() =>
                stars > 0 && report({ stars, detail: `dt=${dt.toFixed(2)}, ${rk.steps} pasos RK4` })
              }
              disabled={stars === 0}
            >
              Comprobar
            </Btn>
          </div>
          <p className="text-xs text-slate-400">
            ★ dt ≥ 0,01 · ★★ dt ≥ 0,12 · ★★★ dt ≥ 0,22 (siempre con RK4 &lt; 10⁻³)
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={380} />
    </SimShell>
  );
}
