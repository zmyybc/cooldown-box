import '../entities/savings_summary.dart';

abstract class SavingsRepository {
  Future<SavingsSummary> getSavingsSummary();
}
