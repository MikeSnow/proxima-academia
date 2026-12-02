// Aterrizaje propulsado: "suicide burn" 1D con masa variable (Tsiolkovsky) y aterrizador 2D pilotado.
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, useKeys, useTicker, plot } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';

export const RK = { dry: 22000, fuel: 6000, thrust: 700000, isp: 282, g: 9.81, h0: 3000, v0: -180 };
const G0 = 9.80665;

/**
 * Simulación 1D: caída libre (analítica) hasta hIgn y encendido a máximo empuje.
 * El motor se corta cuando la velocidad deja de ser negativa; si queda altura, vuelve a caer.
 */
export function suicideBurn(hIgn: number) {
  const { dry, fuel, thrust, isp, g, h0, v0 } = RK;
  const tr: [number, number, number][] = [];
  const hI = Math.min(hIgn, h0);
  // Fase balística exacta: v² = v0² + 2 g (h0 − h)
  const vI = -Math.sqrt(v0 * v0 + 2 * g * (h0 - hI));
  const tFall = (vI - v0) / -g;
  for (let k = 0; k <= 40; k++) {
    const t = (k / 40) * tFall;
    tr.push([t, h0 + v0 * t - 0.5 * g * t * t, v0 - g * t]);
  }
  let h = hI;
  let v = vI;
  let m = dry + fuel;
  let t = tFall;
  const dt = 0.001;
  const mdot = thrust / (isp * G0);
  let n = 0;
  while (h > 0 && v < 0 && m > dry) {
    const a = thrust / m - g;
    const vPrev = v;
    v += a * dt;
    h += 0.5 * (vPrev + v) * dt;
    m -= mdot * dt;
    t += dt;
    if (++n % 100 === 0) tr.push([t, h, v]);
  }
  let vTouch: number;
  if (h <= 0) {
    // ha llegado al suelo aún frenando: corregimos el sobrepaso del último paso
    const a = thrust / m - g;
    vTouch = -Math.sqrt(Math.max(0, v * v - 2 * a * -h));
  } else {
    // se ha parado (o sin combustible) en el aire: cae libremente desde h con velocidad v
    vTouch = -Math.sqrt(v * v + 2 * g * h);
    const tUp = v / g;
    const hTop = h + (v * v) / (2 * g);
    const tDown = Math.sqrt((2 * hTop) / g);
    for (let k = 1; k <= 20; k++) {
      const tt = (k / 20) * (tUp + tDown);
      tr.push([t + tt, Math.max(0, h + v * tt - 0.5 * g * tt * tt), v - g * tt]);
    }
    t += tUp + tDown;
  }
  tr.push([t, 0, vTouch]);
  return { vTouch, fuelLeft: m - dry, tr, t };
}

/** Altitud de encendido ideal si la masa fuese constante (la cuenta de servilleta). */
export function naiveIgnition() {
  const { dry, fuel, thrust, g, h0, v0 } = RK;
  const a = thrust / (dry + fuel) - g;
  // caída libre desde h0 con v0 hasta h: v² = v0² + 2g(h0 - h); frenada: v² = 2 a h
  return (v0 * v0 + 2 * g * h0) / (2 * (a + g));
}

export function burnStars(vTouch: number) {
  const s = Math.abs(vTouch);
  return s < 2 ? 3 : s < 3.5 ? 2 : s < 5 ? 1 : 0;
}

const LND = { m0: 1500, dry: 1100, thrust: 26000, isp: 300, g: 9.81, alpha: 1.2 };

