import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../app/router/route_names.dart';

class AppShell extends StatelessWidget {
  const AppShell({
    super.key,
    required this.title,
    required this.child,
    this.actions = const [],
  });

  final String title;
  final Widget child;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: actions,
      ),
      body: SafeArea(child: child),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _indexForLocation(GoRouterState.of(context).uri.toString()),
        onDestinationSelected: (index) {
          if (index == 0) {
            context.go('/');
            return;
          }
          if (index == 1) {
            context.go('/achievements');
            return;
          }
          context.go('/settings');
        },
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), label: '首页'),
          NavigationDestination(icon: Icon(Icons.insights_outlined), label: '洞察'),
          NavigationDestination(icon: Icon(Icons.settings_outlined), label: '设置'),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.pushNamed(RouteNames.create),
        label: const Text('新增'),
        icon: const Icon(Icons.add),
      ),
    );
  }

  int _indexForLocation(String location) {
    if (location.startsWith('/settings')) return 2;
    if (location.startsWith('/achievements')) return 1;
    return 0;
  }
}
