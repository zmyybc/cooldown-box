# 省钱任意门 Phase 1 设计文档

## 1. 文档目标与范围

本文档用于定义微信小程序「省钱任意门（Cool-Down Box / 冷静仓）」MVP 阶段的系统架构、数据结构、模块边界、核心流程与云函数接口。

约束范围：

- 仅覆盖 Phase 1 架构与设计，不包含任何可执行源码
- 技术栈限定为原生微信小程序 `WXML / WXSS / JS` 与微信云开发
- 不引入外部复杂后端框架
- 设计需兼容微信官方能力边界，例如剪贴板读取、订阅消息、云数据库、云函数、云调用

---

## 2. System Architecture Overview

### 2.1 技术栈

- 前端：WeChat Mini Program 原生开发
  - 视图层：`WXML`
  - 样式层：`WXSS`
  - 逻辑层：`JavaScript`
- 云端：WeChat Cloud Development
  - Cloud Database
  - Cloud Functions
  - 订阅消息相关云调用

### 2.2 架构原则

- 轻后端：业务逻辑尽量围绕云函数与云数据库展开
- 单用户隔离：所有记录默认按微信用户维度隔离，基于云开发用户身份体系处理
- 状态驱动：商品全生命周期围绕状态机推进，而不是页面临时状态
- 可回溯：关键决策、节省金额、成就发放均保留事件痕迹
- 弹性倒计时：优先使用云端定时触发器；若环境未开启，则使用“懒更新 + 页面进入校正”兜底

### 2.3 高层架构

```mermaid
flowchart TD
    U[用户] --> MP[微信小程序前端]
    MP --> API[云函数层]
    API --> DB[(云数据库)]
    API --> SUB[订阅消息云调用]
    DB --> API
    API --> MP
```

### 2.4 逻辑分层

#### A. 表现层

- 页面渲染
- 表单输入与校验
- 倒计时展示
- 成就与反馈文案展示

#### B. 应用层

- 商品创建与更新
- 冷静期状态判定
- 最终决策提交
- 成就统计与文案映射

#### C. 数据层

- `items` 集合存储商品主记录
- `savings` 集合存储省钱事件与成就记录

---

## 3. Database Schema Design

## 3.1 集合总览

MVP 仅定义两个业务集合：

- `items`：用户想买但需经历冷静期的商品记录
- `savings`：省钱事件、成就发放与聚合快照记录

说明：

- 云开发会为每条记录维护系统字段，例如 `_id`
- 用户隔离可依赖云开发默认身份字段与云函数上下文中的用户身份信息

## 3.2 `items` 集合设计

### 3.2.1 用途

存储用户录入的商品、冷静期、决策结果与后续状态。

### 3.2.2 字段定义

