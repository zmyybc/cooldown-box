import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/repositories/local_backup_codec.dart';
import '../../data/repositories/local_data_store.dart';
import '../../core/notifications/local_notification_service.dart';
import '../../data/repositories/local_draft_repository.dart';
import '../../data/repositories/local_item_repository.dart';
import '../../data/repositories/shared_preferences_local_data_store.dart';
import '../../data/repositories/sqlite_local_data_store.dart';
import '../../domain/entities/item.dart';
import '../../domain/entities/savings_summary.dart';
import '../../domain/enums/item_status.dart';
import '../shared/app_shell.dart';
import '../shared/providers.dart';

class SettingsPage extends ConsumerWidget {
  const SettingsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final config = ref.watch(appConfigProvider);
    final isMockMode = config.useMockRepository;
    final gatewayHealth = ref.watch(gatewayHealthProvider);
    final localStore = ref.watch(localDataStoreProvider);
    final items = ref.watch(itemStoreProvider);
    final summary = ref.watch(savingsSummaryProvider);

    return AppShell(
      title: '设置',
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
                    '运行环境',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 12),
                  _InfoRow(
                    label: '数据模式',
                    value: config.dataModeLabel,
                    highlight: isMockMode ? Colors.orange.shade700 : Colors.green.shade700,
                  ),
                  const SizedBox(height: 8),
                  _InfoRow(
                    label: 'API 目标',
                    value: config.apiTargetLabel,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    isMockMode
                        ? '当前默认使用设备本地存储。即使没有远端后端，创建、冷静期、判决和本地洞察也可以工作。'
                        : '当前页面正在按真实 API 模式工作。若数据异常，先检查本地 mock server 或远程网关是否可达。',
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                  if (!isMockMode) ...[
                    const SizedBox(height: 16),
                    const Divider(height: 1),
                    const SizedBox(height: 16),
                    Text(
                      '网关健康',
                      style: Theme.of(context).textTheme.titleSmall,
                    ),
                    const SizedBox(height: 12),
                    gatewayHealth.when(
                      data: (data) {
                        final provider = (data?['provider'] as Map?)?.cast<String, dynamic>() ??
                            const <String, dynamic>{};
                        final persistence =
                            (provider['persistence'] as Map?)?.cast<String, dynamic>() ??
                                const <String, dynamic>{};
                        final writable = persistence['writable'];

                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            _InfoRow(
                              label: '网关模式',
                              value: data?['mode']?.toString() ?? '未知',
                            ),
                            const SizedBox(height: 8),
                            _InfoRow(
                              label: 'Provider',
                              value: provider['driver']?.toString() ?? '未知',
                              highlight: Colors.blueGrey.shade700,
                            ),
                            const SizedBox(height: 8),
                            _InfoRow(
                              label: '可写状态',
                              value: writable == true ? '允许写入' : '只读或未知',
                              highlight: writable == true
                                  ? Colors.green.shade700
                                  : Colors.orange.shade700,
                            ),
                            if (persistence.isNotEmpty) ...[
                              const SizedBox(height: 8),
                              _InfoRow(
                                label: '后端信息',
                                value: _persistenceSummary(persistence),
                              ),
                            ],
                          ],
                        );
                      },
                      loading: () => const Text('正在检查 /health ...'),
                      error: (error, _) => Text('健康检查失败: $error'),
                    ),
                  ],
                ],
              ),
            ),
          ),
          if (isMockMode) ...[
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '通知测试',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      LocalNotificationService.instance.isAvailable
                          ? '本地提醒服务已初始化。'
                          : '当前环境不支持本地提醒（如 Linux 无通知守护进程时会降级）。',
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 12,
                      runSpacing: 12,
                      children: [
                        OutlinedButton(
                          onPressed: LocalNotificationService.instance.isAvailable
                              ? () {
                                  LocalNotificationService.instance.showTestNotification();
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(content: Text('已触发测试通知。')),
                                  );
                                }
                              : null,
                          child: const Text('测试本地通知'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '本地数据',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 12),
                    const Text('当前设备会保存 items、create draft 和本地总结数据。'),
                    const SizedBox(height: 12),
                    localStore.when(
                      data: (store) {
                        final hasItems = store.hasItems;
                        final hasDraft = store.hasDraft;
                        final migrationNote = _localStorageMigrationNote(store);
                        final coolingCount =
                            items.where((item) => item.status == ItemStatus.cooling).length;
                        final pendingCount =
                            items.where((item) => item.status == ItemStatus.pendingJudgment).length;
                        final completedCount = items
                            .where((item) =>
                                item.status == ItemStatus.noBuyConfirmed ||
                                item.status == ItemStatus.buyConfirmed)
                            .length;

                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            _InfoRow(
                              label: '存储驱动',
                              value: _localStorageDriverLabel(store),
                              highlight: Colors.blueGrey.shade700,
                            ),
                            const SizedBox(height: 8),
                            _InfoRow(
                              label: 'items',
                              value: hasItems ? '已保存' : '未保存',
                              highlight: hasItems ? Colors.green.shade700 : Colors.black54,
                            ),
                            const SizedBox(height: 8),
                            _InfoRow(
                              label: 'draft',
                              value: hasDraft ? '已保存' : '未保存',
                              highlight: hasDraft ? Colors.green.shade700 : Colors.black54,
                            ),
                            const SizedBox(height: 8),
                            _InfoRow(
                              label: '冷静中',
                              value: '$coolingCount 个',
                            ),
                            const SizedBox(height: 8),
                            _InfoRow(
                              label: '待判决',
                              value: '$pendingCount 个',
                            ),
                            const SizedBox(height: 8),
                            _InfoRow(
                              label: '已完成',
                              value: '$completedCount 个',
                            ),
                            if (migrationNote != null) ...[
                              const SizedBox(height: 8),
                              _InfoRow(
                                label: '迁移状态',
                                value: migrationNote,
                              ),
                            ],
                            const SizedBox(height: 8),
                            summary.when(
                              data: (data) => _InfoRow(
                                label: '已省金额',
                                value: '¥${data.totalSavedAmount.toStringAsFixed(0)} · ${data.savedCount} 次',
                                highlight: data.savedCount > 0 ? Colors.green.shade700 : null,
                              ),
                              loading: () => const Text('正在统计本地总结...'),
                              error: (error, _) => Text('本地总结读取失败: $error'),
                            ),
                            const SizedBox(height: 16),
                            Wrap(
                              spacing: 12,
                              runSpacing: 12,
                              children: [
                                OutlinedButton(
                                  onPressed: () => _showLocalDataPreview(
                                    context,
                                    store,
                                    items,
                                    summary.valueOrNull,
                                  ),
                                  child: const Text('查看本地数据'),
                                ),
                                OutlinedButton(
                                  onPressed: () => _copyLocalDataSnapshot(
                                    context,
                                    store,
                                    items,
                                    summary.valueOrNull,
                                  ),
                                  child: const Text('复制 JSON'),
                                ),
                                OutlinedButton(
                                  onPressed: () => _showImportLocalDataDialog(
                                    context,
                                    ref,
                                    store,
                                  ),
                                  child: const Text('导入 JSON'),
                                ),
                                OutlinedButton(
                                  onPressed: () => _confirmResetLocalData(context, ref, store),
                                  child: const Text('重置本地数据'),
                                ),
                                OutlinedButton(
                                  onPressed: () async {
                                    final count = await ref.read(itemStoreProvider.notifier).expireAllCoolingItems();
                                    if (!context.mounted) return;
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(content: Text('已将 $count 个冷静中商品标记为到期。')),
                                    );
                                  },
                                  child: const Text('全部立即到期'),
                                ),
                              ],
                            ),
                          ],
                        );
                      },
                      loading: () => const Text('正在初始化本地存储...'),
                      error: (error, _) => Text('无法读取本地存储: $error'),
                    ),
                  ],
                ),
              ),
            ),
          ],
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '本地联调',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 12),
                  const Text('1. 先运行仓库根目录下的 `scripts/run_flutter_local_real_api.sh server`。'),
                  const SizedBox(height: 8),
                  const Text('2. 再运行 `scripts/run_flutter_local_real_api.sh linux` 以真实 API 模式启动 Flutter。'),
                  const SizedBox(height: 8),
                  const Text('3. 如果不传 real-API 相关 dart-define，应用会默认进入本地优先模式。'),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '下一步',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    isMockMode
                        ? '下一轮应该优先验证本地优先流程的真实运行效果，再决定是否尽早升级到 SQLite/Isar。'
                        : '下一轮应该把当前 bridge 指到真实远端网关，再做 Android/iOS 真机验证。',
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

