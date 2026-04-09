import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../domain/entities/savings_summary.dart';
import '../../domain/repositories/savings_repository.dart';

class SavingsSummaryStore extends StateNotifier<AsyncValue<SavingsSummary>> {
  SavingsSummaryStore(this._repository) : super(const AsyncValue.loading());

  final SavingsRepository _repository;

  Future<void> load() async {
    try {
      state = AsyncValue.data(await _repository.getSavingsSummary());
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }
}