| 字段名 | 类型 | 必填 | 示例 | 说明 |
| --- | --- | --- | --- | --- |
| `_id` | String | 系统生成 | `item_xxx` | 主键 |
| `_openid` | String | 系统生成 | `user_openid` | 用户隔离标识 |
| `title` | String | 是 | `降噪耳机` | 商品名称 |
| `sourceType` | String(enum) | 是 | `taobao` | 来源平台：`taobao/jd/xiaohongshu/manual/other` |
| `sourceUrl` | String | 否 | `https://...` | 原始商品链接 |
| `price` | Number | 是 | `899` | 录入时价格，单位：元 |
| `currency` | String | 是 | `CNY` | MVP 固定为 `CNY` |
| `desireLevel` | Number | 是 | `4` | 购买欲等级，建议范围 `1-5` |
| `cooldownDays` | Number | 是 | `3` | 冷静期天数，范围 `3-7` |
| `cooldownStartAt` | Timestamp | 是 | `2026-04-07T10:00:00Z` | 冷静期开始时间 |
| `cooldownEndAt` | Timestamp | 是 | `2026-04-10T10:00:00Z` | 冷静期结束时间 |
| `status` | String(enum) | 是 | `COOLING` | 生命周期状态 |
| `needReason` | String | 否 | `通勤需要` | 用户填写的需要理由 |
| `questionAnswers` | Array<Object> | 是 | 见下 | 灵魂三问回答快照 |
| `clipboardDetected` | Boolean | 是 | `true` | 是否来自剪贴板读取 |
| `imageHint` | String | 否 | `耳机` | 非必需，仅用于展示占位词 |
| `decision` | String(enum) | 否 | `NO_BUY` | 冷静期结束后的最终决策 |
| `decisionAt` | Timestamp | 否 | `2026-04-10T11:00:00Z` | 决策提交时间 |
| `actualBuyPrice` | Number | 否 | `799` | 若最终购买，则记录实际支付价 |
| `savedAmount` | Number | 否 | `899` | 若放弃购买，则记录节省金额 |
| `subscribeTaskStatus` | String(enum) | 否 | `PENDING` | 订阅提醒处理状态 |
| `lastReminderAt` | Timestamp | 否 | `2026-04-10T10:00:00Z` | 最近一次提醒发送时间 |
| `expiredHandledAt` | Timestamp | 否 | `2026-04-10T10:05:00Z` | 过期状态被系统处理的时间 |
| `createdAt` | Timestamp | 是 | `2026-04-07T10:00:00Z` | 创建时间 |
| `updatedAt` | Timestamp | 是 | `2026-04-07T10:00:00Z` | 更新时间 |
| `isDeleted` | Boolean | 是 | `false` | 软删除标记 |

### 3.2.3 `questionAnswers` 结构

数组长度固定为 3，建议结构如下：

| 字段名 | 类型 | 说明 |
| --- | --- | --- |
| `questionKey` | String | 问题标识，例如 `need_now` |
| `questionText` | String | 展示给用户的问题文案快照 |
| `answerText` | String | 用户输入的回答 |

### 3.2.4 `status` 状态枚举

| 状态值 | 含义 |
| --- | --- |
| `COOLING` | 冷静期进行中，不允许跳转购买 |
| `PENDING_JUDGMENT` | 冷静期结束，等待用户最终判决 |
| `NO_BUY_CONFIRMED` | 用户确认不买 |
| `BUY_CONFIRMED` | 用户确认仍然购买 |
| `ARCHIVED` | 已归档，列表默认不高频展示 |

### 3.2.5 `decision` 枚举

| 值 | 含义 |
| --- | --- |
| `NO_BUY` | 想通了，不买了 |
| `BUY` | 还是要买 |

### 3.2.6 索引建议

| 索引名称 | 字段 | 用途 |
| --- | --- | --- |
| `idx_items_openid_status_createdAt` | `_openid, status, createdAt desc` | 首页按状态分组展示 |
| `idx_items_openid_cooldownEndAt` | `_openid, cooldownEndAt asc` | 查最近到期商品 |
| `idx_items_openid_decisionAt` | `_openid, decisionAt desc` | 查看历史审判记录 |
| `idx_items_openid_isDeleted_createdAt` | `_openid, isDeleted, createdAt desc` | 常规列表查询 |
| `idx_items_status_subscribeTaskStatus_cooldownEndAt` | `status, subscribeTaskStatus, cooldownEndAt asc` | 云函数批量扫描待提醒项目 |

## 3.3 `savings` 集合设计

### 3.3.1 用途

记录“省下了一笔钱”的事件，以及用于成就系统的快照与奖励发放记录。该集合是面向统计与激励的事件表，不替代 `items` 主记录。

### 3.3.2 字段定义

