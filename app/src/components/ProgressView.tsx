// Progreso: rango, racha, actividad, dominio por rama, puntos débiles, insignias y copia de seguridad.
import { useRef } from 'react';
import { Award, CalendarDays, Download, Flame, Upload } from 'lucide-react';
import { CURRICULUM } from '../data/curriculum';
import { BRANCHES, Branch } from '../data/types';
import type { Api } from '../lib/useProgress';
import { RANKS, addDays, emptyProgress, exportProgress, rankOf, streak, todayIso, Progress } from '../lib/storage';
import { MISSIONS, missionKey } from '../sims';
import { Btn } from './canvas';
import { saveText } from '../lib/platform';

function badges(p: Progress) {
  const done = (id: string) => !!p.lessons[id]?.done;
  const ms = (k: string) => p.missions[k]?.stars ?? 0;
  const three = Object.values(p.missions).filter((m) => m.stars === 3).length;
  return [
    { name: 'Primer contacto', desc: 'Completa tu primera lección', ok: Object.values(p.lessons).some((l) => l.done) },
    { name: 'Gemini 4 vengado', desc: 'Domina Clohessy-Wiltshire', ok: done('c1-cw') },
    { name: 'Hohmann', desc: 'Ejecuta una transferencia de Hohmann', ok: ms('orbit:hohmann') > 0 },
    { name: 'Hoverslam', desc: 'Aterriza con un único encendido', ok: ms('rocket:suicide') > 0 },
    { name: 'Acoplado', desc: 'Primer acoplamiento', ok: ms('docking:manual') > 0 },
    { name: 'A ciegas', desc: 'Acopla con navegación ruidosa', ok: ms('docking:nav') > 0 },
    { name: 'Perfeccionista', desc: '10 misiones con ★★★', ok: three >= 10 },
    { name: 'Feynman', desc: '10 explicaciones en el cuaderno', ok: p.notes.length >= 10 },
    { name: 'Manos al código', desc: '5 katas hechas', ok: Object.keys(p.katas).length >= 5 },
    { name: 'Constancia', desc: 'Racha de 7 días', ok: streak(p.activity) >= 7 },
    { name: 'Robotista', desc: 'Completa la rama de robótica', ok: CURRICULUM.filter((l) => l.branch === 'robotica').every((l) => done(l.id)) },
    { name: 'Astrodinámico', desc: 'Completa la rama de espacio', ok: CURRICULUM.filter((l) => l.branch === 'espacio').every((l) => done(l.id)) },
    { name: 'Especialista RPO', desc: 'Completa todo el curso', ok: CURRICULUM.every((l) => done(l.id)) },
    { name: 'Certificado tronco', desc: '≥ 80 % en el examen del tronco común', ok: (p.exams.tronco ?? 0) >= 80 },
    { name: 'Certificado robótica', desc: '≥ 80 % en el examen de robótica', ok: (p.exams.robotica ?? 0) >= 80 },
    { name: 'Certificado espacio', desc: '≥ 80 % en el examen de espacio', ok: (p.exams.espacio ?? 0) >= 80 },
    { name: 'Certificado RPO', desc: '≥ 80 % en el examen de RPO', ok: (p.exams.rpo ?? 0) >= 80 },
    { name: 'Siete retos diarios', desc: 'Completa 7 retos del día', ok: Object.keys(p.daily).length >= 7 },
  ];
}

