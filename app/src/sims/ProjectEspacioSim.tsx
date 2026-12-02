// Proyecto de espacio: diseñar un satélite de observación (órbita SSO, maniobras, propelente y actitud) con requisitos y límite de masa.
import { useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { DEG, V3 } from '../lib/math';
import { MU_EARTH, R_EARTH, perifocalToInertial } from '../lib/orbital';
import { j2Rates, SUN_RATE } from './J2Sim';

export const WHEELS = [
  { name: 'Micro (5 mN·m)', tau: 0.005, mass: 0.8 },
  { name: 'Pequeña (10 mN·m)', tau: 0.01, mass: 1.2 },
  { name: 'Media (20 mN·m)', tau: 0.02, mass: 2.0 },
  { name: 'Grande (50 mN·m)', tau: 0.05, mass: 4.5 },
];
const DRY = 150; // kg de plataforma + cámara
const ISP = 220;
const G0 = 9.80665;
const PARK = 250; // km, órbita de aparcamiento del lanzador
const J_SAT = 8; // kg·m²
const MAX_MASS = 200;

export interface SatDesign {
  alt: number;
  inc: number;
  wheel: number;
  prop: number; // kg de propelente cargado
}

export function evalDesign(d: SatDesign) {
  const r1 = R_EARTH + PARK;
  const r2 = R_EARTH + d.alt;
  const at = (r1 + r2) / 2;
  const dvUp = (Math.sqrt(MU_EARTH * (2 / r1 - 1 / at)) - Math.sqrt(MU_EARTH / r1) + Math.sqrt(MU_EARTH / r2) - Math.sqrt(MU_EARTH * (2 / r2 - 1 / at))) * 1000;
  // reentrada al final de la vida: bajar el perigeo a 100 km con un impulso
  const rp = R_EARTH + 100;
  const ad = (r2 + rp) / 2;
  const dvDeorbit = (Math.sqrt(MU_EARTH / r2) - Math.sqrt(MU_EARTH * (2 / r2 - 1 / ad))) * 1000;
  const dv = dvUp + dvDeorbit;
  const wheel = WHEELS[d.wheel];
  const dryTotal = DRY + wheel.mass + 0.1 * d.prop; // el depósito pesa un 10 % del propelente
  const propNeeded = dryTotal * (Math.exp(dv / (ISP * G0)) - 1);
  const mass = dryTotal + d.prop;
  const raan = j2Rates(d.alt, d.inc).raan;
  const resolution = 0.5 * (d.alt / 500);
  const lifetime = 0.5 * Math.exp((d.alt - 350) / 75);
  const slew30 = 2 * Math.sqrt(((30 * DEG) * J_SAT) / wheel.tau);
  const req = [
    { name: 'Sol-síncrona (Ω̇ = 0,9856 ± 0,02 °/día)', ok: Math.abs(raan - SUN_RATE) < 0.02, val: `${raan.toFixed(3)} °/día` },
    { name: 'Resolución ≤ 0,8 m', ok: resolution <= 0.8, val: `${resolution.toFixed(2)} m` },
    { name: 'Vida útil (resistencia del aire) ≥ 5 años', ok: lifetime >= 5, val: `${lifetime.toFixed(1)} años` },
    { name: 'Giro de 30° en ≤ 45 s para apuntar', ok: slew30 <= 45, val: `${slew30.toFixed(0)} s` },
    { name: 'Propelente ≥ necesario + 10 % de margen', ok: d.prop >= propNeeded * 1.1, val: `${d.prop.toFixed(1)} / ${(propNeeded * 1.1).toFixed(1)} kg` },
    { name: `Masa total ≤ ${MAX_MASS} kg (lanzador)`, ok: mass <= MAX_MASS, val: `${mass.toFixed(1)} kg` },
  ];
  return { dvUp, dvDeorbit, dv, propNeeded, mass, raan, resolution, lifetime, slew30, req, allOk: req.every((x) => x.ok) };
}

export function espacioStars(e: ReturnType<typeof evalDesign>) {
  if (!e.allOk) return 0;
  if (e.mass <= 185 && e.slew30 <= 35) return 3;
  if (e.mass <= 192) return 2;
  return 1;
}

export default function ProjectEspacioSim({ onResult }: SimProps) {
  const [d, setD] = useState<SatDesign>({ alt: 700, inc: 90, wheel: 0, prop: 20 });
  const { report, badge } = useResult(onResult);
  const e = evalDesign(d);
  const stars = espacioStars(e);
  const view = useRef({ az: -0.6, el: 0.45, day: 0 });
  const set = <K extends keyof SatDesign>(k: K) => (v: SatDesign[K]) => setD((q) => ({ ...q, [k]: v }));

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const v = view.current;
    v.day = (v.day + dt * 30) % 365.25;
    const R = 1.6;
    const S = Math.min(w * 0.55, h) / 2 / (R * 1.3);
    const cx = w * 0.3;
    const cy = h / 2;
    const proj = (p: V3): [number, number] => {
      const u = -Math.sin(v.az) * p[0] + Math.cos(v.az) * p[1];
      const dd = Math.cos(v.az) * p[0] + Math.sin(v.az) * p[1];
      return [cx + u * S, cy - (Math.cos(v.el) * p[2] - Math.sin(v.el) * dd) * S];
    };
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(cx, cy, S, 0, Math.PI * 2);
    ctx.fill();
    const sunA = v.day * SUN_RATE * DEG;
    const sp = proj([Math.cos(sunA) * R * 1.2, Math.sin(sunA) * R * 1.2, 0]);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(sp[0], sp[1], 8, 0, Math.PI * 2);
    ctx.fill();
    const raanNow = e.raan * v.day * DEG;
    ctx.strokeStyle = COLORS.sky;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k <= 90; k++) {
      const t = (k / 90) * Math.PI * 2;
      const q = proj(perifocalToInertial([R * Math.cos(t), R * Math.sin(t), 0], d.inc * DEG, raanNow, 0));
      if (k) ctx.lineTo(...q);
      else ctx.moveTo(...q);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    const lt = (((raanNow - sunA) / DEG / 15 + 12) % 24 + 24) % 24;
    label(ctx, `día ${v.day.toFixed(0)} · hora solar del nodo ${Math.floor(lt)}:${String(Math.floor((lt % 1) * 60)).padStart(2, '0')}`, 10, 18, COLORS.text, 11);
    // tabla de requisitos
    const x0 = w * 0.58;
    label(ctx, 'Requisitos', x0, 24, COLORS.white, 14);
    e.req.forEach((r, i) => {
      const y = 50 + i * 30;
      label(ctx, r.ok ? '✓' : '✗', x0, y, r.ok ? COLORS.lime : COLORS.rose, 14);
      label(ctx, r.name, x0 + 18, y, COLORS.text, 11);
      label(ctx, r.val, x0 + 18, y + 13, r.ok ? COLORS.lime : COLORS.rose, 11);
    });
    label(ctx, `Δv: subida ${e.dvUp.toFixed(0)} + reentrada ${e.dvDeorbit.toFixed(0)} = ${e.dv.toFixed(0)} m/s`, x0, 50 + e.req.length * 30 + 10, COLORS.dim, 11);
  };

  return (
    <SimShell
      goal={
        <>
          <b>Proyecto de espacio.</b> Diseña un satélite de observación: el lanzador lo deja en una órbita circular de {PARK} km y él sube solo con su motor (Isp{' '}
          {ISP} s) hasta su órbita, y al final de la misión se desorbita. Todos los requisitos en verde. ★★ masa ≤ 192 kg · ★★★ masa ≤ 185 kg y giro de 30° en
          ≤ 35 s. Es un equilibrio: más alto da más vida útil, pero peor resolución y más propelente.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Altitud de la órbita" value={d.alt} min={400} max={900} step={5} digits={0} unit="km" onChange={set('alt')} />
          <Slider label="Inclinación" value={d.inc} min={90} max={105} step={0.05} digits={2} unit="°" onChange={set('inc')} />
          <div className="space-y-1">
            <div className="text-sm text-slate-300">Rueda de reacción</div>
            <div className="grid grid-cols-2 gap-1">
              {WHEELS.map((wh, i) => (
                <Btn key={i} variant={d.wheel === i ? 'primary' : 'default'} onClick={() => set('wheel')(i)}>
                  {wh.name} · {wh.mass} kg
                </Btn>
              ))}
            </div>
          </div>
          <Slider label="Propelente cargado" value={d.prop} min={0} max={60} step={0.5} digits={1} unit="kg" onChange={set('prop')} />
          <p className="text-[11px] text-slate-500">
            Modelos simplificados: resolución ∝ altitud; vida útil por resistencia del aire ≈ 0,5·e^((h−350)/75) años; depósito = 10 % del propelente; J del
            satélite = {J_SAT} kg·m².
          </p>
          <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `${d.alt} km, ${e.mass.toFixed(1)} kg, giro ${e.slew30.toFixed(0)} s` })}>
            Entregar diseño
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={430} />
    </SimShell>
  );
}
