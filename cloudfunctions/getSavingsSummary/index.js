const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// 具象化文案映射
const COMPARISON_ITEMS = [
  { threshold: 0, text: '开始你的省钱之旅' },
  { threshold: 50, text: '相当于一杯精品咖啡' },
  { threshold: 100, text: '相当于一顿工作餐' },
  { threshold: 200, text: '相当于两杯奶茶' },
  { threshold: 500, text: '相当于一顿像样的大餐' },
  { threshold: 1000, text: '相当于一次短途旅行' },
  { threshold: 2000, text: '相当于 10 顿火锅' },
  { threshold: 5000, text: '相当于一台新手机' },
  { threshold: 10000, text: '相当于一次出国游' }
]

function getComparisonText(amount) {
  for (let i = COMPARISON_ITEMS.length - 1; i >= 0; i--) {
    if (amount >= COMPARISON_ITEMS[i].threshold) {
      return COMPARISON_ITEMS[i].text
    }
  }
  return COMPARISON_ITEMS[0].text
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return { success: false, message: '未获取到用户信息' }
  }

  try {
    // 获取所有省钱记录
    const savingsResult = await db.collection('savings').where({
      _openid: openid,
      eventType: 'NO_BUY_SAVED'
    }).orderBy('createdAt', 'desc').get()

    const savings = savingsResult.data
    const totalSavedAmount = savings.reduce((sum, s) => sum + s.amount, 0)
    const savedCount = savings.length

    // 获取最高单次节省
    let maxSingleSavedAmount = 0
    if (savings.length > 0) {
      maxSingleSavedAmount = Math.max(...savings.map(s => s.amount))
    }

    // 获取最近成就
    const achievementsResult = await db.collection('savings').where({
      _openid: openid,
      eventType: 'ACHIEVEMENT_UNLOCKED'
    }).orderBy('createdAt', 'desc').limit(5).get()

    const itemsResult = await db.collection('items').where({
      _openid: openid,
      isDeleted: false
    }).get()

    const recommendationStats = computeRecommendationStats(itemsResult.data)
    const trendStats = computeTrendStats(savings)
    const sourceInsight = computeSourceInsight(savings)
    const categoryInsight = computeCategoryInsight(savings)
    const crossSignalInsight = computeCrossSignalInsight(savings)
    const contextInsight = computeContextInsight(savings)
    const primaryInsight = computePrimaryInsight({
      recommendationStats,
      categoryInsight,
      crossSignalInsight,
      contextInsight,
      savedCount
    })

    return {
      success: true,
      data: {
        totalSavedAmount,
        savedCount,
        maxSingleSavedAmount,
        latestAchievements: achievementsResult.data,
        comparisonText: getComparisonText(totalSavedAmount),
        recommendationStats,
        trendStats,
        sourceInsight,
        categoryInsight,
        crossSignalInsight,
        contextInsight,
        primaryInsight
      }
    }
  } catch (err) {
    console.error('getSavingsSummary error:', err)
    return { success: false, message: '获取省钱统计失败' }
  }
}

function computeTrendStats(savings) {
  const stats = {
    last7DaysSavedAmount: 0,
    last30DaysSavedAmount: 0,
    last7DaysSavedCount: 0,
    last30DaysSavedCount: 0,
    trendText: '还需要更多记录，才能看见你的省钱趋势'
  }

  if (!Array.isArray(savings) || savings.length === 0) {
    return stats
  }

  const now = Date.now()
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000

  for (const saving of savings) {
    const createdAt = new Date(saving.createdAt).getTime()
    if (createdAt >= sevenDaysAgo) {
      stats.last7DaysSavedAmount += saving.amount || 0
      stats.last7DaysSavedCount++
    }
    if (createdAt >= thirtyDaysAgo) {
      stats.last30DaysSavedAmount += saving.amount || 0
      stats.last30DaysSavedCount++
    }
  }

  if (stats.last7DaysSavedAmount > 0) {
    stats.trendText = `最近 7 天你已经拦下了 ${stats.last7DaysSavedCount} 次冲动消费`
  } else if (stats.last30DaysSavedAmount > 0) {
    stats.trendText = `最近 30 天你至少成功冷静了 ${stats.last30DaysSavedCount} 次`
  }

  return stats
}

