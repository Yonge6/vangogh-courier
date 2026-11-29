import { NodeIO } from '@gltf-transform/core';
import { quantize, reorder } from '@gltf-transform/functions';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions([KHRMeshQuantization]); const doc = await io.read('web/rider_fw.glb');
const root = doc.getRoot(), prim = root.listMeshes()[0].listPrimitives()[0];
const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0'), n = pos.getCount();
// joints, measured on the model (it faces +z, y up, about 1.13 tall)
const J = { body: [.085, .53, -.12], thighL: [.165, .53, -.12], shinL: [.105, .50, .183], footL: [.045, .152, .125], toeL: [.02, .03, .235], heelL: [.055, .035, .07], thighR: [.005, .53, -.12], shinR: [-.07, .50, .19], footR: [-.085, .25, -.03], toeR: [-.13, .17, .08], heelR: [-.07, .165, -.1] };
const names = ['body', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const tex = root.listTextures()[0]; const { data, info } = await sharp(Buffer.from(tex.getImage())).raw().toBuffer({ resolveWithObject: true });
const texel = (t) => { const x = Math.min(info.width - 1, Math.max(0, Math.round(t[0] * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.round(t[1] * info.height))), o = (y * info.width + x) * info.channels; return [data[o], data[o + 1], data[o + 2]]; };
const isSkin = (t) => { const [r, g, b] = texel(t); return r > 170 && g > 110 && b > 85 && r - b < 110 && r > g; };
const isBlue = (t) => { const x = Math.min(info.width - 1, Math.max(0, Math.round(t[0] * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.round(t[1] * info.height))), o = (y * info.width + x) * info.channels, r = data[o], g = data[o + 1], b = data[o + 2]; return b > r * 1.15 && b > g * 1.1 && b > 60; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const seg = (p, a, b) => { const ab = sub(b, a), t = dot(sub(p, a), ab) / dot(ab, ab), tc = Math.min(1, Math.max(0, t)), q = [a[0] + ab[0] * tc, a[1] + ab[1] * tc, a[2] + ab[2] * tc]; return { t, d: Math.hypot(...sub(p, q)) }; };
const sm = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4), v = [0, 0, 0], t2 = [0, 0]; const count = {}; const RAW = [];
for (let i = 0; i < n; i++) {
  pos.getElement(i, v); uv.getElement(i, t2);
  let w = { body: 1 };
  if (!isBlue(t2) && v[1] < .64 && !(v[1] > .54 && isSkin(t2))) {
    let best = null;
    for (const s of ['L', 'R']) {
      const th = seg(v, J['thigh' + s], J['shin' + s]), sh = seg(v, J['shin' + s], J['foot' + s]), ft0 = seg(v, J['foot' + s], J['toe' + s]), fh = seg(v, J['foot' + s], J['heel' + s]), fs = seg(v, J['heel' + s], J['toe' + s]); const ft = { t: Math.max(ft0.t, .3), d: Math.min(ft0.d, fh.d, fs.d) }; if (ft0.d <= ft.d + 1e-9) ft.t = ft0.t;
      // the foot reaches behind the ankle too (heel), so its capsule is generous; the thigh is cut off above the hip
      const cand = [[th.d / .1, 'th', th], [sh.d / .082, 'sh', sh], [ft.d / .085, 'ft', ft]].filter(([r, k, q]) => r < 1 && (k !== 'th' || q.t > -.25)).sort((a, b) => a[0] - b[0])[0];
      if (cand && (!best || cand[0] < best.r)) best = { r: cand[0], s, k: cand[1], th, sh, ft };
    }
    if (best) { const { s, th, sh, ft } = best; const T = 'thigh' + s, S = 'shin' + s, F = 'foot' + s;
      if (best.k === 'th') { const a = sm(.02, .5, th.t), k = sm(.82, 1.12, th.t) * .5; w = { body: 1 - a, [T]: a * (1 - k), [S]: a * k }; }
      else if (best.k === 'sh') { const k = .5 + sm(-.1, .16, sh.t) * .5, f = sm(.8, 1.1, sh.t) * .5; w = { [T]: (1 - k) * (1 - f), [S]: k * (1 - f), [F]: f }; }
      else { const f = .5 + sm(-.15, .2, ft.t) * .5; w = { [S]: 1 - f, [F]: f }; }
    }
  }
  RAW.push(w);
}
// clean-up over the mesh surface: vertices that share a position act as one; a lone vertex that disagrees with all its neighbours is outvoted; then the weights are relaxed a little so no seam is sharp
const idx = prim.getIndices().getArray(), key = new Map(), gid = new Int32Array(n); let G = 0;
for (let i = 0; i < n; i++) { pos.getElement(i, v); const k = v.map((x) => Math.round(x * 5000)).join(','); if (!key.has(k)) key.set(k, G++); gid[i] = key.get(k); }
const nb = Array.from({ length: G }, () => new Set());
for (let i = 0; i < idx.length; i += 3) { const a = gid[idx[i]], b = gid[idx[i + 1]], c = gid[idx[i + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
let GW = Array.from({ length: G }, () => new Float32Array(names.length)); const cnt = new Float32Array(G);
for (let i = 0; i < n; i++) { for (const [k, x] of Object.entries(RAW[i])) GW[gid[i]][names.indexOf(k)] += x; cnt[gid[i]]++; }
for (let g2 = 0; g2 < G; g2++) for (let k = 0; k < names.length; k++) GW[g2][k] /= cnt[g2];
const legOf = (w) => { const L = w[1] + w[2] + w[3], R = w[4] + w[5] + w[6], Bd = w[0]; return Bd >= L && Bd >= R ? 0 : L >= R ? 1 : 2; };
{ // small separate pieces (a button, a strap end) move as a whole with whatever most of them belongs to; if that is the coat, wholly with the body
  const comp = new Int32Array(G).fill(-1); let C = 0; for (let g0 = 0; g0 < G; g0++) { if (comp[g0] >= 0) continue; const st = [g0]; comp[g0] = C; while (st.length) { const a = st.pop(); for (const o of nb[a]) if (comp[o] < 0) { comp[o] = C; st.push(o); } } C++; }
  const size = new Int32Array(C), body = new Float32Array(C), cy = new Float32Array(C); for (let i = 0; i < n; i++) { pos.getElement(i, v); cy[comp[gid[i]]] += v[1]; } const per = new Int32Array(C); for (let i = 0; i < n; i++) per[comp[gid[i]]]++; for (let g0 = 0; g0 < G; g0++) { size[comp[g0]]++; body[comp[g0]] += GW[g0][0]; }
  let fixed = 0; for (let g0 = 0; g0 < G; g0++) { const c = comp[g0]; if (size[c] < 400 && (body[c] / size[c] > .35 || cy[c] / per[c] > .4)) { GW[g0].fill(0); GW[g0][0] = 1; fixed++; } } console.log('components', C, 'vertices returned to the body', fixed); }
for (let pass = 0; pass < 3; pass++) { const side = GW.map(legOf), next = GW.map((w) => Float32Array.from(w));
  for (let g2 = 0; g2 < G; g2++) { const votes = [0, 0, 0]; for (const o of nb[g2]) votes[side[o]]++; const tot = votes[0] + votes[1] + votes[2]; if (!tot) continue; const win = votes.indexOf(Math.max(...votes));
    if (win !== side[g2] && votes[win] >= tot * .75) { next[g2].fill(0); let m = 0; for (const o of nb[g2]) if (side[o] === win) { for (let k = 0; k < names.length; k++) next[g2][k] += GW[o][k]; m++; } for (let k = 0; k < names.length; k++) next[g2][k] /= m; } }
  GW = next; }
for (let pass = 0; pass < 2; pass++) { const next = GW.map((w) => Float32Array.from(w)); for (let g2 = 0; g2 < G; g2++) { if (!nb[g2].size) continue; const acc = new Float32Array(names.length); for (const o of nb[g2]) for (let k = 0; k < names.length; k++) acc[k] += GW[o][k] / nb[g2].size; for (let k = 0; k < names.length; k++) next[g2][k] = GW[g2][k] * .5 + acc[k] * .5; } GW = next; }
for (let i = 0; i < n; i++) { const w = GW[gid[i]];
  const e = [...w].map((x, k) => [k, x]).filter(([, x]) => x > .01).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = e.reduce((a, [, x]) => a + x, 0);
  e.forEach(([k, x], j) => { joints[i * 4 + j] = k; weights[i * 4 + j] = x / tot; }); count[names[e[0][0]]] = (count[names[e[0][0]]] || 0) + 1;
}
console.log(count);
{ // where the coat hem was fused to a trouser leg the two must part, or the hem is dragged down with the knee: drop those bridging triangles
  const legW = new Float32Array(n), blue = new Uint8Array(n); for (let i = 0; i < n; i++) { const w = GW[gid[i]]; legW[i] = 1 - w[0]; uv.getElement(i, t2); pos.getElement(i, v); blue[i] = isBlue(t2) && v[1] > .44 ? 1 : 0; }
  const keep = []; let cut = 0; for (let i = 0; i < idx.length; i += 3) { const t = [idx[i], idx[i + 1], idx[i + 2]], lo = Math.min(...t.map((k) => legW[k])), hi = Math.max(...t.map((k) => legW[k])), anyBlue = t.some((k) => blue[k]);
    if (anyBlue && hi - lo > .3) { cut++; continue; } keep.push(...t); }
  // coat vertices never follow a leg
  for (let i = 0; i < n; i++) if (blue[i]) { joints.fill(0, i * 4, i * 4 + 4); weights.set([1, 0, 0, 0], i * 4); }
  // crumbs left hanging by the cut (a few triangles joined to nothing) are removed
  const par = new Int32Array(G).map((_, k) => k), find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let i = 0; i < keep.length; i += 3) { const a = find(gid[keep[i]]), b = find(gid[keep[i + 1]]), c = find(gid[keep[i + 2]]); par[b] = a; par[find(c)] = a; }
  const sz = new Int32Array(G); for (let g0 = 0; g0 < G; g0++) sz[find(g0)]++;
  const keep2 = []; let crumbs = 0; for (let i = 0; i < keep.length; i += 3) { if (sz[find(gid[keep[i]])] < 120) { crumbs++; continue; } keep2.push(keep[i], keep[i + 1], keep[i + 2]); }
  { // a chip of the hem that only showed once the thigh moved from under it: anything still riding with the body in the middle of a thigh, yet not coat-coloured
    const odd = new Uint8Array(n); for (let i = 0; i < n; i++) { if (blue[i] || legW[i] > .1) continue; pos.getElement(i, v); if (v[1] > .6) continue; for (const s2 of ['L', 'R']) { const th = seg(v, J['thigh' + s2], J['shin' + s2]); if (th.d < .1 && th.t > .4) odd[i] = 1; } }
    let chips = 0; for (let i = keep2.length - 3; i >= 0; i -= 3) if (odd[keep2[i]] || odd[keep2[i + 1]] || odd[keep2[i + 2]]) { keep2.splice(i, 3); chips++; } console.log('chip triangles removed', chips); }
  prim.getIndices().setArray(new Uint32Array(keep2)); console.log('bridging triangles cut', cut, 'crumb triangles removed', crumbs); }
const buf = root.listBuffers()[0];
prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(joints).setBuffer(buf)).setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(weights).setBuffer(buf));
// skeleton: translation-only joints, so the inverse bind matrices are plain offsets
const scene = root.listScenes()[0], meshNode = root.listNodes().find((x) => x.getMesh());
const mk = (name, parentPos) => doc.createNode(name).setTranslation(sub(J[name], parentPos));
const body = mk('body', [0, 0, 0]); scene.addChild(body);
for (const s of ['L', 'R']) { const th = mk('thigh' + s, J.body), sh = mk('shin' + s, J['thigh' + s]), ft = mk('foot' + s, J['shin' + s]); body.addChild(th); th.addChild(sh); sh.addChild(ft); }
const skin = doc.createSkin('rider'); const ibm = new Float32Array(names.length * 16);
names.forEach((nm, k) => { skin.addJoint(root.listNodes().find((x) => x.getName() === nm)); ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -J[nm][0], -J[nm][1], -J[nm][2], 1], k * 16); });
skin.setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buf)).setSkeleton(body);
meshNode.setSkin(skin).setName('riderMesh');
doc.createExtension(KHRMeshQuantization).setRequired(true);
await MeshoptEncoder.ready;
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8 }));
await io.write('web/rider_skin.glb', doc);
