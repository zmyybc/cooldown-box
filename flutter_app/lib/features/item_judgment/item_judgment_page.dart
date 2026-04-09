import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../domain/enums/decision_type.dart';
import '../../domain/enums/item_status.dart';
import '../shared/providers.dart';

class ItemJudgmentPage extends ConsumerWidget {
  const ItemJudgmentPage({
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
        appBar: AppBar(title: const Text('最终判决')),
        body: Center(child: Text('加载失败：$error')),
      ),
      data: (item) {
        if (item == null) {
          return const Scaffold(
            body: Center(child: Text('商品不存在')),
          );
        }

        if (item.status != ItemStatus.pendingJudgment) {
          return Scaffold(
            appBar: AppBar(title: const Text('最终判决')),
            body: const Center(
              child: Text('当前还不能判决这个商品'),
            ),
          );
        }

        Future<void> submit(DecisionType decision) async {
          try {
            await ref.read(itemStoreProvider.notifier).submitDecision(item.id, decision);
            if (context.mounted) {
              context.pop();
            }
          } on StateError catch (error) {
            if (!context.mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(error.message)),
            );
          } catch (error) {
            if (!context.mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('提交失败：$error')),
            );
          }
        }

        return Scaffold(
          appBar: AppBar(title: const Text('最终判决')),
          body: SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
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
                          const Text('现在真正的问题不是买不买得起，而是你是否真的还想要它。'),
                        ],
                      ),
                    ),
                  ),
                  const Spacer(),
                  FilledButton(
                    onPressed: () => submit(DecisionType.noBuy),
                    child: const Text('不买了'),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton(
                    onPressed: () => submit(DecisionType.buy),
                    child: const Text('还是要买'),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
