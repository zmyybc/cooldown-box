const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const SOUL_QUESTIONS = [
  { key: 'need_now', text: '我真的需要它吗？' },
  { key: 'afford', text: '我能轻松承担这个价格吗？' },
  { key: 'regret', text: '如果买了会后悔吗？' }
]

// sourceType 枚举映射：将各种变体归一化到标准值
const SOURCE_TYPE_MAP = {
  taobao: 'taobao',
  tmall: 'taobao',
  jd: 'jd',
  jingdong: 'jd',
  xiaohongshu: 'xiaohongshu',
  xhs: 'xiaohongshu',
  manual: 'manual',
  other: 'other',
  pdd: 'other',
  pinduoduo: 'other',
  douyin: 'other',
  suning: 'other',
  unknown: 'other'
}

/**
 * 归一化 sourceType 到标准枚举值
 * @param {string} sourceType - 原始 sourceType
 * @returns {string} - 标准枚举值
 */
function normalizeSourceType(sourceType) {
  const key = String(sourceType || '').toLowerCase()
  return SOURCE_TYPE_MAP[key] || 'other'
}

const ENTRY_METHOD_MAP = {
  manual: 'manual',
  clipboard_intercept: 'clipboard_intercept',
  clipboard_paste: 'clipboard_paste',
  screenshot: 'screenshot',
  url_parser: 'clipboard_intercept',
  clipboard_only: 'clipboard_intercept',
  other: 'manual'
}

const CATEGORY_RULES = [
  {
    code: 'digital',
    label: '数码',
    keywords: ['iphone', 'ipad', 'macbook', 'airpods', '耳机', '键盘', '鼠标', '显示器', '电脑', '手机', '平板', '相机', 'switch', 'kindle']
  },
  {
    code: 'fashion',
    label: '穿搭',
    keywords: ['球鞋', '鞋', '外套', '裙', '包', '帽', '项链', '手链', '裤', '衣', '穿搭', '卫衣']
  },
  {
    code: 'beauty',
    label: '美妆',
    keywords: ['口红', '粉底', '香水', '面膜', '精华', '护肤', '彩妆', '腮红', '防晒', '乳液']
  },
  {
    code: 'home',
    label: '家居',
    keywords: ['咖啡机', '空气炸锅', '沙发', '收纳', '锅', '杯', '桌', '椅', '床品', '家电', '清洁']
  },
  {
    code: 'fitness',
    label: '运动',
    keywords: ['瑜伽', '跑鞋', '哑铃', '健身', '骑行', '滑板', '户外', '露营', '球拍', '运动']
  },
  {
    code: 'food',
    label: '吃喝',
    keywords: ['咖啡', '奶茶', '零食', '饮料', '巧克力', '蛋糕', '火锅', '外卖', '餐', '酒']
  },
  {
    code: 'hobby',
    label: '爱好',
    keywords: ['手办', '模型', '乐高', '吉他', '漫画', '游戏', '卡牌', '盲盒', '周边', '玩具']
  }
]

function inferCategory(title, sourceType) {
  const normalizedTitle = String(title || '').toLowerCase()
  const matchedRule = CATEGORY_RULES.find(rule => rule.keywords.some(keyword => normalizedTitle.includes(keyword.toLowerCase())))

  if (matchedRule) {
    return {
      code: matchedRule.code,
      label: matchedRule.label,
      confidence: 'high',
      inferredFrom: 'title_keywords'
    }
  }

  if (sourceType === 'xiaohongshu') {
    return {
      code: 'fashion',
      label: '穿搭',
      confidence: 'low',
      inferredFrom: 'source_bias'
    }
  }

  return {
    code: 'other',
    label: '其他',
    confidence: 'low',
    inferredFrom: 'fallback'
  }
}

function normalizeEntryMethod(entryMethod, autofillSource, clipboardDetected) {
  const entryKey = String(entryMethod || '').toLowerCase()
  if (ENTRY_METHOD_MAP[entryKey]) {
    return ENTRY_METHOD_MAP[entryKey]
  }

  const autofillKey = String(autofillSource || '').toLowerCase()
  if (ENTRY_METHOD_MAP[autofillKey]) {
    return ENTRY_METHOD_MAP[autofillKey]
  }

  return clipboardDetected ? 'clipboard_paste' : 'manual'
}

function getTimeBucket(date) {
  const hour = date.getHours()
  if (hour < 6) return 'late_night'
  if (hour < 12) return 'morning'
  if (hour < 18) return 'afternoon'
  return 'evening'
}

function getDayType(date) {
  const day = date.getDay()
  return day === 0 || day === 6 ? 'weekend' : 'weekday'
}

function getLinkType(sourceUrl) {
  const url = String(sourceUrl || '')
  if (!url) return 'none'
  if (/m\.tb\.cn|e\.tb\.cn|tb\.cn|u\.jd\.com|3\.cn|xhslink\.com/i.test(url)) return 'short_link'
  return 'direct_link'
}

