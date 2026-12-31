# Mobile course and website parity

The Expo app uses `GET /api/course` (Sanctum bearer authentication) for the current course catalogue, combined week labels, recorded progress, suggested durations, guardian approval and certificate countdown. The catalogue is derived from `sea_skills_activities`, learner progress and the website's session plans. The existing `/api/sea-skills/status/{user}` remains available to older app versions.

`POST /api/course/session` accepts a published activity code or `dashboard`, `introduction`, or `contact`. It returns an HTTPS URL and a POST body containing a random, single-use ticket valid for 60 seconds. No bearer token is placed in the URL or page JavaScript. `POST /app/course/open` consumes that ticket atomically, creates a fresh web session for the same account and redirects to the published route. Only that ticket exchange is exempt from CSRF; all subsequent saves use the existing website controllers and normal CSRF protection. Revoking the app token or changing the password invalidates the linked web session on its next request. Cross-site browser requests cannot redeem the ticket; the web export opens the ordinary website sign-in instead.

Lessons are rendered by the same Blade templates, scripts and media used on the website, inside a native WebView. They are not duplicate native quiz definitions. This intentionally preserves all existing interactions, saved feedback, answer locks, crosswords, explicit written submissions, activity auto-saves, recording, reports, and guardian rules. The app refreshes its catalogue on screen focus, return to foreground and pull-to-refresh. An internet connection is required; a connection error is never shown as a successful save.

The cookie banner is omitted only for authenticated app-linked web sessions. Ordinary website visitors still see the website cookie controls.

App version 1.0.8 introduces react-native-webview and microphone/camera usage descriptions. It requires a new native build. Do not send this JavaScript to the old 1.0.7 runtime. Later server lesson changes need no app release. Existing learner records are unchanged by this integration; no database migration or seeder is needed.

Validation: `php artisan test`, app `npx tsc --noEmit`, `npx expo lint`, `node --test tests/course.test.cjs`, and Expo exports for iOS/Android/web. Feature tests cover account isolation, current content, grouped weeks, guardian restrictions, replay/expiry, password changes and revoked tokens. Live read-only checks use a temporary expiring token and remove it afterwards.
