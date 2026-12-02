// Dron planar (2D): dinámica de cuerpo rígido con dos rotores y control en cascada posición → actitud.
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, plot, useKeys, useTicker, drawGrid } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { rng } from '../lib/math';

const Q = { m: 0.8, I: 0.015, l: 0.18, Fmax: 7, g: 9.81 };
const WW = 10;
const WH = 6;
const RINGS: [number, number][] = [
  [2.5, 3.5],
  [7.5, 4.8],
  [8.2, 1.8],
  [4.5, 2.6],
];
const PAD = { x: 9.0, w: 0.8 };

export default function DroneSim({ mode = 'tune', onResult }: SimProps) {
  const [kpP, setKpP] = useState(1.5);
  const [kdP, setKdP] = useState(1.0);
  const [kpA, setKpA] = useState(8);
  const [kdA, setKdA] = useState(1.5);
  const [wind, setWind] = useState(true);
  const keys = useKeys();
  const { report, badge } = useResult(onResult);
  useTicker(150);
  const init = () => ({
    x: 1,
    z: 0.3,
    th: 0,
    vx: 0,
    vz: 0,
    om: 0,
    t: 0,
    ring: 0,
    F1: 0,
    F2: 0,
    thd: 0,
    trail: [] as [number, number][],
    hist: [] as [number, number, number][],
    status: 'vuela' as 'vuela' | 'choque' | 'ok',
    gust: 0,
    rnd: rng(11),
  });
  const st = useRef(init());
  const reset = () => (st.current = init());
  useEffect(() => {
    reset();
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const physics = (dt: number) => {
    const s = st.current;
    if (s.status !== 'vuela') return;
    s.t += dt;
    // Ráfagas de viento (proceso de Ornstein-Uhlenbeck)
    s.gust += (-s.gust / 1.5) * dt + (wind ? 2.2 : 0) * Math.sqrt(dt) * s.rnd.gauss();
    const Fw = wind ? 0.6 + s.gust : 0;
    let T: number;
    let thd: number;
    if (mode === 'tune') {
      const [xd, zd] = s.ring < RINGS.length ? RINGS[s.ring] : RINGS[RINGS.length - 1];
      const axd = Math.max(-6, Math.min(6, kpP * (xd - s.x) - kdP * s.vx));
      const azd = Math.max(-6, Math.min(6, kpP * (zd - s.z) - kdP * s.vz));
      thd = Math.max(-0.6, Math.min(0.6, Math.atan2(axd, Q.g + azd)));
      T = (Q.m * (Q.g + azd)) / Math.max(0.5, Math.cos(s.th));
    } else {
      const k = keys.current;
      const tilt = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0);
      const thr = (k.has('arrowup') || k.has('w') ? 1 : 0) - (k.has('arrowdown') || k.has('s') ? 1 : 0);
      thd = tilt * 0.45;
      T = (Q.m * Q.g * (1 + 0.45 * thr)) / Math.max(0.6, Math.cos(s.th));
    }
    const kA = mode === 'tune' ? kpA : 60;
    const dA = mode === 'tune' ? kdA : 12;
    const tau = Q.I * (kA * (thd - s.th) - dA * s.om);
    let F1 = T / 2 + tau / (2 * Q.l);
    let F2 = T / 2 - tau / (2 * Q.l);
    F1 = Math.max(0, Math.min(Q.Fmax, F1));
    F2 = Math.max(0, Math.min(Q.Fmax, F2));
    const Tr = F1 + F2;
    const taur = (F1 - F2) * Q.l;
    s.F1 = F1;
    s.F2 = F2;
    s.thd = thd;
    const ax = ((Tr * Math.sin(s.th)) + Fw - 0.1 * s.vx) / Q.m;
    const az = (Tr * Math.cos(s.th) - 0.1 * s.vz) / Q.m - Q.g;
    s.vx += ax * dt;
    s.vz += az * dt;
    s.om += (taur / Q.I) * dt;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.th += s.om * dt;
    if (s.z <= 0.05) {
      const onPad = Math.abs(s.x - PAD.x) < PAD.w / 2;
      if (mode === 'manual' && s.ring >= RINGS.length && onPad && Math.hypot(s.vx, s.vz) < 0.8 && Math.abs(s.th) < 0.25) {
        s.status = 'ok';
        report({ stars: s.t < 25 ? 3 : s.t < 40 ? 2 : 1, detail: `aterrizado en ${s.t.toFixed(1)} s` });
      } else if (s.vz < -1.5 || Math.abs(s.th) > 0.6) s.status = 'choque';
      s.z = 0.05;
      s.vz = Math.max(0, s.vz);
      s.vx *= 0.9;
    }
    if (Math.abs(s.th) > 1.4 || s.x < -0.5 || s.x > WW + 0.5 || s.z > WH + 1) s.status = 'choque';
    if (s.ring < RINGS.length) {
      const [rx, rz] = RINGS[s.ring];
      if (Math.hypot(s.x - rx, s.z - rz) < 0.3) {
        s.ring++;
        if (mode === 'tune' && s.ring >= RINGS.length) {
          s.status = 'ok';
          report({ stars: s.t < 14 ? 3 : s.t < 22 ? 2 : 1, detail: `4 aros en ${s.t.toFixed(1)} s` });
        }
      }
    }
    if (Math.round(s.t / dt) % 5 === 0) {
      s.trail.push([s.x, s.z]);
      if (s.trail.length > 600) s.trail.shift();
      s.hist.push([s.t, s.th, thd]);
      if (s.hist.length > 400) s.hist.shift();
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    for (let i = 0; i < 20; i++) physics(dt / 20);
    const s = st.current;
    const plotH = 90;
    const S = Math.min(w / WW, (h - plotH - 10) / WH);
    const ox = (w - WW * S) / 2;
    const oy = h - plotH - 10;
    const P = (x: number, z: number): [number, number] => [ox + x * S, oy - z * S];
    drawGrid(ctx, w, oy, S, ox, oy);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, oy, w, 4);
    if (mode === 'manual') {
      const [px, py] = P(PAD.x, 0);
      ctx.fillStyle = COLORS.lime;
      ctx.fillRect(px - (PAD.w / 2) * S, py - 4, PAD.w * S, 6);
      label(ctx, 'H', px - 4, py - 8, COLORS.lime, 12);
    }
    RINGS.forEach(([rx, rz], i) => {
      const [x, y] = P(rx, rz);
      ctx.strokeStyle = i < s.ring ? COLORS.dim : i === s.ring ? COLORS.amber : 'rgba(245,158,11,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x, y, 0.1 * S, 0.3 * S, 0, 0, Math.PI * 2);
      ctx.stroke();
      label(ctx, String(i + 1), x + 0.18 * S, y - 0.3 * S, ctx.strokeStyle as string, 12);
    });
    ctx.strokeStyle = 'rgba(56,189,248,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    s.trail.forEach(([x, z], i) => (i ? ctx.lineTo(...P(x, z)) : ctx.moveTo(...P(x, z))));
    ctx.stroke();
    // Dron
    const [dx, dy] = P(s.x, s.z);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(s.th);
    const L = Q.l * S * 1.6;
    ctx.strokeStyle = COLORS.white;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-L, 0);
    ctx.lineTo(L, 0);
    ctx.stroke();
    ctx.fillStyle = COLORS.sky;
    ctx.fillRect(-8, -6, 16, 10);
    for (const [sx, F] of [
      [-L, s.F1],
      [L, s.F2],
    ]) {
      ctx.fillStyle = 'rgba(248,250,252,0.6)';
      ctx.fillRect(sx - 12, -10, 24, 3);
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, -12);
      ctx.lineTo(sx, -12 - F * 6);
      ctx.stroke();
    }
    ctx.restore();
    if (wind) {
      const g = 0.6 + s.gust;
      ctx.strokeStyle = COLORS.teal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(30, 30);
      ctx.lineTo(30 + g * 25, 30);
      ctx.stroke();
      label(ctx, `viento ${g.toFixed(1)} N`, 30, 50, COLORS.teal, 11);
    }
    label(ctx, `t = ${s.t.toFixed(1)} s`, w - 90, 20, COLORS.dim, 11);
    if (s.status === 'choque') label(ctx, '💥 Choque. Reinicia y ajusta.', w / 2, oy / 2, COLORS.rose, 20, 'center');
    if (s.status === 'ok') label(ctx, '¡Misión cumplida!', w / 2, oy / 2, COLORS.lime, 22, 'center');
    const t0 = s.hist.length ? s.hist[s.hist.length - 1][0] - 6 : 0;
    plot(
      ctx,
      10,
      h - plotH,
      w - 20,
      plotH - 4,
      [
        { data: s.hist.map((r) => [r[0], (r[2] * 180) / Math.PI]), color: COLORS.lime, dash: [4, 3], label: 'θ pedido' },
        { data: s.hist.map((r) => [r[0], (r[1] * 180) / Math.PI]), color: COLORS.sky, label: 'θ real' },
      ],
      { xMin: Math.max(0, t0), xMax: Math.max(6, t0 + 6), yMin: -45, yMax: 45, title: 'lazo interno: inclinación [°]' },
    );
  };

  const s = st.current;
  return (
    <SimShell
      goal={
        mode === 'tune' ? (
          <>
            El dron sigue los aros con un <b>control en cascada</b>: el lazo externo (posición) pide una inclinación y el interno (actitud) la consigue.
            Ajusta las 4 ganancias para pasar los 4 aros. ★★★ &lt; 14 s. Regla de oro: el lazo interno debe ser bastante más rápido.
          </>
        ) : (
          <>
            Pilota tú en modo <b>ángulo</b> (el lazo de actitud es automático): ←/→ inclinan, ↑/↓ suben/bajan potencia. Pasa los 4 aros y aterriza en la H
            suavemente.
          </>
        )
      }
      status={badge}
      side={
        <>
          {mode === 'tune' && (
            <>
              <div className="text-xs uppercase tracking-wider text-slate-400">Lazo externo (posición)</div>
              <Slider label="Kp posición" value={kpP} min={0} max={8} step={0.1} digits={1} onChange={setKpP} />
              <Slider label="Kd posición" value={kdP} min={0} max={6} step={0.1} digits={1} onChange={setKdP} />
              <div className="text-xs uppercase tracking-wider text-slate-400">Lazo interno (actitud)</div>
              <Slider label="Kp actitud" value={kpA} min={0} max={200} step={1} digits={0} onChange={setKpA} />
              <Slider label="Kd actitud" value={kdA} min={0} max={30} step={0.5} digits={1} onChange={setKdA} />
              <div className="grid grid-cols-2 gap-2">
                <Stat k="ωn externo ≈ √Kp" v={`${Math.sqrt(kpP).toFixed(1)} rad/s`} />
                <Stat k="ωn interno ≈ √Kp" v={`${Math.sqrt(kpA).toFixed(1)} rad/s`} good={Math.sqrt(kpA) > 4 * Math.sqrt(kpP)} />
              </div>
            </>
          )}
          {mode === 'manual' && <p className="text-sm text-slate-300">Teclado: ← → ↑ ↓ (o A D W S). Haz clic fuera de los controles para no mover sliders.</p>}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={wind} onChange={(e) => setWind(e.target.checked)} /> Viento racheado
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Aros" v={`${s.ring} / ${RINGS.length}`} />
            <Stat k="Rotores F₁ F₂" v={`${s.F1.toFixed(1)} ${s.F2.toFixed(1)} N`} good={s.F1 < Q.Fmax - 0.01 && s.F2 < Q.Fmax - 0.01 && s.F1 > 0.01 && s.F2 > 0.01} />
          </div>
          <Btn variant="primary" onClick={reset}>
            Reiniciar vuelo
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={460} />
    </SimShell>
  );
}