function computeSourceInsight(savings) {
  const stats = {
    topSourceType: 'other',
    topSourceLabel: '其他',
    topSourceSavedAmount: 0,
    topSourceSavedCount: 0,
    sourceInsightText: '继续记录，系统会逐步看出你最容易心动的平台'
  }

  if (!Array.isArray(savings) || savings.length === 0) {
    return stats
  }

  const sourceMap = {}
  for (const saving of savings) {
    const sourceType = saving.meta?.sourceType || 'other'
    if (!sourceMap[sourceType]) {
      sourceMap[sourceType] = {
        amount: 0,
        count: 0
      }
    }
    sourceMap[sourceType].amount += saving.amount || 0
    sourceMap[sourceType].count += 1
  }

  let topSourceType = 'other'
  let topAmount = 0
  for (const [sourceType, value] of Object.entries(sourceMap)) {
    if (value.amount > topAmount) {
      topAmount = value.amount
      topSourceType = sourceType
    }
  }

  stats.topSourceType = topSourceType
  stats.topSourceLabel = getSourceLabel(topSourceType)
  stats.topSourceSavedAmount = sourceMap[topSourceType]?.amount || 0
  stats.topSourceSavedCount = sourceMap[topSourceType]?.count || 0
  stats.sourceInsightText = `${stats.topSourceLabel} 是你目前最容易产生冲动、但也最容易成功冷静下来的来源`

  return stats
}

function computeCategoryInsight(savings) {
  const stats = {
    topCategoryCode: 'other',
    topCategoryLabel: '其他',
    topCategorySavedAmount: 0,
    topCategorySavedCount: 0,
    topCategories: [],
    categoryInsightText: '继续记录，系统会逐步看出你最常在哪类消费上冷静下来'
  }

  if (!Array.isArray(savings) || savings.length === 0) {
    return stats
  }

  const categoryMap = {}
  for (const saving of savings) {
    const categoryCode = saving.meta?.categoryCode || 'other'
    const categoryLabel = saving.meta?.categoryLabel || getCategoryLabel(categoryCode)

    if (!categoryMap[categoryCode]) {
      categoryMap[categoryCode] = {
        label: categoryLabel,
        amount: 0,
        count: 0
      }
    }

    categoryMap[categoryCode].amount += saving.amount || 0
    categoryMap[categoryCode].count += 1
  }

  let topCategoryCode = 'other'
  let topAmount = 0
  let topCount = 0

  for (const [categoryCode, value] of Object.entries(categoryMap)) {
    const shouldReplace = value.amount > topAmount || (value.amount === topAmount && value.count > topCount)
    if (shouldReplace) {
      topCategoryCode = categoryCode
      topAmount = value.amount
      topCount = value.count
    }
  }

  stats.topCategoryCode = topCategoryCode
  stats.topCategoryLabel = categoryMap[topCategoryCode]?.label || getCategoryLabel(topCategoryCode)
  stats.topCategorySavedAmount = categoryMap[topCategoryCode]?.amount || 0
  stats.topCategorySavedCount = categoryMap[topCategoryCode]?.count || 0
  stats.topCategories = Object.entries(categoryMap)
    .map(([categoryCode, value]) => ({
      categoryCode,
      categoryLabel: value.label || getCategoryLabel(categoryCode),
      savedAmount: value.amount,
      savedCount: value.count
    }))
    .sort((a, b) => {
      if (b.savedAmount !== a.savedAmount) return b.savedAmount - a.savedAmount
      return b.savedCount - a.savedCount
    })
    .slice(0, 3)
  stats.categoryInsightText = `${stats.topCategoryLabel} 是你目前最值得警惕的冲动消费区，冷静期已经帮你拦下了不少预算`

  return stats
}

