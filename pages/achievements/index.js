const MILESTONES = [
  { code: 'SAVE_100', threshold: 100, title: '初出茅庐', desc: '第一次成功拦截冲动消费', icon: '🌱' },
  { code: 'SAVE_500', threshold: 500, title: '小有成就', desc: '已经省出一顿大餐的钱', icon: '🍱' },
  { code: 'SAVE_1000', threshold: 1000, title: '理性消费者', desc: '开始认真守护自己的钱包', icon: '🛡️' },
  { code: 'SAVE_2000', threshold: 2000, title: '火锅自由', desc: '相当于 10 顿火锅的钱', icon: '🍲' },
  { code: 'SAVE_5000', threshold: 5000, title: '冲动消费终结者', desc: '恭喜你，成为了理财高手', icon: '👑' }
]

const COMPARISON_ITEMS = [
  { threshold: 0, text: '开始你的省钱之旅' },
  { threshold: 50, text: '等于一杯精品咖啡 ☕️' },
  { threshold: 100, text: '等于一顿美味工作餐 🍜' },
  { threshold: 200, text: '等于两杯网红奶茶 🧋' },
  { threshold: 500, text: '等于一顿大餐 🥘' },
  { threshold: 1000, text: '等于一次短途旅行 🚗' },
  { threshold: 2000, text: '等于 10 顿火锅 🍲' },
  { threshold: 5000, text: '等于一台新手机 📱' },
  { threshold: 10000, text: '等于一次出国游 ✈️' }
]

Page({
  data: {
    summary: {
      totalSavedAmount: 0,
      savedCount: 0,
      maxSingleSavedAmount: 0,
      comparisonText: '开始你的省钱之旅',
      primaryInsight: {
        code: 'start',
        title: '最值得注意',
        badge: '继续记录',
        summary: '再完成几次冷静期决策，系统就能告诉你最该警惕的冲动模式'
      },
      recommendationStats: {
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
      },
      trendStats: {
        last7DaysSavedAmount: 0,
        last30DaysSavedAmount: 0,
        last7DaysSavedCount: 0,
        last30DaysSavedCount: 0,
        trendText: '还需要更多记录，才能看见你的省钱趋势'
      },
      sourceInsight: {
        topSourceType: 'other',
        topSourceLabel: '其他',
        topSourceSavedAmount: 0,
        topSourceSavedCount: 0,
        sourceInsightText: '继续记录，系统会逐步看出你最容易心动的平台'
      },
      categoryInsight: {
        topCategoryCode: 'other',
        topCategoryLabel: '其他',
        topCategorySavedAmount: 0,
        topCategorySavedCount: 0,
        topCategories: [],
        categoryInsightText: '继续记录，系统会逐步看出你最常在哪类消费上冷静下来'
      },
      crossSignalInsight: {
        topSourceCategoryKey: '',
        topSourceCategoryLabel: '',
        topSourceCategorySavedAmount: 0,
        topSourceCategorySavedCount: 0,
        topRiskCategoryKey: '',
        topRiskCategoryLabel: '',
        topRiskCategorySavedAmount: 0,
        topRiskCategorySavedCount: 0,
        crossSignalText: '继续记录，系统会逐步看出哪些场景组合最容易触发你的冲动消费'
      },
      contextInsight: {
        topTimeBucket: '',
        topTimeBucketLabel: '',
        topTimeBucketSavedAmount: 0,
        topEntryMethod: '',
        topEntryMethodLabel: '',
        topEntryMethodSavedCount: 0,
        contextInsightText: '继续记录，系统会逐步看出你最容易在哪些触发场景里冲动下单'
      }
    },
    milestones: [],
    unlockedAchievements: [],
    displayEvents: [],
    loading: false
  },

  onLoad() {
    this.loadData()
  },

  onShow() {
    this.loadData()
  },

  onPullDownRefresh() {
    this.loadData().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  async loadData() {
    this.setData({ loading: true })

    try {
      // 并行获取数据
      const [summaryResult, eventsResult, recentResult] = await Promise.all([
        wx.cloud.callFunction({ name: 'getSavingsSummary' }),
        wx.cloud.callFunction({
          name: 'listSavingsEvents',
          data: { eventType: 'ACHIEVEMENT_UNLOCKED', pageSize: 50 }
        }),
        wx.cloud.callFunction({
          name: 'listSavingsEvents',
          data: { pageSize: 10 }
        })
      ])

      if (summaryResult.result.success) {
        this.setData({
          summary: summaryResult.result.data
        })
      }

      let unlockedCodes = []
      if (eventsResult.result.success) {
        unlockedCodes = eventsResult.result.data.events.map(e => e.achievementCode)
        this.setData({ unlockedAchievements: unlockedCodes })
      }

      if (recentResult.result.success) {
        const displayEvents = recentResult.result.data.events.map(event => this.computeEventDisplay(event))
        this.setData({
          displayEvents
        })
      }

      // Precompute milestones with display fields
      const milestones = MILESTONES.map(m => this.computeMilestoneDisplay(m, unlockedCodes))
      this.setData({ milestones })

    } catch (err) {
      console.error('加载数据失败:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  computeMilestoneDisplay(milestone, unlockedCodes) {
    const current = this.data.summary.totalSavedAmount
    const isUnlocked = unlockedCodes.includes(milestone.code)
    const progress = current >= milestone.threshold ? 100 : Math.round((current / milestone.threshold) * 100)

    return {
      ...milestone,
      _isUnlocked: isUnlocked,
      _progress: progress,
      _icon: isUnlocked ? milestone.icon : '🔒'
    }
  },

  computeEventDisplay(event) {
    return {
      ...event,
      _dateText: this.formatDate(event.createdAt),
      _title: event.eventType === 'NO_BUY_SAVED' ? '成功拦截一笔消费' : '解锁新成就',
      _icon: event.eventType === 'NO_BUY_SAVED' ? '💰' : '🏆'
    }
  },

  formatDate(dateStr) {
    if (!dateStr) return ''
    const d = new Date(dateStr)
    const now = new Date()
    const diff = now - d
    const days = Math.floor(diff / (24 * 60 * 60 * 1000))

    if (days === 0) return '今天'
    if (days === 1) return '昨天'
    if (days < 7) return `${days}天前`
    return `${d.getMonth() + 1}月${d.getDate()}日`
  }
})
