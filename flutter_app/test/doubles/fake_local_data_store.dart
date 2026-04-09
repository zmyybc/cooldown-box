import 'package:cooldown_box_mobile/data/repositories/local_backup_codec.dart';
import 'package:cooldown_box_mobile/data/repositories/local_data_store.dart';
import 'package:cooldown_box_mobile/domain/entities/item.dart';
import 'package:cooldown_box_mobile/domain/entities/item_create_draft.dart';
import 'package:cooldown_box_mobile/domain/entities/savings_summary.dart';

class FakeLocalDataStore implements LocalDataStore {
  FakeLocalDataStore({
    List<Item>? initialItems,
    this.initialDraft,
  }) : items = initialItems?.toList() ?? [] {
    hasInitializedItems = items.isNotEmpty;
  }

  List<Item> items;
  ItemCreateDraft? initialDraft;
  bool hasInitializedItems = false;

  @override
  bool get hasItems => hasInitializedItems;

  @override
  bool get hasDraft => initialDraft != null;

  @override
  List<Item> readItems({List<Item> Function()? seedItems}) {
    if (!hasInitializedItems) {
      final seeded = seedItems?.call() ?? <Item>[];
      if (seeded.isNotEmpty) {
        hasInitializedItems = true;
        items = seeded.toList();
      }
      return seeded.toList();
    }
    return items.toList();
  }

  @override
  Future<void> writeItems(List<Item> newItems) async {
    hasInitializedItems = true;
    items = newItems.toList();
  }

  @override
  ItemCreateDraft? readDraft() => initialDraft;

  @override
  Future<void> writeDraft(ItemCreateDraft draft) async {
    initialDraft = draft;
  }

  @override
  Future<void> clearDraft() async {
    initialDraft = null;
  }

  @override
  Future<void> clearAll() async {
    hasInitializedItems = true;
    items = <Item>[];
    initialDraft = null;
  }

  @override
  Map<String, dynamic> buildSnapshot({
    required List<Item> items,
    required SavingsSummary? summary,
  }) {
    return buildLocalBackupSnapshot(
      items: items,
      draft: initialDraft,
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
