// Calibración de las simulaciones añadidas en la v2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareHill } from '../src/sims/HillCompareSim';
import { runMC, mcStars } from '../src/sims/MonteCarloSim';
import { aoInit, aoStep, aoManeuver } from '../src/sims/AnglesOnlySim';
import { sunSyncInc, j2Rates } from '../src/sims/J2Sim';
import { runLqr, runMpc, mpcStars } from '../src/sims/MpcSim';
import { gjm, bodies } from '../src/sims/FloatArmSim';
import { safetyInfo } from '../src/sims/Cw3dSim';
import { N_LEO, P_LEO } from '../src/sims/CwSim';
import { cwPropagate } from '../src/lib/orbital';

test('Hill: el error crece con d² y hay distancia de 10 m en los tres escenarios', () => {
  for (const sc of ['along', 'radial', 'hop'] as const) {
    const e1 = compareHill(sc, 1000, false).maxErr;
    const e2 = compareHill(sc, 2000, false).maxErr;
    const ratio = e2 / e1;
    let found = false;
    for (let lg = 1; lg <= 5; lg += 0.02) {
      const e = compareHill(sc, 10 ** lg, false).maxErr;
      if (e >= 7 && e <= 14) {
        found = true;
        console.log(`  ${sc}: ~10 m de error con d = ${(10 ** lg).toFixed(0)} m; e(2d)/e(d) = ${ratio.toFixed(2)}`);
        break;
      }
    }
    assert.ok(found, sc);
    assert.ok(ratio > 3 && ratio < 5, `${sc} escala ~d²`);
  }
  const curv = compareHill('along', 20000, true).maxErr;
  assert.ok(curv < 1, `curvilíneas casi exactas en misma órbita: ${curv}`);
});

test('Monte Carlo: sin corrección falla, con corrección llega a 3 estrellas', () => {
  const base = { magErr: 0.03, angErr: 1, navPos: 2, navVel: 0.001, cases: 300, corrAt: 0.5 };
  const sin = runMC({ ...base, correction: false });
  let best = 0;
  let arg = 0;
  for (let f = 0.1; f <= 0.95; f += 0.05) {
    const r = runMC({ ...base, correction: true, corrAt: f });
    const s = mcStars(r);
    if (s > best) {
      best = s;
      arg = f;
    }
  }
  console.log('  MC sin corrección', sin.success, sin.meanDv.toFixed(3), ' mejor con corrección', best, 'en', arg.toFixed(2));
  assert.ok(mcStars(sin) <= 1);
  assert.equal(best, 3);
});

test('Solo ángulos: sin maniobra no converge, con maniobra sí', () => {
  const a = aoInit(4);
  for (let i = 0; i < 400; i++) aoStep(a);
  const la = a.hist[a.hist.length - 1];
  const b = aoInit(4);
  aoManeuver(b, 0.05, 0);
  for (let i = 0; i < 400; i++) aoStep(b);
  const lb = b.hist[b.hist.length - 1];
  console.log('  sin maniobra err', ((Math.abs(la[2] - la[1]) / la[1]) * 100).toFixed(1), '% · con maniobra', ((Math.abs(lb[2] - lb[1]) / lb[1]) * 100).toFixed(1), '% 2σ', ((lb[3] / lb[2]) * 100).toFixed(1));
  assert.ok(Math.abs(la[2] - la[1]) / la[1] > 0.2);
  assert.ok(Math.abs(lb[2] - lb[1]) / lb[1] < 0.05 && lb[3] / lb[2] < 0.1);
});

test('J2: sol-síncrona a 700 km ≈ 98,2°', () => {
  const i = sunSyncInc(700)!;
  console.log('  i SSO 700 km', i.toFixed(2), ' ISS Ω̇', j2Rates(420, 51.6).raan.toFixed(2));
  assert.ok(Math.abs(i - 98.19) < 0.15);
  assert.ok(Math.abs(j2Rates(420, 51.6).raan + 5.0) < 0.3);
});

test('MPC: el LQR viola el planeo y el MPC con N ≤ 20 no', () => {
  const l = runLqr(0.1);
  let best = 0;
  let arg = '';
  for (const N of [8, 10, 12, 15, 20, 30])
    for (const lq of [-2, -1, 0]) {
      const s = mpcStars(runMpc(N, 10 ** lq, true), N);
      if (s > best) {
        best = s;
        arg = `N=${N} qx=1e${lq}`;
      }
    }
  const def = runMpc(30, 0.1, true);
  console.log('  LQR violación', l.maxViol.toFixed(3), 'contacto', l.contactV, ' MPC defecto', def.maxViol.toFixed(4), def.contactV, ' mejor', best, arg);
  assert.ok(l.maxViol > 0.005 || l.crashed);
  assert.ok(mpcStars(def, 30) >= 1, 'el MPC por defecto funciona');
  assert.equal(best, 3);
});

test('Brazo flotante: J* va recto, J de base fija se curva', () => {
  const run = (useG: boolean) => {
    let q = [0, 0, 0, 0.6, 1.2];
    const start = bodies(q).tip;
    const tgt = [1.9, 0.5];
    let dev = 0;
    for (let k = 0; k < 4000; k++) {
      const g = gjm(q);
      const e = [tgt[0] - g.tip[0], tgt[1] - g.tip[1]];
      const dist = Math.hypot(...e);
      if (dist < 0.03) break;
      const kk = Math.min(0.4, 0.15 / dist);
      const vd = [kk * e[0], kk * e[1]];
      const J = useG ? g.Jstar : g.Jm;
      const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
      const qd = [(J[1][1] * vd[0] - J[0][1] * vd[1]) / det, (-J[1][0] * vd[0] + J[0][0] * vd[1]) / det];
      const xb = [0, 1, 2].map((r) => g.Bm[r][0] * qd[0] + g.Bm[r][1] * qd[1]);
      const dt = 0.02;
      q = [q[0] + xb[0] * dt, q[1] + xb[1] * dt, q[2] + xb[2] * dt, q[3] + qd[0] * dt, q[4] + qd[1] * dt];
      const t = bodies(q).tip;
      const ab = [tgt[0] - start[0], tgt[1] - start[1]];
      dev = Math.max(dev, Math.abs((t[0] - start[0]) * ab[1] - (t[1] - start[1]) * ab[0]) / Math.hypot(...ab));
    }
    return dev;
  };
  const dFix = run(false);
  const dG = run(true);
  console.log('  desviación J fija', dFix.toFixed(3), ' J*', dG.toFixed(4));
  assert.ok(dG < 0.05);
  assert.ok(dFix > 0.05);
});

test('Elipse de seguridad: la solución de diseño cumple', () => {
  // impulso radial centrado y, un cuarto de órbita después, impulso en H
  let s = { x: 0, y: -200, z: 0, vx: (N_LEO * -200) / 2, vy: 0, vz: 0 };
  s = cwPropagate(s, N_LEO, P_LEO / 4);
  s = { ...s, vz: s.vz + 40 * N_LEO };
  const si = safetyInfo(s);
  console.log('  elipse: mín. al eje', si.minAxis.toFixed(1), 'deriva', si.driftPerOrbit.toFixed(2));
  assert.ok(si.minAxis > 25 && Math.abs(si.driftPerOrbit) < 5);
  // y dar el impulso H al mismo tiempo que el radial NO cumple
  const bad = safetyInfo({ x: 0, y: -200, z: 0, vx: (N_LEO * -200) / 2, vy: 0, vz: 40 * N_LEO });
  assert.ok(bad.minAxis < 25);
});
