import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/notifications/local_notification_service.dart';
import '../../domain/entities/item.dart';
import '../../domain/entities/question_answer.dart';
import '../../domain/enums/decision_type.dart';
import '../../domain/enums/item_status.dart';
import '../../domain/enums/source_type.dart';
import '../../domain/repositories/item_repository.dart';

class ItemStore extends StateNotifier<List<Item>> {
  ItemStore(this._repository) : super(const []);

  final ItemRepository _repository;

  Future<void> load() async {
    state = await _repository.listItems();
  }

  Future<Item?> getById(String itemId) async {
    for (final item in state) {
      if (item.id == itemId) {
        return item;
      }
    }

    final item = await _repository.getItemDetail(itemId);
    if (item != null) {
      _upsert(item);
    }
    return item;
  }

  Future<Item> createItem({
    required String title,
    required double price,
    required int desireLevel,
    required int cooldownDays,
    required SourceType sourceType,
    required String needReason,
    required List<QuestionAnswer> questionAnswers,
  }) async {
    final item = await _repository.createItem(
      title: title,
      price: price,
      desireLevel: desireLevel,
      cooldownDays: cooldownDays,
      sourceType: sourceType,
      needReason: needReason,
      questionAnswers: questionAnswers,
    );
    _upsert(item);
    await LocalNotificationService.instance.scheduleItemExpiryNotification(item);
    return item;
  }

  Future<Item?> markReadyForJudgment(String itemId) async {
    final item = await _repository.markReadyForJudgment(itemId);
    if (item != null) {
      _upsert(item);
      return item;
    }

    final local = state.where((entry) => entry.id == itemId);
    if (local.isEmpty) return null;
    final updated = local.first.copyWith(
      status: ItemStatus.pendingJudgment,
    );
    _upsert(updated);
    return updated;
  }

  Future<int> expireAllCoolingItems() async {
    final coolingItems = state.where((item) => item.status == ItemStatus.cooling).toList();
    for (final item in coolingItems) {
      await markReadyForJudgment(item.id);
    }
    return coolingItems.length;
  }

  Future<Item?> submitDecision(String itemId, DecisionType decision) async {
    final item = await _repository.submitDecision(itemId, decision);
    if (item != null) {
      _upsert(item);
      await LocalNotificationService.instance.cancelNotification(itemId);
      return item;
    }
    return null;
  }

  void _upsert(Item item) {
    final next = [...state];
    final index = next.indexWhere((entry) => entry.id == item.id);
    if (index == -1) {
      state = [item, ...next];
      return;
    }
    next[index] = item;
    state = next;
  }
}
