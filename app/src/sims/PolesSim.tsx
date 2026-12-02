// Polos, estabilidad y respuesta en frecuencia: PD sobre una masa (doble integrador) con retardo del actuador.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';

/** Respuesta a escalón de m·x'' = u(t−τ), u = Kp(1−x) − Kd·ẋ. */
export function stepResponse(kp: number, kd: number, tau: number, T = 10) {
  const dt = 0.002;
  const delayN = Math.round(tau / dt);
  const buf: number[] = new Array(delayN + 1).fill(0);
  let x = 0;
  let v = 0;
  const out: [number, number][] = [];
  let peak = 0;
  let lastOut = 0;
  let unstable = false;
  for (let k = 0; k * dt <= T; k++) {
    const u = kp * (1 - x) - kd * v;
    buf.push(u);
    const ud = buf.shift()!;
    v += ud * dt;
    x += v * dt;
    peak = Math.max(peak, x);
    if (Math.abs(x - 1) > 0.02) lastOut = k * dt;
    if (Math.abs(x) > 50) {
      unstable = true;
      break;
    }
    if (k % 10 === 0) out.push([k * dt, x]);
  }
  return { out, overshoot: Math.max(0, (peak - 1) * 100), settle: unstable || lastOut > T - 0.5 ? Infinity : lastOut, unstable };
}

/** Lazo abierto L(jω) = (Kd·jω + Kp)/(jω)² · e^(−jωτ): cruce de ganancia y margen de fase. */
export function margins(kp: number, kd: number, tau: number) {
  const mag = (w: number) => Math.hypot(kp, kd * w) / (w * w);
  let lo = 1e-3;
  let hi = 1e4;
  for (let i = 0; i < 100; i++) {
    const mid = Math.sqrt(lo * hi);
    if (mag(mid) > 1) lo = mid;
    else hi = mid;
  }
  const wc = Math.sqrt(lo * hi);
  const phase = Math.atan2(kd * wc, kp) - Math.PI - wc * tau; // rad
  const pm = (phase * 180) / Math.PI + 180;
  return { wc, pm, tauMax: (pm * Math.PI) / 180 / wc };
}

