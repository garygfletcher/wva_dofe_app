const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function client(OS, overrides = {}) {
  const requests = [];
  const exports = {};
  const modules = {
    'react-native': { Platform: { OS } },
    './api': { API_BASE_URL: 'https://www.wartimevessels.org/api' },
    'expo-apple-authentication': {
      AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
      async signInAsync({ nonce }) {
        assert.equal(nonce, 'server-nonce');
        return {
          identityToken: 'apple-token',
          fullName: { givenName: 'Test', familyName: 'Member' },
        };
      },
    },
    '@react-native-google-signin/google-signin': {
      GoogleSignin: {
        configure: ({ iosClientId, webClientId }) =>
          assert.ok(iosClientId && webClientId && iosClientId !== webClientId),
        hasPlayServices: async () => assert.equal(OS, 'android'),
        hasPreviousSignIn: () => false,
        signIn: async () => ({
          type: 'success',
          data: { idToken: 'google-token' },
        }),
        ...overrides,
      },
    },
    'expo-web-browser': {
      async openAuthSessionAsync(url, callback) {
        assert.equal(OS, 'android');
        assert.equal(
          url,
          'https://www.wartimevessels.org/login/app?app=public-challenge',
        );
        return { type: 'success', url: callback + '?code=proof' };
      },
    },
  };
  const fetch = async (url, options) => {
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    requests.push([url.split('/login/')[1], JSON.parse(options.body)]);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        nonce: 'server-nonce',
        challenge: 'public-challenge',
        verifier: 'private-verifier',
      }),
    };
  };
  const source = ts.transpileModule(
    fs.readFileSync('lib/native-sign-in.ts', 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  vm.runInNewContext(source, {
    exports,
    require: (name) => modules[name],
    fetch,
    AbortController,
    setTimeout,
    clearTimeout,
    URL,
    Error,
  });
  return { identify: exports.identify, requests };
}

for (const platform of ['android', 'ios']) {
  test(
    platform + ' uses the Google SDK and sends only the ID token',
    async () => {
      const { identify, requests } = client(platform);
      await identify('google');
      assert.deepEqual(requests, [
        ['native/identify', { provider: 'google', credential: 'google-token' }],
      ]);
    },
  );
}
test('cancelling Google sign-in makes no membership request', async () => {
  const { identify, requests } = client('ios', {
    signIn: async () => ({ type: 'cancelled' }),
  });
  assert.equal(await identify('google'), null);
  assert.deepEqual(requests, []);
});
test('iOS binds Apple to the nonce and sends the first-consent name', async () => {
  const { identify, requests } = client('ios');
  await identify('apple');
  assert.deepEqual(requests, [
    ['native/nonce', {}],
    [
      'native/identify',
      {
        provider: 'apple',
        nonce: 'server-nonce',
        credential: 'apple-token',
        name: 'Test Member',
      },
    ],
  ]);
});
test('Android keeps the Apple verifier out of the browser', async () => {
  const { identify, requests } = client('android');
  await identify('apple');
  assert.deepEqual(requests, [
    ['start', { provider: 'apple', native: true }],
    ['exchange', { verifier: 'private-verifier', code: 'proof' }],
  ]);
});
