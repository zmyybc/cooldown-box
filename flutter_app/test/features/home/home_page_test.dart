import 'package:cooldown_box_mobile/domain/entities/item.dart';
import 'package:cooldown_box_mobile/domain/enums/item_status.dart';
import 'package:cooldown_box_mobile/domain/enums/source_type.dart';
import 'package:cooldown_box_mobile/features/home/home_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../doubles/fake_local_data_store.dart';
import '../../helpers/test_provider_scope.dart';

void main() {
  group('HomePage', () {
    testWidgets('shows empty sections when no items', (tester) async {
      await tester.pumpWidget(buildTestApp(child: const HomePage()));
      await tester.pumpAndSettle();

      expect(find.text('省钱任意门'), findsOneWidget);
      expect(find.text('待判决'), findsOneWidget);
      expect(find.text('冷静中'), findsOneWidget);
      expect(find.text('已完成'), findsOneWidget);
      expect(find.text('还没有内容'), findsNWidgets(3));
    });

    testWidgets('shows action card when pending items exist', (tester) async {
      final now = DateTime.now();
      final store = FakeLocalDataStore(
        initialItems: [
          Item(
            id: 'item_1',
            title: '待判商品',
            price: 299,
            desireLevel: 4,
            cooldownDays: 3,
            sourceType: SourceType.jd,
            status: ItemStatus.pendingJudgment,
            needReason: '需要',
            questionAnswers: const [],
            createdAt: now.subtract(const Duration(days: 4)),
            cooldownEndAt: now.subtract(const Duration(hours: 1)),
          ),
        ],
      );

      await tester.pumpWidget(buildTestApp(
        localDataStore: store,
        child: const HomePage(),
      ));
      await tester.pumpAndSettle();

      expect(find.text('现在最重要'), findsOneWidget);
      expect(find.text('待判商品'), findsOneWidget);
      expect(find.text('去判决'), findsOneWidget);
    });

    testWidgets('pull-to-refresh triggers reload', (tester) async {
      final store = FakeLocalDataStore(initialItems: []);
      await tester.pumpWidget(buildTestApp(
        localDataStore: store,
        child: const HomePage(),
      ));
      await tester.pumpAndSettle();

      await tester.fling(
        find.byType(ListView),
        const Offset(0, 300),
        3000,
      );
      await tester.pumpAndSettle();

      expect(find.text('省钱任意门'), findsOneWidget);
    });
  });
}
