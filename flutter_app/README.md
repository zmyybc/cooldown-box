# Flutter App Scaffold

This directory is the starting point for the mobile rebuild described in:

- `../FLUTTER_MIGRATION_PLAN.md`
- `../MOBILE_API_SPEC.md`
- `../FLUTTER_APP_ARCHITECTURE.md`
- `../FLUTTER_BUILD_ORDER.md`

## Current state

Included:

- app shell
- router
- theme
- basic domain entities and enums
- local persisted item repository
- local persisted draft repository
- local derived savings summary repository
- screens for:
  - home
  - create
  - item detail
  - item judgment
  - achievements
  - settings
- switchable repository layer:
  - local-first by default
  - HTTP adapter available for optional remote backend wiring
- typed savings summary flow:
  - local summary by default
  - real `/v1/savings/summary` adapter ready when needed
- async UX polish for real backend mode:
  - pull-to-refresh on home
  - loading/error handling for detail and judgment
  - guarded submit flow on create
- local Linux desktop build now succeeds in real-API mode
- settings page now shows whether the app is using mock data or a real API target
- local mock server now runs through a small gateway module instead of a single inline file
- local mock server can now persist state to a JSON file between restarts
- local server startup now goes through a provider factory and a separate HTTP app layer
- provider factory now supports a read-only `snapshot` driver backed by checked-in JSON data
- provider factory now also supports an `http` driver for bridging to another `/v1/...` backend
- settings page now calls `/health` in real-API mode and shows live gateway provider details
- the `http` provider can now be configured with bearer auth, timeout, and extra headers via env vars
- default local-first persistence now uses SQLite via `LocalDataStore`
- settings page now shows local storage status and can reset on-device data for testing
- settings page now also shows local item counts and saved-total diagnostics in local-first mode
- settings page now can preview and copy a local JSON snapshot for local-first debugging
- settings page now can also import that JSON snapshot back into device storage
- local snapshot export/import is now backed by a versioned `local_backup_codec.dart`
- local repositories and settings now also share a single `local_data_store.dart` persistence layer
- that persistence layer is now an abstraction, with SQLite as the default implementation and `shared_preferences` kept as a compatibility driver

## Next steps

1. Run `flutter pub get`.
2. Use local-first mode by default:
   - `../.flutter-sdk/bin/flutter run`
3. To point at an optional real backend gateway, pass dart-defines:
   - `../.flutter-sdk/bin/flutter run --dart-define=USE_MOCK_REPOSITORY=false --dart-define=API_BASE_URL=https://your-api-host`
4. To use the local HTTP mock server, prefer the repo helper:
   - `../scripts/run_flutter_local_real_api.sh server`
   - `../scripts/run_flutter_local_real_api.sh linux`
   - server mode defaults to `../.tmp/mobile_api_state.json` so local data survives restarts
5. To validate the local-first path directly, prefer the repo helper:
   - `../scripts/run_flutter_local_first.sh linux`
   - optional: `LOCAL_STORAGE_DRIVER=shared_preferences ../scripts/run_flutter_local_first.sh linux`
6. Current local-first-ready flows:
   - item list / create / detail / judgment
   - create draft restore
   - savings summary derived locally
7. Current real-API-ready flows:
   - item list / create / detail / judgment
   - savings summary
   - savings events contract on the mock gateway
8. Verified in this repo:
   - `flutter analyze`
   - local HTTP mock server over `/v1/...`
   - `flutter build linux --debug --dart-define=USE_MOCK_REPOSITORY=false --dart-define=API_BASE_URL=http://127.0.0.1:8092`
9. Start with `lib/main.dart`.
