// v4: Nivel 0 (bases matemáticas), polos/Bode con retardo y brazo 3D con Denavit-Hartenberg.
import type { Lesson, Step } from './types';
const md = String.raw;

export const B1_VECTORES: Lesson = {
  id: 'b1-vectores',
  branch: 'bases',
  title: 'Vectores y matrices',
  subtitle: 'Flechas, productos y transformaciones del plano',
  minutes: 20,
  prereqs: [],
  steps: [
    {
      kind: 'hook',
      title: 'Todo en un simulador es una flecha o una tabla',
      body: md`La posición del caza respecto al objetivo es una **flecha** (un vector). Su velocidad, otra. Girar un sensor, cambiar de marco de referencia o predecir dónde estarás dentro de una órbita son **tablas de números** (matrices) que transforman flechas. Si entiendes qué *hacen* estas dos cosas, el resto del curso se lee mucho mejor. Aquí no hay que memorizar nada: vas a mover flechas con el ratón.`,
    },
    {
      kind: 'explain',
      title: 'Lo justo para todo el curso',
      body: md`Un **vector** $\mathbf{a} = (a_x, a_y)$ es una flecha: tiene dirección y longitud. Su longitud (norma) es $|\mathbf{a}| = \sqrt{a_x^2 + a_y^2}$. Sumar vectores es poner una flecha detrás de otra.

El **producto escalar** mide cuánto apuntan en la misma dirección:

$$\mathbf{a}\cdot\mathbf{b} = a_x b_x + a_y b_y = |\mathbf{a}|\,|\mathbf{b}|\cos\theta$$

- Si da 0, son **perpendiculares**.
- Dividido por $|\mathbf{a}|$, da la **proyección** de $\mathbf{b}$ sobre $\mathbf{a}$ (la sombra de una sobre la otra).

El **producto vectorial** $\mathbf{a}\times\mathbf{b}$ (en 3D) es otro vector, perpendicular a los dos, cuya longitud es el **área del paralelogramo** que forman. Con él se calculan el par ($\boldsymbol\tau = \mathbf{r}\times\mathbf{F}$), el momento angular y el término de Coriolis.

Una **matriz** $M$ es una máquina que transforma vectores. El truco para entenderla: sus **columnas** son a dónde van los ejes.

$$M = \begin{pmatrix} m_{11} & m_{12} \\ m_{21} & m_{22} \end{pmatrix},\quad M\begin{pmatrix}1\\0\end{pmatrix} = \begin{pmatrix} m_{11}\\ m_{21}\end{pmatrix}$$

- El **determinante** $\det M = m_{11}m_{22} - m_{12}m_{21}$ es cuánto multiplica las áreas. Si es 0, aplasta el plano en una recta y no tiene inversa.
- Los **autovectores** son las direcciones que $M$ no gira, solo estira por su **autovalor** $\lambda$. Volverás a verlos como *polos* y *modos* de un sistema.`,
    },
    {
      kind: 'predict',
      prompt: md`Una matriz de **rotación** gira cualquier flecha 30° sin cambiar su longitud. ¿Cuánto vale su determinante?`,
      options: ['0', '1', '$\\cos 30°$', 'Depende del vector'],
      answer: 1,
      reveal: md`Una rotación no cambia las áreas (el cuadrado unidad sigue siendo un cuadrado de área 1), así que $\det R = 1$. Por eso las matrices de actitud (DCM) siempre tienen determinante 1: si en tu simulador sale 0,98, la matriz se ha "deformado" por errores numéricos y hay que renormalizarla.`,
    },
    { kind: 'sim', sim: 'vectors', intro: 'Arrastra las puntas de las flechas. Luego pasa a «Matriz» y deforma la rejilla con los deslizadores.' },
    {
      kind: 'quiz',
      prompt: md`En el sistema de Hill, el objetivo está en el origen y el caza en $\mathbf{r}$, con velocidad $\mathbf{v}$. Si $\mathbf{r}\cdot\mathbf{v} < 0$, ¿qué está pasando?`,
      options: ['El caza se aleja del objetivo', 'El caza se acerca al objetivo', 'El caza gira alrededor sin acercarse ni alejarse', 'No se puede saber'],
      answer: 1,
      feedback: [
        'Al revés: si se alejara, la velocidad apuntaría hacia fuera, en la misma dirección que $\\mathbf{r}$, y el producto sería positivo.',
        'Exacto: la velocidad tiene una componente opuesta a $\\mathbf{r}$, es decir, hacia el objetivo. La velocidad de acercamiento es $-\\mathbf{r}\\cdot\\mathbf{v}/|\\mathbf{r}|$.',
        'Eso sería $\\mathbf{r}\\cdot\\mathbf{v} = 0$ (velocidad perpendicular a la línea de visión).',
        'Sí se puede: el signo del producto escalar dice si la velocidad va hacia el objetivo o en contra.',
      ],
    },
    {
      kind: 'numeric',
      prompt: md`¿Qué ángulo forman $\mathbf{a} = (2, 1, 0)$ y $\mathbf{b} = (0, 1, 2)$?`,
      answer: 78.463,
      tol: 0.01,
      unit: '°',
      hints: ['Calcula el producto escalar: $2\\cdot0 + 1\\cdot1 + 0\\cdot2$.', 'Las dos normas valen $\\sqrt{5}$. Despeja $\\cos\\theta = \\frac{\\mathbf{a}\\cdot\\mathbf{b}}{|\\mathbf{a}||\\mathbf{b}|}$.'],
      solution: md`$\mathbf{a}\cdot\mathbf{b} = 1$ y $|\mathbf{a}||\mathbf{b}| = 5$, así que $\cos\theta = 0{,}2$ y $\theta = 78{,}46°$.`,
    },
    {
      kind: 'worked',
      title: 'Girar una flecha con una matriz',
      intro: md`La matriz que gira un ángulo $\theta$ en el plano es $R(\theta) = \begin{pmatrix}\cos\theta & -\sin\theta\\ \sin\theta & \cos\theta\end{pmatrix}$. Sus columnas son el eje $x$ y el eje $y$ ya girados.`,
      parts: [
        { text: md`Giramos $\mathbf{v} = (1, 0)$ 30°: $R\mathbf{v}$ es la primera columna, $(\cos 30°, \sin 30°) = (0{,}866;\ 0{,}5)$.` },
        { text: md`Giramos $\mathbf{v} = (0, 1)$ 30°: es la segunda columna, $(-\sin 30°, \cos 30°) = (-0{,}5;\ 0{,}866)$.` },
        {
          text: md`$R(90°) = \begin{pmatrix}0&-1\\1&0\end{pmatrix}$, así que $(2,0) \to (0, 2)$: la componente $y$ es **2**.`,
          ask: { prompt: md`Te toca: gira $\mathbf{v} = (2, 0)$ 90°. ¿Cuánto vale la componente $y$ del resultado?`, answer: 2, tol: 0.01 },
        },
        {
          text: md`$\det = 2\cdot3 - 1\cdot1 = 5$: esta matriz multiplica las áreas por 5 (no es una rotación).`,
          ask: { prompt: md`Y ahora: ¿cuánto vale el determinante de $\begin{pmatrix}2&1\\1&3\end{pmatrix}$?`, answer: 5, tol: 0.001 },
        },
      ],
      outro: md`Lo que acabas de hacer (aplicar una matriz a un vector) es exactamente lo que hace tu simulador al pasar del marco inercial al de Hill, o del cuerpo al sensor.`,
    },
    {
      kind: 'rpo',
      body: md`Busca en tu simulador: (1) el **vector de estado** (normalmente 6 números: posición y velocidad relativas); (2) una **matriz de rotación** o un cuaternión que pase del marco inercial al de Hill (LVLH); (3) un **producto vectorial**: en las ecuaciones de Hill aparece en el término de Coriolis $-2\boldsymbol\omega\times\mathbf{v}$. Comprueba si el código renormaliza las matrices de actitud (determinante 1).`,
    },
    { kind: 'reflect', prompt: 'Explica con tus palabras qué significa que un determinante sea 0 y por qué eso impide «deshacer» la transformación.' },
  ],
  cards: [
    { q: '¿Qué mide el producto escalar a·b?', a: 'Cuánto apuntan en la misma dirección: |a||b|cos θ. Si es 0, son perpendiculares.' },
    { q: '¿Qué son las columnas de una matriz?', a: 'Las imágenes de los ejes: a dónde manda (1,0) y (0,1).' },
    { q: '¿Qué significa det M = 0?', a: 'M aplasta el espacio (área 0) y no tiene inversa.' },
    { q: '¿Qué es un autovector?', a: 'Una dirección que la matriz no gira, solo estira (por su autovalor λ).' },
    { q: 'Deduce: ¿por qué una rotación tiene det = 1?', a: 'Porque no cambia longitudes ni ángulos, luego tampoco áreas: el cuadrado unidad sigue teniendo área 1.' },
  ],
};