| 字段名 | 类型 | 必填 | 示例 | 说明 |
| --- | --- | --- | --- | --- |
| `_id` | String | 系统生成 | `saving_xxx` | 主键 |
| `_openid` | String | 系统生成 | `user_openid` | 用户隔离标识 |
| `itemId` | String | 是 | `item_xxx` | 对应商品记录 ID |
| `eventType` | String(enum) | 是 | `NO_BUY_SAVED` | 事件类型 |
| `amount` | Number | 是 | `899` | 本次节省金额 |
| `currency` | String | 是 | `CNY` | 币种 |
| `accumulatedSavedAmount` | Number | 是 | `2450` | 记录创建后累计省下金额 |
| `achievementCode` | String | 否 | `HOTPOT_X10` | 成就编码 |
| `achievementTitle` | String | 否 | `10 顿火锅守住了` | 成就名称 |
| `achievementDesc` | String | 否 | `累计省下 2000 元` | 成就描述 |
| `milestoneAmount` | Number | 否 | `2000` | 触发成就的金额阈值 |
| `createdAt` | Timestamp | 是 | `2026-04-10T11:00:00Z` | 记录时间 |
| `meta` | Object | 否 | 见下 | 扩展字段 |

### 3.3.3 `eventType` 枚举

| 值 | 含义 |
| --- | --- |
| `NO_BUY_SAVED` | 用户放弃购买，产生节省金额 |
| `ACHIEVEMENT_UNLOCKED` | 用户触发新的里程碑成就 |

### 3.3.4 `meta` 建议结构

| 字段名 | 类型 | 说明 |
| --- | --- | --- |
| `desireLevel` | Number | 触发该记录时商品的购买欲等级 |
| `sourceType` | String | 商品来源平台 |
| `cooldownDays` | Number | 冷静期长度 |
| `comparisonText` | String | 展示用比喻文案，如“相当于 10 顿火锅” |

### 3.3.5 索引建议

| 索引名称 | 字段 | 用途 |
| --- | --- | --- |
| `idx_savings_openid_createdAt` | `_openid, createdAt desc` | 成就流与历史展示 |
| `idx_savings_openid_eventType_createdAt` | `_openid, eventType, createdAt desc` | 过滤成就或节省事件 |
| `idx_savings_openid_accumulatedSavedAmount` | `_openid, accumulatedSavedAmount desc` | 获取最高累计里程碑 |
| `idx_savings_itemId` | `itemId` | 回溯某商品对应省钱记录 |

## 3.4 数据一致性约束

- `items.status = NO_BUY_CONFIRMED` 时，必须存在一条对应 `savings.eventType = NO_BUY_SAVED`
- 同一个 `itemId` 最多生成一条 `NO_BUY_SAVED`
- 成就记录可多条，但同一 `achievementCode` 对同一用户只应发放一次
- 所有金额字段统一使用 Number，单位为元；Phase 2 如需提升精度，可改为分为单位，但需整体一致

---

## 4. Module & Component Breakdown

## 4.1 前端页面结构

### 4.1.1 页面清单

| 页面 | 路径建议 | 作用 |
| --- | --- | --- |
| 首页 | `pages/home/index` | 展示冷静仓列表、最近到期项、快捷入口 |
| 新增商品页 | `pages/item-create/index` | 剪贴板导入或手动录入商品 |
| 商品详情页 | `pages/item-detail/index` | 查看单个商品的冷静期、问答、状态 |
| 最终审判页 | `pages/item-judgment/index` | 冷静期结束后执行“不买/还是买” |
| 成就页 | `pages/achievements/index` | 展示累计节省金额、成就勋章、历史记录 |
| 设置页 | `pages/settings/index` | 订阅消息授权引导、文案偏好、关于信息 |

### 4.1.2 页面职责说明

#### 首页

- 按状态展示 `COOLING` 与 `PENDING_JUDGMENT`
- 显示累计省下金额摘要
- 提供“关入冷静仓”入口

#### 新增商品页

- 尝试读取剪贴板
- 提供平台链接识别与手动输入
- 完成价格、购买欲、冷静期、灵魂三问录入

#### 商品详情页

- 展示商品信息与倒计时
- 冷静期内仅展示劝退文案，不展示购买跳转按钮
- 到期后可跳转最终审判页

#### 最终审判页

- 二选一决策
- 记录购买或放弃购买结果
- 放弃时触发节省事件与成就判断

