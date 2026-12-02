// The carriage (one horse, a cab, a coachman): scale it to the townsfolk and cut the wheels out as two pieces, one per axle,
// that turn about their hubs. Output nodes: body, wheelR (rear axle), wheelF (front axle); each wheel node sits at its hub.
// Usage: node carprep.mjs carriage_lo.glb carriage.glb 8     (hub positions measured on this model: it faces +z, y up)
import { NodeIO } from '@gltf-transform/core';
import { prune, quantize, reorder } from '@gltf-transform/functions';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
const doc = await io.read(process.argv[2]); const root = doc.getRoot();
const prim = root.listMeshes()[0].listPrimitives()[0], pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), n = pos.getCount();
const { data, info } = await sharp(Buffer.from(root.listTextures()[0].getImage())).raw().toBuffer({ resolveWithObject: true });
const S = Number(process.argv[4] || 8), HUB = { wheelR: [.14, -.327, .147], wheelF: [.10, .107, .108] }; // [y, z, radius] before scaling
const yellow = (t) => { const x = Math.min(info.width - 1, Math.max(0, Math.round(t[0] * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.round(t[1] * info.height))), o = (y * info.width + x) * info.channels, r = data[o], g = data[o + 1], b = data[o + 2]; return r > 150 && g > 110 && b < g * .72 && r > b * 1.7; };
const V = [], N = [], T = [], cls = [], v = [0, 0, 0], t = [0, 0];
for (let i = 0; i < n; i++) { pos.getElement(i, v); const raw = [...v]; V.push([v[0] * S, v[1] * S, v[2] * S]); nor.getElement(i, v); N.push([...v]); uv.getElement(i, t); T.push([...t]);
  let c = 'body'; const ax = Math.abs(raw[0]);
  if (ax > .112) for (const [k, [hy, hz, r]] of Object.entries(HUB)) { const d = Math.hypot(raw[1] - hy, raw[2] - hz); if (d < r && (ax > .13 || yellow(t) || d < r * .35)) c = k; } // the wheels stand outside the cab and are painted yellow; the hub is dark
  cls.push(c); }
const idx = prim.getIndices().getArray(), parts = { body: [], wheelR: [], wheelF: [] };
for (let i = 0; i < idx.length; i += 3) { const c = [cls[idx[i]], cls[idx[i + 1]], cls[idx[i + 2]]]; parts[c[0] === c[1] && c[1] === c[2] ? c[0] : 'body'].push(idx[i], idx[i + 1], idx[i + 2]); }
const mat = root.listMaterials()[0], buf = root.listBuffers()[0], scene = root.listScenes()[0];
for (const nd of root.listNodes()) nd.dispose();
for (const [k, tri] of Object.entries(parts)) {
  const used = [...new Set(tri)], map = new Map(used.map((o, j) => [o, j])), pv = k === 'body' ? [0, 0, 0] : [0, HUB[k][0] * S, HUB[k][1] * S];
  const P2 = new Float32Array(used.length * 3), N2 = new Float32Array(used.length * 3), T2 = new Float32Array(used.length * 2);
  used.forEach((o, j) => { P2.set([V[o][0] - pv[0], V[o][1] - pv[1], V[o][2] - pv[2]], j * 3); N2.set(N[o], j * 3); T2.set(T[o], j * 2); });
  const p = doc.createPrimitive().setMaterial(mat).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(tri.map((o) => map.get(o)))).setBuffer(buf))
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P2).setBuffer(buf)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N2).setBuffer(buf)).setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(T2).setBuffer(buf));
  scene.addChild(doc.createNode(k).setTranslation(pv).addChild(doc.createNode(k + 'Mesh').setMesh(doc.createMesh(k).addPrimitive(p))));
  console.log(k, 'tris', tri.length / 3, 'verts', used.length);
}
console.log(JSON.stringify({ scale: S, length: +(1.122 * S).toFixed(2), height: +(.573 * S).toFixed(2), halfWidth: +(.159 * S).toFixed(2), wheelR: HUB.wheelR.map((x) => +(x * S).toFixed(3)), wheelF: HUB.wheelF.map((x) => +(x * S).toFixed(3)) }));
await doc.transform(prune());
doc.createExtension(KHRMeshQuantization).setRequired(true);
await MeshoptEncoder.ready;
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
await io.write(process.argv[3], doc);
