// Lecciones añadidas en la v2 (MPC, brazo en órbita, perturbaciones, validez de Hill, 3D, Monte Carlo, solo ángulos).
import type { Lesson } from './types';
const md = String.raw;

export const T7_MPC: Lesson = {
  id: 't7-mpc',
  branch: 'tronco',
  title: 'Control predictivo (MPC)',
  subtitle: 'Optimizar el futuro respetando restricciones',
  minutes: 18,
  prereqs: ['t5-lqr'],
  steps: [
    {
      kind: 'hook',
      title: 'El LQR no sabe leer señales de tráfico',
      body: md`El LQR es óptimo... mientras no haya límites. En una aproximación real hay **restricciones duras**: empuje máximo, cono de aproximación, velocidad de cierre según la distancia y zonas de exclusión. El **MPC** (Model Predictive Control) resuelve en cada paso un pequeño problema de optimización sobre un horizonte futuro, con esas restricciones dentro, aplica solo el primer mando y repite.`,
    },
    {
      kind: 'predict',
      prompt: 'Te acercas al puerto a 0,6 m/s y tu empuje máximo es pequeño. Un LQR (con saturación) y un MPC usan exactamente los mismos pesos. ¿Qué esperas?',
      options: ['Hacen lo mismo: mismos pesos, mismo resultado', 'El LQR frena tarde (no sabe que el motor satura ni que hay límite de velocidad) y el MPC frena antes', 'El MPC llega antes porque es más agresivo', 'Ambos chocan'],
      answer: 1,
      reveal: md`Sin saturación ni restricciones activas serían casi iguales: el MPC sin restricciones con horizonte largo **es** un LQR. La diferencia aparece cuando el futuro choca con un límite: el MPC lo ve venir dentro de su horizonte y planifica la frenada; el LQR reacciona cuando ya es tarde.`,
    },
    { kind: 'sim', sim: 'mpc', intro: 'Compara las dos trayectorias en el diagrama de fase. Luego reduce N hasta que el MPC deje de ver la frenada.' },
    {
      kind: 'explain',
      title: 'El problema que resuelve el MPC en cada instante',
      body: md`Con el modelo discreto $\mathbf{x}_{k+1} = A\mathbf{x}_k + B\mathbf{u}_k$ y el estado actual medido $\mathbf{x}_0$:

$$\min_{\mathbf{u}_0..\mathbf{u}_{N-1}} \sum_{k=1}^{N} \left(\mathbf{x}_k^T Q\,\mathbf{x}_k + \mathbf{u}_{k-1}^T R\,\mathbf{u}_{k-1}\right)$$
$$\text{sujeto a } |\mathbf{u}_k| \le u_{max},\quad g(\mathbf{x}_k) \le 0 \;(\text{cono, planeo, KOZ...})$$

Se aplica $\mathbf{u}_0$, se mide de nuevo y se vuelve a resolver (**horizonte deslizante**). Con modelo lineal y restricciones lineales es un **QP** (programa cuadrático): solvers como OSQP lo resuelven en milisegundos.

Decisiones de diseño: **horizonte N** (debe "ver" lo suficiente: aquí, el tiempo de frenada), **arranque en caliente** (usar la solución anterior desplazada), **restricciones blandas** (penalizadas) para que siempre haya solución, y **coste terminal** (a menudo la $P$ de Riccati) para garantizar estabilidad.

Este simulador resuelve el problema con gradiente proyectado y el método adjunto (barrido hacia atrás), como un solver de juguete.`,
    },
    {
      kind: 'numeric',
      prompt: 'Vas a 0,6 m/s y tu frenada máxima es 0,02 m/s². ¿A qué distancia mínima del puerto debes empezar a frenar para no chocar?',
      answer: 9,
      tol: 0.02,
      unit: 'm',
      hints: ['$d = v^2/(2a)$.'],
      solution: md`$d = 0{,}36/(2\cdot 0{,}02) = 9$ m, y tardas $0{,}6/0{,}02 = 30$ s. Un horizonte de pocos segundos no ve ese problema hasta que es tarde.`,
    },
    {
      kind: 'quiz',
      prompt: '¿Por qué se suelen usar restricciones "blandas" (penalizadas) en vez de duras?',
      options: ['Porque son más rápidas de escribir', 'Para que el problema siempre tenga solución: si una perturbación te saca de la región factible, el solver no falla', 'Porque las duras no existen en la práctica', 'Para ahorrar combustible'],
      answer: 1,
      feedback: [
        'No es una cuestión de comodidad.',
        'Exacto. Un QP infactible a bordo es un fallo grave: con restricciones blandas el MPC devuelve "lo menos malo" y vuelve a la región permitida.',
        'Las duras existen (el empuje máximo lo es), pero las de estado suelen suavizarse.',
        'No es su objetivo principal.',
      ],
    },
    {
      kind: 'rpo',
      body: md`El MPC es el estándar moderno de investigación en guiado y control de RPO: cono de aproximación como restricción lineal, KOZ como restricción no convexa (linealizada), empuje on/off mediante MPC entero-mixto o modulado. Si tu simulador tiene un modo de guiado optimizado, busca qué solver usa, qué horizonte y cómo garantiza la factibilidad. Pregunta útil: ¿qué pasa si el solver no converge a tiempo?`,
    },
    {
      kind: 'kata',
      title: 'Kata: MPC con OSQP o cvxpy',
      body: md`Con §cvxpy§ formula el MPC del reto (doble integrador, $|u| \le 0{,}02$, cierre $\le 0{,}02 + 0{,}04x$) y compáralo con este solver. Después pásalo a las ecuaciones de Hill en 2D con un cono de ±10° como restricción lineal.`,
    },
    { kind: 'reflect', prompt: '¿En qué se parecen y en qué se diferencian el LQR y el MPC? ¿Cuándo merece la pena el coste de cálculo del MPC?' },
  ],
  cards: [
    { q: '¿Qué es el horizonte deslizante del MPC?', a: 'Optimizar N pasos, aplicar solo el primer mando, medir y repetir.' },
    { q: 'MPC lineal con restricciones lineales es un...', a: 'Programa cuadrático (QP), resoluble en ms (OSQP, qpOASES).' },
    { q: '¿Por qué restricciones blandas?', a: 'Para garantizar que el problema siempre tenga solución (factibilidad).' },
  ],
};

