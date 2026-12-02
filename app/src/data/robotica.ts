import type { Lesson } from './types';
const md = String.raw;

export const ROBOTICA: Lesson[] = [
  {
    id: 'r1-fk',
    branch: 'robotica',
    title: 'Cinemática directa',
    subtitle: 'De ángulos de articulación a posición de la pinza',
    minutes: 12,
    prereqs: ['t2-marcos'],
    steps: [
      {
        kind: 'hook',
        title: 'El Canadarm2 y tu escritorio',
        body: md`El brazo de la ISS captura cápsulas Dragon y Cygnus que llegan a pocos metros: es RPO terminado a mano. Todo empieza por una pregunta sencilla: si conozco los ángulos de cada articulación, ¿dónde está la pinza? Eso es la **cinemática directa** (FK) y es solo encadenar marcos.`,
      },
      {
        kind: 'predict',
        prompt: 'Brazo de dos eslabones (L₁ = 1 m, L₂ = 0,7 m). ¿Qué región puede alcanzar la pinza?',
        options: ['Un círculo de radio 1,7 m', 'Un anillo entre radios 0,3 m y 1,7 m', 'Un cuadrado de 1,7 m de lado', 'Cualquier punto del plano'],
        answer: 1,
        reveal: md`Con el codo totalmente estirado llegas a $L_1 + L_2 = 1{,}7$ m; con el codo plegado del todo te quedas a $|L_1 - L_2| = 0{,}3$ m. El **espacio de trabajo** es el anillo entre ambos radios (lo verás sombreado).`,
      },
      { kind: 'sim', sim: 'arm', mode: 'fk' },
      {
        kind: 'explain',
        title: 'FK = producto de transformaciones',
        body: md`Para el brazo planar 2R:

$$x = L_1\cos\theta_1 + L_2\cos(\theta_1+\theta_2), \qquad y = L_1\sin\theta_1 + L_2\sin(\theta_1+\theta_2)$$

En general cada articulación aporta una transformación homogénea y la pinza está en $T_{0E} = T_{01}(\theta_1)\,T_{12}(\theta_2)\cdots T_{n-1,E}$. Para brazos 3D se sistematiza con los parámetros de **Denavit-Hartenberg** (4 números por eslabón) o con la fórmula del **producto de exponenciales** (giros/"screws").

Fíjate: los ángulos se **suman** a lo largo de la cadena porque cada eslabón se mide respecto al anterior.`,
      },
      {
        kind: 'numeric',
        prompt: 'Con θ₁ = 90° y θ₂ = −90°, ¿cuál es la coordenada x de la pinza (L₁ = 1, L₂ = 0,7)?',
        answer: 0.7,
        tol: 0.02,
        unit: 'm',
        hints: ['El codo está en $(L_1\\cos 90°, L_1\\sin 90°) = (0, 1)$.', 'El segundo eslabón apunta a θ₁ + θ₂ = 0°.'],
        solution: md`$x = 1\cdot\cos 90° + 0{,}7\cos 0° = 0{,}7$ m, $y = 1 + 0 = 1$ m. Pruébalo en la simulación.`,
      },
      {
        kind: 'quiz',
        prompt: '¿Cuántas soluciones (configuraciones) suele haber para un punto interior del espacio de trabajo de un brazo 2R?',
        options: ['Una', 'Dos: codo a un lado o al otro', 'Infinitas', 'Ninguna'],
        answer: 1,
        feedback: [
          'Solo en el borde del espacio de trabajo hay una única solución.',
          'Correcto: "codo arriba" y "codo abajo". Lo explotarás en la siguiente lección.',
          'Infinitas aparecen con brazos redundantes (más articulaciones que grados de libertad de la tarea).',
          'Los puntos interiores siempre son alcanzables.',
        ],
      },
      {
        kind: 'rpo',
        body: md`En misiones de servicio en órbita (OSAM, captura de satélites con brazo, ERA, Canadarm), el brazo va montado en un satélite que **flota**: al mover el brazo, la base gira y se desplaza (conservación del momento). Eso se modela con el **jacobiano generalizado**. Si algún día tu simulador RPO añade un brazo de captura, la FK será la misma, pero la dinámica no.`,
      },
      {
        kind: 'kata',
        title: 'Kata: FK genérica con DH',
        body: md`Escribe §fk_dh(dh_table, q)§ que devuelva la matriz 4×4 de la pinza a partir de una tabla DH. Pruébala con este brazo 2R (a₁ = 1, a₂ = 0,7) y compara con la fórmula cerrada. Si tienes la impresora 3D a mano, un brazo de 2 servos sobre la mesa te permite comprobarlo con una regla.`,
      },
      { kind: 'reflect', prompt: '¿Por qué en la fórmula de la pinza aparece θ₁ + θ₂ y no solo θ₂?' },
    ],
    cards: [
      { q: 'FK de un brazo planar 2R', a: 'x = L₁cosθ₁ + L₂cos(θ₁+θ₂); y = L₁sinθ₁ + L₂sin(θ₁+θ₂)' },
      { q: 'Espacio de trabajo de un 2R', a: 'Anillo entre |L₁ − L₂| y L₁ + L₂.' },
      { q: '¿Qué son los parámetros DH?', a: 'Cuatro parámetros por eslabón (a, α, d, θ) que definen la transformación entre marcos consecutivos.' },
    ],
  },
  {
    id: 'r2-ik',
    branch: 'robotica',
    title: 'Cinemática inversa',
    subtitle: 'De la posición deseada a los ángulos (analítica)',
    minutes: 14,
    prereqs: ['r1-fk'],
    steps: [
      {
        kind: 'hook',
        title: 'Al revés es más difícil',
        body: md`Al operador le da igual el ángulo del codo: quiere la pinza **ahí**. La cinemática inversa (IK) responde "¿qué ángulos pongo?". Puede tener varias soluciones, una o ninguna. Y elegir la equivocada puede meter el codo en un panel solar.`,
      },
      {
        kind: 'predict',
        prompt: 'Para alcanzar un punto con el brazo 2R calculas cos θ₂ = 1,3. ¿Qué significa?',
        options: ['El codo está a 1,3 rad', 'El punto está fuera del espacio de trabajo', 'Hay que usar el otro codo', 'Error de redondeo'],
        answer: 1,
        reveal: md`El coseno no puede pasar de 1: el triángulo $L_1$, $L_2$, distancia al punto no se puede cerrar. El punto está más lejos que $L_1 + L_2$. Un buen código de IK siempre comprueba $|\cos\theta_2| \le 1$.`,
      },
      { kind: 'sim', sim: 'arm', mode: 'ik', intro: 'Mantén pulsado y arrastra sobre el lienzo para mover la pinza.' },
      {
        kind: 'explain',
        title: 'La IK analítica del 2R',
        body: md`Por el teorema del coseno sobre el triángulo hombro-codo-pinza, con $d^2 = x^2 + y^2$:

$$\cos\theta_2 = \frac{x^2 + y^2 - L_1^2 - L_2^2}{2L_1L_2}, \qquad \theta_2 = \pm\arccos(\cdot)$$

$$\theta_1 = \operatorname{atan2}(y, x) - \operatorname{atan2}\!\left(L_2\sin\theta_2,\; L_1 + L_2\cos\theta_2\right)$$

El signo de $\theta_2$ elige la rama (codo). Usa siempre **atan2**, no atan: necesita el cuadrante.

Para brazos de 6 ejes con muñeca esférica se separa posición (3 primeros ejes) y orientación (muñeca): **desacoplo cinemático**. Cuando no hay solución cerrada, se usa IK numérica (siguiente lección).`,
      },
      {
        kind: 'numeric',
        prompt: 'Objetivo en (1,2; 0,5) m con L₁ = 1 y L₂ = 0,7. ¿Cuánto vale cos θ₂?',
        answer: 0.1429,
        tol: 0.02,
        hints: ['$x^2 + y^2 = 1{,}44 + 0{,}25$.', '$L_1^2 + L_2^2 = 1{,}49$ y $2L_1L_2 = 1{,}4$.'],
        solution: md`$\cos\theta_2 = (1{,}69 - 1{,}49)/1{,}4 = 0{,}1429$, así que $\theta_2 = \pm 81{,}8°$.`,
      },
      {
        kind: 'quiz',
        prompt: 'Al mover la pinza en línea recta, la IK salta de "codo arriba" a "codo abajo" de golpe. ¿Qué problema provoca en un robot real?',
        options: ['Ninguno, la pinza está en el mismo sitio', 'Un movimiento brusco enorme de las articulaciones que puede chocar o saturar motores', 'Que la FK deja de funcionar', 'Que se pierde la calibración'],
        answer: 1,
        feedback: [
          'La pinza sí, pero el resto del brazo barre medio espacio en un instante.',
          'Exacto. Por eso la IK debe ser **continua**: se elige la rama más cercana a la configuración actual.',
          'La FK siempre funciona.',
          'No afecta a la calibración.',
        ],
      },
      {
        kind: 'rpo',
        body: md`La IK aparece también "disfrazada" en RPO: calcular qué **actitud** debe tener el perseguidor para que su sensor apunte al objetivo, o qué ángulos de **gimbal** de una antena o cámara siguen a un satélite (¡tu estación base hará esto con el rotor de la antena!). Siempre: comprobar alcanzabilidad, elegir rama, evitar saltos.`,
      },
      {
        kind: 'kata',
        title: 'Kata: IK con selección de rama',
        body: md`Implementa §ik_2r(x, y, q_actual)§ que devuelva la solución más cercana a §q_actual§ o §None§ si no es alcanzable. Haz que la pinza recorra un círculo y comprueba que nunca salta de rama.`,
      },
      { kind: 'reflect', prompt: 'Explica por qué hay dos soluciones y qué criterio usarías para elegir una en un robot real.' },
    ],
    cards: [
      { q: 'cos θ₂ en la IK del 2R', a: '(x² + y² − L₁² − L₂²) / (2 L₁ L₂); si |·| > 1 el punto no es alcanzable.' },
      { q: 'θ₁ en la IK del 2R', a: 'atan2(y, x) − atan2(L₂ sinθ₂, L₁ + L₂ cosθ₂)' },
      { q: '¿Qué es el desacoplo cinemático?', a: 'En brazos con muñeca esférica, resolver la posición con los 3 primeros ejes y la orientación con los 3 de la muñeca.' },
    ],
  },
  {
    id: 'r3-jacobiano',
    branch: 'robotica',
    title: 'Jacobiano y singularidades',
    subtitle: 'Velocidades, IK numérica y DLS',
    minutes: 16,
    prereqs: ['r2-ik'],
    steps: [
      {
        kind: 'hook',
        title: 'Cuando la matemática pide velocidad infinita',
        body: md`El **jacobiano** $J$ relaciona velocidades de articulación con velocidad de la pinza: $\dot{\mathbf{p}} = J(\mathbf{q})\,\dot{\mathbf{q}}$. Invertirlo da la IK numérica... salvo en las **singularidades**, donde el brazo pierde una dirección y la inversa pide velocidades enormes.`,
      },
      {
        kind: 'predict',
        prompt: '¿Cuándo es singular el jacobiano de un brazo 2R?',
        options: ['Cuando θ₁ = 0', 'Cuando θ₂ = 0 o 180° (brazo estirado o plegado)', 'Nunca', 'Cuando la pinza está en el eje y'],
        answer: 1,
        reveal: md`$\det J = L_1L_2\sin\theta_2$. Con el brazo estirado o plegado, los dos eslabones están alineados y la pinza no puede moverse en la dirección radial: se pierde un grado de libertad. Es el equivalente robótico del gimbal lock.`,
      },
      { kind: 'sim', sim: 'arm', mode: 'jacobian', intro: 'Prueba J⁻¹ en la tercera diana y luego DLS. Mira el "máx |Δθ|" y la elipse de manipulabilidad.' },
      {
        kind: 'explain',
        title: 'Tres formas de usar el jacobiano',
        body: md`$$J = \begin{bmatrix} -L_1 s_1 - L_2 s_{12} & -L_2 s_{12} \\ L_1 c_1 + L_2 c_{12} & L_2 c_{12}\end{bmatrix}$$

Iteración de IK numérica con error $\mathbf{e} = \mathbf{p}_d - \mathbf{p}(\mathbf{q})$:

- **Traspuesta**: $\Delta\mathbf{q} = \alpha J^T\mathbf{e}$. Siempre bien definida, lenta.
- **(Pseudo)inversa**: $\Delta\mathbf{q} = J^{+}\mathbf{e}$. Rápida (Newton), explota cerca de singularidades.
- **Mínimos cuadrados amortiguados (DLS / Levenberg-Marquardt)**: $\Delta\mathbf{q} = J^T(JJ^T + \lambda^2 I)^{-1}\mathbf{e}$. Cambia exactitud por robustez cerca de singularidades.

La **elipse de manipulabilidad** (ejes = valores singulares de $J$) muestra en qué direcciones la pinza se mueve fácil. Su área $\propto|\det J|$ cae a cero en la singularidad.`,
      },
      {
        kind: 'numeric',
        prompt: '¿Cuánto vale |det J| con θ₂ = 30° (L₁ = 1, L₂ = 0,7)?',
        answer: 0.35,
        tol: 0.02,
        hints: ['$\\det J = L_1 L_2 \\sin\\theta_2$.'],
        solution: md`$1 \cdot 0{,}7 \cdot \sin 30° = 0{,}35$. Con θ₂ = 90° sería 0,7 (máxima manipulabilidad).`,
      },
      {
        kind: 'quiz',
        prompt: '¿Qué hace el término λ² en DLS?',
        options: ['Acelera la convergencia siempre', 'Limita el tamaño del paso cuando J está mal condicionado, a cambio de un pequeño sesgo', 'Elimina las singularidades del brazo', 'Nada si λ < 1'],
        answer: 1,
        feedback: [
          'Lejos de singularidades la ralentiza ligeramente.',
          'Exacto: es una regularización (como Tikhonov). Lo usan casi todos los solvers de IK reales y es el mismo truco que Levenberg-Marquardt en ajuste de curvas.',
          'La singularidad física sigue ahí; DLS solo evita que el algoritmo pida velocidades absurdas.',
          'Incluso λ pequeño cambia mucho el comportamiento cerca de la singularidad.',
        ],
      },
      {
        kind: 'rpo',
        body: md`El jacobiano está en todas partes en GNC: el **jacobiano de medida** $H$ del EKF (cómo cambia la medida del lidar al mover el estado), el jacobiano de la dinámica para linealizar, y la **matriz de sensibilidad** en determinación de órbita (siguiente bloque). La regularización tipo DLS reaparece en el ajuste de mínimos cuadrados (Levenberg-Marquardt). Misma idea, distintos nombres.`,
      },
      {
        kind: 'kata',
        title: 'Kata: IK numérica con DLS',
        body: md`Implementa la IK DLS para el 2R y para un 3R planar (redundante). En el 3R añade un objetivo secundario en el espacio nulo: $\Delta\mathbf{q} = J^+\mathbf{e} + (I - J^+J)\mathbf{z}$ para alejar el codo de un obstáculo.`,
      },
      { kind: 'reflect', prompt: 'Relaciona la singularidad del brazo con el gimbal lock de los ángulos de Euler. ¿En qué se parecen?' },
    ],
    cards: [
      { q: 'Relación del jacobiano', a: 'ṗ = J(q) q̇ (velocidades articulares → velocidad de la pinza).' },
      { q: 'det J del brazo 2R', a: 'L₁ L₂ sin θ₂ → singular con θ₂ = 0 o π.' },
      { q: 'Paso DLS', a: 'Δq = Jᵀ(JJᵀ + λ²I)⁻¹ e' },
      { q: '¿Qué es la elipse de manipulabilidad?', a: 'La imagen de un círculo de velocidades articulares unitarias por J; muestra las direcciones fáciles/difíciles de la pinza.' },
    ],
  },
  {
    id: 'r4-diferencial',
    branch: 'robotica',
    title: 'Robots móviles',
    subtitle: 'Tracción diferencial, no holonomía y control a una pose',
    minutes: 16,
    prereqs: ['t2-marcos', 't4-pid'],
    steps: [
      {
        kind: 'hook',
        title: 'Un coche no puede moverse de lado',
        body: md`Un robot diferencial (dos ruedas motrices) puede girar sobre sí mismo, pero no desplazarse lateralmente. Esa restricción de velocidad, que no se puede integrar en una restricción de posición, se llama **no holonómica**: puedes llegar a cualquier pose, pero no por cualquier camino.

Tu robot flotante RPO es, en cambio, **holonómico** en el plano: con 8 toberas empuja en cualquier dirección. Entender la diferencia es clave para el control.`,
      },
      {
        kind: 'predict',
        prompt: 'Rueda izquierda a 6 rad/s y derecha a 10 rad/s. ¿Qué hace el robot?',
        options: ['Avanza recto', 'Avanza girando hacia la izquierda', 'Avanza girando hacia la derecha', 'Gira sobre sí mismo'],
        answer: 1,
        reveal: md`La rueda derecha va más rápida, así que el robot curva hacia la izquierda (giro positivo, antihorario). Avanza con la media de ambas velocidades y gira con su diferencia.`,
      },
      { kind: 'sim', sim: 'diffdrive', mode: 'drive' },
      {
        kind: 'explain',
        title: 'Cinemática del uniciclo y control polar',
        body: md`Con radio de rueda $r$ y separación $b$:

$$v = r\,\frac{\omega_R + \omega_L}{2}, \qquad \omega = r\,\frac{\omega_R - \omega_L}{b}$$
$$\dot{x} = v\cos\theta,\quad \dot{y} = v\sin\theta,\quad \dot{\theta} = \omega$$

**Control a una pose** (Siegwart): en coordenadas polares respecto a la meta, $\rho$ (distancia), $\alpha$ (ángulo hacia la meta respecto al rumbo) y $\beta$ (orientación final),

$$v = k_\rho\,\rho, \qquad \omega = k_\alpha\,\alpha + k_\beta\,\beta$$

es estable si $k_\rho > 0$, $k_\beta < 0$ y $k_\alpha - k_\rho > 0$. (En la simulación el signo de $k_\beta$ ya está incluido, por eso el slider es positivo.)`,
      },
      { kind: 'sim', sim: 'diffdrive', mode: 'goal', intro: 'Ahora deja que conduzca un controlador. Prueba a romper la condición de estabilidad.' },
      {
        kind: 'numeric',
        prompt: 'r = 0,05 m, b = 0,3 m, ω_R = 10 rad/s, ω_L = 6 rad/s. ¿Cuál es el radio de giro R = v/ω?',
        answer: 0.6,
        tol: 0.02,
        unit: 'm',
        hints: ['$v = 0{,}05\\cdot 16/2 = 0{,}4$ m/s.', '$\\omega = 0{,}05\\cdot 4/0{,}3$ rad/s.'],
        solution: md`$v = 0{,}4$ m/s, $\omega = 0{,}667$ rad/s, $R = 0{,}4/0{,}667 = 0{,}6$ m.`,
      },
      {
        kind: 'quiz',
        prompt: '¿Por qué un robot no holonómico no puede estabilizarse en una pose con un controlador continuo y que solo dependa del estado (ley u = k(x))?',
        options: ['Por falta de potencia', 'Por el teorema de Brockett: hace falta control discontinuo, variable en el tiempo o coordenadas como las polares', 'Porque las ruedas patinan', 'Sí se puede con un PID en x, y, θ'],
        answer: 1,
        feedback: [
          'No es un problema de potencia sino de estructura.',
          'Exacto. El controlador polar esquiva el problema porque su cambio de coordenadas es singular en el origen.',
          'El deslizamiento es otro problema distinto.',
          'Un PID independiente en x, y, θ no puede: no hay actuador para moverse de lado.',
        ],
      },
      {
        kind: 'rpo',
        body: md`En tu robot flotante (holonómico, 3 GDL: x, y, ψ) puedes controlar cada eje casi por separado, como una nave en el tramo final. Pero un rover de exploración o un dron de ala fija son no holonómicos. En la **mesa de aire** también debes asignar empujes a 8 toberas: eso es la **matriz de asignación** (thruster allocation), el equivalente de la cinemática de ruedas.`,
      },
      {
        kind: 'kata',
        title: 'Kata: asignación de toberas',
        body: md`Escribe la matriz $B$ (3×8) que da fuerza $[F_x, F_y]$ y par $\tau$ a partir de los 8 empujes on/off de tu robot (posiciones y direcciones de las toberas del README de §04-robot-rpo§). Resuelve la asignación para una fuerza deseada con mínimos cuadrados no negativos (§scipy.optimize.nnls§).`,
      },
      { kind: 'reflect', prompt: 'Explica con un ejemplo de la vida real qué es una restricción no holonómica.' },
    ],
    cards: [
      { q: 'v y ω de un robot diferencial', a: 'v = r(ωR + ωL)/2; ω = r(ωR − ωL)/b' },
      { q: '¿Qué es una restricción no holonómica?', a: 'Una restricción sobre las velocidades que no se puede integrar en una sobre posiciones (p. ej. no deslizar lateralmente).' },
      { q: 'Condiciones de estabilidad del control polar', a: 'kρ > 0, kβ < 0, kα − kρ > 0' },
    ],
  },
  {
    id: 'r5-odometria',
    branch: 'robotica',
    title: 'Navegación: odometría y EKF',
    subtitle: 'Deriva, balizas y el filtro de Kalman extendido',
    minutes: 18,
    prereqs: ['r4-diferencial', 't6-kalman'],
    steps: [
      {
        kind: 'hook',
        title: 'Navegar a ciegas',
        body: md`La odometría integra lo que giran las ruedas para saber dónde estás. Es perfecta... durante un rato. Un neumático un 0,2 % más grande, un pequeño deslizamiento, y el error crece sin límite. Igual que una IMU sola o un propagador orbital sin medidas: **sin medidas externas, la incertidumbre siempre crece**.`,
      },
      {
        kind: 'predict',
        prompt: 'Una rueda es un 0,2 % mayor de lo que cree el robot. Tras dos vueltas a un circuito de ~15 m, ¿qué error final esperas?',
        options: ['Menos de 1 cm', 'Unos pocos cm', 'Decenas de cm o más', 'Exactamente 0,2 % de 30 m = 6 cm'],
        answer: 2,
        reveal: md`Un error de escala en una rueda produce un **error de rumbo** que crece linealmente con la distancia, y el error lateral crece con el cuadrado de la distancia. Son decenas de centímetros o más: mucho peor que el 0,2 % "lineal" que sugiere la intuición.`,
      },
      { kind: 'sim', sim: 'diffdrive', mode: 'odom', intro: 'Lanza primero sin EKF; luego activa el EKF y repite.' },
      {
        kind: 'explain',
        title: 'EKF: Kalman para modelos no lineales',
        body: md`El modelo del robot y la medida de baliza (distancia y rumbo) son no lineales. El **EKF** linealiza en la estimación actual:

**Predicción** con odometría: $\hat{\mathbf{x}}^- = f(\hat{\mathbf{x}}, \mathbf{u})$, $\;P^- = F P F^T + Q$, con $F = \partial f/\partial\mathbf{x}$.

**Medida** de una baliza en $(l_x, l_y)$, con $\Delta x = l_x - x$, $\Delta y = l_y - y$, $q = \Delta x^2 + \Delta y^2$:

$$h(\mathbf{x}) = \begin{bmatrix}\sqrt{q} \\ \operatorname{atan2}(\Delta y, \Delta x) - \theta\end{bmatrix}, \quad H = \begin{bmatrix} -\Delta x/\sqrt{q} & -\Delta y/\sqrt{q} & 0 \\ \Delta y/q & -\Delta x/q & -1\end{bmatrix}$$

Y la actualización es la misma del KF con $H$. Detalle crítico: **envolver los ángulos** de la innovación a $(-\pi, \pi]$. Si las balizas no se conocen y se estiman a la vez, tienes **EKF-SLAM**.`,
      },
      {
        kind: 'numeric',
        prompt: 'Error de rumbo de 0,02 rad por metro recorrido (rueda 0,6 % mayor, b = 0,3 m). Tras 10 m en "línea recta", ¿cuál es el error lateral aproximado?',
        answer: 1,
        tol: 0.05,
        unit: 'm',
        hints: ['El rumbo crece como $\\theta(s) = 0{,}02\\,s$.', 'El error lateral es $\\int_0^{10}\\theta(s)\\,ds$.'],
        solution: md`$y \approx \int_0^{10} 0{,}02\,s\,ds = 0{,}01\cdot 100 = 1$ m. ¡Crece con el cuadrado de la distancia!`,
      },
      {
        kind: 'quiz',
        prompt: 'En el EKF, la innovación de rumbo sale 6,2 rad cuando el error real es −0,08 rad. ¿Qué ha pasado?',
        options: ['El sensor está roto', 'No se ha envuelto el ángulo a (−π, π]', 'La covarianza es negativa', 'Hay que usar UKF'],
        answer: 1,
        feedback: [
          'El sensor está bien; es un problema de representación del ángulo.',
          'Exacto: 6,2 − 2π ≈ −0,08. Sin envolver, el filtro "corrige" casi una vuelta entera y diverge. Bug clásico.',
          'No tiene que ver con la covarianza.',
          'El UKF también necesita envolver ángulos.',
        ],
      },
      {
        kind: 'rpo',
        body: md`En tu laboratorio RPO, la **webcam cenital con ArUco** hace de "baliza" absoluta (ground truth) y la IMU + modelo de toberas hace de odometría. En el espacio: el propagador orbital es la odometría, y GPS, lidar o cámara son las balizas. La navegación del caso real de tu simulador RPO tiene exactamente esta forma: predicción con dinámica + correcciones con sensores relativos.`,
      },
      {
        kind: 'kata',
        title: 'Kata: EKF con ArUco',
        body: md`Prepara un EKF para el robot flotante (estado $[x, y, \psi, \dot x, \dot y, \dot\psi]$) con predicción por las toberas e IMU, y corrección con la pose ArUco de la webcam a 10 Hz. Simúlalo primero con datos sintéticos en §04-robot-rpo/sim/§.`,
      },
      { kind: 'reflect', prompt: '¿Por qué la incertidumbre de la odometría crece siempre y qué la hace bajar? Relaciónalo con un satélite sin GPS.' },
    ],
    cards: [
      { q: 'Medida de distancia y rumbo a una baliza', a: 'h = [√q, atan2(Δy, Δx) − θ] con q = Δx² + Δy².' },
      { q: '¿Cómo crece el error lateral por un error de escala de rueda?', a: 'Con el cuadrado de la distancia (el rumbo crece lineal).' },
      { q: 'Diferencia KF vs EKF', a: 'El EKF linealiza f y h en la estimación actual (jacobianos F y H).' },
      { q: 'Bug clásico con ángulos en el EKF', a: 'No envolver la innovación angular a (−π, π].' },
    ],
  },
  {
    id: 'r6-dron',
    branch: 'robotica',
    title: 'Drones y control en cascada',
    subtitle: 'Dinámica de cuerpo rígido y lazos anidados',
    minutes: 16,
    prereqs: ['t4-pid', 't3-actitud'],
    steps: [
      {
        kind: 'hook',
        title: 'Un dron solo empuja hacia arriba',
        body: md`Un multirrotor no puede empujar de lado: para moverse a la derecha tiene que **inclinarse** y usar parte de su empuje. Por eso su control se organiza en **cascada**: el lazo de posición pide una inclinación, y el lazo de actitud (mucho más rápido) la consigue. Es la misma arquitectura de una nave que debe apuntar su motor antes de encenderlo.`,
      },
      {
        kind: 'predict',
        prompt: 'Si el lazo de actitud es MÁS LENTO que el de posición, ¿qué pasa?',
        options: ['Nada, solo tarda más', 'Oscilaciones o inestabilidad: el lazo externo pide inclinaciones que nunca se alcanzan a tiempo', 'Vuela mejor porque es más suave', 'El dron se queda quieto'],
        answer: 1,
        reveal: md`El lazo externo asume que la inclinación pedida se consigue "instantáneamente". Si no es así, el retraso efectivo provoca sobrepicos y oscilaciones. Regla práctica: el lazo interno, 4–10 veces más rápido.`,
      },
      { kind: 'sim', sim: 'drone', mode: 'tune' },
      {
        kind: 'explain',
        title: 'Dinámica planar y la cascada',
        body: md`Con empuje total $T = F_1 + F_2$, par $\tau = (F_1 - F_2)\,l$ e inclinación $\theta$:

$$m\ddot{x} = T\sin\theta, \qquad m\ddot{z} = T\cos\theta - mg, \qquad I\ddot{\theta} = \tau$$

**Lazo externo** (posición → aceleración deseada): $\mathbf{a}_d = K_p(\mathbf{p}_d - \mathbf{p}) - K_d\mathbf{v}$.

**Conversión**: $\theta_d = \operatorname{atan2}(a_{x,d},\, g + a_{z,d})$, $\; T = m(g + a_{z,d})/\cos\theta$.

**Lazo interno** (actitud): $\tau = I\,(K_{p,\theta}(\theta_d - \theta) - K_{d,\theta}\,\dot\theta)$.

**Asignación (mixer)**: $F_{1,2} = T/2 \pm \tau/(2l)$, saturando cada motor. Si un motor satura, se pierde control: se suele priorizar la actitud sobre el empuje total.`,
      },
      {
        kind: 'numeric',
        prompt: 'Para acelerar horizontalmente a 3 m/s² manteniendo la altura, ¿cuánto debe inclinarse el dron?',
        answer: 17,
        tol: 0.03,
        unit: '°',
        hints: ['$\\tan\\theta = a_x / g$.'],
        solution: md`$\theta = \arctan(3/9{,}81) = 17{,}0°$, y el empuje debe subir a $T = mg/\cos\theta \approx 1{,}046\,mg$.`,
      },
      {
        kind: 'quiz',
        prompt: 'Activas el viento racheado. ¿Qué lazo lo "siente" primero y lo corrige?',
        options: ['El de actitud', 'El de posición, a través de la inclinación que pide', 'Ninguno', 'El mixer'],
        answer: 1,
        feedback: [
          'El viento empuja el centro de masas; la actitud no cambia directamente en este modelo.',
          'Exacto: el viento desplaza la posición y el lazo externo pide inclinarse contra él. Para un viento constante necesitarías acción integral en ese lazo.',
          'Ambos lazos acaban reaccionando.',
          'El mixer solo reparte lo que piden los lazos.',
        ],
      },
      { kind: 'sim', sim: 'drone', mode: 'manual', intro: 'Bonus: pilota tú en modo ángulo (el lazo interno es automático).' },
      {
        kind: 'rpo',
        body: md`Tu robot flotante también tiene cascada: guiado (trayectoria CW o planeo) → control de posición (fuerza deseada) → asignación a toberas on/off; y en paralelo control de actitud con la **rueda de reacción**. En una nave real, el guiado pide además una actitud para apuntar la cámara al objetivo mientras la traslación sigue su ley. Identifica en tu simulador qué frecuencia tiene cada lazo.`,
      },
      {
        kind: 'kata',
        title: 'Kata: dron 2D en Python',
        body: md`Reproduce este dron planar con la cascada y añade un integrador en el lazo externo. Mide el error medio con viento constante de 1 N con y sin integrador. Extra: pásalo a 3D con cuaterniones (lección de actitud).`,
      },
      { kind: 'reflect', prompt: 'Explica por qué un dron necesita control en cascada y qué pasaría si intentaras controlar la posición directamente con los motores.' },
    ],
    cards: [
      { q: 'Inclinación para aceleración horizontal a', a: 'θ = atan(a/g); empuje T = mg/cos θ.' },
      { q: 'Regla del control en cascada', a: 'El lazo interno debe ser 4-10 veces más rápido que el externo.' },
      { q: 'Mixer de un dron planar', a: 'F₁,₂ = T/2 ± τ/(2l), saturando cada motor.' },
    ],
  },
];
