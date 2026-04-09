import '../../domain/entities/item.dart';
import '../../domain/entities/item_create_draft.dart';
import '../../domain/entities/savings_summary.dart';
import 'local_backup_codec.dart';

abstract class LocalDataStore {
  static const itemsStorageKey = 'local_items_v1';
  static const draftStorageKey = 'item_create_draft_v1';

  bool get hasItems;
  bool get hasDraft;

  List<Item> readItems({List<Item> Function()? seedItems});
  Future<void> writeItems(List<Item> items);

  ItemCreateDraft? readDraft();
  Future<void> writeDraft(ItemCreateDraft draft);
  Future<void> clearDraft();
  Future<void> clearAll();

  Map<String, dynamic> buildSnapshot({
    required List<Item> items,
    required SavingsSummary? summary,
  });

  Future<void> applySnapshot(LocalBackupSnapshot snapshot);
}