#### 成就页

- 累计省下金额
- 成就列表
- 最近省钱记录
- 具象化文案映射，例如“相当于 X 顿火锅”

#### 设置页

- 订阅消息授权状态检查
- 是否开启到期提醒
- 产品说明

## 4.2 可复用组件

| 组件名 | 用途 |
| --- | --- |
| `item-card` | 首页商品卡片，展示标题、价格、状态、剩余时间 |
| `countdown-badge` | 倒计时徽标，支持不同状态颜色 |
| `price-display` | 金额展示组件 |
| `source-tag` | 平台来源标签 |
| `desire-level-picker` | 购买欲等级输入组件 |
| `cooldown-days-picker` | 3 至 7 天选择器 |
| `soul-question-form` | 灵魂三问输入区 |
| `empty-state` | 空状态展示 |
| `decision-panel` | 最终审判二选一区 |
| `achievement-card` | 成就卡片与文案展示 |
| `summary-stat` | 统计数字卡片 |
| `subscribe-guide` | 订阅消息引导区 |

## 4.3 云函数清单

| 云函数名 | 作用 |
| --- | --- |
| `createItem` | 创建冷静仓商品 |
| `listItems` | 获取首页与列表数据 |
| `getItemDetail` | 获取商品详情 |
| `syncExpiredItems` | 扫描并更新已到期商品状态 |
| `submitDecision` | 提交最终判决 |
| `getSavingsSummary` | 获取省钱统计与成就摘要 |
| `listSavingsEvents` | 获取省钱历史与成就流 |
| `sendExpiryReminder` | 发送到期提醒 |

说明：

- `syncExpiredItems` 可同时支持两种触发方式：
  - 页面进入前台时由前端主动调用
  - 云开发定时触发器周期调用

---

## 5. Core Logic Flows

## 5.1 关入冷静仓（Add Item Flow）

### 目标

将一个想买的商品转化为带冷静期约束的 `items` 记录。

### 流程步骤

1. 用户进入新增商品页
2. 前端尝试读取剪贴板内容
3. 若识别为电商链接，则自动填充来源平台与原始链接
4. 用户补充或修正商品名称、价格、购买欲等级
5. 用户选择冷静期天数，范围为 3 至 7 天
6. 系统强制展示灵魂三问，用户必须完成回答
7. 前端执行基础校验
8. 调用 `createItem`
9. 云函数写入 `items`
10. 返回创建结果，首页刷新列表

### 校验规则

- `title` 不能为空
- `price` 必须大于 0
- `desireLevel` 必须在 `1-5`
- `cooldownDays` 必须在 `3-7`
- 灵魂三问必须全部回答

### 失败处理

- 剪贴板读取失败：允许用户手动输入，不阻塞主流程
- 链接无法解析：保留 `sourceType = other` 或 `manual`
- 云函数失败：给出重试提示，不落本地脏状态

## 5.2 冷静倒计时（Countdown Mechanism）

### 目标

保证商品在冷静期内不可直接进入购买决策，且始终以时间状态驱动展示。

### 核心机制

- 创建商品时写入 `cooldownStartAt` 与 `cooldownEndAt`
- 前端展示剩余时间时，以服务端存储的截止时间为准
- 商品状态默认设为 `COOLING`
- 到达 `cooldownEndAt` 后，状态应转为 `PENDING_JUDGMENT`

### 状态更新策略

#### 优先方案：定时触发器

- 云端周期性执行 `syncExpiredItems`
- 扫描 `status = COOLING and cooldownEndAt <= now`
- 批量更新为 `PENDING_JUDGMENT`
- 可串联 `sendExpiryReminder`

#### 兜底方案：懒更新

- 用户打开首页、详情页、成就页时，先调用 `syncExpiredItems`
- 若检测到当前项目已过期，则即时修正状态

### 前端显示规则

- `COOLING`：展示剩余时间与劝退文案
- `PENDING_JUDGMENT`：隐藏倒计时，展示“最终审判”入口
- 冷静期内不提供直接跳转商品购买链接

