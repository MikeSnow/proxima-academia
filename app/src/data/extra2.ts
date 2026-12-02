// Lecciones de la v3: sensores, planificación, impedancia, arrastre, bugs, GNC acoplado, tumbling, CAM y misión final.
import type { Lesson } from './types';
const md = String.raw;

export const T8_SENSORES: Lesson = {
  id: 't8-sensores',
  branch: 'tronco',
  title: 'Sensores de verdad',
  subtitle: 'Ruido que cambia, medidas atípicas y retardos',
  minutes: 16,
  prereqs: ['t6-kalman'],
  steps: [
    {
      kind: 'hook',
      title: 'El sensor del folleto y el de verdad',
      body: md`En el folleto, el sensor tiene "σ = 1 cm". En la realidad, su ruido depende de la distancia y de la iluminación, a veces confunde un reflejo con el objetivo y sus medidas llegan tarde porque procesar la imagen lleva su tiempo. Un filtro de Kalman de libro, con todo eso, se rompe. Vamos a blindarlo.`,
    },
    {
      kind: 'predict',
      prompt: 'Una cámara estima la distancia por el tamaño aparente del objetivo, con 0,5 px de ruido. ¿Cómo cambia el error de distancia al pasar de 10 m a 100 m?',
      options: ['Igual', '10 veces mayor', '100 veces mayor', 'Menor'],
      answer: 2,
      reveal: md`El tamaño aparente es $s = fL/\rho$, así que $\sigma_\rho = \rho^2\sigma_s/(fL)$: el error crece con el **cuadrado** de la distancia. A 10 veces más lejos, el error es 100 veces mayor. El filtro tiene que usar una $R$ que cambie con la distancia.`,
    },
    { kind: 'sim', sim: 'sensor', intro: 'Empieza sin rechazo ni compensación y mira el error. Luego ajusta el umbral y activa la compensación.' },
    {
      kind: 'explain',
      title: 'Tres defensas de un navegador real',
      body: md`**1. Ruido realista**: $R$ calculada en cada medida con el modelo del sensor (aquí $\sigma_\rho \propto \rho^2$). Si usas una $R$ fija, el filtro está sobreconfiado lejos e infraconfiado cerca.

**2. Rechazo por innovación** (*gating*): la innovación normalizada $\text{NIS} = y^2/S$ sigue una $\chi^2$ si la medida es buena. Si supera un umbral (6,6 para el 99 % con 1 grado de libertad), se descarta. Con un umbral demasiado bajo rechazas medidas buenas y el filtro se queda "ciego"; con uno demasiado alto se cuelan los reflejos.

**3. Retardo**: una medida tomada hace $\tau$ segundos describe el pasado. Opciones: propagar la medida hasta "ahora" (lo que hace esta simulación), mantener un historial de estados y corregir el del instante de la medida (*filtro con retardo*), o aumentar el estado.

Extra: comprobar la **consistencia** con NEES/NIS en Monte Carlo y registrar cuántas medidas se rechazan (si se disparan, algo va mal).`,
    },
    {
      kind: 'numeric',
      prompt: 'Cámara con focal f = 1000 px, objetivo de L = 3 m y ruido de 0,5 px en el tamaño. ¿Cuál es la σ de la distancia a 100 m?',
      answer: 1.67,
      tol: 0.02,
      unit: 'm',
      hints: ['$\\sigma_\\rho = \\rho^2 \\sigma_s / (f L)$.'],
      solution: md`$100^2 \cdot 0{,}5 / 3000 = 1{,}67$ m. A 10 m, solo 1,7 cm.`,
    },
    {
      kind: 'quiz',
      prompt: 'Tu filtro rechaza el 40 % de las medidas, la mayoría buenas. ¿Qué es lo más probable?',
      options: ['Que el umbral sea demasiado alto', 'Que el filtro esté sobreconfiado (P o R demasiado pequeñas), así que las innovaciones normales parecen enormes', 'Que el sensor esté perfecto', 'Que el retardo sea cero'],
      answer: 1,
      feedback: [
        'Un umbral alto rechaza menos, no más.',
        'Exacto: si S = HPHᵀ + R es demasiado pequeña, el NIS de medidas buenas se dispara. Rechazar tanto suele ser síntoma de filtro inconsistente, no de mal sensor.',
        'Al contrario.',
        'El retardo no explica tantos rechazos.',
      ],
    },
    {
      kind: 'rpo',
      body: md`En tu simulador, revisa en los modelos de sensor: ¿el ruido depende de la distancia y del ángulo de iluminación? ¿Hay medidas atípicas, pérdidas de seguimiento o latencias? ¿Y en el navegador: hay gating, compensación de retardo y conteo de rechazos? Un buen ejercicio es activar los "modos degradados" y ver si el GNC sobrevive.`,
    },
    {
      kind: 'kata',
      title: 'Kata: gating por χ²',
      body: md`Implementa un KF 1D con gating por NIS. Con medidas de una distancia constante de 50 m ($\sigma$ = 1 m) contaminadas con un 10 % de valores entre 20 y 40 m, imprime la estimación final.`,
      starter: md`import numpy as np
rng = np.random.default_rng(0)
true = 50.0
x, P = 0.0, 1e4      # estimación inicial muy incierta
R = 1.0
gate = 6.6           # chi2 99 % con 1 gdl
for k in range(300):
    z = true + rng.normal(0, 1)
    if rng.random() < 0.1:
        z = rng.uniform(20, 40)   # reflejo
    S = P + R
    nis = (z - x)**2 / S
    # TODO: si nis > gate, ignora la medida; si no, actualiza x y P
print(round(x, 2))
`,
      check: { prompt: 'Imprime la estimación final (≈ 50 m)', answer: 50, tol: 0.01 },
    },
    { kind: 'reflect', prompt: 'Explica por qué el umbral de rechazo es un compromiso, y qué síntoma te diría que lo tienes mal ajustado.' },
  ],
  cards: [
    { q: 'Error de distancia por tamaño aparente en una cámara', a: 'σρ = ρ² σ_px / (f L): crece con el cuadrado de la distancia.' },
    { q: '¿Qué es el gating por NIS?', a: 'Rechazar medidas con y²/S por encima de un umbral χ² (p. ej. 6,6 al 99 % con 1 gdl).' },
    { q: 'Tres formas de tratar el retardo de un sensor', a: 'Propagar la medida, corregir en el estado pasado (historial) o aumentar el estado.' },
  ],
};

