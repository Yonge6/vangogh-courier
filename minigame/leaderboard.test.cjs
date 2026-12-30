const { test } = require('node:test');
const assert = require('node:assert/strict');
const { install } = require('./leaderboard');

const flush = () => new Promise(resolve => setImmediate(resolve));

function harness(overrides = {}) {
  let saved;
  const calls = [];
  const privacy = { granted: false, prompts: 0, checks: 0, random: 0 };
  const runtime = {localStorage: {getItem(key) {
    assert.equal(key, 'swc3_lbToken');
    return JSON.stringify(saved);
  }}};
  install(runtime, {
    request(o) { calls.push(o); },
    requirePrivacyAuthorize({success}) {
      privacy.prompts++;
      queueMicrotask(() => {
        privacy.granted = true;
        success({});
      });
    },
    getPrivacySetting({success}) {
      privacy.checks++;
      queueMicrotask(() => success({needAuthorization: !privacy.granted}));
    },
    getRandomValues({length, success}) {
      privacy.random++;
      queueMicrotask(() => success({randomValues: new Uint8Array(length).fill(11).buffer}));
    },
    ...overrides
  });
  const base = runtime.swirlstarApiBase;
  const post = token => runtime.rankRequest(base + 'run', {method: 'POST', body: JSON.stringify({token})});
  const top = token => runtime.rankRequest(base + 'top?limit=50', {headers: {'X-LB-Token': token}});
  async function expectBlocked(token, reason) {
    const count = calls.length;
    const request = post(token);
    // Attach a handler before yielding so an immediate rejection is observed.
    request.catch(() => {});
    await flush();
    assert.equal(calls.length, count, 'A blocked upload must not reach wx.request');
    await assert.rejects(request, reason);
  }
  return { runtime, calls, privacy, base, post, expectBlocked, top, save(value) { saved = value; } };
}

test('Leaderboard reads are on demand and limited to the game service', async () => {
  const {runtime, calls, base} = harness();
  assert.equal(calls.length, 0);
  await assert.rejects(runtime.rankRequest('https://example.org/api/lb/top?limit=50'));
  await assert.rejects(runtime.rankRequest(base + 'run'));
  assert.equal(calls.length, 0);
  const query = runtime.rankRequest(base + 'top?limit=50');
  await flush();
  const [call] = calls;
  assert.equal(call.method, 'GET');
  assert.deepEqual(call.header, {});
  assert.equal(call.timeout, 8000);
  call.success({statusCode: 200, data: '{"rows":[]}'});
  assert.deepEqual(await (await query).json(), {rows: []});
});

test('Only the active opt-in can send a score, even after stopping or changing ID', async () => {
  const {runtime, calls, save, post, expectBlocked} = harness();
  assert.equal(await runtime.authorizeRank(), true);
  const token = await runtime.newRankToken();
  assert.equal(token, '0b'.repeat(16));
  await expectBlocked(token, /disabled/);
  save(token);
  const query = post(token);
  await flush();
  assert.equal(calls[0].method, 'POST');
  calls[0].success({statusCode: 422, data: {ok: false}});
  const response = await query;
  assert.equal(response.status, 422);
  assert.equal(response.ok, false);
  save(null);
  await expectBlocked(token, /disabled/);
  save('different');
  await expectBlocked(token, /disabled/);
  assert.equal(calls.length, 1);
});

test('Network failure and temporary server failure stay distinguishable', async () => {
  const {runtime, calls, base} = harness();
  const get = () => runtime.rankRequest(base + 'top?limit=1');
  const first = get();
  await flush();
  calls[0].fail(Error('offline'));
  await assert.rejects(first, /offline/);
  const retry = get();
  await flush();
  calls[1].success({statusCode: 503, data: 'unavailable'});
  const res = await retry;
  assert.equal(res.status, 503);
  assert.equal(res.ok, false);
  await assert.rejects(res.json(), SyntaxError);
});

