import 'dart:typed_data';

import '../../core/enhancements/network_enhancement_service.dart';
import '../../domain/entities/product_prefill.dart';

class NoopNetworkEnhancementService implements NetworkEnhancementService {
  @override
  Future<ProductPrefill?> parseUrl(String url) async => null;

  @override
  Future<ProductPrefill?> extractFromImage(Uint8List imageBytes) async => null;
}
