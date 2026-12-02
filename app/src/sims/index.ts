import { lazy, ComponentType } from 'react';
import type { SimProps } from './SimShell';

export type SimId =
  | 'integrators'
  | 'frames'
  | 'attitude'
  | 'pid'
  | 'kalman'
  | 'arm'
  | 'diffdrive'
  | 'drone'
  | 'orbit'
  | 'elements'
  | 'cw'
  | 'wheel'
  | 'rocket'
  | 'odfit'
  | 'docking'
  | 'cw3d'
  | 'hillcmp'
  | 'montecarlo'
  | 'angles'
  | 'j2'
  | 'mpc'
  | 'floatarm'
  | 'bughunt'
  | 'coupled'
  | 'tumble'
  | 'cam'
  | 'mission'
  | 'drag'
  | 'sensor'
  | 'planner'
  | 'impedance'
  | 'ptronco'
  | 'probotica'
  | 'pespacio'
  | 'vectors'
  | 'deriv'
  | 'ode'
  | 'poles'
  | 'arm3d'
  | 'syslab'
  | 'orbitlab'
  | 'rpoconsole';

export const SIMS: Record<SimId, React.LazyExoticComponent<ComponentType<SimProps>>> = {
  integrators: lazy(() => import('./IntegratorSim')),
  frames: lazy(() => import('./FramesSim')),
  attitude: lazy(() => import('./AttitudeSim')),
  pid: lazy(() => import('./PidSim')),
  kalman: lazy(() => import('./KalmanSim')),
  arm: lazy(() => import('./ArmSim')),
  diffdrive: lazy(() => import('./DiffDriveSim')),
  drone: lazy(() => import('./DroneSim')),
  orbit: lazy(() => import('./OrbitSim')),
  elements: lazy(() => import('./ElementsSim')),
  cw: lazy(() => import('./CwSim')),
  wheel: lazy(() => import('./WheelSim')),
  rocket: lazy(() => import('./RocketSim')),
  odfit: lazy(() => import('./OdFitSim')),
  docking: lazy(() => import('./DockingSim')),
  cw3d: lazy(() => import('./Cw3dSim')),
  hillcmp: lazy(() => import('./HillCompareSim')),
  montecarlo: lazy(() => import('./MonteCarloSim')),
  angles: lazy(() => import('./AnglesOnlySim')),
  j2: lazy(() => import('./J2Sim')),
  mpc: lazy(() => import('./MpcSim')),
  floatarm: lazy(() => import('./FloatArmSim')),
  bughunt: lazy(() => import('./BugHuntSim')),
  coupled: lazy(() => import('./CoupledSim')),
  tumble: lazy(() => import('./TumbleSim')),
  cam: lazy(() => import('./CamSim')),
  mission: lazy(() => import('./MissionSim')),
  drag: lazy(() => import('./DragSim')),
  sensor: lazy(() => import('./SensorSim')),
  planner: lazy(() => import('./PlannerSim')),
  impedance: lazy(() => import('./ImpedanceSim')),
  ptronco: lazy(() => import('./ProjectTroncoSim')),
  probotica: lazy(() => import('./ProjectRoboticaSim')),
  pespacio: lazy(() => import('./ProjectEspacioSim')),
  vectors: lazy(() => import('./VectorSim')),
  deriv: lazy(() => import('./DerivSim')),
  ode: lazy(() => import('./OdeSim')),
  poles: lazy(() => import('./PolesSim')),
  arm3d: lazy(() => import('./Arm3DSim')),
  syslab: lazy(() => import('./SystemsLab')),
  orbitlab: lazy(() => import('./OrbitLab')),
  rpoconsole: lazy(() => import('./RpoConsole')),
};

export const missionKey = (sim: SimId, mode?: string) => (mode ? `${sim}:${mode}` : sim);

export interface Mission {
  sim: SimId;
  mode?: string;
  title: string;
  blurb: string;
  branch: 'bases' | 'tronco' | 'robotica' | 'espacio' | 'rpo';
}

