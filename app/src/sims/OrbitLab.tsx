// Arenero orbital: varios satélites, impulsos programados, resistencia del aire y lectura de elementos.
import { useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, useTicker } from '../components/canvas';
import { SimProps, SimShell } from './SimShell';
import { MU_EARTH, R_EARTH, elements2D, rk4 } from './orbitHelpers';

const COLS = [COLORS.sky, COLORS.amber, COLORS.lime];
interface Burn {
  t: number; // s de simulación
  dir: 'pro' | 'retro' | 'out' | 'in';
  dv: number; // m/s
}
interface Sat {
  s: number[];
  trail: [number, number][];
  burns: Burn[];
  dvUsed: number;
  dead: boolean;
}

function newSat(alt: number, e: number, phase: number): Sat {
  const rp = R_EARTH + alt;
  const a = rp / (1 - e);
  const vp = Math.sqrt(MU_EARTH * (2 / rp - 1 / a));
  return { s: [rp * Math.cos(phase), rp * Math.sin(phase), -vp * Math.sin(phase), vp * Math.cos(phase)], trail: [], burns: [], dvUsed: 0, dead: false };
}

export default function OrbitLab(_: SimProps) {
  useTicker(200);
  const [sel, setSel] = useState(0);
  const [warp, setWarp] = useState(200);
  const [drag, setDrag] = useState(false);
  const [rho, setRho] = useState(1);
  const [dir, setDir] = useState<Burn['dir']>('pro');
  const [dv, setDv] = useState(100);
  const [inMin, setInMin] = useState(0);
  const [newAlt, setNewAlt] = useState(800);
  const [newE, setNewE] = useState(0);
  const [paused, setPaused] = useState(false);
  const st = useRef({ t: 0, sats: [newSat(400, 0, 0), newSat(400, 0, 0.3)] as Sat[] });

  const fire = (sat: Sat, b: Burn) => {
    const [x, y, vx, vy] = sat.s;
    const v = Math.hypot(vx, vy);
    const r = Math.hypot(x, y);
    const k = b.dv / 1000;
    const d = { pro: [vx / v, vy / v], retro: [-vx / v, -vy / v], out: [x / r, y / r], in: [-x / r, -y / r] }[b.dir];
    sat.s = [x, y, vx + d[0] * k, vy + d[1] * k];
    sat.dvUsed += b.dv;
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const S0 = st.current;
    if (!paused) {
      let rem = dt * warp;
      while (rem > 0) {
        const hstep = Math.min(rem, 10);
        for (const sat of S0.sats) {
          if (sat.dead) continue;
          const due = sat.burns.filter((b) => b.t <= S0.t + hstep);
          for (const b of due) fire(sat, b);
          sat.burns = sat.burns.filter((b) => b.t > S0.t + hstep);
          const f = (_t: number, s: number[]) => {
            const r = Math.hypot(s[0], s[1]);
            const g = -MU_EARTH / r ** 3;
            let ax = g * s[0];
            let ay = g * s[1];
            if (drag) {
              // densidad exponencial (escala 60 km desde 400 km) y coeficiente balístico típico de un cubesat
              const alt = r - R_EARTH;
              const dens = 3e-12 * 1000 * rho * Math.exp(-(alt - 400) / 60); // kg/m³ (×1000 para verlo en minutos)
              const vrel = Math.hypot(s[2], s[3]) * 1000;
              const a = 0.5 * dens * vrel * vrel * 0.01 / 1000; // km/s²
              const vn = Math.hypot(s[2], s[3]);
              ax -= (a * s[2]) / vn;
              ay -= (a * s[3]) / vn;
            }
            return [s[2], s[3], ax, ay];
          };
          sat.s = rk4(f, S0.t, sat.s, hstep);
          if (Math.hypot(sat.s[0], sat.s[1]) < R_EARTH + 80) sat.dead = true;
          const last = sat.trail[sat.trail.length - 1];
          if (!last || Math.hypot(sat.s[0] - last[0], sat.s[1] - last[1]) > 200) {
            sat.trail.push([sat.s[0], sat.s[1]]);
            if (sat.trail.length > 800) sat.trail.shift();
          }
        }
        S0.t += hstep;
        rem -= hstep;
      }
    }
    const maxR = Math.max(R_EARTH * 2, ...S0.sats.map((s) => {
      const el = elements2D(s.s);
      return Number.isFinite(el.ra) ? el.ra : Math.hypot(s.s[0], s.s[1]);
    })) * 1.1;
    const S = Math.min(w, h) / 2 / Math.min(maxR, 60000);
    const cx = w / 2;
    const cy = h / 2;
    const P = (x: number, y: number): [number, number] => [cx + x * S, cy - y * S];
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(cx, cy, R_EARTH * S, 0, Math.PI * 2);
    ctx.fill();
    S0.sats.forEach((sat, i) => {
      const col = COLS[i % 3];
      const el = elements2D(sat.s);
      if (el.e < 1 && !sat.dead) {
        const b = el.a * Math.sqrt(1 - el.e * el.e);
        ctx.strokeStyle = col + '88';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        const [ex, ey] = P(-el.a * el.e * Math.cos(el.omega), -el.a * el.e * Math.sin(el.omega));
        ctx.ellipse(ex, ey, el.a * S, b * S, -el.omega, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = col;
      ctx.beginPath();
      sat.trail.forEach(([x, y], k) => (k ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
      ctx.stroke();
      const [px, py] = P(sat.s[0], sat.s[1]);
      ctx.fillStyle = sat.dead ? COLORS.rose : col;
      ctx.beginPath();
      ctx.arc(px, py, i === sel ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      label(ctx, `${i + 1}${sat.dead ? ' (reentrada)' : ''}`, px + 8, py - 6, col, 12);
    });
    label(ctx, `t = ${(S0.t / 3600).toFixed(2)} h · x${warp}${drag ? ' · resistencia del aire activada' : ''}`, 10, 18, COLORS.dim, 11);
  };

  const S0 = st.current;
  const sat = S0.sats[sel];
  const el = sat ? elements2D(sat.s) : null;
  return (
    <SimShell
      goal={
        <>
          <b>Arenero orbital.</b> Varios satélites a la vez. Programa impulsos (ahora o dentro de X minutos), activa la resistencia del aire y mira cómo cambian
          las órbitas. Ideas: rendezvous a ojo entre el 1 y el 2; deja uno bajo con resistencia y mira cómo cae; haz una Hohmann programando los dos impulsos.
        </>
      }
      side={
        <>
          <div className="flex gap-1 flex-wrap">
            {S0.sats.map((_, i) => (
              <Btn key={i} variant={sel === i ? 'primary' : 'default'} onClick={() => setSel(i)}>
                <span style={{ color: COLS[i % 3] }}>●</span> Sat {i + 1}
              </Btn>
            ))}
          </div>
          {el && sat && (
            <div className="grid grid-cols-2 gap-2">
              <Stat k="Altitud" v={`${(Math.hypot(sat.s[0], sat.s[1]) - R_EARTH).toFixed(0)} km`} />
              <Stat k="a · e" v={`${el.e < 1 ? el.a.toFixed(0) : '∞'} km · ${el.e.toFixed(3)}`} />
              <Stat k="Alt. Pe / Ap" v={`${(el.rp - R_EARTH).toFixed(0)} / ${Number.isFinite(el.ra) ? (el.ra - R_EARTH).toFixed(0) : '∞'} km`} />
              <Stat k="Periodo" v={Number.isFinite(el.period) ? `${(el.period / 60).toFixed(1)} min` : '—'} />
              <Stat k="Δv gastado" v={`${sat.dvUsed.toFixed(0)} m/s`} />
              <Stat k="Impulsos programados" v={String(sat.burns.length)} />
            </div>
          )}
          <div className="text-xs uppercase tracking-wider text-slate-400">Programar impulso del sat {sel + 1}</div>
          <div className="grid grid-cols-4 gap-1">
            {(['pro', 'retro', 'out', 'in'] as const).map((d) => (
              <Btn key={d} variant={dir === d ? 'primary' : 'default'} onClick={() => setDir(d)}>
                {{ pro: 'Pro', retro: 'Retro', out: 'Rad+', in: 'Rad−' }[d]}
              </Btn>
            ))}
          </div>
          <Slider label="Δv" value={dv} min={1} max={3000} step={1} digits={0} unit="m/s" onChange={setDv} />
          <Slider label="Dentro de" value={inMin} min={0} max={300} step={1} digits={0} unit="min" onChange={setInMin} />
          <Btn variant="primary" onClick={() => sat && sat.burns.push({ t: S0.t + inMin * 60, dir, dv })}>
            Programar
          </Btn>
          <Slider label="Aceleración del tiempo" value={warp} min={1} max={2000} step={1} digits={0} unit="x" onChange={setWarp} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={drag} onChange={(e) => setDrag(e.target.checked)} /> Resistencia del aire
          </label>
          {drag && <p className="text-[11px] text-amber-200">Densidad exagerada ×1000: en la realidad este efecto tarda semanas o meses.</p>}
          {drag && <Slider label="Actividad solar (densidad)" value={rho} min={0.2} max={5} step={0.1} digits={1} unit="×" onChange={setRho} />}
          <div className="text-xs uppercase tracking-wider text-slate-400">Añadir satélite</div>
          <Slider label="Altitud del periapsis" value={newAlt} min={150} max={30000} step={10} digits={0} unit="km" onChange={setNewAlt} />
          <Slider label="Excentricidad" value={newE} min={0} max={0.8} step={0.01} onChange={setNewE} />
          <div className="flex gap-2">
            <Btn disabled={S0.sats.length >= 3} onClick={() => S0.sats.push(newSat(newAlt, newE, Math.random() * 6.28))}>
              Añadir
            </Btn>
            <Btn onClick={() => setPaused(!paused)}>{paused ? '▶ Seguir' : '⏸ Pausa'}</Btn>
            <Btn
              onClick={() => {
                st.current = { t: 0, sats: [newSat(400, 0, 0), newSat(400, 0, 0.3)] };
                setSel(0);
              }}
            >
              Reiniciar
            </Btn>
          </div>
        </>
      }
    >
      <SimCanvas draw={draw} height={480} />
    </SimShell>
  );
}
