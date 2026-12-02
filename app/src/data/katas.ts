// Código inicial y comprobación automática para las katas existentes (se fusionan por título en curriculum.ts).
const py = String.raw;

export const KATA_EXTRAS: Record<string, { starter: string; check?: { prompt: string; answer: number; tol: number; unit?: string } }> = {
  'Kata: tu propio propagador': {
    starter: py`import numpy as np

def rk4(f, t, x, dt):
    # TODO: implementa un paso de Runge-Kutta 4
    return x

# prueba rápida: x' = -x, x(0) = 1, un paso de dt = 0,5 (la solución exacta sería e^-0,5 = 0,6065)
f = lambda t, x: -x
print(rk4(f, 0.0, 1.0, 0.5))
`,
    check: { prompt: 'Un paso de RK4 de x′ = −x con x₀ = 1 y dt = 0,5', answer: 0.6067708, tol: 1e-5 },
  },
  'Kata: encadenar transformaciones': {
    starter: py`import numpy as np

def T(theta, o):
    c, s = np.cos(theta), np.sin(theta)
    # TODO: matriz homogénea 3x3 [[R, o], [0, 0, 1]]
    return np.eye(3)

T_mesa_robot = T(np.radians(30), [0.2, 0.1])
p_mesa = np.array([0.6, 0.4, 1.0])
p_robot = np.linalg.inv(T_mesa_robot) @ p_mesa
print("marcador en el robot:", p_robot[:2])
print(p_robot[0])
`,
    check: { prompt: 'Coordenada x del marcador en el marco del robot', answer: 0.49641, tol: 1e-4, unit: 'm' },
  },
  'Kata: librería mínima de cuaterniones': {
    starter: py`import numpy as np

def qmul(a, b):
    # TODO: producto de Hamilton, escalar primero [w, x, y, z]
    return np.array([1.0, 0, 0, 0])

def qaxis(axis, ang):
    axis = np.asarray(axis, float) / np.linalg.norm(axis)
    return np.r_[np.cos(ang / 2), np.sin(ang / 2) * axis]

qz = qaxis([0, 0, 1], np.pi / 2)
qx = qaxis([1, 0, 0], np.pi / 2)
q = qmul(qz, qx)
print("q =", q)
print(q[0])
`,
    check: { prompt: 'Componente w de qz(90°) ⊗ qx(90°)', answer: 0.5, tol: 1e-6 },
  },
  'Kata: FK genérica con DH': {
    starter: py`import numpy as np

def fk_2r(t1, t2, L1=1.0, L2=0.7):
    # TODO: posición de la pinza (x, y)
    return 0.0, 0.0

x, y = fk_2r(np.radians(30), np.radians(45))
print(x, y)
print(x)
`,
    check: { prompt: 'x de la pinza con θ₁ = 30°, θ₂ = 45°', answer: 1.0472, tol: 1e-4, unit: 'm' },
  },
  'Kata: elementos desde el estado': {
    starter: py`import numpy as np
mu = 398600.4418

def rv2coe(r, v):
    r, v = np.asarray(r, float), np.asarray(v, float)
    # TODO: vector excentricidad e = ((v^2 - mu/r) r - (r·v) v) / mu  y semieje a = -mu / (2 energía)
    e = 0.0
    a = 0.0
    return a, e

a, e = rv2coe([7000, 0, 0], [0, 8, 0])
print("a =", a, "km")
print(e)
`,
  },
  'Kata: calculadora de Hohmann + fase': {
    starter: py`import numpy as np
mu = 398600.4418
R = 6378.137

def hohmann(r1, r2):
    # TODO: devuelve (dv1, dv2) en km/s
    return 0.0, 0.0

dv1, dv2 = hohmann(R + 400, 42164.0)
print(dv1, dv2)
print(dv1 + dv2)
`,
    check: { prompt: 'Δv total de 400 km a GEO (km/s)', answer: 3.85396, tol: 1e-4, unit: 'km/s' },
  },
  'Kata: propagador CW': {
    starter: py`import numpy as np
n = 0.0011313666

def cw_propagate(x, y, vx, vy, t):
    c, s = np.cos(n * t), np.sin(n * t)
    # TODO: solución cerrada de Hill (plano)
    return x, y, vx, vy

print(cw_propagate(10.0, -100.0, 0.01, 0.0, 1200.0)[1])
`,
  },
  'Kata: propagador con J2': {
    starter: py`import numpy as np
mu = 398600.4418; R = 6378.137; J2 = 1.08263e-3

def raan_rate_deg_day(alt_km, inc_deg):
    a = R + alt_km
    n = np.sqrt(mu / a**3)
    # TODO: Ω̇ = -1.5 n J2 (R/a)^2 cos i, en grados por día
    return 0.0

# busca por bisección la inclinación con Ω̇ = 360/365.2422 °/día a 700 km
lo, hi = 90.0, 120.0
for _ in range(60):
    mid = 0.5 * (lo + hi)
    if raan_rate_deg_day(700, mid) < 360 / 365.2422:
        lo = mid
    else:
        hi = mid
print(round(mid, 3))
`,
    check: { prompt: 'Inclinación sol-síncrona a 700 km (°)', answer: 98.188, tol: 1e-3, unit: '°' },
  },
  'Kata: Δv de tu robot flotante': {
    starter: py`import numpy as np
g0 = 9.80665
isp = 65.0       # s, CO2 frío
m_robot = 2.0    # kg sin gas
m_gas = 0.016    # kg
# TODO: Tsiolkovsky
dv = 0.0
print(dv)
`,
  },
};
