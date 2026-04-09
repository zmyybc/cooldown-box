import '../../domain/entities/savings_summary.dart';
import '../../domain/repositories/savings_repository.dart';
import '../datasources/remote/savings_remote_datasource.dart';

class ApiSavingsRepository implements SavingsRepository {
  ApiSavingsRepository(this._remoteDataSource);

  final SavingsRemoteDataSource _remoteDataSource;

  @override
  Future<SavingsSummary> getSavingsSummary() async {
    final data = await _remoteDataSource.getSavingsSummary();

    final primary = data['primaryInsight'] as Map<String, dynamic>? ?? const {};
    final recommendation =
        data['recommendationStats'] as Map<String, dynamic>? ?? const {};
    final trend = data['trendStats'] as Map<String, dynamic>? ?? const {};

    return SavingsSummary(
      totalSavedAmount: (data['totalSavedAmount'] as num?)?.toDouble() ?? 0,
      savedCount: (data['savedCount'] as num?)?.toInt() ?? 0,
      maxSingleSavedAmount:
          (data['maxSingleSavedAmount'] as num?)?.toDouble() ?? 0,
      comparisonText: data['comparisonText']?.toString() ?? '',
      primaryInsight: PrimaryInsight(
        code: primary['code']?.toString() ?? '',
        title: primary['title']?.toString() ?? '最值得注意',
        badge: primary['badge']?.toString() ?? '',
        summary: primary['summary']?.toString() ?? '',
      ),
      recommendationStats: RecommendationStats(
        acceptedCount: (recommendation['acceptedCount'] as num?)?.toInt() ?? 0,
        overriddenCount:
            (recommendation['overriddenCount'] as num?)?.toInt() ?? 0,
        acceptanceRate:
            (recommendation['acceptanceRate'] as num?)?.toInt() ?? 0,
        highRiskNoBuyRate:
            (recommendation['highRiskNoBuyRate'] as num?)?.toInt() ?? 0,
        acceptedNoBuyRate:
            (recommendation['acceptedNoBuyRate'] as num?)?.toInt() ?? 0,
        overriddenNoBuyRate:
            (recommendation['overriddenNoBuyRate'] as num?)?.toInt() ?? 0,
        insightText: recommendation['insightText']?.toString() ?? '',
      ),
      trendStats: TrendStats(
        last7DaysSavedAmount:
            (trend['last7DaysSavedAmount'] as num?)?.toDouble() ?? 0,
        last30DaysSavedAmount:
            (trend['last30DaysSavedAmount'] as num?)?.toDouble() ?? 0,
        last7DaysSavedCount:
            (trend['last7DaysSavedCount'] as num?)?.toInt() ?? 0,
        last30DaysSavedCount:
            (trend['last30DaysSavedCount'] as num?)?.toInt() ?? 0,
        trendText: trend['trendText']?.toString() ?? '',
      ),
    );
  }
}
