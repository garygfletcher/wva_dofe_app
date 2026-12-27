const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function setup(fetch) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('lib/membership-wallet.ts', 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(source, {exports,require:()=>({API_BASE_URL:'https://www.wartimevessels.org/api'}),fetch,AbortController,setTimeout,clearTimeout,Uint8Array,btoa,Error});
  return exports;
}
test('downloads only the signed-in membership pass with an auth header and preserves binary bytes', async()=>{
  let request;
  const data = Uint8Array.from([80,75,3,4,0,255,128]);
  const api=setup(async(...args)=>{request=args;return {ok:true,headers:new Headers({'content-type':'application/vnd.apple.pkpass'}),arrayBuffer:async()=>data.buffer};});
  assert.equal(await api.fetchMembershipPass('private-token'),Buffer.from(data).toString('base64'));
  assert.equal(request[0],'https://www.wartimevessels.org/api/membership/apple-wallet');
  assert.equal(request[1].headers.Authorization,'Bearer private-token');
  assert.equal(request[1].redirect,'error');
  assert.ok(!request[0].includes('private-token'));
});
test('handles expired login, throttling and signing failures without attempting to present a pass',async()=>{
  for(const status of [401,429,503]) {
    const api=setup(async()=>({ok:false,status}));
    await assert.rejects(api.fetchMembershipPass('token'),e=>e.status===status);
  }
});
test('rejects HTML, corrupt and oversized pass responses',async()=>{
  for(const [type,bytes] of [['text/html',Uint8Array.from([80,75,3,4])],['application/vnd.apple.pkpass',Uint8Array.from([1,2,3,4])],['application/vnd.apple.pkpass',new Uint8Array(2000001)]]) {
    const api=setup(async()=>({ok:true,headers:new Headers({'content-type':type}),arrayBuffer:async()=>bytes.buffer}));
    await assert.rejects(api.fetchMembershipPass('token'));
  }
});

test('Android only opens signed Google Wallet links from the authenticated API', async () => {
  let url = 'https://pay.google.com/gp/v/save/abc.def.ghi';
  const api = setup(async (path, options) => {
    assert.equal(options.headers.Authorization, 'Bearer member');
    assert.equal(options.redirect, 'error');
    return {ok:true,json:async()=>path.endsWith('/status') ? {available:true} : {url}};
  });
  assert.equal(await api.googleWalletAvailable('member'), true);
  assert.equal(await api.googleWalletUrl('member'), url);
  url = 'https://pay.google.com.example.org/gp/v/save/abc.def.ghi';
  await assert.rejects(api.googleWalletUrl('member'), /Invalid/);
});