export const R7_BRAZO_ORBITAL: Lesson = {
  id: 'r7-brazo-orbital',
  branch: 'robotica',
  title: 'Brazos en órbita',
  subtitle: 'Base flotante, momento y jacobiano generalizado',
  minutes: 16,
  prereqs: ['r3-jacobiano'],
  steps: [
    {
      kind: 'hook',
      title: 'Empujas y te empujan',
      body: md`En tierra, la base del brazo está atornillada al suelo. En órbita, el brazo va montado en un satélite que **flota**: cada movimiento del brazo hace girar y desplazarse la base en sentido contrario, porque el momento lineal y angular del conjunto se conserva. Si controlas el brazo como si la base estuviera fija, fallarás la captura.`,
    },
    {
      kind: 'predict',
      prompt: 'Extiendes el brazo hacia delante en un satélite que flota libremente. ¿Qué hace la base?',
      options: ['Nada', 'Retrocede y gira, de modo que el centro de masas del conjunto no se mueve', 'Avanza con el brazo', 'Solo gira, no se desplaza'],
      answer: 1,
      reveal: md`Sin fuerzas externas, el **centro de masas del sistema** está quieto (cruz verde en la simulación) y el momento angular total sigue siendo cero. La base retrocede y gira para compensar. Cuanto más pesada la base respecto al brazo, menor es el efecto.`,
    },
    { kind: 'sim', sim: 'floatarm', intro: 'Prueba primero con el jacobiano de base fija y mira cómo se curva la punta. Luego usa J*.' },
    {
      kind: 'explain',
      title: 'El jacobiano generalizado (Umetani-Yoshida)',
      body: md`Coordenadas: base $\mathbf{x}_b$ (posición y actitud) y articulaciones $\mathbf{q}_m$. El momento total es lineal en las velocidades:

$$\begin{bmatrix}\mathbf{P}\\ \mathbf{L}\end{bmatrix} = M_b\,\dot{\mathbf{x}}_b + M_m\,\dot{\mathbf{q}}_m = 0 \;\Rightarrow\; \dot{\mathbf{x}}_b = -M_b^{-1}M_m\,\dot{\mathbf{q}}_m$$

La velocidad de la punta es $\dot{\mathbf{p}} = J_b\dot{\mathbf{x}}_b + J_m\dot{\mathbf{q}}_m$, así que

$$\dot{\mathbf{p}} = \underbrace{\left(J_m - J_b M_b^{-1} M_m\right)}_{J^*}\dot{\mathbf{q}}_m$$

$J^*$ depende de las **masas e inercias**, no solo de la geometría: la cinemática se vuelve dinámica. Tiene sus propias **singularidades dinámicas**, que dependen de la trayectoria.

Estrategias reales: base libre (lo de esta simulación), base con **control de actitud** activo (las ruedas compensan, pero pueden saturarse), o planificar trayectorias de **reacción nula** que no perturban la actitud.`,
    },
    {
      kind: 'numeric',
      prompt: 'Brazo de 18 kg sobre una base de 60 kg, en traslación pura. Si el centro de masas del brazo avanza 1 m respecto a la base, ¿cuánto retrocede la base?',
      answer: 0.231,
      tol: 0.02,
      unit: 'm',
      hints: ['El CM del conjunto no se mueve: $m_b\\Delta x_b + m_a(\\Delta x_b + 1) = 0$.'],
      solution: md`$\Delta x_b = -m_a/(m_a + m_b) = -18/78 = -0{,}231$ m.`,
    },
    {
      kind: 'quiz',
      prompt: 'Durante la captura, el satélite base debe mantener la antena apuntando a tierra. ¿Qué opción NO ayuda?',
      options: ['Activar el control de actitud con ruedas durante la maniobra', 'Planificar trayectorias de reacción nula', 'Mover el brazo más deprisa', 'Hacer la base mucho más pesada que el brazo'],
      answer: 2,
      feedback: [
        'Sí ayuda: las ruedas absorben el momento (hasta saturar).',
        'Sí ayuda: existen trayectorias que no perturban la actitud.',
        'Correcto: la rotación final de la base depende del camino, no de la velocidad. Ir más rápido solo exige más par a las ruedas.',
        'Sí ayuda: la perturbación escala con la relación de masas e inercias.',
      ],
    },
    {
      kind: 'rpo',
      body: md`Las misiones de servicio en órbita (OSAM, MEV, ClearSpace) combinan RPO + captura: el perseguidor se mantiene en un punto relativo con las ecuaciones de Hill mientras el brazo captura. Si tu simulador modela la captura, mira si incluye el acoplamiento dinámico base-brazo y cómo se gestiona el momento del objetivo que gira (tumbling) tras el agarre.`,
    },
    { kind: 'reflect', prompt: 'Explica por qué en órbita la cinemática de un brazo depende de las masas y en tierra no.' },
  ],
  cards: [
    { q: 'Jacobiano generalizado', a: 'J* = J_m − J_b M_b⁻¹ M_m: incluye la reacción de la base flotante.' },
    { q: '¿Qué se conserva en un brazo sobre base flotante?', a: 'El momento lineal (el CM no se mueve) y el angular del conjunto.' },
    { q: '¿Qué son las trayectorias de reacción nula?', a: 'Movimientos del brazo que no cambian la actitud de la base.' },
  ],
};

