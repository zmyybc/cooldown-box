import 'dart:typed_data';

import '../../domain/entities/product_prefill.dart';

abstract class NetworkEnhancementService {
  Future<ProductPrefill?> parseUrl(String url);

  Future<ProductPrefill?> extractFromImage(Uint8List imageBytes);
}
