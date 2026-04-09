import '../enums/item_status.dart';
import '../enums/source_type.dart';
import 'question_answer.dart';

class Item {
  const Item({
    required this.id,
    required this.title,
    required this.price,
    required this.desireLevel,
    required this.cooldownDays,
    required this.sourceType,
    required this.status,
    required this.questionAnswers,
    required this.createdAt,
    required this.cooldownEndAt,
    this.needReason = '',
    this.savedAmount,
    this.actualBuyPrice,
    this.decisionAt,
  });

  final String id;
  final String title;
  final double price;
  final int desireLevel;
  final int cooldownDays;
  final SourceType sourceType;
  final ItemStatus status;
  final String needReason;
  final List<QuestionAnswer> questionAnswers;
  final DateTime createdAt;
  final DateTime cooldownEndAt;
  final double? savedAmount;
  final double? actualBuyPrice;
  final DateTime? decisionAt;

  bool get isReadyForJudgment => status == ItemStatus.pendingJudgment;

  Item copyWith({
    String? id,
    String? title,
    double? price,
    int? desireLevel,
    int? cooldownDays,
    SourceType? sourceType,
    ItemStatus? status,
    String? needReason,
    List<QuestionAnswer>? questionAnswers,
    DateTime? createdAt,
    DateTime? cooldownEndAt,
    double? savedAmount,
    double? actualBuyPrice,
    DateTime? decisionAt,
  }) {
    return Item(
      id: id ?? this.id,
      title: title ?? this.title,
      price: price ?? this.price,
      desireLevel: desireLevel ?? this.desireLevel,
      cooldownDays: cooldownDays ?? this.cooldownDays,
      sourceType: sourceType ?? this.sourceType,
      status: status ?? this.status,
      needReason: needReason ?? this.needReason,
      questionAnswers: questionAnswers ?? this.questionAnswers,
      createdAt: createdAt ?? this.createdAt,
      cooldownEndAt: cooldownEndAt ?? this.cooldownEndAt,
      savedAmount: savedAmount ?? this.savedAmount,
      actualBuyPrice: actualBuyPrice ?? this.actualBuyPrice,
      decisionAt: decisionAt ?? this.decisionAt,
    );
  }
}
