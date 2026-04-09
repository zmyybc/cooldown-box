Page({
  data: {
    items: [],
    displayItems: [],
    urgentItems: [],
    coolingItems: [],
    completedItems: [],
    actionCard: null,
    summary: {
      coolingCount: 0,
      pendingCount: 0,
      savedCount: 0,
      totalSavedAmount: 0
    },
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 20
  },

  onLoad() {
    this.loadData()
  },

  onShow() {
    this.refreshData()
  },

  onPullDownRefresh() {
    this.refreshData().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  async refreshData() {
    this.setData({ page: 1, hasMore: true })
    await this.syncExpiredItems()
    await this.loadData(true)
  },

  async syncExpiredItems() {
    try {
      await wx.cloud.callFunction({
        name: 'syncExpiredItems'
      })
    } catch (err) {
      console.error('同步过期商品失败:', err)
    }
  },

  async loadData(reset = false) {
    if (this.data.loading) return

    this.setData({ loading: true })

    try {
      const [result, savingsSummaryResult] = await Promise.all([
        wx.cloud.callFunction({
          name: 'listItems',
          data: {
            page: this.data.page,
            pageSize: this.data.pageSize
          }
        }),
        wx.cloud.callFunction({
          name: 'getSavingsSummary'
        })
      ])

      if (result.result.success) {
        const { items, total, summary } = result.result.data
        const savingsSummary = savingsSummaryResult.result?.success ? savingsSummaryResult.result.data : {}
        const mergedSummary = {
          ...summary,
          savedCount: savingsSummary.savedCount || 0,
          totalSavedAmount: savingsSummary.totalSavedAmount || 0
        }
        const newItems = reset ? items : [...this.data.items, ...items]

        // Precompute display fields for WXML
        const displayItems = newItems.map(item => this.computeDisplayFields(item))
        const groupedItems = this.groupDisplayItems(displayItems)

        this.setData({
          items: newItems,
          displayItems,
          urgentItems: groupedItems.urgentItems,
          coolingItems: groupedItems.coolingItems,
          completedItems: groupedItems.completedItems,
          actionCard: this.computeActionCard(mergedSummary, groupedItems.urgentItems),
          summary: mergedSummary,
          hasMore: newItems.length < total,
          page: this.data.page + 1
        })
      } else {
        wx.showToast({
          title: result.result.message || '加载失败',
          icon: 'none'
        })
      }
    } catch (err) {
      console.error('加载数据失败:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    } finally {
      this.setData({ loading: false })
    }
  },

  computeDisplayFields(item) {
    return {
      ...item,
      _sourceEmoji: this.getSourceEmoji(item.sourceType),
      _statusText: this.getStatusText(item.status),
      _statusClass: item.status.toLowerCase(),
      _countdownText: item.status === 'COOLING' ? this.formatTime(item.cooldownEndAt) : '',
      _createTime: this.formatDate(item.createdAt),
      _heartArray: Array(5).fill(0).map((_, i) => i < item.desireLevel),
      _ctaText: item.status === 'PENDING_JUDGMENT' ? '去判决' : '查看详情'
    }
  },

  groupDisplayItems(items) {
    return {
      urgentItems: items.filter(item => item.status === 'PENDING_JUDGMENT'),
      coolingItems: items.filter(item => item.status === 'COOLING'),
      completedItems: items.filter(item => item.status === 'NO_BUY_CONFIRMED' || item.status === 'BUY_CONFIRMED')
    }
  },

  computeActionCard(summary, urgentItems) {
    if (urgentItems.length > 0) {
      const topItem = urgentItems[0]
      return {
        mode: 'urgent',
        title: `有 ${summary.pendingCount} 件商品等你做最后决定`,
        subtitle: `先处理「${topItem.title}」会最直接`,
        buttonText: '先去判决第一件',
        targetId: topItem._id
      }
    }

    return {
      mode: 'calm',
      title: '现在没有待判决商品',
      subtitle: summary.coolingCount > 0
        ? `还有 ${summary.coolingCount} 件在冷静中，继续给时间一点时间`
        : '今天状态很好，没有新的消费决策压力',
      buttonText: '继续添加想买的东西',
      targetId: ''
    }
  },

  getSourceEmoji(sourceType) {
    const map = {
      'taobao': '🍑',
      'jd': '🐕',
      'xiaohongshu': '📕',
      'manual': '✏️',
      'other': '🔍'
    }
    return map[sourceType] || '🛍️'
  },

  getStatusText(status) {
    const map = {
      'COOLING': '冷静中',
      'PENDING_JUDGMENT': '等待判决',
      'NO_BUY_CONFIRMED': '已放弃',
      'BUY_CONFIRMED': '已购买'
    }
    return map[status] || status
  },

  formatTime(date) {
    if (!date) return ''
    const d = new Date(date)
    const now = new Date()
    const diff = d - now

    if (diff <= 0) return '已到期'

    const days = Math.floor(diff / (24 * 60 * 60 * 1000))
    const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000))

    if (days > 0) {
      return `剩余 ${days} 天 ${hours} 小时`
    } else {
      const minutes = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000))
      return `剩余 ${hours} 小时 ${minutes} 分钟`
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
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadData()
    }
  },

  handleActionCard() {
    const { actionCard } = this.data
    if (!actionCard) return

    if (actionCard.mode === 'urgent' && actionCard.targetId) {
      wx.navigateTo({
        url: `/pages/item-judgment/index?id=${actionCard.targetId}`
      })
      return
    }

    this.goToCreate()
  },

  goToCreate() {
    wx.navigateTo({
      url: '/pages/item-create/index'
    })
  },

  goToDetail(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/item-detail/index?id=${id}`
    })
  },

  goToJudgment(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/item-judgment/index?id=${id}`
    })
  }
})
