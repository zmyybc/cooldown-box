import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/api/api_client.dart';
import '../../core/api/app_config.dart';
import '../../core/enhancements/network_enhancement_service.dart';
import '../../data/enhancements/http_network_enhancement_service.dart';
import '../../data/enhancements/noop_network_enhancement_service.dart';
import '../../data/datasources/remote/item_remote_datasource.dart';
import '../../data/datasources/remote/savings_remote_datasource.dart';
import '../../data/repositories/api_item_repository.dart';
import '../../data/repositories/api_savings_repository.dart';
import '../../data/repositories/local_data_store.dart';
import '../../data/repositories/local_draft_repository.dart';
import '../../data/repositories/local_item_repository.dart';
import '../../data/repositories/local_savings_repository.dart';
import '../../data/repositories/shared_preferences_local_data_store.dart';
import '../../data/repositories/sqlite_local_data_store.dart';
import '../../domain/entities/item.dart';
import '../../domain/entities/item_create_draft.dart';
import '../../domain/entities/question_answer.dart';
import '../../domain/entities/savings_summary.dart';
import '../../domain/enums/decision_type.dart';
import '../../domain/enums/source_type.dart';
import '../../domain/repositories/draft_repository.dart';
import '../../domain/repositories/item_repository.dart';
import '../../domain/repositories/savings_repository.dart';
import 'item_store.dart';
import 'savings_summary_store.dart';

final appConfigProvider = Provider<AppConfig>((ref) {
  return AppConfig.fromEnvironment();
});

final apiClientProvider = Provider<ApiClient?>((ref) {
  final config = ref.watch(appConfigProvider);
  if (config.apiBaseUrl.isEmpty) return null;
  return ApiClient(baseUrl: config.apiBaseUrl);
});

final gatewayHealthProvider =
    FutureProvider<Map<String, dynamic>?>((ref) async {
  final config = ref.watch(appConfigProvider);
  if (config.useMockRepository) {
    return null;
  }

  final apiClient = ref.watch(apiClientProvider);
  if (apiClient == null) {
    return null;
  }

  return apiClient.get('/health');
});

final sharedPreferencesProvider = FutureProvider<SharedPreferences>((ref) async {
  return SharedPreferences.getInstance();
});

final localDataStoreProvider = FutureProvider<LocalDataStore>((ref) async {
  final preferences = await ref.watch(sharedPreferencesProvider.future);
  final config = ref.watch(appConfigProvider);
  if (config.useSqliteLocalStore && supportsSqliteLocalStore) {
    final store = await SqliteLocalDataStore.open(preferences: preferences);
    ref.onDispose(store.close);
    return store;
  }
  return SharedPreferencesLocalDataStore(preferences);
});

final itemRepositoryProvider = Provider<ItemRepository>((ref) {
  final config = ref.watch(appConfigProvider);
  if (config.useMockRepository) {
    final store = ref.watch(localDataStoreProvider).value;
    if (store == null) {
      return LocalItemRepositoryProxy();
    }
    return LocalItemRepository(store);
  }

  final apiClient = ref.watch(apiClientProvider);
  if (apiClient == null) {
    final store = ref.watch(localDataStoreProvider).value;
    if (store == null) {
      return LocalItemRepositoryProxy();
    }
    return LocalItemRepository(store);
  }

  return ApiItemRepository(ItemRemoteDataSource(apiClient));
});

final itemStoreProvider = StateNotifierProvider<ItemStore, List<Item>>((ref) {
  final store = ItemStore(ref.watch(itemRepositoryProvider));
  Future.microtask(store.load);
  return store;
});

final itemDetailProvider =
    FutureProvider.family<Item?, String>((ref, itemId) async {
  ref.watch(itemStoreProvider);
  return ref.read(itemStoreProvider.notifier).getById(itemId);
});

final draftRepositoryProvider = Provider<DraftRepository>((ref) {
  final store = ref.watch(localDataStoreProvider).value;
  if (store == null) {
    return LocalDraftRepositoryProxy();
  }
  return LocalDraftRepository(store);
});

final savingsRepositoryProvider = Provider<SavingsRepository>((ref) {
  final config = ref.watch(appConfigProvider);
  if (config.useMockRepository) {
    return LocalSavingsRepository(ref.watch(itemRepositoryProvider));
  }

  final apiClient = ref.watch(apiClientProvider);
  if (apiClient == null) {
    return LocalSavingsRepository(ref.watch(itemRepositoryProvider));
  }

  return ApiSavingsRepository(SavingsRemoteDataSource(apiClient));
});

final savingsSummaryProvider =
    StateNotifierProvider<SavingsSummaryStore, AsyncValue<SavingsSummary>>((ref) {
  final store = SavingsSummaryStore(ref.watch(savingsRepositoryProvider));
  Future.microtask(store.load);
  ref.listen<List<Item>>(itemStoreProvider, (_, __) {
    Future.microtask(store.load);
  });
  return store;
});

final networkEnhancementServiceProvider = Provider<NetworkEnhancementService>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  if (apiClient == null) {
    return NoopNetworkEnhancementService();
  }
  return HttpNetworkEnhancementService(apiClient);
});

class LocalItemRepositoryProxy implements ItemRepository {
  @override
  Future<Item> createItem({
    required String title,
    required double price,
    required int desireLevel,
    required int cooldownDays,
    required SourceType sourceType,
    required String needReason,
    required List<QuestionAnswer> questionAnswers,
  }) async {
    throw StateError('Local data store not ready yet');
  }

  @override
  Future<Item?> getItemDetail(String itemId) async => null;

  @override
  Future<List<Item>> listItems() async => const [];

  @override
  Future<Item?> markReadyForJudgment(String itemId) async => null;

  @override
  Future<Item?> submitDecision(String itemId, DecisionType decision) async => null;
}

class LocalDraftRepositoryProxy implements DraftRepository {
  @override
  Future<void> clearDraft() async {}

  @override
  Future<ItemCreateDraft?> loadDraft() async => null;

  @override
  Future<void> saveDraft(ItemCreateDraft draft) async {}
}