export const R8_PLANIFICACION: Lesson = {
  id: 'r8-planificacion',
  branch: 'robotica',
  title: 'Planificación de caminos',
  subtitle: 'Dijkstra, A* y RRT',
  minutes: 15,
  prereqs: ['r4-diferencial'],
  steps: [
    {
      kind: 'hook',
      title: 'Saber ir de A a B',
      body: md`Un robot móvil no solo controla su velocidad: tiene que **decidir por dónde ir**. Los mismos algoritmos planifican rutas de rovers en Marte, trayectorias de brazos entre obstáculos y, con otras métricas, secuencias de maniobras en órbita.`,
    },
    {
      kind: 'predict',
      prompt: 'Dijkstra y A* (con una heurística admisible) encuentran ambos el camino más corto. ¿En qué se diferencian?',
      options: ['A* encuentra caminos más cortos', 'A* explora muchos menos nodos porque la heurística lo orienta hacia la meta', 'Dijkstra es más rápido', 'No hay diferencia'],
      answer: 1,
      reveal: md`Los dos son óptimos, pero Dijkstra se expande en todas direcciones "como una mancha de aceite". A* prioriza los nodos con menor $g + h$ (coste hecho + estimación de lo que falta) y va hacia la meta. Si subes el peso de $h$ explora aún menos, pero puede dejar de ser óptimo.`,
    },
    { kind: 'sim', sim: 'planner' },
    {
      kind: 'explain',
      title: 'Búsqueda informada y muestreo',
      body: md`**A***: expande el nodo con menor $f = g + w\,h$.
- $w = 0$: Dijkstra (óptimo, sin guía).
- $w = 1$ con $h$ **admisible** (nunca sobreestima): óptimo y eficiente.
- $w > 1$ (A* ponderado): más rápido, con un coste como mucho $w$ veces el óptimo.

En rejilla 8-conectada, la heurística admisible natural es la **distancia octil**: $\max(\Delta x, \Delta y) + (\sqrt2 - 1)\min(\Delta x, \Delta y)$.

**RRT** (Rapidly-exploring Random Tree): en espacios continuos y de muchas dimensiones (un brazo de 7 ejes) la rejilla explota. RRT hace crecer un árbol con muestras aleatorias y encuentra **un** camino rápido, no el mejor; RRT* lo va refinando hasta el óptimo.

Después se **suaviza** el camino y se convierte en trayectoria (tiempos y velocidades) respetando la dinámica.`,
    },
    {
      kind: 'numeric',
      prompt: 'Distancia octil (heurística de A*) entre las celdas (0, 0) y (5, 3) en una rejilla 8-conectada.',
      answer: 6.243,
      tol: 0.01,
      hints: ['$\\max(5,3) + (\\sqrt2 - 1)\\min(5,3)$.'],
      solution: md`$5 + 0{,}4142 \cdot 3 = 6{,}243$: 3 pasos diagonales y 2 rectos.`,
    },
    {
      kind: 'quiz',
      prompt: 'En la "trampa en U", ¿por qué A* con un peso muy alto expande tantos nodos dentro de la U?',
      options: ['Por un bug', 'Porque la heurística le dice que vaya recto hacia la meta, y la U le obliga a deshacer camino', 'Porque la U es más grande', 'Porque RRT es mejor'],
      answer: 1,
      feedback: [
        'Es el comportamiento esperado.',
        'Exacto: una heurística muy confiada lleva al fondo de los callejones sin salida. Es el clásico mínimo local de los métodos codiciosos.',
        'El tamaño no es la causa.',
        'RRT también sufre con pasillos estrechos.',
      ],
    },
    {
      kind: 'rpo',
      body: md`En RPO también se "planifica": secuencias de puntos de espera y transferencias (el proyecto final), trayectorias que evitan zonas de exclusión (con optimización convexa o búsqueda) y caminos de inspección alrededor del objetivo. Las ideas de coste, heurística y factibilidad son las mismas.`,
    },
    { kind: 'reflect', prompt: '¿Cuándo usarías A* y cuándo RRT? Pon un ejemplo de cada uno en robótica y en espacio.' },
  ],
  cards: [
    { q: 'Función de evaluación de A*', a: 'f = g + w·h; con h admisible y w = 1 es óptimo.' },
    { q: 'Heurística octil', a: 'max(Δx, Δy) + (√2−1)·min(Δx, Δy)' },
    { q: '¿Qué garantiza RRT y qué no?', a: 'Encuentra un camino factible rápido en espacios grandes, pero no el óptimo (RRT* sí, asintóticamente).' },
  ],
};

