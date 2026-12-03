// Calibración de las simulaciones de la v4 (bases, polos/Bode, brazo 3D, laboratorios).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stepResponse, margins } from '../src/sims/PolesSim';
import { simulateOde } from '../src/sims/OdeSim';
import { xf, vf, af } from '../src/sims/DerivSim';
import { PRESETS, fk3, ikStep, manipulability, staticTorque } from '../src/sims/Arm3DSim';
import { evalPlan } from '../src/sims/RpoConsole';
import { simulate, DEF } from '../src/sims/SystemsLab';
import { cwPropagate, cwTwoImpulse } from '../src/lib/orbital';
import { N_LEO, P_LEO } from '../src/sims/CwSim';
import { THREADS } from '../src/components/ThreadsView';
import { buildIcs } from '../src/components/ProgressView';
import { LESSON_BY_ID, CURRICULUM } from '../src/data/curriculum';
import { GLOSSARY } from '../src/data/glossary';
import { LABS, missionKey } from '../src/sims';
import { GUIDES } from '../src/data/guides';

test('polos: el reto 1 (sobrepico < 5 %, asentamiento < 2 s) tiene solución', () => {
  let ok = 0;
  for (let s = 0.5; s <= 5; s += 0.25)
    for (let w = 0; w <= 5; w += 0.25) {
      const r = stepResponse(s * s + w * w, 2 * s, 0);
      if (r.overshoot < 5 && r.settle < 2) ok++;
    }
  assert.ok(ok >= 3, `soluciones ${ok}`);
});

test('polos: el reto 2 (retardo 0,2 s) tiene solución y el margen predice la inestabilidad', () => {
  let ok = 0;
  for (let s = 0.25; s <= 5; s += 0.25)
    for (let w = 0; w <= 5; w += 0.25) {
      const kp = s * s + w * w;
      const r = stepResponse(kp, 2 * s, 0.2);
      if (margins(kp, 2 * s, 0.2).pm >= 40 && r.settle < 5) ok++;
    }
  assert.ok(ok >= 2, `soluciones ${ok}`);
  // con el retardo máximo, la respuesta deja de converger
  const kp = 1.5 ** 2 * 2;
  const m = margins(kp, 3, 0);
  assert.ok(stepResponse(kp, 3, m.tauMax * 0.7, 30).settle < 30);
  assert.ok(stepResponse(kp, 3, m.tauMax * 1.2, 30).settle === Infinity);
});

test('polos: el reto 3 es alcanzable con el paso del deslizador', () => {
  const kp = 1.5 ** 2 * 2;
  let hit = false;
  for (let t = 0.01; t <= 1; t += 0.01) {
    const pm = margins(kp, 3, t).pm;
    if (pm >= 0 && pm <= 5) hit = true;
  }
  assert.ok(hit);
});

test('EDO: semi-implícito y RK4 conservan la energía; Euler no', () => {
  const E = (o: [number, number, number][]) => {
    const l = o[o.length - 1];
    return (0.5 * l[2] ** 2 + 2 * l[1] ** 2) / 8;
  };
  for (const m of ['semi', 'rk4'] as const) assert.ok(Math.abs(E(simulateOde('osc', { k: 1, c: 0, dt: 0.1, method: m }, [2, 0])) - 1) < 0.15, m);
  assert.ok(Math.abs(E(simulateOde('osc', { k: 1, c: 0, dt: 0.1, method: 'euler' }, [2, 0])) - 1) > 0.15);
  // vida media 2 s con el paso del deslizador
  assert.ok(Math.abs(Math.log(2) / 0.345 - 2) < 0.06);
});

test('derivadas: los retos tienen solución', () => {
  const zeros = [];
  for (let t = 0; t <= 6; t += 0.005) if (Math.abs(vf(t)) < 0.05) zeros.push(t);
  assert.ok(zeros.length > 0);
  assert.ok(Math.abs(af(2)) < 1e-9);
  assert.ok(Math.abs(xf(4) - xf(0)) < 1e-9);
});