Future<void> _confirmResetLocalData(
  BuildContext context,
  WidgetRef ref,
  LocalDataStore store,
) async {
  final shouldReset = await showDialog<bool>(
    context: context,
    builder: (context) {
      return AlertDialog(
        title: const Text('重置本地数据'),
        content: const Text('这会清空设备上的 items 和 create draft，用于重新测试本地优先流程。'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('取消'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('确认清空'),
          ),
        ],
      );
    },
  );

  if (shouldReset != true || !context.mounted) return;

  await store.clearAll();
  _invalidateLocalFirstProviders(ref);

  if (!context.mounted) return;
  ScaffoldMessenger.of(context).showSnackBar(
    const SnackBar(content: Text('本地数据已清空，首页和创建页会重新从初始状态开始。')),
  );
}

Map<String, dynamic> _buildLocalDataSnapshot(
  LocalDataStore store,
  List<Item> items,
  SavingsSummary? summary,
) {
  return {
    'mode': 'local-first',
    'storage': {
      'itemsKey': LocalItemRepository.storageKey,
      'draftKey': LocalDraftRepository.storageKey,
      'hasItems': store.hasItems,
      'hasDraft': store.hasDraft,
    },
    ...store.buildSnapshot(items: items, summary: summary),
  };
}

Future<void> _showLocalDataPreview(
  BuildContext context,
  LocalDataStore store,
  List<Item> items,
  SavingsSummary? summary,
) async {
  final snapshot = _buildLocalDataSnapshot(store, items, summary);
  final prettyJson = const JsonEncoder.withIndent('  ').convert(snapshot);

  await showDialog<void>(
    context: context,
    builder: (context) {
      return AlertDialog(
        title: const Text('本地数据预览'),
        content: SizedBox(
          width: 560,
          child: SingleChildScrollView(
            child: SelectableText(
              prettyJson,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    fontFamily: 'monospace',
                  ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: prettyJson));
              if (!context.mounted) return;
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('本地 JSON 已复制到剪贴板。')),
              );
            },
            child: const Text('复制'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('关闭'),
          ),
        ],
      );
    },
  );
}

