// The horse in front of the carriage was one rigid piece with the cab, so it slid down the street. This cuts its four legs
// out of the body as separate nodes (legHL, legHR = hind left/right, legFL, legFR = fore), each placed at its hip/shoulder
// so the game can swing them in a trot. Reads the finished carriage.glb (body, wheelR, wheelF) and writes it back with the legs.
// Usage: node horselegs.mjs carriage.glb carriage-out.glb      (the model faces +z, y up, x = left/right)
import { NodeIO } from '@gltf-transform/core';
import { dequantize, prune, quantize, reorder } from '@gltf-transform/functions';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
const doc = await io.read(process.argv[2]); const root = doc.getRoot();
await doc.transform(dequantize());
if (root.listNodes().some((n) => n.getName() === 'legHL')) throw new Error('this carriage already has its legs cut out: run on the output of carprep.mjs (carriage-wheels.glb), not on assets/models/carriage.glb');
const bodyNode = root.listNodes().find((n) => n.getName() === 'bodyMesh');
const wm = bodyNode.getWorldMatrix(), prim = bodyNode.getMesh().listPrimitives()[0];
const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), n = pos.getCount();
const W = (v) => [wm[0] * v[0] + wm[4] * v[1] + wm[8] * v[2] + wm[12], wm[1] * v[0] + wm[5] * v[1] + wm[9] * v[2] + wm[13], wm[2] * v[0] + wm[6] * v[1] + wm[10] * v[2] + wm[14]];
const TOP = 1.42; // the belly: below this, in each box, is leg
const BOX = { legHL: { x: [.05, .6], z: [1.5, 2.45] }, legHR: { x: [-.6, -.05], z: [1.5, 2.45] }, legFL: { x: [.05, .6], z: [3.25, 4.35] }, legFR: { x: [-.6, -.05], z: [3.25, 4.35] } };
const V = [], N = [], T = [], cls = [], v = [0, 0, 0], t = [0, 0];
for (let i = 0; i < n; i++) { pos.getElement(i, v); const w = W(v); V.push(w); nor.getElement(i, v); N.push([...v]); uv.getElement(i, t); T.push([...t]);
  let c = 'body'; if (w[1] < TOP) for (const [k, b] of Object.entries(BOX)) if (w[0] > b.x[0] && w[0] < b.x[1] && w[2] > b.z[0] && w[2] < b.z[1]) c = k; cls.push(c); }
const idx = prim.getIndices().getArray(), parts = { body: [], legHL: [], legHR: [], legFL: [], legFR: [] };
for (let i = 0; i < idx.length; i += 3) { const c = [cls[idx[i]], cls[idx[i + 1]], cls[idx[i + 2]]]; parts[c[0] === c[1] && c[1] === c[2] ? c[0] : 'body'].push(idx[i], idx[i + 1], idx[i + 2]); }
const mat = prim.getMaterial(), buf = root.listBuffers()[0], scene = root.listScenes()[0];
bodyNode.getParentNode()?.removeChild(bodyNode); scene.removeChild(bodyNode); bodyNode.dispose();
for (const nd of root.listNodes()) if (nd.getName() === 'body') nd.dispose();
const out = {};
for (const [k, tri] of Object.entries(parts)) {
  const used = [...new Set(tri)], map = new Map(used.map((o, j) => [o, j]));
  let pv = [0, 0, 0];
  if (k !== 'body') { const top = used.filter((o) => V[o][1] > TOP - .12); const m = (a) => top.reduce((s, o) => s + V[o][a], 0) / (top.length || 1); pv = [m(0), TOP + .08, m(2)]; } // the hip sits just inside the belly, so the cut hides while it swings
  const P2 = new Float32Array(used.length * 3), N2 = new Float32Array(used.length * 3), T2 = new Float32Array(used.length * 2);
  used.forEach((o, j) => { P2.set([V[o][0] - pv[0], V[o][1] - pv[1], V[o][2] - pv[2]], j * 3); N2.set(N[o], j * 3); T2.set(T[o], j * 2); });
  const p = doc.createPrimitive().setMaterial(mat).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(tri.map((o) => map.get(o)))).setBuffer(buf))
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P2).setBuffer(buf)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N2).setBuffer(buf)).setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(T2).setBuffer(buf));
  scene.addChild(doc.createNode(k).setTranslation(pv).addChild(doc.createNode(k + 'Mesh').setMesh(doc.createMesh(k).addPrimitive(p))));
  out[k] = { tris: tri.length / 3, pivot: pv.map((x) => +x.toFixed(3)) };
}
console.log(JSON.stringify(out));
await doc.transform(prune());
doc.createExtension(KHRMeshQuantization).setRequired(true);
await MeshoptEncoder.ready;
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
await io.write(process.argv[3], doc);
