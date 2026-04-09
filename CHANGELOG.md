# Changelog

## 2026-04-09

### Flutter local-first diagnostics alignment pass

#### Added

- Added `PROJECT_ARCHITECTURE.md` to document the end-to-end architecture across the Mini Program, cloud functions, mobile gateway, and Flutter local-first app.
- Added local storage driver visibility on the Flutter settings page.
- Added SQLite migration-status visibility on the Flutter settings page when the SQLite driver is active.
- Added `FLUTTER_LOCAL_FIRST_RUNTIME_CHECKLIST.md` to make the next manual validation pass deterministic.
- Added `FLUTTER_LOCAL_FIRST_TEST_REPORT_TEMPLATE.md` so the runtime validation pass can be recorded in a consistent format.
- Added `scripts/run_flutter_local_first.sh` to standardize local-first Flutter runtime validation.
- Added `scripts/start_vnc_xfce.sh` and `scripts/stop_vnc_xfce.sh` to bootstrap an XFCE + TigerVNC preview desktop on the server.

#### Changed

- Updated project docs and handoff notes to reflect that local-first storage now defaults to SQLite rather than `shared_preferences`.
- Clarified the current sandbox test limitation after introducing the `sqlite3` native-asset path.
- Updated the Flutter local-first summary flow so achievements/settings refresh after item create and judgment actions instead of staying stale until a manual reload.
- Fixed the Flutter create-page draft lifecycle so a successful submit clears the persisted draft instead of accidentally restoring it again from `dispose()`.
- Fixed the default SQLite local store so an explicitly imported empty items snapshot stays empty instead of being mistaken for an uninitialized store and re-seeding demo data.
- Hardened local reset/import so SQLite snapshot metadata is cleared on full reset and the local store provider is fully invalidated after reset/import.
- Fixed local reset semantics across the persistence drivers so a user-triggered reset keeps the app empty instead of silently re-seeding demo items on the next read.
- Fixed the SharedPreferences-to-SQLite migration edge case so an intentionally empty legacy local state does not get mistaken for a first run and re-seeded.
- Fixed the create-page startup race so draft restore waits for the real local store instead of silently running against the temporary proxy repository on first open.
- Updated the local store provider lifecycle so invalidating the SQLite-backed store closes the old database handle before replacement.
- Updated local-first user-facing copy so it no longer describes persisted local mode as generic “mock” data.
- Switched the Flutter app's `sqlite3` hook to `source: system` in `flutter_app/pubspec.yaml` so offline/server Linux builds do not depend on GitHub asset downloads.
- Documented the current server-side preview path: TigerVNC on `localhost:5901`, XFCE desktop, and bundle-based Linux app launch attempts inside the remote desktop.

## 2026-04-08

### Phase 1 user-side optimization pass

#### Added

- Added `OPTIMIZATION_ROADMAP.md` to track user-centered product improvements.
- Added a top action card on the home page to surface the most urgent next step.
- Added grouped home sections for:
  - pending judgment
  - cooling
  - completed items
- Added autofill feedback UI on the item create page.
- Added reminder capability probing in `sendExpiryReminder`.
- Added reminder status visibility in the settings page.
- Added this `CHANGELOG.md` for incremental progress tracking.

#### Changed

- Expanded clipboard link detection to support more e-commerce link variants and short links.
- Improved URL parsing fallback logic for product name, price, and item ID extraction.
- Updated manual paste flow on the create page to call the URL parsing cloud function.
- Changed reminder state progression:
  - newly created items start as `COOLING`
  - expired items move reminder state to `PENDING`
- Updated the home page to prioritize `PENDING_JUDGMENT` items over passive browsing.
- Updated `STATUS.md` to reflect the Mini Program as the real product mainline.
- Updated `README.md` to reflect current implementation progress and remaining gaps.
- Updated `OPTIMIZATION_ROADMAP.md` with implementation progress notes.

#### Internal

- `sendExpiryReminder` now supports:
  - `probe`
  - single-item processing
  - batch processing
  - send-state persistence
  - retry/config-missing state tracking
  - scheduled execution mode
  - retry backoff with next-attempt timestamps
  - env-configurable template field mapping with payload preview in probe mode

#### Still pending

- Real WeChat subscription template ID configuration
- Real OCR integration for screenshot recognition
- Production scheduler configuration for reminder execution
- Smarter cooldown recommendation logic

#### Docs

- Added `REMINDER_DEPLOYMENT.md` to document env vars, probe validation, dry-run flow, and scheduled execution payloads.
- Added `REMINDER_ENV.example` and `REMINDER_SCHEDULER_PAYLOAD.json` for copyable production setup examples.

### Reminder diagnostics visibility pass

#### Added

- Added in-app reminder diagnostics on the settings page using the existing `probe` response.

#### Changed

- The reminder status card can now open a detailed modal showing:
  - template ID presence
  - template field mapping
  - payload preview
  - pending / retry / config-missing counts
  - the next recommended rollout step

### Flutter migration planning pass

#### Added

