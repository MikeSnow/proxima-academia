// Consola de operaciones RPO: plan de impulsos en una línea de tiempo, guiado de 2 impulsos a un punto y comprobaciones de seguridad.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell } from './SimShell';
import { CWState, cwPropagate, cwTwoImpulse } from '../lib/orbital';
import { N_LEO, P_LEO } from './CwSim';

interface Burn {
  t: number; // minutos desde el inicio
  dR: number; // m/s
  dV: number; // m/s
}

/** Propaga el plan y evalúa la seguridad: deriva libre de 1 órbita desde cada punto. */
export function evalPlan(start: CWState, burns: Burn[], koz: number) {
  const sorted = [...burns].sort((a, b) => a.t - b.t);
  const tEnd = (sorted.length ? sorted[sorted.length - 1].t * 60 : 0) + 1.5 * P_LEO;
  const pts: { t: number; x: number; y: number; safe: boolean; inKoz: boolean; checked: boolean }[] = [];
  let s = { ...start };
  let t = 0;
  let k = 0;
  let dv = 0;
  let minSafe = Infinity;
  let kozHit = false;
  const step = 30;
  while (t <= tEnd) {
    while (k < sorted.length && sorted[k].t * 60 <= t + 1e-9) {
      s = { ...s, vx: s.vx + sorted[k].dR, vy: s.vy + sorted[k].dV };
      dv += Math.hypot(sorted[k].dR, sorted[k].dV);
      k++;
    }
    let md = Infinity;
    if (pts.length % 4 === 0) {
      for (let j = 1; j <= 24; j++) {
        const f = cwPropagate(s, N_LEO, (j / 24) * P_LEO);
        md = Math.min(md, Math.hypot(f.x, f.y));
      }
    }
    const inKoz = Math.hypot(s.x, s.y) < koz;
    if (inKoz) kozHit = true;
    if (Number.isFinite(md)) minSafe = Math.min(minSafe, md);
    pts.push({ t, x: s.x, y: s.y, safe: !Number.isFinite(md) || md >= koz, inKoz, checked: Number.isFinite(md) });
    // avanza hasta el siguiente paso o hasta el siguiente impulso, lo que llegue antes (impulsos en su instante exacto)
    const next = k < sorted.length ? Math.min(t + step, sorted[k].t * 60) : t + step;
    s = cwPropagate(s, N_LEO, next - t);
    t = next;
  }
  // propagar "safe" a los puntos sin cálculo propio
  for (let i = 1; i < pts.length; i++) if (!pts[i].checked) pts[i].safe = pts[i - 1].safe;
  return { pts, dv, minSafe, kozHit, tEnd, final: s, sorted };
}

