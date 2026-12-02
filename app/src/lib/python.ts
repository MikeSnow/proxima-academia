// Python dentro de la app con Pyodide (CPython compilado a WebAssembly), en un Web Worker con numpy.
// La primera vez descarga ~12 MB del CDN de Pyodide y el navegador lo guarda en caché.
const PYODIDE_VERSION = '0.27.7';
const CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

const WORKER_SRC = `
importScripts('${CDN}pyodide.js');
let py = null;
async function boot() {
  py = await loadPyodide({ indexURL: '${CDN}' });
  await py.loadPackage('numpy');
  postMessage({ type: 'ready' });
}
const ready = boot().catch((e) => postMessage({ type: 'fatal', error: String(e) }));
onmessage = async (ev) => {
  await ready;
  const { id, code } = ev.data;
  let out = '';
  let err = '';
  py.setStdout({ batched: (s) => (out += s + '\\n') });
  py.setStderr({ batched: (s) => (err += s + '\\n') });
  const t0 = performance.now();
  try {
    await py.runPythonAsync(code);
  } catch (e) {
    err += String(e.message || e);
  }
  postMessage({ type: 'result', id, stdout: out, stderr: err, ms: Math.round(performance.now() - t0) });
};
`;

export interface PyResult {
  stdout: string;
  stderr: string;
  ms: number;
}

type Status = 'idle' | 'loading' | 'ready' | 'error';
let worker: Worker | null = null;
let status: Status = 'idle';
let readyPromise: Promise<void> | null = null;
let seq = 0;
const listeners = new Set<(s: Status) => void>();

function setStatus(s: Status) {
  status = s;
  listeners.forEach((l) => l(s));
}

export function pythonStatus() {
  return status;
}
export function onPythonStatus(fn: (s: Status) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function start() {
  const blob = new Blob([WORKER_SRC], { type: 'application/javascript' });
  worker = new Worker(URL.createObjectURL(blob));
  setStatus('loading');
  readyPromise = new Promise((resolve, reject) => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.data.type === 'ready') {
        worker!.removeEventListener('message', onMsg);
        setStatus('ready');
        resolve();
      } else if (ev.data.type === 'fatal') {
        worker!.removeEventListener('message', onMsg);
        setStatus('error');
        reject(new Error(ev.data.error));
      }
    };
    worker!.addEventListener('message', onMsg);
    worker!.addEventListener('error', (e) => {
      setStatus('error');
      reject(new Error(e.message || 'No se pudo cargar Python (¿sin conexión la primera vez?)'));
    });
  });
  return readyPromise;
}

/** Carga Python en segundo plano (llámalo al abrir una kata para que esté listo antes de ejecutar). */
export function preloadPython() {
  if (!worker) start().catch(() => {});
}

/** Ejecuta código Python. Si tarda más de timeoutMs, se reinicia el intérprete. */
export async function runPython(code: string, timeoutMs = 20000): Promise<PyResult> {
  if (!worker || status === 'error') await start();
  else await readyPromise;
  const id = ++seq;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      worker?.terminate();
      worker = null;
      setStatus('idle');
      resolve({ stdout: '', stderr: `[Tiempo agotado: ${timeoutMs / 1000} s. ¿Un bucle infinito?]`, ms: timeoutMs });
    }, timeoutMs);
    const onMsg = (ev: MessageEvent) => {
      if (ev.data.type === 'result' && ev.data.id === id) {
        clearTimeout(timer);
        worker?.removeEventListener('message', onMsg);
        resolve({ stdout: ev.data.stdout, stderr: ev.data.stderr, ms: ev.data.ms });
      }
    };
    worker!.addEventListener('message', onMsg);
    worker!.postMessage({ id, code });
  });
}

/** Extrae el último número impreso y lo compara con la referencia. */
export function checkOutput(stdout: string, check: { answer: number; tol: number }) {
  const nums = stdout.match(/-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?/g);
  const last = nums ? parseFloat(nums[nums.length - 1]) : NaN;
  const ok = Number.isFinite(last) && Math.abs(last - check.answer) <= Math.abs(check.answer) * check.tol + 1e-12;
  return { ok, last };
}