export const B2_CALCULO: Lesson = {
  id: 'b2-calculo',
  branch: 'bases',
  title: 'Derivadas e integrales',
  subtitle: 'Pendientes, áreas y por qué la velocidad acumula posición',
  minutes: 20,
  prereqs: [],
  steps: [
    {
      kind: 'hook',
      title: 'El velocímetro y el cuentakilómetros',
      body: md`El velocímetro de un coche te dice **cuánto cambia** la posición en cada instante: es una derivada. El cuentakilómetros **acumula** lo recorrido: es una integral. Un simulador hace las dos cosas sin parar: calcula cómo cambia el estado (derivadas) y lo acumula paso a paso (integración). Con estas dos ideas basta para todo el curso.`,
    },
    {
      kind: 'explain',
      title: 'Dos ideas y una relación',
      body: md`La **derivada** es la pendiente de una curva: cuánto sube por cada unidad que avanzas. Si $x(t)$ es la posición, la velocidad es su derivada y la aceleración es la derivada de la velocidad:

$$v = \dot{x} = \frac{dx}{dt} \approx \frac{x(t + h) - x(t)}{h},\qquad a = \dot{v} = \frac{dv}{dt}$$

(El punto encima, $\dot{x}$, es la notación de los físicos para "derivada respecto al tiempo".)

La **integral** es el área acumulada bajo una curva. El área bajo la velocidad es lo que te has desplazado:

$$\Delta x = x(t_2) - x(t_1) = \int_{t_1}^{t_2} v\,dt \approx \sum v_k\,\Delta t$$

Lo importante: **derivar e integrar son operaciones inversas** (teorema fundamental del cálculo). La aproximación con rectángulos, $\sum v_k\,\Delta t$, es literalmente lo que hace un integrador numérico como Euler.

Dos detalles útiles:
- Donde $v = 0$, la posición tiene un máximo o un mínimo (la curva está plana).
- El área cuenta con signo: si $v < 0$, el área resta (vas hacia atrás).`,
    },
    {
      kind: 'predict',
      prompt: md`Un objeto avanza 3 s y luego retrocede otros 3 s exactamente igual de rápido. ¿Cuánto vale el área total bajo su curva de velocidad entre 0 y 6 s?`,
      options: ['La distancia total recorrida', 'Cero', 'El doble de lo que avanzó', 'No se puede saber sin la fórmula'],
      answer: 1,
      reveal: md`El área por encima del eje (avanzar) y la de debajo (retroceder) se cancelan: el **desplazamiento** neto es 0, aunque haya **recorrido** el doble. La integral de $v$ da desplazamiento; la de $|v|$, distancia recorrida.`,
    },
    { kind: 'sim', sim: 'deriv', intro: 'Mueve el cursor de tiempo y los límites del área azul. Fíjate en que la pendiente de cada gráfica es el valor de la de abajo.' },
    {
      kind: 'quiz',
      prompt: md`Un integrador de Euler hace $x_{k+1} = x_k + v_k\,\Delta t$. ¿Qué está aproximando?`,
      options: ['La derivada de la posición', 'El área bajo la velocidad con rectángulos', 'El área bajo la posición', 'La pendiente de la velocidad'],
      answer: 1,
      feedback: [
        'No: la derivada ($v$) ya la conoce; lo que hace es acumularla.',
        'Exacto: cada paso suma un rectángulo de altura $v_k$ y base $\\Delta t$. Los integradores mejores (RK4) usan formas más parecidas a la curva real.',
        'No: integra la velocidad para obtener la posición, no la posición.',
        'Eso sería la aceleración, que es la derivada de la velocidad.',
      ],
    },
    {
      kind: 'numeric',
      prompt: md`Un objeto se mueve con $x(t) = 3t^2$ (metros). ¿Cuál es su velocidad en $t = 2$ s?`,
      answer: 12,
      tol: 0.01,
      unit: 'm/s',
      hints: ['La derivada de $t^2$ es $2t$.', '$v = \\dot{x} = 6t$.'],
      solution: md`$v(t) = 6t$, así que $v(2) = 12$ m/s.`,
    },
    {
      kind: 'worked',
      title: 'Leer posición, velocidad y aceleración',
      intro: md`Con el objeto de la simulación: $x(t) = 0{,}5t^3 - 3t^2 + 4t + 2$. Regla: la derivada de $t^n$ es $n\,t^{n-1}$ y la de una constante es 0.`,
      parts: [
        { text: md`Derivamos término a término: $v(t) = 1{,}5t^2 - 6t + 4$.` },
        { text: md`En $t = 1$: $v(1) = 1{,}5 - 6 + 4 = -0{,}5$ m/s. Va hacia atrás, despacio.` },
        {
          text: md`$a(t) = 3t - 6$, así que $a(1) = -3$ m/s²: está frenando hacia delante (acelerando hacia atrás).`,
          ask: { prompt: md`Te toca: deriva otra vez para obtener $a(t)$. ¿Cuánto vale $a(1)$?`, answer: -3, tol: 0.001, unit: 'm/s²' },
        },
        {
          text: md`El área bajo $v$ entre 0 y 2 es $x(2) - x(0) = 2 - 2 = 0$: vuelve al mismo sitio.`,
          ask: { prompt: md`Y ahora: ¿cuánto vale $\int_0^2 v\,dt$? (pista: no hace falta integrar, usa $x$)`, answer: 0, tol: 0.001, unit: 'm' },
        },
      ],
      outro: md`El último paso es el truco que más usarás: si conoces la función cuya derivada es la que integras, el área es la diferencia de sus valores.`,
    },
    {
      kind: 'rpo',
      body: md`En tu simulador, la función que calcula la **derivada del estado** suele llamarse algo como «derivatives», «rhs» o «dynamics»: recibe posición y velocidad y devuelve velocidad y aceleración. El **integrador** las acumula. Localiza los dos y comprueba con qué paso $\Delta t$ trabaja.`,
    },
    { kind: 'reflect', prompt: 'Explica a alguien que no sabe cálculo por qué el área bajo la velocidad es el desplazamiento.' },
  ],
  cards: [
    { q: '¿Qué es la derivada de la posición?', a: 'La velocidad: cuánto cambia la posición por segundo (la pendiente de x(t)).' },
    { q: '¿Qué da el área bajo la curva de velocidad?', a: 'El desplazamiento neto (con signo).' },
    { q: '¿Qué significa el punto en ẋ?', a: 'Derivada respecto al tiempo.' },
    { q: '¿Qué pasa con la posición donde v = 0?', a: 'Tiene un máximo o un mínimo (la curva está plana).' },
    { q: 'Deduce: ¿por qué Euler es integrar con rectángulos?', a: 'Porque x_{k+1} = x_k + v_k Δt suma el área de un rectángulo de altura v_k y base Δt en cada paso.' },
  ],
};

