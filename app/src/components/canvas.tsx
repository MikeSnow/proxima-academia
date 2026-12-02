// Infraestructura de dibujo: lienzo con escala HiDPI, bucle de animación, gráficas y controles.
import React, { useEffect, useRef } from 'react';

export const COLORS = {
  bg: '#070d1c',
  grid: 'rgba(148,163,184,0.10)',
  axis: 'rgba(148,163,184,0.45)',
  text: '#cbd5e1',
  dim: '#64748b',
  sky: '#38bdf8',
  amber: '#f59e0b',
  rose: '#fb7185',
  lime: '#a3e635',
  violet: '#a78bfa',
  white: '#f8fafc',
  teal: '#2dd4bf',
};

/** Lienzo que se redimensiona con su contenedor y llama a draw(ctx, w, h) en cada frame. */
export function SimCanvas({
  draw,
  height = 420,
  onPointer,
  className = '',
  aspect,
}: {
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => void;
  height?: number;
  aspect?: number;
  onPointer?: (ev: { x: number; y: number; w: number; h: number; type: 'down' | 'move' | 'up'; buttons: number }) => void;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    const c = ref.current!;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      const ctx = c.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, w, h);
      drawRef.current(ctx, w, h, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handle = (type: 'down' | 'move' | 'up') => (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onPointer) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (type === 'down') e.currentTarget.setPointerCapture(e.pointerId);
    onPointer({ x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height, type, buttons: e.buttons });
  };

  return (
    <canvas
      ref={ref}
      className={`w-full rounded-xl border border-slate-700/60 touch-none select-none ${className}`}
      style={aspect ? { aspectRatio: String(aspect) } : { height: `min(${height}px, calc(100vh - 230px))`, minHeight: 300 }}
      onPointerDown={handle('down')}
      onPointerMove={handle('move')}
      onPointerUp={handle('up')}
    />
  );
}

export function drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number, step = 40, ox = 0, oy = 0) {
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = ((ox % step) + step) % step; x < w; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = ((oy % step) + step) % step; y < h; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

export function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, width = 2, head = 9) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  if (Math.hypot(x1 - x0, y1 - y0) < 2) return;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(a - 0.4), y1 - head * Math.sin(a - 0.4));
  ctx.lineTo(x1 - head * Math.cos(a + 0.4), y1 - head * Math.sin(a + 0.4));
  ctx.closePath();
  ctx.fill();
}

export function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = COLORS.text, size = 12, align: CanvasTextAlign = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${size}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

export interface Series {
  data: [number, number][];
  color: string;
  label?: string;
  dash?: number[];
  width?: number;
}