export default function PolesSim({ onResult }: SimProps) {
  const [sig, setSig] = useState(1.5); // −parte real de los polos
  const [om, setOm] = useState(1.5); // parte imaginaria
  const [tau, setTau] = useState(0);
  const [done, setDone] = useState<boolean[]>([false, false, false]);
  const { report, badge } = useResult(onResult);
  const kd = 2 * sig;
  const kp = sig * sig + om * om;
  const step = useMemo(() => stepResponse(kp, kd, tau), [kp, kd, tau]);
  const mg = margins(kp, kd, tau);
  const dragging = useRef(false);
  const tasks = [
    { txt: 'Sin retardo: coloca los polos para tener sobrepico < 5 % y asentamiento < 2 s.', ok: tau === 0 && step.overshoot < 5 && step.settle < 2 },
    { txt: 'Con retardo de 0,2 s: margen de fase ≥ 40° y asentamiento < 5 s.', ok: Math.abs(tau - 0.2) < 1e-6 && mg.pm >= 40 && step.settle < 5 },
    { txt: 'Busca el retardo que deja el sistema al borde de la inestabilidad (margen de fase entre 0° y 5°).', ok: tau > 0 && mg.pm >= 0 && mg.pm <= 5 },
  ];
  const fix = (i: number) => {
    const n = done.map((v, k) => v || k === i);
    setDone(n);
    const c = n.filter(Boolean).length;
    report({ stars: c, detail: `${c}/3 retos` });
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const sw = Math.min(w * 0.36, h);
    // plano s
    const cx = sw * 0.7;
    const cy = h / 2;
    const S = (sw * 0.6) / 5;
    ctx.fillStyle = 'rgba(251,113,133,0.06)';
    ctx.fillRect(cx, 0, sw - cx, h);
    ctx.strokeStyle = COLORS.axis;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(sw, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();
    // zona buena: ζ ≥ 0,7 (sobrepico < 5 %) y σ ≥ 2 (asentamiento < 2 s)
    ctx.fillStyle = 'rgba(163,230,53,0.08)';
    ctx.beginPath();
    ctx.moveTo(cx - 2 * S, cy - 2 * S);
    ctx.lineTo(0, cy - Math.tan(Math.acos(0.7)) * cx);
    ctx.lineTo(0, cy + Math.tan(Math.acos(0.7)) * cx);
    ctx.lineTo(cx - 2 * S, cy + 2 * S);
    ctx.closePath();
    ctx.fill();
    for (const sgn of [1, -1]) {
      const px = cx - sig * S;
      const py = cy - sgn * om * S;
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px - 6, py - 6);
      ctx.lineTo(px + 6, py + 6);
      ctx.moveTo(px + 6, py - 6);
      ctx.lineTo(px - 6, py + 6);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    label(ctx, 'plano s · arrastra los polos ×', 6, 16, COLORS.text, 11);
    label(ctx, 'Re', sw - 22, cy - 4, COLORS.dim, 10);
    label(ctx, 'Im', cx + 4, 12, COLORS.dim, 10);
    label(ctx, 'zona roja: inestable', cx + 4, h - 8, COLORS.rose, 10);
    label(ctx, 'verde: rápida y bien amortiguada', 6, h - 8, COLORS.lime, 10);
    // respuesta a escalón y Bode
    const px0 = sw + 14;
    const pw = w - px0 - 8;
    const ph = (h - 24) / 3;
    plot(ctx, px0, 6, pw, ph, [{ data: step.out, color: COLORS.sky, label: 'x(t)' }], { xMin: 0, xMax: 10, yMin: -0.2, yMax: 2, title: 'respuesta a un escalón', hLines: [{ y: 1, color: 'rgba(163,230,53,0.6)' }] });
    const ws = Array.from({ length: 200 }, (_, i) => 10 ** (-1 + (i / 199) * 3));
    const magDb = ws.map((wv) => [Math.log10(wv), 20 * Math.log10(Math.hypot(kp, kd * wv) / (wv * wv))] as [number, number]);
    const ph2 = ws.map((wv) => [Math.log10(wv), ((Math.atan2(kd * wv, kp) - Math.PI - wv * tau) * 180) / Math.PI] as [number, number]);
    plot(ctx, px0, 12 + ph, pw, ph, [{ data: magDb, color: COLORS.violet, label: '|L| [dB]' }], { xMin: -1, xMax: 2, yMin: -40, yMax: 40, title: 'Bode: ganancia del lazo abierto (cruce = 0 dB)', hLines: [{ y: 0, color: 'rgba(248,250,252,0.4)' }] });
    plot(ctx, px0, 18 + 2 * ph, pw, ph, [{ data: ph2, color: COLORS.amber, label: 'fase [°]' }], { xMin: -1, xMax: 2, yMin: -360, yMax: -90, title: 'Bode: fase (−180° = inestable)', hLines: [{ y: -180, color: 'rgba(251,113,133,0.7)' }], xLabel: 'log₁₀ ω' });
    // marca del cruce
    const X = (lw: number) => px0 + ((lw + 1) / 3) * pw;
    ctx.strokeStyle = 'rgba(163,230,53,0.6)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(X(Math.log10(mg.wc)), 12 + ph);
    ctx.lineTo(X(Math.log10(mg.wc)), h - 6);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const onPointer = (e: { x: number; y: number; w: number; h: number; type: string }) => {
    const sw = Math.min(e.w * 0.36, e.h);
    if (e.type === 'down') dragging.current = e.x < sw;
    if (e.type === 'up') dragging.current = false;
    if (!dragging.current || e.type === 'up') return;
    const cx = sw * 0.7;
    const S = (sw * 0.6) / 5;
    setSig(Math.max(0.05, Math.min(5, (cx - e.x) / S)));
    setOm(Math.max(0, Math.min(5, Math.abs(e.h / 2 - e.y) / S)));
  };
  const zeta = sig / Math.hypot(sig, om);
  return (
    <SimShell goal={<>Los polos de lazo cerrado deciden cómo responde el sistema; el diagrama de Bode dice cuánto margen tienes ante retardos. Retos: {tasks.map((t, i) => `${i + 1}) ${t.txt}`).join(' ')}</>} status={badge} side={
      <>
        <Slider label="−Re(polo) = σ (rapidez)" value={sig} min={0.05} max={5} step={0.05} onChange={setSig} />
        <Slider label="Im(polo) = ω_d (oscilación)" value={om} min={0} max={5} step={0.05} onChange={setOm} />
        <Slider label="Retardo del actuador τ" value={tau} min={0} max={1} step={0.01} unit="s" onChange={setTau} />
        <div className="grid grid-cols-2 gap-2">
          <Stat k="Kp = σ² + ω²" v={kp.toFixed(2)} />
          <Stat k="Kd = 2σ" v={kd.toFixed(2)} />
          <Stat k="ζ = σ/|s|" v={zeta.toFixed(2)} good={zeta >= 0.7} />
          <Stat k="Sobrepico" v={step.unstable ? 'inestable' : `${step.overshoot.toFixed(1)} %`} good={step.overshoot < 5} />
          <Stat k="Asentamiento" v={step.settle === Infinity ? '—' : `${step.settle.toFixed(2)} s`} good={step.settle < 2} />
          <Stat k="Margen de fase" v={`${mg.pm.toFixed(1)}°`} good={mg.pm >= 40} />
          <Stat k="ω de cruce" v={`${mg.wc.toFixed(2)} rad/s`} />
          <Stat k="Retardo extra que aguanta = PM/ωc" v={`${mg.tauMax.toFixed(3)} s`} />
        </div>
        <Btn onClick={() => setTau(0.2)}>Poner retardo 0,2 s</Btn>
        <div className="space-y-1">
          {tasks.map((t, i) => (
            <Btn key={i} variant={done[i] ? 'success' : 'default'} disabled={!t.ok || done[i]} onClick={() => fix(i)} className="w-full justify-start text-left">
              {done[i] ? '✓' : `${i + 1}.`} {t.ok && !done[i] ? 'Validar' : t.txt.slice(0, 40) + '…'}
            </Btn>
          ))}
        </div>
      </>
    }>
      <SimCanvas draw={draw} height={460} onPointer={onPointer} />
    </SimShell>
  );
}