export default function RocketSim({ mode = 'suicide', onResult }: SimProps) {
  const [hCoarse, setHCoarse] = useState(1500);
  const [hFine, setHFine] = useState(0);
  const hIgn = hCoarse + hFine;
  const [res, setRes] = useState<ReturnType<typeof suicideBurn> | null>(null);
  const keys = useKeys();
  const { report, badge } = useResult(onResult);
  useTicker(150);
  const play = useRef(0);
  const init = () => ({ x: -320, z: 1400, vx: 22, vz: -45, th: 0.2, om: 0, m: LND.m0, t: 0, status: 'vuela' as 'vuela' | 'ok' | 'choque', thr: false, trail: [] as [number, number][] });
  const L = useRef(init());
  useEffect(() => {
    L.current = init();
  }, [mode]);

  const launch = () => {
    const r = suicideBurn(hIgn);
    setRes(r);
    play.current = 0;
    const st = burnStars(r.vTouch);
    if (st) report({ stars: st, detail: `toma a ${Math.abs(r.vTouch).toFixed(2)} m/s, quedan ${r.fuelLeft.toFixed(0)} kg` });
  };

  const draw1D = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const gx = 40;
    const gy = h - 30;
    const scale = (h - 70) / RK.h0;
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, gy, w * 0.35, 30);
    ctx.fillStyle = COLORS.lime;
    ctx.fillRect(gx + 30, gy - 3, 60, 4);
    const ignY = gy - hIgn * scale;
    ctx.strokeStyle = 'rgba(245,158,11,0.6)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(10, ignY);
    ctx.lineTo(w * 0.35 - 10, ignY);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, `encendido ${hIgn.toFixed(0)} m`, 12, ignY - 6, COLORS.amber, 11);
    let hh = RK.h0;
    let vv = RK.v0;
    let on = false;
    if (res) {
      play.current = Math.min(res.t, play.current + dt);
      let k = 0;
      while (k < res.tr.length - 1 && res.tr[k + 1][0] <= play.current) k++;
      [, hh, vv] = res.tr[k];
      on = hh <= hIgn + 0.5 && vv < 0 && k < res.tr.length - 1 && res.tr[k + 1][2] > vv;
    }
    const ry = gy - Math.max(0, hh) * scale;
    const rx = gx + 60;
    ctx.fillStyle = COLORS.white;
    ctx.fillRect(rx - 6, ry - 46, 12, 46);
    ctx.beginPath();
    ctx.moveTo(rx - 6, ry - 46);
    ctx.lineTo(rx, ry - 58);
    ctx.lineTo(rx + 6, ry - 46);
    ctx.fill();
    if (on) {
      ctx.fillStyle = COLORS.amber;
      ctx.beginPath();
      ctx.moveTo(rx - 5, ry);
      ctx.lineTo(rx, ry + 20 + Math.random() * 10);
      ctx.lineTo(rx + 5, ry);
      ctx.fill();
    }
    label(ctx, `h ${Math.max(0, hh).toFixed(0)} m`, rx + 14, ry - 30, COLORS.text, 11);
    label(ctx, `v ${vv.toFixed(1)} m/s`, rx + 14, ry - 16, COLORS.text, 11);
    if (res && play.current >= res.t) {
      const s = Math.abs(res.vTouch);
      label(ctx, s < 5 ? '¡Aterrizaje!' : '💥 Impacto', rx + 14, gy - 60, s < 5 ? COLORS.lime : COLORS.rose, 16);
    }
    const px = w * 0.37;
    if (res) {
      const shown = res.tr.filter((r) => r[0] <= play.current);
      plot(ctx, px, 10, w - px - 10, h - 20, [{ data: shown.map((r) => [r[1], -r[2]]), color: COLORS.sky, label: 'trayectoria' }], {
        xMin: 0,
        xMax: RK.h0,
        yMin: 0,
        yMax: 260,
        title: 'diagrama de fase: velocidad de descenso [m/s] vs altitud [m]',
        xLabel: 'altitud →',
      });
    } else label(ctx, 'Elige la altitud de encendido y lanza', px + 20, h / 2, COLORS.dim, 13);
  };

  const physics2D = (dt: number) => {
    const s = L.current;
    if (s.status !== 'vuela') return;
    const k = keys.current;
    s.thr = (k.has('arrowup') || k.has('w')) && s.m > LND.dry;
    const rot = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0);
    s.om += rot * LND.alpha * dt;
    s.om *= 1 - 0.8 * dt;
    s.th += s.om * dt;
    const T = s.thr ? LND.thrust : 0;
    s.vx += ((T * Math.sin(s.th)) / s.m) * dt;
    s.vz += ((T * Math.cos(s.th)) / s.m - LND.g) * dt;
    if (s.thr) s.m -= (LND.thrust / (LND.isp * G0)) * dt;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.t += dt;
    if (s.z <= 0) {
      s.z = 0;
      const ok = Math.abs(s.x) < 15 && Math.abs(s.vz) < 3 && Math.abs(s.vx) < 1.5 && Math.abs(s.th) < 0.14;
      s.status = ok ? 'ok' : 'choque';
      if (ok) {
        const fuel = s.m - LND.dry;
        report({ stars: fuel > 140 ? 3 : fuel > 80 ? 2 : 1, detail: `combustible restante ${fuel.toFixed(0)} kg` });
      }
    }
    if (Math.round(s.t / dt) % 10 === 0) s.trail.push([s.x, s.z]);
  };

  const draw2D = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    for (let i = 0; i < 10; i++) physics2D(dt / 10);
    const s = L.current;
    const S = Math.min(w / 900, (h - 40) / 1550);
    const P = (x: number, z: number): [number, number] => [w / 2 + x * S, h - 30 - z * S];
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, h - 30, w, 30);
    const [px, py] = P(0, 0);
    ctx.fillStyle = COLORS.lime;
    ctx.fillRect(px - 15 * S - 4, py - 3, 30 * S + 8, 5);
    ctx.strokeStyle = 'rgba(248,250,252,0.3)';
    ctx.beginPath();
    s.trail.forEach(([x, z], i) => (i ? ctx.lineTo(...P(x, z)) : ctx.moveTo(...P(x, z))));
    ctx.stroke();
    const [rx, ry] = P(s.x, s.z);
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(s.th);
    ctx.fillStyle = COLORS.white;
    ctx.fillRect(-5, -34, 10, 34);
    ctx.strokeStyle = COLORS.white;
    ctx.beginPath();
    ctx.moveTo(-5, -2);
    ctx.lineTo(-11, 4);
    ctx.moveTo(5, -2);
    ctx.lineTo(11, 4);
    ctx.stroke();
    if (s.thr) {
      ctx.fillStyle = COLORS.amber;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(0, 16 + Math.random() * 10);
      ctx.lineTo(4, 0);
      ctx.fill();
    }
    ctx.restore();
    label(ctx, `alt ${s.z.toFixed(0)} m · vx ${s.vx.toFixed(1)} · vz ${s.vz.toFixed(1)} m/s · θ ${((s.th * 180) / Math.PI).toFixed(0)}°`, 10, 18, COLORS.text, 12);
    label(ctx, `combustible ${(s.m - LND.dry).toFixed(0)} kg`, 10, 34, s.m - LND.dry < 60 ? COLORS.rose : COLORS.text, 12);
    if (s.status === 'ok') label(ctx, '¡Aterrizado!', w / 2, h / 2, COLORS.lime, 22, 'center');
    if (s.status === 'choque') label(ctx, '💥 Fallo: demasiado rápido, inclinado o fuera de la plataforma', w / 2, h / 2, COLORS.rose, 16, 'center');
  };

  const naive = naiveIgnition();
  const s = L.current;
  return (
    <SimShell
      goal={
        mode === 'suicide' ? (
          <>
            Un booster cae a 180 m/s desde 3 km. Tiene un único encendido a <b>empuje máximo</b> (no puede regular ni flotar) que se corta al pararse.
            Elige la altitud de encendido para tocar suelo a &lt; 5 m/s (las patas lo aguantan; ★★★ &lt; 2 m/s). Recuerda que la masa baja al quemar combustible.
          </>
        ) : (
          <>
            Aterriza en la plataforma verde: ↑ motor, ←/→ giro (RCS). Toma: |vz| &lt; 3 m/s, |vx| &lt; 1,5 m/s, inclinación &lt; 8°. Las estrellas dependen del
            combustible que te sobre.
          </>
        )
      }
      status={badge}
      side={
        mode === 'suicide' ? (
          <>
            <Slider label="Altitud de encendido (grueso)" value={hCoarse} min={300} max={3000} step={10} digits={0} unit="m" onChange={setHCoarse} />
            <Slider label="Ajuste fino" value={hFine} min={-10} max={10} step={0.1} digits={1} unit="m" onChange={setHFine} />
            <Stat k="Encendido a" v={`${hIgn.toFixed(1)} m`} />
            <Btn variant="primary" onClick={launch}>
              Lanzar descenso
            </Btn>
            <div className="grid grid-cols-2 gap-2">
              <Stat k="Masa inicial" v={`${(RK.dry + RK.fuel) / 1000} t`} />
              <Stat k="Empuje / Isp" v={`${RK.thrust / 1000} kN / ${RK.isp} s`} />
              <Stat k="T/W inicial" v={(RK.thrust / ((RK.dry + RK.fuel) * RK.g)).toFixed(2)} />
              <Stat k="ṁ = T/(Isp g₀)" v={`${(RK.thrust / (RK.isp * G0)).toFixed(0)} kg/s`} />
              {res && <Stat k="v de toma" v={`${res.vTouch.toFixed(2)} m/s`} good={Math.abs(res.vTouch) < 5} />}
              {res && <Stat k="Combustible restante" v={`${res.fuelLeft.toFixed(0)} kg`} />}
            </div>
            <details className="text-xs text-slate-400">
              <summary className="cursor-pointer text-slate-300">Cuenta de servilleta (masa constante)</summary>
              <p className="mt-1">
                Con masa constante saldría h ≈ {naive.toFixed(0)} m. ¿Por qué el valor real es <b>menor</b>?
              </p>
            </details>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-300">Teclado: ↑ motor · ← → girar. Gira primero para matar la velocidad horizontal y luego frena.</p>
            <div className="grid grid-cols-2 gap-2">
              <Stat k="Altitud" v={`${s.z.toFixed(0)} m`} />
              <Stat k="Combustible" v={`${(s.m - LND.dry).toFixed(0)} kg`} />
              <Stat k="vx" v={`${s.vx.toFixed(1)} m/s`} good={Math.abs(s.vx) < 1.5} />
              <Stat k="vz" v={`${s.vz.toFixed(1)} m/s`} good={Math.abs(s.vz) < 3} />
            </div>
            <Btn
              variant="primary"
              onClick={() => {
                L.current = init();
              }}
            >
              Reiniciar
            </Btn>
          </>
        )
      }
    >
      <SimCanvas draw={mode === 'suicide' ? draw1D : draw2D} height={440} />
    </SimShell>
  );
}
