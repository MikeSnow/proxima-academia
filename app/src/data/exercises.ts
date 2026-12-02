// Gimnasio: generadores de ejercicios con números aleatorios (práctica ilimitada) para cada lección.
import { cwTwoImpulse } from '../lib/orbital';

export interface Exercise {
  prompt: string;
  answer: number;
  tol: number; // relativo
  unit?: string;
  hint: string; // la fórmula a usar
  solution: string;
}
type Gen = () => Exercise;

const MU = 398600.4418;
const RE = 6378.137;
const G0 = 9.80665;
const J2 = 1.08263e-3;
const rnd = (a: number, b: number, d = 1) => {
  const k = 10 ** d;
  return Math.round((a + Math.random() * (b - a)) * k) / k;
};
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
/** Número con coma decimal y sin ceros sobrantes. */
const f = (x: number, d = 3) => {
  const s = Math.abs(x) >= 1000 ? x.toFixed(0) : x.toFixed(d).replace(/\.?0+$/, '');
  return s.replace('.', ',');
};
const nAt = (alt: number) => Math.sqrt(MU / (RE + alt) ** 3);
const D = Math.PI / 180;

export const EXERCISES: Record<string, { title: string; gen: Gen }[]> = {
  'b1-vectores': [
    {
      title: 'Ángulo entre vectores',
      gen: () => {
        const a = [rnd(-4, 4, 0), rnd(-4, 4, 0) || 1];
        const b = [rnd(-4, 4, 0) || 2, rnd(-4, 4, 0)];
        const dot = a[0] * b[0] + a[1] * b[1];
        const ans = (Math.acos(dot / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]))) * 180) / Math.PI;
        return {
          prompt: `¿Qué ángulo (en grados) forman a = (${a[0]}, ${a[1]}) y b = (${b[0]}, ${b[1]})?`,
          answer: ans, tol: 0.01, unit: '°',
          hint: '$\\cos\\theta = \\frac{\\mathbf{a}\\cdot\\mathbf{b}}{|\\mathbf{a}||\\mathbf{b}|}$.',
          solution: `a·b = ${dot}; |a||b| = ${f(Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]))}; θ = ${f(ans, 2)}°.`,
        };
      },
    },
    {
      title: 'Determinante 2×2',
      gen: () => {
        const m = [rnd(-5, 5, 0), rnd(-5, 5, 0), rnd(-5, 5, 0), rnd(-5, 5, 0)];
        const ans = m[0] * m[3] - m[1] * m[2];
        return {
          prompt: `¿Cuánto vale el determinante de la matriz [[${m[0]}, ${m[1]}], [${m[2]}, ${m[3]}]]?`,
          answer: ans, tol: 0.001,
          hint: '$\\det M = m_{11}m_{22} - m_{12}m_{21}$.',
          solution: `${m[0]}·${m[3]} − ${m[1]}·${m[2]} = ${ans}.${ans === 0 ? ' Aplasta el plano: no tiene inversa.' : ''}`,
        };
      },
    },
  ],
  'b2-calculo': [
    {
      title: 'Velocidad a partir de la posición',
      gen: () => {
        const c = rnd(0.5, 4, 1);
        const b = rnd(-5, 5, 0);
        const t = rnd(1, 5, 0);
        const ans = 2 * c * t + b;
        return {
          prompt: `Un objeto se mueve con x(t) = ${f(c)}·t² + (${b})·t metros. ¿Cuál es su velocidad en t = ${t} s?`,
          answer: ans, tol: 0.01, unit: 'm/s',
          hint: 'La derivada de $c\\,t^2$ es $2c\\,t$ y la de $b\\,t$ es $b$.',
          solution: `v(t) = ${f(2 * c)}·t + (${b}); v(${t}) = ${f(ans)} m/s.`,
        };
      },
    },
    {
      title: 'Desplazamiento con velocidad constante a tramos',
      gen: () => {
        const v1 = rnd(1, 6, 0);
        const t1 = rnd(2, 6, 0);
        const v2 = -rnd(1, 6, 0);
        const t2 = rnd(1, 5, 0);
        const ans = v1 * t1 + v2 * t2;
        return {
          prompt: `Avanzas a ${v1} m/s durante ${t1} s y luego vas a ${v2} m/s durante ${t2} s. ¿Desplazamiento neto (con signo)?`,
          answer: ans, tol: 0.001, unit: 'm',
          hint: 'El desplazamiento es el área bajo la velocidad: suma de rectángulos con signo.',
          solution: `${v1}·${t1} + (${v2})·${t2} = ${ans} m. La distancia recorrida sería ${v1 * t1 - v2 * t2} m.`,
        };
      },
    },
  ],
  'b3-edo': [
    {
      title: 'Vida media',
      gen: () => {
        const k = rnd(0.05, 2, 2);
        const ans = Math.log(2) / k;
        return {
          prompt: `Un sistema cumple ẋ = −${f(k)}·x (t en s). ¿Cuál es su vida media?`,
          answer: ans, tol: 0.01, unit: 's',
          hint: '$t_{1/2} = \\ln 2 / k$.',
          solution: `0,693/${f(k)} = ${f(ans)} s.`,
        };
      },
    },
    {
      title: 'Pasos de Euler a mano',
      gen: () => {
        const k = pick([0.5, 1, 2]);
        const dt = pick([0.1, 0.2, 0.25]);
        const n = pick([2, 3]);
        const x0 = pick([1, 2, 4]);
        const ans = x0 * (1 - k * dt) ** n;
        return {
          prompt: `Integra ẋ = −${f(k)}·x desde x₀ = ${x0} con Euler y Δt = ${f(dt)}. ¿Cuánto vale x tras ${n} pasos?`,
          answer: ans, tol: 0.005,
          hint: 'Cada paso: $x_{k+1} = x_k + \\Delta t\\,(-k\\,x_k) = (1 - k\\Delta t)\\,x_k$.',
          solution: `x = ${x0}·(1 − ${f(k * dt)})^${n} = ${f(ans, 4)}. La exacta sería ${f(x0 * Math.exp(-k * dt * n), 4)}.`,
        };
      },
    },
  ],
  't9-frecuencia': [
    {
      title: 'Ganancias para unos polos',
      gen: () => {
        const s = rnd(0.5, 4, 1);
        const w = rnd(0, 4, 1);
        const ans = s * s + w * w;
        return {
          prompt: `PD sobre una masa unidad. Quieres los polos en −${f(s)} ± ${f(w)}j. ¿Qué Kp necesitas?`,
          answer: ans, tol: 0.01,
          hint: '$K_p = \\sigma^2 + \\omega_d^2$ y $K_d = 2\\sigma$.',
          solution: `Kp = ${f(s * s)} + ${f(w * w)} = ${f(ans)}; Kd = ${f(2 * s)}.`,
        };
      },
    },
    {
      title: 'Retardo máximo',
      gen: () => {
        const pm = pick([30, 40, 45, 50, 60]);
        const wc = rnd(0.2, 10, 1);
        const ans = ((pm * Math.PI) / 180) / wc;
        return {
          prompt: `Un lazo tiene margen de fase ${pm}° con cruce en ωc = ${f(wc)} rad/s. ¿Qué retardo máximo aguanta?`,
          answer: ans, tol: 0.01, unit: 's',
          hint: '$\\tau_{max} = PM/\\omega_c$, con el margen en radianes.',
          solution: `${pm}° = ${f((pm * Math.PI) / 180, 4)} rad; τmax = ${f(ans, 4)} s.`,
        };
      },
    },
  ],
  'r10-brazo-3d': [
    {
      title: 'Par estático en el hombro',
      gen: () => {
        const m = rnd(0.5, 5, 1);
        const L = rnd(0.5, 2, 2);
        const ang = pick([0, 30, 45, 60]);
        const ans = m * 9.81 * L * Math.cos((ang * Math.PI) / 180);
        return {
          prompt: `Un brazo de ${f(L)} m (sin masa propia) sostiene ${f(m)} kg y forma ${ang}° con la horizontal. ¿Par en el hombro? (g = 9,81 m/s²)`,
          answer: ans, tol: 0.01, unit: 'N·m',
          hint: '$\\tau = m\\,g\\,L\\cos\\varphi$: el brazo de palanca es la distancia horizontal.',
          solution: `${f(m)}·9,81·${f(L)}·cos ${ang}° = ${f(ans)} N·m.`,
        };
      },
    },
    {
      title: 'Cinemática directa 2R con DH',
      gen: () => {
        const a1 = rnd(0.5, 1.5, 1);
        const a2 = rnd(0.3, 1, 1);
        const t1 = pick([0, 30, 45, 60, 90]);
        const t2 = pick([-90, -45, 0, 45, 90]);
        const ans = a1 * Math.cos((t1 * Math.PI) / 180) + a2 * Math.cos(((t1 + t2) * Math.PI) / 180);
        return {
          prompt: `2R plano con a₁ = ${f(a1)} m, a₂ = ${f(a2)} m (α = d = 0), θ₁ = ${t1}°, θ₂ = ${t2}°. ¿Coordenada x de la pinza?`,
          answer: ans, tol: 0.01, unit: 'm',
          hint: '$x = a_1\\cos\\theta_1 + a_2\\cos(\\theta_1 + \\theta_2)$.',
          solution: `${f(a1)}·cos ${t1}° + ${f(a2)}·cos ${t1 + t2}° = ${f(ans, 4)} m.`,
        };
      },
    },
  ],
  'tp-proyecto': [
    {
      title: 'Estabilidad del bucle digital',
      gen: () => {
        const kp = pick([0.05, 0.1, 0.2, 0.5]);
        const J = pick([5, 10, 20]);
        const ans = Math.sqrt(kp / J);
        return {
          prompt: `PD de actitud con Kp = ${f(kp)} N·m/rad y J = ${J} kg·m². ¿Frecuencia natural ωn (rad/s)?`,
          answer: ans, tol: 0.02, unit: 'rad/s',
          hint: '$\\omega_n = \\sqrt{K_p/J}$.',
          solution: `√(${f(kp)}/${J}) = ${f(ans, 4)} rad/s. Regla práctica: el bucle debe ir al menos 10 veces más rápido, Δt ≲ ${f(0.1 * 2 * Math.PI / ans, 2)} s.`,
        };
      },
    },
    {
      title: 'Kd para un amortiguamiento',
      gen: () => {
        const kp = pick([0.05, 0.1, 0.2, 0.5]);
        const J = pick([5, 10, 20]);
        const z = pick([0.7, 0.8, 1]);
        const ans = 2 * z * Math.sqrt(kp * J);
        return {
          prompt: `Kp = ${f(kp)} N·m/rad y J = ${J} kg·m². ¿Qué Kd da ζ = ${f(z)}?`,
          answer: ans, tol: 0.02, unit: 'N·m·s/rad',
          hint: '$K_d = 2\\zeta\\sqrt{K_p J}$.',
          solution: `2·${f(z)}·√(${f(kp)}·${J}) = ${f(ans, 3)} N·m·s/rad.`,
        };
      },
    },
  ],
  'rp-proyecto': [
    {
      title: 'Error en la pinza por la navegación',
      gen: () => {
        const ex = rnd(-5, 5, 1);
        const ey = rnd(-5, 5, 1);
        const ans = Math.hypot(ex, ey);
        return {
          prompt: `El robot cree estar en su sitio, pero está desplazado (${f(ex)}, ${f(ey)}) cm. Si la IK se calcula con la pose estimada (y el rumbo es correcto), ¿a cuántos cm del objeto queda la pinza?`,
          answer: ans, tol: 0.02, unit: 'cm',
          hint: 'El error de posición se traslada entero a la pinza: su módulo.',
          solution: `√(${f(ex)}² + ${f(ey)}²) = ${f(ans, 2)} cm.`,
        };
      },
    },
    {
      title: 'Engordar obstáculos',
      gen: () => {
        const r = rnd(0.1, 0.5, 2);
        const c = pick([0.05, 0.1, 0.25]);
        const ans = Math.ceil(r / c);
        return {
          prompt: `Robot de ${f(r * 100, 0)} cm de radio en una rejilla de celdas de ${f(c * 100, 0)} cm. ¿Cuántas celdas hay que engordar cada obstáculo (redondeando hacia arriba)?`,
          answer: ans, tol: 0.001, unit: 'celdas',
          hint: 'Celdas = ⌈radio / tamaño de celda⌉.',
          solution: `⌈${f(r, 2)}/${f(c, 2)}⌉ = ${ans} celdas.`,
        };
      },
    },
  ],
  'ep-proyecto': [
    {
      title: 'Propelente para un Δv',
      gen: () => {
        const m = rnd(80, 400, 0);
        const dv = rnd(100, 600, 0);
        const isp = pick([220, 230, 300]);
        const ans = m * (Math.exp(dv / (isp * G0)) - 1);
        return {
          prompt: `Satélite de ${m} kg en seco, motor de Isp ${isp} s. ¿Propelente para un Δv de ${dv} m/s?`,
          answer: ans, tol: 0.02, unit: 'kg',
          hint: '$m_p = m_{seca}(e^{\\Delta v/(I_{sp}g_0)} - 1)$.',
          solution: `${m}·(e^(${dv}/${f(isp * G0, 0)}) − 1) = ${f(ans, 2)} kg.`,
        };
      },
    },
    {
      title: 'Par para un giro rápido',
      gen: () => {
        const th = pick([20, 30, 45]);
        const J = pick([5, 8, 15]);
        const t = pick([20, 30, 45, 60]);
        const ans = ((4 * th * D * J) / (t * t)) * 1000;
        return {
          prompt: `Hay que girar ${th}° en ${t} s (bang-bang) un satélite de J = ${J} kg·m². ¿Par mínimo de la rueda (mN·m)?`,
          answer: ans, tol: 0.02, unit: 'mN·m',
          hint: '$\\tau = 4\\theta J/t^2$ (θ en radianes).',
          solution: `4·${f(th * D, 4)}·${J}/${t}² = ${f(ans, 2)} mN·m.`,
        };
      },
    },
  ],
  't1-estado': [
    {
      title: 'Escalado del error de RK4',
      gen: () => {
        const e = rnd(0.5, 20, 1);
        const dt1 = pick([10, 20, 30, 60]);
        const k = pick([2, 3, 4]);
        const ans = e / k ** 4;
        return {
          prompt: `Con RK4 y dt = ${dt1} s el error de posición tras una órbita es ${f(e)} m. ¿Qué error esperas con dt = ${f(dt1 / k)} s?`,
          answer: ans, tol: 0.03, unit: 'm',
          hint: 'El error global de RK4 es proporcional a $\\Delta t^4$.',
          solution: `Dividir el paso por ${k} divide el error por ${k}⁴ = ${k ** 4}: ${f(e)}/${k ** 4} = ${f(ans, 4)} m.`,
        };
      },
    },
    {
      title: 'Energía de una órbita circular',
      gen: () => {
        const alt = rnd(300, 2000, 0);
        const r = RE + alt;
        const ans = -MU / (2 * r);
        return {
          prompt: `Órbita circular a ${alt} km de altitud. ¿Cuánto vale su energía específica ε (km²/s²)? (μ = 398 600 km³/s², R⊕ = 6378 km)`,
          answer: ans, tol: 0.01, unit: 'km²/s²',
          hint: 'En una órbita circular $v^2 = \\mu/r$, así que $\\varepsilon = v^2/2 - \\mu/r = -\\mu/(2r)$.',
          solution: `r = ${f(r, 0)} km; ε = −398 600/(2·${f(r, 0)}) = ${f(ans, 3)} km²/s². Un simulador bueno la mantiene constante.`,
        };
      },
    },
  ],
  't2-marcos': [
    {
      title: 'Coordenadas en el marco del cuerpo',
      gen: () => {
        const th = pick([30, 45, 60, 90, 120, -30, -60]);
        const ox = rnd(-2, 2, 1);
        const oy = rnd(-2, 2, 1);
        const px = rnd(-3, 3, 1);
        const py = rnd(-3, 3, 1);
        const c = Math.cos(th * D);
        const s = Math.sin(th * D);
        const ans = c * (px - ox) + s * (py - oy);
        return {
          prompt: `El marco B está girado ${th}° y su origen está en (${f(ox)}, ${f(oy)}) del marco W. El punto P_W = (${f(px)}, ${f(py)}). ¿Cuánto vale la coordenada x de P en B?`,
          answer: ans, tol: 0.02,
          hint: '$\\mathbf{p}_B = R^T(\\mathbf{p}_W - \\mathbf{o})$; la primera fila de $R^T$ es $[\\cos\\theta,\\; \\sin\\theta]$.',
          solution: `d = (${f(px - ox)}, ${f(py - oy)}); x_B = cos θ·dx + sin θ·dy = ${f(ans)}.`,
        };
      },
    },
    {
      title: 'Rotar un vector',
      gen: () => {
        const th = pick([30, 45, 60, 90, 135, -45]);
        const x = rnd(-3, 3, 1);
        const y = rnd(-3, 3, 1);
        const ans = Math.sin(th * D) * x + Math.cos(th * D) * y;
        return {
          prompt: `Giras el vector (${f(x)}, ${f(y)}) un ángulo de ${th}°. ¿Cuánto vale la componente y del resultado?`,
          answer: ans, tol: 0.02,
          hint: '$R\\mathbf{v}$: $y\' = \\sin\\theta\\,x + \\cos\\theta\\,y$.',
          solution: `y' = sin(${th}°)·${f(x)} + cos(${th}°)·${f(y)} = ${f(ans)}.`,
        };
      },
    },
  ],
  't3-actitud': [
    {
      title: 'Cuaternión de un giro',
      gen: () => {
        const ang = pick([30, 60, 90, 120, 150, 180, 45]);
        const ans = Math.cos((ang * D) / 2);
        return {
          prompt: `¿Cuánto vale la componente escalar w del cuaternión de un giro de ${ang}° alrededor de cualquier eje?`,
          answer: ans, tol: 0.01,
          hint: '$q = [\\cos(\\phi/2),\\; \\hat{\\mathbf{e}}\\sin(\\phi/2)]$.',
          solution: `w = cos(${ang}°/2) = ${f(ans, 4)}.`,
        };
      },
    },
    {
      title: 'Ángulo que falta',
      gen: () => {
        const w = rnd(0.5, 0.999, 3);
        const ans = (2 * Math.acos(w)) / D;
        return {
          prompt: `El cuaternión de error de actitud tiene w = ${f(w, 3)}. ¿Cuántos grados le faltan al satélite para llegar?`,
          answer: ans, tol: 0.02, unit: '°',
          hint: 'Ángulo $= 2\\arccos|w|$.',
          solution: `2·arccos(${f(w, 3)}) = ${f(ans, 2)}°.`,
        };
      },
    },
  ],
  't4-pid': [
    {
      title: 'Amortiguamiento crítico',
      gen: () => {
        const m = rnd(0.5, 5, 1);
        const kp = pick([4, 9, 16, 25, 36, 50, 100]);
        const z = pick([0.7, 1]);
        const ans = 2 * z * Math.sqrt(kp * m);
        return {
          prompt: `Masa de ${f(m)} kg controlada con un PD con Kp = ${kp} N/m. ¿Qué Kd da ζ = ${f(z)}?`,
          answer: ans, tol: 0.02, unit: 'N·s/m',
          hint: '$\\zeta = K_d / (2\\sqrt{K_p m})$.',
          solution: `Kd = 2·${f(z)}·√(${kp}·${f(m)}) = ${f(ans)} N·s/m.`,
        };
      },
    },
    {
      title: 'Error con solo P',
      gen: () => {
        const d = rnd(0.5, 5, 1);
        const kp = pick([5, 10, 20, 40]);
        const ans = d / kp;
        return {
          prompt: `Un control solo proporcional (Kp = ${kp} N/m) sufre una fuerza constante de ${f(d)} N. ¿Qué error permanente queda?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: 'En equilibrio, $K_p\\,e = d$.',
          solution: `e = ${f(d)}/${kp} = ${f(ans, 4)} m. La acción integral lo eliminaría.`,
        };
      },
    },
  ],
  't5-lqr': [
    {
      title: 'Ganancia de posición del LQR',
      gen: () => {
        const q1 = pick([1, 4, 9, 16, 25, 100]);
        const r = pick([0.25, 1, 4]);
        const ans = Math.sqrt(q1 / r);
        return {
          prompt: `Doble integrador (m = 1) con q₁ = ${q1} y r = ${f(r)}. ¿Cuánto vale k₁?`,
          answer: ans, tol: 0.02,
          hint: '$k_1 = \\sqrt{q_1/r}$.',
          solution: `k₁ = √(${q1}/${f(r)}) = ${f(ans)}.`,
        };
      },
    },
    {
      title: 'Ganancia de velocidad del LQR',
      gen: () => {
        const q1 = pick([1, 4, 9, 16]);
        const r = pick([0.25, 1, 4]);
        const ans = Math.sqrt((2 * Math.sqrt(q1 * r)) / r);
        return {
          prompt: `Doble integrador (m = 1) con q₁ = ${q1}, q₂ = 0 y r = ${f(r)}. ¿Cuánto vale k₂?`,
          answer: ans, tol: 0.02,
          hint: '$k_2 = \\sqrt{(q_2 + 2\\sqrt{q_1 r})/r}$.',
          solution: `k₂ = √(2·√(${q1}·${f(r)})/${f(r)}) = ${f(ans)}.`,
        };
      },
    },
  ],
  't6-kalman': [
    {
      title: 'Fusionar dos estimaciones',
      gen: () => {
        const x1 = rnd(0, 20, 1);
        const x2 = rnd(0, 20, 1);
        const s1 = pick([1, 2, 3, 4]);
        const s2 = pick([1, 2, 3, 4]);
        const w1 = 1 / s1 ** 2;
        const w2 = 1 / s2 ** 2;
        const ans = (x1 * w1 + x2 * w2) / (w1 + w2);
        return {
          prompt: `Estimación previa x = ${f(x1)} m con σ = ${s1} m; medida z = ${f(x2)} m con σ = ${s2} m. ¿Estimación fusionada?`,
          answer: ans, tol: 0.01, unit: 'm',
          hint: '$K = P/(P+R)$ con $P = \\sigma_1^2$, $R = \\sigma_2^2$; $\\hat x = x + K(z - x)$.',
          solution: `K = ${s1 ** 2}/(${s1 ** 2}+${s2 ** 2}) = ${f(s1 ** 2 / (s1 ** 2 + s2 ** 2))}; x̂ = ${f(ans)} m.`,
        };
      },
    },
    {
      title: 'Ganancia de Kalman',
      gen: () => {
        const P = rnd(0.5, 10, 1);
        const R = rnd(0.5, 10, 1);
        const ans = P / (P + R);
        return {
          prompt: `Varianza de la predicción P = ${f(P)} m² y del sensor R = ${f(R)} m². ¿Cuánto vale la ganancia K?`,
          answer: ans, tol: 0.01,
          hint: '$K = P/(P+R)$ (1D).',
          solution: `K = ${f(P)}/(${f(P)}+${f(R)}) = ${f(ans)}.`,
        };
      },
    },
  ],
  't7-mpc': [
    {
      title: 'Distancia de frenado',
      gen: () => {
        const v = rnd(0.1, 1, 2);
        const a = pick([0.01, 0.02, 0.05]);
        const ans = (v * v) / (2 * a);
        return {
          prompt: `Te acercas a ${f(v, 2)} m/s y tu frenada máxima es ${f(a, 2)} m/s². ¿A qué distancia mínima debes empezar a frenar?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$d = v^2/(2a)$.',
          solution: `d = ${f(v, 2)}²/(2·${f(a, 2)}) = ${f(ans)} m.`,
        };
      },
    },
    {
      title: 'Horizonte necesario',
      gen: () => {
        const v = rnd(0.1, 1, 2);
        const a = pick([0.01, 0.02, 0.05]);
        const dt = pick([0.5, 1, 2]);
        const ans = v / a / dt;
        return {
          prompt: `Para que un MPC con paso de ${f(dt)} s "vea" toda la frenada (de ${f(v, 2)} m/s a 0 con ${f(a, 2)} m/s²), ¿cuántos pasos de horizonte necesita como mínimo?`,
          answer: ans, tol: 0.03, unit: 'pasos',
          hint: 'Tiempo de frenada $t = v/a$; pasos $= t/\\Delta t$.',
          solution: `t = ${f(v / a)} s → ${f(ans)} pasos.`,
        };
      },
    },
  ],
  't8-sensores': [
    {
      title: 'Ruido de distancia por cámara',
      gen: () => {
        const rho = pick([20, 50, 100, 150, 200]);
        const sp = pick([0.3, 0.5, 1]);
        const fp = pick([800, 1000, 1500]);
        const L = pick([1, 2, 3]);
        const ans = (rho * rho * sp) / (fp * L);
        return {
          prompt: `Cámara con focal ${fp} px, objetivo de ${L} m y ruido de ${f(sp)} px en el tamaño. ¿σ de la distancia a ${rho} m?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$\\sigma_\\rho = \\rho^2\\sigma_{px}/(fL)$.',
          solution: `${rho}²·${f(sp)}/(${fp}·${L}) = ${f(ans)} m.`,
        };
      },
    },
    {
      title: 'Error por retardo',
      gen: () => {
        const v = rnd(0.05, 0.5, 2);
        const tau = rnd(0.2, 2, 1);
        const ans = v * tau * 100;
        return {
          prompt: `Te acercas a ${f(v, 2)} m/s y la medida llega con ${f(tau)} s de retraso. ¿Cuántos centímetros de error introduce si no se compensa?`,
          answer: ans, tol: 0.02, unit: 'cm',
          hint: 'Error ≈ velocidad × retardo.',
          solution: `${f(v, 2)}·${f(tau)} = ${f(ans / 100, 3)} m = ${f(ans)} cm.`,
        };
      },
    },
  ],
  'r1-fk': [
    {
      title: 'Posición x de la pinza',
      gen: () => {
        const L1 = rnd(0.5, 1.5, 1);
        const L2 = rnd(0.3, 1.2, 1);
        const t1 = pick([0, 30, 45, 60, 90, 120]);
        const t2 = pick([-90, -45, 0, 30, 45, 90]);
        const ans = L1 * Math.cos(t1 * D) + L2 * Math.cos((t1 + t2) * D);
        return {
          prompt: `Brazo 2R con L₁ = ${f(L1)} m y L₂ = ${f(L2)} m, θ₁ = ${t1}° y θ₂ = ${t2}°. ¿x de la pinza?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$x = L_1\\cos\\theta_1 + L_2\\cos(\\theta_1+\\theta_2)$.',
          solution: `x = ${f(L1)}·cos ${t1}° + ${f(L2)}·cos ${t1 + t2}° = ${f(ans)} m.`,
        };
      },
    },
    {
      title: 'Posición y de la pinza',
      gen: () => {
        const L1 = rnd(0.5, 1.5, 1);
        const L2 = rnd(0.3, 1.2, 1);
        const t1 = pick([0, 30, 45, 60, 90]);
        const t2 = pick([-60, -30, 30, 60, 90]);
        const ans = L1 * Math.sin(t1 * D) + L2 * Math.sin((t1 + t2) * D);
        return {
          prompt: `Brazo 2R con L₁ = ${f(L1)} m y L₂ = ${f(L2)} m, θ₁ = ${t1}° y θ₂ = ${t2}°. ¿y de la pinza?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$y = L_1\\sin\\theta_1 + L_2\\sin(\\theta_1+\\theta_2)$.',
          solution: `y = ${f(L1)}·sin ${t1}° + ${f(L2)}·sin ${t1 + t2}° = ${f(ans)} m.`,
        };
      },
    },
  ],
  'r2-ik': [
    {
      title: 'Coseno del codo',
      gen: () => {
        const L1 = 1;
        const L2 = 0.7;
        const x = rnd(0.5, 1.4, 2);
        const y = rnd(0.2, 1, 2);
        const ans = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2);
        return {
          prompt: `Objetivo en (${f(x, 2)}, ${f(y, 2)}) m con L₁ = 1 y L₂ = 0,7. ¿Cuánto vale cos θ₂?`,
          answer: ans, tol: 0.02,
          hint: '$\\cos\\theta_2 = (x^2+y^2-L_1^2-L_2^2)/(2L_1L_2)$.',
          solution: `(${f(x * x + y * y, 4)} − 1,49)/1,4 = ${f(ans, 4)}.`,
        };
      },
    },
    {
      title: 'Ángulo del codo',
      gen: () => {
        const c = rnd(-0.9, 0.9, 2);
        const ans = Math.acos(c) / D;
        return {
          prompt: `Si cos θ₂ = ${f(c, 2)}, ¿cuánto vale θ₂ en grados (rama positiva)?`,
          answer: ans, tol: 0.01, unit: '°',
          hint: '$\\theta_2 = \\arccos(\\cos\\theta_2)$; la otra rama es el valor negativo.',
          solution: `arccos(${f(c, 2)}) = ${f(ans, 2)}° (y la otra solución, −${f(ans, 2)}°).`,
        };
      },
    },
  ],
  'r3-jacobiano': [
    {
      title: 'Determinante del jacobiano',
      gen: () => {
        const L1 = rnd(0.5, 1.5, 1);
        const L2 = rnd(0.3, 1.2, 1);
        const t2 = pick([10, 30, 45, 60, 90, 150]);
        const ans = L1 * L2 * Math.sin(t2 * D);
        return {
          prompt: `Brazo 2R con L₁ = ${f(L1)}, L₂ = ${f(L2)} y θ₂ = ${t2}°. ¿Cuánto vale det J?`,
          answer: ans, tol: 0.02,
          hint: '$\\det J = L_1L_2\\sin\\theta_2$.',
          solution: `${f(L1)}·${f(L2)}·sin ${t2}° = ${f(ans, 4)}.`,
        };
      },
    },
    {
      title: 'Manipulabilidad máxima',
      gen: () => {
        const L1 = rnd(0.5, 1.5, 1);
        const L2 = rnd(0.3, 1.2, 1);
        const ans = L1 * L2;
        return {
          prompt: `Con L₁ = ${f(L1)} y L₂ = ${f(L2)}, ¿cuál es el máximo de |det J|?`,
          answer: ans, tol: 0.02,
          hint: 'El seno vale como mucho 1 (con θ₂ = 90°).',
          solution: `${f(L1)}·${f(L2)} = ${f(ans)}, con el codo en ángulo recto.`,
        };
      },
    },
  ],
  'r4-diferencial': [
    {
      title: 'Velocidad de avance',
      gen: () => {
        const r = pick([0.03, 0.05, 0.08]);
        const wr = rnd(2, 15, 1);
        const wl = rnd(2, 15, 1);
        const ans = (r * (wr + wl)) / 2;
        return {
          prompt: `Ruedas de ${f(r, 2)} m de radio: derecha a ${f(wr)} rad/s e izquierda a ${f(wl)} rad/s. ¿Velocidad de avance?`,
          answer: ans, tol: 0.02, unit: 'm/s',
          hint: '$v = r(\\omega_R+\\omega_L)/2$.',
          solution: `${f(r, 2)}·(${f(wr)}+${f(wl)})/2 = ${f(ans)} m/s.`,
        };
      },
    },
    {
      title: 'Radio de giro',
      gen: () => {
        const r = 0.05;
        const b = pick([0.2, 0.3, 0.4]);
        const wr = rnd(6, 15, 1);
        const wl = rnd(1, 5, 1);
        const v = (r * (wr + wl)) / 2;
        const w = (r * (wr - wl)) / b;
        const ans = v / w;
        return {
          prompt: `r = 0,05 m, b = ${f(b)} m, ω_R = ${f(wr)} rad/s, ω_L = ${f(wl)} rad/s. ¿Radio de giro?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$R = v/\\omega$ con $\\omega = r(\\omega_R-\\omega_L)/b$.',
          solution: `v = ${f(v)} m/s, ω = ${f(w)} rad/s, R = ${f(ans)} m.`,
        };
      },
    },
  ],
  'r5-odometria': [
    {
      title: 'Deriva de rumbo',
      gen: () => {
        const pct = rnd(0.1, 1, 1);
        const b = pick([0.2, 0.3, 0.4]);
        const s = pick([5, 10, 20, 50]);
        const ans = ((pct / 100) * s) / b / D;
        return {
          prompt: `Una rueda es un ${f(pct)} % mayor de lo que cree el robot (b = ${f(b)} m). Tras ${s} m en "línea recta", ¿cuántos grados se ha desviado el rumbo?`,
          answer: ans, tol: 0.02, unit: '°',
          hint: 'Rumbo ≈ (error relativo · distancia)/b, en radianes.',
          solution: `${f(pct / 100, 4)}·${s}/${f(b)} = ${f(ans * D, 4)} rad = ${f(ans, 2)}°.`,
        };
      },
    },
    {
      title: 'Error lateral',
      gen: () => {
        const k = rnd(0.005, 0.05, 3);
        const s = pick([5, 10, 20]);
        const ans = (k * s * s) / 2;
        return {
          prompt: `Error de rumbo de ${f(k, 3)} rad por metro. ¿Error lateral tras ${s} m?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$y \\approx \\int_0^s k\\,s\\,ds = k s^2/2$.',
          solution: `${f(k, 3)}·${s}²/2 = ${f(ans)} m.`,
        };
      },
    },
  ],
  'r6-dron': [
    {
      title: 'Inclinación para acelerar',
      gen: () => {
        const a = rnd(0.5, 6, 1);
        const ans = Math.atan(a / 9.81) / D;
        return {
          prompt: `¿Cuánto debe inclinarse un dron para acelerar ${f(a)} m/s² en horizontal sin perder altura?`,
          answer: ans, tol: 0.02, unit: '°',
          hint: '$\\tan\\theta = a/g$.',
          solution: `atan(${f(a)}/9,81) = ${f(ans, 2)}°.`,
        };
      },
    },
    {
      title: 'Empuje de vuelo estacionario',
      gen: () => {
        const m = rnd(0.3, 3, 2);
        const nr = pick([2, 4, 6]);
        const ans = (m * 9.81) / nr;
        return {
          prompt: `Dron de ${f(m, 2)} kg con ${nr} rotores. ¿Empuje de cada rotor para mantenerse quieto?`,
          answer: ans, tol: 0.02, unit: 'N',
          hint: 'Empuje total = peso, repartido por igual.',
          solution: `${f(m, 2)}·9,81/${nr} = ${f(ans)} N.`,
        };
      },
    },
  ],
  'r7-brazo-orbital': [
    {
      title: 'Retroceso de la base',
      gen: () => {
        const ma = rnd(5, 40, 0);
        const mb = rnd(50, 500, 0);
        const d = rnd(0.5, 2, 1);
        const ans = (ma * d) / (ma + mb);
        return {
          prompt: `El CM de un brazo de ${ma} kg avanza ${f(d)} m respecto a su base de ${mb} kg (todo flotando). ¿Cuánto retrocede la base?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: 'El CM del conjunto no se mueve: $\\Delta x_b = -m_a d/(m_a+m_b)$.',
          solution: `${ma}·${f(d)}/${ma + mb} = ${f(ans, 4)} m.`,
        };
      },
    },
    {
      title: 'Empujar al capturar',
      gen: () => {
        const F = rnd(1, 20, 1);
        const t = rnd(0.5, 5, 1);
        const m = pick([100, 200, 500, 1000]);
        const ans = ((F * t) / m) * 100;
        return {
          prompt: `Al capturar empujas con ${f(F)} N durante ${f(t)} s un objetivo de ${m} kg que flota. ¿Qué velocidad le das (cm/s)?`,
          answer: ans, tol: 0.02, unit: 'cm/s',
          hint: '$\\Delta v = F t/m$.',
          solution: `${f(F)}·${f(t)}/${m} = ${f(ans / 100, 4)} m/s = ${f(ans)} cm/s.`,
        };
      },
    },
  ],
  'r8-planificacion': [
    {
      title: 'Distancia octil',
      gen: () => {
        const dx = rnd(1, 20, 0);
        const dy = rnd(1, 20, 0);
        const ans = Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
        return {
          prompt: `Rejilla 8-conectada: ¿distancia octil entre (0, 0) y (${dx}, ${dy})?`,
          answer: ans, tol: 0.01,
          hint: '$\\max(\\Delta x,\\Delta y) + (\\sqrt2-1)\\min(\\Delta x,\\Delta y)$.',
          solution: `${Math.max(dx, dy)} + 0,4142·${Math.min(dx, dy)} = ${f(ans)}.`,
        };
      },
    },
    {
      title: 'Coste del A* ponderado',
      gen: () => {
        const c = rnd(20, 80, 1);
        const w = pick([1.5, 2, 3]);
        const ans = c * w;
        return {
          prompt: `El camino óptimo cuesta ${f(c)}. Con A* de peso w = ${f(w)}, ¿cuál es el coste máximo garantizado del camino que encuentra?`,
          answer: ans, tol: 0.01,
          hint: 'A* ponderado es como mucho w veces peor que el óptimo.',
          solution: `${f(c)}·${f(w)} = ${f(ans)} (en la práctica suele estar mucho más cerca del óptimo).`,
        };
      },
    },
  ],
  'r9-impedancia': [
    {
      title: 'Fuerza de contacto',
      gen: () => {
        const K = pick([100, 200, 300, 500]);
        const d = rnd(0.01, 0.1, 2);
        const ans = K * d;
        return {
          prompt: `Rigidez virtual K = ${K} N/m y consigna ${f(d * 100)} cm dentro de un asidero rígido. ¿Fuerza de contacto aproximada?`,
          answer: ans, tol: 0.03, unit: 'N',
          hint: '$F \\approx K\\cdot$ profundidad.',
          solution: `${K}·${f(d, 2)} = ${f(ans)} N.`,
        };
      },
    },
    {
      title: 'Amortiguamiento crítico',
      gen: () => {
        const K = pick([100, 200, 400, 800]);
        const m = pick([2, 5, 10]);
        const ans = 2 * Math.sqrt(K * m);
        return {
          prompt: `Pinza de ${m} kg con rigidez virtual ${K} N/m. ¿Qué B da amortiguamiento crítico?`,
          answer: ans, tol: 0.02, unit: 'N·s/m',
          hint: '$B = 2\\sqrt{K m}$.',
          solution: `2·√(${K}·${m}) = ${f(ans)} N·s/m.`,
        };
      },
    },
  ],
  'e1-dos-cuerpos': [
    {
      title: 'Velocidad circular',
      gen: () => {
        const alt = rnd(200, 36000, 0);
        const ans = Math.sqrt(MU / (RE + alt));
        return {
          prompt: `¿Velocidad de una órbita circular a ${alt} km de altitud?`,
          answer: ans, tol: 0.01, unit: 'km/s',
          hint: '$v_c = \\sqrt{\\mu/r}$ con $r = R_\\oplus + h$.',
          solution: `√(398 600/${f(RE + alt, 0)}) = ${f(ans, 4)} km/s.`,
        };
      },
    },
    {
      title: 'Δv de escape',
      gen: () => {
        const alt = rnd(200, 2000, 0);
        const ans = (Math.SQRT2 - 1) * Math.sqrt(MU / (RE + alt));
        return {
          prompt: `¿Qué Δv prograde necesitas para escapar desde una órbita circular de ${alt} km?`,
          answer: ans, tol: 0.01, unit: 'km/s',
          hint: '$\\Delta v = (\\sqrt2 - 1)\\,v_c$.',
          solution: `0,4142·${f(Math.sqrt(MU / (RE + alt)), 4)} = ${f(ans, 4)} km/s.`,
        };
      },
    },
  ],
  'e2-elementos': [
    {
      title: 'Periodo orbital',
      gen: () => {
        const a = rnd(6700, 45000, 0);
        const ans = (2 * Math.PI * Math.sqrt(a ** 3 / MU)) / 60;
        return {
          prompt: `¿Periodo de una órbita con a = ${a} km (en minutos)?`,
          answer: ans, tol: 0.01, unit: 'min',
          hint: '$T = 2\\pi\\sqrt{a^3/\\mu}$.',
          solution: `T = ${f(ans * 60, 0)} s = ${f(ans, 2)} min.`,
        };
      },
    },
    {
      title: 'Altitud del periapsis',
      gen: () => {
        const a = rnd(8000, 30000, 0);
        const e = rnd(0.01, Math.min(0.7, 1 - 6700 / a), 2);
        const ans = a * (1 - e) - RE;
        return {
          prompt: `Órbita con a = ${a} km y e = ${f(e, 2)}. ¿Altitud del periapsis?`,
          answer: ans, tol: 0.01, unit: 'km',
          hint: '$r_p = a(1-e)$; altitud $= r_p - R_\\oplus$.',
          solution: `${a}·(1−${f(e, 2)}) − 6378 = ${f(ans, 0)} km.`,
        };
      },
    },
  ],
  'e3-maniobras': [
    {
      title: 'Δv de Hohmann',
      gen: () => {
        const h1 = rnd(200, 800, 0);
        const h2 = rnd(1000, 36000, 0);
        const r1 = RE + h1;
        const r2 = RE + h2;
        const at = (r1 + r2) / 2;
        const dv1 = Math.sqrt(MU * (2 / r1 - 1 / at)) - Math.sqrt(MU / r1);
        const dv2 = Math.sqrt(MU / r2) - Math.sqrt(MU * (2 / r2 - 1 / at));
        const ans = dv1 + dv2;
        return {
          prompt: `Δv total de una transferencia de Hohmann de ${h1} km a ${h2} km de altitud.`,
          answer: ans, tol: 0.01, unit: 'km/s',
          hint: '$a_t = (r_1+r_2)/2$; $\\Delta v_1 = \\sqrt{\\mu(2/r_1-1/a_t)} - \\sqrt{\\mu/r_1}$; $\\Delta v_2 = \\sqrt{\\mu/r_2} - \\sqrt{\\mu(2/r_2-1/a_t)}$.',
          solution: `Δv₁ = ${f(dv1, 4)}, Δv₂ = ${f(dv2, 4)} → ${f(ans, 4)} km/s.`,
        };
      },
    },
    {
      title: 'Tiempo de la transferencia',
      gen: () => {
        const h1 = rnd(200, 800, 0);
        const h2 = rnd(1000, 36000, 0);
        const at = (2 * RE + h1 + h2) / 2;
        const ans = (Math.PI * Math.sqrt(at ** 3 / MU)) / 3600;
        return {
          prompt: `¿Cuántas horas dura una Hohmann de ${h1} km a ${h2} km?`,
          answer: ans, tol: 0.01, unit: 'h',
          hint: 'Media elipse: $t = \\pi\\sqrt{a_t^3/\\mu}$.',
          solution: `a_t = ${f(at, 0)} km → ${f(ans, 3)} h.`,
        };
      },
    },
  ],
  'e4-od': [
    {
      title: 'Más medidas, menos incertidumbre',
      gen: () => {
        const n1 = pick([10, 20, 50]);
        const k = pick([2, 4, 9, 16]);
        const ans = Math.sqrt(k);
        return {
          prompt: `Pasas de ${n1} a ${n1 * k} medidas independientes iguales. ¿Por qué factor se divide la σ de los parámetros?`,
          answer: ans, tol: 0.01,
          hint: '$\\sigma \\propto 1/\\sqrt{N}$.',
          solution: `√${k} = ${f(ans)}.`,
        };
      },
    },
    {
      title: 'Incertidumbre de una media',
      gen: () => {
        const s = rnd(10, 200, 0);
        const N = pick([4, 9, 16, 25, 100]);
        const ans = s / Math.sqrt(N);
        return {
          prompt: `Estimas una distancia promediando ${N} medidas con σ = ${s} km cada una. ¿σ del resultado?`,
          answer: ans, tol: 0.01, unit: 'km',
          hint: '$\\sigma/\\sqrt N$.',
          solution: `${s}/√${N} = ${f(ans)} km.`,
        };
      },
    },
  ],
  'e5-actitud-sat': [
    {
      title: 'Giro bang-bang mínimo',
      gen: () => {
        const th = pick([30, 45, 90, 180]);
        const J = pick([1, 5, 10, 50]);
        const tau = pick([0.01, 0.05, 0.1]);
        const ans = 2 * Math.sqrt((th * D * J) / tau);
        return {
          prompt: `Satélite con J = ${J} kg·m² y rueda de ${f(tau, 2)} N·m. ¿Tiempo mínimo para girar ${th}°?`,
          answer: ans, tol: 0.02, unit: 's',
          hint: '$t = 2\\sqrt{\\theta J/\\tau_{max}}$ (θ en radianes).',
          solution: `2·√(${f(th * D, 4)}·${J}/${f(tau, 2)}) = ${f(ans, 2)} s.`,
        };
      },
    },
    {
      title: 'Momento pico de la rueda',
      gen: () => {
        const th = pick([30, 45, 90, 180]);
        const J = pick([1, 5, 10, 50]);
        const tau = pick([0.01, 0.05, 0.1]);
        const ans = Math.sqrt(th * D * J * tau);
        return {
          prompt: `En ese giro bang-bang (${th}°, J = ${J} kg·m², τ = ${f(tau, 2)} N·m), ¿momento máximo que almacena la rueda?`,
          answer: ans, tol: 0.02, unit: 'N·m·s',
          hint: '$h = \\sqrt{\\theta J \\tau_{max}}$.',
          solution: `√(${f(th * D, 4)}·${J}·${f(tau, 2)}) = ${f(ans, 4)} N·m·s.`,
        };
      },
    },
  ],
  'e6-cohetes': [
    {
      title: 'Ecuación del cohete',
      gen: () => {
        const isp = pick([220, 282, 311, 450]);
        const m0 = rnd(10, 100, 0);
        const mf = rnd(m0 * 0.3, m0 * 0.9, 1);
        const ans = isp * G0 * Math.log(m0 / mf);
        return {
          prompt: `Motor de Isp = ${isp} s que pasa de ${m0} t a ${f(mf)} t. ¿Δv?`,
          answer: ans, tol: 0.01, unit: 'm/s',
          hint: '$\\Delta v = I_{sp}g_0\\ln(m_0/m_f)$.',
          solution: `${isp}·9,807·ln(${m0}/${f(mf)}) = ${f(ans, 0)} m/s.`,
        };
      },
    },
    {
      title: 'Fracción de propelente',
      gen: () => {
        const isp = pick([220, 282, 311, 450]);
        const dv = rnd(200, 4000, 0);
        const ans = (1 - Math.exp(-dv / (isp * G0))) * 100;
        return {
          prompt: `Para un Δv de ${dv} m/s con Isp = ${isp} s, ¿qué porcentaje de la masa inicial tiene que ser propelente?`,
          answer: ans, tol: 0.02, unit: '%',
          hint: '$m_f/m_0 = e^{-\\Delta v/(I_{sp}g_0)}$; propelente $= 1 - m_f/m_0$.',
          solution: `1 − e^(−${dv}/${f(isp * G0, 0)}) = ${f(ans, 2)} %.`,
        };
      },
    },
  ],
  'e7-perturbaciones': [
    {
      title: 'Regresión nodal',
      gen: () => {
        const alt = rnd(300, 1500, 0);
        const inc = rnd(20, 80, 0);
        const a = RE + alt;
        const ans = (-1.5 * nAt(alt) * J2 * (RE / a) ** 2 * Math.cos(inc * D) * 86400) / D;
        return {
          prompt: `Órbita circular a ${alt} km e i = ${inc}°. ¿Cuántos grados por día gira el nodo por J2?`,
          answer: ans, tol: 0.02, unit: '°/día',
          hint: '$\\dot\\Omega = -\\tfrac32 nJ_2(R/a)^2\\cos i$ (pasa de rad/s a °/día).',
          solution: `n = ${f(nAt(alt), 6)} rad/s → Ω̇ = ${f(ans, 3)} °/día.`,
        };
      },
    },
    {
      title: 'Inclinación sol-síncrona',
      gen: () => {
        const alt = rnd(400, 1200, 0);
        const a = RE + alt;
        const k = (1.5 * nAt(alt) * J2 * (RE / a) ** 2 * 86400) / D;
        const ans = Math.acos(-(360 / 365.2422) / k) / D;
        return {
          prompt: `¿Inclinación sol-síncrona para una órbita circular a ${alt} km?`,
          answer: ans, tol: 0.003, unit: '°',
          hint: 'Impón $\\dot\\Omega = +0{,}9856$ °/día y despeja $\\cos i$.',
          solution: `cos i = −0,9856/${f(k, 4)} → i = ${f(ans, 2)}°.`,
        };
      },
    },
  ],
  'e8-arrastre': [
    {
      title: 'Separación por arrastre',
      gen: () => {
        const a = rnd(0.2, 3, 1);
        const t = rnd(0.5, 3, 1);
        const ans = (1.5 * a * 1e-6 * (t * 86400) ** 2) / 1000;
        return {
          prompt: `Aceleración diferencial de ${f(a)}·10⁻⁶ m/s² a lo largo de la órbita. ¿Cuántos km se separan en ${f(t)} días?`,
          answer: ans, tol: 0.02, unit: 'km',
          hint: '$|y| \\approx \\tfrac32 a t^2$.',
          solution: `1,5·${f(a)}e−6·(${f(t * 86400, 0)} s)² = ${f(ans)} km.`,
        };
      },
    },
    {
      title: 'Aceleración de arrastre',
      gen: () => {
        const rho = pick([1e-12, 2e-12, 5e-12, 1e-11]);
        const dB = pick([0.005, 0.01, 0.02]);
        const v = 7650;
        const ans = 0.5 * rho * v * v * dB * 1e6;
        return {
          prompt: `Densidad ρ = ${rho.toExponential(0).replace('.', ',')} kg/m³, v = 7650 m/s y diferencia de coeficiente balístico de ${f(dB, 3)} m²/kg. ¿Aceleración diferencial (µm/s²)?`,
          answer: ans, tol: 0.02, unit: 'µm/s²',
          hint: '$a = \\tfrac12\\rho v^2\\,\\Delta B$.',
          solution: `0,5·ρ·7650²·${f(dB, 3)} = ${f(ans, 4)} µm/s².`,
        };
      },
    },
  ],
  'c1-cw': [
    {
      title: 'Empujar hacia delante te retrasa',
      gen: () => {
        const alt = pick([300, 400, 500, 700]);
        const dv = rnd(0.01, 0.2, 3);
        const ans = (6 * Math.PI * dv) / nAt(alt);
        return {
          prompt: `A ${alt} km, desde el reposo relativo das +${f(dv, 3)} m/s en V-bar. ¿Cuántos metros te quedas atrás tras una órbita?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$|y(T)| = 6\\pi\\,\\Delta v/n$, con $n = \\sqrt{\\mu/a^3}$ en rad/s.',
          solution: `n = ${f(nAt(alt), 7)} rad/s → ${f(ans, 1)} m.`,
        };
      },
    },
    {
      title: 'Salto radial',
      gen: () => {
        const alt = pick([300, 400, 500]);
        const dv = rnd(0.01, 0.2, 3);
        const ans = (4 * dv) / nAt(alt);
        return {
          prompt: `A ${alt} km das un impulso radial de ${f(dv, 3)} m/s. ¿Cuántos metros avanzas a lo largo de la V-bar en media órbita?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: 'Salto radial: $4\\dot x_0/n$.',
          solution: `4·${f(dv, 3)}/${f(nAt(alt), 7)} = ${f(ans, 1)} m.`,
        };
      },
    },
  ],
  'c1b-validez': [
    {
      title: 'Escalado del error de Hill',
      gen: () => {
        const e1 = rnd(1, 20, 1);
        const d1 = rnd(0.5, 3, 1);
        const k = pick([2, 3, 5, 10]);
        const ans = e1 * k * k;
        return {
          prompt: `A ${f(d1)} km el error de Hill tras una órbita es ${f(e1)} m. ¿Qué error esperas a ${f(d1 * k)} km?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: 'El error crece con la distancia al cuadrado.',
          solution: `${f(e1)}·${k}² = ${f(ans)} m.`,
        };
      },
    },
    {
      title: '"Detrás en línea recta" está más alto',
      gen: () => {
        const d = rnd(1, 50, 0);
        const alt = pick([400, 500]);
        const ans = ((d * d) / (2 * (RE + alt))) * 1000;
        return {
          prompt: `Estás ${d} km detrás del objetivo en línea recta (rectilínea) a ${alt} km. ¿Cuántos metros más alto que la órbita del objetivo estás?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$\\Delta r \\approx d^2/(2a)$.',
          solution: `${d}²/(2·${f(RE + alt, 0)}) km = ${f(ans, 1)} m.`,
        };
      },
    },
  ],
  'c2-nmc': [
    {
      title: 'Impulso para un balón de rugby',
      gen: () => {
        const alt = pick([300, 400, 500]);
        const sv = rnd(20, 500, 0);
        const ans = (sv * nAt(alt)) / 2;
        return {
          prompt: `A ${alt} km quieres una circunnavegación con semieje en V-bar de ${sv} m, partiendo del reposo en la V-bar. ¿Impulso radial?`,
          answer: ans, tol: 0.02, unit: 'm/s',
          hint: 'Semieje radial $\\dot x_0/n$; en V-bar, el doble.',
          solution: `${sv}·n/2 = ${f(ans, 4)} m/s.`,
        };
      },
    },
    {
      title: 'Condición sin deriva',
      gen: () => {
        const alt = pick([300, 400, 500]);
        const x = rnd(-100, 100, 0);
        const ans = -2 * nAt(alt) * x * 100;
        return {
          prompt: `A ${alt} km estás ${x} m en R. ¿Qué velocidad en V-bar (cm/s) necesitas para no derivar?`,
          answer: ans, tol: 0.02, unit: 'cm/s',
          hint: '$\\dot y = -2n x$.',
          solution: `−2·${f(nAt(alt), 7)}·${x} = ${f(ans / 100, 5)} m/s = ${f(ans, 3)} cm/s.`,
        };
      },
    },
  ],
  'c2b-3d': [
    {
      title: 'Amplitud fuera del plano',
      gen: () => {
        const alt = pick([300, 400, 500]);
        const vz = rnd(0.01, 0.2, 3);
        const ans = vz / nAt(alt);
        return {
          prompt: `A ${alt} km das ${f(vz, 3)} m/s en H desde z = 0. ¿Amplitud del movimiento fuera del plano?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$A_z = \\dot z_0/n$.',
          solution: `${f(vz, 3)}/${f(nAt(alt), 7)} = ${f(ans, 1)} m.`,
        };
      },
    },
    {
      title: 'Impulso para una amplitud',
      gen: () => {
        const alt = pick([300, 400, 500]);
        const A = rnd(10, 200, 0);
        const ans = A * nAt(alt) * 100;
        return {
          prompt: `A ${alt} km quieres ±${A} m fuera del plano. ¿Qué impulso normal necesitas (cm/s)?`,
          answer: ans, tol: 0.02, unit: 'cm/s',
          hint: '$\\dot z_0 = A_z\\,n$.',
          solution: `${A}·${f(nAt(alt), 7)} = ${f(ans, 2)} cm/s.`,
        };
      },
    },
  ],
  'c3-guiado': [
    {
      title: 'Δv de una transferencia de dos impulsos',
      gen: () => {
        const n = nAt(400);
        const y0 = -rnd(500, 3000, 0);
        const yf = -rnd(50, 300, 0);
        const T = pick([0.3, 0.4, 0.5, 0.6]);
        const g = cwTwoImpulse([0, y0], [0, 0], [0, yf], (T * 2 * Math.PI) / n, n)!;
        return {
          prompt: `A 400 km, del reposo en y = ${y0} m a y = ${yf} m (ambos en V-bar) en ${f(T)} órbitas. ¿Δv total de los dos impulsos?`,
          answer: g.total, tol: 0.02, unit: 'm/s',
          hint: '$\\mathbf{v}_0^+ = \\Phi_{rv}^{-1}(\\mathbf{r}_f - \\Phi_{rr}\\mathbf{r}_0)$; Δv = |v₀⁺| + |v_f|. Usa el Python de una kata si quieres.',
          solution: `Δv₁ = ${f(Math.hypot(...g.dv1), 4)} m/s y Δv₂ = ${f(Math.hypot(...g.dv2), 4)} m/s → ${f(g.total, 4)} m/s.`,
        };
      },
    },
    {
      title: 'Tiempo singular',
      gen: () => {
        const alt = pick([300, 400, 500, 800]);
        const ans = (2 * Math.PI) / nAt(alt) / 60;
        return {
          prompt: `A ${alt} km, ¿en qué tiempo de transferencia (minutos) falla el guiado de dos impulsos entre puntos de la V-bar por ser Φrv singular?`,
          answer: ans, tol: 0.01, unit: 'min',
          hint: 'Cuando nT = 2π: exactamente un periodo.',
          solution: `T = 2π/n = ${f(ans, 2)} min.`,
        };
      },
    },
  ],
  'c3b-montecarlo': [
    {
      title: 'Incertidumbre de una tasa de éxito',
      gen: () => {
        const N = pick([100, 200, 500, 1000]);
        const fails = rnd(1, N * 0.1, 0);
        const p = 1 - fails / N;
        const ans = Math.sqrt((p * (1 - p)) / N) * 100;
        return {
          prompt: `Lanzas ${N} casos y fallan ${fails}. ¿σ (en %) de tu estimación de la probabilidad de éxito?`,
          answer: ans, tol: 0.03, unit: '%',
          hint: '$\\sigma = \\sqrt{p(1-p)/N}$.',
          solution: `p = ${f(p, 4)} → σ = ${f(ans, 3)} %.`,
        };
      },
    },
    {
      title: 'Cuántos casos hacen falta',
      gen: () => {
        const p = pick([0.9, 0.95, 0.99]);
        const s = pick([0.5, 1, 2]);
        const ans = (p * (1 - p)) / (s / 100) ** 2;
        return {
          prompt: `Esperas un éxito del ${f(p * 100)} % y quieres estimarlo con σ = ${f(s)} %. ¿Cuántos casos necesitas?`,
          answer: ans, tol: 0.02, unit: 'casos',
          hint: '$N = p(1-p)/\\sigma^2$.',
          solution: `${f(p)}·${f(1 - p)}/${f(s / 100, 4)}² = ${f(ans, 0)} casos.`,
        };
      },
    },
  ],
  'c4-aproximacion': [
    {
      title: 'Tiempo de frenado con toberas',
      gen: () => {
        const dv = rnd(0.05, 1, 2);
        const a = pick([0.005, 0.01, 0.02]);
        const ans = dv / a;
        return {
          prompt: `Tus toberas dan ${f(a, 3)} m/s². ¿Cuántos segundos de disparo para frenar ${f(dv, 2)} m/s?`,
          answer: ans, tol: 0.01, unit: 's',
          hint: '$t = \\Delta v/a$.',
          solution: `${f(dv, 2)}/${f(a, 3)} = ${f(ans)} s.`,
        };
      },
    },
    {
      title: 'Perfil de planeo',
      gen: () => {
        const vmin = pick([0.01, 0.015, 0.02]);
        const k = pick([0.002, 0.004, 0.005]);
        const rho = rnd(5, 200, 0);
        const ans = (vmin + k * rho) * 100;
        return {
          prompt: `Perfil de planeo v = ${f(vmin, 3)} + ${f(k, 3)}·ρ (m/s). ¿Velocidad de cierre recomendada a ${rho} m (cm/s)?`,
          answer: ans, tol: 0.01, unit: 'cm/s',
          hint: 'Sustituye ρ en la fórmula.',
          solution: `${f(vmin, 3)} + ${f(k, 3)}·${rho} = ${f(ans / 100, 4)} m/s = ${f(ans, 2)} cm/s.`,
        };
      },
    },
  ],
  'c5-nav-relativa': [
    {
      title: 'Error lateral de un sensor angular',
      gen: () => {
        const rho = pick([10, 50, 100, 200, 500]);
        const sb = pick([0.1, 0.2, 0.3, 0.5]);
        const ans = rho * sb * D;
        return {
          prompt: `Un sensor mide ángulos con σ = ${f(sb)}°. ¿Error lateral a ${rho} m?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: 'Error ≈ ρ·σ (σ en radianes).',
          solution: `${rho}·${f(sb * D, 5)} = ${f(ans, 3)} m.`,
        };
      },
    },
    {
      title: 'Error de distancia del lidar',
      gen: () => {
        const rho = rnd(5, 300, 0);
        const ans = 0.02 + 0.005 * rho;
        return {
          prompt: `El lidar tiene σ = 0,02 m + 0,5 % de la distancia. ¿σ a ${rho} m?`,
          answer: ans, tol: 0.01, unit: 'm',
          hint: '$\\sigma_\\rho = 0{,}02 + 0{,}005\\rho$.',
          solution: `0,02 + 0,005·${rho} = ${f(ans)} m.`,
        };
      },
    },
  ],
  'c5b-angulos': [
    {
      title: 'Señal angular de una maniobra',
      gen: () => {
        const rho = pick([200, 500, 1000, 2000]);
        const dv = rnd(0.01, 0.1, 3);
        const A = dv / nAt(400);
        const ans = Math.atan(A / rho) / D;
        return {
          prompt: `A 400 km, estás a ${rho} m en la V-bar y das ${f(dv, 3)} m/s radial. ¿Amplitud angular (°) de la oscilación vista desde ti?`,
          answer: ans, tol: 0.02, unit: '°',
          hint: 'Amplitud radial $\\Delta v/n$; ángulo $\\approx \\arctan(A/\\rho)$.',
          solution: `A = ${f(A, 1)} m → ${f(ans, 3)}°.`,
        };
      },
    },
    {
      title: 'Amplitud en metros',
      gen: () => {
        const dv = rnd(0.01, 0.2, 3);
        const alt = pick([300, 400, 500]);
        const ans = dv / nAt(alt);
        return {
          prompt: `A ${alt} km, ¿qué amplitud radial (m) produce un impulso radial de ${f(dv, 3)} m/s?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$A = \\Delta v/n$.',
          solution: `${f(dv, 3)}/${f(nAt(alt), 7)} = ${f(ans, 1)} m.`,
        };
      },
    },
  ],
  'c6-bugs': [
    {
      title: 'Grados en lugar de radianes',
      gen: () => {
        const T = rnd(88, 120, 1);
        const ans = T / (180 / Math.PI);
        return {
          prompt: `El periodo correcto es ${f(T)} min, pero alguien calculó n en °/s. ¿Qué periodo (min) da el simulador con el bug?`,
          answer: ans, tol: 0.01, unit: 'min',
          hint: 'n queda multiplicado por 180/π ≈ 57,3, así que el periodo se divide por eso.',
          solution: `${f(T)}/57,2958 = ${f(ans, 3)} min.`,
        };
      },
    },
    {
      title: 'Derivada con dt en milisegundos',
      gen: () => {
        const kd = rnd(1, 20, 1);
        const ans = kd / 1000;
        return {
          prompt: `Un PID calcula la derivada dividiendo por dt en milisegundos en vez de en segundos, con Kd = ${f(kd)}. ¿Qué Kd efectivo tiene?`,
          answer: ans, tol: 0.01,
          hint: 'La derivada sale 1000 veces menor.',
          solution: `${f(kd)}/1000 = ${f(ans, 4)}.`,
        };
      },
    },
  ],
  'c7-gnc-acoplado': [
    {
      title: 'Tiempo de giro con la rueda',
      gen: () => {
        const th = pick([30, 45, 90, 180]);
        const a = pick([0.005, 0.01, 0.02]);
        const ans = 2 * Math.sqrt((th * D) / a);
        return {
          prompt: `Tu rueda da ${f(a, 3)} rad/s² como máximo. ¿Tiempo mínimo para girar ${th}° partiendo y terminando en reposo?`,
          answer: ans, tol: 0.02, unit: 's',
          hint: '$t = 2\\sqrt{\\theta/\\alpha}$.',
          solution: `2·√(${f(th * D, 4)}/${f(a, 3)}) = ${f(ans, 2)} s.`,
        };
      },
    },
    {
      title: 'Empuje útil desalineado',
      gen: () => {
        const ang = pick([10, 20, 30, 45, 60]);
        const a = pick([0.01, 0.02]);
        const ans = a * Math.cos(ang * D) * 1000;
        return {
          prompt: `Tu tobera principal da ${f(a, 2)} m/s², pero apunta ${ang}° desviada de donde quieres empujar. ¿Cuánta aceleración útil consigues (mm/s²)?`,
          answer: ans, tol: 0.01, unit: 'mm/s²',
          hint: 'Componente útil = a·cos(ángulo).',
          solution: `${f(a, 2)}·cos ${ang}° = ${f(ans, 2)} mm/s².`,
        };
      },
    },
  ],
  'c8-tumbling': [
    {
      title: 'Velocidad para sincronizarse',
      gen: () => {
        const w = rnd(0.5, 5, 1);
        const d = rnd(3, 30, 0);
        const ans = w * D * d * 100;
        return {
          prompt: `Objetivo girando a ${f(w)}°/s. Para sincronizarte a ${d} m, ¿qué velocidad tangencial necesitas (cm/s)?`,
          answer: ans, tol: 0.02, unit: 'cm/s',
          hint: '$v = \\omega d$ (ω en rad/s).',
          solution: `${f(w * D, 5)}·${d} = ${f(ans, 2)} cm/s.`,
        };
      },
    },
    {
      title: 'Aceleración centrípeta',
      gen: () => {
        const w = rnd(0.5, 5, 1);
        const d = rnd(3, 30, 0);
        const ans = (w * D) ** 2 * d * 1000;
        return {
          prompt: `Girando a ${f(w)}°/s a ${d} m del centro, ¿qué aceleración centrípeta debes mantener (mm/s²)?`,
          answer: ans, tol: 0.02, unit: 'mm/s²',
          hint: '$a = \\omega^2 d$.',
          solution: `(${f(w * D, 5)})²·${d} = ${f(ans, 3)} mm/s².`,
        };
      },
    },
  ],
  'c9-cam': [
    {
      title: 'Desplazamiento de un impulso en V-bar',
      gen: () => {
        const dv = rnd(0.5, 5, 1);
        const alt = pick([300, 400, 500]);
        const ans = (3 * Math.PI * dv * 0.01) / nAt(alt);
        return {
          prompt: `A ${alt} km das ${f(dv)} cm/s a lo largo de la V-bar media órbita antes del encuentro. ¿Cuántos metros te desplazas a lo largo de la V-bar?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: '$3\\pi\\,\\Delta v/n$ en media órbita.',
          solution: `3π·${f(dv * 0.01, 4)}/${f(nAt(alt), 7)} = ${f(ans, 1)} m.`,
        };
      },
    },
    {
      title: 'Desplazamiento de un impulso radial',
      gen: () => {
        const dv = rnd(0.5, 5, 1);
        const alt = pick([300, 400, 500]);
        const ans = (4 * dv * 0.01) / nAt(alt);
        return {
          prompt: `A ${alt} km das ${f(dv)} cm/s radial media órbita antes del encuentro. ¿Cuántos metros te desplazas a lo largo de la V-bar?`,
          answer: ans, tol: 0.02, unit: 'm',
          hint: 'Salto radial: $4\\Delta v/n$ en media órbita.',
          solution: `4·${f(dv * 0.01, 4)}/${f(nAt(alt), 7)} = ${f(ans, 1)} m. Menos que el de V-bar con el mismo Δv.`,
        };
      },
    },
  ],
  'c10-mision': [
    {
      title: 'Δv de la aproximación forzada',
      gen: () => {
        const alt = pick([300, 400, 500]);
        const d = rnd(50, 500, 0);
        const ans = 2 * nAt(alt) * d;
        return {
          prompt: `A ${alt} km recorres ${d} m por la V-bar a velocidad constante. ¿Δv para compensar Coriolis (sin arranque ni frenado)?`,
          answer: ans, tol: 0.02, unit: 'm/s',
          hint: '$\\Delta v = 2nd$.',
          solution: `2·${f(nAt(alt), 7)}·${d} = ${f(ans, 4)} m/s.`,
        };
      },
    },
    {
      title: 'Duración del plan',
      gen: () => {
        const alt = pick([400, 500]);
        const T = [rnd(0.3, 1.2, 2), rnd(0.3, 1.2, 2), rnd(0.3, 1.2, 2)];
        const P = (2 * Math.PI) / nAt(alt) / 3600;
        const ans = (T[0] + T[1] + T[2]) * P;
        return {
          prompt: `A ${alt} km, tus tres tramos duran ${T.map((x) => f(x, 2)).join(', ')} órbitas. ¿Cuántas horas suman?`,
          answer: ans, tol: 0.01, unit: 'h',
          hint: 'Periodo $= 2\\pi/n$; suma órbitas × periodo.',
          solution: `Periodo ${f(P, 4)} h × ${f(T[0] + T[1] + T[2], 2)} órbitas = ${f(ans, 3)} h.`,
        };
      },
    },
  ],
};
