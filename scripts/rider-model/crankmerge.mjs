// When the bicycle was cut apart, most of the crankset stayed in the frame: the lower half of the chainring, one crank arm
// and its pedal never turned while the rest of the crankset did, so the pedals looked frozen under his feet. Move every frame
// triangle round the bottom bracket (r < 0.34) that is painted gold, not frame red, into the crank, where it turns with the
// cranks. The chain strands leaving the chainring towards the back wheel (chain side, behind it, r > 0.18) stay in the frame.
// Usage: node crankmerge.mjs in.glb out.glb (same packages as chainfix.mjs, plus sharp)
import { NodeIO } from '@gltf-transform/core';
import { dequantize, quantize, reorder, prune } from '@gltf-transform/functions';
import { KHRMeshQuantization, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([KHRMeshQuantization, EXTMeshoptCompression]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(process.argv[2]); const root = doc.getRoot();
await doc.transform(dequantize());
const node = (n) => root.listNodes().find((x) => x.getName() === n);
const fr = node('frameMesh'), cr = node('crankMesh'), bb = node('crank').getTranslation();
const apply = (M, v) => [M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12], M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13], M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14]];
const inv = (M) => { const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = M; const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  const m = [A, -(b * i - c * h), b * f - c * e, 0, B, a * i - c * g, -(a * f - c * d), 0, C, -(a * h - b * g), a * e - b * d, 0].map((v) => v / det); m[12] = -(m[0] * x + m[4] * y + m[8] * z); m[13] = -(m[1] * x + m[5] * y + m[9] * z); m[14] = -(m[2] * x + m[6] * y + m[10] * z); m[15] = 1; return m; };
const rotOnly = (M) => [...M.slice(0, 12), 0, 0, 0, 1];
const pF = fr.getMesh().listPrimitives()[0], pC = cr.getMesh().listPrimitives()[0], Mf = fr.getWorldMatrix(), Mc = inv(cr.getWorldMatrix());
const img = pF.getMaterial().getBaseColorTexture().getImage();
const { data: px, info } = await sharp(Buffer.from(img)).raw().toBuffer({ resolveWithObject: true });
const colour = (u, v) => { const x = Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.floor(v * info.height))), o = (y * info.width + x) * info.channels; return [px[o], px[o + 1], px[o + 2]]; };
const red = ([r, g, b]) => r > 90 && r > g * 1.7 && r > b * 1.7;
const read = (p) => ({ P: p.getAttribute('POSITION'), N: p.getAttribute('NORMAL'), T: p.getAttribute('TEXCOORD_0'), I: Array.from(p.getIndices().getArray()) });
const F = read(pF), C = read(pC), v = [0, 0, 0], t = [0, 0];
const world = (i) => { F.P.getElement(i, v); return apply(Mf, v); };
const keep = [], move = [];
for (let k = 0; k < F.I.length; k += 3) { const tri = F.I.slice(k, k + 3), ps = tri.map(world), rs = ps.map((q) => Math.hypot(q[1] - bb[1], q[2] - bb[2]));
  let go = rs.every((r) => r < .34);
  if (go && ps.every((q, n) => q[0] < 0 && q[2] < -.04 && rs[n] > .18)) go = false; // chain strands heading back
  const pedal = ps.every((q, n) => Math.abs(q[0] - bb[0]) > .15 && rs[n] < .4); // out at the pedals nothing belongs to the frame, whatever its colour
  if (go && !pedal) { const uv = [0, 0]; for (const i of tri) { F.T.getElement(i, t); uv[0] += t[0] / 3; uv[1] += t[1] / 3; } if (red(colour(uv[0], uv[1]))) go = false; }
  if (pedal) go = true;
  (go ? move : keep).push(...tri); }
const cp = Array.from(C.P.getArray()), cn = Array.from(C.N.getArray()), ct = Array.from(C.T.getArray()), ci = [...C.I], map = new Map();
const nF = rotOnly(Mf), nC = rotOnly(Mc);
for (const o of move) { if (!map.has(o)) { map.set(o, cp.length / 3); cp.push(...apply(Mc, world(o))); F.N.getElement(o, v); const n = apply(nC, apply(nF, v)), l = Math.hypot(...n) || 1; cn.push(n[0] / l, n[1] / l, n[2] / l); F.T.getElement(o, t); ct.push(...t); } ci.push(map.get(o)); }
C.P.setArray(new Float32Array(cp)); C.N.setArray(new Float32Array(cn)); C.T.setArray(new Float32Array(ct)); pC.getIndices().setArray(new Uint32Array(ci));
pF.getIndices().setArray(new Uint32Array(keep));
console.log('moved', move.length / 3, 'crankset triangles from the frame to the crank; frame keeps', keep.length / 3, '; crank now', ci.length / 3);
await doc.transform(prune());
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
await io.write(process.argv[3], doc);
