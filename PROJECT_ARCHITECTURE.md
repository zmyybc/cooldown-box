# Project Architecture

## 1. 项目目标与当前形态

这个仓库目前不是单一应用，而是同一产品的多形态实现与迁移工作区，围绕同一个核心业务：

- 帮用户延迟冲动消费
- 让“想买”先进入冷静期
- 冷静期结束后再做最终判决
- 记录省下的钱、成就和行为洞察

当前同时存在四层实现：

1. 微信小程序主线产品
2. 微信云开发后端
3. 面向 Flutter / 原生 App 的 mobile gateway 与 API 契约
4. Flutter 重建版本，当前主方向为 local-first

换句话说，这个仓库既包含“正在运行的现有产品”，也包含“去微信依赖的下一代移动端架构”。

---

## 2. 总体架构分层

从系统边界看，可以把整个项目分成 6 层：

### A. 产品入口层

- 微信小程序入口：`app.js`
- Flutter 入口：`flutter_app/lib/main.dart`、`flutter_app/lib/bootstrap.dart`

职责：

- 初始化运行环境
- 初始化依赖
- 进入首页和主导航

### B. 交互页面层

微信小程序页面在 `pages/`，Flutter 页面在 `flutter_app/lib/features/`。

职责：

- 渲染首页、创建页、详情页、判决页、成就页、设置页
- 处理用户输入
- 触发数据读取与提交

### C. 业务规则层

分散在两套实现中：

- 小程序侧主要在云函数里实现
- Flutter 侧主要在 repository/store/entity 组合里实现

职责：

- 商品状态流转
- 冷静期结束判定
- 最终决策
- 省钱统计
- 成就解锁
- 洞察聚合

### D. 数据访问层

- 微信云数据库：`items`、`savings`
- Flutter 本地存储：SQLite / SharedPreferences
- Mobile gateway provider：mock / snapshot / http

职责：

- 读写持久化数据
- 做本地与远端的适配
- 维持统一的数据模型

### E. 平台适配层

- 微信特有能力：剪贴板、订阅消息、云函数、云存储、OCR 上传
- Flutter 特有能力：Riverpod、GoRouter、本地数据库、桌面构建
- Node gateway：HTTP JSON API 封装

### F. 运维与验证层

- 本地启动脚本：`scripts/`
- 远端桥接脚本：`scripts/run_mobile_gateway_remote.sh`
- VNC 预览脚本：`scripts/start_vnc_xfce.sh`
- 运行时验证清单：`FLUTTER_LOCAL_FIRST_RUNTIME_CHECKLIST.md`

---

## 3. 仓库结构与职责分区

### 3.1 小程序主应用

- `app.js`
- `app.json`
- `app.wxss`
- `pages/`

这是当前真实产品主线。它直接依赖微信云开发。

### 3.2 云函数后端

- `cloudfunctions/`

这是小程序后端的主业务实现层，负责：

- 商品创建
- 商品列表
- 商品详情
- 到期同步
- 最终判决
- 省钱统计
- 成就事件
- 链接解析
- 截图 OCR 桥接
- 到期提醒发送

### 3.3 Flutter 应用

- `flutter_app/`

这是移动端重建版本。当前默认不是后端优先，而是本地优先。

### 3.4 Mobile gateway

- `flutter_api_mock_server.js`
- `mobile_api/`

这是一个面向 Flutter 的独立 API 适配层，用统一 `/v1/...` 契约把数据源抽象出来。

### 3.5 设计与迁移文档

- `FLUTTER_MIGRATION_PLAN.md`
- `FLUTTER_APP_ARCHITECTURE.md`
- `LOCAL_FIRST_ARCHITECTURE.md`
- `MOBILE_API_SPEC.md`
- `MOBILE_GATEWAY_REMOTE_SETUP.md`

这些文件定义的是迁移方向、契约边界和实现策略。

### 3.6 运行与测试脚本

- `scripts/run_flutter_local_first.sh`
- `scripts/run_flutter_local_real_api.sh`
- `scripts/run_mobile_gateway_remote.sh`
- `scripts/check_mobile_gateway_bridge.sh`
- `scripts/start_vnc_xfce.sh`
- `scripts/stop_vnc_xfce.sh`