export const E7_PERTURBACIONES: Lesson = {
  id: 'e7-perturbaciones',
  branch: 'espacio',
  title: 'Perturbaciones: J2 y compañía',
  subtitle: 'Precesión nodal, sol-síncronas y rozamiento',
  minutes: 15,
  prereqs: ['e2-elementos'],
  steps: [
    {
      kind: 'hook',
      title: 'La Tierra no es una esfera',
      body: md`La Tierra está achatada: unos 21 km más ancha en el ecuador que entre polos. Ese abultamiento (el término **J2** del campo gravitatorio) hace que el plano de las órbitas gire lentamente. Lejos de ser un problema, se aprovecha: las órbitas **sol-síncronas** usan J2 para ver siempre la Tierra a la misma hora solar.`,
    },
    {
      kind: 'predict',
      prompt: 'Para una órbita prograda (i < 90°), ¿hacia dónde se mueve el nodo ascendente por J2?',
      options: ['Hacia el este', 'Hacia el oeste (regresión nodal)', 'No se mueve', 'Depende de la altitud'],
      answer: 1,
      reveal: md`$\dot\Omega = -\tfrac{3}{2} n J_2 (R/p)^2 \cos i$: con $i < 90°$, $\cos i > 0$ y el nodo **regresa** (hacia el oeste). La ISS pierde unos 5°/día. Con $i > 90°$ (retrógrada) avanza hacia el este: así se consigue seguir al Sol.`,
    },
    { kind: 'sim', sim: 'j2' },
    {
      kind: 'explain',
      title: 'Tasas seculares por J2',
      body: md`Promediando sobre una órbita, J2 no cambia $a$, $e$ ni $i$, pero hace girar el nodo y el periapsis:

$$\dot\Omega = -\frac{3}{2}\,n J_2\left(\frac{R_\oplus}{p}\right)^2\cos i, \qquad \dot\omega = \frac{3}{4}\,n J_2\left(\frac{R_\oplus}{p}\right)^2(5\cos^2 i - 1)$$

con $J_2 = 1{,}0826\times 10^{-3}$ y $p = a(1-e^2)$.

- **Sol-síncrona**: $\dot\Omega = +0{,}9856$ °/día ⇒ $i \approx 97$–$99°$ en LEO.
- **Inclinación crítica** $i = 63{,}4°$: $\dot\omega = 0$, el apogeo no se mueve (Molniya).

**Otras perturbaciones**: rozamiento atmosférico (baja $a$; dominante por debajo de ~500 km y muy variable con la actividad solar), presión de radiación solar, tercer cuerpo (Luna y Sol, dominante en GEO) y armónicos superiores.`,
    },
    {
      kind: 'numeric',
      prompt: 'Una órbita con i = 60° tiene Ω̇ = −2 °/día. A la misma altitud, ¿cuánto vale Ω̇ con i = 120°?',
      answer: 2,
      tol: 0.01,
      unit: '°/día',
      hints: ['$\\dot\\Omega \\propto \\cos i$, y $\\cos 120° = -\\cos 60°$.'],
      solution: md`Cambia de signo: $+2$ °/día. Por eso las sol-síncronas son retrógradas.`,
    },
    {
      kind: 'quiz',
      prompt: 'En un rendezvous en LEO, perseguidor y objetivo están a pocos km. ¿Afecta J2 al movimiento relativo?',
      options: ['No, les afecta igual a los dos', 'Sí, por las pequeñas diferencias de órbita (sobre todo en a, i y Ω): aparecen derivas relativas que las ecuaciones de Hill no modelan', 'Solo en GEO', 'Solo si hay rozamiento'],
      answer: 1,
      feedback: [
        'Les afecta casi igual, pero el "casi" importa a lo largo de días.',
        'Exacto: J2 diferencial produce derivas de metros a kilómetros por día. Por eso existen modelos de movimiento relativo con J2 (Schweighart-Sedwick, Gim-Alfriend).',
        'En GEO domina el tercer cuerpo, no J2.',
        'El rozamiento diferencial es otro efecto (por distinto coeficiente balístico).',
      ],
    },
    {
      kind: 'rpo',
      body: md`En tu simulador: ¿se propaga la verdad con J2 y rozamiento mientras el guiado usa las ecuaciones de Hill? Esa diferencia **modelo de guiado ≠ mundo real** es exactamente lo que deben absorber la navegación y las correcciones. El rozamiento diferencial (por distinta relación área/masa) es la perturbación relativa dominante en LEO bajo.`,
    },
    {
      kind: 'kata',
      title: 'Kata: propagador con J2',
      body: md`Añade la aceleración de J2 a tu propagador RK4 y propaga una órbita de 700 km e i = 98,19° durante 30 días. Calcula Ω(t) con tu §rv2coe§ y comprueba que sube unos 0,9856°/día.`,
    },
    { kind: 'reflect', prompt: 'Explica cómo algo "malo" (el achatamiento terrestre) se convierte en una herramienta para las órbitas sol-síncronas.' },
  ],
  cards: [
    { q: 'Regresión nodal por J2', a: 'Ω̇ = −1,5 n J2 (R/p)² cos i' },
    { q: 'Inclinación crítica', a: '63,4° (ω̇ = 0): usada por Molniya.' },
    { q: 'Condición sol-síncrona', a: 'Ω̇ = +0,9856 °/día ⇒ i ≈ 97–99° en LEO.' },
    { q: 'Perturbación relativa dominante en LEO bajo', a: 'El rozamiento diferencial (distinto coeficiente balístico).' },
  ],
};