function computeCrossSignalInsight(savings) {
  const stats = {
    topSourceCategoryKey: '',
    topSourceCategoryLabel: '',
    topSourceCategorySavedAmount: 0,
    topSourceCategorySavedCount: 0,
    topRiskCategoryKey: '',
    topRiskCategoryLabel: '',
    topRiskCategorySavedAmount: 0,
    topRiskCategorySavedCount: 0,
    crossSignalText: '继续记录，系统会逐步看出哪些场景组合最容易触发你的冲动消费'
  }

  if (!Array.isArray(savings) || savings.length === 0) {
    return stats
  }

  const sourceCategoryMap = {}
  const riskCategoryMap = {}

  for (const saving of savings) {
    const sourceType = saving.meta?.sourceType || 'other'
    const sourceLabel = getSourceLabel(sourceType)
    const categoryCode = saving.meta?.categoryCode || 'other'
    const categoryLabel = saving.meta?.categoryLabel || getCategoryLabel(categoryCode)
    const riskLevel = saving.meta?.recommendationRiskLevel || 'unknown'
    const riskLabel = getRiskLabel(riskLevel)

    const sourceCategoryKey = `${sourceType}::${categoryCode}`
    if (!sourceCategoryMap[sourceCategoryKey]) {
      sourceCategoryMap[sourceCategoryKey] = {
        label: `${sourceLabel} × ${categoryLabel}`,
        amount: 0,
        count: 0
      }
    }
    sourceCategoryMap[sourceCategoryKey].amount += saving.amount || 0
    sourceCategoryMap[sourceCategoryKey].count += 1

    if (riskLevel !== 'unknown') {
      const riskCategoryKey = `${riskLevel}::${categoryCode}`
      if (!riskCategoryMap[riskCategoryKey]) {
        riskCategoryMap[riskCategoryKey] = {
          label: `${riskLabel} × ${categoryLabel}`,
          amount: 0,
          count: 0
        }
      }
      riskCategoryMap[riskCategoryKey].amount += saving.amount || 0
      riskCategoryMap[riskCategoryKey].count += 1
    }
  }

  const topSourceCategory = getTopCombination(sourceCategoryMap)
  if (topSourceCategory) {
    stats.topSourceCategoryKey = topSourceCategory.key
    stats.topSourceCategoryLabel = topSourceCategory.label
    stats.topSourceCategorySavedAmount = topSourceCategory.amount
    stats.topSourceCategorySavedCount = topSourceCategory.count
  }

  const topRiskCategory = getTopCombination(riskCategoryMap)
  if (topRiskCategory) {
    stats.topRiskCategoryKey = topRiskCategory.key
    stats.topRiskCategoryLabel = topRiskCategory.label
    stats.topRiskCategorySavedAmount = topRiskCategory.amount
    stats.topRiskCategorySavedCount = topRiskCategory.count
  }

  if (stats.topSourceCategoryLabel && stats.topRiskCategoryLabel) {
    stats.crossSignalText = `${stats.topSourceCategoryLabel} 是你最常被拦下的组合，而 ${stats.topRiskCategoryLabel} 是最值得警惕的高风险场景`
  } else if (stats.topSourceCategoryLabel) {
    stats.crossSignalText = `${stats.topSourceCategoryLabel} 是你目前最常被冷静期拦下的冲动组合`
  } else if (stats.topRiskCategoryLabel) {
    stats.crossSignalText = `${stats.topRiskCategoryLabel} 是你目前最值得警惕的高风险冲动组合`
  }

  return stats
}

