const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const fleet = {};
const src = ts.transpileModule(fs.readFileSync('lib/fleet.ts', 'utf8'), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
vm.runInNewContext(src, {
  exports: fleet,
  require: () => ({ API_BASE_URL: 'https://www.wartimevessels.org/api' }),
  FormData: class {
    rows = [];
    append(k, v) {
      this.rows.push([k, v]);
    }
  },
});
test('Custodians can register with a boat name alone', () => {
  const boat = fleet.emptyBoat();
  assert.throws(() => fleet.boatPayload(boat), /boat name/);
  boat.name = '  Nancy  ';
  assert.deepEqual(JSON.parse(JSON.stringify(fleet.boatPayload(boat))), {
    boat_name: 'Nancy',
    crew_emails: [],
  });
});
test('Crew invites reject malformed and repeated email addresses', () => {
  const boat = {
    name: 'Nancy',
    photo: '',
    emails: ['alex@example.com', ' Alex@example.com '],
  };
  assert.throws(() => fleet.boatPayload(boat), /once/);
  boat.emails = ['invalid'];
  assert.throws(() => fleet.boatPayload(boat), /email address/);
});
test('Multipart registration preserves the photo, multiple invitations and consent flags', () => {
  const fields = fleet.boatPayload({
    name: 'Nancy',
    photo: 'file:///photo.jpg',
    emails: [' A@example.org ', '', 'b@example.org'],
  });
  const form = fleet.photoBody(
    { ...fields, terms: true, newsletter_opt_in: false },
    'boat_photo',
  );
  assert.deepEqual(
    form.rows.filter(([key]) => key === 'crew_emails[]').map(([, v]) => v),
    ['a@example.org', 'b@example.org'],
  );
  const result = Object.fromEntries(form.rows);
  assert.equal(result.boat_photo.uri, 'file:///photo.jpg');
  assert.equal(result.terms, '1');
  assert.equal(result.newsletter_opt_in, '0');
});
test('Only full WVA invitation links are accepted', () => {
  const token = 'Ab9Z'.repeat(16);
  const url = 'https://www.wartimevessels.org/crew/join/' + token;
  assert.equal(fleet.invitationToken(url), token);
  for (const invalid of [
    url.replace('https', 'http'),
    url.replace('.org/', '.org.example.net/'),
    url.slice(0, -1),
    token,
  ])
    assert.throws(() => fleet.invitationToken(invalid), /link/);
});
