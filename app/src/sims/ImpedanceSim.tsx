// Control de impedancia en el contacto de la captura: muelle-amortiguador virtual frente a control de posición rígido.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';

const M_EE = 5; // masa efectiva de la pinza [kg]
const K_ENV = 8000; // rigidez del asidero [N/m]
const B_ENV = 20; // amortiguamiento del contacto
const X_WALL = 0.3; // posición del asidero [m]
const F_MAX = 60; // saturación del actuador [N]

export interface ImpParams {
  K: number; // rigidez virtual [N/m]
  B: number; // amortiguamiento virtual [N·s/m]
  depth: number; // cuánto "más allá" del asidero se manda la consigna [m]
  floating: boolean; // el objetivo flota (200 kg) en vez de estar fijo
}

export function runImpedance(p: ImpParams) {
  let x = 0;
  let v = 0;
  let xw = X_WALL;
  let vw = 0;
  const xd = X_WALL + p.depth;
  const dt = 0.0005;
  const out = { t: [] as number[], x: [] as number[], f: [] as number[], peak: 0, losses: 0, settle: Infinity, fFinal: 0, wallMoved: 0 };
  let inContact = false;
  let touched = false;
  let lastBad = 0;
  for (let t = 0; t <= 6; t += dt) {
    const u = Math.max(-F_MAX, Math.min(F_MAX, p.K * (xd - x) - p.B * v));
    const pen = x - xw;
    const fc = pen > 0 ? Math.max(0, K_ENV * pen + B_ENV * (v - vw)) : 0;
    v += ((u - fc) / M_EE) * dt;
    x += v * dt;
    if (p.floating) {
      vw += (fc / 200) * dt;
      xw += vw * dt;
    }
    const now = fc > 0;
    if (now && !touched) touched = true;
    if (touched && inContact && !now) out.losses++;
    inContact = now;
    out.peak = Math.max(out.peak, fc);
    if (touched && (fc < 4 || fc > 16)) lastBad = t;
    if (Math.round(t / dt) % 20 === 0) {
      out.t.push(t);
      out.x.push(x);
      out.f.push(fc);
    }
    out.fFinal = fc;
  }
  out.settle = touched ? lastBad : Infinity;
  out.wallMoved = xw - X_WALL;
  return out;
}

export function impStars(r: ReturnType<typeof runImpedance>, p: ImpParams) {
  if (p.floating) return 0;
  const ok = r.peak < 30 && r.losses === 0 && r.fFinal > 5 && r.fFinal < 15;
  if (!ok) return 0;
  if (r.settle < 2) return 3;
  if (r.settle < 4) return 2;
  return 1;
}

