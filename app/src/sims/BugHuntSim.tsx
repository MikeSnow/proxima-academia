// «Encuentra el bug»: simuladores con un fallo plantado. Diagnostica por el síntoma qué línea de código está mal.
import { useMemo, useState } from 'react';
import { COLORS, SimCanvas, Btn, plot, label, Series } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { rk4, wrapPi } from '../lib/math';
import { N_LEO, P_LEO } from './CwSim';

interface BugCase {
  title: string;
  symptom: string;
  series: () => { a: Series[]; b?: Series[]; ta?: string; tb?: string; equal?: boolean; range?: { xMin: number; xMax: number; yMin: number; yMax: number } };
  options: string[]; // fragmentos de código
  answer: number;
  explain: string;
}

// -------- generadores de síntomas (cada uno compara la versión buena con la del bug) --------
function cwRun(sign: number, nUse: number, T: number) {
  let s = [0, 0, 0, 0.1];
  const f = (_t: number, v: number[]) => [v[2], v[3], 3 * nUse * nUse * v[0] + 2 * nUse * v[3], sign * 2 * nUse * v[2]];
  const out: [number, number][] = [[0, 0]];
  const dt = T / 400;
  for (let k = 0; k < 400; k++) {
    s = rk4(f, 0, s, dt);
    out.push([s[1], s[0]]);
  }
  return out;
}

function quatRun(normalize: boolean) {
  let q = [1, 0, 0, 0];
  const w = [0.3, 0.5, -0.2];
  const out: [number, number][] = [];
  const dt = 0.05;
  for (let k = 0; k <= 1200; k++) {
    const t = k * dt;
    out.push([t, Math.hypot(...q)]);
    const [a, b, c, d] = q;
    const qd = [0.5 * (-b * w[0] - c * w[1] - d * w[2]), 0.5 * (a * w[0] + c * w[2] - d * w[1]), 0.5 * (a * w[1] - b * w[2] + d * w[0]), 0.5 * (a * w[2] + b * w[1] - c * w[0])];
    q = q.map((v, i) => v + dt * qd[i]);
    if (normalize) {
      const n = Math.hypot(...q);
      q = q.map((v) => v / n);
    }
  }
  return out;
}

function wrapRun(wrap: boolean) {
  // EKF 1D de rumbo: la verdad gira a 0,2 rad/s; medidas de rumbo en (−π, π]
  let est = 0;
  let P = 0.01;
  const truth: [number, number][] = [];
  const e: [number, number][] = [];
  for (let k = 0; k <= 400; k++) {
    const t = k * 0.1;
    const th = wrapPi(0.2 * t);
    est += 0.2 * 0.1;
    P += 1e-4;
    const z = th;
    let inn = z - est;
    if (wrap) inn = wrapPi(inn);
    const K = P / (P + 0.01);
    est += K * inn;
    P *= 1 - K;
    if (wrap) est = wrapPi(est);
    truth.push([t, th]);
    e.push([t, wrap ? est : est]);
  }
  return { truth, e };
}

function frameRun(transpose: boolean) {
  // robot con rumbo 90°: el empuje en +x cuerpo debería moverlo hacia +y mundo
  const th = Math.PI / 2;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const ab = [1, 0];
  const a = transpose ? [c * ab[0] + s * ab[1], -s * ab[0] + c * ab[1]] : [c * ab[0] - s * ab[1], s * ab[0] + c * ab[1]];
  const out: [number, number][] = [];
  for (let k = 0; k <= 30; k++) {
    const t = k * 0.1;
    out.push([0.5 * a[0] * t * t, 0.5 * a[1] * t * t]);
  }
  return out;
}

function pidRun(dtMs: boolean) {
  let x = 0;
  let v = 0;
  let prev = 1;
  const out: [number, number][] = [];
  const dt = 0.002;
  for (let k = 0; k * dt < 6; k++) {
    const e = 1 - x;
    const d = (e - prev) / (dtMs ? dt * 1000 : dt);
    prev = e;
    const u = Math.max(-10, Math.min(10, 25 * e + 7 * d));
    v += ((u - 0.5 * v) / 1) * dt;
    x += v * dt;
    if (k % 10 === 0) out.push([k * dt, x]);
  }
  return out;
}

