import '../enums/source_type.dart';

class ItemCreateDraft {
  const ItemCreateDraft({
    this.title = '',
    this.price = '',
    this.needReason = '',
    this.cooldownDays = 3,
    this.desireLevel = 3,
    this.sourceType = SourceType.manual,
    this.answerNeedNow = '',
    this.answerAfford = '',
    this.answerRegret = '',
  });

  final String title;
  final String price;
  final String needReason;
  final int cooldownDays;
  final int desireLevel;
  final SourceType sourceType;
  final String answerNeedNow;
  final String answerAfford;
  final String answerRegret;

  ItemCreateDraft copyWith({
    String? title,
    String? price,
    String? needReason,
    int? cooldownDays,
    int? desireLevel,
    SourceType? sourceType,
    String? answerNeedNow,
    String? answerAfford,
    String? answerRegret,
  }) {
    return ItemCreateDraft(
      title: title ?? this.title,
      price: price ?? this.price,
      needReason: needReason ?? this.needReason,
      cooldownDays: cooldownDays ?? this.cooldownDays,
      desireLevel: desireLevel ?? this.desireLevel,
      sourceType: sourceType ?? this.sourceType,
      answerNeedNow: answerNeedNow ?? this.answerNeedNow,
      answerAfford: answerAfford ?? this.answerAfford,
      answerRegret: answerRegret ?? this.answerRegret,
    );
  }
}
