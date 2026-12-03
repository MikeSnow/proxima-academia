# Bitácora · Academia RPO (Próxima)

<!-- Entradas nuevas arriba. Formato: ## AAAA-MM-DD · título -->

## 2026-12-02 · Fórmulas explicables, pistas, práctica y proyectos por bloque
- Comentario del usuario: no quedaba claro qué era la "línea verde". Ahora está rotulada en la gráfica y explicada en la guía.
- Al pasar el ratón o pulsar sobre una fórmula se explica término a término: 45 de las 46 fórmulas de bloque.
- Las 30 katas tienen pistas graduadas (la idea, la fórmula y casi el código).
- Pestaña Práctica: 84 tipos de ejercicio con números aleatorios. El test genera y valida 15 600.
- Proyectos finales de tronco, robótica y espacio, cada uno con simulación y proyecto en Python verificado.

## 2026-12-03 · Pestaña «Simulador» con Dársena
- Dársena (el simulador de robótica y RPO, repo propio) entra como submódulo en `simulador/` y se compila dentro de la web y del APK. Si el submódulo no está, la pestaña usa la web publicada.
- 6 proyectos guiados que unen lecciones y escenas: IMU, odometría, Nav2, brazo con MoveIt, acople en la mesa de aire y guiado de Hill. Cada uno tiene una parte en el navegador y otra opcional con ROS 2, y al marcarlo hecho da 40 XP.
- El Laboratorio enlaza al simulador.

## 2026-12-02 · v4: bases, laboratorios, errores… y app en web y Android
- Revisión pedagógica aplicada entera. Nivel 0 con vectores y matrices, derivadas e integrales y EDO; polos, Bode y retardos; brazo 3D con DH. Además: laboratorios libres por bloque, hilos comunes, ejemplos resueltos con desvanecimiento, cuaderno de errores, diario «Mi simulador», plan semanal con .ics y tarjetas de deducción. Son 47 lecciones y 42 simulaciones.
- Los tests (58) obligaron a recalibrar dos retos: con 0,2 s de retardo, un PD no da 45° de margen y asentamiento < 4 s a la vez (se pide ≥ 40° y < 5 s). Y el semi-implícito oscila un ±11 % de energía con dt = 0,1 aunque no la gane.
- Empaquetado con el esquema de alphaside: `build.sh` sin Gradle, WebView con origen https para que funcionen localStorage y los Workers, y aviso de versiones nuevas. Probado en el emulador. En móvil la cabecera desbordaba la pantalla; arreglado.
- Atalaya: `atalaya.toml` (tests, tipos + web y APK; release manual con APK firmado y web en Pages). Repo privado `proxima-academia` y público `proxima-academia-releases`.

## 2026-12-02 · Python integrado y ayudas para no perderse
- Comentario del usuario: en el primer bloque había fórmulas sin explicar los símbolos y no quedaba claro qué hacer en las simulaciones.
- Añadida una guía en las 43 simulaciones (qué ves, pasos, qué descubrir y éxito) y, en las 39 lecciones, la idea sin fórmulas más una tabla de símbolos.
- Python ahora va integrado en la app (Pyodide en un Web Worker, con numpy). Se ha quitado el ejecutor del servidor.
- Las 11 katas autocorregibles tienen solución, verificada en los tests con CPython.

## 2026-12-02 · v3: depurar, 6 grados de libertad, seguridad y proyecto final
- 9 simulaciones y 9 lecciones nuevas (39 en total): Encuentra el bug (7 casos reales), GNC acoplado, objetivo que gira, CAM con Pc, misión completa, arrastre diferencial, sensores realistas, planificación (A*/RRT) e impedancia. Además, Hill con objetivo excéntrico frente al modelo lineal elíptico (TH/YA): con e = 0,05 y 1 km, Hill falla por 3 km y TH/YA por 1,7 m.
- Python en vivo en las katas a través del servidor local (token y comprobación de origen). Nueve katas tienen código inicial y diez se corrigen solas.
- El progreso usa claves estables por paso, con migración automática de lo anterior.
- Los retos superados vuelven a 1, 3, 7, 16 y 35 días (Repaso → Retos).
- 37 tests. Destaparon un piloto de traslación que se pasaba del punto de espera y una sincronización del tumbling que saturaba los propulsores (y que a 25 m es inviable de verdad).

## 2026-12-02 · v2: Hill a fondo, MPC, Monte Carlo y más
- El simulador del trabajo usa las **ecuaciones de Hill**, que son las mismas que CW/HCW. La lección se ha renombrado y hay una nueva sobre su validez: el error crece con d²/a, unos 10 m tras una órbita a ~1,7 km, y las coordenadas curvilíneas lo eliminan en V-bar.
- 7 simulaciones nuevas: Hill en 3D con elipse de seguridad, Hill frente a la dinámica no lineal, Monte Carlo del guiado, navegación solo con ángulos, J2 y sol-síncronas, MPC frente a LQR y brazo sobre base flotante (J*).
- 7 lecciones nuevas (30 en total), modo examen por bloque, reto del día, glosario con buscador y ecuación viva.
- Los tests (25) destaparon calibraciones malas: el MPC se quedaba parado a 0,4 m, la navegación solo con ángulos confundía la escala con la velocidad inicial y el Monte Carlo quedaba en el límite. Todo corregido.

## 2026-12-02 · Primera versión de la app
- App creada en `app/` con el mismo stack y lanzadores que NocturneKeys. Usa el puerto 5174 para no chocar con NocturneKeys, que usa el 5173.
- 23 lecciones (tronco 6, robótica 6, espacio 6, RPO 5), 15 simulaciones y 27 misiones en el Hangar.
- Tests (`npm test`, 18 en verde): CW cerrado frente a RK4, guiado de 2 impulsos, elementos de ida y vuelta, LQR frente a Riccati, IK↔FK y todas las fórmulas KaTeX. También comprueban que cada reto se puede ganar con ★★★ y que los valores iniciales no aprueban solos.
- Revisión en el navegador: guiado CW, acoplamiento manual y con navegación ruidosa (el piloto automático acopla con ★★), dron en cascada (★★★ con buenas ganancias) y las fórmulas de la lección de CW.
