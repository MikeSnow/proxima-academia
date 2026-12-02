import type { Lesson } from './types';
const md = String.raw;

export const ESPACIO: Lesson[] = [
  {
    id: 'e1-dos-cuerpos',
    branch: 'espacio',
    title: 'El problema de dos cuerpos',
    subtitle: 'Gravedad, energía, vis-viva y velocidad de escape',
    minutes: 16,
    prereqs: ['t1-estado'],
    steps: [
      {
        kind: 'hook',
        title: 'Caer sin llegar nunca',
        body: md`Un satélite en órbita está **cayendo** todo el tiempo, solo que va tan rápido de lado que el suelo se curva antes de que llegue. A 400 km eso son 7,67 km/s: Madrid-Barcelona en 80 segundos.

En esta lección vas a pilotar en una caja de arena orbital y descubrir por qué en el espacio "acelerar te frena" y "frenar te acelera".`,
      },
      {
        kind: 'predict',
        prompt: 'Estás en órbita circular. Das un impulso PROGRADE (hacia delante). ¿Qué cambia?',
        options: ['Subes toda la órbita por igual', 'Sube el punto opuesto de la órbita (apoapsis); donde estás se queda igual', 'Bajas, por reacción', 'Solo aumenta tu velocidad, la órbita no cambia'],
        answer: 1,
        reveal: md`Un impulso tangencial cambia la energía y por tanto el semieje mayor, pero tu posición actual no cambia: se convierte en el **periapsis** y es el punto opuesto (a media órbita) el que sube. Pruébalo con ↑.`,
      },
      { kind: 'sim', sim: 'orbit', mode: 'escape' },
      {
        kind: 'explain',
        title: 'Las tres ecuaciones que lo explican casi todo',
        body: md`**Ecuación del movimiento** (dos cuerpos, $\mu = GM_\oplus = 398\,600$ km³/s²):
$$\ddot{\mathbf{r}} = -\frac{\mu}{r^3}\,\mathbf{r}$$

**Energía específica** (constante): $\varepsilon = \dfrac{v^2}{2} - \dfrac{\mu}{r} = -\dfrac{\mu}{2a}$. Si $\varepsilon < 0$ órbita cerrada (elipse); $\varepsilon = 0$ parábola (escape justo); $\varepsilon > 0$ hipérbola.

**Vis-viva**: $v^2 = \mu\left(\dfrac{2}{r} - \dfrac{1}{a}\right)$. Con ella sale todo:

- Velocidad circular: $v_c = \sqrt{\mu/r}$
- Velocidad de escape: $v_e = \sqrt{2\mu/r} = \sqrt{2}\,v_c$
- Periodo: $T = 2\pi\sqrt{a^3/\mu}$ (tercera ley de Kepler)

**Efecto Oberth**: un impulso Δv cambia la energía en $\Delta\varepsilon \approx v\,\Delta v$. Cuanto más rápido vas, más energía ganas por el mismo Δv: por eso se escapa mejor con impulsos prograde en el **periapsis**.`,
      },
      {
        kind: 'numeric',
        prompt: '¿Qué Δv prograde necesitas para escapar desde una órbita circular de 400 km de altitud? (R⊕ = 6378 km)',
        answer: 3.18,
        tol: 0.02,
        unit: 'km/s',
        hints: ['$v_c = \\sqrt{\\mu/r}$ con r = 6778 km.', '$\\Delta v = v_e - v_c = (\\sqrt 2 - 1)\\,v_c$.'],
        solution: md`$v_c = \sqrt{398600/6778} = 7{,}669$ km/s; $\Delta v = 0{,}4142 \cdot 7{,}669 = 3{,}18$ km/s.`,
      },
      {
        kind: 'quiz',
        prompt: 'Un satélite en órbita baja pierde energía por rozamiento atmosférico. ¿Qué le pasa a su velocidad?',
        options: ['Disminuye', 'Aumenta', 'No cambia', 'Depende de la masa'],
        answer: 1,
        feedback: [
          'Intuitivo pero falso: al perder energía baja de órbita, y en una órbita más baja la velocidad circular es mayor.',
          'Exacto, la "paradoja del satélite": $v_c = \\sqrt{\\mu/r}$ crece al bajar r. La energía potencial perdida es el doble que la cinética ganada.',
          'Sí cambia: el radio baja.',
          'En el problema de dos cuerpos la masa del satélite no aparece.',
        ],
      },
      { kind: 'sim', sim: 'orbit', mode: 'free', intro: 'Caja de arena: comprueba la paradoja con impulsos retrógrados y prueba los radiales.' },
      {
        kind: 'rpo',
        body: md`Todo RPO ocurre dentro de este problema de dos cuerpos: perseguidor y objetivo siguen $\ddot{\mathbf{r}} = -\mu\mathbf{r}/r^3$ (más perturbaciones J2, rozamiento, presión solar). El movimiento relativo que verás en el bloque RPO es la **diferencia** de dos órbitas casi iguales. Por eso la "paradoja del satélite" reaparece: para alcanzar a alguien que va delante en la misma órbita, ¡hay que frenar!`,
      },
      {
        kind: 'kata',
        title: 'Kata: elementos desde el estado',
        body: md`Escribe §rv2coe(r, v, mu)§ (elementos clásicos a partir de posición y velocidad). Pruébalo con $\mathbf{r} = [7000, 0, 0]$ km y $\mathbf{v} = [0, 8, 0]$ km/s.`,
        check: { prompt: '¿Qué excentricidad obtienes?', answer: 0.1239, tol: 0.01 },
      },
      { kind: 'reflect', prompt: 'Explica a alguien sin formación técnica por qué frenar hace que un satélite vaya más rápido.' },
    ],
    cards: [
      { q: 'Ecuación vis-viva', a: 'v² = μ(2/r − 1/a)' },
      { q: 'Energía específica orbital', a: 'ε = v²/2 − μ/r = −μ/(2a)' },
      { q: 'Velocidad de escape vs circular', a: 've = √2 · vc = √(2μ/r)' },
      { q: '¿Qué es el efecto Oberth?', a: 'Un mismo Δv cambia más la energía cuanto mayor es la velocidad (Δε ≈ v·Δv): conviene impulsar en el periapsis.' },
    ],
  },
  {
    id: 'e2-elementos',
    branch: 'espacio',
    title: 'Los seis elementos orbitales',
    subtitle: 'a, e, i, Ω, ω, ν: describir una órbita con seis números',
    minutes: 14,
    prereqs: ['e1-dos-cuerpos', 't3-actitud'],
    steps: [
      {
        kind: 'hook',
        title: 'Un TLE en una línea',
        body: md`Cuando tu estación base descargue un TLE de CelesTrak, verás números como "inclinación 51.64", "excentricidad 0005123"... Son los **elementos keplerianos**: seis números equivalentes a posición y velocidad, pero con significado geométrico. Vamos a construir órbitas famosas con ellos.`,
      },
      {
        kind: 'predict',
        prompt: '¿Qué elementos definen la FORMA y el TAMAÑO de la elipse (sin importar cómo esté orientada)?',
        options: ['i y Ω', 'a y e', 'ω y ν', 'Ω y ω'],
        answer: 1,
        reveal: md`$a$ (tamaño) y $e$ (forma). Luego $i$ y $\Omega$ orientan el **plano**, $\omega$ orienta la elipse **dentro** del plano y $\nu$ dice **dónde** está el satélite. Son, de hecho, tres ángulos de Euler (secuencia 3-1-3) más dos de forma y uno de posición.`,
      },
      { kind: 'sim', sim: 'elements' },
      {
        kind: 'explain',
        title: 'Qué es cada uno',
        body: md`- **a** semieje mayor: tamaño y periodo $T = 2\pi\sqrt{a^3/\mu}$.
- **e** excentricidad: 0 círculo, 0–1 elipse. $r_p = a(1-e)$, $r_a = a(1+e)$.
- **i** inclinación: ángulo entre el plano orbital y el ecuador. $i > 90°$ = retrógrada.
- **Ω** (RAAN) ascensión recta del nodo ascendente: dónde cruza el ecuador hacia el norte, medido desde el equinoccio ♈.
- **ω** argumento del periapsis: ángulo desde el nodo hasta el periapsis, en el plano orbital.
- **ν** anomalía verdadera: ángulo desde el periapsis hasta el satélite.

La conversión a cartesianas es una rotación 3-1-3: $\mathbf{r}_{ECI} = R_3(-\Omega)\,R_1(-i)\,R_3(-\omega)\,\mathbf{r}_{perifocal}$, con $\mathbf{r}_{pf} = r[\cos\nu, \sin\nu, 0]$ y $r = a(1-e^2)/(1+e\cos\nu)$.

**Singularidades** (¡otra vez!): con $e = 0$ no hay periapsis (ω indefinido) y con $i = 0$ no hay nodo (Ω indefinido). Por eso existen los **elementos equinocciales**.`,
      },
      {
        kind: 'numeric',
        prompt: '¿Cuál es el periodo de una órbita con a = 7000 km?',
        answer: 97.1,
        tol: 0.01,
        unit: 'min',
        hints: ['$T = 2\\pi\\sqrt{a^3/\\mu}$ con μ = 398 600 km³/s².'],
        solution: md`$T = 2\pi\sqrt{7000^3/398600} = 5828$ s $= 97{,}1$ min.`,
      },
      {
        kind: 'quiz',
        prompt: 'La órbita sol-síncrona tiene i ≈ 98°. ¿Por qué esa inclinación concreta?',
        options: ['Para ver los polos', 'Porque el achatamiento terrestre (J2) hace precesar Ω ~1°/día, igual que el Sol avanza', 'Por la Luna', 'Es la inclinación más barata de lanzar'],
        answer: 1,
        feedback: [
          'Ve casi los polos, pero esa no es la razón del valor exacto.',
          'Exacto: J2 provoca $\\dot\\Omega \\propto -\\cos i/a^{7/2}$. Con i ≈ 98° y ~700 km la precesión es +0,9856°/día y el plano mantiene el ángulo con el Sol: misma hora solar en cada pasada.',
          'La Luna perturba, pero el efecto dominante es J2.',
          'Las retrógradas cuestan más: se pierde la ayuda de la rotación terrestre.',
        ],
      },
      {
        kind: 'rpo',
        body: md`Para un rendezvous, perseguidor y objetivo deben estar en el **mismo plano** (mismas i y Ω): corregir el plano es carísimo ($\Delta v = 2v\sin(\Delta i/2)$; 1° a 7,7 km/s son 134 m/s). Por eso los lanzamientos a la ISS esperan su **ventana** a que el plano pase por la base. Luego se ajusta la **fase** (diferencia de ν). En tu simulador, mira cómo se definen los estados iniciales: ¿desde elementos o desde vectores relativos?`,
      },
      {
        kind: 'kata',
        title: 'Kata: del TLE a la posición',
        body: md`Con §sgp4§ (ya está en el proyecto, lo usa §compartido/orbitas/pases.py§) propaga la ISS 1 día. Convierte a elementos osculadores cada minuto con tu §rv2coe§ y grafica Ω(t): verás la precesión por J2 (~ −5°/día para la ISS).`,
      },
      { kind: 'reflect', prompt: 'Explica por qué los elementos keplerianos tienen singularidades y qué tienen en común con el gimbal lock.' },
    ],
    cards: [
      { q: 'Los seis elementos keplerianos', a: 'a (tamaño), e (forma), i y Ω (plano), ω (orientación en el plano), ν (posición).' },
      { q: 'Periodo orbital', a: 'T = 2π√(a³/μ)' },
      { q: 'Δv de cambio de plano', a: 'Δv = 2v sin(Δi/2): carísimo, hazlo donde v sea pequeña.' },
      { q: 'Inclinación de una sol-síncrona a ~700 km', a: '≈ 98°: J2 precesa Ω ~0,9856°/día, como el Sol.' },
    ],
  },
  {
    id: 'e3-maniobras',
    branch: 'espacio',
    title: 'Maniobras y Hohmann',
    subtitle: 'El presupuesto de Δv',
    minutes: 15,
    prereqs: ['e1-dos-cuerpos'],
    steps: [
      {
        kind: 'hook',
        title: 'El combustible es la moneda',
        body: md`En el espacio no se mide la distancia en km sino en **Δv**: cuánto cambio de velocidad cuesta llegar. La transferencia de Hohmann (1925) es la forma más barata de pasar entre dos órbitas circulares coplanares con dos impulsos. Hoy vas a ejecutarla a mano.`,
      },
      {
        kind: 'predict',
        prompt: 'Para pasar de 400 km a 20 000 km de altitud, ¿dónde das el segundo impulso?',
        options: ['Inmediatamente después del primero', 'En el apoapsis de la órbita de transferencia', 'En el periapsis de la órbita de transferencia', 'Da igual'],
        answer: 1,
        reveal: md`El primer impulso (prograde) eleva el apoapsis hasta la órbita objetivo. Media órbita después llegas allí, pero vas demasiado lento para quedarte: un segundo impulso prograde **en el apoapsis** circulariza. Fuera del apoapsis tendrías velocidad radial y no conseguirías e ≈ 0.`,
      },
      { kind: 'sim', sim: 'orbit', mode: 'hohmann', intro: 'Consejo: baja la aceleración del tiempo cuando el "Tiempo a Ap" se acerque a 0.' },
      {
        kind: 'explain',
        title: 'Hohmann paso a paso',
        body: md`Órbita de transferencia con $a_t = (r_1 + r_2)/2$:

$$\Delta v_1 = \sqrt{\mu\left(\frac{2}{r_1} - \frac{1}{a_t}\right)} - \sqrt{\frac{\mu}{r_1}}, \qquad \Delta v_2 = \sqrt{\frac{\mu}{r_2}} - \sqrt{\mu\left(\frac{2}{r_2} - \frac{1}{a_t}\right)}$$

Tiempo de vuelo: media elipse, $t = \pi\sqrt{a_t^3/\mu}$.

**Ecuación del cohete** (próximas lecciones): el Δv se paga en masa, $m_0/m_f = e^{\Delta v/(I_{sp} g_0)}$.

**Fase**: para encontrarte con algo en la órbita destino, debes salir cuando el objetivo lleva un ángulo de adelanto concreto. El mismo problema, en pequeño, es el rendezvous.`,
      },
      {
        kind: 'numeric',
        prompt: 'Δv total de Hohmann de 400 km a 20 000 km de altitud (R⊕ = 6378 km).',
        answer: 3.41,
        tol: 0.015,
        unit: 'km/s',
        hints: ['r₁ = 6778 km, r₂ = 26 378 km, a_t = 16 578 km.', 'Δv₁ ≈ 2,00 km/s.'],
        solution: md`$\Delta v_1 = 9{,}673 - 7{,}669 = 2{,}005$ km/s; $\Delta v_2 = 3{,}887 - 2{,}486 = 1{,}402$ km/s; total $3{,}41$ km/s, en 2,95 h.`,
      },
      {
        kind: 'quiz',
        prompt: 'Estás en la misma órbita circular que un objetivo que va 10° POR DELANTE. ¿Cómo lo alcanzas?',
        options: ['Impulso prograde para ir más rápido', 'Impulso retrógrado: bajas a una órbita más corta y rápida, y luego vuelves a subir', 'Impulso radial hacia fuera', 'No se puede'],
        answer: 1,
        feedback: [
          'Subirías a una órbita más larga y te quedarías aún más atrás.',
          'Exacto: es una **maniobra de fase**. Una órbita con menor periodo te hace ganar ángulo; tras N vueltas lo alcanzas y recircularizas.',
          'Un impulso radial no cambia el periodo (a primer orden), solo la forma.',
          'Se puede y se hace a diario con la ISS.',
        ],
      },
      {
        kind: 'rpo',
        body: md`Una misión de rendezvous de verdad empieza con maniobras de **fase** de cientos de km (Hohmann, coelípticas) y termina con maniobras de metros (CW). Las fases de lejos usan Kepler/Lambert; las de cerca, Clohessy-Wiltshire. En tu simulador, ¿en qué distancia se cambia de un modelo al otro?`,
      },
      {
        kind: 'kata',
        title: 'Kata: calculadora de Hohmann + fase',
        body: md`Escribe §hohmann(r1, r2)§ y §angulo_fase(r1, r2)§ (el adelanto que debe llevar el objetivo al salir: $\phi = \pi - n_2\,t_{H}$). Comprueba con 400 km → GEO (Δv ≈ 3,85 km/s).`,
      },
      { kind: 'reflect', prompt: 'Explica por qué la transferencia de Hohmann necesita exactamente media órbita.' },
    ],
    cards: [
      { q: 'Semieje de la órbita de transferencia de Hohmann', a: 'a_t = (r₁ + r₂)/2; tiempo de vuelo π√(a_t³/μ).' },
      { q: 'Para alcanzar un objetivo que va delante en tu misma órbita...', a: '...impulso retrógrado: órbita más baja y rápida (maniobra de fase).' },
      { q: '¿Dónde se da el segundo impulso de Hohmann?', a: 'En el apoapsis de la transferencia (subida) para circularizar.' },
    ],
  },
  {
    id: 'e4-od',
    branch: 'espacio',
    title: 'Determinación de órbita',
    subtitle: 'Mínimos cuadrados, Gauss-Newton y observabilidad',
    minutes: 15,
    prereqs: ['e2-elementos', 't6-kalman'],
    steps: [
      {
        kind: 'hook',
        title: 'Del ruido a la órbita',
        body: md`Tu cámara all-sky detectará trazas de satélites; tu SDR medirá el Doppler. Ninguna medida es perfecta y ninguna da la órbita directamente. La **determinación de órbita** (OD) busca la órbita que mejor explica todas las medidas: es un problema de **mínimos cuadrados**.`,
      },
      {
        kind: 'predict',
        prompt: 'Solo observas el satélite durante un arco corto (60° de 360°). ¿Qué esperas?',
        options: ['La órbita sale igual de bien', 'Algunos parámetros quedan mal determinados (gran incertidumbre)', 'Es imposible ajustar nada', 'Sale mejor porque hay menos datos'],
        answer: 1,
        reveal: md`Con un arco corto, distintas combinaciones de $e$ y $\omega$ explican casi igual los datos: están **correladas** y su incertidumbre crece. Es un problema de **observabilidad**, el mismo que tiene la navegación solo con ángulos en RPO.`,
      },
      { kind: 'sim', sim: 'odfit' },
      {
        kind: 'explain',
        title: 'Mínimos cuadrados no lineales',
        body: md`Parámetros $\mathbf{p}$ (aquí $a, e, \omega$), medidas $z_i$ y modelo $h_i(\mathbf{p})$. Minimizamos

$$J(\mathbf{p}) = \sum_i \frac{(z_i - h_i(\mathbf{p}))^2}{\sigma^2}$$

**Gauss-Newton**: linealiza con el jacobiano $H_{ij} = \partial h_i/\partial p_j$ y resuelve las ecuaciones normales

$$\Delta\mathbf{p} = (H^TH)^{-1}H^T\mathbf{y}, \qquad \mathbf{y} = \mathbf{z} - h(\mathbf{p})$$

Repite hasta converger. La matriz $P = \sigma^2(H^TH)^{-1}$ es la **covarianza** del ajuste: las $\sigma$ de cada parámetro. Si $H^TH$ está casi singular, los parámetros no son observables con esos datos.

Con muchas medidas a lo largo del tiempo, en vez de "batch" se usa un **filtro secuencial** (EKF): el mismo problema, resuelto medida a medida.`,
      },
      {
        kind: 'numeric',
        prompt: 'Si duplicas el número de medidas independientes (mismo ruido), ¿por qué factor se divide la σ de los parámetros?',
        answer: 1.414,
        tol: 0.02,
        hints: ['$H^TH$ es una suma sobre las medidas: se duplica.', 'La covarianza es su inversa; la σ es la raíz.'],
        solution: md`$P \propto (H^TH)^{-1}$ se divide por 2, y $\sigma \propto \sqrt{P}$ se divide por $\sqrt 2 \approx 1{,}414$.`,
      },
      {
        kind: 'quiz',
        prompt: 'Tras el ajuste, los residuos no parecen ruido: tienen forma de onda sistemática. ¿Qué indica?',
        options: ['Que el ajuste es perfecto', 'Que el modelo está incompleto (falta una perturbación, sesgo de sensor o error de tiempo)', 'Que hay que poner más iteraciones', 'Que σ es demasiado grande'],
        answer: 1,
        feedback: [
          'Un ajuste correcto deja residuos tipo ruido blanco.',
          'Exacto: mirar los residuos es la mejor herramienta de diagnóstico. Firmas típicas: J2 no modelado, sesgo de reloj, error de posición de la estación.',
          'Si GN ha convergido, más iteraciones no cambian nada.',
          'σ afecta a la escala de la covarianza, no a la forma de los residuos.',
        ],
      },
      {
        kind: 'rpo',
        body: md`La navegación relativa es OD en pequeño y en tiempo real. Antes de un rendezvous, el centro de control hace OD de ambos vehículos (GPS, radar) para planificar; cerca, la nave estima el estado relativo a bordo. En tu simulador: ¿qué fuente da el estado inicial del filtro y con qué covarianza? Es el "arco corto" del primer contacto con el sensor.`,
      },
      {
        kind: 'kata',
        title: 'Kata: OD con tus propias medidas',
        body: md`Cuando §02-vigilancia-optica§ detecte trazas, convierte cada detección en (tiempo, AR, Dec). Ajusta las correcciones de un TLE con Gauss-Newton usando §sgp4§ como modelo y un jacobiano numérico. Para empezar, genera medidas sintéticas a partir de un TLE con ruido de 0,05°.`,
      },
      { kind: 'reflect', prompt: '¿Qué significa que un parámetro sea "poco observable"? Pon un ejemplo de RPO.' },
    ],
    cards: [
      { q: 'Ecuaciones normales de Gauss-Newton', a: 'Δp = (HᵀH)⁻¹ Hᵀ y' },
      { q: 'Covarianza de un ajuste por mínimos cuadrados', a: 'P = σ²(HᵀH)⁻¹' },
      { q: '¿Qué indican residuos sistemáticos (no blancos)?', a: 'Modelo incompleto: perturbación no modelada, sesgo o error de tiempo.' },
    ],
  },
  {
    id: 'e5-actitud-sat',
    branch: 'espacio',
    title: 'Ruedas de reacción',
    subtitle: 'Control de actitud, saturación y descarga de momento',
    minutes: 15,
    prereqs: ['t3-actitud', 't4-pid'],
    steps: [
      {
        kind: 'hook',
        title: 'Girar sin empujar nada',
        body: md`Un satélite gira acelerando un volante interno en sentido contrario: el **momento angular total se conserva**. Es preciso, sin combustible y silencioso... hasta que el volante llega a su velocidad máxima. Kepler, Hubble y muchos más han tenido problemas serios por ruedas averiadas o saturadas.`,
      },
      {
        kind: 'predict',
        prompt: 'Un par perturbador constante y pequeño actúa sobre el satélite durante días. El control de actitud con ruedas lo compensa. ¿Qué le pasa a la rueda?',
        options: ['Nada', 'Su velocidad crece sin parar hasta saturarse', 'Se calienta y se para', 'Oscila'],
        answer: 1,
        reveal: md`La rueda absorbe el momento angular externo: $h_{rueda}$ crece linealmente con el tiempo. Al saturarse ya no puede dar par y se pierde el control. Por eso se "descargan" con **magnetopares** (empujando contra el campo magnético terrestre) o propulsores.`,
      },
      { kind: 'sim', sim: 'wheel' },
      {
        kind: 'explain',
        title: 'Ecuaciones de un eje',
        body: md`Cuerpo de inercia $J$ con rueda de momento $h_w$. El par de la rueda sobre el cuerpo es $\tau = -\dot{h}_w$:

$$J\ddot\theta = \tau + \tau_{ext}, \qquad \dot{h}_w = -\tau, \qquad |\tau| \le \tau_{max},\; |h_w| \le h_{max}$$

Control PD: $\tau = K_p(\theta_d - \theta) - K_d\dot\theta$, con $\omega_n = \sqrt{K_p/J}$ y $\zeta = K_d/(2\sqrt{K_pJ})$.

**Límite físico**: con par máximo, el giro más rápido es bang-bang (acelerar a tope la mitad, frenar la otra mitad): $t_{min} = 2\sqrt{\theta J/\tau_{max}}$. Y el momento pico que debe almacenar la rueda es $h = J\dot\theta_{max} = \sqrt{\theta J \tau_{max}}$.

En 3D: $J\dot{\boldsymbol\omega} + \boldsymbol\omega \times (J\boldsymbol\omega + \mathbf{h}_w) = \boldsymbol\tau_{ext} - \dot{\mathbf{h}}_w$ (el término giroscópico acopla los ejes).`,
      },
      {
        kind: 'numeric',
        prompt: 'Tiempo mínimo (bang-bang) para girar 90° con J = 10 kg·m² y τ_max = 0,05 N·m.',
        answer: 35.4,
        tol: 0.02,
        unit: 's',
        hints: ['$t_{min} = 2\\sqrt{\\theta J/\\tau_{max}}$ con θ en radianes.'],
        solution: md`$t = 2\sqrt{1{,}5708\cdot 10/0{,}05} = 2\sqrt{314{,}2} = 35{,}4$ s. Ningún PD lo bate: los reales tardan algo más por suavidad.`,
      },
      {
        kind: 'quiz',
        prompt: 'Con Kp muy alto, el giro de 90° se vuelve lento y con sobrepico aunque el lazo "debería" ser rápido. ¿Por qué?',
        options: ['Error de la simulación', 'Saturación de par: el lazo se comporta como bang-bang y el amortiguamiento diseñado ya no vale', 'Por la conservación de la energía', 'Porque la rueda pesa'],
        answer: 1,
        feedback: [
          'Es un fenómeno real.',
          'Exacto: con errores grandes el par está saturado y el sistema deja de ser lineal. Soluciones: limitar la velocidad de giro (perfil de guiado), o leyes no lineales tipo "slew rate limited".',
          'La energía no es el factor limitante aquí.',
          'La inercia de la rueda es despreciable frente a la del satélite.',
        ],
      },
      {
        kind: 'rpo',
        body: md`Tu robot flotante lleva una **rueda de reacción** para el giro (ψ) y toberas para traslación: la misma arquitectura que un satélite. Ojo: si las toberas no están perfectamente alineadas con el centro de masas, cada disparo mete un par que la rueda debe absorber y acabará saturándola: necesitarás "descargarla" con las propias toberas. En tu simulador RPO, mira si se modela la saturación de las ruedas y la estrategia de descarga.`,
      },
      {
        kind: 'kata',
        title: 'Kata: dimensionar la rueda del robot',
        body: md`Estima la inercia de tu robot flotante (cilindro de ~2 kg y 15 cm de radio) y calcula qué par y momento necesita una rueda para girarlo 90° en 5 s. Con la inercia de un disco de motor brushless de 6 cm, ¿a qué rpm llega?`,
      },
      { kind: 'reflect', prompt: 'Explica por qué una rueda de reacción no puede compensar un par externo para siempre.' },
    ],
    cards: [
      { q: 'Tiempo mínimo de giro bang-bang', a: 't = 2√(θ J / τmax)' },
      { q: '¿Qué es la descarga de momento?', a: 'Aplicar un par externo (magnetopares, toberas) para frenar las ruedas sin perder la actitud.' },
      { q: 'Par que ejerce la rueda sobre el cuerpo', a: 'τ = −ḣ_w (conservación del momento angular).' },
    ],
  },
  {
    id: 'e6-cohetes',
    branch: 'espacio',
    title: 'Cohetes y aterrizaje propulsado',
    subtitle: 'Tsiolkovsky, masa variable y suicide burn',
    minutes: 15,
    prereqs: ['e1-dos-cuerpos'],
    steps: [
      {
        kind: 'hook',
        title: 'Un solo encendido',
        body: md`Un booster que vuelve a tierra tiene un problema: su motor, incluso al mínimo, empuja más de lo que pesa casi vacío. No puede quedarse flotando. Tiene que encender en el **instante exacto** para llegar a velocidad cero justo en el suelo: el "suicide burn" (hoverslam).`,
      },
      {
        kind: 'predict',
        prompt: 'Calculas la altitud de encendido suponiendo masa constante. En la realidad el cohete se aligera al quemar. ¿Deberías encender más alto o más bajo que ese cálculo?',
        options: ['Más alto', 'Más bajo', 'Igual', 'Depende del viento'],
        answer: 1,
        reveal: md`Al perder masa, la aceleración de frenado **crece** durante el encendido ($a = T/m - g$), así que frena en menos distancia. Si usas la cuenta de masa constante, frenarás antes de tiempo, te quedarás parado en el aire y caerás. Compruébalo.`,
      },
      { kind: 'sim', sim: 'rocket', mode: 'suicide' },
      {
        kind: 'explain',
        title: 'La ecuación del cohete',
        body: md`Conservación del momento con masa expulsada a velocidad $v_e = I_{sp}\,g_0$:

$$\Delta v = I_{sp}\, g_0 \ln\frac{m_0}{m_f} \qquad \text{(Tsiolkovsky)}$$

Gasto másico: $\dot{m} = T/(I_{sp}g_0)$. En vuelo vertical con gravedad: $\ddot{h} = T/m(t) - g$.

Altitud de encendido con masa constante (servilleta): $h_{ign} = \dfrac{v^2}{2a_{neta}}$, donde $v$ es la velocidad en el momento de encender. Con masa variable hay que integrar (o iterar): es un problema de **guiado**, el mismo que resuelven los algoritmos de aterrizaje (G-FOLD, polinomios de Apollo) en tiempo real.

Las **pérdidas por gravedad**: mientras frenas, la gravedad sigue actuando; por eso conviene frenar rápido (mucho empuje), lo contrario que en un aterrizaje "suave".`,
      },
      {
        kind: 'numeric',
        prompt: 'Booster con Isp = 282 s que pasa de 28 t a 22 t. ¿Cuánto Δv ha producido?',
        answer: 667,
        tol: 0.01,
        unit: 'm/s',
        hints: ['$\\Delta v = I_{sp}\\, g_0 \\ln(m_0/m_f)$, $g_0 = 9{,}80665$.'],
        solution: md`$282\cdot 9{,}807\cdot\ln(28/22) = 2765{,}5 \cdot 0{,}2412 = 667$ m/s.`,
      },
      {
        kind: 'quiz',
        prompt: '¿Por qué los cohetes tienen varias etapas?',
        options: ['Por seguridad', 'Porque el Δv depende del logaritmo del cociente de masas: tirar la estructura vacía mejora mucho ese cociente', 'Para tener más motores', 'Por tradición'],
        answer: 1,
        feedback: [
          'No es el motivo principal.',
          'Exacto: cargar con depósitos vacíos penaliza. Cada etapa tiene su propio $m_0/m_f$ y los Δv se suman.',
          'Más motores no cambian la ecuación.',
          'Es física, no tradición.',
        ],
      },
      { kind: 'sim', sim: 'rocket', mode: 'lander', intro: 'Bonus: aterriza a mano en 2D. Necesitarás girar para matar la velocidad horizontal.' },
      {
        kind: 'rpo',
        body: md`El combustible de una nave de RPO también se mide en Δv. Un perseguidor típico lleva un presupuesto de unos pocos m/s para el tramo de proximidad, y cada corrección cuenta. La ecuación de Tsiolkovsky te dice cuánto CO₂ gastará tu robot flotante para un Δv dado (Isp del CO₂ frío ≈ 60–70 s).`,
      },
      {
        kind: 'kata',
        title: 'Kata: Δv de tu robot flotante',
        body: md`Con un cartucho de CO₂ de 16 g (o 88 g), un robot de 2 kg e Isp ≈ 65 s, ¿cuánto Δv total tienes? ¿Cuántas maniobras de 5 cm/s caben? Apúntalo en la bitácora de §04-robot-rpo§.`,
        check: { prompt: 'Δv con 16 g de CO₂ y 2 kg de robot (m/s)', answer: 5.1, tol: 0.05 },
      },
      { kind: 'reflect', prompt: '¿Por qué no se puede calcular el suicide burn con la fórmula de masa constante? Explícalo con tus palabras.' },
    ],
    cards: [
      { q: 'Ecuación de Tsiolkovsky', a: 'Δv = Isp·g₀·ln(m₀/m_f)' },
      { q: 'Gasto másico de un motor', a: 'ṁ = T/(Isp·g₀)' },
      { q: '¿Qué son las pérdidas por gravedad?', a: 'El Δv "gastado" en contrarrestar la gravedad mientras el motor empuja (g·t de encendido en vertical).' },
    ],
  },
];