export const R9_IMPEDANCIA: Lesson = {
  id: 'r9-impedancia',
  branch: 'robotica',
  title: 'Contacto e impedancia',
  subtitle: 'Tocar sin romper ni rebotar',
  minutes: 14,
  prereqs: ['r7-brazo-orbital'],
  steps: [
    {
      kind: 'hook',
      title: 'Capturar es chocar con cuidado',
      body: md`El momento de la captura es un contacto entre dos cuerpos rígidos. Un controlador de posición "duro" intenta llegar al punto exacto pase lo que pase: si el asidero está 1 mm antes de lo previsto, la fuerza se dispara. El **control de impedancia** hace que la pinza se comporte como un muelle con amortiguador: cede.`,
    },
    {
      kind: 'predict',
      prompt: 'Con control de posición muy rígido, la pinza toca un asidero también rígido. ¿Qué ocurre?',
      options: ['Contacto suave', 'Picos de fuerza enormes y rebotes', 'La pinza no llega', 'El asidero se deforma sin fuerza'],
      answer: 1,
      reveal: md`Dos cosas rígidas en contacto forman un sistema con una frecuencia altísima: pequeñas penetraciones producen fuerzas enormes y el controlador rebota. Hay que ablandar uno de los dos, y el que puedes elegir es el controlador.`,
    },
    { kind: 'sim', sim: 'impedance' },
    {
      kind: 'explain',
      title: 'Impedancia: elegir cómo te comportas',
      body: md`En vez de imponer la posición, se impone una relación dinámica entre fuerza y desplazamiento:

$$F = K\,(x_d - x) - B\,\dot{x}$$

- $K$ baja: blando; la fuerza en contacto es aproximadamente $K\cdot$(profundidad de la consigna).
- $B$: amortigua la llegada y evita rebotes (cerca del amortiguamiento crítico $B \approx 2\sqrt{K m}$).
- **Consigna "dentro" del objeto**: la forma práctica de mantener una fuerza de contacto controlada.

Variantes: **admitancia** (mides la fuerza y mueves la posición, para robots industriales rígidos) y **control híbrido fuerza/posición**.

**En órbita** el objetivo también flota: cualquier fuerza lo empuja y lo aleja. La captura se hace con fuerza casi nula y luego se "frena" el conjunto. Pruébalo en la simulación con el objetivo flotante.`,
    },
    {
      kind: 'numeric',
      prompt: 'Rigidez virtual K = 200 N/m y consigna 5 cm dentro del asidero rígido. ¿Qué fuerza de contacto estacionaria esperas (aprox.)?',
      answer: 10,
      tol: 0.05,
      unit: 'N',
      hints: ['En equilibrio, F ≈ K · profundidad (el asidero es mucho más rígido).'],
      solution: md`$F \approx 200\cdot 0{,}05 = 10$ N (un poco menos: el asidero cede ligeramente).`,
    },
    {
      kind: 'quiz',
      prompt: 'Capturas un satélite de 200 kg que flota libre empujando con 10 N durante 2 s. ¿Qué pasa?',
      options: ['Nada', 'Le das 0,1 m/s y se aleja', 'Lo frenas', 'Gira'],
      answer: 1,
      feedback: [
        'Sí pasa algo: en órbita no hay suelo.',
        'Exacto: Δv = F·t/m = 20/200 = 0,1 m/s. Por eso las capturas reales usan fuerzas mínimas, mecanismos de "soft capture" y amortiguadores.',
        'Empujar no frena.',
        'Solo giraría si la fuerza no pasa por su centro de masas.',
      ],
    },
    {
      kind: 'rpo',
      body: md`El contacto es el último eslabón del acoplamiento: amortiguadores del mecanismo (como el IDSS/NDS), velocidades y desalineaciones admisibles, y dinámica de contacto en el simulador. Si tu simulador termina en el "contacto", pregúntate qué modelo de contacto usa (penalización muelle-amortiguador como aquí, impulsos o un modelo del mecanismo).`,
    },
    { kind: 'reflect', prompt: 'Explica por qué para tocar algo rígido conviene que el controlador sea blando.' },
  ],
  cards: [
    { q: 'Ley de impedancia', a: 'F = K(x_d − x) − B ẋ: el robot se comporta como un muelle-amortiguador.' },
    { q: 'Fuerza estacionaria con consigna dentro del objeto', a: '≈ K · profundidad de la consigna.' },
    { q: 'Impedancia vs admitancia', a: 'Impedancia: mides posición y aplicas fuerza. Admitancia: mides fuerza y mandas posición.' },
  ],
};

export const E8_ARRASTRE: Lesson = {
  id: 'e8-arrastre',
  branch: 'espacio',
  title: 'Arrastre diferencial',
  subtitle: 'Volar en formación sin combustible',
  minutes: 14,
  prereqs: ['e7-perturbaciones'],
  steps: [
    {
      kind: 'hook',
      title: 'Cientos de satélites sin motor',
      body: md`Muchas constelaciones de cubesats no llevan propulsión, y aun así reparten sus satélites a lo largo de la órbita. ¿Cómo? Orientando los paneles para frenarse más o menos con la poca atmósfera que queda a 400–500 km. Es control de formación con el **arrastre diferencial**.`,
    },
    {
      kind: 'predict',
      prompt: 'Un satélite se pone de frente al viento (más resistencia que su compañero). ¿Hacia dónde se mueve respecto al otro?',
      options: ['Se queda atrás', 'Se adelanta', 'Sube', 'Nada'],
      answer: 1,
      reveal: md`Más resistencia ⇒ pierde energía ⇒ baja ⇒ en una órbita más baja va más rápido ⇒ **se adelanta**. Otra vez la paradoja del satélite. En las ecuaciones de Hill, una aceleración constante $a_y$ produce $y \approx -\tfrac{3}{2}a_y t^2$.`,
    },
    { kind: 'sim', sim: 'drag' },
    {
      kind: 'explain',
      title: 'Aceleración diferencial y control bang-bang',
      body: md`La aceleración de resistencia es $a = -\tfrac12\rho v^2\,\frac{C_D A}{m}$. Entre dos satélites solo importa la diferencia de **coeficiente balístico** $B = C_D A/m$:

$$a_y = -\tfrac12\rho v^2\,(B_1 - B_2)$$

Con $a_y$ constante, en las ecuaciones de Hill: el semieje relativo cambia linealmente, la deriva crece linealmente y la separación **cuadráticamente**: $y \approx -\tfrac32 a_y t^2$.

**Control**: solo hay dos "mandos" (actitud de alta o baja resistencia): es un problema **bang-bang** de doble integrador. Primero aceleras; luego frenas, y como la baja resistencia no puede ser negativa (solo "menos que el otro"), el frenado es más lento y empieza antes. Complicación real: la densidad varía un ±30–300 % con la actividad solar, así que hay que realimentar con medidas de navegación.`,
    },
    {
      kind: 'numeric',
      prompt: 'Una aceleración diferencial constante de 10⁻⁶ m/s² a lo largo de la órbita. ¿Cuánto se separan en 1 día (en km)?',
      answer: 11.2,
      tol: 0.02,
      unit: 'km',
      hints: ['$|y| \\approx \\tfrac32 a t^2$ con t = 86 400 s.'],
      solution: md`$1{,}5\cdot 10^{-6}\cdot 86400^2 = 11{,}2$ km. ¡Con una aceleración un millón de veces menor que la gravedad terrestre!`,
    },
    {
      kind: 'quiz',
      prompt: 'En tu rendezvous a baja altura, perseguidor y objetivo tienen coeficientes balísticos distintos. ¿Qué efecto tiene en la aproximación de varias horas?',
      options: ['Ninguno', 'Una deriva relativa que crece con t² y que el guiado de Hill no prevé: hay que corregirla', 'Solo afecta a la actitud', 'Los acerca siempre'],
      answer: 1,
      feedback: [
        'A 300–400 km es de las perturbaciones relativas más importantes.',
        'Exacto: por eso los planes de rendezvous en LEO bajo incluyen correcciones periódicas y estiman la diferencia de coeficiente balístico.',
        'Es traslacional.',
        'Depende de cuál tenga más resistencia.',
      ],
    },
    {
      kind: 'rpo',
      body: md`En tu simulador, ¿la "verdad" incluye resistencia con densidad variable y coeficientes balísticos distintos para cada vehículo? Si el guiado usa Hill sin perturbaciones, la diferencia de resistencia es una de las principales fuentes de error en las fases largas. Algunos navegadores estiman en línea la diferencia de coeficiente balístico como un estado más del filtro.`,
    },
    { kind: 'reflect', prompt: 'Explica por qué frenarse con la atmósfera hace que un satélite adelante a otro.' },
  ],
  cards: [
    { q: 'Aceleración de resistencia diferencial', a: 'a_y = −½ρv²(B₁ − B₂), con B = C_D A/m.' },
    { q: 'Separación por aceleración a lo largo de la órbita constante (Hill)', a: 'y ≈ −(3/2) a_y t²' },
    { q: 'Más resistencia ⇒ ...', a: '...bajas y adelantas (paradoja del satélite).' },
  ],
};

