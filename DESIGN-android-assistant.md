# Android 冷静助手 App 架构设计

## 背景

为实现真正的支付拦截功能，需要开发原生 Android 助手 App。本文档描述其技术架构。

## 核心挑战

| 挑战 | 说明 |
|------|------|
| 平台限制 | iOS 无法监听其他 App，仅限 Android |
| 权限要求 | 需要无障碍服务 (AccessibilityService) |
| 隐私合规 | 需严格遵循用户授权，避免过度采集 |
| 稳定性 | 购物 App 更新可能导致检测失效 |

## 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                    用户 Android 设备                         │
│                                                              │
│  ┌──────────────┐      ┌──────────────────┐               │
│  │ 淘宝/京东等   │      │ 冷静助手 (本App)  │               │
│  │  (目标App)   │◄────►│ - 无障碍服务      │               │
│  └──────────────┘      │ - 页面分析引擎    │               │
│         │              │ - 拦截决策器      │               │
│         │ 支付页面      └──────────────────┘               │
│         │                      │                            │
│         │                      │ 检测到支付意图              │
│         │                      ▼                            │
│         │              ┌──────────────────┐               │
│         │              │ 显示悬浮拦截窗    │               │
│         │              │ 或跳转小程序      │               │
│         │              └──────────────────┘               │
│         │                                                   │
└─────────┼───────────────────────────────────────────────────┘
          │
          ▼ 用户选择"存入冷静仓"
┌─────────────────────────────────────────────────────────────┐
│                     微信生态                                │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              微信小程序 (省钱任意门)                  │   │
│  │  - 接收商品参数 (URL Scheme)                         │   │
│  │  - 显示确认界面                                     │   │
│  │  - 存入云数据库                                     │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## 核心模块设计

### 1. 无障碍服务 (AccessibilityService)

```kotlin
class CooldownAccessibilityService : AccessibilityService() {

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        when (event.eventType) {
            AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED,
            AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED -> {
                analyzeWindow(event.source)
            }
        }
    }

    private fun analyzeWindow(rootNode: AccessibilityNodeInfo?) {
        rootNode ?: return

        // 1. 识别当前 App
        val packageName = rootNode.packageName?.toString() ?: return
        val appType = ShoppingAppDetector.detect(packageName)

        // 2. 分析页面结构
        val pageType = PageAnalyzer.analyze(rootNode, appType)

        // 3. 如果是支付页面，触发拦截
        if (pageType == PageType.PAYMENT) {
            val productInfo = ProductInfoExtractor.extract(rootNode, appType)
            triggerInterception(productInfo)
        }
    }
}
```

### 2. 购物 App 检测器

```kotlin
object ShoppingAppDetector {
    fun detect(packageName: String): ShoppingApp? = when (packageName) {
        "com.taobao.taobao" -> ShoppingApp.TAOBAO
        "com.tmall.wireless" -> ShoppingApp.TMALL
        "com.jingdong.app.mall" -> ShoppingApp.JD
        "com.xunmeng.pinduoduo" -> ShoppingApp.PDD
        "com.xingin.xhs" -> ShoppingApp.XIAOHONGSHU
        "com.ss.android.ugc.aweme" -> ShoppingApp.DOUYIN
        else -> null
    }
}
```

### 3. 页面分析器

```kotlin
object PageAnalyzer {

    fun analyze(rootNode: AccessibilityNodeInfo, app: ShoppingApp): PageType {
        return when (app) {
            ShoppingApp.TAOBAO -> analyzeTaobaoPage(rootNode)
            ShoppingApp.JD -> analyzeJDPage(rootNode)
            ShoppingApp.PDD -> analyzePDDPage(rootNode)
            else -> PageType.UNKNOWN
        }
    }

    private fun analyzeTaobaoPage(node: AccessibilityNodeInfo): PageType {
        // 淘宝支付页面特征：
        // - 包含"提交订单"、"立即付款"等文字
        // - 价格显示区域（"合计："后的金额）

        val paymentKeywords = listOf("提交订单", "立即付款", "确认付款")
        val hasPaymentButton = findNodesByText(node, paymentKeywords).isNotEmpty()

        val priceKeywords = listOf("合计", "实付款", "总价")
        val hasPriceInfo = findNodesByText(node, priceKeywords).isNotEmpty()

        return if (hasPaymentButton && hasPriceInfo) {
            PageType.PAYMENT
        } else {
            PageType.OTHER
        }
    }
}
```

