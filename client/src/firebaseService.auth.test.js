/**
 * 單元測試：Firebase 匿名登入（ensureAnonymousAuth）
 * 執行：node --test src/firebaseService.auth.test.js
 */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { ensureAnonymousAuth } = require('./firebaseAnonAuth');

function makeAuthApi({ currentUser = null, failTimes = 0, failError = new Error('auth-fail') } = {}) {
    const auth = { currentUser };
    let calls = 0;
    return {
        calls: () => calls,
        getAuth: (app) => {
            assert.ok(app, 'getAuth 應收到 app');
            return auth;
        },
        signInAnonymously: async (receivedAuth) => {
            assert.equal(receivedAuth, auth);
            calls += 1;
            if (calls <= failTimes) {
                throw failError;
            }
            const user = { uid: 'anon-test-uid', isAnonymous: true };
            auth.currentUser = user;
            return { user };
        }
    };
}

describe('ensureAnonymousAuth', () => {
    it('已有 currentUser 時不呼叫 signInAnonymously', async () => {
        const existing = { uid: 'already' };
        const api = makeAuthApi({ currentUser: existing });
        const user = await ensureAnonymousAuth({}, api, { maxAttempts: 3, delayMs: 1, sleep: async () => {} });
        assert.equal(user, existing);
        assert.equal(api.calls(), 0);
    });

    it('首次成功則回傳匿名 user', async () => {
        const api = makeAuthApi();
        const user = await ensureAnonymousAuth({ name: 'app' }, api, {
            maxAttempts: 3,
            delayMs: 1,
            sleep: async () => {}
        });
        assert.equal(user.uid, 'anon-test-uid');
        assert.equal(api.calls(), 1);
    });

    it('失敗後重試並成功', async () => {
        const api = makeAuthApi({ failTimes: 2 });
        const sleeps = [];
        const user = await ensureAnonymousAuth({ name: 'app' }, api, {
            maxAttempts: 3,
            delayMs: 10,
            sleep: async (ms) => {
                sleeps.push(ms);
            }
        });
        assert.equal(user.uid, 'anon-test-uid');
        assert.equal(api.calls(), 3);
        assert.deepEqual(sleeps, [10, 20]);
    });

    it('全部失敗回傳 null 且不拋出', async () => {
        const api = makeAuthApi({ failTimes: 99, failError: new Error('network') });
        const user = await ensureAnonymousAuth({ name: 'app' }, api, {
            maxAttempts: 2,
            delayMs: 1,
            sleep: async () => {}
        });
        assert.equal(user, null);
        assert.equal(api.calls(), 2);
    });
});
