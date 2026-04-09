import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../domain/entities/item.dart';
import '../../domain/entities/question_answer.dart';
import '../../domain/enums/decision_type.dart';
import '../../domain/enums/item_status.dart';
import '../../domain/enums/source_type.dart';
import '../../domain/repositories/item_repository.dart';

class MockItemRepository extends StateNotifier<List<Item>> implements ItemRepository {
  MockItemRepository() : super(_seedItems());

  int _counter = 100;

  static List<Item> _seedItems() {
    final now = DateTime.now();
    return [
      Item(
        id: 'item_1',
        title: '机械键盘',
        price: 699,
        desireLevel: 4,
        cooldownDays: 5,
        sourceType: SourceType.jd,
        status: ItemStatus.pendingJudgment,
        needReason: '想改善打字手感',
        questionAnswers: const [
          QuestionAnswer(questionKey: 'need_now', questionText: '我真的需要它吗？', answerText: '不是现在的刚需'),
          QuestionAnswer(questionKey: 'afford', questionText: '我能轻松承担这个价格吗？', answerText: '可以买，但会挤压本月预算'),
          QuestionAnswer(questionKey: 'regret', questionText: '如果买了会后悔吗？', answerText: '很可能是短期冲动'),
        ],
        createdAt: now.subtract(const Duration(days: 6)),
        cooldownEndAt: now.subtract(const Duration(hours: 12)),
      ),
      Item(
        id: 'item_2',
        title: '露营椅',
        price: 299,
        desireLevel: 3,
        cooldownDays: 4,
        sourceType: SourceType.xiaohongshu,
        status: ItemStatus.cooling,
        needReason: '周末出去玩可能会用到',
        questionAnswers: const [
          QuestionAnswer(questionKey: 'need_now', questionText: '我真的需要它吗？', answerText: '现在还不是必需'),
          QuestionAnswer(questionKey: 'afford', questionText: '我能轻松承担这个价格吗？', answerText: '价格还可以接受'),
          QuestionAnswer(questionKey: 'regret', questionText: '如果买了会后悔吗？', answerText: '如果只用一次会后悔'),
        ],
        createdAt: now.subtract(const Duration(days: 1)),
        cooldownEndAt: now.add(const Duration(days: 3)),
      ),
    ];
  }

  @override
  Future<List<Item>> listItems() async => state;

  @override
  Future<Item?> getItemDetail(String itemId) async {
    for (final item in state) {
      if (item.id == itemId) return item;
    }
    return null;
  }

  @override
  Future<Item> createItem({
    required String title,
    required double price,
    required int desireLevel,
    required int cooldownDays,
    required SourceType sourceType,
    required String needReason,
    required List<QuestionAnswer> questionAnswers,
  }) async {
    _counter += 1;
    final now = DateTime.now();
    final item = Item(
      id: 'item_$_counter',
      title: title,
      price: price,
      desireLevel: desireLevel,
      cooldownDays: cooldownDays,
      sourceType: sourceType,
      status: ItemStatus.cooling,
      needReason: needReason,
      questionAnswers: questionAnswers,
      createdAt: now,
      cooldownEndAt: now.add(Duration(days: cooldownDays)),
    );

    state = [item, ...state];
    return item;
  }

  @override
  Future<Item?> markReadyForJudgment(String itemId) async {
    Item? updated;
    state = state.map((item) {
      if (item.id != itemId) return item;
      updated = item.copyWith(status: ItemStatus.pendingJudgment);
      return updated!;
    }).toList();
    return updated;
  }

  @override
  Future<Item?> submitDecision(String itemId, DecisionType decision) async {
    Item? updated;
    state = state.map((item) {
      if (item.id != itemId) return item;

      updated = item.copyWith(
        status: decision == DecisionType.noBuy
            ? ItemStatus.noBuyConfirmed
            : ItemStatus.buyConfirmed,
        savedAmount: decision == DecisionType.noBuy ? item.price : 0,
        actualBuyPrice: decision == DecisionType.buy ? item.price : null,
        decisionAt: DateTime.now(),
      );
      return updated!;
    }).toList();
    return updated;
  }
}