export const C6_BUGS: Lesson = {
  id: 'c6-bugs',
  branch: 'rpo',
  title: 'Encuentra el bug',
  subtitle: 'Depurar un simulador por sus síntomas',
  minutes: 18,
  prereqs: ['c1-cw', 't3-actitud', 't6-kalman'],
  steps: [
    {
      kind: 'hook',
      title: 'El test que falla un viernes',
      body: md`El simulador compila, no da errores... y la nave hace algo raro. Así se presentan la mayoría de los bugs de un simulador GNC: un signo, una unidad, un convenio o una línea en el sitio equivocado. Saber leer el **síntoma** y ligarlo a la causa ahorra días. Aquí tienes siete casos reales, cada uno con cuatro sospechosos.`,
    },
    {
      kind: 'predict',
      prompt: 'Una circunnavegación tiene la forma correcta pero tarda 57 veces menos de lo que debería. ¿Qué tipo de bug sospechas primero?',
      options: ['Un signo cambiado', 'Unas unidades mal (grados frente a radianes)', 'Un integrador malo', 'Un marco de referencia equivocado'],
      answer: 1,
      reveal: md`57,3 es el número mágico: grados por radián. Un factor constante en el tiempo, con la forma intacta, apunta a una escala (unidades), no a la física.`,
    },
    { kind: 'sim', sim: 'bughunt' },
    {
      kind: 'explain',
      title: 'Método para depurar simuladores',
      body: md`1. **Reproduce con un caso mínimo** con solución conocida: órbita circular sin perturbaciones, reposo en la V-bar, impulso único.
2. **Compara con un invariante o con la teoría**: energía, momento angular, $|q| = 1$, $R^TR = I$, solución cerrada de Hill, NEES del filtro.
3. **Mira la forma del error**:
   - factor constante (57,3; 1000; 3600) ⇒ **unidades**;
   - sentido contrario ⇒ **signo, $R$ frente a $R^T$, convenio de ejes**;
   - deriva lenta ⇒ **integrador, normalización, ruido de proceso**;
   - saltos ⇒ **ángulos sin envolver, discontinuidades, eventos**.
4. **Bisecta**: desactiva módulos (perturbaciones, sensores, control) hasta aislarlo.
5. **Convierte el caso en un test de regresión** para que no vuelva.

Los bugs más frecuentes en GNC: convenios de cuaternión (escalar primero o último, Hamilton o JPL), marcos (LVLH con z a la Tierra frente al de Hill), $R$ frente a $R^T$, unidades (km/m, grados/radianes, ms/s), ángulos sin envolver y el orden de las operaciones dentro del paso de integración.`,
    },
    {
      kind: 'numeric',
      prompt: 'Un periodo que debería ser 92,6 min sale de 1,6 min. ¿Por qué factor se ha multiplicado n (redondeado)?',
      answer: 57.3,
      tol: 0.03,
      hints: ['T = 2π/n: si T se divide por k, n se multiplica por k.'],
      solution: md`$92{,}6/1{,}6 \approx 57{,}9 \approx 57{,}3 = 180/\pi$: n está en grados por segundo.`,
    },
    {
      kind: 'quiz',
      prompt: 'Tras integrar una semana de actitud, el star tracker simulado da medidas un 2 % "más largas". ¿Qué revisarías primero?',
      options: ['La focal de la cámara', 'Que el cuaternión se renormalice tras cada paso', 'El catálogo de estrellas', 'El ruido del sensor'],
      answer: 1,
      feedback: [
        'Posible, pero un efecto que crece con el tiempo apunta a la integración.',
        'Exacto: un error que crece con el tiempo y escala los vectores es la firma de |q| ≠ 1.',
        'El catálogo no cambia con el tiempo de simulación.',
        'El ruido no produce un sesgo creciente.',
      ],
    },
    {
      kind: 'rpo',
      body: md`Lleva esto a tu trabajo: elige tres **tests de invariantes** que podrías añadir al simulador RPO (por ejemplo, la energía en una propagación sin perturbaciones, $|q|$ y $R^TR = I$, y la solución cerrada de Hill frente al propagador para separaciones cortas) y comprueba si ya existen. Son baratos y cazan la mayoría de las regresiones.`,
    },
    {
      kind: 'kata',
      title: 'Kata: test de invariantes',
      body: md`Escribe un test que propague con RK4 una órbita circular de 400 km durante 10 órbitas (dt = 10 s) y compruebe que la energía relativa cambia menos de 1e-8. Imprime el error relativo de energía.`,
      starter: md`import numpy as np
mu = 398600.4418
r0 = 6778.137
x = np.array([r0, 0.0, 0.0, np.sqrt(mu / r0)])
def f(s):
    r = np.hypot(s[0], s[1])
    return np.array([s[2], s[3], -mu * s[0] / r**3, -mu * s[1] / r**3])
def energy(s):
    return 0.5 * (s[2]**2 + s[3]**2) - mu / np.hypot(s[0], s[1])
E0 = energy(x)
dt = 10.0
T = 2 * np.pi * np.sqrt(r0**3 / mu)
for _ in range(int(10 * T / dt)):
    # TODO: un paso de RK4
    pass
err = abs(energy(x) - E0) / abs(E0)
print("error relativo de energía:", err)
assert err < 1e-8, "¡falla el invariante!"
`,
    },
    { kind: 'reflect', prompt: 'Describe el bug más difícil que recuerdes (en cualquier software) y qué síntoma te habría llevado antes a él.' },
  ],
  cards: [
    { q: 'Firma de un bug de unidades', a: 'Un factor constante (57,3; 1000; 3600) con la forma de la respuesta intacta.' },
    { q: 'Firma de un signo o de R frente a Rᵀ', a: 'Movimiento en sentido contrario al esperado.' },
    { q: 'Tres invariantes baratos para tests de un simulador GNC', a: 'Energía orbital sin perturbaciones, |q| = 1 / RᵀR = I, y la solución cerrada de Hill a corta distancia.' },
  ],
};

