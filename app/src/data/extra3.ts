// Proyectos finales de los bloques de tronco común, robótica y espacio.
import type { Lesson } from './types';
const md = String.raw;

export const TP_PROYECTO: Lesson = {
  id: 'tp-proyecto',
  branch: 'tronco',
  title: 'Proyecto: software de apuntado',
  subtitle: 'Integración + estimación + control en un solo bucle',
  minutes: 30,
  prereqs: ['t1-estado', 't4-pid', 't6-kalman'],
  steps: [
    {
      kind: 'hook',
      title: 'Tu primer software de vuelo',
      body: md`Hasta ahora has practicado cada pieza por separado. En un satélite real funcionan **juntas, cada ciclo**: medir, estimar, controlar y dejar que la física avance hasta el siguiente ciclo. Si una pieza está mal, las demás no la arreglan. Este proyecto es un sistema de apuntado de un eje completo.`,
    },
    {
      kind: 'explain',
      title: 'Cómo encajan las piezas',
      body: md`Cada $\Delta t$ segundos el software hace:

1. **Medir**: el star tracker da el ángulo con ruido.
2. **Estimar**: el filtro de Kalman predice con el par que se aplicó y corrige con la medida. Obtiene $\hat\theta$ y $\hat\omega$, que el sensor no mide.
3. **Controlar**: un PD con la estimación, $u = K_p(\theta_d - \hat\theta) - K_d\hat\omega$, saturado a la rueda.
4. **Actuar**: el par se mantiene constante hasta el siguiente ciclo (*zero-order hold*) mientras la física (integrada con precisión) avanza.

Qué controla cada perilla:
- $\Delta t$ grande: el sistema reacciona tarde, e incluso se vuelve inestable.
- Un filtro que se fía demasiado del sensor ($\sigma$ supuesta pequeña) mete el ruido en el control.
- Las ganancias deciden la rapidez y el amortiguamiento: $\omega_n = \sqrt{K_p/J}$, $\zeta = K_d/(2\sqrt{K_pJ})$.

**Estrategia recomendada**: primero un $\Delta t$ razonable (0,1–0,2 s), luego el filtro (σ supuesta cercana a la real, 0,3°) y, por último, las ganancias para $\zeta \approx 0{,}8$.`,
    },
    { kind: 'sim', sim: 'ptronco' },
    {
      kind: 'kata',
      title: 'Proyecto en Python: bucle de apuntado',
      body: md`Programa el bucle de control **sin ruido** (medidas perfectas): satélite con $J = 10$ kg·m², rueda de 0,05 N·m como máximo, objetivo 60°, PD con $K_p = 0{,}2$ y $K_d = 1{,}6$, ciclo de 0,1 s y par constante durante cada ciclo. Imprime el ángulo (en grados) a los 30 s. Después añade el ruido y un filtro de Kalman, como en la simulación.`,
      starter: md`import numpy as np
J, TMAX = 10.0, 0.05
target = np.radians(60)
kp, kd = 0.2, 1.6
dt = 0.1
th, w = 0.0, 0.0
t = 0.0
while t < 30.0 - 1e-9:
    # TODO 1: mando PD saturado: u = clip(kp*(target - th) - kd*w, -TMAX, TMAX)
    # TODO 2: avanzar la física un dt con u constante (doble integrador exacto)
    t += dt
print(round(np.degrees(th), 3))
`,
      solution: md`import numpy as np
J, TMAX = 10.0, 0.05
target = np.radians(60)
kp, kd = 0.2, 1.6
dt = 0.1
th, w = 0.0, 0.0
t = 0.0
while t < 30.0 - 1e-9:
    u = np.clip(kp * (target - th) - kd * w, -TMAX, TMAX)
    th += w * dt + 0.5 * u / J * dt**2
    w += u / J * dt
    t += dt
print("ángulo a los 30 s (°):")
print(round(np.degrees(th), 3))
`,
      hints: [
        md`Dos líneas dentro del bucle: primero el mando (con §np.clip§ para saturar) y luego la física.`,
        md`Con par constante $u$ durante $\Delta t$: $\theta \leftarrow \theta + \omega\Delta t + \tfrac12\frac{u}{J}\Delta t^2$, $\quad\omega \leftarrow \omega + \frac{u}{J}\Delta t$.`,
        md`Actualiza θ **antes** que ω (usa la ω del principio del paso). Con estos valores, a los 30 s el satélite todavía oscila por encima de 60°.`,
      ],
      check: { prompt: 'Ángulo a los 30 s (°)', answer: 65.251, tol: 0.002, unit: '°' },
    },
    { kind: 'reflect', prompt: 'Describe qué pasó cuando subiste mucho el periodo del bucle y por qué. ¿Qué parte del sistema "culparías" primero si el apuntado fuera ruidoso?' },
  ],
  cards: [
    { q: 'Los cuatro pasos de un ciclo de software de vuelo', a: 'Medir, estimar (filtro), controlar (ley de control) y actuar (par constante hasta el siguiente ciclo).' },
    { q: '¿Qué es el zero-order hold?', a: 'Mantener el mando constante entre dos ciclos de control.' },
    { q: 'Si el periodo del bucle es demasiado grande...', a: '...el control reacciona tarde y puede volverse inestable.' },
  ],
};

