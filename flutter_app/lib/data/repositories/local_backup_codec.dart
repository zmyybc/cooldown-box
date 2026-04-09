import '../../domain/entities/item.dart';
import '../../domain/entities/item_create_draft.dart';
import '../../domain/entities/savings_summary.dart';
import 'local_json_codec.dart';

const localBackupSchema = 'cooldown_box_local_backup';
const localBackupVersion = 1;

Map<String, dynamic> buildLocalBackupSnapshot({
  required List<Item> items,
  required ItemCreateDraft? draft,
  required SavingsSummary? summary,
}) {
  return {
    'schema': localBackupSchema,
    'version': localBackupVersion,
    'generatedAt': DateTime.now().toIso8601String(),
    'itemsCount': items.length,
    'items': items.map(itemToJson).toList(),
    'draft': draft == null ? null : itemCreateDraftToJson(draft),
    'summary': summary == null ? null : savingsSummaryToJson(summary),
  };
}

LocalBackupSnapshot parseLocalBackupSnapshot(Map<String, dynamic> root) {
  final schema = root['schema'] as String?;
  final version = root['version'] as int?;
  final itemsValue = root.containsKey('items') ? root['items'] : null;
  final draftValue = root.containsKey('draft') ? root['draft'] : null;

  if (schema != null && schema != localBackupSchema) {
    throw const FormatException('不支持的 backup schema');
  }
  if (version != null && version > localBackupVersion) {
    throw const FormatException('backup 版本高于当前应用可识别版本');
  }
  if (itemsValue != null && itemsValue is! List) {
    throw const FormatException('items 必须是数组');
  }
  if (draftValue != null && draftValue is! Map) {
    throw const FormatException('draft 必须是对象或 null');
  }

  final itemMaps = (itemsValue as List? ?? const [])
      .whereType<Map>()
      .map((entry) => entry.cast<String, dynamic>())
      .toList();
  final items = itemMaps.map(itemFromJson).toList();

  if (itemsValue != null && itemMaps.length != itemsValue.length) {
    throw const FormatException('items 中存在无法识别的对象');
  }

  ItemCreateDraft? draft;
  if (draftValue != null) {
    draft = itemCreateDraftFromJson((draftValue as Map).cast<String, dynamic>());
  }

  return LocalBackupSnapshot(
    schema: schema ?? localBackupSchema,
    version: version ?? 0,
    items: items,
    draft: draft,
  );
}

Map<String, dynamic> savingsSummaryToJson(SavingsSummary summary) {
  return {
    'totalSavedAmount': summary.totalSavedAmount,
    'savedCount': summary.savedCount,
    'maxSingleSavedAmount': summary.maxSingleSavedAmount,
    'comparisonText': summary.comparisonText,
    'primaryInsight': {
      'code': summary.primaryInsight.code,
      'title': summary.primaryInsight.title,
      'badge': summary.primaryInsight.badge,
      'summary': summary.primaryInsight.summary,
    },
    'recommendationStats': {
      'acceptedCount': summary.recommendationStats.acceptedCount,
      'overriddenCount': summary.recommendationStats.overriddenCount,
      'acceptanceRate': summary.recommendationStats.acceptanceRate,
      'highRiskNoBuyRate': summary.recommendationStats.highRiskNoBuyRate,
      'acceptedNoBuyRate': summary.recommendationStats.acceptedNoBuyRate,
      'overriddenNoBuyRate': summary.recommendationStats.overriddenNoBuyRate,
      'insightText': summary.recommendationStats.insightText,
    },
    'trendStats': {
      'last7DaysSavedAmount': summary.trendStats.last7DaysSavedAmount,
      'last30DaysSavedAmount': summary.trendStats.last30DaysSavedAmount,
      'last7DaysSavedCount': summary.trendStats.last7DaysSavedCount,
      'last30DaysSavedCount': summary.trendStats.last30DaysSavedCount,
      'trendText': summary.trendStats.trendText,
    },
  };
}

class LocalBackupSnapshot {
  const LocalBackupSnapshot({
    required this.schema,
    required this.version,
    required this.items,
    required this.draft,
  });

  final String schema;
  final int version;
  final List<Item> items;
  final ItemCreateDraft? draft;
}
