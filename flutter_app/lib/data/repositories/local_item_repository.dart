import '../../domain/entities/item.dart';
import '../../domain/entities/question_answer.dart';
import '../../domain/enums/decision_type.dart';
import '../../domain/enums/item_status.dart';
import '../../domain/enums/source_type.dart';
import '../../domain/repositories/item_repository.dart';
import 'local_data_store.dart';

class LocalItemRepository implements ItemRepository {
  LocalItemRepository(this._store);

  static const storageKey = LocalDataStore.itemsStorageKey;

  final LocalDataStore _store;

  @override
  Future<List<Item>> listItems() async {
    final items = _readItems();
    final now = DateTime.now();
    var changed = false;

    final synced = items.map((item) {
      if (item.status == ItemStatus.cooling && item.cooldownEndAt.isBefore(now)) {
        changed = true;
        return item.copyWith(status: ItemStatus.pendingJudgment);
      }
      return item;
    }).toList();

    if (changed) {
      await _writeItems(synced);
    }

    return synced;
  }

  @override
  Future<Item?> getItemDetail(String itemId) async {
    final items = await listItems();
    for (final item in items) {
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
    final items = _readItems();
    final nextId = _nextItemId(items);
    final now = DateTime.now();
    final item = Item(
      id: nextId,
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

    await _writeItems([item, ...items]);
    return item;
  }

  @override
  Future<Item?> markReadyForJudgment(String itemId) async {
    final items = _readItems();
    Item? updated;
    final nextItems = items.map((item) {
      if (item.id != itemId) return item;
      updated = item.copyWith(status: ItemStatus.pendingJudgment);
      return updated!;
    }).toList();
    await _writeItems(nextItems);
    return updated;
  }

  @override
  Future<Item?> submitDecision(String itemId, DecisionType decision) async {
    final items = _readItems();
    final item = items.firstWhere(
      (i) => i.id == itemId,
      orElse: () => throw StateError('Item not found'),
    );
    if (item.status != ItemStatus.pendingJudgment) {
      throw StateError('Item is not ready for judgment');
    }

    Item? updated;
    final nextItems = items.map((i) {
      if (i.id != itemId) return i;
      updated = i.copyWith(
        status: decision == DecisionType.noBuy
            ? ItemStatus.noBuyConfirmed
            : ItemStatus.buyConfirmed,
        savedAmount: decision == DecisionType.noBuy ? i.price : 0,
        actualBuyPrice: decision == DecisionType.buy ? i.price : null,
        decisionAt: DateTime.now(),
      );
      return updated!;
    }).toList();
    await _writeItems(nextItems);
    return updated;
  }

  Future<void> clearAll() async {
    await _store.clearAll();
  }

  List<Item> _readItems() {
    return _store.readItems(seedItems: _seedItems);
  }

  Future<void> _writeItems(List<Item> items) async {
    await _store.writeItems(items);
  }

  String _nextItemId(List<Item> items) {
    var maxCounter = 100;
    for (final item in items) {
      final id = item.id;
      if (!id.startsWith('item_')) continue;
      final parsed = int.tryParse(id.substring(5));
      if (parsed != null && parsed > maxCounter) {
        maxCounter = parsed;
      }
    }
    return 'item_${maxCounter + 1}';
  }

  List<Item> _seedItems() {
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
}
