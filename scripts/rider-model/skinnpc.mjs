// Townsfolk: a low-poly A-pose model (Hunyuan low-poly + texture) gets the same skeleton as the walking Vincent — hips, two legs
// (thigh, shin, foot) and two arms (upper, fore). A long skirt has no legs: pass "legs": false and only the arms are rigged.
// Usage: node skinnpc.mjs in.glb out.glb '<json: {J:{...joints}, leg:[y0,y1], knee:[y0,y1], ank:[y0,y1], legs:true, cx:0, tex:1024}>'
import { NodeIO } from '@gltf-transform/core';
import { quantize, reorder, textureCompress, prune } from '@gltf-transform/functions';
import sharp from 'sharp';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
const io = new NodeIO().registerExtensions([KHRMeshQuantization]); const doc = await io.read(process.argv[2]);
const root = doc.getRoot(), prim = root.listMeshes()[0].listPrimitives()[0];
const pos = prim.getAttribute('POSITION'), n = pos.getCount(), v = [0, 0, 0];
const CFG = JSON.parse(process.argv[4]); const CX = CFG.cx || 0; for (let i = 0; i < n; i++) { pos.getElement(i, v); pos.setElement(i, [v[0] - CX, v[1], v[2]]); } // centre him
const J = CFG.J, LEGS = CFG.legs !== false;
{ const mat = root.listMaterials()[0]; mat.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(1); }
const names = LEGS ? ['body', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'armL', 'foreL', 'armR', 'foreR'] : ['body', 'armL', 'foreL', 'armR', 'foreR'];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const seg = (p, a, b) => { const ab = sub(b, a), t = dot(sub(p, a), ab) / dot(ab, ab), tc = Math.min(1, Math.max(0, t)), q = [a[0] + ab[0] * tc, a[1] + ab[1] * tc, a[2] + ab[2] * tc]; return { t, d: Math.hypot(...sub(p, q)) }; };
const sm = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const RAW = [];
for (let i = 0; i < n; i++) { pos.getElement(i, v); let w = { body: 1 };
  if (LEGS && v[1] < CFG.leg[1] && Math.abs(v[0]) < .2) { // a leg (the hands hang lower than the hips, but far out to the side)
    const s = v[0] >= 0 ? 'L' : 'R', T = 'thigh' + s, S = 'shin' + s, F = 'foot' + s, y = v[1];
    const leg = 1 - sm(CFG.leg[0], CFG.leg[1], y), knee = 1 - sm(CFG.knee[0], CFG.knee[1], y), ank = 1 - sm(CFG.ank[0], CFG.ank[1], y);
    w = { body: 1 - leg, [T]: leg * (1 - knee), [S]: leg * knee * (1 - ank), [F]: leg * knee * ank };
  } else { // an arm: close to the line from shoulder to hand, and outside the trunk
    for (const s of ['L', 'R']) { const sx = s === 'L' ? 1 : -1, a = seg(v, J['arm' + s], J['hand' + s]);
      const out = v[0] * sx; // how far to this side
      if ((a.d < .075 || (a.t > .8 && a.d < .16 && out > .2)) && a.t > .0 && out > (CFG.armOut ?? .13) + Math.max(0, v[1] - .72) * .25 && v[1] > J['hand' + s][1] - .09) { /* nothing far below the hand is arm: a wide skirt passes close to the fingers */ /* the hand and its spread fingers reach past the wrist: all of it is forearm */ const arm = sm(.0, .22, a.t), el = sm(.42, .58, a.t); w = { body: 1 - arm, ['arm' + s]: arm * (1 - el), ['fore' + s]: arm * el }; }
    }
  }
  RAW.push(w); }
