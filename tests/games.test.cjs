const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const origin = 'https://www.wartimevessels.org';
const source = ts.transpileModule(fs.readFileSync('lib/games.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function setup(data) {
  const exports = {};
  const calls = [];
  vm.runInNewContext(source, {
    exports, AbortController, setTimeout, clearTimeout,
    require: () => ({ API_BASE_URL: origin + '/api', WEBSITE_ORIGIN: origin }),
    fetch: async (url, options) => {
      calls.push({ url, ...options });
      return { ok: true, json: async () => data };
    },
  });
  return { ...exports, calls };
}

test('guest catalogue has no credentials and member catalogue uses the current token', async () => {
  const api = setup({ visible: true, games: [{ chapter: 3 }] });
  const guest = await api.catalogue();
  assert.equal(guest.canPlay, false);
  assert.equal(guest.betaOnly, false);
  assert.equal(api.calls[0].url, origin + '/api/games/catalogue');
  assert.equal(api.calls[0].headers.Authorization, undefined);
  assert.equal(api.calls[0].credentials, 'omit');
  const member = await api.catalogue('member');
  assert.equal(member.canPlay, true);
  assert.equal(member.games[0].chapter, 3);
  assert.equal(api.calls[1].url, origin + '/api/games');
  assert.equal(api.calls[1].headers.Authorization, 'Bearer member');
});

test('Previews stay available but play requires explicit access', async () => {
  for (const visible of [undefined, false, 'false', 1]) {
    const api = setup({ visible, games: [{}] });
    for (const token of [undefined, 'member']) {
      const result = await api.catalogue(token);
      assert.equal(result.canPlay, false);
      assert.equal(result.betaOnly, true);
      assert.equal(result.games.length, 1);
    }
  }
});

test('game handoff uses the selected slug and accepts only a trusted one-use ticket', async () => {
  const ticket = { method: 'POST', url: origin + '/app/course/open', body: 'ticket=' + 'a'.repeat(64) };
  const api = setup(ticket);
  assert.equal(await api.launchGame('secret', 'operation-dynamo'), ticket);
  assert.equal(api.calls[0].method, 'POST');
  assert.equal(api.calls[0].url, origin + '/api/games/operation-dynamo/session');
  await assert.rejects(api.launchGame('secret', '../other'));
  await assert.rejects(setup({ ...ticket, url: 'https://example.com' }).launchGame('secret', 'raf-at-sea'));
  await assert.rejects(setup({ ...ticket, body: 'ticket=bad' }).launchGame('secret', 'raf-at-sea'));
});
