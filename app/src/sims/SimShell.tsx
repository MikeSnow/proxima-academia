import React, { useRef, useState } from 'react';
import { Star, Target } from 'lucide-react';

export interface SimResult {
  stars: number; // 1..3
  detail: string;
}

export interface SimProps {
  mode?: string;
  onResult?: (r: SimResult) => void;
}

/** Marco común: objetivo arriba, lienzo + panel de controles, y registro del mejor resultado. */
export function SimShell({
  goal,
  status,
  children,
  side,
  footer,
}: {
  goal: React.ReactNode;
  status?: React.ReactNode;
  children: React.ReactNode;
  side?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start gap-3 rounded-xl bg-amber-400/10 border border-amber-400/30 px-4 py-2.5 text-sm">
        <Target className="w-4 h-4 mt-0.5 text-amber-300 shrink-0" />
        <div className="flex-1 min-w-[200px] text-amber-50">{goal}</div>
        {status}
      </div>
      <div className={side ? 'grid gap-3 lg:grid-cols-[1fr_300px]' : ''}>
        <div className="min-w-0 space-y-3">{children}</div>
        {side && <div className="space-y-3 rounded-xl bg-slate-900/60 border border-slate-700/60 p-3">{side}</div>}
      </div>
      {footer}
    </div>
  );
}

export function Stars({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3].map((i) => (
        <Star key={i} style={{ width: size, height: size }} className={i <= n ? 'fill-amber-400 text-amber-400' : 'text-slate-600'} />
      ))}
    </span>
  );
}

/** Guarda el mejor resultado y avisa hacia fuera solo cuando mejora. */
export function useResult(onResult?: (r: SimResult) => void) {
  const [best, setBest] = useState<SimResult | null>(null);
  const bestRef = useRef<SimResult | null>(null);
  const report = (r: SimResult) => {
    if (!bestRef.current || r.stars > bestRef.current.stars) {
      bestRef.current = r;
      setBest(r);
      onResult?.(r);
    }
  };
  const badge = best ? (
    <div className="flex items-center gap-2 text-emerald-300 text-xs">
      <Stars n={best.stars} />
      <span className="hidden sm:inline">{best.detail}</span>
    </div>
  ) : (
    <div className="text-xs text-slate-400">pendiente</div>
  );
  return { best, report, badge };
}
