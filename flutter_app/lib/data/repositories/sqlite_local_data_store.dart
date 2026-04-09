import 'dart:io';

import 'package:path/path.dart' as p;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqflite/sqflite.dart';

import '../../domain/entities/item.dart';
import '../../domain/entities/item_create_draft.dart';
import '../../domain/entities/savings_summary.dart';
import 'local_backup_codec.dart';
import 'local_data_store.dart';
import 'local_json_codec.dart';
import 'shared_preferences_local_data_store.dart';

class SqliteLocalDataStore implements LocalDataStore {
  SqliteLocalDataStore._(
    this._database, {
    required this.didMigrateFromSharedPreferences,
    required bool hasPersistedItems,
    required List<Item> itemsCache,
    required ItemCreateDraft? draftCache,
  })  : _hasPersistedItems = hasPersistedItems,
        _itemsCache = itemsCache,
        _draftCache = draftCache;

  static const databaseName = 'cooldown_box_local.db';
  static const _itemsTable = 'items_store';
  static const _draftTable = 'draft_store';
  static const _metaTable = 'meta_store';
  static const _snapshotVersionKey = 'snapshot_version';
  static const _snapshotSchemaKey = 'snapshot_schema';

  final Database _database;
  final bool didMigrateFromSharedPreferences;
  bool _hasPersistedItems;
  List<Item> _itemsCache;
  ItemCreateDraft? _draftCache;

  static Future<SqliteLocalDataStore> open({
    required SharedPreferences preferences,
  }) async {
    final path = await _resolveDatabasePath();
    final database = await openDatabase(
      path,
      version: 1,
      onCreate: (db, _) async {
        await _createSchema(db);
      },
    );

    final store = SqliteLocalDataStore._(
      database,
      didMigrateFromSharedPreferences: false,
      hasPersistedItems: false,
      itemsCache: const [],
      draftCache: null,
    );
    final migrated = await store._migrateFromSharedPreferencesIfNeeded(preferences);
    final hasPersistedItems = await store.hasItemsAsync();
    final itemsCache = await store._loadItemsFromDatabase();
    final draftCache = await store._loadDraftFromDatabase();
    return SqliteLocalDataStore._(
      database,
      didMigrateFromSharedPreferences: migrated,
      hasPersistedItems: hasPersistedItems,
      itemsCache: itemsCache,
      draftCache: draftCache,
    );
  }

  static Future<String> _resolveDatabasePath() async {
    final root = await getDatabasesPath();
    return p.join(root, databaseName);
  }

  static Future<void> _createSchema(DatabaseExecutor db) async {
    await db.execute('''
      CREATE TABLE $_itemsTable (
        storage_key TEXT PRIMARY KEY,
        payload TEXT NOT NULL
      )
    ''');
    await db.execute('''
      CREATE TABLE $_draftTable (
        storage_key TEXT PRIMARY KEY,
        payload TEXT NOT NULL
      )
    ''');
    await db.execute('''
      CREATE TABLE $_metaTable (
        meta_key TEXT PRIMARY KEY,
        meta_value TEXT NOT NULL
      )
    ''');
  }

  @override
  bool get hasItems => _itemsCache.isNotEmpty;

  @override
  bool get hasDraft => _draftCache != null;

  Future<bool> hasItemsAsync() async {
    final row = await _readSingle(
      _itemsTable,
      'storage_key',
      LocalDataStore.itemsStorageKey,
    );
    return row != null;
  }

  Future<bool> hasDraftAsync() async {
    final row = await _readSingle(
      _draftTable,
      'storage_key',
      LocalDataStore.draftStorageKey,
    );
    return row != null;
  }

  @override
  List<Item> readItems({List<Item> Function()? seedItems}) {
    if (!_hasPersistedItems) {
      final seeded = seedItems?.call() ?? const <Item>[];
      if (seeded.isNotEmpty) {
        _hasPersistedItems = true;
        _itemsCache = seeded;
        writeItems(seeded);
      }
      return seeded;
    }
    return [..._itemsCache];
  }

