// Marcos de referencia 2D: un punto visto desde el marco mundo W y desde el marco cuerpo B.
import { useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, arrow, drawGrid, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { DEG } from '../lib/math';
import { Tex } from '../components/Rich';

const TARGETS: [number, number][] = [
  [2, 0],
  [0, -1.5],
  [-1, 2],
];

export default function FramesSim({ onResult }: SimProps) {
  const [theta, setTheta] = useState(30);
  const [org, setOrg] = useState<[number, number]>([1, 0.5]);
  const [P, setP] = useState<[number, number]>([3, 2]);
  const [hit, setHit] = useState(0);
  const drag = useRef<'P' | 'O' | null>(null);
  const { report, badge } = useResult(onResult);

  const th = theta * DEG;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const d: [number, number] = [P[0] - org[0], P[1] - org[1]];
  const pB: [number, number] = [c * d[0] + s * d[1], -s * d[0] + c * d[1]]; // R^T (P - o)
  const target = TARGETS[Math.min(hit, TARGETS.length - 1)];
  const ok = Math.hypot(pB[0] - target[0], pB[1] - target[1]) < 0.15;

  const SC = 55;
  const toPx = (w: number, h: number, x: number, y: number): [number, number] => [w * 0.35 + x * SC, h * 0.62 - y * SC];
  const fromPx = (w: number, h: number, px: number, py: number): [number, number] => [(px - w * 0.35) / SC, (h * 0.62 - py) / SC];

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const [ox, oy] = toPx(w, h, 0, 0);
    drawGrid(ctx, w, h, SC, ox, oy);
    // Marco W
    arrow(ctx, ox, oy, ox + SC * 1.4, oy, COLORS.white, 2);
    arrow(ctx, ox, oy, ox, oy - SC * 1.4, COLORS.white, 2);
    label(ctx, 'xW', ox + SC * 1.45, oy + 4, COLORS.white);
    label(ctx, 'yW', ox - 8, oy - SC * 1.5, COLORS.white);
    // Marco B
    const [bx, by] = toPx(w, h, org[0], org[1]);
    arrow(ctx, bx, by, bx + SC * 1.4 * c, by - SC * 1.4 * s, COLORS.amber, 2.5);
    arrow(ctx, bx, by, bx - SC * 1.4 * s, by - SC * 1.4 * c, COLORS.amber, 2.5);
    label(ctx, 'xB', bx + SC * 1.55 * c, by - SC * 1.55 * s, COLORS.amber);
    label(ctx, 'yB', bx - SC * 1.55 * s, by - SC * 1.55 * c, COLORS.amber);
    // Rejilla del marco B (ligera)
    ctx.strokeStyle = 'rgba(245,158,11,0.10)';
    ctx.beginPath();
    for (let k = -6; k <= 6; k++) {
      const a = toPx(w, h, org[0] + c * k - s * -6, org[1] + s * k + c * -6);
      const b = toPx(w, h, org[0] + c * k - s * 6, org[1] + s * k + c * 6);
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      const a2 = toPx(w, h, org[0] + c * -6 - s * k, org[1] + s * -6 + c * k);
      const b2 = toPx(w, h, org[0] + c * 6 - s * k, org[1] + s * 6 + c * k);
      ctx.moveTo(...a2);
      ctx.lineTo(...b2);
    }
    ctx.stroke();
    // Objetivo en B
    const tw: [number, number] = [org[0] + c * target[0] - s * target[1], org[1] + s * target[0] + c * target[1]];
    const [tx, ty] = toPx(w, h, tw[0], tw[1]);
    ctx.strokeStyle = ok ? COLORS.lime : COLORS.lime + '99';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(tx, ty, 0.15 * SC, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Vectores
    const [px, py] = toPx(w, h, P[0], P[1]);
    arrow(ctx, ox, oy, px, py, 'rgba(248,250,252,0.5)', 1.5);
    arrow(ctx, bx, by, px, py, 'rgba(245,158,11,0.7)', 1.5);
    ctx.fillStyle = COLORS.sky;
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, 'P (arrástrame)', px + 12, py - 8, COLORS.sky);
    ctx.fillStyle = COLORS.amber;
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, 'origen B', bx + 8, by + 16, COLORS.amber, 11);
  };

  const onPointer = (e: { x: number; y: number; w: number; h: number; type: string }) => {
    const p = fromPx(e.w, e.h, e.x, e.y);
    if (e.type === 'down') {
      drag.current = Math.hypot(p[0] - P[0], p[1] - P[1]) < 0.4 ? 'P' : Math.hypot(p[0] - org[0], p[1] - org[1]) < 0.4 ? 'O' : null;
    } else if (e.type === 'move' && drag.current) {
      const q: [number, number] = [Math.round(p[0] * 20) / 20, Math.round(p[1] * 20) / 20];
      if (drag.current === 'P') setP(q);
      else setOrg(q);
    } else if (e.type === 'up') drag.current = null;
  };

  const confirm = () => {
    if (!ok) return;
    const n = hit + 1;
    setHit(n);
    report({ stars: Math.min(3, n), detail: `${n}/3 objetivos` });
  };

  return (
    <SimShell
      goal={
        <>
          Arrastra <b className="text-sky-300">P</b> (o el origen de B, o gira B) hasta que sus coordenadas <b>en el marco B</b> sean{' '}
          <b className="text-lime-300">
            ({target[0]}, {target[1]})
          </b>
          . Objetivo {Math.min(hit + 1, 3)} de 3.
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="Giro de B: θ" value={theta} min={-180} max={180} step={1} unit="°" digits={0} onChange={setTheta} />
          <Stat k="P en W" v={`(${P[0].toFixed(2)}, ${P[1].toFixed(2)})`} />
          <Stat k="P en B = Rᵀ(P − o)" v={`(${pB[0].toFixed(2)}, ${pB[1].toFixed(2)})`} good={ok} />
          <div className="text-xs text-slate-300 bg-slate-950/60 rounded-lg p-2 overflow-x-auto">
            <Tex
              tex={`R(\\theta)=\\begin{bmatrix}${c.toFixed(2)} & ${(-s).toFixed(2)}\\\\ ${s.toFixed(2)} & ${c.toFixed(2)}\\end{bmatrix}`}
            />
          </div>
          <Btn variant="success" onClick={confirm} disabled={!ok || hit >= 3}>
            {hit >= 3 ? '¡Completado!' : 'Fijar objetivo'}
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={400} onPointer={onPointer} />
    </SimShell>
  );
}
