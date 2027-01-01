const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = ts.transpileModule(fs.readFileSync('lib/contact.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const base = 'https://www.wartimevessels.org/api';
const message = { name: 'Guest', email: 'guest@example.org', subject: 'Visit', message: 'When?' };
const id = '5e4101d2-11cf-4e18-b242-1a1dae9e89ff';
function setup(status, response) {
  const calls = [];
  const exports = {};
  vm.runInNewContext(source, {
    exports, AbortController, setTimeout, clearTimeout,
    require: () => ({ API_BASE_URL: base }),
    fetch: async (url, options) => {
      calls.push({ url, ...options });
      return { status, json: async () => response };
    },
  });
  return { calls, send: exports.sendContact };
}

test('guests and members submit to Laravel with a stable request ID on retry', async () => {
  const api = setup(201, { id: 123 });
  await api.send(message, id);
  await api.send(message, id);
  await api.send(message, id, 'member-token');
  const [guest, retry, member] = api.calls;
  assert.equal(guest.url, base + '/contact/guest');
  assert.equal(guest.headers.Authorization, undefined);
  assert.equal(guest.credentials, 'omit');
  assert.equal(guest.method, 'POST');
  assert.deepEqual(JSON.parse(guest.body), { ...message, request_id: id });
  assert.equal(guest.body, retry.body);
  assert.equal(member.url, base + '/contact');
  assert.equal(member.headers.Authorization, 'Bearer member-token');
  assert.equal(member.body, guest.body);
});

test('delivery requires a valid receipt and surfaces validation errors', async () => {
  for (const status of [200, 201, 401, 429, 500]) {
    await assert.rejects(setup(status, {}).send(message, id));
  }
  await assert.rejects(setup(422, { errors: { email: ['Invalid email'] } }).send(message, id), /Invalid email/);
});
