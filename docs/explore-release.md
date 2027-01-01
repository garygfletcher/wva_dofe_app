# Games · WVA 1.0.14

Deploy the Laravel application changes first, including routes/api.php and both session and game controllers. The standalone immersive asset deployment omits shared API files. The existing page_visibility, game_beta_testers and wartime_game_progress migrations must be applied.

Build new iOS and Android binaries from the Expo project using the production EAS profile. The generated native directories are ignored by Git. For local development regenerate the native project from app.json before testing, especially if an earlier portrait-only build is installed. The 1.0.14 binaries use separate iOS and Android runtimes. iOS build 38 includes the Games tab and screen-awake support in the binary.

## Acceptance checks

1. Turn off Wartime games in the director dashboard. Open the app as a guest and as a regular member. Check that both see eight previews without play access. Sign in as a listed beta tester and check that play is enabled. Remove tester access and foreground the app to check that play locks while the catalogue remains visible.
2. Enable Wartime games and reopen. Guests can browse and are prompted to sign in to play. Check that users missing a birthday see the birthday form and under-12s cannot play.
3. Launch a game and check rotation, sound, touch controls, the close button and Android back. The rest of the app should return to portrait. Verify that the screen stays awake in the player and normal auto-lock resumes when you leave. Viewing a cover or game menu alone should leave progress unchanged.
4. Start a chapter, switch chapters and close. Check the chapter title and number on Games. Reopen on another device with the same account and verify the latest chapter, difficulty and boat. Check a second account has independent progress.

The native app reads /api/games/catalogue for guests and /api/games for members. A POST to /api/games/{slug}/session issues a one-minute ticket for /app/course/open. The player sends the actual chapter start to /api/games/{slug}/progress using the resulting web session and CSRF token. The bearer token stays outside the player. Progress is per member and game, at chapter granularity.
