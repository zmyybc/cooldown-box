function day() {
  return 24 * 60 * 60 * 1000
}

function hour() {
  return 60 * 60 * 1000
}

function createInitialState() {
  const now = Date.now()
  const firstItem = {
    id: 'item_1',
    title: '机械键盘',
    sourceType: 'jd',
    sourceUrl: '',
    price: 699,
    currency: 'CNY',
    desireLevel: 4,
    cooldownDays: 5,
    cooldownStartAt: new Date(now - 6 * day()).toISOString(),
    cooldownEndAt: new Date(now - 12 * hour()).toISOString(),
    status: 'NO_BUY_CONFIRMED',
    needReason: '想改善打字手感',
    questionAnswers: [
      { questionKey: 'need_now', questionText: '我真的需要它吗？', answerText: '不是现在的刚需' },
      { questionKey: 'afford', questionText: '我能轻松承担这个价格吗？', answerText: '可以买，但会挤压本月预算' },
      { questionKey: 'regret', questionText: '如果买了会后悔吗？', answerText: '很可能是短期冲动' }
    ],
    clipboardDetected: false,
    categoryInference: {
      code: 'digital',
      label: '数码',
      confidence: 'high',
      inferredFrom: 'title_keywords'
    },
    cooldownRecommendation: {
      recommendedDays: 5,
      accepted: true,
      score: 72,
      riskLevel: 'high',
      riskLabel: '高风险',
      text: '建议冷静 5 天',
      reasons: ['价格偏高', '购买欲偏强'],
      manuallySelected: false,
      version: 'v1',
      inputs: {
        price: 699,
        desireLevel: 4,
        sourceType: 'jd',
        clipboardDetected: false,
        entryMethod: 'manual'
      }
    },
    creationContext: {
      entryMethod: 'manual',
      autofillSource: '',
      clipboardDetected: false,
      timeBucket: 'evening',
      dayType: 'weekday',
      linkType: 'none',
      sourceHost: ''
    },
    subscribeTaskStatus: 'SENT',
    decision: 'NO_BUY',
    createdAt: new Date(now - 6 * day()).toISOString(),
    updatedAt: new Date(now - 4 * day()).toISOString(),
    savedAmount: 699,
    actualBuyPrice: null,
    decisionAt: new Date(now - 4 * day()).toISOString()
  }

  const secondItem = {
    id: 'item_2',
    title: '露营椅',
    sourceType: 'xiaohongshu',
    sourceUrl: '',
    price: 299,
    currency: 'CNY',
    desireLevel: 3,
    cooldownDays: 4,
    cooldownStartAt: new Date(now - 1 * day()).toISOString(),
    cooldownEndAt: new Date(now + 3 * day()).toISOString(),
    status: 'COOLING',
    needReason: '周末出去玩可能会用到',
    questionAnswers: [
      { questionKey: 'need_now', questionText: '我真的需要它吗？', answerText: '现在还不是必需' },
      { questionKey: 'afford', questionText: '我能轻松承担这个价格吗？', answerText: '价格还可以接受' },
      { questionKey: 'regret', questionText: '如果买了会后悔吗？', answerText: '如果只用一次会后悔' }
    ],
    clipboardDetected: true,
    categoryInference: {
      code: 'fitness',
      label: '运动',
      confidence: 'high',
      inferredFrom: 'title_keywords'
    },
    cooldownRecommendation: {
      recommendedDays: 4,
      accepted: true,
      score: 48,
      riskLevel: 'medium',
      riskLabel: '中风险',
      text: '建议冷静 4 天',
      reasons: ['被内容种草', '存在非刚需成分'],
      manuallySelected: false,
      version: 'v1',
      inputs: {
        price: 299,
        desireLevel: 3,
        sourceType: 'xiaohongshu',
        clipboardDetected: true,
        entryMethod: 'clipboard_intercept'
      }
    },
    creationContext: {
      entryMethod: 'clipboard_intercept',
      autofillSource: 'url_parser',
      clipboardDetected: true,
      timeBucket: 'late_night',
      dayType: 'weekend',
      linkType: 'short_link',
      sourceHost: 'xhslink.com'
    },
    subscribeTaskStatus: 'COOLING',
    decision: null,
    createdAt: new Date(now - 1 * day()).toISOString(),
    updatedAt: new Date(now - 1 * day()).toISOString(),
    savedAmount: null,
    actualBuyPrice: null,
    decisionAt: null
  }

  return {
    itemCounter: 100,
    savingsCounter: 10,
    achievementCounter: 5,
    items: [firstItem, secondItem],
    savingsEvents: [
      {
        id: 'saving_1',
        itemId: 'item_1',
        eventType: 'NO_BUY_SAVED',
        amount: 699,
        currency: 'CNY',
        accumulatedSavedAmount: 699,
        achievementCode: null,
        achievementTitle: null,
        achievementDesc: null,
        milestoneAmount: null,
        createdAt: new Date(now - 4 * day()).toISOString(),
        meta: {
          desireLevel: 4,
          sourceType: 'jd',
          cooldownDays: 5,
          categoryCode: 'digital',
          categoryLabel: '数码',
          recommendationRiskLevel: 'high',
          recommendationAccepted: true,
          entryMethod: 'manual',
          autofillSource: '',
          timeBucket: 'evening',
          dayType: 'weekday',
          linkType: 'none',
          sourceHost: ''
        }
      },
      {
        id: 'saving_2',
        itemId: 'item_1',
        eventType: 'ACHIEVEMENT_UNLOCKED',
        amount: 0,
        currency: 'CNY',
        accumulatedSavedAmount: 699,
        achievementCode: 'SAVE_500',
        achievementTitle: '小有成就',
        achievementDesc: '累计省下 500 元',
        milestoneAmount: 500,
        createdAt: new Date(now - 4 * day()).toISOString(),
        meta: {}
      }
    ]
  }
}