export const C1B_VALIDEZ: Lesson = {
  id: 'c1b-validez',
  branch: 'rpo',
  title: '¿Hasta dónde vale Hill?',
  subtitle: 'Linealización, coordenadas curvilíneas y errores',
  minutes: 15,
  prereqs: ['c1-cw'],
  steps: [
    {
      kind: 'hook',
      title: 'Todo modelo es falso, pero algunos son útiles',
      body: md`Las ecuaciones de Hill salen de **linealizar** la gravedad alrededor de la órbita del objetivo, y suponen además que esa órbita es circular. Funcionan de maravilla a cientos de metros. Pero, ¿a 5 km? ¿a 50 km? Si tu simulador planifica con Hill y el mundo es no lineal, necesitas saber cuánto te equivocas.`,
    },
    {
      kind: 'predict',
      prompt: 'Si duplicas la distancia entre perseguidor y objetivo, ¿cómo crece el error de las ecuaciones de Hill?',
      options: ['Igual', 'El doble', 'Unas cuatro veces', 'Diez veces'],
      answer: 2,
      reveal: md`Los términos que se desprecian al linealizar son de **segundo orden** en la separación ($\rho^2/a$), así que el error crece aproximadamente con el cuadrado: duplicar la distancia cuadruplica el error. Lo verás en el test de escala de la simulación.`,
    },
    { kind: 'sim', sim: 'hillcmp' },
    {
      kind: 'explain',
      title: 'De dónde salen los errores',
      body: md`Desarrollando la gravedad del perseguidor alrededor del objetivo:

$$-\frac{\mu(\mathbf{r}_t + \boldsymbol\rho)}{|\mathbf{r}_t + \boldsymbol\rho|^3} = -\frac{\mu\mathbf{r}_t}{r_t^3} + \underbrace{\frac{\mu}{r_t^3}\left(3(\hat{\mathbf{r}}_t\cdot\boldsymbol\rho)\hat{\mathbf{r}}_t - \boldsymbol\rho\right)}_{\text{Hill (lineal)}} + \mathcal{O}\!\left(\frac{\rho^2}{r_t^2}\right)$$

Tres fuentes de error:
1. **No linealidad** ($\rho^2/a$): domina a varios km.
2. **Coordenadas rectilíneas**: un punto "1 km detrás en línea recta" está en realidad **más alto** que la órbita (la órbita es curva) y deriva. En **coordenadas curvilíneas** (arco y diferencia de radio) Hill funciona mucho mejor en V-bar.
3. **Excentricidad del objetivo**: con $e \ne 0$ hay que usar Tschauner-Hempel o Yamanaka-Ankersen. En la simulación, sube la excentricidad del objetivo: con e = 0,05 y 1 km, Hill falla por kilómetros y el modelo lineal elíptico por menos de 2 m.

Y además están las perturbaciones diferenciales (J2, rozamiento), que no aparecen en Hill.`,
    },
    {
      kind: 'numeric',
      prompt: 'Con cierta geometría, el error de Hill tras una órbita es de 10 m a 1,7 km de separación. ¿Qué error esperas a 17 km?',
      answer: 1000,
      tol: 0.05,
      unit: 'm',
      hints: ['El error escala con $\\rho^2$.', '17 km es 10 veces 1,7 km.'],
      solution: md`$10 \cdot 10^2 = 1000$ m. A esas distancias se usan modelos no lineales o Lambert.`,
    },
    {
      kind: 'quiz',
      prompt: 'Estás 20 km detrás del objetivo, exactamente en su misma órbita circular. En coordenadas rectilíneas Hill predice que te quedas quieto, pero la simulación no lineal muestra deriva. ¿Por qué?',
      options: ['Porque J2 lo perturba', 'Porque "20 km detrás en línea recta" no está en la órbita: está ~30 m por encima, en otra órbita con otro periodo', 'Por error numérico', 'Hill no vale nunca para V-bar'],
      answer: 1,
      feedback: [
        'La simulación no incluye J2.',
        'Exacto: $\\Delta r \\approx \\rho^2/(2a) = 400/13556$ km ≈ 30 m. Con coordenadas curvilíneas el problema desaparece. Por eso muchos simuladores usan curvilíneas para trayectorias largas en V-bar.',
        'El integrador es RK4 con paso pequeño: el error numérico es despreciable.',
        'Vale muy bien si se usan coordenadas curvilíneas o distancias cortas.',
      ],
    },
    {
      kind: 'rpo',
      body: md`Preguntas para tu simulador: ¿las ecuaciones de Hill se usan solo para **guiado** a bordo y la verdad se propaga no linealmente? ¿En qué coordenadas (rectilíneas o curvilíneas)? ¿Hay un umbral de distancia a partir del cual cambia de modelo? ¿El objetivo está en una órbita casi circular? Si $e > 0{,}001$ aprox., conviene revisar si se usa Yamanaka-Ankersen.`,
    },
    {
      kind: 'kata',
      title: 'Kata: mapa de validez',
      body: md`Barre separaciones de 100 m a 50 km y los tres escenarios de la simulación. Grafica el error tras una órbita en escala log-log: deberías ver pendiente 2. Repite añadiendo J2 a la verdad.`,
    },
    { kind: 'reflect', prompt: '¿Por qué las coordenadas curvilíneas mejoran tanto las ecuaciones de Hill en trayectorias a lo largo de la V-bar?' },
  ],
  cards: [
    { q: '¿Cómo escala el error de las ecuaciones de Hill con la separación?', a: 'Aproximadamente con ρ²/a (segundo orden).' },
    { q: 'Rectilíneas vs curvilíneas en Hill', a: 'En curvilíneas (arco, Δr), una posición en V-bar está en la misma órbita: Hill acierta mucho más.' },
    { q: 'Modelo para objetivo en órbita excéntrica', a: 'Tschauner-Hempel / Yamanaka-Ankersen.' },
  ],
};

