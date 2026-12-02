// Mecánica orbital: dos cuerpos, elementos clásicos y Clohessy-Wiltshire.
import { V3, cross3, dot3, norm3 } from './math';

export const MU_EARTH = 398600.4418; // km^3/s^2
export const R_EARTH = 6378.137; // km

/** Derivada del problema de dos cuerpos en 2D: estado [x, y, vx, vy]. */
export function twoBody2D(mu: number) {
  return (_t: number, s: number[]) => {
    const r = Math.hypot(s[0], s[1]);
    const k = -mu / (r * r * r);
    return [s[2], s[3], k * s[0], k * s[1]];
  };
}

export interface Elements2D {
  a: number; // semieje mayor (km); negativo si hiperbólica
  e: number;
  omega: number; // argumento del periapsis (rad) medido desde +x
  energy: number; // energía específica (km^2/s^2)
  rp: number;
  ra: number; // Infinity si no ligada
  period: number; // s; Infinity si no ligada
  h: number; // momento angular específico (con signo, z)
}

export function elements2D(s: number[], mu = MU_EARTH): Elements2D {
  const [x, y, vx, vy] = s;
  const r = Math.hypot(x, y);
  const v2 = vx * vx + vy * vy;
  const h = x * vy - y * vx;
  const energy = v2 / 2 - mu / r;
  const a = -mu / (2 * energy);
  const rv = x * vx + y * vy;
  const ex = ((v2 - mu / r) * x - rv * vx) / mu;
  const ey = ((v2 - mu / r) * y - rv * vy) / mu;
  const e = Math.hypot(ex, ey);
  const omega = e > 1e-9 ? Math.atan2(ey, ex) : 0;
  const p = (h * h) / mu;
  const rp = p / (1 + e);
  const ra = e < 1 ? p / (1 - e) : Infinity;
  const period = energy < 0 ? 2 * Math.PI * Math.sqrt((a * a * a) / mu) : Infinity;
  return { a, e, omega, energy, rp, ra, period, h };
}

export const circularSpeed = (r: number, mu = MU_EARTH) => Math.sqrt(mu / r);
export const escapeSpeed = (r: number, mu = MU_EARTH) => Math.sqrt((2 * mu) / r);
export const visViva = (r: number, a: number, mu = MU_EARTH) => Math.sqrt(mu * (2 / r - 1 / a));
export const meanMotion = (a: number, mu = MU_EARTH) => Math.sqrt(mu / (a * a * a));

/** Δv de una transferencia de Hohmann entre órbitas circulares r1 → r2. */
export function hohmann(r1: number, r2: number, mu = MU_EARTH) {
  const at = (r1 + r2) / 2;
  const dv1 = Math.abs(visViva(r1, at, mu) - circularSpeed(r1, mu));
  const dv2 = Math.abs(circularSpeed(r2, mu) - visViva(r2, at, mu));
  const tof = Math.PI * Math.sqrt((at * at * at) / mu);
  return { dv1, dv2, total: dv1 + dv2, tof, at };
}

export function perifocalToInertial(v: V3, i: number, raan: number, argp: number): V3 {
  const [cO, sO, ci, si, cw, sw] = [
    Math.cos(raan),
    Math.sin(raan),
    Math.cos(i),
    Math.sin(i),
    Math.cos(argp),
    Math.sin(argp),
  ];
  const R = [
    [cO * cw - sO * sw * ci, -cO * sw - sO * cw * ci, sO * si],
    [sO * cw + cO * sw * ci, -sO * sw + cO * cw * ci, -cO * si],
    [sw * si, cw * si, ci],
  ];
  return [
    R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2],
    R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2],
    R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2],
  ];
}

/** Posición y velocidad 3D a partir de elementos clásicos (ángulos en rad). */
export function stateFromElements(a: number, e: number, i: number, raan: number, argp: number, nu: number, mu = MU_EARTH) {
  const p = a * (1 - e * e);
  const r = p / (1 + e * Math.cos(nu));
  const rPf: V3 = [r * Math.cos(nu), r * Math.sin(nu), 0];
  const k = Math.sqrt(mu / p);
  const vPf: V3 = [-k * Math.sin(nu), k * (e + Math.cos(nu)), 0];
  return { r: perifocalToInertial(rPf, i, raan, argp), v: perifocalToInertial(vPf, i, raan, argp) };
}

