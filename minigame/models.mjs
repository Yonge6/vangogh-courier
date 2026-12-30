import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const componentSize = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const vectorSize = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const matrixSize = { MAT2: 2, MAT3: 3, MAT4: 4 };
const align4 = length => Math.ceil(length / 4) * 4;

function readGlb(file) {
  assert(file.length >= 28 && file.toString('ascii', 0, 4) === 'glTF', 'Invalid GLB header');
  assert(file.readUInt32LE(4) === 2 && file.readUInt32LE(8) === file.length, 'Invalid GLB version or length');

  let offset = 12;
  function readChunk(type) {
    assert(offset + 8 <= file.length, `Missing GLB ${type} chunk`);
    const length = file.readUInt32LE(offset);
    assert(file.toString('ascii', offset + 4, offset + 8) === type, `Expected GLB ${type} chunk`);
    offset += 8;
    assert(length > 0 && length % 4 === 0 && offset + length <= file.length, `Invalid GLB ${type} chunk length`);
    const chunk = file.subarray(offset, offset + length);
    offset += length;
    return chunk;
  }

  const model = JSON.parse(readChunk('JSON').toString('utf8'));
  const binary = readChunk('BIN\0');
  assert(offset === file.length, 'Unexpected GLB chunk');
  assert(model.asset?.version === '2.0' && model.buffers?.length === 1, 'Expected one glTF 2.0 buffer');
  const [{ byteLength, uri }] = model.buffers;
  assert(uri === undefined && Number.isSafeInteger(byteLength) && byteLength > 0 && align4(byteLength) === binary.length,
    'Invalid embedded GLB buffer');
  assert([...(model.extensionsUsed ?? []), ...(model.extensionsRequired ?? [])].every(name => name === 'KHR_mesh_quantization'),
    'Unexpected glTF extension may contain resource references');
  return { model, binary: binary.subarray(0, byteLength) };
}

function reference(list, index, label) {
  assert(Number.isSafeInteger(index) && index >= 0 && index < (list?.length ?? 0), `Invalid ${label} index ${index}`);
  return list[index];
}

function checkRange(offset, length, limit, label) {
  assert(Number.isSafeInteger(offset) && offset >= 0 && Number.isSafeInteger(length) && length > 0 && length <= limit - offset,
    `${label} exceeds its buffer`);
}

function accessorViews(accessor) {
  return [accessor, accessor.sparse?.indices, accessor.sparse?.values].filter(entry => entry?.bufferView !== undefined);
}

function validateGeometry(model, binary) {
  assert(model.buffers[0].byteLength === binary.length, 'Buffer byte length mismatch');
  for (const view of model.bufferViews) {
    reference(model.buffers, view.buffer, 'bufferView.buffer');
    checkRange(view.byteOffset ?? 0, view.byteLength, binary.length, 'Buffer view');
    if (view.byteStride !== undefined) {
      assert(Number.isSafeInteger(view.byteStride) && view.byteStride >= 4 && view.byteStride <= 252 && view.byteStride % 4 === 0,
        'Invalid buffer view byte stride');
    }
  }

  const getView = index => reference(model.bufferViews, index, 'accessor bufferView');
  const getAccessor = index => reference(model.accessors, index, 'accessor');
  for (const accessor of model.accessors) {
    const size = componentSize[accessor.componentType];
    const columns = matrixSize[accessor.type];
    assert(size && (columns || vectorSize[accessor.type]) && Number.isSafeInteger(accessor.count) && accessor.count > 0,
      'Invalid accessor type or count');
    const elementSize = columns ? align4(size * columns) * columns : size * vectorSize[accessor.type];
    if (accessor.bufferView !== undefined) {
      const view = getView(accessor.bufferView);
      const stride = view.byteStride ?? elementSize;
      const offset = accessor.byteOffset ?? 0;
      assert(stride >= elementSize && offset % size === 0 && ((view.byteOffset ?? 0) + offset) % size === 0,
        'Invalid accessor alignment or stride');
      checkRange(offset, (accessor.count - 1) * stride + elementSize, view.byteLength, 'Accessor');
    }
    if (accessor.sparse) {
      const { count, indices, values } = accessor.sparse;
      assert(Number.isSafeInteger(count) && count > 0 && count <= accessor.count, 'Invalid sparse accessor count');
      assert([5121, 5123, 5125].includes(indices.componentType), 'Invalid sparse index component type');
      checkRange(indices.byteOffset ?? 0, count * componentSize[indices.componentType], getView(indices.bufferView).byteLength, 'Sparse indices');
      checkRange(values.byteOffset ?? 0, count * elementSize, getView(values.bufferView).byteLength, 'Sparse values');
    }
  }

  for (const mesh of model.meshes) {
    for (const primitive of mesh.primitives) {
      const { count } = getAccessor(primitive.attributes.POSITION);
      for (const index of Object.values(primitive.attributes)) {
        assert(getAccessor(index).count === count, 'Primitive attribute count mismatch');
      }
      for (const target of primitive.targets ?? []) {
        for (const index of Object.values(target)) assert(getAccessor(index).count === count, 'Morph target count mismatch');
      }
      if (primitive.material !== undefined) reference(model.materials, primitive.material, 'material');
      if (primitive.indices === undefined) continue;
      const accessor = getAccessor(primitive.indices);
      assert(accessor.type === 'SCALAR' && [5121, 5123, 5125].includes(accessor.componentType) && !accessor.sparse,
        'Expected regular unsigned primitive indices');
      const view = getView(accessor.bufferView);
      assert(view.byteStride === undefined, 'Index buffer cannot have a byte stride');
      const size = componentSize[accessor.componentType];
      const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
      for (let i = 0; i < accessor.count; i += 1) {
        if (binary.readUIntLE(start + i * size, size) >= count) throw new Error('Primitive index exceeds vertex count');
      }
    }
  }

  const getNode = index => reference(model.nodes, index, 'node');
  reference(model.scenes, model.scene, 'scene');
  for (const scene of model.scenes) (scene.nodes ?? []).forEach(getNode);
  for (const node of model.nodes) {
    (node.children ?? []).forEach(getNode);
    if (node.mesh !== undefined) reference(model.meshes, node.mesh, 'mesh');
    if (node.skin !== undefined) reference(model.skins, node.skin, 'skin');
    if (node.camera !== undefined) reference(model.cameras, node.camera, 'camera');
  }
  for (const skin of model.skins ?? []) {
    skin.joints.forEach(getNode);
    if (skin.skeleton !== undefined) getNode(skin.skeleton);
    if (skin.inverseBindMatrices !== undefined) getAccessor(skin.inverseBindMatrices);
  }
  for (const animation of model.animations ?? []) {
    for (const sampler of animation.samplers) {
      getAccessor(sampler.input);
      getAccessor(sampler.output);
    }
    for (const channel of animation.channels) {
      reference(animation.samplers, channel.sampler, 'animation sampler');
      if (channel.target.node !== undefined) getNode(channel.target.node);
    }
  }
  for (const texture of model.textures) {
    reference(model.images, texture.source, 'texture image');
    if (texture.sampler !== undefined) reference(model.samplers, texture.sampler, 'texture sampler');
  }
  for (const material of model.materials) {
    const color = material.pbrMetallicRoughness;
    for (const texture of [color?.baseColorTexture, color?.metallicRoughnessTexture,
      material.normalTexture, material.occlusionTexture, material.emissiveTexture]) {
      if (texture) reference(model.textures, texture.index, 'material texture');
    }
  }
}

