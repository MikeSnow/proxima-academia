// Controladores reutilizables.
export class PID {
  integral = 0;
  prevErr: number | null = null;
  /** Últimos términos [P, I, D] (para la ecuación viva). */
  lastTerms: [number, number, number] = [0, 0, 0];
  constructor(
    public kp: number,
    public ki: number,
    public kd: number,
    public uMax = Infinity,
  ) {}
  reset() {
    this.integral = 0;
    this.prevErr = null;
  }
  step(err: number, dt: number) {
    const d = this.prevErr === null ? 0 : (err - this.prevErr) / dt;
    this.prevErr = err;
    const uUnsat = this.kp * err + this.ki * (this.integral + err * dt) + this.kd * d;
    const u = Math.max(-this.uMax, Math.min(this.uMax, uUnsat));
    this.lastTerms = [this.kp * err, this.ki * (this.integral + err * dt), this.kd * d];
    // anti-windup por integración condicional: solo integra si no satura
    if (u === uUnsat) this.integral += err * dt;
    return u;
  }
}

/**
 * LQR del doble integrador  m·x'' = u  con  Q = diag(q1, q2),  R = r.
 * Solución cerrada de la ecuación algebraica de Riccati; ley  u = -k1·x - k2·v.
 */
export function lqrDoubleIntegrator(q1: number, q2: number, r: number, m = 1) {
  const b = 1 / m;
  const p2 = Math.sqrt(q1 * r) / b;
  const p3 = Math.sqrt(r * (q2 + 2 * p2)) / b;
  const p1 = (b * b * p2 * p3) / r;
  const k1 = (b * p2) / r;
  const k2 = (b * p3) / r;
  return { k1, k2, P: [[p1, p2], [p2, p3]] };
}

/** Polos de lazo cerrado de m·x'' = -k1 x - k2 v (raíces de m s² + k2 s + k1). */
export function closedLoopPoles(k1: number, k2: number, m = 1) {
  const a = k2 / m;
  const b = k1 / m;
  const disc = a * a - 4 * b;
  if (disc >= 0) return { re: [(-a + Math.sqrt(disc)) / 2, (-a - Math.sqrt(disc)) / 2], im: [0, 0] };
  return { re: [-a / 2, -a / 2], im: [Math.sqrt(-disc) / 2, -Math.sqrt(-disc) / 2] };
}