export const B3_EDO: Lesson = {
  id: 'b3-edo',
  branch: 'bases',
  title: 'Ecuaciones diferenciales',
  subtitle: 'Reglas de cambio, campos de flechas y cómo se siguen',
  minutes: 25,
  prereqs: ['b2-calculo'],
  steps: [
    {
      kind: 'hook',
      title: 'Las leyes de la física no dicen dónde estás',
      body: md`Newton no te dice dónde estará el satélite mañana. Te dice **cómo cambia** su velocidad según dónde esté ahora. Eso es una ecuación diferencial: una regla de cambio. Las ecuaciones de Hill de tu simulador son exactamente eso. Resolverlas es seguir esa regla, paso a paso, desde un punto de partida.`,
    },
    {
      kind: 'explain',
      title: 'Una regla de cambio y un punto de partida',
      body: md`Una ecuación diferencial ordinaria (EDO) da la derivada del estado en función del propio estado:

$$\dot{x} = f(x),\qquad x(0) = x_0$$

**Ejemplo 1, decaimiento**: $\dot{x} = -k\,x$. Cuanto más grande es $x$, más rápido baja. Su solución es una exponencial:

$$x(t) = x_0\,e^{-kt},\qquad t_{1/2} = \frac{\ln 2}{k}$$

($t_{1/2}$ es la vida media: lo que tarda en reducirse a la mitad.)

**Ejemplo 2, oscilador**: un muelle con rozamiento, $\ddot{x} = -\omega^2 x - c\,\dot{x}$. Tiene una segunda derivada, pero se convierte en dos de primer orden usando como estado **posición y velocidad**: $\dot{x} = v$, $\dot{v} = -\omega^2 x - c\,v$. Este truco es universal: todo simulador lo usa.

- El amortiguamiento relativo es $\zeta = c/(2\omega)$. Con $\zeta = 1$ (crítico) vuelve al reposo lo antes posible sin oscilar.

**Resolver numéricamente** es dar pasitos siguiendo las flechas. El más simple, Euler:

$$x_{k+1} = x_k + \Delta t\, f(x_k)$$

Con $\Delta t$ grande se sale de la curva. En un oscilador sin rozamiento, Euler **gana energía** en cada paso; el semi-implícito (primero la velocidad, luego la posición con la velocidad nueva) y RK4 no.`,
    },
    {
      kind: 'predict',
      prompt: md`Simulas un muelle **sin rozamiento** con Euler y un paso grande. ¿Qué verás en el retrato de fase (posición frente a velocidad)?`,
      options: ['Un círculo cerrado perfecto', 'Una espiral hacia fuera (gana energía)', 'Una espiral hacia dentro (pierde energía)', 'Una línea recta'],
      answer: 1,
      reveal: md`Euler usa la pendiente del principio del paso, que en un círculo siempre apunta "hacia fuera" de la curva: cada paso te deja un poco más lejos y la órbita crece. En un simulador orbital esto se nota como una órbita que **sube sola**. El semi-implícito, en cambio, conserva la energía a largo plazo.`,
    },
    { kind: 'sim', sim: 'ode', intro: 'Empieza con el decaimiento y mira las rayitas: cada una es la pendiente que dicta la ecuación. Luego pasa al oscilador.' },
    {
      kind: 'quiz',
      prompt: md`Las ecuaciones de Hill tienen $\ddot{x}$, $\ddot{y}$ y $\ddot{z}$. ¿Cuántos números forman el estado que integra el simulador?`,
      options: ['3', '6', '9', '12'],
      answer: 1,
      feedback: [
        'Faltan las velocidades: con segundas derivadas hace falta posición y velocidad en cada eje.',
        'Exacto: 3 posiciones y 3 velocidades. Es el truco de convertir segundo orden en primer orden.',
        'Las aceleraciones no forman parte del estado: se calculan a partir de él con la ecuación.',
        'Demasiados: el estado de traslación son 6 (si añades actitud, entonces sí habrá más).',
      ],
    },
    {
      kind: 'numeric',
      prompt: md`Un sistema cumple $\dot{x} = -0{,}2\,x$ (con $t$ en segundos). ¿Cuál es su vida media?`,
      answer: 3.4657,
      tol: 0.01,
      unit: 's',
      hints: ['$t_{1/2} = \\ln 2 / k$.', '$\\ln 2 \\approx 0{,}693$.'],
      solution: md`$t_{1/2} = 0{,}693/0{,}2 = 3{,}47$ s.`,
    },
    {
      kind: 'worked',
      title: 'Euler a mano',
      intro: md`Resolvemos $\dot{x} = -x$ con $x_0 = 1$ y $\Delta t = 0{,}5$. La solución exacta es $e^{-t}$.`,
      parts: [
        { text: md`Paso 1: la pendiente en $x_0 = 1$ es $f(1) = -1$. Entonces $x_1 = 1 + 0{,}5\cdot(-1) = 0{,}5$ (en $t = 0{,}5$; la exacta es 0,607).` },
        {
          text: md`$x_2 = 0{,}5 + 0{,}5\cdot(-0{,}5) = 0{,}25$ (en $t = 1$).`,
          ask: { prompt: md`Te toca: da el paso 2. ¿Cuánto vale $x_2$?`, answer: 0.25, tol: 0.001 },
        },
        {
          text: md`$e^{-1} = 0{,}368$. Euler da 0,25: un error del 32 %. Con $\Delta t = 0{,}01$ el error baja a ~1 %.`,
          ask: { prompt: md`¿Cuánto vale la solución exacta en $t = 1$?`, answer: 0.36788, tol: 0.005 },
        },
      ],
      outro: md`Euler siempre va "un paso por detrás" de la curva. Por eso los simuladores serios usan RK4 o integradores adaptativos.`,
    },
    {
      kind: 'kata',
      title: 'Kata: tu primer integrador',
      body: md`Integra $\dot{x} = -2x$ desde $x_0 = 1$ con Euler, $\Delta t = 0{,}01$, hasta $t = 1$ s, e imprime $x$. Compáralo con la exacta $e^{-2}$.`,
      starter: md`import math
x = 1.0
dt = 0.01
for k in range(100):
    # TODO: un paso de Euler de dx/dt = -2x
    pass
print(round(x, 5), round(math.exp(-2), 5))
print(round(x, 5))
`,
      solution: md`import math
x = 1.0
dt = 0.01
for k in range(100):
    x = x + dt * (-2 * x)
print(round(x, 5), round(math.exp(-2), 5))
print(round(x, 5))
`,
      hints: [
        'Un paso de Euler es: estado nuevo = estado + dt · derivada.',
        'La derivada aquí es -2·x, así que x = x + dt*(-2*x).',
        'Sale 0,13262 (la exacta es 0,13534): un 2 % de error con 100 pasos.',
      ],
      check: { prompt: 'Valor de x en t = 1 s', answer: 0.13262, tol: 0.001 },
    },
    {
      kind: 'rpo',
      body: md`Las ecuaciones de Hill son un sistema de EDO lineales: $\ddot{x} = 3n^2x + 2n\dot{y}$, $\ddot{y} = -2n\dot{x}$, $\ddot{z} = -n^2 z$. En tu simulador mira si se **integran numéricamente** (con qué método y paso) o si se usa la **solución cerrada** (la matriz de transición). Si se integran con Euler, pregunta por qué.`,
    },
    { kind: 'reflect', prompt: 'Explica por qué cualquier ecuación con segundas derivadas se puede simular con un estado de posiciones y velocidades.' },
  ],
  cards: [
    { q: '¿Qué es una ecuación diferencial?', a: 'Una regla que da cómo cambia el estado en función del estado actual: ẋ = f(x).' },
    { q: 'Solución de ẋ = −k x', a: 'x(t) = x₀ e^{−kt}; vida media ln2/k.' },
    { q: '¿Cómo se simula una ecuación de segundo orden?', a: 'Con estado (posición, velocidad): ẋ = v, v̇ = aceleración.' },
    { q: '¿Qué le pasa a Euler en un oscilador sin rozamiento?', a: 'Gana energía cada paso: la órbita se abre en espiral.' },
    { q: 'Deduce: ¿por qué ζ = 1 es el amortiguamiento más rápido sin oscilar?', a: 'Con ζ < 1 las raíces son complejas (oscila); con ζ > 1 hay una raíz lenta cerca de 0. En ζ = 1 coinciden y la más lenta es lo más rápida posible.' },
  ],
};

