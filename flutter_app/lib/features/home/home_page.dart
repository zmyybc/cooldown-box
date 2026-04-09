import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router/route_names.dart';
import '../../core/utils/time_format.dart';
import '../../domain/enums/item_status.dart';
import '../shared/app_shell.dart';
import '../shared/providers.dart';

class HomePage extends ConsumerWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final items = ref.watch(itemStoreProvider);
    final pending = items.where((item) => item.status == ItemStatus.pendingJudgment).toList();
    final cooling = items.where((item) => item.status == ItemStatus.cooling).toList();
    final completed = items.where((item) => item.status == ItemStatus.noBuyConfirmed || item.status == ItemStatus.buyConfirmed).toList();

    return AppShell(
      title: '省钱任意门',
      child: RefreshIndicator(
        onRefresh: () => ref.read(itemStoreProvider.notifier).load(),
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      pending.isNotEmpty ? '现在最重要' : '当前节奏稳定',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      pending.isNotEmpty
                          ? '有 ${pending.length} 个商品已经到期，应该尽快做最终判决。'
                          : '当前没有待判决商品，可以继续把冲动消费关进冷静仓。',
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            _Section(
              title: '待判决',
              children: pending.map((item) => ListTile(
                tileColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                title: Text(item.title),
                subtitle: Text('¥${item.price.toStringAsFixed(0)}'),
                trailing: FilledButton(
                  onPressed: () => context.pushNamed(RouteNames.itemJudgment, pathParameters: {'itemId': item.id}),
                  child: const Text('去判决'),
                ),
                onTap: () => context.pushNamed(RouteNames.itemDetail, pathParameters: {'itemId': item.id}),
              )).toList(),
            ),
            _Section(
              title: '冷静中',
              children: cooling.map((item) => ListTile(
                tileColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                title: Text(item.title),
                subtitle: Text('${formatRemainingTime(item.cooldownEndAt)} · ¥${item.price.toStringAsFixed(0)}'),
                trailing: TextButton(
                  onPressed: () => ref.read(itemStoreProvider.notifier).markReadyForJudgment(item.id),
                  child: const Text('模拟到期'),
                ),
                onTap: () => context.pushNamed(RouteNames.itemDetail, pathParameters: {'itemId': item.id}),
              )).toList(),
            ),
            _Section(
              title: '已完成',
              children: completed.map((item) => ListTile(
                tileColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                title: Text(item.title),
                subtitle: Text(item.status == ItemStatus.noBuyConfirmed ? '已放弃购买' : '已确认购买'),
                onTap: () => context.pushNamed(RouteNames.itemDetail, pathParameters: {'itemId': item.id}),
              )).toList(),
            ),
          ],
        ),
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({
    required this.title,
    required this.children,
  });

  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Text(title, style: Theme.of(context).textTheme.titleMedium),
          ),
          if (children.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: Text('还没有内容'),
              ),
            )
          else
            ...children.map((child) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: child,
            )),
        ],
      ),
    );
  }
}
