// Soluciones de referencia de las katas (por título). Un test las ejecuta y comprueba que dan el valor esperado.
const py = String.raw;

export const KATA_SOLUTIONS: Record<string, string> = {
  'Kata: tu propio propagador': py`import numpy as np

def rk4(f, t, x, dt):
    k1 = f(t, x)
    k2 = f(t + dt / 2, x + dt / 2 * k1)
    k3 = f(t + dt / 2, x + dt / 2 * k2)
    k4 = f(t + dt, x + dt * k3)
    return x + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4)

f = lambda t, x: -x
print(rk4(f, 0.0, 1.0, 0.5))
`,
  'Kata: encadenar transformaciones': py`import numpy as np

def T(theta, o):
    c, s = np.cos(theta), np.sin(theta)
    return np.array([[c, -s, o[0]],
                     [s,  c, o[1]],
                     [0,  0, 1.0]])

T_mesa_robot = T(np.radians(30), [0.2, 0.1])
p_mesa = np.array([0.6, 0.4, 1.0])
p_robot = np.linalg.inv(T_mesa_robot) @ p_mesa
print("marcador en el robot:", p_robot[:2])
print(p_robot[0])
`,
  'Kata: librería mínima de cuaterniones': py`import numpy as np

def qmul(a, b):
    w1, x1, y1, z1 = a
    w2, x2, y2, z2 = b
    return np.array([w1*w2 - x1*x2 - y1*y2 - z1*z2,
                     w1*x2 + x1*w2 + y1*z2 - z1*y2,
                     w1*y2 - x1*z2 + y1*w2 + z1*x2,
                     w1*z2 + x1*y2 - y1*x2 + z1*w2])

def qaxis(axis, ang):
    axis = np.asarray(axis, float) / np.linalg.norm(axis)
    return np.r_[np.cos(ang / 2), np.sin(ang / 2) * axis]

q = qmul(qaxis([0, 0, 1], np.pi / 2), qaxis([1, 0, 0], np.pi / 2))
print("q =", q)
print(q[0])
`,
  'Kata: FK genérica con DH': py`import numpy as np

def fk_2r(t1, t2, L1=1.0, L2=0.7):
    x = L1 * np.cos(t1) + L2 * np.cos(t1 + t2)
    y = L1 * np.sin(t1) + L2 * np.sin(t1 + t2)
    return x, y

x, y = fk_2r(np.radians(30), np.radians(45))
print(x, y)
print(x)
`,
  'Kata: elementos desde el estado': py`import numpy as np
mu = 398600.4418

def rv2coe(r, v):
    r, v = np.asarray(r, float), np.asarray(v, float)
    rn, vn = np.linalg.norm(r), np.linalg.norm(v)
    e_vec = ((vn**2 - mu / rn) * r - np.dot(r, v) * v) / mu
    energy = vn**2 / 2 - mu / rn
    a = -mu / (2 * energy)
    return a, np.linalg.norm(e_vec)

a, e = rv2coe([7000, 0, 0], [0, 8, 0])
print("a =", a, "km")
print(e)
`,
  'Kata: calculadora de Hohmann + fase': py`import numpy as np
mu = 398600.4418
R = 6378.137

def hohmann(r1, r2):
    at = (r1 + r2) / 2
    dv1 = np.sqrt(mu * (2 / r1 - 1 / at)) - np.sqrt(mu / r1)
    dv2 = np.sqrt(mu / r2) - np.sqrt(mu * (2 / r2 - 1 / at))
    return dv1, dv2

dv1, dv2 = hohmann(R + 400, 42164.0)
print(dv1, dv2)
print(dv1 + dv2)
`,
  'Kata: propagador CW': py`import numpy as np
n = 0.0011313666

def cw_propagate(x, y, vx, vy, t):
    c, s = np.cos(n * t), np.sin(n * t)
    xt = (4 - 3*c) * x + s / n * vx + 2 / n * (1 - c) * vy
    yt = 6 * (s - n*t) * x + y - 2 / n * (1 - c) * vx + (4*s - 3*n*t) / n * vy
    vxt = 3 * n * s * x + c * vx + 2 * s * vy
    vyt = -6 * n * (1 - c) * x - 2 * s * vx + (4*c - 3) * vy
    return xt, yt, vxt, vyt

print(cw_propagate(10.0, -100.0, 0.01, 0.0, 1200.0)[1])
`,
  'Kata: propagador con J2': py`import numpy as np
mu = 398600.4418; R = 6378.137; J2 = 1.08263e-3

def raan_rate_deg_day(alt_km, inc_deg):
    a = R + alt_km
    n = np.sqrt(mu / a**3)
    rate = -1.5 * n * J2 * (R / a)**2 * np.cos(np.radians(inc_deg))
    return np.degrees(rate) * 86400

lo, hi = 90.0, 120.0
for _ in range(60):
    mid = 0.5 * (lo + hi)
    if raan_rate_deg_day(700, mid) < 360 / 365.2422:
        lo = mid
    else:
        hi = mid
print(round(mid, 3))
`,
  'Kata: Δv de tu robot flotante': py`import numpy as np
g0 = 9.80665
isp = 65.0
m_robot = 2.0
m_gas = 0.016
dv = isp * g0 * np.log((m_robot + m_gas) / m_robot)
print("maniobras de 5 cm/s:", int(dv / 0.05))
print(dv)
`,
  'Kata: gating por χ²': py`import numpy as np
rng = np.random.default_rng(0)
true = 50.0
x, P = 0.0, 1e4
R = 1.0
gate = 6.6
rechazadas = 0
for k in range(300):
    z = true + rng.normal(0, 1)
    if rng.random() < 0.1:
        z = rng.uniform(20, 40)
    S = P + R
    nis = (z - x)**2 / S
    if nis > gate and k > 5:      # las primeras medidas siempre entran (filtro sin información)
        rechazadas += 1
        continue
    K = P / S
    x = x + K * (z - x)
    P = (1 - K) * P
print("rechazadas:", rechazadas)
print(round(x, 2))
`,
  'Kata: test de invariantes': py`import numpy as np
mu = 398600.4418
r0 = 6778.137
x = np.array([r0, 0.0, 0.0, np.sqrt(mu / r0)])
def f(s):
    r = np.hypot(s[0], s[1])
    return np.array([s[2], s[3], -mu * s[0] / r**3, -mu * s[1] / r**3])
def energy(s):
    return 0.5 * (s[2]**2 + s[3]**2) - mu / np.hypot(s[0], s[1])
E0 = energy(x)
dt = 10.0
T = 2 * np.pi * np.sqrt(r0**3 / mu)
for _ in range(int(10 * T / dt)):
    k1 = f(x); k2 = f(x + dt/2*k1); k3 = f(x + dt/2*k2); k4 = f(x + dt*k3)
    x = x + dt/6*(k1 + 2*k2 + 2*k3 + k4)
err = abs(energy(x) - E0) / abs(E0)
print("error relativo de energía:", err)
assert err < 1e-8, "¡falla el invariante!"
`,
  'Kata final: planificador de misión en Python': py`import numpy as np
n = 0.0011313666
P = 2 * np.pi / n
def phi_blocks(t):
    c, s = np.cos(n*t), np.sin(n*t)
    Prr = np.array([[4 - 3*c, 0], [6*(s - n*t), 1]])
    Prv = np.array([[s/n, 2/n*(1 - c)], [-2/n*(1 - c), (4*s - 3*n*t)/n]])
    Pvr = np.array([[3*n*s, 0], [-6*n*(1 - c), 0]])
    Pvv = np.array([[c, 2*s], [-2*s, 4*c - 3]])
    return Prr, Prv, Pvr, Pvv
r0 = np.array([0.0, -2000.0]); v0 = np.zeros(2); rf = np.array([0.0, -100.0])
T = 0.5 * P
Prr, Prv, Pvr, Pvv = phi_blocks(T)
v0p = np.linalg.solve(Prv, rf - Prr @ r0)
vf = Pvr @ r0 + Pvv @ v0p
dv_total = np.linalg.norm(v0p - v0) + np.linalg.norm(vf)
print(round(dv_total, 4))
`,
};
