// Reexporta lo que usan las simulaciones orbitales (evita dependencias circulares y crea la derivada una sola vez).
import { MU_EARTH, R_EARTH, elements2D, hohmann, twoBody2D } from '../lib/orbital';
import { rk4 } from '../lib/math';

export const twoBody2DFn = twoBody2D(MU_EARTH);
export { MU_EARTH, R_EARTH, elements2D, hohmann, rk4 };
