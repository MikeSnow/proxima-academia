// Brazo planar 2R: cinemática directa, inversa analítica (dos codos) y numérica con jacobiano.
import { useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label, plot } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { DEG } from '../lib/math';

export const L1 = 1.0;
export const L2 = 0.7;

export function fk(t1: number, t2: number) {
  const e: [number, number] = [L1 * Math.cos(t1), L1 * Math.sin(t1)];
  const p: [number, number] = [e[0] + L2 * Math.cos(t1 + t2), e[1] + L2 * Math.sin(t1 + t2)];
  return { elbow: e, tip: p };
}

/** IK analítica. sign = +1 / -1 elige el codo. Devuelve null si no es alcanzable. */
export function ik(x: number, y: number, sign: 1 | -1) {
  const c2 = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2);
  if (c2 < -1 || c2 > 1) return null;
  const t2 = sign * Math.acos(c2);
  const t1 = Math.atan2(y, x) - Math.atan2(L2 * Math.sin(t2), L1 + L2 * Math.cos(t2));
  return [t1, t2] as [number, number];
}

export function jacobian(t1: number, t2: number) {
  const s1 = Math.sin(t1);
  const c1 = Math.cos(t1);
  const s12 = Math.sin(t1 + t2);
  const c12 = Math.cos(t1 + t2);
  return [
    [-L1 * s1 - L2 * s12, -L2 * s12],
    [L1 * c1 + L2 * c12, L2 * c12],
  ];
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

// Retos de IK: cada objetivo trae un obstáculo colocado sobre el codo de una de las dos soluciones.
const IK_TARGETS: { p: [number, number]; blocked: 1 | -1 }[] = [
  { p: [1.15, 0.55], blocked: 1 },
  { p: [-0.6, 1.2], blocked: -1 },
  { p: [0.35, 1.25], blocked: 1 },
];
export const IK_CHALLENGES = IK_TARGETS.map(({ p, blocked }) => {
  const s = ik(p[0], p[1], blocked)!;
  const { elbow } = fk(s[0], s[1]);
  return { target: p, obstacle: { x: elbow[0], y: elbow[1], r: 0.16 } };
});

export function armCollides(t1: number, t2: number, ob: { x: number; y: number; r: number }) {
  const { elbow, tip } = fk(t1, t2);
  return segDist(ob.x, ob.y, 0, 0, elbow[0], elbow[1]) < ob.r + 0.03 || segDist(ob.x, ob.y, elbow[0], elbow[1], tip[0], tip[1]) < ob.r + 0.03;
}

const FK_TARGETS: [number, number][] = [
  [1.2, 0.9],
  [-0.4, 1.3],
  [0.9, -0.2],
];
const J_TARGETS: [number, number][] = [
  [1.2, 0.6],
  [-0.9, 0.8],
  [0.05, 1.685],
];

export default function ArmSim({ mode = 'fk', onResult }: SimProps) {
  const [th, setTh] = useState<[number, number]>(mode === 'jacobian' ? [0.3, 0.6] : [0.5, 0.8]);
  const [hit, setHit] = useState(0);
  const [sign, setSign] = useState<1 | -1>(1);
  const [algo, setAlgo] = useState<'T' | 'pinv' | 'dls'>('pinv');
  const [alpha, setAlpha] = useState(0.5);
  const [lambda, setLambda] = useState(0.1);
  const [auto, setAuto] = useState(false);
  const pointer = useRef<[number, number] | null>(null);
  const hist = useRef<[number, number][]>([]);
  const iter = useRef(0);
  const maxStep = useRef(0);
  const { report, badge } = useResult(onResult);
  const thRef = useRef(th);
  thRef.current = th;

  const done = hit >= 3;
  const idx = Math.min(hit, 2);
  const ikCh = IK_CHALLENGES[idx];
  const target: [number, number] = mode === 'fk' ? FK_TARGETS[idx] : mode === 'ik' ? ikCh.target : J_TARGETS[idx];
  const { elbow, tip } = fk(th[0], th[1]);
  const dist = Math.hypot(tip[0] - target[0], tip[1] - target[1]);
  const collide = mode === 'ik' && armCollides(th[0], th[1], ikCh.obstacle);
  const reached = dist < (mode === 'jacobian' ? 0.01 : 0.05) && !collide;

  const advance = () => {
    const n = hit + 1;
    setHit(n);
    hist.current = [];
    iter.current = 0;
    maxStep.current = 0;
    report({ stars: Math.min(3, n), detail: `${n}/3 objetivos` });
  };

  const ikStep = () => {
    const [t1, t2] = thRef.current;
    const { tip: p } = fk(t1, t2);
    const e = [target[0] - p[0], target[1] - p[1]];
    const J = jacobian(t1, t2);
    let d: number[];
    if (algo === 'T') d = [J[0][0] * e[0] + J[1][0] * e[1], J[0][1] * e[0] + J[1][1] * e[1]];
    else {
      const lam2 = algo === 'dls' ? lambda * lambda : 0;
      // J^T (J J^T + λ² I)^-1 e   (con λ = 0 equivale a J^-1 e)
      const A = [
        [J[0][0] * J[0][0] + J[0][1] * J[0][1] + lam2, J[0][0] * J[1][0] + J[0][1] * J[1][1]],
        [J[1][0] * J[0][0] + J[1][1] * J[0][1], J[1][0] * J[1][0] + J[1][1] * J[1][1] + lam2],
      ];
      const det = A[0][0] * A[1][1] - A[0][1] * A[1][0] || 1e-12;
      const y = [(A[1][1] * e[0] - A[0][1] * e[1]) / det, (-A[1][0] * e[0] + A[0][0] * e[1]) / det];
      d = [J[0][0] * y[0] + J[1][0] * y[1], J[0][1] * y[0] + J[1][1] * y[1]];
    }
    d = d.map((v) => v * alpha);
    const nrm = Math.hypot(d[0], d[1]);
    maxStep.current = Math.max(maxStep.current, nrm);
    const cap = 0.6;
    if (nrm > cap) d = d.map((v) => (v * cap) / nrm);
    const nt: [number, number] = [t1 + d[0], t2 + d[1]];
    iter.current++;
    hist.current.push([iter.current, Math.log10(Math.max(1e-6, Math.hypot(...e)))]);
    if (hist.current.length > 200) hist.current.shift();
    thRef.current = nt;
    setTh(nt);
  };

  const accum = useRef(0);
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    if (mode === 'jacobian' && auto && !done) {
      accum.current += dt;
      while (accum.current > 0.08) {
        accum.current -= 0.08;
        ikStep();
      }
    }
    const plotW = mode === 'jacobian' ? Math.min(260, w * 0.32) : 0;
    const aw = w - plotW;
    const S = Math.min(aw / 4, (h - 30) / 2.1);
    const bx = aw / 2;
    const by = h * 0.62;
    const P = (x: number, y: number): [number, number] => [bx + x * S, by - y * S];
    // Espacio de trabajo
    ctx.fillStyle = 'rgba(56,189,248,0.05)';
    ctx.beginPath();
    ctx.arc(bx, by, (L1 + L2) * S, 0, Math.PI * 2);
    ctx.arc(bx, by, (L1 - L2) * S, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.25)';
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(bx, by, (L1 + L2) * S, 0, Math.PI * 2);
    ctx.moveTo(bx + (L1 - L2) * S, by);
    ctx.arc(bx, by, (L1 - L2) * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, 'espacio de trabajo', bx + (L1 + L2) * S * 0.72, by - (L1 + L2) * S * 0.72, 'rgba(56,189,248,0.6)', 11);
    // Obstáculo
    if (mode === 'ik') {
      const o = ikCh.obstacle;
      const [ox, oy] = P(o.x, o.y);
      ctx.fillStyle = 'rgba(251,113,133,0.25)';
      ctx.strokeStyle = COLORS.rose;
      ctx.beginPath();
      ctx.arc(ox, oy, o.r * S, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      label(ctx, 'obstáculo', ox - 26, oy + 4, COLORS.rose, 10);
    }
    // Objetivo
    if (!done) {
      const [tx, ty] = P(...target);
      ctx.strokeStyle = COLORS.lime;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, 10, 0, Math.PI * 2);
      ctx.moveTo(tx - 15, ty);
      ctx.lineTo(tx + 15, ty);
      ctx.moveTo(tx, ty - 15);
      ctx.lineTo(tx, ty + 15);
      ctx.stroke();
    }
    // Elipse de manipulabilidad
    if (mode === 'jacobian') {
      const J = jacobian(th[0], th[1]);
      const a = J[0][0] ** 2 + J[0][1] ** 2;
      const b = J[0][0] * J[1][0] + J[0][1] * J[1][1];
      const c = J[1][0] ** 2 + J[1][1] ** 2;
      const tr = (a + c) / 2;
      const disc = Math.sqrt(((a - c) / 2) ** 2 + b * b);
      const l1 = Math.sqrt(Math.max(0, tr + disc));
      const l2 = Math.sqrt(Math.max(0, tr - disc));
      const ang = 0.5 * Math.atan2(2 * b, a - c);
      const [px, py] = P(...tip);
      ctx.strokeStyle = COLORS.violet;
      ctx.beginPath();
      ctx.ellipse(px, py, l1 * S * 0.35, Math.max(1, l2 * S * 0.35), -ang, 0, Math.PI * 2);
      ctx.stroke();
      label(ctx, `manipulabilidad |det J| = ${Math.abs(L1 * L2 * Math.sin(th[1])).toFixed(3)}`, 10, h - 10, COLORS.violet, 11);
    }
    // Brazo
    const [ex, ey] = P(...elbow);
    const [px, py] = P(...tip);
    ctx.lineCap = 'round';
    ctx.strokeStyle = collide ? COLORS.rose : COLORS.sky;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = collide ? COLORS.rose : COLORS.teal;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.lineCap = 'butt';
    for (const [x, y, r] of [
      [bx, by, 9],
      [ex, ey, 7],
    ]) {
      ctx.fillStyle = COLORS.bg;
      ctx.strokeStyle = COLORS.white;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.amber;
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx - 30, by + 9, 60, 10);
    if (mode === 'ik') label(ctx, 'mueve el ratón (pulsado) para llevar la pinza', 10, 18, COLORS.dim, 11);
    if (collide) label(ctx, '¡COLISIÓN!', 10, 36, COLORS.rose, 13);
    if (mode === 'jacobian') {
      plot(ctx, aw + 4, 10, plotW - 14, h - 20, [{ data: hist.current, color: COLORS.amber, label: 'log₁₀ error' }], {
        yMin: -3,
        yMax: 0.5,
        title: 'convergencia',
        hLines: [{ y: -2, color: 'rgba(163,230,53,0.6)' }],
        xLabel: 'iteración',
      });
    }
  };

  const toWorld = (e: { x: number; y: number; w: number; h: number }): [number, number] => {
    const aw = e.w;
    const S = Math.min(aw / 4, (e.h - 30) / 2.1);
    return [(e.x - aw / 2) / S, (e.h * 0.62 - e.y) / S];
  };

  const onPointer = (e: { x: number; y: number; w: number; h: number; type: string; buttons: number }) => {
    if (mode !== 'ik') return;
    if (e.type === 'up') {
      pointer.current = null;
      return;
    }
    if (e.type === 'move' && !e.buttons) return;
    const p = toWorld(e);
    pointer.current = p;
    const r = Math.hypot(p[0], p[1]);
    let sol = ik(p[0], p[1], sign);
    if (!sol) {
      // fuera de alcance: apunta hacia el punto con el brazo estirado o recogido
      const a = Math.atan2(p[1], p[0]);
      sol = r > L1 + L2 ? [a, 0] : [a, sign * Math.PI];
    }
    setTh(sol);
  };

  const c2 = (tip[0] ** 2 + tip[1] ** 2 - L1 * L1 - L2 * L2) / (2 * L1 * L2);
  return (
    <SimShell
      goal={
        mode === 'fk' ? (
          <>Mueve las articulaciones θ₁ y θ₂ hasta que la pinza toque la diana (error &lt; 5 cm). Objetivo {idx + 1}/3. ¿Qué diana no tiene una sola solución?</>
        ) : mode === 'ik' ? (
          <>
            La IK analítica calcula los ángulos por ti. Lleva la pinza a la diana <b>sin chocar</b>: elige el codo adecuado. Objetivo {idx + 1}/3.
          </>
        ) : (
          <>
            IK numérica: pulsa <b>Iterar</b> y observa cómo converge cada algoritmo. Llega a las 3 dianas (error &lt; 1 cm). La tercera está casi en el
            borde del espacio de trabajo: compara pseudo-inversa y DLS.
          </>
        )
      }
      status={badge}
      side={
        <>
          {mode === 'fk' && (
            <>
              <Slider label="θ₁ (hombro)" value={th[0] / DEG} min={-180} max={180} step={0.5} digits={1} unit="°" onChange={(v) => setTh([v * DEG, th[1]])} />
              <Slider label="θ₂ (codo)" value={th[1] / DEG} min={-180} max={180} step={0.5} digits={1} unit="°" onChange={(v) => setTh([th[0], v * DEG])} />
            </>
          )}
          {mode === 'ik' && (
            <div className="flex gap-2">
              <Btn variant={sign === 1 ? 'primary' : 'default'} onClick={() => setSign(1)}>
                Codo θ₂ &gt; 0
              </Btn>
              <Btn variant={sign === -1 ? 'primary' : 'default'} onClick={() => setSign(-1)}>
                Codo θ₂ &lt; 0
              </Btn>
            </div>
          )}
          {mode === 'jacobian' && (
            <>
              <div className="flex gap-1 flex-wrap">
                {(
                  [
                    ['T', 'Jᵀ'],
                    ['pinv', 'J⁻¹'],
                    ['dls', 'DLS'],
                  ] as const
                ).map(([k, n]) => (
                  <Btn key={k} variant={algo === k ? 'primary' : 'default'} onClick={() => setAlgo(k)}>
                    {n}
                  </Btn>
                ))}
              </div>
              <Slider label="Ganancia α" value={alpha} min={0.05} max={1.5} step={0.05} onChange={setAlpha} />
              {algo === 'dls' && <Slider label="Amortiguamiento λ" value={lambda} min={0.01} max={0.5} step={0.01} onChange={setLambda} />}
              <div className="flex gap-2">
                <Btn onClick={ikStep}>Iterar 1</Btn>
                <Btn variant={auto ? 'danger' : 'default'} onClick={() => setAuto(!auto)}>
                  {auto ? 'Parar' : 'Auto'}
                </Btn>
              </div>
              <Stat k="Iteraciones · máx |Δθ| pedido" v={`${iter.current} · ${maxStep.current.toFixed(2)} rad`} good={maxStep.current < 0.6} />
            </>
          )}
          <Stat k="θ₁, θ₂" v={`${(th[0] / DEG).toFixed(1)}°, ${(th[1] / DEG).toFixed(1)}°`} />
          <Stat k="Pinza (x, y)" v={`(${tip[0].toFixed(3)}, ${tip[1].toFixed(3)}) m`} />
          <Stat k="Distancia a la diana" v={`${(dist * 100).toFixed(1)} cm`} good={reached} />
          {mode !== 'jacobian' && <Stat k="cos θ₂ = (x²+y²−L₁²−L₂²)/(2L₁L₂)" v={c2.toFixed(3)} />}
          <Btn variant="success" disabled={!reached || done} onClick={advance}>
            {done ? '¡Completado!' : 'Validar diana'}
          </Btn>
          <p className="text-xs text-slate-500">L₁ = 1,0 m · L₂ = 0,7 m</p>
        </>
      }
    >
      <SimCanvas draw={draw} height={430} onPointer={onPointer} />
    </SimShell>
  );
}
