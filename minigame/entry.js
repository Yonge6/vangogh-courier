const { installRuntime } = require('./runtime');
const markup = require('swirlstar:markup');
const platform = wx;

const runtime = installRuntime(platform);
runtime.platform = platform;
globalThis.__swirlstarRuntime = runtime;
for (const name of ['window', 'self', 'document', 'navigator', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  const value = name === 'window' || name === 'self' ? runtime : runtime[name];
  if (typeof GameGlobal !== 'undefined') GameGlobal[name] = value;
}

runtime.hydrate(markup);
runtime.setAssetResolver((path) => {
  if (path.startsWith('assets/shops/') || path.startsWith('assets/tex/') || path.startsWith('assets/paintings/') || path.startsWith('assets/audio/')) return 'artpack/' + path;
  return path;
});

const packages = new Map();
runtime.loadPackage = (name) => {
  if (!packages.has(name)) {
    const loading = new Promise((resolve, reject) => platform.loadSubpackage({
      name,
      success: resolve,
      fail: (result) => reject(new Error(result.errMsg || 'Unable to load ' + name))
    })).catch((error) => {
      packages.delete(name);
      throw error;
    });
    packages.set(name, loading);
  }
  return packages.get(name);
};
runtime.readPackageFile = (filePath, encoding) => new Promise((resolve, reject) => {
  const options = {
    filePath,
    success: (result) => resolve(result.data),
    fail: (result) => reject(new Error(result.errMsg || 'Unable to read ' + filePath))
  };
  if (encoding) options.encoding = encoding;
  platform.getFileSystemManager().readFile(options);
});

function recoverableError(error) {
  console.error(error);
  platform.showModal({
    title: '无法加载游戏',
    content: '请检查网络连接及微信版本，再试一次。',
    confirmText: '重试',
    cancelText: '退出',
    success: ({ confirm }) => {
      if (confirm) launch();
      else platform.exitMiniProgram?.();
    }
  });
}

function launch() {
  runtime.loadPackage('artpack').then(() => {
    try {
      require('swirlstar:paintings');
      runtime.SHOPS = __H5_V124__ ? require('swirlstar:shops') : require('./shops');
      if (__H5_V124__) require('./leaderboard').install(runtime, platform);
      require('swirlstar:game');
    } catch (error) {
      console.error(error);
      platform.showModal({
        title: '当前设备无法运行 3D',
        content: '请更新微信，或换用支持 WebGL 2 的设备。',
        showCancel: false
      });
    }
  }, recoverableError);
}

// Start both model packages alongside the scenery.
for (const pack of ['modelpack', 'worldmodels']) runtime.loadPackage(pack).catch(() => {});
launch();
