# 省钱任意门 (Cool-Down Box)

一个帮助用户控制冲动消费的微信小程序。

## 项目结构

```
├── app.js                 # 小程序入口
├── app.json               # 全局配置
├── app.wxss               # 全局样式
├── .flutter-sdk/          # 本地 Flutter SDK（工作区内安装）
├── flutter_app/           # Flutter 移动端脚手架
├── project.config.json    # 项目配置
├── sitemap.json           # 站点地图
├── cloudfunctions/        # 云函数
│   ├── createItem/        # 创建商品
│   ├── listItems/         # 获取商品列表
│   ├── getItemDetail/     # 获取商品详情
│   ├── syncExpiredItems/  # 同步过期商品状态
│   ├── submitDecision/    # 提交最终决策
│   ├── getSavingsSummary/ # 获取省钱统计
│   ├── listSavingsEvents/ # 获取省钱事件列表
│   └── sendExpiryReminder/# 发送到期提醒
└── pages/                 # 页面
    ├── home/              # 首页 - 冷静仓列表
    ├── item-create/       # 新增商品页
    ├── item-detail/       # 商品详情页
    ├── item-judgment/     # 最终审判页
    ├── achievements/      # 成就页
    └── settings/          # 设置页
```

## 快速开始

1. 使用微信开发者工具打开项目
2. 在 `app.js` 中修改云开发环境ID
3. 在云开发控制台创建数据库集合：`items` 和 `savings`
4. 上传并部署云函数
5. 编译预览

## 当前进展

- 小程序主流程已经落地，不再只是 Web 原型
- 首页已改成行动优先
  - 待判决商品优先展示
  - 增加顶部行动卡片
- 链接预填充已增强
  - 支持更多平台短链
  - 创建页显示自动填充提示
- 提醒链路代码已补齐状态管理
  - 已支持批量、调度入口和重试退避
  - 模板字段名可通过环境变量配置
  - 设置页可直接查看模板映射和 payload 预览诊断
  - 但真实推送仍需配置订阅模板 ID 和生产定时触发器
- 冷静期智能推荐已完成首版
  - 会根据价格、购买欲和来源给出建议天数
  - 会记录用户是否采纳建议
- 创建流程已开始减负
  - 支持本地草稿恢复
  - 可选信息可折叠
  - 灵魂三问支持快捷回答
  - 会自动引导到下一个缺失字段
- 成就页已开始显示行为洞察
  - 包括建议采纳率、手动改写次数、高风险放弃率
  - 以及主洞察、近期趋势、主要冲动来源平台、主要冲动品类、建议有效性对比、组合洞察和触发场景
- 截图导入入口已存在
  - 但真实 OCR 识别仍未完成

## 项目文档

- `STATUS.md`: 当前阶段与整体状态
- `PROJECT_ARCHITECTURE.md`: 整个项目的统一总架构说明
- `CHANGELOG.md`: 每轮实现的增量记录
- `OPTIMIZATION_ROADMAP.md`: 用户侧优化路线图
- `REMINDER_DEPLOYMENT.md`: 提醒功能的部署与联调步骤
- `REMINDER_ENV.example`: 提醒环境变量示例
- `REMINDER_SCHEDULER_PAYLOAD.json`: 定时触发器示例 payload
- `FLUTTER_MIGRATION_PLAN.md`: 从小程序迁移到 Android/iOS 单代码库的方案
- `MOBILE_API_SPEC.md`: 面向 Flutter / 原生 App 的平台无关接口契约
- `FLUTTER_APP_ARCHITECTURE.md`: Flutter App 的模块、状态和通知架构
- `FLUTTER_BUILD_ORDER.md`: Flutter 迁移的分里程碑实现顺序
- `LOCAL_FIRST_ARCHITECTURE.md`: Flutter 本地优先架构和迁移方向
- `MOBILE_GATEWAY_REMOTE_SETUP.md`: 将本地 mobile gateway 桥接到真实远端 `/v1/...` 后端的步骤
- `MOBILE_GATEWAY_REMOTE_ENV.example`: 远端 gateway 桥接环境变量示例
- `SESSION_HANDOFF.md`: 供下次 Codex 会话直接接续的当前进度说明
- `scripts/run_mobile_gateway_remote.sh`: 从 env 文件启动远端 gateway bridge
- `scripts/check_mobile_gateway_bridge.sh`: 对 bridge 做基础健康检查
- `flutter_app/README.md`: Flutter 脚手架的当前状态和下一步
- `FLUTTER_LOCAL_FIRST_RUNTIME_CHECKLIST.md`: Flutter 本地优先运行时验证清单
- `FLUTTER_LOCAL_FIRST_TEST_REPORT_TEMPLATE.md`: Flutter 本地优先验证结果记录模板
- `scripts/start_vnc_xfce.sh`: 在服务器上启动 XFCE + TigerVNC 预览桌面
- `scripts/stop_vnc_xfce.sh`: 停止服务器上的 TigerVNC 预览桌面

## Flutter 移动端现状

- 工作区内已经安装本地 Flutter SDK，可直接用 `./.flutter-sdk/bin/flutter`
- `flutter_app/` 已生成 Android / iOS 原生工程包装层
- `flutter_app/` 当前已通过 `flutter analyze`
- `flutter_app/` 已具备可切换的数据层
  - 默认使用本地持久化 repository
  - 可通过 `--dart-define=USE_MOCK_REPOSITORY=false` 和 `--dart-define=API_BASE_URL=...` 切到真实 API
