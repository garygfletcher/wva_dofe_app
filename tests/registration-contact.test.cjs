const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const ts = require('typescript');
const lib = {};
new Function(
  'exports',
  ts.transpileModule(readFileSync('lib/registration-contact.ts', 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
)(lib);
test('iPhone contact card provides the three missing Apple signup fields', () => {
  assert.deepEqual(
    lib.registrationContact({
      firstName: ' Alex ',
      lastName: 'Example',
      emails: [{ email: 'alex@example.org' }],
      phoneNumbers: [{ number: '+44 (0)7700 900123' }],
      notes: 'private',
      addresses: [{}],
    }),
    {
      name: 'Alex Example',
      emails: ['alex@example.org'],
      phones: ['+447700900123'],
    },
  );
});
test('retain distinct choices and handle incomplete contact cards', () => {
  assert.deepEqual(lib.registrationContact({}), {
    name: '',
    emails: [],
    phones: [],
  });
  assert.deepEqual(
    lib.registrationContact({
      name: 'A',
      phoneNumbers: [
        { number: '07700 900123' },
        { number: '07700-900123' },
        { number: '00447700900124' },
      ],
      emails: [{ email: 'a@example.org' }, { email: 'b@example.org' }],
    }),
    {
      name: 'A',
      emails: ['a@example.org', 'b@example.org'],
      phones: ['07700900123', '+447700900124'],
    },
  );
});
