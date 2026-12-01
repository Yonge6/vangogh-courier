// The back wheel took some of the chain (the strands between the sprocket and the chainring run inside its circle), so those
// strands swung round with the wheel like a chain falling off. Move every back-wheel triangle that lies on the chain side
// (x < -0.03) and away from the hub (r > 0.2) into the frame, where it stays still. Usage: node chainfix.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { dequantize, quantize, reorder, prune } from '@gltf-transform/functions';
import { KHRMeshQuantization, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([KHRMeshQuantization, EXTMeshoptCompression]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(process.argv[2]); const root = doc.getRoot();
await doc.transform(dequantize());
const node = (n) => root.listNodes().find((x) => x.getName() === n);
const wb = node('wheelBMesh'), fr = node('frameMesh'), hub = node('wheelB').getTranslation();
const apply = (M, v) => [M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12], M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13], M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14]];
const inv = (M) => { const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = M; const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  const m = [A, -(b * i - c * h), b * f - c * e, 0, B, a * i - c * g, -(a * f - c * d), 0, C, -(a * h - b * g), a * e - b * d, 0].map((v) => v / det); m[12] = -(m[0] * x + m[4] * y + m[8] * z); m[13] = -(m[1] * x + m[5] * y + m[9] * z); m[14] = -(m[2] * x + m[6] * y + m[10] * z); m[15] = 1; return m; };
const pW = wb.getMesh().listPrimitives()[0], pF = fr.getMesh().listPrimitives()[0], Mw = wb.getWorldMatrix(), Mf = inv(fr.getWorldMatrix());
const rotOnly = (M) => [...M.slice(0, 12), 0, 0, 0, 1];
const read = (p) => ({ P: p.getAttribute('POSITION'), N: p.getAttribute('NORMAL'), T: p.getAttribute('TEXCOORD_0'), I: Array.from(p.getIndices().getArray()) });
const W = read(pW), F = read(pF), v = [0, 0, 0], t = [0, 0];
const world = (i) => { W.P.getElement(i, v); return apply(Mw, v); };
const keep = [], move = [];
for (let k = 0; k < W.I.length; k += 3) { const tri = W.I.slice(k, k + 3), ps = tri.map(world);
  const out = ps.every((p) => p[0] < -.03 && Math.hypot(p[1] - hub[1], p[2] - hub[2]) > .2); (out ? move : keep).push(...tri); }
// frame arrays + the moved corners, re-expressed in the frame mesh's space
const fp = Array.from(F.P.getArray()), fn = Array.from(F.N.getArray()), ft = Array.from(F.T.getArray()), fi = [...F.I], map = new Map();
const nW = rotOnly(Mw), nF = rotOnly(Mf);
for (const o of move) { if (!map.has(o)) { map.set(o, fp.length / 3); fp.push(...apply(Mf, world(o))); W.N.getElement(o, v); const n = apply(nF, apply(nW, v)), l = Math.hypot(...n) || 1; fn.push(n[0] / l, n[1] / l, n[2] / l); W.T.getElement(o, t); ft.push(...t); } fi.push(map.get(o)); }
F.P.setArray(new Float32Array(fp)); F.N.setArray(new Float32Array(fn)); F.T.setArray(new Float32Array(ft)); pF.getIndices().setArray(new Uint32Array(fi));
pW.getIndices().setArray(new Uint32Array(keep));
console.log('moved', move.length / 3, 'triangles from the back wheel to the frame; wheel keeps', keep.length / 3);
await doc.transform(prune());
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
await io.write(process.argv[3], doc);