### 4. 商品信息提取器

```kotlin
object ProductInfoExtractor {

    fun extract(rootNode: AccessibilityNodeInfo, app: ShoppingApp): ProductInfo {
        return when (app) {
            ShoppingApp.TAOBAO -> extractFromTaobao(rootNode)
            ShoppingApp.JD -> extractFromJD(rootNode)
            else -> ProductInfo.unknown()
        }
    }

    private fun extractFromTaobao(node: AccessibilityNodeInfo): ProductInfo {
        // 提取商品名称
        // 策略：查找"商品名称"标签附近或最长的描述性文字
        val title = extractTitle(node, listOf("商品名称", "宝贝名称"))

        // 提取价格
        // 策略：查找"合计："或"¥"符号后的数字
        val price = extractPrice(node, listOf("合计", "实付款", "¥"))

        // 提取店铺名
        val shopName = extractShopName(node)

        return ProductInfo(
            title = title,
            price = price,
            shopName = shopName,
            platform = "taobao",
            extractedAt = System.currentTimeMillis()
        )
    }

    private fun extractPrice(node: AccessibilityNodeInfo, keywords: List<String>): Double? {
        // 查找包含关键词的节点，然后在其附近找价格
        for (keyword in keywords) {
            val priceNodes = findNodesContainingText(node, keyword)
            for (priceNode in priceNodes) {
                val priceText = findPriceInSiblings(priceNode)
                parsePrice(priceText)?.let { return it }
            }
        }
        return null
    }

    private fun parsePrice(text: String?): Double? {
        text ?: return null
        // 匹配 ¥299.00 或 299.00 或 299
        val regex = Regex("[¥￥]?\\s*(\\d+(?:\\.\\d{1,2})?)")
        val match = regex.find(text) ?: return null
        return match.groupValues[1].toDoubleOrNull()
    }
}
```

### 5. 拦截触发器

```kotlin
object InterceptionTrigger {

    fun trigger(context: Context, productInfo: ProductInfo) {
        // 策略1：显示悬浮拦截窗（无需离开购物App）
        showFloatingWindow(context, productInfo)

        // 策略2：直接跳转微信小程序
        // navigateToWechatMiniProgram(context, productInfo)
    }

    private fun showFloatingWindow(context: Context, productInfo: ProductInfo) {
        // 需要 SYSTEM_ALERT_WINDOW 权限
        val intent = Intent(context, FloatingWindowService::class.java).apply {
            putExtra("product_title", productInfo.title)
            putExtra("product_price", productInfo.price)
            putExtra("product_platform", productInfo.platform)
        }
        context.startService(intent)
    }

    private fun navigateToWechatMiniProgram(context: Context, productInfo: ProductInfo) {
        // 通过 URL Scheme 跳转小程序
        // 小程序需在后台配置 URL Scheme
        val scheme = buildString {
            append("weixin://dl/business/?t= *WD*g1qB8eZt") // 示例
            append("&title=", Uri.encode(productInfo.title ?: ""))
            append("&price=", productInfo.price ?: "")
            append("&platform=", productInfo.platform)
        }

        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(scheme))
        intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK
        context.startActivity(intent)
    }
}
```

### 6. 悬浮窗服务

