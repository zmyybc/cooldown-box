import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../shared/app_shell.dart';
import '../shared/providers.dart';

class AchievementsPage extends ConsumerWidget {
  const AchievementsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final summary = ref.watch(savingsSummaryProvider);

    return AppShell(
      title: '行为洞察',
      child: summary.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text('加载洞察失败：$error'),
          ),
        ),
        data: (data) => ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(data.primaryInsight.title,
                        style: Theme.of(context).textTheme.titleLarge),
                    const SizedBox(height: 8),
                    Text(data.primaryInsight.badge,
                        style: Theme.of(context).textTheme.labelLarge),
                    const SizedBox(height: 12),
                    Text(data.primaryInsight.summary),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('累计省下 ¥${data.totalSavedAmount.toStringAsFixed(0)}',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    Text('已拦下 ${data.savedCount} 次冲动消费'),
                    const SizedBox(height: 8),
                    Text(data.comparisonText),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('建议有效性',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 12),
                    Text('采纳率 ${data.recommendationStats.acceptanceRate}%'),
                    Text('高风险放弃率 ${data.recommendationStats.highRiskNoBuyRate}%'),
                    Text(data.recommendationStats.insightText),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('最近趋势',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 12),
                    Text('7 天内省下 ¥${data.trendStats.last7DaysSavedAmount.toStringAsFixed(0)}'),
                    Text('30 天内省下 ¥${data.trendStats.last30DaysSavedAmount.toStringAsFixed(0)}'),
                    Text(data.trendStats.trendText),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