export const T9_FRECUENCIA: Lesson = {
  id: 't9-frecuencia',
  branch: 'tronco',
  title: 'Polos, estabilidad y retardos',
  subtitle: 'Plano s, Bode y margen de fase',
  minutes: 30,
  prereqs: ['t4-pid'],
  steps: [
    {
      kind: 'hook',
      title: 'El controlador que funcionaba en simulación',
      body: md`Un PD de apuntado funciona de maravilla en el simulador. En el banco de pruebas, con la cámara real (que tarda 0,2 s en dar la imagen), empieza a oscilar y acaba descontrolado. Nadie cambió las ganancias. Lo que cambió fue el **retardo**. Para predecir esto antes de que pase hacen falta dos herramientas: los **polos** y la **respuesta en frecuencia**.`,
    },
    {
      kind: 'explain',
      title: 'Polos: la huella dactilar de la respuesta',
      body: md`Con un PD sobre una masa unidad ($\ddot{x} = u$, $u = K_p(r - x) - K_d\dot{x}$), el lazo cerrado cumple $\ddot{x} + K_d\dot{x} + K_p x = K_p r$. Su **ecuación característica** es

$$s^2 + K_d\,s + K_p = 0 \quad\Rightarrow\quad s = -\sigma \pm j\,\omega_d$$

Las raíces $s$ son los **polos**. Cada uno aporta a la respuesta un término $e^{st} = e^{-\sigma t}(\cos\omega_d t \pm j\sin\omega_d t)$:

- La **parte real** $-\sigma$ decide si decae (izquierda, estable) o crece (derecha, inestable). Asentamiento ≈ $4/\sigma$.
- La **parte imaginaria** $\omega_d$ es la oscilación.
- El amortiguamiento es $\zeta = \sigma/|s|$, y el sobrepico $M_p = e^{-\pi\zeta/\sqrt{1-\zeta^2}}$.

Colocar los polos es elegir las ganancias: $K_d = 2\sigma$ y $K_p = \sigma^2 + \omega_d^2$.`,
    },
    {
      kind: 'explain',
      title: 'Bode y margen de fase: cuánto retardo aguantas',
      body: md`Abre el lazo y mete una senoidal de frecuencia $\omega$: sale otra senoidal multiplicada por $|L(j\omega)|$ y retrasada $\angle L(j\omega)$. El **diagrama de Bode** dibuja las dos cosas frente a $\omega$. Para nuestro PD:

$$L(j\omega) = \frac{K_d\,j\omega + K_p}{(j\omega)^2}\,e^{-j\omega\tau}$$

- La **frecuencia de cruce** $\omega_c$ es donde $|L| = 1$ (0 dB).
- El **margen de fase** es lo que le falta a la fase para llegar a −180° en ese punto: $PM = 180° + \angle L(j\omega_c)$. Si llega a 0, el lazo oscila sin parar.
- Un retardo $\tau$ no cambia la ganancia, pero resta fase: $-\omega\tau$ radianes. Por eso el **retardo máximo** que aguanta el lazo es

$$\tau_{max} = \frac{PM}{\omega_c}\quad(\text{PM en radianes})$$

Regla práctica: $PM \geq 40$–$60°$. Un lazo rápido (gran $\omega_c$) tolera menos retardo.`,
    },
    {
      kind: 'predict',
      prompt: md`Tienes un PD muy rápido ($\omega_c$ = 10 rad/s, PM = 60°). Le añades un retardo de 0,15 s. ¿Qué pasa?`,
      options: ['Nada: 0,15 s es muy poco', 'Oscila un poco más pero sigue estable', 'Se vuelve inestable', 'Se vuelve más lento pero sin oscilar'],
      answer: 2,
      reveal: md`$\tau_{max} = 1{,}047/10 = 0{,}105$ s. Con 0,15 s el margen de fase se hace negativo ($60° - 10\cdot0{,}15\cdot57{,}3° = -26°$): inestable. Un lazo lento con el mismo PM aguantaría mucho más. Por eso en RPO los lazos con cámara se diseñan lentos.`,
    },
    { kind: 'sim', sim: 'poles', intro: 'Arrastra los polos (×) por el plano s y mira cómo cambian la respuesta y el Bode. Luego mete retardo.' },
    {
      kind: 'quiz',
      prompt: md`Mueves los dos polos hacia arriba y hacia abajo (más parte imaginaria) sin cambiar la parte real. ¿Qué cambia?`,
      options: ['Tarda más en asentarse', 'Oscila más rápido y con más sobrepico, pero el envolvente decae igual', 'Se vuelve inestable', 'Nada'],
      answer: 1,
      feedback: [
        'El asentamiento depende de la parte real ($\\approx 4/\\sigma$), que no ha cambiado.',
        'Exacto: $\\omega_d$ es la frecuencia de oscilación y, al bajar $\\zeta = \\sigma/|s|$, sube el sobrepico. El envolvente $e^{-\\sigma t}$ es el mismo.',
        'Solo es inestable si los polos cruzan al semiplano derecho (parte real positiva).',
        'Cambia la oscilación: los polos son la huella de la respuesta.',
      ],
    },
    {
      kind: 'numeric',
      prompt: md`Quieres los polos en $s = -2 \pm 2j$ para un PD sobre una masa unidad. ¿Qué $K_p$ necesitas?`,
      answer: 8,
      tol: 0.01,
      hints: ['$K_p = \\sigma^2 + \\omega_d^2$.', '$\\sigma = 2$ y $\\omega_d = 2$.'],
      solution: md`$K_p = 4 + 4 = 8$ y $K_d = 2\sigma = 4$. Comprueba: $s^2 + 4s + 8 = 0$ da $s = -2 \pm 2j$.`,
    },
    {
      kind: 'numeric',
      prompt: md`Un lazo tiene $PM = 45°$ y cruza a $\omega_c = 2$ rad/s. ¿Qué retardo máximo aguanta?`,
      answer: 0.3927,
      tol: 0.01,
      unit: 's',
      hints: ['Pasa el margen a radianes: $45° = \\pi/4$.', '$\\tau_{max} = PM/\\omega_c$.'],
      solution: md`$\tau_{max} = 0{,}785/2 = 0{,}39$ s.`,
    },
    {
      kind: 'worked',
      title: 'De los polos a la respuesta',
      intro: md`Elegimos polos en $s = -1 \pm 2j$ (σ = 1, ω_d = 2).`,
      parts: [
        { text: md`Ganancias: $K_d = 2\sigma = 2$ y $K_p = \sigma^2 + \omega_d^2 = 5$.` },
        { text: md`Asentamiento (2 %): $\approx 4/\sigma = 4$ s.` },
        {
          text: md`$|s| = \sqrt{1 + 4} = \sqrt5$, así que $\zeta = 1/\sqrt5 = 0{,}447$.`,
          ask: { prompt: md`Te toca: calcula el amortiguamiento $\zeta = \sigma/|s|$.`, answer: 0.4472, tol: 0.01 },
        },
        {
          text: md`$M_p = e^{-\pi\cdot0{,}447/0{,}894} = e^{-\pi/2} = 0{,}208$: un **20,8 %** de sobrepico (sin contar el efecto del cero del PD, que lo aumenta un poco).`,
          ask: { prompt: md`Y el sobrepico $M_p = e^{-\pi\zeta/\sqrt{1-\zeta^2}}$, en %:`, answer: 20.79, tol: 0.02, unit: '%' },
        },
      ],
      outro: md`Si 20 % es demasiado, mueve los polos hacia la izquierda o hacia el eje real. Lo que acabas de calcular es lo que hace la herramienta de colocación de polos de cualquier paquete de control.`,
    },
    {
      kind: 'kata',
      title: 'Kata: margen de fase',
      body: md`Para el PD con $K_p = 4$ y $K_d = 2{,}8$ (masa unidad, sin retardo), encuentra $\omega_c$ por bisección (donde $|L(j\omega)| = 1$) e imprime el margen de fase en grados.`,
      starter: md`import math
kp, kd = 4.0, 2.8
def mag(w):
    return math.hypot(kp, kd * w) / (w * w)
lo, hi = 1e-3, 1e3
# TODO: bisección (en escala logarítmica) hasta que mag(wc) = 1
wc = 1.0
pm = 0.0  # TODO: 180 + fase de L en wc, en grados (fase = atan2(kd*wc, kp) - 180°)
print(round(pm, 3))
`,
      solution: md`import math
kp, kd = 4.0, 2.8
def mag(w):
    return math.hypot(kp, kd * w) / (w * w)
lo, hi = 1e-3, 1e3
for _ in range(200):
    mid = math.sqrt(lo * hi)
    if mag(mid) > 1:
        lo = mid
    else:
        hi = mid
wc = math.sqrt(lo * hi)
pm = math.degrees(math.atan2(kd * wc, kp))
print(round(wc, 4))
print(round(pm, 3))
`,
      hints: [
        'La ganancia baja con ω: si mag(mid) > 1, el cruce está a la derecha (lo = mid); si no, a la izquierda.',
        'La fase de $L$ es $\\arctan(K_d\\omega/K_p) - 180°$, así que el margen es simplemente $\\arctan(K_d\\omega_c/K_p)$ en grados.',
        'Sale $\\omega_c \\approx 3{,}086$ rad/s y PM ≈ 65,16°.',
      ],
      check: { prompt: 'Margen de fase en grados', answer: 65.156, tol: 0.002, unit: '°' },
    },
    {
      kind: 'rpo',
      body: md`Haz inventario de **retardos** en el lazo de tu simulador: latencia del sensor (cámara, lidar), tiempo de cálculo del GNC, periodo de muestreo (equivale a ~$\Delta t/2$ de retardo) y respuesta de los propulsores. Súmalos y compáralos con $PM/\omega_c$ de tus lazos de actitud y de traslación. Si el simulador no modela la latencia del sensor, es una buena mejora.`,
    },
    { kind: 'reflect', prompt: 'Explica con tus palabras por qué un retardo puro no cambia la ganancia pero sí puede desestabilizar un lazo.' },
  ],
  cards: [
    { q: '¿Qué dice la parte real de un polo?', a: 'Si decae (negativa) o crece (positiva) y cuán rápido: asentamiento ≈ 4/σ.' },
    { q: '¿Qué es el margen de fase?', a: '180° + fase del lazo abierto en la frecuencia de cruce (|L| = 1). Si llega a 0, oscila.' },
    { q: 'Retardo máximo que aguanta un lazo', a: 'τ_max = PM/ω_c (PM en radianes).' },
    { q: 'PD sobre masa unidad: ganancias para polos −σ ± jω_d', a: 'K_d = 2σ, K_p = σ² + ω_d².' },
    { q: 'Deduce: ¿por qué un retardo τ resta ωτ de fase?', a: 'Porque retrasar una senoidal sin(ωt) un tiempo τ es sin(ω(t − τ)) = sin(ωt − ωτ): un desfase de ωτ radianes, mayor cuanto más rápida es la señal.' },
  ],
};

