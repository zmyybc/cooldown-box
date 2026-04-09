import '../../domain/entities/savings_summary.dart';
import '../../domain/repositories/savings_repository.dart';

class MockSavingsRepository implements SavingsRepository {
  @override
  Future<SavingsSummary> getSavingsSummary() async {
    return const SavingsSummary(
      totalSavedAmount: 998,
      savedCount: 4,
      maxSingleSavedAmount: 699,
      comparisonText: '相当于一顿像样的大餐',
      primaryInsight: PrimaryInsight(
        code: 'recommendation_effective',
        title: '最值得注意',
        badge: '建议有效',
        summary: '当你采纳建议冷静期时，最后选择不买的概率明显更高。',
      ),
      recommendationStats: RecommendationStats(
        acceptedCount: 3,
        overriddenCount: 1,
        acceptanceRate: 75,
        highRiskNoBuyRate: 66,
        acceptedNoBuyRate: 66,
        overriddenNoBuyRate: 0,
        insightText: '你大多数时候愿意接受建议，而且接受建议后的结果更理性。',
      ),
      trendStats: TrendStats(
        last7DaysSavedAmount: 699,
        last30DaysSavedAmount: 998,
        last7DaysSavedCount: 1,
        last30DaysSavedCount: 4,
        trendText: '最近 30 天你已经成功拦下了 4 次冲动消费。',
      ),
    );
  }
}
