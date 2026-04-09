import 'package:cooldown_box_mobile/data/repositories/local_item_repository.dart';
import 'package:cooldown_box_mobile/data/repositories/local_savings_repository.dart';
import 'package:cooldown_box_mobile/domain/entities/item.dart';
import 'package:cooldown_box_mobile/domain/enums/item_status.dart';
import 'package:cooldown_box_mobile/domain/enums/source_type.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../doubles/fake_local_data_store.dart';

void main() {
  group('LocalSavingsRepository', () {
    late FakeLocalDataStore store;
    late LocalItemRepository itemRepository;
    late LocalSavingsRepository savingsRepository;

    setUp(() {
      store = FakeLocalDataStore();
      itemRepository = LocalItemRepository(store);
      savingsRepository = LocalSavingsRepository(itemRepository);
    });

    test('returns empty summary when no saved items', () async {
      await itemRepository.createItem(
        title: '键盘',
        price: 100,
        desireLevel: 3,
        cooldownDays: 1,
        sourceType: SourceType.jd,
        needReason: '需要',
        questionAnswers: const [],
      );

      final summary = await savingsRepository.getSavingsSummary();
      expect(summary.savedCount, 0);
      expect(summary.totalSavedAmount, 0);
    });

    test('calculates totals and max single amount correctly', () async {
      final now = DateTime.now();
      store.hasInitializedItems = true;
      store.items = [
        _buildSavedItem(id: 'item_1', price: 100, decisionAt: now),
        _buildSavedItem(id: 'item_2', price: 250, decisionAt: now),
        _buildSavedItem(id: 'item_3', price: 50, decisionAt: now),
        _buildCoolingItem(id: 'item_4'),
      ];

      final summary = await savingsRepository.getSavingsSummary();
      expect(summary.savedCount, 3);
      expect(summary.totalSavedAmount, 400);
      expect(summary.maxSingleSavedAmount, 250);
      expect(summary.comparisonText, '相当于一顿像样的大餐');
    });

    test('aggregates 7-day and 30-day windows', () async {
      final now = DateTime.now();
      store.hasInitializedItems = true;
      store.items = [
        _buildSavedItem(
          id: 'item_old',
          price: 100,
          decisionAt: now.subtract(const Duration(days: 15)),
        ),
        _buildSavedItem(
          id: 'item_7d',
          price: 200,
          decisionAt: now.subtract(const Duration(days: 3)),
        ),
        _buildSavedItem(
          id: 'item_30d',
          price: 300,
          decisionAt: now.subtract(const Duration(days: 20)),
        ),
      ];

      final summary = await savingsRepository.getSavingsSummary();
      expect(summary.trendStats.last7DaysSavedAmount, 200);
      expect(summary.trendStats.last7DaysSavedCount, 1);
      expect(summary.trendStats.last30DaysSavedAmount, 500);
      expect(summary.trendStats.last30DaysSavedCount, 2);
    });
  });
}

Item _buildSavedItem({
  required String id,
  required double price,
  required DateTime decisionAt,
}) {
  final now = DateTime.now();
  return Item(
    id: id,
    title: '商品 $id',
    price: price,
    desireLevel: 3,
    cooldownDays: 1,
    sourceType: SourceType.jd,
    status: ItemStatus.noBuyConfirmed,
    needReason: '需要',
    questionAnswers: const [],
    savedAmount: price,
    decisionAt: decisionAt,
    createdAt: now.subtract(const Duration(days: 2)),
    cooldownEndAt: now.subtract(const Duration(days: 1)),
  );
}

Item _buildCoolingItem({
  required String id,
}) {
  final now = DateTime.now();
  return Item(
    id: id,
    title: '商品 $id',
    price: 99,
    desireLevel: 3,
    cooldownDays: 3,
    sourceType: SourceType.taobao,
    status: ItemStatus.cooling,
    needReason: '想要',
    questionAnswers: const [],
    createdAt: now,
    cooldownEndAt: now.add(const Duration(days: 3)),
  );
}