export const R10_BRAZO3D: Lesson = {
  id: 'r10-brazo-3d',
  branch: 'robotica',
  title: 'Brazos en 3D: Denavit-Hartenberg',
  subtitle: 'Tabla DH, IK numérica, trayectorias y par estático',
  minutes: 35,
  prereqs: ['r3-jacobiano'],
  steps: [
    {
      kind: 'hook',
      title: 'Seis motores, una pinza',
      body: md`El brazo de un vehículo de servicio en órbita tiene seis o siete articulaciones. Con el truco del 2R (trigonometría a mano) no se llega lejos. La industria usa una receta que describe **cualquier** brazo en serie con una tabla de 4 números por articulación: la convención de **Denavit-Hartenberg**. Con ella, la cinemática directa es multiplicar matrices.`,
    },
    {
      kind: 'explain',
      title: 'La tabla DH y la cadena de matrices',
      body: md`Cada articulación $i$ se describe con cuatro parámetros: $\theta_i$ (giro alrededor de $z$, lo que mueve el motor), $d_i$ (desplazamiento a lo largo de $z$), $a_i$ (longitud del eslabón a lo largo de $x$) y $\alpha_i$ (torsión entre ejes $z$ consecutivos). Con ellos, la transformación de un eslabón al siguiente es

$$A_i = R_z(\theta_i)\,T_z(d_i)\,T_x(a_i)\,R_x(\alpha_i)$$

y la pinza, en el marco de la base, es el producto de todas:

$$T_{0n} = A_1 A_2 \cdots A_n$$

La última columna de $T_{0n}$ es la **posición** de la pinza; el bloque 3×3 de arriba, su **orientación**.

Para la inversa (IK) se usa el jacobiano $J$ (cómo se mueve la pinza al mover cada motor) con mínimos cuadrados amortiguados (DLS):

$$\Delta\mathbf{q} = J^\top\left(JJ^\top + \lambda^2 I\right)^{-1}\mathbf{e}$$

donde $\mathbf{e}$ es el error de posición y $\lambda$ evita que explote cerca de una singularidad.

Dos usos más del mismo $J$:
- **Par estático**: para que la pinza haga una fuerza $\mathbf{F}$, cada motor debe dar $\boldsymbol\tau = J^\top\mathbf{F}$.
- **Manipulabilidad**: $w = \sqrt{\det(JJ^\top)}$. Si vale 0, el brazo está en una singularidad y hay direcciones a las que no puede moverse.`,
    },
    {
      kind: 'predict',
      prompt: md`Llevas la pinza de A a B interpolando **los ángulos** de los motores en línea recta (trayectoria articular). ¿Qué dibuja la pinza en el espacio?`,
      options: ['Una línea recta de A a B', 'En general, una curva', 'Un círculo exacto', 'Se queda quieta hasta el final'],
      answer: 1,
      reveal: md`La relación entre ángulos y posición es no lineal (senos y cosenos), así que una recta en "espacio de articulaciones" es una curva en el espacio real. Para una recta real hay que resolver la IK en cada instante (trayectoria cartesiana). Es más cara y puede pasar cerca de singularidades, pero no barre zonas imprevistas.`,
    },
    { kind: 'sim', sim: 'arm3d', intro: 'Gira la vista arrastrando. Prueba los presets, abre la tabla DH y cambia un número para ver qué hace.' },
    {
      kind: 'quiz',
      prompt: md`Con el 3R antropomórfico y el codo completamente estirado ($q_3 = 0$), la manipulabilidad vale 0. ¿Qué no puede hacer el brazo en esa postura?`,
      options: ['Girar la base', 'Mover la pinza en la dirección del brazo (alargarse)', 'Subir la pinza', 'Nada: solo es un número'],
      answer: 1,
      feedback: [
        'La base sí puede girar: eso mueve la pinza de lado.',
        'Exacto: estirado del todo, ningún motor puede alargarlo más, y encogerlo un poco tampoco mueve la pinza a lo largo del brazo a primer orden. Esa fila del jacobiano se anula.',
        'Puede subirla girando el hombro.',
        'Es más que un número: cerca de $w = 0$ la IK pide velocidades enormes en los motores.',
      ],
    },
    {
      kind: 'numeric',
      prompt: md`Un brazo 2R plano está estirado en horizontal (1,2 m en total) y sostiene 2 kg en la pinza. ¿Qué par debe dar el motor del hombro? ($g = 9{,}81$ m/s², ignora el peso del brazo)`,
      answer: 23.544,
      tol: 0.01,
      unit: 'N·m',
      hints: ['$\\tau = J^\\top\\mathbf{F}$: para el hombro, es la fuerza por el brazo de palanca.', 'Brazo de palanca: 1,2 m. Fuerza: $2\\cdot9{,}81$ N.'],
      solution: md`$\tau = 2\cdot9{,}81\cdot1{,}2 = 23{,}5$ N·m. Si el brazo apuntara hacia arriba, el par sería 0: la postura cambia mucho la carga de los motores.`,
    },
    {
      kind: 'worked',
      title: 'Cinemática directa con DH a mano',
      intro: md`Un 2R plano: eslabones $a_1 = 1$ m y $a_2 = 0{,}5$ m, con $\alpha = d = 0$. Postura: $\theta_1 = 90°$, $\theta_2 = -90°$.`,
      parts: [
        { text: md`Con $\alpha = d = 0$, $A_i$ es girar $\theta_i$ y avanzar $a_i$ en la nueva dirección $x$.` },
        { text: md`Tras $A_1$: giramos 90° y avanzamos 1 m. El codo está en $(0, 1)$ y el eje $x$ local apunta hacia arriba.` },
        {
          text: md`Tras $A_2$: giramos −90° (el eje $x$ local vuelve a apuntar a la derecha) y avanzamos 0,5 m. La pinza está en $(0{,}5;\ 1)$.`,
          ask: { prompt: md`Te toca: ¿cuál es la coordenada $x$ de la pinza?`, answer: 0.5, tol: 0.01, unit: 'm' },
        },
        {
          text: md`$y = 1$ m: el segundo eslabón es horizontal, así que no cambia la altura.`,
          ask: { prompt: md`¿Y la coordenada $y$?`, answer: 1, tol: 0.01, unit: 'm' },
        },
      ],
      outro: md`Con 6 articulaciones el razonamiento es el mismo, solo que $\alpha \ne 0$ hace que los ejes $z$ se tuerzan. Por eso se automatiza con matrices.`,
    },
    {
      kind: 'kata',
      title: 'Kata: cinemática directa DH',
      body: md`Escribe «dh(a, alpha, d, theta)» que devuelva la matriz 4×4 de un eslabón y calcula la pinza del 3R antropomórfico del taller: filas DH $(a, \alpha, d)$ = $(0, 90°, 0{,}6)$, $(0{,}8, 0, 0)$, $(0{,}6, 0, 0)$, con $q = (30°, 40°, -60°)$. Imprime la altura $z$ de la pinza.`,
      starter: md`import numpy as np
def dh(a, alpha, d, theta):
    # TODO: Rz(theta) Tz(d) Tx(a) Rx(alpha) en una sola matriz 4x4
    return np.eye(4)
q = np.radians([30, 40, -60])
T = dh(0, np.pi / 2, 0.6, q[0]) @ dh(0.8, 0, 0, q[1]) @ dh(0.6, 0, 0, q[2])
print(np.round(T[:3, 3], 4))
print(round(T[2, 3], 4))
`,
      solution: md`import numpy as np
def dh(a, alpha, d, theta):
    ct, st = np.cos(theta), np.sin(theta)
    ca, sa = np.cos(alpha), np.sin(alpha)
    return np.array([[ct, -st * ca, st * sa, a * ct],
                     [st, ct * ca, -ct * sa, a * st],
                     [0, sa, ca, d],
                     [0, 0, 0, 1]])
q = np.radians([30, 40, -60])
T = dh(0, np.pi / 2, 0.6, q[0]) @ dh(0.8, 0, 0, q[1]) @ dh(0.6, 0, 0, q[2])
print(np.round(T[:3, 3], 4))
print(round(T[2, 3], 4))
`,
      hints: [
        'Multiplica las cuatro matrices elementales o escribe directamente el resultado: la primera fila es $[\\cos\\theta,\\ -\\sin\\theta\\cos\\alpha,\\ \\sin\\theta\\sin\\alpha,\\ a\\cos\\theta]$.',
        'Tercera fila: $[0,\\ \\sin\\alpha,\\ \\cos\\alpha,\\ d]$; cuarta: $[0, 0, 0, 1]$.',
        'La pinza queda en (1,019; 0,588; 0,909) m.',
      ],
      check: { prompt: 'Altura z de la pinza', answer: 0.909, tol: 0.002, unit: 'm' },
    },
    {
      kind: 'rpo',
      body: md`Si tu simulador incluye un brazo de captura (o el robot flotante del laboratorio), busca cómo describe su cinemática: ¿tabla DH, URDF o matrices a mano? En órbita, además, la base **no está fija**: al mover el brazo, el satélite reacciona (lo viste en «Brazo en órbita» con el jacobiano generalizado).`,
    },
    { kind: 'reflect', prompt: 'Explica por qué una trayectoria lineal en ángulos no es una línea recta de la pinza, y cuándo preferirías cada una.' },
  ],
  cards: [
    { q: 'Los cuatro parámetros DH', a: 'θ (giro en z), d (desplazamiento en z), a (longitud en x), α (torsión en x).' },
    { q: '¿Cómo se obtiene la pinza en un brazo DH?', a: 'Multiplicando las matrices de cada eslabón: T = A₁A₂⋯Aₙ; la última columna es la posición.' },
    { q: 'Par estático para hacer una fuerza F', a: 'τ = Jᵀ F.' },
    { q: '¿Qué es la manipulabilidad?', a: 'w = √det(JJᵀ). Es 0 en una singularidad.' },
    { q: 'Deduce: ¿por qué τ = JᵀF?', a: 'Por trabajo virtual: la potencia en los motores τ·q̇ debe igualar la de la pinza F·ẋ = F·Jq̇ = (JᵀF)·q̇ para cualquier q̇.' },
  ],
};

