// Explorador 3D de los seis elementos orbitales clásicos.
import { useRef, useState } from 'react';
import { COLORS, SimCanvas, Slider, Btn, Stat, label } from '../components/canvas';
import { SimProps, SimShell, useResult } from './SimShell';
import { DEG, V3 } from '../lib/math';
import { MU_EARTH, R_EARTH, perifocalToInertial } from '../lib/orbital';

interface El {
  a: number; // en radios terrestres
  e: number;
  i: number; // grados
  raan: number;
  argp: number;
  nu: number;
}

const CHALLENGES: { name: string; desc: string; check: (el: El) => boolean }[] = [
  {
    name: 'Geoestacionaria',
    desc: 'a ≈ 6,61 R⊕ (42 164 km), circular y ecuatorial: periodo de 1 día sidéreo.',
    check: (el) => Math.abs(el.a - 6.61) < 0.08 && el.e < 0.02 && el.i < 2,
  },
  {
    name: 'Sol-síncrona',
    desc: 'LEO casi circular a ~700 km (a ≈ 1,11 R⊕) con inclinación ≈ 98° (retrógrada).',
    check: (el) => Math.abs(el.a - 1.11) < 0.03 && el.e < 0.02 && Math.abs(el.i - 98) < 1.5,
  },
  {
    name: 'Molniya',
    desc: 'a ≈ 4,17 R⊕, e ≈ 0,72, i ≈ 63,4° (inclinación crítica) y ω ≈ 270°: apoapsis sobre el hemisferio norte.',
    check: (el) => Math.abs(el.a - 4.17) < 0.1 && Math.abs(el.e - 0.72) < 0.03 && Math.abs(el.i - 63.4) < 1.5 && Math.abs(el.argp - 270) < 5,
  },
];

