# Apple Wallet membership

Version 1.0.9 adds a local iOS Expo module backed by PassKit. The Add to Apple Wallet
button appears only on My Account for every signed-in membership type.
The embedded website dashboard hides its Wallet card for app sessions; browser
dashboards still offer Wallet. Wallet links remain intercepted to avoid WebView downloads.

The app requests `/api/membership/apple-wallet` with the existing bearer token in the
Authorization header. The signed pass remains in memory and is handed to
`PKAddPassesViewController`. No authentication token is included in a URL or pass.
The server determines the member from authentication; no member ID is sent.

Apple displays its own Add/Cancel sheet. Success is reported only when PassKit confirms
the pass is in Wallet after the sheet closes. Network, expired-session, throttling,
invalid-pass and unavailable-Wallet errors are handled without claiming the card was saved.

The native module is in `modules/wva-wallet`. Expo autolinks it from `modules/` during
prebuild. This requires a fresh iOS binary; it cannot be installed by an OTA update into
1.0.8. Version 1.0.9 has a separate app-version runtime. No Wallet payment entitlement
or payment-card provisioning is involved; this is an ordinary signed membership pass.

Checks: TypeScript, Expo lint, Node API tests, iOS JS export and the EAS native iOS build.
Device smoke test: sign in, select Add to Apple Wallet, inspect the membership name/ID,
try Cancel, reopen and Add, then check the card in Wallet. Also try the button in the
embedded dashboard and verify that expired-login/network errors permit retry.

Validation on 11 December 2026: EAS production build 87fac2a0-3b09-45df-9977-526d24467ed3
completed as 1.0.9 (12). Its IPA includes React, ReactNativeDependencies and Hermes.
The local simulator initially missed React.framework because its generated CocoaPods
embedding list was stale; rerunning pod install and rebuilding fixed launch. Signed
in on iPhone 16 Pro / iOS 18.3 simulator, opened the native membership pass, selected
Add and received the PassKit-backed saved confirmation. Physical-device testing remains.
Expo submission 25de0adc-c2ac-468e-b34f-e640e70c4eaa failed on Apple's required-agreement
check before upload. This build is not yet available through TestFlight or the App Store.
