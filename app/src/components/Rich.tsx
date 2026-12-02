// Mini-markdown con fórmulas KaTeX: párrafos, listas "- ", **negrita**, *cursiva*, `código`, $inline$ y $$bloque$$.
import katex from 'katex';
import 'katex/dist/katex.min.css';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { explainFormula } from '../lib/formulaTerms';

/** Símbolos de la lección actual: si hay, las fórmulas se pueden pulsar para ver qué es cada término. */
export const FormulaHelp = createContext<[string, string][] | null>(null);

function MathTip({ tex, display }: { tex: string; display: boolean }) {
  const symbols = useContext(FormulaHelp);
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; pinned: boolean } | null>(null);
  const html = renderMath(tex, display);
  const info = symbols ? explainFormula(tex, symbols) : null;
  const has = !!info && (info.terms.length > 0 || info.notation.length > 0);
  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    window.addEventListener('scroll', close, true);
    return () => window.removeEventListener('scroll', close, true);
  }, [pos]);
  if (!has) {
    return display ? <div className="overflow-x-auto py-1" dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
  }
  const open = (pinned: boolean) => {
    const r = ref.current!.getBoundingClientRect();
    const x = Math.min(Math.max(8, r.left), window.innerWidth - 400);
    const y = r.bottom + 6 + 320 > window.innerHeight ? Math.max(8, r.top - 6 - 320) : r.bottom + 6;
    setPos({ x, y, pinned });
  };
  const Tag = display ? 'div' : 'span';
  return (
    <>
      <Tag
        ref={ref as never}
        className={`${display ? 'block overflow-x-auto py-1 border-b border-dotted border-sky-400/50' : 'underline decoration-dotted underline-offset-4 decoration-sky-400/60'} cursor-help rounded hover:bg-sky-400/10`}
        title="Pulsa para ver qué es cada término"
        onMouseEnter={() => !pos?.pinned && open(false)}
        onMouseLeave={() => !pos?.pinned && setPos(null)}
        onClick={(e) => {
          e.stopPropagation();
          if (pos?.pinned) setPos(null);
          else open(true);
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {pos &&
        createPortal(
          <div
            className="fixed z-50 w-[390px] max-h-[320px] overflow-auto rounded-xl border border-sky-400/40 bg-slate-950/95 backdrop-blur p-3 shadow-2xl text-sm"
            style={{ left: pos.x, top: pos.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs uppercase tracking-wider text-sky-300">Qué es cada cosa en esta fórmula</span>
              {pos.pinned && (
                <button className="text-slate-400 hover:text-white text-xs" onClick={() => setPos(null)}>
                  cerrar ✕
                </button>
              )}
            </div>
            <FormulaHelp.Provider value={null}>
              {info!.terms.map(([s, d], i) => (
                <div key={i} className="flex gap-3 py-1 border-t border-slate-800">
                  <span className="shrink-0 min-w-[70px] text-sky-200">
                    <Rich text={s} />
                  </span>
                  <span className="text-slate-300">
                    <Rich text={d} />
                  </span>
                </div>
              ))}
              {info!.notation.length > 0 && (
                <div className="mt-2">
                  <div className="text-[11px] uppercase tracking-wider text-amber-300">Notación</div>
                  {info!.notation.map(([, d], i) => (
                    <div key={i} className="text-slate-300 py-0.5">
                      · {d}
                    </div>
                  ))}
                </div>
              )}
            </FormulaHelp.Provider>
            {!pos.pinned && <div className="text-[10px] text-slate-500 mt-2">Pulsa la fórmula para fijar este cuadro.</div>}
          </div>,
          document.body,
        )}
    </>
  );
}

function renderMath(tex: string, display: boolean) {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: false });
  } catch {
    return tex;
  }
}

function inline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  // tokens: $...$, **...**, *...*, `...`
  const re = /(\$[^$]+\$|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|§[^§]+§)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${keyBase}-${i++}`;
    if (tok.startsWith('$')) out.push(<MathTip key={k} tex={tok.slice(1, -1)} display={false} />);
    else if (tok.startsWith('**')) out.push(<strong key={k} className="text-white font-semibold">{inline(tok.slice(2, -2), k)}</strong>);
    else if (tok.startsWith('`') || tok.startsWith('§')) out.push(<code key={k} className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 text-[0.9em]">{tok.slice(1, -1)}</code>);
    else out.push(<em key={k} className="text-sky-200">{inline(tok.slice(1, -1), k)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Rich({ text, className = '' }: { text: string; className?: string }) {
  // Las fórmulas $$…$$ siempre son bloque propio; una lista pegada a un párrafo se separa de él.
  const norm = text
    .trim()
    .replace(/\$\$([\s\S]+?)\$\$/g, (m) => `\n\n${m}\n\n`)
    .replace(/(^|\n)((?!\s*- )[^\n]+)\n(\s*- )/g, (_m, s: string, a: string, b: string) => `${s}${a}\n\n${b}`);
  const blocks = norm.split(/\n\s*\n/).filter((b) => b.trim());
  return (
    <div className={`rich space-y-3 leading-relaxed ${className}`}>
      {blocks.map((b, bi) => {
        const t = b.trim();
        if (t.startsWith('$$') && t.endsWith('$$')) {
          return <MathTip key={bi} tex={t.slice(2, -2)} display />;
        }
        const lines = t.split('\n');
        if (lines.every((l) => /^\s*(-|\d+\.)\s/.test(l))) {
          const ordered = /^\s*\d+\./.test(lines[0]);
          const items = lines.map((l, li) => <li key={li}>{inline(l.replace(/^\s*(-|\d+\.)\s/, ''), `${bi}-${li}`)}</li>);
          return ordered ? (
            <ol key={bi} className="list-decimal pl-6 space-y-1">{items}</ol>
          ) : (
            <ul key={bi} className="list-disc pl-6 space-y-1 marker:text-amber-400">{items}</ul>
          );
        }
        if (t.startsWith('> ')) {
          return (
            <blockquote key={bi} className="border-l-4 border-amber-400/70 pl-4 text-slate-300 italic">
              {inline(t.replace(/^> /gm, ''), `${bi}`)}
            </blockquote>
          );
        }
        return <p key={bi}>{inline(t.replace(/\n/g, ' '), `${bi}`)}</p>;
      })}
    </div>
  );
}

export function Tex({ tex, display = false }: { tex: string; display?: boolean }) {
  return <span dangerouslySetInnerHTML={{ __html: renderMath(tex, display) }} />;
}