function normalizeState(candidate) {
  const base = createInitialState()
  if (!candidate || typeof candidate !== 'object') {
    return base
  }

  return {
    itemCounter: Number(candidate.itemCounter || base.itemCounter),
    savingsCounter: Number(candidate.savingsCounter || base.savingsCounter),
    achievementCounter: Number(candidate.achievementCounter || base.achievementCounter),
    items: Array.isArray(candidate.items) ? candidate.items : base.items,
    savingsEvents: Array.isArray(candidate.savingsEvents) ? candidate.savingsEvents : base.savingsEvents
  }
}

function normalizeQuestionAnswers(questionAnswers) {
  const questions = [
    { key: 'need_now', text: '我真的需要它吗？' },
    { key: 'afford', text: '我能轻松承担这个价格吗？' },
    { key: 'regret', text: '如果买了会后悔吗？' }
  ]

  if (!Array.isArray(questionAnswers)) {
    return []
  }

  return questionAnswers.map((entry, index) => ({
    questionKey: questions[index]?.key || `q_${index + 1}`,
    questionText: questions[index]?.text || '',
    answerText: String(entry?.answerText || '')
  }))
}

function createMockGateway(options = {}) {
  const stateStore = options.stateStore || null
  let state = normalizeState(stateStore?.load?.())

  function persistState() {
    stateStore?.save?.(state)
  }

  function listItems() {
    return {
      items: state.items,
      total: state.items.length,
      page: 1,
      pageSize: state.items.length,
      summary: {
        coolingCount: state.items.filter(item => item.status === 'COOLING').length,
        pendingCount: state.items.filter(item => item.status === 'PENDING_JUDGMENT').length
      }
    }
  }

  function getItem(itemId) {
    return state.items.find(item => item.id === itemId) || null
  }

  function createItem(body) {
    if (!body.title || !body.price) {
      return { ok: false, statusCode: 400, message: '商品名称和价格不能为空' }
    }

    state.itemCounter += 1
    const now = new Date()
    const cooldownDays = Number(body.cooldownDays || 3)
    const acceptedRecommendation = typeof body.acceptedRecommendedCooldown === 'boolean'
      ? body.acceptedRecommendedCooldown
      : null
    const item = {
      id: `item_${state.itemCounter}`,
      title: String(body.title),
      sourceType: String(body.sourceType || 'manual'),
      sourceUrl: String(body.sourceUrl || ''),
      price: Number(body.price),
      currency: 'CNY',
      desireLevel: Number(body.desireLevel || 3),
      cooldownDays,
      cooldownStartAt: now.toISOString(),
      cooldownEndAt: new Date(now.getTime() + cooldownDays * day()).toISOString(),
      status: 'COOLING',
      needReason: String(body.needReason || ''),
      questionAnswers: normalizeQuestionAnswers(body.questionAnswers),
      clipboardDetected: Boolean(body.clipboardDetected),
      categoryInference: {
        code: 'other',
        label: '其他',
        confidence: 'low',
        inferredFrom: 'fallback'
      },
      cooldownRecommendation: {
        recommendedDays: body.recommendedCooldownDays ? Number(body.recommendedCooldownDays) : null,
        accepted: acceptedRecommendation,
        score: Number(body.cooldownRecommendationScore || 0),
        riskLevel: String(body.cooldownRecommendationRiskLevel || 'unknown'),
        riskLabel: String(body.cooldownRecommendationRiskLabel || ''),
        text: String(body.cooldownRecommendationText || ''),
        reasons: Array.isArray(body.cooldownRecommendationReasons) ? body.cooldownRecommendationReasons : [],
        manuallySelected: Boolean(body.cooldownManuallySelected),
        version: String(body.cooldownRecommendationVersion || ''),
        inputs: {
          price: Number(body.price),
          desireLevel: Number(body.desireLevel || 3),
          sourceType: String(body.sourceType || 'manual'),
          clipboardDetected: Boolean(body.clipboardDetected),
          entryMethod: String(body.entryMethod || 'manual')
        }
      },
      creationContext: {
        entryMethod: String(body.entryMethod || 'manual'),
        autofillSource: String(body.autofillSource || ''),
        clipboardDetected: Boolean(body.clipboardDetected),
        timeBucket: 'evening',
        dayType: 'weekday',
        linkType: body.sourceUrl ? 'direct_link' : 'none',
        sourceHost: ''
      },
      subscribeTaskStatus: 'COOLING',
      decision: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      savedAmount: null,
      actualBuyPrice: null,
      decisionAt: null
    }

    state.items = [item, ...state.items]
    persistState()
    return {
      ok: true,
      data: {
        itemId: item.id,
        status: item.status,
        cooldownEndAt: item.cooldownEndAt
      }
    }
  }

  function maybeUnlockAchievements(accumulatedSavedAmount, itemId, createdAt) {
    const milestones = [
      { code: 'SAVE_100', threshold: 100, title: '初出茅庐', desc: '累计省下 100 元' },
      { code: 'SAVE_500', threshold: 500, title: '小有成就', desc: '累计省下 500 元' },
      { code: 'SAVE_1000', threshold: 1000, title: '理性消费者', desc: '累计省下 1000 元' }
    ]

    const unlocked = []
    const unlockedCodes = new Set(
      state.savingsEvents
        .filter(event => event.eventType === 'ACHIEVEMENT_UNLOCKED')
        .map(event => event.achievementCode)
    )

    for (const milestone of milestones) {
      if (accumulatedSavedAmount < milestone.threshold || unlockedCodes.has(milestone.code)) {
        continue
      }

      state.achievementCounter += 1
      state.savingsEvents = [
        {
          id: `saving_${state.achievementCounter}`,
          itemId,
          eventType: 'ACHIEVEMENT_UNLOCKED',
          amount: 0,
          currency: 'CNY',
          accumulatedSavedAmount,
          achievementCode: milestone.code,
          achievementTitle: milestone.title,
          achievementDesc: milestone.desc,
          milestoneAmount: milestone.threshold,
          createdAt,
          meta: {}
        },
        ...state.savingsEvents
      ]
      unlocked.push({
        code: milestone.code,
        threshold: milestone.threshold,
        title: milestone.title,
        desc: milestone.desc
      })
    }

    return unlocked
  }

  function submitDecision(itemId, body) {
    const item = getItem(itemId)
    if (!item) {
      return { ok: false, statusCode: 404, message: '商品不存在' }
    }

    const decision = String(body.decision || '')
    if (!['NO_BUY', 'BUY'].includes(decision)) {
      return { ok: false, statusCode: 400, message: '决策类型无效' }
    }

    if (item.status !== 'PENDING_JUDGMENT' && item.status !== 'COOLING') {
      return { ok: false, statusCode: 400, message: '商品状态不支持判决' }
    }

    const now = new Date().toISOString()
    if (item.status === 'COOLING') {
      item.status = 'PENDING_JUDGMENT'
    }

    item.decision = decision
    item.decisionAt = now
    item.updatedAt = now

    if (decision === 'BUY') {
      item.status = 'BUY_CONFIRMED'
      item.savedAmount = 0
      item.actualBuyPrice = Number(body.actualBuyPrice || item.price)
      persistState()
      return {
        ok: true,
        data: {
          itemStatus: item.status,
          savedAmount: 0,
          achievementUnlocked: [],
          totals: {
            totalSavedAmount: buildSummary().totalSavedAmount,
            savedCount: buildSummary().savedCount
          }
        }
      }
    }

    item.status = 'NO_BUY_CONFIRMED'
    item.savedAmount = item.price
    item.actualBuyPrice = null

    const accumulatedSavedAmount = state.savingsEvents
      .filter(event => event.eventType === 'NO_BUY_SAVED')
      .reduce((sum, event) => sum + (event.amount || 0), 0) + item.price

    state.savingsCounter += 1
    state.savingsEvents = [
      {
        id: `saving_${state.savingsCounter}`,
        itemId: item.id,
        eventType: 'NO_BUY_SAVED',
        amount: item.price,
        currency: 'CNY',
        accumulatedSavedAmount,
        achievementCode: null,
        achievementTitle: null,
        achievementDesc: null,
        milestoneAmount: null,
        createdAt: now,
        meta: {
          desireLevel: item.desireLevel,
          sourceType: item.sourceType,
          cooldownDays: item.cooldownDays,
          categoryCode: item.categoryInference?.code || 'other',
          categoryLabel: item.categoryInference?.label || '其他',
          recommendationRiskLevel: item.cooldownRecommendation?.riskLevel || 'unknown',
          recommendationAccepted: item.cooldownRecommendation?.accepted ?? null,
          entryMethod: item.creationContext?.entryMethod || 'manual',
          autofillSource: item.creationContext?.autofillSource || '',
          timeBucket: item.creationContext?.timeBucket || '',
          dayType: item.creationContext?.dayType || '',
          linkType: item.creationContext?.linkType || '',
          sourceHost: item.creationContext?.sourceHost || ''
        }
      },
      ...state.savingsEvents
    ]
    const achievementUnlocked = maybeUnlockAchievements(accumulatedSavedAmount, item.id, now)
    const summary = buildSummary()
    persistState()

    return {
      ok: true,
      data: {
        itemStatus: item.status,
        savedAmount: item.savedAmount,
        achievementUnlocked,
        totals: {
          totalSavedAmount: summary.totalSavedAmount,
          savedCount: summary.savedCount
        }
      }
    }
  }

  function listSavingsEvents() {
    return {
      events: state.savingsEvents,
      total: state.savingsEvents.length
    }
  }

  function buildSummary() {
    const savedEvents = state.savingsEvents.filter(event => event.eventType === 'NO_BUY_SAVED')
    const totalSavedAmount = savedEvents.reduce((sum, event) => sum + (event.amount || 0), 0)
    const savedCount = savedEvents.length
    const maxSingleSavedAmount = savedEvents.reduce((max, event) => Math.max(max, event.amount || 0), 0)
    const latestAchievements = state.savingsEvents
      .filter(event => event.eventType === 'ACHIEVEMENT_UNLOCKED')
      .slice(0, 5)

    const topSource = aggregateBy(savedEvents, event => event.meta?.sourceType || 'other', key => ({
      type: key,
      label: sourceLabel(key)
    }))
    const topCategory = aggregateBy(savedEvents, event => event.meta?.categoryCode || 'other', key => ({
      code: key,
      label: eventCategoryLabel(savedEvents, key)
    }))
    const topTimeBucket = aggregateBy(savedEvents, event => event.meta?.timeBucket || 'unknown', key => ({
      code: key,
      label: timeBucketLabel(key)
    }))
    const topEntryMethod = aggregateBy(savedEvents, event => event.meta?.entryMethod || 'manual', key => ({
      code: key,
      label: entryMethodLabel(key)
    }))
    const accepted = savedEvents.filter(event => event.meta?.recommendationAccepted === true)
    const overridden = savedEvents.filter(event => event.meta?.recommendationAccepted === false)
    const highRisk = savedEvents.filter(event => event.meta?.recommendationRiskLevel === 'high')
    const topCategories = aggregateTopCategories(savedEvents)
    const topSourceCategory = aggregatePair(savedEvents, event => [
      event.meta?.sourceType || 'other',
      event.meta?.categoryCode || 'other'
    ])
    const topRiskCategory = aggregatePair(savedEvents, event => [
      event.meta?.recommendationRiskLevel || 'unknown',
      event.meta?.categoryCode || 'other'
    ])

    return {
      totalSavedAmount,
      savedCount,
      maxSingleSavedAmount,
      comparisonText: totalSavedAmount >= 500 ? '相当于一顿像样的大餐' : '继续积累你的省钱成果',
      latestAchievements,
      primaryInsight: {
        code: savedCount > 0 ? 'decision_loop_working' : 'start',
        title: '最值得注意',
        badge: savedCount > 0 ? '已经起效' : '继续记录',
        summary: savedCount > 0
          ? `${topCategory.label} 是你当前最危险的冲动区，冷静机制已经帮你拦下 ${totalSavedAmount} 元。`
          : '先完成几次冷静决策，系统才会给出更有意义的洞察。'
      },
      recommendationStats: {
        acceptedCount: accepted.length,
        overriddenCount: overridden.length,
        acceptanceRate: savedCount > 0 ? Math.round((accepted.length / savedCount) * 100) : 0,
        highRiskCount: highRisk.length,
        highRiskNoBuyRate: highRisk.length > 0 ? 100 : 0,
        acceptedNoBuyRate: accepted.length > 0 ? 100 : 0,
        overriddenNoBuyRate: overridden.length > 0 ? 100 : 0,
        insightText: accepted.length >= overridden.length
          ? '你多数时候愿意接受建议，说明推荐逻辑已经开始影响你的决策。'
          : '你经常覆盖建议，下一步应该检查推荐规则是否过于保守。'
      },
      trendStats: {
        last7DaysSavedAmount: totalSavedAmount,
        last30DaysSavedAmount: totalSavedAmount,
        last7DaysSavedCount: savedCount,
        last30DaysSavedCount: savedCount,
        trendText: savedCount > 0
          ? `最近 30 天你已经成功拦下了 ${savedCount} 次冲动消费。`
          : '继续记录，系统会开始总结你的节奏。'
      },
      sourceInsight: topSource.count > 0
        ? {
            topSourceType: topSource.type,
            topSourceLabel: topSource.label,
            topSourceSavedAmount: topSource.amount,
            topSourceSavedCount: topSource.count,
            sourceInsightText: `${topSource.label} 是你目前最容易心动、但也最容易被你成功拦下的来源。`
          }
        : {},
      categoryInsight: topCategory.count > 0
        ? {
            topCategoryCode: topCategory.code,
            topCategoryLabel: topCategory.label,
            topCategorySavedAmount: topCategory.amount,
            topCategorySavedCount: topCategory.count,
            topCategories,
            categoryInsightText: `${topCategory.label} 是你目前最值得警惕的冲动消费区。`
          }
        : { topCategories: [] },
      crossSignalInsight: topSourceCategory.count > 0
        ? {
            topSourceCategoryKey: topSourceCategory.key,
            topSourceCategoryLabel: `${sourceLabel(topSourceCategory.left)} × ${categoryLabel(topSourceCategory.right)}`,
            topSourceCategorySavedAmount: topSourceCategory.amount,
            topSourceCategorySavedCount: topSourceCategory.count,
            topRiskCategoryKey: topRiskCategory.key,
            topRiskCategoryLabel: `${riskLabel(topRiskCategory.left)} × ${categoryLabel(topRiskCategory.right)}`,
            topRiskCategorySavedAmount: topRiskCategory.amount,
            topRiskCategorySavedCount: topRiskCategory.count,
            crossSignalText: `${sourceLabel(topSourceCategory.left)} 上的 ${categoryLabel(topSourceCategory.right)} 是你最常见的危险组合。`
          }
        : {},
      contextInsight: {
        topTimeBucket: topTimeBucket.code,
        topTimeBucketLabel: topTimeBucket.label,
        topTimeBucketSavedAmount: topTimeBucket.amount,
        topEntryMethod: topEntryMethod.code,
        topEntryMethodLabel: topEntryMethod.label,
        topEntryMethodSavedAmount: topEntryMethod.amount,
        contextInsightText: topTimeBucket.count > 0
          ? `${topTimeBucket.label} 和 ${topEntryMethod.label} 是你最常见的冲动触发场景。`
          : '继续记录后，系统会看出更清晰的触发场景。'
      }
    }
  }

  return {
    listItems,
    getItem,
    createItem,
    submitDecision,
    getSavingsSummary: buildSummary,
    listSavingsEvents
  }
}

