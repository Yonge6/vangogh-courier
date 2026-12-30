import { build } from 'esbuild';
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { modelPackages, writeModels } from './models.mjs';
import { patchOne, prepareGame, prepareLoader, preparePaintings, prepareThree } from './port-source.mjs';

const sourceDir = dirname(fileURLToPath(import.meta.url));
const project = dirname(sourceDir);
// esbuild resolves symlinks before the GLTFLoader path comparison below.
const repository = await realpath(process.env.WECHAT_MINIGAME_H5_SOURCE || project);
const output = resolve(process.env.WECHAT_MINIGAME_OUTPUT || join(sourceDir, '.build'));
const appid = process.env.WECHAT_MINIGAME_APP_ID || 'touristappid';
const displayName = process.env.WECHAT_MINIGAME_NAME?.trim() || '星涡信使';
if (appid !== 'touristappid' && !/^wx[0-9a-f]{16}$/.test(appid)) {
  throw new Error('WECHAT_MINIGAME_APP_ID must be an existing WeChat Mini Game AppID');
}

// v124 brought the leaderboard and two more residents; every later version has them too.
const current = Number((await readFile(join(repository, 'index.html'), 'utf8')).match(/game3d\.js\?v=(\d+)/)?.[1]) >= 124;
const models = current ? { ...modelPackages, worldmodels: [...modelPackages.worldmodels, 'npc-farmer', 'npc-kid'] } : modelPackages;
const packs = ['artpack', ...Object.keys(modelPackages)];
const files = new Map([
  ['swirlstar:markup', ['index.html', (text) => {
    const escapedName = displayName.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    const markup = patchOne(text, '<div class="logo-zh">星涡信使</div>', `<div class="logo-zh">${escapedName}</div>`);
    return 'module.exports = ' + JSON.stringify(markup);
  }]],
  ['swirlstar:paintings', ['paintings.js', preparePaintings]],
  ['swirlstar:game', ['game3d.js', (text) => prepareGame(text, displayName, models, current)]],
  ['three', ['vendor/three.module.min.js', prepareThree]]
]);
if (current) files.set('swirlstar:shops', ['shops.js', text => patchOne(text, 'window.SHOPS = [', 'module.exports = [')
  .replace(/, url: '[^']+'(, appStore: [0-9]+)?/g, '')]);
const loader = join(repository, 'vendor', 'GLTFLoader.js');

const port = {
  name: 'swirlstar-minigame-port',
  setup(builder) {
    builder.onResolve({ filter: /^(swirlstar:|three$)/ }, ({ path }) => {
      if (path === 'swirlstar:ui') return { path: join(sourceDir, 'ui.js') };
      if (files.has(path)) return { path, namespace: 'swirlstar' };
      return null;
    });
    builder.onLoad({ filter: /.*/, namespace: 'swirlstar' }, async ({ path }) => {
      const [file, prepare] = files.get(path);
      const location = join(repository, file);
      return {
        contents: prepare(await readFile(location, 'utf8')),
        resolveDir: dirname(location)
      };
    });
    builder.onLoad({ filter: /GLTFLoader\.js$/ }, async ({ path }) => {
      if (path !== loader) return null;
      return { contents: prepareLoader(await readFile(path, 'utf8')), resolveDir: dirname(path) };
    });
  }
};

async function writeJSON(path, value) {
  await writeFile(path, JSON.stringify(value, null, 2) + '\n');
}

async function bytesAt(path) {
  const item = await stat(path);
  if (!item.isDirectory()) return item.size;
  const sizes = await Promise.all((await readdir(path)).map((name) => bytesAt(join(path, name))));
  return sizes.reduce((sum, size) => sum + size, 0);
}

await mkdir(dirname(output), { recursive: true });
const temporary = await mkdtemp(join(dirname(output), '.build-'));
try {
  const art = join(temporary, 'artpack', 'assets');
  await mkdir(art, { recursive: true });
  const results = await Promise.allSettled([
    cp(join(repository, 'assets', 'tex'), join(art, 'tex'), { recursive: true }),
    cp(join(project, 'app', 'Paintings'), join(art, 'paintings'), { recursive: true }),
    writeModels(repository, temporary, models),
    build({
      entryPoints: [join(sourceDir, 'entry.js')],
      outfile: join(temporary, 'game.js'),
      plugins: [port],
      define: { __H5_V124__: String(current) },
      bundle: true,
      legalComments: 'inline',
      minify: true,
      format: 'cjs',
      target: 'es2018',
      platform: 'neutral'
    })
  ]);
  const failures = results.filter(result => result.status === 'rejected');
  if (failures.length) throw new AggregateError(failures.map(result => result.reason), 'Could not assemble the Mini Game');
  // Match the live H5 sky crop. The other five iOS painting assets are identical.
  if (current) {
    await cp(join(repository, 'assets', 'paintings', 'starry.jpg'), join(art, 'paintings', 'starry.jpg'));
    await cp(join(repository, 'assets', 'shops'), join(art, 'shops'), { recursive: true });
    await cp(join(repository, 'assets', 'audio'), join(art, 'audio'), { recursive: true });
  } else {
    await cp(join(sourceDir, 'art', 'starry.jpg'), join(art, 'paintings', 'starry.jpg'));
  }
  await Promise.all(packs.map((pack) => writeFile(join(temporary, pack, 'game.js'), '// Bundled game assets.\n')));
  await writeJSON(join(temporary, 'game.json'), {
    deviceOrientation: 'portrait',
    subpackages: packs.map((name) => ({ name, root: name }))
  });
  await writeJSON(join(temporary, 'project.config.json'), {
    appid,
    projectname: displayName,
    compileType: 'game',
    setting: { es6: false, minified: false },
    packOptions: { ignore: [{ type: 'file', value: '.swirlstar-generated' }, { type: 'folder', value: '.weixin-minigame-helper' }] }
  });
  const main = await bytesAt(join(temporary, 'game.js'));
  const complete = await bytesAt(temporary);
  if (main >= 4_000_000 || complete >= 30_000_000) {
    throw new Error('WeChat package exceeds upload limits. Main ' + main + ', together ' + complete);
  }
  await writeFile(join(temporary, '.swirlstar-generated'), 'Generated by minigame/build.mjs\n');
  if (await stat(output).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  })) {
    const marker = await readFile(join(output, '.swirlstar-generated'), 'utf8');
    if (marker !== 'Generated by minigame/build.mjs\n') throw new Error('Refusing to replace handmade output');
    await rm(output, { recursive: true });
  }
  await rename(temporary, output);
  console.log('WeChat Mini Game package: ' + output);
  console.log('Main script ' + main + ' bytes. Total ' + complete + ' bytes.');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