export default function ElementsSim({ onResult }: SimProps) {
  const [el, setEl] = useState<El>({ a: 2.5, e: 0.3, i: 30, raan: 40, argp: 60, nu: 0 });
  const [hit, setHit] = useState(0);
  const view = useRef({ az: -0.6, el: 0.5, drag: false, lx: 0, ly: 0 });
  const { report, badge } = useResult(onResult);
  const set = (k: keyof El) => (v: number) => setEl((p) => ({ ...p, [k]: v }));

  const rpMin = 1.02;
  const eMax = Math.max(0, Math.min(0.95, 1 - rpMin / el.a));
  const e = Math.min(el.e, eMax);
  const ch = CHALLENGES[Math.min(hit, 2)];
  const ok = ch.check({ ...el, e });

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const v = view.current;
    if (!v.drag) v.az += dt * 0.05;
    const ra = el.a * (1 + e);
    const S = (Math.min(w, h) / 2 / Math.max(ra, 2)) * 0.85;
    const proj = (p: V3): [number, number, number] => {
      const u = -Math.sin(v.az) * p[0] + Math.cos(v.az) * p[1];
      const d = Math.cos(v.az) * p[0] + Math.sin(v.az) * p[1];
      const vv = Math.cos(v.el) * p[2] - Math.sin(v.el) * d;
      return [w / 2 + u * S, h / 2 - vv * S, Math.cos(v.el) * d + Math.sin(v.el) * p[2]];
    };
    const [I, O, W] = [el.i * DEG, el.raan * DEG, el.argp * DEG];
    // Plano ecuatorial
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.beginPath();
    for (let k = 0; k <= 64; k++) {
      const t = (k / 64) * Math.PI * 2;
      const p = proj([Math.cos(t) * ra * 1.1, Math.sin(t) * ra * 1.1, 0]);
      if (k) ctx.lineTo(p[0], p[1]);
      else ctx.moveTo(p[0], p[1]);
    }
    ctx.stroke();
    // Dirección de Aries (X)
    const o = proj([0, 0, 0]);
    const xA = proj([ra * 1.15, 0, 0]);
    ctx.strokeStyle = 'rgba(248,250,252,0.35)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(o[0], o[1]);
    ctx.lineTo(xA[0], xA[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, '♈ X (equinoccio)', xA[0] + 4, xA[1], COLORS.dim, 11);
    const zN = proj([0, 0, ra * 0.9]);
    ctx.strokeStyle = 'rgba(56,189,248,0.4)';
    ctx.beginPath();
    ctx.moveTo(o[0], o[1]);
    ctx.lineTo(zN[0], zN[1]);
    ctx.stroke();
    label(ctx, 'Z (polo norte)', zN[0] + 4, zN[1], COLORS.dim, 11);
    // Tierra
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(o[0], o[1], S, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(147,197,253,0.5)';
    ctx.beginPath();
    for (let k = 0; k <= 48; k++) {
      const t = (k / 48) * Math.PI * 2;
      const p = proj([Math.cos(t), Math.sin(t), 0]);
      if (k) ctx.lineTo(p[0], p[1]);
      else ctx.moveTo(p[0], p[1]);
    }
    ctx.stroke();
    // Línea de nodos
    const nodeDir: V3 = [Math.cos(O), Math.sin(O), 0];
    const n1 = proj([nodeDir[0] * ra * 1.05, nodeDir[1] * ra * 1.05, 0]);
    const n2 = proj([-nodeDir[0] * ra * 1.05, -nodeDir[1] * ra * 1.05, 0]);
    ctx.strokeStyle = 'rgba(167,139,250,0.7)';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(n1[0], n1[1]);
    ctx.lineTo(n2[0], n2[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, '☊ nodo ascendente', n1[0] + 4, n1[1], COLORS.violet, 11);
    // Órbita, coloreando el tramo bajo el ecuador
    const p = el.a * (1 - e * e);
    for (let k = 0; k < 180; k++) {
      const t0 = (k / 180) * Math.PI * 2;
      const t1 = ((k + 1) / 180) * Math.PI * 2;
      const pt = (t: number) => perifocalToInertial([(p / (1 + e * Math.cos(t))) * Math.cos(t), (p / (1 + e * Math.cos(t))) * Math.sin(t), 0], I, O, W);
      const A = pt(t0);
      const B = pt(t1);
      const pa = proj(A);
      const pb = proj(B);
      ctx.strokeStyle = A[2] >= 0 ? COLORS.amber : 'rgba(245,158,11,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pa[0], pa[1]);
      ctx.lineTo(pb[0], pb[1]);
      ctx.stroke();
    }
    // Periapsis
    const pe = proj(perifocalToInertial([el.a * (1 - e), 0, 0], I, O, W));
    ctx.strokeStyle = 'rgba(163,230,53,0.6)';
    ctx.beginPath();
    ctx.moveTo(o[0], o[1]);
    ctx.lineTo(pe[0], pe[1]);
    ctx.stroke();
    label(ctx, 'periapsis', pe[0] + 4, pe[1], COLORS.lime, 11);
    // Satélite
    const rnu = p / (1 + e * Math.cos(el.nu * DEG));
    const sp = proj(perifocalToInertial([rnu * Math.cos(el.nu * DEG), rnu * Math.sin(el.nu * DEG), 0], I, O, W));
    ctx.fillStyle = COLORS.white;
    ctx.beginPath();
    ctx.arc(sp[0], sp[1], 5, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, 'arrastra para girar · trazo tenue = bajo el ecuador', 10, h - 10, COLORS.dim, 11);
  };

  const onPointer = (e: { x: number; y: number; type: string }) => {
    const v = view.current;
    if (e.type === 'down') Object.assign(v, { drag: true, lx: e.x, ly: e.y });
    else if (e.type === 'move' && v.drag) {
      v.az -= (e.x - v.lx) * 0.01;
      v.el = Math.max(-1.5, Math.min(1.5, v.el + (e.y - v.ly) * 0.01));
      v.lx = e.x;
      v.ly = e.y;
    } else if (e.type === 'up') v.drag = false;
  };

  const aKm = el.a * R_EARTH;
  const period = 2 * Math.PI * Math.sqrt(aKm ** 3 / MU_EARTH);
  return (
    <SimShell
      goal={
        <>
          Reto {Math.min(hit + 1, 3)}/3 · <b>{ch.name}</b>: {ch.desc}
        </>
      }
      status={badge}
      side={
        <>
          <Slider label="a semieje mayor" value={el.a} min={1.05} max={8} step={0.01} unit="R⊕" onChange={set('a')} />
          <Slider label="e excentricidad" value={e} min={0} max={0.95} step={0.005} digits={3} onChange={set('e')} />
          <Slider label="i inclinación" value={el.i} min={0} max={180} step={0.5} digits={1} unit="°" onChange={set('i')} />
          <Slider label="Ω RAAN (nodo ascendente)" value={el.raan} min={0} max={360} step={1} digits={0} unit="°" onChange={set('raan')} />
          <Slider label="ω argumento del periapsis" value={el.argp} min={0} max={360} step={1} digits={0} unit="°" onChange={set('argp')} />
          <Slider label="ν anomalía verdadera" value={el.nu} min={0} max={360} step={1} digits={0} unit="°" onChange={set('nu')} />
          <div className="grid grid-cols-2 gap-2">
            <Stat k="Alt. periapsis" v={`${(aKm * (1 - e) - R_EARTH).toFixed(0)} km`} />
            <Stat k="Alt. apoapsis" v={`${(aKm * (1 + e) - R_EARTH).toFixed(0)} km`} />
            <Stat k="Periodo" v={period > 7200 ? `${(period / 3600).toFixed(2)} h` : `${(period / 60).toFixed(1)} min`} />
            <Stat k="Tipo" v={el.i > 90 ? 'retrógrada' : 'prograda'} />
          </div>
          <Btn
            variant="success"
            disabled={!ok || hit >= 3}
            onClick={() => {
              const n = hit + 1;
              setHit(n);
              report({ stars: Math.min(3, n), detail: `${n}/3 órbitas` });
            }}
          >
            {hit >= 3 ? '¡Completado!' : ok ? 'Validar órbita' : 'Aún no coincide'}
          </Btn>
        </>
      }
    >
      <SimCanvas draw={draw} height={460} onPointer={onPointer} />
    </SimShell>
  );
}
