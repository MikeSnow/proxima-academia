// GNC acoplado: traslación (Hill) + actitud con toberas fijas al cuerpo y una cámara con campo de visión limitado.
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, useKeys, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { rk4, wrapPi } from '../lib/math';
import { N_LEO } from './CwSim';

const A_FWD = 0.01; // m/s² eje x cuerpo
const A_LAT = 0.004; // m/s² eje y cuerpo (toberas laterales más pequeñas)
const ALPHA = 0.01; // rad/s² máx. de la rueda
const FOV = (12 * Math.PI) / 180;
const HOLD = -10;

export interface CState {
  s: number[]; // [x(R), y(V), vx, vy, psi, w]
  t: number;
  dv: number;
  inFov: number;
  total: number;
  crashed?: boolean;
}

/** Un paso de la dinámica acoplada. fb = [empuje x cuerpo, empuje y cuerpo] en múltiplos de su máximo; tau en múltiplos de ALPHA. */
export function coupledStep(c: CState, fb: [number, number], tau: number, dt: number) {
  const [, , , , psi] = c.s;
  // ejes del cuerpo en el plano (componentes V, R): +x cuerpo = (cos ψ, sin ψ)
  const ax = A_FWD * fb[0];
  const ay = A_LAT * fb[1];
  const aV = Math.cos(psi) * ax - Math.sin(psi) * ay;
  const aR = Math.sin(psi) * ax + Math.cos(psi) * ay;
  const n = N_LEO;
  const f = (_t: number, v: number[]) => [v[2], v[3], 3 * n * n * v[0] + 2 * n * v[3] + aR, -2 * n * v[2] + aV, v[5], tau * ALPHA];
  c.s = rk4(f, c.t, c.s, dt);
  c.t += dt;
  c.dv += (Math.abs(ax) + Math.abs(ay)) * dt;
  const err = cameraError(c.s);
  c.total += dt;
  if (Math.abs(err) < FOV) c.inFov += dt;
  if (Math.hypot(c.s[0], c.s[1]) < 2) c.crashed = true;
}

export function cameraError(s: number[]) {
  const bearing = Math.atan2(-s[0], -s[1]); // dirección al objetivo (componentes V, R)
  return wrapPi(bearing - s[4]);
}

/** Piloto de actitud: PD hacia la línea de visión, con prealimentación de la velocidad angular de la línea de visión. */
export function attitudeAP(s: number[], kp = 0.6, kd = 1.6) {
  const e = cameraError(s);
  const r2 = s[0] * s[0] + s[1] * s[1];
  const losRate = (s[1] * s[2] - s[0] * s[3]) / Math.max(r2, 1); // d/dt atan2(-x,-y)
  const cmd = (kp * e + kd * (losRate - s[5])) / ALPHA;
  return Math.max(-1, Math.min(1, cmd));
}

/** Piloto de traslación: planeo hacia el punto de espera, mando en LVLH llevado al cuerpo y modulado on/off. */
export function translationAP(s: number[]): [number, number] {
  const n = N_LEO;
  const e = HOLD - s[1]; // error a lo largo de V-bar (positivo: aún detrás del punto de espera)
  const vDes = Math.abs(e) < 0.5 ? 0.03 * e : Math.sign(e) * Math.min(0.4, 0.004 * Math.abs(e) + 0.005);
  const aR = 0.02 * (0 - s[0]) - 0.3 * s[2] - (3 * n * n * s[0] + 2 * n * s[3]);
  const aV = 0.2 * (vDes - s[3]) + 2 * n * s[2];
  const psi = s[4];
  // LVLH → cuerpo (Rᵀ)
  const bx = Math.cos(psi) * aV + Math.sin(psi) * aR;
  const by = -Math.sin(psi) * aV + Math.cos(psi) * aR;
  const q = (a: number, m: number) => (Math.abs(a) > 0.15 * m ? Math.sign(a) : 0);
  return [q(bx, A_FWD), q(by, A_LAT)];
}