- Added `FLUTTER_MIGRATION_PLAN.md` to describe the recommended path from the current Mini Program to a single Flutter codebase for Android and iOS.
- Added `MOBILE_API_SPEC.md` to define a platform-neutral mobile contract derived from the current cloud-function behavior.
- Added `FLUTTER_APP_ARCHITECTURE.md` to define the recommended Flutter module structure, state boundaries, routing, notification seams, and feature layering.
- Added `FLUTTER_BUILD_ORDER.md` to convert the migration plan into concrete milestones and sprint order.

#### Changed

- Documented that the recommended mobile-app strategy is:
  - keep the Mini Program live
  - rebuild once in Flutter
  - preserve domain rules and insight data contracts during migration

### Flutter scaffold pass

#### Added

- Added `flutter_app/` as the starting directory for the mobile rebuild.
- Added manual Flutter scaffold files because the local environment does not have the Flutter SDK installed.
- Added a workspace-local Flutter SDK in `.flutter-sdk/`.

#### Included

- app shell
- `go_router` route graph
- app theme
- basic domain enums and entities
- mock in-memory item repository
- in-memory draft repository
- placeholder pages for home, create, detail, judgment, achievements, and settings
- generated Android and iOS wrapper projects under `flutter_app/`
- HTTP API client and repository seam for item list/create/detail/judgment
- switchable Flutter data path:
  - mock by default
  - real API via dart defines
- typed savings summary domain + repository seam
- achievements page upgraded from placeholder to real summary-based UI
- async UX pass for real backend behavior:
  - pull-to-refresh on home
  - loading/error states for item detail and judgment
  - guarded create submit with failure snackbar
- local `flutter_api_mock_server.js` for end-to-end HTTP testing of the Flutter app against the mobile API contract
- verified local `/v1/...` mock API read/write flow
- verified `flutter_app` can build a Linux debug bundle in real-API mode against the local mock server

#### Verified

- `flutter_app/` now resolves dependencies successfully with the local Flutter SDK
- `flutter analyze` passes for `flutter_app/`

### Flutter local-run ergonomics pass

#### Added

- Added in-app runtime visibility on the Flutter settings page for:
  - current data mode
  - current API target
- Added `scripts/run_flutter_local_real_api.sh` to standardize:
  - local mock server startup
  - Linux desktop real-API launch
  - `flutter analyze`

#### Changed

- `flutter_app/README.md` now documents the repo script instead of only raw launch commands.

### Mobile gateway modularization pass

#### Added

- Added `mobile_api/mock_gateway.js` as a reusable local gateway layer behind the `/v1/...` contract.
- Added `GET /v1/savings/events` on the local mobile API path.

#### Changed

- `flutter_api_mock_server.js` is now a thin entrypoint that boots the reusable gateway instead of holding all routing and data logic inline.
- The local mobile API now tracks savings events separately from items, which is closer to the real Mini Program backend model.

### Mobile gateway persistence pass

#### Added

- Added `mobile_api/file_state_store.js` so the local mobile API can persist state to JSON between restarts.

#### Changed

- `flutter_api_mock_server.js` now supports `MOBILE_API_STATE_FILE` for file-backed local state.
- `scripts/run_flutter_local_real_api.sh server` now defaults to a repo-local state file so repeat runs keep the same local API data.

### Mobile gateway provider-seam pass

#### Added

- Added `mobile_api/http_app.js` to isolate HTTP routing from provider implementation.
- Added `mobile_api/provider_factory.js` to choose the gateway provider from environment variables.

#### Changed

- `flutter_api_mock_server.js` now boots through a provider factory instead of constructing the mock gateway inline.
- The route layer no longer depends on mock-gateway internals, which is the seam needed for a future real backend adapter.

### Mobile gateway snapshot-provider pass

#### Added

- Added `mobile_api/snapshot_provider.js` as a read-only provider backed by JSON snapshot data.
- Added `mobile_api/snapshots/demo_state.json` as a stable contract fixture for local mobile API testing.

#### Changed

- `provider_factory.js` now supports `MOBILE_API_DRIVER=snapshot`.
- The local run helper now documents `MOBILE_API_SNAPSHOT_FILE` for snapshot-backed startup.

### Mobile gateway http-provider pass

#### Added

- Added `mobile_api/http_provider.js` as a read-only bridge to another `/v1/...` backend.

#### Changed

- `http_app.js` now awaits provider methods so remote async providers can plug in cleanly.
- `provider_factory.js` now supports `MOBILE_API_DRIVER=http`.
- The local run helper now documents `MOBILE_API_HTTP_BASE_URL`.
- The `http` provider now forwards create and decision writes upstream instead of rejecting them locally.

### Flutter gateway-health pass

#### Added

- Added a Flutter `gatewayHealthProvider` that calls `/health` in real-API mode.

#### Changed

- The Flutter settings page now shows live gateway mode, provider driver, write capability, and backend target details instead of only static launch config.

### Mobile gateway http-auth pass

#### Changed

- The `http` provider now supports:
  - bearer auth
  - configurable timeout
  - extra upstream headers via JSON env var
- The local run helper now passes through those upstream HTTP settings for real gateway integration.

### Mobile gateway remote-setup docs pass

#### Added

