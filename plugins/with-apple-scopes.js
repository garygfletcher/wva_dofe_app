const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

// Expo 8.0.8 omits authorizedScopes from the credential it returns to JS.
// Only return field-presence flags for this request. Never log the credential.
function addScopeFlags(source) {
  if (source.includes('"wvaGrantedEmail"')) return source;
  const insert = (anchor, replacement) => {
    if (source.split(anchor).length !== 2)
      throw new Error('Review updated Expo Apple sign-in bridge: ' + anchor);
    source = source.replace(anchor, replacement);
  };
  insert(
    '  let options: AppleAuthenticationRequestOptions',
    `  private var wvaRequestedName = false
  private var wvaRequestedEmail = false
  let options: AppleAuthenticationRequestOptions`,
  );
  insert(
    '      authController = ASAuthorizationController',
    `      wvaRequestedName = request.requestedScopes?.contains(.fullName) == true
      wvaRequestedEmail = request.requestedScopes?.contains(.email) == true
      authController = ASAuthorizationController`,
  );
  insert(
    '      "email": credential?.email,',
    `      "wvaRequestedName": wvaRequestedName,
      "wvaRequestedEmail": wvaRequestedEmail,
      "wvaGrantedName": credential?.authorizedScopes.contains(.fullName) == true,
      "wvaGrantedEmail": credential?.authorizedScopes.contains(.email) == true,
      "email": credential?.email,`,
  );
  return source;
}

module.exports = (config) =>
  withDangerousMod(config, [
    'ios',
    async (settings) => {
      const file = path.join(
        settings.modRequest.projectRoot,
        'node_modules/expo-apple-authentication/ios/AppleAuthenticationRequest.swift',
      );
      const source = await fs.readFile(file, 'utf8');
      const updated = addScopeFlags(source);
      if (updated !== source) await fs.writeFile(file, updated);
      return settings;
    },
  ]);
module.exports.addScopeFlags = addScopeFlags;
