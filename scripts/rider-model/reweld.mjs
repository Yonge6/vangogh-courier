// After simplifying, most vertices are doubled only because their normals differ. Drop the normals, weld what then matches
// (same position and same texture coordinate), and compute smooth normals again: far fewer vertices to skin on a phone.
import { NodeIO } from '@gltf-transform/core';
import { weld, prune, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
const io = new NodeIO(); const doc = await io.read(process.argv[2]);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('NORMAL', null);
await MeshoptSimplifier.ready;
await doc.transform(weld({}), simplify({ simplifier: MeshoptSimplifier, ratio: Number(process.argv[4] || 1), error: 0.01, lockBorder: false }), prune());
// smooth normals: area-weighted, shared across vertices at the same position so texture seams do not show as creases
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const pos = p.getAttribute('POSITION'), n = pos.getCount(), idx = p.getIndices().getArray(), P = pos.getArray(), key = new Map(), gid = new Int32Array(n); let G = 0;
  for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 20000) + ',' + Math.round(P[i * 3 + 1] * 20000) + ',' + Math.round(P[i * 3 + 2] * 20000); if (!key.has(k)) key.set(k, G++); gid[i] = key.get(k); }
  const acc = new Float32Array(G * 3);
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [idx[i], idx[i + 1], idx[i + 2]]) { const g = gid[q] * 3; acc[g] += nx; acc[g + 1] += ny; acc[g + 2] += nz; } }
  const N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const g = gid[i] * 3, l = Math.hypot(acc[g], acc[g + 1], acc[g + 2]) || 1; N[i * 3] = acc[g] / l; N[i * 3 + 1] = acc[g + 1] / l; N[i * 3 + 2] = acc[g + 2] / l; }
  p.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N).setBuffer(doc.getRoot().listBuffers()[0])); }
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) console.log('verts', p.getAttribute('POSITION').getCount(), 'tris', p.getIndices().getCount() / 3);
await io.write(process.argv[3], doc);