export const C7_ACOPLADO: Lesson = {
  id: 'c7-gnc-acoplado',
  branch: 'rpo',
  title: 'GNC acoplado',
  subtitle: 'Traslación y actitud comparten toberas y sensor',
  minutes: 16,
  prereqs: ['c4-aproximacion', 't3-actitud'],
  steps: [
    {
      kind: 'hook',
      title: 'Seis grados de libertad, no tres más tres',
      body: md`Hasta ahora controlabas la traslación como si las toberas apuntaran donde quisieras, y la actitud aparte. En una nave real las toberas están **fijas al cuerpo**: para empujar hacia el objetivo tienes que estar orientado (o repartir el empuje entre toberas). Además, la cámara también va fija al cuerpo: si giras para empujar, puedes perder de vista el objetivo.`,
    },
    {
      kind: 'predict',
      prompt: 'Tu nave mira 90° a la izquierda de la dirección en la que quieres frenar y solo tiene empuje fuerte en su eje x. ¿Qué haces?',
      options: ['Frenar igualmente con el eje x', 'Girar primero (o usar las toberas laterales débiles) y luego frenar', 'Esperar', 'Usar la rueda de reacción para frenar'],
      answer: 1,
      reveal: md`El empuje del eje x estaría a 90° de donde lo necesitas: no sirve. O giras (y la rueda tarda) o usas las toberas laterales, que son más débiles. Y mientras giras, la cámara puede dejar de ver el objetivo. Las ruedas no cambian la velocidad de traslación.`,
    },
    { kind: 'sim', sim: 'coupled', intro: 'Prueba a mano, luego con un piloto y finalmente con los dos.' },
    {
      kind: 'explain',
      title: 'Asignación y guiado de actitud',
      body: md`Cada ciclo de un GNC de 6 grados de libertad:

1. **Navegación**: estado relativo (posición y velocidad) y actitud propia y relativa.
2. **Guiado de traslación**: aceleración deseada $\mathbf{a}_{LVLH}$ (planeo, Hill, MPC...).
3. **Guiado de actitud**: actitud deseada, típicamente **apuntar el sensor** a la línea de visión (con un segundo eje para fijar el giro alrededor de ella).
4. **Control**: par a la rueda; fuerza deseada llevada al **cuerpo**, $\mathbf{a}_B = R_{B \leftarrow LVLH}\,\mathbf{a}_{LVLH}$.
5. **Asignación**: repartir $\mathbf{a}_B$ (y a veces el par) entre las toberas, respetando su máximo y que solo empujan en un sentido. Es un pequeño problema de optimización.

Acoplamientos que hay que vigilar: el apuntado restringe hacia dónde puedes empujar fuerte, los disparos de las toberas descentradas generan par que satura las ruedas, y el **apuntado prealimentado** con la velocidad angular de la línea de visión evita perder el objetivo durante el sobrevuelo.`,
    },
    {
      kind: 'numeric',
      prompt: 'Tu rueda da 0,01 rad/s² como máximo. ¿Cuánto tarda, como mínimo, un giro de 90° partiendo y terminando en reposo?',
      answer: 25.1,
      tol: 0.02,
      unit: 's',
      hints: ['Bang-bang: $t = 2\\sqrt{\\theta/\\alpha}$.'],
      solution: md`$2\sqrt{1{,}5708/0{,}01} = 25{,}1$ s. Durante ese tiempo no estás empujando en la dirección buena: el giro es parte del presupuesto de tiempo.`,
    },
    {
      kind: 'quiz',
      prompt: 'Durante la aproximación, la línea de visión al objetivo gira lentamente (por la dinámica de Hill). Tu control de actitud es un PD hacia la línea de visión, sin más. ¿Qué observas?',
      options: ['Apunta perfecto', 'Un pequeño error de seguimiento constante (va siempre un poco por detrás)', 'Oscila sin parar', 'Se para'],
      answer: 1,
      feedback: [
        'Solo sería perfecto con una consigna estática.',
        'Exacto: un PD que sigue una rampa deja un error proporcional a su velocidad. La solución es prealimentar la velocidad angular de la línea de visión (lo que hace el piloto de la simulación).',
        'Con ganancias razonables no oscila.',
        'No hay motivo.',
      ],
    },
    {
      kind: 'rpo',
      body: md`Mira en tu simulador: ¿cómo se asigna el empuje a las toberas (matriz de asignación, pseudoinversa, programación lineal)? ¿El guiado de actitud apunta el sensor y en qué eje? ¿Se modela el par parásito de las toberas y su efecto sobre las ruedas? Es la diferencia entre un simulador de 3+3 grados de libertad y uno de 6 de verdad.`,
    },
    { kind: 'reflect', prompt: '¿Por qué no puedes diseñar el control de traslación y el de actitud por separado en una nave con toberas fijas al cuerpo?' },
  ],
  cards: [
    { q: 'Paso de aceleración LVLH a cuerpo', a: 'a_B = R_B←LVLH · a_LVLH; luego asignación a toberas.' },
    { q: 'Guiado de actitud típico en RPO', a: 'Apuntar el sensor a la línea de visión, con prealimentación de su velocidad angular.' },
    { q: 'Problema de asignación de toberas', a: 'Repartir la fuerza y el par deseados entre toberas que solo empujan en un sentido y saturan.' },
  ],
};

