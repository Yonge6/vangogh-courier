// The bicycle: turn it to face +z, scale it to the rider's legs, and cut the two wheels and the crankset out as separate
// pieces that turn about their own axles. Output nodes: frame, wheelB, wheelF, crank (each crank/wheel node sits at its axle).
import { NodeIO } from '@gltf-transform/core';
import { prune, quantize, reorder } from '@gltf-transform/functions';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
const doc = await io.read(process.argv[2]); const root = doc.getRoot();
const prim = root.listMeshes()[0].listPrimitives()[0], pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), n = pos.getCount();
const { data, info } = await sharp(Buffer.from(root.listTextures()[0].getImage())).raw().toBuffer({ resolveWithObject: true });
// measured on the raw model (x forward, y up, z sideways)
const RAW = { wheelB: [-.3744, .2331], wheelF: [.2823, .2308], rTyre: .233, bb: [-.068, .218], pedalRZ: [-.026, .122] /* the +z pedal */ };
const S = Number(process.argv[4] || 2.36);
const toG = ([x, y, z]) => [-z * S, y * S, (x - RAW.bb[0]) * S]; // game space: x right, y up, z forward; bottom bracket over the origin
const red = (r, g, b) => r > 90 && r > g * 1.6 && r > b * 1.6;
const V = [], N = [], T = [], RED = [], v = [0, 0, 0], t = [0, 0];
for (let i = 0; i < n; i++) { pos.getElement(i, v); V.push(toG(v)); nor.getElement(i, v); N.push([-v[2], v[1], v[0]]); uv.getElement(i, t); T.push([...t]);
  const x = Math.min(info.width - 1, Math.round(t[0] * info.width)), y = Math.min(info.height - 1, Math.round(t[1] * info.height)), o = (y * info.width + x) * info.channels; RED.push(red(data[o], data[o + 1], data[o + 2])); }
const G = (p) => toG([p[0], p[1], 0]);
const hubB = G(RAW.wheelB), hubF = G(RAW.wheelF), bb = G(RAW.bb), Ro = RAW.rTyre * S + .02;
const chainDir = [hubB[1] - bb[1], hubB[2] - bb[2]], chainAng = Math.atan2(chainDir[0], chainDir[1]);
const cls = V.map((p, i) => {
  const dB = Math.hypot(p[1] - hubB[1], p[2] - hubB[2]), dF = Math.hypot(p[1] - hubF[1], p[2] - hubF[2]), dC = Math.hypot(p[1] - bb[1], p[2] - bb[2]);
  if (dC < .3 && Math.abs(p[0]) > .042 && !RED[i] && (dC < .13 || Math.abs(p[0]) > .1)) return 'crank'; // beyond the chainring only the arms and pedals, which stand further out than the chain              // crank arms, pedals and chainring sit outboard of the frame tubes
  if (RED[i]) return 'frame';
  if (dF < Ro && Math.abs(p[0]) < .16) return 'wheelF';
  if (dB < Ro && Math.abs(p[0]) < .16) { // the chain runs into the back wheel's circle on the right: it stays with the frame
    const a = Math.atan2(bb[1] - p[1], bb[2] - p[2]) - Math.atan2(bb[1] - hubB[1], bb[2] - hubB[2]);
    if (p[0] < -.035 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .2 && dB > .06) return 'frame';
    return 'wheelB'; }
  return 'frame';
});
const idx = prim.getIndices().getArray(), parts = { frame: [], wheelB: [], wheelF: [], crank: [] };
// a triangle goes where most of its corners are (ties: frame); then any frame triangle lying wholly inside a wheel's tyre circle and not red joins that wheel
const inDisc = (p, hub) => Math.hypot(p[1] - hub[1], p[2] - hub[2]) < Ro + .03 && Math.abs(p[0]) < .16;
for (let i = 0; i < idx.length; i += 3) { const t3 = [idx[i], idx[i + 1], idx[i + 2]], c = t3.map((o) => cls[o]), cnt = {}; for (const x of c) cnt[x] = (cnt[x] || 0) + 1;
  let k = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]; k = k[1] >= 2 ? k[0] : 'frame';
  if (k === 'crank' && cnt.crank < 3) k = 'frame'; // the crank only takes triangles wholly its own: long strips of chain must not swing round with it
  if (k === 'frame' && !t3.some((o) => RED[o])) { if (t3.every((o) => inDisc(V[o], hubF))) k = 'wheelF'; else if (t3.every((o) => inDisc(V[o], hubB)) && !t3.some((o) => V[o][0] < -.035 && Math.hypot(V[o][1] - hubB[1], V[o][2] - hubB[2]) > .06 && cls[o] === 'frame')) k = 'wheelB'; }
  parts[k].push(...t3); }
const pivots = { frame: [0, 0, 0], wheelB: hubB, wheelF: hubF, crank: bb };
const mat = root.listMaterials()[0], buf = root.listBuffers()[0], scene = root.listScenes()[0];
for (const nd of root.listNodes()) nd.dispose();
for (const [k, tri] of Object.entries(parts)) {
  const used = [...new Set(tri)], map = new Map(used.map((o, j) => [o, j])), pv = pivots[k];
  const P2 = new Float32Array(used.length * 3), N2 = new Float32Array(used.length * 3), T2 = new Float32Array(used.length * 2);
  used.forEach((o, j) => { P2.set([V[o][0] - pv[0], V[o][1] - pv[1], V[o][2] - pv[2]], j * 3); N2.set(N[o], j * 3); T2.set(T[o], j * 2); });
  const p = doc.createPrimitive().setMaterial(mat).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(tri.map((o) => map.get(o)))).setBuffer(buf))
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P2).setBuffer(buf)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N2).setBuffer(buf)).setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(T2).setBuffer(buf));
  // the named node is a bare pivot at the axle; the mesh hangs under it, so compression may shift the mesh node without moving the axle
  scene.addChild(doc.createNode(k).setTranslation(pv).addChild(doc.createNode(k + 'Mesh').setMesh(doc.createMesh(k).addPrimitive(p))));
  console.log(k, 'tris', tri.length / 3, 'verts', used.length);
}
const pedalR = toG([RAW.pedalRZ[0], RAW.pedalRZ[1], .095]), rel = [pedalR[1] - bb[1], pedalR[2] - bb[2]];
console.log(JSON.stringify({ scale: S, bb: bb.map((x) => +x.toFixed(3)), crank: +Math.hypot(...rel).toFixed(3), pedalX: +Math.abs(pedalR[0]).toFixed(3), rightPedalAngle: +Math.atan2(rel[0], rel[1]).toFixed(3), hubB: hubB.map((x) => +x.toFixed(3)), hubF: hubF.map((x) => +x.toFixed(3)), wheelR: +(RAW.rTyre * S).toFixed(3),
  saddle: toG([-.193, .633, 0]).map((x) => +x.toFixed(3)), grips: [toG([.13, .67, .17]), toG([.13, .67, -.17])].map((g) => g.map((x) => +x.toFixed(3))), basket: toG([.3, .7, 0]).map((x) => +x.toFixed(3)) }));
await doc.transform(prune());
doc.createExtension(KHRMeshQuantization).setRequired(true);
await MeshoptEncoder.ready;
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
await io.write(process.argv[3], doc);