- `flutter_app/` 已开始本地优先改造
  - items 默认保存在设备本地
  - create draft 默认保存在设备本地
  - savings summary 默认由本地数据计算
- `flutter_app/` 当前已完成两条真实 API 接口骨架
  - item list/create/detail/judgment
  - savings summary
- `flutter_app/` 已补上第一轮异步交互处理
  - 首页下拉刷新
  - 详情页 / 判决页 loading 与 error 状态
  - 创建页提交中与失败提示
- Flutter 设置页现在会直接显示当前是本地优先模式还是真实 API 模式，以及 API_BASE_URL
- Flutter 设置页在 real-API 模式下还会调用 `/health`，显示当前网关 driver、是否可写，以及后端目标信息
- Flutter 设置页在本地优先模式下会显示本地存储状态，并支持一键清空设备上的测试数据
- Flutter 设置页现在还会显示本地 items 数量、待判决数量和已省金额，便于验证本地优先流程
- Flutter 设置页现在还支持直接预览和复制设备上的本地 JSON，便于无调试器自检本地持久化结果
- Flutter 设置页现在还支持导入之前导出的本地 JSON 快照，便于恢复、迁移和手工回放测试数据
- 本地 JSON 快照现在带有 schema/version 元数据，后续切换到 SQLite/Isar 时也能保留兼容迁移入口
- `flutter_app/` 现在还有统一的 `local_data_store.dart` 持久化入口，后续替换底层存储时不需要重写设置页和各个 repository
- Flutter 本地优先当前默认会优先走 SQLite driver，并在需要时从 `shared_preferences` 迁移旧数据
- 当前本地持久化已拆成 `LocalDataStore` 抽象层，并包含 `SqliteLocalDataStore` 与 `SharedPreferencesLocalDataStore` 两个 driver
- `http` bridge 现在支持通过环境变量配置 bearer token、超时和额外请求头，方便对接受保护的远端网关
- 仓库内新增 `flutter_api_mock_server.js`
  - 以 `/v1/...` 形式提供本地 HTTP mock API
  - 可直接驱动 `flutter_app/` 的 real-API 模式
  - 现在已拆分为可扩展的 `mobile_api/` gateway 模块，后续替换真实数据源时不用重写整套路由
  - 支持通过 `MOBILE_API_STATE_FILE` 持久化本地 API 状态，便于多轮联调
  - 现在已区分 provider factory 和 HTTP route 层，后续接真实后端时只需要补 provider
  - 现在还支持只读 `snapshot` driver，可用固定 JSON 数据做稳定联调
  - 现在还支持 `http` driver，可桥接到另一个 `/v1/...` 后端并透传写操作
- 仓库内新增 `scripts/run_flutter_local_real_api.sh`
  - 可直接启动本地 mock server
  - 可直接以 real-API 模式运行 Flutter Linux 桌面端
- 仓库内新增 `scripts/run_flutter_local_first.sh`
  - 可直接以 local-first 模式运行 Flutter Linux 桌面端
  - 可通过 `LOCAL_STORAGE_DRIVER=sqlite|shared_preferences` 切换本地存储驱动
- 仓库内新增 `scripts/start_vnc_xfce.sh` / `scripts/stop_vnc_xfce.sh`
  - 可在无 systemd 的 Linux 服务器上直接起 TigerVNC + XFCE 会话
  - 当前验证方式推荐先 SSH 隧道到 `localhost:5901` 再用 VNC 客户端连接
- `flutter_app/` 已完成一轮强验证
  - 本地 HTTP mock API 可读写验证
  - Linux desktop debug bundle 可在 real-API 模式下构建成功
- 当前服务器侧本地优先预览状态
  - Linux desktop bundle 已可构建
  - 服务器上已验证可启动 TigerVNC 桌面
  - Flutter app 在 VNC 会话里仍需要通过桌面内终端观察实际运行输出
- `flutter test` 在当前沙箱环境下会因为 localhost socket 限制失败，需在正常 Flutter 主机上运行
  - 当前仓库里还会额外遇到 Dart analytics/native-assets 对只读 `~/.dart-tool` 的限制，更适合在正常 Flutter 主机上验证

## 数据库集合

### items 集合
存储商品信息，包含字段：
- title: 商品名称
- price: 价格
- status: 状态 (COOLING/PENDING_JUDGMENT/NO_BUY_CONFIRMED/BUY_CONFIRMED)
- cooldownDays: 冷静期天数
- cooldownEndAt: 冷静期结束时间
- questionAnswers: 灵魂三问回答

### savings 集合
存储省钱记录和成就，包含字段：
- itemId: 关联的商品ID
- eventType: 事件类型 (NO_BUY_SAVED/ACHIEVEMENT_UNLOCKED)
- amount: 金额
- achievementCode: 成就编码

## 核心流程

1. **关入冷静仓**: 用户添加想买的商品，设置冷静期，回答灵魂三问
2. **冷静倒计时**: 冷静期内商品状态为 COOLING，无法直接购买
3. **最终审判**: 冷静期结束后，用户选择「不买了」或「还是要买」
4. **省钱成就**: 记录成功省下的金额，解锁成就里程碑

## 技术栈

- 微信小程序原生开发 (WXML/WXSS/JS)
- 微信云开发 (云数据库 + 云函数)

## 后续优化

- 完成真实订阅消息模板配置
- 为截图导入接入真实 OCR
- 继续调优冷静期智能推荐规则
- 继续扩展行为洞察页