export default function ImpedanceSim({ onResult }: SimProps) {
  const [p, setP] = useState<ImpParams>({ K: 2000, B: 20, depth: 0.05, floating: false });
  const { report, badge } = useResult(onResult);
  const r = useMemo(() => runImpedance(p), [p]);
  const stars = impStars(r, p);
  const play = useRef(0);
  const set = <K extends keyof ImpParams>(k: K) => (v: ImpParams[K]) => {
    play.current = 0;
    setP((q) => ({ ...q, [k]: v }));
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    play.current = Math.min(r.t.length - 1, play.current + dt * 150);
    const i = Math.floor(play.current);
    const sy = 60;
    const X = (x: number) => 60 + (x / 0.45) * (w - 120);
    // asidero
    const wallX = X(X_WALL + (p.floating ? (r.wallMoved * i) / Math.max(1, r.t.length - 1) : 0));
    ctx.fillStyle = '#64748b';
    ctx.fillRect(wallX, sy - 30, 12, 60);
    label(ctx, p.floating ? 'objetivo flotante (200 kg)' : 'asidero fijo', wallX - 30, sy + 46, COLORS.dim, 10);
    // consigna
    ctx.strokeStyle = 'rgba(163,230,53,0.6)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(X(X_WALL + p.depth), sy - 34);
    ctx.lineTo(X(X_WALL + p.depth), sy + 34);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, 'consigna', X(X_WALL + p.depth) - 18, sy - 38, COLORS.lime, 10);
    // pinza
    const ex = X(r.x[i]);
    ctx.fillStyle = COLORS.sky;
    ctx.fillRect(ex - 30, sy - 10, 30, 20);
    ctx.fillRect(ex - 4, sy - 18, 6, 36);
    // muelle virtual
    ctx.strokeStyle = COLORS.violet;
    ctx.beginPath();
    for (let k = 0; k <= 20; k++) {
      const xx = 20 + ((ex - 50) * k) / 20;
      ctx.lineTo(xx, sy + (k % 2 ? -6 : 6));
    }
    ctx.stroke();
    label(ctx, 'muelle-amortiguador virtual (K, B)', 20, sy - 20, COLORS.violet, 10);
    const ph = h - sy - 70;
    const tl = r.t.slice(0, i + 1);
    plot(ctx, 10, sy + 60, (w - 30) / 2, ph, [{ data: tl.map((t, k) => [t, r.x[k] * 100]), color: COLORS.sky, label: 'x [cm]' }], {
      xMin: 0,
      xMax: 6,
      title: 'posición de la pinza [cm]',
      hLines: [{ y: X_WALL * 100, color: 'rgba(148,163,184,0.6)' }],
    });
    plot(ctx, 20 + (w - 30) / 2, sy + 60, (w - 30) / 2, ph, [{ data: tl.map((t, k) => [t, r.f[k]]), color: COLORS.amber, label: 'F [N]' }], {
      xMin: 0,
      xMax: 6,
      yMin: 0,
      yMax: Math.max(40, r.peak * 1.1),
      title: 'fuerza de contacto [N]',
      hLines: [
        { y: 30, color: 'rgba(251,113,133,0.6)' },
        { y: 5, color: 'rgba(163,230,53,0.5)' },
        { y: 15, color: 'rgba(163,230,53,0.5)' },
      ],
    });
  };

  return (
    <SimShell
      goal={
        <>
          La pinza se acerca a un asidero rígido. Con control de posición "duro" rebota o lo golpea. Ajusta la <b>impedancia</b> (K, B y profundidad de la
          consigna): pico &lt; 30 N, <b>sin perder el contacto</b> y fuerza final entre 5 y 15 N. ★★★ si se estabiliza en &lt; 2 s.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Rigidez virtual K" value={p.K} min={50} max={20000} step={50} digits={0} unit="N/m" onChange={set('K')} />
          <Slider label="Amortiguamiento B" value={p.B} min={0} max={400} step={1} digits={0} unit="N·s/m" onChange={set('B')} />
          <Slider label="Consigna más allá del asidero" value={p.depth * 100} min={0} max={10} step={0.1} digits={1} unit="cm" onChange={(v) => set('depth')(v / 100)} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={p.floating} onChange={(e) => set('floating')(e.target.checked)} /> Objetivo flotante (como en órbita)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Pico de fuerza" v={`${r.peak.toFixed(1)} N`} good={r.peak < 30} />
            <Stat k="Pérdidas de contacto" v={String(r.losses)} good={r.losses === 0} />
            <Stat k="Fuerza final" v={`${r.fFinal.toFixed(1)} N`} good={r.fFinal > 5 && r.fFinal < 15} />
            <Stat k="Estabiliza en" v={r.settle === Infinity ? '—' : `${r.settle.toFixed(2)} s`} />
          </div>
          {p.floating && <p className="text-xs text-amber-200">Con el objetivo flotando, cualquier fuerza lo empuja: hay que capturar con fuerza casi nula y luego "frenarlo" juntos. Aquí no hay estrellas: es para experimentar.</p>}
          <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `pico ${r.peak.toFixed(0)} N, F final ${r.fFinal.toFixed(1)} N` })}>
            Comprobar
          </Btn>
          <p className="text-[11px] text-slate-500">F_estática ≈ K·profundidad: con 2000 N/m y 5 cm empujas con 100 N... ¿qué combinación da ~10 N?</p>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}