function energyRun(sameStep: boolean) {
  // integración de la órbita con un "Euler semi-implícito" que en realidad usa la velocidad vieja
  let s = [1, 0, 0, 1];
  const out: [number, number][] = [];
  const dt = 0.02;
  for (let k = 0; k <= 1600; k++) {
    const r = Math.hypot(s[0], s[1]);
    const E = (s[2] ** 2 + s[3] ** 2) / 2 - 1 / r;
    if (k % 8 === 0) out.push([k * dt, E]);
    const ax = -s[0] / r ** 3;
    const ay = -s[1] / r ** 3;
    const vx = s[2] + dt * ax;
    const vy = s[3] + dt * ay;
    s = sameStep ? [s[0] + dt * s[2], s[1] + dt * s[3], vx, vy] : [s[0] + dt * vx, s[1] + dt * vy, vx, vy];
  }
  return out;
}

export const CASES: BugCase[] = [
  {
    title: 'El empuje hacia delante adelanta',
    symptom:
      'Test de regresión: desde el reposo en el origen, un impulso +V de 0,1 m/s. Según Hill, en una órbita deberías subir y acabar ~1,7 km por DETRÁS. El simulador del equipo hace otra cosa.',
    series: () => ({
      a: [
        { data: cwRun(-1, N_LEO, P_LEO), color: COLORS.lime, label: 'esperado' },
        { data: cwRun(1, N_LEO, P_LEO), color: COLORS.rose, label: 'simulador' },
      ],
      ta: 'trayectoria en el plano (V →, R ↑) [m] · la roja se sale de la gráfica',
      range: { xMin: -2200, xMax: 1500, yMin: -200, yMax: 900 },
    }),
    options: [
      'ax = 3*n**2*x + 2*n*vy\nay = +2*n*vx',
      'n = np.sqrt(mu / a**3)',
      'x_next = rk4(f, t, x, dt)',
      "plt.plot(y, x)  # V horizontal, R vertical",
    ],
    answer: 0,
    explain: 'La ecuación en V es ÿ = −2nẋ. Con el signo cambiado, la aceleración de Coriolis empuja en el mismo sentido que el movimiento y el sistema deja de ser estable. Es un bug clásico al copiar de una fuente que usa otro convenio de ejes (p. ej. el LVLH con z hacia la Tierra).',
  },
  {
    title: 'Órbitas de minuto y medio',
    symptom: 'Una circunnavegación natural que debería cerrarse en 92 minutos se cierra en menos de 2. La forma 2:1 es correcta; el tiempo no.',
    series: () => ({
      a: [
        { data: cwRun(-1, N_LEO, P_LEO).map(([, x], i) => [(i / 400) * (P_LEO / 60), x] as [number, number]), color: COLORS.lime, label: 'esperado' },
        { data: cwRun(-1, (N_LEO * 180) / Math.PI, P_LEO / 57.3).map(([, x], i) => [(i / 400) * (P_LEO / 57.3 / 60), x] as [number, number]), color: COLORS.rose, label: 'simulador' },
      ],
      ta: 'x(t) radial [m] frente a minutos',
    }),
    options: [
      'mu = 398600.4418  # km^3/s^2, con a en metros',
      'n = np.degrees(np.sqrt(mu / a**3))',
      'T = 2*np.pi / n',
      'dt = 1.0  # s',
    ],
    answer: 1,
    explain:
      'n está en °/s en vez de rad/s: es 57,3 veces mayor y todo ocurre 57,3 veces más rápido (92 min / 57,3 ≈ 1,6 min). Si fuera μ en km³/s² con a en metros, n sería √10⁹ ≈ 31 600 veces MENOR y el periodo se iría a años.',
  },
  {
    title: 'El satélite engorda',
    symptom: 'En una simulación larga de actitud, la matriz de rotación deja de ser ortonormal: los vectores del cuerpo se alargan y las medidas del star tracker no cuadran.',
    series: () => ({
      a: [
        { data: quatRun(true), color: COLORS.lime, label: 'esperado' },
        { data: quatRun(false), color: COLORS.rose, label: 'simulador' },
      ],
      ta: '|q| frente al tiempo [s]',
    }),
    options: ['q_dot = 0.5 * qmul(q, [0, *w])', 'q = q + dt * q_dot', 'R = quat2dcm(q)  # Hamilton, escalar primero', 'w = np.radians(w_deg)'],
    answer: 1,
    explain: 'Integrar q̇ con un paso explícito (aquí Euler) no conserva |q| = 1. Falta la renormalización q = q/‖q‖ tras cada paso. Con |q| ≠ 1, la DCM que sale del cuaternión escala los vectores.',
  },
  {
    title: 'El filtro se vuelve loco a los 180°',
    symptom: 'Un EKF de rumbo funciona perfecto... hasta que el vehículo pasa por ±180°. Entonces la estimación da un salto enorme y tarda en recuperarse.',
    series: () => {
      const g = wrapRun(true);
      const b = wrapRun(false);
      return {
        a: [
          { data: g.truth, color: COLORS.white, label: 'verdad' },
          { data: g.e, color: COLORS.lime, label: 'esperado' },
        ],
        b: [
          { data: b.truth, color: COLORS.white, label: 'verdad' },
          { data: b.e, color: COLORS.rose, label: 'simulador' },
        ],
        ta: 'rumbo [rad]: filtro correcto',
        tb: 'rumbo [rad]: filtro del equipo',
      };
    },
    options: ['K = P / (P + R)', 'innov = z - h(x_est)', 'P = (1 - K) * P', 'x_est = x_est + omega * dt'],
    answer: 1,
    explain: 'La innovación de un ángulo hay que envolverla a (−π, π]: innov = wrap(z − h). Sin eso, cuando la medida salta de +π a −π el filtro "ve" un error de casi 2π y corrige una vuelta entera.',
  },
  {
    title: 'Empuja hacia el lado contrario',
    symptom: 'El robot mira hacia +y (rumbo 90°). Mandas empuje en +x del cuerpo (hacia delante) y se mueve hacia −y en el mundo.',
    series: () => ({
      a: [
        { data: frameRun(false), color: COLORS.lime, label: 'esperado' },
        { data: frameRun(true), color: COLORS.rose, label: 'simulador' },
      ],
      ta: 'posición en el mundo (x →, y ↑) [m]',
      equal: true,
    }),
    options: ['R = rot(theta)  # columnas = ejes del cuerpo en el mundo', 'a_world = R.T @ a_body', 'theta = np.radians(90)', 'x += 0.5 * a * t**2'],
    answer: 1,
    explain: 'Para llevar un vector del cuerpo al mundo se usa R (R_WB), no Rᵀ. Rᵀ hace la transformación inversa (mundo → cuerpo). Con θ = 90° la diferencia es justo cambiar el sentido.',
  },
  {
    title: 'El PID que ignora la D',
    symptom: 'El mismo PID que en el simulador viejo amortiguaba bien, ahora oscila como si Kd fuera casi cero. Nadie ha tocado las ganancias.',
    series: () => ({
      a: [
        { data: pidRun(false), color: COLORS.lime, label: 'esperado' },
        { data: pidRun(true), color: COLORS.rose, label: 'simulador' },
      ],
      ta: 'posición frente al tiempo [s]',
    }),
    options: ['u = Kp*e + Ki*integral + Kd*deriv', 'deriv = (e - e_prev) / dt_ms', 'integral += e * dt', 'u = np.clip(u, -u_max, u_max)'],
    answer: 1,
    explain: 'El nuevo bucle mide dt en milisegundos y la derivada sale 1000 veces menor: es como poner Kd/1000. Bug muy típico al cambiar de reloj o de plataforma (y la integral tendría el problema contrario).',
  },
  {
    title: 'La órbita gana energía',
    symptom: 'Cambiaron el integrador a "Euler semi-implícito" para ganar velocidad, pero la energía orbital sube sin parar, igual que con Euler explícito.',
    series: () => ({
      a: [
        { data: energyRun(false), color: COLORS.lime, label: 'esperado' },
        { data: energyRun(true), color: COLORS.rose, label: 'simulador' },
      ],
      ta: 'energía específica frente al tiempo',
    }),
    options: ['a = -mu * r / norm(r)**3', 'v_new = v + dt * a', 'r_new = r + dt * v', 'dt = 0.02'],
    answer: 2,
    explain: 'El semi-implícito (simpléctico) actualiza la posición con la velocidad NUEVA: r_new = r + dt·v_new. Con la velocidad vieja es Euler explícito y la energía deriva.',
  },
];

