import '../entities/item_create_draft.dart';

abstract class DraftRepository {
  Future<ItemCreateDraft?> loadDraft();
  Future<void> saveDraft(ItemCreateDraft draft);
  Future<void> clearDraft();
}
