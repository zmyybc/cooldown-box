import '../../../core/api/api_client.dart';

class ItemRemoteDataSource {
  ItemRemoteDataSource(this._apiClient);

  final ApiClient _apiClient;

  Future<Map<String, dynamic>> listItems() {
    return _apiClient.get('/v1/items');
  }

  Future<Map<String, dynamic>> getItemDetail(String itemId) {
    return _apiClient.get('/v1/items/$itemId');
  }

  Future<Map<String, dynamic>> createItem(Map<String, dynamic> payload) {
    return _apiClient.post('/v1/items', data: payload);
  }

  Future<Map<String, dynamic>> submitDecision(
    String itemId,
    Map<String, dynamic> payload,
  ) {
    return _apiClient.post('/v1/items/$itemId/decision', data: payload);
  }
}