export function bugStars(firstTry: number, total = CASES.length) {
  if (firstTry >= total - 1) return 3;
  if (firstTry >= Math.ceil(total / 2)) return 2;
  if (firstTry >= 2) return 1;
  return 0;
}

export default function BugHuntSim({ onResult }: SimProps) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  const [firstTry, setFirstTry] = useState(0);
  const [finished, setFinished] = useState(false);
  const { report, badge } = useResult(onResult);
  const c = CASES[i];
  const data = useMemo(() => c.series(), [c]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    if (data.b) {
      const hw = (w - 30) / 2;
      plot(ctx, 10, 10, hw, h - 20, data.a, { title: data.ta });
      plot(ctx, 20 + hw, 10, hw, h - 20, data.b, { title: data.tb });
    } else {
      plot(ctx, 10, 10, w - 20, h - 20, data.a, { title: data.ta, ...(data.range ?? {}) });
    }
    label(ctx, `caso ${i + 1}/${CASES.length}`, w - 90, h - 6, COLORS.dim, 10);
  };

  const choose = (k: number) => {
    if (picked === c.answer) return;
    setPicked(k);
    setTries((t) => t + 1);
    if (k === c.answer && tries === 0) setFirstTry((f) => f + 1);
  };
  const next = () => {
    if (i + 1 >= CASES.length) {
      setFinished(true);
      const s = bugStars(firstTry);
      if (s) report({ stars: s, detail: `${firstTry}/${CASES.length} bugs a la primera` });
      return;
    }
    setI(i + 1);
    setPicked(null);
    setTries(0);
  };

  if (finished)
    return (
      <SimShell goal={<>Has revisado los {CASES.length} simuladores sospechosos.</>} status={badge}>
        <div className="card p-6 text-center space-y-3">
          <div className="text-3xl font-bold text-white">
            {firstTry}/{CASES.length} a la primera
          </div>
          <p className="text-slate-400">Depurar por síntomas es la habilidad que más se usa con un simulador real.</p>
          <Btn
            onClick={() => {
              setI(0);
              setPicked(null);
              setTries(0);
              setFirstTry(0);
              setFinished(false);
            }}
          >
            Repetir
          </Btn>
        </div>
      </SimShell>
    );

  return (
    <SimShell
      goal={
        <>
          <b>{c.title}.</b> {c.symptom} ¿Qué línea tiene el bug? (★★★ si aciertas casi todos a la primera)
        </>
      }
      status={badge}
      side={
        <>
          <div className="text-xs uppercase tracking-wider text-slate-500">Sospechosos</div>
          {c.options.map((o, k) => (
            <button
              key={k}
              onClick={() => choose(k)}
              className={`w-full text-left rounded-lg border px-3 py-2 font-mono text-[12px] whitespace-pre-wrap ${
                picked === null
                  ? 'border-slate-600 hover:border-sky-400'
                  : k === c.answer && picked === c.answer
                    ? 'border-emerald-400 bg-emerald-400/10'
                    : k === picked
                      ? 'border-rose-400 bg-rose-400/10'
                      : 'border-slate-700'
              }`}
            >
              {o}
            </button>
          ))}
          {picked !== null && (
            <div className={`text-sm rounded-lg p-3 ${picked === c.answer ? 'bg-emerald-400/10 text-emerald-100' : 'bg-rose-400/10 text-rose-100'}`}>
              {picked === c.answer ? c.explain : 'No es esa. Mira el síntoma otra vez: ¿qué cambio produciría exactamente esa forma?'}
            </div>
          )}
          <Btn variant="primary" disabled={picked !== c.answer} onClick={next}>
            {i + 1 >= CASES.length ? 'Terminar' : 'Siguiente caso'}
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={420} />
    </SimShell>
  );
}
