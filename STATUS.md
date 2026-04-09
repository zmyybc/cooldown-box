# 省钱任意门 - 开发状态

## 当前阶段

Phase 3 - 用户决策引导增强中

当前重点已经从 Web 预览切换到微信小程序主线。

## 当前结论

- Web 预览版仍可用于演示交互概念
- 微信小程序主流程已经存在并可继续迭代
- Phase 1 用户侧优化已完成一轮实现
- Phase 2 冷静期智能推荐已完成首版实现
- Phase 3 行为洞察已开始落地
- 提醒能力已完成状态和发送链路代码，但真实推送还依赖模板 ID 配置
- Flutter 迁移规划文档已完成，移动端脚手架已开始
- 本地 Flutter SDK 已安装到工作区，`flutter_app/` 已具备 Android / iOS 包装层
- Flutter 路线已开始从 backend-first 转向 local-first
- Flutter 本地优先默认存储驱动已切到 SQLite，并保留从 `shared_preferences` 迁移入口

## 已完成工作

### Web 预览版

- [x] Tinder 风格滑动卡片界面
- [x] 剪贴板电商链接检测
- [x] LocalStorage 持久化
- [x] 已省金额和拦截次数展示
- [x] 添加新商品表单
- [x] 冷静仓列表展示
- [x] 响应式移动端适配

### 微信小程序主流程

- [x] 云开发初始化和全局剪贴板拦截
- [x] 首页列表、详情页、判决页、成就页、设置页
- [x] 商品创建、列表获取、详情获取、过期同步、最终判决等云函数
- [x] `items` / `savings` 两个核心集合的数据流
- [x] 冷静期结束后从 `COOLING` 切换到 `PENDING_JUDGMENT`

### 本轮已完成的 Phase 1 优化

#### P0 自动填充增强

- [x] 扩展剪贴板链接识别范围
  - 支持更多短链和平台域名变体
- [x] 优化链接解析云函数
  - 增强标题、价格、商品 ID 的 fallback 提取
- [x] 创建页显示自动填充提示
  - 区分链接预填充和截图预填充
- [x] 粘贴链接后直接尝试调用解析云函数补全信息

#### P1 提醒链路增强

- [x] 商品创建时将提醒状态初始化为 `COOLING`
- [x] 商品过期时将提醒状态推进到 `PENDING`
- [x] `sendExpiryReminder` 支持
  - `probe` 能力检测
  - 模板字段映射与 payload 预览
  - 单条提醒处理
  - 批量提醒处理
  - `scheduled` 调度入口
  - 发送状态回写
  - 重试退避与下次尝试时间
  - 模板缺失时标记 `CONFIG_MISSING`
- [x] 设置页展示提醒服务真实状态
- [x] 设置页展示待发送 / 待重试等提醒诊断信息
- [x] 设置页可直接查看模板字段映射与 payload 预览
- [x] 设置页只在模板 ID 存在时才请求订阅

#### P2 首页改成行动优先

- [x] 首页并行获取商品列表和省钱统计
- [x] 新增“现在最重要”行动卡片
- [x] 按状态拆分首页列表
  - 待判决
  - 冷静中
  - 已完成
- [x] 将 `PENDING_JUDGMENT` 商品提升到最顶部

### 本轮已完成的 Phase 2 优化

#### P3 冷静期智能推荐首版

- [x] 创建页根据价格、心动指数、来源平台、拦截上下文计算推荐冷静期
- [x] 推荐天数会在用户未手动干预前自动应用
- [x] 创建页显示推荐理由和“采用建议”入口
- [x] 当用户覆盖建议时，界面会明确提示当前选择与建议不一致
- [x] 推荐结果增加风险等级和风险分展示
- [x] 创建商品时持久化推荐元数据
  - 推荐天数
  - 风险分 / 风险等级
  - 是否采纳
  - 推荐文案
  - 推荐理由
  - 是否手动覆盖
  - 规则版本
  - 推荐输入快照

#### P5 创建流程减负

- [x] 创建页支持本地草稿自动恢复
- [x] 离开页面时自动保存草稿
- [x] 可选信息支持折叠收起
- [x] “为什么想买”与来源补充信息移入可选区
- [x] 灵魂三问增加快捷回答 chips
- [x] 自动聚焦下一个缺失字段
- [x] 灵魂三问增加更明确的回答质量提示

### 本轮已完成的 Phase 3 优化

#### P4 行为洞察起步版

