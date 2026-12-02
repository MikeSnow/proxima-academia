import type { Lesson } from './types';
const md = String.raw;

export const RPO: Lesson[] = [
  {
    id: 'c1-cw',
    branch: 'rpo',
    title: 'Ecuaciones de Hill (CW)',
    subtitle: 'Movimiento relativo en el marco de Hill / LVLH',
    minutes: 20,
    prereqs: ['e3-maniobras', 't2-marcos'],
    steps: [
      {
        kind: 'hook',
        title: 'Gemini 4: el primer intento',
        body: md`En 1965, el astronauta de Gemini 4 intentó acercarse a la etapa superior de su cohete apuntando y acelerando hacia ella, como haría un piloto de avión. Cuanto más empujaba, más se alejaba. Gastó la mitad del combustible y desistió.

Le faltaban las **ecuaciones de Hill**, también llamadas de **Clohessy-Wiltshire** o **HCW**: el movimiento relativo entre dos órbitas cercanas. Son las que usa tu simulador. Las vas a sentir antes de verlas.`,
      },
      {
        kind: 'predict',
        prompt: 'Estás 1 km detrás del objetivo en su misma órbita. Das un impulso +V (hacia delante, hacia el objetivo). ¿Qué ocurre durante la siguiente órbita?',
        options: ['Te acercas en línea recta', 'Subes (+R), te frenas respecto a él y acabas MÁS lejos, detrás', 'Bajas y te adelantas', 'No pasa nada perceptible'],
        answer: 1,
        reveal: md`Un impulso prograde sube tu órbita: mayor periodo, vas "más lento" en promedio. En el marco del objetivo te ves subir y deslizarte hacia atrás: tras una órbita estás $6\pi\,\Delta v/n$ más atrás. Es la paradoja del satélite vista de cerca. Para avanzar... ¡hay que empujar hacia atrás!`,
      },
      { kind: 'sim', sim: 'cw', mode: 'explore', intro: 'Pista: hay dos estrategias. Una rápida y cara (radial) y otra lenta y barata (tangencial).' },
      {
        kind: 'explain',
        title: 'Las ecuaciones de Hill (Hill-Clohessy-Wiltshire)',
        body: md`**Un nombre, tres apellidos**: G. W. Hill las dedujo en 1878 para estudiar la Luna perturbada por el Sol; Clohessy y Wiltshire (1960) las aplicaron al rendezvous y dieron la solución cerrada. Por eso se oye "ecuaciones de Hill", "CW" o "HCW", y "marco de Hill" para el marco RIC/LVLH. Las "órbitas de Hill" o trayectorias relativas son sus soluciones (elipses 2:1, derivas, saltos).

Marco **LVLH/Hill/RIC** centrado en el objetivo (órbita circular, movimiento medio $n = \sqrt{\mu/a^3}$): $x$ radial (+R, hacia fuera), $y$ a lo largo de la velocidad (V-bar), $z$ normal al plano (H-bar).

$$\ddot{x} - 3n^2x - 2n\dot{y} = a_x, \qquad \ddot{y} + 2n\dot{x} = a_y, \qquad \ddot{z} + n^2 z = a_z$$

Solución sin empuje (coseno $c = \cos nt$, seno $s = \sin nt$):

$$x(t) = (4-3c)\,x_0 + \frac{s}{n}\dot{x}_0 + \frac{2}{n}(1-c)\,\dot{y}_0$$
$$y(t) = 6(s - nt)\,x_0 + y_0 - \frac{2}{n}(1-c)\,\dot{x}_0 + \frac{4s - 3nt}{n}\dot{y}_0$$

Lecturas clave:
- Los términos con $t$ suelto son **deriva secular**: $\dot{y}_{deriva} = -(6n x_0 + 3\dot{y}_0)$. Más alto ⇒ derivas hacia atrás.
- Estar parado en la V-bar ($x = 0$, $\mathbf{v} = 0$) es un **equilibrio**. En la R-bar no: necesitas empuje continuo.
- El plano $z$ es un oscilador armónico desacoplado.

**Convenios**: en el LVLH de la ISS/ESA (Fehse) $x$ es V-bar y $z$ apunta a la Tierra (R-bar). Comprueba siempre cuál usa tu código.`,
      },
      {
        kind: 'numeric',
        prompt: 'LEO a 400 km (n = 0,001131 rad/s). Partiendo del reposo relativo, das +0,1 m/s en V-bar. ¿Cuántos metros te has desplazado a lo largo de V-bar tras UNA órbita (valor absoluto)?',
        answer: 1666,
        tol: 0.01,
        unit: 'm',
        hints: ['Con $x_0 = \\dot x_0 = 0$: $y(t) = \\frac{4s - 3nt}{n}\\dot{y}_0$.', 'Tras una órbita, $s = 0$ y $nt = 2\\pi$.'],
        solution: md`$y(T) = -6\pi\,\dot{y}_0/n = -6\pi\cdot 0{,}1/0{,}001131 \approx -1666$ m: **hacia atrás**, aunque empujaste hacia delante.`,
      },
      {
        kind: 'quiz',
        prompt: '¿Por qué se puede esperar (hold) en la V-bar sin gastar combustible, pero no en la R-bar?',
        options: ['Por el rozamiento atmosférico', 'En la V-bar estás en la misma órbita que el objetivo; en la R-bar estás en otra altura, con otro periodo', 'Por la gravedad de la Luna', 'Sí se puede en ambas'],
        answer: 1,
        feedback: [
          'El rozamiento es una perturbación pequeña, no la causa.',
          'Exacto. En la R-bar, a distinta altura, la gravedad y la "fuerza centrífuga" no se equilibran ($3n^2x$): necesitas empuje continuo para quedarte.',
          'No interviene.',
          'En la R-bar la ecuación tiene $3n^2x \\neq 0$: no es un equilibrio.',
        ],
      },
      {
        kind: 'rpo',
        body: md`Este es el corazón de tu simulador RPO. Busca en el código:

- ¿Propaga con CW (lineal, órbita circular), con **Tschauner-Hempel/Yamanaka-Ankersen** (objetivo excéntrico) o integra las ecuaciones no lineales del movimiento relativo?
- ¿Qué convenio de ejes y signos usa (Hill x-radial o LVLH z-a-Tierra)?
- ¿Hasta qué distancia es válida la aproximación lineal? (error ∝ distancia²/radio orbital: a 10 km ya hay errores de decenas de metros por órbita).`,
      },
      {
        kind: 'kata',
        title: 'Kata: propagador CW',
        body: md`Crea §compartido/rpo/cw.py§ con §cw_propagate(x0, n, t)§ (6 estados, forma cerrada) y compruébalo integrando las ecuaciones con RK4. Usa n = 0,0011313666 rad/s y el estado $x_0 = 10$ m, $y_0 = -100$ m, $\dot{x}_0 = 0{,}01$ m/s, resto 0.`,
        check: { prompt: '¿Cuánto vale y (m) tras 1200 s?', answer: -136.75, tol: 0.005, unit: 'm' },
      },
      { kind: 'reflect', prompt: 'Explica a un piloto de aviación por qué para alcanzar a alguien que va delante en órbita tiene que frenar.' },
    ],
    cards: [
      { q: 'Ecuaciones de Hill / CW (en el plano)', a: 'ẍ − 3n²x − 2nẏ = aₓ ; ÿ + 2nẋ = a_y' },
      { q: 'Deriva secular por órbita en CW', a: 'Δy = −(6n x + 3ẏ)·T: más alto ⇒ derivas hacia atrás.' },
      { q: 'Efecto de un impulso +V de Δv tras una órbita', a: 'Δy = −6πΔv/n (te quedas atrás) y vuelves a x = 0.' },
      { q: '¿Dónde se puede esperar sin combustible?', a: 'En la V-bar (misma órbita). En la R-bar hace falta empuje continuo.' },
      { q: 'Ecuaciones de Hill, CW y HCW: ¿son lo mismo?', a: 'Sí: Hill (1878, la Luna) y Clohessy-Wiltshire (1960, rendezvous). "Marco de Hill" = RIC/LVLH.' },
    ],
  },
  {
    id: 'c2-nmc',
    branch: 'rpo',
    title: 'Trayectorias naturales y seguridad',
    subtitle: 'Circunnavegación, saltos radiales y seguridad pasiva',
    minutes: 16,
    prereqs: ['c1-cw'],
    steps: [
      {
        kind: 'hook',
        title: 'Si se apaga el ordenador...',
        body: md`Las agencias exigen **seguridad pasiva**: si el perseguidor pierde el control en cualquier punto de la aproximación, su trayectoria libre no debe chocar con el objetivo en las próximas órbitas. Para diseñarla necesitas conocer las trayectorias naturales de CW: elipses, saltos y derivas.`,
      },
      {
        kind: 'predict',
        prompt: 'Desde el reposo en la V-bar das un impulso puramente RADIAL (+R). ¿Qué forma tiene la trayectoria?',
        options: ['Una línea recta hacia arriba', 'Una elipse 2:1 que vuelve al mismo punto cada órbita, sin deriva', 'Una espiral que se aleja', 'Un círculo'],
        answer: 1,
        reveal: md`Un impulso radial no cambia el periodo (a primer orden): sin deriva. La trayectoria es una elipse dos veces más larga en V-bar que en R-bar, que vuelve al punto inicial tras cada órbita. Si su centro coincide con el objetivo, lo rodea: es una **circunnavegación natural** (el "balón de rugby").`,
      },
      { kind: 'sim', sim: 'cw', mode: 'football' },
      {
        kind: 'explain',
        title: 'Geometría de las soluciones CW',
        body: md`Toda solución en el plano es una **elipse 2:1** cuyo centro deriva:

$$x_c = 4x + \frac{2\dot{y}}{n}, \qquad y_c = y - \frac{2\dot{x}}{n}, \qquad \dot{y}_c = -\frac{3}{2}n\,x_c$$

con semieje radial $A = \sqrt{(x - x_c)^2 + (\dot{x}/n)^2}$ y semieje en V-bar $2A$.

- **Sin deriva** ⇔ $x_c = 0$ ⇔ $\dot{y} = -2n x$.
- **Salto radial** (radial hop): impulso radial $\dot{x}_0$ ⇒ tras media órbita avanzas $4\dot{x}_0/n$ y la velocidad radial se ha invertido. Otro impulso igual te para.
- **Salto tangencial**: impulso en V ⇒ deriva de $-6\pi\dot{y}_0/n$ por órbita; tras una órbita, impulso opuesto. Más lento y ~4 veces más barato.

**Seguridad pasiva**: preferir trayectorias cuya deriva te aleje del objetivo si fallan los motores (p. ej. acercarse desde abajo y detrás).`,
      },
      {
        kind: 'numeric',
        prompt: 'Quieres un balón de rugby cuyo semieje en V-bar sea 100 m, partiendo del reposo en la V-bar. ¿Qué impulso radial necesitas? (n = 0,001131 rad/s)',
        answer: 0.0566,
        tol: 0.02,
        unit: 'm/s',
        hints: ['El semieje radial es $A = \\dot{x}_0/n$ y el de V-bar $2A$.', '$2\\dot{x}_0/n = 100$.'],
        solution: md`$\dot{x}_0 = 50\,n = 50 \cdot 0{,}001131 = 0{,}0566$ m/s. ¡Menos de 6 cm/s para orbitar alrededor de otra nave!`,
      },
      {
        kind: 'quiz',
        prompt: 'Un salto radial de 400 m frente a un salto tangencial de 400 m. ¿Cuál es la diferencia principal?',
        options: ['Son iguales', 'El radial tarda media órbita y cuesta unas 4 veces más; el tangencial tarda una órbita y es más barato', 'El tangencial es más rápido', 'El radial no vuelve a la V-bar'],
        answer: 1,
        feedback: [
          'Cambian mucho en tiempo y Δv.',
          'Exacto. Radial: $2\\cdot(400n/4) = 0{,}226$ m/s en ½ órbita. Tangencial: $2\\cdot(400n/6\\pi) = 0{,}048$ m/s en 1 órbita. Clásico compromiso tiempo/combustible.',
          'Al revés.',
          'Sí vuelve: tras media órbita está otra vez en x = 0.',
        ],
      },
      {
        kind: 'rpo',
        body: md`Las fases de una aproximación tipo ATV/Dragon/Cygnus combinan estas piezas: deriva (homing), saltos hasta puntos de espera (S2, S3...), inspección con circunnavegación, y aproximación final por V-bar o R-bar. Revisa en tu simulador si hay comprobaciones de **seguridad pasiva** (propagar 24 h sin empuje desde cada punto y medir la distancia mínima) y **elipsoides de exclusión (KOZ)**.`,
      },
      {
        kind: 'kata',
        title: 'Kata: test de seguridad pasiva',
        body: md`Con tu §cw_propagate§, toma una trayectoria de aproximación muestreada cada minuto y, desde cada punto, propaga 2 órbitas sin empuje. Calcula la distancia mínima al objetivo y marca en rojo los puntos inseguros (< 50 m).`,
      },
      { kind: 'reflect', prompt: '¿Qué es la seguridad pasiva y por qué condiciona tanto el diseño de una aproximación?' },
    ],
    cards: [
      { q: 'Condición de órbita relativa cerrada (sin deriva)', a: 'ẏ = −2n x (centro radial x_c = 4x + 2ẏ/n = 0).' },
      { q: 'Avance de un salto radial de impulso ẋ₀', a: '4ẋ₀/n en media órbita.' },
      { q: 'Forma de las trayectorias naturales CW', a: 'Elipses 2:1 (doble en V-bar que en R-bar) con centro que deriva a −1,5 n x_c.' },
      { q: '¿Qué es la seguridad pasiva?', a: 'Que la trayectoria libre (motores fallados) no colisione con el objetivo durante un horizonte dado.' },
    ],
  },
  {
    id: 'c3-guiado',
    branch: 'rpo',
    title: 'Guiado de dos impulsos',
    subtitle: 'El "Lambert" de CW: ir de A a B en un tiempo T',
    minutes: 16,
    prereqs: ['c2-nmc'],
    steps: [
      {
        kind: 'hook',
        title: 'Planificar en vez de improvisar',
        body: md`Pilotar a mano en CW es difícil. El guiado de verdad resuelve: "estoy aquí, quiero estar allí dentro de T segundos, ¿qué Δv aplico ahora?". Con CW es un sistema lineal: se resuelve con una matriz 2×2.`,
      },
      {
        kind: 'predict',
        prompt: 'Para ir de −2 km a −100 m en V-bar, ¿cómo cambia el Δv total si das más tiempo a la transferencia (hasta casi una órbita)?',
        options: ['Aumenta', 'Disminuye en general', 'No depende de T', 'Es siempre infinito'],
        answer: 1,
        reveal: md`Con más tiempo puedes aprovechar la dinámica natural (la deriva hace el trabajo) y el Δv baja. Pero hay tiempos singulares (múltiplos del periodo) donde la matriz no se puede invertir. Lo verás en la curva Δv(T).`,
      },
      { kind: 'sim', sim: 'cw', mode: 'targeting' },
      {
        kind: 'explain',
        title: 'Matriz de transición y targeting',
        body: md`La solución CW se escribe con la **matriz de transición de estados** $\Phi(t)$:

$$\begin{bmatrix}\mathbf{r}(t)\\\mathbf{v}(t)\end{bmatrix} = \begin{bmatrix}\Phi_{rr} & \Phi_{rv}\\ \Phi_{vr} & \Phi_{vv}\end{bmatrix}\begin{bmatrix}\mathbf{r}_0\\\mathbf{v}_0\end{bmatrix}$$

Para llegar a $\mathbf{r}_f$ en tiempo $T$:

$$\mathbf{v}_0^+ = \Phi_{rv}^{-1}(T)\,\big(\mathbf{r}_f - \Phi_{rr}(T)\,\mathbf{r}_0\big)$$
$$\Delta\mathbf{v}_1 = \mathbf{v}_0^+ - \mathbf{v}_0^-, \qquad \Delta\mathbf{v}_2 = -\mathbf{v}_f = -\big(\Phi_{vr}\mathbf{r}_0 + \Phi_{vv}\mathbf{v}_0^+\big)$$

Es el problema de **Lambert** linealizado. $\Phi_{rv}$ es singular cuando $nT = 2\pi k$ (y otros puntos): elige tiempos lejos de ellos.

En la práctica se corrige a mitad de camino (**midcourse correction**) con el estado estimado por el filtro, porque el primer impulso nunca es perfecto.`,
      },
      {
        kind: 'numeric',
        prompt: 'Salto radial para avanzar 400 m en V-bar. ¿Qué impulso radial (m/s) debe tener CADA uno de los dos impulsos? (n = 0,001131 rad/s)',
        answer: 0.1131,
        tol: 0.02,
        unit: 'm/s',
        hints: ['El avance de un salto radial en media órbita es $4\\dot{x}_0/n$.'],
        solution: md`$\dot{x}_0 = 400\,n/4 = 100\cdot 0{,}001131 = 0{,}113$ m/s (con signo −R para avanzar), y otro igual al llegar. Total 0,226 m/s.`,
      },
      {
        kind: 'order',
        prompt: 'Ordena un ciclo de guiado de dos impulsos con corrección intermedia:',
        items: ['Estimar el estado relativo (navegación)', 'Elegir el punto destino y el tiempo de vuelo T', 'Calcular v₀⁺ con la matriz de transición', 'Ejecutar Δv₁', 'A mitad de camino, re-estimar y recalcular (corrección)', 'Al llegar, ejecutar Δv₂ para anular la velocidad'],
        explain: 'Es el bucle guiado-navegación-control: planificar con el modelo, ejecutar, medir, corregir.',
      },
      {
        kind: 'rpo',
        body: md`Mira en tu simulador cómo se implementa el guiado impulsivo: ¿CW, Yamanaka-Ankersen, Lambert completo? ¿Hay correcciones intermedias y con qué criterio? ¿Cómo se modelan los errores de ejecución del impulso (magnitud y dirección, típicamente 1–5 %)? Puedes medir su efecto con un Monte Carlo de dispersiones.`,
      },
      {
        kind: 'kata',
        title: 'Kata: curva Δv(T) y Monte Carlo',
        body: md`Reproduce la curva Δv(T) para la transferencia de −2 km a −100 m. Luego añade un error de ejecución del 3 % (gaussiano) en Δv₁, propaga 1000 casos y grafica la nube de puntos de llegada. ¿Cuánto mejora con una corrección a mitad de camino?`,
      },
      { kind: 'reflect', prompt: 'Explica qué representa cada bloque de la matriz de transición Φ y por qué Φrv debe ser invertible.' },
    ],
    cards: [
      { q: 'Velocidad necesaria para llegar a r_f en T (CW)', a: 'v₀⁺ = Φrv⁻¹(T)(r_f − Φrr(T) r₀)' },
      { q: '¿Cuándo es singular Φrv en CW?', a: 'Cuando nT = 2πk (múltiplos del periodo), entre otros.' },
      { q: 'Segundo impulso del guiado de 2 impulsos', a: 'Δv₂ = −v_f = −(Φvr r₀ + Φvv v₀⁺) para quedarse parado.' },
    ],
  },
  {
    id: 'c4-aproximacion',
    branch: 'rpo',
    title: 'Aproximación final y acoplamiento',
    subtitle: 'Corredor, perfil de velocidad y propulsores on/off',
    minutes: 20,
    prereqs: ['c3-guiado', 't4-pid'],
    steps: [
      {
        kind: 'hook',
        title: 'Los últimos 200 metros',
        body: md`El tramo final se hace en línea recta por un **corredor de aproximación** (un cono alrededor del eje del puerto), con velocidad decreciente según te acercas y contacto a pocos cm/s. Tus propulsores son on/off, como las válvulas de CO₂ de tu robot. Vas a hacerlo a mano y luego con piloto automático.`,
      },
      {
        kind: 'predict',
        prompt: 'Vas por la V-bar hacia el objetivo con empuje continuo. Si dejas de corregir la componente radial, ¿qué hace la nave?',
        options: ['Sigue recta', 'Se desvía: la velocidad en V-bar genera una aceleración de Coriolis radial (−2n·ẏ)', 'Cae a la Tierra', 'Se para'],
        answer: 1,
        reveal: md`Con $\dot{y} \ne 0$, la ecuación radial tiene $\ddot{x} = 3n^2x + 2n\dot{y}$: el Coriolis empuja hacia +R si avanzas hacia +V. Es pequeño a cm/s, pero en minutos te saca del corredor. El piloto automático lo compensa con un término de prealimentación (feedforward).`,
      },
      { kind: 'sim', sim: 'docking', mode: 'manual', intro: 'Prueba a mano (W A S D). Si te cuesta, activa el piloto automático y observa qué hace.' },
      {
        kind: 'explain',
        title: 'Anatomía de una aproximación final',
        body: md`**Corredor**: cono de ±10°–15° alrededor del eje de acoplamiento. Fuera de él, se aborta.

**Perfil de velocidad (glideslope)**: velocidad de cierre proporcional a la distancia, $v_{cierre} = v_{min} + k\,\rho$. Llegas suave sin calcular tiempos: cada segundo recorres una fracción fija de lo que queda.

**Control lateral**: PD sobre la desviación radial con compensación de la dinámica CW:
$$a_x = K_p(0 - x) - K_d\dot{x} - (3n^2x + 2n\dot{y})$$

**Propulsores on/off**: el mando continuo se convierte en pulsos con una **banda muerta** (no disparar si $|a| < a_{umbral}$). Banda pequeña ⇒ preciso pero muchos pulsos (combustible, desgaste); grande ⇒ ahorra pero oscila (ciclo límite).

**Condiciones de contacto típicas**: cierre 1–10 cm/s, error lateral < 10–30 cm, velocidad lateral < 1–4 cm/s, error angular < 1–5°.`,
      },
      {
        kind: 'numeric',
        prompt: 'Tus toberas dan 1 cm/s² por eje. ¿Cuántos segundos de disparo necesitas para frenar 0,3 m/s?',
        answer: 30,
        tol: 0.01,
        unit: 's',
        hints: ['$t = \\Delta v / a$.'],
        solution: md`$t = 0{,}3/0{,}01 = 30$ s. Con propulsores que en realidad dan un 4 % menos, tras 30 s aún te quedarían 1,2 cm/s: por eso hace falta realimentación.`,
      },
      {
        kind: 'quiz',
        prompt: 'El piloto automático gasta mucho combustible y las toberas disparan sin parar a izquierda y derecha. ¿Qué ajustarías primero?',
        options: ['Más ganancia', 'Aumentar la banda muerta o bajar la ganancia derivativa (ruido)', 'Quitar la prealimentación CW', 'Ir más rápido'],
        answer: 1,
        feedback: [
          'Más ganancia empeora el castañeteo (chattering).',
          'Exacto: es un ciclo límite típico de actuadores on/off. Banda muerta con histéresis o un modulador PWPF lo arreglan. Ojo también con el ruido de navegación que dispara el término derivativo.',
          'La prealimentación ahorra combustible; quitarla lo empeora.',
          'Más velocidad exige más frenado y más precisión.',
        ],
      },
      {
        kind: 'rpo',
        body: md`Esto es tu laboratorio físico: el robot flotante sobre el vidrio con 8 válvulas on/off y un puerto de acoplamiento. Diseña su secuencia de aproximación exactamente con estas piezas (corredor, glideslope, banda muerta) y compárala con la del simulador del trabajo. Diferencia importante: en la mesa no hay CW (n = 0), así que la dinámica es un doble integrador... salvo que **añadas por software** la aceleración CW escalada para "emular la órbita". ¡Buen experimento sim-to-real!`,
      },
      {
        kind: 'kata',
        title: 'Kata: entorno Gymnasium de acoplamiento',
        body: md`Convierte esta misión en un entorno §gymnasium.Env§ (estado CW, acciones discretas on/off por eje, recompensa por progreso, penalización por combustible y por salir del corredor). Es el primer elemento del checklist de §04-robot-rpo§. Entrena un PPO y compara su Δv con el piloto automático de planeo.`,
      },
      { kind: 'reflect', prompt: 'Explica qué es un perfil de planeo (glideslope) y por qué es una buena idea para el tramo final.' },
    ],
    cards: [
      { q: 'Perfil de velocidad de planeo', a: 'v_cierre = v_min + k·ρ: más lento cuanto más cerca.' },
      { q: 'Compensación CW en el control lateral', a: 'Restar 3n²x + 2nẏ al mando radial (feedforward).' },
      { q: '¿Qué es el chattering con actuadores on/off?', a: 'Conmutación rápida en torno a la consigna (ciclo límite); se reduce con banda muerta/histéresis o PWPF.' },
    ],
  },
  {
    id: 'c5-nav-relativa',
    branch: 'rpo',
    title: 'Navegación relativa',
    subtitle: 'Acoplar con sensores ruidosos y un filtro de Kalman',
    minutes: 20,
    prereqs: ['c4-aproximacion', 't6-kalman'],
    steps: [
      {
        kind: 'hook',
        title: 'Ya no ves la verdad',
        body: md`Hasta ahora conocías tu posición exacta. En una nave real solo tienes un lidar (distancia y ángulos) o una cámara, con ruido que **crece con la distancia**, y propulsores que no dan exactamente lo que pides. El controlador debe actuar sobre una **estimación**. Bienvenido al GNC de verdad.`,
      },
      {
        kind: 'predict',
        prompt: 'Un lidar mide el ángulo con σ = 0,3°. ¿Cómo cambia el error LATERAL de la medida al acercarte de 200 m a 10 m?',
        options: ['Igual', 'Disminuye proporcionalmente a la distancia', 'Aumenta', 'Depende solo de la velocidad'],
        answer: 1,
        reveal: md`El error lateral es $\rho\,\sigma_\theta$: a 200 m son ~1 m; a 10 m, 5 cm. Por eso la navegación mejora al acercarse, justo cuando más precisión necesitas. Y por eso el filtro debe usar una **R variable** con la distancia.`,
      },
      { kind: 'sim', sim: 'docking', mode: 'nav', intro: 'El círculo azul es lo que tu filtro cree. El violeta, su incertidumbre 2σ. Los puntos rojos, las medidas.' },
      {
        kind: 'explain',
        title: 'Un KF en el marco LVLH',
        body: md`Estado $\mathbf{x} = [x, y, \dot{x}, \dot{y}]$ con dinámica CW discretizada $\mathbf{x}_{k+1} = \Phi(\Delta t)\mathbf{x}_k + \Gamma\mathbf{u}_k$ (el mando conocido entra en la predicción).

Medidas del lidar: $\rho = \|\mathbf{r}\|$ y ángulo $\beta$. Convertidas a cartesianas, con covarianza transformada por el jacobiano de la conversión polar→cartesiana:

$$R_{xy} = J\,\mathrm{diag}(\sigma_\rho^2, \sigma_\beta^2)\,J^T, \qquad \sigma_\rho = 0{,}02 + 0{,}005\rho$$

$Q$ debe cubrir lo que el modelo ignora: **errores de empuje** (aquí, los propulsores dan un 4 % menos), perturbaciones, errores de tiempo. Si $Q$ es demasiado pequeña, el filtro se vuelve sobreconfiado e ignora las medidas justo cuando el empuje real difiere del nominal.

Alternativas habituales: EKF con medidas en polares, UKF, y navegación **solo con ángulos** (cámara), donde la distancia solo es observable gracias a las maniobras.`,
      },
      {
        kind: 'numeric',
        prompt: 'A 100 m, un error angular de 0,3° produce un error lateral de...',
        answer: 0.524,
        tol: 0.02,
        unit: 'm',
        hints: ['Error lateral ≈ ρ·σθ (σθ en radianes).'],
        solution: md`$100 \cdot 0{,}3\cdot\pi/180 = 0{,}524$ m.`,
      },
      {
        kind: 'quiz',
        prompt: 'Con una cámara (solo ángulos) y el perseguidor quieto en la V-bar, ¿por qué la distancia no es observable?',
        options: ['Porque la cámara es mala', 'Porque escalar toda la trayectoria relativa da exactamente las mismas medidas angulares', 'Porque falta el GPS', 'Sí es observable'],
        answer: 1,
        feedback: [
          'Incluso una cámara perfecta tendría el problema.',
          'Exacto: la dinámica CW es lineal y homogénea, así que una trayectoria escalada ×2 produce los mismos ángulos. Una **maniobra** conocida rompe esa simetría y hace observable la distancia.',
          'El GPS diferencial resolvería el problema, pero no explica por qué.',
          'Sin maniobras ni otra información, no lo es.',
        ],
      },
      {
        kind: 'rpo',
        body: md`Has recorrido la cadena completa de tu simulador: dinámica (integración, CW), marcos y actitud, guiado (dos impulsos, planeo), control (PD/LQR, on/off), navegación (KF/EKF) y sus interacciones. Próximo paso en la estación: el **robot flotante** con ArUco como "lidar" y una IMU, y comparar las estimaciones con el ground truth de la cámara cenital. Y en el trabajo: revisar cómo están implementadas cada una de estas piezas con lo que ya sabes.`,
      },
      {
        kind: 'kata',
        title: 'Kata final: GNC completo en Python',
        body: md`Une todas tus katas: §cw_propagate§ (dinámica), guiado de planeo (guiado), PD con banda muerta (control) y KF con lidar ruidoso (navegación). Ejecuta 100 Monte Carlo de acoplamiento con dispersiones en el estado inicial y en el empuje, y reporta % de éxito, Δv medio y error de contacto. Es el embrión del simulador de tu robot RPO.`,
      },
      { kind: 'reflect', prompt: 'Resume en 3 frases cómo encajan guiado, navegación y control en una aproximación final. ¿Qué parte te parece más crítica y por qué?' },
    ],
    cards: [
      { q: 'Error lateral de un sensor angular', a: 'ρ·σθ: disminuye al acercarse.' },
      { q: '¿Qué debe cubrir Q en la navegación relativa?', a: 'Lo no modelado: errores de empuje, perturbaciones, errores de tiempo.' },
      { q: '¿Por qué la navegación solo con ángulos necesita maniobras?', a: 'Sin ellas, escalar la trayectoria da las mismas medidas: la distancia no es observable.' },
      { q: 'Covarianza cartesiana de una medida polar', a: 'R_xy = J diag(σρ², σβ²) Jᵀ con J el jacobiano polar→cartesiano.' },
    ],
  },
];
