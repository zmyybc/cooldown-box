import '../enums/source_type.dart';

class ProductPrefill {
  const ProductPrefill({
    this.title,
    this.price,
    this.sourceUrl,
    this.sourceType,
  });

  final String? title;
  final double? price;
  final String? sourceUrl;
  final SourceType? sourceType;
}