function getSourceHost(sourceUrl) {
  try {
    return new URL(sourceUrl).host || ''
  } catch (err) {
    return ''
  }
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return { success: false, message: '未获取到用户信息' }
  }

  const {
    title,
    sourceType = 'manual',
    sourceUrl = '',
    price,
    desireLevel,
    cooldownDays,
    recommendedCooldownDays = null,
    acceptedRecommendedCooldown = null,
    cooldownRecommendationScore = 0,
    cooldownRecommendationRiskLevel = '',
    cooldownRecommendationRiskLabel = '',
    cooldownRecommendationText = '',
    cooldownRecommendationReasons = [],
    cooldownManuallySelected = false,
    cooldownRecommendationVersion = '',
    autofillSource = '',
    entryMethod = 'manual',
    needReason = '',
    questionAnswers,
    clipboardDetected = false
  } = event

  // 参数校验
  if (!title || title.trim() === '') {
    return { success: false, message: '商品名称不能为空' }
  }

  if (!price || price <= 0 || price > 999999) {
    return { success: false, message: '价格必须在 0.01 - 999999 之间' }
  }

  if (!desireLevel || desireLevel < 1 || desireLevel > 5) {
    return { success: false, message: '购买欲等级必须在 1-5 之间' }
  }

  if (!cooldownDays || cooldownDays < 3 || cooldownDays > 7) {
    return { success: false, message: '冷静期天数必须在 3-7 天之间' }
  }

  if (!questionAnswers || questionAnswers.length !== 3) {
    return { success: false, message: '请完成灵魂三问' }
  }

  // 验证每个问题都有回答
  for (let i = 0; i < 3; i++) {
    if (!questionAnswers[i].answerText || questionAnswers[i].answerText.trim() === '') {
      return { success: false, message: `请回答第 ${i + 1} 个问题` }
    }
  }

  const now = new Date()
  const cooldownEndAt = new Date(now.getTime() + cooldownDays * 24 * 60 * 60 * 1000)

  // 归一化 sourceType
  const normalizedSourceType = normalizeSourceType(sourceType)
  const normalizedEntryMethod = normalizeEntryMethod(entryMethod, autofillSource, clipboardDetected)
  const categoryInference = inferCategory(title, normalizedSourceType)
  const creationContext = {
    entryMethod: normalizedEntryMethod,
    autofillSource: String(autofillSource || ''),
    clipboardDetected: Boolean(clipboardDetected),
    timeBucket: getTimeBucket(now),
    dayType: getDayType(now),
    linkType: getLinkType(sourceUrl),
    sourceHost: getSourceHost(sourceUrl)
  }

  try {
    const itemData = {
      _openid: openid,
      title: title.trim(),
      sourceType: normalizedSourceType,
      categoryInference,
      sourceUrl,
      price: Number(price),
      currency: 'CNY',
      desireLevel: Number(desireLevel),
      cooldownDays: Number(cooldownDays),
      cooldownRecommendation: {
        recommendedDays: recommendedCooldownDays ? Number(recommendedCooldownDays) : null,
        accepted: typeof acceptedRecommendedCooldown === 'boolean'
          ? acceptedRecommendedCooldown
          : (recommendedCooldownDays ? Number(recommendedCooldownDays) === Number(cooldownDays) : null),
        score: Number(cooldownRecommendationScore || 0),
        riskLevel: String(cooldownRecommendationRiskLevel || ''),
        riskLabel: String(cooldownRecommendationRiskLabel || ''),
        text: String(cooldownRecommendationText || ''),
        reasons: Array.isArray(cooldownRecommendationReasons)
          ? cooldownRecommendationReasons.slice(0, 3).map(reason => String(reason))
          : [],
        manuallySelected: Boolean(cooldownManuallySelected),
        version: String(cooldownRecommendationVersion || ''),
        inputs: {
          price: Number(price),
          desireLevel: Number(desireLevel),
          sourceType: normalizedSourceType,
          clipboardDetected: Boolean(clipboardDetected),
          entryMethod: normalizedEntryMethod
        }
      },
      creationContext,
      cooldownStartAt: now,
      cooldownEndAt,
      status: 'COOLING',
      needReason: needReason.trim(),
      questionAnswers: questionAnswers.map((qa, index) => ({
        questionKey: SOUL_QUESTIONS[index].key,
        questionText: SOUL_QUESTIONS[index].text,
        answerText: qa.answerText.trim()
      })),
      clipboardDetected,
      subscribeTaskStatus: 'COOLING',
      createdAt: now,
      updatedAt: now,
      isDeleted: false
    }

    const result = await db.collection('items').add({
      data: itemData
    })

    return {
      success: true,
      data: {
        itemId: result._id,
        status: 'COOLING',
        cooldownEndAt
      }
    }
  } catch (err) {
    console.error('createItem error:', err)
    return { success: false, message: '创建失败，请重试' }
  }
}