/** Hangar de misiones: todos los retos jugables sueltos, para practicar fuera de las lecciones. */
export const MISSIONS: Mission[] = [
  { sim: 'vectors', title: 'Flechas y rejillas', blurb: 'Producto escalar, vectorial y determinante.', branch: 'bases' },
  { sim: 'deriv', title: 'Pendientes y áreas', blurb: 'Velocidad, aceleración y desplazamiento.', branch: 'bases' },
  { sim: 'ode', title: 'Seguir las flechas', blurb: 'Campos de pendientes e integradores.', branch: 'bases' },
  { sim: 'integrators', title: 'El integrador perezoso', blurb: 'Máximo paso con RK4 sin perder energía.', branch: 'tronco' },
  { sim: 'frames', title: 'Cazador de marcos', blurb: 'Coloca un punto en coordenadas del cuerpo.', branch: 'tronco' },
  { sim: 'attitude', title: 'Apuntado fino', blurb: 'Alinea el satélite con 3 actitudes objetivo.', branch: 'tronco' },
  { sim: 'pid', mode: 'pid', title: 'Carro contra viento', blurb: 'Sintoniza un PID con perturbación.', branch: 'tronco' },
  { sim: 'pid', mode: 'lqr', title: 'El precio del mando', blurb: 'Elige Q y R de un LQR sin saturar.', branch: 'tronco' },
  { sim: 'kalman', title: 'Filtrar el ruido', blurb: 'Un Kalman consistente y preciso.', branch: 'tronco' },
  { sim: 'mpc', title: 'MPC con restricciones', blurb: 'Acopla sin salirte del perfil de planeo.', branch: 'tronco' },
  { sim: 'sensor', title: 'Cámara con trampas', blurb: 'Ruido ∝ ρ², reflejos y retardo.', branch: 'tronco' },
  { sim: 'poles', title: 'Polos y retardos', blurb: 'Plano s, Bode y margen de fase.', branch: 'tronco' },
  { sim: 'bughunt', title: 'Encuentra el bug', blurb: 'Siete simuladores con un fallo plantado.', branch: 'tronco' },
  { sim: 'ptronco', title: 'Proyecto: software de apuntado', blurb: 'Bucle digital + Kalman + PD.', branch: 'tronco' },
  { sim: 'arm', mode: 'fk', title: 'Brazo a mano', blurb: 'Cinemática directa articulación a articulación.', branch: 'robotica' },
  { sim: 'arm', mode: 'ik', title: 'Codo arriba, codo abajo', blurb: 'IK analítica esquivando obstáculos.', branch: 'robotica' },
  { sim: 'arm', mode: 'jacobian', title: 'Cerca de la singularidad', blurb: 'IK numérica: Jᵀ, J⁻¹ y DLS.', branch: 'robotica' },
  { sim: 'diffdrive', mode: 'drive', title: 'Aparcar con dos ruedas', blurb: 'Conduce rueda a rueda.', branch: 'robotica' },
  { sim: 'diffdrive', mode: 'goal', title: 'Cuatro metas', blurb: 'Controlador polar a pose.', branch: 'robotica' },
  { sim: 'diffdrive', mode: 'odom', title: 'Perdido por la odometría', blurb: 'EKF con balizas.', branch: 'robotica' },
  { sim: 'drone', mode: 'tune', title: 'Cascada de aros', blurb: 'Sintoniza los dos lazos del dron.', branch: 'robotica' },
  { sim: 'drone', mode: 'manual', title: 'Piloto de dron', blurb: 'Aros y aterrizaje en modo ángulo.', branch: 'robotica' },
  { sim: 'arm3d', title: 'Brazo 3D', blurb: 'DH, IK numérica, trayectorias y singularidades.', branch: 'robotica' },
  { sim: 'floatarm', title: 'Brazo en órbita', blurb: 'Captura con la base flotando.', branch: 'robotica' },
  { sim: 'planner', title: 'Planificador', blurb: 'Dijkstra, A* y RRT.', branch: 'robotica' },
  { sim: 'impedance', title: 'Tacto suave', blurb: 'Impedancia en el contacto.', branch: 'robotica' },
  { sim: 'probotica', title: 'Proyecto: robot que recoge', blurb: 'A* + EKF + IK.', branch: 'robotica' },
  { sim: 'orbit', mode: 'escape', title: 'Velocidad de escape', blurb: 'Escapa con el mínimo Δv.', branch: 'espacio' },
  { sim: 'orbit', mode: 'hohmann', title: 'Transferencia de Hohmann', blurb: 'De 400 km a 20 000 km.', branch: 'espacio' },
  { sim: 'orbit', mode: 'free', title: 'Caja de arena orbital', blurb: 'Juega con impulsos libremente.', branch: 'espacio' },
  { sim: 'elements', title: 'Seis números', blurb: 'GEO, sol-síncrona y Molniya.', branch: 'espacio' },
  { sim: 'odfit', title: 'Determinación de órbita', blurb: 'Mínimos cuadrados con medidas.', branch: 'espacio' },
  { sim: 'j2', title: 'Sol-síncrona', blurb: 'J2 y precesión del nodo.', branch: 'espacio' },
  { sim: 'drag', title: 'Formación sin combustible', blurb: 'Arrastre diferencial.', branch: 'espacio' },
  { sim: 'pespacio', title: 'Proyecto: satélite de observación', blurb: 'SSO, Δv, propelente y rueda.', branch: 'espacio' },
  { sim: 'wheel', title: 'Giro de 90°', blurb: 'PD con rueda de reacción.', branch: 'espacio' },
  { sim: 'rocket', mode: 'suicide', title: 'Suicide burn', blurb: 'Un único encendido perfecto.', branch: 'espacio' },
  { sim: 'rocket', mode: 'lander', title: 'Aterrizador', blurb: 'Aterriza a mano con poco combustible.', branch: 'espacio' },
  { sim: 'cw', mode: 'explore', title: 'Al punto de espera', blurb: 'Muévete en CW sin intuición terrestre.', branch: 'rpo' },
  { sim: 'cw', mode: 'football', title: 'Balón de rugby', blurb: 'Circunnavegación natural.', branch: 'rpo' },
  { sim: 'cw', mode: 'targeting', title: 'Dos impulsos', blurb: 'Guiado CW con tiempo de vuelo.', branch: 'rpo' },
  { sim: 'hillcmp', title: 'Límites de Hill', blurb: 'CW frente a dinámica no lineal.', branch: 'rpo' },
  { sim: 'cw3d', title: 'Elipse de seguridad', blurb: 'Fuera del plano sin cruzar la V-bar.', branch: 'rpo' },
  { sim: 'montecarlo', title: 'Monte Carlo', blurb: 'Dispersiones y corrección intermedia.', branch: 'rpo' },
  { sim: 'angles', title: 'Solo con ángulos', blurb: 'Haz observable la distancia.', branch: 'rpo' },
  { sim: 'docking', mode: 'manual', title: 'Acoplamiento', blurb: 'Corredor, velocidades y on/off.', branch: 'rpo' },
  { sim: 'docking', mode: 'nav', title: 'Acoplamiento a ciegas', blurb: 'Con navegación ruidosa y KF.', branch: 'rpo' },
  { sim: 'coupled', title: 'GNC acoplado', blurb: 'Traslación + actitud + cámara.', branch: 'rpo' },
  { sim: 'tumble', title: 'Objetivo que gira', blurb: 'Sincronízate con el puerto.', branch: 'rpo' },
  { sim: 'cam', title: 'Maniobra de evasión', blurb: 'Baja la Pc de colisión.', branch: 'rpo' },
  { sim: 'mission', title: 'Misión completa', blurb: 'Proyecto final: de 8 km al puerto.', branch: 'rpo' },
];