---

## 4. 业务域模型

整个项目围绕两个核心集合和一条状态机展开。

### 4.1 Item

`Item` 是主实体，代表一件“想买但暂缓决定”的商品。

核心字段：

- 标题、价格、来源平台、来源链接
- 购买欲强度
- 冷静期天数
- 冷静开始与结束时间
- 灵魂三问回答
- 分类推断
- 推荐冷静期结果
- 创建上下文
- 决策结果
- 已省金额 / 实际购买价格

### 4.2 Savings Event

`Savings Event` 是结果事件流，主要包含：

- `NO_BUY_SAVED`
- `ACHIEVEMENT_UNLOCKED`

它既承担“省钱流水”，也承担“成就流水”。

### 4.3 Item 状态机

核心状态：

- `COOLING`
- `PENDING_JUDGMENT`
- `NO_BUY_CONFIRMED`
- `BUY_CONFIRMED`

状态流转：

1. 创建商品后进入 `COOLING`
2. 冷静期结束后进入 `PENDING_JUDGMENT`
3. 用户选择“不买了”后进入 `NO_BUY_CONFIRMED`
4. 用户选择“还是买”后进入 `BUY_CONFIRMED`

这条状态机贯穿：

- 小程序首页分组展示
- 云函数同步逻辑
- Flutter 本地存储逻辑
- savings summary 的派生逻辑

---

## 5. 微信小程序架构

## 5.1 全局入口

文件：`app.js`

职责：

- 初始化 `wx.cloud`
- 检查应用更新
- 在 `onShow` 时检测剪贴板
- 自动识别电商链接
- 调用 `parseProductFromUrl` 做预填充
- 导航到创建页

这个入口承担了一个明显的平台特化能力：剪贴板拦截式种草识别。它是当前小程序端“减少用户手动录入成本”的关键入口。

## 5.2 页面结构

页面目录：

- `pages/home/`
- `pages/item-create/`
- `pages/item-detail/`
- `pages/item-judgment/`
- `pages/achievements/`
- `pages/settings/`

### 首页 `pages/home/`

职责：

- 调用 `syncExpiredItems`
- 调用 `listItems`
- 调用 `getSavingsSummary`
- 按状态分组为：
  - 待判决
  - 冷静中
  - 已完成
- 生成 action card，优先推动用户去处理待判决商品

这是小程序当前的主流程编排页。

### 创建页 `pages/item-create/`

职责：

- 支持手动录入
- 支持剪贴板链接预填充
- 支持截图上传与 OCR 云函数
- 本地草稿恢复
- 冷静期推荐
- 灵魂三问收集
- 提交 `createItem`

这个页面是当前项目输入复杂度最高的页面，也是承接“链接解析 / OCR / 草稿 / 推荐规则”的聚合点。

### 详情页 `pages/item-detail/`

职责：

- 查看单个商品详情
- 展示倒计时和记录信息

### 判决页 `pages/item-judgment/`

职责：

- 在 `PENDING_JUDGMENT` 状态下做最终选择
- 提交 `submitDecision`

### 成就页 `pages/achievements/`

职责：

- 调用 `getSavingsSummary`
- 调用 `listSavingsEvents`
- 展示累计省钱、里程碑、近期事件
- 展示 recommendation / trend / source / category / context 等洞察

### 设置页 `pages/settings/`

职责：

- 查询提醒可用性
- 调用 `sendExpiryReminder` 的 `probe` 模式
- 展示模板配置、payload 预览、待发送 / 待重试 / 待配置状态
- 提供玩法说明、FAQ、关于信息

---

## 6. 微信云函数架构

云函数目录：`cloudfunctions/`

当前是标准的“前端页面 -> 云函数 -> 云数据库”架构，没有单独的业务服务层。

## 6.1 读路径

### `listItems`

职责：

- 按用户 `openid` 查询 `items`
- 支持分页
- 统计 `COOLING` 与 `PENDING_JUDGMENT` 数量

### `getItemDetail`

职责：

