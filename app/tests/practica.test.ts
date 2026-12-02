// Los generadores de ejercicios producen enunciados y respuestas válidos, y sus fórmulas compilan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { EXERCISES } from '../src/data/exercises';
import { CURRICULUM } from '../src/data/curriculum';

test('hay ejercicios para todas las lecciones y todos son válidos', () => {
  for (const l of CURRICULUM) assert.ok(EXERCISES[l.id]?.length >= 2, `${l.id}: faltan ejercicios`);
  let n = 0;
  for (const [id, list] of Object.entries(EXERCISES))
    for (const it of list)
      for (let k = 0; k < 200; k++) {
        const e = it.gen();
        n++;
        assert.ok(Number.isFinite(e.answer), `${id}/${it.title}: respuesta ${e.answer}`);
        for (const t of [e.prompt, e.hint, e.solution]) {
          assert.ok(!/NaN|undefined|Infinity/.test(t), `${id}/${it.title}: ${t}`);
          for (const m of t.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$]+)\$/g)) katex.renderToString(m[1] ?? m[2], { throwOnError: true });
        }
      }
  console.log(`  ${n} ejercicios generados y validados`);
});