export function ProgressView({ api }: { api: Api }) {
  const p = api.p;
  const r = rankOf(p.xp);
  const st = streak(p.activity);
  const fileRef = useRef<HTMLInputElement>(null);
  const days = Array.from({ length: 84 }, (_, i) => addDays(todayIso(), i - 83));
  const maxAct = Math.max(1, ...days.map((d) => p.activity[d] ?? 0));
  const weak = CURRICULUM.filter((l) => p.lessons[l.id]?.quizTotal && p.lessons[l.id].quizRight / p.lessons[l.id].quizTotal < 0.6);
  const bs = badges(p);
  // semana actual (lunes a domingo)
  const dow = (new Date(todayIso() + 'T12:00:00').getDay() + 6) % 7;
  const monday = addDays(todayIso(), -dow);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const studied = week.filter((d) => (p.activity[d] ?? 0) > 0).length;
  const goal = p.weekGoal ?? 4;

  return (
    <div className="space-y-5">
      <div className="card p-5 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <CalendarDays className="w-5 h-5 text-sky-300" />
          <div className="font-semibold text-white">Plan semanal</div>
          <div className="text-sm text-slate-400">
            Meta:
            <select
              className="ml-2 bg-slate-900 border border-slate-600 rounded px-2 py-0.5"
              value={goal}
              onChange={(e) => api.update((d) => void (d.weekGoal = Number(e.target.value)))}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'día' : 'días'} por semana
                </option>
              ))}
            </select>
          </div>
          <div className={`ml-auto text-sm font-mono ${studied >= goal ? 'text-emerald-300' : 'text-amber-300'}`}>
            {studied}/{goal} esta semana {studied >= goal ? '✓' : ''}
          </div>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {week.map((d, i) => {
            const on = (p.activity[d] ?? 0) > 0;
            return (
              <div key={d} className={`rounded-lg border p-2 text-center ${on ? 'border-emerald-500/60 bg-emerald-500/10' : d === todayIso() ? 'border-sky-400/60' : 'border-slate-700'}`}>
                <div className="text-xs text-slate-400">{['L', 'M', 'X', 'J', 'V', 'S', 'D'][i]}</div>
                <div className="text-sm font-mono">{on ? `${p.activity[d]} XP` : '·'}</div>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-slate-500">
          Poco y a menudo funciona mejor que mucho de golpe (efecto del espaciado). Descarga recordatorios para tu calendario con la meta elegida: sesiones de
          30 minutos repartidas por la semana.
        </p>
        <Btn onClick={() => downloadIcs(goal)}>
          <Download className="w-4 h-4" /> Recordatorios (.ics)
        </Btn>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <div className="text-xs uppercase tracking-widest text-slate-500">Rango</div>
          <div className="text-2xl font-semibold text-white">{r.name}</div>
          <div className="h-2 rounded-full bg-slate-800 mt-3 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-sky-400 to-amber-400" style={{ width: `${r.frac * 100}%` }} />
          </div>
          <div className="text-xs text-slate-400 mt-1">{r.next ? `${r.toNext} XP para ${r.next}` : 'Rango máximo'}</div>
          <div className="text-xs text-slate-600 mt-2">{RANKS.map((x) => x.name).join(' → ')}</div>
        </div>
        <div className="card p-5 flex items-center gap-4">
          <Flame className={`w-12 h-12 ${st > 0 ? 'text-orange-400' : 'text-slate-600'}`} />
          <div>
            <div className="text-3xl font-mono text-white">{st}</div>
            <div className="text-sm text-slate-400">días seguidos aprendiendo</div>
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs uppercase tracking-widest text-slate-500">XP total</div>
          <div className="text-3xl font-mono text-amber-300">{p.xp}</div>
          <div className="text-sm text-slate-400">
            {Object.values(p.lessons).filter((l) => l.done).length} lecciones · {Object.keys(p.cards).length} tarjetas · {Object.keys(p.katas).length} katas
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="text-sm text-slate-300 mb-3">Actividad (últimas 12 semanas)</div>
        <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
          {days.map((d) => {
            const v = p.activity[d] ?? 0;
            const a = v ? 0.25 + 0.75 * (v / maxAct) : 0;
            return <div key={d} title={`${d}: ${v} XP`} className="w-3.5 h-3.5 rounded-sm" style={{ background: v ? `rgba(56,189,248,${a})` : '#111827' }} />;
          })}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-5 space-y-3">
          <div className="text-sm text-slate-300">Dominio por rama</div>
          {(Object.keys(BRANCHES) as Branch[]).map((b) => {
            const ls = CURRICULUM.filter((l) => l.branch === b);
            const d = ls.filter((l) => p.lessons[l.id]?.done).length;
            const ms = MISSIONS.filter((m) => m.branch === b);
            const stars = ms.reduce((s, m) => s + (p.missions[missionKey(m.sim, m.mode)]?.stars ?? 0), 0);
            return (
              <div key={b}>
                <div className="flex justify-between text-sm">
                  <span className={BRANCHES[b].text}>{BRANCHES[b].name}</span>
                  <span className="text-slate-400">
                    {d}/{ls.length} · ★ {stars}/{ms.length * 3}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden mt-1">
                  <div className={`h-full ${BRANCHES[b].color}`} style={{ width: `${(d / ls.length) * 100}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="card p-5 space-y-2">
          <div className="text-sm text-slate-300">Puntos a reforzar</div>
          {weak.length === 0 ? (
            <p className="text-sm text-slate-500">Sin puntos débiles detectados (menos del 60 % de aciertos a la primera en una lección).</p>
          ) : (
            weak.map((l) => (
              <div key={l.id} className="text-sm flex justify-between">
                <span className="text-rose-200">{l.title}</span>
                <span className="text-slate-500">
                  {p.lessons[l.id].quizRight}/{p.lessons[l.id].quizTotal} a la primera
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="card p-5">
        <div className="text-sm text-slate-300 mb-3">Insignias</div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {bs.map((b) => (
            <div key={b.name} className={`rounded-xl border p-3 flex gap-3 items-center ${b.ok ? 'border-amber-400/50 bg-amber-400/5' : 'border-slate-800 opacity-50'}`}>
              <Award className={`w-7 h-7 shrink-0 ${b.ok ? 'text-amber-400' : 'text-slate-600'}`} />
              <div>
                <div className="text-sm font-semibold text-white">{b.name}</div>
                <div className="text-xs text-slate-400">{b.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-5 flex flex-wrap gap-2 items-center">
        <div className="text-sm text-slate-300 mr-auto">Tu progreso se guarda en este navegador. Haz copia para moverlo a otro equipo.</div>
        <Btn onClick={() => exportProgress(p)}>
          <Download className="w-4 h-4" /> Exportar JSON
        </Btn>
        <Btn onClick={() => fileRef.current?.click()}>
          <Upload className="w-4 h-4" /> Importar
        </Btn>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const data = JSON.parse(await f.text());
              if (data && data.version === 1) api.setP({ ...emptyProgress(), ...data });
            } catch {
              /* archivo no válido */
            }
          }}
        />
      </div>
    </div>
  );
}

/** Sesiones de estudio semanales repartidas (L…D), como eventos recurrentes de 30 min a las 19:00. */
const SPREAD: Record<number, string[]> = {
  1: ['SA'],
  2: ['TU', 'SA'],
  3: ['MO', 'WE', 'SA'],
  4: ['MO', 'WE', 'FR', 'SU'],
  5: ['MO', 'TU', 'TH', 'FR', 'SU'],
  6: ['MO', 'TU', 'WE', 'TH', 'FR', 'SA'],
  7: ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'],
};

export function buildIcs(goal: number, startIso: string) {
  const d = startIso.replace(/-/g, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Proxima//Academia RPO//ES',
    'BEGIN:VEVENT',
    `UID:proxima-estudio-${d}@local`,
    `DTSTAMP:${d}T000000Z`,
    `DTSTART:${d}T190000`,
    `DTEND:${d}T193000`,
    `RRULE:FREQ=WEEKLY;BYDAY=${SPREAD[goal].join(',')}`,
    'SUMMARY:Próxima: 30 min de estudio RPO',
    'DESCRIPTION:Repaso espaciado + una lección o un reto del hangar.',
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Próxima en 10 minutos',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n') + '\r\n';
}

function downloadIcs(goal: number) {
  saveText('proxima-estudio.ics', 'text/calendar', buildIcs(goal, todayIso()));
}