export const C8_TUMBLING: Lesson = {
  id: 'c8-tumbling',
  branch: 'rpo',
  title: 'Objetivos que giran',
  subtitle: 'Sincronizar antes de capturar',
  minutes: 15,
  prereqs: ['c7-gnc-acoplado'],
  steps: [
    {
      kind: 'hook',
      title: 'La basura espacial no colabora',
      body: md`Un satélite muerto o una etapa de cohete giran sin control, a veces varios grados por segundo. Su puerto o asidero describe un círculo. Para capturarlo, el perseguidor tiene que **girar con él**: mantenerse sobre el eje del puerto, que rota, mientras se acerca. Es lo que tendrán que hacer las misiones de retirada de basura espacial (ClearSpace, ADRAS-J).`,
    },
    {
      kind: 'predict',
      prompt: 'El objetivo gira a 2°/s. ¿Qué es más barato en Δv: sincronizarte a 25 m o a 8 m?',
      options: ['A 25 m, porque es más seguro', 'A 8 m: a más distancia la velocidad tangencial (ωd) y la aceleración centrípeta (ω²d) son mayores', 'Da igual', 'Depende del objetivo'],
      answer: 1,
      reveal: md`Girar con el objetivo a distancia $d$ exige ir a $\omega d$ y mantener una aceleración centrípeta $\omega^2 d$ todo el tiempo. Lejos es mucho más caro, e incluso puede ser **inviable** si $\omega^2 d$ supera tu empuje. Pero cerca estás dentro del barrido de los paneles: hay que entrar justo por el eje del puerto.`,
    },
    { kind: 'sim', sim: 'tumble' },
    {
      kind: 'explain',
      title: 'Dinámica en el marco que gira',
      body: md`En un marco que gira con el objetivo a velocidad $\omega$, mantener una posición $\mathbf{r}$ fija exige compensar las aceleraciones ficticias:

$$\mathbf{a} = \ddot{\mathbf{r}}_{rot} + 2\,\boldsymbol\omega\times\dot{\mathbf{r}}_{rot} + \boldsymbol\omega\times(\boldsymbol\omega\times\mathbf{r}) + \dot{\boldsymbol\omega}\times\mathbf{r}$$

(Coriolis, centrípeta y de Euler; las mismas que dan forma a las ecuaciones de Hill, ahora con la $\omega$ del objetivo en vez de la de la órbita.)

Fases típicas: **observación** (estimar el giro del objetivo con la cámara o el lidar), **sincronización** (acelerar el giro de la referencia hasta igualar $\omega$, con aceleración limitada), **cierre** por el eje del puerto y **captura**. Si $\omega$ es demasiado alta, primero hay que frenar el objetivo (contacto, imanes, redes...) o esperar.

En 3D, un cuerpo libre con inercias distintas gira de forma compleja (nutación, giro alrededor del eje de máxima inercia), así que el puerto no describe un simple círculo.`,
    },
    {
      kind: 'numeric',
      prompt: 'Objetivo girando a 2°/s. Para sincronizarte a 10 m, ¿qué velocidad tangencial necesitas (en cm/s)?',
      answer: 34.9,
      tol: 0.02,
      unit: 'cm/s',
      hints: ['$v = \\omega d$ con ω en rad/s.'],
      solution: md`$0{,}0349\cdot 10 = 0{,}349$ m/s = 34,9 cm/s, y una aceleración centrípeta de $\omega^2 d = 12$ mm/s² sostenida.`,
    },
    {
      kind: 'quiz',
      prompt: '¿Por qué la sincronización necesita un límite de aceleración angular?',
      options: ['Por estética', 'Porque la aceleración lineal necesaria (centrípeta + tangencial) crece con la distancia y puede superar el empuje', 'Para ahorrar combustible solo', 'Por la gravedad'],
      answer: 1,
      feedback: [
        'No es estética.',
        'Exacto: a distancia d, la aceleración tangencial es d·φ̈ y la centrípeta d·φ̇². Si su suma pasa del máximo, los propulsores saturan y pierdes la referencia (como viste en la simulación si sincronizas lejos).',
        'También ahorra, pero la razón principal es la factibilidad.',
        'No tiene que ver.',
      ],
    },
    {
      kind: 'rpo',
      body: md`¿Tu simulador contempla objetivos no cooperativos que giran? Si es así, mira cómo se estima su velocidad angular (y la incertidumbre de esa estimación), y cómo se genera la trayectoria de sincronización. Es uno de los temas de investigación más activos en RPO.`,
    },
    { kind: 'reflect', prompt: 'Explica con un ejemplo cotidiano (por ejemplo, un tiovivo) por qué sincronizarte lejos del centro es más difícil.' },
  ],
  cards: [
    { q: 'Coste de sincronizarse con un objetivo que gira a distancia d', a: 'Velocidad tangencial ωd y aceleración centrípeta ω²d sostenidas.' },
    { q: 'Aceleraciones ficticias en un marco que gira', a: 'Coriolis 2ω×v, centrípeta ω×(ω×r) y de Euler ω̇×r.' },
    { q: 'Fases para capturar un objetivo que gira', a: 'Observar y estimar su giro, sincronizarse, cerrar por el eje del puerto y capturar.' },
  ],
};