export function coupledInit(): CState {
  return { s: [12, -160, 0, -1.5 * N_LEO * 12, 0.35, 0], t: 0, dv: 0, inFov: 0, total: 0 };
}

export function coupledDone(c: CState) {
  const [x, y, vx, vy] = c.s;
  return y > HOLD - 2 && y < HOLD + 2 && Math.abs(x) < 1 && Math.hypot(vx, vy) < 0.02;
}

export function coupledStars(c: CState) {
  const fov = c.inFov / Math.max(1, c.total);
  if (fov >= 0.97 && c.dv <= 1.6) return 3;
  if (fov >= 0.9) return 2;
  return 1;
}

export default function CoupledSim({ onResult }: SimProps) {
  const [warp, setWarp] = useState(8);
  const [attAP, setAttAP] = useState(false);
  const [trAP, setTrAP] = useState(false);
  const keys = useKeys();
  const { report, badge } = useResult(onResult);
  useTicker(150);
  const st = useRef(coupledInit());
  const done = useRef(false);
  const fire = useRef<[number, number, number]>([0, 0, 0]);
  useEffect(() => {
    st.current = coupledInit();
  }, []);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const c = st.current;
    const steps = Math.ceil((dt * warp) / 0.2);
    for (let i = 0; i < steps && !done.current && !c.crashed; i++) {
      const k = keys.current;
      let fb: [number, number] = [(k.has('w') ? 1 : 0) - (k.has('s') ? 1 : 0), (k.has('a') ? 1 : 0) - (k.has('d') ? 1 : 0)];
      let tau = (k.has('q') ? 1 : 0) - (k.has('e') ? 1 : 0);
      if (trAP) fb = translationAP(c.s);
      if (attAP) tau = attitudeAP(c.s);
      fire.current = [fb[0], fb[1], tau];
      coupledStep(c, fb, tau, (dt * warp) / steps);
      if (coupledDone(c)) {
        done.current = true;
        const fov = c.inFov / c.total;
        report({ stars: coupledStars(c), detail: `objetivo en cámara el ${(fov * 100).toFixed(0)} % · Δv ${c.dv.toFixed(2)} m/s` });
      }
    }
    const [x, y, , , psi] = c.s;
    const span = Math.max(25, Math.hypot(x, y) * 1.4);
    const S = Math.min(w, h) / 2 / span;
    const cx = w * 0.6;
    const cy = h / 2;
    const P = (yy: number, xx: number): [number, number] => [cx + yy * S, cy - xx * S];
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();
    const t = P(0, 0);
    ctx.fillStyle = COLORS.amber;
    ctx.fillRect(t[0] - Math.max(3, 1.5 * S), t[1] - Math.max(3, 1.5 * S), Math.max(6, 3 * S), Math.max(6, 3 * S));
    const hp = P(HOLD, 0);
    ctx.strokeStyle = COLORS.lime;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(hp[0] - 2 * S, hp[1] - 1 * S, 4 * S, 2 * S);
    ctx.setLineDash([]);
    label(ctx, 'punto de espera −10 m', hp[0] - 50, hp[1] - 1 * S - 6, COLORS.lime, 10);
    // cono de la cámara
    const c0 = P(y, x);
    const inside = Math.abs(cameraError(c.s)) < FOV;
    ctx.fillStyle = inside ? 'rgba(163,230,53,0.10)' : 'rgba(251,113,133,0.12)';
    ctx.beginPath();
    ctx.moveTo(c0[0], c0[1]);
    const L = span * 2;
    for (const a of [psi - FOV, psi + FOV]) ctx.lineTo(c0[0] + Math.cos(a) * L * S, c0[1] - Math.sin(a) * L * S);
    ctx.closePath();
    ctx.fill();
    // nave
    ctx.save();
    ctx.translate(c0[0], c0[1]);
    ctx.rotate(-psi);
    const sz = Math.max(8, 1.2 * S);
    ctx.fillStyle = COLORS.sky;
    ctx.beginPath();
    ctx.moveTo(sz, 0);
    ctx.lineTo(-sz * 0.7, sz * 0.6);
    ctx.lineTo(-sz * 0.7, -sz * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 3;
    const [f0, f1, tq] = fire.current;
    if (f0) {
      ctx.beginPath();
      ctx.moveTo(-f0 * sz * 0.8, 0);
      ctx.lineTo(-f0 * sz * 1.6, 0);
      ctx.stroke();
    }
    if (f1) {
      ctx.beginPath();
      ctx.moveTo(0, f1 * sz * 0.7);
      ctx.lineTo(0, f1 * sz * 1.4);
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineWidth = 1;
    label(ctx, `V-bar → · ancho ${(2 * span).toFixed(0)} m · t = ${(c.t / 60).toFixed(1)} min · x${warp}`, 10, h - 10, COLORS.dim, 11);
    label(ctx, inside ? 'objetivo EN cámara' : '⚠ objetivo FUERA de cámara', 10, 18, inside ? COLORS.lime : COLORS.rose, 12);
    if (tq) label(ctx, tq > 0 ? 'rueda ⟲' : 'rueda ⟳', 10, 34, COLORS.violet, 11);
    if (done.current) label(ctx, '¡En el punto de espera!', w / 2, 40, COLORS.lime, 18, 'center');
    if (c.crashed) label(ctx, '💥 Choque con el objetivo: reinicia', w / 2, 40, COLORS.rose, 18, 'center');
  };

  const c = st.current;
  return (
    <SimShell
      goal={
        <>
          Lleva la nave al punto de espera a −10 m y párate (&lt; 2 cm/s) <b>sin perder de vista el objetivo</b>: la cámara mira por la proa (±12°). Las
          toberas van fijas al cuerpo: para empujar en una dirección del marco de Hill tienes que girar o repartir el empuje. ★★★: objetivo en cámara ≥ 97 % del
          tiempo y Δv ≤ 1,6 m/s.
        </>
      }
      status={badge}
      side={
        <>
          <p className="text-sm text-slate-300">
            Teclas: <b>W/S</b> empuje proa/popa, <b>A/D</b> empuje lateral (débil), <b>Q/E</b> girar con la rueda.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={attAP} onChange={(e) => setAttAP(e.target.checked)} /> Piloto de actitud (apunta la cámara)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={trAP} onChange={(e) => setTrAP(e.target.checked)} /> Piloto de traslación (planeo)
          </label>
          <Slider label="Aceleración del tiempo" value={warp} min={1} max={30} step={1} digits={0} unit="x" onChange={setWarp} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Error de apuntado" v={`${((cameraError(c.s) * 180) / Math.PI).toFixed(1)}°`} good={Math.abs(cameraError(c.s)) < FOV} />
            <Stat k="Objetivo en cámara" v={`${((c.inFov / Math.max(1, c.total)) * 100).toFixed(0)} %`} good={c.inFov / Math.max(1, c.total) >= 0.97} />
            <Stat k="V (y)" v={`${c.s[1].toFixed(1)} m`} />
            <Stat k="R (x)" v={`${c.s[0].toFixed(2)} m`} />
            <Stat k="|v|" v={`${(Math.hypot(c.s[2], c.s[3]) * 100).toFixed(1)} cm/s`} />
            <Stat k="Δv" v={`${c.dv.toFixed(2)} m/s`} />
          </div>
          <Btn
            variant="primary"
            onClick={() => {
              st.current = coupledInit();
              done.current = false;
            }}
          >
            Reiniciar
          </Btn>
          <p className="text-[11px] text-slate-500">
            En 3D es lo mismo con un cuaternión en vez de ψ: guiado de actitud (apuntar) y de traslación compartiendo toberas, y la asignación cuerpo ↔ LVLH en
            cada ciclo.
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={460} />
    </SimShell>
  );
}