// weld by position, then relax the weights twice so no seam is sharp
const idx = prim.getIndices().getArray(), key = new Map(), gid = new Int32Array(n); let G = 0;
for (let i = 0; i < n; i++) { pos.getElement(i, v); const k = v.map((x) => Math.round(x * 5000)).join(','); if (!key.has(k)) key.set(k, G++); gid[i] = key.get(k); }
const nb = Array.from({ length: G }, () => new Set());
for (let i = 0; i < idx.length; i += 3) { const a = gid[idx[i]], b = gid[idx[i + 1]], c = gid[idx[i + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
let GW = Array.from({ length: G }, () => new Float32Array(names.length)); const cnt = new Float32Array(G);
for (let i = 0; i < n; i++) { for (const [k, x] of Object.entries(RAW[i])) GW[gid[i]][names.indexOf(k)] += x; cnt[gid[i]]++; }
for (let g = 0; g < G; g++) for (let k = 0; k < names.length; k++) GW[g][k] /= cnt[g];
{ // small loose pieces (buttons, strap ends, brushes) move whole with whatever most of them belongs to
  const comp = new Int32Array(G).fill(-1); let C = 0; for (let g0 = 0; g0 < G; g0++) { if (comp[g0] >= 0) continue; const st = [g0]; comp[g0] = C; while (st.length) { const a = st.pop(); for (const o of nb[a]) if (comp[o] < 0) { comp[o] = C; st.push(o); } } C++; }
  const size = new Int32Array(C), acc = Array.from({ length: C }, () => new Float32Array(names.length)); for (let g0 = 0; g0 < G; g0++) { size[comp[g0]]++; for (let k = 0; k < names.length; k++) acc[comp[g0]][k] += GW[g0][k]; }
  let fixed = 0; for (let g0 = 0; g0 < G; g0++) { const c = comp[g0]; if (size[c] < 60) { const win = acc[c].indexOf(Math.max(...acc[c])); GW[g0].fill(0); GW[g0][win] = 1; fixed++; } } console.log('components', C, 'loose vertices made rigid', fixed); }
for (let pass = 0; pass < 2; pass++) { const next = GW.map((w) => Float32Array.from(w)); for (let g = 0; g < G; g++) { if (!nb[g].size) continue; const acc = new Float32Array(names.length); for (const o of nb[g]) for (let k = 0; k < names.length; k++) acc[k] += GW[o][k] / nb[g].size; for (let k = 0; k < names.length; k++) next[g][k] = GW[g][k] * .5 + acc[k] * .5; } GW = next; }
const joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4), count = {};
for (let i = 0; i < n; i++) { const w = GW[gid[i]], e = [...w].map((x, k) => [k, x]).filter(([, x]) => x > .01).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = e.reduce((a, [, x]) => a + x, 0);
  e.forEach(([k, x], j) => { joints[i * 4 + j] = k; weights[i * 4 + j] = x / tot; }); count[names[e[0][0]]] = (count[names[e[0][0]]] || 0) + 1; }
console.log(count);
const buf = root.listBuffers()[0];
prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(joints).setBuffer(buf)).setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(weights).setBuffer(buf));
const scene = root.listScenes()[0], meshNode = root.listNodes().find((x) => x.getMesh());
const mk = (name, parentPos) => doc.createNode(name).setTranslation(sub(J[name], parentPos));
const body = mk('body', [0, 0, 0]); scene.addChild(body);
for (const s of ['L', 'R']) { if (LEGS) { const th = mk('thigh' + s, J.body), sh = mk('shin' + s, J['thigh' + s]), ft = mk('foot' + s, J['shin' + s]); body.addChild(th); th.addChild(sh); sh.addChild(ft); }
  const ar = mk('arm' + s, J.body), fo = mk('fore' + s, J['arm' + s]); body.addChild(ar); ar.addChild(fo); }
const skin = doc.createSkin('npc'); const ibm = new Float32Array(names.length * 16);
names.forEach((nm, k) => { skin.addJoint(root.listNodes().find((x) => x.getName() === nm)); ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -J[nm][0], -J[nm][1], -J[nm][2], 1], k * 16); });
skin.setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buf)).setSkeleton(body);
meshNode.setSkin(skin).setName('npcMesh');
await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [CFG.tex || 1024, CFG.tex || 1024], quality: 84 }));
doc.createExtension(KHRMeshQuantization).setRequired(true);
await MeshoptEncoder.ready;
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8 }));
await io.write(process.argv[3], doc);
