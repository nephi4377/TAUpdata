/**
 * RTDB 收緊後需先匿名登入；失敗可重試，最終仍只記錄錯誤（不拋出）。
 * @param {object} app Firebase app
 * @param {object} [authApi] 可注入 { getAuth, signInAnonymously }（單元測試用）
 * @param {{ maxAttempts?: number, delayMs?: number, sleep?: function }} [opts]
 * @returns {Promise<object|null>} 登入後的 user，失敗則 null
 */
async function ensureAnonymousAuth(app, authApi, opts = {}) {
    const { getAuth, signInAnonymously } = authApi || require('firebase/auth');
    const maxAttempts = opts.maxAttempts != null ? opts.maxAttempts : 3;
    const delayMs = opts.delayMs != null ? opts.delayMs : 400;
    const sleep = opts.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));

    const auth = getAuth(app);
    if (auth.currentUser) {
        return auth.currentUser;
    }

    let lastError = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const cred = await signInAnonymously(auth);
            return cred && cred.user ? cred.user : auth.currentUser;
        } catch (error) {
            lastError = error;
            console.warn(
                `[Firebase] 匿名登入失敗 (${attempt}/${maxAttempts}):`,
                error && error.message ? error.message : error
            );
            if (attempt < maxAttempts) {
                await sleep(delayMs * attempt);
            }
        }
    }
    console.error(
        '[Firebase] 匿名登入最終失敗（仍繼續啟動監聽；RTDB 收緊後可能 permission_denied）:',
        lastError && lastError.message ? lastError.message : lastError
    );
    return null;
}

module.exports = { ensureAnonymousAuth };
