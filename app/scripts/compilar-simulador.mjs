// Compila Dársena (submódulo ../simulador) y la copia en public/simulador, para que vaya dentro de la web y del APK.
// Si el submódulo no está (git clone sin --recursive), no pasa nada: la pestaña «Simulador» usa la web publicada.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const app = path.resolve(import.meta.dirname, '..');
const sim = path.resolve(app, '..', 'simulador');
const destino = path.join(app, 'public', 'simulador');

if (!existsSync(path.join(sim, 'package.json'))) {
  console.log('· simulador: submódulo ausente (git submodule update --init); se usará la web publicada de Dársena');
  process.exit(0);
}
const run = (cmd) => execSync(cmd, { cwd: sim, stdio: ['ignore', 'ignore', 'inherit'] });
if (!existsSync(path.join(sim, 'node_modules'))) run('npm ci --no-audit --no-fund');
run('npm run build');
rmSync(destino, { recursive: true, force: true });
cpSync(path.join(sim, 'dist'), destino, { recursive: true });
console.log('· simulador: Dársena compilada en public/simulador');
