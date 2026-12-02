// Tests de la física y calibración de los retos (que cada reto sea alcanzable y no trivial).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rk4, quatFromEuler, dcmFromEuler, dcmFromQuat } from '../src/lib/math';
import {
  MU_EARTH,
  R_EARTH,
  cwPropagate,
  cwDeriv,
  cwTwoImpulse,
  elements2D,
  elementsFromState,
  stateFromElements,
  hohmann,
} from '../src/lib/orbital';
import { lqrDoubleIntegrator } from '../src/lib/control';
import { integrate, integratorStars } from '../src/sims/IntegratorSim';
import { simulateCart, pidStars, lqrStars } from '../src/sims/PidSim';
import { PID } from '../src/lib/control';
import { runKalman, kalmanStars } from '../src/sims/KalmanSim';
import { fk, ik, IK_CHALLENGES, armCollides } from '../src/sims/ArmSim';
import { simulateSlew, wheelStars } from '../src/sims/WheelSim';
import { suicideBurn, naiveIgnition, burnStars } from '../src/sims/RocketSim';
import { N_LEO, scanTargeting, nmcInfo } from '../src/sims/CwSim';
import { makeObs, gaussNewton, residuals, rms, SIGMA } from '../src/sims/OdFitSim';
import { CURRICULUM } from '../src/data/curriculum';
import { GUIDES } from '../src/data/guides';
import { HELP } from '../src/data/symbols';
import { MISSIONS, missionKey } from '../src/sims';

