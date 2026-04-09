import '../entities/item.dart';
import '../entities/question_answer.dart';
import '../enums/decision_type.dart';
import '../enums/source_type.dart';

abstract class ItemRepository {
  Future<List<Item>> listItems();
  Future<Item?> getItemDetail(String itemId);
  Future<Item> createItem({
    required String title,
    required double price,
    required int desireLevel,
    required int cooldownDays,
    required SourceType sourceType,
    required String needReason,
    required List<QuestionAnswer> questionAnswers,
  });
  Future<Item?> markReadyForJudgment(String itemId);
  Future<Item?> submitDecision(String itemId, DecisionType decision);
}