/** Gráfica de líneas sencilla con ejes autoescalados (o fijos). */
export function plot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  series: Series[],
  opts: { xMin?: number; xMax?: number; yMin?: number; yMax?: number; title?: string; hLines?: { y: number; color: string; dash?: number[]; label?: string }[]; xLabel?: string } = {},
) {
  const all = series.flatMap((s) => s.data);
  let xMin = opts.xMin ?? Math.min(...all.map((p) => p[0]), 0);
  let xMax = opts.xMax ?? Math.max(...all.map((p) => p[0]), 1);
  let yMin = opts.yMin ?? Math.min(...all.map((p) => p[1]), ...(opts.hLines ?? []).map((l) => l.y));
  let yMax = opts.yMax ?? Math.max(...all.map((p) => p[1]), ...(opts.hLines ?? []).map((l) => l.y));
  if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
    yMin = -1;
    yMax = 1;
  }
  if (yMax - yMin < 1e-9) {
    yMax += 1;
    yMin -= 1;
  }
  if (xMax - xMin < 1e-9) xMax = xMin + 1;
  const pad = (yMax - yMin) * 0.08;
  if (opts.yMin === undefined) yMin -= pad;
  if (opts.yMax === undefined) yMax += pad;
  const X = (v: number) => x + ((v - xMin) / (xMax - xMin)) * w;
  const Y = (v: number) => y + h - ((v - yMin) / (yMax - yMin)) * h;

  ctx.fillStyle = 'rgba(15,23,42,0.75)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.grid;
  ctx.strokeRect(x, y, w, h);
  if (yMin < 0 && yMax > 0) {
    ctx.strokeStyle = COLORS.axis;
    ctx.beginPath();
    ctx.moveTo(x, Y(0));
    ctx.lineTo(x + w, Y(0));
    ctx.stroke();
  }
  for (const l of opts.hLines ?? []) {
    ctx.strokeStyle = l.color;
    ctx.setLineDash(l.dash ?? [5, 4]);
    ctx.beginPath();
    ctx.moveTo(x, Y(l.y));
    ctx.lineTo(x + w, Y(l.y));
    ctx.stroke();
    ctx.setLineDash([]);
    if (l.label) {
      ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
      const tw = ctx.measureText(l.label).width;
      ctx.fillStyle = 'rgba(7,13,28,0.85)';
      ctx.fillRect(x + 6, Y(l.y) - 15, tw + 8, 14);
      label(ctx, l.label, x + 10, Y(l.y) - 4, l.color.replace(/[\d.]+\)$/, '1)'), 11);
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (const s of series) {
    if (s.data.length < 2) continue;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width ?? 1.8;
    ctx.setLineDash(s.dash ?? []);
    ctx.beginPath();
    s.data.forEach(([a, b], i) => (i ? ctx.lineTo(X(a), Y(b)) : ctx.moveTo(X(a), Y(b))));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  label(ctx, fmtAxis(yMax), x + 4, y + 12, COLORS.dim, 10);
  label(ctx, fmtAxis(yMin), x + 4, y + h - 4, COLORS.dim, 10);
  if (opts.title) label(ctx, opts.title, x + w / 2, y + 13, COLORS.text, 11, 'center');
  if (opts.xLabel) label(ctx, opts.xLabel, x + w - 4, y + h - 4, COLORS.dim, 10, 'right');
  let ly = y + 28;
  for (const s of series) {
    if (!s.label) continue;
    ctx.fillStyle = s.color;
    ctx.fillRect(x + w - 110, ly - 8, 10, 3);
    label(ctx, s.label, x + w - 96, ly - 3, COLORS.text, 10);
    ly += 14;
  }
}

function fmtAxis(v: number) {
  const a = Math.abs(v);
  if (a >= 1000 || (a < 0.01 && a > 0)) return v.toExponential(1);
  return v.toFixed(a < 1 ? 3 : a < 10 ? 2 : 1);
}

// ---------- Controles de la interfaz ----------
export function Slider({
  label: text,
  value,
  min,
  max,
  step = 0.01,
  onChange,
  unit = '',
  digits = 2,
  color = 'accent-sky-400',
}: {
  label: React.ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  unit?: string;
  digits?: number;
  color?: string;
}) {
  return (
    <label className="block text-sm">
      <div className="flex justify-between text-slate-300 mb-1">
        <span>{text}</span>
        <span className="font-mono text-sky-300">
          {value.toFixed(digits)}
          {unit && <span className="text-slate-500"> {unit}</span>}
        </span>
      </div>
      <input
        type="range"
        className={`w-full ${color}`}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </label>
  );
}

export function Btn({
  children,
  onClick,
  variant = 'default',
  disabled,
  className = '',
  title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'default' | 'primary' | 'ghost' | 'danger' | 'success';
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const styles = {
    default: 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-100',
    primary: 'bg-sky-500 hover:bg-sky-400 border-sky-400 text-slate-950 font-semibold',
    ghost: 'bg-transparent hover:bg-slate-800 border-transparent text-slate-300',
    danger: 'bg-rose-600/80 hover:bg-rose-500 border-rose-400 text-white',
    success: 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-slate-950 font-semibold',
  }[variant];
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm transition disabled:opacity-40 disabled:cursor-not-allowed ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Stat({ k, v, good }: { k: string; v: string; good?: boolean | null }) {
  return (
    <div className="rounded-lg bg-slate-900/70 border border-slate-700/60 px-3 py-1.5">
      <div className="text-[11px] uppercase tracking-wider text-slate-500">{k}</div>
      <div className={`font-mono text-sm ${good === true ? 'text-emerald-300' : good === false ? 'text-rose-300' : 'text-slate-100'}`}>{v}</div>
    </div>
  );
}

/** Teclas pulsadas (para pilotar a mano). */
export function useKeys() {
  const keys = useRef<Set<string>>(new Set());
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      keys.current.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);
  return keys;
}

/** Fuerza un re-render periódico (para refrescar paneles numéricos sin re-render por frame). */
export function useTicker(ms = 120) {
  const [, set] = React.useState(0);
  useEffect(() => {
    const id = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}
