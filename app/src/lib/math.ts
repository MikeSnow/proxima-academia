// Utilidades numéricas compartidas por todas las simulaciones.
export type V2 = [number, number];
export type V3 = [number, number, number];
export type Quat = [number, number, number, number]; // [w, x, y, z] escalar primero

export const DEG = Math.PI / 180;
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrapPi = (a: number) => {
  let x = (a + Math.PI) % (2 * Math.PI);
  if (x < 0) x += 2 * Math.PI;
  return x - Math.PI;
};
export const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm3 = (a: V3) => Math.hypot(a[0], a[1], a[2]);

/** Un paso de Runge-Kutta 4 para x' = f(t, x). */
export function rk4(f: (t: number, x: number[]) => number[], t: number, x: number[], h: number): number[] {
  const k1 = f(t, x);
  const k2 = f(t + h / 2, x.map((v, i) => v + (h / 2) * k1[i]));
  const k3 = f(t + h / 2, x.map((v, i) => v + (h / 2) * k2[i]));
  const k4 = f(t + h, x.map((v, i) => v + h * k3[i]));
  return x.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}

/** Euler explícito. */
export function euler(f: (t: number, x: number[]) => number[], t: number, x: number[], h: number): number[] {
  const k = f(t, x);
  return x.map((v, i) => v + h * k[i]);
}

/** Generador pseudoaleatorio con semilla (mulberry32) para que los ejercicios sean reproducibles. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => {
    const u = Math.max(next(), 1e-12);
    const v = next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return { next, gauss };
}

// ---------- Matrices pequeñas (arrays de filas) ----------
export type M = number[][];
export const zeros = (r: number, c: number): M => Array.from({ length: r }, () => Array(c).fill(0));
export const eye = (n: number): M =>
  Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
export const mT = (A: M): M => A[0].map((_, j) => A.map((row) => row[j]));
export const mMul = (A: M, B: M): M => A.map((row) => B[0].map((_, j) => row.reduce((s, a, k) => s + a * B[k][j], 0)));
export const mAdd = (A: M, B: M): M => A.map((row, i) => row.map((a, j) => a + B[i][j]));
export const mSub = (A: M, B: M): M => A.map((row, i) => row.map((a, j) => a - B[i][j]));
export const mScale = (A: M, s: number): M => A.map((row) => row.map((a) => a * s));
export const mVec = (A: M, x: number[]): number[] => A.map((row) => row.reduce((s, a, k) => s + a * x[k], 0));

/** Inversa por Gauss-Jordan con pivoteo parcial. */
export function mInv(A: M): M {
  const n = A.length;
  const I = eye(n);
  const a = A.map((row, i) => [...row, ...I[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (Math.abs(a[p][c]) < 1e-14) throw new Error('Matriz singular');
    [a[c], a[p]] = [a[p], a[c]];
    const d = a[c][c];
    for (let j = 0; j < 2 * n; j++) a[c][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = a[r][c];
      for (let j = 0; j < 2 * n; j++) a[r][j] -= f * a[c][j];
    }
  }
  return a.map((row) => row.slice(n));
}

// ---------- Rotaciones y cuaterniones ----------
/** Matriz de rotación (cuerpo→inercial) para yaw-pitch-roll ZYX en radianes. */
export function dcmFromEuler(yaw: number, pitch: number, roll: number): M {
  const [cy, sy, cp, sp, cr, sr] = [
    Math.cos(yaw),
    Math.sin(yaw),
    Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(roll),
    Math.sin(roll),
  ];
  return [
    [cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr],
    [sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr],
    [-sp, cp * sr, cp * cr],
  ];
}

export function quatFromEuler(yaw: number, pitch: number, roll: number): Quat {
  const [cy, sy] = [Math.cos(yaw / 2), Math.sin(yaw / 2)];
  const [cp, sp] = [Math.cos(pitch / 2), Math.sin(pitch / 2)];
  const [cr, sr] = [Math.cos(roll / 2), Math.sin(roll / 2)];
  return [
    cr * cp * cy + sr * sp * sy,
    sr * cp * cy - cr * sp * sy,
    cr * sp * cy + sr * cp * sy,
    cr * cp * sy - sr * sp * cy,
  ];
}

export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}
export const quatConj = (q: Quat): Quat => [q[0], -q[1], -q[2], -q[3]];
export function quatNormalize(q: Quat): Quat {
  const n = Math.hypot(...q);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}
/** Ángulo de la rotación que lleva de a hasta b (rad, 0..π). */
export function quatAngleBetween(a: Quat, b: Quat): number {
  const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return 2 * Math.acos(clamp(d, -1, 1));
}
export function dcmFromQuat(q: Quat): M {
  const [w, x, y, z] = q;
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ];
}

export const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—');
