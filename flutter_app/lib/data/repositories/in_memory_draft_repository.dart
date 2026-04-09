import '../../domain/entities/item_create_draft.dart';
import '../../domain/repositories/draft_repository.dart';

class InMemoryDraftRepository implements DraftRepository {
  ItemCreateDraft? _draft;

  @override
  Future<void> clearDraft() async {
    _draft = null;
  }

  @override
  Future<ItemCreateDraft?> loadDraft() async {
    return _draft;
  }

  @override
  Future<void> saveDraft(ItemCreateDraft draft) async {
    _draft = draft;
  }
}
