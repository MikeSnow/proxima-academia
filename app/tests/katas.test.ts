// Ejecuta con Python (el .venv del proyecto) las soluciones de las katas y los códigos iniciales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CURRICULUM } from '../src/data/curriculum';
import { checkOutput } from '../src/lib/python';

// Python con numpy: el .venv del proyecto de la estación (Windows), el .venv del repo (CI) o el del sistema
const candidates = [
  path.resolve('..', '..', '..', '.venv', 'Scripts', 'python.exe'),
  path.resolve('..', '.venv', 'bin', 'python'),
  path.resolve('..', '.venv', 'Scripts', 'python.exe'),
];
const PY = candidates.find((c) => fs.existsSync(c)) ?? (process.platform === 'win32' ? 'python' : 'python3');
function run(code: string) {
  const f = path.join(os.tmpdir(), `kata-${Math.random().toString(36).slice(2)}.py`);
  fs.writeFileSync(f, code, 'utf-8');
  const r = spawnSync(PY, ['-I', '-X', 'utf8', f], { encoding: 'utf-8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, timeout: 30000 });
  fs.unlinkSync(f);
  return r;
}

const katas = CURRICULUM.flatMap((l) => l.steps.filter((s) => s.kind === 'kata').map((s) => ({ l: l.id, s: s as Extract<typeof s, { kind: 'kata' }> })));

test('las soluciones de las katas dan el valor de referencia', () => {
  let n = 0;
  for (const { l, s } of katas) {
    if (!s.check) continue;
    assert.ok(s.solution, `${l}: la kata «${s.title}» tiene comprobación pero no solución`);
    const r = run(s.solution!);
    assert.equal(r.status, 0, `${s.title}: ${r.stderr}`);
    const c = checkOutput(r.stdout, s.check);
    assert.ok(c.ok, `${s.title}: imprime ${c.last}, se esperaba ${s.check.answer}`);
    n++;
  }
  console.log(`  ${n} katas autocorregibles verificadas con ${path.basename(PY)}`);
  assert.ok(n >= 11);
});

test('los códigos iniciales y soluciones sin comprobación se ejecutan sin errores', () => {
  for (const { s } of katas) {
    for (const code of [s.starter, !s.check ? s.solution : undefined]) {
      if (!code) continue;
      const r = run(code);
      assert.equal(r.status, 0, `${s.title}: ${r.stderr}`);
    }
  }
});