export const C9_CAM: Lesson = {
  id: 'c9-cam',
  branch: 'rpo',
  title: 'Evasión de colisiones',
  subtitle: 'Probabilidad de colisión, CAM y aborto',
  minutes: 16,
  prereqs: ['c2b-3d', 'c3b-montecarlo'],
  steps: [
    {
      kind: 'hook',
      title: '¿Cuándo hay que apartarse?',
      body: md`La ISS hace varias maniobras al año para esquivar basura. En un rendezvous, si la navegación detecta que la trayectoria va a pasar demasiado cerca, se ejecuta una **maniobra de evasión de colisión (CAM)** o un **aborto**. La decisión no se toma con la distancia nominal, sino con la **probabilidad de colisión (Pc)**, que tiene en cuenta la incertidumbre.`,
    },
    {
      kind: 'predict',
      prompt: 'Falta media órbita (46 min) para el máximo acercamiento. ¿Qué impulso aleja más por cada cm/s: uno radial o uno a lo largo de la V-bar?',
      options: ['Radial', 'A lo largo de la V-bar', 'Igual', 'Ninguno'],
      answer: 1,
      reveal: md`El de V-bar cambia el periodo y su efecto se acumula como deriva: en media órbita desplaza $3\pi\Delta v/n \approx 83$ m por cm/s a lo largo y 35 m en radial, frente a los ~35 m del radial. Con poca antelación, en cambio, los dos desplazan parecido (≈ Δv·t). Compruébalo variando la antelación en la simulación.`,
    },
    { kind: 'sim', sim: 'cam' },
    {
      kind: 'explain',
      title: 'Probabilidad de colisión',
      body: md`En el momento del máximo acercamiento (TCA) se propaga la covarianza relativa $C = \Phi P_0 \Phi^T$ (navegación + errores de ejecución) y se integra la gaussiana del fallo sobre el disco de radio combinado $R$ (la suma de los tamaños):

$$P_c = \iint_{\|\mathbf{p}\| \le R} \frac{1}{2\pi\sqrt{|C|}}\exp\!\left(-\tfrac12(\mathbf{p}-\boldsymbol\mu)^T C^{-1}(\mathbf{p}-\boldsymbol\mu)\right)d\mathbf{p}$$

En encuentros rápidos se hace en el **plano de encuentro** (perpendicular a la velocidad relativa); en RPO, con velocidades lentas, el análisis es más complejo y se suele usar Monte Carlo. Umbrales típicos para maniobrar: $P_c > 10^{-4}$.

**Elegir la CAM**: dirección y momento que bajan más la $P_c$ por Δv. Con mucha antelación conviene el impulso a lo largo de la V-bar (se acumula como deriva); con poca, las direcciones se parecen y pesa más la **geometría** del encuentro: alejarte en la dirección en la que la covarianza es estrecha, y que la CAM no deje una deriva peligrosa después (ahí el radial tiene ventaja, porque no cambia el periodo). La CAM también debe ser **segura** después: no puede llevarte a otra colisión.

**Abortos en RPO**: impulsos predefinidos (típicamente −V o +R) que, desde cualquier punto de la aproximación, garantizan alejarse durante 24 h. Se diseñan y verifican antes del vuelo.`,
    },
    {
      kind: 'numeric',
      prompt: 'Un impulso de 1 cm/s a lo largo de la V-bar media órbita antes del encuentro (n = 0,001131 rad/s). ¿Cuántos metros te desplaza a lo largo de la V-bar?',
      answer: 83.3,
      tol: 0.02,
      unit: 'm',
      hints: ['Con impulso en V: $y(t) = \\frac{4\\sin nt - 3nt}{n}\\dot y_0$.', 'Media órbita: $nt = \\pi$, $\\sin = 0$.'],
      solution: md`$|y| = 3\pi\cdot 0{,}01/0{,}001131 = 83{,}3$ m. Un impulso radial igual, en un cuarto de órbita, solo da unos 18 m a lo largo de la V-bar.`,
    },
    {
      kind: 'quiz',
      prompt: 'Dos casos con el mismo fallo nominal de 30 m: uno con σ = 5 m y otro con σ = 300 m. ¿Cuál tiene más Pc?',
      options: ['El de σ = 5 m', 'El de σ = 300 m', 'Igual', 'Depende'],
      answer: 3,
      feedback: [
        'Con σ = 5 m, 30 m son 6σ: la Pc es minúscula.',
        'Con σ = 300 m la probabilidad se "diluye" en un área enorme y también puede ser pequeña.',
        'No son iguales.',
        'Correcto: la Pc es máxima cuando la incertidumbre es comparable al fallo (dilución). Por eso una Pc baja con σ enorme no tranquiliza: puede significar "no sabemos". Hay que mirar también la calidad de la covarianza.',
      ],
    },
    {
      kind: 'rpo',
      body: md`Revisa en tu simulador: ¿hay detección de conjunciones o de violaciones de seguridad a bordo? ¿Qué maniobras de aborto están definidas y desde qué puntos se verifican? ¿Cómo se calcula la Pc (2D, 3D o Monte Carlo)? Recuerda la dilución de la Pc: con covarianzas grandes engaña.`,
    },
    { kind: 'reflect', prompt: 'Explica qué es la dilución de la probabilidad de colisión y por qué es peligrosa.' },
  ],
  cards: [
    { q: 'Umbral típico de Pc para maniobrar', a: '10⁻⁴ (según la agencia y la misión).' },
    { q: 'Dirección de CAM más eficaz con mucha antelación', a: 'A lo largo de la V-bar: su efecto crece como deriva (−3πΔv/n por media órbita).' },
    { q: '¿Qué es la dilución de la Pc?', a: 'Con incertidumbre muy grande la Pc baja, aunque no sepas dónde está el objeto: Pc baja ≠ seguro.' },
  ],
};