## 5.3 最终审判（Decision at Countdown End）

### 目标

在冷静期结束后，让用户做一次明确的二选一决策，并将结果沉淀为业务数据。

### 流程步骤

1. 用户从首页或提醒消息进入最终审判页
2. 前端获取最新商品状态
3. 若状态仍为 `COOLING`，则阻止继续审判
4. 若状态为 `PENDING_JUDGMENT`，展示二选一
5. 用户选择：
   - `想通了，不买了`
   - `还是要买`
6. 前端调用 `submitDecision`
7. 云函数执行幂等校验
8. 云函数更新 `items`
9. 若选择不买，则写入 `savings`
10. 返回更新后的状态与统计摘要

### 分支 A：不买了

- `items.status -> NO_BUY_CONFIRMED`
- `items.decision = NO_BUY`
- `items.savedAmount = price`
- 创建 `savings.NO_BUY_SAVED`
- 判断是否触发新成就，必要时创建 `savings.ACHIEVEMENT_UNLOCKED`

### 分支 B：还是要买

- `items.status -> BUY_CONFIRMED`
- `items.decision = BUY`
- 可记录 `actualBuyPrice`
- 不写入节省金额

### 幂等要求

- 同一个商品若已经完成判决，再次提交必须直接返回当前结果
- 不允许重复产生省钱记录

## 5.4 省钱成就榜（Achievement System）

### 目标

通过可量化反馈，强化用户对“延迟消费带来收益”的感知。

### 统计口径

- 总节省金额 = 当前用户所有 `NO_BUY_SAVED.amount` 之和
- 省钱次数 = `NO_BUY_SAVED` 事件总数
- 最高单次拦截金额 = 最大 `amount`
- 当前最高成就阈值 = 最大已解锁 `milestoneAmount`

### 成就模型

建议使用里程碑式成就：

| 成就编码 | 阈值 | 展示文案示例 |
| --- | --- | --- |
| `SAVE_100` | 100 | `已拦下第一笔冲动消费` |
| `SAVE_500` | 500 | `已经省出一顿像样的大餐` |
| `SAVE_1000` | 1000 | `你开始认真守护钱包了` |
| `SAVE_2000` | 2000 | `相当于 10 顿火锅` |
| `SAVE_5000` | 5000 | `冲动消费克星` |

### 触发规则

1. 用户确认不买
2. 创建 `NO_BUY_SAVED`
3. 计算累计节省金额
4. 遍历里程碑阈值
5. 若某阈值首次达到，则创建 `ACHIEVEMENT_UNLOCKED`

### 展示策略

- 首页仅展示累计金额与最近成就
- 成就页展示完整里程碑与历史流
- 文案映射独立配置，避免和金额逻辑耦合

---

## 6. Cloud Function API Definitions

## 6.1 统一接口原则

- 所有写操作必须通过云函数完成
- 云函数内部从上下文获取用户身份，不信任前端传入用户标识
- 返回结构统一包含：`success`、`message`、`data`
- 写操作需保证幂等性与权限隔离

## 6.2 `createItem`

### 作用

创建冷静仓商品。

### 输入

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `title` | String | 是 | 商品名称 |
| `sourceType` | String | 是 | 来源平台 |
| `sourceUrl` | String | 否 | 原始链接 |
| `price` | Number | 是 | 当前价格 |
| `desireLevel` | Number | 是 | 购买欲等级 |
| `cooldownDays` | Number | 是 | 冷静期天数 |
| `needReason` | String | 否 | 购买理由 |
| `questionAnswers` | Array<Object> | 是 | 灵魂三问答案 |
| `clipboardDetected` | Boolean | 是 | 是否来自剪贴板 |

### 输出

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `itemId` | String | 新创建商品 ID |
| `status` | String | 初始状态，固定为 `COOLING` |
| `cooldownEndAt` | Timestamp | 冷静期结束时间 |

