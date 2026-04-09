import '../../domain/entities/item_create_draft.dart';
import '../../domain/repositories/draft_repository.dart';
import 'local_data_store.dart';

class LocalDraftRepository implements DraftRepository {
  LocalDraftRepository(this._store);

  static const storageKey = LocalDataStore.draftStorageKey;

  final LocalDataStore _store;

  @override
  Future<void> clearDraft() => _store.clearDraft();

  @override
  Future<ItemCreateDraft?> loadDraft() async => _store.readDraft();

  @override
  Future<void> saveDraft(ItemCreateDraft draft) => _store.writeDraft(draft);
}
