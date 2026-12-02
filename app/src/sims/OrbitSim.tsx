// Caja de arena orbital 2D (dos cuerpos, Tierra real) con impulsos prograde/retrograde/radiales.
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, useKeys, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { MU_EARTH, R_EARTH, elements2D, hohmann, rk4, twoBody2DFn } from './orbitHelpers';

const R0 = R_EARTH + 400;
const R_TARGET = R_EARTH + 20000;
const IDEAL_HOH = hohmann(R0, R_TARGET).total * 1000; // m/s
const IDEAL_ESC = (Math.SQRT2 - 1) * Math.sqrt(MU_EARTH / R0) * 1000;

/** Tiempo hasta el periapsis y el apoapsis (s) para una órbita elíptica prograda. */
function timeToApsides(s: number[]) {
  const el = elements2D(s);
  if (el.e >= 1 || el.e < 1e-4) return null;
  const nu = Math.atan2(s[1], s[0]) - el.omega;
  const E = 2 * Math.atan(Math.sqrt((1 - el.e) / (1 + el.e)) * Math.tan(nu / 2));
  const Mean = E - el.e * Math.sin(E);
  const n = (2 * Math.PI) / el.period;
  const mod = (x: number) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return { toPe: mod(-Mean) / n, toAp: mod(Math.PI - Mean) / n };
}