export const C2B_3D: Lesson = {
  id: 'c2b-3d',
  branch: 'rpo',
  title: 'Fuera del plano: elipses de seguridad',
  subtitle: 'El eje H y la separación de vectores e/i',
  minutes: 16,
  prereqs: ['c2-nmc'],
  steps: [
    {
      kind: 'hook',
      title: 'La tercera dimensión salva misiones',
      body: md`El balón de rugby rodea al objetivo... pero en el plano cruza **dos veces por órbita** el eje V-bar. Si hay incertidumbre en la deriva (y siempre la hay), cada cruce es una oportunidad de colisión. La solución clásica (TanDEM-X, PRISMA, inspecciones de la ISS) es añadir movimiento **fuera del plano**, desfasado con el radial: una hélice que nunca pasa por el eje V-bar.`,
    },
    {
      kind: 'predict',
      prompt: 'Das a la vez un impulso radial (+R) y uno normal (+H). ¿Cuándo vuelve el perseguidor a pasar por el eje V-bar (x = 0 y z = 0)?',
      options: ['Nunca', 'Cada media órbita, porque x y z se anulan a la vez', 'Solo una vez', 'Cada cuarto de órbita'],
      answer: 1,
      reveal: md`Los dos impulsos generan senos en fase: $x \propto \sin nt$ y $z \propto \sin nt$, que se anulan **a la vez** cada media órbita: cruzas el eje V-bar igual que antes. Hay que **desfasar** 90°: impulso normal cuando la radial es máxima (un cuarto de órbita después).`,
    },
    { kind: 'sim', sim: 'cw3d' },
    {
      kind: 'explain',
      title: 'Movimiento fuera del plano y separación e/i',
      body: md`La tercera ecuación de Hill está desacoplada: un oscilador armónico con la frecuencia orbital,

$$\ddot z + n^2 z = a_z \;\Rightarrow\; z(t) = z_0\cos nt + \frac{\dot z_0}{n}\sin nt$$

Físicamente es una pequeña **diferencia de inclinación o de nodo** entre las dos órbitas.

La elipse en el plano viene de una **diferencia de excentricidad**. Escribiendo ambos movimientos como vectores de fase:

- vector de excentricidad relativa $\delta\mathbf{e}$ → movimiento en R (y V)
- vector de inclinación relativa $\delta\mathbf{i}$ → movimiento en H

Si $\delta\mathbf{e} \parallel \delta\mathbf{i}$ (paralelos o antiparalelos), R y H nunca se anulan a la vez: la distancia mínima al eje V-bar es $\min(|\delta e|, |\delta i|)\cdot a$. Es la **separación e/i** de D'Amico y Montenbruck, usada en vuelo en formación real.`,
    },
    {
      kind: 'numeric',
      prompt: 'Con n = 0,001131 rad/s, ¿qué amplitud fuera del plano (m) produce un impulso normal de 5 cm/s desde z = 0?',
      answer: 44.2,
      tol: 0.02,
      unit: 'm',
      hints: ['$A_z = \\dot z_0/n$.'],
      solution: md`$A_z = 0{,}05/0{,}001131 = 44{,}2$ m.`,
    },
    {
      kind: 'quiz',
      prompt: '¿Por qué la separación e/i protege incluso si la deriva a lo largo de la V-bar es incierta?',
      options: ['Porque elimina la deriva', 'Porque la protección viene de R y H, que no dependen de la deriva en V: aunque te desplaces en V-bar, nunca pasas por el eje', 'Porque aumenta la distancia en V', 'No protege'],
      answer: 1,
      feedback: [
        'La deriva en V sigue existiendo.',
        'Exacto: la incertidumbre más grande en RPO suele estar en V (deriva por errores de semieje mayor). Separar en el plano R-H hace la seguridad insensible a ella.',
        'No necesariamente.',
        'Sí protege; por eso se usa en vuelo real.',
      ],
    },
    {
      kind: 'rpo',
      body: md`En tu simulador: ¿se modela el eje fuera del plano? ¿Se diseñan las trayectorias de inspección con separación e/i? Revisa el uso de **elementos orbitales relativos (ROE)**: una forma alternativa de las ecuaciones de Hill, muy usada para formaciones y RPO de largo alcance.`,
    },
    { kind: 'reflect', prompt: 'Explica con un dibujo mental por qué hay que desfasar 90° el movimiento radial y el normal.' },
  ],
  cards: [
    { q: 'Ecuación de Hill fuera del plano', a: 'z̈ + n²z = a_z: oscilador armónico con frecuencia n.' },
    { q: '¿Qué es la separación e/i?', a: 'δe paralelo a δi: R y H nunca se anulan a la vez ⇒ nunca cruzas el eje V-bar.' },
    { q: 'Amplitud por un impulso normal', a: 'A_z = ż₀/n' },
  ],
};

