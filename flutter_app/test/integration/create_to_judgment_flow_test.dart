import 'package:cooldown_box_mobile/features/achievements/achievements_page.dart';
import 'package:cooldown_box_mobile/features/home/home_page.dart';
import 'package:cooldown_box_mobile/features/item_create/item_create_page.dart';
import 'package:cooldown_box_mobile/features/item_judgment/item_judgment_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import '../doubles/fake_local_data_store.dart';
import '../helpers/test_provider_scope.dart';

class _TestApp extends StatelessWidget {
  const _TestApp({required this.store});

  final FakeLocalDataStore store;

  @override
  Widget build(BuildContext context) {
    final router = GoRouter(
      initialLocation: '/',
      routes: [
        GoRoute(
          path: '/',
          builder: (_, __) => const HomePage(),
        ),
        GoRoute(
          path: '/create',
          builder: (_, __) => const ItemCreatePage(),
        ),
        GoRoute(
          path: '/item/:itemId/judgment',
          builder: (context, state) => ItemJudgmentPage(
            itemId: state.pathParameters['itemId']!,
          ),
        ),
        GoRoute(
          path: '/achievements',
          builder: (_, __) => const AchievementsPage(),
        ),
      ],
    );

    return buildTestApp(
      localDataStore: store,
      child: MaterialApp.router(
        routerConfig: router,
      ),
    );
  }
}

void main() {
  group('Create to Judgment golden path', () {
    testWidgets('creates item, simulates expiry, submits no-buy, summary updates', (tester) async {
      final store = FakeLocalDataStore();
      await tester.pumpWidget(_TestApp(store: store));
      await tester.pumpAndSettle();

      // Start at home
      expect(find.text('省钱任意门'), findsOneWidget);

      // Navigate to create (simulate floating action or shell nav if present)
      // Since HomePage is inside AppShell which may have a FAB, we simulate via router:
      final context = tester.element(find.byType(HomePage));
      GoRouter.of(context).push('/create');
      await tester.pumpAndSettle();

      // Fill form
      await tester.enterText(find.widgetWithText(TextFormField, '商品名称'), '测试键盘');
      await tester.enterText(find.widgetWithText(TextFormField, '价格'), '399');
      await tester.enterText(find.widgetWithText(TextFormField, '我真的需要它吗？'), '不是刚需');
      await tester.enterText(find.widgetWithText(TextFormField, '我能轻松承担这个价格吗？'), '有点贵');
      await tester.enterText(find.widgetWithText(TextFormField, '如果买了会后悔吗？'), '可能会');
      await tester.pump();

      await tester.tap(find.text('加入冷静仓'));
      await tester.pumpAndSettle();

      // Back at home, cooling item should appear
      expect(find.text('测试键盘'), findsOneWidget);

      // Simulate expiry by mutating store directly (developer debug path)
      store.items = store.items.map((item) {
        if (item.title != '测试键盘') return item;
        return item.copyWith(
          status: /* auto-sync in listItems will catch this next load */ item.status,
          cooldownEndAt: DateTime.now().subtract(const Duration(minutes: 1)),
        );
      }).toList();

      // Trigger reload
      await tester.fling(find.byType(ListView), const Offset(0, 300), 3000);
      await tester.pumpAndSettle();

      // Pending judgment should appear
      expect(find.text('去判决'), findsOneWidget);

      // Navigate to judgment
      await tester.tap(find.text('去判决'));
      await tester.pumpAndSettle();

      expect(find.text('最终判决'), findsOneWidget);
      await tester.tap(find.text('不买了'));
      await tester.pumpAndSettle();

      // Back at home
      expect(find.text('省钱任意门'), findsOneWidget);

      // Navigate to achievements and verify summary > 0
      GoRouter.of(tester.element(find.byType(HomePage))).push('/achievements');
      await tester.pumpAndSettle();

      expect(find.text('行为洞察'), findsOneWidget);
      expect(find.textContaining('累计省下 ¥399'), findsOneWidget);
    });
  });
}