- 获取单个商品详情

### `getSavingsSummary`

职责：

- 汇总 `NO_BUY_SAVED`
- 计算累计金额、次数、最大单笔金额
- 读取最近成就
- 计算行为洞察：
  - recommendationStats
  - trendStats
  - sourceInsight
  - categoryInsight
  - crossSignalInsight
  - contextInsight
  - primaryInsight

### `listSavingsEvents`

职责：

- 查询 savings 事件流

## 6.2 写路径

### `createItem`

职责：

- 校验输入
- 归一化 `sourceType`
- 推断 `entryMethod`
- 推断 `categoryInference`
- 生成 `creationContext`
- 记录冷静期推荐结果
- 写入 `items`

这是“小程序业务规则最密集”的单个入口之一。

### `submitDecision`

职责：

- 校验 item 是否存在且属于当前用户
- 限制只能从 `PENDING_JUDGMENT` 提交
- 事务化更新 item
- 如果是 `NO_BUY`：
  - 写入 `NO_BUY_SAVED`
  - 计算累计金额
  - 检查并发放里程碑成就
- 如果是 `BUY`：
  - 更新购买结果，不创建 savings 记录

这是项目里最关键的事务边界。

### `syncExpiredItems`

职责：

- 查找过期但仍处于 `COOLING` 的商品
- 批量改成 `PENDING_JUDGMENT`
- 初始化 reminder 状态

这个函数承担“冷静期到期后的状态推进”。

## 6.3 辅助能力函数

### `parseProductFromUrl`

职责：

- 从链接中提取商品信息
- 为创建页做自动填充

### `extractFromImage`

职责：

- 处理截图上传后的 OCR 识别流程
- 当前更接近预留接口，真实 OCR 还未完全接入

### `sendExpiryReminder`

职责：

- 扫描待提醒商品
- 生成模板消息 payload
- 支持 probe / dry-run / batch / retry 状态诊断

### `getOpenid`

职责：

- 提供用户身份读取辅助

---

## 7. 小程序数据存储架构

## 7.1 云数据库集合

### `items`

主业务表，存储：

- 商品基础信息
- 冷静期信息
- 推荐信息
- 创建上下文
- 提醒状态
- 最终决策

### `savings`

事件表，存储：

- 省钱流水
- 成就解锁流水
- 用于洞察的上下文 meta

## 7.2 设计特点

- `items` 保存过程态
- `savings` 保存结果事件
- `getSavingsSummary` 再基于事件做聚合

这是一个“过程数据 + 结果事件 + 聚合视图”的轻量结构，而不是重度规范化的多表系统。

---

## 8. Mobile API / Gateway 架构

这一层的目标不是服务小程序，而是给 Flutter / 原生 App 提供平台无关的接口边界。

入口：

- `flutter_api_mock_server.js`

核心模块：

- `mobile_api/http_app.js`
- `mobile_api/provider_factory.js`
- `mobile_api/mock_gateway.js`
- `mobile_api/snapshot_provider.js`
- `mobile_api/http_provider.js`
- `mobile_api/file_state_store.js`

## 8.1 HTTP 路由层

文件：`mobile_api/http_app.js`

职责：

- 提供统一 JSON response envelope
- 暴露：
  - `GET /health`
  - `GET /v1/items`
  - `GET /v1/items/:id`
  - `POST /v1/items`
  - `POST /v1/items/:id/decision`
  - `GET /v1/savings/summary`
  - `GET /v1/savings/events`

这层不关心真实数据来自哪里，只关心协议与错误格式。

## 8.2 Provider 工厂层

文件：`mobile_api/provider_factory.js`

职责：

- 按环境变量选择 provider
- 统一输出 `gateway` 与 `providerInfo`

支持三种 driver：

- `mock`
- `snapshot`
- `http`

## 8.3 Mock provider

文件：`mobile_api/mock_gateway.js`

职责：

- 在 Node 进程内维护一份演示状态
- 模拟 create / list / decision / summary
- 可以通过 `file_state_store.js` 持久化到本地文件

用途：

- Flutter 联调
- 无后端环境下的稳定演示

