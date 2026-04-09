# Flutter 测试策略

## 目标

为 `flutter_app/` 建立分层自动化测试，覆盖核心业务规则、页面交互和黄金路径，确保本地优先主流程在代码变更时仍然稳定。

## 测试分层

### 1. 单元测试（Repository / Domain）

**范围**：`test/data/repositories/`

- `local_item_repository_test.dart`
- `local_savings_repository_test.dart`

**重点**：
- 数据持久化与读取
- 状态机边界（`PENDING_JUDGMENT` 才能判决）
- 到期自动同步逻辑
- 汇总计算正确性

**依赖隔离**：使用 `FakeLocalDataStore`（纯内存实现）代替 SQLite / SharedPreferences，避免平台依赖和 I/O 开销。

### 2. Widget 测试（Feature 页面）

**范围**：`test/features/`

- `home/home_page_test.dart`
- `item_create/item_create_page_test.dart`

**重点**：
- 表单验证与错误提示
- 草稿恢复
- 状态分组渲染（待判决 / 冷静中 / 已完成）
- 下拉刷新交互

**依赖隔离**：使用 `test/helpers/test_provider_scope.dart` 中的 `buildTestApp()`，通过 Riverpod `overrides` 注入 Fake repository，避免真实网络或数据库调用。

### 3. 集成 / 黄金路径测试

**范围**：`test/integration/`

- `create_to_judgment_flow_test.dart`

**重点**：
- 端到端主流程：创建 → 模拟到期 → 判决 → 成就更新
- 验证多个页面之间的数据一致性

## Fake LocalDataStore

文件：`test/doubles/fake_local_data_store.dart`

作用：模拟 `LocalDataStore` 接口的内存版实现。特点：

- 无 SQLite / FFI 依赖
- 支持 seed items 行为
- 支持 applySnapshot / buildSnapshot
- 测试结束后自动随进程销毁

使用示例：

```dart
final store = FakeLocalDataStore(initialItems: [
  Item(id: 'item_1', ...),
]);
final repo = LocalItemRepository(store);
```

## 运行方式

### 标准命令

```bash
cd flutter_app
flutter test
```

### 通过脚本运行

```bash
./scripts/run_flutter_tests.sh
```

脚本会：
- 自动定位仓库内的 Flutter SDK
- 运行全部测试
- 在失败时给出沙箱限制提示

## 当前环境限制

**当前沙箱环境无法直接运行 `flutter test`**，因为 Flutter tester 需要绑定本地 WebSocket，而 sandbox 缺少该能力。

因此：
- 测试代码在本仓库中保持 code-ready 状态
- 请在具备标准 Flutter 环境的本地主机（macOS / Linux Desktop / Windows）上运行验证
- CI 流水线若使用标准 Flutter Docker 镜像，通常可以正常执行

## 推荐的新增测试顺序

1. 先补充 repository 单元测试（数据边界最集中，ROI 最高）
2. 再补充 widget 测试（首页、创建页交互最频繁）
3. 最后补充集成测试（主流程端到端回归）

## 不推荐的测试方向

- 不要测试 UI 样式像素级精确（跳过 golden file 测试）
- 不要测试第三方通知插件的内部行为（ trusting `flutter_local_notifications` 本身）
- 不要测试 `ApiClient` 的 HTTP 细节（已在 data source 层封装）
