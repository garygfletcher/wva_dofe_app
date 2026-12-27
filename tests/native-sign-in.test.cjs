const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function client(OS, overrides = {}, apple = {}) {
  const requests = [];
  const exports = {};
  let stored;
  const modules = {
    'expo-secure-store': {
      getItemAsync: async () => stored,
      setItemAsync: async (_, value) => {
        stored = value;
      },
      deleteItemAsync: async () => {
        stored = undefined;
      },
    },
    'react-native': { Platform: { OS } },
    './api': { API_BASE_URL: 'https://www.wartimevessels.org/api' },
    'expo-apple-authentication': {
      AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
      async signInAsync({ nonce }) {
        assert.equal(nonce, 'server-nonce');
        if (apple.credential) return apple.credential;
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
      json: async () =>
        url.endsWith('/native/identify') && apple.reply
          ? apple.reply
          : {
              nonce: 'server-nonce',
              challenge: 'public-challenge',
              verifier: 'private-verifier',
            },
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
        field_check: true,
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
test('Apple registration keeps hints separate from verified fields and other Apple accounts', async () => {
  const apple = {
    credential: {
      identityToken: 'a',
      user: 'first',
      email: 'hint@example.org',
      fullName: { givenName: 'Alice' },
    },
    reply: {
      step: 'register',
      ticket: 'ticket',
      name: '',
      email: '',
      fixed: false,
    },
  };
  const { identify } = client('ios', {}, apple);
  const first = await identify('apple');
  assert.equal(first.name, 'Alice');
  assert.equal(first.email, 'hint@example.org');
  assert.equal(first.fixed, false);
  apple.credential = { identityToken: 'a2', user: 'first' };
  const retry = await identify('apple');
  assert.equal(retry.name, 'Alice');
  assert.equal(retry.email, 'hint@example.org');
  apple.reply = {
    ...apple.reply,
    email: 'relay@privaterelay.appleid.com',
    fixed: true,
  };
  const verified = await identify('apple');
  assert.equal(verified.email, apple.reply.email);
  assert.equal(verified.fixed, true);
  apple.credential = { identityToken: 'b', user: 'second' };
  apple.reply = { ...apple.reply, email: '', fixed: false };
  const second = await identify('apple');
  assert.equal(second.name, '');
  assert.equal(second.email, '');
});

test('Apple diagnostics distinguish a missing email from the server fallback without exposing values', async () => {
  const apple = {
    credential: {
      identityToken: 'private-token',
      user: 'secret-id',
      fullName: { givenName: 'Jamie' },
    },
    reply: {
      step: 'register',
      ticket: 'secret-ticket',
      name: 'Jamie',
      email: 'relay@example.org',
      fixed: true,
      appleCheck: { claim: 'verified', receivedName: true },
    },
  };
  const { identify } = client('ios', {}, apple);
  const result = await identify('apple');
  const report = result.diagnostics.join('\n');
  assert.match(report, /Apple to iPhone — name yes, email no/);
  assert.match(report, /signed token — verified/);
  assert.match(report, /Initial form — name yes, email yes/);
  assert.doesNotMatch(report, /private-token|Jamie|secret|@/);
  apple.reply.appleCheck.claim = 'unexpected@example.org';
  assert.match(
    (await identify('apple')).diagnostics.join('\n'),
    /signed token — unknown/,
  );
});

test('distinguishes scopes requested on iOS from scopes reported by Apple', async () => {
  const apple = {
    credential: {
      identityToken: 'token',
      user: 'id',
      wvaRequestedName: true,
      wvaRequestedEmail: true,
      wvaGrantedEmail: false,
    },
    reply: {
      step: 'register',
      ticket: 'ticket',
      name: '',
      email: '',
      fixed: false,
    },
  };
  const result = await client('ios', {}, apple).identify('apple');
  assert.equal(result.diagnostics[0], 'iOS requested — name yes, email yes');
  assert.equal(
    result.diagnostics[1],
    'Apple authorised this time — name unknown, email no',
  );
});

test('response viewer retains null and empty fields and masks credentials and personal data', async () => {
  const apple = {
    credential: {
      identityToken: 'SECRET.jwt',
      authorizationCode: 'SECRET.code',
      user: 'SECRET.id',
      fullName: { givenName: 'SECRET.name', familyName: null },
      email: '',
    },
    reply: {
      step: 'register',
      ticket: 'SECRET.ticket',
      name: 'SECRET.name',
      fixed: true,
      email: 'SECRET@example.org',
      signedClaims: {
        email_verified: 'true',
        sub: 'SECRET.subject',
        nonce: 'SECRET.nonce',
        extra: 'SECRET.unknown',
      },
    },
  };
  const result = await client('ios', {}, apple).identify('apple');
  assert.doesNotMatch(result.debugResponse, /SECRET/);
  const data = JSON.parse(result.debugResponse);
  assert.equal(data.appleCredential.fullName.familyName, null);
  assert.equal(data.appleCredential.email, '');
  assert.equal(data.wvaResponse.signedClaims.email_verified, 'true');
  assert.equal(data.wvaResponse.ticket, '[redacted]');
});