```kotlin
class FloatingWindowService : Service() {

    private lateinit var windowManager: WindowManager
    private var floatingView: View? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val title = intent?.getStringExtra("product_title")
        val price = intent?.getDoubleExtra("product_price", 0.0)

        showInterceptionDialog(title, price)
        return START_NOT_STICKY
    }

    private fun showInterceptionDialog(title: String?, price: Double?) {
        // 创建悬浮窗布局
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_DIM_BEHIND,
            PixelFormat.TRANSLUCENT
        ).apply {
            dimAmount = 0.6f
        }

        // 加载自定义布局
        val view = LayoutInflater.from(this).inflate(R.layout.dialog_interception, null)

        // 设置内容
        view.findViewById<TextView>(R.id.product_title).text =
            title ?: "未知商品"
        view.findViewById<TextView>(R.id.product_price).text =
            price?.let { "¥%.2f".format(it) } ?: "价格未知"

        // 按钮事件
        view.findViewById<Button>(R.id.btn_save).setOnClickListener {
            // 跳转小程序存入冷静仓
            navigateToMiniProgram(title, price)
            stopSelf()
        }

        view.findViewById<Button>(R.id.btn_continue).setOnClickListener {
            // 关闭悬浮窗，允许用户继续支付
            stopSelf()
        }

        floatingView = view
        windowManager.addView(view, params)
    }

    override fun onDestroy() {
        floatingView?.let { windowManager.removeView(it) }
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
```

## 权限清单

```xml
<!-- AndroidManifest.xml -->
<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />

<application>
    <!-- 无障碍服务声明 -->
    <service
        android:name=".service.CooldownAccessibilityService"
        android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE"
        android:exported="true">
        <intent-filter>
            <action android:name="android.accessibilityservice.AccessibilityService" />
        </intent-filter>
        <meta-data
            android:name="android.accessibilityservice"
            android:resource="@xml/accessibility_service_config" />
    </service>

    <!-- 悬浮窗服务 -->
    <service
        android:name=".service.FloatingWindowService"
        android:enabled="true"
        android:exported="false" />
</application>
```

## 隐私与合规

### 数据收集原则

| 数据类型 | 是否收集 | 用途 | 存储 |
|---------|---------|------|------|
| 商品名称 | 是 | 显示在冷静仓 | 仅本地，不传输 |
| 商品价格 | 是 | 计算省钱统计 | 仅本地，不传输 |
| 店铺信息 | 否 | - | - |
| 用户账户 | 否 | - | - |
| 订单详情 | 否 | - | - |
| 支付密码 | **绝不** | - | - |

### 用户授权流程

```
首次启动 App
    │
    ▼
显示隐私说明
    │
    ▼
请求无障碍服务权限（系统级，必需）
    │
    ▼
请求悬浮窗权限（可选，用于拦截弹窗）
    │
    ▼
进入设置向导，教用户如何启用
```

## 技术栈

| 层级 | 技术 |
|------|------|
| 开发语言 | Kotlin |
| 最低 SDK | API 24 (Android 7.0) |
| 目标 SDK | API 34 (Android 14) |
| UI 框架 | Jetpack Compose（悬浮窗） |
| 依赖注入 | Hilt |
| 异步处理 | Kotlin Coroutines |

## 开发阶段

### Phase 1: MVP（2周）
- 基础无障碍服务
- 支持淘宝、京东两个平台
- 简单 Toast 提示拦截

### Phase 2: 增强（1周）
- 悬浮窗拦截界面
- 支持拼多多、小红书
- 微信小程序跳转

### Phase 3: 优化（1周）
- 适配更多购物 App
- 智能识别算法优化
- 用户行为统计（匿名）

## 风险与挑战

1. **购物 App 更新**：UI 变化可能导致检测失效
   - 解决：建立快速响应机制，定期更新适配规则

2. **系统限制**：Android 12+ 对无障碍服务有新限制
   - 解决：遵循最新规范，申请必要的权限

3. **用户信任**：无障碍服务权限敏感
   - 解决：开源代码，透明运作，最小权限原则

4. **应用商店审核**：可能被认定为"干扰其他应用"
   - 解决：提供清晰的隐私政策，强调用户主动授权

## 结论

Android 冷静助手 App 在技术上完全可行，但涉及敏感权限，需要：

1. 严格的隐私保护设计
2. 开源建立用户信任
3. 持续维护适配购物 App 更新
4. 清晰的用户教育

**建议先发布 MVP 版本验证用户接受度，再决定后续投入。**
