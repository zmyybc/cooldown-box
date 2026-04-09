import 'package:shared_preferences/shared_preferences.dart';

import '../../domain/entities/item.dart';
import '../../domain/entities/item_create_draft.dart';
import '../../domain/entities/savings_summary.dart';
import 'local_backup_codec.dart';
import 'local_data_store.dart';
import 'local_json_codec.dart';

class SharedPreferencesLocalDataStore implements LocalDataStore {
  SharedPreferencesLocalDataStore(this._preferences);

  static const _itemsInitializedKey = 'local_items_initialized_v1';

  final SharedPreferences _preferences;

  @override
  bool get hasItems {
    final raw = _preferences.getString(LocalDataStore.itemsStorageKey);
    if (raw == null || raw.isEmpty) {
      return false;
    }
    return decodeJsonList(raw).isNotEmpty;
  }

  @override
  bool get hasDraft => _preferences.containsKey(LocalDataStore.draftStorageKey);

  bool get hasInitializedItems =>
      _preferences.getBool(_itemsInitializedKey) ??
      _preferences.containsKey(LocalDataStore.itemsStorageKey);

  @override
  List<Item> readItems({List<Item> Function()? seedItems}) {
    final raw = _preferences.getString(LocalDataStore.itemsStorageKey);
    if (!hasInitializedItems) {
      final seeded = seedItems?.call() ?? const <Item>[];
      _preferences.setBool(_itemsInitializedKey, true);
      _preferences.setString(
        LocalDataStore.itemsStorageKey,
        encodeJsonList(seeded.map(itemToJson).toList()),
      );
      return seeded;
    }
    if (raw == null || raw.isEmpty) {
      return const <Item>[];
    }
    return decodeJsonList(raw).map(itemFromJson).toList();
  }

  @override
  Future<void> writeItems(List<Item> items) async {
    await _preferences.setBool(_itemsInitializedKey, true);
    await _preferences.setString(
      LocalDataStore.itemsStorageKey,
      encodeJsonList(items.map(itemToJson).toList()),
    );
  }

  @override
  ItemCreateDraft? readDraft() {
    final raw = _preferences.getString(LocalDataStore.draftStorageKey);
    if (raw == null || raw.isEmpty) {
      return null;
    }
    return itemCreateDraftFromJson(decodeJsonMap(raw));
  }

  @override
  Future<void> writeDraft(ItemCreateDraft draft) async {
    await _preferences.setString(
      LocalDataStore.draftStorageKey,
      encodeJson(itemCreateDraftToJson(draft)),
    );
  }

  @override
  Future<void> clearDraft() async {
    await _preferences.remove(LocalDataStore.draftStorageKey);
  }

  @override
  Future<void> clearAll() async {
    await _preferences.setBool(_itemsInitializedKey, true);
    await _preferences.setString(LocalDataStore.itemsStorageKey, encodeJsonList(const []));
    await _preferences.remove(LocalDataStore.draftStorageKey);
  }

  @override
  Map<String, dynamic> buildSnapshot({
    required List<Item> items,
    required SavingsSummary? summary,
  }) {
    return buildLocalBackupSnapshot(
      items: items,
      draft: readDraft(),
      summary: summary,
    );
  }

  @override
  Future<void> applySnapshot(LocalBackupSnapshot snapshot) async {
    await writeItems(snapshot.items);
    if (snapshot.draft == null) {
      await clearDraft();
    } else {
      await writeDraft(snapshot.draft!);
    }
  }
}
