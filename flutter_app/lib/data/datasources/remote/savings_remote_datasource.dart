import '../../../core/api/api_client.dart';

class SavingsRemoteDataSource {
  SavingsRemoteDataSource(this._apiClient);

  final ApiClient _apiClient;

  Future<Map<String, dynamic>> getSavingsSummary() {
    return _apiClient.get('/v1/savings/summary');
  }
}
