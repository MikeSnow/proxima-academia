// Brazo en un satélite que flota libre: conservación del momento, reacción de la base y jacobiano generalizado.
import { useEffect, useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, drawGrid, useTicker } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';

// masas, inercias y geometría
const MB = 60;
const IB = 15;
const M1 = 10;
const L1 = 1.2;
const M2 = 8;
const L2 = 1.0;
const I1 = (M1 * L1 * L1) / 12;
const I2 = (M2 * L2 * L2) / 12;
const MOUNT = 0.6;

type Q = number[]; // [xb, yb, thb, q1, q2]

export function bodies(q: Q) {
  const [xb, yb, tb, q1, q2] = q;
  const j1 = [xb + MOUNT * Math.cos(tb), yb + MOUNT * Math.sin(tb)];
  const f1 = tb + q1;
  const f2 = f1 + q2;
  const el = [j1[0] + L1 * Math.cos(f1), j1[1] + L1 * Math.sin(f1)];
  const tip = [el[0] + L2 * Math.cos(f2), el[1] + L2 * Math.sin(f2)];
  return {
    c: [
      [xb, yb],
      [j1[0] + (L1 / 2) * Math.cos(f1), j1[1] + (L1 / 2) * Math.sin(f1)],
      [el[0] + (L2 / 2) * Math.cos(f2), el[1] + (L2 / 2) * Math.sin(f2)],
    ],
    ang: [tb, f1, f2],
    j1,
    el,
    tip,
  };
}

const MASS = [MB, M1, M2];
const INER = [IB, I1, I2];

/** Jacobiano generalizado y velocidad de base para unas velocidades articulares, con momento total nulo. */
export function gjm(q: Q) {
  const h = 1e-6;
  const b0 = bodies(q);
  // derivadas numéricas de posiciones de cuerpos, ángulos y punta respecto a las 5 coordenadas
  const d = [0, 1, 2, 3, 4].map((k) => {
    const qq = [...q];
    qq[k] += h;
    const b = bodies(qq);
    return {
      c: b.c.map((c, i) => [(c[0] - b0.c[i][0]) / h, (c[1] - b0.c[i][1]) / h]),
      a: b.ang.map((a, i) => (a - b0.ang[i]) / h),
      t: [(b.tip[0] - b0.tip[0]) / h, (b.tip[1] - b0.tip[1]) / h],
    };
  });
  // matriz de momento 3×5: [Px, Py, L]
  const Mom = [0, 1, 2].map((row) =>
    d.map((dk) => {
      let s = 0;
      for (let i = 0; i < 3; i++) {
        if (row === 0) s += MASS[i] * dk.c[i][0];
        else if (row === 1) s += MASS[i] * dk.c[i][1];
        else s += MASS[i] * (b0.c[i][0] * dk.c[i][1] - b0.c[i][1] * dk.c[i][0]) + INER[i] * dk.a[i];
      }
      return s;
    }),
  );
  const Mb = Mom.map((r) => r.slice(0, 3));
  const Mm = Mom.map((r) => r.slice(3));
  const inv3 = (A: number[][]) => {
    const [a, b, c] = A[0];
    const [dd, e, f] = A[1];
    const [g, hh, i] = A[2];
    const det = a * (e * i - f * hh) - b * (dd * i - f * g) + c * (dd * hh - e * g);
    return [
      [(e * i - f * hh) / det, (c * hh - b * i) / det, (b * f - c * e) / det],
      [(f * g - dd * i) / det, (a * i - c * g) / det, (c * dd - a * f) / det],
      [(dd * hh - e * g) / det, (b * g - a * hh) / det, (a * e - b * dd) / det],
    ];
  };
  const Mbi = inv3(Mb);
  // ẋb = −Mb⁻¹ Mm q̇m  → B (3×2)
  const Bm = [0, 1, 2].map((r) => [0, 1].map((c) => -(Mbi[r][0] * Mm[0][c] + Mbi[r][1] * Mm[1][c] + Mbi[r][2] * Mm[2][c])));
  const Jb = [0, 1].map((r) => [0, 1, 2].map((k) => d[k].t[r]));
  const Jm = [0, 1].map((r) => [3, 4].map((k) => d[k].t[r]));
  const Jstar = [0, 1].map((r) => [0, 1].map((c) => Jm[r][c] + Jb[r][0] * Bm[0][c] + Jb[r][1] * Bm[1][c] + Jb[r][2] * Bm[2][c]));
  return { Jm, Jstar, Bm, tip: b0.tip };
}

const TARGETS: [number, number][] = [
  [1.9, 0.5],
  [0.7, 1.6],
  [1.6, 1.25],
];
const Q0: Q = [0, 0, 0, 0.6, 1.2];