export const C3B_MONTECARLO: Lesson = {
  id: 'c3b-montecarlo',
  branch: 'rpo',
  title: 'Dispersiones y Monte Carlo',
  subtitle: 'Errores de ejecución, navegación y correcciones',
  minutes: 15,
  prereqs: ['c3-guiado'],
  steps: [
    {
      kind: 'hook',
      title: 'El plan perfecto no existe',
      body: md`El guiado de dos impulsos calcula un Δv exacto. Los propulsores dan un 3 % más o menos, apuntan con 1° de error y el navegador no sabe exactamente dónde estás. ¿Llegarás? La única forma honesta de responder es simular **cientos de casos** con errores aleatorios: un **Monte Carlo**, la herramienta central de la verificación GNC.`,
    },
    {
      kind: 'predict',
      prompt: 'Sin correcciones intermedias, con errores típicos de 3 % y 1°, ¿qué fracción de llegadas cae dentro de ±15 m tras una transferencia de 1,9 km?',
      options: ['Casi todas (> 95 %)', 'Alrededor de la mitad', 'Muy pocas (< 10 %)', 'Ninguna'],
      answer: 2,
      reveal: md`Un 3 % de un impulso de ~0,54 m/s son 16 mm/s; propagados media órbita (46 min) se convierten en decenas de metros. Sin corregir, casi nadie acierta. Una **corrección intermedia** con el estado medido lo arregla... si eliges bien cuándo.`,
    },
    { kind: 'sim', sim: 'montecarlo' },
    {
      kind: 'explain',
      title: 'Cómo leer un Monte Carlo',
      body: md`Cada caso muestrea los errores (gaussianos) y simula la misión completa. Resultados típicos: **probabilidad de éxito**, Δv medio y percentil 99, y nube de llegada (su covarianza).

**Elegir el momento de la corrección** es un compromiso:
- **Pronto**: el error de navegación en velocidad tiene mucho tiempo para crecer hasta la llegada.
- **Tarde**: la corrección es grande (más Δv y más error de ejecución, que es proporcional al Δv).

**Cuántos casos**: la incertidumbre de una probabilidad estimada es $\sqrt{p(1-p)/N}$. Para afirmar "99,7 % de éxito" con confianza necesitas miles de casos.

Complemento analítico: la **covarianza lineal** $P_f = \Phi P_0 \Phi^T$ predice la nube sin muestrear; el Monte Carlo la verifica e incluye las no linealidades.`,
    },
    {
      kind: 'numeric',
      prompt: 'Lanzas 300 casos y fallan 6. ¿Cuál es la desviación típica (en %) de tu estimación de la probabilidad de éxito?',
      answer: 0.81,
      tol: 0.03,
      unit: '%',
      hints: ['$p = 294/300 = 0{,}98$.', '$\\sigma = \\sqrt{p(1-p)/N}$.'],
      solution: md`$\sqrt{0{,}98\cdot 0{,}02/300} = 0{,}0081$, es decir, $0{,}81$ %. Tu "98 %" es en realidad 98 ± 1,6 % (2σ).`,
    },
    {
      kind: 'quiz',
      prompt: 'Activas la corrección muy tarde (95 % de T) y el éxito sigue siendo alto, pero el Δv medio se dispara. ¿Por qué?',
      options: ['Por error numérico', 'Porque corregir una desviación grande en poco tiempo exige un impulso grande', 'Porque el navegador empeora', 'Porque la órbita cambia'],
      answer: 1,
      feedback: [
        'No es numérico.',
        'Exacto: mover X metros en poco tiempo cuesta mucho Δv (y a eso se suma su propio error de ejecución).',
        'El navegador tiene el mismo error.',
        'La dinámica es la misma.',
      ],
    },
    {
      kind: 'rpo',
      body: md`¿Tiene tu simulador un modo Monte Carlo o de dispersiones? Es la base de las campañas de verificación (análisis de colisión, presupuestos de Δv con margen y tasas de éxito). Revisa qué errores se dispersan (sensores, propulsores, masas, tiempos) y con qué distribuciones.`,
    },
    {
      kind: 'kata',
      title: 'Kata: covarianza lineal frente a Monte Carlo',
      body: md`Para la transferencia sin corrección, propaga la covarianza del error del Δv₁ con la matriz de transición de Hill ($P_f = \Phi_{rv} P_v \Phi_{rv}^T$) y dibuja su elipse 3σ sobre la nube del Monte Carlo. ¿Coinciden?`,
    },
    { kind: 'reflect', prompt: '¿Por qué hace falta un Monte Carlo si ya tenemos las ecuaciones de la covarianza?' },
  ],
  cards: [
    { q: 'Incertidumbre de una probabilidad estimada por Monte Carlo', a: 'σ = √(p(1−p)/N)' },
    { q: 'Compromiso de la corrección intermedia', a: 'Pronto: crece el error de navegación. Tarde: Δv y error de ejecución grandes.' },
    { q: 'Propagación lineal de covarianza', a: 'P_f = Φ P₀ Φᵀ' },
  ],
};