- [x] `getSavingsSummary` 增加冷静期推荐分析聚合
- [x] 统计推荐采纳率与手动改写次数
- [x] 统计高风险推荐场景下的最终放弃率
- [x] 对比采纳建议与手动改写后的最终不买率
- [x] 增加最近 7 天 / 30 天省钱趋势统计
- [x] 增加最容易触发冲动消费的平台来源洞察
- [x] 增加最容易触发冲动消费的品类洞察
- [x] 增加高频冲动品类 Top 3 排名
- [x] 增加来源 × 品类、风险 × 品类的组合洞察
- [x] 增加触发时段与触发入口的场景洞察
- [x] 基于推荐数据生成简短洞察文案
- [x] 将多个信号汇总为“最值得注意”的主洞察
- [x] 成就页增加“冷静期洞察”卡片
- [x] 成就页增加“品类洞察”卡片
- [x] 成就页增加“组合洞察”卡片
- [x] 成就页增加“触发场景”卡片
- [x] 成就页增加“最值得注意”主洞察卡片
- [x] 创建商品时增加轻量分类推断元数据
- [x] 创建商品时开始记录入口方式、时段、工作日/周末、链接类型等上下文
- [x] 省钱事件开始携带分类与推荐风险元数据

### Flutter 迁移起步

- [x] 完成 Flutter 迁移方案文档
- [x] 完成移动端 API 契约草案
- [x] 完成 Flutter 应用架构草案
- [x] 完成 Flutter 实施顺序与里程碑规划
- [x] 在工作区内安装本地 Flutter SDK
- [x] 新建 `flutter_app/` 脚手架目录
- [x] 搭建 Flutter app shell、router、theme、domain 基础模型
- [x] 搭建 mock item repository 和 in-memory draft repository
- [x] 为 list/create/detail/judgment 搭建移动端 HTTP API adapter 骨架
- [x] Flutter 侧 item store 已支持 mock / real API 切换
- [x] 为 savings summary 搭建 typed domain model 和 HTTP API adapter 骨架
- [x] Flutter 成就页已从占位改为真实 summary 结构
- [x] Flutter 首页已支持下拉刷新
- [x] Flutter 创建页已补上提交中 / 提交失败提示
- [x] Flutter 详情页与判决页已补上异步 loading / error 状态
- [x] Flutter 设置页已显示当前 mock / real API 模式与 API 目标
- [x] Flutter 设置页已在 real-API 模式下显示网关 `/health` 诊断信息
- [x] Flutter 设置页已在本地优先模式下显示本地存储状态并支持清空测试数据
- [x] Flutter 设置页已在本地优先模式下显示本地 item 数量与已省金额诊断
- [x] Flutter 设置页已在本地优先模式下支持预览和复制本地 JSON 快照
- [x] Flutter 设置页已在本地优先模式下支持导入本地 JSON 快照
- [x] Flutter 本地 JSON 快照已补上 schema/version 元数据与向后兼容解析
- [x] Flutter 本地持久化已抽出统一 `local_data_store.dart` 服务层
- [x] Flutter 本地持久化已拆成 `LocalDataStore` 抽象层 + `SharedPreferencesLocalDataStore` 驱动
- [x] Flutter 默认 repository 路径已开始切换到本地持久化
- [x] Flutter 本地 items repository 已接入 `shared_preferences`
- [x] Flutter 本地 draft repository 已接入 `shared_preferences`
- [x] Flutter 本地 savings summary 已开始由本地 items 推导
- [x] 新增本地 `flutter_api_mock_server.js` 以模拟移动端 `/v1/...` HTTP 接口
- [x] 将本地 mock server 拆分为可扩展的 `mobile_api/` gateway 模块
- [x] 本地 mobile API 已支持可选 JSON 文件持久化状态
- [x] 本地 mobile API 已拆分 provider factory 与 HTTP route 层
- [x] 本地 mobile API 已支持只读 snapshot provider
- [x] 本地 mobile API 已支持可写透传的 http provider
- [x] http provider 已支持 bearer 鉴权、超时和额外请求头
- [x] 本地 mock API 已通过读写契约验证
- [x] `flutter_app/` 已可在 real-API 模式下构建 Linux debug bundle
- [x] 新增 `scripts/run_flutter_local_real_api.sh` 简化本地 mock server + Linux real-API 联调
- [x] 搭建首页、创建页、详情页、判决页、成就页、设置页占位实现
- [x] 生成 `flutter_app/` 的 Android / iOS 原生工程包装层
- [x] `flutter_app/` 通过 `flutter analyze`
- [x] Flutter `submitDecision` 增加本地状态机边界校验，仅允许 `PENDING_JUDGMENT` 状态提交判决
- [x] Flutter 接入 `flutter_local_notifications` 本地通知，支持冷静期到期提醒与测试按钮
- [x] Flutter 首页与详情页增加剩余时间倒计时可读性显示
- [x] Flutter 设置页增加"全部立即到期"开发者调试功能
- [x] 新增 Fake LocalDataStore 与单元测试覆盖 `LocalItemRepository` / `LocalSavingsRepository`
- [x] 新增 Widget 测试与集成测试骨架（Home / Create / Create-to-Judgment Golden Path）
- [x] 新增 `scripts/run_flutter_tests.sh` 测试运行脚本
- [x] 新增 `NetworkEnhancementService` 抽象与 Noop / HTTP 双驱动实现
- [x] Flutter 创建页增加"粘贴链接自动填充"与"上传截图"可选增强入口