const close = (a: number, b: number, tol: number, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} vs ${b}`);

test('CW cerrado coincide con integración numérica', () => {
  const n = N_LEO;
  const s0 = { x: 30, y: -500, z: 0, vx: 0.1, vy: -0.05, vz: 0 };
  let s = [s0.x, s0.y, s0.vx, s0.vy];
  const T = 3000;
  for (let t = 0; t < T; t += 1) s = rk4(cwDeriv(n), t, s, 1);
  const c = cwPropagate(s0, n, T);
  close(c.x, s[0], 1e-6, 'x');
  close(c.y, s[1], 1e-6, 'y');
  close(c.vx, s[2], 1e-9, 'vx');
});

test('CW: empuje +V hace subir y quedarse atrás', () => {
  const c = cwPropagate({ x: 0, y: 0, z: 0, vx: 0, vy: 0.1, vz: 0 }, N_LEO, (2 * Math.PI) / N_LEO);
  assert.ok(c.y < -100, 'tras una órbita va por detrás');
  close(c.x, 0, 1e-6);
});

test('CW: guiado de 2 impulsos llega al punto', () => {
  const T = 2000;
  const r = cwTwoImpulse([0, -2000], [0, 0], [0, -100], T, N_LEO)!;
  const f = cwPropagate({ x: 0, y: -2000, z: 0, vx: r.v0p[0], vy: r.v0p[1], vz: 0 }, N_LEO, T);
  close(f.x, 0, 1e-6);
  close(f.y, -100, 1e-6);
  close(f.vx, r.vf[0], 1e-9);
});

test('NMC: vy = -2n x sin deriva', () => {
  const s = { x: 50, y: 0, z: 0, vx: 0, vy: -2 * N_LEO * 50, vz: 0 };
  close(nmcInfo(s).driftPerOrbit, 0, 1e-9);
  const radial = nmcInfo({ x: 0, y: -300, z: 0, vx: (N_LEO * -300) / 2, vy: 0, vz: 0 });
  close(radial.yc, 0, 1e-9, 'centro del balón');
  assert.ok(radial.encloses);
});

test('elementos 2D y 3D ida y vuelta', () => {
  const r0 = R_EARTH + 400;
  const v = Math.sqrt(MU_EARTH / r0);
  const el = elements2D([r0, 0, 0, v]);
  close(el.e, 0, 1e-9);
  close(el.a, r0, 1e-6);
  const st = stateFromElements(12000, 0.3, 0.9, 1.2, 2.0, 0.7);
  const back = elementsFromState(st.r, st.v);
  close(back.a, 12000, 1e-6);
  close(back.e, 0.3, 1e-9);
  close(back.i, 0.9, 1e-9);
  close(back.raan, 1.2, 1e-9);
  close(back.argp, 2.0, 1e-9);
  close(back.nu, 0.7, 1e-9);
});

test('Hohmann LEO→GEO ≈ 3,9 km/s', () => {
  const h = hohmann(R_EARTH + 300, 42164);
  close(h.total, 3.89, 0.03);
});

test('cuaternión y DCM consistentes', () => {
  const [y, p, r] = [0.4, -0.3, 1.1];
  const A = dcmFromEuler(y, p, r);
  const B = dcmFromQuat(quatFromEuler(y, p, r));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) close(A[i][j], B[i][j], 1e-12);
});

test('LQR del doble integrador satisface Riccati', () => {
  const { P, k1, k2 } = lqrDoubleIntegrator(10, 2, 0.5, 2);
  const b = 0.5;
  const r = 0.5;
  // A'P + PA - P B R^-1 B' P + Q = 0
  const e11 = -(b * b * P[0][1] ** 2) / r + 10;
  const e12 = P[0][0] - (b * b * P[0][1] * P[1][1]) / r;
  const e22 = 2 * P[0][1] - (b * b * P[1][1] ** 2) / r + 2;
  close(e11, 0, 1e-9);
  close(e12, 0, 1e-9);
  close(e22, 0, 1e-9);
  assert.ok(k1 > 0 && k2 > 0);
});

test('IK ↔ FK y retos con obstáculo resolubles con un solo codo', () => {
  const s = ik(1.1, 0.7, -1)!;
  const p = fk(s[0], s[1]).tip;
  close(p[0], 1.1, 1e-9);
  close(p[1], 0.7, 1e-9);
  for (const ch of IK_CHALLENGES) {
    const ok = ([1, -1] as const).filter((sg) => {
      const q = ik(ch.target[0], ch.target[1], sg)!;
      return !armCollides(q[0], q[1], ch.obstacle);
    });
    assert.equal(ok.length, 1, `reto ${ch.target} debe tener exactamente un codo válido`);
  }
});

test('calibración: integradores', () => {
  const ok = [0.05, 0.15, 0.24, 0.3].map((dt) => ({ dt, err: integrate('rk4', dt).finalErr, stars: integratorStars(dt, integrate('rk4', dt).finalErr) }));
  console.log('  integradores', ok);
  assert.ok(ok.some((o) => o.stars === 3), 'tres estrellas alcanzables');
  assert.ok(integrate('euler', 0.05).finalErr > 1e-2, 'Euler pierde energía claramente');
});

test('calibración: PID y LQR alcanzables', () => {
  let bestPid = 0;
  for (const kp of [10, 20, 30, 40, 50, 60])
    for (const ki of [5, 10, 20, 30, 40])
      for (const kd of [3, 5, 7, 9, 12]) {
        const pid = new PID(kp, ki, kd, 10);
        bestPid = Math.max(bestPid, pidStars(simulateCart((e, _v, dt) => pid.step(e, dt), true)));
      }
  let bestLqr = 0;
  for (let a = -1; a <= 3; a += 0.25)
    for (let b = -1; b <= 2; b += 0.25) {
      const g = lqrDoubleIntegrator(10 ** a, 10 ** b, 1);
      bestLqr = Math.max(bestLqr, lqrStars(simulateCart((e, v) => g.k1 * e - g.k2 * v, false)));
    }
  const def = new PID(4, 0, 1, 10);
  console.log('  PID mejor', bestPid, 'LQR mejor', bestLqr);
  assert.equal(bestPid, 3);
  assert.equal(bestLqr, 3);
  assert.equal(pidStars(simulateCart((e, _v, dt) => def.step(e, dt), true)), 0, 'los valores iniciales no deben aprobar');
});

test('calibración: Kalman', () => {
  const good = runKalman(7, Math.log10(0.25), 2, false);
  const bad = runKalman(7, 1.5, 0.5, false);
  console.log('  KF bueno', good.rmsEst / good.rmsMeas, good.coverage, ' malo', bad.rmsEst / bad.rmsMeas, bad.coverage);
  assert.ok(kalmanStars(good.rmsEst / good.rmsMeas, good.coverage) >= 2);
  assert.equal(kalmanStars(bad.rmsEst / bad.rmsMeas, bad.coverage), 0);
});

test('calibración: rueda de reacción', () => {
  let best = 0;
  let arg = '';
  for (let kp = 0.005; kp <= 0.5; kp *= 1.25)
    for (let kd = 0.05; kd <= 3; kd *= 1.2) {
      const s = wheelStars(simulateSlew(kp, kd, false));
      if (s > best) {
        best = s;
        arg = `${kp.toFixed(3)} ${kd.toFixed(2)}`;
      }
    }
  console.log('  rueda mejor', best, arg, ' inicial', wheelStars(simulateSlew(0.05, 0.3, false)));
  assert.equal(best, 3);
});

test('calibración: suicide burn', () => {
  let best = { h: 0, v: -999 };
  for (let h = 1600; h <= 1900; h += 0.1) {
    const r = suicideBurn(h);
    if (Math.abs(r.vTouch) < Math.abs(best.v)) best = { h, v: r.vTouch };
  }
  console.log('  ignición óptima', best, 'servilleta', naiveIgnition().toFixed(0));
  assert.equal(burnStars(best.v), 3);
  assert.ok(naiveIgnition() > best.h, 'con masa constante sale más alto');
  assert.ok(naiveIgnition() < 3000);
});

test('calibración: guiado CW', () => {
  const s = scanTargeting(0.5 * ((2 * Math.PI) / N_LEO));
  console.log('  Δv mínimo T≤0.5P', s.best.toFixed(3));
  assert.ok(Number.isFinite(s.best) && s.best < 2);
});

test('determinación de órbita: GN converge al óptimo', () => {
  const obs = makeObs(false);
  let p = [10000, 0.1, 150];
  for (let i = 0; i < 12; i++) p = gaussNewton(p, obs).p;
  const r = rms(residuals(p, obs));
  console.log('  OD', p.map((x) => x.toFixed(3)), 'rms/σ', (r / SIGMA).toFixed(2));
  assert.ok(r < 1.1 * SIGMA);
});

test('currículo: estructura válida', () => {
  const ids = new Set(CURRICULUM.map((l) => l.id));
  assert.equal(ids.size, CURRICULUM.length, 'ids únicos');
  for (const l of CURRICULUM) {
    for (const p of l.prereqs) assert.ok(ids.has(p), `${l.id}: prerequisito ${p}`);
    assert.ok(l.steps.length >= 5, `${l.id} tiene pasos`);
    for (const s of l.steps) {
      if (s.kind === 'quiz' || s.kind === 'predict') assert.ok(s.answer >= 0 && s.answer < s.options.length, `${l.id}: respuesta válida`);
      if (s.kind === 'quiz') assert.equal(s.feedback.length, s.options.length, `${l.id}: feedback por opción`);
      if (s.kind === 'order') assert.ok(s.items.length >= 3);
    }
    assert.ok(l.cards.length >= 2, `${l.id}: tarjetas`);
  }
});

test('todas las fórmulas del curso compilan en KaTeX', async () => {
  const katex = (await import('katex')).default;
  const texts: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') texts.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(CURRICULUM);
  walk(GUIDES);
  walk(HELP);
  walk((await import('../src/data/kataHints')).KATA_HINTS);
  const bad: string[] = [];
  for (const t of texts) {
    for (const m of t.matchAll(/\$\$([\s\S]+?)\$\$/g)) {
      try { katex.renderToString(m[1], { displayMode: true, throwOnError: true }); } catch (e) { bad.push(m[1].slice(0, 60) + ' → ' + (e as Error).message.slice(0, 80)); }
    }
    for (const m of t.replace(/\$\$[\s\S]+?\$\$/g, '').matchAll(/\$([^$]+)\$/g)) {
      try { katex.renderToString(m[1], { throwOnError: true }); } catch (e) { bad.push(m[1].slice(0, 60) + ' → ' + (e as Error).message.slice(0, 80)); }
    }
  }
  assert.deepEqual(bad, []);
});

test('cada simulación tiene guía y cada lección su idea y símbolos', () => {
  for (const l of CURRICULUM) {
    assert.ok(HELP[l.id], `${l.id}: falta la idea y los símbolos`);
    for (const s of l.steps) if (s.kind === 'sim') assert.ok(GUIDES[missionKey(s.sim, s.mode)], `${l.id}: falta guía de ${missionKey(s.sim, s.mode)}`);
  }
  for (const m of MISSIONS) assert.ok(GUIDES[missionKey(m.sim, m.mode)], `falta guía de la misión ${m.title}`);
});

test('las fórmulas se explican término a término', async () => {
  const { explainFormula } = await import('../src/lib/formulaTerms');
  const rk = String.raw`x_{k+1} = x_k + \tfrac{\Delta t}{6}(k_1 + 2k_2 + 2k_3 + k_4)`;
  const r = explainFormula(rk, HELP['t1-estado'].symbols);
  assert.ok(r.terms.some(([s]) => s.includes('Delta')), 'reconoce Δt');
  assert.ok(r.terms.some(([s]) => s.includes('x}_k')), 'reconoce x_k aunque no vaya en negrita');
  const hill = String.raw`\ddot{x} - 3n^2x - 2n\dot{y} = a_x`;
  assert.ok(explainFormula(hill, HELP['c1-cw'].symbols).terms.length >= 4);
  let total = 0;
  let sin = 0;
  for (const l of CURRICULUM)
    for (const s of l.steps.filter((x) => x.kind !== 'kata'))
      for (const m of JSON.stringify(s).matchAll(/\$\$([\s\S]+?)\$\$/g)) {
        total++;
        if (!explainFormula(JSON.parse(`"${m[1]}"`), HELP[l.id]?.symbols ?? []).terms.length) sin++;
      }
  console.log(`  fórmulas de bloque explicables: ${total - sin}/${total}`);
  assert.ok(sin <= 2);
});

test('todas las katas tienen pistas graduadas', () => {
  for (const l of CURRICULUM)
    for (const s of l.steps) if (s.kind === 'kata') assert.ok(s.hints && s.hints.length >= 2, `${l.id}: «${s.title}» sin pistas`);
});

test('k₁…k₄ de RK4 se reconocen en la fórmula', async () => {
  const { explainFormula } = await import('../src/lib/formulaTerms');
  const r = explainFormula(String.raw`k_1 = f(x_k),\; k_2 = f(x_k + \tfrac{\Delta t}{2}k_1)`, HELP['t1-estado'].symbols);
  assert.ok(r.terms.some(([s]) => s.includes('k_1')));
});
