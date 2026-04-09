import 'dart:convert';

import '../../domain/entities/item.dart';
import '../../domain/entities/item_create_draft.dart';
import '../../domain/entities/question_answer.dart';
import '../../domain/enums/item_status.dart';
import '../../domain/enums/source_type.dart';

Map<String, dynamic> itemToJson(Item item) {
  return {
    'id': item.id,
    'title': item.title,
    'price': item.price,
    'desireLevel': item.desireLevel,
    'cooldownDays': item.cooldownDays,
    'sourceType': item.sourceType.name,
    'status': item.status.name,
    'needReason': item.needReason,
    'questionAnswers': item.questionAnswers.map(questionAnswerToJson).toList(),
    'createdAt': item.createdAt.toIso8601String(),
    'cooldownEndAt': item.cooldownEndAt.toIso8601String(),
    'savedAmount': item.savedAmount,
    'actualBuyPrice': item.actualBuyPrice,
    'decisionAt': item.decisionAt?.toIso8601String(),
  };
}

Item itemFromJson(Map<String, dynamic> json) {
  return Item(
    id: json['id'] as String,
    title: json['title'] as String? ?? '',
    price: (json['price'] as num?)?.toDouble() ?? 0,
    desireLevel: json['desireLevel'] as int? ?? 3,
    cooldownDays: json['cooldownDays'] as int? ?? 3,
    sourceType: sourceTypeFromName(json['sourceType'] as String?),
    status: itemStatusFromName(json['status'] as String?),
    needReason: json['needReason'] as String? ?? '',
    questionAnswers: ((json['questionAnswers'] as List?) ?? const [])
        .whereType<Map>()
        .map((entry) => questionAnswerFromJson(entry.cast<String, dynamic>()))
        .toList(),
    createdAt: DateTime.tryParse(json['createdAt'] as String? ?? '') ?? DateTime.now(),
    cooldownEndAt:
        DateTime.tryParse(json['cooldownEndAt'] as String? ?? '') ?? DateTime.now(),
    savedAmount: (json['savedAmount'] as num?)?.toDouble(),
    actualBuyPrice: (json['actualBuyPrice'] as num?)?.toDouble(),
    decisionAt: DateTime.tryParse(json['decisionAt'] as String? ?? ''),
  );
}

Map<String, dynamic> itemCreateDraftToJson(ItemCreateDraft draft) {
  return {
    'title': draft.title,
    'price': draft.price,
    'needReason': draft.needReason,
    'cooldownDays': draft.cooldownDays,
    'desireLevel': draft.desireLevel,
    'sourceType': draft.sourceType.name,
    'answerNeedNow': draft.answerNeedNow,
    'answerAfford': draft.answerAfford,
    'answerRegret': draft.answerRegret,
  };
}

ItemCreateDraft itemCreateDraftFromJson(Map<String, dynamic> json) {
  return ItemCreateDraft(
    title: json['title'] as String? ?? '',
    price: json['price'] as String? ?? '',
    needReason: json['needReason'] as String? ?? '',
    cooldownDays: json['cooldownDays'] as int? ?? 3,
    desireLevel: json['desireLevel'] as int? ?? 3,
    sourceType: sourceTypeFromName(json['sourceType'] as String?),
    answerNeedNow: json['answerNeedNow'] as String? ?? '',
    answerAfford: json['answerAfford'] as String? ?? '',
    answerRegret: json['answerRegret'] as String? ?? '',
  );
}

Map<String, dynamic> questionAnswerToJson(QuestionAnswer answer) {
  return {
    'questionKey': answer.questionKey,
    'questionText': answer.questionText,
    'answerText': answer.answerText,
  };
}

QuestionAnswer questionAnswerFromJson(Map<String, dynamic> json) {
  return QuestionAnswer(
    questionKey: json['questionKey'] as String? ?? '',
    questionText: json['questionText'] as String? ?? '',
    answerText: json['answerText'] as String? ?? '',
  );
}

String encodeJson(Map<String, dynamic> json) => jsonEncode(json);

String encodeJsonList(List<Map<String, dynamic>> jsonList) => jsonEncode(jsonList);

List<Map<String, dynamic>> decodeJsonList(String raw) {
  final decoded = jsonDecode(raw);
  if (decoded is! List) {
    return const [];
  }
  return decoded.whereType<Map>().map((entry) => entry.cast<String, dynamic>()).toList();
}

Map<String, dynamic> decodeJsonMap(String raw) {
  final decoded = jsonDecode(raw);
  if (decoded is! Map) {
    return const {};
  }
  return decoded.cast<String, dynamic>();
}

ItemStatus itemStatusFromName(String? value) {
  return ItemStatus.values.firstWhere(
    (entry) => entry.name == value,
    orElse: () => ItemStatus.cooling,
  );
}

SourceType sourceTypeFromName(String? value) {
  return SourceType.values.firstWhere(
    (entry) => entry.name == value,
    orElse: () => SourceType.manual,
  );
}
