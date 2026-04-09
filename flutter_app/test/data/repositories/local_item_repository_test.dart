import 'package:cooldown_box_mobile/data/repositories/local_item_repository.dart';
import 'package:cooldown_box_mobile/domain/entities/question_answer.dart';
import 'package:cooldown_box_mobile/domain/enums/decision_type.dart';
import 'package:cooldown_box_mobile/domain/enums/item_status.dart';
import 'package:cooldown_box_mobile/domain/enums/source_type.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../doubles/fake_local_data_store.dart';

void main() {
  group('LocalItemRepository', () {
    late FakeLocalDataStore store;
    late LocalItemRepository repository;

    setUp(() {
      store = FakeLocalDataStore();
      repository = LocalItemRepository(store);
    });

    test('listItems transitions expired COOLING to PENDING_JUDGMENT', () async {
      final now = DateTime.now();
      await repository.createItem(
        title: '键盘',
        price: 100,
        desireLevel: 3,
        cooldownDays: 1,
        sourceType: SourceType.jd,
        needReason: '需要',
        questionAnswers: const [
          QuestionAnswer(questionKey: 'q1', questionText: 'Q1', answerText: 'A1'),
          QuestionAnswer(questionKey: 'q2', questionText: 'Q2', answerText: 'A2'),
          QuestionAnswer(questionKey: 'q3', questionText: 'Q3', answerText: 'A3'),
        ],
      );

      final items = await repository.listItems();
      expect(items.first.status, ItemStatus.cooling);

      store.items = [
        items.first.copyWith(
          cooldownEndAt: now.subtract(const Duration(hours: 1)),
        ),
      ];

      final synced = await repository.listItems();
      expect(synced.first.status, ItemStatus.pendingJudgment);
    });

    test('createItem assigns auto-increment id and correct fields', () async {
      final item1 = await repository.createItem(
        title: '键盘',
        price: 100,
        desireLevel: 3,
        cooldownDays: 3,
        sourceType: SourceType.jd,
        needReason: '需要',
        questionAnswers: const [],
      );
      final item2 = await repository.createItem(
        title: '鼠标',
        price: 200,
        desireLevel: 4,
        cooldownDays: 5,
        sourceType: SourceType.taobao,
        needReason: '想要',
        questionAnswers: const [],
      );

      expect(item1.id, 'item_101');
      expect(item2.id, 'item_102');
      expect(item1.status, ItemStatus.cooling);
      expect(item1.title, '键盘');
      expect(item2.title, '鼠标');
      expect(item1.cooldownEndAt.difference(item1.createdAt).inDays, 3);
      expect(item2.cooldownEndAt.difference(item2.createdAt).inDays, 5);
    });

    test('submitDecision rejects non-PENDING_JUDGMENT status', () async {
      final item = await repository.createItem(
        title: '键盘',
        price: 100,
        desireLevel: 3,
        cooldownDays: 3,
        sourceType: SourceType.jd,
        needReason: '需要',
        questionAnswers: const [],
      );

      expect(
        () => repository.submitDecision(item.id, DecisionType.noBuy),
        throwsA(isA<StateError>().having((e) => e.message, 'message', 'Item is not ready for judgment')),
      );
    });

    test('submitDecision NO_BUY sets savedAmount and status correctly', () async {
      final item = await repository.createItem(
        title: '键盘',
        price: 299,
        desireLevel: 3,
        cooldownDays: 1,
        sourceType: SourceType.jd,
        needReason: '需要',
        questionAnswers: const [],
      );
      await repository.markReadyForJudgment(item.id);

      final updated = await repository.submitDecision(item.id, DecisionType.noBuy);
      expect(updated, isNotNull);
      expect(updated!.status, ItemStatus.noBuyConfirmed);
      expect(updated.savedAmount, 299);
      expect(updated.decisionAt, isNotNull);
    });

    test('submitDecision BUY sets actualBuyPrice and status correctly', () async {
      final item = await repository.createItem(
        title: '键盘',
        price: 399,
        desireLevel: 3,
        cooldownDays: 1,
        sourceType: SourceType.jd,
        needReason: '需要',
        questionAnswers: const [],
      );
      await repository.markReadyForJudgment(item.id);

      final updated = await repository.submitDecision(item.id, DecisionType.buy);
      expect(updated, isNotNull);
      expect(updated!.status, ItemStatus.buyConfirmed);
      expect(updated.actualBuyPrice, 399);
      expect(updated.savedAmount, 0);
      expect(updated.decisionAt, isNotNull);
    });

    test('submitDecision is idempotent across reads', () async {
      final item = await repository.createItem(
        title: '键盘',
        price: 199,
        desireLevel: 3,
        cooldownDays: 1,
        sourceType: SourceType.jd,
        needReason: '需要',
        questionAnswers: const [],
      );
      await repository.markReadyForJudgment(item.id);
      await repository.submitDecision(item.id, DecisionType.noBuy);

      expect(
        () => repository.submitDecision(item.id, DecisionType.noBuy),
        throwsA(isA<StateError>().having((e) => e.message, 'message', 'Item is not ready for judgment')),
      );

      final finalItem = await repository.getItemDetail(item.id);
      expect(finalItem!.status, ItemStatus.noBuyConfirmed);
      expect(finalItem.savedAmount, 199);
    });
  });
}