export const C10_MISION: Lesson = {
  id: 'c10-mision',
  branch: 'rpo',
  title: 'Proyecto final: misión completa',
  subtitle: 'De 8 km al puerto, con seguridad y verificación',
  minutes: 25,
  prereqs: ['c9-cam', 'c5-nav-relativa'],
  steps: [
    {
      kind: 'hook',
      title: 'Ahora eres el analista de misión',
      body: md`Vas a juntar todo: puntos de espera, transferencias de Hill, seguridad pasiva, la zona de exclusión, el presupuesto de Δv, el cronograma y la verificación por Monte Carlo. Es la estructura de cualquier plan de rendezvous real (ATV, Dragon, Cygnus, HTV), en pequeño.`,
    },
    {
      kind: 'predict',
      prompt: 'La aproximación final de 250 m por la V-bar a velocidad constante. ¿Qué pasa con su Δv si vas el doble de rápido?',
      options: ['Se duplica', 'Apenas cambia: domina el empuje radial que compensa Coriolis (2n·v durante d/v) y su total es 2n·d', 'Se reduce a la mitad', 'Se cuadruplica'],
      answer: 1,
      reveal: md`Mantenerse en la V-bar avanzando a velocidad $v$ exige un empuje radial $2nv$ durante $d/v$ segundos: Δv $= 2nd$, **independiente de la velocidad**. Solo cambian los impulsos de arranque y frenado (2v), que son pequeños.`,
    },
    { kind: 'sim', sim: 'mission' },
    {
      kind: 'explain',
      title: 'Anatomía de un plan de rendezvous',
      body: md`- **Fases**: phasing (lejos, Kepler/Lambert), homing y closing (Hill, puntos de espera S0–S3), aproximación final (corredor), acoplamiento.
- **Puntos de espera** en la V-bar: seguros y gratis, para hacer comprobaciones go/no-go.
- **Transferencias**: en cada tramo se elige el tiempo de vuelo (compromiso entre Δv y tiempo, evitando los tiempos singulares) y se exige **seguridad pasiva** (deriva libre lejos del objetivo).
- **Zonas**: elipsoide de aproximación y KOZ, en las que solo se entra por el corredor.
- **Presupuestos con margen**: Δv (más el error de ejecución y las correcciones), tiempo (luz y comunicaciones), propelente para abortos.
- **Verificación**: Monte Carlo de todo el plan con dispersiones de navegación y ejecución, y casos de fallo.

Lo que has aprendido en el curso aparece entero: Hill, guiado, navegación, control, actitud, seguridad y verificación.`,
    },
    {
      kind: 'numeric',
      prompt: 'Δv para recorrer 250 m por la V-bar a velocidad constante compensando Coriolis (n = 0,001131 rad/s), sin contar arranque y frenado.',
      answer: 0.566,
      tol: 0.02,
      unit: 'm/s',
      hints: ['Empuje radial 2nv durante d/v.'],
      solution: md`$2nd = 2\cdot 0{,}001131\cdot 250 = 0{,}566$ m/s.`,
    },
    {
      kind: 'quiz',
      prompt: 'Tu plan tiene un tramo de transferencia de exactamente una órbita. El guiado da un Δv enorme o falla. ¿Por qué?',
      options: ['Por error numérico', 'Porque con nT = 2π la matriz Φrv de Hill es singular para transferencias en la V-bar', 'Porque una órbita es demasiado larga', 'Porque cruza la KOZ'],
      answer: 1,
      feedback: [
        'No es numérico: es estructural.',
        'Exacto. Con tiempo de una órbita, la posición radial final no depende de la velocidad inicial: Φrv pierde rango. O cambias T o usas el salto tangencial, que se resuelve de forma directa.',
        'La longitud no es el problema.',
        'No necesariamente.',
      ],
    },
    {
      kind: 'rpo',
      body: md`Compara tu plan con el escenario de referencia de tu simulador: ¿qué puntos de espera usa? ¿Qué tiempos? ¿Cómo verifica la seguridad pasiva? Si puedes, extrae su Δv nominal y su margen y compáralos con lo que has obtenido aquí. Es el mejor examen de que entiendes la herramienta.`,
    },
    {
      kind: 'kata',
      title: 'Kata final: planificador de misión en Python',
      body: md`Con tu §cw_propagate§ y el guiado de dos impulsos, calcula el Δv total de la transferencia de −2000 m a −100 m en media órbita (n = 0,0011313666 rad/s) e imprímelo. Después generaliza a una lista de puntos de espera.`,
      starter: md`import numpy as np
n = 0.0011313666
P = 2 * np.pi / n
def phi_blocks(t):
    c, s = np.cos(n*t), np.sin(n*t)
    Prr = np.array([[4 - 3*c, 0], [6*(s - n*t), 1]])
    Prv = np.array([[s/n, 2/n*(1 - c)], [-2/n*(1 - c), (4*s - 3*n*t)/n]])
    Pvr = np.array([[3*n*s, 0], [-6*n*(1 - c), 0]])
    Pvv = np.array([[c, 2*s], [-2*s, 4*c - 3]])
    return Prr, Prv, Pvr, Pvv
r0 = np.array([0.0, -2000.0]); v0 = np.zeros(2); rf = np.array([0.0, -100.0])
T = 0.5 * P
Prr, Prv, Pvr, Pvv = phi_blocks(T)
# TODO: v0p = solve(Prv, rf - Prr @ r0);  vf = Pvr @ r0 + Pvv @ v0p
# dv_total = |v0p - v0| + |vf|
dv_total = 0.0
print(round(dv_total, 4))
`,
      check: { prompt: 'Δv total (m/s)', answer: 1.0748, tol: 0.003 },
    },
    { kind: 'reflect', prompt: 'Resume en 5 frases el plan de tu misión y la decisión de diseño que más te costó tomar.' },
  ],
  cards: [
    { q: 'Δv de la aproximación forzada por la V-bar', a: '≈ 2n·d (independiente de la velocidad) más los impulsos de arranque y frenado.' },
    { q: 'Elementos de un plan de rendezvous', a: 'Fases, puntos de espera, transferencias, zonas (KOZ), seguridad pasiva, presupuestos con margen y Monte Carlo.' },
    { q: '¿Por qué una transferencia de exactamente una órbita es problemática en Hill?', a: 'Φrv es singular para nT = 2π.' },
  ],
};
