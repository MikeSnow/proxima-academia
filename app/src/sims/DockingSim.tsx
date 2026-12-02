// Misión final: aproximación y acoplamiento en CW con propulsores on/off, corredor de aproximación y navegación ruidosa (KF).
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, useKeys, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { M, mAdd, mInv, mMul, mT, rk4, rng } from '../lib/math';
import { cwDeriv, cwPhiPlane } from '../lib/orbital';
import { N_LEO } from './CwSim';
import { LiveEquation } from '../components/LiveEquation';

const A_THR = 0.01; // m/s² por eje
const PORT_Y = -1.5;
const CONE = 10 * (Math.PI / 180);
const FUEL = 6; // m/s de Δv disponible

function phi4(n: number, dt: number): M {
  const { Prr, Prv, Pvr, Pvv } = cwPhiPlane(n, dt);
  return [
    [...Prr[0], ...Prv[0]],
    [...Prr[1], ...Prv[1]],
    [...Pvr[0], ...Pvv[0]],
    [...Pvr[1], ...Pvv[1]],
  ];
}

export default function DockingSim({ mode = 'manual', onResult }: SimProps) {
  const nav = mode === 'nav';
  const [warp, setWarp] = useState(10);
  const [auto, setAuto] = useState(false);
  const [showTruth, setShowTruth] = useState(false);
  const keys = useKeys();
  const { report, badge } = useResult(onResult);
  useTicker(150);

  const init = () => {
    const s0 = [18, -220, 0, -1.5 * N_LEO * 18];
    return {
      s: [...s0],
      est: nav ? [s0[0] + 6, s0[1] - 15, 0, s0[3]] : [...s0],
      P: [
        [64, 0, 0, 0],
        [0, 400, 0, 0],
        [0, 0, 0.01, 0],
        [0, 0, 0, 0.01],
      ] as M,
      t: 0,
      used: 0,
      fire: [0, 0] as [number, number],
      trail: [] as [number, number][],
      status: 'vuelo' as 'vuelo' | 'ok' | 'choque' | 'sin combustible',
      lastMeas: 0,
      meas: null as [number, number] | null,
      rnd: rng(21),
      msg: '',
      outOfCone: 0,
    };
  };
  const st = useRef(init());
  const reset = () => {
    st.current = init();
  };
  useEffect(reset, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const physics = (dt: number) => {
    const s = st.current;
    if (s.status !== 'vuelo') return;
    const e = s.est;
    // Mando: manual (teclas) o piloto automático de planeo con válvulas on/off
    let fx = 0;
    let fy = 0;
    if (auto) {
      const rho = Math.max(0, PORT_Y - 0.5 - e[1]);
      const vDes = Math.min(0.5, 0.015 + 0.004 * rho);
      const ax = 0.02 * (0 - e[0]) - 0.3 * e[2] - (3 * N_LEO * N_LEO * e[0] + 2 * N_LEO * e[3]);
      const ay = 0.08 * (vDes - e[3]) + 2 * N_LEO * e[2];
      fx = Math.abs(ax) > A_THR * 0.25 ? Math.sign(ax) : 0;
      fy = Math.abs(ay) > A_THR * 0.25 ? Math.sign(ay) : 0;
    } else {
      const k = keys.current;
      fx = (k.has('w') ? 1 : 0) - (k.has('s') ? 1 : 0);
      fy = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
    }
    if (s.used >= FUEL) {
      fx = 0;
      fy = 0;
    }
    s.fire = [fx, fy];
    const ax = fx * A_THR;
    const ay = fy * A_THR;
    s.used += (Math.abs(ax) + Math.abs(ay)) * dt;
    // Verdad: los propulsores dan un 4 % menos de lo nominal
    s.s = rk4(cwDeriv(N_LEO, ax * 0.96, ay * 0.96), s.t, s.s, dt);
    s.t += dt;
    // Navegación
    if (nav) {
      s.est = rk4(cwDeriv(N_LEO, ax, ay), s.t, s.est, dt);
      const F = phi4(N_LEO, dt);
      const qa = (0.0006 * (Math.abs(fx) + Math.abs(fy)) + 1e-6) ** 2 * dt;
      s.P = mAdd(mMul(mMul(F, s.P), mT(F)), [
        [qa * dt * dt / 4, 0, 0, 0],
        [0, qa * dt * dt / 4, 0, 0],
        [0, 0, qa, 0],
        [0, 0, 0, qa],
      ]);
      if (s.t - s.lastMeas >= 1) {
        s.lastMeas = s.t;
        const rng_ = Math.hypot(s.s[0], s.s[1]);
        const brg = Math.atan2(s.s[0], s.s[1]);
        const sr = 0.02 + 0.005 * rng_;
        const sb = 0.3 * (Math.PI / 180);
        const zr = rng_ + sr * s.rnd.gauss();
        const zb = brg + sb * s.rnd.gauss();
        const z = [zr * Math.sin(zb), zr * Math.cos(zb)];
        s.meas = [z[0], z[1]];
        // covarianza cartesiana de la medida polar
        const c = Math.cos(zb);
        const sn = Math.sin(zb);
        const J = [
          [sn, zr * c],
          [c, -zr * sn],
        ];
        const Rm = mMul(mMul(J, [[sr * sr, 0], [0, sb * sb]]), mT(J));
        const Hm = [
          [1, 0, 0, 0],
          [0, 1, 0, 0],
        ];
        const S = mAdd(mMul(mMul(Hm, s.P), mT(Hm)), Rm);
        const K = mMul(mMul(s.P, mT(Hm)), mInv(S));
        const inn = [z[0] - s.est[0], z[1] - s.est[1]];
        s.est = s.est.map((v, i) => v + K[i][0] * inn[0] + K[i][1] * inn[1]);
        const KH = mMul(K, Hm);
        s.P = mMul(
          KH.map((r, i) => r.map((v, j) => (i === j ? 1 : 0) - v)),
          s.P,
        );
      }
    } else s.est = [...s.s];
    // Corredor
    const rho = PORT_Y - s.s[1];
    if (rho < 50 && rho > 0 && Math.abs(s.s[0]) > Math.tan(CONE) * rho + 0.5) s.outOfCone += dt;
    // Contacto
    const [x, y, vx, vy] = s.s;
    if (y + 0.5 >= PORT_Y && Math.abs(x) < 2.5 && y < 2) {
      const ok = Math.abs(x) < 0.3 && vy > 0.005 && vy < 0.12 && Math.abs(vx) < 0.04;
      if (ok) {
        s.status = 'ok';
        const stars = s.used <= 1.6 && s.outOfCone < 5 ? 3 : s.used <= 3 ? 2 : 1;
        report({ stars, detail: `acoplado: v ${(vy * 100).toFixed(1)} cm/s, lateral ${(x * 100).toFixed(0)} cm, Δv ${s.used.toFixed(2)} m/s` });
      } else {
        s.status = 'choque';
        s.msg = `Contacto fuera de límites: v=${(vy * 100).toFixed(1)} cm/s, lateral ${(x * 100).toFixed(0)} cm, v lateral ${(vx * 100).toFixed(1)} cm/s`;
      }
    }
    if (s.used >= FUEL && s.status === 'vuelo' && Math.hypot(vx, vy) > 0.2) s.status = 'sin combustible';
    if (Math.round(s.t / dt) % 8 === 0) {
      s.trail.push([s.s[1], s.s[0]]);
      if (s.trail.length > 2500) s.trail.shift();
    }
  };

  const zoom = useRef(250);
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const steps = Math.ceil((dt * warp) / 0.25);
    for (let i = 0; i < steps; i++) physics((dt * warp) / steps);
    const s = st.current;
    const view = s.est;
    const want = Math.max(8, Math.hypot(view[0], view[1]) * 1.25);
    zoom.current += (want - zoom.current) * Math.min(1, dt * 2);
    const span = zoom.current;
    const S = Math.min(w, h) / 2 / span;
    const cx = w * 0.62;
    const cy = h / 2;
    const P = (y: number, x: number): [number, number] => [cx + y * S, cy - x * S];
    // Corredor
    ctx.fillStyle = 'rgba(163,230,53,0.06)';
    ctx.strokeStyle = 'rgba(163,230,53,0.35)';
    ctx.beginPath();
    ctx.moveTo(...P(PORT_Y, 0.5));
    ctx.lineTo(...P(PORT_Y - 100, 0.5 + Math.tan(CONE) * 100));
    ctx.lineTo(...P(PORT_Y - 100, -0.5 - Math.tan(CONE) * 100));
    ctx.lineTo(...P(PORT_Y, -0.5));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ejes
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();
    // Objetivo
    const [tx, ty] = P(-1.5, 1.5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(tx, ty, 3 * S, 3 * S);
    ctx.fillStyle = 'rgba(56,189,248,0.35)';
    ctx.fillRect(...P(-0.6, 6), 1.2 * S, 4.5 * S);
    ctx.fillRect(...P(-0.6, -1.5), 1.2 * S, 4.5 * S);
    ctx.fillStyle = COLORS.amber;
    const [px, py] = P(PORT_Y, 0.3);
    ctx.fillRect(px - Math.max(2, 0.2 * S), py, Math.max(2, 0.2 * S), Math.max(3, 0.6 * S));
    // Estela verdadera (solo si no hay nav o si se muestra la verdad)
    if (!nav || showTruth || s.status !== 'vuelo') {
      ctx.strokeStyle = 'rgba(248,250,252,0.6)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      s.trail.forEach(([y, x], i) => (i ? ctx.lineTo(...P(y, x)) : ctx.moveTo(...P(y, x))));
      ctx.stroke();
    }
    const chaser = (x: number, y: number, col: string, fill: boolean) => {
      const [a, b] = P(y, x);
      const r = Math.max(4, 0.5 * S);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a, b, r, 0, Math.PI * 2);
      if (fill) ctx.fill();
      else ctx.stroke();
      return [a, b, r];
    };
    if (nav) {
      if (showTruth || s.status !== 'vuelo') chaser(s.s[0], s.s[1], 'rgba(248,250,252,0.8)', false);
      if (s.meas) {
        const [mx, my] = P(s.meas[1], s.meas[0]);
        ctx.fillStyle = COLORS.rose;
        ctx.fillRect(mx - 2, my - 2, 4, 4);
      }
      const a = s.P[1][1];
      const b = s.P[0][1];
      const c = s.P[0][0];
      const tr = (a + c) / 2;
      const disc = Math.sqrt(((a - c) / 2) ** 2 + b * b);
      const [ex, ey] = P(s.est[1], s.est[0]);
      ctx.strokeStyle = COLORS.violet;
      ctx.beginPath();
      ctx.ellipse(ex, ey, Math.max(1, 2 * Math.sqrt(tr + disc) * S), Math.max(1, 2 * Math.sqrt(Math.max(0, tr - disc)) * S), -0.5 * Math.atan2(2 * b, a - c), 0, Math.PI * 2);
      ctx.stroke();
    }
    const [ca, cb, cr] = chaser(view[0], view[1], COLORS.sky, true);
    // Toberas activas
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 3;
    if (s.fire[1]) {
      ctx.beginPath();
      ctx.moveTo(ca - s.fire[1] * cr, cb);
      ctx.lineTo(ca - s.fire[1] * (cr + 12), cb);
      ctx.stroke();
    }
    if (s.fire[0]) {
      ctx.beginPath();
      ctx.moveTo(ca, cb + s.fire[0] * cr);
      ctx.lineTo(ca, cb + s.fire[0] * (cr + 12));
      ctx.stroke();
    }
    label(ctx, `escala: ${(span * 2).toFixed(0)} m de ancho · t = ${(s.t / 60).toFixed(1)} min · x${warp}`, 10, h - 10, COLORS.dim, 11);
    label(ctx, 'V-bar →   (+R arriba, Tierra abajo)', 10, 18, COLORS.dim, 11);
    if (s.status === 'ok') label(ctx, '¡ACOPLADO! 🎉', w / 2, 44, COLORS.lime, 22, 'center');
    if (s.status === 'choque') label(ctx, '💥 ' + s.msg, w / 2, 44, COLORS.rose, 13, 'center');
    if (s.status === 'sin combustible') label(ctx, 'Sin combustible: misión perdida', w / 2, 44, COLORS.rose, 16, 'center');
  };

  const hold = (key: string, text: string) => (
    <button
      className="px-2 py-1.5 rounded-lg border border-slate-600 bg-slate-800 active:bg-amber-500 active:text-slate-900 text-sm select-none"
      onPointerDown={() => keys.current.add(key)}
      onPointerUp={() => keys.current.delete(key)}
      onPointerLeave={() => keys.current.delete(key)}
    >
      {text} ({key.toUpperCase()})
    </button>
  );
  const s = st.current;
  const e = s.est;
  const rho = PORT_Y - 0.5 - e[1];
  const vRec = Math.min(0.5, 0.015 + 0.004 * Math.max(0, rho));
  return (
    <SimShell
      goal={
        <>
          {nav ? 'Con navegación ruidosa (lidar + filtro de Kalman): ' : ''}Acopla en el puerto (naranja) dentro del corredor: contacto con 0,5–12 cm/s de
          cierre, desalineación lateral &lt; 30 cm y v lateral &lt; 4 cm/s. Teclas <b>W/S</b> = ±R, <b>A/D</b> = ∓V. ★★★ con Δv ≤ 1,6 m/s y sin salir del
          corredor.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Aceleración del tiempo" value={warp} min={1} max={40} step={1} digits={0} unit="x" onChange={setWarp} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={auto} onChange={(ev) => setAuto(ev.target.checked)} /> Piloto automático (planeo + válvulas on/off)
          </label>
          {nav && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={showTruth} onChange={(ev) => setShowTruth(ev.target.checked)} /> Mostrar la verdad (trampa)
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Stat k="R (x)" v={`${e[0].toFixed(2)} m`} />
            <Stat k="V (y)" v={`${e[1].toFixed(1)} m`} />
            <Stat k="ẋ" v={`${(e[2] * 100).toFixed(1)} cm/s`} good={Math.abs(e[2]) < 0.04} />
            <Stat k="ẏ (cierre)" v={`${(e[3] * 100).toFixed(1)} cm/s`} good={e[3] > 0 && e[3] <= vRec * 1.2} />
            <Stat k="Cierre recomendado" v={`≤ ${(vRec * 100).toFixed(1)} cm/s`} />
            <Stat k="Δv usado" v={`${s.used.toFixed(2)} / ${FUEL} m/s`} good={s.used < 1.6} />
            {nav && <Stat k="σ posición (KF)" v={`${Math.sqrt(s.P[0][0] + s.P[1][1]).toFixed(2)} m`} />}
            {nav && <Stat k="Error real (oculto)" v={showTruth ? `${Math.hypot(s.s[0] - e[0], s.s[1] - e[1]).toFixed(2)} m` : '???'} />}
          </div>
          <LiveEquation
            title="Hill + empuje ahora [mm/s²]"
            rows={[
              { lhs: 'ẍ', terms: [{ tex: '3n²x', v: 3 * N_LEO * N_LEO * s.s[0] * 1000 }, { tex: '2nẏ', v: 2 * N_LEO * s.s[3] * 1000 }, { tex: 'aₓ', v: s.fire[0] * A_THR * 1000 }] },
              { lhs: 'ÿ', terms: [{ tex: '−2nẋ', v: -2 * N_LEO * s.s[2] * 1000 }, { tex: 'a_y', v: s.fire[1] * A_THR * 1000 }] },
            ]}
          />
          <div className="grid grid-cols-3 gap-1">
            <span />
            {hold('w', '+R')}
            <span />
            {hold('a', '−V')}
            {hold('s', '−R')}
            {hold('d', '+V')}
          </div>
          <p className="text-[11px] text-slate-500">
            Mantén pulsado (teclado W A S D o estos botones). Empuje: 1 cm/s² por eje, como las válvulas de CO₂ de tu robot flotante. Los propulsores reales dan un 4 %
            menos de lo nominal.
          </p>
          <Btn variant="primary" onClick={reset}>
            Reiniciar
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={480} />
    </SimShell>
  );
}
