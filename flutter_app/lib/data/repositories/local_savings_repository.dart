import '../../domain/entities/item.dart';
import '../../domain/entities/savings_summary.dart';
import '../../domain/enums/item_status.dart';
import '../../domain/repositories/item_repository.dart';
import '../../domain/repositories/savings_repository.dart';

class LocalSavingsRepository implements SavingsRepository {
  LocalSavingsRepository(this._itemRepository);

  final ItemRepository _itemRepository;

  @override
  Future<SavingsSummary> getSavingsSummary() async {
    final items = await _itemRepository.listItems();
    final savedItems = items.where((item) => item.status == ItemStatus.noBuyConfirmed).toList();

    if (savedItems.isEmpty) {
      return SavingsSummary.empty();
    }

    final totalSavedAmount =
        savedItems.fold<double>(0, (sum, item) => sum + (item.savedAmount ?? item.price));
    final savedCount = savedItems.length;
    final maxSingleSavedAmount = savedItems.fold<double>(
      0,
      (max, item) => (item.savedAmount ?? item.price) > max ? (item.savedAmount ?? item.price) : max,
    );
    final acceptedCount = savedItems.length;

    return SavingsSummary(
      totalSavedAmount: totalSavedAmount,
      savedCount: savedCount,
      maxSingleSavedAmount: maxSingleSavedAmount,
      comparisonText: totalSavedAmount >= 500 ? '相当于一顿像样的大餐' : '继续积累你的省钱成果',
      primaryInsight: const PrimaryInsight(
        code: 'local_first_working',
        title: '最值得注意',
        badge: '本地优先',
        summary: '你的关键决策和省钱记录现在可以直接保存在设备本地，不依赖远端服务才可使用。',
      ),
      recommendationStats: RecommendationStats(
        acceptedCount: acceptedCount,
        overriddenCount: 0,
        acceptanceRate: 100,
        highRiskNoBuyRate: savedCount > 0 ? 100 : 0,
        acceptedNoBuyRate: savedCount > 0 ? 100 : 0,
        overriddenNoBuyRate: 0,
        insightText: '当前这版洞察由本地历史直接计算，后续可以再叠加可选网络增强。',
      ),
      trendStats: TrendStats(
        last7DaysSavedAmount: _sumSavedSince(savedItems, const Duration(days: 7)),
        last30DaysSavedAmount: _sumSavedSince(savedItems, const Duration(days: 30)),
        last7DaysSavedCount: _countSavedSince(savedItems, const Duration(days: 7)),
        last30DaysSavedCount: _countSavedSince(savedItems, const Duration(days: 30)),
        trendText: '最近 30 天你已经成功拦下了 $savedCount 次冲动消费。',
      ),
    );
  }

  double _sumSavedSince(List<Item> items, Duration window) {
    final cutoff = DateTime.now().subtract(window);
    return items
        .where((item) => (item.decisionAt ?? item.createdAt).isAfter(cutoff))
        .fold<double>(0, (sum, item) => sum + (item.savedAmount ?? item.price));
  }

  int _countSavedSince(List<Item> items, Duration window) {
    final cutoff = DateTime.now().subtract(window);
    return items.where((item) => (item.decisionAt ?? item.createdAt).isAfter(cutoff)).length;
  }
}
