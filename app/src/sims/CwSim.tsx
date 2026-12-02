// Movimiento relativo Clohessy-Wiltshire en el plano R-V: impulsos, trayectorias naturales y guiado de 2 impulsos.
import { useEffect, useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, plot, useKeys, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { CWState, MU_EARTH, R_EARTH, cwPropagate, cwTwoImpulse } from '../lib/orbital';
import { LiveEquation } from '../components/LiveEquation';

export const N_LEO = Math.sqrt(MU_EARTH / (R_EARTH + 400) ** 3);
export const P_LEO = (2 * Math.PI) / N_LEO;
const KOZ = 50;
const HOLD: [number, number] = [0, -100];

const zero = (x: number, y: number): CWState => ({ x, y, z: 0, vx: 0, vy: 0, vz: 0 });
const START: Record<string, CWState> = {
  explore: zero(0, -1000),
  football: zero(0, -300),
  targeting: zero(0, -2000),
};

/** Δv mínimo de 2 impulsos desde (0,-2000) hasta HOLD con T ≤ Tmax. */
export function scanTargeting(Tmax: number) {
  let best = Infinity;
  const pts: [number, number][] = [];
  for (let f = 0.05; f <= 1.5; f += 0.01) {
    if (Math.abs(f - 1) < 0.03) continue;
    const r = cwTwoImpulse([0, -2000], [0, 0], HOLD, f * P_LEO, N_LEO);
    if (!r) continue;
    pts.push([f, Math.min(r.total, 3)]);
    if (f * P_LEO <= Tmax + 1e-6) best = Math.min(best, r.total);
  }
  return { best, pts };
}

export function nmcInfo(s: CWState, n = N_LEO) {
  const xc = 4 * s.x + (2 * s.vy) / n;
  const yc = s.y - (2 * s.vx) / n;
  const driftPerOrbit = -(6 * n * s.x + 3 * s.vy) * ((2 * Math.PI) / n);
  const Ax = Math.hypot(s.x - xc, s.vx / n);
  const encloses = Ax > 1 && (yc / (2 * Ax)) ** 2 + (xc / Ax) ** 2 < 1;
  return { xc, yc, driftPerOrbit, Ax, encloses };
}

export default function CwSim({ mode = 'explore', onResult }: SimProps) {
  const [dvMag, setDvMag] = useState(0.05);
  const [warp, setWarp] = useState(60);
  const [Tfrac, setTfrac] = useState(0.5);
  const [paused, setPaused] = useState(false);
  const keys = useKeys();
  const { report, badge } = useResult(onResult);
  useTicker(150);

  const init = () => ({
    s: { ...START[mode] } as CWState,
    t: 0,
    dv: 0,
    trail: [] as [number, number][],
    burn2At: null as number | null,
    burn1At: 0,
    dv2: [0, 0] as [number, number],
    done: false,
    kozHit: false,
    log: [] as string[],
  });
  const st = useRef(init());
  const reset = () => {
    st.current = init();
  };
  useEffect(reset, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const scan = useMemo(() => scanTargeting(0.5 * P_LEO), []);
  const plan = useMemo(() => cwTwoImpulse([0, -2000], [0, 0], HOLD, Tfrac * P_LEO, N_LEO), [Tfrac]);

  const impulse = (dx: number, dy: number, why: string) => {
    const s = st.current;
    s.s = { ...s.s, vx: s.s.vx + dx, vy: s.s.vy + dy };
    s.dv += Math.hypot(dx, dy);
    s.log.unshift(`t=${(s.t / 60).toFixed(1)} min · ${why}`);
    s.log = s.log.slice(0, 6);
  };
  const lastKey = useRef(0);

  const evaluate = () => {
    const s = st.current;
    if (s.done) return;
    const v = Math.hypot(s.s.vx, s.s.vy);
    if (mode === 'explore' && s.s.y > -230 && s.s.y < -170 && Math.abs(s.s.x) < 30 && v < 0.02) {
      s.done = true;
      report({ stars: s.dv <= 0.15 ? 3 : s.dv <= 0.6 ? 2 : 1, detail: `Δv total ${s.dv.toFixed(3)} m/s` });
    }
    if (mode === 'football' && s.dv > 0) {
      const nm = nmcInfo(s.s);
      if (Math.abs(nm.driftPerOrbit) < 5 && nm.encloses && s.t > 0.25 * P_LEO) {
        s.done = true;
        const centered = Math.abs(nm.yc) < 30 && Math.abs(nm.xc) < 10;
        report({ stars: centered && s.dv <= 0.25 ? 3 : centered ? 2 : 1, detail: `deriva ${nm.driftPerOrbit.toFixed(1)} m/órbita, Δv ${s.dv.toFixed(3)} m/s` });
      }
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current;
    if (mode !== 'targeting') {
      const k = keys.current;
      const now = performance.now();
      if (now - lastKey.current > 300) {
        const m: [string, number, number, string][] = [
          ['w', dvMag, 0, '+R'],
          ['s', -dvMag, 0, '−R'],
          ['d', 0, dvMag, '+V'],
          ['a', 0, -dvMag, '−V'],
        ];
        for (const [key, dx, dy, n] of m)
          if (k.has(key)) {
            impulse(dx, dy, `${n} ${dvMag.toFixed(3)} m/s`);
            lastKey.current = now;
          }
      }
    }
    if (!paused) {
      let step = dt * warp;
      if (s.burn2At !== null && s.t + step >= s.burn2At) {
        const dtb = s.burn2At - s.t;
        s.s = cwPropagate(s.s, N_LEO, dtb);
        s.t += dtb;
        step -= dtb;
        impulse(s.dv2[0], s.dv2[1], `Δv₂ (${Math.hypot(...s.dv2).toFixed(3)} m/s)`);
        s.burn2At = null;
        const err = Math.hypot(s.s.x - HOLD[0], s.s.y - HOLD[1]);
        const v = Math.hypot(s.s.vx, s.s.vy);
        if (err < 10 && v < 0.02 && !s.done) {
          s.done = true;
          const T = s.t - s.burn1At;
          const ratio = s.dv / scan.best;
          const stars = s.kozHit ? 1 : T <= 0.5 * P_LEO + 1 ? (ratio <= 1.05 ? 3 : 2) : 1;
          report({ stars, detail: `Δv ${s.dv.toFixed(3)} m/s en ${(T / 60).toFixed(0)} min${s.kozHit ? ' (¡cruzó la KOZ!)' : ''}` });
        }
      }
      // pasos pequeños para que la estela sea suave
      const sub = Math.max(1, Math.ceil(step / 20));
      for (let i = 0; i < sub; i++) {
        s.s = cwPropagate(s.s, N_LEO, step / sub);
        s.t += step / sub;
        if (Math.hypot(s.s.x, s.s.y) < KOZ && mode === 'targeting') s.kozHit = true;
      }
      const last = s.trail[s.trail.length - 1];
      if (!last || Math.hypot(s.s.x - last[1], s.s.y - last[0]) > 3) s.trail.push([s.s.y, s.s.x]);
      if (s.trail.length > 3000) s.trail.shift();
      evaluate();
    }
    // Predicción de 1 órbita (o del plan)
    const pred: [number, number][] = [];
    const horizon = mode === 'targeting' && s.dv === 0 && plan ? Tfrac * P_LEO : P_LEO;
    const s0 = mode === 'targeting' && s.dv === 0 && plan ? { ...s.s, vx: plan.v0p[0], vy: plan.v0p[1] } : s.s;
    for (let i = 0; i <= 120; i++) {
      const p = cwPropagate(s0, N_LEO, (i / 120) * horizon);
      pred.push([p.y, p.x]);
    }
    // Encuadre
    const pts = [...pred, ...s.trail.slice(-600), [0, 0] as [number, number], [s.s.y, s.s.x] as [number, number]];
    if (mode === 'targeting') pts.push([HOLD[1], HOLD[0]], [-2000, 0]);
    if (mode === 'explore') pts.push([-200, 0], [-1000, 0]);
    let [minY, maxY, minX, maxX] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [y, x] of pts) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
    const spanY = Math.max(200, maxY - minY) * 1.15;
    const spanX = Math.max(100, maxX - minX) * 1.3;
    const S = Math.min(w / spanY, h / spanX);
    const cy0 = (minY + maxY) / 2;
    const cx0 = (minX + maxX) / 2;
    const P = (y: number, x: number): [number, number] => [w / 2 + (y - cy0) * S, h / 2 - (x - cx0) * S];
    // Ejes
    const [ox, oy] = P(0, 0);
    ctx.strokeStyle = COLORS.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, oy);
    ctx.lineTo(w, oy);
    ctx.moveTo(ox, 0);
    ctx.lineTo(ox, h);
    ctx.stroke();
    label(ctx, 'V-bar (dirección de vuelo) →', w - 200, oy - 6, COLORS.dim, 11);
    label(ctx, '+R (lejos de la Tierra)', ox + 6, 14, COLORS.dim, 11);
    label(ctx, 'Tierra ↓', ox + 6, h - 8, COLORS.dim, 11);
    // KOZ
    ctx.strokeStyle = 'rgba(251,113,133,0.5)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(ox, oy, KOZ * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Objetivo
    ctx.fillStyle = COLORS.amber;
    ctx.fillRect(ox - 6, oy - 6, 12, 12);
    label(ctx, 'objetivo', ox + 8, oy + 16, COLORS.amber, 11);
    if (mode === 'explore') {
      const [a, b] = P(-230, 30);
      const [c, d] = P(-170, -30);
      ctx.strokeStyle = COLORS.lime;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(a, b, c - a, d - b);
      ctx.setLineDash([]);
      label(ctx, 'punto de espera', a, b - 6, COLORS.lime, 11);
    }
    if (mode === 'targeting') {
      const [hx, hy] = P(HOLD[1], HOLD[0]);
      ctx.strokeStyle = COLORS.lime;
      ctx.beginPath();
      ctx.arc(hx, hy, 10 * S + 4, 0, Math.PI * 2);
      ctx.stroke();
      label(ctx, 'hold −100 m', hx - 40, hy - 12, COLORS.lime, 11);
    }
    // Predicción
    ctx.strokeStyle = 'rgba(56,189,248,0.55)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    pred.forEach(([y, x], i) => (i ? ctx.lineTo(...P(y, x)) : ctx.moveTo(...P(y, x))));
    ctx.stroke();
    ctx.setLineDash([]);
    // Estela
    ctx.strokeStyle = 'rgba(248,250,252,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    s.trail.forEach(([y, x], i) => (i ? ctx.lineTo(...P(y, x)) : ctx.moveTo(...P(y, x))));
    ctx.stroke();
    const [cx, cy] = P(s.s.y, s.s.x);
    ctx.fillStyle = COLORS.sky;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    // vector velocidad relativa
    ctx.strokeStyle = COLORS.lime;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + s.s.vy * 400 * S, cy - s.s.vx * 400 * S);
    ctx.stroke();
    label(ctx, `t = ${(s.t / 60).toFixed(1)} min (${(s.t / P_LEO).toFixed(2)} órbitas) · x${warp}`, 10, h - 8, COLORS.dim, 11);
    if (s.done) label(ctx, '¡Objetivo cumplido!', w / 2, 30, COLORS.lime, 18, 'center');
    if (mode === 'targeting') {
      plot(ctx, 10, 24, 220, 110, [{ data: scan.pts, color: COLORS.amber }, { data: [[Tfrac, 0], [Tfrac, 3]], color: COLORS.sky }], {
        xMin: 0,
        xMax: 1.5,
        yMin: 0,
        yMax: 3,
        title: 'Δv total [m/s] vs T [órbitas]',
      });
    }
  };

  const s = st.current;
  const nm = nmcInfo(s.s);
  return (
    <SimShell
      goal={
        mode === 'explore' ? (
          <>
            Estás 1 km detrás del objetivo, en reposo relativo sobre la V-bar. Llega al <b>punto de espera a −200 m</b> y quédate parado (|v| &lt; 2 cm/s).
            ¡Ojo! empujar hacia el objetivo no hace lo que esperas. ★★★ con Δv ≤ 0,15 m/s.
          </>
        ) : mode === 'football' ? (
          <>
            Crea una <b>órbita relativa cerrada</b> (sin deriva) que rodee al objetivo: una circunnavegación natural, "el balón de rugby". ★★★ centrada y con
            Δv ≤ 0,25 m/s.
          </>
        ) : (
          <>
            Guiado de <b>dos impulsos CW</b> desde −2 km hasta el punto de espera a −100 m. Elige el tiempo de transferencia T, ejecuta Δv₁ y el sistema
            aplicará Δv₂ al llegar. ★★★: T ≤ 0,5 órbitas, Δv mínimo y sin entrar en la zona de exclusión (KOZ, 50 m).
          </>
        )
      }
      status={badge}
      side={
        <>
          {mode !== 'targeting' ? (
            <>
              <Slider label="Tamaño del impulso" value={dvMag} min={0.005} max={0.5} step={0.005} digits={3} unit="m/s" onChange={setDvMag} />
              <div className="grid grid-cols-3 gap-1">
                <span />
                <Btn onClick={() => impulse(dvMag, 0, `+R ${dvMag.toFixed(3)}`)}>+R (W)</Btn>
                <span />
                <Btn onClick={() => impulse(0, -dvMag, `−V ${dvMag.toFixed(3)}`)}>−V (A)</Btn>
                <Btn onClick={() => impulse(-dvMag, 0, `−R ${dvMag.toFixed(3)}`)}>−R (S)</Btn>
                <Btn onClick={() => impulse(0, dvMag, `+V ${dvMag.toFixed(3)}`)}>+V (D)</Btn>
              </div>
              <Btn
                onClick={() => {
                  const v = Math.hypot(st.current.s.vx, st.current.s.vy);
                  if (v > 0) impulse(-st.current.s.vx, -st.current.s.vy, `anular velocidad ${v.toFixed(3)}`);
                }}
              >
                Anular velocidad relativa
              </Btn>
            </>
          ) : (
            <>
              <Slider label="Tiempo de transferencia T" value={Tfrac} min={0.05} max={1.5} step={0.01} unit="órbitas" onChange={setTfrac} />
              {plan ? (
                <div className="grid grid-cols-2 gap-2">
                  <Stat k="Δv₁ (R, V)" v={`${plan.dv1[0].toFixed(3)}, ${plan.dv1[1].toFixed(3)}`} />
                  <Stat k="Δv₂ (R, V)" v={`${plan.dv2[0].toFixed(3)}, ${plan.dv2[1].toFixed(3)}`} />
                  <Stat k="Δv total" v={`${plan.total.toFixed(3)} m/s`} good={plan.total <= scan.best * 1.05 && Tfrac <= 0.5} />
                  <Stat k="T" v={`${((Tfrac * P_LEO) / 60).toFixed(0)} min`} />
                </div>
              ) : (
                <p className="text-rose-300 text-sm">T singular (múltiplo del periodo): la matriz Φrv no es invertible.</p>
              )}
              <Btn
                variant="primary"
                disabled={!plan || s.dv > 0}
                onClick={() => {
                  if (!plan) return;
                  impulse(plan.dv1[0], plan.dv1[1], `Δv₁ (${Math.hypot(...plan.dv1).toFixed(3)} m/s)`);
                  st.current.burn1At = st.current.t;
                  st.current.burn2At = st.current.t + Tfrac * P_LEO;
                  st.current.dv2 = plan.dv2;
                }}
              >
                Ejecutar Δv₁
              </Btn>
            </>
          )}
          <Slider label="Aceleración del tiempo" value={warp} min={1} max={300} step={1} digits={0} unit="x" onChange={setWarp} />
          <div className="flex gap-2">
            <Btn onClick={() => setPaused(!paused)}>{paused ? '▶ Seguir' : '⏸ Pausa'}</Btn>
            <Btn onClick={reset}>Reiniciar</Btn>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="R (x)" v={`${s.s.x.toFixed(1)} m`} />
            <Stat k="V (y)" v={`${s.s.y.toFixed(1)} m`} />
            <Stat k="ẋ, ẏ" v={`${s.s.vx.toFixed(3)}, ${s.s.vy.toFixed(3)}`} />
            <Stat k="Δv gastado" v={`${s.dv.toFixed(3)} m/s`} />
            <Stat k="Deriva / órbita" v={`${nm.driftPerOrbit.toFixed(1)} m`} good={Math.abs(nm.driftPerOrbit) < 5} />
            <Stat k="Centro (x_c, y_c)" v={`${nm.xc.toFixed(0)}, ${nm.yc.toFixed(0)} m`} />
          </div>
          <LiveEquation
            title="Ecuaciones de Hill ahora [mm/s²]"
            rows={[
              { lhs: 'ẍ', terms: [{ tex: '3n²x', v: 3 * N_LEO * N_LEO * s.s.x * 1000 }, { tex: '2nẏ', v: 2 * N_LEO * s.s.vy * 1000 }] },
              { lhs: 'ÿ', terms: [{ tex: '−2nẋ', v: -2 * N_LEO * s.s.vx * 1000 }] },
            ]}
          />
          <p className="text-[11px] text-slate-500">n = {N_LEO.toExponential(4)} rad/s · periodo {(P_LEO / 60).toFixed(1)} min (LEO 400 km)</p>
          {s.log.length > 0 && (
            <div className="text-[11px] font-mono text-slate-400 space-y-0.5">
              {s.log.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
            </div>
          )}
        </>
      }
    >
      <SimCanvas draw={draw} height={470} />
    </SimShell>
  );
}