export const RP_PROYECTO: Lesson = {
  id: 'rp-proyecto',
  branch: 'robotica',
  title: 'Proyecto: robot que recoge un objeto',
  subtitle: 'Planificar, navegar y manipular',
  minutes: 30,
  prereqs: ['r2-ik', 'r5-odometria', 'r8-planificacion'],
  steps: [
    {
      kind: 'hook',
      title: 'De A a B, y coger algo',
      body: md`Un robot de almacén (o un rover con brazo) encadena tres problemas: **por dónde ir** (planificación), **llegar sin perderse** (navegación y estimación) y **coger el objeto** (cinemática del brazo). Un error de 5 cm en la estimación al final se convierte en 5 cm de error en la pinza.`,
    },
    {
      kind: 'explain',
      title: 'Cómo encajan las piezas',
      body: md`1. **Planificación**: A* sobre una rejilla con los obstáculos **engordados** con el radio del robot. Esto es el *espacio de configuraciones*: así puedes planificar como si el robot fuera un punto.
2. **Navegación**: *pure pursuit* persigue un punto del camino situado una distancia $L$ por delante. Con $L$ pequeña sigue el camino con precisión pero puede zigzaguear; con $L$ grande es suave pero recorta las esquinas.
3. **Estimación**: con odometría sola, el error crece sin parar (una rueda un 1 % mayor). Con el EKF y las balizas se mantiene acotado.
4. **Manipulación**: la IK se calcula con la pose **estimada**, pero el brazo se mueve desde la pose **real**. El error de navegación pasa directo a la pinza. Además hay que elegir el codo que no choca con el estante.

**Estrategia recomendada**: activa el EKF, elige un peso de A* que explore poco sin alargar el camino, ajusta $L$ para no rozar obstáculos y elige el codo correcto.`,
    },
    { kind: 'sim', sim: 'probotica' },
    {
      kind: 'kata',
      title: 'Proyecto en Python: A* desde cero',
      body: md`Implementa A* 8-conectado (sin cortar esquinas) con heurística octil sobre el mapa del código, desde (0, 0) hasta (9, 6). Imprime el coste del camino óptimo.`,
      starter: md`import heapq, math
MAPA = [
    "..........",
    "..####....",
    "..#....#..",
    "..#.##.#..",
    "....#..#..",
    "#####..##.",
    "..........",
]
H, W = len(MAPA), len(MAPA[0])
libre = lambda x, y: 0 <= x < W and 0 <= y < H and MAPA[y][x] == "."
inicio, meta = (0, 0), (9, 6)

def h(c):
    # TODO: distancia octil hasta la meta
    return 0.0

g = {inicio: 0.0}
abiertos = [(h(inicio), inicio)]
cerrados = set()
# TODO: bucle de A*: sacar el de menor f, expandir los 8 vecinos libres,
#       coste 1 en recto y sqrt(2) en diagonal (sin cortar esquinas)
print(round(g.get(meta, float("inf")), 4))
`,
      solution: md`import heapq, math
MAPA = [
    "..........",
    "..####....",
    "..#....#..",
    "..#.##.#..",
    "....#..#..",
    "#####..##.",
    "..........",
]
H, W = len(MAPA), len(MAPA[0])
libre = lambda x, y: 0 <= x < W and 0 <= y < H and MAPA[y][x] == "."
inicio, meta = (0, 0), (9, 6)
def h(c):
    dx, dy = abs(c[0] - meta[0]), abs(c[1] - meta[1])
    return max(dx, dy) + (math.sqrt(2) - 1) * min(dx, dy)
g = {inicio: 0.0}
abiertos = [(h(inicio), inicio)]
cerrados = set()
while abiertos:
    _, u = heapq.heappop(abiertos)
    if u in cerrados:
        continue
    cerrados.add(u)
    if u == meta:
        break
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            if dx == dy == 0:
                continue
            v = (u[0] + dx, u[1] + dy)
            if not libre(*v):
                continue
            if dx and dy and not (libre(u[0] + dx, u[1]) and libre(u[0], u[1] + dy)):
                continue
            nd = g[u] + (math.sqrt(2) if dx and dy else 1.0)
            if nd < g.get(v, float("inf")):
                g[v] = nd
                heapq.heappush(abiertos, (nd + h(v), v))
print("nodos expandidos:", len(cerrados))
print(round(g[meta], 4))
`,
      hints: [
        md`A* es Dijkstra con prioridad $f = g + h$. Usa §heapq§ como cola de prioridad y un conjunto de nodos cerrados.`,
        md`Heurística octil: $h = \max(\Delta x, \Delta y) + (\sqrt2 - 1)\min(\Delta x, \Delta y)$. Coste de cada movimiento: 1 recto y $\sqrt2$ en diagonal.`,
        md`"No cortar esquinas": una diagonal solo vale si las dos celdas rectas que la rodean también están libres: §libre(u[0]+dx, u[1]) and libre(u[0], u[1]+dy)§.`,
      ],
      check: { prompt: 'Coste del camino óptimo', answer: 13.8284, tol: 0.0005 },
    },
    { kind: 'reflect', prompt: '¿Qué módulo te dio más problemas en el proyecto y cómo influía en los demás? Pon un ejemplo de cómo un error "pequeño" en navegación se convirtió en un fallo al coger el objeto.' },
  ],
  cards: [
    { q: '¿Qué es el espacio de configuraciones?', a: 'El mapa con los obstáculos engordados con el tamaño del robot, para planificar como si fuera un punto.' },
    { q: 'Pure pursuit: efecto de la distancia de anticipación', a: 'Pequeña: preciso pero puede zigzaguear. Grande: suave pero recorta esquinas.' },
    { q: '¿Por qué el error de navegación pasa a la pinza?', a: 'Porque la IK se calcula con la pose estimada, pero el brazo se mueve desde la real.' },
  ],
};