export default function RpoConsole(_: SimProps) {
  const [x0, setX0] = useState(0);
  const [y0, setY0] = useState(-3000);
  const [koz, setKoz] = useState(200);
  const [burns, setBurns] = useState<Burn[]>([]);
  const [wp, setWp] = useState<[number, number] | null>([0, -500]);
  const [T, setT] = useState(0.5);
  const [tStart, setTStart] = useState(10);
  const play = useRef(0);
  const start: CWState = { x: x0, y: y0, z: 0, vx: 0, vy: -2 * N_LEO * x0, vz: 0 } // sin deriva: ẏ = −2n·x;
  const plan = useMemo(() => evalPlan(start, burns, koz), [x0, y0, koz, burns]); // eslint-disable-line react-hooks/exhaustive-deps
  const view = useRef({ cy: 0, cx: 0, S: 0.1, w: 1, h: 1 });

  const insertTransfer = () => {
    if (!wp) return;
    // estado en tStart con el plan actual
    let s = { ...start };
    const sorted = [...burns].sort((a, b) => a.t - b.t);
    let t = 0;
    for (const b of sorted) {
      if (b.t > tStart) break;
      s = cwPropagate(s, N_LEO, b.t * 60 - t);
      t = b.t * 60;
      s = { ...s, vx: s.vx + b.dR, vy: s.vy + b.dV };
    }
    s = cwPropagate(s, N_LEO, tStart * 60 - t);
    const g = cwTwoImpulse([s.x, s.y], [s.vx, s.vy], [wp[0], wp[1]], T * P_LEO, N_LEO);
    if (!g) return;
    const arrive = tStart + (T * P_LEO) / 60;
    setBurns([...burns.filter((b) => b.t < tStart - 1e-9), { t: tStart, dR: g.dv1[0], dV: g.dv1[1] }, { t: arrive, dR: g.dv2[0], dV: g.dv2[1] }]);
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    play.current = (play.current + dt * 40) % Math.max(1, plan.pts.length);
    const pts = plan.pts;
    let [y1, y2, x1, x2] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of pts) {
      y1 = Math.min(y1, p.y);
      y2 = Math.max(y2, p.y);
      x1 = Math.min(x1, p.x);
      x2 = Math.max(x2, p.x);
    }
    y2 = Math.max(y2, 100);
    const S = Math.min(w / ((y2 - y1) * 1.15 + 200), h / ((x2 - x1) * 1.4 + 200));
    const cyv = (y1 + y2) / 2;
    const cxv = (x1 + x2) / 2;
    view.current = { cy: cyv, cx: cxv, S, w, h };
    const P = (y: number, x: number): [number, number] => [w / 2 + (y - cyv) * S, h / 2 - (x - cxv) * S];
    const o = P(0, 0);
    ctx.strokeStyle = COLORS.axis;
    ctx.beginPath();
    ctx.moveTo(0, o[1]);
    ctx.lineTo(w, o[1]);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(251,113,133,0.6)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(o[0], o[1], koz * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.amber;
    ctx.fillRect(o[0] - 4, o[1] - 4, 8, 8);
    for (let i = 1; i < pts.length; i++) {
      ctx.strokeStyle = pts[i].inKoz ? COLORS.rose : pts[i].safe ? COLORS.sky : 'rgba(251,146,60,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(...P(pts[i - 1].y, pts[i - 1].x));
      ctx.lineTo(...P(pts[i].y, pts[i].x));
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    for (const b of plan.sorted) {
      const p = pts.find((q) => q.t >= b.t * 60);
      if (!p) continue;
      const [px, py] = P(p.y, p.x);
      ctx.fillStyle = COLORS.violet;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      label(ctx, `${b.t.toFixed(0)}'`, px + 6, py - 6, COLORS.violet, 10);
    }
    if (wp) {
      const [px, py] = P(wp[1], wp[0]);
      ctx.strokeStyle = COLORS.lime;
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.moveTo(px - 12, py);
      ctx.lineTo(px + 12, py);
      ctx.moveTo(px, py - 12);
      ctx.lineTo(px, py + 12);
      ctx.stroke();
    }
    const cur = pts[Math.floor(play.current)];
    if (cur) {
      const [px, py] = P(cur.y, cur.x);
      ctx.fillStyle = COLORS.white;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    label(ctx, 'azul = seguro · naranja = inseguro si falla el motor · rojo = en la KOZ', 10, 16, COLORS.text, 10);
    label(ctx, 'violeta = impulsos · cruz verde = destino (pulsa para moverlo)', 10, 30, COLORS.text, 10);
    label(ctx, 'V-bar →   R ↑', 10, h - 8, COLORS.dim, 11);
  };
  const onPointer = (e: { x: number; y: number; type: string }) => {
    if (e.type !== 'down') return;
    const v = view.current;
    const y = (e.x - v.w / 2) / v.S + v.cy;
    const x = -(e.y - v.h / 2) / v.S + v.cx;
    setWp([Math.round(x), Math.round(y)]);
  };

  return (
    <SimShell
      goal={
        <>
          <b>Consola de operaciones.</b> Planifica una aproximación como en un centro de control: impulsos en una línea de tiempo, transferencias calculadas
          con Hill hasta el punto que pulses y comprobaciones de seguridad en vivo (zona de exclusión y deriva libre si falla el motor).
        </>
      }
      side={
        <>
          <div className="text-xs uppercase tracking-wider text-slate-400">Estado inicial</div>
          <Slider label="R inicial (x)" value={x0} min={-500} max={500} step={10} digits={0} unit="m" onChange={setX0} />
          <Slider label="V-bar inicial (y)" value={y0} min={-8000} max={-200} step={50} digits={0} unit="m" onChange={setY0} />
          <Slider label="Radio de la zona de exclusión (KOZ)" value={koz} min={20} max={500} step={10} digits={0} unit="m" onChange={setKoz} />
          <div className="text-xs uppercase tracking-wider text-slate-400">Transferencia al punto verde</div>
          <Slider label="Salida en" value={tStart} min={0} max={400} step={1} digits={0} unit="min" onChange={setTStart} />
          <Slider label="Duración" value={T} min={0.1} max={1.5} step={0.01} unit="órbitas" onChange={setT} />
          <Btn variant="primary" disabled={!wp} onClick={insertTransfer}>
            Insertar 2 impulsos (Hill)
          </Btn>
          <div className="text-xs uppercase tracking-wider text-slate-400">Plan de impulsos (m/s)</div>
          <div className="space-y-1 max-h-40 overflow-auto">
            {plan.sorted.length === 0 && <p className="text-xs text-slate-500">Sin impulsos: deriva libre.</p>}
            {plan.sorted.map((b, i) => (
              <div key={i} className="flex gap-1 items-center text-[11px] font-mono">
                <span className="w-12">{b.t.toFixed(0)} min</span>
                <span className="flex-1">R {b.dR.toFixed(3)} · V {b.dV.toFixed(3)}</span>
                <button className="text-rose-300" onClick={() => setBurns(burns.filter((x) => x !== b))}>
                  ✕
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Btn onClick={() => setBurns([...burns, { t: tStart, dR: 0, dV: -0.05 }])}>+ Impulso −V 5 cm/s</Btn>
            <Btn variant="ghost" onClick={() => setBurns([])}>
              Vaciar
            </Btn>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Δv total" v={`${plan.dv.toFixed(3)} m/s`} />
            <Stat k="Duración del plan" v={`${(plan.tEnd / 3600).toFixed(1)} h`} />
            <Stat k="Entra en la KOZ" v={plan.kozHit ? 'SÍ' : 'no'} good={!plan.kozHit} />
            <Stat k="Mín. deriva libre" v={`${plan.minSafe.toFixed(0)} m`} good={plan.minSafe >= koz} />
            <Stat k="Estado final" v={`(${plan.final.x.toFixed(0)}, ${plan.final.y.toFixed(0)}) m`} />
            <Stat k="v final" v={`${(Math.hypot(plan.final.vx, plan.final.vy) * 100).toFixed(1)} cm/s`} />
          </div>
          <p className="text-[11px] text-slate-500">
            Prueba a encadenar puntos de espera (−3 km → −1 km → −300 m) y mira qué tramos dejan de ser seguros pasivamente y cómo cambia con la duración.
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={480} onPointer={onPointer} />
    </SimShell>
  );
}
