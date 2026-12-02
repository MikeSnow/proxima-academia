// Glosario y buscador global: términos, lecciones y tarjetas.
import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { GLOSSARY } from '../data/glossary';
import { ALL_CARDS, CURRICULUM, LESSON_BY_ID } from '../data/curriculum';
import { BRANCHES } from '../data/types';
import { Rich } from './Rich';

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export function GlossaryView({ onOpen }: { onOpen: (id: string) => void }) {
  const [q, setQ] = useState('');
  const nq = norm(q.trim());
  const terms = useMemo(
    () => GLOSSARY.filter((t) => !nq || norm([t.term, ...(t.also ?? []), t.def].join(' ')).includes(nq)).sort((a, b) => a.term.localeCompare(b.term, 'es')),
    [nq],
  );
  const lessons = nq ? CURRICULUM.filter((l) => norm(l.title + ' ' + l.subtitle).includes(nq)) : [];
  const cards = nq ? ALL_CARDS.filter((c) => norm(c.q + ' ' + c.a).includes(nq)).slice(0, 12) : [];

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="relative">
        <Search className="w-5 h-5 absolute left-3 top-2.5 text-slate-500" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Busca un concepto: Hill, V-bar, Kalman, cuaternión, MPC…"
          className="w-full rounded-xl bg-slate-900 border border-slate-600 pl-10 pr-3 py-2.5 focus:outline-none focus:border-sky-400"
        />
      </div>
      {lessons.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-widest text-slate-500">Lecciones</div>
          <div className="flex flex-wrap gap-2">
            {lessons.map((l) => (
              <button key={l.id} onClick={() => onOpen(l.id)} className={`card px-3 py-2 text-sm hover:border-sky-400/60 ${BRANCHES[l.branch].text}`}>
                {l.title}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="text-xs uppercase tracking-widest text-slate-500">Glosario ({terms.length})</div>
      <div className="grid gap-3 md:grid-cols-2">
        {terms.map((t) => (
          <div key={t.term} className="card p-4 space-y-2">
            <div>
              <span className="font-semibold text-white">{t.term}</span>
              {t.also && <span className="text-xs text-slate-500"> · {t.also.join(', ')}</span>}
            </div>
            <Rich text={t.def} className="text-sm text-slate-300" />
            <div className="flex flex-wrap gap-1.5">
              {t.lessons
                .filter((id) => LESSON_BY_ID[id])
                .map((id) => (
                  <button key={id} onClick={() => onOpen(id)} className={`text-[11px] rounded-full border border-slate-600 px-2 py-0.5 hover:border-sky-400 ${BRANCHES[LESSON_BY_ID[id].branch].text}`}>
                    → {LESSON_BY_ID[id].title}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
      {cards.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-widest text-slate-500">Tarjetas que lo mencionan</div>
          <div className="grid gap-2 md:grid-cols-2">
            {cards.map((c) => (
              <button key={c.id} onClick={() => onOpen(c.lessonId)} className="card p-3 text-left text-sm">
                <div className="text-white">{c.q}</div>
                <div className="text-sky-200">{c.a}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
