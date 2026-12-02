// Hill/CW en 3D: movimiento fuera del plano y elipse de seguridad (separación de vectores e/i).
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { CWState, cwPropagate } from '../lib/orbital';
import { N_LEO, P_LEO, nmcInfo } from './CwSim';
import { LiveEquation } from '../components/LiveEquation';

/** Analiza una órbita relativa: deriva, centro, amplitud fuera de plano y distancia mínima al eje V-bar. */
export function safetyInfo(s: CWState, n = N_LEO) {
  const nm = nmcInfo(s, n);
  let minAxis = Infinity;
  let minRange = Infinity;
  for (let i = 0; i < 180; i++) {
    const p = cwPropagate(s, n, (i / 180) * ((2 * Math.PI) / n));
    minAxis = Math.min(minAxis, Math.hypot(p.x, p.z));
    minRange = Math.min(minRange, Math.hypot(p.x, p.y, p.z));
  }
  const zAmp = Math.hypot(s.z, s.vz / n);
  return { ...nm, minAxis, minRange, zAmp };
}

export default function Cw3dSim({ onResult }: SimProps) {
  const [dvMag, setDvMag] = useState(0.05);
  const [warp, setWarp] = useState(60);
  const { report, badge } = useResult(onResult);
  useTicker(150);
  const init = () => ({ s: { x: 0, y: -200, z: 0, vx: 0, vy: 0, vz: 0 } as CWState, t: 0, dv: 0, trail: [] as [number, number, number][], done: false, log: [] as string[] });
  const st = useRef(init());
  const view = useRef({ az: -0.9, el: 0.35, drag: false, lx: 0, ly: 0 });
  useEffect(() => {
    st.current = init();
  }, []);

  const impulse = (dx: number, dy: number, dz: number, n: string) => {
    const s = st.current;
    s.s = { ...s.s, vx: s.s.vx + dx, vy: s.s.vy + dy, vz: s.s.vz + dz };
    s.dv += Math.hypot(dx, dy, dz);
    s.log.unshift(`t=${(s.t / P_LEO).toFixed(2)} órb · ${n} ${dvMag.toFixed(3)}`);
    s.log = s.log.slice(0, 5);
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current;
    const step = dt * warp;
    s.s = cwPropagate(s.s, N_LEO, step);
    s.t += step;
    const last = s.trail[s.trail.length - 1];
    if (!last || Math.hypot(s.s.x - last[0], s.s.y - last[1], s.s.z - last[2]) > 2) s.trail.push([s.s.x, s.s.y, s.s.z]);
    if (s.trail.length > 2500) s.trail.shift();
    if (!s.done && s.dv > 0 && s.t > 0.3 * P_LEO) {
      const si = safetyInfo(s.s);
      if (Math.abs(si.driftPerOrbit) < 5 && Math.abs(si.yc) < 40 && si.zAmp > 30 && si.minAxis > 25) {
        s.done = true;
        report({ stars: s.dv <= 0.25 ? 3 : s.dv <= 0.5 ? 2 : 1, detail: `elipse de seguridad: mín. ${si.minAxis.toFixed(0)} m al eje V, Δv ${s.dv.toFixed(3)}` });
      }
    }
    const v = view.current;
    const S = Math.min(w, h) / 2 / 260;
    // ejes: R arriba (z pantalla), V derecha, H profundidad
    const proj = (x: number, y: number, z: number): [number, number] => {
      const X = y; // V
      const Y = z; // H
      const Z = x; // R
      const u = Math.cos(v.az) * X - Math.sin(v.az) * Y;
      const d = Math.sin(v.az) * X + Math.cos(v.az) * Y;
      const vv = Math.cos(v.el) * Z - Math.sin(v.el) * d;
      return [w / 2 + u * S, h / 2 - vv * S];
    };
    const axis = (a: [number, number, number], col: string, txt: string) => {
      const o = proj(0, 0, 0);
      const e = proj(...a);
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(o[0], o[1]);
      ctx.lineTo(e[0], e[1]);
      ctx.stroke();
      label(ctx, txt, e[0] + 4, e[1], col, 11);
    };
    // eje V-bar completo (zona peligrosa)
    const vb1 = proj(0, -260, 0);
    const vb2 = proj(0, 260, 0);
    ctx.strokeStyle = 'rgba(251,113,133,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(vb1[0], vb1[1]);
    ctx.lineTo(vb2[0], vb2[1]);
    ctx.stroke();
    ctx.lineWidth = 1;
    axis([120, 0, 0], COLORS.sky, '+R');
    axis([0, 0, 120], COLORS.lime, '+H (normal)');
    label(ctx, 'eje V-bar (si la deriva es incierta, cruzarlo es peligroso)', vb2[0] - 330, vb2[1] + 16, COLORS.rose, 11);
    // predicción
    ctx.strokeStyle = 'rgba(56,189,248,0.55)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const p = cwPropagate(s.s, N_LEO, (i / 120) * P_LEO);
      const q = proj(p.x, p.y, p.z);
      if (i) ctx.lineTo(q[0], q[1]);
      else ctx.moveTo(q[0], q[1]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(248,250,252,0.7)';
    ctx.beginPath();
    s.trail.forEach((p, i) => {
      const q = proj(...p);
      if (i) ctx.lineTo(q[0], q[1]);
      else ctx.moveTo(q[0], q[1]);
    });
    ctx.stroke();
    // sombra en el plano R-H (vista desde V): muestra si rodea el eje
    const o = proj(0, 0, 0);
    ctx.fillStyle = COLORS.amber;
    ctx.fillRect(o[0] - 5, o[1] - 5, 10, 10);
    const c = proj(s.s.x, s.s.y, s.s.z);
    ctx.fillStyle = COLORS.sky;
    ctx.beginPath();
    ctx.arc(c[0], c[1], 6, 0, Math.PI * 2);
    ctx.fill();
    // mini vista R-H
    const bx = w - 150;
    const by = 20;
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(bx, by, 130, 130);
    ctx.strokeStyle = COLORS.grid;
    ctx.strokeRect(bx, by, 130, 130);
    label(ctx, 'vista desde V: R vs H', bx + 4, by + 12, COLORS.dim, 10);
    ctx.strokeStyle = COLORS.violet;
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const p = cwPropagate(s.s, N_LEO, (i / 90) * P_LEO);
      const X = bx + 65 + (p.z / 200) * 60;
      const Y = by + 70 - (p.x / 200) * 60;
      if (i) ctx.lineTo(X, Y);
      else ctx.moveTo(X, Y);
    }
    ctx.stroke();
    ctx.fillStyle = COLORS.rose;
    ctx.beginPath();
    ctx.arc(bx + 65, by + 70, 3, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, `t = ${(s.t / P_LEO).toFixed(2)} órbitas · x${warp} · arrastra para girar`, 10, h - 10, COLORS.dim, 11);
    if (s.done) label(ctx, '¡Elipse de seguridad lograda!', w / 2, 24, COLORS.lime, 18, 'center');
  };

  const onPointer = (e: { x: number; y: number; type: string }) => {
    const v = view.current;
    if (e.type === 'down') Object.assign(v, { drag: true, lx: e.x, ly: e.y });
    else if (e.type === 'move' && v.drag) {
      v.az += (e.x - v.lx) * 0.01;
      v.el = Math.max(-1.4, Math.min(1.4, v.el + (e.y - v.ly) * 0.01));
      v.lx = e.x;
      v.ly = e.y;
    } else if (e.type === 'up') v.drag = false;
  };

  const s = st.current;
  const si = safetyInfo(s.s);
  const n = N_LEO;
  return (
    <SimShell
      goal={
        <>
          Construye una <b>elipse de seguridad</b>: una órbita relativa cerrada (deriva &lt; 5 m/órbita) centrada en el objetivo, con movimiento fuera del
          plano (≥ 30 m), que <b>nunca cruce el eje V-bar</b> (distancia mínima a él &gt; 25 m). Pista: el momento en que das el impulso en H importa.
          ★★★ con Δv ≤ 0,25 m/s.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Tamaño del impulso" value={dvMag} min={0.005} max={0.3} step={0.005} digits={3} unit="m/s" onChange={setDvMag} />
          <div className="grid grid-cols-3 gap-1">
            <Btn onClick={() => impulse(dvMag, 0, 0, '+R')}>+R</Btn>
            <Btn onClick={() => impulse(0, dvMag, 0, '+V')}>+V</Btn>
            <Btn onClick={() => impulse(0, 0, dvMag, '+H')}>+H</Btn>
            <Btn onClick={() => impulse(-dvMag, 0, 0, '−R')}>−R</Btn>
            <Btn onClick={() => impulse(0, -dvMag, 0, '−V')}>−V</Btn>
            <Btn onClick={() => impulse(0, 0, -dvMag, '−H')}>−H</Btn>
          </div>
          <Slider label="Aceleración del tiempo" value={warp} min={1} max={300} step={1} digits={0} unit="x" onChange={setWarp} />
          <Btn onClick={() => (st.current = init())}>Reiniciar</Btn>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Deriva / órbita" v={`${si.driftPerOrbit.toFixed(1)} m`} good={Math.abs(si.driftPerOrbit) < 5} />
            <Stat k="Centro y_c" v={`${si.yc.toFixed(0)} m`} good={Math.abs(si.yc) < 40} />
            <Stat k="Amplitud H" v={`${si.zAmp.toFixed(0)} m`} good={si.zAmp > 30} />
            <Stat k="Mín. al eje V" v={`${si.minAxis.toFixed(0)} m`} good={si.minAxis > 25} />
            <Stat k="Δv" v={`${s.dv.toFixed(3)} m/s`} />
            <Stat k="Fase (órbitas)" v={(s.t / P_LEO).toFixed(2)} />
          </div>
          <LiveEquation
            title="Ecuaciones de Hill (términos ahora, mm/s²)"
            rows={[
              { lhs: 'ẍ', terms: [{ tex: '3n²x', v: 3 * n * n * s.s.x * 1000 }, { tex: '2nẏ', v: 2 * n * s.s.vy * 1000 }] },
              { lhs: 'ÿ', terms: [{ tex: '−2nẋ', v: -2 * n * s.s.vx * 1000 }] },
              { lhs: 'z̈', terms: [{ tex: '−n²z', v: -n * n * s.s.z * 1000 }] },
            ]}
          />
          <div className="text-[11px] font-mono text-slate-400">{s.log.map((l, i) => <div key={i}>{l}</div>)}</div>
        </>
      }
    >
      <SimCanvas draw={draw} height={470} onPointer={onPointer} />
    </SimShell>
  );
}
