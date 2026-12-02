// Encuentra qué símbolos de la lección y qué notación aparecen en una fórmula LaTeX, para explicarla término a término.

/** Notación matemática general (vale para todas las lecciones). [patrón en LaTeX, explicación] */
export const NOTATION: [string, string][] = [
  ['\\ddot', 'Dos puntos encima: segunda derivada respecto al tiempo (la aceleración de esa magnitud).'],
  ['\\dot', 'Punto encima: derivada respecto al tiempo, es decir, cuánto cambia por segundo.'],
  ['\\hat', 'Sombrero: valor estimado (en un filtro) o vector de longitud 1 (una dirección).'],
  ['\\mathbf', 'Letra en negrita: un vector o una matriz (varios números a la vez).'],
  ['_{k+1}', 'Subíndice k+1: el valor en el paso siguiente de la simulación.'],
  ['_k', 'Subíndice k: el valor en el paso actual (número k).'],
  ['_0', 'Subíndice 0: el valor al principio (en t = 0).'],
  ['\\Delta', 'Δ (delta): un incremento o una diferencia ("cuánto cambia").'],
  ['\\propto', '∝: "es proporcional a" (si uno se duplica, el otro también, salvo un factor).'],
  ['\\approx', '≈: aproximadamente igual.'],
  ['\\sum', 'Σ: suma de todos los términos que indica.'],
  ['\\int', '∫: integral, una suma continua (lo acumulado a lo largo del tiempo).'],
  ['\\frac', 'Fracción: lo de arriba dividido por lo de abajo.'],
  ['\\sqrt', '√: raíz cuadrada.'],
  ['^T', 'Superíndice T: traspuesta de una matriz (cambiar filas por columnas).'],
  ['^{-1}', 'Superíndice −1: inversa (deshace la operación).'],
  ['^{+}', 'Superíndice +: pseudoinversa (la "mejor inversa posible").'],
  ['\\otimes', '⊗: producto de cuaterniones (encadenar dos giros).'],
  ['\\times', '×: producto vectorial (da un vector perpendicular a los dos).'],
  ['\\cdot', '·: multiplicación (o producto escalar entre vectores).'],
  ['\\|', '‖ ‖: norma, la longitud de un vector.'],
  ['\\ln', 'ln: logaritmo neperiano.'],
  ['\\cos', 'cos: coseno.'],
  ['\\sin', 'sin: seno.'],
  ['\\operatorname{atan2}', 'atan2(y, x): el ángulo de un punto, teniendo en cuenta el cuadrante.'],
  ['\\arccos', 'arccos: el ángulo cuyo coseno es ese número.'],
  ['\\max', 'max: el mayor de los valores.'],
  ['\\min', 'min: el menor de los valores (o "minimizar" ese coste).'],
  ['\\mathrm{diag}', 'diag(…): matriz con esos valores en la diagonal y ceros en el resto.'],
  ['\\mathcal{O}', 'O(…): "del orden de", un término de ese tamaño que se desprecia.'],
  ['\\pm', '±: dos soluciones, con más y con menos.'],
  ['\\le', '≤: menor o igual (una restricción).'],
  ['\\infty', '∞: infinito.'],
];

const clean = (t: string) =>
  t
    .replace(/\\left|\\right|\\!|\\,|\\;|\\quad|\\qquad|\s+/g, '')
    .replace(/\\boldsymbol/g, '\\mathbf');

/** Extrae los trozos LaTeX de un símbolo de la tabla ("$\mathbf{r}$, $\mathbf{v}$" → ["\mathbf{r}", "\mathbf{v}"]). */
/** Para comparar símbolos: además quita la negrita (\mathbf{x} y x son el mismo símbolo). */
const core = (t: string) => clean(t).replace(/\\mathbf\{([^{}]*)\}/g, '$1');

function texPieces(sym: string): string[] {
  // "k_1 \dots k_4" se trata como dos símbolos: k_1 y k_4
  return [...sym.matchAll(/\$([^$]+)\$/g)].flatMap((m) => m[1].split(/\\l?dots/)).map((t) => core(t)).filter(Boolean);
}

/** ¿Aparece "piece" dentro de "tex" como símbolo completo (no como parte de otra palabra)? */
function containsSymbol(tex: string, piece: string) {
  let from = 0;
  for (;;) {
    const i = tex.indexOf(piece, from);
    if (i < 0) return false;
    const before = tex[i - 1] ?? '';
    const after = tex[i + piece.length] ?? '';
    const startsLetter = /^[A-Za-z]/.test(piece);
    const endsLetter = /[A-Za-z]$/.test(piece);
    const okBefore = !startsLetter || !/[A-Za-z\\]/.test(before);
    // tras una letra suelta no puede venir otra letra (evita que "x" case con "\exp")
    const okAfter = !endsLetter || !/[A-Za-z]/.test(after);
    if (okBefore && okAfter) return true;
    from = i + 1;
  }
}

export function explainFormula(tex: string, symbols: [string, string][]) {
  const t = clean(tex);
  const tc = core(tex);
  const terms: [string, string][] = [];
  for (const [s, d] of symbols) {
    const pieces = texPieces(s);
    if (pieces.length && pieces.some((p) => containsSymbol(tc, p))) terms.push([s, d]);
  }
  const notation = NOTATION.filter(([p]) => t.includes(clean(p)));
  // "\ddot" ya incluye "\dot": no repetir
  const filtered = notation.filter(([p]) => !(p === '\\dot' && t.replace(/\\ddot/g, '').indexOf('\\dot') < 0));
  return { terms, notation: filtered };
}