/** Elementos clásicos 3D desde estado (r, v). Ángulos en rad. */
export function elementsFromState(r: V3, v: V3, mu = MU_EARTH) {
  const rn = norm3(r);
  const vn = norm3(v);
  const h = cross3(r, v);
  const hn = norm3(h);
  const nodeVec: V3 = [-h[1], h[0], 0];
  const nn = norm3(nodeVec);
  const c = vn * vn - mu / rn;
  const rv = dot3(r, v);
  const eVec: V3 = [(c * r[0] - rv * v[0]) / mu, (c * r[1] - rv * v[1]) / mu, (c * r[2] - rv * v[2]) / mu];
  const e = norm3(eVec);
  const energy = (vn * vn) / 2 - mu / rn;
  const a = -mu / (2 * energy);
  const i = Math.acos(h[2] / hn);
  const cl = (x: number) => Math.max(-1, Math.min(1, x));
  let raan = nn > 1e-10 ? Math.acos(cl(nodeVec[0] / nn)) : 0;
  if (nodeVec[1] < 0) raan = 2 * Math.PI - raan;
  let argp = nn > 1e-10 && e > 1e-10 ? Math.acos(cl(dot3(nodeVec, eVec) / (nn * e))) : 0;
  if (eVec[2] < 0) argp = 2 * Math.PI - argp;
  let nu = e > 1e-10 ? Math.acos(cl(dot3(eVec, r) / (e * rn))) : 0;
  if (rv < 0) nu = 2 * Math.PI - nu;
  return { a, e, i, raan, argp, nu };
}

// ---------- Clohessy-Wiltshire (Hill / RIC) ----------
// Convención: x radial hacia fuera (R), y a lo largo de la velocidad (V-bar), z normal (H).
//   x'' = 3n²x + 2n y'      y'' = -2n x'      z'' = -n² z

export interface CWState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/** Propagación exacta CW durante t segundos. */
export function cwPropagate(s: CWState, n: number, t: number): CWState {
  const c = Math.cos(n * t);
  const sn = Math.sin(n * t);
  const { x, y, z, vx, vy, vz } = s;
  return {
    x: (4 - 3 * c) * x + (sn / n) * vx + (2 / n) * (1 - c) * vy,
    y: 6 * (sn - n * t) * x + y - (2 / n) * (1 - c) * vx + ((4 * sn - 3 * n * t) / n) * vy,
    z: c * z + (sn / n) * vz,
    vx: 3 * n * sn * x + c * vx + 2 * sn * vy,
    vy: -6 * n * (1 - c) * x - 2 * sn * vx + (4 * c - 3) * vy,
    vz: -n * sn * z + c * vz,
  };
}

/** Derivada CW en el plano, estado [x, y, vx, vy], con aceleración de control opcional. */
export function cwDeriv(n: number, ax = 0, ay = 0) {
  return (_t: number, s: number[]) => {
    const [x, , vx, vy] = s;
    return [vx, vy, 3 * n * n * x + 2 * n * vy + ax, -2 * n * vx + ay];
  };
}

/** Bloques de la matriz de transición en el plano. */
export function cwPhiPlane(n: number, t: number) {
  const c = Math.cos(n * t);
  const s = Math.sin(n * t);
  return {
    Prr: [
      [4 - 3 * c, 0],
      [6 * (s - n * t), 1],
    ],
    Prv: [
      [s / n, (2 / n) * (1 - c)],
      [(-2 / n) * (1 - c), (4 * s - 3 * n * t) / n],
    ],
    Pvr: [
      [3 * n * s, 0],
      [-6 * n * (1 - c), 0],
    ],
    Pvv: [
      [c, 2 * s],
      [-2 * s, 4 * c - 3],
    ],
  };
}

/**
 * Guiado de dos impulsos CW en el plano: desde (r0, v0) llegar a rf en un tiempo T.
 * Devuelve la velocidad tras el primer impulso, los dos Δv y la velocidad de llegada.
 */
export function cwTwoImpulse(r0: [number, number], v0: [number, number], rf: [number, number], T: number, n: number) {
  const { Prr, Prv, Pvr, Pvv } = cwPhiPlane(n, T);
  const rhs = [rf[0] - (Prr[0][0] * r0[0] + Prr[0][1] * r0[1]), rf[1] - (Prr[1][0] * r0[0] + Prr[1][1] * r0[1])];
  const det = Prv[0][0] * Prv[1][1] - Prv[0][1] * Prv[1][0];
  if (Math.abs(det) < 1e-9) return null; // tiempo singular (p. ej. T = k·periodo)
  const v0p: [number, number] = [
    (Prv[1][1] * rhs[0] - Prv[0][1] * rhs[1]) / det,
    (-Prv[1][0] * rhs[0] + Prv[0][0] * rhs[1]) / det,
  ];
  const vf: [number, number] = [
    Pvr[0][0] * r0[0] + Pvv[0][0] * v0p[0] + Pvv[0][1] * v0p[1],
    Pvr[1][0] * r0[0] + Pvv[1][0] * v0p[0] + Pvv[1][1] * v0p[1],
  ];
  const dv1: [number, number] = [v0p[0] - v0[0], v0p[1] - v0[1]];
  const dv2: [number, number] = [-vf[0], -vf[1]];
  return { v0p, vf, dv1, dv2, total: Math.hypot(...dv1) + Math.hypot(...dv2) };
}