  @override
  Future<void> writeItems(List<Item> items) async {
    _hasPersistedItems = true;
    _itemsCache = [...items];
    await _database.insert(
      _itemsTable,
      {
        'storage_key': LocalDataStore.itemsStorageKey,
        'payload': encodeJsonList(items.map(itemToJson).toList()),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  @override
  ItemCreateDraft? readDraft() {
    return _draftCache;
  }

  @override
  Future<void> writeDraft(ItemCreateDraft draft) async {
    _draftCache = draft;
    await _database.insert(
      _draftTable,
      {
        'storage_key': LocalDataStore.draftStorageKey,
        'payload': encodeJson(itemCreateDraftToJson(draft)),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  @override
  Future<void> clearDraft() async {
    _draftCache = null;
    await _database.delete(
      _draftTable,
      where: 'storage_key = ?',
      whereArgs: [LocalDataStore.draftStorageKey],
    );
  }

  @override
  Future<void> clearAll() async {
    _hasPersistedItems = true;
    _itemsCache = const [];
    _draftCache = null;
    await _database.delete(_draftTable);
    await _database.delete(_metaTable);
    await writeItems(const []);
  }

  @override
  Map<String, dynamic> buildSnapshot({
    required List<Item> items,
    required SavingsSummary? summary,
  }) {
    return buildLocalBackupSnapshot(
      items: items,
      draft: _draftCache,
      summary: summary,
    );
  }

  @override
  Future<void> applySnapshot(LocalBackupSnapshot snapshot) async {
    await writeItems(snapshot.items);
    if (snapshot.draft == null) {
      await clearDraft();
    } else {
      await writeDraft(snapshot.draft!);
    }
    await _writeMeta(_snapshotVersionKey, snapshot.version.toString());
    await _writeMeta(_snapshotSchemaKey, snapshot.schema);
  }

  Future<int?> readSnapshotVersion() async {
    final value = await _readMeta(_snapshotVersionKey);
    return value == null ? null : int.tryParse(value);
  }

  Future<String?> readSnapshotSchema() async {
    return _readMeta(_snapshotSchemaKey);
  }

  Future<void> close() => _database.close();

  Future<bool> _migrateFromSharedPreferencesIfNeeded(
    SharedPreferences preferences,
  ) async {
    final hasSqliteItems = await hasItemsAsync();
    final hasSqliteDraft = await hasDraftAsync();
    if (hasSqliteItems || hasSqliteDraft) {
      return false;
    }

    final legacyStore = SharedPreferencesLocalDataStore(preferences);
    if (!legacyStore.hasInitializedItems && !legacyStore.hasDraft) {
      return false;
    }

    final legacyItems = legacyStore.readItems();
    final legacyDraft = legacyStore.readDraft();
    final snapshot = LocalBackupSnapshot(
      schema: localBackupSchema,
      version: localBackupVersion,
      items: legacyItems,
      draft: legacyDraft,
    );
    await applySnapshot(snapshot);
    return true;
  }

  Future<List<Item>> _loadItemsFromDatabase() async {
    final row = await _readSingle(
      _itemsTable,
      'storage_key',
      LocalDataStore.itemsStorageKey,
    );
    final raw = row?['payload'] as String?;
    if (raw == null || raw.isEmpty) {
      return const <Item>[];
    }
    return decodeJsonList(raw).map(itemFromJson).toList();
  }

  Future<ItemCreateDraft?> _loadDraftFromDatabase() async {
    final row = await _readSingle(
      _draftTable,
      'storage_key',
      LocalDataStore.draftStorageKey,
    );
    final raw = row?['payload'] as String?;
    if (raw == null || raw.isEmpty) {
      return null;
    }
    return itemCreateDraftFromJson(decodeJsonMap(raw));
  }

  Future<Map<String, Object?>?> _readSingle(
    String table,
    String keyColumn,
    String keyValue,
  ) async {
    final result = await _database.query(
      table,
      where: '$keyColumn = ?',
      whereArgs: [keyValue],
      limit: 1,
    );
    if (result.isEmpty) {
      return null;
    }
    return result.first;
  }

  Future<void> _writeMeta(String key, String value) async {
    await _database.insert(
      _metaTable,
      {
        'meta_key': key,
        'meta_value': value,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<String?> _readMeta(String key) async {
    final row = await _readSingle(_metaTable, 'meta_key', key);
    return row?['meta_value'] as String?;
  }
}

bool get supportsSqliteLocalStore => !Platform.environment.containsKey('FLUTTER_TEST');