## 当前未完成事项

### 高优先级

- [ ] 配置真实的微信订阅消息模板 ID
- [ ] 用真实模板字段校准 `sendExpiryReminder` 的发送数据
- [ ] 为提醒链路配置真实的生产定时触发器
- [ ] 为截图识别接入真实 OCR 服务
- [ ] 根据真实使用数据继续调整冷静期推荐规则

### 中优先级

- [ ] 继续调优冷静期智能推荐
- [ ] 继续扩展行为洞察页
- [ ] 创建流程进一步减负
- [ ] 周报/月报式复盘
- [ ] 评估是否继续保留当前 SQLite 默认实现，或进一步切到 Isar
- [x] 为 Flutter 本地优先模式补上 OCR / 链接解析等可选网络增强
- [ ] 视需要决定是否保留真实 API adapter 作为可选同步层
- [ ] 将 `mobile_api/` gateway 的 mock 数据源替换为真实后端数据源

## 当前状态说明

### Web 预览

仍可通过以下方式访问：

- 本地: `http://localhost:8090/web-preview.html`
- 本地服务: 运行 `node server.js`

### 小程序当前状态

已经具备以下实际能力：

- 拦截剪贴板电商链接
- 预填创建页信息
- 保存商品进入冷静期
- 自动同步过期商品到待判决状态
- 进行最终购买/不买判决
- 记录省钱与成就数据
- 在首页优先呈现待处理决策
- 在成就页呈现主洞察、来源、趋势、品类、组合和触发场景层面的行为洞察

### 小程序当前限制

- 提醒功能还没有接入真实模板配置，无法保证真正推送到用户
- 截图导入目前仍以“上传成功 + 手动补充”为主，未完成真实 OCR

### Flutter 当前限制

- `flutter test` 在当前沙箱环境下无法运行，因为 Flutter tester 需要绑定本地 socket（测试代码已就绪，请在正常 Flutter 主机上运行）
- `flutter_app/` 的本地优先核心闭环已硬化（状态边界、本地通知、倒计时显示），但尚未在真实移动设备上验证
- 远端 gateway 路径仍可用，但对产品主路径已不再是必需依赖

## 相关文档

- `README.md`: 项目总体说明
- `CHANGELOG.md`: 每轮实现记录
- `OPTIMIZATION_ROADMAP.md`: 用户侧优化路线图
- `REMINDER_DEPLOYMENT.md`: 提醒部署与生产接入说明
- `REMINDER_ENV.example`: 提醒环境变量样例
- `REMINDER_SCHEDULER_PAYLOAD.json`: 调度调用样例
- `FLUTTER_MIGRATION_PLAN.md`: Flutter 迁移方案
- `MOBILE_API_SPEC.md`: 移动端 API 契约草案
- `FLUTTER_APP_ARCHITECTURE.md`: Flutter 应用架构草案
- `FLUTTER_BUILD_ORDER.md`: Flutter 实施顺序与里程碑
- `LOCAL_FIRST_ARCHITECTURE.md`: Flutter 本地优先架构说明
- `FLUTTER_TEST_STRATEGY.md`: Flutter 测试分层与运行说明
- `FLUTTER_NETWORK_ENHANCEMENTS.md`: Flutter 可选网络增强框架说明
- `MOBILE_GATEWAY_REMOTE_SETUP.md`: 远端 mobile gateway 接入说明
- `MOBILE_GATEWAY_REMOTE_ENV.example`: 远端 gateway 环境变量样例
- `SESSION_HANDOFF.md`: 下次 Codex 会话的接续说明
- `scripts/run_mobile_gateway_remote.sh`: 远端 gateway 启动脚本
- `scripts/check_mobile_gateway_bridge.sh`: 远端 gateway 冒烟检查脚本
- `flutter_app/README.md`: Flutter 脚手架说明

---

*最后更新: 2026-04-09*