export const EP_PROYECTO: Lesson = {
  id: 'ep-proyecto',
  branch: 'espacio',
  title: 'Proyecto: satélite de observación',
  subtitle: 'Órbita, maniobras, propelente y actitud',
  minutes: 30,
  prereqs: ['e3-maniobras', 'e5-actitud-sat', 'e6-cohetes', 'e7-perturbaciones'],
  steps: [
    {
      kind: 'hook',
      title: 'Diseñar es equilibrar',
      body: md`Un satélite de observación quiere estar **bajo** (mejor resolución) pero **alto** (dura más sin caer por la resistencia del aire). Quiere ser **ágil** (rueda grande) pero **ligero**. Tiene que llegar a su órbita y desorbitarse al final con el propelente que lleve, que también pesa. Este proyecto junta todo el bloque de espacio en un diseño real simplificado.`,
    },
    {
      kind: 'explain',
      title: 'Cómo encajan las piezas',
      body: md`1. **Órbita**: altitud $h$ e inclinación $i$. Para que sea sol-síncrona, J2 tiene que girar el nodo $+0{,}9856$°/día: $\dot\Omega = -\tfrac32 nJ_2(R/a)^2\cos i$.
2. **Maniobras**: el lanzador te deja a 250 km. Subes con una Hohmann ($\Delta v_1 + \Delta v_2$) y, al final, un impulso baja el perigeo a 100 km para reentrar.
3. **Propelente**: Tsiolkovsky, $m_p = m_{seca}(e^{\Delta v/(I_{sp}g_0)} - 1)$, más un 10 % de margen. El depósito pesa (aquí, un 10 % del propelente).
4. **Actitud**: para apuntar a un objetivo hay que girar 30° rápido: $t = 2\sqrt{\theta J/\tau}$, así que la rueda tiene que tener par suficiente. Más par significa más masa.

**Estrategia recomendada**: empieza por la altitud mínima que cumple la vida útil, calcula su inclinación sol-síncrona, elige la rueda más ligera que cumple el giro y carga el propelente justo con el margen.`,
    },
    { kind: 'sim', sim: 'pespacio' },
    {
      kind: 'kata',
      title: 'Proyecto en Python: presupuesto de propelente',
      body: md`Calcula el propelente necesario (sin margen) para un satélite de 152 kg en seco con Isp 220 s que sube de 250 km a 600 km (Hohmann) y al final baja su perigeo a 100 km desde 600 km. Imprime los kilos de propelente.`,
      starter: md`import numpy as np
mu, R = 398600.4418, 6378.137
isp, g0 = 220.0, 9.80665
m_seco = 152.0
r1, r2 = R + 250, R + 600
# TODO 1: Δv de la Hohmann de r1 a r2 (m/s)
dv_subida = 0.0
# TODO 2: Δv para bajar el perigeo de r2 a R+100 (un impulso retrógrado en r2)
dv_reentrada = 0.0
dv = dv_subida + dv_reentrada
# TODO 3: Tsiolkovsky
prop = 0.0
print(round(prop, 3))
`,
      solution: md`import numpy as np
mu, R = 398600.4418, 6378.137
isp, g0 = 220.0, 9.80665
m_seco = 152.0
r1, r2 = R + 250, R + 600
at = (r1 + r2) / 2
dv_subida = (np.sqrt(mu*(2/r1 - 1/at)) - np.sqrt(mu/r1) + np.sqrt(mu/r2) - np.sqrt(mu*(2/r2 - 1/at))) * 1000
rp = R + 100
ad = (r2 + rp) / 2
dv_reentrada = (np.sqrt(mu/r2) - np.sqrt(mu*(2/r2 - 1/ad))) * 1000
dv = dv_subida + dv_reentrada
prop = m_seco * (np.exp(dv / (isp * g0)) - 1)
print("Δv subida %.1f m/s, reentrada %.1f m/s, total %.1f m/s" % (dv_subida, dv_reentrada, dv))
print("propelente necesario (kg):")
print(round(prop, 3))
`,
      hints: [
        md`Son tres piezas que ya conoces: Hohmann (dos impulsos), un impulso que convierte la órbita circular en una elipse con perigeo bajo y la ecuación del cohete.`,
        md`Reentrada: en $r_2$ pasas de $\sqrt{\mu/r_2}$ a la velocidad del apogeo de la elipse con $a_d = (r_2 + r_p)/2$: $\Delta v = \sqrt{\mu/r_2} - \sqrt{\mu(2/r_2 - 1/a_d)}$.`,
        md`Ojo con las unidades: μ en km³/s² da km/s, así que multiplica por 1000. Luego $m_p = m_{seca}(e^{\Delta v/(I_{sp}g_0)} - 1)$.`,
      ],
      check: { prompt: 'Propelente necesario (kg)', answer: 25.837, tol: 0.002, unit: 'kg' },
    },
    { kind: 'reflect', prompt: 'Explica el equilibrio entre altitud, vida útil, resolución y masa que encontraste. ¿Qué requisito "mandaba" en tu diseño final?' },
  ],
  cards: [
    { q: 'Pasos del presupuesto de propelente', a: 'Sumar los Δv de todas las maniobras (subida, mantenimiento, reentrada) y aplicar Tsiolkovsky con margen.' },
    { q: 'Δv para bajar el perigeo desde una órbita circular', a: '√(μ/r) − √(μ(2/r − 1/a_d)), con a_d = (r + r_p)/2.' },
    { q: 'Equilibrio de la altitud en observación', a: 'Más baja = mejor resolución pero menos vida (resistencia del aire); más alta = más Δv y masa.' },
  ],
};
