import 'package:cooldown_box_mobile/data/repositories/local_draft_repository.dart';
import 'package:cooldown_box_mobile/data/repositories/local_item_repository.dart';
import 'package:cooldown_box_mobile/data/repositories/local_savings_repository.dart';
import 'package:cooldown_box_mobile/domain/repositories/draft_repository.dart';
import 'package:cooldown_box_mobile/domain/repositories/item_repository.dart';
import 'package:cooldown_box_mobile/domain/repositories/savings_repository.dart';
import 'package:cooldown_box_mobile/features/shared/item_store.dart';
import 'package:cooldown_box_mobile/features/shared/providers.dart';
import 'package:cooldown_box_mobile/features/shared/savings_summary_store.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../doubles/fake_local_data_store.dart';

ProviderScope buildTestApp({
  required Widget child,
  FakeLocalDataStore? localDataStore,
  ItemRepository? itemRepository,
  DraftRepository? draftRepository,
  SavingsRepository? savingsRepository,
}) {
  final store = localDataStore ?? FakeLocalDataStore();
  final itemRepo = itemRepository ?? LocalItemRepository(store);
  final draftRepo = draftRepository ?? LocalDraftRepository(store);
  final savingsRepo = savingsRepository ?? LocalSavingsRepository(itemRepo);

  return ProviderScope(
    overrides: [
      localDataStoreProvider.overrideWith((ref) async => store),
      itemRepositoryProvider.overrideWithValue(itemRepo),
      draftRepositoryProvider.overrideWithValue(draftRepo),
      savingsRepositoryProvider.overrideWithValue(savingsRepo),
      itemStoreProvider.overrideWith((ref) => ItemStore(itemRepo)
        ..load()),
      savingsSummaryProvider.overrideWith((ref) => SavingsSummaryStore(savingsRepo)
        ..load()),
    ],
    child: MaterialApp(
      home: child,
    ),
  );
}