function aggregateBy(events, getKey, buildMeta) {
  const buckets = new Map()
  for (const event of events) {
    const key = getKey(event)
    const current = buckets.get(key) || { amount: 0, count: 0 }
    current.amount += event.amount || 0
    current.count += 1
    buckets.set(key, current)
  }

  let winner = { amount: 0, count: 0, ...buildMeta('') }
  for (const [key, value] of buckets.entries()) {
    if (value.amount > winner.amount || (value.amount === winner.amount && value.count > winner.count)) {
      winner = { ...value, ...buildMeta(key) }
    }
  }
  return winner
}

function aggregateTopCategories(events) {
  const buckets = new Map()
  for (const event of events) {
    const code = event.meta?.categoryCode || 'other'
    const label = event.meta?.categoryLabel || categoryLabel(code)
    const current = buckets.get(code) || { savedAmount: 0, savedCount: 0, categoryLabel: label }
    current.savedAmount += event.amount || 0
    current.savedCount += 1
    buckets.set(code, current)
  }

  return [...buckets.entries()]
    .map(([categoryCode, value]) => ({
      categoryCode,
      categoryLabel: value.categoryLabel,
      savedAmount: value.savedAmount,
      savedCount: value.savedCount
    }))
    .sort((a, b) => {
      if (b.savedAmount !== a.savedAmount) return b.savedAmount - a.savedAmount
      return b.savedCount - a.savedCount
    })
    .slice(0, 3)
}

