// Same two endpoints and pseudonymous player identity as H5. Package reads
// stay local. Never forward a leaderboard credential to an arbitrary URL.
const base = 'https://star.wonderelian.com/api/lb/';

function randomToken(wx) {
  return new Promise((resolve, reject) => {
    const bytes = new Uint8Array(16);
    const finish = data => {
      if (data.length !== bytes.length) return reject(new Error('Invalid entropy length'));
      resolve(Array.from(data, b => b.toString(16).padStart(2, '0')).join(''));
    };
    if (typeof wx.getRandomValues === 'function') {
      wx.getRandomValues({ length: bytes.length, fail: reject,
        success: result => finish(new Uint8Array(result.randomValues)) });
    } else if (globalThis.crypto?.getRandomValues) {
      finish(globalThis.crypto.getRandomValues(bytes));
    } else reject(new Error('Secure random source unavailable'));
  });
}

function install(runtime, wx) {
  runtime.swirlstarApiBase = base;
  let pending = null, authorized = false;
  // Only an explicit tap on Join may open WeChat's privacy dialog.
  runtime.authorizeRank = () => {
    if (pending) return pending;
    authorized = false;
    pending = new Promise(resolve => {
      if (typeof wx.requirePrivacyAuthorize !== 'function' || typeof wx.getPrivacySetting !== 'function') return resolve(false);
      wx.requirePrivacyAuthorize({ success: () => resolve(true), fail: () => resolve(false) });
    }).catch(() => false).then(ok => {
      pending = null;
      authorized = ok;
      return ok;
    });
    return pending;
  };
  runtime.newRankToken = async () => {
    if (!authorized) throw new Error('Privacy authorization required');
    authorized = false;
    return randomToken(wx);
  };
  // Persisted opt-ins can be revoked outside the game. A background retry
  // must never trigger a prompt or reuse a token after "Stop uploading".
  const canShare = () => new Promise(resolve => {
    wx.getPrivacySetting({
      success: setting => resolve(setting?.needAuthorization === false),
      fail: () => resolve(false)
    });
  }).catch(() => false);
  runtime.rankRequest = async (url, options = {}) => {
    const write = options.method === 'POST';
    if (write ? url !== base + 'run' : !url.startsWith(base + 'top?')) {
      throw new Error('Invalid leaderboard request');
    }
    const body = options.body;
    const header = write ? { 'Content-Type': 'application/json' } : {};
    const token = write ? JSON.parse(body).token : options.headers?.['X-LB-Token'];
    if (typeof token === 'string' && token && await canShare() &&
        runtime.localStorage.getItem('swc3_lbToken') === JSON.stringify(token)) {
      if (!write) header['X-LB-Token'] = token;
    } else if (write) {
      throw new Error('Score sharing disabled');
    }
    return new Promise((resolve, reject) => wx.request({
      url, method: write ? 'POST' : 'GET', header,
      ...(write ? { data: body } : {}), timeout: 8000, dataType: 'json',
      success: ({statusCode, data}) => resolve({
        status: statusCode, ok: statusCode >= 200 && statusCode < 300,
        json: async () => typeof data === 'string' ? JSON.parse(data) : data
      }),
      fail: reject
    }));
  };
}
module.exports = { install };
