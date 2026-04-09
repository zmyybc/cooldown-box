import 'dart:typed_data';

import '../../core/api/api_client.dart';
import '../../core/enhancements/network_enhancement_service.dart';
import '../../domain/entities/product_prefill.dart';
import '../../domain/enums/source_type.dart';

class HttpNetworkEnhancementService implements NetworkEnhancementService {
  HttpNetworkEnhancementService(this._client);

  final ApiClient _client;

  @override
  Future<ProductPrefill?> parseUrl(String url) async {
    try {
      final data = await _client.post('/v1/prefill', data: {'url': url});
      return _mapToPrefill(data);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<ProductPrefill?> extractFromImage(Uint8List imageBytes) async {
    // Image upload not yet supported by the current ApiClient wrapper.
    return null;
  }

  ProductPrefill? _mapToPrefill(Map<String, dynamic> data) {
    final title = data['title'] as String?;
    final rawPrice = data['price'];
    final price = rawPrice is num ? rawPrice.toDouble() : null;
    final sourceUrl = data['sourceUrl'] as String?;
    final sourceType = _parseSourceType(data['sourceType'] as String?);

    if (title == null && price == null) {
      return null;
    }

    return ProductPrefill(
      title: title,
      price: price,
      sourceUrl: sourceUrl,
      sourceType: sourceType,
    );
  }

  SourceType? _parseSourceType(String? value) {
    if (value == null) return null;
    try {
      return SourceType.values.firstWhere(
        (e) => e.name == value,
      );
    } catch (_) {
      return null;
    }
  }
}
