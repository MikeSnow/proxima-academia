// Guía de experimento y tabla de símbolos.
import { Compass, Eye, ListChecks, Search, Trophy } from 'lucide-react';
import { GUIDES } from '../data/guides';
import { HELP } from '../data/symbols';
import { FormulaHelp, Rich } from './Rich';

export function GuideCard({ guideKey, open = true }: { guideKey: string; open?: boolean }) {
  const g = GUIDES[guideKey];
  if (!g) return null;
  return (
    <details open={open} className="rounded-xl border border-sky-400/30 bg-sky-400/5 p-4 group">
      <summary className="cursor-pointer flex items-center gap-2 text-sky-200 font-semibold select-none">
        <Compass className="w-4 h-4" /> Guía del experimento <span className="text-xs font-normal text-slate-400">(qué ves, qué hacer y qué buscar)</span>
      </summary>
      <div className="mt-3 grid gap-3 md:grid-cols-2 text-sm">
        <div className="space-y-3">
          <div className="flex gap-2">
            <Eye className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-400">Qué estás viendo</div>
              <Rich text={g.ves} className="text-slate-200" />
            </div>
          </div>
          <div className="flex gap-2">
            <Search className="w-4 h-4 mt-0.5 text-amber-300 shrink-0" />
            <div>
              <div className="text-xs uppercase tracking-wider text-amber-300">Qué tienes que descubrir</div>
              <Rich text={g.busca} className="text-slate-200" />
            </div>
          </div>
          <div className="flex gap-2">
            <Trophy className="w-4 h-4 mt-0.5 text-emerald-300 shrink-0" />
            <div>
              <div className="text-xs uppercase tracking-wider text-emerald-300">Cómo sabes que lo has conseguido</div>
              <Rich text={g.exito} className="text-slate-200" />
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <ListChecks className="w-4 h-4 mt-0.5 text-sky-300 shrink-0" />
          <div>
            <div className="text-xs uppercase tracking-wider text-sky-300">Qué hacer, paso a paso</div>
            <ol className="list-decimal pl-5 space-y-1.5 text-slate-200">
              {g.pasos.map((p, i) => (
                <li key={i}>
                  <Rich text={p} />
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </details>
  );
}

export function IdeaBox({ lessonId }: { lessonId: string }) {
  const h = HELP[lessonId];
  if (!h) return null;
  return (
    <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4">
      <div className="text-xs uppercase tracking-wider text-amber-300 mb-1">La idea, sin fórmulas</div>
      <p className="text-[11px] text-slate-400 mb-1">Consejo: pasa el ratón o pulsa sobre cualquier fórmula subrayada para ver qué es cada término.</p>
      <Rich text={h.idea} className="text-slate-100" />
    </div>
  );
}

export function SymbolTable({ lessonId }: { lessonId: string }) {
  const h = HELP[lessonId];
  if (!h || !h.symbols.length) return null;
  return (
    <FormulaHelp.Provider value={null}>
    <details open className="rounded-xl border border-slate-600 bg-slate-900/60 p-4">
      <summary className="cursor-pointer font-semibold text-white select-none">¿Qué es cada símbolo?</summary>
      <table className="mt-3 w-full text-sm">
        <tbody>
          {h.symbols.map(([s, d], i) => (
            <tr key={i} className="border-t border-slate-800">
              <td className="py-1.5 pr-4 align-top whitespace-nowrap text-sky-200">
                <Rich text={s} />
              </td>
              <td className="py-1.5 text-slate-300">
                <Rich text={d} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
    </FormulaHelp.Provider>
  );
}