/** Ejemplos resueltos con desvanecimiento para lecciones que ya existían (se insertan tras la idea clave). */
export const WORKED_EXTRAS: Record<string, Step> = {
  'c1-cw': {
    kind: 'worked',
    title: 'Cuánto deriva una órbita 100 m más alta',
    intro: md`El caza está en una órbita circular 100 m **más alta** que el objetivo ($x_0 = 100$ m), con $n = 0{,}00113$ rad/s (unos 400 km).`,
    parts: [
      { text: md`Una órbita circular desplazada en $x$ tiene, en Hill, $\dot{y}_0 = -\tfrac32 n x_0 = -0{,}170$ m/s: va más despacio (está más alta).` },
      { text: md`Del término secular de la solución de Hill, $y$ deriva a $\dot{y} = -\tfrac32 n x_0$ de media: se queda atrás 0,170 m/s.` },
      {
        text: md`Por órbita: $\Delta y = -\tfrac32 n x_0 \cdot \tfrac{2\pi}{n} = -3\pi x_0 = -942$ m.`,
        ask: { prompt: md`Te toca: ¿cuántos metros se queda atrás en **una órbita** (valor absoluto)?`, answer: 942.48, tol: 0.01, unit: 'm' },
      },
      {
        text: md`$5000/0{,}1695 = 29\,500$ s ≈ **8,2 h**. Bajar o subir un poco la órbita es la forma más barata de recorrer distancia en V-bar.`,
        ask: { prompt: md`¿Cuántas horas tarda en quedarse 5 km atrás?`, answer: 8.194, tol: 0.01, unit: 'h' },
      },
    ],
    outro: md`Fíjate: el resultado $3\pi x_0$ no depende de $n$. Da igual la altitud: 100 m más alto son ~940 m de retraso por vuelta.`,
  },
  'e3-maniobras': {
    kind: 'worked',
    title: 'Hohmann de 400 km a GEO, paso a paso',
    intro: md`$\mu = 398\,600$ km³/s², $r_1 = 6778$ km (400 km), $r_2 = 42\,164$ km (GEO).`,
    parts: [
      { text: md`Velocidad circular inicial: $v_1 = \sqrt{\mu/r_1} = 7{,}669$ km/s.` },
      { text: md`Elipse de transferencia: $a_t = (r_1 + r_2)/2 = 24\,471$ km. En el perigeo, vis-viva: $v_p = \sqrt{\mu(2/r_1 - 1/a_t)} = 10{,}066$ km/s.` },
      {
        text: md`$\Delta v_1 = v_p - v_1 = 2{,}397$ km/s.`,
        ask: { prompt: md`Te toca: ¿cuánto vale el primer impulso $\Delta v_1$?`, answer: 2.3975, tol: 0.005, unit: 'km/s' },
      },
      {
        text: md`En el apogeo, $v_a = \sqrt{\mu(2/r_2 - 1/a_t)} = 1{,}611$ km/s y la circular GEO es $3{,}075$ km/s: $\Delta v_2 = 1{,}456$ km/s.`,
        ask: { prompt: md`Ahora el segundo: $\Delta v_2 = \sqrt{\mu/r_2} - v_a$.`, answer: 1.4565, tol: 0.005, unit: 'km/s' },
      },
    ],
    outro: md`Total ≈ 3,85 km/s, más de lo que cuesta subir desde la superficie hasta LEO en horizontal. Por eso GEO es "lejos" aunque solo esté a 36 000 km.`,
  },
};

