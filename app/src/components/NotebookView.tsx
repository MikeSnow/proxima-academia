// Cuaderno: reflexiones Feynman, katas pendientes y chuleta de fórmulas de lo completado.
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CURRICULUM, LESSON_BY_ID } from '../data/curriculum';
import { stepKey } from '../data/types';
import type { Api } from '../lib/useProgress';
import { Btn } from './canvas';
import { Rich } from './Rich';

export function NotebookView({ api, onOpen }: { api: Api; onOpen: (id: string) => void }) {
  const [tab, setTab] = useState<'notes' | 'katas' | 'cheat' | 'sim'>('notes');
  const rpoSteps = CURRICULUM.flatMap((l) => l.steps.filter((s) => s.kind === 'rpo').map((s) => ({ l, s, key: stepKey(l.id, s) })));
  const journalDone = rpoSteps.filter((x) => api.p.journal[x.key]?.done).length;
  const [q, setQ] = useState('');
  const katas = CURRICULUM.flatMap((l) =>
    l.steps.map((s, i) => ({ l, s, i })).filter((x) => x.s.kind === 'kata'),
  ) as { l: (typeof CURRICULUM)[number]; s: Extract<(typeof CURRICULUM)[number]['steps'][number], { kind: 'kata' }>; i: number }[];
  const cheat = CURRICULUM.filter((l) => api.isDone(l.id)).flatMap((l) => l.cards.map((c) => ({ l, ...c })));
  const filt = cheat.filter((c) => (c.q + c.a).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex gap-2 flex-wrap">
        <Btn variant={tab === 'notes' ? 'primary' : 'default'} onClick={() => setTab('notes')}>
          Mis explicaciones ({api.p.notes.length})
        </Btn>
        <Btn variant={tab === 'katas' ? 'primary' : 'default'} onClick={() => setTab('katas')}>
          Katas ({Object.keys(api.p.katas).length}/{katas.length})
        </Btn>
        <Btn variant={tab === 'cheat' ? 'primary' : 'default'} onClick={() => setTab('cheat')}>
          Chuleta ({cheat.length})
        </Btn>
        <Btn variant={tab === 'sim' ? 'primary' : 'default'} onClick={() => setTab('sim')}>
          Mi simulador ({journalDone}/{rpoSteps.length})
        </Btn>
      </div>

      {tab === 'sim' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-400">
            Cada lección acaba con «En tu simulador RPO»: qué buscar en el código del trabajo. Aquí tienes la lista completa con lo que ya has revisado y tus
            apuntes. Es tu mapa personal del simulador.
          </p>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-amber-400" style={{ width: `${(journalDone / Math.max(1, rpoSteps.length)) * 100}%` }} />
          </div>
          {rpoSteps.map(({ l, s, key }) => {
            const j = api.p.journal[key];
            return (
              <div key={key} className={`card p-4 space-y-1 ${j?.done ? 'border-emerald-500/40' : ''}`}>
                <div className="flex justify-between gap-2 text-sm">
                  <button className="text-sky-300 hover:underline text-left" onClick={() => onOpen(l.id)}>
                    {j?.done ? '✓ ' : '○ '}
                    {l.title}
                  </button>
                  {j?.date && <span className="text-xs text-slate-500">{j.date}</span>}
                </div>
                <details>
                  <summary className="text-xs text-slate-500 cursor-pointer">Qué buscar</summary>
                  <div className="text-sm text-slate-300 mt-1">
                    <Rich text={s.kind === 'rpo' ? s.body : ''} />
                  </div>
                </details>
                {j?.note && <p className="text-slate-100 text-sm whitespace-pre-wrap border-l-2 border-amber-400/50 pl-3">{j.note}</p>}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'notes' &&
        (api.p.notes.length === 0 ? (
          <div className="card p-8 text-slate-400 text-center">Aquí aparecerán tus explicaciones al estilo Feynman del final de cada lección.</div>
        ) : (
          api.p.notes.map((n, i) => (
            <div key={i} className="card p-5 space-y-2">
              <div className="flex justify-between gap-3">
                <button className="text-sm text-sky-300 hover:underline" onClick={() => onOpen(n.lessonId)}>
                  {LESSON_BY_ID[n.lessonId]?.title} · {n.date}
                </button>
                <button className="text-slate-500 hover:text-rose-400" onClick={() => api.deleteNote(i)} title="Borrar">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="text-sm text-slate-400 italic">
                <Rich text={n.prompt} />
              </div>
              <p className="text-slate-100 whitespace-pre-wrap">{n.text}</p>
            </div>
          ))
        ))}

      {tab === 'katas' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-400">
            Cada kata lleva una idea a Python en tu repo (§compartido/§ y los subproyectos). Juntas forman un mini simulador GNC.
          </p>
          {katas.map(({ l, s }) => {
            const k = stepKey(l.id, s);
            const done = !!api.p.katas[k];
            return (
              <details key={k} className={`card p-4 ${done ? 'border-emerald-500/40' : ''}`}>
                <summary className="cursor-pointer flex justify-between gap-2">
                  <span className="text-white">
                    {done ? '✓ ' : ''}
                    {s.title}
                  </span>
                  <span className="text-xs text-slate-500">{l.title}</span>
                </summary>
                <div className="mt-3 space-y-3">
                  <Rich text={s.body} className="text-slate-300 text-sm" />
                  {!done && (
                    <Btn onClick={() => api.markKata(k)}>Marcar como hecha (+25 XP)</Btn>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}

      {tab === 'cheat' && (
        <div className="space-y-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar (p. ej. Kalman, vis-viva, CW…)"
            className="w-full rounded-lg bg-slate-900 border border-slate-600 px-3 py-2"
          />
          {cheat.length === 0 && <div className="card p-8 text-center text-slate-400">Completa lecciones para construir tu chuleta.</div>}
          <div className="grid gap-2 md:grid-cols-2">
            {filt.map((c, i) => (
              <div key={i} className="card p-4">
                <div className="text-xs text-slate-500">{c.l.title}</div>
                <div className="text-white font-medium">
                  <Rich text={c.q} />
                </div>
                <div className="text-sky-200 text-sm mt-1">
                  <Rich text={c.a} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
