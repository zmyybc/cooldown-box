# Flutter Local-First Runtime Checklist

Use this checklist on a normal Flutter host after the local-first persistence fixes in the current repo state.

## Launch

1. Run `flutter pub get` in `flutter_app/`.
2. Start the app in local-first mode:
   - `../scripts/run_flutter_local_first.sh linux`
3. Open the settings page and confirm:
   - data mode is `本地优先`
   - storage driver is the expected local driver

## Reset And Empty-State Validation

1. Tap `重置本地数据`.
2. Confirm the home page stays empty.
3. Return to settings and confirm:
   - `items` shows `未保存` or zero effective items
   - counts remain zero
4. Restart the app.
5. Confirm demo items do not come back after restart (SQLite driver marks the store as initialized even when empty, preventing re-seeding).

## Empty Snapshot Import Validation

1. Import a JSON snapshot with an empty items list, for example:

```json
{
  "schema": "cooldown_box_local_backup",
  "version": 1,
  "items": [],
  "draft": null
}
```

2. Confirm the app stays empty.
3. Restart the app.
4. Confirm the app is still empty.

## Draft Restore Validation

1. Open the create page immediately after a cold launch.
2. Confirm the page does not lose draft restore because of store initialization timing.
3. Enter partial form data.
4. Leave the page without submitting.
5. Reopen the create page.
6. Confirm the draft restored correctly.

## Successful Submit Validation

1. Submit a valid item from the create page.
2. Reopen the create page.
3. Confirm the previous draft is gone.
4. Confirm the new item appears on the home page.

## Summary Refresh Validation

1. Create an item.
2. Use `模拟到期` if needed.
3. Submit a final judgment.
4. Confirm settings and achievements update without requiring a manual reload or app restart.

## Local Notification Validation

1. Create an item with a 3-day (or longer) cooldown.
2. Go to Settings and tap `测试本地通知`.
3. Confirm a test notification appears (on supported platforms).
4. If your platform supports scheduled notifications (Android / iOS / macOS):
   - Background or close the app.
   - Wait until the item's cooldown ends (or adjust system time in a simulator).
   - Confirm a "冷静期结束" notification appears.
   - Tap the notification and verify it routes to the judgment page.
5. On Linux desktop or unsupported environments, expect graceful degradation: the app continues to work, but scheduled notifications may not surface.

## Persistence Validation

1. After creating and judging at least one item, restart the app.
2. Confirm:
   - items persist
   - draft persistence behaves as expected
   - achievements/settings still reflect the saved local state

## JSON Export / Import Round Trip

1. Use `查看本地数据` or `复制 JSON`.
2. Save the exported snapshot.
3. Reset local data.
4. Import the exported snapshot.
5. Confirm items, draft, and derived summary return to the expected state.

## Optional SQLite Migration Validation

Run this only if testing migration from the compatibility driver:

1. Start with `LOCAL_STORAGE_DRIVER=shared_preferences`.
2. Create local data, including the case where local items are intentionally empty.
3. Relaunch with the default SQLite driver.
4. Confirm:
   - existing data migrates
   - intentionally empty state stays empty
   - demo items do not reappear during migration
