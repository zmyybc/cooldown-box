const app = getApp()

Page({
  data: {
    item: null,
    loading: true,
    remainingTime: ''
  },

  timer: null,

  onLoad(options) {
    if (options.id) {
      this.loadItemDetail(options.id)
    } else {
      wx.showToast({ title: '参数错误', icon: 'none' })
      wx.navigateBack()
    }
  },

  onUnload() {
    if (this.timer) {
      clearInterval(this.timer)
    }
  },

  async loadItemDetail(itemId) {
    this.setData({ loading: true })

    try {
      await wx.cloud.callFunction({ name: 'syncExpiredItems' })

      const result = await wx.cloud.callFunction({
        name: 'getItemDetail',
        data: { itemId }
      })

      if (result.result.success) {
        const item = result.result.data.item
        this.setData({ item, loading: false })

        if (item.status === 'COOLING') {
          this.updateRemainingTime()
          this.timer = setInterval(() => this.updateRemainingTime(), 60000)
        }
      } else {
        wx.showToast({ title: result.result.message || '加载失败', icon: 'none' })
        wx.navigateBack()
      }
    } catch (err) {
      console.error('加载详情失败:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
      wx.navigateBack()
    }
  },

  updateRemainingTime() {
    const item = this.data.item
    if (!item || item.status !== 'COOLING') return

    const end = new Date(item.cooldownEndAt)
    const now = new Date()
    const diff = end - now

    if (diff <= 0) {
      this.setData({ remainingTime: '已到期' })
      clearInterval(this.timer)
      this.loadItemDetail(item._id)
      return
    }

    const days = Math.floor(diff / (24 * 60 * 60 * 1000))
    const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000))
    const minutes = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000))

    if (days > 0) {
      this.setData({ remainingTime: `${days}天${hours}小时` })
    } else if (hours > 0) {
      this.setData({ remainingTime: `${hours}小时${minutes}分钟` })
    } else {
      this.setData({ remainingTime: `${minutes}分钟` })
    }
  },

  goToJudgment() {
    const { item } = this.data
    if (item.status === 'PENDING_JUDGMENT') {
      wx.navigateTo({
        url: `/pages/item-judgment/index?id=${item._id}`
      })
    }
  },

  getStatusEmoji(status) {
    const map = {
      'COOLING': '❄️',
      'PENDING_JUDGMENT': '⏰',
      'NO_BUY_CONFIRMED': '🎉',
      'BUY_CONFIRMED': '🛒'
    }
    return map[status] || '📦'
  },

  getStatusText(status) {
    const map = {
      'COOLING': '冷静期中',
      'PENDING_JUDGMENT': '等待判决',
      'NO_BUY_CONFIRMED': '已放弃购买',
      'BUY_CONFIRMED': '确认购买'
    }
    return map[status] || status
  },

  formatDate(dateStr) {
    if (!dateStr) return ''
    const d = new Date(dateStr)
    return `${d.getMonth() + 1}月${d.getDate()}日`
  }
})