/** Tarjetas de deducción («¿de dónde sale…?») que se añaden a lecciones existentes. */
export const DERIVATION_CARDS: Record<string, { q: string; a: string }[]> = {
  't1-estado': [{ q: 'Deduce: ¿por qué el error global de Euler es proporcional a Δt?', a: 'Cada paso comete un error ~Δt² (ignora la curvatura); en un tiempo T hay T/Δt pasos: Δt²·T/Δt ∝ Δt.' }],
  't4-pid': [{ q: 'Deduce: ¿por qué el término integral elimina el error en régimen permanente?', a: 'Si quedara un error constante, la integral crecería sin límite y el mando también; el único equilibrio posible es error = 0.' }],
  't6-kalman': [{ q: 'Deduce: ¿por qué la ganancia de Kalman es K = P/(P + R) en 1D?', a: 'Es el peso que minimiza la varianza de la mezcla (1−K)x̂ + K z: derivando (1−K)²P + K²R respecto a K e igualando a 0.' }],
  'c1-cw': [{ q: 'Deduce: ¿por qué la condición sin deriva es ẏ₀ = −2n x₀?', a: 'El término secular de y es −(6n x₀ + 3ẏ₀)t; para que se anule, ẏ₀ = −2n x₀.' }],
  'c2-nmc': [{ q: 'Deduce: ¿por qué la elipse de una NMC mide el doble en V-bar que en R-bar?', a: 'Sin deriva, x = A cos(nt) e y = −2A sin(nt) (más un desplazamiento): el semieje en y es 2A.' }],
  'e1-dos-cuerpos': [{ q: 'Deduce la velocidad circular', a: 'Gravedad = fuerza centrípeta: μ/r² = v²/r ⇒ v = √(μ/r).' }],
  'e3-maniobras': [{ q: 'Deduce: ¿por qué los impulsos de Hohmann van en el perigeo y el apogeo?', a: 'Ahí la velocidad es perpendicular al radio: un impulso tangencial cambia solo la energía (a) sin girar la línea de ápsides; es lo más eficiente por el efecto Oberth en el perigeo.' }],
  'r3-jacobiano': [{ q: 'Deduce: ¿por qué DLS no explota en una singularidad?', a: 'Resuelve (JJᵀ + λ²I)y = e: aunque JJᵀ sea singular, sumar λ²I la hace invertible y limita |Δq| a ~|e|/(2λ).' }],
};
