# Session Handoff

## Current Position

The repo has started pivoting from backend-first mobile architecture to a local-first Flutter app.

The main architecture now in place is:

- Flutter app in `flutter_app/`
- local-first default repository path using on-device persistence
- local mobile gateway entrypoint in `flutter_api_mock_server.js`
- provider-based gateway layer in `mobile_api/`
  - `mock`
  - `snapshot`
  - `http`
- Flutter settings page reads `/health` in real-API mode and shows gateway diagnostics when remote mode is enabled
- Flutter settings page can preview and copy the local persisted JSON snapshot in local-first mode
- Flutter settings page can also import that JSON snapshot back into local storage
- Local backup/import format is now versioned in `local_backup_codec.dart`
- Local persistence now has a shared seam in `local_data_store.dart`
- Local persistence now defaults to `sqlite_local_data_store.dart`, with `shared_preferences_local_data_store.dart` kept as a compatibility driver and migration source

## What Has Been Verified

- `flutter analyze` passes for `flutter_app/`
- local-first repositories are wired as the default Flutter path
- Linux debug bundle builds successfully in real-API mode
- local `mock` provider supports reads and writes
- local `snapshot` provider supports stable read-only data
- local `http` provider can:
  - read through to another `/v1/...` backend
  - forward `POST /v1/items`
  - forward `POST /v1/items/:id/decision`
  - expose auth/header/timeout metadata via `/health`

## Most Important Files

- `flutter_app/lib/features/settings/settings_page.dart`
- `flutter_app/lib/features/shared/providers.dart`
- `flutter_app/lib/data/repositories/local_item_repository.dart`
- `flutter_app/lib/data/repositories/local_draft_repository.dart`
- `flutter_app/lib/data/repositories/local_savings_repository.dart`
- `flutter_app/lib/data/repositories/local_backup_codec.dart`
- `flutter_app/lib/data/repositories/local_data_store.dart`
- `flutter_app/lib/data/repositories/shared_preferences_local_data_store.dart`
- `LOCAL_FIRST_ARCHITECTURE.md`
- `mobile_api/http_app.js`
- `mobile_api/provider_factory.js`
- `mobile_api/http_provider.js`
- `scripts/run_flutter_local_real_api.sh`
- `scripts/run_mobile_gateway_remote.sh`
- `scripts/check_mobile_gateway_bridge.sh`
- `MOBILE_GATEWAY_REMOTE_SETUP.md`
- `MOBILE_GATEWAY_REMOTE_ENV.example`

## Immediate Next Step

The next session should continue the local-first Flutter path instead of expanding more bridge infrastructure.

The next real task is:

1. verify local-first behavior in Flutter runtime
   - use the settings page JSON preview/copy/import actions to confirm persisted items and draft state
2. validate the default SQLite path in runtime and decide whether it is enough or whether to move further to Isar
3. keep network usage optional:
   - OCR
   - richer link parsing
   - optional sync/backup
4. leave the HTTP bridge available as an integration path, not the main dependency
5. use `FLUTTER_LOCAL_FIRST_RUNTIME_CHECKLIST.md` as the runtime validation script for the next manual pass
6. record outcomes in `FLUTTER_LOCAL_FIRST_TEST_REPORT_TEMPLATE.md`
7. prefer `scripts/run_flutter_local_first.sh linux` for the local-first validation run

## What Is Still Missing

- runtime validation of the local-first Flutter flow on device or desktop UI
- confirm the SQLite default path behaves correctly on desktop/device and decide whether a later Isar migration is worth the extra complexity
- optional network-helper adapters for OCR and URL enrichment
- optional backup/sync design if multi-device restore becomes necessary

## Important Notes

- Local ports used during validation included `8095`, `8096`, `8098`, and `8099`.
- Server-side VNC preview currently uses `localhost:5901` on display `:1`.
- Some older local server processes may still be running and can serve stale state.
- When validating localhost requests in this environment, use:
  - `curl --noproxy '*' ...`
- `flutter test` is still blocked here in this environment; after adding `sqlite3`, Dart native-asset setup also tries to write under a read-only `~/.dart-tool`.
- For Linux desktop preview on this server:
  - `xrdp` is not the preferred path because the host is not running `systemd`
  - use `scripts/start_vnc_xfce.sh` and SSH tunneling to `localhost:5901`
  - current VNC runtime home is under `/tmp/codex-vnc-home` because `/home/tiger` is read-only in this environment
  - `libsqlite3-dev` was installed so the system-SQLite local-first build can resolve `libsqlite3.so`
  - `/usr/lib/llvm-18/bin/ld` was symlinked to `/usr/bin/ld` so Flutter native-asset builds can find a linker on this host

## If Restarting Codex

Start by reading:

1. `SESSION_HANDOFF.md`
2. `STATUS.md`
3. `LOCAL_FIRST_ARCHITECTURE.md`
4. `flutter_app/README.md`
5. `FLUTTER_LOCAL_FIRST_RUNTIME_CHECKLIST.md`

Then continue with the local-first Flutter path, using the remote bridge only when optional integration is actually needed.
