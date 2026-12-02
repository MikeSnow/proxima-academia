// Ecuación "viva": muestra el valor actual de cada término con una barra, para ver qué domina en cada momento.
export interface EqRow {
  lhs: string;
  terms: { tex: string; v: number }[];
}

const COLS = ['#38bdf8', '#f59e0b', '#a78bfa', '#34d399', '#fb7185'];

export function LiveEquation({ title, rows, unit = '' }: { title: string; rows: EqRow[]; unit?: string }) {
  const max = Math.max(1e-12, ...rows.flatMap((r) => r.terms.map((t) => Math.abs(t.v))));
  return (
    <div className="rounded-lg bg-slate-950/60 border border-slate-700/60 p-2 space-y-2">
      <div className="text-[11px] uppercase tracking-wider text-slate-500">{title}</div>
      {rows.map((r) => {
        const sum = r.terms.reduce((s, t) => s + t.v, 0);
        return (
          <div key={r.lhs} className="space-y-0.5">
            <div className="font-mono text-xs text-slate-300">
              {r.lhs} = {r.terms.map((t) => t.tex).join(' + ')} = <span className="text-white">{fmt(sum)}</span>
              {unit}
            </div>
            {r.terms.map((t, i) => (
              <div key={t.tex} className="flex items-center gap-2 text-[11px] font-mono">
                <span className="w-12 text-slate-400 truncate">{t.tex}</span>
                <div className="flex-1 h-2 relative bg-slate-800 rounded">
                  <div className="absolute top-0 bottom-0 w-px bg-slate-500 left-1/2" />
                  <div
                    className="absolute top-0 bottom-0 rounded"
                    style={{
                      background: COLS[i % COLS.length],
                      left: t.v >= 0 ? '50%' : `${50 - (Math.abs(t.v) / max) * 50}%`,
                      width: `${(Math.abs(t.v) / max) * 50}%`,
                    }}
                  />
                </div>
                <span className="w-14 text-right text-slate-300">{fmt(t.v)}</span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function fmt(v: number) {
  const a = Math.abs(v);
  if (a !== 0 && (a < 0.001 || a >= 10000)) return v.toExponential(1);
  return v.toFixed(a < 1 ? 3 : 2);
}