Future<void> _copyLocalDataSnapshot(
  BuildContext context,
  LocalDataStore store,
  List<Item> items,
  SavingsSummary? summary,
) async {
  final snapshot = _buildLocalDataSnapshot(store, items, summary);
  final prettyJson = const JsonEncoder.withIndent('  ').convert(snapshot);
  await Clipboard.setData(ClipboardData(text: prettyJson));

  if (!context.mounted) return;
  ScaffoldMessenger.of(context).showSnackBar(
    const SnackBar(content: Text('本地数据 JSON 已复制到剪贴板。')),
  );
}

Future<void> _showImportLocalDataDialog(
  BuildContext context,
  WidgetRef ref,
  LocalDataStore store,
) async {
  final controller = TextEditingController();
  String? errorText;

  Future<void> importJson(StateSetter setState) async {
    try {
      final imported = _parseImportSnapshot(controller.text);
      await _applyImportedSnapshot(store, imported);
      _invalidateLocalFirstProviders(ref);

      if (!context.mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('本地数据已导入，页面会按新快照重新加载。')),
      );
    } catch (error) {
      setState(() {
        errorText = '导入失败: $error';
      });
    }
  }

  final clipboardData = await Clipboard.getData('text/plain');
  final clipboardText = clipboardData?.text?.trim() ?? '';
  if (clipboardText.startsWith('{') || clipboardText.startsWith('[')) {
    controller.text = clipboardText;
  }

  if (!context.mounted) {
    controller.dispose();
    return;
  }

  await showDialog<void>(
    context: context,
    builder: (context) {
      return StatefulBuilder(
        builder: (context, setState) {
          final canImport = controller.text.trim().isNotEmpty;
          return AlertDialog(
            title: const Text('导入本地 JSON'),
            content: SizedBox(
              width: 560,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('粘贴之前导出的 JSON 快照。支持完整 snapshot，也支持只包含 items / draft 的对象。'),
                  const SizedBox(height: 12),
                  TextField(
                    controller: controller,
                    minLines: 10,
                    maxLines: 16,
                    decoration: InputDecoration(
                      hintText: '{"items": [...], "draft": {...}}',
                      border: const OutlineInputBorder(),
                      errorText: errorText,
                    ),
                    onChanged: (_) {
                      setState(() {
                        errorText = null;
                      });
                    },
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('取消'),
              ),
              FilledButton(
                onPressed: canImport ? () => importJson(setState) : null,
                child: const Text('导入'),
              ),
            ],
          );
        },
      );
    },
  );

  controller.dispose();
}

