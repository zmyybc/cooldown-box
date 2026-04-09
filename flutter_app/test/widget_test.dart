import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:cooldown_box_mobile/app/app.dart';

void main() {
  testWidgets('renders home shell', (WidgetTester tester) async {
    await tester.pumpWidget(
      const ProviderScope(
        child: CooldownBoxApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('省钱任意门'), findsOneWidget);
    expect(find.text('待判决'), findsOneWidget);
  });
}
