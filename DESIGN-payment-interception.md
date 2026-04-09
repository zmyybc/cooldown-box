# 支付拦截功能设计方案

## 技术现实分析

### 为什么微信小程序无法直接拦截？

| 平台 | 限制 | 可行性 |
|------|------|--------|
| iOS | 沙盒机制严格，无 Accessibility Service 类似功能 | ❌ 不可能 |
| Android | 需 `BIND_ACCESSIBILITY_SERVICE` 权限 | ❌ 小程序无法获取 |
| 微信小程序 | 运行在微信沙盒内，无系统级权限 | ❌ 不可能 |

### 唯一可行的方案：Hybrid 架构

```
┌─────────────────────────────────────────────────────────────┐
│                      用户手机                                │
│  ┌──────────────┐      ┌──────────────┐      ┌───────────┐  │
│  │  淘宝/京东    │      │  微信助手App  │      │  微信小程序 │  │
│  │  (购物App)   │ ────> │  (Native)    │ ────> │ 冷静仓    │  │
│  └──────────────┘      └──────────────┘      └───────────┘  │
│         │                      │                      │      │
│         │ 1.检测到支付页       │ 2.唤起拦截弹窗         │      │
│         │ (Accessibility)     │ (URL Scheme)          │      │
└─────────────────────────────────────────────────────────────┘
```

## 方案设计：冷静助手 (CoolDown Assistant)

### 核心组件

#### 1. 原生 Android 助手 App

```kotlin
// 核心功能：AccessibilityService 监听购物App
class CoolDownAccessibilityService : AccessibilityService() {
    
    // 监控的支付页面特征
    private val paymentPatterns = listOf(
        "确认付款", "立即支付", "提交订单", 
        "pay", "payment", "checkout"
    )
    
    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        val packageName = event.packageName?.toString() ?: return
        
        // 检测是否在购物App内
        if (isShoppingApp(packageName)) {
            val nodeInfo = event.source ?: return
            
            // 检测支付按钮出现
            if (detectPaymentButton(nodeInfo)) {
                triggerInterception()
            }
        }
    }
    
    private fun triggerInterception() {
        // 唤起微信小程序
        val intent = Intent().apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse("weixin://dl/business/?t= *WD*g1qB8eZt")
            // 携带商品信息参数
            putExtra("product_name", detectedProductName)
            putExtra("price", detectedPrice)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        startActivity(intent)
    }
}
```

#### 2. 微信小程序端适配

```javascript
// app.js 或拦截专用页面
Page({
  onLoad(options) {
    // 接收来自助手App的参数
    const { product_name, price, source } = options
    
    if (source === 'assistant_intercept') {
      // 自动打开"冷静确认"弹窗
      this.showInterceptionDialog({
        productName: product_name,
        price: price,
        urgency: 'high' // 支付现场，紧急级别
      })
    }
  }
})
```

### 用户体验流程

```
用户在淘宝看到心仪商品
        │
        ▼
┌──────────────────┐
│ 点击"立即购买"   │
│ 进入确认订单页   │
└──────────────────┘
        │
        ▼
┌──────────────────────────┐
│ 准备点击"提交订单"/      │
│ "立即付款"按钮时         │
│                          │
│ [冷静助手检测到支付意图] │
└──────────────────────────┘
        │
        ▼
┌──────────────────────────┐
│ 🛑 弹出悬浮冷静窗        │
│                          │
│ "等一等！你确定要购买    │
│  ¥299 的这件商品吗？"    │
│                          │
│ [让我想想]  [坚持购买]   │
└──────────────────────────┘
        │
        ├───点击[让我想想]───┐
        │                    ▼
        │         ┌────────────────────┐
        │         │ 自动跳转微信小程序 │
        │         │ 一键存入冷静仓     │
        │         │ 启动7天冷静期      │
        │         └────────────────────┘
        │
        └───点击[坚持购买]───┐
                             ▼
                  ┌────────────────────┐
                  │ 记录为"抵抗失败"   │
                  │ 用于后续数据分析   │
                  └────────────────────┘
```

## Linux 环境下的测试方案

由于在 Linux 环境无法运行真实的 iOS/Android 设备，我们采用以下测试策略：

### 方案 A：Android 模拟器测试

```bash
# 1. 安装 Android Studio (Linux 版本)
# 下载: https://developer.android.com/studio

# 2. 创建带 Google Play 的模拟器
# - API 33 (Android 13)
# - 安装淘宝/京东 APK

# 3. 启用 Accessibility Service
# 设置 → 无障碍 → 冷静助手 → 开启
```

### 方案 B：Web 演示版 (当前采用)

创建一个**模拟演示页面**，展示拦截体验：

```html
<!-- interception-demo.html -->
<!-- 模拟在购物App中被拦截的体验 -->
```

### 方案 C：流程图验证

使用序列图验证交互逻辑正确性。

## MVP 实现建议

鉴于技术复杂度，建议分阶段实现：

### Phase 1: 智能剪贴板 (已实现)
- 用户复制商品链接
- 打开小程序自动识别
- 这是最实际、最稳定的方案

### Phase 2: 桌面快捷方式 + 提醒
- 长按商品页面截图
- 分享到小程序
- OCR 识别商品信息

### Phase 3: 原生助手 App (长期)
- 开发独立 Android App
- 需上架应用商店
- 维护成本高

## 推荐方案：增强版剪贴板拦截

作为当前最可行的方案，我建议增强现有的剪贴板功能：

```javascript
// 后台持续监听剪贴板（小程序存活期间）
// 检测到购物链接时，显示系统级通知

wx.onAppShow(() => {
  checkClipboard()
})

async function checkClipboard() {
  const { text } = await wx.getClipboardData()
  
  if (isProductLink(text) && !alreadyProcessed(text)) {
    // 显示本地通知
    wx.showModal({
      title: '检测到商品链接',
      content: '是否存入冷静仓？',
      confirmText: '存起来',
      cancelText: '忽略'
    })
  }
}
```

## 决策建议

| 方案 | 开发成本 | 用户体验 | 技术风险 | 推荐度 |
|------|----------|----------|----------|--------|
| 原生Android助手 | 高(2周+) | ⭐⭐⭐⭐⭐ | 需上架维护 | ⭐⭐ |
| 增强剪贴板 | 低(1天) | ⭐⭐⭐ | 稳定可靠 | ⭐⭐⭐⭐⭐ |
| 截图分享识别 | 中(3天) | ⭐⭐⭐⭐ | OCR准确率 | ⭐⭐⭐⭐ |
| 微信浮窗常驻 | 低(2小时) | ⭐⭐ | 依赖用户习惯 | ⭐⭐⭐ |

**结论**：建议先实现「增强剪贴板 + 截图识别」方案，作为 MVP 的支付前拦截手段。原生助手App可作为V2版本探索。
