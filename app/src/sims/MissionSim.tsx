// Proyecto final: planificar una misión RPO completa (puntos de espera, tiempos, seguridad pasiva, Δv y Monte Carlo).
import { useMemo, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { CWState, cwPropagate, cwTwoImpulse } from '../lib/orbital';
import { rng } from '../lib/math';
import { N_LEO, P_LEO } from './CwSim';

export const WAYPOINTS: { name: string; y: number }[] = [
  { name: 'S0', y: -8000 },
  { name: 'S1', y: -3000 },
  { name: 'S2', y: -1000 },
  { name: 'S3', y: -250 },
];
export const KOZ = 200;
export const MAX_HOURS = 10;
const SAFE_MIN = 100; // m de distancia mínima en la deriva libre de 1 órbita

export interface Plan {
  T: number[]; // tiempo de cada tramo en órbitas (3 tramos)
  vFinal: number; // velocidad de la aproximación final por V-bar [m/s]
}

export function evalPlan(plan: Plan) {
  const legs = [];
  let totalDv = 0;
  let totalT = 0;
  const path: [number, number][] = [];
  let allSafe = true;
  for (let i = 0; i < 3; i++) {
    const a = WAYPOINTS[i].y;
    const b = WAYPOINTS[i + 1].y;
    const T = plan.T[i] * P_LEO;
    const g = cwTwoImpulse([0, a], [0, 0], [0, b], T, N_LEO);
    if (!g) {
      legs.push({ ok: false, dv: Infinity, minFree: 0, enterKoz: false });
      allSafe = false;
      continue;
    }
    let minFree = Infinity;
    let enterKoz = false;
    for (let k = 0; k <= 60; k++) {
      const s = cwPropagate({ x: 0, y: a, z: 0, vx: g.v0p[0], vy: g.v0p[1], vz: 0 }, N_LEO, (k / 60) * T);
      path.push([s.y, s.x]);
      if (Math.hypot(s.x, s.y) < KOZ) enterKoz = true;
      // seguridad pasiva: si falla el motor aquí, deriva libre durante una órbita
      for (let j = 0; j <= 40; j += 2) {
        const f = cwPropagate(s, N_LEO, (j / 40) * P_LEO);
        minFree = Math.min(minFree, Math.hypot(f.x, f.y));
      }
    }
    const dv = g.total;
    const safe = minFree > SAFE_MIN && !enterKoz;
    if (!safe) allSafe = false;
    legs.push({ ok: safe, dv, minFree, enterKoz });
    totalDv += dv;
    totalT += T;
  }
  // aproximación final por V-bar desde S3 a velocidad constante: arrancar, frenar y compensar Coriolis (aₓ = 2n·v)
  const dist = Math.abs(WAYPOINTS[3].y);
  const tFinal = dist / plan.vFinal;
  const dvFinal = 2 * plan.vFinal + 2 * N_LEO * plan.vFinal * tFinal;
  totalDv += dvFinal;
  totalT += tFinal;
  return { legs, totalDv, totalHours: totalT / 3600, path, allSafe, dvFinal, tFinal, contactOk: plan.vFinal <= 0.1 };
}

/** Monte Carlo de los tres tramos con errores de ejecución (3 %, 1°), navegación (2 m, 1 mm/s) y corrección al 70 %. */
export function missionMC(plan: Plan, cases = 200, seed = 3) {
  const R = rng(seed);
  let ok = 0;
  for (let c = 0; c < cases; c++) {
    let s: CWState = { x: 0, y: WAYPOINTS[0].y, z: 0, vx: 0, vy: 0, vz: 0 };
    let good = true;
    for (let i = 0; i < 3 && good; i++) {
      const target: [number, number] = [0, WAYPOINTS[i + 1].y];
      const T = plan.T[i] * P_LEO;
      const est = () => [s.x + 2 * R.gauss(), s.y + 2 * R.gauss(), s.vx + 0.001 * R.gauss(), s.vy + 0.001 * R.gauss()];
      const exec = (dv: [number, number]) => {
        const k = 1 + 0.03 * R.gauss();
        const a = (Math.PI / 180) * R.gauss();
        return [k * (Math.cos(a) * dv[0] - Math.sin(a) * dv[1]), k * (Math.sin(a) * dv[0] + Math.cos(a) * dv[1])];
      };
      for (const [frac, rem] of [
        [0, T],
        [0.7, 0.3 * T],
      ] as const) {
        if (frac > 0) s = cwPropagate(s, N_LEO, 0.7 * T);
        const e = est();
        const g = cwTwoImpulse([e[0], e[1]], [e[2], e[3]], target, rem, N_LEO);
        if (!g) {
          good = false;
          break;
        }
        const d = exec(g.dv1);
        s = { ...s, vx: s.vx + d[0], vy: s.vy + d[1] };
      }
      s = cwPropagate(s, N_LEO, 0.3 * T);
      const e = est();
      const d = exec([-e[2], -e[3]]);
      s = { ...s, vx: s.vx + d[0], vy: s.vy + d[1] };
      const tol = Math.max(10, 0.02 * Math.abs(target[1]));
      if (Math.hypot(s.x - target[0], s.y - target[1]) > tol) good = false;
    }
    if (good) ok++;
  }
  return ok / cases;
}

export function missionStars(r: ReturnType<typeof evalPlan>, mc: number | null) {
  if (!r.allSafe || r.totalHours > MAX_HOURS || !r.contactOk) return 0;
  if (mc !== null && mc >= 0.95 && r.totalDv <= 3.0) return 3;
  if (r.totalDv <= 4.0) return 2;
  return 1;
}

export default function MissionSim({ onResult }: SimProps) {
  const [plan, setPlan] = useState<Plan>({ T: [0.4, 0.4, 0.4], vFinal: 0.05 });
  const [mc, setMc] = useState<number | null>(null);
  const { report, badge } = useResult(onResult);
  const r = useMemo(() => evalPlan(plan), [plan]);
  const setT = (i: number) => (v: number) => {
    setMc(null);
    setPlan((p) => ({ ...p, T: p.T.map((x, k) => (k === i ? v : x)) }));
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const S = (w - 40) / 8800;
    const cx = w - 30;
    const cy = h * 0.45;
    const maxX = Math.max(50, ...r.path.map(([, x]) => Math.abs(x)));
    const SX = Math.min(S * 3, (h * 0.38) / maxX); // eje radial exagerado, pero siempre dentro del lienzo
    const P = (y: number, x: number): [number, number] => [cx + y * S, cy - x * SX];
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();
    ctx.strokeStyle = COLORS.sky;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    r.path.forEach(([y, x], i) => (i ? ctx.lineTo(...P(y, x)) : ctx.moveTo(...P(y, x))));
    ctx.stroke();
    ctx.lineWidth = 1;
    WAYPOINTS.forEach((wp) => {
      const p = P(wp.y, 0);
      ctx.fillStyle = COLORS.lime;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
      ctx.fill();
      label(ctx, wp.name, p[0] - 8, p[1] + 16, COLORS.lime, 11);
    });
    const o = P(0, 0);
    ctx.fillStyle = COLORS.amber;
    ctx.fillRect(o[0] - 4, o[1] - 4, 8, 8);
    ctx.strokeStyle = 'rgba(251,113,133,0.5)';
    ctx.beginPath();
    ctx.ellipse(o[0], o[1], KOZ * S, KOZ * SX, 0, 0, Math.PI * 2);
    ctx.stroke();
    label(ctx, `V-bar → (eje R exagerado ×${(SX / S).toFixed(1)} para que se vea la forma)`, 10, 18, COLORS.dim, 11);
    // cronograma
    const ty = h - 40;
    let acc = 0;
    const total = r.totalHours;
    const X = (hh: number) => 10 + (hh / Math.max(total, MAX_HOURS)) * (w - 20);
    ctx.fillStyle = 'rgba(251,113,133,0.4)';
    ctx.fillRect(X(MAX_HOURS), ty - 6, 2, 26);
    plan.T.forEach((t, i) => {
      const hh = (t * P_LEO) / 3600;
      ctx.fillStyle = r.legs[i]?.ok ? 'rgba(56,189,248,0.6)' : 'rgba(251,113,133,0.7)';
      ctx.fillRect(X(acc), ty, X(acc + hh) - X(acc) - 1, 14);
      label(ctx, `${WAYPOINTS[i].name}→${WAYPOINTS[i + 1].name}`, X(acc) + 3, ty + 11, COLORS.white, 10);
      acc += hh;
    });
    ctx.fillStyle = 'rgba(163,230,53,0.6)';
    ctx.fillRect(X(acc), ty, X(acc + r.tFinal / 3600) - X(acc), 14);
    label(ctx, `cronograma: ${total.toFixed(1)} h (límite ${MAX_HOURS} h)`, 10, ty - 10, total <= MAX_HOURS ? COLORS.text : COLORS.rose, 11);
  };

  const stars = missionStars(r, mc);
  return (
    <SimShell
      goal={
        <>
          <b>Proyecto final.</b> Planifica el rendezvous desde 8 km: tres tramos de 2 impulsos entre los puntos de espera (S0→S1→S2→S3) y la aproximación
          final por V-bar. Requisitos: <b>seguridad pasiva</b> en cada tramo (si falla el motor, deriva libre a &gt; {SAFE_MIN} m), no entrar en la KOZ de {KOZ} m
          salvo por la aproximación final, contacto ≤ 10 cm/s y ≤ {MAX_HOURS} h. ★★ Δv ≤ 4 m/s · ★★★ Δv ≤ 3 m/s y Monte Carlo ≥ 95 %.
        </>
      }
      status={badge}
      side={
        <>
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1">
              <Slider label={`Tramo ${WAYPOINTS[i].name}→${WAYPOINTS[i + 1].name} (órbitas)`} value={plan.T[i]} min={0.1} max={1.5} step={0.01} onChange={setT(i)} />
              <div className={`text-[11px] font-mono ${r.legs[i].ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                Δv {Number.isFinite(r.legs[i].dv) ? r.legs[i].dv.toFixed(3) : '∞'} m/s · deriva libre mín. {Number.isFinite(r.legs[i].minFree) ? r.legs[i].minFree.toFixed(0) : '—'} m
                {r.legs[i].enterKoz ? ' · ¡entra en la KOZ!' : ''}
              </div>
            </div>
          ))}
          <Slider label="Velocidad de la aproximación final" value={plan.vFinal * 100} min={1} max={20} step={0.5} digits={1} unit="cm/s" onChange={(v) => setPlan({ ...plan, vFinal: v / 100 })} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Δv total" v={`${r.totalDv.toFixed(2)} m/s`} good={r.totalDv <= 3} />
            <Stat k="Duración" v={`${r.totalHours.toFixed(1)} h`} good={r.totalHours <= MAX_HOURS} />
            <Stat k="Δv final (V-bar)" v={`${r.dvFinal.toFixed(3)} m/s`} />
            <Stat k="Monte Carlo" v={mc === null ? '—' : `${(mc * 100).toFixed(1)} %`} good={mc !== null ? mc >= 0.95 : null} />
          </div>
          <div className="flex gap-2">
            <Btn onClick={() => setMc(missionMC(plan))}>Validar con Monte Carlo</Btn>
            <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `Δv ${r.totalDv.toFixed(2)} m/s en ${r.totalHours.toFixed(1)} h` })}>
              Entregar plan
            </Btn>
          </div>
          <p className="text-[11px] text-slate-500">
            La aproximación por V-bar a velocidad constante exige empuje radial continuo 2n·v (Coriolis): su Δv no depende de la velocidad, solo de la
            distancia.
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={430} />
    </SimShell>
  );
}
