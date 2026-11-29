import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO(); const doc = await io.read('rider_lo.glb');
const A = [0.059, 0.617, 0.33], B = [0.249, 0.62, 0.041];
const lx = B[0] - A[0], lz = B[2] - A[2]; let fx = -lz, fz = lx; const fl = Math.hypot(fx, fz); fx /= fl; fz /= fl; // forward, perpendicular to the line between the fists
const yaw = -Math.atan2(fx, fz), c = Math.cos(yaw), s = Math.sin(yaw);
const rot = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
const cx = (rot(A)[0] + rot(B)[0]) / 2;
console.log('yaw deg', yaw * 180 / Math.PI, 'centre x', cx, 'fists', rot(A), rot(B));
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), v = [0, 0, 0];
  for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); const r = rot(v); pos.setElement(i, [r[0] - cx, r[1], r[2]]); if (nor) { nor.getElement(i, v); nor.setElement(i, rot(v)); } }
}
await io.write('web/rider_fw.glb', doc);