## 8.4 Snapshot provider

文件：`mobile_api/snapshot_provider.js`

职责：

- 从固定 JSON 快照只读提供数据

用途：

- 稳定回归测试
- 演示固定场景

## 8.5 HTTP provider

文件：`mobile_api/http_provider.js`

职责：

- 把 `/v1/...` 请求桥接到另一个远端 `/v1/...` 后端
- 支持 bearer token、超时、额外请求头

用途：

- 后续接真实后端
- 在不改 Flutter 客户端代码的前提下替换数据源

---

## 9. Flutter 应用架构

Flutter 当前是重建版移动端，也是未来去微信平台绑定的主方向。

## 9.1 入口与初始化

入口文件：

- `flutter_app/lib/main.dart`
- `flutter_app/lib/bootstrap.dart`

职责：

- 初始化 Flutter binding
- 在桌面端初始化 `sqflite_common_ffi`
- 启动 `ProviderScope`
- 渲染 `CooldownBoxApp`

## 9.2 App 层

文件：

- `flutter_app/lib/app/app.dart`
- `flutter_app/lib/app/router/app_router.dart`
- `flutter_app/lib/app/router/route_names.dart`
- `flutter_app/lib/app/theme/app_theme.dart`

职责：

- 主题
- 根组件
- 路由表

路由结构：

- `/`
- `/create`
- `/item/:itemId`
- `/item/:itemId/judgment`
- `/achievements`
- `/settings`

## 9.3 Domain 层

目录：

- `flutter_app/lib/domain/entities/`
- `flutter_app/lib/domain/enums/`
- `flutter_app/lib/domain/repositories/`

职责：

- 定义 `Item`、`ItemCreateDraft`、`QuestionAnswer`、`SavingsSummary`
- 定义 `ItemStatus`、`DecisionType`、`SourceType`
- 定义 repository 接口

这是 Flutter 侧最稳定的业务边界。

## 9.4 Data 层

目录：

- `flutter_app/lib/data/repositories/`
- `flutter_app/lib/data/datasources/remote/`

职责：

- 实现本地和远端两套 repository
- 维护本地备份编解码
- 维护 LocalDataStore 抽象

主要实现：

- `api_item_repository.dart`
- `api_savings_repository.dart`
- `local_item_repository.dart`
- `local_draft_repository.dart`
- `local_savings_repository.dart`
- `shared_preferences_local_data_store.dart`
- `sqlite_local_data_store.dart`
- `local_backup_codec.dart`

## 9.5 Feature 层

目录：

- `flutter_app/lib/features/home/`
- `flutter_app/lib/features/item_create/`
- `flutter_app/lib/features/item_detail/`
- `flutter_app/lib/features/item_judgment/`
- `flutter_app/lib/features/achievements/`
- `flutter_app/lib/features/settings/`
- `flutter_app/lib/features/shared/`

职责：

- 页面 UI
- 用户交互
- Store / Provider 驱动

共享状态文件：

- `item_store.dart`
- `savings_summary_store.dart`
- `providers.dart`
- `app_shell.dart`

---

## 10. Flutter 状态管理与依赖注入

核心文件：`flutter_app/lib/features/shared/providers.dart`

使用 `flutter_riverpod` 做依赖注入和状态管理。

关键 provider：

- `appConfigProvider`
- `apiClientProvider`
- `gatewayHealthProvider`
- `sharedPreferencesProvider`
- `localDataStoreProvider`
- `itemRepositoryProvider`
- `draftRepositoryProvider`
- `savingsRepositoryProvider`
- `itemStoreProvider`
- `itemDetailProvider`
- `savingsSummaryProvider`

设计重点：

- 配置决定当前运行在 local-first 还是 real-API
- repository 通过 provider 选择本地实现或 API 实现
- UI 层只依赖 store/provider，不直接依赖 HTTP 或持久化细节

---

## 11. Flutter local-first 架构

这是当前项目最重要的演进方向。

## 11.1 核心原则

- 主决策流程不依赖后端
- items 保存在设备本地
- 草稿保存在设备本地
- savings summary 由本地 item 派生
- 网络只用于可选增强功能