export const C5B_ANGULOS: Lesson = {
  id: 'c5b-angulos',
  branch: 'rpo',
  title: 'Navegación solo con ángulos',
  subtitle: 'Observabilidad: maniobrar para ver la distancia',
  minutes: 15,
  prereqs: ['c5-nav-relativa'],
  steps: [
    {
      kind: 'hook',
      title: 'Una cámara no tiene profundidad',
      body: md`Las cámaras son ligeras, baratas y ven desde muy lejos, pero solo miden **direcciones**. Para inspeccionar un objeto no cooperativo (basura espacial, un satélite averiado) a menudo es todo lo que tienes. ¿Cómo sabes a qué distancia está?`,
    },
    {
      kind: 'predict',
      prompt: 'Estás quieto en la V-bar mirando al objetivo con una cámara durante horas. ¿Mejora tu estimación de la distancia?',
      options: ['Sí, poco a poco', 'No: desde el punto de espera el ángulo es siempre el mismo, sea cual sea la distancia', 'Sí, muy rápido', 'Depende de la cámara'],
      answer: 1,
      reveal: md`Estar quieto a 300 m o a 500 m produce exactamente las mismas medidas angulares. Ninguna cantidad de datos rompe esa ambigüedad: la distancia **no es observable**. Hace falta una maniobra **conocida**.`,
    },
    { kind: 'sim', sim: 'angles' },
    {
      kind: 'explain',
      title: 'Por qué la maniobra hace observable la distancia',
      body: md`Las ecuaciones de Hill son lineales y homogéneas: si $\mathbf{x}(t)$ es solución, $k\,\mathbf{x}(t)$ también lo es, y produce los **mismos ángulos**. Así que, sin empuje, la escala es invisible.

Un impulso conocido $\Delta\mathbf{v}$ añade un movimiento de **amplitud absoluta conocida** (p. ej. $\Delta v/n$ metros en R). Que ese movimiento abarque 5° o 2,5° vista desde el perseguidor te dice si estás a 500 o a 1000 m. Ese impulso no escala con $k$ y rompe la simetría.

Consecuencias prácticas:
- Se **diseñan las maniobras** para maximizar la observabilidad (además de para moverse).
- El estado inicial de velocidad debe conocerse bien (o la escala se confunde con él).
- La **ganancia de información** se cuantifica con la covarianza o la matriz de Fisher.

Misiones reales: ARGON (DLR, en PRISMA) y AVANTI demostraron rendezvous solo con ángulos desde decenas de km.`,
    },
    {
      kind: 'numeric',
      prompt: 'A 500 m en la V-bar das un impulso radial de 5 cm/s (n = 0,001131 rad/s). ¿Qué amplitud angular (°) tendrá la oscilación radial vista desde el perseguidor?',
      answer: 5.05,
      tol: 0.03,
      unit: '°',
      hints: ['Amplitud radial $A = \\Delta v/n$.', 'Ángulo ≈ $\\arctan(A/500)$.'],
      solution: md`$A = 0{,}05/0{,}001131 = 44{,}2$ m; $\arctan(44{,}2/500) = 5{,}05°$. Con 0,2° de ruido, la señal es 25 veces mayor que el ruido en cada foto.`,
    },
    {
      kind: 'quiz',
      prompt: 'Antes de la maniobra, el filtro cree que estás a 300 m ± 200 m (en realidad 500 m). ¿Qué debería mostrar su banda ±2σ si el filtro es consistente?',
      options: ['Se estrecha alrededor de 300 m', 'Sigue ancha (sin información) y contiene los 500 m reales', 'Se va a cero', 'Oscila'],
      answer: 1,
      feedback: [
        'Eso sería un filtro sobreconfiado: muy peligroso.',
        'Correcto: un filtro honesto no inventa información. Tras la maniobra, la banda se estrecha y converge a 500 m.',
        'Imposible sin información.',
        'No hay motivo para que oscile.',
      ],
    },
    {
      kind: 'rpo',
      body: md`Si tu simulador incluye cámaras, revisa cómo se inicializa la distancia (lidar en el tramo final, radar o una estimación inicial) y si el guiado tiene en cuenta la observabilidad. Pista para el trabajo: compara la covarianza del filtro con el error real en un Monte Carlo (NEES). Un navegador solo con ángulos mal ajustado suele ser sobreconfiado en la distancia.`,
    },
    { kind: 'reflect', prompt: 'Explica con un ejemplo cotidiano (por ejemplo, con un solo ojo) por qué moverse ayuda a estimar distancias.' },
  ],
  cards: [
    { q: '¿Por qué la distancia no es observable solo con ángulos y sin maniobras?', a: 'Hill es lineal y homogénea: escalar la trayectoria da los mismos ángulos.' },
    { q: '¿Qué rompe la ambigüedad de escala?', a: 'Un impulso de Δv conocido: añade un movimiento de amplitud absoluta (Δv/n).' },
    { q: 'Misiones que demostraron rendezvous solo con ángulos', a: 'ARGON (PRISMA) y AVANTI (DLR).' },
  ],
};
