// Perturbación J2: precesión del nodo y del periapsis; búsqueda de órbitas sol-síncronas.
import { useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { DEG, V3 } from '../lib/math';
import { MU_EARTH, R_EARTH, perifocalToInertial } from '../lib/orbital';

export const J2 = 1.08263e-3;
export const SUN_RATE = 360 / 365.2422; // °/día

/** Tasas seculares por J2 en °/día (órbita de excentricidad e). */
export function j2Rates(altKm: number, iDeg: number, e = 0) {
  const a = R_EARTH + altKm;
  const n = Math.sqrt(MU_EARTH / a ** 3);
  const p = a * (1 - e * e);
  const k = 1.5 * n * J2 * (R_EARTH / p) ** 2;
  const c = Math.cos(iDeg * DEG);
  const raan = -k * c;
  const argp = 0.5 * k * (5 * c * c - 1);
  const toDay = (x: number) => (x * 86400) / DEG;
  return { raan: toDay(raan), argp: toDay(argp), period: (2 * Math.PI) / n };
}

/** Inclinación sol-síncrona para una altitud (°), o null si no existe. */
export function sunSyncInc(altKm: number) {
  const k = -j2Rates(altKm, 0).raan; // tasa con cos i = 1, en valor absoluto
  const c = -SUN_RATE / k;
  return Math.abs(c) <= 1 ? Math.acos(c) / DEG : null;
}

const TASKS = [500, 700, 1000];

export default function J2Sim({ onResult }: SimProps) {
  const [alt, setAlt] = useState(TASKS[0]);
  const [inc, setInc] = useState(51.6);
  const [daysPerSec, setDps] = useState(20);
  const [hit, setHit] = useState(0);
  const { report, badge } = useResult(onResult);
  const sim = useRef({ day: 0 });
  const view = useRef({ az: -0.5, el: 0.5, drag: false, lx: 0, ly: 0 });
  const rates = j2Rates(alt, inc);
  const task = TASKS[Math.min(hit, 2)];
  const ok = Math.abs(alt - task) < 1 && Math.abs(rates.raan - SUN_RATE) < 0.02;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = sim.current;
    s.day = (s.day + dt * daysPerSec) % 365.25;
    const v = view.current;
    const R = 2.2;
    const S = Math.min(w * 0.6, h) / 2 / (R * 1.25);
    const cx = w * 0.32;
    const cy = h / 2;
    const proj = (p: V3): [number, number] => {
      const u = -Math.sin(v.az) * p[0] + Math.cos(v.az) * p[1];
      const d = Math.cos(v.az) * p[0] + Math.sin(v.az) * p[1];
      return [cx + u * S, cy - (Math.cos(v.el) * p[2] - Math.sin(v.el) * d) * S];
    };
    // ecuador
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.beginPath();
    for (let k = 0; k <= 64; k++) {
      const t = (k / 64) * 2 * Math.PI;
      const q = proj([R * 1.15 * Math.cos(t), R * 1.15 * Math.sin(t), 0]);
      if (k) ctx.lineTo(...q);
      else ctx.moveTo(...q);
    }
    ctx.stroke();
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(cx, cy, S, 0, Math.PI * 2);
    ctx.fill();
    // Sol
    const sunA = s.day * SUN_RATE * DEG;
    const sp = proj([Math.cos(sunA) * R * 1.2, Math.sin(sunA) * R * 1.2, 0]);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(sp[0], sp[1], 9, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, 'Sol', sp[0] + 10, sp[1], '#facc15', 11);
    const orbit = (raan: number, col: string, dash: number[]) => {
      ctx.strokeStyle = col;
      ctx.setLineDash(dash);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k <= 90; k++) {
        const t = (k / 90) * 2 * Math.PI;
        const q = proj(perifocalToInertial([R * Math.cos(t), R * Math.sin(t), 0], inc * DEG, raan, 0));
        if (k) ctx.lineTo(...q);
        else ctx.moveTo(...q);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    };
    const raan0 = 0;
    const raanNow = raan0 + rates.raan * s.day * DEG;
    orbit(raan0 + SUN_RATE * s.day * DEG, 'rgba(250,204,21,0.35)', [5, 5]);
    orbit(raanNow, COLORS.sky, []);
    // nodo
    const nd = proj([Math.cos(raanNow) * R, Math.sin(raanNow) * R, 0]);
    ctx.fillStyle = COLORS.violet;
    ctx.beginPath();
    ctx.arc(nd[0], nd[1], 4, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, `día ${s.day.toFixed(0)} · azul = tu órbita · amarillo = plano que seguiría al Sol`, 10, 18, COLORS.text, 11);
    // reloj de hora solar local del nodo
    const lt = (((raanNow - sunA) / DEG / 15 + 12) % 24 + 24) % 24;
    const bx = w * 0.68;
    label(ctx, 'Hora solar local del nodo ascendente', bx, 40, COLORS.dim, 11);
    label(ctx, `${Math.floor(lt).toString().padStart(2, '0')}:${Math.floor((lt % 1) * 60).toString().padStart(2, '0')}`, bx, 90, COLORS.white, 40);
    label(ctx, 'en una sol-síncrona apenas se mueve', bx, 115, COLORS.dim, 11);
    label(ctx, 'arrastra para girar', 10, h - 10, COLORS.dim, 11);
  };

  const onPointer = (e: { x: number; y: number; type: string }) => {
    const v = view.current;
    if (e.type === 'down') Object.assign(v, { drag: true, lx: e.x, ly: e.y });
    else if (e.type === 'move' && v.drag) {
      v.az -= (e.x - v.lx) * 0.01;
      v.el = Math.max(-1.4, Math.min(1.4, v.el + (e.y - v.ly) * 0.01));
      v.lx = e.x;
      v.ly = e.y;
    } else if (e.type === 'up') v.drag = false;
  };

  return (
    <SimShell
      goal={
        <>
          El achatamiento de la Tierra (J2) hace girar el plano orbital. Encuentra la <b>inclinación sol-síncrona</b> (Ω̇ = +0,9856 °/día, ±0,02) para la
          altitud del reto: {task} km. Reto {Math.min(hit + 1, 3)}/3.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Altitud" value={alt} min={300} max={1500} step={1} digits={0} unit="km" onChange={setAlt} />
          <Slider label="Inclinación" value={inc} min={0} max={180} step={0.05} digits={2} unit="°" onChange={setInc} />
          <Slider label="Días por segundo" value={daysPerSec} min={1} max={60} step={1} digits={0} onChange={setDps} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Ω̇ (nodo)" v={`${rates.raan.toFixed(3)} °/día`} good={Math.abs(rates.raan - SUN_RATE) < 0.02} />
            <Stat k="ω̇ (periapsis)" v={`${rates.argp.toFixed(3)} °/día`} />
            <Stat k="Objetivo" v={`${SUN_RATE.toFixed(4)} °/día`} />
            <Stat k="Periodo" v={`${(rates.period / 60).toFixed(1)} min`} />
          </div>
          <p className="text-[11px] text-slate-500">Prueba también i = 63,4°: ¿qué le pasa a ω̇? (inclinación crítica de Molniya)</p>
          <Btn
            variant="success"
            disabled={!ok || hit >= 3}
            onClick={() => {
              const n = hit + 1;
              setHit(n);
              if (n < 3) setAlt(TASKS[n]);
              report({ stars: Math.min(3, n), detail: `${n}/3 sol-síncronas` });
            }}
          >
            {hit >= 3 ? '¡Completado!' : 'Validar'}
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={430} onPointer={onPointer} />
    </SimShell>
  );
}