## 11.2 LocalDataStore 抽象

文件：`flutter_app/lib/data/repositories/local_data_store.dart`

这个抽象统一定义：

- 读写 items
- 读写 draft
- clearAll
- buildSnapshot
- applySnapshot

这样上层 repository 不需要关心底层到底是 SQLite 还是 SharedPreferences。

## 11.3 两套本地 driver

### `SqliteLocalDataStore`

当前默认 driver。

职责：

- 使用 SQLite 做结构化持久化
- 从 SharedPreferences 迁移旧数据
- 区分“未初始化”和“已初始化但为空”
- 支持快照导入 / 导出

### `SharedPreferencesLocalDataStore`

兼容 driver。

职责：

- 保持旧数据兼容
- 作为 SQLite 迁移源
- 仍可通过环境变量切换使用

## 11.4 本地 repository

### `LocalItemRepository`

职责：

- 从本地读取 items
- 自动把过期 `COOLING` item 变成 `PENDING_JUDGMENT`
- 创建 item
- 提交决策
- 提供 seed demo items

### `LocalDraftRepository`

职责：

- 保存创建页草稿
- 恢复草稿
- 清理草稿

### `LocalSavingsRepository`

职责：

- 直接基于本地 item 列表派生 `SavingsSummary`

这说明 Flutter 当前的 local-first 不是“本地缓存远端数据”，而是“本地数据就是主数据源”。

## 11.5 本地快照能力

文件：

- `local_backup_codec.dart`
- `settings_page.dart`

能力：

- 查看本地 JSON
- 复制本地 JSON
- 导入 JSON 快照
- 重置本地数据

这套能力的意义：

- 手动备份
- 手动迁移
- 联调回放
- 无调试器验证本地持久化结果

---

## 12. Flutter real-API 模式

虽然当前主方向是 local-first，但远端模式仍然保留。

启用方式取决于：

- `API_BASE_URL`
- `USE_MOCK_REPOSITORY`

在 real-API 模式下：

- `ApiClient` 负责 HTTP 请求
- `ItemRemoteDataSource` / `SavingsRemoteDataSource` 发起 `/v1/...` 请求
- `ApiItemRepository` / `ApiSavingsRepository` 做 DTO 到实体映射
- 设置页通过 `/health` 展示 gateway 诊断

这使 Flutter 可以在三种模式下运行：

1. 纯 local-first
2. 对接本地 gateway
3. 对接远端 `/v1/...` 后端

---

## 13. 提醒与通知架构

当前提醒主线仍然在小程序侧，Flutter 还没有真正接入推送。

## 13.1 小程序提醒链路

触发条件：

- item 到期
- `syncExpiredItems` 把状态推进到 `PENDING_JUDGMENT`
- `sendExpiryReminder` 扫描可提醒商品

状态字段：

- `COOLING`
- `PENDING`
- `RETRY_PENDING`
- `SENT`
- `CONFIG_MISSING`

当前特征：

- 已实现诊断、探测、payload 预览、重试退避
- 真实模板 ID 与生产调度仍需配置

## 13.2 Flutter 的通知边界

在设计文档里，Flutter 未来将接：

- 本地通知
- 远端消息

但当前仓库里通知还是“架构预留多于实际接通”。

---

## 14. 关键数据流

## 14.1 小程序创建商品

1. 用户在 `app.js` 被剪贴板链接拦截，或手动进入创建页
2. 创建页做链接解析 / OCR / 草稿恢复 / 推荐计算
3. 页面调用 `createItem`
4. 云函数写入 `items`
5. 首页重新拉取列表与 summary

## 14.2 小程序到期推进

1. 首页刷新时先调用 `syncExpiredItems`
2. 云函数把过期 `COOLING` item 改成 `PENDING_JUDGMENT`
3. 首页重新分组展示

## 14.3 小程序最终判决

1. 判决页调用 `submitDecision`
2. 云函数事务更新 `items`
3. 如果是不买：
   - 写入 `savings`
   - 计算累计金额
   - 发放成就
4. 成就页和首页重新拉取聚合结果

## 14.4 Flutter local-first 创建与判决

