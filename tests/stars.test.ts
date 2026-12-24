import { describe, expect, it } from 'vitest';
import { compileModel } from '../src/engine/compile.ts';
import { FoldSim } from '../src/engine/sim.ts';
import { Kinematics } from '../src/engine/kinematic.ts';
import { loadBases, loadModels } from '../scripts/lib.ts';

// The five-pointed stars: five (or ten) kites from squares, each bent into a roof and set in place
// with `pose`. The angles come from scripts outside the repo, so check here that the pieces fit.
const bases = loadBases();
const build = (id: string) => {
  const script = loadModels().find((m) => m.script.id === id)!.script;
  const m = compileModel(script, bases);
  const sim = new FoldSim(m);
  const kin = new Kinematics(m, sim.meshes, sim.angles as any, sim.meshes.map((_, i) => sim.creaseBorn(i)));
  return { m, sim, P: kin.posAt(m.steps.length - 1, 1) };
};

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function pierces(p: V, q: V, a: V, b: V, c: V, eps = 0.03): boolean {
  const n = cross(sub(b, a), sub(c, a)), L = Math.hypot(...n);
  if (L < 1e-9) return false;
  const dp = dot(sub(p, a), n) / L, dq = dot(sub(q, a), n) / L;
  if (dp * dq >= 0 || Math.abs(dp) < eps || Math.abs(dq) < eps) return false;
  const t = dp / (dp - dq), x: V = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const inside = (u: V, v: V) => dot(cross(sub(v, u), sub(x, u)), n) / L / Math.hypot(...sub(v, u));
  return inside(a, b) > eps && inside(b, c) > eps && inside(c, a) > eps;
}
function crossings({ sim, P }: ReturnType<typeof build>): string[] {
  const tri = (si: number, k: number): V[] => [0, 1, 2].map((j) => { const i = sim.meshes[si].tris[3 * k + j]; return [P[si][3 * i], P[si][3 * i + 1], P[si][3 * i + 2]] as V; });
  const hits: string[] = [];
  for (let a = 0; a < sim.meshes.length; a++) for (let b = 0; b < sim.meshes.length; b++) {
    if (a === b) continue;
    let n = 0;
    for (let i = 0; i < sim.meshes[a].tris.length / 3; i++) {
      const T = tri(a, i);
      for (let j = 0; j < sim.meshes[b].tris.length / 3; j++) {
        const U = tri(b, j);
        for (let e = 0; e < 3; e++) if (pierces(T[e], T[(e + 1) % 3], U[0], U[1], U[2])) n++;
      }
    }
    if (n) hits.push(`${sim.meshes[a].sheet} through ${sim.meshes[b].sheet}`);
  }
  return hits;
}
const zSpan = (P: ArrayLike<number>) => {
  let lo = Infinity, hi = -Infinity;
  for (let i = 2; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
  return [lo, hi];
};

describe('five-pointed stars', () => {
  it('raised star: every point rests on the table and rises to one shared peak', () => {
    const b = build('raised-star');
    expect(b.sim.meshes.length).toBe(5);
    const peaks: number[] = [];
    for (const P of b.P) {
      const [lo, hi] = zSpan(P);
      expect(lo).toBeGreaterThan(-0.05);
      expect(lo).toBeLessThan(0.05);
      peaks.push(hi);
    }
    // 10 cm squares: the peak stands 3.84 cm above the table.
    for (const h of peaks) expect(h).toBeCloseTo(3.841, 1);
  });

  it('raised star: no point passes through another', () => {
    expect(crossings(build('raised-star'))).toEqual([]);
  });

  it('star ornament: stands on its lower tips, and no point passes through another', () => {
    const b = build('star-ornament');
    expect(b.sim.meshes.length).toBe(10);
    const lo = Math.min(...b.P.map((P) => zSpan(P)[0]));
    expect(lo).toBeGreaterThan(-0.05);
    expect(lo).toBeLessThan(0.1);
    expect(crossings(b)).toEqual([]);
  });
});
