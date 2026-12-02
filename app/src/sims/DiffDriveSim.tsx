// Robot diferencial: cinemática de ruedas, control a punto (coordenadas polares) y odometría + EKF con balizas.
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, drawGrid, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { M, mAdd, mInv, mMul, mT, rng, wrapPi } from '../lib/math';

const W = 8;
const H = 5;
const B = 0.3; // separación entre ruedas [m]
const RW = 0.05; // radio de rueda [m]

interface Pose {
  x: number;
  y: number;
  th: number;
}

const GOALS: Pose[] = [
  { x: 6.5, y: 1.2, th: 0 },
  { x: 6.5, y: 4.0, th: Math.PI / 2 },
  { x: 2.5, y: 3.5, th: Math.PI },
  { x: 1.2, y: 1.2, th: -Math.PI / 2 },
];
const LOOP: [number, number][] = [
  [6.5, 1.2],
  [6.5, 3.8],
  [1.5, 3.8],
  [1.5, 1.2],
];
const LANDMARKS: [number, number][] = [
  [4, 2.5],
  [0.5, 4.6],
  [7.5, 0.4],
  [7.4, 4.6],
];
const PARK = { x: 6.6, y: 3.9, th: Math.PI / 2 };

function step(p: Pose, v: number, w: number, dt: number): Pose {
  return { x: p.x + v * Math.cos(p.th + (w * dt) / 2) * dt, y: p.y + v * Math.sin(p.th + (w * dt) / 2) * dt, th: wrapPi(p.th + w * dt) };
}