export default function OrbitSim({ mode = 'free', onResult }: SimProps) {
  const [dvStep, setDvStep] = useState(100); // m/s
  const [warp, setWarp] = useState(mode === 'hohmann' ? 300 : 120);
  const [paused, setPaused] = useState(false);
  const { report, badge } = useResult(onResult);
  const keys = useKeys();
  useTicker(150);
  const init = () => ({ s: [R0, 0, 0, Math.sqrt(MU_EARTH / R0)], t: 0, dv: 0, trail: [] as [number, number][], done: false, crashed: false, log: [] as string[] });
  const st = useRef(init());
  const reset = () => {
    st.current = init();
  };
  useEffect(reset, [mode]);
  const lastKey = useRef(0);

  const burn = (kind: 'pro' | 'retro' | 'out' | 'in') => {
    const s = st.current;
    if (s.done || s.crashed) return;
    const [x, y, vx, vy] = s.s;
    const v = Math.hypot(vx, vy);
    const r = Math.hypot(x, y);
    const dv = dvStep / 1000;
    let d: [number, number];
    if (kind === 'pro') d = [vx / v, vy / v];
    else if (kind === 'retro') d = [-vx / v, -vy / v];
    else if (kind === 'out') d = [x / r, y / r];
    else d = [-x / r, -y / r];
    s.s = [x, y, vx + d[0] * dv, vy + d[1] * dv];
    s.dv += dvStep;
    s.log.unshift(`t=${(s.t / 60).toFixed(1)} min · ${{ pro: 'prograde', retro: 'retrógrado', out: 'radial +', in: 'radial −' }[kind]} ${dvStep} m/s`);
    s.log = s.log.slice(0, 6);
  };

  const check = () => {
    const s = st.current;
    const el = elements2D(s.s);
    if (mode === 'escape' && el.energy >= 0 && !s.done) {
      s.done = true;
      const r = s.dv / IDEAL_ESC;
      report({ stars: r <= 1.03 ? 3 : r <= 1.2 ? 2 : 1, detail: `Δv ${(s.dv / 1000).toFixed(2)} km/s (ideal ${(IDEAL_ESC / 1000).toFixed(2)})` });
    }
    if (mode === 'hohmann' && !s.done && el.e < 0.015 && Math.abs(el.a - R_TARGET) < 400) {
      s.done = true;
      const r = s.dv / IDEAL_HOH;
      report({ stars: r <= 1.03 ? 3 : r <= 1.15 ? 2 : 1, detail: `Δv ${(s.dv / 1000).toFixed(2)} km/s (Hohmann ${(IDEAL_HOH / 1000).toFixed(2)})` });
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current;
    // teclado
    const k = keys.current;
    const now = performance.now();
    if (now - lastKey.current > 250) {
      const map: Record<string, 'pro' | 'retro' | 'out' | 'in'> = { arrowup: 'pro', arrowdown: 'retro', arrowright: 'out', arrowleft: 'in' };
      for (const key of Object.keys(map))
        if (k.has(key)) {
          burn(map[key]);
          lastKey.current = now;
        }
    }
    if (!paused && !s.crashed) {
      let simDt = dt * warp;
      const f = twoBody2DFn;
      while (simDt > 0) {
        const hstep = Math.min(simDt, 10);
        s.s = rk4(f, s.t, s.s, hstep);
        s.t += hstep;
        simDt -= hstep;
      }
      if (Math.hypot(s.s[0], s.s[1]) < R_EARTH) s.crashed = true;
      if (s.trail.length === 0 || Math.hypot(s.s[0] - s.trail[s.trail.length - 1][0], s.s[1] - s.trail[s.trail.length - 1][1]) > 150) {
        s.trail.push([s.s[0], s.s[1]]);
        if (s.trail.length > 1500) s.trail.shift();
      }
      check();
    }
    const el = elements2D(s.s);
    const r = Math.hypot(s.s[0], s.s[1]);
    const viewR = Math.max(R_EARTH * 2.2, Math.min(70000, Math.max(mode === 'hohmann' ? R_TARGET * 1.15 : 0, Number.isFinite(el.ra) ? el.ra * 1.1 : r * 1.6, r * 1.15)));
    const S = Math.min(w, h) / 2 / viewR;
    const cx = w / 2;
    const cy = h / 2;
    const P = (x: number, y: number): [number, number] => [cx + x * S, cy - y * S];
    // Tierra
    const grd = ctx.createRadialGradient(cx - R_EARTH * S * 0.3, cy - R_EARTH * S * 0.3, 1, cx, cy, R_EARTH * S);
    grd.addColorStop(0, '#2563eb');
    grd.addColorStop(1, '#0c1e4a');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(cx, cy, R_EARTH * S, 0, Math.PI * 2);
    ctx.fill();
    if (mode === 'hohmann') {
      ctx.strokeStyle = 'rgba(163,230,53,0.6)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, R_TARGET * S, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      label(ctx, 'órbita objetivo (20 000 km)', cx + R_TARGET * S * 0.72, cy - R_TARGET * S * 0.72, COLORS.lime, 11);
    }
    // Órbita osculadora predicha
    if (el.e < 1) {
      const b = el.a * Math.sqrt(1 - el.e * el.e);
      const c = el.a * el.e;
      ctx.strokeStyle = 'rgba(56,189,248,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const [ex, ey] = P(-c * Math.cos(el.omega), -c * Math.sin(el.omega));
      ctx.ellipse(ex, ey, el.a * S, b * S, -el.omega, 0, Math.PI * 2);
      ctx.stroke();
      const [px, py] = P(el.rp * Math.cos(el.omega), el.rp * Math.sin(el.omega));
      const [ax, ay] = P(-el.ra * Math.cos(el.omega), -el.ra * Math.sin(el.omega));
      ctx.fillStyle = COLORS.amber;
      ctx.fillRect(px - 3, py - 3, 6, 6);
      ctx.fillRect(ax - 3, ay - 3, 6, 6);
      label(ctx, 'Pe', px + 5, py - 5, COLORS.amber, 11);
      label(ctx, 'Ap', ax + 5, ay - 5, COLORS.amber, 11);
    }
    ctx.strokeStyle = 'rgba(248,250,252,0.35)';
    ctx.beginPath();
    s.trail.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
    ctx.stroke();
    const [sx, sy] = P(s.s[0], s.s[1]);
    const v = Math.hypot(s.s[2], s.s[3]);
    ctx.strokeStyle = COLORS.lime;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (s.s[2] / v) * 30, sy - (s.s[3] / v) * 30);
    ctx.stroke();
    ctx.fillStyle = s.crashed ? COLORS.rose : COLORS.white;
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, `t = ${(s.t / 60).toFixed(1)} min  ·  x${warp}`, 10, 18, COLORS.dim, 11);
    if (s.crashed) label(ctx, 'Reentrada: has chocado con la atmósfera', w / 2, 40, COLORS.rose, 16, 'center');
    if (s.done) label(ctx, '¡Objetivo cumplido!', w / 2, 40, COLORS.lime, 18, 'center');
  };

  const s = st.current;
  const el = elements2D(s.s);
  const r = Math.hypot(s.s[0], s.s[1]);
  const v = Math.hypot(s.s[2], s.s[3]);
  const hohm = hohmann(R0, R_TARGET);
  const tA = timeToApsides(s.s);
  return (
    <SimShell
      goal={
        mode === 'escape' ? (
          <>
            Escapa de la Tierra (energía específica ≥ 0) gastando el <b>mínimo Δv</b>. ¿Qué dirección de impulso es la más eficiente? ★★★ si Δv ≤ 1,03 × ideal.
          </>
        ) : mode === 'hohmann' ? (
          <>
            Pasa de la órbita circular de 400 km a la circular de 20 000 km de altitud (e &lt; 0,015, |a − a_obj| &lt; 400 km). ★★★ si gastas ≤ 1,03 × el Δv de
            Hohmann. Pista: el segundo impulso se da en el apoapsis.
          </>
        ) : (
          <>Caja de arena: prueba impulsos y observa cómo cambian a, e, periapsis y apoapsis. Teclas ↑ prograde, ↓ retrógrado, → radial +, ← radial −.</>
        )
      }
      status={mode === 'free' ? undefined : badge}
      side={
        <>
          <div className="grid grid-cols-2 gap-2">
            <Btn variant="primary" onClick={() => burn('pro')}>
              ↑ Prograde
            </Btn>
            <Btn onClick={() => burn('retro')}>↓ Retrógrado</Btn>
            <Btn onClick={() => burn('out')}>→ Radial +</Btn>
            <Btn onClick={() => burn('in')}>← Radial −</Btn>
          </div>
          <div className="flex gap-1 flex-wrap">
            {[10, 50, 100, 500, 1000].map((d) => (
              <Btn key={d} variant={dvStep === d ? 'primary' : 'ghost'} onClick={() => setDvStep(d)}>
                {d}
              </Btn>
            ))}
            <span className="text-xs text-slate-400 self-center">m/s</span>
          </div>
          <Slider label="Aceleración del tiempo" value={warp} min={1} max={1500} step={1} digits={0} unit="x" onChange={setWarp} />
          <div className="flex gap-2">
            <Btn onClick={() => setPaused(!paused)}>{paused ? '▶ Seguir' : '⏸ Pausa'}</Btn>
            <Btn onClick={reset}>Reiniciar</Btn>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Altitud" v={`${(r - R_EARTH).toFixed(0)} km`} />
            <Stat k="Velocidad" v={`${v.toFixed(3)} km/s`} />
            <Stat k="a" v={el.e < 1 ? `${el.a.toFixed(0)} km` : 'hiperbólica'} />
            <Stat k="e" v={el.e.toFixed(4)} />
            <Stat k="Alt. periapsis" v={`${(el.rp - R_EARTH).toFixed(0)} km`} good={el.rp > R_EARTH + 100} />
            <Stat k="Alt. apoapsis" v={Number.isFinite(el.ra) ? `${(el.ra - R_EARTH).toFixed(0)} km` : '∞'} />
            <Stat k="Periodo" v={Number.isFinite(el.period) ? `${(el.period / 60).toFixed(1)} min` : '—'} />
            <Stat k="ε = v²/2 − μ/r" v={`${el.energy.toFixed(2)} km²/s²`} good={mode === 'escape' ? el.energy >= 0 : null} />
            <Stat k="Δv gastado" v={`${(s.dv / 1000).toFixed(3)} km/s`} />
            {mode === 'hohmann' && <Stat k="Δv Hohmann" v={`${hohm.dv1.toFixed(3)} + ${hohm.dv2.toFixed(3)}`} />}
            {tA && <Stat k="Tiempo a Pe" v={`${(tA.toPe / 60).toFixed(1)} min`} />}
            {tA && <Stat k="Tiempo a Ap" v={`${(tA.toAp / 60).toFixed(1)} min`} />}
          </div>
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
      <SimCanvas draw={draw} height={460} />
    </SimShell>
  );
}
