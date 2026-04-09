import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router/route_names.dart';
import '../../core/utils/time_format.dart';
import '../../domain/enums/item_status.dart';
import '../shared/providers.dart';

class ItemDetailPage extends ConsumerWidget {
  const ItemDetailPage({
    super.key,
    required this.itemId,
  });

  final String itemId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final itemAsync = ref.watch(itemDetailProvider(itemId));

    return itemAsync.when(
      loading: () => const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      ),
      error: (error, _) => Scaffold(
        appBar: AppBar(title: const Text('商品详情')),
        body: Center(child: Text('加载失败：$error')),
      ),
      data: (item) {
        if (item == null) {
          return const Scaffold(
            body: Center(child: Text('商品不存在')),
          );
        }

        return Scaffold(
          appBar: AppBar(title: Text(item.title)),
          body: SafeArea(
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item.title, style: Theme.of(context).textTheme.headlineSmall),
                        const SizedBox(height: 8),
                        Text('¥${item.price.toStringAsFixed(0)}'),
                        const SizedBox(height: 8),
                        Text('状态：${_statusLabel(item.status)}'),
                        const SizedBox(height: 8),
                        Text('冷静期：${item.cooldownDays} 天'),
                        if (item.status == ItemStatus.cooling) ...[
                          const SizedBox(height: 8),
                          Text(formatRemainingTime(item.cooldownEndAt)),
                        ],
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
                        Text('灵魂三问', style: Theme.of(context).textTheme.titleMedium),
                        const SizedBox(height: 12),
                        ...item.questionAnswers.map((answer) => Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Text('${answer.questionText}\n${answer.answerText}'),
                        )),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                if (item.status == ItemStatus.pendingJudgment)
                  FilledButton(
                    onPressed: () => context.pushNamed(RouteNames.itemJudgment, pathParameters: {'itemId': item.id}),
                    child: const Text('进入最终判决'),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  String _statusLabel(ItemStatus status) {
    switch (status) {
      case ItemStatus.cooling:
        return '冷静中';
      case ItemStatus.pendingJudgment:
        return '待判决';
      case ItemStatus.noBuyConfirmed:
        return '已放弃购买';
      case ItemStatus.buyConfirmed:
        return '已确认购买';
    }
  }
}