test('A new identity needs an explicit opt-in and concurrent taps share one prompt', async () => {
  const {runtime, privacy, calls} = harness();
  await assert.rejects(async () => runtime.newRankToken());
  assert.equal(privacy.prompts, 0);
  assert.equal(privacy.random, 0);
  const attempts = [runtime.authorizeRank(), runtime.authorizeRank()];
  assert.deepEqual(await Promise.all(attempts), [true, true]);
  assert.equal(privacy.prompts, 1);
  assert.equal(await runtime.newRankToken(), '0b'.repeat(16));
  assert.equal(privacy.random, 1);
  assert.equal(calls.length, 0);
});

test('A dismissed privacy prompt does not create an ID and a later tap can retry', async () => {
  let prompts = 0;
  const {runtime, privacy} = harness({
    requirePrivacyAuthorize({success, fail}) {
      prompts++;
      queueMicrotask(() => {
        if (prompts === 1) return fail({errno: 104});
        privacy.granted = true;
        success({});
      });
    }
  });
  assert.equal(await runtime.authorizeRank(), false);
  await assert.rejects(async () => runtime.newRankToken());
  assert.equal(privacy.random, 0);
  assert.equal(await runtime.authorizeRank(), true);
  assert.equal(prompts, 2);
});

test('No privacy APIs means no identity, but public scores remain readable', async () => {
  const {runtime, base, calls, privacy} = harness({
    requirePrivacyAuthorize: undefined, getPrivacySetting: undefined
  });
  assert.equal(await runtime.authorizeRank(), false);
  await assert.rejects(async () => runtime.newRankToken());
  assert.equal(privacy.random, 0);
  const read = runtime.rankRequest(base + 'top?limit=1');
  await flush();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].header, {});
  calls[0].success({statusCode: 200, data: {rows: []}});
  assert.equal((await read).ok, true);
});

async function checkAnonymous(read, calls) {
  await flush();
  assert.equal(calls.length, 1);
  const [request] = calls;
  assert.equal(request.method, 'GET');
  assert.deepEqual(request.header, {});
  assert.equal(request.data, undefined);
  request.success({statusCode: 200, data: {rows: []}});
  assert.equal((await read).ok, true);
}

test('A stored ID is checked again for each read and upload without automatic prompts', async () => {
  const {save, calls, privacy, top, post, expectBlocked} = harness();
  const token = '03'.repeat(16);
  save(token);
  privacy.granted = true;
  const query = top(token);
  await flush();
  assert.equal(calls[0].header['X-LB-Token'], token);
  calls.shift().success({statusCode: 200, data: {rows: []}});
  await query;
  const send = post(token);
  await flush();
  assert.equal(calls[0].method, 'POST');
  calls.shift().success({statusCode: 200, data: {ok: true}});
  await send;
  privacy.granted = false;
  await expectBlocked(token);
  await checkAnonymous(top(token), calls);
  assert.equal(privacy.checks, 4);
  assert.equal(privacy.prompts, 0);
});

for (const [reason, getPrivacySetting] of [
  ['missing', undefined],
  ['failed', ({fail}) => queueMicrotask(() => fail({errMsg: 'unavailable'}))],
  ['malformed', ({success}) => queueMicrotask(() => success({}))],
  ['throwing', () => { throw Error('unavailable'); }]
]) {
  test('Privacy setting ' + reason + ' prevents uploads and strips the player header', async () => {
    const {save, calls, privacy, top, expectBlocked} = harness({getPrivacySetting});
    const token = '07'.repeat(16);
    save(token);
    await expectBlocked(token);
    await checkAnonymous(top(token), calls);
    assert.equal(privacy.prompts, 0);
  });
}

test('Stopping or replacing the identity during a pending check takes effect before dispatch', async () => {
  const pending = [];
  const {save, calls, top, post} = harness({
    getPrivacySetting({success}) { pending.push(success); }
  });
  const token = '0f'.repeat(16);
  save(token);
  const rejected = assert.rejects(post(token));
  await flush();
  assert.equal(calls.length, 0);
  save(null);
  pending.shift()({needAuthorization: false});
  await rejected;
  save(token);
  const read = top(token);
  await flush();
  assert.equal(calls.length, 0);
  save('01'.repeat(16));
  pending.shift()({needAuthorization: false});
  await checkAnonymous(read, calls);
});
