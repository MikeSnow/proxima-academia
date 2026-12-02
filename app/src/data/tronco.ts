import type { Lesson } from './types';
const md = String.raw;

export const TRONCO: Lesson[] = [
  {
    id: 't1-estado',
    branch: 'tronco',
    title: 'Estado e integración',
    subtitle: 'Simular es integrar: Euler, simpléctico y RK4',
    minutes: 15,
    prereqs: [],
    steps: [
      {
        kind: 'hook',
        title: 'Tu simulador miente (un poco)',
        body: md`Cualquier simulador —el de un brazo, un dron o tu simulador RPO— hace lo mismo: guarda un **vector de estado** $\mathbf{x}$ y lo avanza en el tiempo con una ecuación $\dot{\mathbf{x}} = f(\mathbf{x}, \mathbf{u}, t)$.

El ordenador no sabe resolver eso de forma exacta: da **pasos** de tamaño $\Delta t$. Elegir mal el integrador puede hacer que un satélite "gane energía" de la nada y escape de su órbita. Vamos a verlo.`,
      },
      {
        kind: 'predict',
        prompt: 'Simulas una órbita circular con Euler explícito ($x_{k+1} = x_k + \\Delta t\\, f(x_k)$) durante 5 vueltas. ¿Qué crees que ocurre?',
        options: [
          'La órbita se mantiene perfecta: Euler es exacto si dt es pequeño',
          'El satélite se va espiralando hacia fuera: gana energía',
          'El satélite cae espiralando hacia la Tierra',
          'Oscila alrededor de la órbita sin alejarse',
        ],
        answer: 1,
        reveal: md`Euler explícito usa la pendiente al **principio** del paso. En una órbita, la velocidad apunta siempre "hacia fuera" de la curva, así que cada paso te deja un poco más lejos: la energía crece y el satélite espirala hacia fuera. Con $\Delta t$ menor el efecto baja, pero nunca desaparece.`,
      },
      { kind: 'sim', sim: 'integrators', intro: 'Mueve dt y compara las tres trayectorias y el error de energía (escala logarítmica).' },
      {
        kind: 'explain',
        title: 'Tres integradores que debes conocer',
        body: md`Estado de la órbita: $\mathbf{x} = [\mathbf{r}, \mathbf{v}]$, con $\dot{\mathbf{r}} = \mathbf{v}$ y $\dot{\mathbf{v}} = -\mu \mathbf{r}/r^3$.

- **Euler explícito** (orden 1): $\mathbf{x}_{k+1} = \mathbf{x}_k + \Delta t\, f(\mathbf{x}_k)$. Error global $\propto \Delta t$. Barato y malo.
- **Euler semi-implícito / simpléctico**: primero $\mathbf{v}_{k+1} = \mathbf{v}_k + \Delta t\,\mathbf{a}(\mathbf{r}_k)$ y luego $\mathbf{r}_{k+1} = \mathbf{r}_k + \Delta t\,\mathbf{v}_{k+1}$. También orden 1, pero **conserva la estructura** del sistema: la energía oscila sin derivar. Es el favorito de los motores de física de juegos y robótica.
- **Runge-Kutta 4** (orden 4): evalúa la pendiente 4 veces por paso y las promedia.

$$k_1 = f(x_k),\; k_2 = f(x_k + \tfrac{\Delta t}{2}k_1),\; k_3 = f(x_k + \tfrac{\Delta t}{2}k_2),\; k_4 = f(x_k + \Delta t\, k_3)$$

$$x_{k+1} = x_k + \tfrac{\Delta t}{6}(k_1 + 2k_2 + 2k_3 + k_4)$$

Error global $\propto \Delta t^4$: si divides el paso por 2, el error se divide por 16.`,
      },
      {
        kind: 'quiz',
        prompt: 'Para propagar la órbita de un satélite durante días con alta precisión, ¿qué es lo más razonable?',
        options: ['Euler explícito con dt muy pequeño', 'RK4 (o un RK de paso variable como RK45/DOP853)', 'Euler semi-implícito con dt grande', 'Da igual, todos convergen'],
        answer: 1,
        feedback: [
          'Funciona en teoría, pero necesitarías millones de pasos y acumularías error de redondeo. Orden 1 es demasiado bajo.',
          '¡Eso es! Alto orden y, en la práctica, paso adaptativo con control de error (lo que hace scipy solve_ivp o Orekit).',
          'Conserva bien la energía a largo plazo, pero su error de fase (dónde está el satélite en la órbita) crece: malo para predecir posiciones.',
          'Convergen cuando dt → 0, pero con costes enormemente distintos para la misma precisión.',
        ],
      },
      {
        kind: 'numeric',
        prompt: 'Con RK4 y dt = 10 s, el error de posición tras una órbita es de 2 m. ¿Qué error esperas con dt = 5 s?',
        answer: 0.125,
        tol: 0.05,
        unit: 'm',
        hints: ['RK4 es de orden 4: el error global escala como $\\Delta t^4$.', 'Reducir dt a la mitad divide el error por $2^4$.'],
        solution: md`$2\,\text{m} \cdot (5/10)^4 = 2/16 = 0{,}125\,\text{m}$.`,
      },
      {
        kind: 'order',
        prompt: 'Ordena un paso de RK4 para $\\dot{x} = f(t, x)$:',
        items: [
          'k₁ = f(t, x)',
          'k₂ = f(t + dt/2, x + dt/2·k₁)',
          'k₃ = f(t + dt/2, x + dt/2·k₂)',
          'k₄ = f(t + dt, x + dt·k₃)',
          'x ← x + dt/6·(k₁ + 2k₂ + 2k₃ + k₄)',
        ],
        explain: 'Cada pendiente usa la anterior para "asomarse" dentro del paso. El promedio ponderado cancela los errores hasta orden 4.',
      },
      {
        kind: 'rpo',
        body: md`En tu simulador RPO conviven dinámicas con escalas de tiempo muy distintas: la órbita (≈ 90 min), la actitud (segundos) y los propulsores (milisegundos). Pregúntate en el código:

- ¿Qué integrador usa la dinámica de traslación? ¿Y la de actitud? ¿Paso fijo o variable?
- ¿Se integra el control "a trozos" (zero-order hold) dentro del paso?
- ¿Se renormaliza el cuaternión tras cada paso? (lo verás en la lección de actitud).

Un buen test de regresión: propaga una órbita circular sin perturbaciones y comprueba que la energía específica $\varepsilon = v^2/2 - \mu/r$ se conserva.`,
      },
      {
        kind: 'kata',
        title: 'Kata: tu propio propagador',
        body: md`En el repo, crea §compartido/dinamica/integradores.py§ con §euler(f, t, x, dt)§ y §rk4(f, t, x, dt)§ usando NumPy. Propaga una órbita circular de 400 km (μ = 398600,4418 km³/s²) durante 10 órbitas con dt = 60 s y grafica $|\Delta\varepsilon/\varepsilon_0|$ para ambos. Compara con §scipy.integrate.solve_ivp(method="DOP853")§.`,
      },
      { kind: 'reflect', prompt: 'Explica con tus palabras, como a un compañero nuevo, por qué Euler explícito hace que una órbita "se abra" y qué hace distinto RK4.' },
    ],
    cards: [
      { q: '¿Cómo escala el error global de RK4 con el paso dt?', a: 'Como dt⁴ (método de orden 4): dt/2 → error/16.' },
      { q: '¿Qué hace el Euler semi-implícito (simpléctico) y por qué es útil?', a: 'Actualiza v con la aceleración actual y luego r con la v nueva. Conserva la estructura hamiltoniana: la energía oscila sin derivar a largo plazo.' },
      { q: 'Energía específica de una órbita', a: 'ε = v²/2 − μ/r. Constante en el problema de dos cuerpos: buen test de un integrador.' },
      { q: '¿Qué es el vector de estado?', a: 'El conjunto mínimo de variables que, junto con las entradas, determina la evolución futura del sistema (p. ej. [r, v] o [θ, ω]).' },
    ],
  },
  {
    id: 't2-marcos',
    branch: 'tronco',
    title: 'Marcos de referencia',
    subtitle: 'Rotaciones 2D y cambio de coordenadas',
    minutes: 12,
    prereqs: [],
    steps: [
      {
        kind: 'hook',
        title: 'El mismo punto, dos direcciones',
        body: md`La cámara de tu robot ve el puerto de acoplamiento "1 m delante y 20 cm a la izquierda". El controlador necesita saber dónde está **en el marco de la mesa**. El planificador de la nave piensa en el marco **LVLH**; los propulsores empujan en el marco **cuerpo**.

La mitad de los bugs de un simulador GNC son marcos mal convertidos o signos cambiados. Vamos a hacerlo a mano hasta que sea automático.`,
      },
      {
        kind: 'predict',
        prompt: 'Un marco B está girado +90° respecto a W (mismo origen). Un punto está en P_W = (1, 0). ¿Cuáles son sus coordenadas en B?',
        options: ['(1, 0)', '(0, 1)', '(0, −1)', '(−1, 0)'],
        answer: 2,
        reveal: md`El eje $x_B$ apunta donde estaba $y_W$. El punto está sobre $x_W$, que visto desde B queda en la dirección $-y_B$: $P_B = R^T P_W = (0, -1)$. Si el marco gira +90°, el punto "parece" girar −90°.`,
      },
      { kind: 'sim', sim: 'frames', intro: 'Arrastra el punto P o el origen de B, y gira B con el slider.' },
      {
        kind: 'explain',
        title: 'Matriz de rotación y transformación homogénea',
        body: md`La matriz $R(\theta)$ tiene en sus **columnas** los ejes de B expresados en W:

$$R(\theta) = \begin{bmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{bmatrix}, \qquad R^{-1} = R^T$$

- De B a W: $\mathbf{p}_W = \mathbf{o}_W + R\,\mathbf{p}_B$
- De W a B: $\mathbf{p}_B = R^T(\mathbf{p}_W - \mathbf{o}_W)$

En forma compacta se usa la **transformación homogénea** $T = \begin{bmatrix} R & \mathbf{o} \\ 0 & 1\end{bmatrix}$, que encadena marcos multiplicando: $T_{WC} = T_{WB}\,T_{BC}$. Es exactamente lo que hacen ROS (tf2) y la cinemática de un brazo.

**Ojo con la notación**: escribe siempre de qué marco a qué marco va cada matriz ($R_{WB}$ lleva vectores de B a W). Te ahorrará días de depuración.`,
      },
      {
        kind: 'numeric',
        prompt: 'El marco B está girado θ = 90° y su origen está en (2, 0) del marco W. El punto P_W = (2, 3). ¿Cuánto vale la coordenada x de P en B?',
        answer: 3,
        tol: 0.02,
        hints: ['Resta primero el origen: $P_W - o_W = (0, 3)$.', 'Aplica $R^T$ con θ = 90°: $R^T = \\begin{bmatrix}0 & 1\\\\ -1 & 0\\end{bmatrix}$.'],
        solution: md`$P_B = R^T (0, 3) = (0\cdot0 + 1\cdot3,\; -1\cdot0 + 0\cdot3) = (3, 0)$. Tiene sentido: el eje $x_B$ apunta hacia $+y_W$.`,
      },
      {
        kind: 'quiz',
        prompt: '¿Por qué la inversa de una matriz de rotación es su traspuesta?',
        options: ['Por convenio', 'Porque sus columnas son vectores unitarios ortogonales entre sí (matriz ortonormal)', 'Solo es cierto en 2D', 'Porque su determinante es 0'],
        answer: 1,
        feedback: [
          'No es un convenio: es una propiedad matemática que puedes comprobar.',
          'Exacto: $R^T R = I$ porque cada columna tiene norma 1 y es perpendicular a las otras. Por eso invertir una rotación es gratis.',
          'Es cierto en cualquier dimensión (SO(n)).',
          'Su determinante es +1 (si fuera 0 no tendría inversa).',
        ],
      },
      {
        kind: 'rpo',
        body: md`En RPO manejarás como mínimo: **ECI** (inercial), **LVLH/RIC/Hill** del objetivo (relativo), **cuerpo** del perseguidor y del objetivo, y marcos de **sensor** (cámara, lidar) y de **puerto de acoplamiento**. La medida del lidar llega en el marco del sensor y hay que llevarla a LVLH:

$$\mathbf{r}_{LVLH} = R_{LVLH\leftarrow ECI}\, R_{ECI\leftarrow B}\, (R_{B\leftarrow S}\, \mathbf{r}_S + \mathbf{o}_{S})$$

Revisa en tu simulador cómo se nombran las matrices: ¿indican el sentido de la transformación?`,
      },
      {
        kind: 'kata',
        title: 'Kata: encadenar transformaciones',
        body: md`Escribe §T(theta, o)§ que devuelva la matriz homogénea 3×3 en 2D. Con ella calcula dónde ve el robot un marcador ArUco que en la mesa está en (0,6; 0,4) m si el robot está en (0,2; 0,1) con θ = 30°. Comprueba que §inv(T) @ T§ da la identidad.`,
      },
      { kind: 'reflect', prompt: 'Explica qué significa que las columnas de R sean los ejes del marco cuerpo expresados en el marco mundo.' },
    ],
    cards: [
      { q: 'p_B a partir de p_W (rotación R, origen o)', a: 'p_B = Rᵀ (p_W − o)' },
      { q: 'Matriz de rotación 2D R(θ)', a: '[[cos θ, −sin θ], [sin θ, cos θ]]; columnas = ejes de B en W.' },
      { q: '¿Para qué sirve la transformación homogénea?', a: 'Une rotación y traslación en una matriz [[R, o],[0, 1]] para encadenar marcos multiplicando: T_WC = T_WB T_BC.' },
    ],
  },
  {
    id: 't3-actitud',
    branch: 'tronco',
    title: 'Actitud en 3D',
    subtitle: 'Euler, matriz de cosenos directores y cuaterniones',
    minutes: 18,
    prereqs: ['t2-marcos'],
    steps: [
      {
        kind: 'hook',
        title: 'El problema del Apolo 11',
        body: md`La plataforma inercial del Apolo usaba tres cardanes (gimbals). Si el ángulo intermedio se acercaba a 90°, dos ejes se alineaban y la plataforma perdía una dirección de giro: **gimbal lock**. Los astronautas tenían una luz de aviso y debían evitar ciertas maniobras.

Hoy los satélites, los drones y los motores de juegos representan la actitud con **cuaterniones** precisamente para no tener ese problema. Vamos a romper los ángulos de Euler con nuestras propias manos.`,
      },
      {
        kind: 'predict',
        prompt: 'Con la secuencia yaw-pitch-roll (ZYX), pones pitch = 90°. ¿Qué pasa al mover yaw y roll?',
        options: ['Cada uno sigue girando alrededor de un eje distinto', 'Ambos giran alrededor del mismo eje: se pierde un grado de libertad', 'El satélite no se mueve', 'Yaw deja de funcionar pero roll sí'],
        answer: 1,
        reveal: md`Con pitch = 90°, el eje de roll (X del cuerpo) queda alineado con el eje de yaw (Z inercial). Mover yaw o roll produce el mismo tipo de giro: solo importa su diferencia (o suma). Hay infinitas combinaciones para la misma actitud y una dirección de giro inaccesible "en pequeño". Compruébalo en la simulación.`,
      },
      { kind: 'sim', sim: 'attitude', intro: 'Arrastra el lienzo para cambiar la vista. Prueba también pitch = 90°.' },
      {
        kind: 'explain',
        title: 'Tres formas de decir "cómo estoy girado"',
        body: md`**Ángulos de Euler** (3 números): intuitivos, pero con singularidad (gimbal lock) y 12 convenios distintos. Úsalos para **mostrar** al humano, no para integrar.

**Matriz de cosenos directores (DCM)** $C$ (9 números, 6 restricciones): sin singularidades, componer es multiplicar. Su cinemática es $\dot{C} = -[\boldsymbol\omega\times]\,C$ (según convenio).

**Cuaternión unitario** $q = [\cos\tfrac{\phi}{2},\; \hat{\mathbf{e}}\sin\tfrac{\phi}{2}]$ (4 números, 1 restricción): giro de ángulo $\phi$ alrededor del eje $\hat{\mathbf{e}}$. Sin singularidades, barato de normalizar, se compone con el producto de Hamilton $q_{AC} = q_{AB} \otimes q_{BC}$ y su cinemática es lineal en $q$:

$$\dot{q} = \tfrac{1}{2}\, q \otimes [0, \boldsymbol\omega]$$

El **error de actitud** entre la actual y la deseada es $q_e = q^{*} \otimes q_d$; el ángulo que falta es $2\arccos|w_e|$. Ojo: $q$ y $-q$ son la misma actitud (doble recubrimiento).`,
      },
      {
        kind: 'numeric',
        prompt: 'Escribe la componente escalar w del cuaternión que representa un giro de 90° alrededor de z.',
        answer: 0.7071,
        tol: 0.01,
        hints: ['$q = [\\cos(\\phi/2),\\; \\hat e \\sin(\\phi/2)]$.', 'Con φ = 90°, φ/2 = 45°.'],
        solution: md`$w = \cos 45° = \sqrt{2}/2 \approx 0{,}7071$, y $q = [0{,}7071,\; 0,\; 0,\; 0{,}7071]$.`,
      },
      {
        kind: 'quiz',
        prompt: 'Integras $\\dot q = \\tfrac12 q\\otimes[0,\\omega]$ con RK4 durante horas. ¿Qué debes hacer cada paso?',
        options: ['Nada, RK4 es exacto', 'Renormalizar q para que siga siendo unitario', 'Convertir a Euler y volver', 'Cambiar el signo de q si w < 0'],
        answer: 1,
        feedback: [
          'Ningún integrador numérico mantiene exactamente |q| = 1; el error se acumula.',
          'Correcto: $q \\leftarrow q/\\|q\\|$. Si no, la "rotación" se convierte en rotación + escala y la DCM deja de ser ortonormal.',
          'Reintroducirías la singularidad de Euler.',
          'Forzar w ≥ 0 es útil para comparar o para el control (camino corto), pero no corrige la deriva de la norma.',
        ],
      },
      {
        kind: 'order',
        prompt: 'Ordena el cálculo del error de actitud para un controlador:',
        items: ['Leer q actual (estimador) y q deseado (guiado)', 'q_e = conj(q) ⊗ q_d', 'Si w_e < 0, cambiar el signo de q_e (camino corto)', 'Eje-ángulo: e ≈ 2·[x_e, y_e, z_e]', 'Par = Kp·e − Kd·ω'],
        explain: 'Es el esquema de un controlador PD en cuaterniones: la parte vectorial del error, para errores pequeños, es aproximadamente la mitad del vector de giro.',
      },
      {
        kind: 'rpo',
        body: md`En RPO la actitud aparece por triplicado: la del **perseguidor**, la del **objetivo** (que puede girar libremente: tumbling) y la **relativa** entre ambos para alinear los puertos. Comprueba en tu simulador:

- ¿Convenio escalar-primero $[w, x, y, z]$ o escalar-último (JPL/ROS $[x, y, z, w]$)? Mezclarlos es un bug clásico.
- ¿Hamilton o JPL? (cambia el orden de la multiplicación).
- ¿Dónde se renormaliza el cuaternión?`,
      },
      {
        kind: 'kata',
        title: 'Kata: librería mínima de cuaterniones',
        body: md`Implementa §qmul§, §qconj§, §q2dcm§, §qfromaxisangle§ y §qerror§ en NumPy. Test: componer 90° en z con 90° en x y comparar con la multiplicación de DCMs. Después compara con §scipy.spatial.transform.Rotation§ (¡ojo, usa escalar al final!).`,
      },
      { kind: 'reflect', prompt: '¿Por qué un cuaternión usa el ángulo mitad φ/2? Intenta explicarlo con la idea de que q y −q son la misma rotación.' },
    ],
    cards: [
      { q: 'Cuaternión de un giro φ alrededor de ê', a: 'q = [cos(φ/2), ê·sin(φ/2)]' },
      { q: '¿Qué es el gimbal lock?', a: 'Singularidad de los ángulos de Euler: con el ángulo intermedio a ±90°, dos ejes se alinean y se pierde un grado de libertad.' },
      { q: 'Cinemática del cuaternión', a: 'q̇ = ½ q ⊗ [0, ω] (ω en ejes cuerpo); renormalizar tras integrar.' },
      { q: 'Error de actitud con cuaterniones', a: 'q_e = q* ⊗ q_d; ángulo = 2·acos|w_e|.' },
    ],
  },
  {
    id: 't4-pid',
    branch: 'tronco',
    title: 'Realimentación: PID',
    subtitle: 'Proporcional, integral, derivativo y saturación',
    minutes: 16,
    prereqs: ['t1-estado'],
    steps: [
      {
        kind: 'hook',
        title: 'El 90 % de los lazos del mundo',
        body: md`Las válvulas de tu robot flotante, los motores de un brazo, la altitud de un dron, la temperatura de un cubesat... casi todo se controla con un PID. Es sencillo, robusto y, mal sintonizado, una fuente inagotable de oscilaciones.

Vamos a controlar la posición de un carro de 1 kg con fricción, un motor que satura a 10 N y una fuerza externa constante (una pendiente, viento).`,
      },
      {
        kind: 'predict',
        prompt: 'Con solo control proporcional (Ki = Kd = 0) y una fuerza externa constante empujando hacia atrás, ¿dónde se para el carro?',
        options: ['Justo en la consigna', 'Un poco antes de la consigna, para siempre', 'Oscila indefinidamente', 'Se va hacia atrás'],
        answer: 1,
        reveal: md`En equilibrio la fuerza del controlador debe compensar la perturbación: $K_p e = d$, así que queda un error $e = d/K_p$. Subir $K_p$ lo reduce pero aumenta la oscilación. La acción **integral** acumula ese error hasta anularlo.`,
      },
      { kind: 'sim', sim: 'pid', mode: 'pid', intro: 'Empieza solo con Kp, añade Kd para amortiguar y Ki para el error final.' },
      {
        kind: 'explain',
        title: 'La anatomía de un PID',
        body: md`$$u(t) = K_p\, e(t) + K_i \int_0^t e\,d\tau + K_d\, \dot{e}(t), \qquad e = r - y$$

- **P**: reacciona al error actual (muelle). Más $K_p$ → más rápido y más oscilante.
- **I**: reacciona al error acumulado; elimina el error estacionario. Demasiado → sobrepico y oscilaciones lentas.
- **D**: reacciona a la tendencia (amortiguador). Frena el sobrepico, pero amplifica el ruido.

Para una masa $m\ddot{x} = u$ con PD, el lazo cerrado es un oscilador: $\omega_n = \sqrt{K_p/m}$, $\zeta = K_d/(2\sqrt{K_p m})$. Con $\zeta \approx 0{,}7$ obtienes ~5 % de sobrepico.

**Saturación y anti-windup**: si el actuador satura, el integrador sigue acumulando y luego tarda en "descargarse" (windup). Solución típica: dejar de integrar mientras se satura (integración condicional), que es lo que hace esta simulación.`,
      },
      {
        kind: 'numeric',
        prompt: 'Masa m = 1 kg sin fricción, control PD con Kp = 16 N/m. ¿Qué Kd da amortiguamiento crítico (ζ = 1)?',
        answer: 8,
        tol: 0.02,
        unit: 'N·s/m',
        hints: ['$\\zeta = K_d / (2\\sqrt{K_p m})$.', 'Despeja $K_d = 2\\zeta\\sqrt{K_p m}$.'],
        solution: md`$K_d = 2 \cdot 1 \cdot \sqrt{16 \cdot 1} = 8$ N·s/m. Con $\omega_n = 4$ rad/s.`,
      },
      {
        kind: 'quiz',
        prompt: 'Tu sensor de posición tiene mucho ruido de alta frecuencia. ¿Qué término del PID sufrirá más?',
        options: ['P', 'I', 'D', 'Ninguno'],
        answer: 2,
        feedback: [
          'P amplifica el ruido por Kp, pero sin acentuarlo con la frecuencia.',
          'La integral promedia: de hecho filtra el ruido.',
          'Exacto: derivar ruido de alta frecuencia lo amplifica enormemente. Por eso se filtra la derivada o se usa la velocidad medida/estimada directamente.',
          'El término derivativo es muy sensible al ruido.',
        ],
      },
      {
        kind: 'order',
        prompt: 'Ordena un ciclo de un PID digital en un microcontrolador:',
        items: ['Leer el sensor', 'e = consigna − medida', 'integral += e·dt (si no satura)', 'derivada = (e − e_anterior)/dt', 'u = Kp·e + Ki·integral + Kd·derivada', 'Saturar u y enviarlo al actuador', 'Esperar al siguiente periodo dt'],
        explain: 'El orden importa: la integración condicional necesita saber si u satura; y el periodo dt debe ser constante (o medido) para que I y D tengan sentido.',
      },
      {
        kind: 'rpo',
        body: md`En RPO el PD aparece en el control de **actitud** (par = $K_p\,e_q - K_d\,\omega$) y en el control de **posición relativa** del tramo final. Pero tus propulsores de CO₂ son **on/off**: no puedes pedir "0,37 N". Se usan:

- **Banda muerta + histéresis** (Schmitt trigger), como el piloto automático de la misión final de este curso.
- **PWM/PWPF** (pulse-width pulse-frequency): convierten un mando continuo en pulsos.

Mira cómo modela tu simulador el mínimo impulso (MIB) y la banda muerta de los propulsores.`,
      },
      {
        kind: 'kata',
        title: 'Kata: PID con anti-windup y válvulas on/off',
        body: md`Programa el carro de este reto en Python (Euler semi-implícito, dt = 1 ms) y un PID con anti-windup. Después sustituye el actuador continuo por uno on/off de ±10 N con banda muerta y compara el número de conmutaciones (esto es lo que gastará CO₂ en tu robot).`,
      },
      { kind: 'reflect', prompt: '¿Por qué la acción integral elimina el error estacionario frente a una perturbación constante? Explícalo sin fórmulas.' },
    ],
    cards: [
      { q: 'PD sobre una masa: ωn y ζ', a: 'ωn = √(Kp/m), ζ = Kd / (2√(Kp m)).' },
      { q: '¿Qué es el windup integral?', a: 'Acumulación del integrador mientras el actuador satura; provoca sobrepicos grandes. Se evita con integración condicional o back-calculation.' },
      { q: 'Error estacionario con solo P y perturbación d', a: 'e = d / Kp; la acción integral lo elimina.' },
      { q: '¿Qué término del PID amplifica el ruido de medida?', a: 'El derivativo; se filtra o se usa la velocidad estimada.' },
    ],
  },
  {
    id: 't5-lqr',
    branch: 'tronco',
    title: 'Espacio de estados y LQR',
    subtitle: 'Control óptimo: pagar por error y por mando',
    minutes: 16,
    prereqs: ['t4-pid'],
    steps: [
      {
        kind: 'hook',
        title: 'De ajustar perillas a escribir lo que quieres',
        body: md`Con el PID ajustas ganancias a ojo. Con el **LQR** (regulador lineal cuadrático) escribes qué te importa —"no quiero error de posición" y "el combustible es caro"— y las matemáticas te devuelven las ganancias óptimas.

Es la base del control de muchos satélites y, en RPO, de la aproximación con propulsión continua y de la familia MPC.`,
      },
      {
        kind: 'predict',
        prompt: 'En un LQR aumentas mucho el peso R (coste del mando). ¿Qué esperas?',
        options: ['Respuesta más rápida y agresiva', 'Respuesta más lenta y suave, menos mando', 'No cambia nada', 'El sistema se vuelve inestable'],
        answer: 1,
        reveal: md`Si el mando "cuesta caro", el óptimo es usar menos: ganancias menores, respuesta más lenta. El LQR siempre es estable (con márgenes de fase ≥ 60° en el caso de estado completo), así que no se desestabiliza al cambiar pesos.`,
      },
      { kind: 'sim', sim: 'pid', mode: 'lqr', intro: 'Los pesos están en escala logarítmica. Observa las ganancias y los polos.' },
      {
        kind: 'explain',
        title: 'El problema LQR',
        body: md`Sistema lineal $\dot{\mathbf{x}} = A\mathbf{x} + B\mathbf{u}$. Buscamos $\mathbf{u}$ que minimice

$$J = \int_0^\infty \left(\mathbf{x}^T Q\, \mathbf{x} + \mathbf{u}^T R\, \mathbf{u}\right) dt$$

La solución es una realimentación lineal $\mathbf{u} = -K\mathbf{x}$ con $K = R^{-1}B^T P$, donde $P$ resuelve la **ecuación algebraica de Riccati**:

$$A^T P + P A - P B R^{-1} B^T P + Q = 0$$

Para el doble integrador $m\ddot{x} = u$ con $Q = \mathrm{diag}(q_1, q_2)$ sale en forma cerrada: $k_1 = \sqrt{q_1/r}$ y $k_2 = \sqrt{(q_2 + 2m\sqrt{q_1 r})/r}$. Con $q_2 = 0$ y $m=1$, el amortiguamiento resulta $\zeta = 1/\sqrt{2} \approx 0{,}707$: ¡el "buen" amortiguamiento clásico sale solo!

Regla de Bryson para empezar: $Q_{ii} = 1/x_{i,\max}^2$, $R_{jj} = 1/u_{j,\max}^2$.`,
      },
      {
        kind: 'numeric',
        prompt: 'Doble integrador con m = 1, q₁ = 4, q₂ = 0, r = 1. ¿Cuánto vale k₂ (ganancia de velocidad)?',
        answer: 2,
        tol: 0.02,
        hints: ['$k_1 = \\sqrt{q_1/r} = 2$.', '$k_2 = \\sqrt{(q_2 + 2\\sqrt{q_1 r})/r}$.'],
        solution: md`$k_2 = \sqrt{(0 + 2\sqrt{4})/1} = \sqrt{4} = 2$. Polos: $s^2 + 2s + 2 = 0 \Rightarrow s = -1 \pm j$, ζ = 0,707.`,
      },
      {
        kind: 'quiz',
        prompt: 'Activas la perturbación constante con tu LQR. ¿Qué observas y por qué?',
        options: ['Nada: el LQR es óptimo', 'Error permanente: el LQR es un PD "inteligente" sin acción integral', 'Inestabilidad', 'El LQR se recalcula solo'],
        answer: 1,
        feedback: [
          'Es óptimo para el modelo sin perturbaciones. El modelo no incluye la pendiente.',
          'Correcto. La solución es aumentar el estado con la integral del error (LQI) o estimar la perturbación con un observador.',
          'Sigue siendo estable; solo que no llega a la consigna.',
          'Las ganancias son fijas; no "aprende" la perturbación.',
        ],
      },
      {
        kind: 'rpo',
        body: md`Las ecuaciones de Clohessy-Wiltshire son lineales: $\dot{\mathbf{x}} = A_{CW}\mathbf{x} + B\mathbf{u}$. Puedes diseñar un LQR directamente sobre ellas para mantener una posición relativa (station-keeping) o seguir una trayectoria, pesando combustible ($R$) frente a precisión ($Q$). Si tu simulador tiene un modo de control continuo, busca dónde se calculan $K$ o si se usa MPC (que añade restricciones como el cono de aproximación).`,
      },
      {
        kind: 'kata',
        title: 'Kata: LQR sobre Clohessy-Wiltshire',
        body: md`Con §scipy.linalg.solve_continuous_are§ calcula el LQR para el sistema CW plano (4 estados, 2 mandos) con $n = 0{,}00113$ rad/s. Simula el regreso a $(0, -50)$ m desde $(20, -200)$ m y grafica la trayectoria y el Δv total para tres valores de R.`,
      },
      { kind: 'reflect', prompt: '¿Qué ventaja tiene diseñar un controlador eligiendo Q y R frente a elegir directamente Kp y Kd? ¿Y qué inconveniente?' },
    ],
    cards: [
      { q: 'Ley de control LQR', a: 'u = −Kx, K = R⁻¹BᵀP, con P de la ecuación algebraica de Riccati.' },
      { q: 'Ecuación algebraica de Riccati (continua)', a: 'AᵀP + PA − PBR⁻¹BᵀP + Q = 0' },
      { q: 'Regla de Bryson', a: 'Q_ii = 1/x_max², R_jj = 1/u_max² como punto de partida.' },
      { q: '¿Cómo añadir acción integral a un LQR?', a: 'Aumentando el estado con la integral del error (LQI) o con un observador de perturbaciones.' },
    ],
  },
  {
    id: 't6-kalman',
    branch: 'tronco',
    title: 'Filtro de Kalman',
    subtitle: 'Predecir, medir y fusionar con incertidumbre',
    minutes: 18,
    prereqs: ['t1-estado'],
    steps: [
      {
        kind: 'hook',
        title: 'Ningún sensor dice la verdad',
        body: md`El lidar de una nave mide la distancia con ruido; la IMU de un dron deriva; el GPS de un rover salta. El filtro de Kalman combina **lo que esperas** (modelo dinámico) con **lo que mides**, pesando cada parte según su incertidumbre. Lo usó el Apolo para navegar a la Luna y está dentro de casi cualquier robot o satélite.`,
      },
      {
        kind: 'predict',
        prompt: 'Le dices al filtro que el sensor es casi perfecto (σ_r muy pequeño), pero en realidad tiene σ = 2 m. ¿Qué hará la estimación?',
        options: ['Será muy suave y precisa', 'Copiará la medida con todo su ruido', 'Ignorará las medidas', 'Divergirá hacia infinito'],
        answer: 1,
        reveal: md`Si el filtro cree que la medida es perfecta, la ganancia $K \to 1$ y la estimación salta a cada medida: copia el ruido. Además su covarianza será demasiado pequeña (filtro **sobreconfiado**): la verdad quedará fuera de ±2σ casi siempre.`,
      },
      { kind: 'sim', sim: 'kalman', intro: 'Ajusta q y r hasta que el error sea pequeño y la banda ±2σ sea honesta.' },
      {
        kind: 'explain',
        title: 'Predicción y corrección',
        body: md`Modelo lineal: $\mathbf{x}_{k} = F\mathbf{x}_{k-1} + G\mathbf{u} + \mathbf{w}$, medida $\mathbf{z}_k = H\mathbf{x}_k + \mathbf{v}$, con $\mathbf{w} \sim \mathcal{N}(0, Q)$, $\mathbf{v} \sim \mathcal{N}(0, R)$.

**Predicción**
$$\hat{\mathbf{x}}^- = F\hat{\mathbf{x}} + G\mathbf{u}, \qquad P^- = F P F^T + Q$$

**Actualización**
$$\mathbf{y} = \mathbf{z} - H\hat{\mathbf{x}}^-,\quad S = HP^-H^T + R,\quad K = P^-H^T S^{-1}$$
$$\hat{\mathbf{x}} = \hat{\mathbf{x}}^- + K\mathbf{y}, \qquad P = (I - KH)P^-$$

Intuición 1D: con previo de varianza $P$ y medida de varianza $R$, $K = P/(P+R)$. Si confías más en la medida ($R$ pequeño), $K \to 1$.

**Consistencia**: un filtro bien ajustado tiene innovaciones $\mathbf{y}$ "blancas" y con covarianza $S$; el error real cae dentro de ±2σ ~95 % del tiempo (tests NEES/NIS).`,
      },
      {
        kind: 'numeric',
        prompt: 'Tu estimación previa es x = 10 m con σ = 3 m. Llega una medida z = 16 m con σ = 3 m. ¿Cuál es la estimación fusionada?',
        answer: 13,
        tol: 0.01,
        unit: 'm',
        hints: ['$K = P/(P+R)$ con $P = R = 9$.', '$\\hat x = x + K(z - x)$.'],
        solution: md`$K = 9/18 = 0{,}5$, $\hat{x} = 10 + 0{,}5\cdot 6 = 13$ m, y la varianza baja a 4,5 (σ ≈ 2,12 m): **fusionar dos medidas igual de buenas mejora la precisión en √2**.`,
      },
      {
        kind: 'order',
        prompt: 'Ordena un ciclo del filtro de Kalman:',
        items: ['Propagar el estado con el modelo: x⁻ = F x + G u', 'Propagar la covarianza: P⁻ = F P Fᵀ + Q', 'Calcular la innovación y = z − H x⁻ y su covarianza S', 'Calcular la ganancia K = P⁻ Hᵀ S⁻¹', 'Corregir: x = x⁻ + K y', 'Reducir la covarianza: P = (I − K H) P⁻'],
        explain: 'Predecir con el modelo, comparar con la medida, corregir proporcionalmente a la confianza relativa.',
      },
      {
        kind: 'quiz',
        prompt: 'Durante el apagón del sensor (actívalo en la simulación), ¿qué le pasa a la covarianza P?',
        options: ['Se queda constante', 'Crece, porque solo hay predicciones', 'Baja a cero', 'Se hace negativa'],
        answer: 1,
        feedback: [
          'Sin medidas no hay nada que la reduzca, y Q la sigue aumentando.',
          'Exacto: $P^- = FPF^T + Q$ crece en cada paso. El filtro sabe que cada vez sabe menos; al volver el sensor, K es grande y corrige rápido.',
          'Eso solo pasaría con medidas perfectas.',
          'Una covarianza nunca debe ser negativa; si pasa es un bug numérico (usa la forma de Joseph).',
        ],
      },
      {
        kind: 'rpo',
        body: md`La **navegación relativa** de tu simulador es casi seguro un EKF o UKF: estado relativo (CW o no lineal), medidas de cámara (ángulos), lidar (distancia) o GPS diferencial. Puntos que conviene mirar en el código:

- ¿Qué Q (ruido de proceso) modela el empuje no perfecto y las perturbaciones?
- ¿Cómo se trata la observabilidad con **solo ángulos** (angles-only navigation: falta la distancia)?
- ¿Hay detección de medidas atípicas (gating con la distancia de Mahalanobis)?`,
      },
      {
        kind: 'kata',
        title: 'Kata: KF de velocidad constante',
        body: md`Reproduce esta simulación en Python (dt = 0,1 s, σ_a = 0,5 m/s², σ_z = 2 m). Calcula el NEES medio sobre 50 realizaciones Monte Carlo para tres valores de q y comprueba cuál es consistente (NEES ≈ dimensión del estado = 2).`,
      },
      { kind: 'reflect', prompt: 'Explica qué significa que un filtro sea "consistente" y por qué un filtro sobreconfiado es peligroso en un acoplamiento.' },
    ],
    cards: [
      { q: 'Ganancia de Kalman', a: 'K = P⁻Hᵀ(HP⁻Hᵀ + R)⁻¹; en 1D, K = P/(P+R).' },
      { q: 'Predicción de la covarianza', a: 'P⁻ = F P Fᵀ + Q' },
      { q: '¿Qué es un filtro sobreconfiado?', a: 'Su covarianza P es menor que el error real: ignora medidas útiles y puede divergir.' },
      { q: 'Fusionar dos medidas iguales de varianza σ²', a: 'Varianza resultante σ²/2 (precisión mejora en √2).' },
    ],
  },
];