- Added `MOBILE_GATEWAY_REMOTE_SETUP.md` to document how to point the local bridge at a real remote `/v1/...` backend.
- Added `MOBILE_GATEWAY_REMOTE_ENV.example` as a copyable env template for remote bridge setup.
- Added `SESSION_HANDOFF.md` so a future Codex session can resume from the exact mobile-gateway and Flutter state without reconstructing context.
- Added `scripts/run_mobile_gateway_remote.sh` to launch the bridge from an env file.
- Added `scripts/check_mobile_gateway_bridge.sh` for a simple health/items/summary smoke check.

### Flutter local-first pivot pass

#### Added

- Added `LOCAL_FIRST_ARCHITECTURE.md` to define the preferred local-first mobile direction.
- Added `shared_preferences` as the first on-device persistence layer in `flutter_app/`.
- Added:
  - `local_item_repository.dart`
  - `local_draft_repository.dart`
  - `local_savings_repository.dart`
  - `local_json_codec.dart`

#### Changed

- Flutter now uses local persisted repositories by default instead of in-memory mock repositories.
- Local create draft state now survives app restarts.
- Local item state now survives app restarts.
- Local savings summary now derives from on-device item history by default.
- Project docs and session handoff now point to the local-first path as the main next step.
- Flutter settings now shows local storage status and supports clearing on-device test data.
- Flutter settings now also shows local item counts, pending counts, completed counts, and saved-total diagnostics.
- Flutter settings now supports previewing and copying a local JSON snapshot for local-first verification without a debugger.
- Flutter settings now supports importing a local JSON snapshot back into on-device storage for restore and test replay.
- Added `local_backup_codec.dart` so local snapshot export/import is schema-tagged and versioned instead of being ad hoc UI logic.
- Added `local_data_store.dart` so local repositories and settings share one persistence seam before any later SQLite/Isar migration.
- Split the current local persistence implementation into `LocalDataStore` + `SharedPreferencesLocalDataStore` so a future SQLite/Isar driver can be added without another app-wide refactor.

#### Environment note

- `flutter test` is blocked in the current sandbox because Flutter tester needs a localhost socket

### Phase 2 cooldown recommendation pass

#### Added

- Added first-version cooldown recommendation logic on the item create page.
- Added recommendation copy, reasons, and explicit “use recommendation” action.
- Added persistence for cooldown recommendation metadata in created items.

#### Changed

- Create flow now recommends 3-7 cooldown days based on:
  - price
  - desire level
  - source platform
  - clipboard interception context
- Recommended cooldown now auto-applies until the user manually overrides it.
- Create payload now records whether the user accepted or overrode the recommendation.

#### Refined

- Recommendation output now includes:
  - risk score
  - risk level
  - clearer recommendation wording
- Stored recommendation metadata now also includes the input snapshot used to generate the recommendation.

#### Still pending

- Tune recommendation weights using real usage feedback
- Add richer behavioral inputs beyond price/desire/source

### Phase 2 create-flow friction pass

#### Added

- Added local draft save and restore on the item create page.
- Added quick-answer chips for the three reflection questions.

#### Changed

- Optional fields on the create page can now be collapsed instead of always occupying space.
- Source, link, and purchase-reason fields now behave as supplementary input instead of blocking the main path.
- Leaving the page no longer discards in-progress input by default.
- The form now auto-focuses the next missing field when the user completes a required step.
- Reflection answers now show clearer quality hints and block overly thin responses on submit.

### Phase 3 behavior insight pass

#### Added

- Added recommendation analytics aggregation in `getSavingsSummary`.
- Added an insight card to the achievements page.

#### Changed

- Achievements page now shows:
  - recommendation adoption rate
  - manual override count
  - high-risk no-buy rate
  - generated insight copy based on user behavior
- Achievements page now also shows:
  - recent 7-day and 30-day savings trend
  - top source platform insight for saved money

#### Still pending

- Expand insight types beyond recommendation behavior
- Add trend views over time

### Metadata foundation pass

#### Added

- Added lightweight category inference at item creation time.
- Added category and recommendation-risk metadata into saved `NO_BUY_SAVED` events.

#### Purpose

- This is groundwork for future category-level insight and stronger behavioral breakdowns.

### Category insight pass

#### Added

- Added category-level savings aggregation in `getSavingsSummary`.
- Added a category insight card to the achievements page.

#### Changed

- Achievements page now shows the user's top saved category by avoided spend and count.
- Category metadata is now used directly in user-facing behavior feedback instead of being stored only for future work.
- Achievements page now also shows a ranked top-3 category list.
- Recommendation insight now compares accepted recommendations against overridden ones using final no-buy rate.
- Achievements page now also shows cross-signal combinations for `source × category` and `risk × category`.
- Item creation now captures trigger context such as entry method, time bucket, day type, and link type.
- Achievements page now also shows trigger-scene insight for top time bucket and top entry method.
- `getSavingsSummary` now ranks a single primary insight across recommendation, category, combination, and trigger-scene signals.
- Achievements page now surfaces that ranked takeaway as the top card instead of only stacking separate insights.

#### Still pending

- Add deeper cross-cutting patterns such as time-of-day + category + source
