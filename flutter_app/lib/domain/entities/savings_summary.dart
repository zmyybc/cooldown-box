class SavingsSummary {
  const SavingsSummary({
    required this.totalSavedAmount,
    required this.savedCount,
    required this.maxSingleSavedAmount,
    required this.comparisonText,
    required this.primaryInsight,
    required this.recommendationStats,
    required this.trendStats,
  });

  final double totalSavedAmount;
  final int savedCount;
  final double maxSingleSavedAmount;
  final String comparisonText;
  final PrimaryInsight primaryInsight;
  final RecommendationStats recommendationStats;
  final TrendStats trendStats;

  factory SavingsSummary.empty() {
    return SavingsSummary(
      totalSavedAmount: 0,
      savedCount: 0,
      maxSingleSavedAmount: 0,
      comparisonText: '先完成几次冷静决策，洞察会逐步成形',
      primaryInsight: PrimaryInsight.empty(),
      recommendationStats: RecommendationStats.empty(),
      trendStats: TrendStats.empty(),
    );
  }
}

class PrimaryInsight {
  const PrimaryInsight({
    required this.code,
    required this.title,
    required this.badge,
    required this.summary,
  });

  final String code;
  final String title;
  final String badge;
  final String summary;

  factory PrimaryInsight.empty() {
    return const PrimaryInsight(
      code: 'start',
      title: '最值得注意',
      badge: '继续记录',
      summary: '再完成几次冷静期决策，系统就能指出你最该警惕的冲动模式。',
    );
  }
}

class RecommendationStats {
  const RecommendationStats({
    required this.acceptedCount,
    required this.overriddenCount,
    required this.acceptanceRate,
    required this.highRiskNoBuyRate,
    required this.acceptedNoBuyRate,
    required this.overriddenNoBuyRate,
    required this.insightText,
  });

  final int acceptedCount;
  final int overriddenCount;
  final int acceptanceRate;
  final int highRiskNoBuyRate;
  final int acceptedNoBuyRate;
  final int overriddenNoBuyRate;
  final String insightText;

  factory RecommendationStats.empty() {
    return const RecommendationStats(
      acceptedCount: 0,
      overriddenCount: 0,
      acceptanceRate: 0,
      highRiskNoBuyRate: 0,
      acceptedNoBuyRate: 0,
      overriddenNoBuyRate: 0,
      insightText: '当前还没有足够的推荐数据。',
    );
  }
}

class TrendStats {
  const TrendStats({
    required this.last7DaysSavedAmount,
    required this.last30DaysSavedAmount,
    required this.last7DaysSavedCount,
    required this.last30DaysSavedCount,
    required this.trendText,
  });

  final double last7DaysSavedAmount;
  final double last30DaysSavedAmount;
  final int last7DaysSavedCount;
  final int last30DaysSavedCount;
  final String trendText;

  factory TrendStats.empty() {
    return const TrendStats(
      last7DaysSavedAmount: 0,
      last30DaysSavedAmount: 0,
      last7DaysSavedCount: 0,
      last30DaysSavedCount: 0,
      trendText: '继续记录，系统会开始总结你的节奏。',
    );
  }
}