function aggregatePair(events, getPair) {
  const buckets = new Map()
  for (const event of events) {
    const [left, right] = getPair(event)
    const key = `${left}::${right}`
    const current = buckets.get(key) || { left, right, amount: 0, count: 0 }
    current.amount += event.amount || 0
    current.count += 1
    buckets.set(key, current)
  }

  let winner = { key: '', left: '', right: '', amount: 0, count: 0 }
  for (const [key, value] of buckets.entries()) {
    if (value.amount > winner.amount || (value.amount === winner.amount && value.count > winner.count)) {
      winner = { ...value, key }
    }
  }
  return winner
}

function sourceLabel(sourceType) {
  return {
    taobao: '淘宝',
    jd: '京东',
    xiaohongshu: '小红书',
    manual: '手动录入',
    other: '其他'
  }[sourceType] || '其他'
}

function categoryLabel(categoryCode) {
  return {
    digital: '数码',
    fashion: '穿搭',
    beauty: '美妆',
    home: '家居',
    fitness: '运动',
    food: '吃喝',
    hobby: '爱好',
    other: '其他'
  }[categoryCode] || '其他'
}

function eventCategoryLabel(events, categoryCode) {
  return events.find(event => (event.meta?.categoryCode || 'other') === categoryCode)?.meta?.categoryLabel || categoryLabel(categoryCode)
}

function riskLabel(riskLevel) {
  return {
    low: '低风险',
    medium: '中风险',
    high: '高风险',
    unknown: '未知风险'
  }[riskLevel] || '未知风险'
}

function timeBucketLabel(code) {
  return {
    late_night: '深夜',
    morning: '上午',
    afternoon: '下午',
    evening: '晚上',
    unknown: '未知时段'
  }[code] || '未知时段'
}

function entryMethodLabel(code) {
  return {
    manual: '手动录入',
    clipboard_intercept: '剪贴板拦截',
    clipboard_paste: '粘贴链接',
    screenshot: '截图导入'
  }[code] || '其他入口'
}

module.exports = {
  createMockGateway,
  createInitialState
}
