import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/achievements/achievements_page.dart';
import '../../features/home/home_page.dart';
import '../../features/item_create/item_create_page.dart';
import '../../features/item_detail/item_detail_page.dart';
import '../../features/item_judgment/item_judgment_page.dart';
import '../../features/settings/settings_page.dart';
import 'route_names.dart';

final appRouterProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/',
    routes: [
      GoRoute(
        path: '/',
        name: RouteNames.home,
        builder: (context, state) => const HomePage(),
      ),
      GoRoute(
        path: '/create',
        name: RouteNames.create,
        builder: (context, state) => const ItemCreatePage(),
      ),
      GoRoute(
        path: '/item/:itemId',
        name: RouteNames.itemDetail,
        builder: (context, state) => ItemDetailPage(
          itemId: state.pathParameters['itemId'] ?? '',
        ),
      ),
      GoRoute(
        path: '/item/:itemId/judgment',
        name: RouteNames.itemJudgment,
        builder: (context, state) => ItemJudgmentPage(
          itemId: state.pathParameters['itemId'] ?? '',
        ),
      ),
      GoRoute(
        path: '/achievements',
        name: RouteNames.achievements,
        builder: (context, state) => const AchievementsPage(),
      ),
      GoRoute(
        path: '/settings',
        name: RouteNames.settings,
        builder: (context, state) => const SettingsPage(),
      ),
    ],
  );
});
