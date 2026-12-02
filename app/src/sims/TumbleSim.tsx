// Acoplamiento a un objetivo que gira sin control (tumbling): sincronizar el movimiento con su puerto.
import { useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';

const A_MAX = 0.05; // m/s²
const SWEEP = 7; // radio barrido por los paneles del objetivo [m]
const PORT_R = 1.5; // distancia del puerto al centro

export interface TumbleParams {
  omegaDeg: number; // °/s del objetivo
  dSync: number; // distancia a la que empiezas a girar con él [m]
  vClose: number; // velocidad de cierre en el marco que gira [m/s]
}

export interface TumbleRun {
  path: [number, number][];
  portPath: number[];
  dv: number;
  result: 'ok' | 'choque' | 'contacto duro' | 'en curso' | 'inviable';
  contactV: number;
  maxAcc: number;
  t: number;
}

/** Simula toda la maniobra: espera alineada, sincroniza a dSync y cierra con perfil de velocidad en el marco giratorio. */
export function runTumble(p: TumbleParams, trace?: (m: string) => void): TumbleRun {
  const w = (p.omegaDeg * Math.PI) / 180;
  const dt = 0.05;
  // empiezas en reposo inercial sobre el eje x, a dSync del centro, esperando a que pase el eje del puerto
  let pos = [p.dSync, 0];
  let vel = [0, 0];
  let th = -0.6; // ángulo inicial del eje del puerto
  let t = 0;
  let synced = false;
  let locked = false; // ya girando al ritmo del puerto y alineado con él
  let phi = 0; // ángulo de la referencia (empieza donde estás)
  let phid = 0; // velocidad angular de la referencia
  let d = p.dSync;
  let dv = 0;
  let maxAcc = 0;
  const path: [number, number][] = [];
  const portPath: number[] = [];
  let result: TumbleRun['result'] = 'en curso';
  let contactV = 0;
  const alpha = (0.25 * A_MAX) / p.dSync; // aceleración angular asumible a esa distancia
  while (t < 900) {
    if (t > 400 && !locked) {
      result = 'inviable';
      break;
    }
    th += w * dt;
    if (!synced && Math.abs(Math.atan2(Math.sin(th), Math.cos(th))) < w * dt * 1.5) synced = true;
    let acc = [0, 0];
    if (synced) {
      // fase de sincronización: la referencia "persigue" al puerto con aceleración angular limitada
      const eth = Math.atan2(Math.sin(th - phi), Math.cos(th - phi));
      const phidd = Math.max(-alpha, Math.min(alpha, 0.05 * eth + 0.6 * (w - phid)));
      phid += phidd * dt;
      // la velocidad angular no puede pasar de lo que el empuje sostiene a esa distancia (ω²d ≤ 0,7·a_max)
      phid = Math.min(phid, Math.min(1.1 * w, Math.sqrt((0.6 * A_MAX) / d)));
      phi += phid * dt;
      if (!locked && Math.abs(eth) < 0.02 && Math.abs(w - phid) < 0.002) locked = true;
      // cierre solo cuando ya giras con el puerto
      const dRate = !locked ? 0 : d > 3 ? -p.vClose : -Math.min(p.vClose, 0.03);
      d = Math.max(PORT_R, d + dRate * dt);
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      const rRef = [d * c, d * s];
      const vRef = [dRate * c - phid * d * s, dRate * s + phid * d * c];
      const aRef = [-phid * phid * d * c - 2 * phid * dRate * s - phidd * d * s, -phid * phid * d * s + 2 * phid * dRate * c + phidd * d * c];
      // prioridad: primero la aceleración de referencia (centrípeta + angular); la corrección usa lo que sobra
      let corr = [1.2 * (rRef[0] - pos[0]) + 2.2 * (vRef[0] - vel[0]), 1.2 * (rRef[1] - pos[1]) + 2.2 * (vRef[1] - vel[1])];
      const ma = Math.hypot(aRef[0], aRef[1]);
      const ff = ma > A_MAX ? [(aRef[0] * A_MAX) / ma, (aRef[1] * A_MAX) / ma] : aRef;
      const room = Math.max(0, A_MAX - Math.min(ma, A_MAX));
      const mc = Math.hypot(corr[0], corr[1]);
      if (mc > room) corr = [(corr[0] * room) / mc, (corr[1] * room) / mc];
      acc = [ff[0] + corr[0], ff[1] + corr[1]];
      maxAcc = Math.max(maxAcc, ma + mc);
    } else {
      phi = Math.atan2(pos[1], pos[0]);
    }
    vel = [vel[0] + acc[0] * dt, vel[1] + acc[1] * dt];
    pos = [pos[0] + vel[0] * dt, pos[1] + vel[1] * dt];
    dv += Math.hypot(acc[0], acc[1]) * dt;
    t += dt;
    if (trace && Math.round(t / dt) % 200 === 0) trace(`${t.toFixed(0)} sync=${synced} lock=${locked} phi=${phi.toFixed(2)} phid=${phid.toFixed(4)} th=${th.toFixed(2)} d=${d.toFixed(1)} r=${Math.hypot(pos[0], pos[1]).toFixed(1)} |v|=${Math.hypot(vel[0], vel[1]).toFixed(2)}`);
    if (Math.round(t / dt) % 4 === 0) {
      path.push([pos[0], pos[1]]);
      portPath.push(th);
    }
    const r = Math.hypot(pos[0], pos[1]);
    const ang = Math.atan2(Math.sin(Math.atan2(pos[1], pos[0]) - th), Math.cos(Math.atan2(pos[1], pos[0]) - th));
    if (r < SWEEP && Math.abs(ang) > 0.12) {
      result = 'choque';
      break;
    }
    if (r <= PORT_R + 0.35) {
      // velocidad relativa al puerto (que gira)
      const vPort = [-w * PORT_R * Math.sin(th), w * PORT_R * Math.cos(th)];
      contactV = Math.hypot(vel[0] - vPort[0], vel[1] - vPort[1]);
      result = contactV < 0.05 ? 'ok' : 'contacto duro';
      break;
    }
  }
  return { path, portPath, dv, result, contactV, maxAcc, t };
}

export function tumbleStars(r: TumbleRun) {
  if (r.result !== 'ok') return 0;
  if (r.dv <= 2.4) return 3;
  if (r.dv <= 4) return 2;
  return 1;
}

export default function TumbleSim({ onResult }: SimProps) {
  const [p, setP] = useState<TumbleParams>({ omegaDeg: 2, dSync: 15, vClose: 0.05 });
  const [run, setRun] = useState<TumbleRun | null>(null);
  const play = useRef(0);
  const { report, badge } = useResult(onResult);
  useTicker(200);

  const launch = () => {
    const r = runTumble(p);
    setRun(r);
    play.current = 0;
    const s = p.omegaDeg >= 2 ? tumbleStars(r) : 0;
    if (s) report({ stars: s, detail: `Δv ${r.dv.toFixed(2)} m/s, contacto a ${(r.contactV * 100).toFixed(1)} cm/s` });
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const span = Math.max(12, p.dSync * 1.2);
    const S = Math.min(w, h) / 2 / span;
    const cx = w / 2;
    const cy = h / 2;
    const P = (x: number, y: number): [number, number] => [cx + x * S, cy - y * S];
    let th = performance.now() / 1000 * ((p.omegaDeg * Math.PI) / 180);
    let chaser: [number, number] = [p.dSync, 0];
    let k = 0;
    if (run) {
      play.current = Math.min(run.path.length - 1, play.current + dt * 25 * 4);
      k = Math.floor(play.current);
      th = run.portPath[k] ?? th;
      chaser = run.path[k] ?? chaser;
    }
    // zona barrida por los paneles
    ctx.strokeStyle = 'rgba(251,113,133,0.4)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, SWEEP * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // objetivo girando
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-th);
    ctx.fillStyle = 'rgba(56,189,248,0.3)';
    ctx.fillRect(-1 * S, -SWEEP * S, 2 * S, (SWEEP - 1.5) * S);
    ctx.fillRect(-1 * S, 1.5 * S, 2 * S, (SWEEP - 1.5) * S);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-1.5 * S, -1.5 * S, 3 * S, 3 * S);
    ctx.fillStyle = COLORS.amber;
    ctx.fillRect(1.5 * S, -0.4 * S, 0.5 * S, 0.8 * S);
    // corredor que gira
    ctx.strokeStyle = 'rgba(163,230,53,0.4)';
    ctx.beginPath();
    ctx.moveTo(1.5 * S, 0);
    ctx.lineTo(span * S, Math.tan(0.12) * span * S);
    ctx.moveTo(1.5 * S, 0);
    ctx.lineTo(span * S, -Math.tan(0.12) * span * S);
    ctx.stroke();
    ctx.restore();
    if (run) {
      ctx.strokeStyle = 'rgba(248,250,252,0.6)';
      ctx.beginPath();
      run.path.slice(0, k + 1).forEach((q, i) => (i ? ctx.lineTo(...P(q[0], q[1])) : ctx.moveTo(...P(q[0], q[1]))));
      ctx.stroke();
    }
    const c = P(chaser[0], chaser[1]);
    ctx.fillStyle = COLORS.sky;
    ctx.beginPath();
    ctx.arc(c[0], c[1], 6, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, `objetivo girando a ${p.omegaDeg.toFixed(1)}°/s · círculo rojo = barrido de los paneles`, 10, 18, COLORS.text, 11);
    if (run && k >= run.path.length - 1) {
      const txt = run.result === 'ok' ? '¡Acoplado!' : run.result === 'choque' ? '💥 Golpeado por un panel' : run.result === 'contacto duro' ? '💥 Contacto demasiado rápido' : run.result === 'inviable' ? 'Inviable: no puedes girar tan rápido a esa distancia' : 'Sin contacto';
      label(ctx, txt, w / 2, 40, run.result === 'ok' ? COLORS.lime : COLORS.rose, 18, 'center');
    }
  };

  const w = (p.omegaDeg * Math.PI) / 180;
  return (
    <SimShell
      goal={
        <>
          El objetivo gira sin control a {p.omegaDeg.toFixed(1)}°/s. Esperas fuera del barrido de sus paneles; cuando pasa el eje del puerto,{' '}
          <b>te sincronizas</b> (giras con él) y cierras por su corredor giratorio. Elige dónde sincronizar y a qué velocidad cerrar. ★★★ con Δv ≤ 2,4 m/s (a ≥
          2°/s).
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Giro del objetivo" value={p.omegaDeg} min={0.5} max={4} step={0.1} digits={1} unit="°/s" onChange={(v) => setP({ ...p, omegaDeg: v })} />
          <Slider label="Distancia de sincronización" value={p.dSync} min={7.5} max={40} step={0.5} digits={1} unit="m" onChange={(v) => setP({ ...p, dSync: v })} />
          <Slider label="Velocidad de cierre" value={p.vClose * 100} min={1} max={40} step={1} digits={0} unit="cm/s" onChange={(v) => setP({ ...p, vClose: v / 100 })} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Velocidad tangencial a d" v={`${(w * p.dSync * 100).toFixed(0)} cm/s`} />
            <Stat k="Centrípeta ω²d" v={`${(w * w * p.dSync * 1000).toFixed(1)} mm/s²`} good={w * w * p.dSync < A_MAX} />
            {run && <Stat k="Δv" v={`${run.dv.toFixed(2)} m/s`} good={run.dv <= 1} />}
            {run && <Stat k="Resultado" v={run.result} good={run.result === 'ok'} />}
          </div>
          <Btn variant="primary" onClick={launch}>
            Ejecutar maniobra
          </Btn>
          <p className="text-[11px] text-slate-500">
            En la escala de un minuto la dinámica de Hill es despreciable frente a ω²d, así que aquí se omite. La aceleración máxima es de 5 cm/s².
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}
