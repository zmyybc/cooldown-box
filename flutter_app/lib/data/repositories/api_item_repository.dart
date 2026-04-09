import '../../domain/entities/item.dart';
import '../../domain/entities/question_answer.dart';
import '../../domain/enums/decision_type.dart';
import '../../domain/enums/item_status.dart';
import '../../domain/enums/source_type.dart';
import '../../domain/repositories/item_repository.dart';
import '../datasources/remote/item_remote_datasource.dart';

class ApiItemRepository implements ItemRepository {
  ApiItemRepository(this._remoteDataSource);

  final ItemRemoteDataSource _remoteDataSource;

  @override
  Future<Item> createItem({
    required String title,
    required double price,
    required int desireLevel,
    required int cooldownDays,
    required SourceType sourceType,
    required String needReason,
    required List<QuestionAnswer> questionAnswers,
  }) async {
    final data = await _remoteDataSource.createItem({
      'title': title,
      'price': price,
      'desireLevel': desireLevel,
      'cooldownDays': cooldownDays,
      'sourceType': sourceType.name,
      'needReason': needReason,
      'questionAnswers': questionAnswers
          .map((answer) => {
                'answerText': answer.answerText,
              })
          .toList(),
    });

    final itemId = data['itemId']?.toString() ?? '';
    final detail = await getItemDetail(itemId);
    if (detail != null) return detail;

    return Item(
      id: itemId,
      title: title,
      price: price,
      desireLevel: desireLevel,
      cooldownDays: cooldownDays,
      sourceType: sourceType,
      status: ItemStatus.cooling,
      needReason: needReason,
      questionAnswers: questionAnswers,
      createdAt: DateTime.now(),
      cooldownEndAt: DateTime.tryParse(data['cooldownEndAt']?.toString() ?? '') ??
          DateTime.now().add(Duration(days: cooldownDays)),
    );
  }

  @override
  Future<Item?> getItemDetail(String itemId) async {
    final data = await _remoteDataSource.getItemDetail(itemId);
    final item = data['item'];
    if (item is! Map<String, dynamic>) return null;
    return _mapItem(item);
  }

  @override
  Future<List<Item>> listItems() async {
    final data = await _remoteDataSource.listItems();
    final items = data['items'];
    if (items is! List) return [];
    return items
        .whereType<Map<String, dynamic>>()
        .map(_mapItem)
        .toList(growable: false);
  }

  @override
  Future<Item?> markReadyForJudgment(String itemId) async {
    return getItemDetail(itemId);
  }

  @override
  Future<Item?> submitDecision(String itemId, DecisionType decision) async {
    await _remoteDataSource.submitDecision(itemId, {
      'decision': decision == DecisionType.noBuy ? 'NO_BUY' : 'BUY',
    });
    return getItemDetail(itemId);
  }

  Item _mapItem(Map<String, dynamic> raw) {
    final answers = (raw['questionAnswers'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(
          (entry) => QuestionAnswer(
            questionKey: entry['questionKey']?.toString() ?? '',
            questionText: entry['questionText']?.toString() ?? '',
            answerText: entry['answerText']?.toString() ?? '',
          ),
        )
        .toList(growable: false);

    return Item(
      id: raw['id']?.toString() ?? raw['_id']?.toString() ?? '',
      title: raw['title']?.toString() ?? '',
      price: (raw['price'] as num?)?.toDouble() ?? 0,
      desireLevel: (raw['desireLevel'] as num?)?.toInt() ?? 0,
      cooldownDays: (raw['cooldownDays'] as num?)?.toInt() ?? 3,
      sourceType: _parseSourceType(raw['sourceType']?.toString()),
      status: _parseItemStatus(raw['status']?.toString()),
      needReason: raw['needReason']?.toString() ?? '',
      questionAnswers: answers,
      createdAt: DateTime.tryParse(raw['createdAt']?.toString() ?? '') ?? DateTime.now(),
      cooldownEndAt:
          DateTime.tryParse(raw['cooldownEndAt']?.toString() ?? '') ?? DateTime.now(),
      savedAmount: (raw['savedAmount'] as num?)?.toDouble(),
      actualBuyPrice: (raw['actualBuyPrice'] as num?)?.toDouble(),
      decisionAt: DateTime.tryParse(raw['decisionAt']?.toString() ?? ''),
    );
  }

  ItemStatus _parseItemStatus(String? value) {
    switch (value) {
      case 'PENDING_JUDGMENT':
        return ItemStatus.pendingJudgment;
      case 'NO_BUY_CONFIRMED':
        return ItemStatus.noBuyConfirmed;
      case 'BUY_CONFIRMED':
        return ItemStatus.buyConfirmed;
      case 'COOLING':
      default:
        return ItemStatus.cooling;
    }
  }

  SourceType _parseSourceType(String? value) {
    switch (value) {
      case 'taobao':
        return SourceType.taobao;
      case 'jd':
        return SourceType.jd;
      case 'xiaohongshu':
        return SourceType.xiaohongshu;
      case 'manual':
        return SourceType.manual;
      default:
        return SourceType.other;
    }
  }
}
