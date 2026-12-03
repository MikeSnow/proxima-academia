# Academia RPO: «Próxima», curso interactivo de robótica y espacio

**Código BOM:** `ACA` · **Fase:** Transversal · **Estado:** app lista (web, APK y PC), curso por hacer

## Objetivo
Una app local (al estilo de NocturneKeys) para aprender, de forma práctica y entretenida, lo que hay dentro de un simulador RPO. Antes de montar el hardware de los otros subproyectos, sirve para afianzar la teoría.

## Relación con RPO / mecánica orbital
Es la base teórica de todo lo demás. El curso tiene un **tronco común** (estado e integración, marcos, actitud, PID, LQR, Kalman) que se abre en dos ramas, **robótica** (FK/IK, jacobiano, robots móviles, EKF, drones) y **espacio** (dos cuerpos, elementos, Hohmann, determinación de órbita, ruedas de reacción, cohetes). Las ramas vuelven a juntarse en el bloque **RPO**: Clohessy-Wiltshire, trayectorias naturales y seguridad pasiva, guiado de dos impulsos, aproximación final con válvulas on/off y navegación relativa con KF. Cada lección acaba con un apartado «En tu simulador RPO» y una kata de Python para el repo.

## Hardware (IDs del BOM)
- Ninguno. Solo hace falta el PC, con Node.js instalado.

> En el simulador del trabajo se habla de **ecuaciones de Hill**: son las mismas que Clohessy-Wiltshire (HCW). La lección «Ecuaciones de Hill (CW)» lo explica y «¿Hasta dónde vale Hill?» mide sus límites.

## Software
- `app/`: Vite + React 19 + TypeScript + Tailwind 4 + KaTeX. Sin backend: el progreso se guarda en localStorage y se puede exportar o importar en JSON.
- 42 simulaciones con física real en canvas (`app/src/sims/`), 4 de ellas laboratorios libres. Usan la librería `app/src/lib/` (RK4, cuaterniones, dos cuerpos, ecuaciones de Hill/CW con matriz de transición, LQR).
- 47 lecciones en `app/src/data/` (`tronco.ts`, `robotica.ts`, `espacio.ts`, `rpo.ts`, `extra*.ts`) en cinco columnas: **Nivel 0 · Bases**, tronco, robótica, espacio y RPO. Hay un **proyecto final por bloque** y un glosario de 58 términos (`glossary.ts`).
- `android/` + `build.sh`: APK sin Gradle (WebView que sirve la web empaquetada); avisa de versiones nuevas desde las Releases públicas.
- Ecuación viva: en Hill, PID/LQR y el acoplamiento se ve en tiempo real cuánto pesa cada término de la ecuación.

## Cómo abrirla
- **Web**: https://mikesnow.github.io/proxima-academia-releases/ (el progreso se queda en tu navegador).
- **Android**: el APK de la última Release de `MikeSnow/proxima-academia-releases`. Para compilarlo: `./build.sh` (Git Bash) → `build/proxima.apk`.
- Doble clic en `app/Crear_Icono_Escritorio.bat` (solo una vez): crea el acceso «Próxima Academia RPO» en el Escritorio y en el menú Inicio.
- O doble clic en `app/Iniciar_Proxima.bat`. Abre la app en una ventana limpia de Edge/Chrome en http://localhost:5174. Si se lanza sin consola, se cierra con `app/Cerrar_Servidor_Proxima.bat`.
- Desarrollo: `cd app`, `npm run dev`, `npm test` (58 tests: física, calibración de retos y proyectos, fórmulas, claves de progreso, guías, generadores de ejercicios y soluciones de katas ejecutadas con Python) y `npm run build`.

## Python en vivo
Cada kata tiene un editor con **Python integrado en la propia app** (Pyodide: CPython compilado a WebAssembly, con numpy) y un botón **Ejecutar**. No hay que instalar ni arrancar nada. La primera vez descarga unos 12 MB del CDN de Pyodide y el navegador los guarda en caché. Las katas con comprobación se corrigen solas, y todas tienen «Ver solución». `npm test` ejecuta cada solución con el Python del `.venv` y comprueba que da el valor de referencia.