function computeContextInsight(savings) {
  const stats = {
    topTimeBucket: '',
    topTimeBucketLabel: '',
    topTimeBucketSavedAmount: 0,
    topEntryMethod: '',
    topEntryMethodLabel: '',
    topEntryMethodSavedCount: 0,
    contextInsightText: '继续记录，系统会逐步看出你最容易在哪些触发场景里冲动下单'
  }

  if (!Array.isArray(savings) || savings.length === 0) {
    return stats
  }

  const timeMap = {}
  const entryMap = {}

  for (const saving of savings) {
    const timeBucket = saving.meta?.timeBucket || ''
    const entryMethod = saving.meta?.entryMethod || ''

    if (timeBucket) {
      if (!timeMap[timeBucket]) {
        timeMap[timeBucket] = { amount: 0, count: 0 }
      }
      timeMap[timeBucket].amount += saving.amount || 0
      timeMap[timeBucket].count += 1
    }

    if (entryMethod) {
      if (!entryMap[entryMethod]) {
        entryMap[entryMethod] = { count: 0 }
      }
      entryMap[entryMethod].count += 1
    }
  }

  const topTime = getTopCombination(timeMap)
  if (topTime) {
    stats.topTimeBucket = topTime.key
    stats.topTimeBucketLabel = getTimeBucketLabel(topTime.key)
    stats.topTimeBucketSavedAmount = topTime.amount || 0
  }

  const topEntry = getTopCombination(entryMap)
  if (topEntry) {
    stats.topEntryMethod = topEntry.key
    stats.topEntryMethodLabel = getEntryMethodLabel(topEntry.key)
    stats.topEntryMethodSavedCount = topEntry.count || 0
  }

  if (stats.topTimeBucketLabel && stats.topEntryMethodLabel) {
    stats.contextInsightText = `${stats.topTimeBucketLabel} 和 ${stats.topEntryMethodLabel} 是你目前最常见的冲动触发场景`
  } else if (stats.topTimeBucketLabel) {
    stats.contextInsightText = `${stats.topTimeBucketLabel} 是你目前最容易冲动下单的时间段`
  } else if (stats.topEntryMethodLabel) {
    stats.contextInsightText = `${stats.topEntryMethodLabel} 是你目前最常见的冲动触发入口`
  }

  return stats
}

function computePrimaryInsight({ recommendationStats, categoryInsight, crossSignalInsight, contextInsight, savedCount }) {
  const fallback = {
    code: 'start',
    title: '最值得注意',
    badge: '继续记录',
    summary: '再完成几次冷静期决策，系统就能告诉你最该警惕的冲动模式'
  }

  if (!savedCount || savedCount <= 0) {
    return fallback
  }

  const candidates = []

  if (recommendationStats.highRiskCount > 0 && recommendationStats.highRiskNoBuyRate >= 60) {
    candidates.push({
      score: 95,
      code: 'high_risk_effective',
      title: '高风险冲动可控',
      badge: `${recommendationStats.highRiskNoBuyRate}% 放弃率`,
      summary: `高风险场景里，你最终有 ${recommendationStats.highRiskNoBuyRate}% 选择了不买，说明延迟决策对你确实有效`
    })
  }

  if (recommendationStats.acceptedCount > 0 && recommendationStats.overriddenCount > 0) {
    const delta = recommendationStats.acceptedNoBuyRate - recommendationStats.overriddenNoBuyRate
    if (Math.abs(delta) >= 15) {
      const acceptedBetter = delta > 0
      candidates.push({
        score: 88,
        code: acceptedBetter ? 'recommendation_better' : 'override_better',
        title: acceptedBetter ? '系统建议更有效' : '你更懂自己的节奏',
        badge: `${Math.abs(delta)}% 差值`,
        summary: acceptedBetter
          ? `采纳建议后的不买率比手动改写高 ${delta}% ，说明当前推荐规则已经开始对你有帮助`
          : `手动改写后的不买率反而高出 ${Math.abs(delta)}% ，推荐规则还需要继续贴近你的真实习惯`
      })
    }
  }

  if (crossSignalInsight.topRiskCategoryLabel && crossSignalInsight.topRiskCategorySavedCount >= 2) {
    candidates.push({
      score: 82,
      code: 'risk_combo',
      title: '危险组合已出现',
      badge: `${crossSignalInsight.topRiskCategorySavedCount} 次`,
      summary: `${crossSignalInsight.topRiskCategoryLabel} 是你当前最危险的冲动组合，已经被冷静期拦下了 ${crossSignalInsight.topRiskCategorySavedCount} 次`
    })
  }

  if (categoryInsight.topCategoryLabel && categoryInsight.topCategorySavedCount >= 2) {
    candidates.push({
      score: 74,
      code: 'top_category',
      title: '重点警惕这个品类',
      badge: categoryInsight.topCategoryLabel,
      summary: `${categoryInsight.topCategoryLabel} 已经是你最稳定的冲动消费区，累计拦下 ¥${categoryInsight.topCategorySavedAmount}`
    })
  }

  if (contextInsight.topTimeBucketLabel && contextInsight.topEntryMethodLabel) {
    candidates.push({
      score: 68,
      code: 'trigger_context',
      title: '冲动触发场景明确',
      badge: contextInsight.topTimeBucketLabel,
      summary: `${contextInsight.topTimeBucketLabel} 通过${contextInsight.topEntryMethodLabel}进入商品，是你目前最常见的冲动触发路径`
    })
  }

  if (candidates.length === 0) {
    return {
      code: 'early_pattern',
      title: '模式正在形成',
      badge: `${savedCount} 次记录`,
      summary: '你已经开始积累足够的决策记录，下一步会更清楚看见自己的冲动模式'
    }
  }

  candidates.sort((a, b) => b.score - a.score)
  return candidates[0]
}