1. 页面调用 `ItemStore`
2. `ItemStore` 调用 `LocalItemRepository`
3. `LocalItemRepository` 调用 `LocalDataStore`
4. 数据写入 SQLite 或 SharedPreferences
5. `itemStoreProvider` 更新
6. `savingsSummaryProvider` 监听 item 变化后重新派生 summary

## 14.5 Flutter JSON 导入 / 重置

1. 设置页触发导入或重置
2. `LocalDataStore` 应用快照或清空
3. 失效相关 provider
4. 页面重新读取 items / draft / summary

---

## 15. 运行模式矩阵

## 15.1 微信小程序模式

- 前端：微信小程序页面
- 后端：微信云函数
- 数据：云数据库

## 15.2 Flutter local-first 模式

- 前端：Flutter
- 后端：无强依赖
- 数据：本地 SQLite / SharedPreferences

## 15.3 Flutter + local gateway 模式

- 前端：Flutter
- 中间层：Node mobile gateway
- 数据：mock / snapshot / http provider

## 15.4 Flutter + 远端真实 API 模式

- 前端：Flutter
- 中间层：gateway 或真实 `/v1/...` 服务
- 数据：远端后端

---

## 16. 部署与运行架构

## 16.1 小程序

依赖：

- 微信开发者工具
- 微信云开发环境

## 16.2 Flutter

依赖：

- 仓库内 Flutter SDK：`.flutter-sdk/`
- 桌面端 `sqflite_common_ffi`
- Linux server 预览时的系统 SQLite

## 16.3 服务器预览

当前已落地的服务器预览路径：

- TigerVNC + XFCE
- `scripts/start_vnc_xfce.sh`
- `scripts/stop_vnc_xfce.sh`
- SSH 隧道到 `localhost:5901`

这个路径的目的不是正式部署，而是：

- 在无本地桌面的 Linux 服务器上预览 Flutter Linux bundle
- 做 manual runtime validation

---

## 17. 当前架构决策与取舍

## 17.1 为什么保留小程序主线

- 当前业务已能跑
- 微信生态入口仍有价值
- 提醒能力依赖微信订阅消息

## 17.2 为什么新增 mobile gateway

- 把 Flutter 从微信云函数直接耦合里解出来
- 给未来真实后端预留统一 API 边界
- 让 mock / snapshot / http 具备可替换性

## 17.3 为什么转向 local-first Flutter

- 核心业务天然适合单机决策闭环
- 减少对常在线后端的依赖
- 先保证主流程可用，再考虑 OCR / 链接增强 / 同步

## 17.4 为什么保留 real-API 模式

- 后续可能仍有：
  - OCR
  - 富链接解析
  - 云备份
  - 多设备同步
  - 远端统计增强

所以 local-first 不是“永远不要网络”，而是“网络不是主依赖”。

---

## 18. 当前最关键的架构主线

如果只抓住一条主线，当前项目真正的中心已经不是 Web 原型，也不是 mobile gateway，而是：

1. 小程序继续作为现网可用产品
2. Flutter 作为下一代统一移动端
3. Flutter 默认走 local-first
4. network helper 变成可选增强层

因此，当前最重要的架构文件组合是：

- `README.md`
- `STATUS.md`
- `SESSION_HANDOFF.md`
- `PROJECT_ARCHITECTURE.md`
- `FLUTTER_APP_ARCHITECTURE.md`
- `LOCAL_FIRST_ARCHITECTURE.md`
- `MOBILE_API_SPEC.md`
- `flutter_app/README.md`

---

## 19. 后续演进方向

从架构上看，后续最合理的演进顺序是：

1. 继续验证 Flutter local-first 运行时稳定性
2. 评估 SQLite 是否已经足够，还是要继续走 Isar
3. 把 OCR、链接解析做成可选网络增强
4. 如果出现多端恢复需求，再设计备份 / 同步
5. 在必要时把 mobile gateway 后面的 `http` provider 接到真实服务

这条路线能保证：

- 核心决策流程始终可用
- 平台迁移风险可控
- 后端复杂度按需增加，而不是提前过度设计
