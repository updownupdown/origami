// Dev helper: compiles one model script and writes its served files, so the dev site shows it
// without compiling every model. The search index is not rebuilt: run `npm run compile` for that.
// node --experimental-strip-types scripts/compile-one.ts models/animals/crane.yaml
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { compileModel } from '../src/engine/compile.ts';
import { FoldSim } from '../src/engine/sim.ts';
import { Kinematics } from '../src/engine/kinematic.ts';
import { toFold } from '../src/engine/fold-format.ts';
import { finalSvg } from '../src/engine/svg.ts';
import { ROOT, loadBases } from './lib.ts';

const file = path.resolve(process.argv[2]);
const m = compileModel(parse(fs.readFileSync(file, 'utf8')), loadBases());
const sim = new FoldSim(m);
const kin = new Kinematics(m, sim.meshes, sim.angles, sim.meshes.map((_, i) => sim.creaseBorn(i)));
const out = (p: string) => path.join(ROOT, p);
fs.writeFileSync(out(`public/models/${m.id}.json`), JSON.stringify({ ...m, kin: kin.record() }));
fs.writeFileSync(out(`public/fold/${m.id}.fold`), JSON.stringify(toFold(m)));
fs.copyFileSync(file, out(`public/src/${m.id}.yaml`));
fs.writeFileSync(out(`public/thumbs/${m.id}.svg`), finalSvg(m, { width: 400, height: 400, padding: 0.12 }));
console.log(`Compiled ${m.id}: ${m.steps.length} steps.`);