/** Laboratorios libres (sin estrellas): un patio de juegos por bloque. */
export interface Lab {
  sim: SimId;
  mode?: string;
  title: string;
  blurb: string;
  branch: Mission['branch'];
  ideas: string[];
}

export const LABS: Lab[] = [
  {
    sim: 'syslab',
    title: 'Laboratorio de sistemas',
    blurb: 'Sistema + integrador + controlador + filtro + ruido, todo a la vez.',
    branch: 'tronco',
    ideas: [
      'Eje de satélite sin control y Euler con dt = 0,3: ¿se conserva algo?',
      'PID sin Kd sobre el péndulo: ¿dónde caen los polos?',
      'Sube el ruido a 0,1 sin filtro y mira el mando; luego activa el Kalman.',
      'Perturbación constante con Ki = 0: ¿por qué no llega a la consigna?',
      'Satura el actuador a 2 con Ki alto: has creado el «windup».',
    ],
  },
  {
    sim: 'arm3d',
    mode: 'lab',
    title: 'Taller del brazo',
    blurb: 'Tabla DH editable, IK, trayectorias y par en cada motor.',
    branch: 'robotica',
    ideas: [
      'Edita la tabla DH del 3R para convertirlo en un SCARA (α = 0 en todas y d en la primera).',
      'Compara A→B articular frente a cartesiana: ¿cuál choca menos con el entorno?',
      'Estira el brazo en horizontal con 5 kg: ¿qué motor sufre más? ¿Por qué?',
      'Pon la diana fuera de alcance y mira qué hace la IK amortiguada.',
    ],
  },
  {
    sim: 'orbitlab',
    title: 'Arenero orbital',
    blurb: 'Varios satélites, impulsos programados y resistencia del aire.',
    branch: 'espacio',
    ideas: [
      'Alcanza al satélite 2: frena un poco para bajar, adelanta y vuelve a subir.',
      'Programa una Hohmann completa: prógrado ahora y prógrado media órbita después.',
      'Activa la resistencia y deja un satélite a 300 km: ¿por qué acelera al caer?',
      'Un impulso radial cambia la excentricidad pero ¿y el periodo?',
    ],
  },
  {
    sim: 'rpoconsole',
    title: 'Consola de operaciones RPO',
    blurb: 'Plan de impulsos, transferencias de Hill y seguridad pasiva.',
    branch: 'rpo',
    ideas: [
      'Encadena −3 km → −1 km → −300 m y mira qué tramos dejan de ser seguros si falla el motor.',
      'Con la misma transferencia, cambia la duración de 0,3 a 0,8 órbitas: ¿cómo cambia el Δv?',
      'Empieza 200 m por debajo (R = −200): ¿hacia dónde derivas sin hacer nada?',
      'Haz una transferencia de exactamente 1 órbita: ¿por qué falla?',
    ],
  },
];
