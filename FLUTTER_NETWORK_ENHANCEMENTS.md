# Flutter 可选网络增强框架

## 设计意图

`cooldown_box_mobile` 的核心定位是 **local-first**：用户的主要决策流程（创建 → 冷静期 → 判决 → 洞察）不依赖常在线后端。

但以下能力天然需要网络：
- 从电商链接自动提取商品信息
- 截图 OCR 识别商品标题和价格
- 可选的 AI 推荐升级
- 云端备份 / 同步

**本框架的目标**：为上述能力提供清晰的抽象边界，使网络调用成为"可选增强层"，而不是主流程的阻塞依赖。

---

## 核心抽象

文件：`lib/core/enhancements/network_enhancement_service.dart`

```dart
abstract class NetworkEnhancementService {
  Future<ProductPrefill?> parseUrl(String url);
  Future<ProductPrefill?> extractFromImage(Uint8List imageBytes);
}
```

返回值 `ProductPrefill` 仅包含预填充字段：
- `title`
- `price`
- `sourceUrl`
- `sourceType`

规则：如果网络增强返回 `null`，应用静默降级，让用户继续手动输入。主流程绝不因网络失败而中断。

---

## 默认实现：Noop

文件：`lib/data/enhancements/noop_network_enhancement_service.dart`

当 `API_BASE_URL` 未配置时，provider 自动注入 `NoopNetworkEnhancementService`，所有方法都返回 `null`。

这意味着：
- App 可以在完全离线的状态下编译、运行、交付
- 本地优先闭环始终可用
- 联网增强是后续按需接插件

---

## 真实网络实现：HTTP

文件：`lib/data/enhancements/http_network_enhancement_service.dart`

当 `API_BASE_URL` 被配置时，provider 注入 `HttpNetworkEnhancementService`，通过现有 `ApiClient` 调用远端接口：

- `POST /v1/prefill` — 传入 `{url: String}`，返回预填充数据
- `extractFromImage` — 当前占位返回 `null`（真实 OCR 需要 Multipart 上传支持，后续扩展）

### 接入步骤（未来）

1. 在 mobile gateway 或真实后端实现 `/v1/prefill`
2. 在启动时传入 `--dart-define=API_BASE_URL=https://your-gateway.com`
3. App 自动切换为 HTTP 增强模式

---

## Provider 注入

文件：`lib/features/shared/providers.dart`

```dart
final networkEnhancementServiceProvider = Provider<NetworkEnhancementService>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  if (apiClient == null) {
    return NoopNetworkEnhancementService();
  }
  return HttpNetworkEnhancementService(apiClient);
});
```

消费端（如 `ItemCreatePage`）只需：

```dart
final service = ref.read(networkEnhancementServiceProvider);
final prefill = await service.parseUrl(url);
```

不需要关心当前是 noop 还是 HTTP。

---

## 用户界面表现

在 `ItemCreatePage` 中，提供了两个增强入口：

1. **粘贴链接自动填充**：读取剪贴板 URL，调用 `parseUrl()`，成功后回填表单
2. **上传截图**：当前占位，后续可拓展为调用 `extractFromImage()`

这两个入口的交互原则：
- 成功：显示 "已自动填充部分信息"，用户可继续编辑
- 失败：显示 "无法提取信息，请手动填写"，不阻塞提交

---

## 安全与隐私边界

- 链接解析只在用户主动点击 "粘贴链接自动填充" 时触发
- 没有后台自动上传剪贴板
- 图片 OCR 需要用户主动选择图片

---

## 后续演进方向

1. **链接解析落地**：实现 `/v1/prefill` 的标题/价格/平台提取逻辑
2. **OCR 桥接**：扩展 `ApiClient` 支持 `multipart/form-data`，打通截图上传
3. **AI 推荐升级**：在 `NetworkEnhancementService` 中新增 `getEnhancedRecommendation()` 方法
4. **本地缓存**：对解析结果做短 TTL 缓存，减少重复请求

---

## 相关文件

- `lib/core/enhancements/network_enhancement_service.dart`
- `lib/data/enhancements/noop_network_enhancement_service.dart`
- `lib/data/enhancements/http_network_enhancement_service.dart`
- `lib/domain/entities/product_prefill.dart`
- `lib/features/item_create/item_create_page.dart`
- `mobile_api/http_app.js`（gateway 侧预留路由）