function imageExtension(mimeType, bytes) {
  if (mimeType === 'image/jpeg' && bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'jpg';
  if (mimeType === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  throw new Error(`Invalid embedded image (${mimeType})`);
}

function unpackModel(name, file) {
  const { model, binary } = readGlb(file);
  validateGeometry(model, binary);
  const files = new Map();
  const imageViews = new Set();
  for (const [index, image] of model.images.entries()) {
    assert(image.uri === undefined, 'Expected an embedded model image');
    const view = reference(model.bufferViews, image.bufferView, 'image bufferView');
    const start = view.byteOffset ?? 0;
    const bytes = binary.subarray(start, start + view.byteLength);
    imageViews.add(image.bufferView);
    delete image.bufferView;
    image.uri = `${name}-texture-${index}.${imageExtension(image.mimeType, bytes)}`;
    files.set(image.uri, bytes);
  }

  const viewIndices = new Map();
  const geometry = [];
  const parts = [];
  let size = 0;
  for (const [index, view] of model.bufferViews.entries()) {
    if (imageViews.has(index)) continue;
    const start = view.byteOffset ?? 0;
    const bytes = binary.subarray(start, start + view.byteLength);
    viewIndices.set(index, geometry.length);
    geometry.push({ ...view, byteOffset: size });
    parts.push(bytes, Buffer.alloc(align4(bytes.length) - bytes.length));
    size += align4(bytes.length);
  }
  for (const accessor of model.accessors) {
    for (const entry of accessorViews(accessor)) {
      assert(viewIndices.has(entry.bufferView), 'Accessor references an image buffer view');
      entry.bufferView = viewIndices.get(entry.bufferView);
    }
  }

  const geometryBuffer = Buffer.concat(parts, size);
  model.bufferViews = geometry;
  model.buffers[0] = { ...model.buffers[0], byteLength: size, uri: `${name}.bin` };
  files.set(model.buffers[0].uri, geometryBuffer);
  validateGeometry(model, geometryBuffer);
  for (const { uri } of [...model.buffers, ...model.images]) {
    assert(/^[a-z0-9-]+\.(?:bin|jpg|png)$/.test(uri) && files.has(uri), `Invalid local model resource ${uri}`);
  }
  files.set(`${name}.gltf`, JSON.stringify(model));
  return files;
}

export const modelPackages = {
  modelpack: ['vincent', 'bicycle'],
  worldmodels: ['vincent-walk', 'npc-man', 'npc-woman', 'carriage']
};

export async function writeModels(repository, output, packages = modelPackages) {
  for (const [pack, names] of Object.entries(packages)) {
    const directory = join(output, pack);
    await mkdir(directory, { recursive: true });
    for (const name of names) {
      try {
        const model = unpackModel(name, await readFile(join(repository, 'assets', 'models', `${name}.glb`)));
        for (const [file, bytes] of model) await writeFile(join(directory, file), bytes);
      } catch (error) {
        throw new Error(`${name}.glb: ${error.message}`, { cause: error });
      }
    }
  }
}