function computeRecommendationStats(items) {
  const stats = {
    totalRecommendedItems: 0,
    acceptedCount: 0,
    overriddenCount: 0,
    acceptedRate: 0,
    highRiskCount: 0,
    highRiskNoBuyCount: 0,
    highRiskNoBuyRate: 0,
    acceptedNoBuyCount: 0,
    overriddenNoBuyCount: 0,
    acceptedNoBuyRate: 0,
    overriddenNoBuyRate: 0,
    effectivenessText: '继续积累数据，系统会逐步比较建议是否真的帮你更常放弃冲动消费',
    topRiskLabel: '低风险',
    insightText: '开始记录你的冷静期选择，系统会逐步看懂你的消费节奏'
  }

  if (!Array.isArray(items) || items.length === 0) {
    return stats
  }

  const recommendedItems = items.filter(item => item.cooldownRecommendation && item.cooldownRecommendation.recommendedDays)
  stats.totalRecommendedItems = recommendedItems.length

  if (recommendedItems.length === 0) {
    return stats
  }

  for (const item of recommendedItems) {
    const recommendation = item.cooldownRecommendation || {}

    if (recommendation.accepted === true) {
      stats.acceptedCount++
      if (item.status === 'NO_BUY_CONFIRMED') {
        stats.acceptedNoBuyCount++
      }
    } else if (recommendation.accepted === false) {
      stats.overriddenCount++
      if (item.status === 'NO_BUY_CONFIRMED') {
        stats.overriddenNoBuyCount++
      }
    }

    if (recommendation.riskLevel === 'high') {
      stats.highRiskCount++
      if (item.status === 'NO_BUY_CONFIRMED') {
        stats.highRiskNoBuyCount++
      }
    }
  }

  stats.acceptedRate = Math.round((stats.acceptedCount / recommendedItems.length) * 100)

  if (stats.highRiskCount > 0) {
    stats.highRiskNoBuyRate = Math.round((stats.highRiskNoBuyCount / stats.highRiskCount) * 100)
  }

  if (stats.acceptedCount > 0) {
    stats.acceptedNoBuyRate = Math.round((stats.acceptedNoBuyCount / stats.acceptedCount) * 100)
  }

  if (stats.overriddenCount > 0) {
    stats.overriddenNoBuyRate = Math.round((stats.overriddenNoBuyCount / stats.overriddenCount) * 100)
  }

  const riskWeights = { low: 1, medium: 2, high: 3 }
  let topRiskLevel = 'low'
  let topRiskWeight = 0
  const riskCounts = { low: 0, medium: 0, high: 0 }

  for (const item of recommendedItems) {
    const level = item.cooldownRecommendation?.riskLevel || 'low'
    if (riskCounts[level] !== undefined) {
      riskCounts[level]++
      if (riskCounts[level] > 0 && riskWeights[level] >= topRiskWeight) {
        topRiskLevel = level
        topRiskWeight = riskWeights[level]
      }
    }
  }

  stats.topRiskLabel = topRiskLevel === 'high' ? '高风险' : topRiskLevel === 'medium' ? '中风险' : '低风险'
  stats.insightText = buildInsightText(stats)
  stats.effectivenessText = buildEffectivenessText(stats)

  return stats
}