test('brazo 3D: la FK del 2R coincide con la fórmula y la IK llega a la diana', () => {
  const p = fk3(PRESETS.r2.dh, [30, 45]).pts[2];
  const d = Math.PI / 180;
  assert.ok(Math.abs(p[0] - (Math.cos(30 * d) + 0.7 * Math.cos(75 * d))) < 1e-9);
  assert.ok(Math.abs(p[1] - (Math.sin(30 * d) + 0.7 * Math.sin(75 * d))) < 1e-9);
  let q = PRESETS.r3.q;
  let err = 1;
  for (let i = 0; i < 400 && err > 0.002; i++) {
    const r = ikStep(PRESETS.r3.dh, q, [0.6, 0.5, 0.9]);
    q = r.q;
    err = r.err;
  }
  assert.ok(err < 0.02, `error ${err}`);
  // codo estirado = singular
  assert.ok(manipulability(PRESETS.r3.dh, [30, 40, 0]) < 0.02);
  assert.ok(manipulability(PRESETS.r3.dh, PRESETS.r3.q) > 0.05);
  // par del hombro del 2R horizontal estirado con 1 kg: m g L = 9,81 · 1,7
  const tau = staticTorque(PRESETS.r2.dh, [0, 0], 1);
  assert.ok(Math.abs(tau[0] - 9.81 * 1.7) < 1e-2, `${tau[0]}`);
});

test('consola RPO: deriva libre en V-bar quieta; la transferencia llega al punto', () => {
  const start = { x: 0, y: -3000, z: 0, vx: 0, vy: 0, vz: 0 };
  const free = evalPlan(start, [], 200);
  assert.ok(Math.abs(free.final.y + 3000) < 1e-6);
  const s = cwPropagate(start, N_LEO, 600);
  const g = cwTwoImpulse([s.x, s.y], [s.vx, s.vy], [0, -500], 0.5 * P_LEO, N_LEO)!;
  const plan = evalPlan(start, [{ t: 10, dR: g.dv1[0], dV: g.dv1[1] }, { t: 10 + (0.5 * P_LEO) / 60, dR: g.dv2[0], dV: g.dv2[1] }], 200);
  assert.ok(Math.abs(plan.final.y + 500) < 1 && Math.abs(plan.final.x) < 1, `${plan.final.x}, ${plan.final.y}`);
  assert.ok(!plan.kozHit);
});

test('laboratorio de sistemas: la configuración por defecto es estable y sigue la consigna', () => {
  const r = simulate(DEF);
  assert.ok(r.poles.every((p) => p[0] < 0));
  assert.ok(Math.abs(r.rows[r.rows.length - 1].x - 1) < 0.05);
  const sat = simulate({ ...DEF, plant: 'satelite', ctrl: 'ninguno' });
  assert.ok(sat.poles.every((p) => Math.abs(p[0]) < 1e-6));
});

test('hilos comunes, glosario y laboratorios apuntan a cosas que existen', () => {
  for (const t of THREADS) for (const ws of Object.values(t.where)) for (const w of ws ?? []) assert.ok(LESSON_BY_ID[w.id], `${t.name}: ${w.id}`);
  for (const g of GLOSSARY) for (const id of g.lessons) assert.ok(LESSON_BY_ID[id], `${g.term}: ${id}`);
  for (const l of LABS) assert.ok(GUIDES[missionKey(l.sim, l.mode)], `guía de ${l.title}`);
});

test('ejemplos resueltos: respuestas válidas y cada uno tiene al menos un paso para el alumno', () => {
  let n = 0;
  for (const l of CURRICULUM)
    for (const s of l.steps)
      if (s.kind === 'worked') {
        n++;
        assert.ok(s.parts.some((p) => p.ask), `${l.id}: ${s.title}`);
        for (const p of s.parts) if (p.ask) assert.ok(Number.isFinite(p.ask.answer) && p.ask.tol > 0);
      }
  assert.ok(n >= 7, `${n}`);
});

test('calendario .ics bien formado', () => {
  const ics = buildIcs(3, '2026-12-02');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR' + String.fromCharCode(13, 10)) && ics.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,SA') && ics.trim().endsWith('END:VCALENDAR'));
});

test('proyectos guiados del simulador: lecciones y escenas válidas', async () => {
  const { PROYECTOS_SIM } = await import('../src/data/simulador');
  const escenas = new Set(['diferencial', 'ackermann', 'dron', 'brazo', 'mesa_rpo', 'orbita_rpo', 'cuadrupedo']);
  for (const p of PROYECTOS_SIM) {
    assert.ok(escenas.has(p.escena), `${p.id}: escena ${p.escena}`);
    for (const id of p.lecciones) assert.ok(LESSON_BY_ID[id], `${p.id}: lección ${id}`);
    assert.ok(p.sinRos.length > 0 && p.conRos.length > 0);
  }
});
