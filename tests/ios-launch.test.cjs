const test = require('node:test');
const assert = require('node:assert/strict');
const { expo } = require('../app.json');

test('iOS 27 launches React Native in the scene registered in Info.plist', async () => {
  const plugin = './plugins/with-ios-scene.js';
  assert.ok(expo.plugins.includes(plugin));
  const { infoPlist, appDelegate } = require('../' + plugin)({}).mods.ios;
  const run = async (mod, modResults) =>
    (await mod({ modResults, modRequest: { nextMod: x => x } })).modResults;
  const manifest = (await run(infoPlist, {})).UIApplicationSceneManifest;
  const [scene] = manifest.UISceneConfigurations.UIWindowSceneSessionRoleApplication;
  assert.equal(scene.UISceneDelegateClassName, '$(PRODUCT_MODULE_NAME).WVASceneDelegate');
  const template = [
    '#if os(iOS) || os(tvOS)',
    'window = UIWindow(frame: UIScreen.main.bounds)',
    'factory.startReactNative(withModuleName: "main", in: window)',
    '#endif',
  ].join('\n');
  const swift = await run(appDelegate, { contents: template, language: 'swift' });
  assert.doesNotMatch(swift.contents, /UIScreen.main.bounds/);
  assert.match(swift.contents, /class WVASceneDelegate: UIResponder, UIWindowSceneDelegate/);
  assert.match(swift.contents, /UIWindow\(windowScene: scene\)[\s\S]*app.window = window[\s\S]*factory.startReactNative/);
  assert.equal((await run(appDelegate, { ...swift })).contents, swift.contents);
});