## Ayudas de aprendizaje
- **Guía en cada simulación**: qué estás viendo, qué hacer paso a paso, qué tienes que descubrir y cómo sabes que lo has conseguido (`app/src/data/guides.ts`).
- **En cada «Idea clave»**: la idea en una frase sin fórmulas y una tabla «¿Qué es cada símbolo?» (`app/src/data/symbols.ts`).
- **Fórmulas explicables**: al pasar el ratón o pulsar sobre una fórmula subrayada aparece qué es cada término y la notación (`app/src/lib/formulaTerms.ts`).
- **Pistas graduadas en las katas**: la idea, la fórmula y casi el código (`app/src/data/kataHints.ts`).
- **Práctica**: ejercicios con números aleatorios para todas las lecciones, sin fin (`app/src/data/exercises.ts`).
- **Laboratorio** (pestaña propia): un patio de juegos libre por bloque. Laboratorio de sistemas (planta, integrador, PID/LQR, Kalman, ruido, polos), taller del brazo 3D con tabla DH editable, arenero orbital con varios satélites y consola de operaciones RPO con seguridad pasiva.
- **Simulador** (pestaña propia): Dársena, el simulador de robótica y RPO (submódulo `simulador/`, repo [MikeSnow/darsena](https://github.com/MikeSnow/darsena)), dentro de la web y del APK, con 6 proyectos guiados: sesgo de una IMU, deriva de la odometría, Nav2 con SLAM, brazo con MoveIt, acople en la mesa de aire y guiado de Hill en órbita. Cada uno se puede hacer en el navegador (grabando los datos con su verdad) y, si se quiere, con ROS 2.
- **Hilos comunes**: tabla de conceptos que se repiten en cada bloque (integrar un estado, marcos, Coriolis, jacobiano, PD, Kalman, optimización, restricciones, Monte Carlo).
- **Ejemplos resueltos con desvanecimiento**: los primeros pasos se muestran y los últimos los calculas tú.
- **Cuaderno de errores**: lo que fallas a la primera vuelve en Repaso → Errores hasta que lo aciertas; tras un fallo hay un enlace a la idea clave.
- **Diario «Mi simulador»**: en cada «En tu simulador RPO» marcas si lo has buscado en el código del trabajo y apuntas qué encontraste (Cuaderno → Mi simulador).
- **Plan semanal**: meta de días por semana y recordatorios para el calendario (.ics).
- **Tarjetas de deducción** («¿de dónde sale…?») mezcladas con las de cada lección.
- **Proyectos finales**: tronco (software de apuntado), robótica (robot que recoge un objeto), espacio (satélite de observación) y RPO (misión completa). Cada uno tiene una simulación y un proyecto en Python.

## Metodología
| Técnica | Dónde |
|---|---|
| Predecir, observar y explicar | Antes de cada simulación apuestas qué pasará |
| Aprendizaje por retos (estrellas) | Objetivo medible en cada simulación y en el Hangar |
| Práctica de recuperación con retroalimentación | Quizzes con explicación por opción, problemas numéricos con pistas graduadas |
| Problemas de Parsons | «Ordena el algoritmo» (RK4, KF, PID, guiado) |
| Repaso espaciado (Leitner) | Tarjetas de cada lección a los 1, 3, 7, 16 y 35 días |
| Práctica intercalada | Quiz mezclado de lecciones completadas |
| Técnica Feynman | Explicación con tus palabras, guardada en el Cuaderno |
| Transferencia | «En tu simulador RPO» y katas de código en el repo |
| Gamificación ligera | XP, rangos, racha, insignias, reto del día y Hangar de misiones |
| Evaluación sumativa | Examen por bloque con tiempo; ≥ 80 % = certificado |
| Ejemplos resueltos con desvanecimiento | Paso «ejemplo resuelto» en Nivel 0, polos, brazo 3D, Hill y Hohmann |
| Aprendizaje de los errores | Cuaderno de errores y salto a la idea clave |
| Exploración libre | Laboratorio por bloque |
| Integración | Hilos comunes entre bloques |

## Checklist
- [x] App funcionando, con lanzadores de Windows
- [x] Tronco común (6 lecciones)
- [x] Rama de robótica (6) y rama de espacio (6)
- [x] Bloque RPO (9): Hill, validez de Hill, trayectorias naturales, 3D y elipses de seguridad, guiado, Monte Carlo, aproximación, navegación relativa y solo con ángulos
- [x] v2: MPC, brazo en órbita, perturbaciones J2, examen, reto diario, glosario y ecuación viva
- [x] v3: «Encuentra el bug», GNC acoplado (traslación + actitud + cámara), objetivo que gira, CAM y probabilidad de colisión, proyecto final de misión, Hill con objetivo excéntrico (TH/YA), arrastre diferencial, sensores realistas, planificación (A*/RRT), impedancia, Python en vivo en las katas, repaso espaciado de retos, progreso con claves estables y lienzos adaptados a la pantalla
- [x] v4: Nivel 0 (vectores y matrices, derivadas e integrales, EDO), polos/Bode/retardos, brazo 3D con DH, laboratorios, hilos comunes, ejemplos resueltos, cuaderno de errores, diario del simulador, plan semanal
- [x] Web en GitHub Pages, APK y alta en Atalaya
- [ ] Completar el Nivel 0 y el tronco común
- [ ] Completar robótica y espacio
- [ ] Completar el bloque RPO con ★★★ en «Acoplamiento a ciegas»
- [ ] Katas: `compartido/rpo/cw.py` y un GNC completo en Python (precursores del `sim/` de `04-robot-rpo`)

## Referencias
- Fehse, *Automated Rendezvous and Docking of Spacecraft* (2003): CW, trayectorias y seguridad pasiva
- Curtis, *Orbital Mechanics for Engineering Students*: dos cuerpos, Hohmann y elementos
- Vallado, *Fundamentals of Astrodynamics and Applications*: determinación de órbita
- Lynch & Park, *Modern Robotics*: FK/IK y jacobiano (curso gratuito en línea)
- Siegwart, Nourbakhsh & Scaramuzza, *Introduction to Autonomous Mobile Robots*: control polar y EKF
- Markley & Crassidis, *Fundamentals of Spacecraft Attitude Determination and Control*: cuaterniones y ruedas

## Estructura
- `app/`: la aplicación (`src/lib` física, `src/sims` simulaciones, `src/data` contenido, `src/components` interfaz, `tests/`)
- `android/`: envoltorio Android (manifiesto, `MainActivity.java`, iconos; `android/tools/iconos.py` los genera)
- `build.sh`, `tools/`: APK, CI de Atalaya (`ci-setup.sh`, `ci-firma.sh`, `ci-apk.sh`), publicación web (`publicar_web.py`) y secretos (`configurar_secretos.sh`, lo ejecutas tú)
- `atalaya.toml`, `.github/`: comprobación diaria y release manual con Atalaya (repo privado `MikeSnow/proxima-academia`, público `MikeSnow/proxima-academia-releases`)
- `simulador/`: submódulo con Dársena. Tras clonar: `git submodule update --init`. `npm run build` la compila dentro de `public/simulador`; si falta, la pestaña usa la web publicada
- `datos/`: exportaciones del progreso (JSON) si quieres guardarlas
- `bitacora.md`: diario de sesiones (skill `/bitacora`)

## Contacto
¿Dudas, errores en el temario o ideas para nuevas lecciones? Abre una [issue](https://github.com/MikeSnow/proxima-academia/issues) o escríbeme a través de mi [perfil de GitHub](https://github.com/MikeSnow).
