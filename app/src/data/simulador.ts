// Proyectos guiados con Dársena, el simulador de robótica y RPO: lo aprendido en el curso, en un entorno de verdad.
// Cada proyecto tiene una parte que se hace en el navegador (o en el móvil) y otra opcional con ROS 2.

export interface ProyectoSim {
  id: string;
  titulo: string;
  /** Escena de Dársena que se abre (parámetro ?escena=). */
  escena: string;
  /** Lecciones de Próxima en las que se apoya. */
  lecciones: string[];
  objetivo: string;
  /** Lo que se hace sin instalar nada: teclado, grabación CSV y Python (katas). */
  sinRos: string[];
  /** Lo mismo con ROS 2 (en WSL o Linux, con el puente de Dársena). */
  conRos: string[];
}

export const PROYECTOS_SIM: ProyectoSim[] = [
  {
    id: 'sesgo-imu',
    titulo: 'Estima el sesgo y el ruido de una IMU',
    escena: 'diferencial',
    lecciones: ['t8-sensores', 't6-kalman'],
    objetivo: 'Separar el sesgo (lento) del ruido blanco (rápido) de un giróscopo MEMS, como harías antes de fiarte de él en un filtro.',
    sinRos: [
      'Con el robot parado, pulsa «Grabar datos», espera 30 s y descarga el CSV.',
      'Para cada fila «imu», la medida es la columna medida_3 (giro en z) y la verdad, verdad_3. El error es medida − verdad.',
      'Calcula la media del error (el sesgo) y su desviación (el ruido). Compara la desviación con 2,4·10⁻⁴·√200 ≈ 0,0034 rad/s, el valor del modelo.',
      'Reto: un Kalman de un estado (el sesgo, que pasea despacio) que lo estime en línea. ¿Cuánto tarda en converger?',
    ],
    conRos: ['python3 ejemplos/sesgo_imu.py (en el repositorio de Dársena) hace lo mismo en vivo sobre /imu.'],
  },
  {
    id: 'odometria',
    titulo: 'Odometría frente a la verdad: cómo deriva',
    escena: 'diferencial',
    lecciones: ['r4-diferencial', 'r5-odometria'],
    objetivo: 'Ver cómo un error de escala del 1 % en las ruedas se convierte en metros de deriva, y cómo una referencia externa la corrige.',
    sinRos: [
      'Graba datos mientras conduces con W A S D dando una vuelta a la sala (unos 60 s).',
      'Dibuja odom (medida_1, medida_2) frente a la verdad (verdad_1, verdad_2). ¿Hacia dónde deriva? ¿Por qué hacia ese lado?',
      'Usa las filas «gps» (con 1 m de error correlado) para corregir la odometría con un filtro de Kalman extendido.',
    ],
    conRos: ['El mismo análisis con ros2 bag record /odom /gps/fix /tf y robot_localization.'],
  },
  {
    id: 'nav2',
    titulo: 'Navegación autónoma con SLAM y Nav2',
    escena: 'diferencial',
    lecciones: ['r8-planificacion', 'r5-odometria'],
    objetivo: 'Que el robot construya el mapa y vaya solo a un punto esquivando la columna: planificación, control y localización juntos.',
    sinRos: ['Conduce a mano hasta (2; 1,5) rodeando la columna y fíjate en el lidar (puntos naranjas): es lo que verá el planificador.'],
    conRos: [
      'npm run headless (o Dársena conectada en el navegador) y bash ejemplos/nav2/lanzar.sh diferencial.',
      'python3 ejemplos/nav2/ir_a.py 2.2 1.5: Nav2 planifica con el mapa de slam_toolbox y lo lleva.',
      'Repite con el coche (escena ackermann, lanzar.sh ackermann): ¿por qué hace falta otro planificador?',
    ],
  },
  {
    id: 'brazo',
    titulo: 'Coge un cubo con un brazo de 6 GDL',
    escena: 'brazo',
    lecciones: ['r10-brazo-3d', 'r3-jacobiano'],
    objetivo: 'Cinemática inversa, trayectorias y agarre: el ciclo completo de un manipulador.',
    sinRos: [
      'El brazo se describe en URDF (como en tu trabajo con ROS): identifica en él la tabla DH de la lección de brazos 3D.',
      'Calcula a mano con la IK analítica de la lección los ángulos para poner la pinza vertical sobre el cubo, en (0,45; 0; 0,02) respecto a la base.',
    ],
    conRos: ['ros2 launch ejemplos/brazo/moveit.launch.py y python3 ejemplos/brazo/coger.py: MoveIt 2 planifica y coge el cubo.'],
  },
  {
    id: 'acople-mesa',
    titulo: 'Acopla el caza en la mesa de aire',
    escena: 'mesa_rpo',
    lecciones: ['c4-aproximacion', 't4-pid', 'e5-actitud-sat'],
    objetivo: 'Acoplar con válvulas todo/nada y una rueda de reacción, exactamente como el robot real del laboratorio RPO.',
    sinRos: [
      'Pilota a mano: W/S abren las válvulas hacia delante y atrás, Q/E de lado y A/D giran el caza. Intenta entrar en el puerto a menos de 5 cm/s.',
      'Graba datos: compara la pose cenital (con 2 mm de ruido y 50 ms de retardo) con la verdad. ¿Cuánto te afecta el retardo?',
    ],
    conRos: ['python3 ejemplos/rpo/acoplar.py: punto de espera y aproximación final; mejora el control (menos gas, menos tiempo).'],
  },
  {
    id: 'hill',
    titulo: 'Guiado de Hill en órbita',
    escena: 'orbita_rpo',
    lecciones: ['c1-cw', 'c3-guiado', 'c2-nmc'],
    objetivo: 'El mismo caza, ahora en el marco de Hill de un objetivo en órbita baja: las válvulas mueven distinto que en la Tierra.',
    sinRos: [
      'Da un impulso corto hacia el objetivo (W) y no hagas nada más: con la velocidad ×20 verás que no va en línea recta.',
      'Con la matriz de transición de Hill de la lección, calcula los dos impulsos para ir de (0; −3) a (0; −0,5) en un cuarto de órbita.',
    ],
    conRos: ['Programa ese guiado de dos impulsos sobre /caza/valvulas (API en docs/api-rpo.md de Dársena) y compáralo con acoplar.py, que ignora la dinámica de Hill.'],
  },
];

/** Dársena empaquetada dentro de Próxima (submódulo) o, si no está, la web publicada. */
export const DARSENA_LOCAL = 'simulador/index.html';
export const DARSENA_WEB = 'https://mikesnow.github.io/darsena-releases/';
