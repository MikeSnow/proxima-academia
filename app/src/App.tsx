import { useEffect, useState } from 'react';
import { BarChart3, BookMarked, BookA, Dumbbell, Flame, FlaskConical, Map as MapIcon, Network, Bot, Repeat, Rocket } from 'lucide-react';
import { LabView } from './components/LabView';
import { SimulatorView } from './components/SimulatorView';
import { ThreadsView } from './components/ThreadsView';
import { GlossaryView } from './components/GlossaryView';
import { PracticeView } from './components/PracticeView';
import type { Mission } from './sims';
import { useProgress } from './lib/useProgress';
import { rankOf, streak } from './lib/storage';
import { LESSON_BY_ID } from './data/curriculum';
import { MapView } from './components/MapView';
import { LessonPlayer } from './components/LessonPlayer';
import { ReviewView } from './components/ReviewView';
import { HangarView } from './components/HangarView';
import { NotebookView } from './components/NotebookView';
import { ProgressView } from './components/ProgressView';
import { Btn } from './components/canvas';

type Tab = 'mapa' | 'repaso' | 'practica' | 'hangar' | 'laboratorio' | 'simulador' | 'hilos' | 'glosario' | 'cuaderno' | 'progreso';

export default function App() {
  const api = useProgress();
  const [tab, setTab] = useState<Tab>('mapa');
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [mission, setMission] = useState<Mission | null>(null);
  const [nav, setNav] = useState(0);
  const [practiceLesson, setPracticeLesson] = useState<string | null>(null);
  const r = rankOf(api.p.xp);
  const st = streak(api.p.activity);

  useEffect(() => {
    document.title = lessonId ? `${LESSON_BY_ID[lessonId].title} · Próxima` : 'Próxima · Academia RPO';
  }, [lessonId]);

  const open = (id: string) => {
    setLessonId(id);
    window.scrollTo({ top: 0 });
  };

  const tabs: { id: Tab; label: string; icon: typeof MapIcon; badge?: number }[] = [
    { id: 'mapa', label: 'Mapa', icon: MapIcon },
    { id: 'repaso', label: 'Repaso', icon: Repeat, badge: api.dueCards.length + api.dueMissions.length },
    { id: 'practica', label: 'Práctica', icon: Dumbbell },
    { id: 'hangar', label: 'Hangar', icon: Rocket },
    { id: 'laboratorio', label: 'Laboratorio', icon: FlaskConical },
    { id: 'simulador', label: 'Simulador', icon: Bot },
    { id: 'hilos', label: 'Hilos', icon: Network },
    { id: 'glosario', label: 'Glosario', icon: BookA },
    { id: 'cuaderno', label: 'Cuaderno', icon: BookMarked },
    { id: 'progreso', label: 'Progreso', icon: BarChart3 },
  ];

  return (
    <div className="space-bg">
      <header className="sticky top-0 z-20 backdrop-blur bg-slate-950/70 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-14 flex items-center gap-2 sm:gap-4">
          <button
            className="flex items-center gap-2"
            onClick={() => {
              setLessonId(null);
              setTab('mapa');
            }}
          >
            <img src="icon.svg" className="w-8 h-8" alt="" />
            <div className="leading-tight text-left hidden sm:block">
              <div className="font-bold text-white tracking-wide">PRÓXIMA</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">academia RPO</div>
            </div>
          </button>
          <nav className="flex gap-1 ml-2 sm:ml-4 overflow-x-auto min-w-0 flex-1 no-scrollbar">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setLessonId(null);
                  setMission(null);
                  setPracticeLesson(null);
                  setNav((n) => n + 1);
                  setTab(t.id);
                }}
                className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition ${
                  tab === t.id && !lessonId ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <t.icon className="w-4 h-4" />
                <span className="hidden xl:inline">{t.label}</span>
                {!!t.badge && <span className="ml-1 text-[10px] bg-violet-500 text-white rounded-full px-1.5">{t.badge}</span>}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-1 text-sm" title="Racha de días">
              <Flame className={`w-4 h-4 ${st ? 'text-orange-400' : 'text-slate-600'}`} />
              <span className="font-mono">{st}</span>
            </div>
            <div className="hidden sm:block w-44" title={`${api.p.xp} XP`}>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-300">{r.name}</span>
                <span className="font-mono text-amber-300">{api.p.xp} XP</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-sky-400 to-amber-400 transition-all" style={{ width: `${r.frac * 100}%` }} />
              </div>
            </div>
          </div>
        </div>
      </header>

      {api.xpToast && (
        <div key={api.xpToast.id} className="fixed top-16 right-8 z-30 xp-float text-amber-300 font-mono font-bold text-lg pointer-events-none">
          +{api.xpToast.n} XP
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 py-6">
        {lessonId ? (
          <LessonPlayer
            key={lessonId}
            lesson={LESSON_BY_ID[lessonId]}
            api={api}
            onExit={() => setLessonId(null)}
            onOpen={open}
            onPractice={(id) => {
              setPracticeLesson(id);
              setLessonId(null);
              setTab('practica');
            }}
          />
        ) : tab === 'mapa' ? (
          <MapView
            api={api}
            onOpen={open}
            goReview={() => setTab('repaso')}
            onMission={(m) => {
              setMission(m);
              setTab('hangar');
            }}
          />
        ) : tab === 'repaso' ? (
          <ReviewView
            api={api}
            onMission={(m) => {
              setMission(m);
              setTab('hangar');
            }}
          />
        ) : tab === 'hangar' ? (
          <HangarView key={`${nav}-${mission ? mission.title : ''}`} api={api} initial={mission} />
        ) : tab === 'practica' ? (
          <PracticeView key={`${nav}-${practiceLesson ?? ''}`} api={api} initial={practiceLesson} />
        ) : tab === 'laboratorio' ? (
          <LabView key={nav} onSimulador={() => setTab('simulador')} />
        ) : tab === 'simulador' ? (
          <SimulatorView api={api} onOpen={open} />
        ) : tab === 'hilos' ? (
          <ThreadsView api={api} onOpen={open} />
        ) : tab === 'glosario' ? (
          <GlossaryView onOpen={open} />
        ) : tab === 'cuaderno' ? (
          <NotebookView api={api} onOpen={open} />
        ) : (
          <ProgressView api={api} />
        )}
      </main>

      {!api.p.name && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 backdrop-blur flex items-center justify-center p-4 overflow-y-auto">
          <div className="card max-w-xl w-full p-8 space-y-5 pop">
            <img src="icon.svg" className="w-14 h-14" alt="" />
            <h1 className="text-3xl font-bold text-white">Bienvenido a Próxima</h1>
            <p className="text-slate-300">
              Un curso interactivo para dominar lo que hay dentro de un simulador RPO: dinámica, marcos, actitud, control y estimación (el tronco común),
              robótica (brazos, bases móviles, drones) y espacio (órbitas, maniobras, cohetes), hasta acoplar dos naves con sensores ruidosos.
            </p>
            <p className="text-slate-400 text-sm">
              Aquí no hay diapositivas: predices, experimentas con física real, te equivocas, lo explicas con tus palabras y lo llevas a código.
            </p>
            <div className="flex gap-2">
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && name.trim() && api.update((d) => void (d.name = name.trim()))}
                placeholder="¿Cómo te llamamos en la consola?"
                className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-600 px-3 py-2"
              />
              <Btn variant="primary" disabled={!name.trim()} onClick={() => api.update((d) => void (d.name = name.trim()))}>
                Despegar
              </Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
