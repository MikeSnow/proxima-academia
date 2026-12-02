// Pistas graduadas de cada kata (por título): 1) la idea, 2) la fórmula, 3) casi el código.
const md = String.raw;

export const KATA_HINTS: Record<string, string[]> = {
  'Kata: tu propio propagador': [
    md`RK4 calcula **cuatro pendientes** dentro del paso: al principio, dos en el punto medio y una al final. Luego las promedia dando más peso a las del medio.`,
    md`$$k_1 = f(t, x),\quad k_2 = f(t + \tfrac{\Delta t}{2},\, x + \tfrac{\Delta t}{2}k_1),\quad k_3 = f(t + \tfrac{\Delta t}{2},\, x + \tfrac{\Delta t}{2}k_2),\quad k_4 = f(t + \Delta t,\, x + \Delta t\,k_3)$$
$$x_{k+1} = x_k + \tfrac{\Delta t}{6}(k_1 + 2k_2 + 2k_3 + k_4)$$`,
    md`En Python: §k1 = f(t, x)§, §k2 = f(t + dt/2, x + dt/2*k1)§… y §return x + dt/6*(k1 + 2*k2 + 2*k3 + k4)§. Con numpy funciona igual si x es un vector.`,
  ],
  'Kata: encadenar transformaciones': [
    md`Una transformación homogénea mete la rotación y el desplazamiento en una matriz 3×3. Para pasar del mundo al robot se usa la **inversa**.`,
    md`$$T = \begin{bmatrix} \cos\theta & -\sin\theta & o_x \\ \sin\theta & \cos\theta & o_y \\ 0 & 0 & 1 \end{bmatrix}, \qquad \mathbf{p}_{robot} = T^{-1}\,\mathbf{p}_{mesa}$$
El punto se escribe con un 1 al final: $(x, y, 1)$.`,
    md`§np.array([[c, -s, o[0]], [s, c, o[1]], [0, 0, 1.0]])§ y luego §np.linalg.inv(T) @ p§.`,
  ],
  'Kata: librería mínima de cuaterniones': [
    md`Un cuaternión es $[w, x, y, z]$. Multiplicar dos cuaterniones encadena dos giros (primero el de la derecha).`,
    md`Producto de Hamilton, con $a = [w_1, x_1, y_1, z_1]$ y $b = [w_2, x_2, y_2, z_2]$:
$$w = w_1w_2 - x_1x_2 - y_1y_2 - z_1z_2, \quad x = w_1x_2 + x_1w_2 + y_1z_2 - z_1y_2$$
$$y = w_1y_2 - x_1z_2 + y_1w_2 + z_1x_2, \quad z = w_1z_2 + x_1y_2 - y_1x_2 + z_1w_2$$`,
    md`Desempaqueta §w1, x1, y1, z1 = a§ y devuelve §np.array([...])§ con las cuatro líneas de arriba. Comprueba que qmul(q, [1,0,0,0]) devuelve q.`,
  ],
  'Kata: PID con anti-windup y válvulas on/off': [
    md`El anti-windup consiste en **no acumular la integral** mientras el actuador está saturado.`,
    md`$$u = K_p e + K_i \sum e\,\Delta t + K_d \frac{e_k - e_{k-1}}{\Delta t}, \qquad \text{si } |u| > u_{max}: \text{ no sumar a la integral}$$
Con válvulas on/off: $u_{real} = u_{max}\,\mathrm{signo}(u)$ si $|u| >$ banda muerta, y 0 si no.`,
    md`Lleva un contador de cambios de signo de §u_real§ para medir cuántas veces conmutan las válvulas.`,
  ],
  'Kata: LQR sobre Clohessy-Wiltshire': [
    md`Escribe Hill como $\dot{\mathbf{x}} = A\mathbf{x} + B\mathbf{u}$ con $\mathbf{x} = [x, y, \dot x, \dot y]$ y $\mathbf{u} = [a_x, a_y]$.`,
    md`$$A = \begin{bmatrix} 0&0&1&0\\0&0&0&1\\3n^2&0&0&2n\\0&0&-2n&0 \end{bmatrix},\quad B = \begin{bmatrix}0&0\\0&0\\1&0\\0&1\end{bmatrix},\quad K = R^{-1}B^TP$$`,
    md`Sin scipy en el navegador: resuelve Riccati iterando la versión discreta ($P \leftarrow Q + A_d^TPA_d - A_d^TPB_d(R + B_d^TPB_d)^{-1}B_d^TPA_d$) hasta que converja. Con scipy en tu PC: §solve_continuous_are(A, B, Q, R)§.`,
  ],
  'Kata: KF de velocidad constante': [
    md`Estado $[x, v]$; cada paso predices con velocidad constante y corriges con la medida de posición.`,
    md`$$F = \begin{bmatrix}1 & \Delta t\\0 & 1\end{bmatrix},\; Q = q\begin{bmatrix}\Delta t^4/4 & \Delta t^3/2\\ \Delta t^3/2 & \Delta t^2\end{bmatrix},\; H = [1\;\;0],\; K = PH^T(HPH^T + R)^{-1}$$`,
    md`NEES por paso: $e^T P^{-1} e$ con $e = \hat x - x_{real}$. Promédialo en las realizaciones: debe salir cerca de 2.`,
  ],
  'Kata: MPC con OSQP o cvxpy': [
    md`Variables: los mandos de los próximos N pasos. Las posiciones se obtienen aplicando el modelo paso a paso.`,
    md`$$\min \sum_k q\,x_k^2 + r\,u_k^2 \quad\text{s.a.}\quad x_{k+1} = Ax_k + Bu_k,\;\; |u_k| \le 0{,}02,\;\; -v_k \le 0{,}02 + 0{,}04\,x_k$$`,
    md`En cvxpy: §u = cp.Variable(N)§, construye las §x§ en un bucle y §cp.Problem(cp.Minimize(coste), restricciones).solve()§.`,
  ],
  'Kata: gating por χ²': [
    md`Antes de usar una medida, mira si su innovación es "rara" comparada con lo que esperabas.`,
    md`$$S = P + R,\qquad \text{NIS} = \frac{(z - \hat x)^2}{S},\qquad \text{si NIS} > 6{,}6 \text{ se descarta}$$
Si la aceptas: $K = P/S$, $\hat x \leftarrow \hat x + K(z - \hat x)$, $P \leftarrow (1-K)P$.`,
    md`§if nis > gate: continue§ y, si no, las tres líneas de la actualización. Ojo: al principio P es enorme, así que todo pasa el umbral (bien).`,
  ],
  'Kata: FK genérica con DH': [
    md`Suma los dos eslabones como flechas: el primero apunta a θ₁ y el segundo a θ₁ + θ₂.`,
    md`$$x = L_1\cos\theta_1 + L_2\cos(\theta_1+\theta_2),\qquad y = L_1\sin\theta_1 + L_2\sin(\theta_1+\theta_2)$$`,
    md`Recuerda pasar los grados a radianes con §np.radians§ antes de llamar a la función.`,
  ],
  'Kata: IK con selección de rama': [
    md`Calcula las dos soluciones (codo + y codo −) y quédate con la más cercana a los ángulos actuales.`,
    md`$$\cos\theta_2 = \frac{x^2+y^2-L_1^2-L_2^2}{2L_1L_2},\quad \theta_2 = \pm\arccos(\cdot),\quad \theta_1 = \operatorname{atan2}(y,x) - \operatorname{atan2}(L_2\sin\theta_2,\, L_1+L_2\cos\theta_2)$$`,
    md`Si |cos θ₂| > 1 devuelve §None§. Para elegir rama compara §abs(q - q_actual).sum()§ (con los ángulos envueltos).`,
  ],
  'Kata: IK numérica con DLS': [
    md`Repite: mira cuánto le falta a la pinza, calcula el jacobiano y da un pasito en las articulaciones.`,
    md`$$\Delta\mathbf{q} = J^T(JJ^T + \lambda^2 I)^{-1}\mathbf{e}$$`,
    md`§dq = J.T @ np.linalg.solve(J @ J.T + lam**2*np.eye(2), e)§ dentro de un bucle hasta que §np.linalg.norm(e) < 1e-3§.`,
  ],
  'Kata: asignación de toberas': [
    md`Cada tobera aporta una fuerza (su dirección) y un par (su brazo por la fuerza). Junta las 8 en una matriz.`,
    md`$$\begin{bmatrix}F_x\\F_y\\\tau\end{bmatrix} = B\,\mathbf{f},\qquad B_{:,i} = \begin{bmatrix} d_{x,i}\\ d_{y,i}\\ r_{x,i}d_{y,i} - r_{y,i}d_{x,i}\end{bmatrix},\quad f_i \ge 0$$`,
    md`Sin scipy en el navegador puedes probar: pseudoinversa §np.linalg.pinv(B) @ deseado§ y recortar los negativos a 0 (aproximado).`,
  ],
  'Kata: EKF con ArUco': [
    md`Predicción con el modelo de las toberas; corrección con la pose que da la cámara (posición y ángulo).`,
    md`Medida lineal $H = [I_3\;\; 0]$ sobre el estado $[x, y, \psi, \dot x, \dot y, \dot\psi]$. Envuelve el error de ángulo a $(-\pi, \pi]$.`,
    md`Genera primero una trayectoria "real", añade ruido de 5 mm y 1° a la medida y comprueba que tu filtro la sigue.`,
  ],
  'Kata: dron 2D en Python': [
    md`Dos lazos: posición → inclinación deseada; inclinación → par.`,
    md`$$\theta_d = \operatorname{atan2}(a_{x,d},\, g + a_{z,d}),\quad T = \frac{m(g + a_{z,d})}{\cos\theta},\quad \tau = I\,(K_{p\theta}(\theta_d-\theta) - K_{d\theta}\dot\theta)$$`,
    md`Para el integrador del lazo externo: §ix += (xd - x)*dt§ y súmalo con una ganancia pequeña a §ax_d§.`,
  ],
  'Kata: elementos desde el estado': [
    md`La excentricidad sale de un vector que apunta al periapsis; el semieje, de la energía.`,
    md`$$\mathbf{e} = \frac{(v^2 - \mu/r)\,\mathbf{r} - (\mathbf{r}\cdot\mathbf{v})\,\mathbf{v}}{\mu},\qquad \varepsilon = \frac{v^2}{2} - \frac{\mu}{r},\qquad a = -\frac{\mu}{2\varepsilon}$$`,
    md`§e_vec = ((vn**2 - mu/rn)*r - np.dot(r, v)*v)/mu§ y §np.linalg.norm(e_vec)§.`,
  ],
  'Kata: del TLE a la posición': [
    md`§sgp4§ te da posición y velocidad en cada instante; conviértelas a elementos con tu §rv2coe§.`,
    md`Para Ω: el vector nodal es $\mathbf{N} = \hat{\mathbf{z}}\times\mathbf{h}$ y $\Omega = \operatorname{atan2}(N_y, N_x)$.`,
    md`Desenvuelve Ω (§np.unwrap§) antes de graficarlo para ver una recta de pendiente ≈ −5°/día.`,
  ],
  'Kata: calculadora de Hohmann + fase': [
    md`Primer impulso: de velocidad circular a la de la elipse en el periapsis. Segundo: de la elipse en el apoapsis a la circular de arriba.`,
    md`$$a_t = \frac{r_1+r_2}{2},\quad \Delta v_1 = \sqrt{\mu\!\left(\tfrac{2}{r_1}-\tfrac{1}{a_t}\right)} - \sqrt{\tfrac{\mu}{r_1}},\quad \Delta v_2 = \sqrt{\tfrac{\mu}{r_2}} - \sqrt{\mu\!\left(\tfrac{2}{r_2}-\tfrac{1}{a_t}\right)}$$`,
    md`Ángulo de fase: $\phi = \pi - n_2\,t_H$ con $t_H = \pi\sqrt{a_t^3/\mu}$.`,
  ],
  'Kata: OD con tus propias medidas': [
    md`Los parámetros son las correcciones al TLE; el modelo es §sgp4§; los residuos, medida menos predicción.`,
    md`$$\Delta\mathbf{p} = (H^TH)^{-1}H^T\mathbf{y}$$ con $H$ calculado por diferencias finitas.`,
    md`Empieza ajustando solo 2 parámetros (por ejemplo, la anomalía media y el movimiento medio).`,
  ],
  'Kata: dimensionar la rueda del robot': [
    md`El giro más rápido es bang-bang: acelerar la mitad del tiempo y frenar la otra mitad.`,
    md`$$J_{cil} = \tfrac12 m r^2,\quad \tau = \frac{4\theta J}{t^2},\quad h = J\,\dot\theta_{max} = \frac{2\theta J}{t},\quad \omega_{rueda} = \frac{h}{J_{rueda}}$$`,
    md`Pasa ω de rad/s a rpm multiplicando por 60/(2π).`,
  ],
  'Kata: Δv de tu robot flotante': [
    md`Es la ecuación del cohete con la masa del gas.`,
    md`$$\Delta v = I_{sp}\,g_0\,\ln\frac{m_{robot} + m_{gas}}{m_{robot}}$$`,
    md`§isp * g0 * np.log((m_robot + m_gas)/m_robot)§ ≈ 5 m/s.`,
  ],
  'Kata: propagador con J2': [
    md`Escribe una función que dé Ω̇ en °/día y busca por bisección la inclinación que da 0,9856 °/día.`,
    md`$$\dot\Omega = -\tfrac32\,n\,J_2\left(\frac{R}{a}\right)^2\cos i, \qquad n = \sqrt{\mu/a^3}$$`,
    md`§np.degrees(rate) * 86400§ pasa de rad/s a °/día. En la bisección, si la tasa sale menor que la objetivo, sube la inclinación (§lo = mid§).`,
  ],
  'Kata: propagador CW': [
    md`Es la solución cerrada de Hill: copia las fórmulas con c = cos(nt) y s = sin(nt).`,
    md`$$x = (4-3c)x_0 + \frac{s}{n}\dot x_0 + \frac{2}{n}(1-c)\dot y_0,\qquad y = 6(s-nt)x_0 + y_0 - \frac{2}{n}(1-c)\dot x_0 + \frac{4s-3nt}{n}\dot y_0$$`,
    md`$$\dot x = 3ns\,x_0 + c\,\dot x_0 + 2s\,\dot y_0,\qquad \dot y = -6n(1-c)x_0 - 2s\,\dot x_0 + (4c-3)\dot y_0$$`,
  ],
  'Kata: mapa de validez': [
    md`Para cada distancia: propaga con Hill y con dos cuerpos (RK4) una órbita, y guarda el error máximo.`,
    md`En escala log-log, una recta de pendiente 2 confirma que el error crece con $d^2$.`,
    md`§np.polyfit(np.log(d), np.log(err), 1)§ te da la pendiente.`,
  ],
  'Kata: test de seguridad pasiva': [
    md`Desde cada punto de la trayectoria, imagina que el motor falla: propaga sin empuje y mira lo cerca que pasas.`,
    md`Distancia mínima $= \min_t \|\mathbf{r}(t)\|$ propagando con tu §cw_propagate§ durante 2 órbitas.`,
    md`Doble bucle: puntos de la trayectoria × instantes de la deriva libre.`,
  ],
  'Kata: curva Δv(T) y Monte Carlo': [
    md`Para cada T resuelve el guiado de dos impulsos y suma los dos Δv.`,
    md`$$\mathbf{v}_0^+ = \Phi_{rv}^{-1}(\mathbf{r}_f - \Phi_{rr}\mathbf{r}_0),\qquad \Delta v = |\mathbf{v}_0^+ - \mathbf{v}_0| + |\mathbf{v}_f|$$`,
    md`Para el Monte Carlo, multiplica Δv₁ por (1 + 0,03·N(0,1)) antes de propagar.`,
  ],
  'Kata: covarianza lineal frente a Monte Carlo': [
    md`El error del impulso es una covarianza en velocidad; la matriz de transición la lleva hasta la llegada.`,
    md`$$P_f = \Phi_{rv}\,P_v\,\Phi_{rv}^T$$ y la elipse 3σ sale de sus autovalores y autovectores.`,
    md`§w, V = np.linalg.eigh(Pf)§: semiejes §3*np.sqrt(w)§ en las direcciones de las columnas de §V§.`,
  ],
  'Kata: entorno Gymnasium de acoplamiento': [
    md`Un entorno necesita §reset()§ (estado inicial) y §step(acción)§ (aplica la acción, avanza y devuelve la observación, la recompensa y si ha terminado).`,
    md`Recompensa típica: progreso hacia el puerto − λ·combustible − castigo grande si sales del corredor o chocas.`,
    md`Acciones discretas: 9 combinaciones de ±R, ±V o nada. Propaga con tu §cw_propagate§ más el empuje.`,
  ],
  'Kata final: GNC completo en Python': [
    md`Une piezas que ya tienes: dinámica (Hill), navegación (KF), guiado (planeo) y control (PD con banda muerta).`,
    md`Bucle: medir → estimar → decidir el empuje → propagar la verdad → repetir.`,
    md`Para el Monte Carlo, envuelve todo en una función §mision(semilla)§ que devuelva éxito, Δv y error de contacto.`,
  ],
  'Kata: test de invariantes': [
    md`Haz el mismo paso RK4 que en la primera kata, ahora con el vector de 4 componentes.`,
    md`$$k_1 = f(x),\; k_2 = f(x + \tfrac{\Delta t}{2}k_1),\; k_3 = f(x + \tfrac{\Delta t}{2}k_2),\; k_4 = f(x + \Delta t\,k_3),\quad x \leftarrow x + \tfrac{\Delta t}{6}(k_1+2k_2+2k_3+k_4)$$`,
    md`Sustituye §pass§ por esas cinco líneas. Con dt = 10 s el error debería salir del orden de 1e-12.`,
  ],
  'Kata final: planificador de misión en Python': [
    md`El primer impulso sale de resolver un sistema 2×2; el segundo es frenar la velocidad de llegada.`,
    md`$$\mathbf{v}_0^+ = \Phi_{rv}^{-1}(\mathbf{r}_f - \Phi_{rr}\mathbf{r}_0),\qquad \mathbf{v}_f = \Phi_{vr}\mathbf{r}_0 + \Phi_{vv}\mathbf{v}_0^+$$`,
    md`§v0p = np.linalg.solve(Prv, rf - Prr @ r0)§; §vf = Pvr @ r0 + Pvv @ v0p§; §dv_total = np.linalg.norm(v0p - v0) + np.linalg.norm(vf)§.`,
  ],
};
