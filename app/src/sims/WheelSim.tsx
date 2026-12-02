// Control de actitud de un eje con rueda de reacción: PD, saturación de par y de momento, perturbación y descarga.
import { useMemo, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, plot, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { DEG } from '../lib/math';

export const RW = { J: 10, tauMax: 0.05, hMax: 1.0, T: 150, dt: 0.05, target: 90 * DEG };

export function simulateSlew(kp: number, kd: number, disturb: boolean, T = RW.T) {
  const { J, tauMax, hMax, dt, target } = RW;
  let th = 0;
  let w = 0;
  let h = 0; // momento de la rueda
  const out = { t: [] as number[], th: [] as number[], h: [] as number[], tau: [] as number[], sat: false, overshoot: 0, settling: Infinity };
  for (let t = 0; t <= T; t += dt) {
    let tau = kp * (target - th) - kd * w; // par pedido al cuerpo
    tau = Math.max(-tauMax, Math.min(tauMax, tau));
    // la rueda absorbe el par opuesto: si ya está a tope de momento, no puede dar más
    if ((h >= hMax && -tau > 0) || (h <= -hMax && -tau < 0)) {
      tau = 0;
      out.sat = true;
    }
    const tDist = disturb ? 2e-4 : 0;
    w += ((tau + tDist) / J) * dt;
    th += w * dt;
    h -= tau * dt;
    h = Math.max(-hMax, Math.min(hMax, h));
    if (Math.round(t / dt) % 4 === 0) {
      out.t.push(t);
      out.th.push(th / DEG);
      out.h.push(h);
      out.tau.push(tau);
    }
  }
  out.overshoot = Math.max(0, ((Math.max(...out.th) - 90) / 90) * 100);
  let lastOut = -1;
  out.t.forEach((t, i) => {
    if (Math.abs(out.th[i] - 90) > 1) lastOut = t;
  });
  out.settling = lastOut >= T - 1 ? Infinity : lastOut;
  return out;
}

export function wheelStars(r: ReturnType<typeof simulateSlew>) {
  if (r.sat || r.overshoot >= 5 || r.settling >= 70) return 0;
  if (r.settling < 50) return 3;
  if (r.settling < 58) return 2;
  return 1;
}

export default function WheelSim({ onResult }: SimProps) {
  const [kp, setKp] = useState(0.05);
  const [kd, setKd] = useState(0.3);
  const [disturb, setDisturb] = useState(false);
  const { report, badge } = useResult(onResult);
  const play = useRef(0);
  const run = useMemo(() => {
    play.current = 0;
    return simulateSlew(kp, kd, disturb, disturb ? 1500 : RW.T);
  }, [kp, kd, disturb]);
  const stars = wheelStars(simulateSlew(kp, kd, false));

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const Tm = run.t[run.t.length - 1];
    play.current = Math.min(Tm, play.current + dt * (Tm / 8));
    const i = Math.min(run.t.length - 1, Math.floor((play.current / Tm) * run.t.length));
    const viewW = Math.min(240, w * 0.33);
    const cx = viewW / 2;
    const cy = 130;
    // Satélite visto desde arriba
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(163,230,53,0.6)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -100);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, 'objetivo', 4, -92, COLORS.lime, 11);
    ctx.rotate(-run.th[i] * DEG + Math.PI / 2);
    ctx.fillStyle = 'rgba(56,189,248,0.25)';
    ctx.fillRect(-85, -12, 50, 24);
    ctx.fillRect(35, -12, 50, 24);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-32, -28, 64, 56);
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(0, -60);
    ctx.stroke();
    ctx.restore();
    // Rueda
    const hw = run.h[i];
    ctx.strokeStyle = COLORS.violet;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy + 135, 26, 0, Math.PI * 2);
    ctx.stroke();
    const ang = (performance.now() / 1000) * hw * 40;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 135);
    ctx.lineTo(cx + 26 * Math.cos(ang), cy + 135 + 26 * Math.sin(ang));
    ctx.stroke();
    label(ctx, `h rueda ${hw.toFixed(2)} N·m·s`, cx - 70, cy + 185, COLORS.violet, 11);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 70, cy + 192, 140, 8);
    ctx.fillStyle = Math.abs(hw) > 0.95 * RW.hMax ? COLORS.rose : COLORS.violet;
    ctx.fillRect(cx, cy + 192, (hw / RW.hMax) * 70, 8);
    label(ctx, `t = ${run.t[i].toFixed(0)} s`, 10, 18, COLORS.dim, 11);
    const px = viewW + 10;
    const ph = (h - 30) / 3;
    const tl = run.t.slice(0, i + 1);
    plot(ctx, px, 8, w - px - 8, ph, [{ data: tl.map((t, k) => [t, run.th[k]]), color: COLORS.sky, label: 'θ [°]' }], {
      xMin: 0,
      xMax: Tm,
      yMin: -5,
      yMax: 110,
      title: 'ángulo [°]',
      hLines: [{ y: 90, color: 'rgba(163,230,53,0.6)' }],
    });
    plot(ctx, px, 14 + ph, w - px - 8, ph, [{ data: tl.map((t, k) => [t, run.tau[k] * 1000]), color: COLORS.amber, label: 'τ [mN·m]' }], {
      xMin: 0,
      xMax: Tm,
      yMin: -55,
      yMax: 55,
      title: 'par de la rueda (satura en ±50 mN·m)',
    });
    plot(ctx, px, 20 + 2 * ph, w - px - 8, ph, [{ data: tl.map((t, k) => [t, run.h[k]]), color: COLORS.violet, label: 'h [N·m·s]' }], {
      xMin: 0,
      xMax: Tm,
      yMin: -1.1,
      yMax: 1.1,
      title: 'momento almacenado en la rueda',
      hLines: [{ y: 1, color: 'rgba(251,113,133,0.6)' }, { y: -1, color: 'rgba(251,113,133,0.6)' }],
      xLabel: 't [s]',
    });
  };

  const nominal = simulateSlew(kp, kd, false);
  const wn = Math.sqrt(kp / RW.J);
  const zeta = kd / (2 * Math.sqrt(kp * RW.J));
  return (
    <SimShell
      goal={
        <>
          Gira el satélite 90° (J = 10 kg·m²) con una rueda de reacción (par máx. 50 mN·m, momento máx. 1 N·m·s): sobrepico &lt; 5 %, asentamiento (±1°)
          &lt; 70 s y <b>sin saturar la rueda</b>. ★★ &lt; 58 s · ★★★ &lt; 50 s. Luego activa la perturbación y mira qué le pasa a la rueda a la larga.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Kp [N·m/rad]" value={kp} min={0.001} max={0.5} step={0.001} digits={3} onChange={setKp} />
          <Slider label="Kd [N·m·s/rad]" value={kd} min={0} max={3} step={0.01} digits={2} onChange={setKd} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="ωn = √(Kp/J)" v={`${wn.toFixed(3)} rad/s`} />
            <Stat k="ζ = Kd / (2√(Kp J))" v={zeta.toFixed(2)} good={zeta > 0.6 && zeta < 1.2} />
            <Stat k="Sobrepico" v={`${nominal.overshoot.toFixed(1)} %`} good={nominal.overshoot < 5} />
            <Stat k="Asentamiento" v={nominal.settling === Infinity ? 'no' : `${nominal.settling.toFixed(0)} s`} good={nominal.settling < 70} />
            <Stat k="Rueda saturada" v={nominal.sat ? 'sí' : 'no'} good={!nominal.sat} />
            <Stat k="Mínimo teórico" v="≈ 35 s (bang-bang)" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={disturb} onChange={(e) => setDisturb(e.target.checked)} /> Par perturbador 0,2 mN·m durante 25 min
          </label>
          {disturb && (
            <p className="text-xs text-amber-200">
              La rueda va absorbiendo el momento externo hasta saturarse; entonces pierdes el control. Por eso los satélites "descargan" las ruedas con
              magnetopares o propulsores.
            </p>
          )}
          <Btn variant="primary" disabled={stars === 0} onClick={() => report({ stars, detail: `ts ${nominal.settling.toFixed(0)} s, ${nominal.overshoot.toFixed(1)} %` })}>
            Comprobar maniobra
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}
