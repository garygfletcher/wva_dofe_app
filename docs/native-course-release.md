# Native course release — 1.0.10

Lessons now render with React Native controls from `/api/course/lessons/{code}`. Website templates remain the content source; server adapters grade challenges and use the existing website progress fields. YouTube is embedded as a video player, not a whole lesson page.

Includes native questions, green/red feedback and locked correct answers, higher/lower cards, crossword grids and highlighted tips, ocean selection, beach placement, signal practice, manually saved writing, time logging and the vessel project recorder. Home and Activities have distinct layouts. My dashboard opens My Account; the membership Wallet button remains in My Account only.

Native modules added: expo-audio, expo-file-system and react-native-svg. Runtime follows app version; this release needs the 1.0.10 binary and must not be sent to 1.0.9 as an OTA update.

Validation: TypeScript, scoped ESLint and website course/API tests (42 tests, 677 assertions). Simulator checks covered native lesson loading, restored answers, Activities navigation, section jumps, project input and crossword tips. Microphone recording requires physical-device acceptance: this Mac's simulator failed with CoreAudio reporting zero input channels and an unavailable audio device. No test recording was uploaded.

Release build: iOS 1.0.10 (15), EAS build 6294d085-0f68-43a0-bf25-8357d420a301. This supersedes build 14, which did not include the final navigation and recording changes.

Apple submission a09e2b2e-3ee7-43f1-9cb1-39eb61324bcc returned FINISHED with no error on 11 December 2026. App Store Connect processing and TestFlight availability are separate from upload completion. Android has not been rebuilt/submitted as part of this release.