## 6.3 `listItems`

### 作用

获取当前用户的商品列表，可按状态筛选。

### 输入

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `status` | String | 否 | 指定状态 |
| `page` | Number | 否 | 页码 |
| `pageSize` | Number | 否 | 分页大小 |

### 输出

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `items` | Array<Object> | 商品列表 |
| `total` | Number | 总数 |
| `summary` | Object | 首页摘要，如待审判数量、冷静中数量 |

## 6.4 `getItemDetail`

### 作用

获取单个商品详情。

### 输入

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `itemId` | String | 是 | 商品 ID |

### 输出

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `item` | Object | 完整商品详情 |

## 6.5 `syncExpiredItems`

### 作用

将已过期但未切换状态的商品，从 `COOLING` 校正为 `PENDING_JUDGMENT`。

### 输入

无业务必填参数；前端主动调用时可附带轻量模式标记。

### 输出

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `updatedCount` | Number | 本次修正的商品数 |
| `updatedItemIds` | Array<String> | 被修正的商品 ID 列表 |
| `serverTime` | Timestamp | 服务端当前时间 |

## 6.6 `submitDecision`

### 作用

提交最终判决，并视结果写入省钱事件。

### 输入

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `itemId` | String | 是 | 商品 ID |
| `decision` | String | 是 | `NO_BUY` 或 `BUY` |
| `actualBuyPrice` | Number | 否 | 若购买则可传 |

### 输出

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `itemStatus` | String | 更新后的商品状态 |
| `savedAmount` | Number | 本次省下金额 |
| `achievementUnlocked` | Array<Object> | 新解锁成就列表 |
| `totals` | Object | 最新累计统计 |

## 6.7 `getSavingsSummary`

### 作用

获取累计节省金额、次数与当前成就摘要。

### 输入

无

### 输出

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `totalSavedAmount` | Number | 累计节省金额 |
| `savedCount` | Number | 成功放弃购买次数 |
| `maxSingleSavedAmount` | Number | 最高单次节省金额 |
| `latestAchievements` | Array<Object> | 最近成就 |
| `comparisonText` | String | 文案化金额对比 |

## 6.8 `listSavingsEvents`

### 作用

获取省钱与成就事件流。

### 输入

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `eventType` | String | 否 | 可筛选 `NO_BUY_SAVED` 或 `ACHIEVEMENT_UNLOCKED` |
| `page` | Number | 否 | 页码 |
| `pageSize` | Number | 否 | 分页大小 |

### 输出

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `events` | Array<Object> | 事件列表 |
| `total` | Number | 总数 |

## 6.9 `sendExpiryReminder`

### 作用

向已授权订阅消息的用户发送“冷静期结束”提醒。

### 输入

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `itemId` | String | 否 | 单商品提醒 |
| `batchMode` | Boolean | 否 | 是否批量模式 |

### 输出

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `sentCount` | Number | 发送成功数量 |
| `failedCount` | Number | 发送失败数量 |
| `details` | Array<Object> | 逐条处理结果 |

### 设计说明

- 订阅消息必须以微信官方订阅消息授权链路为前提
- 模板 ID、字段映射、调用配额不在本文档内硬编码
- 若用户未授权，则不影响主业务，仅跳过提醒发送

---

## 7. State Machine / Sequence Diagrams

## 7.1 商品生命周期状态机

```mermaid
stateDiagram-v2
    [*] --> COOLING
    COOLING --> PENDING_JUDGMENT: cooldownEndAt reached
    PENDING_JUDGMENT --> NO_BUY_CONFIRMED: user chooses NO_BUY
    PENDING_JUDGMENT --> BUY_CONFIRMED: user chooses BUY
    NO_BUY_CONFIRMED --> ARCHIVED: archive job or list cleanup
    BUY_CONFIRMED --> ARCHIVED: archive job or list cleanup
```

## 7.2 新增商品时序图