function buildInsightText(stats) {
  if (stats.totalRecommendedItems === 0) {
    return '开始记录你的冷静期选择，系统会逐步看懂你的消费节奏'
  }

  if (stats.highRiskCount > 0 && stats.highRiskNoBuyRate >= 60) {
    return `高风险冲动里，你有 ${stats.highRiskNoBuyRate}% 最终选择了不买，说明延迟决策对你很有效`
  }

  if (stats.acceptedRate >= 70) {
    return `你有 ${stats.acceptedRate}% 的时候愿意采用系统建议，说明这套冷静期对你比较贴合`
  }

  if (stats.overriddenCount > stats.acceptedCount) {
    return '你更常自己改写冷静期，下一步应该继续调优推荐规则，让建议更贴近你的真实节奏'
  }

  return `目前你的推荐采纳率是 ${stats.acceptedRate}%，最常出现的是${stats.topRiskLabel}冲动场景`
}

function buildEffectivenessText(stats) {
  if (stats.acceptedCount === 0 && stats.overriddenCount === 0) {
    return '继续积累数据，系统会逐步比较建议是否真的帮你更常放弃冲动消费'
  }

  if (stats.acceptedCount > 0 && stats.overriddenCount > 0) {
    const delta = stats.acceptedNoBuyRate - stats.overriddenNoBuyRate
    if (delta >= 15) {
      return `采纳建议时，你的不买率比手动改写高 ${delta}% ，说明建议正在帮你踩刹车`
    }
    if (delta <= -15) {
      return `手动改写后的不买率反而高出 ${Math.abs(delta)}% ，推荐规则还需要继续校准`
    }
    return '采纳建议和手动改写后的结果接近，下一步更值得继续调优推荐规则'
  }

  if (stats.acceptedCount > 0) {
    return `目前共有 ${stats.acceptedCount} 次采纳建议，其中 ${stats.acceptedNoBuyRate}% 最终选择了不买`
  }

  return `目前共有 ${stats.overriddenCount} 次手动改写，其中 ${stats.overriddenNoBuyRate}% 最终选择了不买`
}

function getTopCombination(combinationMap) {
  let top = null

  for (const [key, value] of Object.entries(combinationMap)) {
    if (!top) {
      top = { key, ...value }
      continue
    }

    const shouldReplace = value.amount > top.amount || (value.amount === top.amount && value.count > top.count)
    if (shouldReplace) {
      top = { key, ...value }
    }
  }

  return top
}

function getSourceLabel(sourceType) {
  const map = {
    taobao: '淘宝/天猫',
    jd: '京东',
    xiaohongshu: '小红书',
    manual: '手动录入',
    other: '其他来源'
  }
  return map[sourceType] || '其他来源'
}

function getCategoryLabel(categoryCode) {
  const map = {
    digital: '数码',
    fashion: '穿搭',
    beauty: '美妆',
    home: '家居',
    sports: '运动',
    food: '吃喝',
    hobby: '爱好',
    other: '其他'
  }
  return map[categoryCode] || '其他'
}

function getRiskLabel(riskLevel) {
  const map = {
    high: '高风险',
    medium: '中风险',
    low: '低风险'
  }
  return map[riskLevel] || '未知风险'
}

function getTimeBucketLabel(timeBucket) {
  const map = {
    late_night: '深夜时段',
    morning: '上午时段',
    afternoon: '下午时段',
    evening: '晚上时段'
  }
  return map[timeBucket] || ''
}

function getEntryMethodLabel(entryMethod) {
  const map = {
    manual: '手动录入',
    clipboard_intercept: '剪贴板拦截',
    clipboard_paste: '手动粘贴链接',
    screenshot: '截图识别'
  }
  return map[entryMethod] || ''
}