Map<String, dynamic> _parseImportSnapshot(String raw) {
  final trimmed = raw.trim();
  if (trimmed.isEmpty) {
    throw const FormatException('JSON 为空');
  }

  final decoded = jsonDecode(trimmed);
  if (decoded is! Map) {
    throw const FormatException('需要传入 JSON 对象');
  }

  final root = decoded.cast<String, dynamic>();
  final parsed = parseLocalBackupSnapshot(root);

  return {
    'items': parsed.items,
    'draft': parsed.draft,
  };
}

Future<void> _applyImportedSnapshot(
  LocalDataStore store,
  Map<String, dynamic> imported,
) async {
  final items = imported['items'] as List<Item>;
  final draft = imported['draft'] as dynamic;
  final snapshot = LocalBackupSnapshot(
    schema: localBackupSchema,
    version: localBackupVersion,
    items: items,
    draft: draft,
  );
  await store.applySnapshot(snapshot);
}

void _invalidateLocalFirstProviders(WidgetRef ref) {
  ref.invalidate(localDataStoreProvider);
  ref.invalidate(itemRepositoryProvider);
  ref.invalidate(itemStoreProvider);
  ref.invalidate(draftRepositoryProvider);
  ref.invalidate(savingsRepositoryProvider);
  ref.invalidate(savingsSummaryProvider);
}

String _localStorageDriverLabel(LocalDataStore store) {
  if (store is SqliteLocalDataStore) {
    return 'SQLite';
  }
  if (store is SharedPreferencesLocalDataStore) {
    return 'SharedPreferences';
  }
  return store.runtimeType.toString();
}

String? _localStorageMigrationNote(LocalDataStore store) {
  if (store is SqliteLocalDataStore) {
    return store.didMigrateFromSharedPreferences
        ? '已从 SharedPreferences 迁移到 SQLite'
        : 'SQLite 已就绪';
  }
  return null;
}

String _persistenceSummary(Map<String, dynamic> persistence) {
  final type = persistence['type']?.toString() ?? 'unknown';
  final path = persistence['path']?.toString();
  final baseUrl = persistence['baseUrl']?.toString();

  if (baseUrl != null && baseUrl.isNotEmpty) {
    return '$type @ $baseUrl';
  }
  if (path != null && path.isNotEmpty) {
    return '$type @ $path';
  }
  return type;
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.label,
    required this.value,
    this.highlight,
  });

  final String label;
  final String value;
  final Color? highlight;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 84,
          child: Text(
            label,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                  color: Colors.black54,
                ),
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                  color: highlight,
                  fontWeight: highlight == null ? FontWeight.w400 : FontWeight.w700,
                ),
          ),
        ),
      ],
    );
  }
}