export default function FloatArmSim({ onResult }: SimProps) {
  const [useGjm, setUseGjm] = useState(false);
  const [gain, setGain] = useState(0.4);
  const [running, setRunning] = useState(false);
  const [hit, setHit] = useState(0);
  const { report, badge } = useResult(onResult);
  useTicker(150);
  const st = useRef({ q: [...Q0], trail: [] as number[][], baseTrail: [] as number[][], start: [0, 0], maxDev: 0, maxRot: 0, captured: 0, msg: '', qStart: [...Q0] });
  const reset = () => {
    st.current = { q: [...Q0], trail: [], baseTrail: [], start: bodies(Q0).tip, maxDev: 0, maxRot: 0, captured: 0, msg: '', qStart: [...Q0] };
    setHit(0);
    setRunning(false);
  };
  useEffect(reset, []);

  const step = (dt: number) => {
    const s = st.current;
    const tgt = TARGETS[s.captured];
    if (!tgt) return;
    const g = gjm(s.q);
    const e = [tgt[0] - g.tip[0], tgt[1] - g.tip[1]];
    const dist = Math.hypot(e[0], e[1]);
    // velocidad deseada de la punta en línea recta, saturada
    const vmax = 0.15;
    const k = Math.min(gain, vmax / Math.max(dist, 1e-9));
    const vd = [k * e[0], k * e[1]];
    const J = useGjm ? g.Jstar : g.Jm;
    const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    if (Math.abs(det) < 1e-4) {
      s.msg = 'singularidad';
      return;
    }
    const qd = [(J[1][1] * vd[0] - J[0][1] * vd[1]) / det, (-J[1][0] * vd[0] + J[0][0] * vd[1]) / det];
    const xb = [0, 1, 2].map((r) => g.Bm[r][0] * qd[0] + g.Bm[r][1] * qd[1]);
    s.q = [s.q[0] + xb[0] * dt, s.q[1] + xb[1] * dt, s.q[2] + xb[2] * dt, s.q[3] + qd[0] * dt, s.q[4] + qd[1] * dt];
    const tip = bodies(s.q).tip;
    // desviación respecto a la recta inicio→objetivo
    const a = s.start;
    const ab = [tgt[0] - a[0], tgt[1] - a[1]];
    const L = Math.hypot(ab[0], ab[1]);
    const dev = Math.abs((tip[0] - a[0]) * ab[1] - (tip[1] - a[1]) * ab[0]) / L;
    s.maxDev = Math.max(s.maxDev, dev);
    s.maxRot = Math.max(s.maxRot, Math.abs(s.q[2]));
    s.trail.push(tip);
    if (s.trail.length > 1500) s.trail.shift();
    if (Math.hypot(tip[0] - tgt[0], tip[1] - tgt[1]) < 0.03) {
      const straight = s.maxDev < 0.05;
      s.msg = straight ? '¡Capturado en línea recta!' : `Capturado, pero la punta se desvió ${(s.maxDev * 100).toFixed(0)} cm de la recta`;
      if (straight) {
        s.captured++;
        setHit(s.captured);
        report({ stars: Math.min(3, s.captured), detail: `${s.captured}/3 capturas rectas, base girada ${((s.maxRot * 180) / Math.PI).toFixed(0)}°` });
        s.start = tip;
      } else {
        // intento fallido: el brazo vuelve a donde empezó para reintentarlo
        s.q = [...s.qStart];
        s.start = bodies(s.q).tip;
        s.trail = [];
        setRunning(false);
      }
      s.maxDev = 0;
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    if (running) for (let i = 0; i < 10; i++) step((dt * 2) / 10);
    const s = st.current;
    const S = Math.min(w / 5, h / 3.6);
    const ox = w * 0.3;
    const oy = h * 0.72;
    const P = (p: number[]): [number, number] => [ox + p[0] * S, oy - p[1] * S];
    drawGrid(ctx, w, h, S / 2, ox, oy);
    const b = bodies(s.q);
    // centro de masas del sistema (debe quedarse quieto)
    let cmx = 0;
    let cmy = 0;
    let mt = 0;
    b.c.forEach((c, i) => {
      cmx += MASS[i] * c[0];
      cmy += MASS[i] * c[1];
      mt += MASS[i];
    });
    const cm = P([cmx / mt, cmy / mt]);
    ctx.strokeStyle = COLORS.lime;
    ctx.beginPath();
    ctx.arc(cm[0], cm[1], 6, 0, Math.PI * 2);
    ctx.moveTo(cm[0] - 9, cm[1]);
    ctx.lineTo(cm[0] + 9, cm[1]);
    ctx.moveTo(cm[0], cm[1] - 9);
    ctx.lineTo(cm[0], cm[1] + 9);
    ctx.stroke();
    label(ctx, 'CM del sistema (no se mueve)', cm[0] + 10, cm[1] + 18, COLORS.lime, 10);
    // objetivos
    TARGETS.forEach((t, i) => {
      const p = P(t);
      ctx.strokeStyle = i < s.captured ? COLORS.dim : i === s.captured ? COLORS.amber : 'rgba(245,158,11,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(p[0] - 7, p[1] - 7, 14, 14);
      ctx.beginPath();
      ctx.moveTo(p[0], p[1] - 10);
      ctx.lineTo(p[0], p[1] + 10);
      ctx.stroke();
      label(ctx, `F${i + 1}`, p[0] + 10, p[1] - 8, ctx.strokeStyle as string, 11);
    });
    ctx.lineWidth = 1;
    // recta ideal
    const tgt = TARGETS[s.captured];
    if (tgt) {
      ctx.strokeStyle = 'rgba(245,158,11,0.4)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(...P(s.start));
      ctx.lineTo(...P(tgt));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = 'rgba(56,189,248,0.6)';
    ctx.beginPath();
    s.trail.forEach((p, i) => (i ? ctx.lineTo(...P(p)) : ctx.moveTo(...P(p))));
    ctx.stroke();
    // base
    const [xb, yb, tb] = s.q;
    ctx.save();
    ctx.translate(...P([xb, yb]));
    ctx.rotate(-tb);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-0.6 * S, -0.6 * S, 1.2 * S, 1.2 * S);
    ctx.fillStyle = 'rgba(56,189,248,0.35)';
    ctx.fillRect(-0.4 * S, 0.6 * S, 0.8 * S, 0.9 * S);
    ctx.fillRect(-0.4 * S, -1.5 * S, 0.8 * S, 0.9 * S);
    ctx.strokeStyle = COLORS.rose;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-0.6 * S, 0);
    ctx.lineTo(-1.1 * S, 0);
    ctx.stroke();
    ctx.restore();
    // brazo
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.sky;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(...P(b.j1));
    ctx.lineTo(...P(b.el));
    ctx.stroke();
    ctx.strokeStyle = COLORS.teal;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(...P(b.el));
    ctx.lineTo(...P(b.tip));
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.lineWidth = 1;
    label(ctx, `antena (rojo): la base ha girado ${((tb * 180) / Math.PI).toFixed(1)}°`, 10, 18, COLORS.rose, 11);
    if (s.msg) label(ctx, s.msg, w / 2, 40, s.msg.startsWith('¡') ? COLORS.lime : COLORS.amber, 14, 'center');
  };

  const s = st.current;
  return (
    <SimShell
      goal={
        <>
          Un brazo montado en un satélite <b>que flota</b>: al moverlo, la base reacciona (el momento total se conserva). Captura los 3 asideros F1–F3
          llevando la punta <b>en línea recta</b> (desviación &lt; 5 cm). Compara el jacobiano "de base fija" con el <b>jacobiano generalizado</b>.
        </>
      }
      status={badge}
      side={
        <>
          <div className="flex gap-1">
            <Btn variant={!useGjm ? 'primary' : 'default'} onClick={() => setUseGjm(false)}>
              J base fija
            </Btn>
            <Btn variant={useGjm ? 'primary' : 'default'} onClick={() => setUseGjm(true)}>
              J* generalizado
            </Btn>
          </div>
          <Slider label="Ganancia de aproximación" value={gain} min={0.1} max={1.5} step={0.05} onChange={setGain} />
          <div className="flex gap-2">
            <Btn
              variant="primary"
              onClick={() => {
                st.current.start = bodies(st.current.q).tip;
                st.current.qStart = [...st.current.q];
                st.current.maxDev = 0;
                st.current.msg = '';
                setRunning(true);
              }}
            >
              ▶ Ir al asidero F{Math.min(hit + 1, 3)}
            </Btn>
            <Btn onClick={reset}>Reiniciar</Btn>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Desviación máx." v={`${(s.maxDev * 100).toFixed(1)} cm`} good={s.maxDev < 0.05} />
            <Stat k="Giro de la base" v={`${((s.q[2] * 180) / Math.PI).toFixed(1)}°`} />
            <Stat k="Capturas" v={`${hit} / 3`} />
            <Stat k="Masa base / brazo" v={`${MB} / ${M1 + M2} kg`} />
          </div>
          <p className="text-[11px] text-slate-500">
            J* = J_m − J_b·M_b⁻¹·M_m incorpora cómo se mueve la base por reacción. Sin él, el controlador "cree" que la base está fija y la punta se curva.
          </p>
        </>
      }
    >
      <SimCanvas draw={draw} height={440} />
    </SimShell>
  );
}