export default function DiffDriveSim({ mode = 'drive', onResult }: SimProps) {
  const [wl, setWl] = useState(0);
  const [wr, setWr] = useState(0);
  const [kr, setKr] = useState(0.6);
  const [ka, setKa] = useState(1.0);
  const [kb, setKb] = useState(0.3);
  const [ekf, setEkf] = useState(false);
  const [running, setRunning] = useState(mode !== 'odom');
  const { report, badge } = useResult(onResult);

  const init = (): Pose => (mode === 'odom' ? { x: 1.5, y: 1.2, th: 0 } : { x: 1.2, y: 1.2, th: 0 });
  const st = useRef({
    p: init(),
    est: init(),
    P: [
      [0.0001, 0, 0],
      [0, 0.0001, 0],
      [0, 0, 0.0001],
    ] as M,
    t: 0,
    goal: 0,
    wp: 0,
    laps: 0,
    trail: [] as [number, number][],
    etrail: [] as [number, number][],
    rays: [] as [number, number][],
    lastMeas: 0,
    finished: false,
    finalErr: 0,
    rnd: rng(3),
  });

  const reset = () => {
    const s = st.current;
    s.p = init();
    s.est = init();
    s.P = [
      [0.0001, 0, 0],
      [0, 0.0001, 0],
      [0, 0, 0.0001],
    ];
    s.t = 0;
    s.goal = 0;
    s.wp = 0;
    s.laps = 0;
    s.trail = [];
    s.etrail = [];
    s.finished = false;
    s.rnd = rng(3);
    setWl(0);
    setWr(0);
    setRunning(mode !== 'odom');
  };
  useEffect(reset, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const physics = (dt: number) => {
    const s = st.current;
    if (s.finished) return;
    s.t += dt;
    if (mode === 'drive') {
      const v = (RW * (wr + wl)) / 2;
      const w = (RW * (wr - wl)) / B;
      s.p = step(s.p, v, w, dt);
      s.p.x = Math.max(0.15, Math.min(W - 0.15, s.p.x));
      s.p.y = Math.max(0.15, Math.min(H - 0.15, s.p.y));
      const ok = Math.hypot(s.p.x - PARK.x, s.p.y - PARK.y) < 0.15 && Math.abs(wrapPi(s.p.th - PARK.th)) < 10 * (Math.PI / 180) && Math.abs(v) < 0.02;
      if (ok) {
        s.finished = true;
        report({ stars: s.t < 25 ? 3 : s.t < 45 ? 2 : 1, detail: `aparcado en ${s.t.toFixed(1)} s` });
      }
    } else if (mode === 'goal') {
      const g = GOALS[s.goal];
      const dx = g.x - s.p.x;
      const dy = g.y - s.p.y;
      const rho = Math.hypot(dx, dy);
      const alpha = wrapPi(Math.atan2(dy, dx) - s.p.th);
      const beta = wrapPi(g.th - s.p.th - alpha);
      const v = Math.min(0.7, kr * rho);
      const w = Math.max(-3, Math.min(3, ka * alpha - kb * beta));
      s.p = step(s.p, v, w, dt);
      if (rho < 0.1 && Math.abs(wrapPi(s.p.th - g.th)) < 0.35) {
        s.goal++;
        if (s.goal >= GOALS.length) {
          s.finished = true;
          report({ stars: s.t < 30 ? 3 : s.t < 50 ? 2 : 1, detail: `4 metas en ${s.t.toFixed(1)} s` });
        }
      }
      if (s.t > 120) s.finished = true;
    } else {
      // Odometría: el controlador usa la pose ESTIMADA
      const [gx, gy] = LOOP[s.wp];
      const e = s.est;
      const head = wrapPi(Math.atan2(gy - e.y, gx - e.x) - e.th);
      const v = Math.abs(head) > 0.6 ? 0.05 : 0.45;
      const w = Math.max(-2, Math.min(2, 3 * head));
      const wR = (v + (w * B) / 2) / RW;
      const wL = (v - (w * B) / 2) / RW;
      // Mundo real: la rueda derecha mide un 0,2 % más (desgaste/neumático) y hay deslizamiento aleatorio
      const vR = wR * RW * 1.002 * (1 + 0.02 * s.rnd.gauss());
      const vL = wL * RW * (1 + 0.02 * s.rnd.gauss());
      s.p = step(s.p, (vR + vL) / 2, (vR - vL) / B, dt);
      // Odometría con el modelo nominal
      const dsR = wR * RW * dt;
      const dsL = wL * RW * dt;
      const ds = (dsR + dsL) / 2;
      const dth = (dsR - dsL) / B;
      const F = [
        [1, 0, -ds * Math.sin(e.th + dth / 2)],
        [0, 1, ds * Math.cos(e.th + dth / 2)],
        [0, 0, 1],
      ];
      s.est = step(e, ds / dt, dth / dt, dt);
      const q = Math.abs(ds);
      s.P = mAdd(mMul(mMul(F, s.P), mT(F)), [
        [0.0004 * q, 0, 0],
        [0, 0.0004 * q, 0],
        [0, 0, 0.0004 * q],
      ]);
      // Corrección EKF con distancia y rumbo a balizas conocidas
      if (ekf && s.t - s.lastMeas > 0.5) {
        s.lastMeas = s.t;
        s.rays = [];
        for (const [lx, ly] of LANDMARKS) {
          const tr = Math.hypot(lx - s.p.x, ly - s.p.y);
          if (tr > 4.5) continue;
          const zr = tr + 0.03 * s.rnd.gauss();
          const zb = wrapPi(Math.atan2(ly - s.p.y, lx - s.p.x) - s.p.th + 0.02 * s.rnd.gauss());
          const dx = lx - s.est.x;
          const dy = ly - s.est.y;
          const q2 = dx * dx + dy * dy;
          const sq = Math.sqrt(q2);
          const Hm = [
            [-dx / sq, -dy / sq, 0],
            [dy / q2, -dx / q2, -1],
          ];
          const S = mAdd(mMul(mMul(Hm, s.P), mT(Hm)), [
            [0.03 ** 2, 0],
            [0, 0.02 ** 2],
          ]);
          const K = mMul(mMul(s.P, mT(Hm)), mInv(S));
          const inn = [zr - sq, wrapPi(zb - (Math.atan2(dy, dx) - s.est.th))];
          s.est = {
            x: s.est.x + K[0][0] * inn[0] + K[0][1] * inn[1],
            y: s.est.y + K[1][0] * inn[0] + K[1][1] * inn[1],
            th: wrapPi(s.est.th + K[2][0] * inn[0] + K[2][1] * inn[1]),
          };
          const KH = mMul(K, Hm);
          s.P = mMul(
            KH.map((r, i) => r.map((v, j) => (i === j ? 1 : 0) - v)),
            s.P,
          );
          s.rays.push([lx, ly]);
        }
      }
      if (Math.hypot(gx - s.est.x, gy - s.est.y) < 0.15) {
        s.wp = (s.wp + 1) % LOOP.length;
        if (s.wp === 0) {
          s.laps++;
          if (s.laps >= 2) {
            s.finished = true;
            s.finalErr = Math.hypot(s.p.x - s.est.x, s.p.y - s.est.y);
            const e2 = s.finalErr;
            const stars = e2 < 0.08 ? 3 : e2 < 0.15 ? 2 : e2 < 0.3 ? 1 : 0;
            if (stars) report({ stars, detail: `error final ${(e2 * 100).toFixed(0)} cm` });
            setRunning(false);
          }
        }
      }
    }
    if (Math.round(s.t / dt) % 6 === 0) {
      s.trail.push([s.p.x, s.p.y]);
      if (mode === 'odom') s.etrail.push([s.est.x, s.est.y]);
      if (s.trail.length > 3000) s.trail.shift();
      if (s.etrail.length > 3000) s.etrail.shift();
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    if (running) {
      const speed = mode === 'odom' ? 3 : 1;
      const n = 8;
      for (let i = 0; i < n * speed; i++) physics(dt / n);
    }
    const s = st.current;
    const S = Math.min(w / W, h / H);
    const ox = (w - W * S) / 2;
    const oy = (h + H * S) / 2;
    const P = (x: number, y: number): [number, number] => [ox + x * S, oy - y * S];
    drawGrid(ctx, w, h, S / 2, ox, oy);
    ctx.strokeStyle = COLORS.axis;
    ctx.strokeRect(ox, oy - H * S, W * S, H * S);

    if (mode === 'drive') {
      const [px, py] = P(PARK.x, PARK.y);
      ctx.strokeStyle = COLORS.lime;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(px - 0.22 * S, py - 0.3 * S, 0.44 * S, 0.6 * S);
      ctx.setLineDash([]);
      ctx.fillStyle = '#334155';
      ctx.fillRect(px - 0.4 * S, py - 0.5 * S, 0.16 * S, 1.0 * S);
      ctx.fillRect(px + 0.24 * S, py - 0.5 * S, 0.16 * S, 1.0 * S);
      label(ctx, 'APARCA AQUÍ (mirando ↑)', px - 0.9 * S, py + 0.75 * S, COLORS.lime, 11);
    }
    if (mode === 'goal') {
      GOALS.forEach((g, i) => {
        const [gx, gy] = P(g.x, g.y);
        const col = i < s.goal ? COLORS.dim : i === s.goal ? COLORS.lime : 'rgba(163,230,53,0.4)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx, gy, 0.1 * S, 0, Math.PI * 2);
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(g.th) * 0.3 * S, gy - Math.sin(g.th) * 0.3 * S);
        ctx.stroke();
        label(ctx, String(i + 1), gx + 8, gy - 8, col, 12);
      });
    }
    if (mode === 'odom') {
      ctx.strokeStyle = 'rgba(163,230,53,0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      LOOP.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      for (const [lx, ly] of LANDMARKS) {
        const [x, y] = P(lx, ly);
        ctx.fillStyle = ekf ? COLORS.amber : '#475569';
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x + 8, y + 6);
        ctx.lineTo(x - 8, y + 6);
        ctx.closePath();
        ctx.fill();
      }
      if (ekf) {
        ctx.strokeStyle = 'rgba(245,158,11,0.35)';
        for (const [lx, ly] of s.rays) {
          ctx.beginPath();
          ctx.moveTo(...P(s.p.x, s.p.y));
          ctx.lineTo(...P(lx, ly));
          ctx.stroke();
        }
      }
      ctx.strokeStyle = 'rgba(56,189,248,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      s.etrail.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
      ctx.stroke();
      // Elipse 2σ de posición
      const a = s.P[0][0];
      const b = s.P[0][1];
      const c = s.P[1][1];
      const tr = (a + c) / 2;
      const disc = Math.sqrt(((a - c) / 2) ** 2 + b * b);
      const [ex, ey] = P(s.est.x, s.est.y);
      ctx.strokeStyle = COLORS.violet;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 2 * Math.sqrt(tr + disc) * S, 2 * Math.sqrt(Math.max(0, tr - disc)) * S, -0.5 * Math.atan2(2 * b, a - c), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(248,250,252,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    s.trail.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
    ctx.stroke();

    const robot = (p: Pose, col: string, fill: boolean) => {
      const [x, y] = P(p.x, p.y);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-p.th);
      ctx.fillStyle = fill ? col : 'transparent';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 0.2 * S, 0, Math.PI * 2);
      if (fill) ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      if (fill) {
        ctx.fillRect(-0.08 * S, -0.19 * S, 0.16 * S, 0.06 * S);
        ctx.fillRect(-0.08 * S, 0.13 * S, 0.16 * S, 0.06 * S);
      }
      ctx.strokeStyle = fill ? '#0f172a' : col;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0.2 * S, 0);
      ctx.stroke();
      ctx.restore();
    };
    if (mode === 'odom') robot(s.est, COLORS.sky, false);
    robot(s.p, mode === 'odom' ? COLORS.white : COLORS.sky, true);
    label(ctx, `t = ${s.t.toFixed(1)} s`, 10, 18, COLORS.dim, 11);
    if (mode === 'odom') {
      label(ctx, `blanco = robot real · azul = lo que cree la odometría${ekf ? ' + EKF' : ''} · vuelta ${Math.min(s.laps + 1, 2)}/2`, 10, h - 10, COLORS.text, 11);
    }
    if (s.finished && mode !== 'odom') label(ctx, '¡Completado!', w / 2, h / 2, COLORS.lime, 22, 'center');
  };

  const s = st.current;
  const v = (RW * (wr + wl)) / 2;
  const om = (RW * (wr - wl)) / B;
  useTicker(150);

  return (
    <SimShell
      goal={
        mode === 'drive' ? (
          <>
            Conduces controlando <b>cada rueda por separado</b> (como un robot real). Aparca dentro del recuadro verde mirando hacia arriba y parado. ★★★ en
            &lt; 25 s.
          </>
        ) : mode === 'goal' ? (
          <>
            Ajusta el controlador polar (ρ, α, β) para visitar las 4 metas <b>con la orientación pedida</b>. Estabilidad: k_ρ &gt; 0, k_β &gt; 0 aquí (signo
            ya incluido) y k_α &gt; k_ρ. ★★★ en &lt; 30 s.
          </>
        ) : (
          <>
            El robot da 2 vueltas al circuito usando su <b>odometría</b>. Una rueda es un 0,2 % mayor de lo que cree. Mira cuánto se pierde y luego activa
            el <b>EKF con balizas</b>. Meta: error final &lt; 30 cm (★★★ &lt; 8 cm).
          </>
        )
      }
      status={badge}
      side={
        <>
          {mode === 'drive' && (
            <>
              <Slider label="ω rueda izquierda" value={wl} min={-12} max={12} step={0.5} digits={1} unit="rad/s" onChange={setWl} />
              <Slider label="ω rueda derecha" value={wr} min={-12} max={12} step={0.5} digits={1} unit="rad/s" onChange={setWr} />
              <div className="grid grid-cols-2 gap-2">
                <Stat k="v = r(ωR+ωL)/2" v={`${v.toFixed(2)} m/s`} />
                <Stat k="ω = r(ωR−ωL)/b" v={`${om.toFixed(2)} rad/s`} />
              </div>
              <Btn
                onClick={() => {
                  setWl(0);
                  setWr(0);
                }}
              >
                Parar ruedas
              </Btn>
            </>
          )}
          {mode === 'goal' && (
            <>
              <Slider label="k_ρ (avance)" value={kr} min={0} max={2} step={0.05} onChange={setKr} />
              <Slider label="k_α (apuntar a la meta)" value={ka} min={0} max={6} step={0.1} onChange={setKa} />
              <Slider label="k_β (orientación final)" value={kb} min={0} max={3} step={0.05} onChange={setKb} />
              <Stat k="Meta" v={`${Math.min(s.goal + 1, 4)} / 4`} />
            </>
          )}
          {mode === 'odom' && (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={ekf} onChange={(e) => setEkf(e.target.checked)} disabled={running} /> EKF con balizas (distancia + rumbo)
              </label>
              <Btn
                variant="primary"
                onClick={() => {
                  reset();
                  setRunning(true);
                }}
              >
                Lanzar 2 vueltas
              </Btn>
              <Stat k="Error real vs estimado" v={`${(Math.hypot(s.p.x - s.est.x, s.p.y - s.est.y) * 100).toFixed(1)} cm`} />
              <Stat k="σ posición (EKF)" v={`${(Math.sqrt(s.P[0][0] + s.P[1][1]) * 100).toFixed(1)} cm`} />
            </>
          )}
          {mode !== 'odom' && <Btn onClick={reset}>Reiniciar</Btn>}
        </>
      }
    >
      <SimCanvas draw={draw} height={420} />
    </SimShell>
  );
}