```mermaid
sequenceDiagram
    participant U as 用户
    participant MP as 小程序页面
    participant CF as createItem
    participant DB as items

    U->>MP: 输入链接/手动填写商品信息
    MP->>MP: 校验价格、天数、灵魂三问
    MP->>CF: createItem(payload)
    CF->>DB: 写入 items(status=COOLING)
    DB-->>CF: 写入成功
    CF-->>MP: 返回 itemId, cooldownEndAt
    MP-->>U: 展示“已关入冷静仓”
```

## 7.3 倒计时到期与提醒时序图

```mermaid
sequenceDiagram
    participant Timer as 定时触发器/前端触发
    participant CF as syncExpiredItems
    participant DB as items
    participant Msg as sendExpiryReminder

    Timer->>CF: 执行过期扫描
    CF->>DB: 查询 status=COOLING 且 cooldownEndAt<=now
    DB-->>CF: 返回到期商品
    CF->>DB: 批量更新为 PENDING_JUDGMENT
    CF->>Msg: 触发到期提醒
    Msg-->>CF: 返回发送结果
```

## 7.4 最终审判时序图

```mermaid
sequenceDiagram
    participant U as 用户
    participant MP as 最终审判页
    participant CF as submitDecision
    participant DB1 as items
    participant DB2 as savings

    U->>MP: 选择 NO_BUY 或 BUY
    MP->>CF: submitDecision(itemId, decision)
    CF->>DB1: 读取 items 当前状态
    DB1-->>CF: 返回 item
    alt decision = NO_BUY
        CF->>DB1: 更新为 NO_BUY_CONFIRMED
        CF->>DB2: 写入 NO_BUY_SAVED
        CF->>DB2: 判断并写入 ACHIEVEMENT_UNLOCKED
    else decision = BUY
        CF->>DB1: 更新为 BUY_CONFIRMED
    end
    CF-->>MP: 返回最新状态和统计
    MP-->>U: 展示结果反馈
```

---

## 8. 关键设计决策

## 8.1 为什么 `savings` 独立成集合

- 成就系统天然偏事件流，独立表更适合做统计与展示
- 避免把统计历史完全耦合在 `items` 上
- 后续若增加排行榜、月报、连续守住天数等功能，可直接扩展

## 8.2 为什么倒计时采用“双路径”

- 仅靠前端展示会导致状态不稳定
- 仅靠定时触发器会受云环境配置成熟度影响
- 双路径可同时满足准确性与落地性

## 8.3 为什么冷静期内禁止购买跳转

- 这是产品核心干预手段
- 若在冷静期内仍提供直接购买入口，会削弱主要价值主张

---

## 9. 安全、权限与边界

### 9.1 数据权限

- 所有查询与更新必须限制在当前登录用户自身数据范围内
- 前端不直接依赖客户端传入用户 ID

### 9.2 输入边界

- 链接仅作为记录来源，不保证实时抓取商品详情
- 商品名称与价格以用户确认输入为准
- 价格录入需限制合理上限，防止异常值污染统计

### 9.3 订阅消息边界

- 订阅消息发送必须建立在用户明确授权前提下
- 授权失败、模板失效、配额不足均不阻塞业务主流程

### 9.4 并发与重复提交

- `submitDecision` 必须具备幂等保护
- `syncExpiredItems` 允许重复调用，但重复调用不应重复更新已完成状态

---

## 10. MVP 非目标

以下能力不纳入本次 MVP：

- 自动抓取电商商品详情并解析价格
- 多人排行榜或社交对比
- 复杂推荐算法
- 外部支付、订单同步
- 多币种与汇率处理

---

## 11. Phase 2 实现约束摘要

供后续实现阶段参考：

- 只能在本文档定义的数据结构范围内实现
- 若发现微信官方能力与本文档设计冲突，必须先回到 Phase 1 修订设计
- 优先保证主流程闭环：
  - 新建商品
  - 冷静倒计时
  - 到期判决
  - 省钱统计

本文档即为 Phase 2 的实现基准。
