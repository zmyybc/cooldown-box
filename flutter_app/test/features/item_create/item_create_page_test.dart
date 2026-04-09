import 'package:cooldown_box_mobile/domain/entities/item_create_draft.dart';
import 'package:cooldown_box_mobile/domain/enums/source_type.dart';
import 'package:cooldown_box_mobile/domain/repositories/draft_repository.dart';
import 'package:cooldown_box_mobile/features/item_create/item_create_page.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/test_provider_scope.dart';

class SpyDraftRepository implements DraftRepository {
  ItemCreateDraft? _stored;

  @override
  Future<void> clearDraft() async {
    _stored = null;
  }

  @override
  Future<ItemCreateDraft?> loadDraft() async => _stored;

  @override
  Future<void> saveDraft(ItemCreateDraft draft) async {
    _stored = draft;
  }
}

void main() {
  group('ItemCreatePage', () {
    testWidgets('validates empty title and short answers', (tester) async {
      await tester.pumpWidget(buildTestApp(child: const ItemCreatePage()));
      await tester.pumpAndSettle();

      await tester.tap(find.text('加入冷静仓'));
      await tester.pumpAndSettle();

      expect(find.text('请输入商品名称'), findsOneWidget);
    });

    testWidgets('restores draft on open', (tester) async {
      final draftRepo = SpyDraftRepository();
      await draftRepo.saveDraft(const ItemCreateDraft(
        title: '草稿商品',
        price: '199',
        needReason: '需要',
        cooldownDays: 4,
        desireLevel: 3,
        sourceType: SourceType.jd,
        answerNeedNow: '测试答案1',
        answerAfford: '测试答案2',
        answerRegret: '测试答案3',
      ));

      await tester.pumpWidget(buildTestApp(
        draftRepository: draftRepo,
        child: const ItemCreatePage(),
      ));
      await tester.pumpAndSettle();

      expect(find.text('草稿商品'), findsOneWidget);
      expect(find.text('测试答案1'), findsOneWidget);
    });
  });
}
